// ============================================================
// GSWORLD TOTAL ERP SYSTEM - Configuration, Roles & Product Presets
// ============================================================

// Default Supabase connection settings
const DEFAULT_SUPABASE_CONFIG = {
    url: 'https://lrpmdelrvebjzuqaskni.supabase.co',
    key: 'sb_publishable_CsNJc1ZebGGAABq7YUL_jA_T3rm6_8K'
};

// 4 Primary Contact Categories & Card Type Mappings (English Default)
const ERP_CARD_TYPES = {
    Customer: [
        'Whole Sale Customer',
        'Contractor',
        'Retailer',
        'Individual / Direct Customer'
    ],
    Supplier: [
        'Hardware Supplier',
        'Motor Supplier',
        'Powder Coat Supplier',
        'Fabric / Material Supplier',
        'Office Supplies'
    ],
    Employee: [
        'Factory Worker (Production)',
        'Sales / Office Staff',
        'Accounting Staff',
        'System Admin / Management'
    ],
    Others: [
        'One-time Vendor',
        'Freight / Courier',
        'Equipment Maintenance',
        'Other Contact'
    ]
};

// Product lines with customer-specific discount % (Always displayed in 2x3 grid)
const DISCOUNT_PRODUCTS = [
    'FAA',
    'WA',
    'OZTECH',
    'Genius',
    'TruScreen',
    'Louvre'
];

// Card ID prefix rules by category
const CARD_ID_PREFIX = {
    Customer: 'CF',
    Supplier: 'SP',
    Employee: 'EM',
    Others: 'OT'
};

// 6-Stage Factory Production Pipeline
const PRODUCTION_STAGES = [
    { key: 'Fabric', label: '1. Fabric', label_ko: '1. Fabric (원단재단)', color: '#3b82f6', icon: 'scissors' },
    { key: 'Cutting', label: '2. Cutting', label_ko: '2. Cutting (알루미늄절단)', color: '#8b5cf6', icon: 'ruler' },
    { key: 'Coating', label: '3. Coating', label_ko: '3. Coating (파우더코팅)', color: '#f59e0b', icon: 'paintbrush' },
    { key: 'Assemble', label: '4. Assemble', label_ko: '4. Assemble (모터/조립)', color: '#06b6d4', icon: 'wrench' },
    { key: 'Packing', label: '5. Packing', label_ko: '5. Packing (검수/포장)', color: '#10b981', icon: 'package-check' },
    { key: 'Dispatch', label: '6. Dispatch', label_ko: '6. Dispatch (출고완료)', color: '#059669', icon: 'truck' }
];

// Employee Accounts & Role-Based Access Control (RBAC)
const ERP_EMPLOYEE_ACCOUNTS = [
    {
        login_id: 'jun',
        card_id: 'EM3000000',
        name: 'Jun Park (System Admin)',
        name_ko: 'Jun Park (박준 - 총괄관리자)',
        role: 'Admin',
        role_label: 'System Admin / Management',
        badge_color: '#2563eb',
        allowed_views: ['dashboard', 'contacts', 'orders', 'workstatus', 'inventory', 'analysis', 'accounting', 'settings', 'schedule'],
        default_view: 'dashboard',
        description: 'Full access to all modules, pricing, discounts, work orders & accounting',
        description_ko: '전 모듈 열람/수정, 단가/할인 설정, 작업지시서 및 회계 승인 권한'
    },
    {
        login_id: 'minsoo',
        card_id: 'EM3000001',
        name: 'Minsoo Kim (Factory Supervisor)',
        name_ko: 'Minsoo Kim (김민수 - 생산반장)',
        role: 'Factory Worker',
        role_label: 'Factory Worker (Production)',
        badge_color: '#d97706',
        allowed_views: ['dashboard', 'workstatus', 'inventory', 'analysis', 'schedule'],
        default_view: 'dashboard',
        description: 'Dashboard low-stock/issue alerts, 6-stage production board, job sheets & inventory',
        description_ko: '대시보드 부족재고/이슈 알림, 6단계 공정 보드, 작업지시서 및 파트 재고 확인'
    },
    {
        login_id: 'seoyeon',
        card_id: 'EM3000002',
        name: 'Seoyeon Lee (Accounting)',
        name_ko: 'Seoyeon Lee (이서연 - 회계팀)',
        role: 'Accounting',
        role_label: 'Accounting Staff',
        badge_color: '#7c3aed',
        allowed_views: ['dashboard', 'contacts', 'orders', 'accounting', 'analysis', 'schedule'],
        default_view: 'accounting',
        description: 'A/R balance, custom payments, sales reports & customer credit management',
        description_ko: '미수금(A/R Balance), 고객 결제(Custom Payment), 매출 리포트 및 거래처 신용 관리'
    },
    {
        login_id: 'sarah',
        card_id: 'EM3000003',
        name: 'Sarah Connor (Sales & Office)',
        name_ko: 'Sarah Connor (사라 - 영업/오피스)',
        role: 'Sales/Office',
        role_label: 'Sales / Office Staff',
        badge_color: '#059669',
        allowed_views: ['dashboard', 'contacts', 'orders', 'workstatus', 'inventory', 'analysis', 'schedule'],
        default_view: 'orders',
        description: 'Customer cards, order entry, portal order approval, job sheet generation & dispatch tracking',
        description_ko: '고객 카드 관리, 오더/온라인 포탈 접수 승인, 작업지시서 발행 및 출고 일정 확인'
    }
];

