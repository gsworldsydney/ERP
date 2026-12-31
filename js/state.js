// ============================================================
// GSWORLD TOTAL ERP SYSTEM - Shared Global State & Business Logic Engine
// File: js/state.js
// Provides window.ERPState for Dashboard, Contacts, Orders, WorkStatus,
// Inventory, Accounting, Settings, and Online Customer Portal (portal.html)
// Default: Clean empty business collections ([]) + English default labels
// ============================================================

(function (window) {
    'use strict';

    const CLEAN_INIT_FLAG_KEY = 'gsworld_erp_clean_init_v3';

    const STORAGE_KEYS = {
        CONTACTS: 'gsworld_erp_contacts_v2',
        ORDERS: 'gsworld_erp_orders_v1',
        ORDERS_ALIAS: 'gsworld_erp_orders',
        JOBS: 'gsworld_erp_jobs_v1',
        JOBS_ALIAS: 'gsworld_erp_jobs',
        INVENTORY: 'gsworld_erp_inventory_v1',
        INVENTORY_ALIAS: 'gsworld_erp_inventory',
        INVENTORY_TX: 'gsworld_erp_inventory_tx_v1',
        PAYMENTS: 'gsworld_erp_payments_v1',
        SETTINGS: 'gsworld_erp_settings_v1',
        SESSION: 'gsworld_erp_session_v1',
        PORTAL_SESSION: 'gsworld_erp_portal_session_v1'
    };

    // 6-Stage Factory Production Pipeline
    const FACTORY_STAGES = [
        'Fabric',
        'Cutting',
        'Coating',
        'Assemble',
        'Packing',
        'Dispatch'
    ];

    // English-first stage labels (ko property preserved for L() bilingual switcher)
    const STAGE_LABELS = {
        'Pending': { code: 'Pending', label: 'Pending', en: 'Pending', ko: '작업 대기', step: 0, color: '#64748b' },
        'Fabric': { code: 'Fabric', label: '1. Fabric', en: '1. Fabric', ko: '1. 원단 재단/준비', step: 1, color: '#3b82f6' },
        'Cutting': { code: 'Cutting', label: '2. Cutting', en: '2. Cutting', ko: '2. 알루미늄 절단', step: 2, color: '#0ea5e9' },
        'Coating': { code: 'Coating', label: '3. Coating', en: '3. Coating', ko: '3. 파우더 코팅/도장', step: 3, color: '#8b5cf6' },
        'Assemble': { code: 'Assemble', label: '4. Assemble', en: '4. Assemble', ko: '4. 모터/프레임 조립', step: 4, color: '#f59e0b' },
        'Packing': { code: 'Packing', label: '5. Packing', en: '5. Packing', ko: '5. 검수 및 포장', step: 5, color: '#10b981' },
        'Dispatch': { code: 'Dispatch', label: '6. Dispatch', en: '6. Dispatch', ko: '6. 출고/픽업 완료', step: 6, color: '#059669' },
        'Completed': { code: 'Completed', label: 'Completed', en: 'Completed', ko: '출고 완료', step: 6, color: '#059669' }
    };

    // Role-Based Access Control (RBAC) Presets
    const ROLES = {
        Admin: {
            role: 'Admin',
            label: 'System Admin / Management',
            allowedModules: ['dashboard', 'contacts', 'orders', 'workstatus', 'inventory', 'analysis', 'accounting', 'settings']
        },
        Sales: {
            role: 'Sales',
            label: 'Sales / Office Staff',
            allowedModules: ['dashboard', 'contacts', 'orders', 'workstatus', 'inventory', 'analysis']
        },
        Accounting: {
            role: 'Accounting',
            label: 'Accounting Staff',
            allowedModules: ['dashboard', 'contacts', 'orders', 'accounting', 'analysis']
        },
        Factory: {
            role: 'Factory',
            label: 'Factory Worker (Production)',
            allowedModules: ['dashboard', 'workstatus', 'inventory', 'analysis']
        }
    };

    const DEFAULT_EMPLOYEES = [
        {
            card_id: 'EM3000000',
            login_id: 'jun',
            name: 'Jun Park (Admin / Director)',
            role: 'Admin',
            card_type: 'System Admin / Management',
            is_admin: true,
            admin_override: false
        },
        {
            card_id: 'EM3000002',
            login_id: 'sarah',
            name: 'Sarah Mitchell (Sales & Office)',
            role: 'Sales',
            card_type: 'Sales / Office Staff',
            is_admin: false,
            admin_override: false
        },
        {
            card_id: 'EM3000003',
            login_id: 'seoyeon',
            name: 'Seoyeon Lee (Accounting)',
            role: 'Accounting',
            card_type: 'Accounting Staff',
            is_admin: false,
            admin_override: false
        },
        {
            card_id: 'EM3000001',
            login_id: 'minsoo',
            name: 'Minsoo Kim (Factory Supervisor)',
            role: 'Factory',
            card_type: 'Factory Worker (Production)',
            is_admin: false,
            admin_override: false
        }
    ];

    // Optional Seed Data (ONLY loaded when user explicitly clicks "Load Sample Data" / resetAllSampleData)
    const SEED_EXTRA_CONTACTS = [
        {
            id: 'sample-cf1900298',
            card_id: 'CF1900298',
            category: 'Customer',
            card_type: 'Whole Sale Customer',
            name: 'Melbourne Outdoor Living & Pergolas',
            phone: '03 9555 4488',
            fax: '',
            login_id: 'melbourne',
            login_password: '••••',
            is_admin: false,
            discounts: { FAA: 15, WA: 15, OZTECH: 20, Genius: 10, TruScreen: 15, Louvre: 20 },
            discount_rate: 15,
            discount_note: 'Wholesale Tier-1 VIP Partner',
            address_type: 'Delivery',
            street: '88 Keys Rd',
            suburb: 'MOORABBIN',
            state: 'VIC',
            postcode: '3189',
            remark: 'Pallet freight delivery via Toll IPEC',
            ar_balance: 4820.0000,
            credit_term: 30,
            credit_limit: 30000.0000,
            credit: 0.0000,
            abn: '64 112 849 302',
            contact_name: 'Liam O\'Connor',
            contact_phone: '0421 889 102',
            email: 'liam@melbourneoutdoor.com.au',
            web: 'www.melbourneoutdoor.com.au',
            status: 'Active',
            logs: [
                { log: 'Wholesale partner account created', user_id: 'jun', date: '02/05/2024 11:20:00 AM' }
            ]
        },
        {
            id: 'sample-cf1900299',
            card_id: 'CF1900299',
            category: 'Customer',
            card_type: 'Retailer',
            name: 'Brisbane Coastal Shade Solutions',
            phone: '07 3210 9900',
            fax: '',
            login_id: 'brisbane',
            login_password: '••••',
            is_admin: false,
            discounts: { FAA: 10, WA: 5, OZTECH: 10, Genius: 10, TruScreen: 12, Louvre: 10 },
            discount_rate: 10,
            discount_note: 'TruScreen 12% primary retailer',
            address_type: 'Office',
            street: '19 Industrial Circuit',
            suburb: 'BANYO',
            state: 'QLD',
            postcode: '4014',
            remark: 'Direct QLD freight account',
            ar_balance: 2180.0000,
            credit_term: 14,
            credit_limit: 15000.0000,
            credit: 0.0000,
            abn: '82 990 123 456',
            contact_name: 'Chloe Evans',
            contact_phone: '0409 775 211',
            email: 'orders@coastalshade.com.au',
            web: 'www.coastalshade.com.au',
            status: 'Active',
            logs: [
                { log: 'Retailer account onboarded', user_id: 'sarah', date: '12/05/2024 03:15:00 PM' }
            ]
        },
        {
            id: 'sample-em3000002',
            card_id: 'EM3000002',
            category: 'Employee',
            card_type: 'Sales / Office Staff',
            name: 'Sarah Mitchell (Sales & Office)',
            phone: '0411 223 344',
            fax: '',
            login_id: 'sarah',
            login_password: '••••',
            is_admin: false,
            discounts: { FAA: 0, WA: 0, OZTECH: 0, Genius: 0, TruScreen: 0, Louvre: 0 },
            discount_rate: 0,
            discount_note: '',
            address_type: 'Office',
            street: '15 Factory Rd',
            suburb: 'SILVERWATER',
            state: 'NSW',
            postcode: '2128',
            remark: 'Office order entry and online portal approval',
            ar_balance: 0.0000,
            credit_term: 0,
            credit_limit: 0.0000,
            credit: 0.0000,
            abn: '',
            contact_name: 'Sarah Mitchell',
            contact_phone: '0411 223 344',
            email: 'sarah@gsworld.com.au',
            web: '',
            status: 'Active',
            logs: [
                { log: 'Sales staff account created', user_id: 'jun', date: '01/05/2024 09:00:00 AM' }
            ]
        },
        {
            id: 'sample-em3000003',
            card_id: 'EM3000003',
            category: 'Employee',
            card_type: 'Accounting Staff',
            name: 'Seoyeon Lee (Accounting)',
            phone: '0422 556 677',
            fax: '',
            login_id: 'seoyeon',
            login_password: '••••',
            is_admin: false,
            discounts: { FAA: 0, WA: 0, OZTECH: 0, Genius: 0, TruScreen: 0, Louvre: 0 },
            discount_rate: 0,
            discount_note: '',
            address_type: 'Office',
            street: '15 Factory Rd',
            suburb: 'SILVERWATER',
            state: 'NSW',
            postcode: '2128',
            remark: 'Accounts Receivable (A/R) & billing specialist',
            ar_balance: 0.0000,
            credit_term: 0,
            credit_limit: 0.0000,
            credit: 0.0000,
            abn: '',
            contact_name: 'Seoyeon Lee',
            contact_phone: '0422 556 677',
            email: 'accounting@gsworld.com.au',
            web: '',
            status: 'Active',
            logs: [
                { log: 'Accounting staff account created', user_id: 'jun', date: '01/05/2024 09:05:00 AM' }
            ]
        }
    ];

    // Default Master Settings (Products, Pricing, Colors, Motors, Fabrics, BOM Rules)
    const INITIAL_SETTINGS = {
        company: {
            name: 'GSWORLD PTY LTD',
            abn: '48 612 904 881',
            phone: '02 9648 5500',
            email: 'orders@gsworld.com.au',
            address: '15 Factory Rd, Silverwater NSW 2128, Australia',
            gst_rate: 0.10
        },
        products: [
            {
                code: 'FAA',
                name: 'Folding Arm Awning (FAA)',
                category: 'Motorized Awning',
                base_price: 1650,
                price_per_sqm: 195,
                min_width_mm: 2000,
                max_width_mm: 7000,
                min_drop_mm: 1500,
                max_drop_mm: 4000,
                default_fabric: 'Dickson Acrylic Canvas',
                default_motor: 'Somfy RTS 50Nm',
                description: 'Full-cassette commercial grade Australian folding arm awning'
            },
            {
                code: 'WA',
                name: 'Window / Pivot Arm Awning (WA)',
                category: 'Window Awning',
                base_price: 780,
                price_per_sqm: 135,
                min_width_mm: 900,
                max_width_mm: 5000,
                min_drop_mm: 900,
                max_drop_mm: 3200,
                default_fabric: 'Outlook Mode 95% Mesh',
                default_motor: 'Alpha Tubular 25Nm',
                description: 'Heavy-duty drop/pivot arm architectural window awning'
            },
            {
                code: 'OZTECH',
                name: 'OZTECH Retractable Pergola System',
                category: 'Retractable Pergola',
                base_price: 4200,
                price_per_sqm: 310,
                min_width_mm: 2500,
                max_width_mm: 12000,
                min_drop_mm: 2500,
                max_drop_mm: 7000,
                default_fabric: 'Ferrari Precontraint 502 PVC',
                default_motor: 'Somfy IO 85Nm Heavy Duty',
                description: 'All-weather motorized retractable roof pergola with integrated LED gutter'
            },
            {
                code: 'Genius',
                name: 'Genius Cassette Roller Blind',
                category: 'External Blind',
                base_price: 920,
                price_per_sqm: 150,
                min_width_mm: 1000,
                max_width_mm: 5500,
                min_drop_mm: 1000,
                max_drop_mm: 3600,
                default_fabric: 'Ferrari Soltis 86',
                default_motor: 'Somfy RTS 40Nm',
                description: 'Precision engineered Italian-style external cassette blind system'
            },
            {
                code: 'TruScreen',
                name: 'TruScreen Zip Track Outdoor Blind',
                category: 'Zip Guided Blind',
                base_price: 1150,
                price_per_sqm: 175,
                min_width_mm: 1000,
                max_width_mm: 6000,
                min_drop_mm: 1000,
                max_drop_mm: 3800,
                default_fabric: 'ZipScreen Visiontex Plus 94%',
                default_motor: 'Alpha WS-35Nm Obstacle Detect',
                description: 'Side-retention zip lock outdoor blind built for high Australian wind loads'
            },
            {
                code: 'Louvre',
                name: 'Motorized Aluminium Bioclimatic Louvre',
                category: 'Opening Roof / Shutter',
                base_price: 3600,
                price_per_sqm: 340,
                min_width_mm: 1500,
                max_width_mm: 8000,
                min_drop_mm: 1500,
                max_drop_mm: 6000,
                default_fabric: '200mm Extruded Aluminium Blade',
                default_motor: 'Linak Linear Actuator 24V',
                description: 'Architectural rotating aluminium blade roof & privacy louvre system'
            }
        ],
        frameColors: [
            { code: 'MONUMENT', name: 'Dulux Monument Matt', surcharge: 0 },
            { code: 'BLACK', name: 'Dulux Satin Black', surcharge: 0 },
            { code: 'SURFMIST', name: 'Colorbond Surfmist', surcharge: 0 },
            { code: 'WOODLAND_GREY', name: 'Colorbond Woodland Grey', surcharge: 45 },
            { code: 'PEARL_WHITE', name: 'Dulux Pearl White Gloss', surcharge: 0 },
            { code: 'PAPERBARK', name: 'Colorbond Paperbark', surcharge: 45 },
            { code: 'ANODISED_SILVER', name: 'Clear Anodised Silver', surcharge: 80 },
            { code: 'CUSTOM_RAL', name: 'Custom Dulux / RAL Powder Coat', surcharge: 180 }
        ],
        motors: [
            { code: 'SOMFY_RTS_50', name: 'Somfy RTS 50Nm + Situo 1 Remote', brand: 'Somfy', price: 390, sku: 'MOT-SOM-50RTS' },
            { code: 'SOMFY_IO_85', name: 'Somfy IO 85Nm Heavy Duty + Wind Sensor', brand: 'Somfy', price: 620, sku: 'MOT-SOM-85IO' },
            { code: 'ALPHA_RTS_35', name: 'Alpha Tubular 35Nm RTS + 1ch Remote', brand: 'Alpha', price: 245, sku: 'MOT-ALP-35RTS' },
            { code: 'ALPHA_WS_25', name: 'Alpha Tubular 25Nm Standard', brand: 'Alpha', price: 195, sku: 'MOT-ALP-25STD' },
            { code: 'LINAK_24V', name: 'Linak 24V Waterproof Louvre Actuator', brand: 'Linak', price: 540, sku: 'MOT-LIN-24V' },
            { code: 'MANUAL_CRANK', name: 'Manual Heavy-Duty Gearbox + Crank Handle', brand: 'GSWORLD', price: 0, sku: 'HDW-MAN-GEAR' }
        ],
        fabrics: [
            { code: 'DICKSON_ACRYLIC', name: 'Dickson Orchestra Acrylic Canvas (France)', product_types: ['FAA', 'WA'], sku: 'FAB-DIC-ACR' },
            { code: 'FERRARI_502', name: 'Ferrari Precontraint 502 Waterproof PVC', product_types: ['OZTECH', 'FAA'], sku: 'FAB-FER-502' },
            { code: 'ZIPSCREEN_94', name: 'Visiontex Plus 94% UV Outdoor Mesh', product_types: ['TruScreen', 'Genius', 'WA'], sku: 'FAB-VIS-94M' },
            { code: 'OUTLOOK_MODE', name: 'Outlook Mode 95% Charcoal Mesh', product_types: ['TruScreen', 'Genius', 'WA'], sku: 'FAB-OUT-95M' },
            { code: 'FERRARI_SOLTIS', name: 'Ferrari Soltis 86 Micro-Perforated', product_types: ['Genius', 'TruScreen'], sku: 'FAB-FER-S86' },
            { code: 'ALU_BLADE_200', name: '200mm Heavy Extruded Aluminium Louvre Blade', product_types: ['Louvre'], sku: 'EXT-LOU-200B' }
        ],
        brackets: [
            'Wall Face Mount (Standard)',
            'Ceiling / Eave Top Fix',
            'Custom Fascia Roof Bracket',
            'Freestanding Post Kit (150x150)',
            'Recess Channel Reveal Fit'
        ],
        // BOM Recipes per Product Code (Used for automatic inventory deduction on Job Sheet creation)
        bomRecipes: {
            FAA: [
                { sku: 'EXT-CAS-135', label: 'FAA Full Cassette Profile (m)', formula: 'width_m', multiplier: 1.05 },
                { sku: 'EXT-ROL-78', label: '78mm Galv Roller Tube (m)', formula: 'width_m', multiplier: 1.0 },
                { sku: 'HDW-FAA-ARM', label: 'Heavy-Duty Folding Arm Pair (set)', formula: 'fixed_per_unit', multiplier: 1 },
                { sku: 'FAB-DIC-ACR', label: 'Acrylic Awning Fabric (sqm)', formula: 'area_sqm', multiplier: 1.12 },
                { sku: 'PWD-DUL-COAT', label: 'Dulux Powder Coat Compound (kg)', formula: 'width_m', multiplier: 0.45 },
                { sku: 'HDW-BRK-KIT', label: 'Stainless Mounting Bracket & Bolt Pack', formula: 'fixed_per_unit', multiplier: 1 }
            ],
            WA: [
                { sku: 'EXT-CAS-95', label: 'WA 95mm Headbox Extrusion (m)', formula: 'width_m', multiplier: 1.02 },
                { sku: 'EXT-ROL-63', label: '63mm Aluminium Roller Tube (m)', formula: 'width_m', multiplier: 1.0 },
                { sku: 'FAB-OUT-95M', label: 'Outdoor Screen Mesh (sqm)', formula: 'area_sqm', multiplier: 1.1 },
                { sku: 'PWD-DUL-COAT', label: 'Dulux Powder Coat Compound (kg)', formula: 'width_m', multiplier: 0.3 },
                { sku: 'HDW-BRK-KIT', label: 'Window Pivot Arm & Bracket Kit', formula: 'fixed_per_unit', multiplier: 1 }
            ],
            OZTECH: [
                { sku: 'EXT-OZT-RAF', label: 'OZTECH Structural Rafter & Gutter Profile (m)', formula: 'perimeter_m', multiplier: 1.2 },
                { sku: 'FAB-FER-502', label: 'Ferrari 502 Waterproof PVC Membrane (sqm)', formula: 'area_sqm', multiplier: 1.15 },
                { sku: 'PWD-DUL-COAT', label: 'Dulux Powder Coat Compound (kg)', formula: 'perimeter_m', multiplier: 0.6 },
                { sku: 'HDW-OZT-BELT', label: 'OZTECH Drive Belt & Trolley Glider Set', formula: 'fixed_per_unit', multiplier: 1 },
                { sku: 'HDW-BRK-KIT', label: 'Structural Post & Wall Anchor Pack', formula: 'fixed_per_unit', multiplier: 2 }
            ],
            Genius: [
                { sku: 'EXT-CAS-95', label: 'Genius Cassette Headbox & Bottom Bar (m)', formula: 'width_m', multiplier: 2.0 },
                { sku: 'EXT-ROL-63', label: '63mm Roller Tube (m)', formula: 'width_m', multiplier: 1.0 },
                { sku: 'FAB-FER-S86', label: 'Ferrari Soltis 86 Screen Fabric (sqm)', formula: 'area_sqm', multiplier: 1.1 },
                { sku: 'PWD-DUL-COAT', label: 'Dulux Powder Coat Compound (kg)', formula: 'width_m', multiplier: 0.35 },
                { sku: 'HDW-BRK-KIT', label: 'Side Guide Wire / Channel Hardware Kit', formula: 'fixed_per_unit', multiplier: 1 }
            ],
            TruScreen: [
                { sku: 'EXT-CAS-135', label: 'TruScreen Square Cassette & Weight Bar (m)', formula: 'width_m', multiplier: 2.0 },
                { sku: 'EXT-ZIP-CHN', label: 'TruScreen Side Zip Retention Channel (m)', formula: 'drop_m_x2', multiplier: 1.05 },
                { sku: 'EXT-ROL-78', label: '78mm Heavy Duty Roller Tube (m)', formula: 'width_m', multiplier: 1.0 },
                { sku: 'FAB-VIS-94M', label: 'Visiontex Plus 94% Mesh + Welded Zip Tape (sqm)', formula: 'area_sqm', multiplier: 1.12 },
                { sku: 'PWD-DUL-COAT', label: 'Dulux Powder Coat Compound (kg)', formula: 'perimeter_m', multiplier: 0.35 },
                { sku: 'HDW-BRK-KIT', label: 'TruScreen End Cap & Lock Hardware Set', formula: 'fixed_per_unit', multiplier: 1 }
            ],
            Louvre: [
                { sku: 'EXT-LOU-200B', label: '200mm Aluminium Louvre Blade Profile (m)', formula: 'louvre_blades_m', multiplier: 1.0 },
                { sku: 'EXT-OZT-RAF', label: 'Louvre Perimeter Frame & Gutter Beam (m)', formula: 'perimeter_m', multiplier: 1.05 },
                { sku: 'PWD-DUL-COAT', label: 'Dulux Powder Coat Compound (kg)', formula: 'area_sqm', multiplier: 0.8 },
                { sku: 'HDW-LOU-PIN', label: 'Louvre Blade Pivot Pin & Linkage Rod Set', formula: 'fixed_per_unit', multiplier: 2 },
                { sku: 'HDW-BRK-KIT', label: 'Stainless Structural Fixing Pack', formula: 'fixed_per_unit', multiplier: 1 }
            ]
        }
    };

    // Optional Seed Inventory, Orders, Jobs, Payments (ONLY used if resetAllSampleData() is explicitly invoked)
    const SEED_INVENTORY = [
        {
            id: 'inv-001',
            sku: 'EXT-CAS-135',
            name: '135mm Heavy Cassette & Hood Extrusion',
            category: 'Extrusions / Aluminium Profiles',
            unit: 'm',
            stock_qty: 145.0,
            min_qty: 60.0,
            unit_cost: 42.50,
            supplier_card_id: 'SP2000102',
            location: 'Rack A-01',
            status: 'Healthy'
        },
        {
            id: 'inv-002',
            sku: 'EXT-CAS-95',
            name: '95mm Compact Headbox Aluminium Profile',
            category: 'Extrusions / Aluminium Profiles',
            unit: 'm',
            stock_qty: 98.0,
            min_qty: 50.0,
            unit_cost: 31.00,
            supplier_card_id: 'SP2000102',
            location: 'Rack A-02',
            status: 'Healthy'
        },
        {
            id: 'inv-003',
            sku: 'EXT-ZIP-CHN',
            name: 'TruScreen 2-Piece Zip Guide Side Channel',
            category: 'Extrusions / Aluminium Profiles',
            unit: 'm',
            stock_qty: 28.5,
            min_qty: 45.0,
            unit_cost: 24.80,
            supplier_card_id: 'SP2000102',
            location: 'Rack A-04',
            status: 'Low Stock'
        },
        {
            id: 'inv-004',
            sku: 'EXT-ROL-78',
            name: '78mm Galvanised Keyway Roller Tube',
            category: 'Extrusions / Aluminium Profiles',
            unit: 'm',
            stock_qty: 112.0,
            min_qty: 50.0,
            unit_cost: 19.50,
            supplier_card_id: 'SP2000102',
            location: 'Rack A-05',
            status: 'Healthy'
        },
        {
            id: 'inv-005',
            sku: 'EXT-ROL-63',
            name: '63mm Extruded Roller Tube',
            category: 'Extrusions / Aluminium Profiles',
            unit: 'm',
            stock_qty: 84.0,
            min_qty: 40.0,
            unit_cost: 16.00,
            supplier_card_id: 'SP2000102',
            location: 'Rack A-06',
            status: 'Healthy'
        },
        {
            id: 'inv-006',
            sku: 'EXT-LOU-200B',
            name: '200mm Aerofoil Bioclimatic Louvre Blade',
            category: 'Extrusions / Aluminium Profiles',
            unit: 'm',
            stock_qty: 62.0,
            min_qty: 90.0,
            unit_cost: 36.00,
            supplier_card_id: 'SP2000102',
            location: 'Rack B-01',
            status: 'Low Stock'
        },
        {
            id: 'inv-007',
            sku: 'EXT-OZT-RAF',
            name: 'OZTECH / Louvre Structural Rafter & Gutter Beam',
            category: 'Extrusions / Aluminium Profiles',
            unit: 'm',
            stock_qty: 130.0,
            min_qty: 60.0,
            unit_cost: 58.00,
            supplier_card_id: 'SP2000102',
            location: 'Rack B-02',
            status: 'Healthy'
        },
        {
            id: 'inv-008',
            sku: 'MOT-SOM-50RTS',
            name: 'Somfy Altus 50 RTS 50Nm Motor + Situo Remote',
            category: 'Motors & Electronics',
            unit: 'ea',
            stock_qty: 7,
            min_qty: 10,
            unit_cost: 245.00,
            supplier_card_id: 'SP2000101',
            location: 'Cage M-01',
            status: 'Low Stock'
        },
        {
            id: 'inv-009',
            sku: 'MOT-SOM-85IO',
            name: 'Somfy Pergola IO 85Nm Heavy Duty Motor + Eolis Wind Sensor',
            category: 'Motors & Electronics',
            unit: 'ea',
            stock_qty: 9,
            min_qty: 6,
            unit_cost: 410.00,
            supplier_card_id: 'SP2000101',
            location: 'Cage M-02',
            status: 'Healthy'
        },
        {
            id: 'inv-010',
            sku: 'MOT-ALP-35RTS',
            name: 'Alpha WS-35Nm Obstacle Detection Tubular Motor',
            category: 'Motors & Electronics',
            unit: 'ea',
            stock_qty: 18,
            min_qty: 10,
            unit_cost: 142.00,
            supplier_card_id: 'SP2000101',
            location: 'Cage M-03',
            status: 'Healthy'
        },
        {
            id: 'inv-011',
            sku: 'MOT-ALP-25STD',
            name: 'Alpha 25Nm Standard Window Awning Motor',
            category: 'Motors & Electronics',
            unit: 'ea',
            stock_qty: 14,
            min_qty: 8,
            unit_cost: 118.00,
            supplier_card_id: 'SP2000101',
            location: 'Cage M-04',
            status: 'Healthy'
        },
        {
            id: 'inv-012',
            sku: 'MOT-LIN-24V',
            name: 'Linak LA36 24V IP66 Linear Actuator + Transformer',
            category: 'Motors & Electronics',
            unit: 'ea',
            stock_qty: 4,
            min_qty: 6,
            unit_cost: 365.00,
            supplier_card_id: 'SP2000101',
            location: 'Cage M-05',
            status: 'Low Stock'
        },
        {
            id: 'inv-013',
            sku: 'FAB-DIC-ACR',
            name: 'Dickson Orchestra 100% Solution-Dyed Acrylic Roll',
            category: 'Fabrics & Mesh',
            unit: 'sqm',
            stock_qty: 165.0,
            min_qty: 60.0,
            unit_cost: 38.00,
            supplier_card_id: 'SP2000101',
            location: 'Roll Bay F-01',
            status: 'Healthy'
        },
        {
            id: 'inv-014',
            sku: 'FAB-FER-502',
            name: 'Serge Ferrari Precontraint 502 Satin PVC Membrane',
            category: 'Fabrics & Mesh',
            unit: 'sqm',
            stock_qty: 140.0,
            min_qty: 50.0,
            unit_cost: 46.00,
            supplier_card_id: 'SP2000101',
            location: 'Roll Bay F-02',
            status: 'Healthy'
        },
        {
            id: 'inv-015',
            sku: 'FAB-VIS-94M',
            name: 'Visiontex Plus 94% Charcoal Outdoor Zip Mesh',
            category: 'Fabrics & Mesh',
            unit: 'sqm',
            stock_qty: 210.0,
            min_qty: 80.0,
            unit_cost: 27.50,
            supplier_card_id: 'SP2000101',
            location: 'Roll Bay F-03',
            status: 'Healthy'
        },
        {
            id: 'inv-016',
            sku: 'FAB-OUT-95M',
            name: 'Outlook Mode 95% UV Block Privacy Mesh',
            category: 'Fabrics & Mesh',
            unit: 'sqm',
            stock_qty: 120.0,
            min_qty: 50.0,
            unit_cost: 29.00,
            supplier_card_id: 'SP2000101',
            location: 'Roll Bay F-04',
            status: 'Healthy'
        },
        {
            id: 'inv-017',
            sku: 'FAB-FER-S86',
            name: 'Ferrari Soltis 86 High-Tenacity Screen Mesh',
            category: 'Fabrics & Mesh',
            unit: 'sqm',
            stock_qty: 95.0,
            min_qty: 40.0,
            unit_cost: 34.00,
            supplier_card_id: 'SP2000101',
            location: 'Roll Bay F-05',
            status: 'Healthy'
        },
        {
            id: 'inv-018',
            sku: 'HDW-FAA-ARM',
            name: 'FAA Forged Aluminium Spring Folding Arm Pair (3.5m)',
            category: 'Hardware & Brackets',
            unit: 'set',
            stock_qty: 12,
            min_qty: 8,
            unit_cost: 280.00,
            supplier_card_id: 'SP2000101',
            location: 'Bin H-01',
            status: 'Healthy'
        },
        {
            id: 'inv-019',
            sku: 'HDW-OZT-BELT',
            name: 'OZTECH Kevlar Timing Belt & Ball-Bearing Trolley Kit',
            category: 'Hardware & Brackets',
            unit: 'set',
            stock_qty: 11,
            min_qty: 5,
            unit_cost: 190.00,
            supplier_card_id: 'SP2000101',
            location: 'Bin H-02',
            status: 'Healthy'
        },
        {
            id: 'inv-020',
            sku: 'HDW-LOU-PIN',
            name: 'Louvre Stainless Pivot Pin & Synchronizer Linkage Kit',
            category: 'Hardware & Brackets',
            unit: 'set',
            stock_qty: 22,
            min_qty: 10,
            unit_cost: 85.00,
            supplier_card_id: 'SP2000101',
            location: 'Bin H-03',
            status: 'Healthy'
        },
        {
            id: 'inv-021',
            sku: 'HDW-BRK-KIT',
            name: '316 Marine Stainless Mounting Bracket & Chem-Anchor Pack',
            category: 'Hardware & Brackets',
            unit: 'set',
            stock_qty: 45,
            min_qty: 20,
            unit_cost: 32.00,
            supplier_card_id: 'SP2000101',
            location: 'Bin H-04',
            status: 'Healthy'
        },
        {
            id: 'inv-022',
            sku: 'HDW-MAN-GEAR',
            name: 'Heavy Duty 7:1 Worm Gearbox & Detachable Crank Handle',
            category: 'Hardware & Brackets',
            unit: 'set',
            stock_qty: 15,
            min_qty: 6,
            unit_cost: 68.00,
            supplier_card_id: 'SP2000101',
            location: 'Bin H-05',
            status: 'Healthy'
        },
        {
            id: 'inv-023',
            sku: 'PWD-DUL-COAT',
            name: 'Dulux Duralloy Monument / Black Architectural Powder',
            category: 'Powder Coat & Consumables',
            unit: 'kg',
            stock_qty: 24.0,
            min_qty: 35.0,
            unit_cost: 28.50,
            supplier_card_id: 'SP2000102',
            location: 'Coat Booth C-01',
            status: 'Low Stock'
        }
    ];

    const SEED_ORDERS = [
        {
            id: 'ord-2026-001',
            order_no: 'ORD-2026-1001',
            source: 'Internal',
            portal_status: 'Approved',
            customer_card_id: 'CF1900297',
            customer_name: 'Sydney Louvre & Blinds Pty Ltd',
            product_code: 'Louvre',
            width_mm: 4500,
            drop_mm: 3600,
            frame_color: 'Dulux Monument Matt',
            fabric_spec: '200mm Extruded Aluminium Blade',
            motor_type: 'Linak 24V Waterproof Louvre Actuator',
            control_side: 'Right',
            bracket_type: 'Freestanding Post Kit (150x150)',
            qty: 1,
            unit_price: 9648.00,
            discount_percent: 20,
            discounted_unit_price: 7718.40,
            subtotal: 7718.40,
            gst: 771.84,
            total_amount: 8490.24,
            payment_status: 'Paid',
            paid_amount: 8490.24,
            production_stage: 'Assemble',
            job_no: 'JOB-2026-5001',
            po_reference: 'SLB-PO-8821',
            notes: 'Tuesday factory pickup by Mark Taylor. Include rain sensor wiring.',
            created_by: 'sarah',
            created_at: '2026-11-10T09:15:00Z'
        }
    ];

    const SEED_JOBS = [
        {
            id: 'job-5001',
            job_no: 'JOB-2026-5001',
            order_id: 'ord-2026-001',
            order_no: 'ORD-2026-1001',
            customer_card_id: 'CF1900297',
            customer_name: 'Sydney Louvre & Blinds Pty Ltd',
            product_code: 'Louvre',
            width_mm: 4500,
            drop_mm: 3600,
            frame_color: 'Dulux Monument Matt',
            fabric_spec: '200mm Extruded Aluminium Blade',
            motor_type: 'Linak 24V Waterproof Louvre Actuator',
            control_side: 'Right',
            bracket_type: 'Freestanding Post Kit (150x150)',
            qty: 1,
            current_stage: 'Assemble',
            assigned_worker: 'Minsoo Kim',
            priority: 'High',
            has_issue: false,
            issue_description: '',
            bom_deducted: true,
            cutting_specs: {
                headbox_cut_mm: 4490,
                roller_or_blade_cut_mm: 4420,
                blade_count: 19,
                side_channel_cut_mm: 3580
            },
            stage_history: [
                { stage: 'Fabric', worker: 'Minsoo Kim', timestamp: '10/11/2026 10:00 AM', note: 'Louvre blade stock allocated' },
                { stage: 'Cutting', worker: 'Minsoo Kim', timestamp: '11/11/2026 02:15 PM', note: '19x 200mm blades cut to 4420mm' },
                { stage: 'Coating', worker: 'Steve (Western Coat)', timestamp: '13/11/2026 11:30 AM', note: 'Monument Matt powder coat cured' },
                { stage: 'Assemble', worker: 'Minsoo Kim', timestamp: '14/11/2026 09:20 AM', note: 'Linak 24V actuator & linkage assembly in progress' }
            ],
            due_date: '2026-11-18',
            created_at: '2026-11-10T09:30:00Z'
        }
    ];

    const SEED_INVENTORY_TX = [];
    const SEED_PAYMENTS = [];

    // ============================================================
    // Internal Storage Helpers
    // ============================================================
    function readJson(key, fallback) {
        try {
            const raw = localStorage.getItem(key);
            if (!raw) return null;
            return JSON.parse(raw);
        } catch (err) {
            console.warn('[ERPState] JSON parse fallback for', key, err);
            return fallback;
        }
    }

    function stripHeavyImagesForStorage(key, val) {
        if (!Array.isArray(val)) return val;
        if (key === STORAGE_KEYS.INVENTORY || key === STORAGE_KEYS.INVENTORY_ALIAS) {
            return val.map(item => {
                if (!item || typeof item !== 'object') return item;
                if (typeof item.img === 'string' && item.img.length > 512) {
                    const { img, ...rest } = item;
                    return rest;
                }
                return item;
            });
        }
        return val;
    }

    function purgeRedundantStorageBloat() {
        const bloatKeys = [
            'gsworld_erp_inventory',
            'gsworld_erp_profiles_db_v1',
            'smart_factory_master_catalog_v1',
            'gsworld_erp_jobs_v2',
            'gsworld_jobs',
            'gsworld_erp_orders',
            'gsworld_erp_jobs'
        ];
        bloatKeys.forEach(k => {
            try { localStorage.removeItem(k); } catch (_) {}
        });
    }

    function writeJson(key, val, aliasKey) {
        const cleanVal = stripHeavyImagesForStorage(key, val);
        const serialized = JSON.stringify(cleanVal);
        // Never duplicate the heavy inventory collection to an alias key
        const effectiveAlias = (key === STORAGE_KEYS.INVENTORY) ? null : aliasKey;
        try {
            localStorage.setItem(key, serialized);
            if (effectiveAlias) {
                try { localStorage.setItem(effectiveAlias, serialized); } catch (_) {}
            }
        } catch (err) {
            // QuotaExceededError recovery: purge redundant image caches & retry critical writes
            console.warn('[ERPState] localStorage quota hit on', key, '— purging redundant caches and retrying...');
            purgeRedundantStorageBloat();
            try {
                localStorage.setItem(key, serialized);
            } catch (err2) {
                console.error('[ERPState] Failed to write localStorage key after purge:', key, err2);
            }
        }
    }

    function cloneDeep(obj) {
        return JSON.parse(JSON.stringify(obj));
    }

    // ============================================================
    // ERPState Singleton Object
    // ============================================================
    const ERPState = {
        STORAGE_KEYS,
        STAGES: FACTORY_STAGES,
        FACTORY_STAGES,
        STAGE_LABELS,
        ROLES,
        EMPLOYEES: DEFAULT_EMPLOYEES,

        // Live In-Memory Collections
        contacts: [],
        orders: [],
        jobs: [],
        inventory: [],
        inventoryTx: [],
        payments: [],
        settings: null,
        currentUser: null,

        // 1. Initialize or Reload from localStorage (Starts clean [] on v3 migration)
        init() {
            // Reclaim redundant duplicate inventory alias key so localStorage never hits 5MB quota
            try { localStorage.removeItem(STORAGE_KEYS.INVENTORY_ALIAS); } catch (_) {}

            // One-time clean initialization migration so existing pre-entered sample data is cleared
            if (localStorage.getItem(CLEAN_INIT_FLAG_KEY) !== '1') {
                writeJson(STORAGE_KEYS.CONTACTS, []);
                writeJson(STORAGE_KEYS.ORDERS, [], STORAGE_KEYS.ORDERS_ALIAS);
                writeJson(STORAGE_KEYS.JOBS, [], STORAGE_KEYS.JOBS_ALIAS);
                writeJson(STORAGE_KEYS.INVENTORY, [], STORAGE_KEYS.INVENTORY_ALIAS);
                writeJson(STORAGE_KEYS.INVENTORY_TX, []);
                writeJson(STORAGE_KEYS.PAYMENTS, []);
                localStorage.setItem(CLEAN_INIT_FLAG_KEY, '1');
            }

            // Contacts (default to [] when empty)
            let storedContacts = readJson(STORAGE_KEYS.CONTACTS, null);
            if (!Array.isArray(storedContacts)) {
                storedContacts = [];
                writeJson(STORAGE_KEYS.CONTACTS, storedContacts);
            }
            this.contacts = storedContacts;

            // Settings (keep master product pricing, colors, motors, fabrics, BOM recipes intact)
            let storedSettings = readJson(STORAGE_KEYS.SETTINGS, null);
            if (!storedSettings || !storedSettings.products) {
                storedSettings = cloneDeep(INITIAL_SETTINGS);
                writeJson(STORAGE_KEYS.SETTINGS, storedSettings);
            }
            this.settings = storedSettings;

            // Inventory (default to [] when empty)
            let storedInv = readJson(STORAGE_KEYS.INVENTORY, null) || readJson(STORAGE_KEYS.INVENTORY_ALIAS, null);
            if (!Array.isArray(storedInv)) {
                storedInv = [];
                writeJson(STORAGE_KEYS.INVENTORY, storedInv, STORAGE_KEYS.INVENTORY_ALIAS);
            }
            this.inventory = storedInv.map(item => this._computeInventoryStatus(item));

            // Inventory Transactions (default to [] when empty)
            let storedTx = readJson(STORAGE_KEYS.INVENTORY_TX, null);
            if (!Array.isArray(storedTx)) {
                storedTx = [];
                writeJson(STORAGE_KEYS.INVENTORY_TX, storedTx);
            }
            this.inventoryTx = storedTx;

            // Orders (default to [] when empty)
            let storedOrders = readJson(STORAGE_KEYS.ORDERS, null) || readJson(STORAGE_KEYS.ORDERS_ALIAS, null);
            if (!Array.isArray(storedOrders)) {
                storedOrders = [];
                writeJson(STORAGE_KEYS.ORDERS, storedOrders, STORAGE_KEYS.ORDERS_ALIAS);
            }
            this.orders = storedOrders;

            // Jobs / Work Orders (default to [] when empty; auto-prune orphaned jobs only when orders are loaded)
            let storedJobs = readJson(STORAGE_KEYS.JOBS, null) || readJson(STORAGE_KEYS.JOBS_ALIAS, null);
            if (!Array.isArray(storedJobs)) {
                storedJobs = [];
                writeJson(STORAGE_KEYS.JOBS, storedJobs, STORAGE_KEYS.JOBS_ALIAS);
            } else if (Array.isArray(this.orders) && this.orders.length > 0) {
                const prunedJobs = storedJobs.filter(j => {
                    if (!j) return false;
                    const baseOrdNo = String(j.order_no || '').replace(/-#\d+$/i, '').trim();
                    const sNo = String(j.sales_no || '').trim();
                    if (!j.order_id && (!baseOrdNo || baseOrdNo === '-') && !sNo) return true;
                    return this.orders.some(o =>
                        o && (
                            (j.order_id !== undefined && j.order_id !== '' && o.id !== undefined && String(o.id) === String(j.order_id)) ||
                            (baseOrdNo && baseOrdNo !== '-' && (String(o.order_no || '').trim() === baseOrdNo || String(o.sales_no || '').trim() === baseOrdNo)) ||
                            (sNo && (String(o.sales_no || '').trim() === sNo || String(o.order_no || '').trim() === sNo)) ||
                            (j.job_no && o.job_no && String(o.job_no).split(',').map(s => s.trim()).includes(j.job_no)) ||
                            (j.job_no && Array.isArray(o.items) && o.items.some(it => it && it.job_no === j.job_no))
                        )
                    );
                });
                if (prunedJobs.length !== storedJobs.length) {
                    storedJobs = prunedJobs;
                    writeJson(STORAGE_KEYS.JOBS, storedJobs, STORAGE_KEYS.JOBS_ALIAS);
                }
            }
            this.jobs = storedJobs;

            // Payments (default to [] when empty)
            let storedPayments = readJson(STORAGE_KEYS.PAYMENTS, null);
            if (!Array.isArray(storedPayments)) {
                storedPayments = [];
                writeJson(STORAGE_KEYS.PAYMENTS, storedPayments);
            }
            this.payments = storedPayments;

            // Session / Active Employee Role
            let session = readJson(STORAGE_KEYS.SESSION, null);
            if (!session || !session.login_id) {
                session = cloneDeep(DEFAULT_EMPLOYEES[0]);
                writeJson(STORAGE_KEYS.SESSION, session);
            }
            this.currentUser = session;

            // Hydrate KOMPAKT profile stock from Supabase rack_inventory in background if available
            setTimeout(() => {
                if (typeof this._hydrateKompaktProfileStockFromSupabase === 'function') {
                    this._hydrateKompaktProfileStockFromSupabase();
                }
            }, 250);

            return this;
        },

        // Reload collections from localStorage (useful across tabs like portal.html <-> index.html)
        // Optionally pass changedKey to reload only the relevant collection; ALWAYS preserves in-memory inventory images
        // (since stripHeavyImagesForStorage omits base64 images > 512 chars from localStorage).
        reloadFromStorage(changedKey = null) {
            const shouldReload = (keys) => !changedKey || keys.includes(changedKey);

            if (shouldReload([STORAGE_KEYS.CONTACTS])) {
                const c = readJson(STORAGE_KEYS.CONTACTS, null);
                if (Array.isArray(c)) this.contacts = c;
            }

            if (shouldReload([STORAGE_KEYS.SETTINGS])) {
                const s = readJson(STORAGE_KEYS.SETTINGS, null);
                if (s && s.products) this.settings = s;
            }

            if (shouldReload([STORAGE_KEYS.INVENTORY, STORAGE_KEYS.INVENTORY_ALIAS])) {
                const prevImgBySku = new Map();
                const prevImgById = new Map();
                (this.inventory || []).forEach(it => {
                    if (!it || !it.img) return;
                    if (it.sku) prevImgBySku.set(String(it.sku).trim().toUpperCase(), it.img);
                    if (it.id) prevImgById.set(String(it.id), it.img);
                });
                const inv = readJson(STORAGE_KEYS.INVENTORY, null) || readJson(STORAGE_KEYS.INVENTORY_ALIAS, null);
                if (Array.isArray(inv)) {
                    this.inventory = inv.map(i => {
                        if (!i || typeof i !== 'object') return i;
                        const skuKey = i.sku ? String(i.sku).trim().toUpperCase() : '';
                        const preservedImg = i.img || (skuKey ? prevImgBySku.get(skuKey) : '') || (i.id ? prevImgById.get(String(i.id)) : '') || '';
                        return this._computeInventoryStatus(preservedImg ? { ...i, img: preservedImg } : i);
                    });
                }
            }

            if (shouldReload([STORAGE_KEYS.INVENTORY_TX])) {
                const tx = readJson(STORAGE_KEYS.INVENTORY_TX, null);
                if (Array.isArray(tx)) this.inventoryTx = tx;
            }

            if (shouldReload([STORAGE_KEYS.ORDERS, STORAGE_KEYS.ORDERS_ALIAS])) {
                const ord = readJson(STORAGE_KEYS.ORDERS, null) || readJson(STORAGE_KEYS.ORDERS_ALIAS, null);
                if (Array.isArray(ord)) this.orders = ord;
            }

            if (shouldReload([STORAGE_KEYS.JOBS, STORAGE_KEYS.JOBS_ALIAS])) {
                const jb = readJson(STORAGE_KEYS.JOBS, null) || readJson(STORAGE_KEYS.JOBS_ALIAS, null);
                if (Array.isArray(jb)) this.jobs = jb;
            }

            if (shouldReload([STORAGE_KEYS.PAYMENTS])) {
                const pay = readJson(STORAGE_KEYS.PAYMENTS, null);
                if (Array.isArray(pay)) this.payments = pay;
            }

            if (shouldReload([STORAGE_KEYS.SESSION])) {
                const sess = readJson(STORAGE_KEYS.SESSION, null);
                if (sess && sess.login_id) this.currentUser = sess;
            }

            return this;
        },

        // Persist all state & broadcast 'erp-data-changed'
        saveAll(eventDetail = { source: 'ERPState' }) {
            writeJson(STORAGE_KEYS.CONTACTS, this.contacts);
            writeJson(STORAGE_KEYS.SETTINGS, this.settings);
            writeJson(STORAGE_KEYS.INVENTORY, this.inventory, STORAGE_KEYS.INVENTORY_ALIAS);
            writeJson(STORAGE_KEYS.INVENTORY_TX, this.inventoryTx);
            writeJson(STORAGE_KEYS.ORDERS, this.orders, STORAGE_KEYS.ORDERS_ALIAS);
            writeJson(STORAGE_KEYS.JOBS, this.jobs, STORAGE_KEYS.JOBS_ALIAS);
            writeJson(STORAGE_KEYS.PAYMENTS, this.payments);
            if (this.currentUser) {
                writeJson(STORAGE_KEYS.SESSION, this.currentUser);
            }
            this.notify(eventDetail);
        },

        notify(detailOrType = {}, extra = {}) {
            const detail = typeof detailOrType === 'string'
                ? { source: detailOrType, ...extra }
                : detailOrType;
            if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
                window.dispatchEvent(new CustomEvent('erp-data-changed', { detail }));
            }
        },

        // Clear all business collections to empty arrays [] while keeping master Settings & RBAC session
        clearAllData() {
            this.contacts = [];
            this.orders = [];
            this.jobs = [];
            this.inventory = [];
            this.inventoryTx = [];
            this.payments = [];
            localStorage.setItem(CLEAN_INIT_FLAG_KEY, '1');
            this.saveAll({ source: 'clearAllData' });
            return this;
        },

        // Explicitly load demo sample data ONLY when requested by user action
        resetAllSampleData() {
            const baseContacts = typeof INITIAL_SAMPLE_CONTACTS !== 'undefined' ? INITIAL_SAMPLE_CONTACTS : [];
            this.contacts = cloneDeep([...baseContacts, ...SEED_EXTRA_CONTACTS]);
            this.settings = cloneDeep(INITIAL_SETTINGS);
            this.inventory = cloneDeep(SEED_INVENTORY).map(i => this._computeInventoryStatus(i));
            this.inventoryTx = cloneDeep(SEED_INVENTORY_TX);
            this.orders = cloneDeep(SEED_ORDERS);
            this.jobs = cloneDeep(SEED_JOBS);
            this.payments = cloneDeep(SEED_PAYMENTS);
            localStorage.setItem(CLEAN_INIT_FLAG_KEY, '1');
            this.saveAll({ source: 'resetAllSampleData' });
            return this;
        },

        // ============================================================
        // 2. Role-Based Access Control (RBAC) & Employee Session
        // ============================================================
        getEmployees() {
            const empFromContacts = (this.contacts || [])
                .filter(c => c.category === 'Employee')
                .map(c => {
                    let role = 'Factory';
                    const ct = (c.card_type || '').toLowerCase();
                    if (c.is_admin || ct.includes('admin') || ct.includes('management')) role = 'Admin';
                    else if (ct.includes('sales') || ct.includes('office')) role = 'Sales';
                    else if (ct.includes('account')) role = 'Accounting';
                    return {
                        card_id: c.card_id,
                        login_id: c.login_id || c.card_id.toLowerCase(),
                        name: c.name,
                        role,
                        card_type: c.card_type,
                        is_admin: Boolean(c.is_admin || role === 'Admin')
                    };
                });

            const merged = [...DEFAULT_EMPLOYEES];
            empFromContacts.forEach(emp => {
                if (!merged.some(m => m.login_id === emp.login_id)) {
                    merged.push(emp);
                }
            });
            return merged;
        },

        getCurrentUser() {
            if (!this.currentUser) this.init();
            return this.currentUser;
        },

        setCurrentUser(loginIdOrObj, adminOverride) {
            const employees = this.getEmployees();
            let nextUser = null;
            if (typeof loginIdOrObj === 'string') {
                nextUser = employees.find(e => e.login_id === loginIdOrObj || e.card_id === loginIdOrObj || e.role === loginIdOrObj);
            } else if (loginIdOrObj && typeof loginIdOrObj === 'object') {
                nextUser = { ...loginIdOrObj };
            }
            if (!nextUser) {
                nextUser = { ...DEFAULT_EMPLOYEES[0] };
            }
            if (typeof adminOverride === 'boolean') {
                nextUser.admin_override = adminOverride;
            } else if (this.currentUser && typeof this.currentUser.admin_override === 'boolean') {
                nextUser.admin_override = this.currentUser.admin_override;
            }
            this.currentUser = nextUser;
            writeJson(STORAGE_KEYS.SESSION, this.currentUser);
            this.notify({ source: 'role-changed', user: this.currentUser });
            return this.currentUser;
        },

        setAdminOverride(enabled) {
            if (!this.currentUser) this.init();
            this.currentUser.admin_override = Boolean(enabled);
            writeJson(STORAGE_KEYS.SESSION, this.currentUser);
            this.notify({ source: 'role-changed', user: this.currentUser });
            return this.currentUser;
        },

        canAccessModule(moduleName) {
            const user = this.getCurrentUser();
            if (!user) return true;
            if (user.is_admin || user.role === 'Admin' || user.admin_override) return true;
            const roleDef = ROLES[user.role] || ROLES.Admin;
            return roleDef.allowedModules.includes(String(moduleName).toLowerCase());
        },

        // ============================================================
        // 3. Contacts & Customer Discount / A/R Helpers
        // ============================================================
        getContacts(category = 'ALL') {
            const fresh = readJson(STORAGE_KEYS.CONTACTS, null);
            if (Array.isArray(fresh)) {
                this.contacts = fresh;
            }
            if (!category || category === 'ALL') return this.contacts;
            return this.contacts.filter(c => c.category === category);
        },

        getCustomers() {
            return this.getContacts('Customer');
        },

        getSuppliers() {
            return this.getContacts('Supplier');
        },

        getContactByCardId(cardIdOrLoginId) {
            if (!cardIdOrLoginId) return null;
            const key = String(cardIdOrLoginId).trim().toLowerCase();
            return this.getContacts('ALL').find(c =>
                String(c.card_id || '').toLowerCase() === key ||
                String(c.login_id || '').toLowerCase() === key ||
                String(c.id || '').toLowerCase() === key
            ) || null;
        },

        getCustomerDiscount(cardIdOrLoginId, productCode) {
            const contact = this.getContactByCardId(cardIdOrLoginId);
            if (!contact) return 0;
            if (contact.discounts && typeof contact.discounts === 'object') {
                const exact = contact.discounts[productCode];
                if (exact !== undefined && exact !== null) return Number(exact) || 0;
                const matchKey = Object.keys(contact.discounts).find(k => k.toLowerCase() === String(productCode || '').toLowerCase());
                if (matchKey) return Number(contact.discounts[matchKey]) || 0;
            }
            return Number(contact.discount_rate) || 0;
        },

        updateCustomerArBalance(cardId, deltaAmount, logMessage = '', silent = false) {
            this.getContacts('ALL');
            const idx = this.contacts.findIndex(c => c.card_id === cardId || c.id === cardId);
            if (idx === -1) return null;
            const currentAr = parseFloat(this.contacts[idx].ar_balance) || 0;
            const nextAr = Math.max(0, Number((currentAr + Number(deltaAmount || 0)).toFixed(4)));
            this.contacts[idx].ar_balance = nextAr;
            if (logMessage) {
                if (!Array.isArray(this.contacts[idx].logs)) this.contacts[idx].logs = [];
                this.contacts[idx].logs.push({
                    log: logMessage,
                    user_id: (this.currentUser && this.currentUser.login_id) || 'system',
                    date: new Date().toLocaleString('en-AU')
                });
            }
            writeJson(STORAGE_KEYS.CONTACTS, this.contacts);
            if (!silent) {
                this.notify({ source: 'contacts-ar-updated', card_id: cardId, ar_balance: nextAr });
            }
            return this.contacts[idx];
        },

        // ============================================================
        // 4. Pricing & BOM Calculation Engine
        // ============================================================
        getSettings() {
            if (!this.settings) this.init();
            return this.settings;
        },

        saveSettings(updatedSettings) {
            this.settings = { ...this.settings, ...updatedSettings };
            writeJson(STORAGE_KEYS.SETTINGS, this.settings);
            this.notify({ source: 'settings-updated' });
            return this.settings;
        },

        getProductSpec(productCode) {
            const products = (this.getSettings().products || INITIAL_SETTINGS.products);
            return products.find(p => p.code.toLowerCase() === String(productCode || 'FAA').toLowerCase()) || products[0];
        },

        calculateOrderPrice(params = {}) {
            const productCode = params.product_code || params.product || 'FAA';
            const spec = this.getProductSpec(productCode);
            const widthMm = Math.max(500, Number(params.width_mm || params.width || 3000));
            const dropMm = Math.max(500, Number(params.drop_mm || params.drop || 2400));
            const qty = Math.max(1, parseInt(params.qty || 1, 10));

            const areaSqm = (widthMm / 1000) * (dropMm / 1000);
            const basePrice = Number(spec.base_price) || 1000;
            const sqmRate = Number(spec.price_per_sqm) || 160;

            // Motor surcharge lookup
            let motorPrice = 0;
            const motorName = String(params.motor_type || params.motor || '');
            const motors = this.getSettings().motors || INITIAL_SETTINGS.motors;
            const matchedMotor = motors.find(m =>
                m.code === motorName ||
                m.name.toLowerCase() === motorName.toLowerCase() ||
                (motorName && m.name.toLowerCase().includes(motorName.toLowerCase().split(' ')[0]))
            );
            if (matchedMotor) {
                motorPrice = Number(matchedMotor.price) || 0;
            } else if (!motorName.toLowerCase().includes('manual')) {
                motorPrice = 280;
            }

            // Color surcharge lookup
            let colorSurcharge = 0;
            const colorName = String(params.frame_color || params.color || '');
            const colors = this.getSettings().frameColors || INITIAL_SETTINGS.frameColors;
            const matchedColor = colors.find(c =>
                c.code === colorName || c.name.toLowerCase() === colorName.toLowerCase()
            );
            if (matchedColor) {
                colorSurcharge = Number(matchedColor.surcharge) || 0;
            }

            const rawUnitPrice = Number((basePrice + areaSqm * sqmRate + motorPrice + colorSurcharge).toFixed(2));

            let discountPercent = 0;
            if (params.discount_percent !== undefined && params.discount_percent !== null && params.discount_percent !== '') {
                discountPercent = Number(params.discount_percent) || 0;
            } else if (params.customer_card_id) {
                discountPercent = this.getCustomerDiscount(params.customer_card_id, spec.code);
            }

            const discountedUnitPrice = Number((rawUnitPrice * (1 - discountPercent / 100)).toFixed(2));
            const subtotal = Number((discountedUnitPrice * qty).toFixed(2));
            const gstRate = (this.getSettings().company && this.getSettings().company.gst_rate) || 0.10;
            const gst = Number((subtotal * gstRate).toFixed(2));
            const totalAmount = Number((subtotal + gst).toFixed(2));

            return {
                product_code: spec.code,
                product_name: spec.name,
                area_sqm: Number(areaSqm.toFixed(2)),
                unit_price: rawUnitPrice,
                discount_percent: discountPercent,
                discounted_unit_price: discountedUnitPrice,
                discount_amount: Number(((rawUnitPrice - discountedUnitPrice) * qty).toFixed(2)),
                qty,
                subtotal,
                gst,
                total_amount: totalAmount
            };
        },

        calculateCuttingSpecs(orderOrJob = {}) {
            const prod = orderOrJob.product_code || 'FAA';
            const w = Number(orderOrJob.width_mm) || 3500;
            const d = Number(orderOrJob.drop_mm) || 2500;

            if (prod === 'Louvre') {
                return {
                    headbox_cut_mm: w - 10,
                    roller_or_blade_cut_mm: w - 80,
                    blade_count: Math.ceil(d / 190),
                    side_channel_cut_mm: d - 20,
                    fabric_weld_size: `${Math.ceil(d / 190)} blades @ ${w - 80}mm`
                };
            }
            if (prod === 'OZTECH') {
                return {
                    headbox_cut_mm: w - 10,
                    roller_or_blade_cut_mm: w - 90,
                    rafter_cut_mm: d - 15,
                    fabric_weld_size: `${w - 80} x ${d + 150} mm (PVC Membrane)`
                };
            }
            return {
                headbox_cut_mm: w - 5,
                roller_or_blade_cut_mm: w - 68,
                side_channel_cut_mm: d - 85,
                fabric_weld_size: `${w - 60} x ${d + 150} mm`
            };
        },

        _detectFamilySeriesModel(orderOrJob = {}) {
            const rawModel = String(orderOrJob?.product_model || orderOrJob?.rawModel || '').trim();
            const isKompakt = /kompakt/i.test(rawModel);
            const isMillennium = /millennium/i.test(rawModel);
            const isTitanOpen = /titan/i.test(rawModel) && /\bopen\b/i.test(rawModel);
            const isTitanTrendy = /titan/i.test(rawModel) && /\btrendy\b/i.test(rawModel);
            const isTitanSeries = isTitanOpen || isTitanTrendy || /\btitan\b/i.test(rawModel);
            const isFamilyBasic = /\bbasic\b/i.test(rawModel);
            const isFamilyFlex = /\bflex\b/i.test(rawModel);
            const isFamilyComplete = /family/i.test(rawModel) && !isKompakt && !isFamilyBasic && !isFamilyFlex && !isMillennium && !isTitanSeries;
            const isNonKompaktFamily = isFamilyBasic || isFamilyFlex || isFamilyComplete;
            const isFamilySeries = isKompakt || isNonKompaktFamily;
            return {
                rawModel,
                isKompakt,
                isMillennium,
                isTitanOpen,
                isTitanTrendy,
                isTitanSeries,
                isFamilyBasic,
                isFamilyFlex,
                isFamilyComplete,
                isNonKompaktFamily,
                isFamilySeries
            };
        },

        _resolveInventoryProfileVariant(preferredSku, prefixUpper, targetLenMm, colourRegex, cutLengthMm = 0) {
            const fallback = { sku: preferredSku, stockLengthMm: targetLenMm, matched: false };
            const list = Array.isArray(this.inventory) ? this.inventory : [];
            const candidates = list.filter(i => String(i.sku || '').trim().toUpperCase().startsWith(prefixUpper));
            const parseLen = (i) => {
                const raw = parseInt(String(i.length_mm || '').replace(/\D/g, ''), 10) || 0;
                if (raw > 0) return raw;
                const m = String(i.sku || '').match(/-(\d+(?:\.\d+)?)(?:WH|BL|CH|WO|WG|MF|SI|GR)/i);
                return m ? Math.round(parseFloat(m[1]) * 1000) : targetLenMm;
            };

            const exact = candidates.find(i => String(i.sku || '').trim().toUpperCase() === preferredSku.toUpperCase())
                || list.find(i => String(i.sku || '').trim().toUpperCase() === preferredSku.toUpperCase());
            if (exact && (Number(exact.stock_qty) || 0) > 0) {
                return { sku: exact.sku, stockLengthMm: parseLen(exact) || targetLenMm, matched: true };
            }

            if (candidates.length > 0) {
                const stockedBySpec = candidates.find(i => {
                    const iLen = parseLen(i);
                    const iCol = String(i.colour || i.name || i.sku || '');
                    return (Number(i.stock_qty) || 0) > 0 && iLen === targetLenMm && colourRegex.test(iCol);
                });
                if (stockedBySpec) {
                    return { sku: stockedBySpec.sku, stockLengthMm: parseLen(stockedBySpec) || targetLenMm, matched: true };
                }

                if (cutLengthMm > 0) {
                    const colorFit = candidates
                        .filter(i => {
                            const iLen = parseLen(i);
                            const iCol = String(i.colour || i.name || i.sku || '');
                            return iLen >= cutLengthMm && colourRegex.test(iCol);
                        })
                        .sort((a, b) => {
                            const aStock = (Number(a.stock_qty) || 0) > 0 ? 0 : 1;
                            const bStock = (Number(b.stock_qty) || 0) > 0 ? 0 : 1;
                            if (aStock !== bStock) return aStock - bStock;
                            return parseLen(a) - parseLen(b);
                        });
                    if (colorFit.length > 0) {
                        return { sku: colorFit[0].sku, stockLengthMm: parseLen(colorFit[0]) || targetLenMm, matched: true };
                    }
                }
            }

            if (exact) return { sku: exact.sku, stockLengthMm: parseLen(exact) || targetLenMm, matched: true };
            if (candidates.length === 0) return fallback;

            const bySpec = candidates.find(i => {
                const iLen = parseLen(i);
                const iCol = String(i.colour || i.name || i.sku || '');
                return iLen === targetLenMm && colourRegex.test(iCol);
            });
            return bySpec
                ? { sku: bySpec.sku, stockLengthMm: parseLen(bySpec) || targetLenMm, matched: true }
                : fallback;
        },

        _resolveInventorySkuVariant(preferredSku, prefixUpper, targetLenMm, colourRegex, cutLengthMm = 0) {
            return this._resolveInventoryProfileVariant(preferredSku, prefixUpper, targetLenMm, colourRegex, cutLengthMm).sku;
        },

        _resolveFourColorStandardProfileAllocation(orderOrJob = {}, baseCode = 'FA-PMA-A6', profileTitle = 'KOMPAKT FRONT', cutOffsetMm = 88, options = {}) {
            if (!orderOrJob || typeof orderOrJob !== 'object') return null;
            const m = this._detectFamilySeriesModel(orderOrJob);
            if (options.kompaktOnly && !m.isKompakt) return null;
            if (options.nonKompaktFamilyOnly && !m.isNonKompaktFamily) return null;
            if (!options.kompaktOnly && !options.nonKompaktFamilyOnly && !m.isFamilySeries) return null;

            const widthMm = Math.max(100, Math.round(Number(orderOrJob.width_mm || orderOrJob.width) || 3560));
            const cutLengthMm = options.explicitCutLenMm !== undefined && options.explicitCutLenMm !== null
                ? Math.max(100, Math.round(Number(options.explicitCutLenMm) || 200))
                : Math.max(100, widthMm - cutOffsetMm);
            const productQty = Math.max(1, parseInt(orderOrJob.qty || orderOrJob.quantity || 1, 10) || 1);

            const ovColor = (orderOrJob.wd_overrides && typeof orderOrJob.wd_overrides === 'object')
                ? orderOrJob.wd_overrides.pcColor
                : undefined;
            const rawColor = String(ovColor !== undefined ? ovColor : (orderOrJob.frame_color || orderOrJob.color || 'White'));
            const cleanColor = rawColor
                .replace(/[ \t]*\(\s*[+\-]?\s*\$[\d,.]+[^)]*\)/gi, '')
                .replace(/[ \t]*\(\s*[+\-]\s*[\d.]+\s*%\s*\)/gi, '')
                .replace(/[ \t]*\(\s*Included\s*\)/gi, '')
                .replace(/[ \t]*[+\-]?\$\s*[\d,.]+(?:\s*\/\s*[a-zA-Z0-9²]+)?/g, '')
                .trim() || 'White';

            const isCustomOthers = /^others\b/i.test(cleanColor);
            const isWhite = !isCustomOthers
                && /\bwhite\b|흰색|백색/i.test(cleanColor)
                && !/off[\s-]*white|surfmist/i.test(cleanColor);
            const isBlack = !isCustomOthers
                && /\bblack\b|검은색|검정|블랙/i.test(cleanColor);
            const isCharcoal = !isCustomOthers
                && /\bcharcoal\b|차콜/i.test(cleanColor);
            const isWoodlandGrey = !isCustomOthers
                && /woodland\s*gr[ea]y|우드랜드/i.test(cleanColor);

            // Standard 4-color + 11M Mill Finish profile rule:
            // - Pre-coated colors (White WH, Black BL, Charcoal CH, Woodland Grey WO): 4.7M (4700mm), 5.7M (5700mm), 6.7M (6700mm)
            // - Mill Finish (MF): 11M (11000mm) — used for all other colors or when cutLengthMm > 6700mm
            let colorSuffix = 'MF';
            let stockColour = 'Mill Finish';
            let colRegex = /mill|mf|unpaint/i;
            let hasPrecoatedColor = false;

            if (isWhite) {
                colorSuffix = 'WH';
                stockColour = 'White';
                colRegex = /white|wh/i;
                hasPrecoatedColor = true;
            } else if (isBlack) {
                colorSuffix = 'BL';
                stockColour = 'Black';
                colRegex = /black|bl/i;
                hasPrecoatedColor = true;
            } else if (isCharcoal) {
                colorSuffix = 'CH';
                stockColour = 'Charcoal';
                colRegex = /charcoal|ch/i;
                hasPrecoatedColor = true;
            } else if (isWoodlandGrey) {
                colorSuffix = 'WO';
                stockColour = 'Woodland Grey';
                colRegex = /woodland|wo|wg/i;
                hasPrecoatedColor = true;
            }

            let sku = `${baseCode}-11MF`;
            let stockLengthMm = 11000;
            let lenMetersStr = '11M';
            let defaultStockQty = 50;

            if (hasPrecoatedColor && cutLengthMm <= 6700) {
                if (cutLengthMm <= 4700) {
                    stockLengthMm = 4700;
                    lenMetersStr = '4.7M';
                    sku = `${baseCode}-4.7${colorSuffix}`;
                } else if (cutLengthMm <= 5700) {
                    stockLengthMm = 5700;
                    lenMetersStr = '5.7M';
                    sku = `${baseCode}-5.7${colorSuffix}`;
                } else {
                    stockLengthMm = 6700;
                    lenMetersStr = '6.7M';
                    sku = `${baseCode}-6.7${colorSuffix}`;
                }
            } else {
                stockColour = 'Mill Finish';
                colRegex = /mill|mf|unpaint/i;
                defaultStockQty = 100;
            }

            const matchedProf = this._resolveInventoryProfileVariant(sku, `${baseCode}-`, stockLengthMm, colRegex, cutLengthMm);
            sku = matchedProf.sku;
            if (matchedProf.stockLengthMm && matchedProf.stockLengthMm !== stockLengthMm) {
                stockLengthMm = matchedProf.stockLengthMm;
                lenMetersStr = `${Number((stockLengthMm / 1000).toFixed(2))}M`;
            }
            const stockLabel = `${stockColour} ${lenMetersStr}`;

            const remainMm = Math.max(0, stockLengthMm - cutLengthMm);
            const keepOffcut = remainMm >= 1000; // >= 1.0m: KEEP, < 1.0m: SCRAP
            const offcutActionEn = keepOffcut ? 'KEEP' : 'SCRAP';
            const offcutDisplay = keepOffcut
                ? `${remainMm}MM (KEEP)`
                : `SCRAP (${remainMm}MM)`;

            return {
                sku,
                name: `${profileTitle} (${stockLabel})`,
                stockLabel,
                stockColour,
                pcColor: cleanColor,
                stockLengthMm,
                cutLengthMm,
                remainMm,
                keepOffcut,
                offcutActionEn,
                offcutDisplay,
                qtyPerProduct: 1,
                requiredQty: 1 * productQty,
                defaultStockQty
            };
        },

        resolveKompaktSquareBarAllocation(orderOrJob = {}) {
            if (!orderOrJob || typeof orderOrJob !== 'object') return null;
            const m = this._detectFamilySeriesModel(orderOrJob);
            if (!m.isFamilySeries) return null;

            const widthMm = Math.max(100, Math.round(Number(orderOrJob.width_mm || orderOrJob.width) || 3560));
            const cutOffsetMm = m.isFamilyComplete ? 40 : 20;
            const cutLengthMm = Math.max(100, widthMm - cutOffsetMm);
            const productQty = Math.max(1, parseInt(orderOrJob.qty || orderOrJob.quantity || 1, 10) || 1);

            const ovColor = (orderOrJob.wd_overrides && typeof orderOrJob.wd_overrides === 'object')
                ? orderOrJob.wd_overrides.pcColor
                : undefined;
            const rawColor = String(ovColor !== undefined ? ovColor : (orderOrJob.frame_color || orderOrJob.color || 'White'));
            const cleanColor = rawColor
                .replace(/[ \t]*\(\s*[+\-]?\s*\$[\d,.]+[^)]*\)/gi, '')
                .replace(/[ \t]*\(\s*[+\-]\s*[\d.]+\s*%\s*\)/gi, '')
                .replace(/[ \t]*\(\s*Included\s*\)/gi, '')
                .replace(/[ \t]*[+\-]?\$\s*[\d,.]+(?:\s*\/\s*[a-zA-Z0-9²]+)?/g, '')
                .trim() || 'White';

            const isCustomOthers = /^others\b/i.test(cleanColor);
            const isWhite = !isCustomOthers
                && /\bwhite\b|흰색|백색/i.test(cleanColor)
                && !/off[\s-]*white|surfmist/i.test(cleanColor);
            const isBlack = !isCustomOthers
                && /\bblack\b|검은색|검정|블랙/i.test(cleanColor);

            let sku = 'FA-PKO-A105-11MF';
            let stockLengthMm = 11000;
            let stockLabel = 'Mill Finish 11M';
            let stockColour = 'Mill Finish';
            let defaultStockQty = 100;
            let colRegex = /mill|mf|unpaint/i;

            if (isWhite && cutLengthMm <= 6000) {
                sku = 'FA-PKO-A105-6WH';
                stockLengthMm = 6000;
                stockLabel = 'White 6M';
                stockColour = 'White';
                defaultStockQty = 50;
                colRegex = /white|wh/i;
            } else if (isBlack && cutLengthMm <= 6000) {
                sku = 'FA-PKO-A105-6BL';
                stockLengthMm = 6000;
                stockLabel = 'Black 6M';
                stockColour = 'Black';
                defaultStockQty = 50;
                colRegex = /black|bl/i;
            }

            const matchedProf = this._resolveInventoryProfileVariant(sku, 'FA-PKO-A105-', stockLengthMm, colRegex, cutLengthMm);
            sku = matchedProf.sku;
            if (matchedProf.stockLengthMm && matchedProf.stockLengthMm !== stockLengthMm) {
                stockLengthMm = matchedProf.stockLengthMm;
                stockLabel = `${stockColour} ${Number((stockLengthMm / 1000).toFixed(2))}M`;
            }

            const remainMm = Math.max(0, stockLengthMm - cutLengthMm);
            const keepOffcut = remainMm >= 1000; // >= 1.0m: KEEP, < 1.0m: SCRAP
            const offcutActionEn = keepOffcut ? 'KEEP' : 'SCRAP';
            const offcutDisplay = keepOffcut
                ? `${remainMm}MM (KEEP)`
                : `SCRAP (${remainMm}MM)`;

            return {
                sku,
                name: `SQUARE BAR (${stockLabel})`,
                stockLabel,
                stockColour,
                pcColor: cleanColor,
                stockLengthMm,
                cutLengthMm,
                remainMm,
                keepOffcut,
                offcutActionEn,
                offcutDisplay,
                qtyPerProduct: 1,
                requiredQty: 1 * productQty,
                defaultStockQty
            };
        },

        // Kompakt keeps existing Front Profile code FA-PMA-A6
        resolveKompaktFrontProfileAllocation(orderOrJob = {}) {
            return this._resolveFourColorStandardProfileAllocation(orderOrJob, 'FA-PMA-A6', 'KOMPAKT FRONT', 88, { kompaktOnly: true });
        },

        // Family, Family-Basic, Family-Flex Front Profile uses FA-PKO-A1
        resolveFamilyFrontProfileAllocation(orderOrJob = {}) {
            const m = this._detectFamilySeriesModel(orderOrJob);
            if (!m.isNonKompaktFamily) return null;
            const cutOffsetMm = m.isFamilyComplete ? 80 : 98;
            return this._resolveFourColorStandardProfileAllocation(orderOrJob, 'FA-PKO-A1', 'FRONT PROFILE', cutOffsetMm, { nonKompaktFamilyOnly: true });
        },

        // Family, Family-Basic, Family-Flex, Family-Kompakt Hood uses FA-PMA-A2
        resolveKompaktHoodProfileAllocation(orderOrJob = {}) {
            const m = this._detectFamilySeriesModel(orderOrJob);
            if (!m.isFamilySeries) return null;
            if (m.isFamilyComplete) {
                const ovHood = orderOrJob?.wd_overrides?.hoodOption;
                const combinedOptText = `${orderOrJob?.notes || ''} ${orderOrJob?.brackets_summary || ''} ${orderOrJob?.sensors_summary || ''}`;
                const hoodOpt = ovHood ?? (/hood/i.test(combinedOptText) ? 'YES' : 'NO');
                if (String(hoodOpt).toUpperCase() !== 'YES') return null;
            }
            return this._resolveFourColorStandardProfileAllocation(orderOrJob, 'FA-PMA-A2', 'HOOD PROFILE', 40);
        },

        // Kompakt Bottom Profile keeps FA-PMA-A9 (Kompakt only)
        resolveKompaktBottomProfileAllocation(orderOrJob = {}) {
            return this._resolveFourColorStandardProfileAllocation(orderOrJob, 'FA-PMA-A9', 'BOTTOM PROFILE', 40, { kompaktOnly: true });
        },

        // Family, Family-Basic, Family-Flex, Family-Kompakt Tray uses FA-PMA-A3
        resolveKompaktTrayProfileAllocation(orderOrJob = {}) {
            const m = this._detectFamilySeriesModel(orderOrJob);
            if (!m.isFamilySeries) return null;
            let explicitCutLenMm = null;
            if (m.isFamilyComplete) {
                const ovTray = orderOrJob?.wd_overrides?.trayOption;
                const combinedOptText = `${orderOrJob?.notes || ''} ${orderOrJob?.brackets_summary || ''} ${orderOrJob?.sensors_summary || ''}`;
                const trayOpt = ovTray ?? (/fabric\s*tray|full\s*tray/i.test(combinedOptText) ? 'FULL' : 'DEFAULT');
                if (String(trayOpt).toUpperCase() === 'DEFAULT') {
                    explicitCutLenMm = 200; // 100MM X 2 default tray pieces
                }
            }
            return this._resolveFourColorStandardProfileAllocation(orderOrJob, 'FA-PMA-A3', 'TRAY PROFILE', 40, { explicitCutLenMm });
        },

        _resolveMillenniumMfProfileAllocation(orderOrJob = {}, baseCode, profileTitle, cutOffsetMm = 35) {
            if (!orderOrJob || typeof orderOrJob !== 'object') return null;
            const rawModel = String(orderOrJob.product_model || orderOrJob.rawModel || '').trim();
            if (!/millennium/i.test(rawModel)) return null;

            const widthMm = Math.max(100, Math.round(Number(orderOrJob.width_mm || orderOrJob.width) || 5453));
            const cutLengthMm = Math.max(100, widthMm - cutOffsetMm);
            const productQty = Math.max(1, parseInt(orderOrJob.qty || orderOrJob.quantity || 1, 10) || 1);

            const ovColor = (orderOrJob.wd_overrides && typeof orderOrJob.wd_overrides === 'object')
                ? orderOrJob.wd_overrides.pcColor
                : undefined;
            const rawColor = String(ovColor !== undefined ? ovColor : (orderOrJob.frame_color || orderOrJob.color || 'White'));
            const cleanColor = rawColor
                .replace(/[ \t]*\(\s*[+\-]?\s*\$[\d,.]+[^)]*\)/gi, '')
                .replace(/[ \t]*\(\s*[+\-]\s*[\d.]+\s*%\s*\)/gi, '')
                .replace(/[ \t]*\(\s*Included\s*\)/gi, '')
                .replace(/[ \t]*[+\-]?\$\s*[\d,.]+(?:\s*\/\s*[a-zA-Z0-9²]+)?/g, '')
                .trim() || 'White';

            // Millennium profiles: 5.8M (5,800mm) Mill Finish (MF) only — always requires powder coating
            const stockLengthMm = 5800;
            const stockColour = 'Mill Finish';
            const stockLabel = 'Mill Finish 5.8M';
            const defaultStockQty = 50;
            const preferredSku = `${baseCode}-5.8MF`;
            const sku = this._resolveInventorySkuVariant(preferredSku, `${baseCode}-`, stockLengthMm, /mill|mf|unpaint/i);

            const exceedsStock = cutLengthMm > stockLengthMm;
            const remainMm = Math.max(0, stockLengthMm - cutLengthMm);
            const keepOffcut = !exceedsStock && remainMm >= 1000;
            const offcutActionEn = exceedsStock ? 'OVER' : (keepOffcut ? 'KEEP' : 'SCRAP');
            const offcutDisplay = exceedsStock
                ? `OVER 5800MM (+${cutLengthMm - stockLengthMm}MM)`
                : (keepOffcut ? `${remainMm}MM (KEEP)` : `SCRAP (${remainMm}MM)`);

            return {
                sku,
                name: `${profileTitle} (${stockLabel})`,
                stockLabel,
                stockColour,
                pcColor: cleanColor,
                powderCoatRequired: true,
                stockLengthMm,
                cutLengthMm,
                remainMm,
                exceedsStock,
                keepOffcut,
                offcutActionEn,
                offcutDisplay,
                qtyPerProduct: 1,
                requiredQty: 1 * productQty,
                defaultStockQty
            };
        },

        resolveMillenniumFrontProfileAllocation(orderOrJob = {}) {
            return this._resolveMillenniumMfProfileAllocation(orderOrJob, 'FA-PKO-A10', 'MILLENNIUM FRONT', 75);
        },

        resolveMillenniumTrayProfileAllocation(orderOrJob = {}) {
            return this._resolveMillenniumMfProfileAllocation(orderOrJob, 'FA-PKO-A11', 'MILLENNIUM TRAY', 35);
        },

        resolveMillenniumBottomProfileAllocation(orderOrJob = {}) {
            return this._resolveMillenniumMfProfileAllocation(orderOrJob, 'FA-PKO-A12', 'MILLENNIUM BOTTOM', 35);
        },

        resolveMillenniumHoodProfileAllocation(orderOrJob = {}) {
            return this._resolveMillenniumMfProfileAllocation(orderOrJob, 'FA-PKO-A13', 'MILLENNIUM HOOD', 35);
        },

        resolveMaxiLedBarAllocation(orderOrJob = {}) {
            if (!orderOrJob || typeof orderOrJob !== 'object') return null;
            const ledRaw = String(orderOrJob.led_summary || '').trim().toUpperCase();
            const isMaxiLed = ledRaw.includes('MAXI') && !/\(N\/A/i.test(ledRaw);
            if (!isMaxiLed) return null;

            const widthMm = Math.max(100, Math.round(Number(orderOrJob.width_mm || orderOrJob.width) || 3560));
            const cutLengthMm = Math.max(100, widthMm - 28);
            const productQty = Math.max(1, parseInt(orderOrJob.qty || orderOrJob.quantity || 1, 10) || 1);

            const ovColor = (orderOrJob.wd_overrides && typeof orderOrJob.wd_overrides === 'object')
                ? orderOrJob.wd_overrides.pcColor
                : undefined;
            const rawColor = String(ovColor !== undefined ? ovColor : (orderOrJob.frame_color || orderOrJob.color || 'White'));
            const cleanColor = rawColor
                .replace(/[ \t]*\(\s*[+\-]?\s*\$[\d,.]+[^)]*\)/gi, '')
                .replace(/[ \t]*\(\s*[+\-]\s*[\d.]+\s*%\s*\)/gi, '')
                .replace(/[ \t]*\(\s*Included\s*\)/gi, '')
                .replace(/[ \t]*[+\-]?\$\s*[\d,.]+(?:\s*\/\s*[a-zA-Z0-9²]+)?/g, '')
                .trim() || 'White';

            // FA-PKO-A17 (LED BAR): 8M (8000mm) Mill Finish (MF) only — always requires powder coating to pcColor
            const stockLengthMm = 8000;
            const stockColour = 'Mill Finish';
            const stockLabel = 'Mill Finish 8M';
            const defaultStockQty = 50;
            const sku = this._resolveInventorySkuVariant('FA-PKO-A17-8MF', 'FA-PKO-A17-', stockLengthMm, /mill|mf|unpaint/i);

            const remainMm = Math.max(0, stockLengthMm - cutLengthMm);
            const keepOffcut = remainMm >= 1000; // >= 1.0m: KEEP, < 1.0m: SCRAP
            const offcutActionEn = keepOffcut ? 'KEEP' : 'SCRAP';
            const offcutDisplay = keepOffcut
                ? `${remainMm}MM (KEEP)`
                : `SCRAP (${remainMm}MM)`;

            return {
                sku,
                name: `LED BAR (${stockLabel})`,
                stockLabel,
                stockColour,
                pcColor: cleanColor,
                powderCoatRequired: true,
                stockLengthMm,
                cutLengthMm,
                remainMm,
                keepOffcut,
                offcutActionEn,
                offcutDisplay,
                qtyPerProduct: 1,
                requiredQty: 1 * productQty,
                defaultStockQty
            };
        },

        // Folding Arm Part Allocation:
        // - TITAN OPEN / TITAN TRENDY:                                  FA-PCH-A1-{LEN2}{COL2} (TITAN ARM)
        // - Family, Family Basic, Family Flex, Kompakt, Millennium:
        //   * Standard (No Arm LED):                                    FA-PCH-A2-{LEN2}{COL2} (FAMILY ARM)
        //   * Arm LED selected:                                         FA-PCH-A3-{LEN2}{COL2} (FAMILY ARM WITH LED)
        // - Inventory managed in PAIRs: 2 arms = 1 pair, 3~4 arms = 2 pairs, 5~6 arms = 3 pairs -> Math.ceil(totalArms / 2)
        resolveFoldingArmAllocation(orderOrJob = {}) {
            if (!orderOrJob || typeof orderOrJob !== 'object') return null;
            const m = this._detectFamilySeriesModel(orderOrJob);
            if (!m.isFamilySeries && !m.isMillennium && !m.isTitanSeries) return null;

            const widthMm = Math.max(100, Math.round(Number(orderOrJob.width_mm || orderOrJob.width) || 3560));
            const projMm = Math.max(100, Math.round(Number(orderOrJob.drop_mm || orderOrJob.drop) || 2600));
            const productQty = Math.max(1, parseInt(orderOrJob.qty || orderOrJob.quantity || 1, 10) || 1);

            const explicitArms = parseInt(orderOrJob.arm_count, 10);
            const tableArmCount = ((m.isFamilySeries || m.isTitanSeries) && typeof window !== 'undefined' && window.ERPFaaArmTable && typeof window.ERPFaaArmTable.lookup === 'function')
                ? window.ERPFaaArmTable.lookup(widthMm, projMm).armCount
                : null;
            const armsPerUnit = (!isNaN(explicitArms) && explicitArms > 0)
                ? explicitArms
                : (tableArmCount || (widthMm > 6000 ? 3 : 2));
            const totalArms = armsPerUnit * productQty;
            const requiredPairs = Math.max(1, Math.ceil(totalArms / 2));

            const rawArmLen = Number(orderOrJob.arm_length_mm) || Math.max(1500, projMm - 100);
            let stockArmLenMm = 2500;
            if (rawArmLen <= 1750) stockArmLenMm = 1500;
            else if (rawArmLen <= 2250) stockArmLenMm = 2000;
            else if (rawArmLen <= 2750) stockArmLenMm = 2500;
            else stockArmLenMm = 3000;
            const size2 = String(stockArmLenMm).slice(0, 2);

            const ledRaw = String(orderOrJob.led_summary || '').trim().toUpperCase();
            const isArmLed = !m.isTitanSeries && ledRaw.includes('ARM') && !/\(N\/A/i.test(ledRaw);
            const baseCode = m.isTitanSeries
                ? 'FA-PCH-A1'
                : (isArmLed ? 'FA-PCH-A3' : 'FA-PCH-A2');

            const ovColor = (orderOrJob.wd_overrides && typeof orderOrJob.wd_overrides === 'object')
                ? orderOrJob.wd_overrides.pcColor
                : undefined;
            const rawColor = String(ovColor !== undefined ? ovColor : (orderOrJob.frame_color || orderOrJob.color || 'White'));
            const cleanColor = rawColor
                .replace(/[ \t]*\(\s*[+\-]?\s*\$[\d,.]+[^)]*\)/gi, '')
                .replace(/[ \t]*\(\s*[+\-]\s*[\d.]+\s*%\s*\)/gi, '')
                .replace(/[ \t]*\(\s*Included\s*\)/gi, '')
                .replace(/[ \t]*[+\-]?\$\s*[\d,.]+(?:\s*\/\s*[a-zA-Z0-9²]+)?/g, '')
                .trim() || 'White';

            const isCustomOthers = /^others\b/i.test(cleanColor);
            let col2 = 'WH';
            let stockColour = 'WHITE';
            if (!isCustomOthers) {
                if (/\bblack\b|검은색|검정|블랙/i.test(cleanColor)) {
                    col2 = 'BL';
                    stockColour = 'BLACK';
                } else if (/\bcharcoal\b|차콜/i.test(cleanColor)) {
                    col2 = 'CH';
                    stockColour = 'CHARCOAL';
                } else if (/woodland\s*gr[ea]y|우드랜드/i.test(cleanColor)) {
                    col2 = 'WO';
                    stockColour = 'WOODLAND GREY';
                } else if (/\bwhite\b|흰색|백색/i.test(cleanColor) && !/off[\s-]*white|surfmist/i.test(cleanColor)) {
                    col2 = 'WH';
                    stockColour = 'WHITE';
                }
            }

            const sku = `${baseCode}-${size2}${col2}`;
            const partTitle = m.isTitanSeries
                ? 'TITAN ARM'
                : (isArmLed ? 'FAMILY ARM WITH LED' : 'FAMILY ARM');

            return {
                sku,
                baseCode,
                name: `${partTitle} (${stockArmLenMm}mm / ${stockColour})`,
                isArmLed,
                armLengthMm: stockArmLenMm,
                stockColour,
                pcColor: cleanColor,
                armsPerUnit,
                totalArms,
                requiredPairs,
                requiredQty: requiredPairs,
                unit: 'PAIR',
                is_folding_arm_part: true
            };
        },

        // FAA Bracket & Hardware Parts Allocation:
        // - 5-colour stocked (MF, WHITE, BLACK, CHARCOAL, WOODLAND GREY):
        //     FA-BKO-A13-KI{COL} (FRONT POLE BAR BRACKET)
        //     FA-BKO-A14-EA{COL} (ROLLER TUBE BRACKET)
        //     FA-BKO-A16-EA{COL} (TRAY BRACKET)
        //     FA-BKO-A17-EA{COL} (HOOD BRACKET)
        //     FA-PKO-A24-EA{COL} (END PLATE FOR HOOD; Millennium: FA-PKO-A25-EAMF)
        //     FA-BKO-A35-EA{COL} (WALL BRACKET; Millennium: FA-BCH-A36-KIMF)
        // - MF-only stocked:
        //     FA-BKO-A37-EAMF (TOP MOUNT BRACKET)
        //     FA-BKO-A38-EAMF (22D RAFTER BRACKET)
        //     FA-BKO-A39-EAMF (10D RAFTER BRACKET)
        //     FA-BKO-A40-EAMF (UNDER EAVE MOUNT BRACKET)
        //     FA-BKO-A41-EAMF (ROOF TILE MOUNT BRACKET)
        resolveFaaHardwarePartsAllocation(orderOrJob = {}) {
            if (!orderOrJob || typeof orderOrJob !== 'object') return [];
            const prod = String(orderOrJob.product_code || orderOrJob.product || 'FAA').trim().toUpperCase();
            const m = this._detectFamilySeriesModel(orderOrJob);
            if (prod !== 'FAA' && !m.isFamilySeries && !m.isMillennium && !m.isTitanSeries) return [];

            const widthMm = Math.max(100, Math.round(Number(orderOrJob.width_mm || orderOrJob.width) || 3560));
            const projMm = Math.max(100, Math.round(Number(orderOrJob.drop_mm || orderOrJob.drop || orderOrJob.projection_mm || orderOrJob.projection) || 2600));
            const productQty = Math.max(1, parseInt(orderOrJob.qty || orderOrJob.quantity || 1, 10) || 1);
            const tableArmCount = ((m.isFamilySeries || m.isTitanSeries) && typeof window !== 'undefined' && window.ERPFaaArmTable && typeof window.ERPFaaArmTable.lookup === 'function')
                ? window.ERPFaaArmTable.lookup(widthMm, projMm).armCount
                : null;
            const armCount = tableArmCount || (widthMm > 6000 ? 3 : 2);
            const stdBracketQty = Math.max(2, Math.ceil(widthMm / 1200));
            const basicTrayHoodQty = Math.max(2, Math.floor(widthMm / 1000));
            const flexTrayHoodQty = Math.max(2, Math.ceil(widthMm / 1500));
            const familyTrayHoodQty = widthMm <= 3600 ? 2 : (widthMm <= 4800 ? 4 : (widthMm <= 6000 ? 5 : 6));
            const millenniumDefaultWallQty = Math.max(2, Math.ceil(widthMm / 1500));
            const titanHoodQty = Math.max(2, Math.floor((Math.ceil(widthMm / 100) * 100 - 2000) / 1220) + 2);
            const titanDefaultWallQty = widthMm <= 2800 ? 2 : (Math.ceil(widthMm / 1500) + 1);

            const bMap = {};
            const selBrackets = Array.isArray(orderOrJob.selected_brackets) ? orderOrJob.selected_brackets : [];
            selBrackets.forEach(b => {
                if (!b) return;
                const bid = String(b.id || b.key || '').trim();
                const q = Math.max(0, parseInt(b.qty, 10) || 0);
                if (bid && q > 0) bMap[bid] = (bMap[bid] || 0) + q;
            });
            if (Object.keys(bMap).length === 0 && orderOrJob.brackets_summary) {
                String(orderOrJob.brackets_summary).split(',').forEach(token => {
                    const t = token.trim();
                    if (!t) return;
                    const qMatch = t.match(/[x×]\s*(\d+)\s*$/i);
                    const q = qMatch ? (parseInt(qMatch[1], 10) || 1) : 1;
                    const lower = t.toLowerCase();
                    if (lower.includes('millennium wall')) bMap.millennium_wall_bracket = (bMap.millennium_wall_bracket || 0) + q;
                    else if (lower.includes('wall mount bracket')) bMap.wall_mount_bracket = (bMap.wall_mount_bracket || 0) + q;
                });
            }

            const ovColor = (orderOrJob.wd_overrides && typeof orderOrJob.wd_overrides === 'object')
                ? orderOrJob.wd_overrides.pcColor
                : undefined;
            const rawColor = String(ovColor !== undefined ? ovColor : (orderOrJob.frame_color || orderOrJob.color || 'White'));
            const cleanColor = rawColor
                .replace(/[ \t]*\(\s*[+\-]?\s*\$[\d,.]+[^)]*\)/gi, '')
                .replace(/[ \t]*\(\s*[+\-]\s*[\d.]+\s*%\s*\)/gi, '')
                .replace(/[ \t]*\(\s*Included\s*\)/gi, '')
                .replace(/[ \t]*[+\-]?\$\s*[\d,.]+(?:\s*\/\s*[a-zA-Z0-9²]+)?/g, '')
                .trim() || 'White';

            const isCustomOthers = /^others\b/i.test(cleanColor);
            let col2 = 'MF';
            let stockColour = 'MF';
            if (!isCustomOthers) {
                if (/\bwhite\b|흰색|백색/i.test(cleanColor) && !/off[\s-]*white|surfmist/i.test(cleanColor)) {
                    col2 = 'WH'; stockColour = 'WHITE';
                } else if (/\bblack\b|검은색|검정|블랙/i.test(cleanColor)) {
                    col2 = 'BL'; stockColour = 'BLACK';
                } else if (/\bcharcoal\b|차콜/i.test(cleanColor)) {
                    col2 = 'CH'; stockColour = 'CHARCOAL';
                } else if (/woodland\s*gr[ea]y|우드랜드/i.test(cleanColor)) {
                    col2 = 'WO'; stockColour = 'WOODLAND GREY';
                }
            }

            const trayQty = m.isMillennium ? 1 : (m.isFamilyComplete ? familyTrayHoodQty : (m.isFamilyFlex ? flexTrayHoodQty : (m.isFamilyBasic ? basicTrayHoodQty : stdBracketQty)));
            const hasHood = m.isFamilyComplete
                ? /hood/i.test(String(orderOrJob.notes || '') + ' ' + String(orderOrJob.brackets_summary || ''))
                : !m.isMillennium;
            const isTitanOpenOrTrendy = m.isTitanOpen || m.isTitanTrendy;
            const hoodQty = isTitanOpenOrTrendy ? titanHoodQty : (m.isFamilyComplete ? familyTrayHoodQty : (m.isFamilyFlex ? flexTrayHoodQty : (m.isFamilyBasic ? basicTrayHoodQty : stdBracketQty)));
            const extraWallQty = (Number(bMap.wall_mount_bracket) || 0) + (Number(bMap.millennium_wall_bracket) || 0);
            const wallQty = (isTitanOpenOrTrendy ? titanDefaultWallQty : (m.isMillennium ? millenniumDefaultWallQty : stdBracketQty)) + extraWallQty;

            const list = [
                { sku: `FA-BKO-A13-KI${col2}`, name: 'FRONT POLE BAR BRACKET', unit: 'KIT', size: 'KIT', stockColour, requiredQty: Math.max(1, Math.ceil((armCount * productQty) / 2)) },
                { sku: `FA-BKO-A14-EA${col2}`, name: 'ROLLER TUBE BRACKET', unit: 'EA', size: 'EA', stockColour, requiredQty: 2 * productQty }
            ];
            if (!isTitanOpenOrTrendy) {
                list.push({ sku: `FA-BKO-A16-EA${col2}`, name: 'TRAY BRACKET', unit: 'EA', size: 'EA', stockColour, requiredQty: trayQty * productQty });
            }
            if (hasHood) {
                list.push({ sku: `FA-BKO-A17-EA${col2}`, name: 'HOOD BRACKET', unit: 'EA', size: 'EA', stockColour, requiredQty: hoodQty * productQty });
                if (!m.isTitanOpen) {
                    list.push({
                        sku: m.isMillennium ? 'FA-PKO-A25-EAMF' : `FA-PKO-A24-EA${col2}`,
                        name: 'END PLATE FOR HOOD',
                        unit: 'EA',
                        size: 'EA',
                        stockColour: m.isMillennium ? 'MF' : stockColour,
                        requiredQty: 2 * productQty
                    });
                }
            } else if (m.isMillennium) {
                list.push({ sku: 'FA-PKO-A25-EAMF', name: 'END PLATE FOR HOOD', unit: 'EA', size: 'EA', stockColour: 'MF', requiredQty: 2 * productQty });
            }
            list.push({
                sku: m.isMillennium ? 'FA-BCH-A36-KIMF' : `FA-BKO-A35-EA${col2}`,
                name: 'WALL BRACKET',
                unit: m.isMillennium ? 'KIT' : 'EA',
                size: m.isMillennium ? 'KIT' : 'EA',
                stockColour: m.isMillennium ? 'MF' : stockColour,
                requiredQty: wallQty * productQty
            });

            // MF-only special mounting brackets (deducted when selected on the order)
            if ((bMap.top_mounting_alu || 0) > 0) {
                list.push({ sku: 'FA-BKO-A37-EAMF', name: 'TOP MOUNT BRACKET', unit: 'EA', size: 'EA', stockColour: 'MF', requiredQty: bMap.top_mounting_alu * productQty });
            }
            if ((bMap.fascia_rafter_22 || 0) > 0) {
                list.push({ sku: 'FA-BKO-A38-EAMF', name: '22D RAFTER BRACKET', unit: 'EA', size: 'EA', stockColour: 'MF', requiredQty: bMap.fascia_rafter_22 * productQty });
            }
            if ((bMap.fascia_rafter_10 || 0) > 0) {
                list.push({ sku: 'FA-BKO-A39-EAMF', name: '10D RAFTER BRACKET', unit: 'EA', size: 'EA', stockColour: 'MF', requiredQty: bMap.fascia_rafter_10 * productQty });
            }
            if ((bMap.under_eave_rafter || 0) > 0) {
                list.push({ sku: 'FA-BKO-A40-EAMF', name: 'UNDER EAVE MOUNT BRACKET', unit: 'EA', size: 'EA', stockColour: 'MF', requiredQty: bMap.under_eave_rafter * productQty });
            }
            if ((bMap.roof_tile_rafter || 0) > 0) {
                list.push({ sku: 'FA-BKO-A41-EAMF', name: 'ROOF TILE MOUNT BRACKET', unit: 'EA', size: 'EA', stockColour: 'MF', requiredQty: bMap.roof_tile_rafter * productQty });
            }

            // Apply Settings #8 live Work Direction Mapping overrides (code, auto_deduct toggle & paired set codes)
            if (typeof window !== 'undefined' && window.ERPWdMapping && typeof window.ERPWdMapping.findRule === 'function') {
                const aggregated = new Map();
                const addAgg = (sku, name, unit, size, colour, reqQty) => {
                    const cleanSku = String(sku || '').trim().toUpperCase();
                    const q = Math.max(0, Math.round(Number(reqQty) || 0));
                    if (!cleanSku || q <= 0) return;
                    const prev = aggregated.get(cleanSku);
                    if (prev) prev.requiredQty += q;
                    else aggregated.set(cleanSku, { sku: cleanSku, name, unit, size, stockColour: colour, requiredQty: q });
                };
                list.forEach(item => {
                    const variantKey = (m.isMillennium && (item.name === 'WALL BRACKET' || item.name === 'END PLATE FOR HOOD'))
                        ? `${item.name} (MILLENNIUM)`
                        : item.name;
                    const rule = window.ERPWdMapping.findRule('FAA', 'PART', variantKey)
                        || window.ERPWdMapping.findRule('FAA', 'PART', item.name);
                    if (rule) {
                        if (!rule.auto_deduct) return;
                        const resolvedSku = rule.code
                            ? window.ERPWdMapping.resolveRuleCode(rule, { col2 })
                            : item.sku;
                        const dispName = rule.display_name || item.name;
                        addAgg(resolvedSku, dispName, item.unit, item.size, item.stockColour, item.requiredQty);
                        (rule.paired_codes || []).forEach(pCode => {
                            addAgg(pCode, `${dispName} SET PART (Paired)`, 'EA', 'EA', item.stockColour, item.requiredQty);
                        });
                    } else {
                        addAgg(item.sku, item.name, item.unit, item.size, item.stockColour, item.requiredQty);
                    }
                });
                return Array.from(aggregated.values());
            }

            return list;
        },

        // OZTECH Core Parts & Paired-Set Auto-Deduction Allocation (Live-driven by Settings #8 ERPWdMapping)
        resolveOztechHardwarePartsAllocation(orderOrJob = {}) {
            if (!orderOrJob || typeof orderOrJob !== 'object') return [];
            const prod = String(orderOrJob.product_code || orderOrJob.product || '').trim().toUpperCase();
            const rawModel = String(orderOrJob.product_model || orderOrJob.rawModel || '').trim();
            const isOztech = prod === 'OZTECH' || /\boztech\b/i.test(rawModel);
            if (!isOztech) return [];

            const productQty = Math.max(1, parseInt(orderOrJob.qty || orderOrJob.quantity || 1, 10) || 1);
            const widthMm = Math.max(1000, Math.round(Number(orderOrJob.width_mm || orderOrJob.width) || 4800));
            const projMm = Math.max(1000, Math.round(Number(orderOrJob.drop_mm || orderOrJob.drop || orderOrJob.projection_mm || orderOrJob.projection) || 3500));
            const ov = (orderOrJob.wd_overrides && typeof orderOrJob.wd_overrides === 'object') ? orderOrJob.wd_overrides : {};
            const wdMap = (typeof window !== 'undefined' && window.ERPWdMapping) ? window.ERPWdMapping : null;

            const aggregated = new Map();
            const pushAgg = (sku, name, qtyVal, fallbackColour = 'PA') => {
                const cleanSku = String(sku || '').trim().toUpperCase();
                const totalQ = Math.max(0, Math.round((Number(qtyVal) || 0) * productQty));
                if (!cleanSku || totalQ <= 0) return;
                const colour = cleanSku.endsWith('MF') ? 'MF' : fallbackColour;
                const prev = aggregated.get(cleanSku);
                if (prev) {
                    prev.requiredQty += totalQ;
                } else {
                    aggregated.set(cleanSku, {
                        sku: cleanSku,
                        name,
                        unit: 'EA',
                        size: 'EA',
                        stockColour: colour,
                        requiredQty: totalQ,
                        product_lines: ['OZTECH']
                    });
                }
            };

            if (typeof window !== 'undefined' && window.ERPWorkDirection && typeof window.ERPWorkDirection.computeOztechTeraSpec === 'function') {
                const ot = window.ERPWorkDirection.computeOztechTeraSpec({
                    widthMm,
                    projMm,
                    rawModel: rawModel || 'OZTECH TERA',
                    orderModule: orderOrJob.oztech_module || '',
                    orderModuleSizeMode: orderOrJob.oztech_module_size_mode || '',
                    orderModuleWidths: Array.isArray(orderOrJob.oztech_module_widths) ? orderOrJob.oztech_module_widths : [],
                    backHeightMm: orderOrJob.back_height_mm || 0,
                    frontHeightMm: orderOrJob.front_height_mm || orderOrJob.height_mm || 0,
                    overhangLeftMm: orderOrJob.overhang_left_mm || 0,
                    overhangRightMm: orderOrJob.overhang_right_mm || 0,
                    excludedPostQty: orderOrJob.excluded_post_qty || 0,
                    ledRaw: String(orderOrJob.led_summary || '').toUpperCase(),
                    sensorsRaw: String(orderOrJob.sensors_summary || ''),
                    rawFrameColor: orderOrJob.frame_color || '',
                    pcColor: ov.pcColor || orderOrJob.frame_color || '',
                    pcApplied: ov.pcApplied || 'YES',
                    opSide: orderOrJob.control_side || 'LEFT',
                    motorBrand: orderOrJob.motor_type || 'SOMFY',
                    ov
                });
                const allAcc = [...(ot?.partLeft || []), ...(ot?.partRight || [])];
                allAcc.forEach(acc => {
                    if (!acc || !acc.code) return;
                    const qNum = Number(acc.numQty ?? acc.qty) || 0;
                    if (qNum <= 0) return;
                    const rule = wdMap
                        ? ((acc.wdMapId && wdMap.getById(acc.wdMapId)) || wdMap.findRule('OZTECH', 'PART', acc.wdMapKey || acc.name))
                        : null;
                    if (rule && !rule.auto_deduct) return;
                    pushAgg(acc.code, acc.name, qNum, 'PA');
                    const paired = (rule && Array.isArray(rule.paired_codes))
                        ? rule.paired_codes
                        : (Array.isArray(acc.pairedCodes) ? acc.pairedCodes : []);
                    paired.forEach(pCode => {
                        pushAgg(pCode, `${acc.name} SET PART (Paired)`, qNum, 'PA');
                    });
                });
                // Also include any OZTECH Profiles explicitly marked auto_deduct: true in Settings #8
                if (wdMap) {
                    const allProf = [...(ot?.profileLeft || []), ...(ot?.profileRight || [])];
                    allProf.forEach(prof => {
                        if (!prof || !prof.code) return;
                        const qNum = Number(prof.numQty ?? prof.qty) || 0;
                        if (qNum <= 0) return;
                        const rule = (prof.wdMapId && wdMap.getById(prof.wdMapId)) || wdMap.findRule('OZTECH', 'PROFILE', prof.wdMapKey || prof.name);
                        if (!rule || !rule.auto_deduct) return;
                        pushAgg(prof.code, prof.name, qNum, 'MF');
                        (rule.paired_codes || []).forEach(pCode => {
                            pushAgg(pCode, `${prof.name} SET PART (Paired)`, qNum, 'MF');
                        });
                    });
                }
                return Array.from(aggregated.values());
            }

            // Pure-JS fallback when ERPWorkDirection is not loaded (e.g. Inventory BOM Simulator)
            const rawMod = String(ov.otModule || orderOrJob.oztech_module || rawModel || '').toUpperCase();
            let moduleCount = widthMm <= 5000 ? 1 : (widthMm <= 9000 ? 2 : 3);
            if (/TRIPLE|\b3\b/.test(rawMod)) moduleCount = 3;
            else if (/DOUBLE|\b2\b/.test(rawMod)) moduleCount = 2;
            else if (/SINGLE|\b1\b/.test(rawMod)) moduleCount = 1;

            const isIzi = /izi/i.test(rawModel) && !/slope/i.test(rawModel);
            const isHarbour = /harbour/i.test(rawModel);
            const addMid = String(ov.otAddMiddleBar || 'NO').toUpperCase() === 'YES' ? 1 : 0;
            const backFlapRemove = String(ov.otBackFlapRemove || 'NO').toUpperCase() === 'YES';
            const midBarCount = isHarbour
                ? Math.max(3, (Math.ceil(projMm / 470) % 2 === 0 ? Math.ceil(projMm / 470) + 1 : Math.ceil(projMm / 470)))
                : Math.max(1, Math.floor(projMm / 500) - 1 + addMid);
            const ledUp = String(ov.otLedType || orderOrJob.led_summary || '').toUpperCase();
            const isMaxiMid = ledUp.includes('MAXI') && !/\(N\/A/i.test(ledUp);
            const isUniMid = ledUp.includes('UNI') && !/\(N\/A/i.test(ledUp);
            const hasMidLed = isMaxiMid || isUniMid;
            const ledLines = isMaxiMid
                ? (midBarCount >= 23 ? 8 : (midBarCount >= 19 ? 7 : Math.max(1, Math.ceil(midBarCount / 3))))
                : (isUniMid ? Math.max(1, Math.trunc((midBarCount + 1.1) / 2)) : 0);
            const nonLedMidBarQty = hasMidLed ? Math.max(0, midBarCount - ledLines) : midBarCount;

            const fallbackSpecs = [
                { id: 'oz_part_slider_small', defSku: 'OZ-PCH-H42-EAPA', defName: 'SLIDER SMALL', qty: (isIzi || !backFlapRemove) ? ((moduleCount + 1) * (midBarCount + 2) - moduleCount - 1) : ((moduleCount + 1) * (midBarCount + 2) - moduleCount - 1 - (moduleCount + 1)), defPaired: [] },
                { id: 'oz_part_slider_big', defSku: 'OZ-PCH-H43-EAPA', defName: 'SLIDER BIG', qty: moduleCount + 1, defPaired: [] },
                { id: 'oz_part_slider_lock', defSku: 'OZ-PCH-H44-EAMF', defName: 'SLIDER LOCKING KIT', qty: (isIzi || !backFlapRemove) ? (moduleCount + 1) : 0, defPaired: [] },
                { id: 'oz_part_slider_fix', defSku: 'OZ-PCH-H74-EAPA', defName: 'SLIDER FIXING PLATE', qty: moduleCount + 1, defPaired: [] },
                { id: 'oz_part_led_mid_plug', defSku: 'OZ-PCH-H45-EAPA', defName: 'LED MIDDLE END PLUG', qty: hasMidLed ? (ledLines * 2) : 0, defPaired: ['OZ-PCH-H47-EAPA'] },
                { id: 'oz_part_std_mid_plug', defSku: 'OZ-PCH-H46-EAPA', defName: 'NORMAL MIDDLE END PLUG', qty: hasMidLed ? (nonLedMidBarQty * 2) : (2 * midBarCount), defPaired: ['OZ-PCH-H47-EAPA'] },
                { id: 'oz_part_puller_plug', defSku: 'OZ-PCH-H48-EAPA', defName: 'PULLER BAR END PLUG', qty: 4, defPaired: ['OZ-PCH-H49-EAPA'] }
            ];

            fallbackSpecs.forEach(sp => {
                if (sp.qty <= 0) return;
                const rule = wdMap ? (wdMap.getById(sp.id) || wdMap.findRule('OZTECH', 'PART', sp.defName)) : null;
                if (rule && !rule.auto_deduct) return;
                const sku = rule ? rule.code : sp.defSku;
                const name = rule ? (rule.display_name || sp.defName) : sp.defName;
                const paired = rule ? (rule.paired_codes || []) : sp.defPaired;
                if (sku) pushAgg(sku, name, sp.qty, 'PA');
                paired.forEach(pCode => pushAgg(pCode, `${name} SET PART (Paired)`, sp.qty, 'PA'));
            });

            return Array.from(aggregated.values());
        },

        calculateBomRequirements(orderOrJob = {}) {
            const prod = orderOrJob.product_code || 'FAA';
            const widthM = Math.max(0.5, (Number(orderOrJob.width_mm) || 3500) / 1000);
            const dropM = Math.max(0.5, (Number(orderOrJob.drop_mm) || 2500) / 1000);
            const qty = Math.max(1, parseInt(orderOrJob.qty || 1, 10));
            const areaSqm = widthM * dropM;
            const perimeterM = 2 * (widthM + dropM);
            const louvreBladesM = Math.ceil((dropM * 1000) / 190) * widthM;

            const recipes = (this.getSettings().bomRecipes || INITIAL_SETTINGS.bomRecipes);
            const recipeList = recipes[prod] || recipes.FAA || [];
            const results = [];

            // FAMILY SERIES (Family / Family-Basic / Family-Flex / Family-Kompakt), MILLENNIUM & MAXI LED Profiles:
            // - Square Bar: FA-PKO-A105 (All 4 Family models)
            // - Front Bar: FA-PKO-A1 (Family / Family-Basic / Family-Flex) | FA-PMA-A6 (Kompakt keeps existing code)
            // - Hood: FA-PKO-A2 (All 4 Family models)
            // - Tray: FA-PKO-A3 (All 4 Family models)
            // - Bottom: FA-PMA-A9 (Kompakt only)
            // - Millennium (5.8M MF only): Front (FA-PKO-A10-5.8MF), Tray (FA-PKO-A11-5.8MF), Bottom (FA-PKO-A12-5.8MF), Hood (FA-PKO-A13-5.8MF)
            // - MAXI LED Bar (8M MF only): FA-PKO-A17-8MF
            const trackedProfiles = [
                { alloc: this.resolveKompaktSquareBarAllocation(orderOrJob), labelPrefix: 'SQUARE BAR' },
                { alloc: this.resolveKompaktFrontProfileAllocation(orderOrJob), labelPrefix: 'KOMPAKT FRONT' },
                { alloc: this.resolveFamilyFrontProfileAllocation(orderOrJob), labelPrefix: 'FAMILY FRONT' },
                { alloc: this.resolveKompaktHoodProfileAllocation(orderOrJob), labelPrefix: 'HOOD PROFILE' },
                { alloc: this.resolveKompaktBottomProfileAllocation(orderOrJob), labelPrefix: 'KOMPAKT BOTTOM' },
                { alloc: this.resolveKompaktTrayProfileAllocation(orderOrJob), labelPrefix: 'TRAY PROFILE' },
                { alloc: this.resolveMillenniumFrontProfileAllocation(orderOrJob), labelPrefix: 'MILLENNIUM FRONT' },
                { alloc: this.resolveMillenniumTrayProfileAllocation(orderOrJob), labelPrefix: 'MILLENNIUM TRAY' },
                { alloc: this.resolveMillenniumBottomProfileAllocation(orderOrJob), labelPrefix: 'MILLENNIUM BOTTOM' },
                { alloc: this.resolveMillenniumHoodProfileAllocation(orderOrJob), labelPrefix: 'MILLENNIUM HOOD' },
                { alloc: this.resolveMaxiLedBarAllocation(orderOrJob), labelPrefix: 'LED BAR' }
            ];
            trackedProfiles.forEach(({ alloc, labelPrefix }) => {
                if (!alloc) return;
                const invMatch = (this.inventory || []).find(i => String(i.sku || '').trim().toUpperCase() === alloc.sku.toUpperCase());
                const availQty = invMatch ? Number(invMatch.stock_qty) : alloc.defaultStockQty;
                results.push({
                    sku: alloc.sku,
                    name: invMatch ? invMatch.name : `${labelPrefix} (${alloc.stockLabel})`,
                    category: 'Extrusions / Aluminium Profiles',
                    unit: 'EA',
                    required_qty: alloc.requiredQty,
                    available_qty: availQty,
                    sufficient: availQty >= alloc.requiredQty,
                    is_kompakt_profile: true,
                    profile_label: labelPrefix,
                    default_stock_qty: alloc.defaultStockQty,
                    length_mm: String(alloc.stockLengthMm),
                    colour: alloc.stockColour,
                    cut_length_mm: alloc.cutLengthMm,
                    remain_mm: alloc.remainMm,
                    offcut_display: alloc.offcutDisplay
                });
            });

            // Folding Arm Part allocation (FA-PCH-A1 Titan / FA-PCH-A2 Family / FA-PCH-A3 LED ARM) — managed & deducted in PAIRs
            const foldingArmAlloc = this.resolveFoldingArmAllocation(orderOrJob);
            if (foldingArmAlloc) {
                const invArm = (this.inventory || []).find(i => String(i.sku || '').trim().toUpperCase() === foldingArmAlloc.sku.toUpperCase());
                const availPairs = invArm ? Number(invArm.stock_qty) : 0;
                results.push({
                    sku: foldingArmAlloc.sku,
                    name: invArm ? invArm.name : foldingArmAlloc.name,
                    category: 'Hardware & Brackets',
                    unit: 'PAIR',
                    required_qty: foldingArmAlloc.requiredPairs,
                    available_qty: availPairs,
                    sufficient: availPairs >= foldingArmAlloc.requiredPairs,
                    is_folding_arm_part: true,
                    arm_count: foldingArmAlloc.totalArms,
                    arm_length_mm: foldingArmAlloc.armLengthMm,
                    colour: foldingArmAlloc.stockColour
                });
            }

            // FAA Bracket & Hardware Parts allocation (5-colour stocked parts + MF-only special brackets)
            const hwParts = this.resolveFaaHardwarePartsAllocation(orderOrJob);
            hwParts.forEach(hp => {
                const invHp = (this.inventory || []).find(i => String(i.sku || '').trim().toUpperCase() === hp.sku.toUpperCase());
                const availQty = invHp ? Number(invHp.stock_qty) : 0;
                results.push({
                    sku: hp.sku,
                    name: invHp ? invHp.name : hp.name,
                    category: 'Hardware & Brackets',
                    unit: hp.unit || 'EA',
                    required_qty: hp.requiredQty,
                    available_qty: availQty,
                    sufficient: availQty >= hp.requiredQty,
                    is_hardware_part: true,
                    colour: hp.stockColour,
                    size: hp.size || hp.unit || 'EA',
                    product_lines: hp.product_lines || ['FAA']
                });
            });

            // OZTECH Hardware Parts & Paired-Set allocation (Sliders, Middle End Plugs + H47, Puller End Plug + H49)
            const ozParts = this.resolveOztechHardwarePartsAllocation(orderOrJob);
            ozParts.forEach(op => {
                const invOp = (this.inventory || []).find(i => String(i.sku || '').trim().toUpperCase() === op.sku.toUpperCase());
                const availQty = invOp ? Number(invOp.stock_qty) : 0;
                results.push({
                    sku: op.sku,
                    name: invOp ? invOp.name : op.name,
                    category: 'Hardware & Brackets',
                    unit: op.unit || 'EA',
                    required_qty: op.requiredQty,
                    available_qty: availQty,
                    sufficient: availQty >= op.requiredQty,
                    is_hardware_part: true,
                    colour: op.stockColour,
                    size: op.size || op.unit || 'EA',
                    product_lines: op.product_lines || ['OZTECH']
                });
            });

            recipeList.forEach(rule => {
                let baseMeasure = 1;
                if (rule.formula === 'width_m') baseMeasure = widthM;
                else if (rule.formula === 'drop_m_x2') baseMeasure = dropM * 2;
                else if (rule.formula === 'area_sqm') baseMeasure = areaSqm;
                else if (rule.formula === 'perimeter_m') baseMeasure = perimeterM;
                else if (rule.formula === 'louvre_blades_m') baseMeasure = louvreBladesM;
                else baseMeasure = 1;

                const requiredQty = Number((baseMeasure * (Number(rule.multiplier) || 1) * qty).toFixed(2));
                const invItem = this.inventory.find(i => i.sku === rule.sku);
                results.push({
                    sku: rule.sku,
                    name: invItem ? invItem.name : rule.label,
                    category: invItem ? invItem.category : 'BOM Part',
                    unit: invItem ? invItem.unit : 'ea',
                    required_qty: requiredQty,
                    available_qty: invItem ? Number(invItem.stock_qty) : 0,
                    sufficient: invItem ? Number(invItem.stock_qty) >= requiredQty : true
                });
            });

            // Also include the selected Motor SKU if motorized
            const motorName = String(orderOrJob.motor_type || '');
            const motors = this.getSettings().motors || INITIAL_SETTINGS.motors;
            const matchedMotor = motors.find(m =>
                m.code === motorName ||
                m.name.toLowerCase() === motorName.toLowerCase() ||
                (motorName && m.name.toLowerCase().includes(motorName.toLowerCase().split(' ')[0]))
            );
            if (matchedMotor && matchedMotor.sku) {
                const invMotor = this.inventory.find(i => i.sku === matchedMotor.sku);
                results.push({
                    sku: matchedMotor.sku,
                    name: invMotor ? invMotor.name : matchedMotor.name,
                    category: 'Motors & Electronics',
                    unit: 'ea',
                    required_qty: qty,
                    available_qty: invMotor ? Number(invMotor.stock_qty) : 0,
                    sufficient: invMotor ? Number(invMotor.stock_qty) >= qty : true
                });
            }

            return results;
        },

        // ============================================================
        // 5. Orders Management (Internal + Online Customer Portal)
        // ============================================================
        getOrders(filter = {}) {
            if (!filter || Object.keys(filter).length === 0) return this.orders;
            return this.orders.filter(ord => {
                if (filter.source && ord.source !== filter.source) return false;
                if (filter.portal_status && ord.portal_status !== filter.portal_status) return false;
                if (filter.customer_card_id && ord.customer_card_id !== filter.customer_card_id) return false;
                if (filter.product_code && ord.product_code !== filter.product_code) return false;
                if (filter.payment_status && ord.payment_status !== filter.payment_status) return false;
                return true;
            });
        },

        generateNextOrderNo(reserveNow = true) {
            const yearYY = String(new Date().getFullYear()).slice(-2); // e.g. '26'
            const prefix = `S${yearYY}`;
            const seqStorageKey = `gsworld_erp_sales_seq_${yearYY}`;

            // Find max sequence across all existing orders for this year
            let maxOrderSeq = 0;
            const existingCodes = new Set();
            (this.orders || []).forEach(o => {
                const code = String(o.order_no || o.sales_no || '').trim().toUpperCase();
                if (code) existingCodes.add(code);
                if (code.startsWith(prefix)) {
                    const numPart = parseInt(code.slice(prefix.length).replace(/\D/g, ''), 10);
                    if (!isNaN(numPart) && numPart > maxOrderSeq) {
                        maxOrderSeq = numPart;
                    }
                }
            });

            const savedSeq = parseInt(localStorage.getItem(seqStorageKey) || '0', 10) || 0;
            let nextSeq = Math.max(maxOrderSeq, savedSeq) + 1;
            let candidate = `${prefix}${String(nextSeq).padStart(6, '0')}`;

            while (existingCodes.has(candidate)) {
                nextSeq += 1;
                candidate = `${prefix}${String(nextSeq).padStart(6, '0')}`;
            }

            if (reserveNow) {
                localStorage.setItem(seqStorageKey, String(nextSeq));
            }
            return candidate;
        },

        peekNextOrderNo() {
            return this.generateNextOrderNo(false);
        },

        addOrder(orderInput = {}) {
            const contact = this.getContactByCardId(orderInput.customer_card_id);
            const pricing = this.calculateOrderPrice({
                product_code: orderInput.product_code,
                width_mm: orderInput.width_mm,
                drop_mm: orderInput.drop_mm,
                motor_type: orderInput.motor_type,
                frame_color: orderInput.frame_color,
                qty: orderInput.qty,
                customer_card_id: orderInput.customer_card_id,
                discount_percent: orderInput.discount_percent
            });

            const isPortal = orderInput.source === 'Portal';
            const portalStatus = orderInput.portal_status || (isPortal ? 'Pending Approval' : 'Approved');
            const existingOrderNos = new Set((this.orders || []).map(o => String(o.order_no || '').trim().toUpperCase()));
            let requestedNo = String(orderInput.order_no || orderInput.sales_no || '').trim().toUpperCase();
            let orderNo = (requestedNo && !existingOrderNos.has(requestedNo))
                ? requestedNo
                : this.generateNextOrderNo(true);

            // Sync high-water sequence if a valid S{YY}xxxxxx was passed
            const yearYY = String(new Date().getFullYear()).slice(-2);
            if (orderNo.startsWith(`S${yearYY}`)) {
                const seqNum = parseInt(orderNo.slice(3).replace(/\D/g, ''), 10);
                const seqKey = `gsworld_erp_sales_seq_${yearYY}`;
                const prevMax = parseInt(localStorage.getItem(seqKey) || '0', 10) || 0;
                if (!isNaN(seqNum) && seqNum > prevMax) {
                    localStorage.setItem(seqKey, String(seqNum));
                }
            }

            const newOrder = {
                id: orderInput.id || ('ord-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6)),
                order_no: orderNo,
                sales_no: orderNo,
                doc_type: orderInput.doc_type || 'QUOTE',
                address_type: orderInput.address_type || (contact ? (contact.address_type || 'Office') : 'Office'),
                ship_to: orderInput.ship_to || '',
                order_date: orderInput.order_date || '',
                customer_email: orderInput.customer_email || (contact ? (contact.email || '') : ''),
                order_by: orderInput.order_by || (contact ? (contact.contact_name || '') : ''),
                invoice_date: orderInput.invoice_date || '',
                source: isPortal ? 'Portal' : 'Internal',
                portal_status: portalStatus,
                customer_card_id: orderInput.customer_card_id || (contact ? contact.card_id : ''),
                customer_name: orderInput.customer_name || (contact ? contact.name : 'Customer'),
                order_kind: orderInput.order_kind || 'full_set',
                product_code: pricing.product_code,
                product_model: orderInput.product_model || '',
                matched_tier: orderInput.matched_tier || '',
                width_mm: Number(orderInput.width_mm) || 3500,
                drop_mm: Number(orderInput.drop_mm) || 2500,
                front_height_mm: orderInput.front_height_mm ?? null,
                back_height_mm: orderInput.back_height_mm ?? null,
                height_mm: orderInput.height_mm ?? null,
                height_summary: orderInput.height_summary || '',
                oztech_module: orderInput.oztech_module || '',
                oztech_module_size_mode: orderInput.oztech_module_size_mode || '',
                oztech_module_widths: Array.isArray(orderInput.oztech_module_widths) ? [...orderInput.oztech_module_widths] : [],
                oztech_module_widths_summary: orderInput.oztech_module_widths_summary || '',
                excluded_post_qty: Number(orderInput.excluded_post_qty ?? 0) || 0,
                overhang_left_mm: orderInput.overhang_left_mm ?? 0,
                overhang_right_mm: orderInput.overhang_right_mm ?? 0,
                overhang_summary: orderInput.overhang_summary || '',
                arm_length_mm: orderInput.arm_length_mm ?? null,
                arm_length_summary: orderInput.arm_length_summary || '',
                valance_enabled: Boolean(orderInput.valance_enabled),
                valance_type: orderInput.valance_type || 'No Valance',
                valance_length_mm: orderInput.valance_length_mm || '',
                valance_summary: orderInput.valance_summary || '',
                dispatch_type: orderInput.dispatch_type || '',
                frame_color: orderInput.frame_color || 'Dulux Monument Matt',
                fabric_spec: orderInput.fabric_spec || this.getProductSpec(pricing.product_code).default_fabric,
                motor_type: orderInput.motor_type || this.getProductSpec(pricing.product_code).default_motor,
                control_side: orderInput.control_side || 'Right',
                bracket_type: orderInput.bracket_type || 'Wall Face Mount (Standard)',
                selected_brackets: Array.isArray(orderInput.selected_brackets) ? orderInput.selected_brackets : [],
                brackets_summary: orderInput.brackets_summary || '',
                sensors_summary: orderInput.sensors_summary || '',
                led_summary: orderInput.led_summary || '',
                items: Array.isArray(orderInput.items) ? orderInput.items : undefined,
                qty: orderInput.qty !== undefined ? Number(orderInput.qty) : pricing.qty,
                unit_price: orderInput.unit_price !== undefined ? Number(orderInput.unit_price) : pricing.unit_price,
                discount_percent: orderInput.discount_percent !== undefined ? Number(orderInput.discount_percent) : pricing.discount_percent,
                discounted_unit_price: pricing.discounted_unit_price,
                subtotal: orderInput.subtotal !== undefined ? Number(orderInput.subtotal) : pricing.subtotal,
                gst: orderInput.gst !== undefined ? Number(orderInput.gst) : pricing.gst,
                total_amount: orderInput.total_amount !== undefined ? Number(orderInput.total_amount) : pricing.total_amount,
                payment_status: orderInput.payment_status || 'Unpaid',
                paid_amount: Number(orderInput.paid_amount) || 0,
                production_stage: orderInput.production_stage || 'Pending',
                job_no: orderInput.job_no || '',
                po_reference: orderInput.po_reference || '',
                notes: orderInput.notes || '',
                created_by: orderInput.created_by || (this.currentUser ? this.currentUser.login_id : 'jun'),
                created_at: orderInput.created_at || new Date().toISOString()
            };

            this.orders.unshift(newOrder);
            writeJson(STORAGE_KEYS.ORDERS, this.orders, STORAGE_KEYS.ORDERS_ALIAS);

            // If order is already Approved and unpaid balance exists, add to Customer's A/R Balance
            if (newOrder.portal_status === 'Approved' && newOrder.customer_card_id) {
                const unpaid = Math.max(0, newOrder.total_amount - newOrder.paid_amount);
                if (unpaid > 0) {
                    this.updateCustomerArBalance(
                        newOrder.customer_card_id,
                        unpaid,
                        `Order ${newOrder.order_no} (${newOrder.product_code}) registered: +$${unpaid.toFixed(2)} A/R`,
                        true
                    );
                }
            }

            this.saveAll({ source: 'order-created', order: newOrder });
            return newOrder;
        },

        saveOrder(orderData, editId) {
            if (editId) {
                return this.updateOrder(editId, orderData);
            }
            return this.addOrder(orderData);
        },

        _cleanSpecDisplay(val) {
            return String(val ?? '')
                .replace(/[ \t]*\(\s*[+\-]?\s*\$[\d,.]+[^)]*\)/gi, '')
                .replace(/[ \t]*\(\s*[+\-]\s*[\d.]+\s*%\s*\)/gi, '')
                .replace(/[ \t]*\(\s*Included\s*\)/gi, '')
                .replace(/[ \t]*[+\-]?\$\s*[\d,.]+(?:\s*\/\s*[a-zA-Z0-9²]+)?/g, '')
                .replace(/\s{2,}/g, ' ')
                .trim();
        },

        _extractJobRevisions(job) {
            if (!job) return [];
            if (Array.isArray(job.revision_history) && job.revision_history.length > 0) {
                return job.revision_history;
            }
            const hist = Array.isArray(job.stage_history) ? job.stage_history : [];
            return hist
                .filter(h => h && h.type === 'REVISION')
                .map((h, i) => ({
                    rev_no: h.rev_no || (i + 1),
                    revised_at: h.timestamp || h.time || '',
                    revised_by: h.worker || h.by || 'Sales Staff',
                    changes: Array.isArray(h.changes) ? h.changes : (h.note ? [h.note] : []),
                    bom_restocked: Array.isArray(h.bom_restocked) ? h.bom_restocked : [],
                    bom_deducted: Array.isArray(h.bom_deducted) ? h.bom_deducted : []
                }));
        },

        syncIssuedJobsForOrder(updatedOrd) {
            if (!updatedOrd || !Array.isArray(this.jobs) || this.jobs.length === 0) return [];

            const ordId = updatedOrd.id || '';
            const ordNo = String(updatedOrd.order_no || updatedOrd.sales_no || '').trim();
            const itemJobNos = new Set();
            if (updatedOrd.job_no) {
                String(updatedOrd.job_no).split(',').map(s => s.trim()).filter(Boolean).forEach(jn => itemJobNos.add(jn));
            }
            if (Array.isArray(updatedOrd.items)) {
                updatedOrd.items.forEach(it => {
                    if (it && it.job_no) itemJobNos.add(String(it.job_no).trim());
                });
            }

            const linkedJobs = this.jobs.filter(j => {
                if (!j) return false;
                const cleanBaseNo = String(j.order_no || '').replace(/-#\d+$/i, '').trim();
                const jSalesNo = String(j.sales_no || '').trim();
                return (ordId && j.order_id === ordId)
                    || (ordNo && (cleanBaseNo === ordNo || jSalesNo === ordNo))
                    || (j.job_no && itemJobNos.has(String(j.job_no).trim()));
            });

            if (linkedJobs.length === 0) return [];

            const actorName = this.currentUser
                ? String(this.currentUser.name || this.currentUser.login_id || 'Sales Staff').replace(/\s*\([가-힣\s]+\)/g, '').trim()
                : 'Sales Staff';
            const nowStr = new Date().toLocaleString('en-AU');
            const updatedJobs = [];

            linkedJobs.forEach(job => {
                const hasItems = Array.isArray(updatedOrd.items) && updatedOrd.items.length > 0;
                let matchedItem = null;
                if (hasItems) {
                    matchedItem = updatedOrd.items.find(it => it && it.job_no && it.job_no === job.job_no)
                        || updatedOrd.items[Number(job.item_index) || 0]
                        || updatedOrd.items[0];
                }
                const spec = matchedItem || updatedOrd;

                const nextCustomerName = updatedOrd.customer_name || job.customer_name || '';
                const nextPoRef = String(updatedOrd.po_reference ?? spec.po_reference ?? '').trim();
                const nextProdCode = spec.product_code || updatedOrd.product_code || job.product_code || 'FAA';
                const nextProdModel = String(spec.product_model || updatedOrd.product_model || job.product_model || '').replace(/\s*\(\+\d+\s*more\)/i, '').trim();
                const nextWidth = Number(spec.width_mm ?? updatedOrd.width_mm ?? job.width_mm) || 3500;
                const nextDrop = Number(spec.drop_mm ?? updatedOrd.drop_mm ?? job.drop_mm) || 2500;
                const nextQty = Math.max(1, parseInt(spec.qty ?? updatedOrd.qty ?? job.qty ?? 1, 10) || 1);
                const nextColor = spec.frame_color ?? updatedOrd.frame_color ?? job.frame_color ?? '';
                const nextFabric = spec.fabric_spec ?? updatedOrd.fabric_spec ?? job.fabric_spec ?? '';
                const nextMotor = spec.motor_type ?? updatedOrd.motor_type ?? job.motor_type ?? '';
                const nextSide = spec.control_side ?? updatedOrd.control_side ?? job.control_side ?? 'Right';
                const nextLed = spec.led_summary ?? updatedOrd.led_summary ?? '';
                const nextValanceEnabled = Boolean(spec.valance_enabled ?? updatedOrd.valance_enabled);
                const nextValanceType = spec.valance_type ?? updatedOrd.valance_type ?? 'No Valance';
                const nextValanceLen = spec.valance_length_mm ?? updatedOrd.valance_length_mm ?? '';
                const nextValanceSum = spec.valance_summary ?? updatedOrd.valance_summary ?? '';
                const nextBracketsArr = Array.isArray(spec.selected_brackets)
                    ? spec.selected_brackets
                    : (Array.isArray(updatedOrd.selected_brackets) ? updatedOrd.selected_brackets : []);
                const nextBracketsSum = spec.brackets_summary ?? updatedOrd.brackets_summary ?? '';
                const nextSensorsSum = spec.sensors_summary ?? updatedOrd.sensors_summary ?? '';
                const nextDispatch = updatedOrd.dispatch_type || spec.dispatch_type || job.dispatch_type || '';
                const nextExcludedPostQty = Number(spec.excluded_post_qty ?? updatedOrd.excluded_post_qty ?? 0) || 0;
                const nextNotes = spec.notes ?? updatedOrd.notes ?? '';

                const changes = [];
                const cmp = (label, oldVal, newVal) => {
                    const a = this._cleanSpecDisplay(oldVal) || '-';
                    const b = this._cleanSpecDisplay(newVal) || '-';
                    if (a !== b) {
                        changes.push(`${label}: ${a} -> ${b}`);
                        return true;
                    }
                    return false;
                };

                cmp('Customer', job.customer_name, nextCustomerName);
                const poChanged = cmp('Customer PO#', job.po_reference || '', nextPoRef);
                cmp('Model', job.product_model || job.product_code, nextProdModel || nextProdCode);
                if (Number(job.width_mm) !== nextWidth) {
                    changes.push(`Width: ${job.width_mm}MM -> ${nextWidth}MM`);
                }
                if (Number(job.drop_mm) !== nextDrop) {
                    changes.push(`Projection/Drop: ${job.drop_mm}MM -> ${nextDrop}MM`);
                }
                if ((Number(job.qty) || 1) !== nextQty) {
                    changes.push(`Qty: ${job.qty || 1}EA -> ${nextQty}EA`);
                }
                const colorChanged = cmp('Color', job.frame_color, nextColor);
                cmp('Fabric', job.fabric_spec, nextFabric);
                cmp('Motor', job.motor_type, nextMotor);
                cmp('Operation Side', job.control_side, nextSide);
                const ledChanged = cmp('LED', job.led_summary || 'No LED', nextLed || 'No LED');
                const valanceChanged = cmp('Valance', job.valance_summary || 'No Valance', nextValanceSum || 'No Valance');
                cmp('Brackets', job.brackets_summary || 'None', nextBracketsSum || 'None');
                cmp('Sensors', job.sensors_summary || 'None', nextSensorsSum || 'None');
                const dispChanged = cmp('Dispatch', job.dispatch_type || '-', nextDispatch || '-');
                const prevExcludedPostQty = Number(job.excluded_post_qty || 0) || 0;
                const exclPostsChanged = prevExcludedPostQty !== nextExcludedPostQty;
                if (exclPostsChanged) {
                    changes.push(`Excluded Posts: ${prevExcludedPostQty} -> ${nextExcludedPostQty}`);
                }
                const notesChanged = cmp('Notes', job.notes || '', nextNotes || '');

                if (changes.length === 0) return;

                const prevJobSnapshot = JSON.parse(JSON.stringify(job));
                const prevRevs = this._extractJobRevisions(job);
                const revNo = (Number(job.revision_count) || prevRevs.length || 0) + 1;

                // Clear stale Work Direction manual overrides for fields that changed in Sales Register
                if (job.wd_overrides && typeof job.wd_overrides === 'object') {
                    if (colorChanged || ledChanged) {
                        delete job.wd_overrides.pcColor;
                        delete job.wd_overrides.pcApplied;
                        delete job.wd_overrides.pcType;
                    }
                    if (poChanged) delete job.wd_overrides.orderRef;
                    if (valanceChanged) {
                        delete job.wd_overrides.valanceType;
                        delete job.wd_overrides.valanceSize;
                    }
                    if (dispChanged) {
                        delete job.wd_overrides.dispatchType;
                        delete job.wd_overrides.dispatchNote;
                    }
                    if (exclPostsChanged) {
                        delete job.wd_overrides.lfPostQtyReduce;
                        delete job.wd_overrides.glPostQtyReduce;
                        delete job.wd_overrides.otPostQtyReduce;
                    }
                    if (notesChanged) delete job.wd_overrides.remarks;
                }

                job.customer_card_id = updatedOrd.customer_card_id || job.customer_card_id;
                job.customer_name = nextCustomerName;
                job.po_reference = nextPoRef;
                job.product_code = nextProdCode;
                job.product_model = nextProdModel;
                job.width_mm = nextWidth;
                job.drop_mm = nextDrop;
                job.front_height_mm = spec.front_height_mm ?? updatedOrd.front_height_mm ?? null;
                job.back_height_mm = spec.back_height_mm ?? updatedOrd.back_height_mm ?? null;
                job.height_mm = spec.height_mm ?? updatedOrd.height_mm ?? null;
                job.height_summary = spec.height_summary || updatedOrd.height_summary || '';
                job.oztech_module = spec.oztech_module || updatedOrd.oztech_module || '';
                const nextModSizeMode = spec.oztech_module_size_mode || updatedOrd.oztech_module_size_mode || '';
                const nextModWidths = Array.isArray(spec.oztech_module_widths) && spec.oztech_module_widths.length
                    ? [...spec.oztech_module_widths]
                    : (Array.isArray(updatedOrd.oztech_module_widths) ? [...updatedOrd.oztech_module_widths] : []);
                const modSizeChanged = (job.oztech_module_size_mode || '') !== nextModSizeMode
                    || JSON.stringify(job.oztech_module_widths || []) !== JSON.stringify(nextModWidths);
                job.oztech_module_size_mode = nextModSizeMode;
                job.oztech_module_widths = nextModWidths;
                job.oztech_module_widths_summary = spec.oztech_module_widths_summary || updatedOrd.oztech_module_widths_summary || '';
                if (modSizeChanged && job.wd_overrides && typeof job.wd_overrides === 'object') {
                    delete job.wd_overrides.otModuleEven;
                    delete job.wd_overrides.otLeftModuleMm;
                    delete job.wd_overrides.otMidModuleMm;
                    delete job.wd_overrides.otRightModuleMm;
                }
                job.excluded_post_qty = Number(spec.excluded_post_qty ?? updatedOrd.excluded_post_qty ?? 0) || 0;
                job.overhang_left_mm = spec.overhang_left_mm ?? updatedOrd.overhang_left_mm ?? 0;
                job.overhang_right_mm = spec.overhang_right_mm ?? updatedOrd.overhang_right_mm ?? 0;
                job.overhang_summary = spec.overhang_summary || updatedOrd.overhang_summary || '';
                job.arm_length_mm = spec.arm_length_mm ?? updatedOrd.arm_length_mm ?? null;
                job.arm_length_summary = spec.arm_length_summary || updatedOrd.arm_length_summary || '';
                job.valance_enabled = nextValanceEnabled;
                job.valance_type = nextValanceType;
                job.valance_length_mm = nextValanceLen;
                job.valance_summary = nextValanceSum;
                job.dispatch_type = nextDispatch;
                job.frame_color = nextColor;
                job.fabric_spec = nextFabric;
                job.motor_type = nextMotor;
                job.control_side = nextSide;
                job.selected_brackets = nextBracketsArr;
                job.brackets_summary = nextBracketsSum;
                job.sensors_summary = nextSensorsSum;
                job.led_summary = nextLed;
                job.notes = nextNotes;
                job.qty = nextQty;

                let bomRecon = { restockedList: [], deductedList: [] };
                if (prevJobSnapshot.bom_deducted) {
                    bomRecon = this.reconcileBomForUpdatedJob(job, prevJobSnapshot, revNo);
                }

                const revEntry = {
                    rev_no: revNo,
                    revised_at: nowStr,
                    revised_by: actorName,
                    changes,
                    bom_restocked: bomRecon.restockedList,
                    bom_deducted: bomRecon.deductedList
                };
                job.revision_count = revNo;
                job.last_revised_at = nowStr;
                job.revision_history = [...prevRevs, revEntry];

                const curActiveStages = this._getJobActiveStages(job);
                const bomNoteParts = [];
                if (bomRecon.restockedList.length > 0) {
                    bomNoteParts.push(`Restocked: ${bomRecon.restockedList.map(x => `${x.sku} (+${x.qty}${x.unit})`).join(', ')}`);
                }
                if (bomRecon.deductedList.length > 0) {
                    bomNoteParts.push(`Deducted: ${bomRecon.deductedList.map(x => `${x.sku} (-${x.qty}${x.unit})`).join(', ')}`);
                }

                if (!Array.isArray(job.stage_history)) job.stage_history = [];
                job.stage_history.push({
                    type: 'REVISION',
                    rev_no: revNo,
                    stage: job.current_stage || 'Fabric',
                    active_stages: [...curActiveStages],
                    worker: actorName,
                    by: actorName,
                    time: nowStr,
                    timestamp: nowStr,
                    changes,
                    bom_restocked: bomRecon.restockedList,
                    bom_deducted: bomRecon.deductedList,
                    note: `[REV ${revNo} — ORDER UPDATED] ${changes.join(' | ')}${bomNoteParts.length ? ` (${bomNoteParts.join(' · ')})` : ''}`
                });

                if (matchedItem) {
                    matchedItem.job_no = job.job_no;
                }
                updatedJobs.push(job);
            });

            if (updatedJobs.length > 0) {
                try {
                    localStorage.setItem('gsworld_erp_jobs_v2', JSON.stringify(this.jobs));
                    localStorage.setItem('gsworld_jobs', JSON.stringify(this.jobs));
                } catch (_) {}
            }
            return updatedJobs;
        },

        updateOrder(idOrOrderNo, patch = {}) {
            const idx = this.orders.findIndex(o => o.id === idOrOrderNo || o.order_no === idOrOrderNo);
            if (idx === -1) return null;
            const prevOrd = this.orders[idx] || {};
            const prevDoc = String(prevOrd.doc_type || 'QUOTE').trim().toUpperCase();
            const nextDoc = String((patch.doc_type !== undefined ? patch.doc_type : prevOrd.doc_type) || 'QUOTE').trim().toUpperCase();
            let resolvedOrderedAt = patch.ordered_at !== undefined ? patch.ordered_at : (prevOrd.ordered_at || '');
            if (nextDoc === 'ORDER' && prevDoc !== 'ORDER' && !patch.ordered_at) {
                resolvedOrderedAt = new Date().toISOString();
            } else if (nextDoc === 'QUOTE' || nextDoc === 'PENDING') {
                resolvedOrderedAt = '';
            }
            this.orders[idx] = { ...prevOrd, ...patch, ordered_at: resolvedOrderedAt };
            const syncedJobs = this.syncIssuedJobsForOrder(this.orders[idx]);
            this.saveAll({ source: 'order-updated', order: this.orders[idx], updatedJobs: syncedJobs });
            return this.orders[idx];
        },

        deleteOrder(idOrOrderNo) {
            const targetOrders = this.orders.filter(o =>
                o && (o.id === idOrOrderNo || o.order_no === idOrOrderNo || o.sales_no === idOrOrderNo)
            );
            const targetIds = new Set(targetOrders.map(o => o.id).filter(Boolean));
            const targetNos = new Set();
            const targetJobNos = new Set();

            if (typeof idOrOrderNo === 'string' && idOrOrderNo) {
                targetIds.add(idOrOrderNo);
                targetNos.add(idOrOrderNo);
            }
            targetOrders.forEach(o => {
                if (o.order_no) targetNos.add(o.order_no);
                if (o.sales_no) targetNos.add(o.sales_no);
                if (o.job_no) {
                    String(o.job_no).split(',').map(s => s.trim()).filter(Boolean).forEach(jn => targetJobNos.add(jn));
                }
                if (Array.isArray(o.items)) {
                    o.items.forEach(it => {
                        if (it && it.job_no) targetJobNos.add(String(it.job_no).trim());
                    });
                }
            });

            this.orders = this.orders.filter(o =>
                o.id !== idOrOrderNo && o.order_no !== idOrOrderNo && o.sales_no !== idOrOrderNo
            );

            const removedJobs = [];
            this.jobs = (this.jobs || []).filter(j => {
                if (!j) return false;
                const cleanBaseNo = String(j.order_no || '').replace(/-#\d+$/i, '').trim();
                const jSalesNo = String(j.sales_no || '').trim();
                const isLinked =
                    (j.order_id && targetIds.has(j.order_id)) ||
                    (cleanBaseNo && targetNos.has(cleanBaseNo)) ||
                    (jSalesNo && targetNos.has(jSalesNo)) ||
                    (j.job_no && targetJobNos.has(String(j.job_no).trim()));
                if (isLinked) {
                    removedJobs.push(j);
                    return false;
                }
                return true;
            });

            try {
                localStorage.setItem('gsworld_erp_jobs_v2', JSON.stringify(this.jobs));
                localStorage.setItem('gsworld_jobs', JSON.stringify(this.jobs));
            } catch (_) {}

            this.saveAll({ source: 'order-deleted', id: idOrOrderNo, deletedJobNos: removedJobs.map(j => j.job_no) });
            return removedJobs;
        },

        approvePortalOrder(idOrOrderNo, generateJobNow = false) {
            const idx = this.orders.findIndex(o => o.id === idOrOrderNo || o.order_no === idOrOrderNo);
            if (idx === -1) return null;
            const ord = this.orders[idx];
            const wasPending = ord.portal_status !== 'Approved';
            const prevDoc = String(ord.doc_type || '').trim().toUpperCase();
            ord.portal_status = 'Approved';
            if (!ord.doc_type || prevDoc === 'PENDING') {
                ord.doc_type = 'ORDER';
            }
            if (String(ord.doc_type || '').trim().toUpperCase() === 'ORDER' && !ord.ordered_at) {
                ord.ordered_at = new Date().toISOString();
            }
            if (ord.production_stage === 'Pending') {
                ord.production_stage = 'Confirmed';
            }
            writeJson(STORAGE_KEYS.ORDERS, this.orders, STORAGE_KEYS.ORDERS_ALIAS);

            if (wasPending && ord.customer_card_id) {
                const unpaid = Math.max(0, (Number(ord.total_amount) || 0) - (Number(ord.paid_amount) || 0));
                if (unpaid > 0) {
                    this.updateCustomerArBalance(
                        ord.customer_card_id,
                        unpaid,
                        `Portal Order ${ord.order_no} approved into ERP: +$${unpaid.toFixed(2)} A/R`,
                        true
                    );
                }
            }

            let createdJob = null;
            if (generateJobNow) {
                createdJob = this.generateJobFromOrder(ord.id);
            } else {
                this.saveAll({ source: 'portal-order-approved', order: ord });
            }
            return { order: ord, job: createdJob };
        },

        // ============================================================
        // 6. Work Orders (Job Sheets) & 6-Stage Factory Pipeline
        // ============================================================
        _getJobActiveStages(job) {
            if (!job) return ['Fabric'];
            if (Array.isArray(job.active_stages) && job.active_stages.length > 0) {
                return job.active_stages;
            }
            const hist = Array.isArray(job.stage_history) ? job.stage_history : [];
            const lastEntry = hist.length > 0 ? hist[hist.length - 1] : null;
            if (lastEntry && Array.isArray(lastEntry.active_stages) && lastEntry.active_stages.length > 0) {
                return lastEntry.active_stages;
            }
            if (job.current_stage === 'Fabric & Cutting') {
                return ['Fabric', 'Cutting'];
            }
            if (job.current_stage === 'Fabric' && hist.length <= 1) {
                return ['Fabric', 'Cutting'];
            }
            return [job.current_stage || 'Fabric'];
        },

        getJobs(filter = {}) {
            if (!filter || Object.keys(filter).length === 0) return this.jobs;
            return this.jobs.filter(job => {
                if (filter.stage && filter.stage !== 'ALL') {
                    const activeStages = this._getJobActiveStages(job);
                    if (!activeStages.includes(filter.stage) && job.current_stage !== filter.stage) return false;
                }
                if (filter.has_issue !== undefined && Boolean(job.has_issue) !== Boolean(filter.has_issue)) return false;
                if (filter.product_code && job.product_code !== filter.product_code) return false;
                if (filter.order_no && job.order_no !== filter.order_no) return false;
                return true;
            });
        },

        generateNextJobNo() {
            const yy = String(new Date().getFullYear()).slice(-2);
            const pattern = new RegExp(`^${yy}GS([A-Z])(\\d{4})$`, 'i');
            let maxSeq = -1;

            const checkCode = (codeStr) => {
                const m = String(codeStr || '').trim().match(pattern);
                if (!m) return;
                const letterIdx = m[1].toUpperCase().charCodeAt(0) - 65;
                const numVal = parseInt(m[2], 10);
                if (letterIdx >= 0 && letterIdx <= 25 && numVal >= 1 && numVal <= 9999) {
                    const seq = (letterIdx * 9999) + (numVal - 1);
                    if (seq > maxSeq) maxSeq = seq;
                }
            };

            (this.jobs || []).forEach(j => checkCode(j?.job_no));
            (this.orders || []).forEach(o => {
                if (o?.job_no) String(o.job_no).split(',').forEach(part => checkCode(part));
                if (Array.isArray(o?.items)) o.items.forEach(it => checkCode(it?.job_no));
            });

            const nextSeq = maxSeq + 1;
            const nextLetterIdx = Math.min(25, Math.floor(nextSeq / 9999));
            const nextNum = (nextSeq % 9999) + 1;
            const letterChar = String.fromCharCode(65 + nextLetterIdx);
            return `${yy}GS${letterChar}${String(nextNum).padStart(4, '0')}`;
        },

        generateJobFromOrder(orderIdOrObj, options = {}) {
            let ord = null;
            const matchOrd = (o, key) => {
                if (!o || key === undefined || key === null || key === '') return false;
                const k = String(key).trim();
                return (o.id !== undefined && o.id !== null && String(o.id) === k)
                    || (o.order_no && String(o.order_no).trim() === k)
                    || (o.sales_no && String(o.sales_no).trim() === k);
            };
            if (typeof orderIdOrObj === 'string' || typeof orderIdOrObj === 'number') {
                ord = this.orders.find(o => matchOrd(o, orderIdOrObj));
                if (!ord) {
                    this.reloadFromStorage();
                    ord = this.orders.find(o => matchOrd(o, orderIdOrObj));
                }
            } else if (orderIdOrObj && typeof orderIdOrObj === 'object') {
                ord = this.orders.find(o => matchOrd(o, orderIdOrObj.id) || matchOrd(o, orderIdOrObj.order_no) || matchOrd(o, orderIdOrObj.sales_no)) || orderIdOrObj;
            }
            if (!ord) return null;

            const hasItemsArray = Array.isArray(ord.items) && ord.items.length > 0;
            const itemIdx = (options.itemIndex !== undefined && options.itemIndex !== null && options.itemIndex !== '')
                ? parseInt(options.itemIndex, 10)
                : (hasItemsArray ? 0 : null);
            const targetItem = (hasItemsArray && itemIdx !== null && ord.items[itemIdx]) ? ord.items[itemIdx] : null;
            const itemOrderNo = (targetItem && ord.items.length > 1)
                ? `${ord.order_no}-#${itemIdx + 1}`
                : ord.order_no;

            // Check if a job already exists for this order (or specific item)
            const ordNoUpper = String(ord.order_no || ord.sales_no || '').trim().toUpperCase();
            const isMultiItems = hasItemsArray && ord.items.length > 1;
            const existingJob = this.jobs.find(j => {
                if (!j) return false;
                const jOrdUpper = String(j.order_no || '').trim().toUpperCase();
                const jSalesUpper = String(j.sales_no || '').trim().toUpperCase();
                const jBaseUpper = jOrdUpper.replace(/-#\d+$/i, '').trim();
                if (targetItem) {
                    if (targetItem.job_no && j.job_no === targetItem.job_no) return true;
                    if (j.order_id !== undefined && ord.id !== undefined && String(j.order_id) === String(ord.id) && Number(j.item_index) === itemIdx) return true;
                    if (isMultiItems) {
                        return jOrdUpper === String(itemOrderNo || '').trim().toUpperCase()
                            || ((jBaseUpper === ordNoUpper || jSalesUpper === ordNoUpper) && Number(j.item_index) === itemIdx);
                    }
                    return Boolean(ordNoUpper) && (jOrdUpper === ordNoUpper || jBaseUpper === ordNoUpper || jSalesUpper === ordNoUpper);
                }
                return (j.order_id !== undefined && ord.id !== undefined && String(j.order_id) === String(ord.id))
                    || (ordNoUpper && (jOrdUpper === ordNoUpper || jBaseUpper === ordNoUpper || jSalesUpper === ordNoUpper));
            });
            if (existingJob) {
                if (!existingJob.bom_deducted) {
                    this.deductBomForJob(existingJob);
                }
                // Ensure the order & target item have job_no linked even if restored from an older state
                let linkedUpdated = false;
                if (targetItem && targetItem.job_no !== existingJob.job_no) {
                    targetItem.job_no = existingJob.job_no;
                    linkedUpdated = true;
                }
                if (targetItem && Array.isArray(ord.items)) {
                    const combinedJobNos = ord.items.map(it => it && it.job_no).filter(Boolean).join(', ');
                    if (combinedJobNos && ord.job_no !== combinedJobNos) {
                        ord.job_no = combinedJobNos;
                        linkedUpdated = true;
                    }
                } else if (ord.job_no !== existingJob.job_no) {
                    ord.job_no = existingJob.job_no;
                    linkedUpdated = true;
                }
                if (linkedUpdated) {
                    this.saveAll({ source: 'job-linked', job: existingJob, order: ord });
                }
                return existingJob;
            }

            const specSource = targetItem || ord;
            const resolvedProdCode = specSource.product_code || ord.product_code;
            const isNoFabricProduct = resolvedProdCode === 'Louvre';
            const jobNo = options.job_no || this.generateNextJobNo();
            const initialStage = options.initial_stage || (isNoFabricProduct ? 'Cutting' : 'Fabric');
            const initialActiveStages = options.active_stages || (isNoFabricProduct ? ['Cutting'] : ['Fabric', 'Cutting']);
            const workerName = options.assigned_worker || 'Minsoo Kim';
            const dueDate = options.due_date || new Date(Date.now() + 5 * 86400000).toISOString().slice(0, 10);
            const nowStr = new Date().toLocaleString('en-AU');

            const newJob = {
                id: 'job-' + Date.now() + '-' + Math.random().toString(36).slice(2, 5),
                job_no: jobNo,
                order_id: ord.id,
                order_no: itemOrderNo,
                sales_no: ord.sales_no || ord.order_no,
                po_reference: ord.po_reference || specSource.po_reference || '',
                item_index: targetItem ? itemIdx : 0,
                item_no: targetItem ? (itemIdx + 1) : 1,
                customer_card_id: ord.customer_card_id,
                customer_name: ord.customer_name,
                product_code: specSource.product_code || ord.product_code,
                product_model: specSource.product_model || ord.product_model || '',
                width_mm: Number(specSource.width_mm || ord.width_mm) || 3500,
                drop_mm: Number(specSource.drop_mm || ord.drop_mm) || 2500,
                front_height_mm: specSource.front_height_mm ?? ord.front_height_mm ?? null,
                back_height_mm: specSource.back_height_mm ?? ord.back_height_mm ?? null,
                height_mm: specSource.height_mm ?? ord.height_mm ?? null,
                height_summary: specSource.height_summary || ord.height_summary || '',
                oztech_module: specSource.oztech_module || ord.oztech_module || '',
                oztech_module_size_mode: specSource.oztech_module_size_mode || ord.oztech_module_size_mode || '',
                oztech_module_widths: Array.isArray(specSource.oztech_module_widths) && specSource.oztech_module_widths.length
                    ? [...specSource.oztech_module_widths]
                    : (Array.isArray(ord.oztech_module_widths) ? [...ord.oztech_module_widths] : []),
                oztech_module_widths_summary: specSource.oztech_module_widths_summary || ord.oztech_module_widths_summary || '',
                excluded_post_qty: Number(specSource.excluded_post_qty ?? ord.excluded_post_qty ?? 0) || 0,
                overhang_left_mm: specSource.overhang_left_mm ?? ord.overhang_left_mm ?? 0,
                overhang_right_mm: specSource.overhang_right_mm ?? ord.overhang_right_mm ?? 0,
                overhang_summary: specSource.overhang_summary || ord.overhang_summary || '',
                arm_length_mm: specSource.arm_length_mm ?? ord.arm_length_mm ?? null,
                arm_length_summary: specSource.arm_length_summary || ord.arm_length_summary || '',
                valance_enabled: Boolean(specSource.valance_enabled ?? ord.valance_enabled),
                valance_type: specSource.valance_type || ord.valance_type || 'No Valance',
                valance_length_mm: specSource.valance_length_mm || ord.valance_length_mm || '',
                valance_summary: specSource.valance_summary || ord.valance_summary || '',
                dispatch_type: ord.dispatch_type || specSource.dispatch_type || '',
                frame_color: specSource.frame_color || ord.frame_color,
                fabric_spec: specSource.fabric_spec || ord.fabric_spec,
                motor_type: specSource.motor_type || ord.motor_type,
                control_side: specSource.control_side || ord.control_side || 'Right',
                bracket_type: specSource.brackets_summary || ord.bracket_type || 'Wall Face Mount (Standard)',
                selected_brackets: Array.isArray(specSource.selected_brackets)
                    ? specSource.selected_brackets
                    : (Array.isArray(ord.selected_brackets) ? ord.selected_brackets : []),
                brackets_summary: specSource.brackets_summary || ord.brackets_summary || '',
                sensors_summary: specSource.sensors_summary || ord.sensors_summary || '',
                led_summary: specSource.led_summary || ord.led_summary || '',
                notes: specSource.notes || ord.notes || '',
                qty: Number(specSource.qty || ord.qty) || 1,
                current_stage: initialStage,
                active_stages: [...initialActiveStages],
                assigned_worker: workerName,
                priority: options.priority || 'Normal',
                has_issue: false,
                issue_description: '',
                bom_deducted: false,
                cutting_specs: this.calculateCuttingSpecs(specSource),
                stage_history: [
                    {
                        stage: 'Fabric & Cutting',
                        active_stages: [...initialActiveStages],
                        worker: workerName,
                        by: workerName,
                        timestamp: nowStr,
                        at: nowStr,
                        note: `Work Direction ${jobNo} issued simultaneously to 1. Fabric & 2. Cutting (${itemOrderNo})`
                    }
                ],
                due_date: dueDate,
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString()
            };

            this.jobs.unshift(newJob);

            // Link order / product item to this job & set production_stage
            if (targetItem) {
                targetItem.job_no = jobNo;
                targetItem.production_stage = 'Fabric & Cutting';
                targetItem.active_stages = [...initialActiveStages];
                ord.job_no = ord.items.map(it => it.job_no).filter(Boolean).join(', ');
            } else {
                ord.job_no = jobNo;
            }
            ord.production_stage = 'Fabric';
            ord.portal_status = 'Approved';
            ord.updated_at = new Date().toISOString();

            // Automatically deduct BOM parts from Inventory (idempotent)
            const deductionResult = this.deductBomForJob(newJob);
            newJob.bom_deduction_summary = deductionResult.deductedItems;

            this.saveAll({ source: 'job-created', job: newJob, order: ord, deduction: deductionResult });
            if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
                window.dispatchEvent(new CustomEvent('erp-job-created', { detail: { job: newJob, order: ord, deduction: deductionResult } }));
            }
            return newJob;
        },

        // Alias for convenience
        createJobSheet(orderIdOrObj, options = {}) {
            return this.generateJobFromOrder(orderIdOrObj, options);
        },

        updateJobStage(jobIdOrNo, nextStage, workerName = '', note = '') {
            const job = this.jobs.find(j => j.id === jobIdOrNo || j.job_no === jobIdOrNo || j.order_no === jobIdOrNo);
            if (!job) return null;

            const validStage = nextStage || this.getNextStage(job.current_stage);
            job.current_stage = validStage;
            if (workerName) job.assigned_worker = workerName;

            if (!Array.isArray(job.stage_history)) job.stage_history = [];
            job.stage_history.push({
                stage: validStage,
                worker: workerName || job.assigned_worker || 'Factory Staff',
                timestamp: new Date().toLocaleString('en-AU'),
                note: note || `Moved to ${validStage} stage`
            });

            // Sync with linked Order so Portal & Order List reflect real-time progress
            const linkedOrder = this.orders.find(o => o.id === job.order_id || o.order_no === job.order_no);
            if (linkedOrder) {
                linkedOrder.production_stage = validStage;
            }

            this.saveAll({ source: 'job-stage-updated', job, order: linkedOrder });
            return job;
        },

        advanceJobStage(jobIdOrNo, workerName = '', note = '') {
            const job = this.jobs.find(j => j.id === jobIdOrNo || j.job_no === jobIdOrNo || j.order_no === jobIdOrNo);
            if (!job) return null;
            const nextStage = this.getNextStage(job.current_stage);
            return this.updateJobStage(job.id, nextStage, workerName, note);
        },

        getNextStage(currentStage) {
            const idx = FACTORY_STAGES.indexOf(currentStage);
            if (idx === -1) return FACTORY_STAGES[0];
            if (idx >= FACTORY_STAGES.length - 1) return 'Dispatch';
            return FACTORY_STAGES[idx + 1];
        },

        setJobIssue(jobIdOrNo, hasIssue, issueDescription = '', workerName = '') {
            const job = this.jobs.find(j => j.id === jobIdOrNo || j.job_no === jobIdOrNo);
            if (!job) return null;
            job.has_issue = Boolean(hasIssue);
            job.issue_description = hasIssue ? (issueDescription || 'Production issue reported') : '';
            if (!Array.isArray(job.stage_history)) job.stage_history = [];
            job.stage_history.push({
                stage: job.current_stage,
                worker: workerName || job.assigned_worker || 'Factory Staff',
                timestamp: new Date().toLocaleString('en-AU'),
                note: hasIssue ? `[ISSUE FLAGGED] ${job.issue_description}` : '[ISSUE RESOLVED] Production resumed'
            });
            this.saveAll({ source: 'job-issue-updated', job });
            return job;
        },

        toggleJobIssue(jobIdOrNo, issueDescription = '') {
            const job = this.jobs.find(j => j.id === jobIdOrNo || j.job_no === jobIdOrNo);
            if (!job) return null;
            return this.setJobIssue(job.id, !job.has_issue, issueDescription);
        },

        // ============================================================
        // 7. Inventory & Automatic BOM Deduction Engine
        // ============================================================
        _computeInventoryStatus(item) {
            const stock = Number(item.stock_qty) || 0;
            const min = Number(item.min_qty) || 0;
            let status = 'Healthy';
            if (stock <= 0) status = 'Out of Stock';
            else if (stock <= min) status = 'Low Stock';
            else if (stock <= min * 1.25) status = 'Near Min';
            return { ...item, stock_qty: Number(stock.toFixed(2)), min_qty: Number(min.toFixed(2)), status };
        },

        getInventory(filter = {}) {
            this.inventory = this.inventory.map(i => this._computeInventoryStatus(i));
            if (!filter || Object.keys(filter).length === 0) return this.inventory;
            return this.inventory.filter(item => {
                if (filter.category && filter.category !== 'ALL' && item.category !== filter.category) return false;
                if (filter.lowStockOnly) {
                    const s = Number(item.stock_qty) || 0;
                    const m = Number(item.min_qty) || 0;
                    const hasRacks = Array.isArray(item.rack_locations) && item.rack_locations.length > 0;
                    if (!hasRacks && s === 0 && m === 0) return false;
                    const isLow = m > 0 ? s <= m : (hasRacks && s <= 0);
                    if (!isLow) return false;
                }
                if (filter.query) {
                    const q = String(filter.query).toLowerCase();
                    const hay = `${item.sku} ${item.name} ${item.category} ${item.location || ''}`.toLowerCase();
                    if (!hay.includes(q)) return false;
                }
                return true;
            });
        },

        getLowStockItems() {
            return this.getInventory({ lowStockOnly: true });
        },

        getProfiles(filter = {}) {
            return this.getInventory(filter).filter(item => (item.item_type || 'PROFILE') === 'PROFILE');
        },

        getParts(filter = {}) {
            return this.getInventory(filter).filter(item => item.item_type === 'PART');
        },

        getInventoryTransactions() {
            return this.inventoryTx || [];
        },

        saveInventoryItem(itemData, editId) {
            const targetId = editId || itemData.id;
            const existingIdx = this.inventory.findIndex(i => i.id === targetId || i.sku === itemData.sku);
            if (existingIdx !== -1 && targetId) {
                this.inventory[existingIdx] = this._computeInventoryStatus({
                    ...this.inventory[existingIdx],
                    ...itemData
                });
            } else {
                const newItem = this._computeInventoryStatus({
                    ...itemData,
                    id: itemData.id || ('inv-' + Date.now()),
                    sku: itemData.sku || ('SKU-' + Math.floor(1000 + Math.random() * 9000)),
                    name: itemData.name || 'New Factory Part',
                    category: itemData.category || 'Hardware & Brackets',
                    unit: itemData.unit || 'EA',
                    stock_qty: Number(itemData.stock_qty) || 0,
                    min_qty: Number(itemData.min_qty) || 0,
                    unit_cost: Number(itemData.unit_cost) || 0,
                    supplier_card_id: itemData.supplier_card_id || '',
                    location: itemData.location || 'Parts Shelf'
                });
                this.inventory.unshift(newItem);
            }
            this.saveAll({ source: 'inventory-saved' });
            return this.inventory;
        },

        deleteInventoryItem(idOrSku) {
            this.inventory = this.inventory.filter(i => i.id !== idOrSku && i.sku !== idOrSku);
            this.saveAll({ source: 'inventory-deleted', id: idOrSku });
        },

        adjustStock(idOrSku, qtyDelta, txType = 'ADJUST', refInfo = {}) {
            const idx = this.inventory.findIndex(i => i.id === idOrSku || i.sku === idOrSku);
            if (idx === -1) return null;

            const item = this.inventory[idx];
            const delta = Number(qtyDelta) || 0;
            const nextQty = Math.max(0, Number((Number(item.stock_qty) + delta).toFixed(2)));
            this.inventory[idx] = this._computeInventoryStatus({ ...item, stock_qty: nextQty });

            const txEntry = {
                id: 'tx-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
                item_id: item.id,
                sku: item.sku,
                item_name: item.name,
                tx_type: txType,
                qty_change: Number(delta.toFixed(2)),
                after_qty: nextQty,
                unit: item.unit,
                ref_job_no: refInfo.job_no || '',
                ref_order_no: refInfo.order_no || '',
                performed_by: refInfo.performed_by || (this.currentUser ? this.currentUser.login_id : 'system'),
                notes: refInfo.notes || (delta >= 0 ? 'Stock received / added' : 'Stock deducted'),
                created_at: new Date().toISOString()
            };
            this.inventoryTx.unshift(txEntry);

            if (!refInfo.silent) {
                this.saveAll({ source: 'inventory-adjusted', item: this.inventory[idx], tx: txEntry });
            }
            return { item: this.inventory[idx], tx: txEntry };
        },

        _getSharedSupabaseClient() {
            if (window.erpSupabaseClient) return window.erpSupabaseClient;
            try {
                let cfg = null;
                const raw = localStorage.getItem('gsworld_erp_supabase_config');
                if (raw) cfg = JSON.parse(raw);
                if ((!cfg || !cfg.url || !cfg.key) && typeof DEFAULT_SUPABASE_CONFIG !== 'undefined') {
                    cfg = DEFAULT_SUPABASE_CONFIG;
                }
                if (cfg && cfg.url && cfg.key && window.supabase && typeof window.supabase.createClient === 'function') {
                    const cleanUrl = String(cfg.url).trim().replace(/\/rest\/v1\/?$/i, '').replace(/\/+$/, '');
                    window.erpSupabaseClient = window.supabase.createClient(cleanUrl, String(cfg.key).trim());
                    return window.erpSupabaseClient;
                }
            } catch (_) {}
            return null;
        },

        async _hydrateKompaktProfileStockFromSupabase() {
            const sb = this._getSharedSupabaseClient();
            if (!sb) return;
            try {
                const [{ data: rows, error }, { data: profRows }, { data: catImgRows }] = await Promise.all([
                    sb.from('rack_inventory').select('*').or('profile_code.ilike.FA-PKO-A105-%,profile_code.ilike.FA-PKO-A1-%,profile_code.ilike.FA-PKO-A2-%,profile_code.ilike.FA-PKO-A3-%,profile_code.ilike.FA-PMA-A6-%,profile_code.ilike.FA-PMA-A2-%,profile_code.ilike.FA-PMA-A3-%,profile_code.ilike.FA-PMA-A9-%,profile_code.ilike.FA-PKO-A17-%,profile_code.ilike.FA-PKO-A10-%,profile_code.ilike.FA-PKO-A11-%,profile_code.ilike.FA-PKO-A12-%,profile_code.ilike.FA-PKO-A13-%'),
                    sb.from('profiles').select('*').or('code.ilike.FA-PKO-A105-%,code.ilike.FA-PKO-A1-%,code.ilike.FA-PKO-A2-%,code.ilike.FA-PKO-A3-%,code.ilike.FA-PMA-A6-%,code.ilike.FA-PMA-A2-%,code.ilike.FA-PMA-A3-%,code.ilike.FA-PMA-A9-%,code.ilike.FA-PKO-A17-%,code.ilike.FA-PKO-A10-%,code.ilike.FA-PKO-A11-%,code.ilike.FA-PKO-A12-%,code.ilike.FA-PKO-A13-%'),
                    sb.from('profile_catalog').select('code, img').neq('img', '').range(0, 4999)
                ]);
                if (error) return;

                const profMap = new Map();
                (profRows || []).forEach(p => {
                    if (p && p.code) profMap.set(String(p.code).trim().toUpperCase(), p);
                });
                const imgMap = new Map();
                (catImgRows || []).forEach(c => {
                    if (c && c.code && c.img) imgMap.set(String(c.code).trim().toUpperCase(), c.img);
                });

                const grouped = new Map();
                (rows || []).forEach(r => {
                    const code = String(r.profile_code || '').trim();
                    if (!code) return;
                    const key = code.toUpperCase();
                    if (!grouped.has(key)) grouped.set(key, { sku: code, rows: [] });
                    grouped.get(key).rows.push(r);
                });

                let changed = false;
                grouped.forEach(({ sku, rows: matchedRows }, skuUpper) => {
                    const dbTotal = matchedRows.reduce((sum, r) => sum + (Number(r.qty) || 0), 0);
                    const minQty = matchedRows.reduce((m, r) => Math.max(m, Number(r.min_qty) || 0), 0);
                    const master = profMap.get(skuUpper);
                    const idx = this.inventory.findIndex(i => String(i.sku || '').trim().toUpperCase() === skuUpper);
                    const rackLocs = matchedRows.map(r => ({
                        inv_row_id: r.id || '',
                        db_profile_code: r.profile_code || sku,
                        rack_id: r.rack_id || 'C-1F-A1',
                        rack_code: r.rack_id || 'C-1F-A1',
                        tier: Number(r.tier) || 1,
                        tier_label: r.layer_label || `L${Number(r.tier) || 1}`,
                        qty: Number(r.qty) || 0
                    }));
                    const locStr = rackLocs.map(l => `${l.rack_code}·${l.tier_label}(${l.qty})`).join(', ');
                    const cleanLen = master && master.length ? String(master.length).replace(/mm$/i, '').trim() : '-';
                    const cleanCol = master && master.color ? String(master.color).trim() : '-';
                    const catImg = imgMap.get(skuUpper) || '';

                    if (idx !== -1) {
                        if (Number(this.inventory[idx].stock_qty) !== dbTotal || (catImg && this.inventory[idx].img !== catImg)) {
                            this.inventory[idx] = this._computeInventoryStatus({
                                ...this.inventory[idx],
                                stock_qty: dbTotal,
                                img: catImg || this.inventory[idx].img || '',
                                rack_locations: rackLocs,
                                location: locStr || this.inventory[idx].location
                            });
                            changed = true;
                        }
                    } else {
                        this.inventory.push(this._computeInventoryStatus({
                            id: `inv-3d-${skuUpper.replace(/[^A-Z0-9_-]/gi, '_')}`,
                            sku: (master && master.code) || sku,
                            name: (master && master.name) || sku,
                            category: 'Extrusions / Aluminium Profiles',
                            item_type: 'PROFILE',
                            unit: 'EA',
                            stock_qty: dbTotal,
                            min_qty: minQty,
                            unit_cost: 38,
                            length_mm: cleanLen,
                            colour: cleanCol,
                            img: catImg,
                            product_lines: ['FAA'],
                            rack_locations: rackLocs,
                            location: locStr || 'Rack',
                            source_3d: true
                        }));
                        changed = true;
                    }
                });

                if (changed) {
                    writeJson(STORAGE_KEYS.INVENTORY, this.inventory, STORAGE_KEYS.INVENTORY_ALIAS);
                }
            } catch (_) {}
        },

        _adjustLocal3dMapCache(sku, qtyDelta) {
            try {
                const raw3d = localStorage.getItem('smart_factory_3d_inventory_v1');
                if (!raw3d) return;
                const parsed = JSON.parse(raw3d);
                const blocks = Array.isArray(parsed) ? parsed : (parsed && Array.isArray(parsed.blocks) ? parsed.blocks : null);
                if (!blocks || blocks.length === 0) return;

                const skuUpper = String(sku || '').trim().toUpperCase();
                const delta = Math.round(Number(qtyDelta) || 0);
                if (!skuUpper || delta === 0) return;

                let touched = false;
                if (delta < 0) {
                    let remain = Math.abs(delta);
                    blocks.forEach(b => {
                        (b.profiles || []).forEach(p => {
                            if (remain <= 0) return;
                            const pCode = String(p.code || '').trim().toUpperCase();
                            if (pCode === skuUpper) {
                                const cur = Math.max(0, Number(p.qty) || 0);
                                const cut = Math.min(cur, remain);
                                remain -= cut;
                                p.qty = Math.max(0, cur - cut);
                                touched = true;
                            }
                        });
                    });
                } else {
                    let added = false;
                    blocks.forEach(b => {
                        (b.profiles || []).forEach(p => {
                            if (added) return;
                            const pCode = String(p.code || '').trim().toUpperCase();
                            if (pCode === skuUpper) {
                                const cur = Math.max(0, Number(p.qty) || 0);
                                p.qty = cur + delta;
                                added = true;
                                touched = true;
                            }
                        });
                    });
                }

                if (touched) {
                    localStorage.setItem('smart_factory_3d_inventory_v1', JSON.stringify(
                        Array.isArray(parsed) ? blocks : { ...parsed, blocks }
                    ));
                }
            } catch (_) {}
        },

        _deductLocal3dMapCache(sku, deductQty) {
            this._adjustLocal3dMapCache(sku, -Math.abs(Number(deductQty) || 0));
        },

        _syncLocalPartDbStock(sku, nextStockQty) {
            try {
                const skuUpper = String(sku || '').trim().toUpperCase();
                if (!skuUpper) return;
                const raw = localStorage.getItem('gsworld_erp_parts_db_v1');
                if (!raw) return;
                const list = JSON.parse(raw);
                if (!Array.isArray(list)) return;
                let changed = false;
                list.forEach(p => {
                    if (p && String(p.sku || p.code || '').trim().toUpperCase() === skuUpper) {
                        p.stock_qty = Number(Number(nextStockQty || 0).toFixed(2));
                        if (/^FA-PCH-A[123]-/.test(skuUpper)) p.unit = 'PAIR';
                        changed = true;
                    }
                });
                if (changed) {
                    localStorage.setItem('gsworld_erp_parts_db_v1', JSON.stringify(list));
                }
            } catch (_) {}
        },

        _pushBomDeltaTo3dSupabase(sku, qtyDelta, txId = '') {
            try {
                const code = String(sku || '').trim();
                const delta = Number(qtyDelta) || 0;
                if (!code || delta === 0) return;
                const sb = this._getSharedSupabaseClient();
                if (!sb) return;

                const localMatch = (this.inventory || []).find(i => String(i.sku || '').trim().toUpperCase() === code.toUpperCase());
                const isPartItem = localMatch && localMatch.item_type === 'PART';

                // Route PART BOM deductions/restocks to public.part_catalog AND sync any matching rack_inventory rows (if placed on 3D racks)
                if (isPartItem) {
                    sb.from('part_catalog').select('code, stock_qty').ilike('code', code).maybeSingle().then(({ data: pRow, error: pErr }) => {
                        if (pErr || !pRow) return;
                        const beforeQty = Number(pRow.stock_qty) || 0;
                        const afterQty = Math.max(0, Number((beforeQty + delta).toFixed(2)));
                        sb.from('part_catalog').update({
                            stock_qty: afterQty,
                            updated_at: new Date().toISOString()
                        }).eq('code', pRow.code).then(({ error: upErr }) => {
                            if (upErr) return;
                            const idx = this.inventory.findIndex(i => String(i.sku || '').trim().toUpperCase() === code.toUpperCase());
                            if (idx !== -1) {
                                this.inventory[idx] = this._computeInventoryStatus({ ...this.inventory[idx], stock_qty: afterQty });
                                writeJson(STORAGE_KEYS.INVENTORY, this.inventory, STORAGE_KEYS.INVENTORY_ALIAS);
                            }
                            if (txId) {
                                const txIdx = (this.inventoryTx || []).findIndex(t => t && t.id === txId);
                                if (txIdx !== -1) {
                                    this.inventoryTx[txIdx].before_qty = beforeQty;
                                    this.inventoryTx[txIdx].after_qty = afterQty;
                                    writeJson(STORAGE_KEYS.INVENTORY_TX, this.inventoryTx);
                                }
                            }
                            this.notify({ source: 'part-bom-delta-synced', sku: code, after_qty: afterQty });
                        }).catch(() => {});
                    }).catch(() => {});

                    // Also deduct/restock rack_inventory if this Part has physical 3D rack placements
                    const intPartDelta = Math.round(delta);
                    if (intPartDelta !== 0) {
                        sb.from('rack_inventory').select('*').ilike('profile_code', code).then(({ data: rRows, error: rErr }) => {
                            if (rErr || !Array.isArray(rRows) || rRows.length === 0) return;
                            const now = new Date().toISOString();
                            let updates;
                            if (intPartDelta < 0) {
                                let remain = Math.abs(intPartDelta);
                                updates = rRows.map(row => {
                                    const cur = Math.max(0, Number(row.qty) || 0);
                                    const cut = Math.min(cur, remain);
                                    remain -= cut;
                                    return { ...row, qty: Math.max(0, cur - cut), updated_at: now };
                                });
                            } else {
                                updates = rRows.map((row, rIdx) => {
                                    const cur = Math.max(0, Number(row.qty) || 0);
                                    return { ...row, qty: rIdx === 0 ? (cur + intPartDelta) : cur, updated_at: now };
                                });
                            }
                            sb.from('rack_inventory').upsert(updates, { onConflict: 'id' }).catch(() => {});
                        }).catch(() => {});
                    }
                    return;
                }

                // Route PROFILE BOM deductions/restocks to public.rack_inventory
                const intDelta = Math.round(delta);
                if (intDelta === 0) return;
                sb.from('rack_inventory').select('*').ilike('profile_code', code).then(({ data, error }) => {
                    if (error || !Array.isArray(data) || data.length === 0) return;
                    const beforeDbTotal = data.reduce((s, r) => s + (Number(r.qty) || 0), 0);
                    const now = new Date().toISOString();

                    let updates;
                    if (intDelta < 0) {
                        let remain = Math.abs(intDelta);
                        updates = data.map(row => {
                            const cur = Math.max(0, Number(row.qty) || 0);
                            const cut = Math.min(cur, remain);
                            remain -= cut;
                            return { ...row, qty: Math.max(0, cur - cut), updated_at: now };
                        });
                    } else {
                        updates = data.map((row, rIdx) => {
                            const cur = Math.max(0, Number(row.qty) || 0);
                            return { ...row, qty: rIdx === 0 ? (cur + intDelta) : cur, updated_at: now };
                        });
                    }
                    const afterDbTotal = updates.reduce((s, r) => s + (Number(r.qty) || 0), 0);

                    sb.from('rack_inventory').upsert(updates, { onConflict: 'id' }).then(({ error: upErr }) => {
                        if (upErr) return;
                        const idx = this.inventory.findIndex(i => String(i.sku || '').trim().toUpperCase() === code.toUpperCase());
                        if (idx !== -1) {
                            const rackLocs = updates.map(r => ({
                                inv_row_id: r.id || '',
                                db_profile_code: r.profile_code || code,
                                rack_id: r.rack_id || 'C-1F-A1',
                                rack_code: r.rack_id || 'C-1F-A1',
                                tier: Number(r.tier) || 1,
                                tier_label: r.layer_label || `L${Number(r.tier) || 1}`,
                                qty: Number(r.qty) || 0
                            }));
                            this.inventory[idx] = this._computeInventoryStatus({
                                ...this.inventory[idx],
                                stock_qty: afterDbTotal,
                                rack_locations: rackLocs,
                                location: rackLocs.map(l => `${l.rack_code}·${l.tier_label}(${l.qty})`).join(', ')
                            });
                            writeJson(STORAGE_KEYS.INVENTORY, this.inventory, STORAGE_KEYS.INVENTORY_ALIAS);
                        }
                        if (txId) {
                            const txIdx = (this.inventoryTx || []).findIndex(t => t && t.id === txId);
                            if (txIdx !== -1) {
                                this.inventoryTx[txIdx].before_qty = beforeDbTotal;
                                this.inventoryTx[txIdx].after_qty = afterDbTotal;
                                writeJson(STORAGE_KEYS.INVENTORY_TX, this.inventoryTx);
                            }
                        }
                        const iframe = typeof document !== 'undefined' ? document.getElementById('erpInventory3dIframe') : null;
                        if (iframe && iframe.contentWindow) {
                            try { iframe.contentWindow.postMessage({ type: 'ERP_PULL_SUPABASE_NOW' }, '*'); } catch (_) {}
                        }
                        this.notify({ source: '3d-bom-delta-synced', sku: code, after_qty: afterDbTotal });
                    }).catch(() => {});
                }).catch(() => {});
            } catch (_) {}
        },

        _pushBomDeductionTo3dSupabase(sku, deductQty, txId = '') {
            this._pushBomDeltaTo3dSupabase(sku, -Math.abs(Number(deductQty) || 0), txId);
        },

        reconcileBomForUpdatedJob(jobObj, prevJobSnapshot = {}, revNo = 1) {
            if (!jobObj) return { restockedList: [], deductedList: [] };

            const prevDeductedMap = new Map();
            const rawPrevSummary = (Array.isArray(prevJobSnapshot.bom_deduction_summary) && prevJobSnapshot.bom_deduction_summary.length > 0)
                ? prevJobSnapshot.bom_deduction_summary
                : (Array.isArray(prevJobSnapshot.deducted_bom_items) && prevJobSnapshot.deducted_bom_items.length > 0
                    ? prevJobSnapshot.deducted_bom_items
                    : this.calculateBomRequirements(prevJobSnapshot));

            (rawPrevSummary || []).forEach(entry => {
                if (!entry || !entry.sku) return;
                const key = String(entry.sku).trim().toUpperCase();
                const q = Number(entry.deducted_qty ?? entry.qty_required ?? entry.required_qty ?? 0) || 0;
                if (q <= 0) return;
                const existing = prevDeductedMap.get(key);
                if (existing) {
                    existing.qty = Number((existing.qty + q).toFixed(2));
                } else {
                    prevDeductedMap.set(key, {
                        sku: String(entry.sku).trim(),
                        name: entry.name || entry.part_name || String(entry.sku).trim(),
                        unit: entry.unit || 'EA',
                        qty: Number(q.toFixed(2))
                    });
                }
            });

            // Recompute KOMPAKT, MILLENNIUM, MAXI LED & FOLDING ARM allocations for updated spec
            jobObj.square_bar_allocation = this.resolveKompaktSquareBarAllocation(jobObj) || null;
            jobObj.front_profile_allocation = this.resolveKompaktFrontProfileAllocation(jobObj) || this.resolveFamilyFrontProfileAllocation(jobObj) || this.resolveMillenniumFrontProfileAllocation(jobObj) || null;
            jobObj.hood_profile_allocation = this.resolveKompaktHoodProfileAllocation(jobObj) || this.resolveMillenniumHoodProfileAllocation(jobObj) || null;
            jobObj.bottom_profile_allocation = this.resolveKompaktBottomProfileAllocation(jobObj) || this.resolveMillenniumBottomProfileAllocation(jobObj) || null;
            jobObj.tray_profile_allocation = this.resolveKompaktTrayProfileAllocation(jobObj) || this.resolveMillenniumTrayProfileAllocation(jobObj) || null;
            jobObj.led_bar_allocation = this.resolveMaxiLedBarAllocation(jobObj) || null;
            jobObj.folding_arm_allocation = this.resolveFoldingArmAllocation(jobObj) || null;

            const nextReqs = this.calculateBomRequirements(jobObj);
            const nextReqMap = new Map();
            nextReqs.forEach(req => {
                if (!req || !req.sku) return;
                const key = String(req.sku).trim().toUpperCase();
                const q = Number(req.required_qty) || 0;
                if (q <= 0) return;
                const existing = nextReqMap.get(key);
                if (existing) {
                    existing.required_qty = Number((existing.required_qty + q).toFixed(2));
                } else {
                    nextReqMap.set(key, { ...req, required_qty: Number(q.toFixed(2)) });
                }
            });

            const allKeys = new Set([...prevDeductedMap.keys(), ...nextReqMap.keys()]);
            const actor = this.currentUser ? `Auto-BOM Rev.${revNo} (${this.currentUser.login_id})` : `Auto-BOM Rev.${revNo}`;
            const restockedList = [];
            const deductedList = [];

            // 1. First restock any SKUs whose required quantity decreased or whose SKU code changed (e.g. White -> Black)
            allKeys.forEach(skuUpper => {
                const prev = prevDeductedMap.get(skuUpper);
                const next = nextReqMap.get(skuUpper);
                const oldQty = prev ? prev.qty : 0;
                const newQty = next ? next.required_qty : 0;
                const diff = Number((newQty - oldQty).toFixed(2));
                if (diff >= 0) return;

                const restockQty = Math.abs(diff);
                let invItem = this.inventory.find(i => String(i.sku || '').trim().toUpperCase() === skuUpper);
                if (!invItem && prev) {
                    const isPrevArm = /^FA-PCH-A[123]-/i.test(skuUpper) || String(prev.unit || '').toUpperCase() === 'PAIR';
                    const isPrevPart = isPrevArm || /^OZ-PCH-|^FA-(?:PCH|BKO|PKO|BCH)-/i.test(skuUpper);
                    invItem = this._computeInventoryStatus({
                        id: `${isPrevPart ? 'inv-part' : 'inv-3d'}-${skuUpper.replace(/[^A-Z0-9_-]/gi, '_')}`,
                        sku: prev.sku,
                        name: prev.name || prev.sku,
                        category: isPrevPart ? 'Hardware & Brackets' : 'Extrusions / Aluminium Profiles',
                        item_type: isPrevPart ? 'PART' : 'PROFILE',
                        db_source: isPrevPart ? 'part_catalog' : 'profile_catalog',
                        unit: isPrevArm ? 'PAIR' : (prev.unit || 'EA'),
                        stock_qty: 0,
                        min_qty: isPrevPart ? 0 : 10,
                        unit_cost: isPrevPart ? 15 : 38,
                        length_mm: '-',
                        colour: '-',
                        product_lines: /^OZ-/i.test(skuUpper) ? ['OZTECH'] : ['FAA'],
                        rack_locations: [],
                        location: isPrevPart ? 'Parts Shelf' : '3D Rack',
                        source_3d: !isPrevPart,
                        source_part_db: isPrevPart
                    });
                    this.inventory.push(invItem);
                }
                if (!invItem) return;

                const beforeQty = Number(invItem.stock_qty) || 0;
                const res = this.adjustStock(invItem.sku, +restockQty, 'IN', {
                    job_no: jobObj.job_no || '',
                    order_no: jobObj.order_no || '',
                    performed_by: actor,
                    notes: `[REV ${revNo} RESTOCK] Order spec/color changed → Restocked +${restockQty}${invItem.unit || 'EA'} to [${invItem.sku}]`,
                    silent: true
                });
                if (invItem.item_type === 'PART' && res && res.item) {
                    this._syncLocalPartDbStock(invItem.sku, res.item.stock_qty);
                }
                if (res && res.item && Array.isArray(res.item.rack_locations) && res.item.rack_locations.length > 0) {
                    const nextLocs = res.item.rack_locations.map((l, lIdx) => ({
                        ...l,
                        qty: lIdx === 0 ? (Math.max(0, Number(l.qty) || 0) + restockQty) : Math.max(0, Number(l.qty) || 0)
                    }));
                    const itemIdx = this.inventory.findIndex(x => x.id === res.item.id || x.sku === res.item.sku);
                    if (itemIdx !== -1) {
                        this.inventory[itemIdx].rack_locations = nextLocs;
                        this.inventory[itemIdx].location = nextLocs.map(l => `${l.rack_code}·${l.tier_label}(${l.qty})`).join(', ');
                    }
                }
                this._adjustLocal3dMapCache(invItem.sku, +restockQty);
                const txId = res && res.tx ? res.tx.id : '';
                if (res && res.tx) res.tx.before_qty = beforeQty;
                if (!window.InventoryModule) {
                    this._pushBomDeltaTo3dSupabase(invItem.sku, +restockQty, txId);
                }
                restockedList.push({
                    sku: invItem.sku,
                    name: invItem.name,
                    qty: restockQty,
                    unit: invItem.unit || 'EA'
                });
            });

            // 2. Then deduct any newly selected SKUs or increased quantities (e.g. new color / length code)
            allKeys.forEach(skuUpper => {
                const prev = prevDeductedMap.get(skuUpper);
                const next = nextReqMap.get(skuUpper);
                const oldQty = prev ? prev.qty : 0;
                const newQty = next ? next.required_qty : 0;
                const diff = Number((newQty - oldQty).toFixed(2));
                if (diff <= 0 || !next) return;

                const deductQty = diff;
                let invItem = this.inventory.find(i => String(i.sku || '').trim().toUpperCase() === skuUpper);
                if (!invItem && next.is_kompakt_profile) {
                    invItem = this._computeInventoryStatus({
                        id: `inv-3d-${skuUpper.replace(/[^A-Z0-9_-]/gi, '_')}`,
                        sku: next.sku,
                        name: next.name || next.sku,
                        category: 'Extrusions / Aluminium Profiles',
                        item_type: 'PROFILE',
                        unit: 'EA',
                        stock_qty: Number(next.default_stock_qty) || 50,
                        min_qty: 10,
                        unit_cost: 38,
                        length_mm: next.length_mm || '-',
                        colour: next.colour || '-',
                        product_lines: next.product_lines || (/^OZ-/i.test(skuUpper) ? ['OZTECH'] : ['FAA']),
                        rack_locations: [],
                        location: '3D Rack',
                        source_3d: true
                    });
                    this.inventory.push(invItem);
                } else if (!invItem && (next.is_folding_arm_part || next.is_hardware_part)) {
                    invItem = this._computeInventoryStatus({
                        id: `inv-part-${skuUpper.replace(/[^A-Z0-9_-]/gi, '_')}`,
                        sku: next.sku,
                        name: next.name || next.sku,
                        category: 'Hardware & Brackets',
                        item_type: 'PART',
                        db_source: 'part_catalog',
                        unit: next.is_folding_arm_part ? 'PAIR' : (next.unit || 'EA'),
                        stock_qty: 0,
                        min_qty: 0,
                        unit_cost: 15,
                        size: next.is_folding_arm_part ? String(next.arm_length_mm || '-') : String(next.size || next.unit || 'EA'),
                        colour: next.colour || '-',
                        product_lines: next.product_lines || (/^OZ-/i.test(skuUpper) ? ['OZTECH'] : ['FAA']),
                        rack_locations: [],
                        location: 'Parts Shelf',
                        source_part_db: true
                    });
                    this.inventory.push(invItem);
                }
                if (!invItem) return;
                if (next.is_folding_arm_part && invItem.unit !== 'PAIR') {
                    invItem.unit = 'PAIR';
                }

                const beforeQty = Number(invItem.stock_qty) || 0;
                const res = this.adjustStock(invItem.sku, -deductQty, 'JOB_DEDUCT', {
                    job_no: jobObj.job_no || '',
                    order_no: jobObj.order_no || '',
                    performed_by: actor,
                    notes: next.is_kompakt_profile
                        ? `[REV ${revNo} RE-DEDUCT] ${next.profile_label || 'KOMPAKT Profile'} Cut ${next.cut_length_mm}mm → [${invItem.sku}] -${deductQty}EA (${next.offcut_display})`
                        : (next.is_folding_arm_part
                            ? `[REV ${revNo} RE-DEDUCT] Folding Arm (${next.arm_count || 2} ARMS → ${deductQty} PAIR) → [${invItem.sku}] -${deductQty} PAIR`
                            : `[REV ${revNo} RE-DEDUCT] ${jobObj.product_code} (${jobObj.width_mm}x${jobObj.drop_mm}mm x${jobObj.qty || 1}) BOM deduction`),
                    silent: true
                });
                if (invItem.item_type === 'PART' && res && res.item) {
                    this._syncLocalPartDbStock(invItem.sku, res.item.stock_qty);
                }
                if (res && res.item && Array.isArray(res.item.rack_locations) && res.item.rack_locations.length > 0) {
                    let remLoc = deductQty;
                    const nextLocs = res.item.rack_locations.map(l => {
                        const c = Math.max(0, Number(l.qty) || 0);
                        const cut = Math.min(c, remLoc);
                        remLoc -= cut;
                        return { ...l, qty: Math.max(0, c - cut) };
                    });
                    const itemIdx = this.inventory.findIndex(x => x.id === res.item.id || x.sku === res.item.sku);
                    if (itemIdx !== -1) {
                        this.inventory[itemIdx].rack_locations = nextLocs;
                        this.inventory[itemIdx].location = nextLocs.map(l => `${l.rack_code}·${l.tier_label}(${l.qty})`).join(', ');
                    }
                }
                this._adjustLocal3dMapCache(invItem.sku, -deductQty);
                const txId = res && res.tx ? res.tx.id : '';
                if (res && res.tx) res.tx.before_qty = beforeQty;
                if (!window.InventoryModule) {
                    this._pushBomDeltaTo3dSupabase(invItem.sku, -deductQty, txId);
                }
                deductedList.push({
                    sku: invItem.sku,
                    name: invItem.name,
                    qty: deductQty,
                    unit: invItem.unit || 'EA'
                });
            });

            // Save current active BOM summary on jobObj for future revisions
            const nextSummary = [];
            nextReqMap.forEach((req, skuUpper) => {
                const invItem = this.inventory.find(i => String(i.sku || '').trim().toUpperCase() === skuUpper);
                nextSummary.push({
                    sku: invItem ? invItem.sku : req.sku,
                    name: invItem ? invItem.name : req.name,
                    unit: invItem ? invItem.unit : (req.unit || 'EA'),
                    deducted_qty: req.required_qty,
                    after_qty: invItem ? Number(invItem.stock_qty) : 0
                });
            });
            jobObj.bom_deducted = true;
            jobObj.bom_deduction_summary = nextSummary;
            jobObj.deducted_bom_items = nextSummary;

            return { restockedList, deductedList };
        },

        deductBomForJob(jobOrOrder) {
            if (!jobOrOrder) return { deductedItems: [], shortages: [] };

            // Prevent duplicate BOM deduction for the same job
            const jobObj = this.jobs.find(j =>
                (jobOrOrder.job_no && j.job_no === jobOrOrder.job_no) ||
                (jobOrOrder.id && j.id === jobOrOrder.id)
            ) || jobOrOrder;

            if (jobObj.bom_deducted) {
                return {
                    alreadyDeducted: true,
                    deductedItems: jobObj.bom_deduction_summary || [],
                    shortages: []
                };
            }

            const kompaktSqBar = this.resolveKompaktSquareBarAllocation(jobObj);
            if (kompaktSqBar) {
                jobObj.square_bar_allocation = kompaktSqBar;
            }
            const frontAlloc = this.resolveKompaktFrontProfileAllocation(jobObj)
                || this.resolveFamilyFrontProfileAllocation(jobObj)
                || this.resolveMillenniumFrontProfileAllocation(jobObj);
            if (frontAlloc) {
                jobObj.front_profile_allocation = frontAlloc;
            }
            const hoodAlloc = this.resolveKompaktHoodProfileAllocation(jobObj) || this.resolveMillenniumHoodProfileAllocation(jobObj);
            if (hoodAlloc) {
                jobObj.hood_profile_allocation = hoodAlloc;
            }
            const bottomAlloc = this.resolveKompaktBottomProfileAllocation(jobObj) || this.resolveMillenniumBottomProfileAllocation(jobObj);
            if (bottomAlloc) {
                jobObj.bottom_profile_allocation = bottomAlloc;
            }
            const trayAlloc = this.resolveKompaktTrayProfileAllocation(jobObj) || this.resolveMillenniumTrayProfileAllocation(jobObj);
            if (trayAlloc) {
                jobObj.tray_profile_allocation = trayAlloc;
            }
            const maxiLedBar = this.resolveMaxiLedBarAllocation(jobObj);
            if (maxiLedBar) {
                jobObj.led_bar_allocation = maxiLedBar;
            }
            const foldingArmAlloc = this.resolveFoldingArmAllocation(jobObj);
            if (foldingArmAlloc) {
                jobObj.folding_arm_allocation = foldingArmAlloc;
            }

            const requirements = this.calculateBomRequirements(jobObj);
            const deductedItems = [];
            const shortages = [];
            const actor = this.currentUser ? `Auto-BOM (${this.currentUser.login_id})` : 'Auto-BOM';

            requirements.forEach(req => {
                const reqSkuUpper = String(req.sku || '').trim().toUpperCase();
                let invItem = this.inventory.find(i => String(i.sku || '').trim().toUpperCase() === reqSkuUpper);

                // Ensure KOMPAKT Profile SKUs (FA-PKO-A105-*, FA-PMA-A6-*, FA-PMA-A2-*) always exist in local inventory even before visiting Inventory page
                if (!invItem && req.is_kompakt_profile) {
                    const seeded = this._computeInventoryStatus({
                        id: `inv-3d-${reqSkuUpper.replace(/[^A-Z0-9_-]/gi, '_')}`,
                        sku: req.sku,
                        name: req.name || req.sku,
                        category: 'Extrusions / Aluminium Profiles',
                        item_type: 'PROFILE',
                        unit: 'EA',
                        stock_qty: Number(req.default_stock_qty) || 50,
                        min_qty: 10,
                        unit_cost: 38,
                        length_mm: req.length_mm || '-',
                        colour: req.colour || '-',
                        product_lines: req.product_lines || (/^OZ-/i.test(reqSkuUpper) ? ['OZTECH'] : ['FAA']),
                        rack_locations: [],
                        location: '3D Rack',
                        source_3d: true
                    });
                    this.inventory.push(seeded);
                    invItem = seeded;
                } else if (!invItem && (req.is_folding_arm_part || req.is_hardware_part)) {
                    const seededPart = this._computeInventoryStatus({
                        id: `inv-part-${reqSkuUpper.replace(/[^A-Z0-9_-]/gi, '_')}`,
                        sku: req.sku,
                        name: req.name || req.sku,
                        category: 'Hardware & Brackets',
                        item_type: 'PART',
                        db_source: 'part_catalog',
                        unit: req.is_folding_arm_part ? 'PAIR' : (req.unit || 'EA'),
                        stock_qty: 0,
                        min_qty: 0,
                        unit_cost: 15,
                        size: req.is_folding_arm_part ? String(req.arm_length_mm || '-') : String(req.size || req.unit || 'EA'),
                        colour: req.colour || '-',
                        product_lines: req.product_lines || (/^OZ-/i.test(reqSkuUpper) ? ['OZTECH'] : ['FAA']),
                        rack_locations: [],
                        location: 'Parts Shelf',
                        source_part_db: true
                    });
                    this.inventory.push(seededPart);
                    invItem = seededPart;
                }

                if (invItem) {
                    if (req.is_folding_arm_part && invItem.unit !== 'PAIR') {
                        invItem.unit = 'PAIR';
                    }
                    const beforeQty = Number(invItem.stock_qty) || 0;
                    const res = this.adjustStock(invItem.sku, -req.required_qty, 'JOB_DEDUCT', {
                        job_no: jobObj.job_no || 'JOB-NEW',
                        order_no: jobObj.order_no || '',
                        performed_by: actor,
                        notes: req.is_kompakt_profile
                            ? `${req.profile_label || 'KOMPAKT Profile'} Cut ${req.cut_length_mm}mm → [${invItem.sku}] -${req.required_qty}EA (${req.offcut_display})`
                            : (req.is_folding_arm_part
                                ? `Folding Arm (${req.arm_count || 2} ARMS → ${req.required_qty} PAIR) → [${invItem.sku}] -${req.required_qty} PAIR`
                                : `${jobObj.product_code} (${jobObj.width_mm}x${jobObj.drop_mm}mm x${jobObj.qty || 1}) BOM auto-deduction`),
                        silent: true
                    });
                    if (invItem.item_type === 'PART' && res && res.item) {
                        this._syncLocalPartDbStock(invItem.sku, res.item.stock_qty);
                    }

                    // Also update rack_locations inside invItem & 3D Map local cache
                    if (res && res.item && Array.isArray(res.item.rack_locations) && res.item.rack_locations.length > 0) {
                        let remLoc = Number(req.required_qty) || 0;
                        const nextLocs = res.item.rack_locations.map(l => {
                            const c = Math.max(0, Number(l.qty) || 0);
                            const cut = Math.min(c, remLoc);
                            remLoc -= cut;
                            return { ...l, qty: Math.max(0, c - cut) };
                        });
                        const itemIdx = this.inventory.findIndex(x => x.id === res.item.id || x.sku === res.item.sku);
                        if (itemIdx !== -1) {
                            this.inventory[itemIdx].rack_locations = nextLocs;
                            this.inventory[itemIdx].location = nextLocs.map(l => `${l.rack_code}·${l.tier_label}(${l.qty})`).join(', ');
                        }
                    }
                    this._deductLocal3dMapCache(invItem.sku, req.required_qty);

                    const afterQty = res ? res.item.stock_qty : beforeQty;
                    const txId = res && res.tx ? res.tx.id : '';
                    if (res && res.tx) {
                        res.tx.before_qty = beforeQty;
                    }

                    deductedItems.push({
                        sku: invItem.sku,
                        name: invItem.name,
                        unit: invItem.unit,
                        deducted_qty: req.required_qty,
                        before_qty: beforeQty,
                        after_qty: afterQty
                    });
                    if (!window.InventoryModule) {
                        this._pushBomDeductionTo3dSupabase(invItem.sku, req.required_qty, txId);
                    }
                    if (afterQty <= Number(invItem.min_qty)) {
                        shortages.push(res.item);
                    }
                }
            });

            jobObj.bom_deducted = true;
            jobObj.bom_deduction_summary = deductedItems;
            this.saveAll({ source: 'bom-deducted', job: jobObj, deductedItems, shortages });

            return { deductedItems, shortages };
        },

        // ============================================================
        // 8. Accounting & Customer Payment Engine
        // ============================================================
        getPayments(filter = {}) {
            if (!filter || Object.keys(filter).length === 0) return this.payments;
            return this.payments.filter(p => {
                if (filter.customer_card_id && p.customer_card_id !== filter.customer_card_id) return false;
                if (filter.order_no && p.order_no !== filter.order_no) return false;
                return true;
            });
        },

        recordPayment(paymentInput = {}) {
            const amount = Number(paymentInput.amount) || 0;
            if (amount <= 0) return null;

            const contact = this.getContactByCardId(paymentInput.customer_card_id);
            const nextNum = 300 + this.payments.length + 1;
            const paymentNo = paymentInput.payment_no || `PAY-2026-0${nextNum}`;

            const newPayment = {
                id: 'pay-' + Date.now(),
                payment_no: paymentNo,
                customer_card_id: paymentInput.customer_card_id || (contact ? contact.card_id : ''),
                customer_name: paymentInput.customer_name || (contact ? contact.name : 'Customer'),
                order_no: paymentInput.order_no || '',
                amount: Number(amount.toFixed(2)),
                payment_method: paymentInput.payment_method || 'Bank Transfer (EFT)',
                reference_note: paymentInput.reference_note || '',
                received_by: paymentInput.received_by || (this.currentUser ? this.currentUser.login_id : 'seoyeon'),
                paid_at: paymentInput.paid_at || new Date().toISOString()
            };

            this.payments.unshift(newPayment);

            // Update linked Order payment status if order_no provided
            if (newPayment.order_no) {
                const ord = this.orders.find(o => o.order_no === newPayment.order_no || o.id === newPayment.order_no);
                if (ord) {
                    ord.paid_amount = Number(((Number(ord.paid_amount) || 0) + amount).toFixed(2));
                    if (ord.paid_amount >= Number(ord.total_amount) - 0.01) {
                        ord.payment_status = 'Paid';
                    } else if (ord.paid_amount > 0) {
                        ord.payment_status = 'Partial';
                    }
                }
            }

            // Deduct from Customer A/R Balance in Contacts
            if (newPayment.customer_card_id) {
                this.updateCustomerArBalance(
                    newPayment.customer_card_id,
                    -amount,
                    `Payment ${newPayment.payment_no} received ($${amount.toFixed(2)} via ${newPayment.payment_method})`,
                    true
                );
            }

            this.saveAll({ source: 'payment-recorded', payment: newPayment });
            return newPayment;
        },

        // ============================================================
        // 9. Dashboard & Analytics Summary Helpers
        // ============================================================
        parseOrderLocalDayStart(rawVal) {
            if (!rawVal) return null;
            const s = String(rawVal).trim();
            if (!s) return null;
            // DD/MM/YYYY or DD-MM-YYYY (Australian order_date format)
            const dmy = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
            if (dmy) {
                const dt = new Date(Number(dmy[3]), Number(dmy[2]) - 1, Number(dmy[1]));
                return isNaN(dt.getTime()) ? null : dt;
            }
            // YYYY-MM-DD (pure date or ISO string)
            const ymd = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:$|T|\s)/);
            if (ymd && s.length === 10) {
                const dt = new Date(Number(ymd[1]), Number(ymd[2]) - 1, Number(ymd[3]));
                return isNaN(dt.getTime()) ? null : dt;
            }
            const parsed = new Date(s);
            if (isNaN(parsed.getTime())) return null;
            return new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
        },

        evaluateOrderOverdueWd(order, jobsList = null, nowRef = null) {
            const empty = { isOverdue: false, daysElapsed: 0, unissuedItemCount: 0, totalWdItems: 0, refDateYmd: '' };
            if (!order || typeof order !== 'object') return empty;
            const docUpper = String(order.doc_type || 'QUOTE').trim().toUpperCase();
            const isPortalPending = order.source === 'Portal' && order.portal_status === 'Pending Approval';
            if (docUpper !== 'ORDER' || isPortalPending) return empty;

            const jobs = Array.isArray(jobsList) ? jobsList : (this.jobs || []);
            const orderItems = (Array.isArray(order.items) && order.items.length > 0) ? order.items : [order];
            const isMultiItem = orderItems.length > 1;
            const orderNoUpper = String(order.order_no || order.sales_no || '').trim().toUpperCase();
            const orderIdStr = (order.id !== undefined && order.id !== null) ? String(order.id) : '';

            let totalWdItems = 0;
            let unissuedItemCount = 0;

            orderItems.forEach((it, idx) => {
                if (!it) return;
                const pCodeUp = String(it.product_code || '').trim().toUpperCase();
                if (pCodeUp === 'OTHERS' || pCodeUp === 'PARTS') return;
                totalWdItems += 1;

                const explicitJobNo = it.job_no || (!isMultiItem ? order.job_no : '');
                let hasJob = Boolean(String(explicitJobNo || '').trim());
                if (!hasJob && jobs.length > 0) {
                    const slotOrdNo = isMultiItem ? `${orderNoUpper}-#${idx + 1}` : orderNoUpper;
                    hasJob = jobs.some(j => {
                        if (!j) return false;
                        const jOrdNo = String(j.order_no || '').trim().toUpperCase();
                        const jSalesNo = String(j.sales_no || '').trim().toUpperCase();
                        const jBaseNo = jOrdNo.replace(/-#\d+$/i, '').trim();
                        if (isMultiItem) {
                            if (jOrdNo === slotOrdNo) return true;
                            if (orderIdStr && j.order_id !== undefined && String(j.order_id) === orderIdStr && Number(j.item_index) === idx) return true;
                            if (orderNoUpper && (jBaseNo === orderNoUpper || jSalesNo === orderNoUpper) && Number(j.item_index) === idx) return true;
                            return false;
                        }
                        if (orderIdStr && j.order_id !== undefined && String(j.order_id) === orderIdStr) return true;
                        if (orderNoUpper && (jOrdNo === orderNoUpper || jBaseNo === orderNoUpper || jSalesNo === orderNoUpper)) return true;
                        return false;
                    });
                }
                if (!hasJob) unissuedItemCount += 1;
            });

            if (unissuedItemCount <= 0) {
                return { isOverdue: false, daysElapsed: 0, unissuedItemCount: 0, totalWdItems, refDateYmd: '' };
            }

            const refDay = this.parseOrderLocalDayStart(order.ordered_at)
                || this.parseOrderLocalDayStart(order.order_date)
                || this.parseOrderLocalDayStart(order.created_at);
            if (!refDay) {
                return { isOverdue: false, daysElapsed: 0, unissuedItemCount, totalWdItems, refDateYmd: '' };
            }

            const now = nowRef instanceof Date ? nowRef : new Date();
            const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
            const daysElapsed = Math.floor((todayStart.getTime() - refDay.getTime()) / 86400000);
            const refDateYmd = `${refDay.getFullYear()}-${String(refDay.getMonth() + 1).padStart(2, '0')}-${String(refDay.getDate()).padStart(2, '0')}`;

            return {
                isOverdue: daysElapsed >= 2,
                daysElapsed,
                unissuedItemCount,
                totalWdItems,
                refDateYmd
            };
        },

        getOverdueUnissuedWdSummary(ordersList = null, jobsList = null) {
            const ords = Array.isArray(ordersList) ? ordersList : (this.orders || []);
            const jobs = Array.isArray(jobsList) ? jobsList : (this.jobs || []);
            const overdueOrders = [];
            let overdueItemCount = 0;
            ords.forEach(o => {
                const info = this.evaluateOrderOverdueWd(o, jobs);
                if (info.isOverdue) {
                    overdueOrders.push({ order: o, ...info });
                    overdueItemCount += info.unissuedItemCount;
                }
            });
            return {
                overdueOrders,
                overdueOrderCount: overdueOrders.length,
                overdueItemCount
            };
        },

        getDashboardMetrics() {
            this.reloadFromStorage();
            const lowStockItems = this.getLowStockItems();
            const stageCounts = {};
            FACTORY_STAGES.forEach(st => {
                stageCounts[st] = this.jobs.filter(j => {
                    const activeStages = this._getJobActiveStages(j);
                    return activeStages.includes(st) || j.current_stage === st;
                }).length;
            });

            const pendingPortalOrders = this.orders.filter(o => o.source === 'Portal' && o.portal_status === 'Pending Approval');
            const ordersWithoutJobs = this.orders.filter(o => {
                const docUp = String(o.doc_type || 'QUOTE').trim().toUpperCase();
                if (docUp !== 'ORDER') return false;
                if (o.source === 'Portal' && o.portal_status === 'Pending Approval') return false;
                const info = this.evaluateOrderOverdueWd(o, this.jobs);
                return info.unissuedItemCount > 0;
            });
            const overdueWdSummary = this.getOverdueUnissuedWdSummary(this.orders, this.jobs);
            const activeIssues = this.jobs.filter(j => j.has_issue);

            const totalRevenue = this.orders
                .filter(o => o.portal_status === 'Approved')
                .reduce((sum, o) => sum + (Number(o.total_amount) || 0), 0);
            const totalCollected = this.payments
                .reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
            const totalArBalance = this.getCustomers()
                .reduce((sum, c) => sum + (Number(c.ar_balance) || 0), 0);

            const totalInventoryValue = this.inventory
                .reduce((sum, i) => sum + (Number(i.stock_qty) || 0) * (Number(i.unit_cost) || 0), 0);

            const activeNonDispatchedJobs = this.jobs.filter(j => {
                if (j.is_dispatched || j.current_stage === 'Dispatch' || j.stage === 'Dispatch' || j.current_stage === 'Dispatched' || j.current_stage === 'Completed') {
                    return false;
                }
                const acts = this._getJobActiveStages(j);
                return !(acts.length === 1 && acts[0] === 'Dispatch');
            });

            return {
                lowStockItems,
                lowStockCount: lowStockItems.length,
                stageCounts,
                totalActiveJobs: activeNonDispatchedJobs.length,
                pendingPortalOrders,
                pendingPortalCount: pendingPortalOrders.length,
                ordersWithoutJobs,
                overdueUnissuedWdOrders: overdueWdSummary.overdueOrders,
                overdueUnissuedWdCount: overdueWdSummary.overdueOrderCount,
                overdueUnissuedWdItemCount: overdueWdSummary.overdueItemCount,
                activeIssues,
                issueCount: activeIssues.length,
                totalRevenue: Number(totalRevenue.toFixed(2)),
                totalCollected: Number(totalCollected.toFixed(2)),
                totalArBalance: Number(totalArBalance.toFixed(2)),
                totalInventoryValue: Number(totalInventoryValue.toFixed(2))
            };
        }
    };

    // Initialize immediately on script load
    ERPState.init();

    // Listen for cross-tab storage changes ONLY for core ERPState collections
    // (ignores unrelated keys like gsworld_erp_wd_mappings_v1 / upgrades / parts catalog so in-memory images are never wiped)
    const CORE_STORAGE_KEY_SET = new Set(Object.values(STORAGE_KEYS));
    window.addEventListener('storage', (e) => {
        if (e.key && CORE_STORAGE_KEY_SET.has(e.key)) {
            ERPState.reloadFromStorage(e.key);
            ERPState.notify({ source: 'cross-tab-storage', key: e.key });
        }
    });

    window.ERPState = ERPState;
})(window);
