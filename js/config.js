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
const ERP_EMPLOYEE_LEVELS = {
    'Level A': {
        level: 'Level A',
        label_en: 'Level A — Full System Access',
        label_ko: 'Level A — 최고 권한 등급 (전체 시스템 엑세스)',
        description: 'Full access to all system modules, pricing, settings, accounting & work directions',
        description_ko: '시스템의 모든 부분을 엑세스 할 수 있는 최고 권한 등급',
        allowed_views: ['dashboard', 'contacts', 'orders', 'workstatus', 'inventory', 'analysis', 'accounting', 'settings', 'schedule'],
        default_view: 'dashboard',
        is_admin: true,
        bg: '#eff6ff',
        fg: '#1d4ed8'
    },
    'Level B': {
        level: 'Level B',
        label_en: 'Level B — Company Accounting & Financial Access',
        label_ko: 'Level B — 회사 회계 정보 열람 등급',
        description: 'Access to company accounting, A/R balance, payments, sales reports, contacts & orders',
        description_ko: '회사의 회계 정보(미수금, 결제, 매출 리포트) 및 관련 내역 열람 등급',
        allowed_views: ['dashboard', 'contacts', 'orders', 'accounting', 'analysis', 'schedule'],
        default_view: 'accounting',
        is_admin: false,
        bg: '#f5f3ff',
        fg: '#6d28d9'
    },
    'Level C': {
        level: 'Level C',
        label_en: 'Level C — Job Status, Inventory Status & 3D Map',
        label_ko: 'Level C — 작업현황·재고현황·3D맵 권한',
        description: 'Access to Dashboard, Job Status, Inventory Status & 3D Map (Contacts, Orders, Analysis, Profile DB & Part DB restricted)',
        description_ko: '대시보드, 작업현황, Inventory Status, 3D MAP 열람 등급 (Contacts, Orders, Analysis, Profile DB, Part DB 제한)',
        allowed_views: ['dashboard', 'workstatus', 'inventory', 'schedule'],
        restricted_inv_tabs: ['profiles', 'parts'],
        default_view: 'dashboard',
        is_admin: false,
        bg: '#ecfdf5',
        fg: '#047857'
    },
    'Level D': {
        level: 'Level D',
        label_en: 'Level D — Custom Role (TBD)',
        label_ko: 'Level D — 추후 기능 및 제한 설정',
        description: 'Reserved for future feature & permission restrictions (Level D)',
        description_ko: '추후 기능 및 세부 제한 설정 등급 (Level D)',
        allowed_views: ['dashboard', 'contacts', 'orders', 'workstatus', 'analysis', 'schedule'],
        default_view: 'dashboard',
        is_admin: false,
        bg: '#f0f9ff',
        fg: '#0369a1'
    },
    'Level E': {
        level: 'Level E',
        label_en: 'Level E — Custom Role (TBD)',
        label_ko: 'Level E — 추후 기능 및 제한 설정',
        description: 'Reserved for future feature & permission restrictions (Level E)',
        description_ko: '추후 기능 및 세부 제한 설정 등급 (Level E)',
        allowed_views: ['dashboard', 'workstatus', 'inventory', 'analysis', 'schedule'],
        default_view: 'dashboard',
        is_admin: false,
        bg: '#fefce8',
        fg: '#a16207'
    },
    'Level F': {
        level: 'Level F',
        label_en: 'Level F — Work Direction View Only',
        label_ko: 'Level F — 작업지시서 내용 확인 전용 등급',
        description: 'Restricted strictly to viewing Factory Work Directions (Work Status)',
        description_ko: '작업지시서(Work Direction)에 대한 내용만 확인 가능한 등급',
        allowed_views: ['workstatus', 'schedule'],
        default_view: 'workstatus',
        is_admin: false,
        bg: '#fffbeb',
        fg: '#b45309'
    }
};

// Allowed modules per role / level
const ERP_ROLE_PERMISSIONS = {
    'Level A': ['dashboard', 'contacts', 'orders', 'workstatus', 'inventory', 'analysis', 'accounting', 'settings', 'schedule'],
    'Level B': ['dashboard', 'contacts', 'orders', 'accounting', 'analysis', 'schedule'],
    'Level C': ['dashboard', 'workstatus', 'inventory', 'schedule'],
    'Level D': ['dashboard', 'contacts', 'orders', 'workstatus', 'analysis', 'schedule'],
    'Level E': ['dashboard', 'workstatus', 'inventory', 'analysis', 'schedule'],
    'Level F': ['workstatus', 'schedule'],
    'Admin': ['dashboard', 'contacts', 'orders', 'workstatus', 'inventory', 'analysis', 'accounting', 'settings', 'schedule'],
    'Factory Worker': ['workstatus', 'schedule'],
    'Accounting': ['dashboard', 'contacts', 'orders', 'accounting', 'analysis', 'schedule'],
    'Sales/Office': ['dashboard', 'contacts', 'orders', 'workstatus', 'inventory', 'analysis', 'schedule']
};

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