// 6-Tier Employee Permission Levels (Level A ~ Level F)
const DEFAULT_ERP_EMPLOYEE_LEVELS = {
    'Level A': {
        level: 'Level A',
        label_en: 'Level A — General Manager',
        label_ko: 'Level A — General Manager',
        description: 'General Manager — Full access to all system modules, pricing, settings, accounting & work directions',
        description_ko: 'General Manager — 시스템 전체 엑세스 최고 권한 등급',
        allowed_views: ['dashboard', 'contacts', 'orders', 'workstatus', 'inventory', 'analysis', 'accounting', 'settings', 'schedule'],
        restricted_inv_tabs: [],
        default_view: 'dashboard',
        is_admin: true,
        can_edit_work_direction: true,
        can_view_unit_cost: true,
        can_edit_timesheet: true,
        can_manage_hr: true,
        bg: '#eff6ff',
        fg: '#1d4ed8'
    },
    'Level B': {
        level: 'Level B',
        label_en: 'Level B — Operations Manager',
        label_ko: 'Level B — Operations Manager',
        description: 'Operations Manager — Operations oversight, orders, work directions, reporting & team management',
        description_ko: 'Operations Manager — 운영 총괄 및 주요 모듈 관리 등급',
        allowed_views: ['dashboard', 'contacts', 'orders', 'accounting', 'analysis', 'schedule'],
        restricted_inv_tabs: [],
        default_view: 'accounting',
        is_admin: false,
        can_edit_work_direction: true,
        can_view_unit_cost: false,
        can_edit_timesheet: true,
        can_manage_hr: false,
        bg: '#f5f3ff',
        fg: '#6d28d9'
    },
    'Level C': {
        level: 'Level C',
        label_en: 'Level C — Accountant, Admin',
        label_ko: 'Level C — Accountant, Admin',
        description: 'Accountant, Admin — Accounting, office administration, timesheet & operational support',
        description_ko: 'Accountant, Admin — 회계 및 오피스 행정 관리 등급',
        allowed_views: ['dashboard', 'workstatus', 'inventory', 'schedule'],
        restricted_inv_tabs: ['profiles', 'parts'],
        default_view: 'dashboard',
        is_admin: false,
        can_edit_work_direction: false,
        can_view_unit_cost: false,
        can_edit_timesheet: true,
        can_manage_hr: false,
        bg: '#ecfdf5',
        fg: '#047857'
    },
    'Level D': {
        level: 'Level D',
        label_en: 'Level D — Factory Managers',
        label_ko: 'Level D — Factory Managers',
        description: 'Factory Managers — Production floor supervision, work directions & factory coordination',
        description_ko: 'Factory Managers — 공장 생산 현장 관리 등급',
        allowed_views: ['dashboard', 'contacts', 'orders', 'workstatus', 'analysis', 'schedule'],
        restricted_inv_tabs: [],
        default_view: 'dashboard',
        is_admin: false,
        can_edit_work_direction: false,
        can_view_unit_cost: false,
        can_edit_timesheet: false,
        can_manage_hr: false,
        bg: '#f0f9ff',
        fg: '#0369a1'
    },
    'Level E': {
        level: 'Level E',
        label_en: 'Level E — Fulltime Workers',
        label_ko: 'Level E — Fulltime Workers',
        description: 'Fulltime Workers — Production board, inventory status & schedule access',
        description_ko: 'Fulltime Workers — 정규직 생산 직원 등급',
        allowed_views: ['dashboard', 'workstatus', 'inventory', 'analysis', 'schedule'],
        restricted_inv_tabs: [],
        default_view: 'dashboard',
        is_admin: false,
        can_edit_work_direction: false,
        can_view_unit_cost: false,
        can_edit_timesheet: false,
        can_manage_hr: false,
        bg: '#fefce8',
        fg: '#a16207'
    },
    'Level F': {
        level: 'Level F',
        label_en: 'Level F — Casual Workers',
        label_ko: 'Level F — Casual Workers',
        description: 'Casual Workers — Restricted to viewing Factory Work Directions & self timesheet',
        description_ko: 'Casual Workers — 작업지시서 확인 및 본인 출퇴근 기록 전용 등급',
        allowed_views: ['workstatus', 'schedule'],
        restricted_inv_tabs: ['profiles', 'parts'],
        default_view: 'workstatus',
        is_admin: false,
        can_edit_work_direction: false,
        can_view_unit_cost: false,
        can_edit_timesheet: false,
        can_manage_hr: false,
        bg: '#fffbeb',
        fg: '#b45309'
    }
};

