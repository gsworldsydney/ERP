// ============================================================
// GSWORLD TOTAL ERP SYSTEM - Multi-Page & SPA Router, RBAC & Shell Controller
// File: js/app.js
// Supports dedicated per-menu HTML files:
//   index.html      -> Dashboard
//   contacts.html   -> 1. Contacts
//   orders.html     -> 2. Orders
//   workstatus.html -> 3. Work Status
//   inventory.html  -> 4. Inventory / BOM
//   accounting.html -> 5. Accounting & Sales
//   settings.html   -> 6. Settings
// ============================================================

(function (window) {
    'use strict';

    const ALL_MODULES = [
        'dashboard',
        'contacts',
        'orders',
        'workstatus',
        'inventory',
        'analysis',
        'accounting',
        'settings'
    ];

    const MODULE_PAGES = {
        dashboard: 'index.html',
        contacts: 'contacts.html',
        orders: 'orders.html',
        workstatus: 'workstatus.html',
        inventory: 'inventory.html',
        analysis: 'analysis.html',
        accounting: 'accounting.html',
        settings: 'settings.html'
    };

    function detectCurrentPageModule() {
        const bodyPage = document.body && document.body.dataset ? document.body.dataset.page : '';
        if (bodyPage && ALL_MODULES.includes(bodyPage.toLowerCase())) {
            return bodyPage.toLowerCase();
        }
        const path = (window.location.pathname || '').toLowerCase();
        for (const [mod, file] of Object.entries(MODULE_PAGES)) {
            if (path.endsWith('/' + file) || path.endsWith('\\' + file) || path === file) {
                return mod;
            }
        }
        return 'dashboard';
    }

    const STORAGE_KEY_EMPLOYEE_AUTH = 'gsworld_erp_employee_auth_v1';

    function buildLoginRedirectUrl() {
        const pathParts = (window.location.pathname || '').split(/[\\/]/);
        const currentFile = pathParts[pathParts.length - 1] || 'index.html';
        const nextTarget = currentFile + (window.location.search || '');
        return `login.html?next=${encodeURIComponent(nextTarget)}`;
    }

    // Immediate pre-paint redirect to dedicated login.html when unauthenticated
    (function enforceImmediateLoginRedirect() {
        try {
            const pathLower = (window.location.pathname || '').toLowerCase();
            if (pathLower.endsWith('login.html') || pathLower.endsWith('portal.html')) return;
            const rawAuth = sessionStorage.getItem(STORAGE_KEY_EMPLOYEE_AUTH);
            const parsed = rawAuth ? JSON.parse(rawAuth) : null;
            if (!parsed || (!parsed.login_id && !parsed.card_id && !parsed.email)) {
                document.documentElement.style.visibility = 'hidden';
                window.location.replace(buildLoginRedirectUrl());
            }
        } catch (_) {}
    })();

    let activeModule = 'dashboard';
    let activeEmployee = ERP_EMPLOYEE_ACCOUNTS[0];
    let isEmployeeAuthenticated = false;
    let adminOverride = false;

    function tApp(en, ko) {
        return window.L ? window.L(en, ko) : en;
    }

    function getAllStoredContacts() {
        let list = [];
        if (window.ContactsModule && typeof window.ContactsModule.getContacts === 'function') {
            list = window.ContactsModule.getContacts() || [];
        } else if (window.ERPState && typeof window.ERPState.getContacts === 'function') {
            list = window.ERPState.getContacts('ALL') || [];
        }
        try {
            const raw = localStorage.getItem('gsworld_erp_contacts_v2') || localStorage.getItem('gsworld_erp_contacts');
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed) && parsed.length > 0) {
                    const map = new Map();
                    (list || []).forEach(c => { if (c && c.card_id) map.set(c.card_id, c); });
                    parsed.forEach(c => { if (c && c.card_id) map.set(c.card_id, { ...(map.get(c.card_id) || {}), ...c }); });
                    list = Array.from(map.values());
                }
            }
        } catch (_) {}
        return Array.isArray(list) ? list : [];
    }

    function getStoredEmployeeCards() {
        return getAllStoredContacts().filter(
            c => c && (c.category === 'Employee' || String(c.card_id || '').toUpperCase().startsWith('EM'))
        );
    }

    async function syncEmployeeContactsFromSupabase() {
        if (!window.erpSupabaseClient) return;
        try {
            const { data, error } = await window.erpSupabaseClient
                .from('contacts')
                .select('*');
            if (!error && Array.isArray(data) && data.length > 0) {
                const current = getAllStoredContacts();
                const map = new Map();
                current.forEach(c => { if (c && c.card_id) map.set(c.card_id, c); });
                data.forEach(c => { if (c && c.card_id) map.set(c.card_id, { ...(map.get(c.card_id) || {}), ...c }); });
                const merged = Array.from(map.values());
                localStorage.setItem('gsworld_erp_contacts_v2', JSON.stringify(merged));
            }
        } catch (_) {}
    }

    function resolveEmployeeLevel(empCard) {
        const validLevels = ['Level A', 'Level B', 'Level C', 'Level D', 'Level E', 'Level F'];
        const candidates = [empCard?.employee_level, empCard?.role, empCard?.discount_note];
        for (const c of candidates) {
            const clean = String(c || '').trim();
            if (validLevels.includes(clean)) return clean;
        }
        const cardTypeStr = String(empCard?.card_type || '').toLowerCase();
        if (Boolean(empCard?.is_admin) || cardTypeStr.includes('admin') || cardTypeStr.includes('management')) return 'Level A';
        if (cardTypeStr.includes('accounting')) return 'Level B';
        if (cardTypeStr.includes('sales') || cardTypeStr.includes('office')) return 'Level C';
        if (cardTypeStr.includes('factory')) return 'Level F';
        return 'Level C';
    }

    function buildEmployeeAccountFromCard(empCard) {
        const level = resolveEmployeeLevel(empCard);
        const levelInfo = (typeof ERP_EMPLOYEE_LEVELS !== 'undefined' && ERP_EMPLOYEE_LEVELS[level])
            ? ERP_EMPLOYEE_LEVELS[level]
            : {
                level,
                allowed_views: ERP_ROLE_PERMISSIONS[level] || ALL_MODULES,
                default_view: level === 'Level F' ? 'workstatus' : 'dashboard',
                description: `${level} access`,
                description_ko: `${level} 권한 등급`,
                is_admin: level === 'Level A'
            };

        return {
            login_id: empCard.login_id || empCard.card_id,
            card_id: empCard.card_id,
            name: empCard.name,
            level,
            role: level,
            is_admin: Boolean(levelInfo.is_admin),
            role_label: empCard.card_type || level,
            allowed_views: levelInfo.allowed_views,
            default_view: levelInfo.default_view,
            description: levelInfo.description,
            description_ko: levelInfo.description_ko
        };
    }

    function getEmployeeAccount(loginIdOrRole) {
        const key = String(loginIdOrRole || 'admin').trim().toLowerCase();
        const allEmps = getStoredEmployeeCards();

        // 1. Prioritize Employee Contact Cards registered in 1. Contacts
        const empCard = (allEmps || []).find(c =>
            String(c.login_id || '').trim().toLowerCase() === key ||
            String(c.card_id || '').trim().toLowerCase() === key ||
            String(c.email || '').trim().toLowerCase() === key
        );
        if (empCard) {
            return buildEmployeeAccountFromCard(empCard);
        }

        // 2. Fallback to preset accounts if no matching Employee Contact Card exists
        const foundPreset = ERP_EMPLOYEE_ACCOUNTS.find(
            e => e.login_id.toLowerCase() === key || e.role.toLowerCase() === key
        );
        if (foundPreset) return foundPreset;

        if (allEmps.length > 0) {
            return buildEmployeeAccountFromCard(allEmps[0]);
        }

        return ERP_EMPLOYEE_ACCOUNTS[0];
    }

    async function authenticateEmployeeCredentials(loginIdRaw, passwordRaw) {
        const cleanId = String(loginIdRaw || '').trim();
        const inputPw = String(passwordRaw ?? '');

        if (!cleanId || !inputPw) {
            return {
                ok: false,
                errorEn: 'Please enter both your Employee Contact Card ID and Password.',
                errorKo: 'Employee Contact Card에 등록된 ID와 Password를 모두 입력해주세요.'
            };
        }

        await syncEmployeeContactsFromSupabase();
        const empCards = getStoredEmployeeCards();
        const lowerId = cleanId.toLowerCase();

        const matchedCard = empCards.find(c => {
            const cEmail = String(c.email || '').trim().toLowerCase();
            const cLoginId = String(c.login_id || '').trim().toLowerCase();
            const cCardId = String(c.card_id || '').trim().toLowerCase();
            return (cEmail && cEmail === lowerId) || (cLoginId && cLoginId === lowerId) || (cCardId && cCardId === lowerId);
        });

        if (matchedCard) {
            const savedPw = String(matchedCard.login_password ?? matchedCard.password_plain ?? matchedCard.password ?? '');
            if (!savedPw) {
                return {
                    ok: false,
                    errorEn: `Employee Card "${matchedCard.name}" (${matchedCard.card_id}) does not have a Password set yet.`,
                    errorKo: `"${matchedCard.name}" (${matchedCard.card_id}) 직원 카드에 비밀번호가 설정되어 있지 않습니다.`
                };
            }
            const isPasswordMatch = (inputPw === savedPw) || (savedPw === '••••' && inputPw === '1234');
            if (!isPasswordMatch) {
                return {
                    ok: false,
                    errorEn: 'Incorrect Password. Please check the Password in your Employee Contact Card.',
                    errorKo: '비밀번호(Password)가 일치하지 않습니다. Employee Contact Card의 비밀번호를 확인해주세요.'
                };
            }
            return {
                ok: true,
                employee: buildEmployeeAccountFromCard(matchedCard)
            };
        }

        // Fallback only when no Employee Contact Cards with login_id exist yet in DB
        const hasConfiguredEmployeeCards = empCards.some(c => String(c.login_id || '').trim());
        if (!hasConfiguredEmployeeCards) {
            const preset = ERP_EMPLOYEE_ACCOUNTS.find(e => e.login_id.toLowerCase() === lowerId || (lowerId === 'admin' && e.role === 'Admin'));
            if (preset && (inputPw === (preset.password_plain || '1234') || inputPw === 'admin')) {
                return {
                    ok: true,
                    employee: preset
                };
            }
        }

        return {
            ok: false,
            errorEn: `Employee ID "${cleanId}" was not found in Employee Contact Cards.`,
            errorKo: `입력하신 직원 ID("${cleanId}")로 등록된 Employee Contact Card를 찾을 수 없습니다.`
        };
    }

    function initGlobalSupabaseShell() {
        const STORAGE_KEY_SUPABASE = 'gsworld_erp_supabase_config';
        let cfg = null;
        try {
            const raw = localStorage.getItem(STORAGE_KEY_SUPABASE);
            if (raw) cfg = JSON.parse(raw);
        } catch (e) {}

        if ((!cfg || !cfg.url || !cfg.key) && typeof DEFAULT_SUPABASE_CONFIG !== 'undefined') {
            cfg = {
                url: DEFAULT_SUPABASE_CONFIG.url.trim().replace(/\/rest\/v1\/?$/i, '').replace(/\/+$/, ''),
                key: DEFAULT_SUPABASE_CONFIG.key.trim()
            };
            localStorage.setItem(STORAGE_KEY_SUPABASE, JSON.stringify(cfg));
        }

        const dot = document.querySelector('#dbStatusBadge .status-dot');
        const modeText = document.getElementById('dbModeText');
        const subText = document.getElementById('dbSubText');

        if (cfg && cfg.url && cfg.key && window.supabase) {
            if (!window.erpSupabaseClient) {
                const cleanUrl = cfg.url.trim().replace(/\/rest\/v1\/?$/i, '').replace(/\/+$/, '');
                window.erpSupabaseClient = window.supabase.createClient(cleanUrl, cfg.key.trim());
            }
            if (dot) dot.className = 'status-dot cloud';
            if (modeText) modeText.textContent = tApp('Supabase Connected', 'Supabase 연결됨');
            if (subText) subText.textContent = tApp('GSWORLD ERP Cloud Sync Active', 'GSWORLD ERP Cloud 연동 중');
        } else {
            if (dot) dot.className = 'status-dot local';
            if (modeText) modeText.textContent = tApp('Local Storage Mode', '로컬 스토리지 모드');
            if (subText) subText.textContent = tApp('Click to configure Supabase', '클릭하여 Supabase 설정');
        }

        const btnOpenDbConfig = document.getElementById('btnOpenDbConfig');
        const dbStatusBadge = document.getElementById('dbStatusBadge');
        const dbConfigModal = document.getElementById('dbConfigModal');
        const btnCloseDbModal = document.getElementById('btnCloseDbModal');
        const dbConfigForm = document.getElementById('dbConfigForm');
        const btnDisconnectDb = document.getElementById('btnDisconnectDb');

        const openModal = () => {
            if (!dbConfigModal) return;
            const urlIn = document.getElementById('supabaseUrl');
            const keyIn = document.getElementById('supabaseKey');
            if (urlIn && cfg) urlIn.value = cfg.url || '';
            if (keyIn && cfg) keyIn.value = cfg.key || '';
            dbConfigModal.classList.remove('hidden');
        };

        if (btnOpenDbConfig) btnOpenDbConfig.addEventListener('click', openModal);
        if (dbStatusBadge) dbStatusBadge.addEventListener('click', openModal);
        if (btnCloseDbModal && dbConfigModal) {
            btnCloseDbModal.addEventListener('click', () => dbConfigModal.classList.add('hidden'));
        }
        if (dbConfigForm && dbConfigModal) {
            dbConfigForm.addEventListener('submit', (e) => {
                e.preventDefault();
                const urlVal = (document.getElementById('supabaseUrl')?.value || '').trim();
                const keyVal = (document.getElementById('supabaseKey')?.value || '').trim();
                if (urlVal && keyVal) {
                    localStorage.setItem(STORAGE_KEY_SUPABASE, JSON.stringify({ url: urlVal, key: keyVal }));
                    window.erpSupabaseClient = null;
                    initGlobalSupabaseShell();
                    dbConfigModal.classList.add('hidden');
                }
            });
        }
        if (btnDisconnectDb && dbConfigModal) {
            btnDisconnectDb.addEventListener('click', () => {
                localStorage.removeItem(STORAGE_KEY_SUPABASE);
                window.erpSupabaseClient = null;
                if (dot) dot.className = 'status-dot local';
                if (modeText) modeText.textContent = tApp('Local Storage Mode', '로컬 스토리지 모드');
                dbConfigModal.classList.add('hidden');
            });
        }
    }

    function updateGlobalSidebarBadges() {
        try {
            const contacts = (window.ERPState && typeof window.ERPState.getContacts === 'function')
                ? window.ERPState.getContacts('ALL')
                : JSON.parse(localStorage.getItem('gsworld_erp_contacts_v2') || '[]');
            const orders = (window.ERPState && typeof window.ERPState.getOrders === 'function')
                ? window.ERPState.getOrders()
                : JSON.parse(localStorage.getItem('gsworld_erp_orders_v1') || '[]');
            const jobs = (window.ERPState && typeof window.ERPState.getJobs === 'function')
                ? window.ERPState.getJobs()
                : JSON.parse(localStorage.getItem('gsworld_erp_jobs_v1') || '[]');
            const inv = (window.ERPState && typeof window.ERPState.getInventory === 'function')
                ? window.ERPState.getInventory()
                : JSON.parse(localStorage.getItem('gsworld_erp_inventory_v1') || '[]');

            const pendingPortal = (orders || []).filter(o => o.source === 'Portal' && o.portal_status === 'Pending Approval');
            const lowStock = (inv || []).filter(i => {
                const s = Number(i.stock_qty || 0);
                const m = Number(i.min_qty || 0);
                const hasRacks = Array.isArray(i.rack_locations) && i.rack_locations.length > 0;
                if (!hasRacks && s === 0 && m === 0) return false;
                return m > 0 ? s <= m : (hasRacks && s <= 0);
            });
            const issues = (jobs || []).filter(j => j.has_issue);

            const navContacts = document.getElementById('navTotalContacts');
            if (navContacts) navContacts.textContent = String((contacts || []).length);

            const navOrders = document.getElementById('navBadgeOrders');
            if (navOrders) {
                navOrders.textContent = pendingPortal.length > 0
                    ? `${(orders || []).length} (${pendingPortal.length} New)`
                    : String((orders || []).length);
            }

            const navSalesRes = document.getElementById('navBadgeSalesResister');
            if (navSalesRes) {
                navSalesRes.textContent = String((orders || []).length);
            }

            const navPortalOrd = document.getElementById('navBadgePortalOrders');
            if (navPortalOrd) {
                navPortalOrd.textContent = String(pendingPortal.length);
                navPortalOrd.className = pendingPortal.length > 0 ? 'nav-badge badge-alert' : 'nav-badge';
            }

            const isDispatchedJob = (j) => {
                if (!j) return false;
                if (j.is_dispatched || j.current_stage === 'Dispatch' || j.stage === 'Dispatch' || j.current_stage === 'Dispatched' || j.current_stage === 'Completed') {
                    return true;
                }
                return Array.isArray(j.active_stages) && j.active_stages.length === 1 && j.active_stages[0] === 'Dispatch';
            };
            const activeWorkBoardJobs = (jobs || []).filter(j => !isDispatchedJob(j));

            const navJobs = document.getElementById('navBadgeJobs');
            if (navJobs) navJobs.textContent = String(activeWorkBoardJobs.length);

            const navWsBoard = document.getElementById('navBadgeWsBoard');
            if (navWsBoard) navWsBoard.textContent = String(activeWorkBoardJobs.length);

            const stageCounts = { Fabric: 0, Cutting: 0, Coating: 0, Assemble: 0, Packing: 0, Dispatch: 0 };
            (jobs || []).forEach(j => {
                let acts = [];
                if (Array.isArray(j.active_stages) && j.active_stages.length > 0) {
                    acts = j.active_stages;
                } else if (j.current_stage === 'Fabric & Cutting' || j.stage === 'Fabric & Cutting') {
                    acts = ['Fabric', 'Cutting'];
                } else {
                    const st = j.current_stage || j.stage || 'Fabric';
                    acts = (st === 'Fabric' && (!Array.isArray(j.stage_history) || j.stage_history.length <= 1))
                        ? ['Fabric', 'Cutting']
                        : [st];
                }
                acts.forEach(s => {
                    if (stageCounts[s] !== undefined) stageCounts[s]++;
                });
            });
            ['Fabric', 'Cutting', 'Coating', 'Assemble', 'Packing', 'Dispatch'].forEach(stKey => {
                const el = document.getElementById(`navBadgeWs${stKey}`);
                if (el) el.textContent = String(stageCounts[stKey] || 0);
            });

            const navInv = document.getElementById('navBadgeInventory');
            if (navInv) {
                navInv.textContent = lowStock.length > 0
                    ? `${lowStock.length} Low`
                    : String((inv || []).length);
            }

            const navInvStatus = document.getElementById('navBadgeInvStatus');
            if (navInvStatus) {
                navInvStatus.textContent = String((inv || []).length);
            }

            const navDash = document.getElementById('navBadgeDashboard');
            if (navDash) {
                navDash.textContent = String(lowStock.length + issues.length + pendingPortal.length);
            }
        } catch (err) {
            console.warn('[ERPApp] Badge update warning:', err);
        }
    }

    function updateLangButtonLabel() {
        const btn = document.getElementById('btnToggleLang');
        if (!btn) return;
        const lang = (window.ERPI18n && typeof window.ERPI18n.getLang === 'function')
            ? window.ERPI18n.getLang()
            : 'en';
        const label = btn.querySelector('.lang-label');
        const text = lang === 'ko' ? '한/EN' : 'EN/KR';
        if (label) {
            label.textContent = text;
        } else {
            btn.textContent = text;
        }
    }

    function ensureErpEmployeeLoginGate() {
        // Ensure User Profile Card exists inside sidebar directly under .brand
        const sidebar = document.querySelector('.sidebar');
        if (sidebar && !document.getElementById('sidebarUserCard')) {
            const brandEl = sidebar.querySelector('.brand');
            const userCard = document.createElement('div');
            userCard.className = 'sidebar-user-card';
            userCard.id = 'sidebarUserCard';
            userCard.innerHTML = `
                <div class="sidebar-user-avatar" id="erpSidebarUserAvatar">GS</div>
                <div class="sidebar-user-meta">
                    <div class="sidebar-user-name" id="erpSidebarUserName">-</div>
                    <div class="sidebar-user-level" id="activeRoleBadge">LEVEL A</div>
                </div>
                <button type="button" class="sidebar-logout-btn" id="btnErpStaffLogout" title="Logout" data-en-title="Logout" data-ko-title="로그아웃">
                    <i data-lucide="log-out"></i>
                    <span data-en="Logout" data-ko="로그아웃">Logout</span>
                </button>
            `;
            if (brandEl && brandEl.nextSibling) {
                sidebar.insertBefore(userCard, brandEl.nextSibling);
            } else if (brandEl) {
                sidebar.appendChild(userCard);
            }
        }

        const existingLogoutBtn = document.getElementById('btnErpStaffLogout');
        if (existingLogoutBtn && !existingLogoutBtn.dataset.boundLogout) {
            existingLogoutBtn.dataset.boundLogout = 'true';
            existingLogoutBtn.addEventListener('click', () => {
                isEmployeeAuthenticated = false;
                sessionStorage.removeItem(STORAGE_KEY_EMPLOYEE_AUTH);
                window.location.replace('login.html?logout=1');
            });
        }

        if (!document.getElementById('erpEmployeeLoginModal')) {
            const modalEl = document.createElement('div');
            modalEl.id = 'erpEmployeeLoginModal';
            modalEl.className = 'modal-backdrop hidden';
            modalEl.style.cssText = 'position:fixed;inset:0;background:#f5f5f5;z-index:9999;display:flex;align-items:center;justify-content:center;padding:48px 24px;';
            modalEl.innerHTML = `
                <div style="position:relative;width:100%;max-width:440px;padding:46px 44px 44px;background:#f7f7f7;border:1px dashed #cfcfd4;">
                    <div style="display:flex;align-items:center;justify-content:center;gap:11px;margin-bottom:34px;">
                        <div style="width:38px;height:38px;border-radius:10px;background:#0d0d0f;display:flex;align-items:center;justify-content:center;box-shadow:0 2px 6px rgba(0,0,0,0.16);">
                            <svg viewBox="0 0 24 24" width="22" height="22" fill="none">
                                <path d="M9.4 4.5H14.6L20 19.5H15.8L12 8.7L8.2 19.5H4L9.4 4.5Z" fill="#FFFFFF"/>
                                <path d="M12 12.6L14.3 19.5H9.7L12 12.6Z" fill="#FFFFFF" opacity="0.88"/>
                            </svg>
                        </div>
                        <span style="font-size:21px;font-weight:700;letter-spacing:-0.025em;color:#09090b;">GSWORLD</span>
                    </div>
                    <form id="erpEmployeeLoginForm" style="display:flex;flex-direction:column;gap:18px;" autocomplete="off">
                        <div style="display:flex;flex-direction:column;gap:7px;">
                            <label for="erpStaffLoginIdInput" style="font-weight:500;font-size:13.5px;color:#27272a;">Account</label>
                            <input type="text" id="erpStaffLoginIdInput" placeholder="Enter your account" required style="width:100%;height:44px;padding:0 14px;font-size:14.5px;border:1px solid #d4d4d8;border-radius:10px;background:#ffffff;color:#09090b;outline:none;">
                        </div>
                        <div style="display:flex;flex-direction:column;gap:7px;">
                            <label for="erpStaffLoginPwInput" style="font-weight:500;font-size:13.5px;color:#27272a;">Password</label>
                            <input type="password" id="erpStaffLoginPwInput" placeholder="••••••••" required style="width:100%;height:44px;padding:0 14px;font-size:14.5px;border:1px solid #d4d4d8;border-radius:10px;background:#ffffff;color:#09090b;outline:none;">
                        </div>
                        <div id="erpStaffLoginError" class="hidden" style="background:#fef2f2;border:1px solid #fecaca;color:#dc2626;font-size:12.5px;font-weight:600;padding:10px 12px;border-radius:9px;"></div>
                        <button type="submit" style="margin-top:6px;width:100%;height:46px;border:1px solid #09090b;border-radius:10px;background:linear-gradient(180deg,#303036 0%,#141417 55%,#09090b 100%);box-shadow:inset 0 1px 0 rgba(255,255,255,0.2),0 8px 18px -4px rgba(0,0,0,0.28),0 2px 5px rgba(0,0,0,0.14);color:#ffffff;font-size:14.5px;font-weight:600;cursor:pointer;">
                            Sign in
                        </button>
                    </form>
                </div>
            `;
            document.body.appendChild(modalEl);

            const loginForm = document.getElementById('erpEmployeeLoginForm');

            if (loginForm) {
                loginForm.addEventListener('submit', async (e) => {
                    e.preventDefault();
                    const idVal = document.getElementById('erpStaffLoginIdInput')?.value || '';
                    const pwVal = document.getElementById('erpStaffLoginPwInput')?.value ?? '';
                    const errEl = document.getElementById('erpStaffLoginError');

                    const authRes = await authenticateEmployeeCredentials(idVal, pwVal);
                    if (!authRes.ok || !authRes.employee) {
                        if (errEl) {
                            errEl.textContent = tApp(authRes.errorEn, authRes.errorKo);
                            errEl.classList.remove('hidden');
                        }
                        return;
                    }

                    if (errEl) errEl.classList.add('hidden');
                    isEmployeeAuthenticated = true;
                    sessionStorage.setItem(STORAGE_KEY_EMPLOYEE_AUTH, JSON.stringify({
                        login_id: authRes.employee.login_id,
                        card_id: authRes.employee.card_id || ''
                    }));

                    const pwInp = document.getElementById('erpStaffLoginPwInput');
                    if (pwInp) {
                        pwInp.value = '';
                        pwInp.type = 'password';
                    }

                    document.documentElement.style.visibility = 'visible';
                    const erpLayout = document.querySelector('.erp-layout');
                    if (erpLayout) erpLayout.style.visibility = 'visible';
                    modalEl.classList.add('hidden');

                    setEmployeeRole(authRes.employee.login_id, Boolean(authRes.employee.is_admin));
                });
            }
        }
    }

    function openErpEmployeeLoginModal() {
        window.location.replace(buildLoginRedirectUrl());
    }

    function applyRolePermissionsUI() {
        const allowedViews = adminOverride
            ? ALL_MODULES
            : (activeEmployee.allowed_views || ALL_MODULES);

        const roleBadge = document.getElementById('activeRoleBadge');
        const roleDesc = document.getElementById('activeRoleDesc');
        const roleSelect = document.getElementById('employeeRoleSelect');
        const overrideCheckbox = document.getElementById('chkAdminOverride');
        const staffText = document.getElementById('erpActiveStaffText');
        const sidebarNameEl = document.getElementById('erpSidebarUserName');
        const sidebarAvatarEl = document.getElementById('erpSidebarUserAvatar');

        const cleanDisplayName = String(activeEmployee.name || activeEmployee.login_id || 'Staff')
            .replace(/\s*\([^)]*\)\s*/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();

        if (sidebarNameEl) {
            sidebarNameEl.textContent = cleanDisplayName.toUpperCase();
            sidebarNameEl.title = `${cleanDisplayName} (${activeEmployee.login_id}${activeEmployee.card_id ? ' · ' + activeEmployee.card_id : ''})`;
        }

        if (sidebarAvatarEl) {
            const avatarUrl = activeEmployee.avatar || activeEmployee.photo || activeEmployee.img || '';
            if (avatarUrl) {
                sidebarAvatarEl.innerHTML = `<img src="${avatarUrl}" alt="${cleanDisplayName}">`;
            } else {
                const words = cleanDisplayName.split(/\s+/).filter(Boolean);
                const initials = words.length >= 2
                    ? `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase()
                    : cleanDisplayName.slice(0, 2).toUpperCase();
                sidebarAvatarEl.textContent = initials || 'GS';
            }
        }

        if (staffText) {
            const cardSuffix = activeEmployee.card_id ? ` · ${activeEmployee.card_id}` : '';
            staffText.textContent = `${activeEmployee.name} (ID: ${activeEmployee.login_id}${cardSuffix})`;
        }

        if (roleSelect && roleSelect.value !== activeEmployee.login_id) {
            roleSelect.value = activeEmployee.login_id;
        }
        if (overrideCheckbox) {
            overrideCheckbox.checked = adminOverride;
        }

        if (roleBadge) {
            const levelKey = activeEmployee.level || activeEmployee.role || 'Level A';
            roleBadge.textContent = `${String(levelKey).toUpperCase()}${adminOverride && levelKey !== 'Level A' ? ' · ALL' : ''}`;
        }

        if (roleDesc) {
            roleDesc.textContent = tApp(activeEmployee.description || '', activeEmployee.description_ko || activeEmployee.description || '');
        }

        document.querySelectorAll('#sidebarNavMenu .nav-item[data-module]').forEach(navEl => {
            const mod = navEl.dataset.module;
            if (allowedViews.includes(mod)) {
                navEl.classList.remove('hidden');
                navEl.classList.remove('disabled');
            } else {
                navEl.classList.add('hidden');
            }
            if (mod === activeModule) {
                navEl.classList.add('active');
            } else {
                navEl.classList.remove('active');
            }
        });

        const invSecHeader = document.getElementById('navSectionInventory');
        if (invSecHeader) {
            invSecHeader.style.display = (allowedViews.includes('inventory') || allowedViews.includes('analysis')) ? '' : 'none';
        }

        const ordersSubmenu = document.getElementById('navSubmenuOrders');
        if (ordersSubmenu) {
            if (!allowedViews.includes('orders')) {
                ordersSubmenu.classList.remove('expanded');
                ordersSubmenu.style.display = 'none';
            } else {
                ordersSubmenu.style.display = '';
                ordersSubmenu.classList.toggle('expanded', activeModule === 'orders');
            }
        }

        const wsSubmenu = document.getElementById('navSubmenuWorkstatus');
        if (wsSubmenu) {
            if (!allowedViews.includes('workstatus')) {
                wsSubmenu.classList.remove('expanded');
                wsSubmenu.style.display = 'none';
            } else {
                wsSubmenu.style.display = '';
                wsSubmenu.classList.toggle('expanded', activeModule === 'workstatus');
            }
        }

        const invSubmenu = document.getElementById('navSubmenuInventory');
        if (invSubmenu) {
            if (!allowedViews.includes('inventory')) {
                invSubmenu.classList.remove('expanded');
                invSubmenu.style.display = 'none';
            } else {
                invSubmenu.style.display = '';
                invSubmenu.classList.toggle('expanded', activeModule === 'inventory');
            }
        }

        if (!allowedViews.includes(activeModule)) {
            const targetView = allowedViews.includes(activeEmployee.default_view)
                ? activeEmployee.default_view
                : (allowedViews[0] || 'dashboard');
            switchModule(targetView);
        }
    }

    function setEmployeeRole(loginIdOrRole, overrideFlag = adminOverride) {
        activeEmployee = getEmployeeAccount(loginIdOrRole);
        adminOverride = Boolean(overrideFlag);

        if (window.ERPState) {
            if (typeof window.ERPState.setCurrentUser === 'function') {
                window.ERPState.setCurrentUser(activeEmployee.login_id, adminOverride);
            }
            if (typeof window.ERPState.setAdminOverride === 'function') {
                window.ERPState.setAdminOverride(adminOverride);
            }
        }

        const newLogUserId = document.getElementById('newLogUserId');
        if (newLogUserId) {
            newLogUserId.value = activeEmployee.login_id;
        }

        applyRolePermissionsUI();
        window.dispatchEvent(new CustomEvent('erp-role-changed', { detail: { employee: activeEmployee } }));
        renderActiveModule();
        updateGlobalSidebarBadges();
    }

    function switchModule(moduleName) {
        const cleanMod = String(moduleName || 'dashboard').replace(/^#/, '').toLowerCase();
        if (!ALL_MODULES.includes(cleanMod)) return;

        const allowedViews = adminOverride
            ? ALL_MODULES
            : (activeEmployee.allowed_views || ALL_MODULES);

        if (!allowedViews.includes(cleanMod)) {
            alert(tApp(
                `Current account (${activeEmployee.name} — ${activeEmployee.role}) does not have access to [${cleanMod.toUpperCase()}]. Enable 'View All Menus' or switch to an Admin account.`,
                `현재 계정(${activeEmployee.name} — ${activeEmployee.role}) 권한으로는 [${cleanMod.toUpperCase()}] 메뉴에 접근할 수 없습니다.`
            ));
            return;
        }

        const targetSec = document.getElementById(`view-${cleanMod}`);
        if (!targetSec && MODULE_PAGES[cleanMod]) {
            window.location.href = MODULE_PAGES[cleanMod];
            return;
        }

        activeModule = cleanMod;

        ALL_MODULES.forEach(mod => {
            const sec = document.getElementById(`view-${mod}`);
            if (sec) {
                if (mod === activeModule) {
                    sec.classList.remove('hidden');
                } else {
                    sec.classList.add('hidden');
                }
            }
        });

        document.querySelectorAll('#sidebarNavMenu .nav-item[data-module]').forEach(navEl => {
            if (navEl.dataset.module === activeModule) {
                navEl.classList.add('active');
            } else {
                navEl.classList.remove('active');
            }
        });

        renderActiveModule();
        updateGlobalSidebarBadges();
        if (window.lucide) lucide.createIcons();
    }

    function renderActiveModule() {
        try {
            if (activeModule === 'dashboard' && window.DashboardModule?.render) {
                window.DashboardModule.render();
            } else if (activeModule === 'contacts' && window.ContactsModule?.render) {
                window.ContactsModule.render();
            } else if (activeModule === 'orders' && window.OrdersModule?.render) {
                window.OrdersModule.render();
            } else if (activeModule === 'workstatus' && window.WorkStatusModule?.render) {
                window.WorkStatusModule.render();
            } else if (activeModule === 'inventory' && window.InventoryModule?.render) {
                window.InventoryModule.render();
            } else if (activeModule === 'analysis' && window.AnalysisModule?.render) {
                window.AnalysisModule.render();
            } else if (activeModule === 'accounting' && window.AccountingModule?.render) {
                window.AccountingModule.render();
            } else if (activeModule === 'settings' && window.SettingsModule?.render) {
                window.SettingsModule.render();
            }
        } catch (err) {
            console.error(`Error rendering module [${activeModule}]:`, err);
        }
    }

    function refreshAllModules() {
        try { window.ContactsModule?.render?.(); } catch (e) { console.error(e); }
        try { window.DashboardModule?.render?.(); } catch (e) { console.error(e); }
        try { window.OrdersModule?.render?.(); } catch (e) { console.error(e); }
        try { window.WorkStatusModule?.render?.(); } catch (e) { console.error(e); }
        try { window.InventoryModule?.render?.(); } catch (e) { console.error(e); }
        try { window.AnalysisModule?.render?.(); } catch (e) { console.error(e); }
        try { window.AccountingModule?.render?.(); } catch (e) { console.error(e); }
        try { window.SettingsModule?.render?.(); } catch (e) { console.error(e); }
        updateLangButtonLabel();
        updateGlobalSidebarBadges();
        if (window.lucide) lucide.createIcons();
    }

    function clearAllBusinessData() {
        if (!confirm(tApp(
            'Are you sure you want to clear all Contacts, Orders, Work Orders, Inventory, and Payment records to empty state?',
            '모든 연락처, 오더, 작업지시서, 재고 및 결제 데이터를 빈 상태로 초기화하시겠습니까?'
        ))) return;

        if (window.ERPState && typeof window.ERPState.clearAllData === 'function') {
            window.ERPState.clearAllData();
        } else {
            [
                'gsworld_erp_contacts_v2',
                'gsworld_erp_orders_v1',
                'gsworld_erp_orders',
                'gsworld_erp_jobs_v1',
                'gsworld_erp_jobs',
                'gsworld_erp_inventory_v1',
                'gsworld_erp_inventory',
                'gsworld_erp_inventory_tx_v1',
                'gsworld_erp_payments_v1'
            ].forEach(k => localStorage.setItem(k, JSON.stringify([])));
            if (window.ERPState && typeof window.ERPState.reloadFromStorage === 'function') {
                window.ERPState.reloadFromStorage();
            }
        }
        refreshAllModules();
        window.dispatchEvent(new CustomEvent('erp-data-changed', { detail: { source: 'clear-all' } }));
    }

    function bindShellEvents() {
        document.querySelectorAll('#sidebarNavMenu .nav-item[data-module]').forEach(navEl => {
            navEl.addEventListener('click', (e) => {
                const mod = navEl.dataset.module;
                if (!mod) return;
                const targetSec = document.getElementById(`view-${mod}`);
                if (targetSec) {
                    e.preventDefault();
                    if (mod === 'orders') {
                        const ordersSub = document.getElementById('navSubmenuOrders');
                        if (ordersSub) ordersSub.classList.toggle('expanded');
                    } else if (mod === 'workstatus') {
                        const wsSub = document.getElementById('navSubmenuWorkstatus');
                        if (wsSub) wsSub.classList.toggle('expanded');
                    } else if (mod === 'inventory') {
                        const invSub = document.getElementById('navSubmenuInventory');
                        if (invSub) invSub.classList.toggle('expanded');
                    } else {
                        switchModule(mod);
                    }
                } else {
                    // Check RBAC before allowing multi-page navigation
                    const allowedViews = adminOverride
                        ? ALL_MODULES
                        : (activeEmployee.allowed_views || ALL_MODULES);
                    if (!allowedViews.includes(mod)) {
                        e.preventDefault();
                        alert(tApp(
                            `Current account (${activeEmployee.name} — ${activeEmployee.role}) does not have access to [${mod.toUpperCase()}]. Enable 'View All Menus' or switch to an Admin account.`,
                            `현재 계정(${activeEmployee.name} — ${activeEmployee.role}) 권한으로는 [${mod.toUpperCase()}] 메뉴에 접근할 수 없습니다.`
                        ));
                    }
                }
            });
        });

        const roleSelect = document.getElementById('employeeRoleSelect');
        if (roleSelect) {
            roleSelect.addEventListener('change', (e) => {
                setEmployeeRole(e.target.value, adminOverride);
            });
        }

        const chkOverride = document.getElementById('chkAdminOverride');
        if (chkOverride) {
            chkOverride.addEventListener('change', (e) => {
                adminOverride = Boolean(e.target.checked);
                setEmployeeRole(activeEmployee.login_id, adminOverride);
            });
        }

        const btnToggleLang = document.getElementById('btnToggleLang');
        if (btnToggleLang && !btnToggleLang.dataset.boundLangToggle) {
            btnToggleLang.dataset.boundLangToggle = '1';
            btnToggleLang.addEventListener('click', () => {
                if (window.ERPI18n && typeof window.ERPI18n.toggleLang === 'function') {
                    window.ERPI18n.toggleLang();
                }
                updateLangButtonLabel();
            });
        }

        window.addEventListener('erp-language-changed', () => {
            applyRolePermissionsUI();
            updateLangButtonLabel();
            refreshAllModules();
        });

        window.addEventListener('erp-data-changed', () => {
            if (isEmployeeAuthenticated && activeEmployee) {
                activeEmployee = getEmployeeAccount(activeEmployee.login_id || activeEmployee.card_id);
                applyRolePermissionsUI();
            }
            updateGlobalSidebarBadges();
        });
    }

    async function syncGlobal3dInventoryOnStartup() {
        try {
            if (!window.ERPState) return;
            if (window.InventoryModule && typeof window.InventoryModule.syncFrom3dMapDb === 'function') {
                return;
            }
            const sbClient = window.erpSupabaseClient;
            if (!sbClient) return;
            const [rackRes, profRes, invRes, profCatRes, partCatRes, catRes] = await Promise.all([
                sbClient.from('racks').select('*').order('sort_order', { ascending: true }),
                sbClient.from('profiles').select('*').range(0, 4999),
                sbClient.from('rack_inventory').select('*').range(0, 4999),
                sbClient.from('profile_catalog').select('*').order('item_no', { ascending: true }).range(0, 4999),
                sbClient.from('part_catalog').select('*').order('item_no', { ascending: true }).range(0, 4999),
                sbClient.from('catalog_items').select('*').order('item_no', { ascending: true }).range(0, 4999)
            ]);
            const hasRacks = !rackRes.error && Array.isArray(rackRes.data) && rackRes.data.length > 0;
            const hasProfCat = !profCatRes.error && Array.isArray(profCatRes.data) && profCatRes.data.length > 0;
            const hasPartCat = !partCatRes.error && Array.isArray(partCatRes.data) && partCatRes.data.length > 0;
            const hasLegacyCat = !catRes.error && Array.isArray(catRes.data) && catRes.data.length > 0;
            if (!hasRacks && !hasProfCat && !hasPartCat && !hasLegacyCat) return;

            const profMap = new Map();
            (profRes.data || []).forEach(pr => {
                if (pr && pr.code) profMap.set(String(pr.code).trim().toUpperCase(), pr);
            });
            const profileRows = hasProfCat
                ? profCatRes.data.map(r => ({ ...r, item_type: 'PROFILE' }))
                : (hasLegacyCat ? catRes.data.filter(c => String(c.item_type || 'PROFILE').toUpperCase() !== 'PART') : []);
            const partRows = hasPartCat
                ? partCatRes.data.map(r => ({ ...r, item_type: 'PART' }))
                : (hasLegacyCat ? catRes.data.filter(c => String(c.item_type || '').toUpperCase() === 'PART') : []);
            const catList = [...profileRows, ...partRows];
            const catMap = new Map();
            catList.forEach(c => {
                if (c && c.code) catMap.set(String(c.code).trim().toUpperCase(), c);
            });
            const rackMap = new Map();
            (rackRes.data || []).forEach(r => rackMap.set(r.id, r));

            const grouped = new Map();

            catList.forEach(cat => {
                const code = String(cat.code || '').trim();
                if (!code) return;
                const skuKey = code.toUpperCase();
                if (grouped.has(skuKey)) return;
                const itemType = String(cat.item_type || cat.type || 'PROFILE').toUpperCase() === 'PART' ? 'PART' : 'PROFILE';
                const partSize = itemType === 'PART' ? String(cat.size || cat.length || '-').trim() : '';
                grouped.set(skuKey, {
                    id: itemType === 'PART' ? `inv-part-${skuKey.replace(/[^A-Z0-9_-]/gi, '_')}` : `inv-3d-${skuKey.replace(/[^A-Z0-9_-]/gi, '_')}`,
                    sku: code,
                    item_no: Number(cat.item_no || cat.no) || 0,
                    name: cat.part_name_eng || code,
                    oztech_name: cat.oztech_name || '',
                    product_group: cat.product || '',
                    part_type: itemType === 'PART' ? (cat.part_type || 'PART') : 'PROFILE',
                    category: cat.category || (itemType === 'PART' ? 'Hardware & Brackets' : 'Extrusions / Aluminium Profiles'),
                    item_type: itemType,
                    in_master_catalog: true,
                    active: cat.active || 'YES',
                    colour: cat.colour || '-',
                    size: partSize,
                    length_mm: itemType === 'PART' ? '-' : (cat.length || '-'),
                    unit: cat.unit || 'EA',
                    stock_qty: itemType === 'PART' ? Math.max(0, Number(cat.stock_qty) || 0) : 0,
                    min_qty: itemType === 'PART' ? Math.max(0, Number(cat.min_qty) || 0) : 0,
                    unit_cost: Number(cat.unit_cost) || (itemType === 'PART' ? 15.00 : 38.00),
                    supplier_card_id: cat.manufacture || cat.made_in || 'SP2000102',
                    made_in: cat.made_in || '',
                    manufacture: cat.manufacture || '',
                    location: itemType === 'PART' ? (cat.location || 'Parts Shelf') : 'Unassigned',
                    img: cat.img || '',
                    locs: [],
                    rack_locations: [],
                    source_3d: itemType !== 'PART',
                    source_part_db: itemType === 'PART'
                });
            });

            (invRes.data || []).forEach(inv => {
                if (!inv || !inv.rack_id) return;
                const master = profMap.get(String(inv.profile_code || '').trim().toUpperCase());
                const rawCode = String(master ? master.code : inv.profile_code || '').trim();
                const cleanCode = rawCode.startsWith('__AUTO__') ? '' : rawCode;
                const sku = cleanCode || (master ? master.name : '');
                if (!sku) return;
                const skuKey = sku.toUpperCase();
                const cat = catMap.get(skuKey);
                const rack = rackMap.get(inv.rack_id);
                const rackCode = rack ? (rack.code_label || rack.id) : inv.rack_id;
                const tierLabel = inv.layer_label || `L${Number(inv.tier) || 1}`;
                const qty = Math.max(0, Number(inv.qty) || 0);
                const minQty = Math.max(0, Number(inv.min_qty ?? (master ? master.default_min_qty : 0)) || 0);

                if (!grouped.has(skuKey)) {
                    const itemType = (cat && cat.item_type === 'PART') ? 'PART' : 'PROFILE';
                    grouped.set(skuKey, {
                        id: `inv-3d-${skuKey.replace(/[^A-Z0-9_-]/gi, '_')}`,
                        sku: sku,
                        item_no: cat ? (Number(cat.item_no) || 0) : 9999,
                        name: (cat && cat.part_name_eng) || (master ? master.name : sku),
                        oztech_name: (cat && cat.oztech_name) || '',
                        product_group: (cat && cat.product) || '',
                        category: itemType === 'PART' ? 'Hardware & Brackets' : 'Extrusions / Aluminium Profiles',
                        item_type: itemType,
                        in_master_catalog: Boolean(cat),
                        active: (cat && cat.active) || 'YES',
                        unit: 'EA',
                        stock_qty: 0,
                        min_qty: minQty,
                        unit_cost: itemType === 'PART' ? 15.00 : 38.00,
                        supplier_card_id: (cat && (cat.manufacture || cat.made_in)) || 'SP2000102',
                        locs: [],
                        rack_locations: [],
                        source_3d: true
                    });
                }
                const entry = grouped.get(skuKey);
                if (entry.item_type === 'PART' && hasPartCat) return;
                entry.stock_qty = Number((entry.stock_qty + qty).toFixed(2));
                if (minQty > entry.min_qty) entry.min_qty = minQty;
                entry.locs.push(`${rackCode}·${tierLabel}(${qty})`);
                entry.rack_locations.push({ rack_id: inv.rack_id, rack_code: rackCode, tier: Number(inv.tier) || 1, tier_label: tierLabel, qty });
            });

            if (grouped.size > 0) {
                const synced = Array.from(grouped.values()).map(e => window.ERPState._computeInventoryStatus({
                    ...e,
                    location: e.item_type === 'PART'
                        ? (e.location || 'Parts Shelf')
                        : (e.locs.length > 0 ? e.locs.join(', ') : 'Unassigned')
                }));
                window.ERPState.inventory = synced;
                window.ERPState.saveAll({ source: '3d-map-global-sync', count: synced.length });
                updateGlobalSidebarBadges();
            }
        } catch (_) {}
    }

    async function syncGlobalOrdersFromSupabaseOnStartup() {
        try {
            if (!window.ERPState) return;
            const sbClient = window.erpSupabaseClient;
            if (!sbClient) return;

            const { data: snapData, error: snapErr } = await sbClient
                .from('erp_settings')
                .select('setting_value,updated_at')
                .eq('setting_key', 'orders_full_snapshot_v1')
                .maybeSingle();

            const hasSnap = !snapErr && snapData && snapData.setting_value && Array.isArray(snapData.setting_value.orders);
            const snapOrders = hasSnap ? snapData.setting_value.orders : [];

            const { data: tableOrders, error: tableErr } = await sbClient
                .from('orders')
                .select('*')
                .order('created_at', { ascending: false });

            if (!hasSnap && (tableErr || !Array.isArray(tableOrders))) return;

            const localOrders = typeof window.ERPState.getOrders === 'function'
                ? (window.ERPState.getOrders() || [])
                : [];
            const localByNo = new Map();
            localOrders.forEach(o => {
                const key = o && String(o.order_no || o.sales_no || '').trim().toUpperCase();
                if (key) localByNo.set(key, o);
            });

            const mergedByNo = new Map();
            snapOrders.forEach(o => {
                const key = o && String(o.order_no || o.sales_no || '').trim().toUpperCase();
                if (!key) return;
                const localMatch = localByNo.get(key);
                const cloudTs = Date.parse(o.updated_at || o.created_at || '') || 0;
                const localTs = localMatch ? (Date.parse(localMatch.updated_at || localMatch.created_at || '') || 0) : 0;
                mergedByNo.set(key, (localMatch && localTs > cloudTs) ? localMatch : o);
            });

            (Array.isArray(tableOrders) ? tableOrders : []).forEach(ro => {
                const key = ro && String(ro.order_no || ro.sales_no || '').trim().toUpperCase();
                if (key && !mergedByNo.has(key)) {
                    const localMatch = localByNo.get(key);
                    mergedByNo.set(key, localMatch || {
                        ...ro,
                        sales_no: ro.sales_no || ro.order_no
                    });
                }
            });

            const snapUpdatedTs = (snapData && snapData.updated_at) ? (Date.parse(snapData.updated_at) || 0) : 0;
            localOrders.forEach(o => {
                const key = o && String(o.order_no || o.sales_no || '').trim().toUpperCase();
                if (!key || mergedByNo.has(key)) return;
                const createdTs = Date.parse(o.created_at || o.updated_at || '') || 0;
                if (!hasSnap || (snapUpdatedTs > 0 && createdTs > snapUpdatedTs + 2000)) {
                    mergedByNo.set(key, o);
                }
            });

            const mergedOrders = Array.from(mergedByNo.values());
            const prevKeys = localOrders.map(o => String(o?.order_no || o?.sales_no || '')).join('|');
            const nextKeys = mergedOrders.map(o => String(o?.order_no || o?.sales_no || '')).join('|');

            if (prevKeys !== nextKeys || mergedOrders.length !== localOrders.length) {
                window.ERPState.orders = mergedOrders;
                const aliveOrderNos = new Set(mergedOrders.map(o => String(o.order_no || o.sales_no || '').trim().toUpperCase()).filter(Boolean));
                const aliveJobNos = new Set();
                mergedOrders.forEach(o => {
                    if (o.job_no) String(o.job_no).split(',').map(s => s.trim()).filter(Boolean).forEach(j => aliveJobNos.add(j));
                    if (Array.isArray(o.items)) o.items.forEach(it => { if (it && it.job_no) aliveJobNos.add(String(it.job_no).trim()); });
                });
                const curJobs = Array.isArray(window.ERPState.jobs) ? window.ERPState.jobs : [];
                const prunedJobs = curJobs.filter(j => {
                    if (!j) return false;
                    const baseOrd = String(j.order_no || '').replace(/-#\d+$/i, '').trim().toUpperCase();
                    const sNo = String(j.sales_no || '').trim().toUpperCase();
                    return (baseOrd && aliveOrderNos.has(baseOrd))
                        || (sNo && aliveOrderNos.has(sNo))
                        || (j.job_no && aliveJobNos.has(String(j.job_no).trim()));
                });
                window.ERPState.jobs = prunedJobs;
                try {
                    localStorage.setItem('gsworld_erp_jobs_v2', JSON.stringify(prunedJobs));
                    localStorage.setItem('gsworld_jobs', JSON.stringify(prunedJobs));
                } catch (_) {}
                window.ERPState.saveAll({ source: 'global-orders-cloud-sync', count: mergedOrders.length });
                updateGlobalSidebarBadges();
            }
        } catch (_) {}
    }

    document.addEventListener('DOMContentLoaded', async () => {
        activeModule = detectCurrentPageModule();

        initGlobalSupabaseShell();
        ensureErpEmployeeLoginGate();
        bindShellEvents();
        syncGlobal3dInventoryOnStartup();
        syncGlobalOrdersFromSupabaseOnStartup();

        if (window.ContactsModule && typeof window.ContactsModule.init === 'function') {
            await window.ContactsModule.init();
        } else {
            await syncEmployeeContactsFromSupabase();
        }

        // Check authenticated Employee session in sessionStorage
        let restoredAuth = null;
        try {
            const rawAuth = sessionStorage.getItem(STORAGE_KEY_EMPLOYEE_AUTH);
            if (rawAuth) restoredAuth = JSON.parse(rawAuth);
        } catch (_) {}

        if (restoredAuth && (restoredAuth.login_id || restoredAuth.card_id || restoredAuth.email)) {
            isEmployeeAuthenticated = true;
            activeEmployee = getEmployeeAccount(restoredAuth.login_id || restoredAuth.card_id || restoredAuth.email);
            adminOverride = Boolean(activeEmployee.is_admin);
            document.documentElement.style.visibility = 'visible';
            const erpLayout = document.querySelector('.erp-layout');
            if (erpLayout) erpLayout.style.visibility = 'visible';
        } else {
            isEmployeeAuthenticated = false;
            openErpEmployeeLoginModal();
            return;
        }

        refreshAllModules();
        applyRolePermissionsUI();
        window.dispatchEvent(new CustomEvent('erp-role-changed', { detail: { employee: activeEmployee } }));
        updateLangButtonLabel();
        switchModule(activeModule);

        if (window.lucide) lucide.createIcons();
    });

    window.ERPApp = {
        switchModule,
        setEmployeeRole,
        getActiveEmployee: () => activeEmployee,
        toggleAdminOverride: (val) => setEmployeeRole(activeEmployee.login_id, val),
        clearAllBusinessData,
        refreshAll: refreshAllModules,
        MODULE_PAGES
    };
})(window);
