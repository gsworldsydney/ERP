// ============================================================
// GSWORLD TOTAL ERP SYSTEM - Contacts Module (Personal / Detail / Log Form)
// ============================================================

const STORAGE_KEY_CONTACTS = 'gsworld_erp_contacts_v2';
const STORAGE_KEY_SUPABASE = 'gsworld_erp_supabase_config';

let supabaseClient = null;
let isCloudMode = false;
let contactsList = [];
let selectedCategory = 'Customer';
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
    populateFilterCardTypes('Customer');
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
async function fetchAllContactsFromSupabase(client) {
    const PAGE_SIZE = 1000;
    const allRows = [];
    const seenKeys = new Set();
    let from = 0;
    while (true) {
        const { data, error } = await client
            .from('contacts')
            .select('*')
            .order('created_at', { ascending: false })
            .order('id', { ascending: true })
            .range(from, from + PAGE_SIZE - 1);
        if (error) return { data: null, error };
        if (!Array.isArray(data) || data.length === 0) break;
        data.forEach(row => {
            const key = row && (row.id !== undefined && row.id !== null ? `id:${row.id}` : `cid:${String(row.card_id || '').trim().toLowerCase()}`);
            if (key && seenKeys.has(key)) return;
            if (key) seenKeys.add(key);
            allRows.push(row);
        });
        if (data.length < PAGE_SIZE) break;
        from += PAGE_SIZE;
    }
    return { data: allRows, error: null };
}