// Mutable live copy hydrated immediately from localStorage overrides (and Supabase erp_settings)
const ERP_EMPLOYEE_LEVELS = JSON.parse(JSON.stringify(DEFAULT_ERP_EMPLOYEE_LEVELS));

// Allowed modules per role / level
const ERP_ROLE_PERMISSIONS = {
    'Level A': [...ERP_EMPLOYEE_LEVELS['Level A'].allowed_views],
    'Level B': [...ERP_EMPLOYEE_LEVELS['Level B'].allowed_views],
    'Level C': [...ERP_EMPLOYEE_LEVELS['Level C'].allowed_views],
    'Level D': [...ERP_EMPLOYEE_LEVELS['Level D'].allowed_views],
    'Level E': [...ERP_EMPLOYEE_LEVELS['Level E'].allowed_views],
    'Level F': [...ERP_EMPLOYEE_LEVELS['Level F'].allowed_views],
    'Admin': ['dashboard', 'contacts', 'orders', 'workstatus', 'inventory', 'analysis', 'accounting', 'settings', 'schedule'],
    'Factory Worker': ['workstatus', 'schedule'],
    'Accounting': ['dashboard', 'contacts', 'orders', 'accounting', 'analysis', 'schedule'],
    'Sales/Office': ['dashboard', 'contacts', 'orders', 'workstatus', 'inventory', 'analysis', 'schedule']
};

