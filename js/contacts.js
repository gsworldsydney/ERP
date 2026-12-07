// ============================================================
// GSWORLD TOTAL ERP SYSTEM - Contacts Module (Personal / Detail / Log Form)
// ============================================================

const STORAGE_KEY_CONTACTS = 'gsworld_erp_contacts_v2';
const STORAGE_KEY_SUPABASE = 'gsworld_erp_supabase_config';

let supabaseClient = null;
let isCloudMode = false;
let contactsList = [];
let selectedCategory = 'ALL';
let currentModalLogs = [];
let contactsEventsBound = false;

function tContacts(en, ko) {
    return window.L ? window.L(en, ko) : en;
}

// ============================================================
// 1. Initialization & Public Module API
// ============================================================
async function initContactsModule() {
    initSupabaseConnection();
    populateFilterCardTypes('ALL');
    const categorySelect = document.getElementById('category');
    if (categorySelect) {
        updateModalCardTypes(categorySelect.value);
    }
    if (!contactsEventsBound) {
        bindContactsEvents();
        contactsEventsBound = true;
    }
    await loadContacts();

    const pendingOpenCardId = sessionStorage.getItem('gsworld_open_contact_card_id');
    if (pendingOpenCardId && document.getElementById('contactModal')) {
        sessionStorage.removeItem('gsworld_open_contact_card_id');
        window.ContactsModule.openModalByCardId(pendingOpenCardId);
    }
}

function normalizeSupabaseUrl(rawUrl) {
    if (!rawUrl) return '';
    return rawUrl.trim().replace(/\/rest\/v1\/?$/i, '').replace(/\/+$/, '');
}

function initSupabaseConnection() {
    let configToUse = null;
    const savedConfig = localStorage.getItem(STORAGE_KEY_SUPABASE);

    if (savedConfig) {
        try {
            configToUse = JSON.parse(savedConfig);
        } catch (err) {
            console.error('Supabase config parse error:', err);
        }
    }

    if ((!configToUse || !configToUse.url || !configToUse.key) && typeof DEFAULT_SUPABASE_CONFIG !== 'undefined') {
        configToUse = {
            url: normalizeSupabaseUrl(DEFAULT_SUPABASE_CONFIG.url),
            key: DEFAULT_SUPABASE_CONFIG.key.trim()
        };
        localStorage.setItem(STORAGE_KEY_SUPABASE, JSON.stringify(configToUse));
    }

    if (configToUse && configToUse.url && configToUse.key && window.supabase) {
        const cleanUrl = normalizeSupabaseUrl(configToUse.url);
        supabaseClient = window.supabase.createClient(cleanUrl, configToUse.key.trim());
        isCloudMode = true;
        window.erpSupabaseClient = supabaseClient;
        updateDbStatusUI(true);
        return;
    }

    isCloudMode = false;
    supabaseClient = null;
    window.erpSupabaseClient = null;
    updateDbStatusUI(false);
}

function updateDbStatusUI(cloudConnected, fallbackMessage = '') {
    const dbStatusBadge = document.getElementById('dbStatusBadge');
    const dbModeText = document.getElementById('dbModeText');
    const dbSubText = document.getElementById('dbSubText');
    if (!dbStatusBadge || !dbModeText || !dbSubText) return;

    const dot = dbStatusBadge.querySelector('.status-dot');
    if (cloudConnected) {
        if (dot) dot.className = 'status-dot cloud';
        dbModeText.textContent = tContacts('Supabase Connected', 'Supabase 연결됨');
        dbSubText.textContent = fallbackMessage || tContacts('GSWORLD ERP Cloud Sync Active', 'GSWORLD ERP Cloud 연동 중');
    } else {
        if (dot) dot.className = 'status-dot local';
        dbModeText.textContent = tContacts('Local Storage Mode', '로컬 스토리지 모드');
        dbSubText.textContent = fallbackMessage || tContacts('Click to configure Supabase', '클릭하여 Supabase 설정');
    }
}

// ============================================================
// 2. Data Load & CRUD (Supabase + LocalStorage + ERPState Sync)
// ============================================================
async function loadContacts() {
    if (isCloudMode && supabaseClient) {
        try {
            const { data, error } = await supabaseClient
                .from('contacts')
                .select('*')
                .order('created_at', { ascending: false });

            if (error) {
                updateDbStatusUI(false, tContacts('Local Mode (Run SQL Schema for Cloud)', 'SQL 스키마 실행 대기중 (로컬 표시)'));
                contactsList = getLocalContacts();
            } else if (Array.isArray(data) && data.length > 0) {
                updateDbStatusUI(true);
                contactsList = data;
                saveLocalContacts(contactsList);
            } else {
                contactsList = getLocalContacts();
            }
        } catch (err) {
            contactsList = getLocalContacts();
        }
    } else {
        contactsList = getLocalContacts();
    }

    syncContactsToERPState();
    updateSummaryCounts();
    renderContactsTable();
}