async function loadContacts() {
    if (isCloudMode && supabaseClient) {
        try {
            const { data, error } = await fetchAllContactsFromSupabase(supabaseClient);

            if (error) {
                updateDbStatusUI(false, tContacts('Local Mode (Run SQL Schema for Cloud)', 'SQL 스키마 실행 대기중 (로컬 표시)'));
                contactsList = getLocalContacts();
            } else if (Array.isArray(data) && data.length > 0) {
                updateDbStatusUI(true);
                const prevLocal = getLocalContacts();
                const localById = new Map();
                prevLocal.forEach(c => {
                    if (c && c.card_id) localById.set(String(c.card_id).trim().toLowerCase(), c);
                });
                contactsList = data.map(c => {
                    const loc = c && c.card_id ? localById.get(String(c.card_id).trim().toLowerCase()) : null;
                    return (loc && loc.start_date && !c.start_date) ? { ...c, start_date: loc.start_date } : c;
                });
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

function stripNonSchemaContactFields(contactData) {
    const clean = { ...(contactData || {}) };
    delete clean.start_date;
    return clean;
}

async function saveContact(contactData, editId) {
    const cloudPayload = stripNonSchemaContactFields(contactData);
    if (isCloudMode && supabaseClient) {
        try {
            if (editId && !String(editId).startsWith('sample-') && !String(editId).startsWith('local-')) {
                const { error } = await supabaseClient
                    .from('contacts')
                    .update({ ...cloudPayload, updated_at: new Date().toISOString() })
                    .eq('id', editId);
                if (error) throw error;
            } else {
                const { error } = await supabaseClient
                    .from('contacts')
                    .insert([cloudPayload]);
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
    const countCust = contactsList.filter(c => c.category === 'Customer').length;
    const countSupp = contactsList.filter(c => c.category === 'Supplier').length;
    const countEmp = contactsList.filter(c => c.category === 'Employee').length;
    const countOth = contactsList.filter(c => c.category === 'Others').length;
    const nonEmpTotal = countCust + countSupp + countOth;

    const setElText = (id, val) => {
        const el = document.getElementById(id);
        if (el) el.textContent = val;
    };
    setElText('navTotalContacts', nonEmpTotal);
    setElText('navBadgeHr', contactsList.filter(c => c.category === 'Employee' && (c.status || 'Active') !== 'Inactive').length);
    setElText('countAll', nonEmpTotal);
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

    if (selectedCategory === 'Employee') {
        selectedCategory = 'Customer';
    }

    return contactsList.filter(item => {
        // Employee records are now managed exclusively in the dedicated HR tab
        if (String(item.category || '').trim().toLowerCase() === 'employee') return false;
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

function normalizeEmployeeStartDate(raw) {
    const text = String(raw || '').trim();
    if (!text) return '';
    // Match YYYY-MM-DD (or ISO prefix)
    const isoMatch = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (isoMatch) {
        const y = parseInt(isoMatch[1], 10);
        const m = parseInt(isoMatch[2], 10);
        const d = parseInt(isoMatch[3], 10);
        if (y >= 1950 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
            return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        }
    }
    // Match DD/MM/YYYY or D/M/YYYY (AU format)
    const auMatch = text.match(/^(\d{1,2})[\/.](\d{1,2})[\/.](\d{4})$/);
    if (auMatch) {
        const d = parseInt(auMatch[1], 10);
        const m = parseInt(auMatch[2], 10);
        const y = parseInt(auMatch[3], 10);
        if (y >= 1950 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
            return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        }
    }
    return '';
}

function getEmployeeStartDate(item) {
    if (!item || typeof item !== 'object') return '';
    const direct = normalizeEmployeeStartDate(item.start_date);
    if (direct) return direct;
    if (item.discounts && typeof item.discounts === 'object') {
        const stored = normalizeEmployeeStartDate(item.discounts._emp_start_date);
        if (stored) return stored;
    }
    return '';
}

function calculateEmploymentTenure(startDateStr, referenceDate = new Date()) {
    const clean = normalizeEmployeeStartDate(startDateStr);
    if (!clean) return null;
    const [sy, sm, sd] = clean.split('-').map(Number);
    const ref = referenceDate instanceof Date ? referenceDate : new Date(referenceDate);
    let years = ref.getFullYear() - sy;
    let months = ref.getMonth() - (sm - 1);
    if (ref.getDate() < sd) {
        months -= 1;
    }
    if (months < 0) {
        years -= 1;
        months += 12;
    }
    if (years < 0) {
        return {
            valid: true,
            future: true,
            years: 0,
            months: 0,
            textEn: 'Starts soon',
            textKo: '입사 예정'
        };
    }
    if (years === 0 && months === 0) {
        return {
            valid: true,
            future: false,
            years: 0,
            months: 0,
            textEn: 'Under 1 mo',
            textKo: '1개월 미만'
        };
    }
    const enParts = [];
    if (years > 0) enParts.push(`${years} ${years === 1 ? 'yr' : 'yrs'}`);
    if (months > 0) enParts.push(`${months} ${months === 1 ? 'mo' : 'mos'}`);
    const koParts = [];
    if (years > 0) koParts.push(`${years}년`);
    if (months > 0) koParts.push(`${months}개월`);
    return {
        valid: true,
        future: false,
        years,
        months,
        textEn: enParts.join(' '),
        textKo: koParts.join(' ')
    };
}

function formatEmploymentTenure(startDateStr, referenceDate = new Date()) {
    const tenure = calculateEmploymentTenure(startDateStr, referenceDate);
    if (!tenure) return '-';
    return tContacts(tenure.textEn, tenure.textKo);
}

function updateModalEmploymentTenure() {
    const startEl = document.getElementById('empStartDate');
    const tenureEl = document.getElementById('empTenureDisplay');
    if (!startEl || !tenureEl) return;
    const val = normalizeEmployeeStartDate(startEl.value);
    tenureEl.value = val ? formatEmploymentTenure(val) : '';
}

function updateContactsTableHeaders(isEmployeeView) {
    const th7 = document.getElementById('thContactCol7');
    const th8 = document.getElementById('thContactCol8');
    const th9 = document.getElementById('thContactCol9');
    if (isEmployeeView) {
        if (th7) {
            th7.className = 'text-center';
            th7.setAttribute('data-en', 'Start Date');
            th7.setAttribute('data-ko', '근무시작일');
            th7.textContent = tContacts('Start Date', '근무시작일');
        }
        if (th8) {
            th8.className = 'text-center';
            th8.setAttribute('data-en', 'Service Period');
            th8.setAttribute('data-ko', '근무년월');
            th8.textContent = tContacts('Service Period', '근무년월');
        }
        if (th9) {
            th9.style.display = 'none';
        }
    } else {
        if (th7) {
            th7.className = 'text-right';
            th7.setAttribute('data-en', 'A/R Balance');
            th7.setAttribute('data-ko', '미수금 잔액');
            th7.textContent = tContacts('A/R Balance', '미수금 잔액');
        }
        if (th8) {
            th8.className = 'text-center';
            th8.setAttribute('data-en', 'Credit Term');
            th8.setAttribute('data-ko', '결제 기한');
            th8.textContent = tContacts('Credit Term', '결제 기한');
        }
        if (th9) {
            th9.style.display = '';
            th9.className = 'text-right';
            th9.setAttribute('data-en', 'Credit Limit');
            th9.setAttribute('data-ko', '여신 한도');
            th9.textContent = tContacts('Credit Limit', '여신 한도');
        }
    }
}

function renderContactsTable() {
    const contactsTableBody = document.getElementById('contactsTableBody');
    const emptyState = document.getElementById('emptyState');
    if (!contactsTableBody) return;

    const isEmployeeTab = selectedCategory === 'Employee';
    updateContactsTableHeaders(isEmployeeTab);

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

        let trailingColsHtml = '';
        if (isEmployeeTab) {
            const empStartDate = getEmployeeStartDate(item);
            const empTenureText = formatEmploymentTenure(empStartDate);
            const tenureBadgeStyle = empStartDate
                ? 'background:#ecfdf5;color:#047857;border:1px solid #a7f3d0;font-weight:700;'
                : 'background:#f1f5f9;color:#64748b;border:1px solid #e2e8f0;font-weight:600;';
            trailingColsHtml = `
                <td class="text-center" style="font-weight:600;color:${empStartDate ? '#0f172a' : '#94a3b8'};">${escapeHtml(empStartDate || '-')}</td>
                <td class="text-center"><span class="badge" style="${tenureBadgeStyle}">${escapeHtml(empTenureText)}</span></td>
            `;
        } else {
            trailingColsHtml = `
                <td class="text-right money-val" style="color:${Number(item.ar_balance) > 0 ? '#dc2626' : '#0f172a'};">$${formatDecimal4(item.ar_balance)}</td>
                <td class="text-center">${Number(item.credit_term || 0)} ${tContacts('days', '일')}</td>
                <td class="text-right money-val">$${formatDecimal4(item.credit_limit)}</td>
            `;
        }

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
            ${trailingColsHtml}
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

    const empStartDateInput = document.getElementById('empStartDate');
    if (empStartDateInput) {
        empStartDateInput.addEventListener('input', updateModalEmploymentTenure);
        empStartDateInput.addEventListener('change', updateModalEmploymentTenure);
    }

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
            const isCust = catVal === 'Customer';
            const empStartDate = isEmp
                ? normalizeEmployeeStartDate(document.getElementById('empStartDate')?.value)
                : '';

            // Persist Employee Start Date inside existing Supabase `discounts` JSONB column
            // so cloud sync works seamlessly without requiring a schema migration.
            const persistedDiscounts = isEmp
                ? (empStartDate ? { _emp_start_date: empStartDate } : {})
                : discountsMap;

            const payload = {
                card_id: document.getElementById('cardId').value.trim(),
                category: catVal,
                card_type: document.getElementById('cardType').value,
                name: nameVal,
                phone: document.getElementById('phone').value.trim(),
                fax: document.getElementById('fax').value.trim(),
                login_id: (isEmp || isCust) ? document.getElementById('loginId').value.trim() : '',
                login_password: (isEmp || isCust) ? document.getElementById('loginPassword').value : '',
                is_admin: isEmp ? (selectedEmpLevel === 'Level A') : false,
                role: isEmp ? selectedEmpLevel : catVal,
                discounts: persistedDiscounts,
                discount_rate: isCust ? (discountsMap.FAA || 0) : 0,
                discount_note: isEmp
                    ? selectedEmpLevel
                    : Object.entries(discountsMap)
                        .filter(([k, v]) => !String(k).startsWith('_') && Number(v) > 0)
                        .map(([k, v]) => `${k}:${v}%`)
                        .join(', '),
                address_type: document.getElementById('addressType').value,
                street: document.getElementById('street').value.trim(),
                suburb: document.getElementById('suburb').value.trim().toUpperCase(),
                state: document.getElementById('state').value.trim().toUpperCase(),
                postcode: document.getElementById('postcode').value.trim(),
                remark: document.getElementById('remark').value.trim(),
                ar_balance: isEmp ? 0 : (parseFloat(document.getElementById('arBalance').value) || 0),
                credit_term: isEmp ? 0 : (parseInt(document.getElementById('creditTerm').value, 10) || 0),
                credit_limit: isEmp ? 0 : (parseFloat(document.getElementById('creditLimit').value) || 0),
                credit: isEmp ? 0 : (parseFloat(document.getElementById('credit').value) || 0),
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

    const btnImport = document.getElementById('btnImportContacts');
    const btnExport = document.getElementById('btnExportCsv');
    if (btnImport) btnImport.addEventListener('click', openContactsImportModal);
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
        const empStartDateEl = document.getElementById('empStartDate');
        if (empStartDateEl) {
            empStartDateEl.value = getEmployeeStartDate(item);
            updateModalEmploymentTenure();
        }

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
        const empStartDateEl = document.getElementById('empStartDate');
        if (empStartDateEl) {
            empStartDateEl.value = '';
            updateModalEmploymentTenure();
        }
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
    const discRow = document.getElementById('contactDiscountRow');
    const loginSection = document.getElementById('contactLoginSection');
    const loginScopeBanner = document.getElementById('contactLoginScopeBanner');
    const loginScopeText = document.getElementById('contactLoginScopeText');
    const lblLoginId = document.getElementById('lblContactLoginId');
    const lblLoginPw = document.getElementById('lblContactLoginPw');
    const loginIdInput = document.getElementById('loginId');
    const loginPwInput = document.getElementById('loginPassword');
    const empLevelSelect = document.getElementById('employeeLevel');
    const accountingSection = document.getElementById('contactAccountingSection');
    const accountingDivider = document.getElementById('contactAccountingDivider');
    const employmentSection = document.getElementById('contactEmploymentSection');

    // Accounting vs Employment section visibility (set both class & inline display so CSS never overrides)
    if (accountingSection) {
        accountingSection.classList.toggle('hidden', isEmployee);
        accountingSection.style.display = isEmployee ? 'none' : '';
    }
    if (accountingDivider) {
        accountingDivider.classList.toggle('hidden', isEmployee);
        accountingDivider.style.display = isEmployee ? 'none' : '';
    }
    if (employmentSection) {
        employmentSection.classList.toggle('hidden', !isEmployee);
        employmentSection.style.display = isEmployee ? 'block' : 'none';
    }
    if (isEmployee) {
        updateModalEmploymentTenure();
    }

    // Login section: strictly separated by role
    // - Employee -> Internal ERP Login ONLY
    // - Customer -> Online Order Portal Login ONLY
    // - Supplier / Others -> Hidden (not applicable)
    if (loginSection) {
        loginSection.classList.toggle('hidden', !isEmployee && !isCustomer);
        loginSection.style.display = (isEmployee || isCustomer) ? '' : 'none';
    }
    if (empLevelSelect) {
        empLevelSelect.style.display = isEmployee ? 'inline-block' : 'none';
        empLevelSelect.disabled = !isEmployee;
    }
    if (loginScopeBanner && loginScopeText) {
        if (isEmployee) {
            loginScopeBanner.style.background = '#eff6ff';
            loginScopeBanner.style.color = '#1d4ed8';
            loginScopeBanner.style.borderColor = '#bfdbfe';
            loginScopeText.textContent = tContacts(
                'ERP Login Only — Used exclusively for internal staff ERP sign-in',
                '내부 ERP 접속 전용 — 직원 ERP 로그인에만 사용됩니다'
            );
        } else if (isCustomer) {
            loginScopeBanner.style.background = '#ecfdf5';
            loginScopeBanner.style.color = '#047857';
            loginScopeBanner.style.borderColor = '#a7f3d0';
            loginScopeText.textContent = tContacts(
                'Online Order Portal Login — Used for Customer Online Order System access',
                '온라인 오더 포탈 전용 — 고객 온라인 오더 시스템 접속용'
            );
        }
    }
    if (lblLoginId) {
        lblLoginId.textContent = isEmployee ? 'ERP ID' : 'Portal ID';
    }
    if (lblLoginPw) {
        lblLoginPw.textContent = isEmployee ? 'ERP Password' : 'Portal Password';
    }

    // Discount row: Customer only
    if (discRow) {
        discRow.classList.toggle('hidden', !isCustomer);
        discRow.style.display = isCustomer ? '' : 'none';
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
            : tContacts('Online Order Portal ID (e.g. customer01)', '온라인 오더 포탈 로그인 ID (예: customer01)');
    }
    if (loginPwInput) {
        loginPwInput.placeholder = isEmployee
            ? tContacts('Internal ERP Login Password', '내부 ERP 시스템 접속 비밀번호')
            : tContacts('Online Order Portal Password', '온라인 오더 포탈 로그인 비밀번호');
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
    const activeEntries = Object.entries(discountsObj).filter(([k, val]) => !String(k).startsWith('_') && Number(val) > 0);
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
    const isEmpExport = selectedCategory === 'Employee';
    const headers = isEmpExport
        ? [
            'Card ID', 'Category', 'Card Type', 'Name', 'Phone', 'Fax', 'ERP ID', 'Permission Level',
            'Start Date', 'Service Period', 'Address Type', 'Street', 'Suburb', 'State', 'Post Code', 'Remark',
            'Contact Name', 'Contact Phone', 'E-Mail', 'Status'
        ]
        : [
            'Card ID', 'Category', 'Card Type', 'Name', 'Phone', 'Fax', 'Portal ID',
            'Discounts', 'Address Type', 'Street', 'Suburb', 'State', 'Post Code', 'Remark',
            'A/R Balance', 'Credit Term', 'Credit Limit', 'Credit',
            'ABN', 'Contact Name', 'Contact Phone', 'E-Mail', 'Web', 'Status'
        ];
    const rows = filtered.map(c => {
        if (isEmpExport) {
            const sd = getEmployeeStartDate(c);
            return [
                c.card_id, c.category, c.card_type, c.name, c.phone, c.fax, c.login_id, resolveEmployeeLevelFromItem(c),
                sd, formatEmploymentTenure(sd), c.address_type, c.street, c.suburb, c.state, c.postcode, c.remark,
                c.contact_name, c.contact_phone, c.email, c.status
            ];
        }
        return [
            c.card_id, c.category, c.card_type, c.name, c.phone, c.fax, c.login_id,
            c.discount_note || '', c.address_type, c.street, c.suburb, c.state, c.postcode, c.remark,
            formatDecimal4(c.ar_balance), c.credit_term, formatDecimal4(c.credit_limit), formatDecimal4(c.credit),
            c.abn, c.contact_name, c.contact_phone, c.email, c.web, c.status
        ];
    });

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

// ============================================================
// 5. Excel / CSV Contacts Import (with Preview & Supabase Sync)
// ============================================================
function normalizeContactColKey(k) {
    return String(k || '').trim().toLowerCase().replace(/[\s_\-()./]/g, '');
}

function parseDelimitedContactsText(text) {
    const clean = String(text || '').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    const lines = clean.split('\n').filter(l => l.trim().length > 0);
    if (!lines.length) return [];
    const firstLine = lines[0];
    const delim = (firstLine.split('\t').length > firstLine.split(',').length) ? '\t' : ',';
    const parseLine = (line) => {
        const out = [];
        let cur = '';
        let inQuotes = false;
        for (let i = 0; i < line.length; i++) {
            const ch = line[i];
            if (ch === '"') {
                if (inQuotes && line[i + 1] === '"') { cur += '"'; i++; }
                else inQuotes = !inQuotes;
            } else if (ch === delim && !inQuotes) {
                out.push(cur.trim());
                cur = '';
            } else {
                cur += ch;
            }
        }
        out.push(cur.trim());
        return out;
    };
    return lines.map(parseLine);
}

function contactsMatrixToObjects(matrix) {
    if (!Array.isArray(matrix) || matrix.length < 2) return [];
    let headerIdx = 0;
    for (let r = 0; r < Math.min(matrix.length, 6); r++) {
        const rowVals = (matrix[r] || []).map(v => normalizeContactColKey(v));
        if (rowVals.some(v => ['name', 'company', 'companyname', 'cardid', 'email', 'phone', 'category', '이름', '회사명', '거래처명'].includes(v))) {
            headerIdx = r;
            break;
        }
    }
    const headers = (matrix[headerIdx] || []).map(h => String(h ?? '').trim());
    const objs = [];
    for (let r = headerIdx + 1; r < matrix.length; r++) {
        const row = matrix[r];
        if (!Array.isArray(row) || row.every(v => String(v ?? '').trim() === '')) continue;
        const obj = {};
        headers.forEach((h, i) => {
            if (h) obj[h] = row[i] !== undefined && row[i] !== null ? String(row[i]).trim() : '';
        });
        objs.push(obj);
    }
    return objs;
}

function pickContactCol(row, aliases, fallback = '') {
    const entries = Object.entries(row || {});
    for (const alias of aliases) {
        const target = normalizeContactColKey(alias);
        const found = entries.find(([k]) => normalizeContactColKey(k) === target);
        if (found && found[1] !== undefined && found[1] !== null && String(found[1]).trim() !== '') {
            return String(found[1]).trim();
        }
    }
    return fallback;
}

function parseDiscountsNoteToMap(rawStr) {
    const map = {};
    const text = String(rawStr || '').trim();
    if (!text) return map;
    text.split(/[,;]+/).forEach(part => {
        const m = part.trim().match(/^([A-Za-z0-9\s_-]+?)[\s:=]+(\d+(?:\.\d+)?)%?$/);
        if (m) {
            const key = m[1].trim();
            const val = parseFloat(m[2]);
            if (key && !isNaN(val) && val > 0) map[key] = val;
        }
    });
    return map;
}

function normalizeImportedContactRow(row, defaultCategory = 'Customer', seqOffset = 0) {
    const name = pickContactCol(row, ['Name', 'Company', 'Company Name', 'Customer Name', 'Supplier Name', '이름', '회사명', '거래처명', '성명']);
    if (!name) return null;

    const rawCat = pickContactCol(row, ['Category', 'Group', '구분', '카테고리'], defaultCategory).toLowerCase();
    let category = defaultCategory;
    if (rawCat.includes('cust') || rawCat.includes('고객')) category = 'Customer';
    else if (rawCat.includes('supp') || rawCat.includes('공급') || rawCat.includes('매입')) category = 'Supplier';
    else if (rawCat.includes('emp') || rawCat.includes('staff') || rawCat.includes('직원')) category = 'Employee';
    else if (rawCat.includes('oth') || rawCat.includes('기타')) category = 'Others';

    const validTypes = (typeof ERP_CARD_TYPES !== 'undefined' && ERP_CARD_TYPES[category]) ? ERP_CARD_TYPES[category] : ['Wholesale'];
    const rawCardType = pickContactCol(row, ['Card Type', 'Type', 'Sub Category', '세부분류', '분류'], validTypes[0]);
    const matchedType = validTypes.find(t => t.toLowerCase() === rawCardType.toLowerCase()) || rawCardType || validTypes[0];

    const rawCardId = pickContactCol(row, ['Card ID', 'CardID', 'Code', 'ID Code', '코드'], '');
    const prefix = (typeof CARD_ID_PREFIX !== 'undefined' && CARD_ID_PREFIX[category]) ? CARD_ID_PREFIX[category] : 'CF';
    const existingNums = contactsList
        .filter(c => (c.card_id || '').startsWith(prefix))
        .map(c => parseInt(String(c.card_id).replace(/\D/g, ''), 10))
        .filter(n => !isNaN(n));
    const baseNum = existingNums.length > 0 ? Math.max(...existingNums) + 1 : 1900300;
    const cardId = rawCardId || `${prefix}${baseNum + seqOffset}`;

    const rawStatus = pickContactCol(row, ['Status', '상태'], 'Active').toLowerCase();
    const status = (rawStatus === 'inactive' || rawStatus === 'no' || rawStatus === '비활성') ? 'Inactive' : 'Active';

    const rawAdmin = pickContactCol(row, ['Admin', 'Is Admin', '관리자'], '').toUpperCase();
    const isAdmin = rawAdmin === 'Y' || rawAdmin === 'YES' || rawAdmin === 'TRUE' || rawAdmin === '1';

    const discountNote = pickContactCol(row, ['Discounts', 'Discount Note', 'Discount', '할인율'], '');
    const empStartDate = category === 'Employee'
        ? normalizeEmployeeStartDate(pickContactCol(row, ['Start Date', 'Employment Start Date', 'Hire Date', '근무시작일', '입사일'], ''))
        : '';
    const discountsMap = category === 'Customer'
        ? parseDiscountsNoteToMap(discountNote)
        : (category === 'Employee' && empStartDate ? { _emp_start_date: empStartDate } : {});
    const empLevelRaw = pickContactCol(row, ['Employee Level', 'Permission Level', 'Level', 'Role', '권한'], '');
    const validLevels = ['Level A', 'Level B', 'Level C', 'Level D', 'Level E', 'Level F'];
    const empLevel = validLevels.includes(empLevelRaw) ? empLevelRaw : (isAdmin ? 'Level A' : 'Level C');

    const parseMoney = (val) => {
        const n = parseFloat(String(val || '').replace(/[$,\s]/g, ''));
        return isNaN(n) ? 0 : n;
    };

    const isEmpOrCust = category === 'Employee' || category === 'Customer';

    return {
        card_id: cardId,
        category,
        card_type: matchedType,
        name,
        phone: pickContactCol(row, ['Phone', 'Tel', 'Telephone', '전화번호', '연락처'], ''),
        fax: pickContactCol(row, ['Fax', '팩스'], ''),
        login_id: isEmpOrCust ? pickContactCol(row, ['ERP ID', 'Portal ID', 'ID', 'Login ID', 'User ID', '아이디'], '') : '',
        login_password: isEmpOrCust ? pickContactCol(row, ['ERP Password', 'Portal Password', 'Password', 'Login Password', '비밀번호'], '') : '',
        is_admin: category === 'Employee' ? (empLevel === 'Level A' || isAdmin) : false,
        role: category === 'Employee' ? empLevel : category,
        discounts: discountsMap,
        discount_rate: category === 'Customer' ? (discountsMap.FAA || 0) : 0,
        discount_note: category === 'Employee' ? empLevel : discountNote,
        address_type: pickContactCol(row, ['Address Type', '주소유형'], 'Office'),
        street: pickContactCol(row, ['Street', 'Address', 'Street Address', '주소'], ''),
        suburb: pickContactCol(row, ['Suburb', 'City', '지역'], '').toUpperCase(),
        state: pickContactCol(row, ['State', '주'], 'NSW').toUpperCase(),
        postcode: pickContactCol(row, ['Post Code', 'Postcode', 'Zip', '우편번호'], ''),
        remark: pickContactCol(row, ['Remark', 'Remarks', 'Note', 'Notes', '비고'], ''),
        ar_balance: category === 'Employee' ? 0 : parseMoney(pickContactCol(row, ['A/R Balance', 'AR Balance', 'Balance', '미수금'], '0')),
        credit_term: category === 'Employee' ? 0 : (parseInt(pickContactCol(row, ['Credit Term', 'Terms', '결제조건'], '0'), 10) || 0),
        credit_limit: category === 'Employee' ? 0 : parseMoney(pickContactCol(row, ['Credit Limit', '여신한도'], '0')),
        credit: category === 'Employee' ? 0 : parseMoney(pickContactCol(row, ['Credit', '크레딧'], '0')),
        abn: pickContactCol(row, ['ABN', 'ACN', 'Tax ID', '사업자번호'], ''),
        contact_name: pickContactCol(row, ['Contact Name', 'Contact', 'Attn', '담당자'], ''),
        contact_phone: pickContactCol(row, ['Contact Phone', 'Mobile', 'Cell', '담당자연락처', '휴대폰'], ''),
        email: pickContactCol(row, ['E-Mail', 'Email', 'Mail', '이메일'], ''),
        web: pickContactCol(row, ['Web', 'Website', 'URL', '웹사이트'], ''),
        status,
        logs: [{
            log: `Imported via Excel/CSV (${name})`,
            user_id: (window.ERPApp && window.ERPApp.getActiveEmployee) ? window.ERPApp.getActiveEmployee().login_id : 'jun',
            date: formatAuDateTime()
        }]
    };
}

function downloadContactsImportTemplateCsv() {
    const headers = [
        'Card ID', 'Category', 'Card Type', 'Name', 'Phone', 'Fax', 'ID', 'Admin',
        'Discounts', 'Address Type', 'Street', 'Suburb', 'State', 'Post Code', 'Remark',
        'A/R Balance', 'Credit Term', 'Credit Limit', 'Credit',
        'ABN', 'Contact Name', 'Contact Phone', 'E-Mail', 'Web', 'Status'
    ];
    const sample = [
        'CF1900301', selectedCategory || 'Customer', (ERP_CARD_TYPES[selectedCategory] && ERP_CARD_TYPES[selectedCategory][0]) || 'Wholesale',
        'SAMPLE BLINDS PTY LTD', '02 9123 4567', '', '', 'N',
        'FAA:10%, WA:10%', 'Office', '123 Factory Rd', 'SMITHFIELD', 'NSW', '2164', '',
        '0.0000', '30', '10000.0000', '0.0000',
        '12 345 678 901', 'John Smith', '0412 345 678', 'orders@example.com.au', 'www.example.com.au', 'Active'
    ];
    const csv = '\uFEFF' + [headers, sample].map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'GSWORLD_Contacts_Import_Template.csv';
    a.click();
    URL.revokeObjectURL(url);
}

async function applyImportedContacts(rows, mode = 'merge') {
    if (!Array.isArray(rows) || rows.length === 0) return { added: 0, updated: 0 };
    let added = 0;
    let updated = 0;

    const existingByCardId = new Map();
    const existingByCatName = new Map();
    contactsList.forEach(c => {
        if (c.card_id) existingByCardId.set(String(c.card_id).trim().toUpperCase(), c);
        if (c.name) existingByCatName.set(`${String(c.category || '').toUpperCase()}::${String(c.name).trim().toUpperCase()}`, c);
    });

    const toInsertCloud = [];
    const toUpdateCloud = [];
    const nowIso = new Date().toISOString();

    if (mode === 'replace') {
        const targetCats = new Set(rows.map(r => r.category));
        const idsToRemove = contactsList.filter(c => targetCats.has(c.category)).map(c => c.id);
        if (isCloudMode && supabaseClient && idsToRemove.length > 0) {
            const realIds = idsToRemove.filter(id => id && !String(id).startsWith('local-') && !String(id).startsWith('sample-'));
            for (let i = 0; i < realIds.length; i += 100) {
                try { await supabaseClient.from('contacts').delete().in('id', realIds.slice(i, i + 100)); } catch (_) {}
            }
        }
        contactsList = contactsList.filter(c => !targetCats.has(c.category));
        existingByCardId.clear();
        existingByCatName.clear();
    }

    rows.forEach((payload, idx) => {
        const cardKey = String(payload.card_id || '').trim().toUpperCase();
        const catNameKey = `${String(payload.category || '').toUpperCase()}::${String(payload.name || '').trim().toUpperCase()}`;
        const match = existingByCardId.get(cardKey) || existingByCatName.get(catNameKey) || null;

        if (match && mode === 'merge') {
            const merged = { ...match, ...payload, id: match.id, updated_at: nowIso };
            contactsList = contactsList.map(c => c.id === match.id ? merged : c);
            if (!String(match.id).startsWith('local-') && !String(match.id).startsWith('sample-')) {
                toUpdateCloud.push({ id: match.id, data: { ...payload, updated_at: nowIso } });
            } else {
                toInsertCloud.push(payload);
            }
            updated++;
        } else {
            const localRec = { ...payload, id: `local-imp-${Date.now()}-${idx}`, created_at: nowIso };
            contactsList.unshift(localRec);
            existingByCardId.set(cardKey, localRec);
            existingByCatName.set(catNameKey, localRec);
            toInsertCloud.push(payload);
            added++;
        }
    });

    saveLocalContacts(contactsList);

    if (isCloudMode && supabaseClient) {
        try {
            for (let i = 0; i < toInsertCloud.length; i += 50) {
                await supabaseClient.from('contacts').insert(toInsertCloud.slice(i, i + 50));
            }
            for (const upd of toUpdateCloud) {
                await supabaseClient.from('contacts').update(upd.data).eq('id', upd.id);
            }
            await loadContacts();
        } catch (err) {
            console.warn('[Contacts] Cloud import sync warning:', err);
            updateSummaryCounts();
            renderContactsTable();
        }
    } else {
        updateSummaryCounts();
        renderContactsTable();
    }

    notifyContactsChanged();
    return { added, updated };
}

function openContactsImportModal() {
    const prev = document.getElementById('contactsImportModalBackdrop');
    if (prev) prev.remove();

    let defaultCat = (selectedCategory && selectedCategory !== 'ALL') ? selectedCategory : 'Customer';
    let importMode = 'merge';
    let rawObjects = [];
    let parsedRows = [];
    let sourceLabel = '';

    const backdrop = document.createElement('div');
    backdrop.id = 'contactsImportModalBackdrop';
    backdrop.className = 'modal-backdrop';
    backdrop.style.zIndex = '1300';

    const recompute = () => {
        parsedRows = rawObjects
            .map((obj, idx) => normalizeImportedContactRow(obj, defaultCat, idx))
            .filter(Boolean);
    };

    const renderModal = () => {
        const preview = parsedRows.slice(0, 8);
        backdrop.innerHTML = `
            <div class="modal" style="max-width:780px; width:96%;">
                <div class="modal-header">
                    <h3>${tContacts('Import Contacts (Excel / CSV)', '연락처 가져오기 (Excel / CSV)')}</h3>
                    <button type="button" class="btn-close" id="btnContactsImpClose"><i data-lucide="x"></i></button>
                </div>
                <div class="modal-body" style="display:flex; flex-direction:column; gap:14px; max-height:74vh; overflow-y:auto;">
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
                        <div style="display:flex; align-items:center; gap:8px;">
                            <label style="font-size:12px; font-weight:700; color:var(--text-secondary);">${tContacts('Default Category:', '기본 카테고리:')}</label>
                            <select id="contactsImpDefaultCat" class="form-select" style="min-width:130px;">
                                ${['Customer', 'Supplier', 'Employee', 'Others'].map(c => `<option value="${c}" ${defaultCat === c ? 'selected' : ''}>${c}</option>`).join('')}
                            </select>
                        </div>
                        <button type="button" class="btn btn-secondary" id="btnContactsImpTemplate" style="padding:6px 12px; font-size:12px;">
                            <i data-lucide="file-spreadsheet"></i>
                            <span>${tContacts('Download Template CSV', '템플릿 CSV 다운로드')}</span>
                        </button>
                    </div>

                    <div id="contactsImpDropZone" style="border:2px dashed var(--primary-bright, #3b82f6); background:var(--primary-soft, rgba(37,99,235,0.08)); border-radius:12px; padding:18px; text-align:center; cursor:pointer;">
                        <input type="file" id="contactsImpFileInput" accept=".xlsx,.xls,.csv,.tsv,.txt" style="display:none;">
                        <div style="font-size:13.5px; font-weight:800; color:var(--primary-light, #2563eb); margin-bottom:4px;">
                            ${sourceLabel ? `✓ ${escapeHtml(sourceLabel)}` : tContacts('Click or drag & drop an Excel (.xlsx / .xls) or CSV file here', '여기를 클릭하거나 Excel(.xlsx / .xls) 또는 CSV 파일을 끌어다 놓으세요')}
                        </div>
                        <div style="font-size:11.5px; color:var(--text-muted);">
                            Columns: Card ID, Category, Card Type, Name, Phone, Contact Name, E-Mail, Street, Suburb, State, Post Code, ABN, Credit Term, Credit Limit, Discounts
                        </div>
                    </div>

                    <div>
                        <label style="display:block; font-size:12px; font-weight:700; color:var(--text-secondary); margin-bottom:5px;">
                            ${tContacts('Or paste Excel / CSV rows directly (Ctrl+C → Ctrl+V):', '또는 엑셀/CSV 내용을 직접 붙여넣기 (Ctrl+C → Ctrl+V):')}
                        </label>
                        <textarea id="contactsImpPasteArea" rows="3" placeholder="Name,Category,Card Type,Contact Name,Phone,E-Mail,Street,Suburb,State,Post Code" style="width:100%; font-family:var(--font-mono, monospace); font-size:11.5px; padding:8px; border-radius:8px; border:1px solid var(--border-strong); background:var(--surface-input); color:var(--text); resize:vertical;"></textarea>
                    </div>

                    <div style="display:flex; gap:16px; flex-wrap:wrap; align-items:center; background:var(--surface-subtle); border:1px solid var(--border); border-radius:10px; padding:10px 14px; font-size:12.5px;">
                        <span style="font-weight:800;">${tContacts('Import Mode:', '가져오기 방식:')}</span>
                        <label style="display:inline-flex; align-items:center; gap:6px; cursor:pointer; font-weight:600;">
                            <input type="radio" name="contactsImpMode" value="merge" ${importMode === 'merge' ? 'checked' : ''}>
                            <span>${tContacts('Merge / Upsert (Update matching & add new)', '병합 (일치 항목 업데이트 + 신규 추가)')}</span>
                        </label>
                        <label style="display:inline-flex; align-items:center; gap:6px; cursor:pointer; font-weight:600; color:var(--rose, #e11d48);">
                            <input type="radio" name="contactsImpMode" value="replace" ${importMode === 'replace' ? 'checked' : ''}>
                            <span>${tContacts('Replace Category (Clear & replace matching categories)', '카테고리 교체 (해당 카테고리 기존 데이터 대체)')}</span>
                        </label>
                    </div>

                    ${parsedRows.length > 0 ? `
                        <div>
                            <div style="font-size:12.5px; font-weight:800; color:var(--emerald, #059669); margin-bottom:6px;">
                                ✓ ${tContacts(`Ready to import ${parsedRows.length} contacts`, `${parsedRows.length}건의 연락처 확인 완료`)}
                                ${parsedRows.length > preview.length ? ` (${tContacts(`showing first ${preview.length}`, `상위 ${preview.length}건 미리보기`)})` : ''}
                            </div>
                            <div style="max-height:210px; overflow:auto; border:1px solid var(--border-strong); border-radius:8px;">
                                <table class="erp-table" style="font-size:11.5px; margin:0;">
                                    <thead>
                                        <tr>
                                            <th>Category</th>
                                            <th>Card ID</th>
                                            <th>Name</th>
                                            <th>Contact</th>
                                            <th>Phone</th>
                                            <th>Email</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        ${preview.map(r => `
                                            <tr>
                                                <td><span class="badge badge-${r.category.toLowerCase()}">${escapeHtml(r.category)}</span></td>
                                                <td><code>${escapeHtml(r.card_id)}</code></td>
                                                <td><strong>${escapeHtml(r.name)}</strong></td>
                                                <td>${escapeHtml(r.contact_name || '-')}</td>
                                                <td>${escapeHtml(r.phone || r.contact_phone || '-')}</td>
                                                <td>${escapeHtml(r.email || '-')}</td>
                                            </tr>
                                        `).join('')}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    ` : `
                        <div style="font-size:12px; color:var(--text-muted); text-align:center; padding:6px 0;">
                            ${tContacts('Select an Excel/CSV file or paste rows above to preview before importing.', '엑셀/CSV 파일을 선택하거나 위 입력란에 붙여넣으면 미리보기가 표시됩니다.')}
                        </div>
                    `}
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn btn-secondary" id="btnContactsImpCancel">${tContacts('Cancel', '취소')}</button>
                    <button type="button" class="btn btn-primary" id="btnContactsImpConfirm" ${parsedRows.length === 0 ? 'disabled style="opacity:0.5; cursor:not-allowed;"' : ''}>
                        <i data-lucide="upload"></i>
                        <span>${tContacts(`Import ${parsedRows.length} Contacts`, `${parsedRows.length}건 Import 실행`)}</span>
                    </button>
                </div>
            </div>
        `;

        const closeModal = () => backdrop.remove();
        backdrop.querySelector('#btnContactsImpClose')?.addEventListener('click', closeModal);
        backdrop.querySelector('#btnContactsImpCancel')?.addEventListener('click', closeModal);
        backdrop.querySelector('#btnContactsImpTemplate')?.addEventListener('click', downloadContactsImportTemplateCsv);

        backdrop.querySelector('#contactsImpDefaultCat')?.addEventListener('change', (e) => {
            defaultCat = e.target.value || 'Customer';
            recompute();
            renderModal();
        });

        backdrop.querySelectorAll('input[name="contactsImpMode"]').forEach(rad => {
            rad.addEventListener('change', (e) => {
                importMode = e.target.value === 'replace' ? 'replace' : 'merge';
            });
        });

        const handleFile = async (file) => {
            if (!file) return;
            sourceLabel = file.name;
            const lower = file.name.toLowerCase();
            try {
                if ((lower.endsWith('.xlsx') || lower.endsWith('.xls')) && window.XLSX) {
                    const buf = await file.arrayBuffer();
                    const wb = window.XLSX.read(buf, { type: 'array' });
                    const ws = wb.Sheets[wb.SheetNames[0]];
                    const matrix = window.XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });
                    rawObjects = contactsMatrixToObjects(matrix);
                } else if (lower.endsWith('.xlsx') || lower.endsWith('.xls')) {
                    alert(tContacts('Excel parser library is loading or offline. Please save as CSV or refresh.', '엑셀 파서가 로드되지 않았습니다. CSV로 저장하거나 새로고침 후 다시 시도해주세요.'));
                    return;
                } else {
                    const txt = await file.text();
                    rawObjects = contactsMatrixToObjects(parseDelimitedContactsText(txt));
                }
                recompute();
                renderModal();
            } catch (err) {
                console.error('[Contacts] Import parse error:', err);
                alert(tContacts('Failed to read file. Please check Excel (.xlsx) or CSV format.', '파일을 읽지 못했습니다. Excel(.xlsx) 또는 CSV 형식을 확인해주세요.'));
            }
        };

        const dropZone = backdrop.querySelector('#contactsImpDropZone');
        const fileInput = backdrop.querySelector('#contactsImpFileInput');
        if (dropZone && fileInput) {
            dropZone.addEventListener('click', () => fileInput.click());
            dropZone.addEventListener('dragover', (e) => { e.preventDefault(); dropZone.style.opacity = '0.85'; });
            dropZone.addEventListener('dragleave', () => { dropZone.style.opacity = '1'; });
            dropZone.addEventListener('drop', (e) => {
                e.preventDefault();
                dropZone.style.opacity = '1';
                const f = e.dataTransfer?.files?.[0];
                if (f) handleFile(f);
            });
            fileInput.addEventListener('change', (e) => {
                const f = e.target.files?.[0];
                if (f) handleFile(f);
            });
        }

        const pasteArea = backdrop.querySelector('#contactsImpPasteArea');
        if (pasteArea) {
            pasteArea.addEventListener('paste', () => {
                setTimeout(() => {
                    const txt = pasteArea.value || '';
                    if (!txt.trim()) return;
                    rawObjects = contactsMatrixToObjects(parseDelimitedContactsText(txt));
                    sourceLabel = `Pasted Data (${rawObjects.length} rows)`;
                    recompute();
                    renderModal();
                }, 30);
            });
        }

        const confirmBtn = backdrop.querySelector('#btnContactsImpConfirm');
        if (confirmBtn) {
            confirmBtn.addEventListener('click', async () => {
                if (parsedRows.length === 0) return;
                if (importMode === 'replace' && !confirm(tContacts(
                    `Replace existing contacts in the imported categories with these ${parsedRows.length} rows?`,
                    `가져온 카테고리의 기존 연락처를 삭제하고 ${parsedRows.length}건으로 교체하시겠습니까?`
                ))) return;
                confirmBtn.disabled = true;
                const res = await applyImportedContacts(parsedRows, importMode);
                closeModal();
                alert(tContacts(
                    `Import complete: ${res.added} added, ${res.updated} updated.`,
                    `가져오기 완료: 신규 ${res.added}건 추가, 기존 ${res.updated}건 업데이트`
                ));
            });
        }

        if (window.lucide) lucide.createIcons();
    };

    backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) backdrop.remove();
    });

    document.body.appendChild(backdrop);
    renderModal();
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
        const list = window.ContactsModule.getContacts();
        const found = list.find(c => c.card_id === cardId);
        if (found && String(found.category || '').trim().toLowerCase() === 'employee') {
            if (window.ERPApp && typeof window.ERPApp.switchModule === 'function') {
                window.ERPApp.switchModule('schedule', { tab: 'hr', subtab: 'staff' });
            } else {
                window.location.href = 'schedule.html?tab=hr&subtab=staff';
            }
            return;
        }
        if (!document.getElementById('contactModal')) {
            sessionStorage.setItem('gsworld_open_contact_card_id', cardId);
            if (window.ERPApp && typeof window.ERPApp.switchModule === 'function') {
                window.ERPApp.switchModule('contacts');
            } else {
                window.location.href = 'contacts.html';
            }
            return;
        }
        if (found) openContactModal(found);
    }
};