// Dynamic Access Level Configuration Manager (LocalStorage + Supabase `erp_settings.erp_level_permissions_v1`)
(function initErpLevelConfigManager() {
    const STORAGE_KEY = 'gsworld_erp_level_permissions_v1';
    const CLOUD_KEY = 'erp_level_permissions_v1';
    const VALID_LEVELS = ['Level A', 'Level B', 'Level C', 'Level D', 'Level E', 'Level F'];
    const ALL_MODULE_DEFS = [
        { key: 'dashboard',  label_en: 'Dashboard',          label_ko: '대시보드 (Dashboard)' },
        { key: 'contacts',   label_en: 'Contacts',           label_ko: '거래처 (Contacts)' },
        { key: 'orders',     label_en: 'Orders',             label_ko: '오더 (Orders)' },
        { key: 'workstatus', label_en: 'Job Status',         label_ko: '작업현황 (Job Status)' },
        { key: 'inventory',  label_en: 'Inventory / BOM',    label_ko: '재고 / BOM (Inventory)' },
        { key: 'analysis',   label_en: 'Analysis',           label_ko: '통계 / 분석 (Analysis)' },
        { key: 'accounting', label_en: 'Accounting & Sales', label_ko: '회계 / 결제 (Accounting)' },
        { key: 'settings',   label_en: 'Settings',           label_ko: '환경설정 (Settings)' },
        { key: 'schedule',   label_en: 'Schedule & HR',      label_ko: '일정 및 HR (Schedule & HR)' }
    ];
    const INVENTORY_SUBTAB_DEFS = [
        { key: 'profiles', label_en: 'Profile DB Access', label_ko: 'Profile DB 접근 허용' },
        { key: 'parts',    label_en: 'Part DB Access',    label_ko: 'Part DB 접근 허용' }
    ];
    const FEATURE_PERM_DEFS = [
        {
            key: 'can_edit_work_direction',
            label_en: 'Work Direction Inline Edit',
            label_ko: '작업지시서 인라인 편집',
            hint_en: 'Edit specs, notes & cutting fields directly inside Work Directions',
            hint_ko: '작업지시서(Work Direction) 내 사양·메모 직접 편집 허용'
        },
        {
            key: 'can_view_unit_cost',
            label_en: 'View Inventory Unit Cost & Valuation',
            label_ko: '재고 단가 및 자산금액 열람',
            hint_en: 'Display Unit Cost and Stock Valuation columns in Inventory DB',
            hint_ko: '재고 DB에서 단가(Unit Cost) 및 총 재고자산 금액 표시'
        },
        {
            key: 'can_edit_timesheet',
            label_en: 'Timesheet Edit & Factory GPS Setup',
            label_ko: '근태 시간 편집 및 공장 GPS 설정',
            hint_en: 'View all staff timesheets, edit/add clock records & configure factory GPS radius',
            hint_ko: '전 직원 출퇴근 조회, 시간 수정·수동 추가 및 공장 GPS 반경 설정'
        },
        {
            key: 'can_manage_hr',
            label_en: 'HR Employee Directory & Level Settings',
            label_ko: '전체 직원 인사·계정 및 레벨 관리',
            hint_en: 'Manage all employee cards, ERP passwords & access level settings',
            hint_ko: '전체 직원 카드, ERP 로그인 계정/비밀번호 및 레벨별 권한 설정 관리'
        }
    ];
    const VALID_MODULE_KEYS = ALL_MODULE_DEFS.map(m => m.key);
    const VALID_INV_SUBKEYS = INVENTORY_SUBTAB_DEFS.map(m => m.key);

    function cloneDeep(obj) {
        return JSON.parse(JSON.stringify(obj));
    }

    function normalizeLevelEntry(lvlKey, rawEntry) {
        const def = DEFAULT_ERP_EMPLOYEE_LEVELS[lvlKey];
        if (!def) return null;
        const src = (rawEntry && typeof rawEntry === 'object') ? rawEntry : {};
        let allowed = Array.isArray(src.allowed_views)
            ? Array.from(new Set(src.allowed_views.map(v => String(v || '').trim().toLowerCase()).filter(v => VALID_MODULE_KEYS.includes(v))))
            : [...def.allowed_views];
        if (allowed.length === 0) allowed = ['schedule'];

        let restrictedInv = Array.isArray(src.restricted_inv_tabs)
            ? Array.from(new Set(src.restricted_inv_tabs.map(v => String(v || '').trim().toLowerCase()).filter(v => VALID_INV_SUBKEYS.includes(v))))
            : [...(def.restricted_inv_tabs || [])];

        let defaultView = String(src.default_view || def.default_view || 'dashboard').trim().toLowerCase();
        if (!allowed.includes(defaultView)) {
            defaultView = allowed[0] || 'dashboard';
        }

        const isAdmin = lvlKey === 'Level A' ? true : Boolean(src.is_admin ?? def.is_admin);
        let canManageHr = lvlKey === 'Level A' ? true : Boolean(src.can_manage_hr ?? def.can_manage_hr);
        let canEditWd = Boolean(src.can_edit_work_direction ?? def.can_edit_work_direction);
        let canViewCost = Boolean(src.can_view_unit_cost ?? def.can_view_unit_cost);
        let canEditTs = Boolean(src.can_edit_timesheet ?? def.can_edit_timesheet);

        // Master safety guard for Level A: never allow locking out Admin from Dashboard / Schedule(HR) / Settings
        if (lvlKey === 'Level A') {
            ['dashboard', 'schedule', 'settings'].forEach(reqMod => {
                if (!allowed.includes(reqMod)) allowed.push(reqMod);
            });
            canManageHr = true;
        }

        // Upgrade legacy default labels to current official titles while preserving any custom user-edited title
        const LEGACY_DEFAULT_LABELS = new Set([
            'level a — full system access',
            'level b — company accounting & financial access',
            'level c — job status, inventory status & 3d map',
            'level d — custom role (tbd)',
            'level e — custom role (tbd)',
            'level f — work direction view only',
            'level a — 최고 권한 등급 (전체 시스템 엑세스)',
            'level b — 회사 회계 정보 열람 등급',
            'level c — 작업현황·재고현황·3d맵 권한',
            'level d — 추후 기능 및 제한 설정',
            'level e — 추후 기능 및 제한 설정',
            'level f — 작업지시서 내용 확인 전용 등급'
        ]);
        const rawLabelEn = String(src.label_en ?? '').trim();
        const rawLabelKo = String(src.label_ko ?? src.label_en ?? '').trim();
        const labelEn = (!rawLabelEn || LEGACY_DEFAULT_LABELS.has(rawLabelEn.toLowerCase())) ? def.label_en : rawLabelEn;
        const labelKo = (!rawLabelKo || LEGACY_DEFAULT_LABELS.has(rawLabelKo.toLowerCase())) ? def.label_ko : rawLabelKo;
        const descEn = String(src.description ?? def.description).trim();
        const descKo = String(src.description_ko ?? src.description ?? def.description_ko).trim();

        return {
            ...def,
            level: lvlKey,
            label_en: labelEn,
            label_ko: labelKo,
            description: descEn,
            description_ko: descKo,
            allowed_views: allowed,
            restricted_inv_tabs: restrictedInv,
            default_view: defaultView,
            is_admin: isAdmin,
            can_edit_work_direction: canEditWd,
            can_view_unit_cost: canViewCost,
            can_edit_timesheet: canEditTs,
            can_manage_hr: canManageHr
        };
    }

    function applyLevelsMapInPlace(levelsMap) {
        if (!levelsMap || typeof levelsMap !== 'object') return;
        VALID_LEVELS.forEach(lvlKey => {
            const norm = normalizeLevelEntry(lvlKey, levelsMap[lvlKey]);
            if (norm) {
                ERP_EMPLOYEE_LEVELS[lvlKey] = norm;
                ERP_ROLE_PERMISSIONS[lvlKey] = [...norm.allowed_views];
            }
        });
    }

    function loadStoredWrapper() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) return null;
            const parsed = JSON.parse(raw);
            if (!parsed || typeof parsed !== 'object') return null;
            if (parsed.levels && typeof parsed.levels === 'object') {
                return { levels: parsed.levels, updated_at: parsed.updated_at || '' };
            }
            if (parsed['Level A'] || parsed['Level B'] || parsed['Level C']) {
                return { levels: parsed, updated_at: parsed.updated_at || '' };
            }
        } catch (_) {}
        return null;
    }

    function reloadFromStorage() {
        const stored = loadStoredWrapper();
        if (stored && stored.levels) {
            applyLevelsMapInPlace(stored.levels);
        } else {
            applyLevelsMapInPlace(DEFAULT_ERP_EMPLOYEE_LEVELS);
        }
        return getAll();
    }

    function getAll() {
        const out = {};
        VALID_LEVELS.forEach(k => {
            out[k] = cloneDeep(ERP_EMPLOYEE_LEVELS[k] || DEFAULT_ERP_EMPLOYEE_LEVELS[k]);
        });
        return out;
    }

    function getLevel(levelName) {
        const clean = String(levelName || '').trim();
        if (ERP_EMPLOYEE_LEVELS[clean]) return cloneDeep(ERP_EMPLOYEE_LEVELS[clean]);
        const low = clean.toLowerCase();
        const hit = VALID_LEVELS.find(k => k.toLowerCase() === low);
        if (hit) return cloneDeep(ERP_EMPLOYEE_LEVELS[hit]);
        if (low === 'admin' || low === 'super admin' || low === 'master') return cloneDeep(ERP_EMPLOYEE_LEVELS['Level A']);
        return null;
    }

    function hasFeature(levelName, featureKey) {
        const info = getLevel(levelName);
        if (!info) return false;
        if (featureKey === 'can_manage_hr' && info.level === 'Level A') return true;
        return Boolean(info[featureKey]);
    }

    function saveAll(nextLevelsMap, opts = {}) {
        const normalized = {};
        VALID_LEVELS.forEach(lvlKey => {
            normalized[lvlKey] = normalizeLevelEntry(lvlKey, nextLevelsMap ? nextLevelsMap[lvlKey] : null);
        });
        applyLevelsMapInPlace(normalized);
        const wrapper = {
            levels: normalized,
            updated_at: opts.updated_at || new Date().toISOString()
        };
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(wrapper));
        } catch (_) {}
        if (!opts.silent && typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
            try {
                window.dispatchEvent(new CustomEvent('erp-levels-changed', { detail: { levels: normalized } }));
                window.dispatchEvent(new CustomEvent('erp-data-changed', { detail: { source: 'level-config' } }));
            } catch (_) {}
        }
        return wrapper;
    }

    function resetDefaults() {
        return saveAll(cloneDeep(DEFAULT_ERP_EMPLOYEE_LEVELS));
    }

    function applyRemoteSnapshot(remoteVal) {
        if (!remoteVal || typeof remoteVal !== 'object') return false;
        const remoteLevels = (remoteVal.levels && typeof remoteVal.levels === 'object') ? remoteVal.levels : remoteVal;
        const hasAny = VALID_LEVELS.some(k => remoteLevels[k] && typeof remoteLevels[k] === 'object');
        if (!hasAny) return false;
        const localWrap = loadStoredWrapper();
        const tLoc = localWrap && localWrap.updated_at ? Date.parse(localWrap.updated_at) || 0 : 0;
        const tRem = remoteVal.updated_at ? Date.parse(remoteVal.updated_at) || 0 : 0;
        if (tLoc > 0 && tRem > 0 && tLoc > tRem) return false;
        saveAll(remoteLevels, { updated_at: remoteVal.updated_at || new Date().toISOString(), silent: false });
        return true;
    }

    // Hydrate immediately on Frame 0 before app.js initializes
    reloadFromStorage();

    if (typeof window !== 'undefined') {
        window.ERPLevelConfig = {
            STORAGE_KEY,
            CLOUD_KEY,
            VALID_LEVELS,
            ALL_MODULE_DEFS,
            INVENTORY_SUBTAB_DEFS,
            FEATURE_PERM_DEFS,
            getDefaults: () => cloneDeep(DEFAULT_ERP_EMPLOYEE_LEVELS),
            getAll,
            getLevel,
            hasFeature,
            reloadFromStorage,
            saveAll,
            resetDefaults,
            applyRemoteSnapshot,
            getUpdatedAt: () => {
                const w = loadStoredWrapper();
                return w ? (w.updated_at || '') : '';
            }
        };
    }
})();