function getLocalContacts() {
    const raw = localStorage.getItem(STORAGE_KEY_CONTACTS);
    if (!raw) {
        localStorage.setItem(STORAGE_KEY_CONTACTS, JSON.stringify([]));
        return [];
    }
    try {
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

function saveLocalContacts(list) {
    localStorage.setItem(STORAGE_KEY_CONTACTS, JSON.stringify(list));
    syncContactsToERPState();
}

function syncContactsToERPState() {
    if (window.ERPState) {
        if (Array.isArray(window.ERPState.contacts)) {
            window.ERPState.contacts = contactsList;
        }
        if (window.ERPState.state && Array.isArray(window.ERPState.state.contacts)) {
            window.ERPState.state.contacts = contactsList;
        }
    }
}

function notifyContactsChanged() {
    syncContactsToERPState();
    window.dispatchEvent(new CustomEvent('erp-data-changed', { detail: { source: 'contacts' } }));
}

async function saveContact(contactData, editId) {
    if (isCloudMode && supabaseClient) {
        try {
            if (editId && !String(editId).startsWith('sample-') && !String(editId).startsWith('local-')) {
                const { error } = await supabaseClient
                    .from('contacts')
                    .update({ ...contactData, updated_at: new Date().toISOString() })
                    .eq('id', editId);
                if (error) throw error;
            } else {
                const { error } = await supabaseClient
                    .from('contacts')
                    .insert([contactData]);
                if (error) throw error;
            }
        } catch (cloudErr) {
            console.warn('Cloud save fallback to local:', cloudErr.message);
        }
    }

    if (editId) {
        contactsList = contactsList.map(item =>
            (item.id === editId || item.card_id === contactData.card_id) ? { ...item, ...contactData } : item
        );
    } else {
        const newContact = {
            id: 'local-' + Date.now(),
            ...contactData,
            created_at: new Date().toISOString()
        };
        contactsList.unshift(newContact);
    }
    saveLocalContacts(contactsList);
    updateSummaryCounts();
    renderContactsTable();
    notifyContactsChanged();
}

async function deleteContactById(id) {
    if (!confirm(tContacts('Are you sure you want to delete this Contact Card?', '정말 이 Contact Card를 삭제하시겠습니까?'))) return;

    if (isCloudMode && supabaseClient && !String(id).startsWith('sample-') && !String(id).startsWith('local-')) {
        try {
            await supabaseClient.from('contacts').delete().eq('id', id);
        } catch (err) {
            console.warn('Supabase delete fallback:', err.message);
        }
    }
    contactsList = contactsList.filter(c => c.id !== id);
    saveLocalContacts(contactsList);
    updateSummaryCounts();
    renderContactsTable();
    notifyContactsChanged();
}

async function seedSampleDataToDb() {
    if (window.ERPState && typeof window.ERPState.resetAllSampleData === 'function') {
        window.ERPState.resetAllSampleData();
        contactsList = getLocalContacts();
        updateSummaryCounts();
        renderContactsTable();
        return;
    }

    localStorage.setItem(STORAGE_KEY_CONTACTS, JSON.stringify(INITIAL_SAMPLE_CONTACTS));
    contactsList = [...INITIAL_SAMPLE_CONTACTS];
    updateSummaryCounts();
    renderContactsTable();
    notifyContactsChanged();
    alert(tContacts('Sample contacts loaded into storage.', '샘플 데이터가 적재되었습니다.'));
}

// ============================================================
// 3. UI Rendering & Filtering
// ============================================================
function updateSummaryCounts() {
    const total = contactsList.length;
    const countCust = contactsList.filter(c => c.category === 'Customer').length;
    const countSupp = contactsList.filter(c => c.category === 'Supplier').length;
    const countEmp = contactsList.filter(c => c.category === 'Employee').length;
    const countOth = contactsList.filter(c => c.category === 'Others').length;

    const setElText = (id, val) => {
        const el = document.getElementById(id);
        if (el) el.textContent = val;
    };
    setElText('navTotalContacts', total);
    setElText('countAll', total);
    setElText('countCustomer', countCust);
    setElText('countSupplier', countSupp);
    setElText('countEmployee', countEmp);
    setElText('countOthers', countOth);
}

function getFilteredContacts() {
    const searchInput = document.getElementById('searchInput');
    const cardTypeFilter = document.getElementById('cardTypeFilter');
    const stateFilter = document.getElementById('stateFilter');
    const statusFilter = document.getElementById('statusFilter');

    const query = (searchInput ? searchInput.value : '').trim().toLowerCase();
    const cType = cardTypeFilter ? cardTypeFilter.value : 'ALL';
    const st = stateFilter ? stateFilter.value : 'ALL';
    const stat = statusFilter ? statusFilter.value : 'ALL';

    return contactsList.filter(item => {
        if (selectedCategory !== 'ALL' && item.category !== selectedCategory) return false;
        if (cType !== 'ALL' && item.card_type !== cType) return false;
        if (st !== 'ALL' && (item.state || '').toUpperCase() !== st) return false;
        if (stat !== 'ALL' && item.status !== stat) return false;

        if (query) {
            const haystack = [
                item.card_id,
                item.name,
                item.contact_name,
                item.phone,
                item.contact_phone,
                item.email,
                item.abn,
                item.street,
                item.suburb,
                item.postcode,
                item.remark,
                item.card_type
            ]
                .filter(Boolean)
                .join(' ')
                .toLowerCase();
            if (!haystack.includes(query)) return false;
        }
        return true;
    });
}

function resolveEmployeeLevelFromItem(item) {
    if (!item) return 'Level C';
    const validLevels = ['Level A', 'Level B', 'Level C', 'Level D', 'Level E', 'Level F'];
    const candidates = [item.employee_level, item.role, item.discount_note];
    for (const c of candidates) {
        const clean = String(c || '').trim();
        if (validLevels.includes(clean)) return clean;
    }
    const ct = String(item.card_type || '').toLowerCase();
    if (Boolean(item.is_admin) || ct.includes('admin') || ct.includes('management')) return 'Level A';
    if (ct.includes('accounting')) return 'Level B';
    if (ct.includes('sales') || ct.includes('office')) return 'Level C';
    if (ct.includes('factory')) return 'Level F';
    return 'Level C';
}

function renderContactsTable() {
    const contactsTableBody = document.getElementById('contactsTableBody');
    const emptyState = document.getElementById('emptyState');
    if (!contactsTableBody) return;

    const filtered = getFilteredContacts();
    contactsTableBody.innerHTML = '';

    if (filtered.length === 0) {
        if (emptyState) emptyState.classList.remove('hidden');
        return;
    }
    if (emptyState) emptyState.classList.add('hidden');

    filtered.forEach(item => {
        const tr = document.createElement('tr');
        tr.dataset.id = item.id;
        const badgeClass = `badge-${(item.category || 'Customer').toLowerCase()}`;
        const fullAddr = [item.street, item.suburb, item.state, item.postcode].filter(Boolean).join(' ');
        const contactNumber = item.phone || item.contact_phone || '-';
        const empLevelBadge = item.category === 'Employee'
            ? `<span class="badge" style="background:#eff6ff;color:#1d4ed8;border:1px solid #bfdbfe;margin-left:4px;font-weight:700;">${escapeHtml(resolveEmployeeLevelFromItem(item))}</span>`
            : '';

        tr.innerHTML = `
            <td>
                <span class="badge ${badgeClass}">${escapeHtml(item.category)}</span>${empLevelBadge}
            </td>
            <td class="primary-cell">
                <strong>${escapeHtml(item.name || '-')}</strong>
            </td>
            <td class="primary-cell">
                <span>${escapeHtml(fullAddr || item.remark || '-')}</span>
            </td>
            <td class="primary-cell">
                <strong>${escapeHtml(item.contact_name || '-')}</strong>
            </td>
            <td class="primary-cell">
                <span>${escapeHtml(contactNumber)}</span>
            </td>
            <td class="primary-cell">
                <span>${escapeHtml(item.email || '-')}</span>
            </td>
            <td class="text-right money-val" style="color:${Number(item.ar_balance) > 0 ? '#dc2626' : '#0f172a'};">$${formatDecimal4(item.ar_balance)}</td>
            <td class="text-center">${Number(item.credit_term || 0)} ${tContacts('days', '일')}</td>
            <td class="text-right money-val">$${formatDecimal4(item.credit_limit)}</td>
            <td class="text-right">
                <div class="row-actions">
                    <button class="btn-row edit" data-id="${item.id}" title="Open Card Form">
                        <i data-lucide="pencil"></i>
                    </button>
                    <button class="btn-row delete" data-id="${item.id}" title="Delete Card">
                        <i data-lucide="trash-2"></i>
                    </button>
                </div>
            </td>
        `;
        contactsTableBody.appendChild(tr);
    });

    if (window.lucide) lucide.createIcons();
}

function populateFilterCardTypes(category) {
    const cardTypeFilter = document.getElementById('cardTypeFilter');
    if (!cardTypeFilter) return;
    cardTypeFilter.innerHTML = `<option value="ALL">${tContacts('All Card Types', '모든 세부 분류')}</option>`;
    const list = category === 'ALL'
        ? Object.values(ERP_CARD_TYPES).flat()
        : (ERP_CARD_TYPES[category] || []);

    list.forEach(ct => {
        const opt = document.createElement('option');
        opt.value = ct;
        opt.textContent = ct;
        cardTypeFilter.appendChild(opt);
    });
}

function updateModalCardTypes(category, selectedValue = '') {
    const cardTypeSelect = document.getElementById('cardType');
    if (!cardTypeSelect) return;
    cardTypeSelect.innerHTML = '';
    const types = ERP_CARD_TYPES[category] || [];
    types.forEach(t => {
        const opt = document.createElement('option');
        opt.value = t;
        opt.textContent = t;
        if (t === selectedValue) opt.selected = true;
        cardTypeSelect.appendChild(opt);
    });
}

function generateNextCardId(category) {
    const prefix = CARD_ID_PREFIX[category] || 'CF';
    const existingNums = contactsList
        .filter(c => (c.card_id || '').startsWith(prefix))
        .map(c => parseInt(String(c.card_id).replace(/\D/g, ''), 10))
        .filter(n => !isNaN(n));

    const nextNum = existingNums.length > 0 ? Math.max(...existingNums) + 1 : 1900300;
    return `${prefix}${nextNum}`;
}

function formatAuDateTime(date = new Date()) {
    return date.toLocaleString('en-AU', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        second: '2-digit',
        hour12: true
    }).toUpperCase();
}

function renderLogTable() {
    const logTableBody = document.getElementById('logTableBody');
    if (!logTableBody) return;
    logTableBody.innerHTML = '';
    if (!currentModalLogs || currentModalLogs.length === 0) {
        logTableBody.innerHTML = `<tr><td colspan="4" style="text-align:center; color:#94a3b8;">${tContacts('No logs recorded yet.', '등록된 로그가 없습니다.')}</td></tr>`;
        return;
    }

    currentModalLogs.forEach((entry, idx) => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td><button type="button" class="btn-mini btn-select-log" data-idx="${idx}">Select</button></td>
            <td>${escapeHtml(entry.log)}</td>
            <td>${escapeHtml(entry.user_id)}</td>
            <td>${escapeHtml(entry.date)}</td>
        `;
        logTableBody.appendChild(tr);
    });
}

// ============================================================
// 4. Event Listeners
// ============================================================
function bindContactsEvents() {
    document.querySelectorAll('#view-contacts .cat-card').forEach(card => {
        card.addEventListener('click', () => {
            document.querySelectorAll('#view-contacts .cat-card').forEach(c => c.classList.remove('active'));
            card.classList.add('active');
            selectedCategory = card.dataset.category;
            populateFilterCardTypes(selectedCategory);
            renderContactsTable();
        });
    });

    const searchInput = document.getElementById('searchInput');
    const cardTypeFilter = document.getElementById('cardTypeFilter');
    const stateFilter = document.getElementById('stateFilter');
    const statusFilter = document.getElementById('statusFilter');

    if (searchInput) searchInput.addEventListener('input', renderContactsTable);
    if (cardTypeFilter) cardTypeFilter.addEventListener('change', renderContactsTable);
    if (stateFilter) stateFilter.addEventListener('change', renderContactsTable);
    if (statusFilter) statusFilter.addEventListener('change', renderContactsTable);

    const btnAddContact = document.getElementById('btnAddContact');
    const btnCloseModal = document.getElementById('btnCloseModal');
    const btnCancelModal = document.getElementById('btnCancelModal');
    if (btnAddContact) btnAddContact.addEventListener('click', () => openContactModal());
    if (btnCloseModal) btnCloseModal.addEventListener('click', closeContactModal);
    if (btnCancelModal) btnCancelModal.addEventListener('click', closeContactModal);

    const categorySelect = document.getElementById('category');
    const modalCardIdBadge = document.getElementById('modalCardIdBadge');
    if (categorySelect) {
        categorySelect.addEventListener('change', (e) => {
            const cat = e.target.value;
            updateModalCardTypes(cat);
            updateCategoryDependentFields(cat);
            if (!document.getElementById('contactId').value) {
                const newId = generateNextCardId(cat);
                document.getElementById('cardId').value = newId;
                if (modalCardIdBadge) modalCardIdBadge.textContent = newId;
            }
        });
    }

    const btnGenCardId = document.getElementById('btnGenCardId');
    if (btnGenCardId) {
        btnGenCardId.addEventListener('click', () => {
            const newId = generateNextCardId(categorySelect ? categorySelect.value : 'Customer');
            document.getElementById('cardId').value = newId;
            if (modalCardIdBadge) modalCardIdBadge.textContent = newId;
        });
    }

    const btnTogglePassword = document.getElementById('btnTogglePassword');
    if (btnTogglePassword) {
        btnTogglePassword.addEventListener('click', (e) => {
            const pwInput = document.getElementById('loginPassword');
            if (pwInput.type === 'password') {
                pwInput.type = 'text';
                e.target.textContent = 'Hide Password';
            } else {
                pwInput.type = 'password';
                e.target.textContent = 'Show Password';
            }
        });
    }

    document.querySelectorAll('.disc-val-input').forEach(inp => {
        inp.addEventListener('input', () => updateDiscountInputHighlight(inp));
        inp.addEventListener('change', () => updateDiscountInputHighlight(inp));
    });

    const searchSuburb = document.getElementById('searchSuburb');
    if (searchSuburb) {
        searchSuburb.addEventListener('input', (e) => {
            const val = e.target.value;
            if (val.includes('|')) {
                const parts = val.split('|').map(s => s.trim());
                if (parts.length === 3) {
                    document.getElementById('suburb').value = parts[0];
                    document.getElementById('state').value = parts[1];
                    document.getElementById('postcode').value = parts[2];
                    e.target.value = '';
                }
            }
        });
    }

    const btnAddLog = document.getElementById('btnAddLog');
    if (btnAddLog) {
        btnAddLog.addEventListener('click', () => {
            const textInput = document.getElementById('newLogText');
            const userInput = document.getElementById('newLogUserId');
            const logMsg = textInput.value.trim();
            if (!logMsg) {
                alert(tContacts('Please enter a log message.', '로그 내용을 입력해주세요.'));
                return;
            }
            currentModalLogs.push({
                log: logMsg,
                user_id: userInput.value.trim() || 'jun',
                date: formatAuDateTime()
            });
            textInput.value = '';
            renderLogTable();
        });
    }

    const logTableBody = document.getElementById('logTableBody');
    if (logTableBody) {
        logTableBody.addEventListener('click', (e) => {
            const selectBtn = e.target.closest('.btn-select-log');
            if (selectBtn) {
                const idx = Number(selectBtn.dataset.idx);
                const entry = currentModalLogs[idx];
                if (entry) {
                    document.getElementById('newLogText').value = entry.log;
                }
            }
        });
    }

    const contactForm = document.getElementById('contactForm');
    if (contactForm) {
        contactForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const editId = document.getElementById('contactId').value;
            const nameVal = document.getElementById('name').value.trim();

            if (!editId && currentModalLogs.length === 0) {
                currentModalLogs.push({
                    log: `User ${nameVal} Information Created`,
                    user_id: document.getElementById('loginId').value.trim() || 'jun',
                    date: formatAuDateTime()
                });
            }

            const catVal = document.getElementById('category').value;
            const empLevelEl = document.getElementById('employeeLevel');
            const selectedEmpLevel = empLevelEl ? empLevelEl.value : 'Level C';
            const discountsMap = getModalDiscountsMap();
            const isEmp = catVal === 'Employee';

            const payload = {
                card_id: document.getElementById('cardId').value.trim(),
                category: catVal,
                card_type: document.getElementById('cardType').value,
                name: nameVal,
                phone: document.getElementById('phone').value.trim(),
                fax: document.getElementById('fax').value.trim(),
                login_id: document.getElementById('loginId').value.trim(),
                login_password: document.getElementById('loginPassword').value,
                is_admin: isEmp ? (selectedEmpLevel === 'Level A') : Boolean(document.getElementById('isAdmin')?.checked),
                role: isEmp ? selectedEmpLevel : catVal,
                discounts: discountsMap,
                discount_rate: isEmp ? 0 : (discountsMap.FAA || 0),
                discount_note: isEmp
                    ? selectedEmpLevel
                    : Object.entries(discountsMap)
                        .filter(([, v]) => Number(v) > 0)
                        .map(([k, v]) => `${k}:${v}%`)
                        .join(', '),
                address_type: document.getElementById('addressType').value,
                street: document.getElementById('street').value.trim(),
                suburb: document.getElementById('suburb').value.trim().toUpperCase(),
                state: document.getElementById('state').value.trim().toUpperCase(),
                postcode: document.getElementById('postcode').value.trim(),
                remark: document.getElementById('remark').value.trim(),
                ar_balance: parseFloat(document.getElementById('arBalance').value) || 0,
                credit_term: parseInt(document.getElementById('creditTerm').value, 10) || 0,
                credit_limit: parseFloat(document.getElementById('creditLimit').value) || 0,
                credit: parseFloat(document.getElementById('credit').value) || 0,
                abn: document.getElementById('abn').value.trim(),
                contact_name: document.getElementById('contactName').value.trim(),
                contact_phone: document.getElementById('contactPhone').value.trim(),
                email: document.getElementById('email').value.trim(),
                web: document.getElementById('web').value.trim(),
                status: document.getElementById('status').value,
                logs: currentModalLogs
            };

            try {
                await saveContact(payload, editId || null);
                closeContactModal();
            } catch (err) {
                alert(tContacts('Failed to save: ', '저장 실패: ') + err.message);
            }
        });
    }

    const contactsTableBody = document.getElementById('contactsTableBody');
    if (contactsTableBody) {
        contactsTableBody.addEventListener('click', (e) => {
            const quickOrderBtn = e.target.closest('.btn-quick-order');
            const editBtn = e.target.closest('.btn-row.edit');
            const deleteBtn = e.target.closest('.btn-row.delete');
            const row = e.target.closest('tr');

            if (quickOrderBtn) {
                e.stopPropagation();
                const cardId = quickOrderBtn.dataset.cardId;
                if (cardId) {
                    sessionStorage.setItem('gsworld_preselect_customer_card_id', cardId);
                }
                if (window.OrdersModule && typeof window.OrdersModule.startNewOrderForCustomer === 'function' && document.getElementById('view-orders')) {
                    if (window.ERPApp && typeof window.ERPApp.switchModule === 'function') {
                        window.ERPApp.switchModule('orders');
                    }
                    window.OrdersModule.startNewOrderForCustomer(cardId);
                } else if (window.ERPApp && typeof window.ERPApp.switchModule === 'function') {
                    window.ERPApp.switchModule('orders');
                }
                return;
            }
            if (deleteBtn) {
                e.stopPropagation();
                deleteContactById(deleteBtn.dataset.id);
                return;
            }
            if (editBtn) {
                e.stopPropagation();
                const item = contactsList.find(c => c.id === editBtn.dataset.id);
                if (item) openContactModal(item);
                return;
            }
            if (row && row.dataset.id) {
                const item = contactsList.find(c => c.id === row.dataset.id);
                if (item) openContactModal(item);
            }
        });
    }

    const btnSeed = document.getElementById('btnSeedSampleData');
    const btnExport = document.getElementById('btnExportCsv');
    if (btnSeed) btnSeed.addEventListener('click', seedSampleDataToDb);
    if (btnExport) btnExport.addEventListener('click', exportToCsv);

    const btnOpenDbConfig = document.getElementById('btnOpenDbConfig');
    const dbStatusBadge = document.getElementById('dbStatusBadge');
    const btnCloseDbModal = document.getElementById('btnCloseDbModal');
    const dbConfigModal = document.getElementById('dbConfigModal');
    const dbConfigForm = document.getElementById('dbConfigForm');
    const btnDisconnectDb = document.getElementById('btnDisconnectDb');

    if (btnOpenDbConfig) btnOpenDbConfig.addEventListener('click', openDbConfigModal);
    if (dbStatusBadge) dbStatusBadge.addEventListener('click', openDbConfigModal);
    if (btnCloseDbModal && dbConfigModal) {
        btnCloseDbModal.addEventListener('click', () => dbConfigModal.classList.add('hidden'));
    }

    if (dbConfigForm) {
        dbConfigForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const url = normalizeSupabaseUrl(document.getElementById('supabaseUrl').value);
            const key = document.getElementById('supabaseKey').value.trim();
            if (!url || !key) {
                alert(tContacts('Please enter both Supabase Project URL and Key.', 'Supabase Project URL과 Key를 모두 입력해주세요.'));
                return;
            }
            localStorage.setItem(STORAGE_KEY_SUPABASE, JSON.stringify({ url, key }));
            initSupabaseConnection();
            if (dbConfigModal) dbConfigModal.classList.add('hidden');
            await loadContacts();
        });
    }

    if (btnDisconnectDb) {
        btnDisconnectDb.addEventListener('click', async () => {
            localStorage.removeItem(STORAGE_KEY_SUPABASE);
            isCloudMode = false;
            supabaseClient = null;
            updateDbStatusUI(false, tContacts('Local Storage Mode', '로컬 스토리지 모드'));
            if (dbConfigModal) dbConfigModal.classList.add('hidden');
            await loadContacts();
        });
    }

    window.addEventListener('erp-data-changed', (e) => {
        if (e.detail && e.detail.source === 'contacts') return;
        contactsList = getLocalContacts();
        updateSummaryCounts();
        renderContactsTable();
    });

    window.addEventListener('erp-language-changed', () => {
        populateFilterCardTypes(selectedCategory);
        updateDbStatusUI(isCloudMode);
        renderContactsTable();
        renderLogTable();
    });
}

function openContactModal(item = null) {
    const contactModal = document.getElementById('contactModal');
    const contactForm = document.getElementById('contactForm');
    const modalTitle = document.getElementById('modalTitle');
    const modalCardIdBadge = document.getElementById('modalCardIdBadge');
    const categorySelect = document.getElementById('category');
    if (!contactModal || !contactForm) return;

    contactForm.reset();
    document.getElementById('loginPassword').type = 'password';
    document.getElementById('btnTogglePassword').textContent = 'Show Password';

    const activeUser = (window.ERPApp && window.ERPApp.getActiveEmployee) ? window.ERPApp.getActiveEmployee().login_id : 'jun';
    const newLogUserId = document.getElementById('newLogUserId');
    if (newLogUserId) newLogUserId.value = activeUser;

    if (item) {
        modalTitle.textContent = 'EDIT CONTACT CARD';
        modalCardIdBadge.textContent = item.card_id || 'CARD';
        document.getElementById('contactId').value = item.id;
        document.getElementById('cardId').value = item.card_id || '';
        categorySelect.value = item.category || 'Customer';
        updateModalCardTypes(categorySelect.value, item.card_type);

        document.getElementById('name').value = item.name || '';
        document.getElementById('phone').value = item.phone || '';
        document.getElementById('fax').value = item.fax || '';
        document.getElementById('loginId').value = item.login_id || '';
        document.getElementById('loginPassword').value = item.login_password || '';
        const resolvedLevel = resolveEmployeeLevelFromItem(item);
        const empLevelSelect = document.getElementById('employeeLevel');
        if (empLevelSelect) empLevelSelect.value = resolvedLevel;
        document.getElementById('isAdmin').checked = resolvedLevel === 'Level A' || Boolean(item.is_admin);
        setModalDiscountsMap(categorySelect.value === 'Customer' ? item.discounts : {});
        updateCategoryDependentFields(categorySelect.value);

        document.getElementById('addressType').value = item.address_type || 'Office';
        document.getElementById('street').value = item.street || '';
        document.getElementById('suburb').value = item.suburb || '';
        document.getElementById('state').value = item.state || 'NSW';
        document.getElementById('postcode').value = item.postcode || '';
        document.getElementById('remark').value = item.remark || '';

        document.getElementById('arBalance').value = formatDecimal4(item.ar_balance);
        document.getElementById('creditTerm').value = item.credit_term ?? 0;
        document.getElementById('creditLimit').value = formatDecimal4(item.credit_limit);
        document.getElementById('credit').value = formatDecimal4(item.credit);

        document.getElementById('abn').value = item.abn || '';
        document.getElementById('contactName').value = item.contact_name || '';
        document.getElementById('contactPhone').value = item.contact_phone || '';
        document.getElementById('email').value = item.email || '';
        document.getElementById('web').value = item.web || '';
        document.getElementById('status').value = item.status || 'Active';

        currentModalLogs = Array.isArray(item.logs) ? [...item.logs] : [];
    } else {
        modalTitle.textContent = 'NEW CONTACT CARD';
        document.getElementById('contactId').value = '';
        const defaultCat = selectedCategory === 'ALL' ? 'Customer' : selectedCategory;
        categorySelect.value = defaultCat;
        updateModalCardTypes(defaultCat);

        const nextId = generateNextCardId(defaultCat);
        document.getElementById('cardId').value = nextId;
        modalCardIdBadge.textContent = nextId;

        document.getElementById('state').value = 'NSW';
        document.getElementById('arBalance').value = '0.0000';
        document.getElementById('creditTerm').value = '0';
        document.getElementById('creditLimit').value = '0.0000';
        document.getElementById('credit').value = '0.0000';
        const empLevelSelect = document.getElementById('employeeLevel');
        if (empLevelSelect) empLevelSelect.value = 'Level C';
        setModalDiscountsMap({});
        updateCategoryDependentFields(defaultCat);
        currentModalLogs = [];
    }

    renderLogTable();
    contactModal.classList.remove('hidden');
}

function updateCategoryDependentFields(categoryVal) {
    const isCustomer = categoryVal === 'Customer';
    const isEmployee = categoryVal === 'Employee';
    const discPanel = document.querySelector('.discount-panel-always');
    const loginIdInput = document.getElementById('loginId');
    const loginPwInput = document.getElementById('loginPassword');
    const empLevelSelect = document.getElementById('employeeLevel');

    if (empLevelSelect) {
        empLevelSelect.style.display = isEmployee ? 'inline-block' : 'none';
        empLevelSelect.disabled = !isEmployee;
    }

    document.querySelectorAll('.disc-val-input').forEach(inp => {
        inp.disabled = !isCustomer;
        if (!isCustomer) {
            inp.value = 0;
        }
        updateDiscountInputHighlight(inp);
    });

    if (discPanel) {
        discPanel.style.opacity = isCustomer ? '1' : '0.45';
        discPanel.style.pointerEvents = isCustomer ? 'auto' : 'none';
        discPanel.style.backgroundColor = isCustomer ? '' : '#f1f5f9';
    }

    if (loginIdInput) {
        loginIdInput.placeholder = isEmployee
            ? tContacts('Internal ERP Login ID (e.g. admin)', '내부 ERP 시스템 접속 ID (예: admin)')
            : tContacts('Portal Login ID (e.g. JUN)', '포탈 시스템 로그인 ID (예: JUN)');
    }
    if (loginPwInput) {
        loginPwInput.placeholder = isEmployee
            ? tContacts('Internal ERP Login Password', '내부 ERP 시스템 접속 비밀번호')
            : tContacts('Portal Login Password', '포탈 시스템 로그인 비밀번호');
    }
}

function getModalDiscountsMap() {
    const cat = document.getElementById('category')?.value || 'Customer';
    const map = {};
    document.querySelectorAll('.disc-val-input').forEach(inp => {
        const prod = inp.dataset.product;
        map[prod] = cat === 'Customer' ? (parseFloat(inp.value) || 0) : 0;
    });
    return map;
}

function setModalDiscountsMap(discountsObj = {}) {
    const safeObj = discountsObj && typeof discountsObj === 'object' ? discountsObj : {};
    document.querySelectorAll('.disc-val-input').forEach(inp => {
        const prod = inp.dataset.product;
        inp.value = safeObj[prod] ?? 0;
        updateDiscountInputHighlight(inp);
    });
}

function updateDiscountInputHighlight(inp) {
    const val = parseFloat(inp.value) || 0;
    const box = inp.closest('.disc-item');
    if (!box) return;
    if (val > 0) {
        box.classList.add('has-value');
    } else {
        box.classList.remove('has-value');
    }
}

function formatDiscountBadges(discountsObj) {
    if (!discountsObj || typeof discountsObj !== 'object') return '<small style="color:#94a3b8;">-</small>';
    const activeEntries = Object.entries(discountsObj).filter(([, val]) => Number(val) > 0);
    if (activeEntries.length === 0) return '<small style="color:#94a3b8;">0%</small>';

    return `<div class="disc-badges-wrap">` +
        activeEntries.map(([prod, val]) => `<span class="disc-tag">${escapeHtml(prod)} ${Number(val)}%</span>`).join('') +
        `</div>`;
}

function closeContactModal() {
    const contactModal = document.getElementById('contactModal');
    if (contactModal) contactModal.classList.add('hidden');
}

function openDbConfigModal() {
    const dbConfigModal = document.getElementById('dbConfigModal');
    if (!dbConfigModal) return;
    const saved = localStorage.getItem(STORAGE_KEY_SUPABASE);
    if (saved) {
        try {
            const { url, key } = JSON.parse(saved);
            document.getElementById('supabaseUrl').value = url || '';
            document.getElementById('supabaseKey').value = key || '';
        } catch {}
    }
    dbConfigModal.classList.remove('hidden');
}

function formatDecimal4(val) {
    const num = parseFloat(val);
    return isNaN(num) ? '0.0000' : num.toFixed(4);
}

function exportToCsv() {
    const filtered = getFilteredContacts();
    if (filtered.length === 0) {
        alert(tContacts('No data available to export.', '내보낼 데이터가 없습니다.'));
        return;
    }
    const headers = [
        'Card ID', 'Category', 'Card Type', 'Name', 'Phone', 'Fax', 'ID', 'Admin',
        'Discounts', 'Address Type', 'Street', 'Suburb', 'State', 'Post Code', 'Remark',
        'A/R Balance', 'Credit Term', 'Credit Limit', 'Credit',
        'ABN', 'Contact Name', 'Contact Phone', 'E-Mail', 'Web', 'Status'
    ];
    const rows = filtered.map(c => [
        c.card_id, c.category, c.card_type, c.name, c.phone, c.fax, c.login_id, c.is_admin ? 'Y' : 'N',
        c.discount_note || '', c.address_type, c.street, c.suburb, c.state, c.postcode, c.remark,
        formatDecimal4(c.ar_balance), c.credit_term, formatDecimal4(c.credit_limit), formatDecimal4(c.credit),
        c.abn, c.contact_name, c.contact_phone, c.email, c.web, c.status
    ]);

    const csvContent = '\uFEFF' + [headers, ...rows]
        .map(row => row.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))
        .join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `GSWORLD_Contacts_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
}

function escapeHtml(str) {
    return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

// Expose ContactsModule globally
window.ContactsModule = {
    init: initContactsModule,
    render: () => {
        contactsList = getLocalContacts();
        updateSummaryCounts();
        renderContactsTable();
    },
    getContacts: () => {
        contactsList = getLocalContacts();
        return contactsList;
    },
    getCustomers: () => {
        const list = window.ContactsModule.getContacts();
        return list.filter(c => c.category === 'Customer' && c.status !== 'Inactive');
    },
    getEmployees: () => {
        const list = window.ContactsModule.getContacts();
        return list.filter(c => c.category === 'Employee');
    },
    getCustomerByCardId: (cardId) => {
        const list = window.ContactsModule.getContacts();
        return list.find(c => c.card_id === cardId) || null;
    },
    getCustomerDiscount: (cardId, productCode) => {
        const cust = window.ContactsModule.getCustomerByCardId(cardId);
        if (!cust || !cust.discounts) return 0;
        return parseFloat(cust.discounts[productCode]) || 0;
    },
    updateCustomerArBalance: (cardId, amountChangeOrNew, isDelta = true) => {
        contactsList = getLocalContacts();
        contactsList = contactsList.map(c => {
            if (c.card_id === cardId) {
                const currentAr = parseFloat(c.ar_balance) || 0;
                const nextAr = isDelta ? Math.max(0, currentAr + Number(amountChangeOrNew)) : Math.max(0, Number(amountChangeOrNew));
                return { ...c, ar_balance: Number(nextAr.toFixed(4)) };
            }
            return c;
        });
        saveLocalContacts(contactsList);
        updateSummaryCounts();
        renderContactsTable();
        notifyContactsChanged();
    },
    openModalByCardId: (cardId) => {
        if (!document.getElementById('contactModal')) {
            sessionStorage.setItem('gsworld_open_contact_card_id', cardId);
            window.location.href = 'contacts.html';
            return;
        }
        const list = window.ContactsModule.getContacts();
        const found = list.find(c => c.card_id === cardId);
        if (found) openContactModal(found);
    }
};
