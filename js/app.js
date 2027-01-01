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
        'settings',
        'schedule'
    ];

    const MODULE_PAGES = {
        dashboard: 'index.html',
        contacts: 'contacts.html',
        orders: 'orders.html',
        workstatus: 'workstatus.html',
        inventory: 'inventory.html',
        analysis: 'analysis.html',
        accounting: 'accounting.html',
        settings: 'settings.html',
        schedule: 'schedule.html'
    };

    const MODULE_TITLES = {
        dashboard: 'Dashboard — GSWORLD TOTAL ERP SYSTEM',
        contacts: '1. Contacts — GSWORLD TOTAL ERP SYSTEM',
        orders: '2. Orders — GSWORLD TOTAL ERP SYSTEM',
        workstatus: '3. Job Status — GSWORLD TOTAL ERP SYSTEM',
        inventory: '4. Inventory / BOM — GSWORLD TOTAL ERP SYSTEM',
        analysis: 'Analysis & Statistics — GSWORLD TOTAL ERP SYSTEM',
        accounting: '5. Accounting & Sales — GSWORLD TOTAL ERP SYSTEM',
        settings: '6. Settings — GSWORLD TOTAL ERP SYSTEM',
        schedule: 'Schedule & Chat board — GSWORLD TOTAL ERP SYSTEM'
    };

    const STORAGE_KEY_EMPLOYEE_AUTH = 'gsworld_erp_employee_auth_v1';
    const STORAGE_KEY_AUTH_MIRROR = 'gsworld_erp_active_auth_mirror_v1';

    const IS_EMBEDDED_FRAME = (function () {
        try {
            if (window.name === 'erpContentFrame') return true;
        } catch (_) {}
        try {
            if (new URLSearchParams(window.location.search).get('embed') === '1') return true;
        } catch (_) {}
        try {
            if (window.frameElement && window.frameElement.id === 'erpContentFrame') return true;
        } catch (_) {}
        return false;
    })();

    function isPersistentShellHost() {
        if (IS_EMBEDDED_FRAME) return false;
        return Boolean(document.getElementById('erpContentFrame'));
    }

    function isMobileViewport() {
        try {
            if (window.innerWidth <= 860) return true;
            if (window.matchMedia && window.matchMedia('(max-width: 860px)').matches) return true;
            const ua = navigator.userAgent || '';
            if (/Android|iPhone|iPad|iPod|Mobile|webOS|BlackBerry|IEMobile|Opera Mini/i.test(ua) && window.innerWidth <= 1024) {
                return true;
            }
        } catch (_) {}
        return false;
    }

    function isLevelFEmployee(emp) {
        if (!emp) return false;
        const lv = String(emp.level || emp.role || '').trim().toLowerCase();
        return lv === 'level f' || lv === 'level 6';
    }

    function openMobileDrawer() {
        if (IS_EMBEDDED_FRAME) return;
        document.body.classList.add('mobile-nav-open');
    }

    function closeMobileDrawer() {
        if (IS_EMBEDDED_FRAME) return;
        document.body.classList.remove('mobile-nav-open');
    }

    function toggleMobileDrawer() {
        if (IS_EMBEDDED_FRAME) return;
        document.body.classList.toggle('mobile-nav-open');
    }

    function resolveMobilePageLabel(mod, paramsObj = {}) {
        const m = String(mod || activeModule || 'dashboard').toLowerCase();
        if (m === 'schedule') {
            const tab = paramsObj.tab || activeShellSubTabs.schedule || 'schedule';
            if (tab === 'hr') {
                const st = paramsObj.subtab || activeShellSubTabs.hr || 'attendance';
                if (st === 'staff') return 'HR · Employee Details';
                if (st === 'approvals') return 'Approvals';
                return 'HR · Clock In / Out';
            }
            return 'Schedule & Chat';
        }
        if (m === 'workstatus') {
            const tab = paramsObj.tab || activeShellSubTabs.workstatus || 'board';
            const stageNames = {
                board: 'Job Status · Board',
                Fabric: '1. Fabric',
                Cutting: '2. Cutting',
                Coating: '3. Coating',
                Assemble: '4. Assemble',
                Packing: '5. Packing',
                Dispatch: '6. Dispatch'
            };
            return stageNames[tab] || 'Job Status';
        }
        if (m === 'orders') {
            const tab = paramsObj.tab || activeShellSubTabs.orders || 'new-order';
            if (tab === 'order-list') return 'Sales Register';
            if (tab === 'portal-orders') return 'Portal Orders';
            return 'New Order';
        }
        if (m === 'inventory') {
            const tab = paramsObj.tab || activeShellSubTabs.inventory || 'full-inventory';
            if (tab === 'profiles') return 'Profile DB';
            if (tab === 'parts') return 'Part DB';
            if (tab === '3d-map') return '3D MAP';
            return 'Inventory Status';
        }
        const map = {
            dashboard: 'Dashboard',
            contacts: 'Contacts',
            accounting: 'Accounting & Sales',
            analysis: 'Analysis',
            settings: 'Settings'
        };
        return map[m] || 'GSWORLD ERP';
    }

    function updateMobileTopbarUI(mod = activeModule, paramsObj = {}) {
        if (IS_EMBEDDED_FRAME) return;
        const titleEl = document.getElementById('erpMobilePageTitle');
        if (titleEl) {
            titleEl.textContent = resolveMobilePageLabel(mod, paramsObj);
        }
        const levelEl = document.getElementById('erpMobileLevelPill');
        if (levelEl && activeEmployee) {
            const lv = String(activeEmployee.level || activeEmployee.role || 'STAFF').toUpperCase();
            levelEl.textContent = lv;
        }
        const clockBtn = document.getElementById('btnMobileQuickClock');
        if (clockBtn) {
            const allowedViews = adminOverride
                ? ALL_MODULES
                : (activeEmployee?.allowed_views || ALL_MODULES);
            const canClock = allowedViews.includes('schedule');
            clockBtn.style.display = canClock ? '' : 'none';
            const curTab = paramsObj.tab || activeShellSubTabs.schedule;
            const curSub = paramsObj.subtab || activeShellSubTabs.hr;
            const isClockActive = (mod === 'schedule' && curTab === 'hr' && curSub !== 'staff');
            clockBtn.classList.toggle('is-active', isClockActive);
        }
    }

    function ensureMobileShellChrome() {
        if (IS_EMBEDDED_FRAME) return;
        const layout = document.querySelector('.erp-layout');
        const sidebar = document.querySelector('.sidebar');
        const mainContent = document.querySelector('.main-content');
        if (!layout || !sidebar || !mainContent) return;

        // 1. Add drawer close button inside sidebar brand header (visible on <= 860px)
        const brandEl = sidebar.querySelector('.brand');
        if (brandEl && !document.getElementById('btnMobileNavClose')) {
            const closeBtn = document.createElement('button');
            closeBtn.type = 'button';
            closeBtn.id = 'btnMobileNavClose';
            closeBtn.className = 'erp-mobile-close-btn';
            closeBtn.setAttribute('aria-label', 'Close navigation menu');
            closeBtn.innerHTML = '&times;';
            closeBtn.addEventListener('click', closeMobileDrawer);
            brandEl.appendChild(closeBtn);
        }

        // 2. Add dimmed backdrop behind open drawer
        if (!document.getElementById('erpMobileDrawerBackdrop')) {
            const backdrop = document.createElement('div');
            backdrop.id = 'erpMobileDrawerBackdrop';
            backdrop.className = 'erp-mobile-drawer-backdrop';
            backdrop.addEventListener('click', closeMobileDrawer);
            sidebar.insertAdjacentElement('afterend', backdrop);
        }

        // 3. Add top mobile navigation bar above .main-content
        if (!document.getElementById('erpMobileTopbar')) {
            const topbar = document.createElement('header');
            topbar.id = 'erpMobileTopbar';
            topbar.className = 'erp-mobile-topbar';
            topbar.innerHTML = `
                <div class="erp-mobile-topbar-left">
                    <button type="button" class="erp-mobile-menu-btn" id="btnMobileNavToggle" aria-label="Open menu">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round">
                            <line x1="3" y1="6" x2="21" y2="6"></line>
                            <line x1="3" y1="12" x2="21" y2="12"></line>
                            <line x1="3" y1="18" x2="21" y2="18"></line>
                        </svg>
                    </button>
                    <div class="erp-mobile-title-wrap">
                        <span class="erp-mobile-brand-kicker">GSWORLD ERP</span>
                        <span class="erp-mobile-page-title" id="erpMobilePageTitle">Dashboard</span>
                    </div>
                </div>
                <div class="erp-mobile-topbar-right">
                    <button type="button" class="erp-mobile-clock-btn" id="btnMobileQuickClock" title="Clock In / Out">
                        <span>⏱</span>
                        <span>Clock</span>
                    </button>
                    <button type="button" class="erp-mobile-level-pill" id="erpMobileLevelPill" title="Menu &amp; Account">LEVEL</button>
                </div>
            `;
            mainContent.insertAdjacentElement('beforebegin', topbar);

            topbar.querySelector('#btnMobileNavToggle')?.addEventListener('click', toggleMobileDrawer);
            topbar.querySelector('#erpMobileLevelPill')?.addEventListener('click', toggleMobileDrawer);
            topbar.querySelector('#btnMobileQuickClock')?.addEventListener('click', () => {
                closeMobileDrawer();
                navigateShell('schedule', { tab: 'hr', subtab: 'attendance' });
            });
        }

        if (!window.__erpMobileEscBound) {
            window.__erpMobileEscBound = true;
            document.addEventListener('keydown', (e) => {
                if (e.key === 'Escape') closeMobileDrawer();
            });
        }

        updateMobileTopbarUI(activeModule);
    }

    function parseShellRouteFromSearch(searchStr = window.location.search) {
        const params = new URLSearchParams(searchStr || '');
        const rawPage = String(params.get('page') || params.get('module') || '').trim().toLowerCase();
        const mod = ALL_MODULES.includes(rawPage) ? rawPage : 'dashboard';
        const extra = {};
        params.forEach((val, key) => {
            if (key !== 'page' && key !== 'module' && key !== 'embed') {
                extra[key] = val;
            }
        });
        return { mod, params: extra };
    }

    function detectCurrentPageModule() {
        if (!IS_EMBEDDED_FRAME) {
            const q = new URLSearchParams(window.location.search || '');
            const qMod = String(q.get('page') || q.get('module') || '').trim().toLowerCase();
            if (ALL_MODULES.includes(qMod)) return qMod;
        }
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

    function readRestoredEmployeeAuth() {
        try {
            const rawSession = sessionStorage.getItem(STORAGE_KEY_EMPLOYEE_AUTH);
            if (rawSession) {
                const parsed = JSON.parse(rawSession);
                if (parsed && (parsed.login_id || parsed.card_id || parsed.email)) {
                    // Mirror for same-tab embedded child iframes (supports file:// partitioned sessionStorage)
                    if (!IS_EMBEDDED_FRAME) {
                        try { localStorage.setItem(STORAGE_KEY_AUTH_MIRROR, JSON.stringify(parsed)); } catch (_) {}
                    }
                    return parsed;
                }
            }
        } catch (_) {}

        // Embedded child frame fallback when browser partitions sessionStorage inside iframes
        if (IS_EMBEDDED_FRAME) {
            try {
                const rawMirror = localStorage.getItem(STORAGE_KEY_AUTH_MIRROR);
                if (rawMirror) {
                    const parsedMirror = JSON.parse(rawMirror);
                    if (parsedMirror && (parsedMirror.login_id || parsedMirror.card_id || parsedMirror.email)) {
                        try { sessionStorage.setItem(STORAGE_KEY_EMPLOYEE_AUTH, JSON.stringify(parsedMirror)); } catch (_) {}
                        return parsedMirror;
                    }
                }
            } catch (_) {}
        }
        return null;
    }

    function buildLoginRedirectUrl() {
        try {
            const pathParts = (window.location.pathname || '').split(/[\\/]/);
            const currentFile = pathParts[pathParts.length - 1] || 'index.html';
            const cleanSearch = (window.location.search || '')
                .replace(/([?&])embed=1(&|$)/, '$1')
                .replace(/[?&]$/, '');
            const nextTarget = currentFile + cleanSearch;
            return `login.html?next=${encodeURIComponent(nextTarget)}`;
        } catch (_) {
            return 'login.html';
        }
    }

    // Immediate pre-paint redirect to dedicated login.html when unauthenticated (Shell / standalone only)
    (function enforceImmediateLoginRedirect() {
        if (IS_EMBEDDED_FRAME) return;
        try {
            const pathLower = (window.location.pathname || '').toLowerCase();
            if (pathLower.endsWith('login.html') || pathLower.endsWith('portal.html')) return;
            const parsed = readRestoredEmployeeAuth();
            if (!parsed) {
                const targetLoginUrl = buildLoginRedirectUrl();
                document.documentElement.style.visibility = 'hidden';
                window.location.replace(targetLoginUrl);
            }
        } catch (_) {
            document.documentElement.style.visibility = 'visible';
        }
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
        return getAllStoredContacts().filter(c => {
            if (!c) return false;
            const cat = String(c.category || '').trim().toLowerCase();
            if (cat === 'customer' || cat === 'supplier' || cat === 'others') return false;
            return cat === 'employee' || (!cat && String(c.card_id || '').toUpperCase().startsWith('EM'));
        });
    }

    async function syncEmployeeContactsFromSupabase() {
        if (!window.erpSupabaseClient) return;
        try {
            const PAGE_SIZE = 1000;
            const allRows = [];
            const seenKeys = new Set();
            let from = 0;
            while (true) {
                const { data, error } = await window.erpSupabaseClient
                    .from('contacts')
                    .select('*')
                    .order('created_at', { ascending: false })
                    .order('id', { ascending: true })
                    .range(from, from + PAGE_SIZE - 1);
                if (error) return;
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
            if (allRows.length > 0) {
                // Preserve local-only start_date while keeping authoritative Supabase rows & roles
                let prevLocal = [];
                try {
                    const raw = JSON.parse(localStorage.getItem('gsworld_erp_contacts_v2') || '[]');
                    if (Array.isArray(raw)) prevLocal = raw;
                } catch (_) {}
                const localById = new Map();
                prevLocal.forEach(c => {
                    if (c && c.card_id) localById.set(String(c.card_id).trim().toLowerCase(), c);
                });
                const merged = allRows.map(c => {
                    const loc = c && c.card_id ? localById.get(String(c.card_id).trim().toLowerCase()) : null;
                    return (loc && loc.start_date && !c.start_date) ? { ...c, start_date: loc.start_date } : c;
                });
                localStorage.setItem('gsworld_erp_contacts_v2', JSON.stringify(merged));
                if (window.ERPState && Array.isArray(window.ERPState.contacts)) {
                    window.ERPState.contacts = merged;
                }
            }
        } catch (_) {}
    }

    async function syncEmployeeLevelsFromSupabase() {
        if (!window.erpSupabaseClient || !window.ERPLevelConfig) return;
        try {
            const { data, error } = await window.erpSupabaseClient
                .from('erp_settings')
                .select('setting_value, updated_at')
                .eq('setting_key', window.ERPLevelConfig.CLOUD_KEY)
                .maybeSingle();
            if (!error && data && data.setting_value) {
                window.ERPLevelConfig.applyRemoteSnapshot({
                    ...data.setting_value,
                    updated_at: data.setting_value.updated_at || data.updated_at || ''
                });
            }
        } catch (_) {}
    }

    function resolveEmployeeLevel(empCard) {
        const levelAliases = {
            'level a': 'Level A', 'level 1': 'Level A',
            'level b': 'Level B', 'level 2': 'Level B',
            'level c': 'Level C', 'level 3': 'Level C',
            'level d': 'Level D', 'level 4': 'Level D',
            'level e': 'Level E', 'level 5': 'Level E',
            'level f': 'Level F', 'level 6': 'Level F'
        };
        // Prioritize Supabase-persisted columns (role, discount_note) before any legacy local employee_level property
        const candidates = [empCard?.role, empCard?.discount_note, empCard?.employee_level];
        for (const c of candidates) {
            const clean = String(c || '').trim().toLowerCase();
            if (levelAliases[clean]) return levelAliases[clean];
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
            restricted_inv_tabs: Array.isArray(levelInfo.restricted_inv_tabs) ? levelInfo.restricted_inv_tabs : [],
            default_view: levelInfo.default_view,
            description: levelInfo.description,
            description_ko: levelInfo.description_ko
        };
    }

    function getRestrictedInventoryTabs() {
        if (adminOverride) return [];
        let emp = activeEmployee;
        if (!isEmployeeAuthenticated) {
            try {
                const restored = readRestoredEmployeeAuth();
                if (restored && (restored.login_id || restored.card_id || restored.email)) {
                    emp = getEmployeeAccount(restored.login_id || restored.card_id || restored.email);
                    if (emp && emp.is_admin) return [];
                }
            } catch (_) {}
        }
        if (emp && Array.isArray(emp.restricted_inv_tabs)) {
            return emp.restricted_inv_tabs;
        }
        const lvl = String((emp && (emp.level || emp.role)) || '').trim();
        if (typeof ERP_EMPLOYEE_LEVELS !== 'undefined' && ERP_EMPLOYEE_LEVELS[lvl] && Array.isArray(ERP_EMPLOYEE_LEVELS[lvl].restricted_inv_tabs)) {
            return ERP_EMPLOYEE_LEVELS[lvl].restricted_inv_tabs;
        }
        return [];
    }

    function getEmployeeAccount(loginIdOrRole, authHint = null) {
        const key = String(loginIdOrRole || '').trim().toLowerCase();
        const allEmps = getStoredEmployeeCards();

        // 1. Prioritize Employee Contact Cards registered in 1. Contacts
        const empCard = key
            ? (allEmps || []).find(c =>
                String(c.login_id || '').trim().toLowerCase() === key ||
                String(c.card_id || '').trim().toLowerCase() === key ||
                String(c.email || '').trim().toLowerCase() === key
            )
            : null;
        if (empCard) {
            return buildEmployeeAccountFromCard(empCard);
        }

        // 2. If login session carries authenticated level/role metadata, honor it immediately (never escalate to Admin)
        const hint = authHint || readRestoredEmployeeAuth();
        if (hint && (hint.level || hint.role)) {
            return buildEmployeeAccountFromCard({
                login_id: hint.login_id || loginIdOrRole || 'staff',
                card_id: hint.card_id || '',
                name: hint.name || hint.login_id || 'Staff',
                role: hint.level || hint.role,
                is_admin: Boolean(hint.is_admin)
            });
        }

        // 3. Fallback to preset accounts only if explicitly matching login_id/role
        const foundPreset = key
            ? ERP_EMPLOYEE_ACCOUNTS.find(
                e => e.login_id.toLowerCase() === key || e.role.toLowerCase() === key
            )
            : null;
        if (foundPreset) return foundPreset;

        // 4. Fail-closed least-privilege fallback (never default unknown accounts to Level A Admin)
        return buildEmployeeAccountFromCard({
            login_id: loginIdOrRole || 'staff',
            card_id: '',
            name: loginIdOrRole || 'Staff',
            role: 'Level C',
            is_admin: false
        });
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

        const matchedCustomerCard = getAllStoredContacts().find(c => {
            if (!c || String(c.category || '').trim().toLowerCase() !== 'customer') return false;
            const cLoginId = String(c.login_id || '').trim().toLowerCase();
            const cCardId = String(c.card_id || '').trim().toLowerCase();
            const cEmail = String(c.email || '').trim().toLowerCase();
            return (cLoginId && cLoginId === lowerId) || (cCardId && cCardId === lowerId) || (cEmail && cEmail === lowerId);
        });
        if (matchedCustomerCard) {
            return {
                ok: false,
                errorEn: `ID "${cleanId}" is a Customer Online Order Portal account. Internal ERP sign-in is for Employees only.`,
                errorKo: `입력하신 ID("${cleanId}")는 고객 온라인 오더 포탈 전용 계정입니다. 내부 ERP 로그인은 직원(Employee) 계정만 가능합니다.`
            };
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
            if (navContacts) {
                const nonEmpContacts = (contacts || []).filter(c => String(c?.category || '').trim().toLowerCase() !== 'employee');
                navContacts.textContent = String(nonEmpContacts.length);
            }

            const navHr = document.getElementById('navBadgeHr');
            const navHrEmp = document.getElementById('navBadgeHrEmployees');
            const navHrApr = document.getElementById('navBadgeHrApprovals');
            let pendingMyApprovals = 0;
            try {
                const rawApr = JSON.parse(localStorage.getItem('gsworld_erp_hr_approvals_v1') || '[]');
                if (Array.isArray(rawApr) && activeEmployee) {
                    const clean = (v) => String(v || '').trim().toLowerCase();
                    const eCard = clean(activeEmployee.card_id);
                    const eLogin = clean(activeEmployee.login_id);
                    const eName = clean(activeEmployee.name);
                    const matchMe = (ref) => {
                        if (!ref) return false;
                        const tCard = clean(ref.card_id);
                        const tLogin = clean(ref.login_id);
                        const tName = clean(ref.name);
                        return (tCard && eCard && tCard === eCard)
                            || (tLogin && eLogin && tLogin === eLogin)
                            || (tCard && eLogin && tCard === eLogin)
                            || (tLogin && eCard && tLogin === eCard)
                            || (tName && eName && tName === eName);
                    };
                    pendingMyApprovals = rawApr.filter(r =>
                        r && (
                            (r.status === 'PENDING_MIDDLE' && matchMe(r.middle_approver)) ||
                            (r.status === 'PENDING_FINAL' && matchMe(r.final_approver))
                        )
                    ).length;
                }
            } catch (_) {}
            if (navHr || navHrEmp || navHrApr) {
                const activeEmps = (contacts || []).filter(c =>
                    c && String(c.category || '').trim().toLowerCase() === 'employee' && (c.status || 'Active') !== 'Inactive'
                );
                if (navHr) {
                    navHr.textContent = String(activeEmps.length);
                    navHr.className = 'nav-badge';
                }
                if (navHrEmp) navHrEmp.textContent = String(activeEmps.length);
                if (navHrApr) {
                    navHrApr.textContent = String(pendingMyApprovals);
                    navHrApr.className = pendingMyApprovals > 0 ? 'nav-badge badge-alert' : 'nav-badge';
                }
            }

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

            const profItems = (inv || []).filter(i => i && (i.item_type || 'PROFILE') !== 'PART');
            const profCount = profItems.length;
            const fullInvCount = profItems.filter(i => (Array.isArray(i.rack_locations) && i.rack_locations.length > 0) || Number(i.stock_qty) > 0).length;
            let partCount = (inv || []).filter(i => i && i.item_type === 'PART').length;
            if (partCount === 0) {
                try {
                    const localParts = JSON.parse(localStorage.getItem('gsworld_erp_parts_db_v1') || '[]');
                    if (Array.isArray(localParts) && localParts.length > 0) partCount = localParts.length;
                } catch (_) {}
            }
            const navInvFull = document.getElementById('navBadgeInvFull');
            if (navInvFull) navInvFull.textContent = String(fullInvCount);
            const navInvProf = document.getElementById('navBadgeInvProfiles');
            if (navInvProf) navInvProf.textContent = String(profCount);
            const navInvParts = document.getElementById('navBadgeInvParts');
            if (navInvParts) navInvParts.textContent = String(partCount);

            const navInvStatus = document.getElementById('navBadgeInvStatus');
            if (navInvStatus) {
                navInvStatus.textContent = String((inv || []).length);
            }

            const navDash = document.getElementById('navBadgeDashboard');
            if (navDash) {
                navDash.textContent = String(lowStock.length + issues.length + pendingPortal.length);
            }

            const navSched = document.getElementById('navBadgeSchedule');
            if (navSched) {
                let weekCount = 0;
                if (window.ScheduleModule && typeof window.ScheduleModule.getThisWeekSummary === 'function') {
                    weekCount = window.ScheduleModule.getThisWeekSummary(jobs, orders).total;
                } else {
                    const now = new Date();
                    const dowMon = (now.getDay() + 6) % 7;
                    const mon = new Date(now.getFullYear(), now.getMonth(), now.getDate() - dowMon);
                    const sun = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + 6);
                    const fmt = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
                    const sYmd = fmt(mon);
                    const eYmd = fmt(sun);
                    (jobs || []).forEach(j => {
                        const raw = (j && j.wd_overrides && j.wd_overrides.dueDate) || (j && j.due_date) || '';
                        let ymd = '';
                        const m1 = String(raw).match(/^(\d{4})-(\d{2})-(\d{2})/);
                        const m2 = String(raw).match(/^(\d{2})[\/\-](\d{2})[\/\-](\d{4})$/);
                        if (m1) ymd = `${m1[1]}-${m1[2]}-${m1[3]}`;
                        else if (m2) ymd = `${m2[3]}-${m2[2]}-${m2[1]}`;
                        if (ymd && ymd >= sYmd && ymd <= eYmd) weekCount++;
                    });
                    try {
                        const evts = JSON.parse(localStorage.getItem('gsworld_erp_schedule_events_v1') || '[]');
                        (evts || []).forEach(ev => {
                            if (ev && !ev.completed && ev.date && ev.date >= sYmd && ev.date <= eYmd) weekCount++;
                        });
                    } catch (_) {}
                }
                navSched.textContent = String(weekCount);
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
                try { sessionStorage.removeItem(STORAGE_KEY_EMPLOYEE_AUTH); } catch (_) {}
                try { localStorage.removeItem(STORAGE_KEY_AUTH_MIRROR); } catch (_) {}
                if (IS_EMBEDDED_FRAME && window.parent && window.parent !== window) {
                    try { window.parent.postMessage({ type: 'ERP_CHILD_SYNC', event: 'logout' }, '*'); } catch (_) {}
                    try { window.parent.location.replace('login.html?logout=1'); return; } catch (_) {}
                }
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

        updateMobileTopbarUI(activeModule);

        if (roleDesc) {
            roleDesc.textContent = tApp(activeEmployee.description || '', activeEmployee.description_ko || activeEmployee.description || '');
        }

        document.querySelectorAll('#sidebarNavMenu .nav-item[data-module]').forEach(navEl => {
            const mod = navEl.dataset.module;
            if (allowedViews.includes(mod)) {
                navEl.classList.remove('hidden');
                navEl.classList.remove('disabled');
                navEl.style.display = '';
            } else {
                navEl.classList.add('hidden');
                navEl.style.display = 'none';
            }
            if (mod === activeModule) {
                if (mod === 'schedule' && navEl.dataset.schedTab) {
                    const isAprTop = activeShellSubTabs.schedule === 'hr' && activeShellSubTabs.hr === 'approvals';
                    const activeTopKey = isAprTop ? 'approvals' : (activeShellSubTabs.schedule || 'schedule');
                    navEl.classList.toggle('active', navEl.dataset.schedTab === activeTopKey);
                } else {
                    navEl.classList.add('active');
                }
            } else {
                navEl.classList.remove('active');
            }
        });

        const schedSecHeader = document.getElementById('navSectionSchedule');
        if (schedSecHeader) {
            schedSecHeader.style.display = allowedViews.includes('schedule') ? '' : 'none';
        }

        const hrSubmenu = document.getElementById('navSubmenuHr');
        if (hrSubmenu) {
            if (!allowedViews.includes('schedule')) {
                hrSubmenu.classList.remove('expanded');
                hrSubmenu.style.display = 'none';
            } else {
                hrSubmenu.style.display = '';
                hrSubmenu.classList.toggle('expanded', activeModule === 'schedule' && activeShellSubTabs.schedule === 'hr' && activeShellSubTabs.hr !== 'approvals');
            }
        }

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
                const restrictedInvTabs = getRestrictedInventoryTabs();
                invSubmenu.querySelectorAll('.nav-subitem[data-inv-tab]').forEach(subEl => {
                    const tabKey = subEl.getAttribute('data-inv-tab');
                    if (restrictedInvTabs.includes(tabKey)) {
                        subEl.classList.add('hidden');
                        subEl.style.display = 'none';
                    } else {
                        subEl.classList.remove('hidden');
                        subEl.style.display = '';
                    }
                });
            }
        }

        if (!allowedViews.includes(activeModule)) {
            const preferLevelFMobileClock = isMobileViewport() && isLevelFEmployee(activeEmployee) && allowedViews.includes('schedule');
            const targetView = preferLevelFMobileClock
                ? 'schedule'
                : (allowedViews.includes(activeEmployee.default_view)
                    ? activeEmployee.default_view
                    : (allowedViews[0] || 'dashboard'));
            const targetParams = preferLevelFMobileClock ? { tab: 'hr', subtab: 'attendance' } : {};
            if (isPersistentShellHost()) {
                navigateShell(targetView, targetParams, { animate: false, replaceHistory: true });
            } else if (IS_EMBEDDED_FRAME) {
                requestParentShellNavigate(targetView, targetParams, { animate: false, replaceHistory: true });
            } else {
                const targetUrl = preferLevelFMobileClock
                    ? 'index.html?page=schedule&tab=hr&subtab=attendance'
                    : (MODULE_PAGES[targetView] || 'index.html');
                window.location.replace(targetUrl);
            }
        } else if (activeModule === 'inventory') {
            const restrictedInvTabs = getRestrictedInventoryTabs();
            const curInvTab = activeShellSubTabs.inventory || new URLSearchParams(window.location.search).get('tab') || '';
            if (curInvTab && restrictedInvTabs.includes(curInvTab)) {
                activeShellSubTabs.inventory = 'full-inventory';
                if (isPersistentShellHost()) {
                    navigateShell('inventory', { tab: 'full-inventory' }, { animate: false, replaceHistory: true });
                } else if (window.InventoryModule && typeof window.InventoryModule.setMainView === 'function') {
                    window.InventoryModule.setMainView('full-inventory');
                }
            }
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

    let activeShellSubTabs = {
        orders: 'new-order',
        workstatus: 'board',
        inventory: 'full-inventory',
        schedule: 'schedule',
        hr: 'attendance'
    };
    let currentFrameModule = '';

    function syncSidebarSubmenuHighlight(mod, tabVal = '', subtabVal = '') {
        const hrSubmenu = document.getElementById('navSubmenuHr');
        if (mod === 'schedule') {
            const effective = (tabVal === 'hr' || tabVal === 'schedule')
                ? tabVal
                : (activeShellSubTabs.schedule || 'schedule');
            activeShellSubTabs.schedule = effective;
            const hrEffective = (subtabVal === 'staff' || subtabVal === 'attendance' || subtabVal === 'approvals')
                ? subtabVal
                : (activeShellSubTabs.hr || 'attendance');
            if (effective === 'hr') {
                activeShellSubTabs.hr = hrEffective;
            }
            const activeTopKey = (effective === 'hr' && hrEffective === 'approvals') ? 'approvals' : effective;
            document.querySelectorAll('#sidebarNavMenu .nav-item[data-module="schedule"][data-sched-tab]').forEach(el => {
                el.classList.toggle('active', el.dataset.schedTab === activeTopKey);
            });
            if (effective === 'hr' && hrEffective !== 'approvals') {
                if (hrSubmenu) hrSubmenu.classList.add('expanded');
                document.querySelectorAll('#navSubmenuHr .nav-subitem[data-hr-tab]').forEach(el => {
                    el.classList.toggle('active', el.getAttribute('data-hr-tab') === hrEffective);
                });
            } else {
                if (hrSubmenu) hrSubmenu.classList.remove('expanded');
                document.querySelectorAll('#navSubmenuHr .nav-subitem.active').forEach(el => el.classList.remove('active'));
            }
        } else {
            if (hrSubmenu) hrSubmenu.classList.remove('expanded');
            document.querySelectorAll('#navSubmenuHr .nav-subitem.active').forEach(el => el.classList.remove('active'));
        }

        if (mod === 'orders') {
            const effective = tabVal || activeShellSubTabs.orders || 'new-order';
            activeShellSubTabs.orders = effective;
            document.querySelectorAll('#navSubmenuOrders .nav-subitem[data-orders-tab]').forEach(el => {
                el.classList.toggle('active', el.dataset.ordersTab === effective);
            });
        } else {
            document.querySelectorAll('#navSubmenuOrders .nav-subitem.active').forEach(el => el.classList.remove('active'));
        }

        if (mod === 'workstatus') {
            const effective = tabVal || activeShellSubTabs.workstatus || 'board';
            activeShellSubTabs.workstatus = effective;
            document.querySelectorAll('#navSubmenuWorkstatus .nav-subitem[data-ws-tab]').forEach(el => {
                el.classList.toggle('active', el.getAttribute('data-ws-tab') === effective);
            });
        } else {
            document.querySelectorAll('#navSubmenuWorkstatus .nav-subitem.active').forEach(el => el.classList.remove('active'));
        }

        if (mod === 'inventory') {
            const restrictedInvTabs = getRestrictedInventoryTabs();
            let effective = tabVal || activeShellSubTabs.inventory || 'full-inventory';
            if (restrictedInvTabs.includes(effective)) {
                effective = 'full-inventory';
            }
            activeShellSubTabs.inventory = effective;
            document.querySelectorAll('#navSubmenuInventory .nav-subitem[data-inv-tab]').forEach(el => {
                el.classList.toggle('active', el.getAttribute('data-inv-tab') === effective);
            });
        } else {
            document.querySelectorAll('#navSubmenuInventory .nav-subitem.active').forEach(el => el.classList.remove('active'));
        }
    }

    function buildEmbeddedFrameUrl(mod, paramsObj = {}) {
        const baseFile = MODULE_PAGES[mod] || 'index.html';
        const q = new URLSearchParams();
        Object.entries(paramsObj || {}).forEach(([k, v]) => {
            if (v !== undefined && v !== null && v !== '' && k !== 'page' && k !== 'module' && k !== 'embed') {
                q.set(k, String(v));
            }
        });
        q.set('embed', '1');
        q.set('v', '239');
        return `${baseFile}?${q.toString()}`;
    }

    function updateShellBrowserUrl(mod, paramsObj = {}, replaceOnly = false) {
        if (!isPersistentShellHost()) return;
        try {
            const q = new URLSearchParams();
            if (mod && mod !== 'dashboard') {
                q.set('page', mod);
            }
            Object.entries(paramsObj || {}).forEach(([k, v]) => {
                if (v !== undefined && v !== null && v !== '' && k !== 'page' && k !== 'module' && k !== 'embed') {
                    q.set(k, String(v));
                }
            });
            const queryStr = q.toString();
            const nextRelUrl = queryStr ? `index.html?${queryStr}` : 'index.html';
            const curRelUrl = 'index.html' + (window.location.search || '');
            if (mod === 'schedule' && paramsObj && paramsObj.tab === 'hr') {
                document.title = paramsObj.subtab === 'staff'
                    ? 'HR · Employee Details — GSWORLD TOTAL ERP SYSTEM'
                    : (paramsObj.subtab === 'approvals'
                        ? 'HR · Approvals (전자결재) — GSWORLD TOTAL ERP SYSTEM'
                        : 'HR · Timesheet — GSWORLD TOTAL ERP SYSTEM');
            } else if (MODULE_TITLES[mod]) {
                document.title = MODULE_TITLES[mod];
            }
            if (nextRelUrl === curRelUrl) return;
            if (replaceOnly) {
                window.history.replaceState({ mod, params: paramsObj }, '', nextRelUrl);
            } else {
                window.history.pushState({ mod, params: paramsObj }, '', nextRelUrl);
            }
        } catch (_) {}
    }

    function tryInFrameSubTabDispatch(frameEl, mod, paramsObj = {}) {
        if (!frameEl || currentFrameModule !== mod) return false;
        try {
            const fw = frameEl.contentWindow;
            if (!fw) return false;

            if (mod === 'orders' && fw.OrdersModule) {
                if (paramsObj.customerCardId && typeof fw.OrdersModule.startNewOrderForCustomer === 'function') {
                    fw.OrdersModule.startNewOrderForCustomer(paramsObj.customerCardId);
                    if (paramsObj.jobNo && typeof fw.OrdersModule.openJobSheetModalByJobNo === 'function') {
                        fw.OrdersModule.openJobSheetModalByJobNo(paramsObj.jobNo);
                    }
                    return true;
                }
                if (paramsObj.resetNewOrder && typeof fw.OrdersModule.confirmAndResetToNewOrder === 'function') {
                    fw.OrdersModule.confirmAndResetToNewOrder();
                    return true;
                }
                if (paramsObj.tab && typeof fw.OrdersModule.switchSubTab === 'function') {
                    fw.OrdersModule.switchSubTab(paramsObj.tab);
                    if (paramsObj.jobNo && typeof fw.OrdersModule.openJobSheetModalByJobNo === 'function') {
                        fw.OrdersModule.openJobSheetModalByJobNo(paramsObj.jobNo);
                    }
                    return true;
                }
                if (paramsObj.jobNo && typeof fw.OrdersModule.openJobSheetModalByJobNo === 'function') {
                    fw.OrdersModule.openJobSheetModalByJobNo(paramsObj.jobNo);
                    return true;
                }
            }

            if (mod === 'workstatus' && fw.WorkStatusModule) {
                if (paramsObj.tab && typeof fw.WorkStatusModule.setSubTab === 'function') {
                    fw.WorkStatusModule.setSubTab(paramsObj.tab);
                }
                if (paramsObj.jobId && typeof fw.WorkStatusModule.openJobSheet === 'function') {
                    fw.WorkStatusModule.openJobSheet(paramsObj.jobId);
                }
                if (paramsObj.tab || paramsObj.jobId) return true;
            }

            if (mod === 'inventory' && fw.InventoryModule) {
                if (paramsObj.tab && typeof fw.InventoryModule.setMainView === 'function') {
                    fw.InventoryModule.setMainView(paramsObj.tab, paramsObj.focus || '');
                    return true;
                }
            }

            if (mod === 'schedule' && fw.ScheduleModule) {
                if (paramsObj.tab && typeof fw.ScheduleModule.setActiveTab === 'function') {
                    fw.ScheduleModule.setActiveTab(paramsObj.tab, false, paramsObj.subtab || '');
                    return true;
                }
            }
        } catch (_) {
            // Cross-origin / file:// fallback via postMessage
            try {
                if (frameEl.contentWindow && (paramsObj.tab || paramsObj.customerCardId || paramsObj.jobNo || paramsObj.jobId)) {
                    frameEl.contentWindow.postMessage({
                        type: 'ERP_SHELL_CMD',
                        action: 'subtab',
                        mod,
                        params: paramsObj
                    }, '*');
                    return true;
                }
            } catch (_) {}
        }

        return false;
    }

    function requestParentShellNavigate(cleanMod, paramsObj = {}, options = {}) {
        if (!IS_EMBEDDED_FRAME || !window.parent || window.parent === window) return false;
        try {
            if (window.parent.ERPApp && typeof window.parent.ERPApp.navigateShell === 'function') {
                window.parent.ERPApp.navigateShell(cleanMod, paramsObj, options);
                return true;
            }
        } catch (_) {}
        try {
            window.parent.postMessage({
                type: 'ERP_CHILD_SYNC',
                event: 'navigate',
                mod: cleanMod,
                params: paramsObj,
                options
            }, '*');
            return true;
        } catch (_) {}
        return false;
    }

    function navigateShell(moduleName, paramsObj = {}, options = {}) {
        const cleanMod = String(moduleName || 'dashboard').replace(/^#/, '').toLowerCase();
        if (!ALL_MODULES.includes(cleanMod)) return;

        // If called inside an embedded iframe, delegate straight up to the outer Shell
        if (IS_EMBEDDED_FRAME && requestParentShellNavigate(cleanMod, paramsObj, options)) {
            return;
        }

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

        if (!isPersistentShellHost()) {
            const targetUrl = buildEmbeddedFrameUrl(cleanMod, paramsObj).replace(/[?&]embed=1\b/, '');
            window.location.href = targetUrl;
            return;
        }

        const animatePill = options.animate !== false;
        const resolvedParams = { ...(paramsObj || {}) };
        if (cleanMod === 'orders' && !resolvedParams.tab) {
            resolvedParams.tab = activeShellSubTabs.orders || 'new-order';
        } else if (cleanMod === 'workstatus' && !resolvedParams.tab) {
            resolvedParams.tab = activeShellSubTabs.workstatus || 'board';
        } else if (cleanMod === 'inventory') {
            const restrictedInvTabs = getRestrictedInventoryTabs();
            if (!resolvedParams.tab || restrictedInvTabs.includes(resolvedParams.tab)) {
                resolvedParams.tab = 'full-inventory';
            }
        } else if (cleanMod === 'schedule') {
            resolvedParams.tab = (resolvedParams.tab === 'hr') ? 'hr' : (resolvedParams.tab === 'schedule' ? 'schedule' : (activeShellSubTabs.schedule || 'schedule'));
            activeShellSubTabs.schedule = resolvedParams.tab;
            if (resolvedParams.tab === 'hr') {
                resolvedParams.subtab = (resolvedParams.subtab === 'staff' || resolvedParams.subtab === 'attendance' || resolvedParams.subtab === 'approvals')
                    ? resolvedParams.subtab
                    : (activeShellSubTabs.hr || 'attendance');
                activeShellSubTabs.hr = resolvedParams.subtab;
            } else {
                delete resolvedParams.subtab;
            }
        }

        activeModule = cleanMod;
        applyRolePermissionsUI();
        syncSidebarSubmenuHighlight(cleanMod, resolvedParams.tab || '', resolvedParams.subtab || '');
        updateMobileTopbarUI(cleanMod, resolvedParams);
        closeMobileDrawer();

        if (window.GSThemeMotion && typeof window.GSThemeMotion.positionNavPill === 'function') {
            window.GSThemeMotion.positionNavPill(animatePill);
        }

        if (!options.skipHistory) {
            updateShellBrowserUrl(cleanMod, resolvedParams, Boolean(options.replaceHistory));
        } else if (cleanMod === 'schedule' && resolvedParams.tab === 'hr') {
            document.title = resolvedParams.subtab === 'staff'
                ? 'HR · Employee Details — GSWORLD TOTAL ERP SYSTEM'
                : (resolvedParams.subtab === 'approvals'
                    ? 'HR · Approvals (전자결재) — GSWORLD TOTAL ERP SYSTEM'
                    : 'HR · Timesheet — GSWORLD TOTAL ERP SYSTEM');
        } else if (MODULE_TITLES[cleanMod]) {
            document.title = MODULE_TITLES[cleanMod];
        }

        const frameEl = document.getElementById('erpContentFrame');
        if (frameEl) {
            if (!options.forceReload && tryInFrameSubTabDispatch(frameEl, cleanMod, resolvedParams)) {
                updateGlobalSidebarBadges();
                return;
            }
            const nextSrc = buildEmbeddedFrameUrl(cleanMod, resolvedParams);
            const pendingActions = { ...resolvedParams };
            currentFrameModule = cleanMod;
            frameEl.dataset.activeModule = cleanMod;
            frameEl.onload = () => {
                try {
                    const fw = frameEl.contentWindow;
                    const fd = frameEl.contentDocument;
                    if (fd && fd.documentElement) {
                        const curTheme = document.documentElement.getAttribute('data-theme') || 'light-glass';
                        fd.documentElement.setAttribute('data-theme', curTheme);
                    }
                    if (pendingActions.customerCardId || pendingActions.jobNo || pendingActions.jobId) {
                        setTimeout(() => tryInFrameSubTabDispatch(frameEl, cleanMod, pendingActions), 60);
                    }
                    if (fw && fw.ERPState) {
                        updateGlobalSidebarBadges();
                    }
                } catch (_) {}
            };
            frameEl.src = nextSrc;
        }

        updateGlobalSidebarBadges();
    }

    function syncShellRouteFromChild(childMod, childUrlOrSearch = '') {
        if (!isPersistentShellHost()) return;
        const cleanMod = String(childMod || '').trim().toLowerCase();
        if (!ALL_MODULES.includes(cleanMod)) return;

        let searchPart = '';
        const raw = String(childUrlOrSearch || '');
        const qIdx = raw.indexOf('?');
        if (qIdx !== -1) {
            searchPart = raw.slice(qIdx);
        } else if (raw.startsWith('?')) {
            searchPart = raw;
        }

        const q = new URLSearchParams(searchPart);
        const paramsObj = {};
        q.forEach((v, k) => {
            if (k !== 'embed' && k !== 'page' && k !== 'module') paramsObj[k] = v;
        });

        const prevSchedTab = activeShellSubTabs.schedule;
        const modChanged = activeModule !== cleanMod;
        activeModule = cleanMod;
        currentFrameModule = cleanMod;
        if (cleanMod === 'schedule' && paramsObj.tab) {
            activeShellSubTabs.schedule = paramsObj.tab === 'hr' ? 'hr' : 'schedule';
            if (paramsObj.subtab === 'staff' || paramsObj.subtab === 'attendance') {
                activeShellSubTabs.hr = paramsObj.subtab;
            }
        }
        const schedTabChanged = cleanMod === 'schedule' && prevSchedTab !== activeShellSubTabs.schedule;
        if (modChanged) {
            applyRolePermissionsUI();
        }
        syncSidebarSubmenuHighlight(cleanMod, paramsObj.tab || '', paramsObj.subtab || '');
        updateMobileTopbarUI(cleanMod, paramsObj);
        if ((modChanged || schedTabChanged) && window.GSThemeMotion && typeof window.GSThemeMotion.positionNavPill === 'function') {
            window.GSThemeMotion.positionNavPill(true);
        }
        updateShellBrowserUrl(cleanMod, paramsObj, true);
    }

    function syncShellDataFromChild() {
        if (!isPersistentShellHost()) return;
        try {
            if (window.ERPState) {
                if (typeof window.ERPState.reloadFromStorage === 'function') {
                    window.ERPState.reloadFromStorage();
                } else if (typeof window.ERPState.init === 'function') {
                    window.ERPState.init();
                }
            }
            if (isEmployeeAuthenticated && activeEmployee) {
                activeEmployee = getEmployeeAccount(activeEmployee.login_id || activeEmployee.card_id);
                applyRolePermissionsUI();
            }
            updateGlobalSidebarBadges();
        } catch (_) {}
    }

    function switchModule(moduleName, paramsObj = {}) {
        const cleanMod = String(moduleName || 'dashboard').replace(/^#/, '').toLowerCase();
        if (!ALL_MODULES.includes(cleanMod)) return;

        const targetSec = document.getElementById(`view-${cleanMod}`);
        const hasCrossParams = paramsObj && Object.keys(paramsObj).length > 0;

        // Inside an embedded child iframe: delegate to parent Shell ONLY when switching to ANOTHER module (or passing cross-module params)
        if (IS_EMBEDDED_FRAME && (!targetSec || cleanMod !== activeModule || hasCrossParams)) {
            if (requestParentShellNavigate(cleanMod, paramsObj)) {
                return;
            }
        }

        if (isPersistentShellHost()) {
            navigateShell(cleanMod, paramsObj);
            return;
        }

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
            } else if (activeModule === 'schedule' && window.ScheduleModule?.render) {
                window.ScheduleModule.render();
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
        try { window.ScheduleModule?.render?.(); } catch (e) { console.error(e); }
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

                if (isPersistentShellHost()) {
                    e.preventDefault();
                    if (mod === 'schedule' && navEl.dataset.schedTab) {
                        const targetTab = navEl.dataset.schedTab;
                        const currentTopKey = (activeShellSubTabs.schedule === 'hr' && activeShellSubTabs.hr === 'approvals')
                            ? 'approvals'
                            : activeShellSubTabs.schedule;
                        if (activeModule === 'schedule' && currentTopKey === targetTab) {
                            if (targetTab === 'hr') {
                                document.getElementById('navSubmenuHr')?.classList.toggle('expanded');
                                if (window.GSThemeMotion && typeof window.GSThemeMotion.positionNavPill === 'function') {
                                    window.GSThemeMotion.positionNavPill(false);
                                }
                            }
                            return;
                        }
                        if (targetTab === 'approvals') {
                            navigateShell('schedule', { tab: 'hr', subtab: 'approvals' });
                        } else if (targetTab === 'hr') {
                            const nextHrSub = (activeShellSubTabs.hr === 'staff') ? 'staff' : 'attendance';
                            navigateShell('schedule', { tab: 'hr', subtab: nextHrSub });
                        } else {
                            navigateShell('schedule', { tab: 'schedule' });
                        }
                        return;
                    }
                    if (activeModule === mod) {
                        if (mod === 'orders') {
                            document.getElementById('navSubmenuOrders')?.classList.toggle('expanded');
                        } else if (mod === 'workstatus') {
                            document.getElementById('navSubmenuWorkstatus')?.classList.toggle('expanded');
                        } else if (mod === 'inventory') {
                            document.getElementById('navSubmenuInventory')?.classList.toggle('expanded');
                        }
                        if (window.GSThemeMotion && typeof window.GSThemeMotion.positionNavPill === 'function') {
                            window.GSThemeMotion.positionNavPill(false);
                        }
                        return;
                    }
                    navigateShell(mod, {});
                    return;
                }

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

        if (isPersistentShellHost()) {
            document.querySelectorAll('#navSubmenuOrders .nav-subitem[data-orders-tab]').forEach(subEl => {
                subEl.addEventListener('click', (e) => {
                    e.preventDefault();
                    const tab = subEl.dataset.ordersTab || 'new-order';
                    if (tab === 'new-order') {
                        const frameEl = document.getElementById('erpContentFrame');
                        if (frameEl && currentFrameModule === 'orders') {
                            try {
                                const fw = frameEl.contentWindow;
                                if (fw && fw.OrdersModule && typeof fw.OrdersModule.confirmAndResetToNewOrder === 'function') {
                                    const confirmed = fw.OrdersModule.confirmAndResetToNewOrder();
                                    if (!confirmed) return;
                                    activeModule = 'orders';
                                    syncSidebarSubmenuHighlight('orders', 'new-order');
                                    updateShellBrowserUrl('orders', { tab: 'new-order' }, false);
                                    updateGlobalSidebarBadges();
                                    return;
                                }
                            } catch (_) {
                                // Cross-origin / file:// fallback: delegate confirmation & reset to embedded orders iframe
                                try {
                                    frameEl.contentWindow.postMessage({
                                        type: 'ERP_SHELL_CMD',
                                        action: 'subtab',
                                        mod: 'orders',
                                        params: { tab: 'new-order', resetNewOrder: true }
                                    }, '*');
                                    return;
                                } catch (_) {}
                            }
                        }
                        navigateShell('orders', { tab: 'new-order' }, { forceReload: currentFrameModule === 'orders' });
                        return;
                    }
                    navigateShell('orders', { tab });
                });
            });
            document.querySelectorAll('#navSubmenuWorkstatus .nav-subitem[data-ws-tab]').forEach(subEl => {
                subEl.addEventListener('click', (e) => {
                    e.preventDefault();
                    const tab = subEl.getAttribute('data-ws-tab') || 'board';
                    navigateShell('workstatus', { tab });
                });
            });
            document.querySelectorAll('#navSubmenuHr .nav-subitem[data-hr-tab]').forEach(subEl => {
                subEl.addEventListener('click', (e) => {
                    e.preventDefault();
                    const subtab = subEl.getAttribute('data-hr-tab') || 'attendance';
                    navigateShell('schedule', { tab: 'hr', subtab });
                });
            });
            document.querySelectorAll('#navSubmenuInventory .nav-subitem[data-inv-tab]').forEach(subEl => {
                subEl.addEventListener('click', (e) => {
                    e.preventDefault();
                    const tab = subEl.getAttribute('data-inv-tab') || 'full-inventory';
                    if (getRestrictedInventoryTabs().includes(tab)) {
                        alert(tApp(
                            `Current account (${activeEmployee.name} — ${activeEmployee.role}) does not have access to [${tab.toUpperCase()}].`,
                            `현재 계정(${activeEmployee.name} — ${activeEmployee.role}) 권한으로는 해당 메뉴에 접근할 수 없습니다.`
                        ));
                        return;
                    }
                    navigateShell('inventory', { tab });
                });
            });

            window.addEventListener('popstate', () => {
                const route = parseShellRouteFromSearch(window.location.search);
                navigateShell(route.mod, route.params, { skipHistory: true });
            });

            window.addEventListener('storage', (e) => {
                if (!e || !e.key) return;
                if (window.ERPLevelConfig && e.key === window.ERPLevelConfig.STORAGE_KEY) {
                    window.ERPLevelConfig.reloadFromStorage();
                    syncShellDataFromChild();
                    return;
                }
                if (e.key.startsWith('gsworld_erp_') || e.key.startsWith('smart_factory_')) {
                    syncShellDataFromChild();
                }
            });

            window.addEventListener('message', (e) => {
                const msg = e && e.data;
                if (!msg || msg.type !== 'ERP_CHILD_SYNC') return;
                if (msg.event === 'route') {
                    syncShellRouteFromChild(msg.mod, msg.url || '');
                } else if (msg.event === 'data') {
                    syncShellDataFromChild();
                } else if (msg.event === 'navigate' && msg.mod) {
                    navigateShell(msg.mod, msg.params || {}, msg.options || {});
                } else if (msg.event === 'logout') {
                    isEmployeeAuthenticated = false;
                    try { sessionStorage.removeItem(STORAGE_KEY_EMPLOYEE_AUTH); } catch (_) {}
                    try { localStorage.removeItem(STORAGE_KEY_AUTH_MIRROR); } catch (_) {}
                    window.location.replace('login.html?logout=1');
                }
            });
        }

        if (IS_EMBEDDED_FRAME && window.parent && window.parent !== window) {
            const notifyParentRoute = (urlVal) => {
                try {
                    if (window.parent.ERPApp && typeof window.parent.ERPApp.syncShellRouteFromChild === 'function') {
                        window.parent.ERPApp.syncShellRouteFromChild(activeModule, urlVal || window.location.search);
                        return;
                    }
                } catch (_) {}
                try {
                    window.parent.postMessage({
                        type: 'ERP_CHILD_SYNC',
                        event: 'route',
                        mod: activeModule,
                        url: String(urlVal || window.location.search || '')
                    }, '*');
                } catch (_) {}
            };

            window.addEventListener('message', (e) => {
                const msg = e && e.data;
                if (!msg || msg.type !== 'ERP_SHELL_CMD') return;
                if (msg.action === 'subtab') {
                    const p = msg.params || {};
                    if (activeModule === 'orders' && window.OrdersModule) {
                        if (p.customerCardId && typeof window.OrdersModule.startNewOrderForCustomer === 'function') {
                            window.OrdersModule.startNewOrderForCustomer(p.customerCardId);
                        } else if (p.resetNewOrder && typeof window.OrdersModule.confirmAndResetToNewOrder === 'function') {
                            window.OrdersModule.confirmAndResetToNewOrder();
                        } else if (p.tab && typeof window.OrdersModule.switchSubTab === 'function') {
                            window.OrdersModule.switchSubTab(p.tab);
                        }
                        if (p.jobNo && typeof window.OrdersModule.openJobSheetModalByJobNo === 'function') {
                            window.OrdersModule.openJobSheetModalByJobNo(p.jobNo);
                        }
                    } else if (activeModule === 'workstatus' && window.WorkStatusModule) {
                        if (p.tab && typeof window.WorkStatusModule.setSubTab === 'function') {
                            window.WorkStatusModule.setSubTab(p.tab);
                        }
                        if (p.jobId && typeof window.WorkStatusModule.openJobSheet === 'function') {
                            window.WorkStatusModule.openJobSheet(p.jobId);
                        }
                    } else if (activeModule === 'inventory' && window.InventoryModule) {
                        if (p.tab && typeof window.InventoryModule.setMainView === 'function') {
                            window.InventoryModule.setMainView(p.tab, p.focus || '');
                        }
                    } else if (activeModule === 'schedule' && window.ScheduleModule) {
                        if (p.tab && typeof window.ScheduleModule.setActiveTab === 'function') {
                            window.ScheduleModule.setActiveTab(p.tab, false, p.subtab || '');
                        }
                    }
                } else if (msg.action === 'theme' && msg.theme) {
                    if (window.GSThemeMotion && typeof window.GSThemeMotion.applyTheme === 'function') {
                        window.GSThemeMotion.applyTheme(msg.theme, false);
                    } else {
                        document.documentElement.setAttribute('data-theme', msg.theme);
                    }
                } else if (msg.action === 'lang' && msg.lang) {
                    if (window.ERPI18n && typeof window.ERPI18n.setLang === 'function') {
                        window.ERPI18n.setLang(msg.lang);
                    }
                }
            });

            // Hook replaceState / pushState inside embedded modules so internal tab clicks sync outer sidebar & URL
            try {
                const origReplace = window.history.replaceState;
                const origPush = window.history.pushState;
                window.history.replaceState = function (state, title, url) {
                    const res = origReplace.apply(this, arguments);
                    notifyParentRoute(url);
                    return res;
                };
                window.history.pushState = function (state, title, url) {
                    const res = origPush.apply(this, arguments);
                    notifyParentRoute(url);
                    return res;
                };
            } catch (_) {}
        }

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
            if (!isPersistentShellHost()) {
                refreshAllModules();
            }
        });

        window.addEventListener('erp-levels-changed', () => {
            if (window.ERPLevelConfig && typeof window.ERPLevelConfig.reloadFromStorage === 'function') {
                window.ERPLevelConfig.reloadFromStorage();
            }
            if (isEmployeeAuthenticated && activeEmployee) {
                activeEmployee = getEmployeeAccount(activeEmployee.login_id || activeEmployee.card_id);
                adminOverride = Boolean(activeEmployee.is_admin);
                applyRolePermissionsUI();
            }
        });

        window.addEventListener('erp-data-changed', () => {
            if (window.ERPLevelConfig && typeof window.ERPLevelConfig.reloadFromStorage === 'function') {
                window.ERPLevelConfig.reloadFromStorage();
            }
            if (isEmployeeAuthenticated && activeEmployee) {
                activeEmployee = getEmployeeAccount(activeEmployee.login_id || activeEmployee.card_id);
                applyRolePermissionsUI();
            }
            updateGlobalSidebarBadges();
            if (IS_EMBEDDED_FRAME && window.parent && window.parent !== window) {
                try {
                    if (window.parent.ERPApp && typeof window.parent.ERPApp.syncShellDataFromChild === 'function') {
                        window.parent.ERPApp.syncShellDataFromChild();
                        return;
                    }
                } catch (_) {}
                try {
                    window.parent.postMessage({ type: 'ERP_CHILD_SYNC', event: 'data' }, '*');
                } catch (_) {}
            }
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

    async function syncGlobalHrApprovalsOnStartup() {
        try {
            const sbClient = window.erpSupabaseClient;
            if (!sbClient) return;
            const { data, error } = await sbClient
                .from('erp_settings')
                .select('setting_key, setting_value, updated_at')
                .in('setting_key', ['erp_hr_approvals_v1', 'erp_hr_approval_config_v1']);
            if (error || !Array.isArray(data)) return;
            const appRow = data.find(d => d && d.setting_key === 'erp_hr_approvals_v1');
            if (appRow && appRow.setting_value && Array.isArray(appRow.setting_value.records)) {
                const remoteRecs = appRow.setting_value.records;
                const remoteDel = Array.isArray(appRow.setting_value.deleted_ids) ? appRow.setting_value.deleted_ids : [];
                let localRecs = [];
                let localDel = [];
                try { localRecs = JSON.parse(localStorage.getItem('gsworld_erp_hr_approvals_v1') || '[]'); } catch (_) {}
                try { localDel = JSON.parse(localStorage.getItem('gsworld_erp_hr_approvals_deleted_v1') || '[]'); } catch (_) {}
                const delSet = new Set([...(Array.isArray(localDel) ? localDel : []), ...remoteDel]);
                const byId = new Map();
                const ingest = (arr) => {
                    (Array.isArray(arr) ? arr : []).forEach(rec => {
                        if (!rec || !rec.id || delSet.has(rec.id)) return;
                        const prev = byId.get(rec.id);
                        if (!prev) {
                            byId.set(rec.id, rec);
                        } else {
                            const tA = new Date(prev.updated_at || prev.created_at || 0).getTime();
                            const tB = new Date(rec.updated_at || rec.created_at || 0).getTime();
                            byId.set(rec.id, tB >= tA ? rec : prev);
                        }
                    });
                };
                ingest(remoteRecs);
                ingest(localRecs);
                const merged = Array.from(byId.values()).sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime());
                localStorage.setItem('gsworld_erp_hr_approvals_v1', JSON.stringify(merged));
                localStorage.setItem('gsworld_erp_hr_approvals_deleted_v1', JSON.stringify(Array.from(delSet).slice(-300)));
                updateGlobalSidebarBadges();
            }
            const cfgRow = data.find(d => d && d.setting_key === 'erp_hr_approval_config_v1');
            if (cfgRow && cfgRow.setting_value && typeof cfgRow.setting_value === 'object') {
                localStorage.setItem('gsworld_erp_hr_approval_config_v1', JSON.stringify(cfgRow.setting_value));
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

        // 1. Render all Lucide icons synchronously BEFORE any network await (eliminates 100% of icon pop-in/flicker!)
        if (window.lucide && !IS_EMBEDDED_FRAME) {
            try { window.lucide.createIcons(); } catch (_) {}
        }

        initGlobalSupabaseShell();
        ensureMobileShellChrome();
        ensureErpEmployeeLoginGate();
        bindShellEvents();

        // 2. Restore authenticated Employee session synchronously on Frame 0
        const restoredAuth = readRestoredEmployeeAuth();

        if (restoredAuth && (restoredAuth.login_id || restoredAuth.card_id || restoredAuth.email)) {
            isEmployeeAuthenticated = true;
            activeEmployee = getEmployeeAccount(restoredAuth.login_id || restoredAuth.card_id || restoredAuth.email, restoredAuth);
            adminOverride = Boolean(activeEmployee.is_admin);
            // If an embedded child module is NOT permitted for this role, block rendering and redirect immediately
            const initAllowed = adminOverride ? ALL_MODULES : (activeEmployee.allowed_views || []);
            if (IS_EMBEDDED_FRAME && !initAllowed.includes(activeModule)) {
                document.documentElement.style.visibility = 'hidden';
                const safeMod = initAllowed.includes(activeEmployee.default_view)
                    ? activeEmployee.default_view
                    : (initAllowed[0] || 'dashboard');
                requestParentShellNavigate(safeMod, {}, { animate: false, replaceHistory: true });
                return;
            }
            document.documentElement.style.visibility = 'visible';
            const erpLayout = document.querySelector('.erp-layout');
            if (erpLayout) erpLayout.style.visibility = 'visible';
        } else if (!IS_EMBEDDED_FRAME) {
            isEmployeeAuthenticated = false;
            openErpEmployeeLoginModal();
            return;
        } else {
            document.documentElement.style.visibility = 'visible';
        }

        applyRolePermissionsUI();
        updateLangButtonLabel();
        updateGlobalSidebarBadges();

        // 3. Persistent Shell Mode: mount initial right-side iframe immediately without waiting for Supabase!
        if (isPersistentShellHost()) {
            const rawSearchParams = new URLSearchParams(window.location.search || '');
            const hasExplicitPage = Boolean(rawSearchParams.get('page') || rawSearchParams.get('module'));
            const initialRoute = parseShellRouteFromSearch(window.location.search);
            const allowedViews = adminOverride
                ? ALL_MODULES
                : (activeEmployee.allowed_views || ALL_MODULES);

            // Level F on mobile: always open Clock In / Clock Out (HR -> Timesheet) first on fresh landing
            const shouldOpenLevelFMobileClock = !hasExplicitPage
                && isMobileViewport()
                && isLevelFEmployee(activeEmployee)
                && allowedViews.includes('schedule');

            const startMod = shouldOpenLevelFMobileClock
                ? 'schedule'
                : (allowedViews.includes(initialRoute.mod)
                    ? initialRoute.mod
                    : (allowedViews.includes(activeEmployee.default_view) ? activeEmployee.default_view : (allowedViews[0] || 'dashboard')));
            const startParams = shouldOpenLevelFMobileClock
                ? { tab: 'hr', subtab: 'attendance' }
                : initialRoute.params;

            navigateShell(startMod, startParams, { animate: false, replaceHistory: true });
            updateMobileTopbarUI(startMod, startParams);
            if (window.lucide) {
                try { window.lucide.createIcons(); } catch (_) {}
            }

            // Background cloud syncs update badges & employee permissions smoothly without blocking UI
            syncGlobal3dInventoryOnStartup();
            syncGlobalOrdersFromSupabaseOnStartup();
            syncGlobalHrApprovalsOnStartup();
            await Promise.all([syncEmployeeContactsFromSupabase(), syncEmployeeLevelsFromSupabase()]);
            activeEmployee = getEmployeeAccount(restoredAuth.login_id || restoredAuth.card_id || restoredAuth.email, restoredAuth);
            adminOverride = Boolean(activeEmployee.is_admin);
            applyRolePermissionsUI();
            updateGlobalSidebarBadges();
            return;
        }

        // 4. Embedded Child Frame (or standalone fallback): notify parent Shell & render active module
        if (IS_EMBEDDED_FRAME && window.parent && window.parent !== window) {
            let syncedDirect = false;
            try {
                if (window.parent.ERPApp && typeof window.parent.ERPApp.syncShellRouteFromChild === 'function') {
                    window.parent.ERPApp.syncShellRouteFromChild(activeModule, window.location.search);
                    syncedDirect = true;
                }
            } catch (_) {}
            if (!syncedDirect) {
                try {
                    window.parent.postMessage({
                        type: 'ERP_CHILD_SYNC',
                        event: 'route',
                        mod: activeModule,
                        url: window.location.search || ''
                    }, '*');
                } catch (_) {}
            }
        } else {
            syncGlobal3dInventoryOnStartup();
            syncGlobalOrdersFromSupabaseOnStartup();
        }

        if (!IS_EMBEDDED_FRAME && window.ContactsModule && typeof window.ContactsModule.init === 'function') {
            await window.ContactsModule.init();
        } else if (activeModule === 'contacts' && window.ContactsModule && typeof window.ContactsModule.init === 'function') {
            await window.ContactsModule.init();
        } else if (!IS_EMBEDDED_FRAME) {
            await Promise.all([syncEmployeeContactsFromSupabase(), syncEmployeeLevelsFromSupabase()]);
        } else {
            syncEmployeeLevelsFromSupabase();
        }

        if (restoredAuth) {
            activeEmployee = getEmployeeAccount(restoredAuth.login_id || restoredAuth.card_id || restoredAuth.email, restoredAuth);
            adminOverride = Boolean(activeEmployee.is_admin);
        }
        applyRolePermissionsUI();
        window.dispatchEvent(new CustomEvent('erp-role-changed', { detail: { employee: activeEmployee } }));
        updateLangButtonLabel();
        switchModule(activeModule);

        if (window.lucide) window.lucide.createIcons();
    });

    window.ERPApp = {
        switchModule,
        navigateShell,
        syncShellRouteFromChild,
        syncShellDataFromChild,
        isPersistentShellHost,
        isEmbeddedFrame: () => IS_EMBEDDED_FRAME,
        setEmployeeRole,
        getActiveEmployee: () => activeEmployee,
        getRestrictedInventoryTabs,
        toggleAdminOverride: (val) => setEmployeeRole(activeEmployee.login_id, val),
        clearAllBusinessData,
        refreshAll: refreshAllModules,
        MODULE_PAGES
    };
})(window);