// Product Base Pricing & Specification Presets ($AUD)
const PRODUCT_CATALOG = {
    FAA: {
        code: 'FAA',
        name: 'Folding Arm Awning',
        name_ko: 'Folding Arm Awning (전동 접이식 어닝)',
        basePrice: 1450,
        perSqmRate: 185,
        defaultWidth: 4000,
        defaultDrop: 3000,
        leadTimeDays: 7
    },
    WA: {
        code: 'WA',
        name: 'Window / Pivot Arm Awning',
        name_ko: 'Window / Pivot Arm Awning (윈도우 어닝)',
        basePrice: 680,
        perSqmRate: 130,
        defaultWidth: 2400,
        defaultDrop: 1800,
        leadTimeDays: 5
    },
    OZTECH: {
        code: 'OZTECH',
        name: 'OZTECH Retractable Pergola Roof',
        name_ko: 'OZTECH Retractable Pergola Roof (오즈텍 퍼골라)',
        basePrice: 3800,
        perSqmRate: 290,
        defaultWidth: 5000,
        defaultDrop: 4000,
        leadTimeDays: 12
    },
    Genius: {
        code: 'Genius',
        name: 'Genius Cassette System',
        name_ko: 'Genius Cassette System (지니어스 카세트 어닝)',
        basePrice: 1750,
        perSqmRate: 210,
        defaultWidth: 4500,
        defaultDrop: 3000,
        leadTimeDays: 8
    },
    TruScreen: {
        code: 'TruScreen',
        name: 'TruScreen Zip Outdoor Blind',
        name_ko: 'TruScreen Zip Outdoor Blind (트루스크린 지퍼 블라인드)',
        basePrice: 890,
        perSqmRate: 155,
        defaultWidth: 3200,
        defaultDrop: 2400,
        leadTimeDays: 6
    },
    Louvre: {
        code: 'Louvre',
        name: 'Motorized Aluminium Louvre System',
        name_ko: 'Motorized Aluminium Louvre System (전동 알루미늄 루버)',
        basePrice: 2950,
        perSqmRate: 320,
        defaultWidth: 4200,
        defaultDrop: 3600,
        leadTimeDays: 10
    }
};

const FRAME_COLORS = [
    'Dulux Monument (Matt)',
    'Dulux Black (Satin)',
    'Dulux Woodland Grey',
    'Dulux Surfmist / Off-White',
    'Dulux Pearl White (Gloss)',
    'Anodised Silver',
    'Custom Powder Coat (RAL)'
];

const FABRIC_OPTIONS = [
    'Dickson Orchestra Acrylic - Charcoal',
    'Dickson Orchestra Acrylic - Sand / Beige',
    'Serge Ferrari Soltis 502 - Anthracite',
    'Serge Ferrari Soltis 86/92 Mesh - Black',
    'Ricky Richards Outlook Mesh 95% - Monument',
    'Ricky Richards Outlook Mesh 99% - Slate',
    'Aluminium Louvre Blade (Powder Coated)'
];

const MOTOR_OPTIONS = [
    { name: 'Somfy Altus 50 RTS + Situo 1 Remote', surcharge: 380 },
    { name: 'Somfy Maestria 50 RTS (Obstacle Detect)', surcharge: 450 },
    { name: 'Somfy Orea 60 RTS Cassette Motor', surcharge: 490 },
    { name: 'Alpha WS-Series Tubular Motor + Remote', surcharge: 240 },
    { name: 'Linak Linear Actuator (Louvre Dedicated)', surcharge: 520 },
    { name: 'Manual Crank / Gearbox Operation', surcharge: 0 }
];

// Optional Demo Contacts (Only loaded if user explicitly clicks "Load Sample Data")
const INITIAL_SAMPLE_CONTACTS = [
    {
        id: 'sample-cf1900296',
        card_id: 'CF1900296',
        category: 'Customer',
        card_type: 'Whole Sale Customer',
        name: '104 Terrigal Esplanade',
        phone: '0418436963',
        fax: '',
        login_id: 'jun',
        login_password: '••••',
        is_admin: false,
        discounts: { FAA: 0, WA: 0, OZTECH: 0, Genius: 0, TruScreen: 0, Louvre: 0 },
        discount_rate: 0,
        discount_note: '',
        address_type: 'Office',
        street: '104 Terrigal Esplanade',
        suburb: 'TERRIGAL',
        state: 'NSW',
        postcode: '2260',
        remark: '104 Terrigal Esplanade\nTerrigal NSW 2260',
        ar_balance: 0.0000,
        credit_term: 0,
        credit_limit: 0.0000,
        credit: 0.0000,
        abn: '',
        contact_name: 'Paul Button',
        contact_phone: '0418436963',
        email: 'paul@terrigalesplanade.com.au',
        web: '',
        status: 'Active',
        logs: [
            {
                log: 'User 104 Terrigal Esplanade Information Created',
                user_id: 'richard',
                date: '22/03/2024 2:52:42 PM'
            }
        ]
    },
    {
        id: 'sample-cf1900297',
        card_id: 'CF1900297',
        category: 'Customer',
        card_type: 'Contractor',
        name: 'Sydney Louvre & Blinds Pty Ltd',
        phone: '02 9748 1122',
        fax: '02 9748 1123',
        login_id: 'sydlouvre',
        login_password: '••••',
        is_admin: false,
        discounts: { FAA: 10, WA: 10, OZTECH: 15, Genius: 5, TruScreen: 10, Louvre: 20 },
        discount_rate: 10,
        discount_note: 'Louvre 20%, OZTECH 15% special tier',
        address_type: 'Office',
        street: 'Unit 4, 15 Industrial Ave',
        suburb: 'SILVERWATER',
        state: 'NSW',
        postcode: '2128',
        remark: 'Tue/Thu factory pickup contractor',
        ar_balance: 1450.5000,
        credit_term: 30,
        credit_limit: 10000.0000,
        credit: 0.0000,
        abn: '51 824 753 556',
        contact_name: 'Mark Taylor',
        contact_phone: '0412 345 678',
        email: 'orders@sydneylouvre.com.au',
        web: 'www.sydneylouvre.com.au',
        status: 'Active',
        logs: [
            {
                log: 'User Sydney Louvre & Blinds Pty Ltd Information Created',
                user_id: 'jun',
                date: '10/04/2024 10:15:00 AM'
            }
        ]
    }
];
