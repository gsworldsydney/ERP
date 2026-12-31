// ============================================================
// GSWORLD TOTAL ERP SYSTEM - Factory Inventory & Auto-BOM Module
// File: js/inventory.js (Owned by Worker 4B @inventory)
// Renders into #view-inventory and exposes window.InventoryModule
// Synchronized with window.ERPState (js/state.js) & window.ERPI18n (js/i18n.js)
// Default Language: English ('en') — Zero Korean characters in English mode
// Starts clean with empty inventory [] until user adds items or seeds sample data
// ============================================================

(function (window) {
    'use strict';

    // Bilingual translation helper (English default, Korean when ERPI18n lang === 'ko')
    function t(enText, koText) {
        if (typeof window.L === 'function') {
            return window.L(enText, koText);
        }
        if (window.ERPI18n && typeof window.ERPI18n.L === 'function') {
            return window.ERPI18n.L(enText, koText);
        }
        return enText;
    }

    // Check whether active employee's level is allowed to view Unit Cost & Stock Valuation
    function canCurrentUserViewUnitCost() {
        const checkByLevel = (lvlRaw, isAdminFlag) => {
            const lvl = String(lvlRaw || '').trim();
            if (window.ERPLevelConfig && typeof window.ERPLevelConfig.hasFeature === 'function' && lvl) {
                const resolved = window.ERPLevelConfig.getLevel(lvl);
                if (resolved) return Boolean(resolved.can_view_unit_cost);
            }
            return lvl === 'Level A' || lvl === 'Admin' || Boolean(isAdminFlag);
        };
        try {
            let emp = (window.ERPApp && typeof window.ERPApp.getActiveEmployee === 'function')
                ? window.ERPApp.getActiveEmployee()
                : null;

            const rawSession = sessionStorage.getItem('gsworld_erp_employee_auth_v1');
            if (!rawSession && !emp) return false;

            if (rawSession) {
                const parsedSession = JSON.parse(rawSession);
                if (emp && parsedSession && (emp.login_id === parsedSession.login_id || emp.card_id === parsedSession.card_id)) {
                    return checkByLevel(emp.level || emp.role, emp.is_admin);
                }
                if (parsedSession) {
                    const sLvl = String(parsedSession.level || parsedSession.employee_level || parsedSession.role || '').trim();
                    if (sLvl) return checkByLevel(sLvl, parsedSession.is_admin);

                    const rawContacts = localStorage.getItem('gsworld_erp_contacts_v2') || localStorage.getItem('gsworld_erp_contacts');
                    if (rawContacts) {
                        const contacts = JSON.parse(rawContacts);
                        const loginKey = String(parsedSession.login_id || parsedSession.card_id || '').trim().toLowerCase();
                        const matched = Array.isArray(contacts)
                            ? contacts.find(c => String(c.login_id || '').trim().toLowerCase() === loginKey || String(c.card_id || '').trim().toLowerCase() === loginKey)
                            : null;
                        if (matched) {
                            const cLvl = String(matched.role || matched.discount_note || matched.employee_level || '').trim();
                            if (cLvl) return checkByLevel(cLvl, matched.is_admin);
                            if (String(matched.card_type || '').toLowerCase().includes('admin')) return true;
                            return false;
                        }
                    }
                }
            }

            if (emp) {
                return checkByLevel(emp.level || emp.role, emp.is_admin);
            }
        } catch (_) {}
        return false;
    }

    // 5 Core Factory Inventory Categories
    const INVENTORY_CATEGORIES = [
        'Extrusions / Aluminium Profiles',
        'Motors & Electronics',
        'Fabrics & Mesh',
        'Hardware & Brackets',
        'Powder Coat & Consumables'
    ];

    const PART_CATEGORIES = [
        'Motors & Electronics',
        'Fabrics & Mesh',
        'Hardware & Brackets',
        'Powder Coat & Consumables'
    ];

    const PART_SUBTYPES = ['PART', 'BRACKET', 'IDLER'];
    const PART_COLOUR_PRESETS = ['WHITE', 'BLACK', 'CHARCOAL', 'WOODLAND GREY', 'MF', 'NO'];
    const PART_SIZE_PRESETS = ['1500', '2000', '2500', '3000', 'LEFT', 'RIGHT', 'COMMON', 'KIT', 'EA', 'PAIR'];

    const PRODUCT_LINES = ['FAA', 'WA', 'OZTECH', 'Genius', 'TruScreen', 'Louvre'];

    // Internal UI State (Default: Inventory Status / full-inventory)
    const uiState = {
        activeMainView: 'full-inventory', // 'full-inventory' | 'profiles' | 'parts' | '3d-map'
        activeSubTab: 'profiles',   // 'profiles' | 'parts' | 'logs' | 'bom'
        searchQuery: '',
        profileOnRackOnly: false,
        productFilter: 'ALL',
        categoryFilter: 'ALL',
        partTypeFilter: 'ALL',
        partColourFilter: 'ALL',
        partSizeFilter: 'ALL',
        sortKey: 'item_no',         // 'item_no' | 'sku' | 'product' | 'type' | 'name'
        sortDir: 'asc',             // 'asc' | 'desc'
        lowStockOnly: false,
        logTypeFilter: 'ALL',
        logSearchQuery: '',
        editingPartId: null,
        modalItemType: 'PROFILE',   // 'PROFILE' | 'PART'
        isModalOpen: false,
        bomSimProduct: 'Louvre',
        bomSimWidth: 4500,
        bomSimDrop: 3600,
        bomSimQty: 1,
        bomSimMotor: 'Linak 24V Waterproof Louvre Actuator',
        bomSimColor: 'Dulux Monument Matt',
        isSyncing3dDb: false,
        isSaving3dDb: false,
        last3dSyncMessage: '',
        last3dSyncAt: '',
        racks3dList: [],
        splitDbStatus: {
            profileCatalogReady: false,
            partCatalogReady: false
        }
    };

    const STORAGE_KEY_3D_MAP = 'smart_factory_3d_inventory_v1';
    const STORAGE_KEY_3D_CATALOG = 'smart_factory_master_catalog_v1';
    const STORAGE_KEY_3D_ADMIN = 'smart_factory_admin_v1';
    const STORAGE_KEY_PROFILES_DB = 'gsworld_erp_profiles_db_v1';
    const STORAGE_KEY_PARTS_DB = 'gsworld_erp_parts_db_v1';
    const STORAGE_KEY_PARTS_MASTER_VER = 'gsworld_parts_master_applied_ver_v1';
    const PART_SETTINGS_CLOUD_KEY = 'part_inventory_db_v1';

    function inferCategoryFrom3dItem(code = '', name = '', itemType = 'PROFILE', colour = '') {
        const s = `${code} ${name} ${itemType} ${colour}`.toUpperCase();
        if (s.includes('MOT-') || s.includes('SOMFY') || s.includes('ALPHA') || s.includes('LINAK') || s.includes('BECKER') || s.includes('MOTOR') || s.includes('REMOTE') || s.includes('SENSOR') || s.includes('RECEIVER') || s.includes('LED')) {
            return 'Motors & Electronics';
        }
        if (s.includes('FAB-') || s.includes('FABRIC') || s.includes('MESH') || s.includes('CANVAS') || s.includes('ACRYLIC') || s.includes('PVC') || s.includes('FERRARI') || s.includes('DICKSON') || s.includes('VISIONTEX')) {
            return 'Fabrics & Mesh';
        }
        if (s.includes('PWD-') || s.includes('POWDER') || s.includes('COAT') || s.includes('DULUX')) {
            return 'Powder Coat & Consumables';
        }
        if (itemType === 'PART' || s.includes('ACC-') || s.includes('HDW-') || s.includes('BRACKET') || s.includes('BRK') || s.includes('BOLT') || s.includes('NUT') || s.includes('PIN') || s.includes('JOINT') || s.includes('KIT') || s.includes('CAP') || s.includes('GEAR')) {
            return 'Hardware & Brackets';
        }
        return 'Extrusions / Aluminium Profiles';
    }

    function inferProductLinesFrom3dItem(code = '', name = '', catProd = '') {
        const p = String(catProd || '').trim().toUpperCase();
        if (p) {
            if (p.includes('FAA') || p === 'FA') return ['FAA'];
            if (p.includes('WA') || p.includes('DROP')) return ['WA'];
            if (p.includes('OZT')) return ['OZTECH'];
            if (p.includes('GEN')) return ['Genius'];
            if (p.includes('TRU') || p.includes('ZIP')) return ['TruScreen'];
            if (p.includes('LOU')) return ['Louvre'];
        }
        const c = String(code || '').trim().toUpperCase();
        if (c.startsWith('FA-')) return ['FAA'];
        if (c.startsWith('WA-') || c.startsWith('DR-')) return ['WA'];
        if (c.startsWith('OZ-')) return ['OZTECH'];
        if (c.startsWith('GE-')) return ['Genius'];
        if (c.startsWith('TR-')) return ['TruScreen'];
        if (c.startsWith('LO-')) return ['Louvre'];
        return inferProductLinesForSku(code, name);
    }

    function isMissingTableError(err) {
        if (!err) return false;
        const code = String(err.code || '').toUpperCase();
        const msg = String(err.message || '').toLowerCase();
        return code === '42P01' || code === 'PGRST205' || msg.includes('could not find the table') || msg.includes('does not exist');
    }

    function inferPartSubtype(raw, code = '') {
        const cand = String(raw?.part_type || raw?.partType || raw?.type || '').trim().toUpperCase();
        if (cand === 'BRACKET' || cand === 'IDLER' || cand === 'PART') return cand;
        const m = String(code || '').trim().toUpperCase().match(/^[A-Z0-9]{2}-([A-Z])[A-Z0-9]{2}-/);
        if (m) {
            if (m[1] === 'B') return 'BRACKET';
            if (m[1] === 'I') return 'IDLER';
        }
        return 'PART';
    }

    function normalize3dCatalogRow(raw, fallbackNo = 1, forcedType = null) {
        if (!raw) return null;
        const code = String(raw.code || raw.sku || '').trim();
        if (!code) return null;
        const rawTypeRaw = String(raw.type || raw.item_type || 'PROFILE').trim().toUpperCase();
        const isPartRow = forcedType === 'PART' || rawTypeRaw === 'PART' || rawTypeRaw === 'BRACKET' || rawTypeRaw === 'IDLER';
        const rawActive = String(raw.active || 'YES').trim().toUpperCase();
        const rawColour = String(raw.colour ?? raw.color ?? '').trim();
        const rawSizeVal = String(raw.size ?? raw.part_size ?? '').trim();
        const rawLenClean = String(raw.length ?? raw.length_mm ?? raw.length_m ?? raw.lengthMm ?? '').replace(/,/g, '').trim();
        const lenMatch = rawLenClean.match(/(\d+)/);
        const resolvedPartSize = rawSizeVal || (rawLenClean && rawLenClean !== '-' ? rawLenClean : '');
        const rawWeightClean = String(raw.weight ?? raw.weight_kg ?? '').trim();
        const weightMatch = rawWeightClean.match(/(\d+(?:\.\d+)?)/);
        const partSubtype = isPartRow ? inferPartSubtype(raw, code) : 'PROFILE';
        const inferredUnit = isPartRow
            ? (raw.unit || (window.GSWORLD_PART_CODE_UTILS ? window.GSWORLD_PART_CODE_UTILS.inferUnitFromPartSize(resolvedPartSize) : 'EA'))
            : (String(raw.unit || 'EA').trim() || 'EA');
        return {
            no: Math.max(1, parseInt(raw.no ?? raw.item_no, 10) || fallbackNo),
            code,
            product: String(raw.product || raw.product_group || '').trim().toUpperCase(),
            type: isPartRow ? 'PART' : 'PROFILE',
            partType: partSubtype,
            category: String(raw.category || '').trim(),
            madeIn: String(raw.madeIn ?? raw.made_in ?? '').trim(),
            active: rawActive === 'NO' ? 'NO' : 'YES',
            manufacture: String(raw.manufacture || '').trim(),
            partNameEng: String(raw.partNameEng ?? raw.part_name_eng ?? raw.name ?? '').trim(),
            oztechName: String(raw.oztechName ?? raw.oztech_name ?? '').trim(),
            colour: rawColour,
            size: isPartRow ? resolvedPartSize : '',
            length: isPartRow ? resolvedPartSize : (lenMatch ? lenMatch[1] : ''),
            moldNo: isPartRow ? '' : String(raw.moldNo ?? raw.mold_no ?? '').trim(),
            weight: isPartRow ? '' : (weightMatch ? weightMatch[1] : ''),
            unit: inferredUnit,
            stock_qty: raw.stock_qty !== undefined && raw.stock_qty !== null ? Number(raw.stock_qty) : undefined,
            min_qty: raw.min_qty !== undefined && raw.min_qty !== null ? Number(raw.min_qty) : undefined,
            unit_cost: raw.unit_cost !== undefined && raw.unit_cost !== null ? Number(raw.unit_cost) : undefined,
            location: String(raw.location || '').trim(),
            supplier_card_id: String(raw.supplier_card_id || '').trim(),
            img: String(raw.img || '').trim()
        };
    }

    function persistSeparatedLocalStores(allItems = []) {
        try {
            const stripImg = (it) => {
                if (!it || typeof it !== 'object') return it;
                if (typeof it.img === 'string' && it.img.length > 512) {
                    const { img, ...rest } = it;
                    return rest;
                }
                return it;
            };
            const profilesOnly = allItems.filter(i => (i.item_type || 'PROFILE') === 'PROFILE').map(stripImg);
            const partsOnly = allItems.filter(i => i.item_type === 'PART').map(stripImg);
            localStorage.setItem(STORAGE_KEY_PROFILES_DB, JSON.stringify(profilesOnly));
            localStorage.setItem(STORAGE_KEY_PARTS_DB, JSON.stringify(partsOnly));
        } catch (_) {}
    }

    function readLocalPartsDb() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY_PARTS_DB);
            const parsed = raw ? JSON.parse(raw) : [];
            return Array.isArray(parsed) ? parsed : [];
        } catch (_) {
            return [];
        }
    }

    function apply3dBlocksAndCatalogToErpState(blocks = [], profileCatalogItems = [], options = {}) {
        if (!window.ERPState) return 0;
        const includeUnplacedCatalog = options.includeUnplacedCatalog !== false;
        const fromSupabase = Boolean(options.fromSupabase);
        const explicitPartsList = Array.isArray(options.partCatalogItems) ? options.partCatalogItems : null;

        // Normalize Profile catalog rows and Part catalog rows separately
        const normalizedProfilesCat = [];
        const profileCatByCode = new Map();
        const normalizedPartsCat = [];
        const partCatByCode = new Map();

        (profileCatalogItems || []).forEach((cat, idx) => {
            const norm = normalize3dCatalogRow(cat, idx + 1);
            if (!norm) return;
            const cKey = norm.code.toUpperCase();
            if (norm.type === 'PART') {
                if (!explicitPartsList && !partCatByCode.has(cKey)) {
                    partCatByCode.set(cKey, norm);
                    normalizedPartsCat.push(norm);
                }
            } else if (!profileCatByCode.has(cKey)) {
                profileCatByCode.set(cKey, norm);
                normalizedProfilesCat.push(norm);
            }
        });

        if (explicitPartsList) {
            explicitPartsList.forEach((cat, idx) => {
                const norm = normalize3dCatalogRow(cat, idx + 1, 'PART');
                if (!norm) return;
                const cKey = norm.code.toUpperCase();
                if (!partCatByCode.has(cKey)) {
                    partCatByCode.set(cKey, norm);
                    normalizedPartsCat.push(norm);
                }
            });
        }

        const existingMap = new Map();
        (window.ERPState.inventory || []).forEach(it => {
            if (it && it.sku) {
                existingMap.set(String(it.sku).trim().toUpperCase(), it);
            }
        });

        const groupedProfiles = new Map();
        const groupedParts = new Map();

        // 1A. Populate Profile DB entries (from profile_catalog)
        if (includeUnplacedCatalog && normalizedProfilesCat.length > 0) {
            normalizedProfilesCat.forEach(cat => {
                const skuKey = cat.code.toUpperCase();
                const prev = existingMap.get(skuKey);
                const engName = cat.partNameEng || cat.code;
                const prodLines = inferProductLinesFrom3dItem(cat.code, engName, cat.product);
                const weightNum = parseFloat(cat.weight) || 0;
                const defaultCost = (cat.unit_cost !== undefined && cat.unit_cost > 0)
                    ? cat.unit_cost
                    : ((prev && Number(prev.unit_cost) > 0)
                        ? Number(prev.unit_cost)
                        : (weightNum > 0 ? Number((weightNum * 18).toFixed(2)) : 38.00));

                groupedProfiles.set(skuKey, {
                    id: `inv-prof-${skuKey.replace(/[^A-Z0-9_-]/gi, '_')}`,
                    sku: cat.code,
                    item_no: cat.no,
                    name: engName,
                    oztech_name: cat.oztechName || '',
                    product_group: cat.product || (prodLines[0] || ''),
                    category: 'Extrusions / Aluminium Profiles',
                    item_type: 'PROFILE',
                    db_source: 'profile_catalog',
                    in_master_catalog: true,
                    active: cat.active || 'YES',
                    unit: 'EA',
                    stock_qty: 0,
                    min_qty: (prev && Array.isArray(prev.rack_locations) && prev.rack_locations.length === 0 && Number(prev.min_qty) > 0 && Number(prev.min_qty) !== 20)
                        ? Number(prev.min_qty)
                        : 0,
                    unit_cost: defaultCost,
                    supplier_card_id: (cat.manufacture || cat.madeIn)
                        ? `${cat.manufacture || ''}${cat.manufacture && cat.madeIn ? ' · ' : ''}${cat.madeIn || ''}`
                        : 'SP2000102',
                    supplier_name: (cat.manufacture || cat.madeIn)
                        ? `${cat.manufacture || 'Factory'}${cat.madeIn ? ` (${cat.madeIn})` : ''}`
                        : 'Profile Master DB',
                    made_in: cat.madeIn || '',
                    manufacture: cat.manufacture || '',
                    length_mm: cat.length || '-',
                    colour: cat.colour || '-',
                    material: 'A6063-T5',
                    mold_no: cat.moldNo || '',
                    weight_kg: cat.weight || '',
                    img: cat.img || (!fromSupabase && prev && prev.img ? prev.img : ''),
                    product_lines: prodLines,
                    rack_locations: [],
                    source_3d: true
                });
            });
        }

        // 1B. Populate Part DB entries (from part_catalog / part_inventory_db_v1)
        const savedLocalParts = readLocalPartsDb();
        const savedLocalPartMap = new Map();
        savedLocalParts.forEach(p => {
            if (p && p.sku) savedLocalPartMap.set(String(p.sku).trim().toUpperCase(), p);
        });

        normalizedPartsCat.forEach(cat => {
            const skuKey = cat.code.toUpperCase();
            const prev = existingMap.get(skuKey) || savedLocalPartMap.get(skuKey);
            const engName = cat.partNameEng || cat.code;
            const inferredCat = cat.category || inferCategoryFrom3dItem(cat.code, engName, 'PART', cat.colour);
            const safePartCat = PART_CATEGORIES.includes(inferredCat) ? inferredCat : 'Hardware & Brackets';
            const prodLines = inferProductLinesFrom3dItem(cat.code, engName, cat.product);
            const resolvedStock = cat.stock_qty !== undefined
                ? Number(cat.stock_qty)
                : (prev && prev.stock_qty !== undefined ? Number(prev.stock_qty) : 0);
            const resolvedMin = cat.min_qty !== undefined
                ? Number(cat.min_qty)
                : (prev && prev.min_qty !== undefined ? Number(prev.min_qty) : 0);
            const resolvedCost = (cat.unit_cost !== undefined && cat.unit_cost > 0)
                ? Number(cat.unit_cost)
                : ((prev && Number(prev.unit_cost) > 0) ? Number(prev.unit_cost) : 15.00);
            const resolvedLoc = cat.location || (prev && prev.location && prev.location !== 'Unassigned' ? prev.location : 'Parts Shelf');

            groupedParts.set(skuKey, {
                id: `inv-part-${skuKey.replace(/[^A-Z0-9_-]/gi, '_')}`,
                sku: cat.code,
                item_no: cat.no,
                name: engName,
                oztech_name: cat.oztechName || '',
                product_group: cat.product || (prodLines[0] || ''),
                part_type: cat.partType || inferPartSubtype(cat, cat.code),
                category: safePartCat,
                item_type: 'PART',
                db_source: 'part_catalog',
                in_master_catalog: true,
                active: cat.active || 'YES',
                unit: /^FA-PCH-A[123]-/i.test(cat.code) ? 'PAIR' : (cat.unit || (prev && prev.unit) || 'EA'),
                stock_qty: Number.isFinite(resolvedStock) ? resolvedStock : 0,
                min_qty: Number.isFinite(resolvedMin) ? resolvedMin : 0,
                unit_cost: resolvedCost,
                supplier_card_id: cat.supplier_card_id || ((cat.manufacture || cat.madeIn)
                    ? `${cat.manufacture || ''}${cat.manufacture && cat.madeIn ? ' · ' : ''}${cat.madeIn || ''}`
                    : 'SP2000101'),
                supplier_name: (cat.manufacture || cat.madeIn)
                    ? `${cat.manufacture || 'Supplier'}${cat.madeIn ? ` (${cat.madeIn})` : ''}`
                    : 'Part Master DB',
                made_in: cat.madeIn || '',
                manufacture: cat.manufacture || '',
                colour: cat.colour || '-',
                size: cat.size || cat.length || '-',
                length_mm: '-',
                material: 'Hardware / Component',
                mold_no: '',
                weight_kg: '',
                img: cat.img || (!fromSupabase && prev && prev.img ? prev.img : ''),
                product_lines: prodLines,
                rack_locations: [],
                location: resolvedLoc,
                source_3d: false,
                source_part_db: true
            });
        });

        if (blocks && blocks.length > 0) {
            uiState.racks3dList = blocks.map(b => ({
                id: b.id,
                codeLabel: b.codeLabel || b.code_label || b.id,
                fac: b.fac || 'Fac C',
                floor: b.floor || 'GROUND',
                tiers: Math.max(1, Number(b.tiers) || 1)
            }));
        }

        // 2. Overlay 3D Rack Inventory quantities onto Profile DB (and if a legacy Part sits on a rack, only apply qty if Part DB didn't have stock)
        (blocks || []).forEach(block => {
            const rackLabel = block.codeLabel || block.code_label || block.id || 'Rack';
            const tiersCount = Number(block.tiers) || 1;
            (block.profiles || []).forEach(p => {
                const rawCode = String(p.code || p.profile_code || '').trim();
                const rawDbCode = String(p.dbCode || p.profile_code || rawCode || '').trim();
                const rawName = String(p.name || rawCode || 'Factory Profile').trim();
                const sku = rawCode || rawName;
                if (!sku) return;

                const skuKey = sku.toUpperCase();
                const tierNum = Number(p.tier) || 1;
                const tierLabel = tiersCount > 1 ? `L${tierNum}` : (p.layer || p.layer_label || 'L1');
                const qty = Math.max(0, Number(p.qty) || 0);
                const minQty = Math.max(0, Number(p.minQty ?? p.min_qty) || 0);

                // If this SKU belongs to the separate Part DB, keep it in groupedParts (do NOT duplicate into Profiles)
                if (groupedParts.has(skuKey)) {
                    const partEntry = groupedParts.get(skuKey);
                    if (!uiState.splitDbStatus.partCatalogReady && Number(partEntry.stock_qty) === 0 && qty > 0) {
                        partEntry.stock_qty = Number((partEntry.stock_qty + qty).toFixed(2));
                    }
                    if (!uiState.splitDbStatus.partCatalogReady && minQty > partEntry.min_qty) {
                        partEntry.min_qty = minQty;
                    }
                    return;
                }

                const catMatch = profileCatByCode.get(skuKey) || null;
                const prev = existingMap.get(skuKey);
                const rawLen = p.length || (catMatch ? catMatch.length : '') || '';
                const cleanLen = String(rawLen).replace(/mm$/i, '').trim();
                const colorVal = p.color || p.colour || (catMatch ? catMatch.colour : '') || '';
                const engName = (catMatch && catMatch.partNameEng) ? catMatch.partNameEng : rawName;
                const ozName = (catMatch && catMatch.oztechName) ? catMatch.oztechName : (p.oztechName || '');

                if (!groupedProfiles.has(skuKey)) {
                    const prodLines = inferProductLinesFrom3dItem(sku, engName, catMatch ? catMatch.product : '');
                    const weightNum = parseFloat(catMatch ? catMatch.weight : '') || 0;
                    const defaultCost = (prev && Number(prev.unit_cost) > 0)
                        ? Number(prev.unit_cost)
                        : (weightNum > 0 ? Number((weightNum * 18).toFixed(2)) : 38.00);
                    groupedProfiles.set(skuKey, {
                        id: `inv-prof-${skuKey.replace(/[^A-Z0-9_-]/gi, '_')}`,
                        sku: sku,
                        item_no: catMatch ? catMatch.no : 9999,
                        name: engName,
                        oztech_name: ozName,
                        product_group: (catMatch && catMatch.product) || (prodLines[0] || ''),
                        category: 'Extrusions / Aluminium Profiles',
                        item_type: 'PROFILE',
                        db_source: 'profile_catalog',
                        in_master_catalog: Boolean(catMatch),
                        active: catMatch ? catMatch.active : 'YES',
                        unit: 'EA',
                        stock_qty: 0,
                        min_qty: minQty,
                        unit_cost: defaultCost,
                        supplier_card_id: (catMatch && (catMatch.manufacture || catMatch.madeIn))
                            ? `${catMatch.manufacture || ''}${catMatch.manufacture && catMatch.madeIn ? ' · ' : ''}${catMatch.madeIn || ''}`
                            : 'SP2000102',
                        supplier_name: (catMatch && (catMatch.manufacture || catMatch.madeIn))
                            ? `${catMatch.manufacture || 'Factory'}${catMatch.madeIn ? ` (${catMatch.madeIn})` : ''}`
                            : '3D Map Rack',
                        made_in: (catMatch && catMatch.madeIn) || '',
                        manufacture: (catMatch && catMatch.manufacture) || '',
                        length_mm: cleanLen || '-',
                        colour: colorVal || '-',
                        material: p.material || 'A6063-T5',
                        mold_no: (catMatch && catMatch.moldNo) || '',
                        weight_kg: (catMatch && catMatch.weight) || '',
                        img: (catMatch && catMatch.img) || (!fromSupabase && prev && prev.img ? prev.img : ''),
                        product_lines: prodLines,
                        rack_locations: [],
                        source_3d: true
                    });
                }

                const entry = groupedProfiles.get(skuKey);
                entry.stock_qty = Number((entry.stock_qty + qty).toFixed(2));
                if (minQty > entry.min_qty) entry.min_qty = minQty;
                if (cleanLen && cleanLen !== '-' && (!entry.length_mm || entry.length_mm === '-')) entry.length_mm = cleanLen;
                if (colorVal && colorVal !== '-' && (!entry.colour || entry.colour === '-')) entry.colour = colorVal;
                if (p.material) entry.material = p.material;
                entry.rack_locations.push({
                    inv_row_id: p._invId || '',
                    db_profile_code: rawDbCode || sku,
                    rack_id: block.id,
                    rack_code: rackLabel,
                    fac: block.fac || '',
                    floor: block.floor || 'GROUND',
                    tier: tierNum,
                    tier_label: tierLabel,
                    qty: qty
                });
            });
        });

        const sortEntries = (arr) => arr.sort((a, b) => {
            const aCatRank = a.in_master_catalog ? 0 : 1;
            const bCatRank = b.in_master_catalog ? 0 : 1;
            if (aCatRank !== bCatRank) return aCatRank - bCatRank;
            const aNo = Number(a.item_no) || 9999;
            const bNo = Number(b.item_no) || 9999;
            if (aNo !== bNo) return aNo - bNo;
            return String(a.sku || '').localeCompare(String(b.sku || ''), 'en', { numeric: true });
        });

        const syncedProfiles = sortEntries(Array.from(groupedProfiles.values())).map(entry => {
            const locStr = entry.rack_locations.length > 0
                ? entry.rack_locations.map(l => `${l.rack_code}·${l.tier_label}(${l.qty})`).join(', ')
                : 'Unassigned';
            return window.ERPState._computeInventoryStatus({
                ...entry,
                location: locStr
            });
        });

        const syncedParts = sortEntries(Array.from(groupedParts.values())).map(entry =>
            window.ERPState._computeInventoryStatus(entry)
        );

        const syncedAll = [...syncedProfiles, ...syncedParts];
        if (syncedAll.length === 0) return 0;

        // Preserve any manually added custom Parts/Profiles that don't collide by SKU
        const syncedSkuSet = new Set(syncedAll.map(i => String(i.sku).trim().toUpperCase()));
        const extraLocalItems = (window.ERPState.inventory || []).filter(i => {
            if (i.source_3d || i.source_part_db) return false;
            const k = String(i.sku || '').trim().toUpperCase();
            return k && !syncedSkuSet.has(k);
        });

        const mergedFinal = [...syncedProfiles, ...syncedParts, ...extraLocalItems];
        window.ERPState.inventory = mergedFinal;
        persistSeparatedLocalStores(mergedFinal);
        window.ERPState.saveAll({ source: '3d-map-db-sync', count: syncedAll.length, silentUi: Boolean(options.silentUi) });
        updateSidebarInventoryBadge();
        return syncedAll.length;
    }

    function syncFromLocal3dStorageToErp(options = {}) {
        try {
            let blocks = [];
            const raw3d = localStorage.getItem(STORAGE_KEY_3D_MAP);
            if (raw3d) {
                const parsed3d = JSON.parse(raw3d);
                blocks = Array.isArray(parsed3d) ? parsed3d : (parsed3d && Array.isArray(parsed3d.blocks) ? parsed3d.blocks : []);
            }

            let catalogItems = [];
            const rawCat = localStorage.getItem(STORAGE_KEY_3D_CATALOG);
            if (rawCat) {
                const parsedCat = JSON.parse(rawCat);
                catalogItems = Array.isArray(parsedCat) ? parsedCat : (parsedCat && Array.isArray(parsedCat.items) ? parsedCat.items : []);
            }

            if (!blocks.length && !catalogItems.length) return 0;
            return apply3dBlocksAndCatalogToErpState(blocks, catalogItems, {
                includeUnplacedCatalog: true,
                silentUi: Boolean(options.silentUi)
            });
        } catch (err) {
            console.warn('[InventoryModule] Local 3D storage sync error:', err);
            return 0;
        }
    }

    async function syncFromSupabase3dMapDatabase(options = {}) {
        const silent = Boolean(options.silent);
        if (uiState.isSyncing3dDb) return 0;
        if (activeSkuSyncCount > 0 || pendingSkuSyncPayloads.size > 0) return 0;
        uiState.isSyncing3dDb = true;

        try {
            let sbClient = window.erpSupabaseClient;
            if (!sbClient && window.supabase && typeof window.supabase.createClient === 'function' && typeof DEFAULT_SUPABASE_CONFIG !== 'undefined') {
                sbClient = window.supabase.createClient(DEFAULT_SUPABASE_CONFIG.url, DEFAULT_SUPABASE_CONFIG.key);
                window.erpSupabaseClient = sbClient;
            }

            if (sbClient) {
                const [rackRes, profRes, invRes, profCatRes, partCatRes, legacyCatRes, partCloudRes] = await Promise.all([
                    sbClient.from('racks').select('*').order('sort_order', { ascending: true }),
                    sbClient.from('profiles').select('*').range(0, 4999),
                    sbClient.from('rack_inventory').select('*').range(0, 4999),
                    sbClient.from('profile_catalog').select('*').order('item_no', { ascending: true }).range(0, 4999),
                    sbClient.from('part_catalog').select('*').order('item_no', { ascending: true }).range(0, 4999),
                    sbClient.from('catalog_items').select('*').order('item_no', { ascending: true }).range(0, 4999),
                    sbClient.from('erp_settings').select('setting_value').eq('setting_key', PART_SETTINGS_CLOUD_KEY).maybeSingle()
                ]);

                if (activeSkuSyncCount > 0 || pendingSkuSyncPayloads.size > 0) {
                    uiState.isSyncing3dDb = false;
                    return 0;
                }

                uiState.splitDbStatus.profileCatalogReady = !profCatRes.error;
                uiState.splitDbStatus.partCatalogReady = !partCatRes.error;

                const hasRacks = !rackRes.error && Array.isArray(rackRes.data) && rackRes.data.length > 0;
                const hasProfileCatalog = !profCatRes.error && Array.isArray(profCatRes.data) && profCatRes.data.length > 0;
                const hasPartCatalog = !partCatRes.error && Array.isArray(partCatRes.data) && partCatRes.data.length > 0;
                const hasLegacyCatalog = !legacyCatRes.error && Array.isArray(legacyCatRes.data) && legacyCatRes.data.length > 0;
                const cloudFallbackParts = (!partCloudRes.error && partCloudRes.data && Array.isArray(partCloudRes.data.setting_value))
                    ? partCloudRes.data.setting_value
                    : [];

                if (hasRacks || hasProfileCatalog || hasPartCatalog || hasLegacyCatalog || cloudFallbackParts.length > 0) {
                    const profMap = new Map();
                    (profRes.data || []).forEach(pr => {
                        if (pr && pr.code) profMap.set(String(pr.code).trim().toUpperCase(), pr);
                    });

                    const invByRack = new Map();
                    (invRes.data || []).forEach(inv => {
                        if (!inv || !inv.rack_id) return;
                        if (!invByRack.has(inv.rack_id)) invByRack.set(inv.rack_id, []);
                        const master = profMap.get(String(inv.profile_code || '').trim().toUpperCase());
                        const rawCode = String(master ? master.code : inv.profile_code || '').trim();
                        const cleanCode = rawCode.startsWith('__AUTO__') ? '' : rawCode;
                        invByRack.get(inv.rack_id).push({
                            _invId: inv.id,
                            dbCode: rawCode,
                            tier: Number(inv.tier) || 1,
                            code: cleanCode,
                            name: master ? master.name : cleanCode,
                            length: master ? master.length : '-',
                            color: master ? master.color : '-',
                            material: master ? master.material : 'A6063-T5',
                            layer: inv.layer_label || `L${Number(inv.tier) || 1}`,
                            qty: Number(inv.qty) || 0,
                            minQty: (inv.min_qty !== undefined && inv.min_qty !== null)
                                ? Number(inv.min_qty)
                                : (master && master.default_min_qty !== undefined ? Number(master.default_min_qty) : 0)
                        });
                    });

                    const blocks = (rackRes.data || []).map(r => ({
                        id: r.id,
                        fac: r.fac,
                        floor: r.floor,
                        codeLabel: r.code_label || r.id,
                        name: r.name || r.id,
                        desc: r.description || '',
                        pos: { x: Number(r.pos_x) || 0, y: Number(r.pos_y) || 0, z: Number(r.pos_z) || 0 },
                        size: { w: Number(r.size_w) || 2, h: Number(r.size_h) || 2.5, d: Number(r.size_d) || 8 },
                        status: 'normal',
                        tiers: Number(r.tiers) || 1,
                        profiles: invByRack.get(r.id) || []
                    }));

                    // Resolve Profile DB source: prefer dedicated public.profile_catalog, fallback to legacy catalog_items (PROFILE)
                    const rawProfileRows = hasProfileCatalog
                        ? profCatRes.data
                        : (hasLegacyCatalog
                            ? legacyCatRes.data.filter(c => String(c.item_type || 'PROFILE').toUpperCase() !== 'PART')
                            : []);
                    const normalizedProfilesList = rawProfileRows.map((c, idx) => normalize3dCatalogRow(c, idx + 1, 'PROFILE')).filter(Boolean);

                    // Resolve Part DB source: prefer dedicated public.part_catalog, fallback to erp_settings[part_inventory_db_v1] + legacy catalog_items (PART)
                    let normalizedPartsList = [];
                    if (hasPartCatalog) {
                        normalizedPartsList = partCatRes.data.map((c, idx) => normalize3dCatalogRow(c, idx + 1, 'PART')).filter(Boolean);
                    } else {
                        const partMap = new Map();
                        if (hasLegacyCatalog) {
                            legacyCatRes.data
                                .filter(c => String(c.item_type || '').toUpperCase() === 'PART')
                                .forEach((c, idx) => {
                                    const n = normalize3dCatalogRow(c, idx + 1, 'PART');
                                    if (n) partMap.set(n.code.toUpperCase(), n);
                                });
                        }
                        cloudFallbackParts.forEach((c, idx) => {
                            const n = normalize3dCatalogRow(c, idx + 1, 'PART');
                            if (n) partMap.set(n.code.toUpperCase(), { ...(partMap.get(n.code.toUpperCase()) || {}), ...n, type: 'PART' });
                        });
                        normalizedPartsList = Array.from(partMap.values());
                    }

                    // Sync localStorage only when the 3D Map / Full Inventory iframe isn't actively open
                    if (!is3dIframeView()) {
                        try {
                            if (blocks.length > 0) {
                                localStorage.setItem(STORAGE_KEY_3D_MAP, JSON.stringify({
                                    revision: 1,
                                    dirty: false,
                                    blocks: blocks
                                }));
                            }
                            const combinedCatalogFor3d = [...normalizedProfilesList, ...normalizedPartsList];
                            if (combinedCatalogFor3d.length > 0) {
                                localStorage.setItem(STORAGE_KEY_3D_CATALOG, JSON.stringify({
                                    revision: 1,
                                    dirty: false,
                                    items: combinedCatalogFor3d
                                }));
                            }
                        } catch (_) {}
                    }

                    const profUniqueNos = new Set(normalizedProfilesList.map(c => c.no)).size;

                    const count = apply3dBlocksAndCatalogToErpState(blocks, normalizedProfilesList, {
                        includeUnplacedCatalog: true,
                        partCatalogItems: normalizedPartsList,
                        fromSupabase: true,
                        silentUi: true
                    });
                    uiState.last3dSyncAt = new Date().toLocaleTimeString('en-AU');
                    const dbModeLabel = (uiState.splitDbStatus.profileCatalogReady && uiState.splitDbStatus.partCatalogReady)
                        ? 'Split DB Active'
                        : 'Split Mode (Fallback)';
                    uiState.last3dSyncMessage = `${dbModeLabel} · Profiles: ${normalizedProfilesList.length}${profUniqueNos ? ` (${profUniqueNos} Nos)` : ''} · Parts: ${normalizedPartsList.length} · Racks: ${blocks.length}`;
                    uiState.isSyncing3dDb = false;
                    if (!is3dIframeView()) {
                        renderInventoryView();
                    }
                    return count;
                }
            }

            // Fallback 1: check localStorage 3D map data
            const localCount = syncFromLocal3dStorageToErp({ silentUi: true });
            if (localCount > 0) {
                uiState.last3dSyncAt = new Date().toLocaleTimeString('en-AU');
                uiState.last3dSyncMessage = `3D Map Storage Synced (${localCount} Codes)`;
                uiState.isSyncing3dDb = false;
                if (!is3dIframeView()) {
                    renderInventoryView();
                }
                return localCount;
            }

            // Fallback 2: load from inventory3d/data.json
            const res = await fetch(`inventory3d/data.json?t=${Date.now()}`, { cache: 'no-store' });
            if (res.ok) {
                const json = await res.json();
                const blocks = Array.isArray(json) ? json : (Array.isArray(json.blocks) ? json.blocks : []);
                const catalog = Array.isArray(json.catalog) ? json.catalog : [];
                if (blocks.length > 0 || catalog.length > 0) {
                    const count = apply3dBlocksAndCatalogToErpState(blocks, catalog, {
                        includeUnplacedCatalog: true,
                        silentUi: true
                    });
                    uiState.last3dSyncAt = new Date().toLocaleTimeString('en-AU');
                    uiState.last3dSyncMessage = `3D Map Default Data Synced (${blocks.length} Racks · ${count} Codes)`;
                    uiState.isSyncing3dDb = false;
                    if (!is3dIframeView()) {
                        renderInventoryView();
                    }
                    return count;
                }
            }
        } catch (err) {
            console.warn('[InventoryModule] 3D Map Supabase sync fallback:', err);
            const fallbackCount = syncFromLocal3dStorageToErp({ silentUi: true });
            if (fallbackCount > 0) {
                uiState.isSyncing3dDb = false;
                if (!is3dIframeView()) {
                    renderInventoryView();
                }
                return fallbackCount;
            }
        }

        uiState.isSyncing3dDb = false;
        if (!silent && !is3dIframeView()) renderInventoryView();
        return 0;
    }

    // ============================================================
    // 1. Unified Data Access via window.ERPState (Clean Empty Default)
    // ============================================================

    function getInventoryItems() {
        if (window.ERPState && typeof window.ERPState.getInventory === 'function') {
            const list = window.ERPState.getInventory() || [];
            return list.map(enrichInventoryItem);
        }
        if (window.ERPState && Array.isArray(window.ERPState.inventory)) {
            return window.ERPState.inventory.map(enrichInventoryItem);
        }
        return [];
    }

    function enrichInventoryItem(item) {
        const stock = Number(item.stock_qty ?? 0);
        const min = Number(item.min_qty ?? 10);
        const cost = Number(item.unit_cost ?? 0);
        const supplierId = item.supplier_card_id || '';
        return {
            ...item,
            stock_qty: Number(stock.toFixed(2)),
            min_qty: Number(min.toFixed(2)),
            unit_cost: Number(cost.toFixed(2)),
            supplier_card_id: supplierId,
            supplier_name: item.supplier_name || getSupplierName(supplierId),
            product_lines: Array.isArray(item.product_lines) ? item.product_lines : inferProductLinesForSku(item.sku, item.name)
        };
    }

    function inferProductLinesForSku(sku = '', name = '') {
        const s = `${sku} ${name}`.toUpperCase();
        if (s.includes('LOU') || s.includes('LIN-24V')) return ['Louvre'];
        if (s.includes('OZT') || s.includes('502') || s.includes('85IO')) return ['OZTECH', 'Louvre'];
        if (s.includes('ZIP') || s.includes('94M')) return ['TruScreen'];
        if (s.includes('FAA')) return ['FAA'];
        if (s.includes('S86')) return ['Genius', 'TruScreen'];
        if (s.includes('95M') || s.includes('25STD') || s.includes('CAS-95') || s.includes('ROL-63')) return ['WA', 'Genius'];
        if (s.includes('DIC-ACR') || s.includes('CAS-135') || s.includes('ROL-78')) return ['FAA', 'TruScreen'];
        return ['FAA', 'WA', 'OZTECH', 'Genius', 'TruScreen', 'Louvre'];
    }

    function getSupplierList() {
        const fallback = [
            { card_id: 'SP2000101', name: 'Somfy / Alpha Motors AU' },
            { card_id: 'SP2000102', name: 'Western Powder Coating Pty Ltd' }
        ];
        if (window.ERPState && typeof window.ERPState.getSuppliers === 'function') {
            const list = window.ERPState.getSuppliers();
            if (Array.isArray(list) && list.length > 0) {
                return list.map(s => ({ card_id: s.card_id, name: s.name }));
            }
        }
        return fallback;
    }

    function getSupplierName(cardId) {
        if (!cardId) return '-';
        if (window.ERPState && typeof window.ERPState.getContactByCardId === 'function') {
            const c = window.ERPState.getContactByCardId(cardId);
            if (c && c.name) return c.name;
        }
        if (cardId === 'SP2000102') return 'Western Powder Coating Pty Ltd';
        if (cardId === 'SP2000101') return 'Somfy / Alpha Motors AU';
        return cardId;
    }

    function getInventoryTransactions() {
        if (window.ERPState && typeof window.ERPState.getInventoryTransactions === 'function') {
            const txList = window.ERPState.getInventoryTransactions() || [];
            return txList.map(normalizeTxEntry);
        }
        if (window.ERPState && Array.isArray(window.ERPState.inventoryTx)) {
            return window.ERPState.inventoryTx.map(normalizeTxEntry);
        }
        return [];
    }

    function normalizeTxEntry(tx) {
        const delta = Number(tx.qty_change ?? 0);
        const after = Number(tx.after_qty ?? tx.stock_after ?? 0);
        const before = tx.before_qty !== undefined
            ? Number(tx.before_qty)
            : Number((after - delta).toFixed(2));
        const rawType = String(tx.tx_type || tx.type || 'JOB_DEDUCT').toUpperCase();
        let canonicalType = 'JOB_DEDUCT';
        if (rawType.includes('RESTOCK') || rawType.includes('IN') || (rawType === 'ADJUST' && delta > 0)) {
            canonicalType = 'RESTOCK';
        } else if (rawType.includes('MANUAL') || (rawType === 'ADJUST' && delta <= 0)) {
            canonicalType = 'MANUAL_ADJ';
        } else {
            canonicalType = 'JOB_DEDUCT';
        }

        let product = tx.product_code || tx.product || '';
        if (!product && window.ERPState) {
            const refJob = (window.ERPState.jobs || []).find(j => j.job_no === tx.ref_job_no);
            const refOrd = (window.ERPState.orders || []).find(o => o.order_no === tx.ref_order_no);
            product = (refJob && refJob.product_code) || (refOrd && refOrd.product_code) || inferProductFromNotes(tx.notes, tx.sku);
        }

        return {
            id: tx.id || `tx-${Date.now()}`,
            created_at: tx.created_at || new Date().toISOString(),
            timestamp: formatAuDateTime(tx.created_at),
            tx_type: canonicalType,
            raw_type: rawType,
            sku: tx.sku || '-',
            item_name: tx.item_name || tx.part_name || '-',
            qty_change: Number(delta.toFixed(2)),
            before_qty: Number(before.toFixed(2)),
            after_qty: Number(after.toFixed(2)),
            unit: tx.unit || 'ea',
            ref_job_no: tx.ref_job_no || tx.job_id || '-',
            ref_order_no: tx.ref_order_no || tx.order_no || '-',
            product_code: product || 'Multi',
            performed_by: tx.performed_by || tx.operator || 'Auto-BOM',
            notes: tx.notes || tx.note || ''
        };
    }

    function inferProductFromNotes(notes = '', sku = '') {
        const str = `${notes} ${sku}`.toUpperCase();
        for (const p of PRODUCT_LINES) {
            if (str.includes(p.toUpperCase())) return p;
        }
        if (str.includes('LOU')) return 'Louvre';
        if (str.includes('ZIP') || str.includes('94M')) return 'TruScreen';
        if (str.includes('OZT') || str.includes('502')) return 'OZTECH';
        return 'FAA';
    }

    function isItemLowStockAlert(item) {
        const s = Number(item.stock_qty || 0);
        const m = Number(item.min_qty || 0);
        const hasRacks = Array.isArray(item.rack_locations) && item.rack_locations.length > 0;
        if (!hasRacks && s === 0 && m === 0) return false;
        return m > 0 ? s <= m : (hasRacks && s <= 0);
    }

    function is3dIframeView() {
        return uiState.activeMainView === '3d-map' || uiState.activeMainView === 'full-inventory';
    }

    function updateSidebarInventoryBadge() {
        const items = getInventoryItems();
        const profileItems = items.filter(i => (i.item_type || 'PROFILE') === 'PROFILE');
        const profileCount = profileItems.length;
        const fullInvCount = profileItems.filter(i => (Array.isArray(i.rack_locations) && i.rack_locations.length > 0) || Number(i.stock_qty) > 0).length;
        const partCount = items.filter(i => i.item_type === 'PART').length;
        const lowCount = items.filter(isItemLowStockAlert).length;
        const badgeEl = document.getElementById('navBadgeInventory');
        if (badgeEl) {
            badgeEl.textContent = lowCount > 0 ? `${lowCount} Low` : String(items.length);
            if (lowCount > 0) {
                badgeEl.classList.add('badge-alert');
            } else {
                badgeEl.classList.remove('badge-alert');
            }
        }
        const statusBadgeEl = document.getElementById('navBadgeInvStatus');
        if (statusBadgeEl) {
            statusBadgeEl.textContent = String(items.length);
        }
        const fullBadgeEl = document.getElementById('navBadgeInvFull');
        if (fullBadgeEl) {
            fullBadgeEl.textContent = String(fullInvCount);
        }
        const profBadgeEl = document.getElementById('navBadgeInvProfiles');
        if (profBadgeEl) {
            profBadgeEl.textContent = String(profileCount);
        }
        const partBadgeEl = document.getElementById('navBadgeInvParts');
        if (partBadgeEl) {
            partBadgeEl.textContent = String(partCount);
        }
    }

    // ============================================================
    // 2. Automatic BOM Part Deduction on Work Order Creation
    // ============================================================

    function normalizeJobOrOrderInput(jobOrOrder = {}) {
        return {
            ...jobOrOrder,
            id: jobOrOrder.id || ('job-' + Date.now()),
            job_no: jobOrOrder.job_no || jobOrOrder.job_id || jobOrOrder.jobId || `JOB-2026-${Math.floor(5100 + Math.random() * 899)}`,
            order_no: jobOrOrder.order_no || jobOrOrder.order_id || jobOrOrder.orderNo || `ORD-2026-${Math.floor(1100 + Math.random() * 899)}`,
            product_code: jobOrOrder.product_code || jobOrOrder.product || jobOrOrder.product_type || 'FAA',
            width_mm: Number(jobOrOrder.width_mm || jobOrOrder.width || 3600) || 3600,
            drop_mm: Number(jobOrOrder.drop_mm || jobOrOrder.drop || jobOrOrder.projection || 2500) || 2500,
            qty: Math.max(1, parseInt(jobOrOrder.qty || jobOrOrder.quantity || 1, 10) || 1),
            motor_type: jobOrOrder.motor_type || jobOrOrder.motor || 'Somfy RTS 50Nm + Situo 1 Remote',
            frame_color: jobOrOrder.frame_color || jobOrOrder.color || 'Dulux Monument Matt'
        };
    }

    function calculateBOMForJob(jobOrOrder = {}) {
        const normalized = normalizeJobOrOrderInput(jobOrOrder);
        if (window.ERPState && typeof window.ERPState.calculateBomRequirements === 'function') {
            return window.ERPState.calculateBomRequirements(normalized);
        }
        return [];
    }

    /**
     * Automatically deducts required BOM parts from factory stock when a Work Order (Job Sheet) is created.
     * Records a Stock Movement / Deduction Log entry with Job ID and Order number.
     * Returns an Array of deducted items (with .success, .deductedItems, .shortages attached for object callers).
     */
    function deductPartsForJob(jobOrOrder = {}, bomOrOptions = {}) {
        if (!jobOrOrder || typeof jobOrOrder !== 'object') {
            const empty = [];
            empty.success = false;
            empty.deductedItems = [];
            empty.shortages = [];
            return empty;
        }

        const options = (!Array.isArray(bomOrOptions) && bomOrOptions && typeof bomOrOptions === 'object')
            ? bomOrOptions
            : {};

        const normalized = normalizeJobOrOrderInput(jobOrOrder);
        if (options.force) {
            normalized.bom_deducted = false;
        }

        let result = { deductedItems: [], shortages: [] };
        if (window.ERPState && typeof window.ERPState.deductBomForJob === 'function') {
            result = window.ERPState.deductBomForJob(normalized);
        }

        const invMap = {};
        getInventoryItems().forEach(i => { invMap[i.sku] = i; });

        const formattedArray = (result.deductedItems || []).map(d => {
            const invItem = invMap[d.sku] || {};
            return {
                sku: d.sku,
                name: d.name || invItem.name || d.sku,
                category: invItem.category || 'Factory Part',
                unit: d.unit || invItem.unit || 'ea',
                qty_required: d.deducted_qty,
                required_qty: d.deducted_qty,
                deducted_qty: d.deducted_qty,
                before_qty: d.before_qty,
                after_qty: d.after_qty,
                status: t('Deducted', '차감완료')
            };
        });

        formattedArray.success = true;
        formattedArray.job_no = normalized.job_no;
        formattedArray.order_no = normalized.order_no;
        formattedArray.deductedItems = formattedArray;
        formattedArray.deductions = formattedArray;
        formattedArray.shortages = result.shortages || [];

        // Push BOM deductions back to the shared 3D Map Supabase DB (rack_inventory)
        (result.deductedItems || []).forEach(d => {
            if (d.sku && d.after_qty !== undefined) {
                const itm = getInventoryItems().find(i => i.sku === d.sku);
                syncExactSkuTo3dSupabase(d.sku, Number(d.after_qty) || 0, itm ? Number(itm.min_qty) || 0 : 0);
            }
        });

        updateSidebarInventoryBadge();
        if (!is3dIframeView()) renderInventoryView();
        return formattedArray;
    }

    // ============================================================
    // 3. Inventory CRUD & Guaranteed Two-Way 3D Map Supabase Sync
    // ============================================================

    let erp3dRealtimeChannel = null;
    let erp3dRealtimeTimer = null;
    let isPushingErpTo3dDb = false;
    let activeSkuSyncCount = 0;
    const pendingSkuSyncPayloads = new Map();
    const runningSkuWorkers = new Set();
    let dbSaveToastTimer = null;

    function showDbSyncToast(message, variant = 'success') {
        let toastEl = document.getElementById('erpInv3dDbSyncToast');
        if (!toastEl) {
            toastEl = document.createElement('div');
            toastEl.id = 'erpInv3dDbSyncToast';
            toastEl.style.cssText = 'position:fixed;bottom:22px;right:24px;z-index:9990;padding:10px 16px;border-radius:10px;font-size:12.5px;font-weight:700;box-shadow:0 10px 28px rgba(15,23,42,0.28);transition:opacity 0.25s ease,transform 0.25s ease;pointer-events:none;display:flex;align-items:center;gap:8px;';
            document.body.appendChild(toastEl);
        }
        if (variant === 'saving') {
            toastEl.style.background = '#0f172a';
            toastEl.style.color = '#38bdf8';
            toastEl.style.border = '1px solid #38bdf8';
        } else if (variant === 'error') {
            toastEl.style.background = '#7f1d1d';
            toastEl.style.color = '#fecaca';
            toastEl.style.border = '1px solid #f87171';
        } else {
            toastEl.style.background = '#064e3b';
            toastEl.style.color = '#a7f3d0';
            toastEl.style.border = '1px solid #10b981';
        }
        toastEl.textContent = message;
        toastEl.style.opacity = '1';
        toastEl.style.transform = 'translateY(0)';

        const badgeSpan = document.getElementById('invHeaderSyncStatusBadge');
        if (badgeSpan) {
            badgeSpan.textContent = `✓ ${message}`;
        }

        if (dbSaveToastTimer) clearTimeout(dbSaveToastTimer);
        dbSaveToastTimer = setTimeout(() => {
            if (toastEl) {
                toastEl.style.opacity = '0';
                toastEl.style.transform = 'translateY(12px)';
            }
        }, variant === 'error' ? 5000 : 2600);
    }

    function get3dSupabaseClient() {
        if (window.erpSupabaseClient) return window.erpSupabaseClient;
        if (window.supabase && typeof window.supabase.createClient === 'function' && typeof DEFAULT_SUPABASE_CONFIG !== 'undefined') {
            window.erpSupabaseClient = window.supabase.createClient(DEFAULT_SUPABASE_CONFIG.url, DEFAULT_SUPABASE_CONFIG.key);
            return window.erpSupabaseClient;
        }
        return null;
    }

    function generate3dInvRowId() {
        if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
            return crypto.randomUUID();
        }
        return `inv-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
    }

    function updateLocal3dStorageOptimistic(sku, safeQty, safeMin, preferredRackId = '', preferredTier = 1, itemMeta = null) {
        try {
            const raw3d = localStorage.getItem(STORAGE_KEY_3D_MAP);
            if (!raw3d) return;
            const parsed = JSON.parse(raw3d);
            const blocks = Array.isArray(parsed) ? parsed : (parsed && Array.isArray(parsed.blocks) ? parsed.blocks : null);
            if (!blocks || blocks.length === 0) return;

            const skuUpper = String(sku || '').trim().toUpperCase();
            const matchingRefs = [];
            blocks.forEach(b => {
                (b.profiles || []).forEach(p => {
                    const pCode = String(p.code || '').trim().toUpperCase();
                    const pName = String(p.name || '').trim().toUpperCase();
                    if ((pCode && pCode === skuUpper) || (!pCode && pName === skuUpper)) {
                        matchingRefs.push({ block: b, profile: p });
                    }
                });
            });

            if (matchingRefs.length > 0) {
                if (preferredRackId && matchingRefs.length === 1 && matchingRefs[0].block.id !== preferredRackId) {
                    const targetBlk = blocks.find(b => b.id === preferredRackId);
                    if (targetBlk) {
                        const moved = { ...matchingRefs[0].profile, tier: preferredTier, layer: `L${preferredTier}`, qty: safeQty, minQty: safeMin };
                        matchingRefs[0].block.profiles = matchingRefs[0].block.profiles.filter(p => p !== matchingRefs[0].profile);
                        if (!Array.isArray(targetBlk.profiles)) targetBlk.profiles = [];
                        targetBlk.profiles.push(moved);
                    }
                } else {
                    const curTotal = matchingRefs.reduce((s, r) => s + (Number(r.profile.qty) || 0), 0);
                    const diff = safeQty - curTotal;
                    if (diff >= 0) {
                        matchingRefs[0].profile.qty = Math.max(0, (Number(matchingRefs[0].profile.qty) || 0) + diff);
                        if (preferredTier && matchingRefs.length === 1) {
                            matchingRefs[0].profile.tier = preferredTier;
                            matchingRefs[0].profile.layer = `L${preferredTier}`;
                        }
                    } else {
                        let toCut = Math.abs(diff);
                        matchingRefs.forEach(ref => {
                            const cur = Math.max(0, Number(ref.profile.qty) || 0);
                            const cut = Math.min(cur, toCut);
                            toCut -= cut;
                            ref.profile.qty = Math.max(0, cur - cut);
                        });
                    }
                    matchingRefs.forEach(ref => {
                        ref.profile.minQty = safeMin;
                    });
                }
            } else if (safeQty > 0 || preferredRackId) {
                const targetBlk = (preferredRackId && blocks.find(b => b.id === preferredRackId)) || blocks[0];
                if (targetBlk) {
                    if (!Array.isArray(targetBlk.profiles)) targetBlk.profiles = [];
                    const tierClamped = Math.min(Math.max(1, Number(preferredTier) || 1), Number(targetBlk.tiers) || 1);
                    targetBlk.profiles.push({
                        tier: tierClamped,
                        code: sku,
                        name: (itemMeta && itemMeta.name) || sku,
                        length: (itemMeta && itemMeta.length_mm && itemMeta.length_mm !== '-') ? `${String(itemMeta.length_mm).replace(/mm$/i, '')}mm` : '-',
                        color: (itemMeta && itemMeta.colour) || '-',
                        material: (itemMeta && itemMeta.material) || 'A6063-T5',
                        layer: `L${tierClamped}`,
                        qty: safeQty,
                        minQty: safeMin
                    });
                }
            }

            localStorage.setItem(STORAGE_KEY_3D_MAP, JSON.stringify({
                revision: (parsed && !Array.isArray(parsed) && Number(parsed.revision)) || 1,
                sourceHash: (parsed && !Array.isArray(parsed) && parsed.sourceHash) || null,
                dirty: false,
                blocks: blocks
            }));
        } catch (_) {}
    }

    function updateErpItemLocationsOptimistic(sku, safeQty, safeMin, preferredRackId = '', preferredTier = 1) {
        if (!window.ERPState || !Array.isArray(window.ERPState.inventory)) return;
        const skuUpper = String(sku || '').trim().toUpperCase();
        const idx = window.ERPState.inventory.findIndex(i => String(i.sku || '').trim().toUpperCase() === skuUpper);
        if (idx === -1) return;

        const item = { ...window.ERPState.inventory[idx] };
        const locs = Array.isArray(item.rack_locations) ? item.rack_locations.map(l => ({ ...l })) : [];

        if (locs.length > 0) {
            if (preferredRackId && locs.length === 1) {
                const rackInfo = uiState.racks3dList.find(r => r.id === preferredRackId);
                locs[0].rack_id = preferredRackId;
                locs[0].rack_code = rackInfo ? rackInfo.codeLabel : preferredRackId;
                locs[0].tier = preferredTier || 1;
                locs[0].tier_label = `L${preferredTier || 1}`;
                locs[0].qty = safeQty;
            } else {
                const curSum = locs.reduce((s, l) => s + (Number(l.qty) || 0), 0);
                const diff = safeQty - curSum;
                if (diff >= 0) {
                    locs[0].qty = Math.max(0, (Number(locs[0].qty) || 0) + diff);
                } else {
                    let toCut = Math.abs(diff);
                    locs.forEach(l => {
                        const cur = Math.max(0, Number(l.qty) || 0);
                        const cut = Math.min(cur, toCut);
                        toCut -= cut;
                        l.qty = Math.max(0, cur - cut);
                    });
                }
            }
        } else if (safeQty > 0 || preferredRackId) {
            const chosenRackId = preferredRackId || (uiState.racks3dList[0] && uiState.racks3dList[0].id) || 'C-1F-A1';
            const rackInfo = uiState.racks3dList.find(r => r.id === chosenRackId);
            const tNum = Math.max(1, Number(preferredTier) || 1);
            locs.push({
                inv_row_id: '',
                db_profile_code: sku,
                rack_id: chosenRackId,
                rack_code: rackInfo ? rackInfo.codeLabel : chosenRackId,
                fac: rackInfo ? rackInfo.fac : 'Fac C',
                floor: rackInfo ? rackInfo.floor : 'GROUND',
                tier: tNum,
                tier_label: `L${tNum}`,
                qty: safeQty
            });
        }

        item.stock_qty = safeQty;
        item.min_qty = safeMin;
        item.rack_locations = locs;
        item.location = locs.length > 0
            ? locs.map(l => `${l.rack_code}·${l.tier_label}(${l.qty})`).join(', ')
            : 'Unassigned';

        window.ERPState.inventory[idx] = window.ERPState._computeInventoryStatus(item);
        window.ERPState.saveAll({ source: '3d-map-db-sync', silentUi: true });
    }

    function isMissingColumnError(err) {
        if (!err) return false;
        const code = String(err.code || '').toUpperCase();
        const msg = String(err.message || '').toLowerCase();
        return code === 'PGRST204' || code === '42703' || msg.includes('could not find the') || msg.includes('column') && msg.includes('does not exist');
    }

    function buildPartCatalogDbRow(p, fallbackNo = 1, includeNewCols = true, allowEmptyImg = true) {
        const now = new Date().toISOString();
        const sizeClean = String((p.size && p.size !== '-') ? p.size : ((p.length_mm && p.length_mm !== '-') ? p.length_mm : (p.length || ''))).trim();
        const colClean = String((p.colour && p.colour !== '-') ? p.colour : '').trim();
        const partSubtype = inferPartSubtype(p, p.sku || p.code);
        const imgVal = String(p.img || '').trim();
        const base = {
            code: String(p.sku || p.code || '').trim(),
            item_no: (Number(p.item_no ?? p.no) && Number(p.item_no ?? p.no) < 9999) ? Number(p.item_no ?? p.no) : fallbackNo,
            product: String(p.product_group ?? p.product ?? '').toUpperCase(),
            category: String(p.category || 'Hardware & Brackets'),
            made_in: String(p.made_in ?? p.madeIn ?? ''),
            active: String(p.active || 'YES').toUpperCase() === 'NO' ? 'NO' : 'YES',
            manufacture: String(p.manufacture || ''),
            part_name_eng: String(p.name ?? p.part_name_eng ?? p.partNameEng ?? p.sku ?? p.code ?? ''),
            oztech_name: String(p.oztech_name ?? p.oztechName ?? ''),
            colour: colClean,
            length: sizeClean,
            unit: String(p.unit || (window.GSWORLD_PART_CODE_UTILS ? window.GSWORLD_PART_CODE_UTILS.inferUnitFromPartSize(sizeClean) : 'EA')),
            stock_qty: Math.max(0, Number(p.stock_qty) || 0),
            min_qty: Math.max(0, Number(p.min_qty) || 0),
            unit_cost: Number(p.unit_cost) || 15,
            location: String(p.location || 'Parts Shelf'),
            updated_at: now
        };
        if (imgVal || allowEmptyImg) {
            base.img = imgVal;
        }
        if (includeNewCols) {
            base.size = sizeClean;
            base.part_type = partSubtype;
        }
        return base;
    }

    function extractMissingColumnName(err) {
        if (!err) return '';
        const msg = String(err.message || err.details || '');
        const m1 = msg.match(/Could not find the ['"]([^'"]+)['"] column/i);
        if (m1 && m1[1]) return m1[1];
        const m2 = msg.match(/column\s+["']?([a-zA-Z0-9_]+)["']?\s+of relation/i);
        if (m2 && m2[1]) return m2[1];
        const m3 = msg.match(/column\s+["']?([a-zA-Z0-9_]+)["']?\s+does not exist/i);
        if (m3 && m3[1]) return m3[1];
        return '';
    }

    async function upsertPartCatalogRowsResilient(sbClient, rawRows) {
        if (!sbClient || !Array.isArray(rawRows) || rawRows.length === 0) {
            return { ok: true, missingTable: false, error: null };
        }
        // Deduplicate by code within payload (last row wins) so Postgres ON CONFLICT never hits duplicate key in batch
        const dedup = new Map();
        rawRows.forEach(r => {
            if (r && r.code) dedup.set(String(r.code).trim(), { ...r, code: String(r.code).trim() });
        });
        let rows = Array.from(dedup.values());
        const strippedCols = new Set();

        for (let attempt = 0; attempt < 8; attempt++) {
            let batchErr = null;
            for (let i = 0; i < rows.length; i += 100) {
                const { error } = await sbClient.from('part_catalog').upsert(rows.slice(i, i + 100), { onConflict: 'code' });
                if (error) {
                    batchErr = error;
                    break;
                }
            }
            if (!batchErr) {
                return { ok: true, missingTable: false, error: null };
            }
            if (isMissingTableError(batchErr)) {
                return { ok: false, missingTable: true, error: batchErr };
            }
            if (isMissingColumnError(batchErr)) {
                const missingCol = extractMissingColumnName(batchErr);
                if (missingCol && !strippedCols.has(missingCol)) {
                    strippedCols.add(missingCol);
                    rows = rows.map(r => {
                        const copy = { ...r };
                        delete copy[missingCol];
                        return copy;
                    });
                    continue;
                }
                // Fallback: strip optional extended columns together once
                if (!strippedCols.has('__compat__')) {
                    strippedCols.add('__compat__');
                    const optionalCols = ['supplier_card_id', 'size', 'part_type', 'mold_no', 'weight', 'unit_cost', 'category', 'location', 'stock_qty', 'min_qty', 'unit'];
                    rows = rows.map(r => {
                        const copy = { ...r };
                        optionalCols.forEach(c => { delete copy[c]; });
                        return copy;
                    });
                    continue;
                }
            }
            return { ok: false, missingTable: false, error: batchErr };
        }
        return { ok: false, missingTable: false, error: new Error('Exceeded column fallback retries for part_catalog') };
    }

    async function replacePartDatabaseWithMasterList(options = {}) {
        const masterList = Array.isArray(window.GSWORLD_PART_MASTER_LIST) ? window.GSWORLD_PART_MASTER_LIST : [];
        const force = Boolean(options.force);
        const pushCloud = options.pushCloud !== false;
        const ver = window.GSWORLD_PART_MASTER_VERSION || '2026-12-07-empty-reset';

        if (!force && localStorage.getItem(STORAGE_KEY_PARTS_MASTER_VER) === ver) {
            return false;
        }

        // CRITICAL GUARD: On automatic init (force === false), NEVER overwrite existing parts in Supabase!
        // Prevents a fresh browser/cleared cache from wiping user-imported parts (e.g. 220 parts) back to 166!
        if (!force) {
            const sbGuard = get3dSupabaseClient();
            if (sbGuard) {
                try {
                    const [partCntRes, settingsRes] = await Promise.all([
                        sbGuard.from('part_catalog').select('code', { count: 'exact', head: true }),
                        sbGuard.from('erp_settings').select('setting_value').eq('setting_key', PART_SETTINGS_CLOUD_KEY).maybeSingle()
                    ]);
                    const remotePartCount = (!partCntRes.error && Number(partCntRes.count) > 0) ? Number(partCntRes.count) : 0;
                    const fallbackPartCount = (!settingsRes.error && settingsRes.data && Array.isArray(settingsRes.data.setting_value))
                        ? settingsRes.data.setting_value.length
                        : 0;
                    if (remotePartCount > 0 || fallbackPartCount > 0) {
                        try { localStorage.setItem(STORAGE_KEY_PARTS_MASTER_VER, ver); } catch (_) {}
                        return false;
                    }
                } catch (_) {}
            }
        }

        // 1. Replace all PART rows in window.ERPState.inventory (keep all PROFILE rows untouched)
        if (window.ERPState) {
            const existingProfiles = (window.ERPState.inventory || []).filter(i => (i.item_type || 'PROFILE') !== 'PART');
            const newPartItems = masterList.map((raw, idx) => {
                const cat = normalize3dCatalogRow(raw, idx + 1, 'PART');
                const skuKey = cat.code.toUpperCase();
                return window.ERPState._computeInventoryStatus({
                    id: `inv-part-${skuKey.replace(/[^A-Z0-9_-]/gi, '_')}`,
                    sku: cat.code,
                    item_no: cat.no,
                    name: cat.partNameEng,
                    oztech_name: cat.oztechName || '',
                    product_group: cat.product || 'FAA',
                    part_type: cat.partType || 'PART',
                    category: 'Hardware & Brackets',
                    item_type: 'PART',
                    db_source: 'part_catalog',
                    in_master_catalog: true,
                    active: cat.active || 'YES',
                    unit: cat.unit || 'EA',
                    stock_qty: 0,
                    min_qty: 0,
                    unit_cost: 15.00,
                    supplier_card_id: `${cat.manufacture || ''}${cat.manufacture && cat.madeIn ? ' · ' : ''}${cat.madeIn || ''}` || 'SP2000101',
                    supplier_name: `${cat.manufacture || 'Supplier'}${cat.madeIn ? ` (${cat.madeIn})` : ''}`,
                    made_in: cat.madeIn || '',
                    manufacture: cat.manufacture || '',
                    colour: cat.colour || '-',
                    size: cat.size || '-',
                    length_mm: '-',
                    material: 'Hardware / Component',
                    mold_no: '',
                    weight_kg: '',
                    img: cat.img || '',
                    product_lines: inferProductLinesFrom3dItem(cat.code, cat.partNameEng, cat.product),
                    rack_locations: [],
                    location: 'Parts Shelf',
                    source_3d: false,
                    source_part_db: true
                });
            });
            window.ERPState.inventory = [...existingProfiles, ...newPartItems];
            persistSeparatedLocalStores(window.ERPState.inventory);
            window.ERPState.saveAll({ source: 'parts-master-replace', count: newPartItems.length, silentUi: true });

            // Also update 3D Map local catalog cache (keep profiles, replace all parts)
            try {
                const rawCat = localStorage.getItem(STORAGE_KEY_3D_CATALOG);
                const parsedCat = rawCat ? JSON.parse(rawCat) : null;
                const prevItems = Array.isArray(parsedCat) ? parsedCat : (parsedCat && Array.isArray(parsedCat.items) ? parsedCat.items : []);
                const keptProfiles = prevItems.filter(it => String(it?.type || it?.item_type || 'PROFILE').toUpperCase() === 'PROFILE');
                const normalizedMasterFor3d = masterList.map((r, i) => normalize3dCatalogRow(r, i + 1, 'PART')).filter(Boolean);
                localStorage.setItem(STORAGE_KEY_3D_CATALOG, JSON.stringify({
                    revision: Date.now(),
                    dirty: false,
                    items: [...keptProfiles, ...normalizedMasterFor3d]
                }));
            } catch (_) {}
        }

        // 2. Replace all rows in Supabase public.part_catalog (and clear old PART rows in legacy catalog_items)
        if (pushCloud) {
            const sbClient = get3dSupabaseClient();
            if (sbClient) {
                if (force) showDbSyncToast(t(`Updating Part DB (${masterList.length} parts) in Supabase...`, `Supabase 파트 DB 업데이트 중 (${masterList.length}건)...`), 'saving');
                try {
                    const keepCodeSet = new Set(masterList.map(r => String(r.code).trim()));
                    const { data: existingRemoteParts, error: selErr } = await sbClient.from('part_catalog').select('code').range(0, 4999);
                    if (!selErr && Array.isArray(existingRemoteParts)) {
                        const staleCodes = existingRemoteParts.map(r => r.code).filter(c => c && !keepCodeSet.has(c));
                        for (let i = 0; i < staleCodes.length; i += 100) {
                            await sbClient.from('part_catalog').delete().in('code', staleCodes.slice(i, i + 100));
                        }
                    }

                    const fullRows = masterList.map((r, idx) => buildPartCatalogDbRow(r, idx + 1, true));
                    const upsertRes = await upsertPartCatalogRowsResilient(sbClient, fullRows);

                    if (upsertRes.missingTable) {
                        await syncAllPartsFallbackToErpSettings(sbClient);
                    } else if (upsertRes.ok) {
                        uiState.splitDbStatus.partCatalogReady = true;
                        // Remove stale PART rows from legacy catalog_items so old parts never leak back
                        try {
                            await sbClient.from('catalog_items').delete().eq('item_type', 'PART');
                        } catch (_) {}
                        // Also keep erp_settings fallback snapshot in sync (empty [] when reset)
                        try {
                            await syncAllPartsFallbackToErpSettings(sbClient);
                        } catch (_) {}
                    } else if (upsertRes.error) {
                        throw upsertRes.error;
                    }

                    localStorage.setItem(STORAGE_KEY_PARTS_MASTER_VER, ver);
                    if (force || masterList.length === 0) {
                        showDbSyncToast(
                            masterList.length === 0
                                ? t('Part DB initialized (0 parts — ready for fresh entry)', '파트 데이터베이스가 초기화되었습니다 (0건 · 새로 입력 가능)')
                                : t(`Part DB updated (${masterList.length} parts synced to Supabase)`, `파트 DB ${masterList.length}건 업데이트 및 Supabase 동기화 완료`),
                            'success'
                        );
                    }
                } catch (err) {
                    console.warn('[InventoryModule] Master part replacement cloud sync warning:', err);
                    if (force) {
                        showDbSyncToast(t('Updated locally; run supabase_parts_replace.sql in Supabase if needed.', '로컬 업데이트 완료 (필요 시 supabase_parts_replace.sql을 Supabase에서 실행하세요)'), 'error');
                    }
                }
            }
        } else {
            localStorage.setItem(STORAGE_KEY_PARTS_MASTER_VER, ver);
        }

        updateSidebarInventoryBadge();
        if (!is3dIframeView()) renderInventoryView();
        return true;
    }

    async function syncAllPartsFallbackToErpSettings(sbClient) {
        if (!sbClient) return;
        const allParts = getInventoryItems()
            .filter(i => i.item_type === 'PART')
            .map((p, idx) => ({
                ...buildPartCatalogDbRow(p, idx + 1, true),
                type: 'PART'
            }));
        await sbClient.from('erp_settings').upsert([{
            setting_key: PART_SETTINGS_CLOUD_KEY,
            setting_value: allParts,
            updated_at: new Date().toISOString()
        }], { onConflict: 'setting_key' });
    }

    async function executePartSupabaseSync(payload) {
        const { sku, targetQty, targetMinQty } = payload;
        const sbClient = get3dSupabaseClient();
        if (!sbClient) {
            showDbSyncToast(t('Supabase client unavailable', 'Supabase DB 연결을 확인해주세요'), 'error');
            return false;
        }
        const safeQty = Math.max(0, Number(targetQty) || 0);
        const safeMin = Math.max(0, Number(targetMinQty) || 0);
        const invItem = getInventoryItems().find(i => String(i.sku || '').trim().toUpperCase() === sku.toUpperCase());
        const existingParts = getInventoryItems().filter(i => i.item_type === 'PART');
        const nextPartNo = (invItem && Number(invItem.item_no) && Number(invItem.item_no) < 9999)
            ? Number(invItem.item_no)
            : (existingParts.reduce((mx, p) => Math.max(mx, (Number(p.item_no) < 9999 ? Number(p.item_no) : 0)), 0) + 1);

        const partObj = {
            ...(invItem || {}),
            sku,
            item_no: nextPartNo,
            stock_qty: safeQty,
            min_qty: safeMin
        };

        const partRow = buildPartCatalogDbRow(partObj, nextPartNo, true, Boolean(payload.allowEmptyImg));
        const upsertRes = await upsertPartCatalogRowsResilient(sbClient, [partRow]);
        if (!upsertRes.ok) {
            if (upsertRes.missingTable) {
                uiState.splitDbStatus.partCatalogReady = false;
                await syncAllPartsFallbackToErpSettings(sbClient);
                const iframe = document.getElementById('erpInventory3dIframe');
                if (iframe && iframe.contentWindow) {
                    try { iframe.contentWindow.postMessage({ type: 'ERP_PULL_SUPABASE_NOW' }, '*'); } catch (_) {}
                }
                return true;
            }
            throw upsertRes.error;
        }
        uiState.splitDbStatus.partCatalogReady = true;
        try { await syncAllPartsFallbackToErpSettings(sbClient); } catch (_) {}
        const iframe = document.getElementById('erpInventory3dIframe');
        if (iframe && iframe.contentWindow) {
            try { iframe.contentWindow.postMessage({ type: 'ERP_PULL_SUPABASE_NOW' }, '*'); } catch (_) {}
        }
        return true;
    }

    async function executeSingleSkuSupabaseSync(payload) {
        const { sku, targetQty, targetMinQty, preferredRackId, preferredTier } = payload;
        const invItem = getInventoryItems().find(i => String(i.sku || '').trim().toUpperCase() === sku.toUpperCase());

        // Route PART items strictly to the dedicated Part DB (public.part_catalog), NEVER to profiles/rack_inventory!
        if (payload.itemType === 'PART' || (invItem && invItem.item_type === 'PART')) {
            return executePartSupabaseSync(payload);
        }

        const sbClient = get3dSupabaseClient();
        if (!sbClient) {
            showDbSyncToast(t('Supabase client unavailable', 'Supabase DB 연결을 확인해주세요'), 'error');
            return false;
        }

        const safeQty = Math.max(0, Math.round(Number(targetQty) || 0));
        const safeMin = Math.max(0, Math.round(Number(targetMinQty) || 0));
        const now = new Date().toISOString();

        const knownDbCode = (invItem && Array.isArray(invItem.rack_locations) && invItem.rack_locations[0] && invItem.rack_locations[0].db_profile_code)
            ? invItem.rack_locations[0].db_profile_code
            : sku;

        // 0. Upsert Profile master record into dedicated public.profile_catalog (with column/table fallback to catalog_items)
        if (invItem) {
            const existingProfiles = getInventoryItems().filter(i => (i.item_type || 'PROFILE') === 'PROFILE');
            const profNo = (Number(invItem.item_no) && Number(invItem.item_no) < 9999)
                ? Number(invItem.item_no)
                : (existingProfiles.reduce((mx, p) => Math.max(mx, (Number(p.item_no) < 9999 ? Number(p.item_no) : 0)), 0) + 1);
            const profImgVal = String(invItem.img || '').trim();
            const profBaseRow = {
                code: knownDbCode,
                item_no: profNo,
                product: String(invItem.product_group || '').toUpperCase(),
                made_in: String(invItem.made_in || ''),
                active: String(invItem.active || 'YES') === 'NO' ? 'NO' : 'YES',
                manufacture: String(invItem.manufacture || ''),
                part_name_eng: String(invItem.name || sku),
                oztech_name: String(invItem.oztech_name || ''),
                colour: String((invItem.colour && invItem.colour !== '-') ? invItem.colour : ''),
                length: String((invItem.length_mm && invItem.length_mm !== '-') ? String(invItem.length_mm).replace(/mm$/i, '') : ''),
                mold_no: String(invItem.mold_no || ''),
                weight: String(invItem.weight_kg || ''),
                updated_at: now
            };
            if (profImgVal || payload.allowEmptyImg) {
                profBaseRow.img = profImgVal;
            }
            let { error: profCatErr } = await sbClient.from('profile_catalog').upsert([{
                ...profBaseRow,
                unit_cost: Number(invItem.unit_cost) || 38
            }], { onConflict: 'code' });
            if (profCatErr && isMissingColumnError(profCatErr)) {
                const retryRes = await sbClient.from('profile_catalog').upsert([profBaseRow], { onConflict: 'code' });
                profCatErr = retryRes.error;
            }
            if (!profCatErr) {
                uiState.splitDbStatus.profileCatalogReady = true;
            } else if (isMissingTableError(profCatErr)) {
                try {
                    await sbClient.from('catalog_items').upsert([{
                        ...profBaseRow,
                        item_type: 'PROFILE'
                    }], { onConflict: 'code' });
                } catch (_) {}
            }
        }

        // 1. Ensure racks exist in public.racks
        let { data: racksData, error: racksErr } = await sbClient
            .from('racks')
            .select('id, code_label, fac, floor, tiers')
            .order('sort_order', { ascending: true });
        if (racksErr) throw racksErr;

        if (!Array.isArray(racksData) || racksData.length === 0) {
            const defaultRackRow = {
                id: 'C-1F-A1',
                fac: 'Fac C',
                floor: 'GROUND',
                code_label: 'C-1F-A1',
                name: 'C-1F-A1 (Main 5-Tier Profile Rack)',
                description: 'Fac C · 1F · A1 Rack',
                pos_x: -24.5,
                pos_y: 0,
                pos_z: 4,
                size_w: 1.8,
                size_h: 3.5,
                size_d: 12,
                tiers: 5,
                sort_order: 0,
                updated_at: now
            };
            const { error: seedRackErr } = await sbClient.from('racks').upsert([defaultRackRow], { onConflict: 'id' });
            if (seedRackErr) throw seedRackErr;
            racksData = [defaultRackRow];
        }

        // 2. Resolve canonical profile_code in public.profiles & upsert master profile row
        let canonicalCode = knownDbCode;
        const { data: exactProf } = await sbClient.from('profiles').select('code').eq('code', knownDbCode).maybeSingle();
        if (!exactProf) {
            const { data: allProfs } = await sbClient.from('profiles').select('code').range(0, 4999);
            const caseMatch = (allProfs || []).find(p => String(p.code || '').trim().toUpperCase() === knownDbCode.toUpperCase());
            if (caseMatch) canonicalCode = caseMatch.code;
        }

        const rawLenStr = (invItem && invItem.length_mm && invItem.length_mm !== '-')
            ? (String(invItem.length_mm).endsWith('mm') ? String(invItem.length_mm) : `${invItem.length_mm}mm`)
            : '-';
        const rawColorStr = (invItem && invItem.colour && invItem.colour !== '-') ? String(invItem.colour) : '-';

        const { error: profUpsertErr } = await sbClient.from('profiles').upsert([{
            code: canonicalCode,
            name: String((invItem && invItem.name) || sku).trim() || sku,
            length: rawLenStr,
            color: rawColorStr,
            material: String((invItem && invItem.material) || 'A6063-T5').trim() || 'A6063-T5',
            default_min_qty: safeMin,
            updated_at: now
        }], { onConflict: 'code' });
        if (profUpsertErr) throw profUpsertErr;

        // 3. Fetch existing rack_inventory rows for canonicalCode
        let { data: matchingRows, error: invSelErr } = await sbClient
            .from('rack_inventory')
            .select('*')
            .eq('profile_code', canonicalCode);
        if (invSelErr) throw invSelErr;

        if (!matchingRows || matchingRows.length === 0) {
            const { data: allInvRows } = await sbClient.from('rack_inventory').select('*').range(0, 4999);
            matchingRows = (allInvRows || []).filter(r => String(r.profile_code || '').trim().toUpperCase() === canonicalCode.toUpperCase());
        }

        // 4. Upsert or Insert into public.rack_inventory
        if (matchingRows.length > 0) {
            const updates = [];
            if (preferredRackId && matchingRows.length === 1) {
                const targetRackObj = racksData.find(r => r.id.toUpperCase() === preferredRackId.toUpperCase() || String(r.code_label || '').toUpperCase() === preferredRackId.toUpperCase()) || racksData[0];
                const clampedTier = Math.min(Math.max(1, Number(preferredTier) || 1), Math.max(1, Number(targetRackObj.tiers) || 1));
                updates.push({
                    ...matchingRows[0],
                    rack_id: targetRackObj.id,
                    profile_code: canonicalCode,
                    tier: clampedTier,
                    layer_label: `L${clampedTier}`,
                    qty: safeQty,
                    min_qty: safeMin,
                    updated_at: now
                });
            } else {
                const curDbTotal = matchingRows.reduce((s, r) => s + (Number(r.qty) || 0), 0);
                const diff = safeQty - curDbTotal;
                if (diff >= 0) {
                    matchingRows.forEach((row, idx) => {
                        updates.push({
                            ...row,
                            qty: idx === 0 ? Math.max(0, (Number(row.qty) || 0) + diff) : Math.max(0, Number(row.qty) || 0),
                            min_qty: safeMin,
                            updated_at: now
                        });
                    });
                } else {
                    let toDeduct = Math.abs(diff);
                    matchingRows.forEach(row => {
                        const cur = Math.max(0, Number(row.qty) || 0);
                        const cut = Math.min(cur, toDeduct);
                        toDeduct -= cut;
                        updates.push({
                            ...row,
                            qty: Math.max(0, cur - cut),
                            min_qty: safeMin,
                            updated_at: now
                        });
                    });
                }
            }

            const { error: upInvErr } = await sbClient.from('rack_inventory').upsert(updates, { onConflict: 'id' });
            if (upInvErr) throw upInvErr;
        } else if (safeQty > 0 || safeMin > 0 || preferredRackId) {
            const cleanPref = String(preferredRackId || '').trim().toUpperCase();
            const targetRackObj = (cleanPref && racksData.find(r => r.id.toUpperCase() === cleanPref || String(r.code_label || '').toUpperCase() === cleanPref)) || racksData[0];
            const clampedTier = Math.min(Math.max(1, Number(preferredTier) || 1), Math.max(1, Number(targetRackObj.tiers) || 1));

            const { error: insInvErr } = await sbClient.from('rack_inventory').insert([{
                id: generate3dInvRowId(),
                rack_id: targetRackObj.id,
                profile_code: canonicalCode,
                tier: clampedTier,
                layer_label: `L${clampedTier}`,
                qty: safeQty,
                min_qty: safeMin,
                updated_at: now
            }]);
            if (insInvErr) throw insInvErr;
        }

        // Notify embedded 3D Map iframe if present
        const iframe = document.getElementById('erpInventory3dIframe');
        if (iframe && iframe.contentWindow) {
            try {
                iframe.contentWindow.postMessage({ type: 'ERP_PULL_SUPABASE_NOW' }, '*');
            } catch (_) {}
        }
        return true;
    }

    async function syncExactSkuTo3dSupabase(skuRaw, targetTotalQty, targetMinQty, options = {}) {
        const sku = String(skuRaw || '').trim();
        if (!sku) return false;
        const skuKey = sku.toUpperCase();

        const safeQty = Math.max(0, Math.round(Number(targetTotalQty) || 0));
        const safeMin = Math.max(0, Math.round(Number(targetMinQty) || 0));
        const prefRack = String(options.preferredRackId || '').trim();
        const prefTier = Math.max(1, parseInt(options.preferredTier, 10) || 1);

        const invItem = getInventoryItems().find(i => String(i.sku || '').trim().toUpperCase() === skuKey);
        const itemType = options.itemType || (invItem ? (invItem.item_type || 'PROFILE') : 'PROFILE');
        if (itemType === 'PART') {
            if (window.ERPState && Array.isArray(window.ERPState.inventory)) {
                const idx = window.ERPState.inventory.findIndex(i => String(i.sku || '').trim().toUpperCase() === skuKey);
                if (idx !== -1) {
                    window.ERPState.inventory[idx] = window.ERPState._computeInventoryStatus({
                        ...window.ERPState.inventory[idx],
                        stock_qty: safeQty,
                        min_qty: safeMin
                    });
                    persistSeparatedLocalStores(window.ERPState.inventory);
                    window.ERPState.saveAll({ source: 'part-db-sync', silentUi: true });
                }
            }
        } else {
            updateErpItemLocationsOptimistic(sku, safeQty, safeMin, prefRack, prefTier);
            updateLocal3dStorageOptimistic(sku, safeQty, safeMin, prefRack, prefTier, invItem);
            if (window.ERPState && Array.isArray(window.ERPState.inventory)) {
                persistSeparatedLocalStores(window.ERPState.inventory);
            }
        }

        pendingSkuSyncPayloads.set(skuKey, {
            sku,
            itemType,
            targetQty: safeQty,
            targetMinQty: safeMin,
            preferredRackId: prefRack,
            preferredTier: prefTier,
            allowEmptyImg: Boolean(options.allowEmptyImg)
        });

        if (runningSkuWorkers.has(skuKey)) return true;

        runningSkuWorkers.add(skuKey);
        activeSkuSyncCount++;
        isPushingErpTo3dDb = true;
        showDbSyncToast(t(`Saving [${sku}] → ${safeQty} EA to Supabase DB...`, `Supabase DB 저장 중: [${sku}] → ${safeQty} EA...`), 'saving');

        try {
            while (pendingSkuSyncPayloads.has(skuKey)) {
                const nextPayload = pendingSkuSyncPayloads.get(skuKey);
                pendingSkuSyncPayloads.delete(skuKey);
                await executeSingleSkuSupabaseSync(nextPayload);
                uiState.last3dSyncAt = new Date().toLocaleTimeString('en-AU');
                uiState.last3dSyncMessage = t(
                    `DB Saved: [${nextPayload.sku}] = ${nextPayload.targetQty} EA`,
                    `DB 즉시 반영됨: [${nextPayload.sku}] = ${nextPayload.targetQty} EA`
                );
                showDbSyncToast(uiState.last3dSyncMessage, 'success');
            }
            return true;
        } catch (err) {
            console.error('[InventoryModule] Supabase DB sync error:', err);
            const msg = (err && err.message) ? err.message : 'Error';
            showDbSyncToast(t(`DB Save Error (${sku}): ${msg}`, `DB 저장 오류 (${sku}): ${msg}`), 'error');
            return false;
        } finally {
            runningSkuWorkers.delete(skuKey);
            activeSkuSyncCount = Math.max(0, activeSkuSyncCount - 1);
            setTimeout(() => {
                if (activeSkuSyncCount === 0 && pendingSkuSyncPayloads.size === 0) {
                    isPushingErpTo3dDb = false;
                    syncFromSupabase3dMapDatabase({ silent: true });
                }
            }, 350);
        }
    }

    function scheduleErpRealtimePull() {
        if (isPushingErpTo3dDb || activeSkuSyncCount > 0 || pendingSkuSyncPayloads.size > 0) return;
        if (erp3dRealtimeTimer) clearTimeout(erp3dRealtimeTimer);
        erp3dRealtimeTimer = setTimeout(() => {
            erp3dRealtimeTimer = null;
            if (!isPushingErpTo3dDb && activeSkuSyncCount === 0 && pendingSkuSyncPayloads.size === 0) {
                syncFromSupabase3dMapDatabase({ silent: true });
            }
        }, 400);
    }

    function subscribeErpTo3dSupabaseRealtime() {
        const sbClient = get3dSupabaseClient();
        if (!sbClient || erp3dRealtimeChannel) return;
        try {
            erp3dRealtimeChannel = sbClient
                .channel('erp-inventory-3d-realtime')
                .on('postgres_changes', { event: '*', schema: 'public', table: 'racks' }, scheduleErpRealtimePull)
                .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, scheduleErpRealtimePull)
                .on('postgres_changes', { event: '*', schema: 'public', table: 'rack_inventory' }, scheduleErpRealtimePull)
                .on('postgres_changes', { event: '*', schema: 'public', table: 'profile_catalog' }, scheduleErpRealtimePull)
                .on('postgres_changes', { event: '*', schema: 'public', table: 'part_catalog' }, scheduleErpRealtimePull)
                .on('postgres_changes', { event: '*', schema: 'public', table: 'catalog_items' }, scheduleErpRealtimePull)
                .subscribe();
        } catch (err) {
            console.warn('[InventoryModule] Realtime subscribe skipped:', err);
        }
    }

    function setExactStockQty(idOrSku, newStockVal, notes = '') {
        if (!window.ERPState) return null;
        const existing = getInventoryItems().find(i => i.id === idOrSku || String(i.sku).toUpperCase() === String(idOrSku).toUpperCase());
        if (!existing) return null;

        const targetQty = Math.max(0, Math.round(Number(newStockVal) || 0));
        const prevQty = Math.round(Number(existing.stock_qty) || 0);
        const delta = targetQty - prevQty;
        if (delta === 0) return existing;

        const txType = delta > 0 ? 'RESTOCK' : 'MANUAL_ADJ';
        const res = window.ERPState.adjustStock(existing.sku, delta, txType, {
            notes: notes || `Direct stock update (${prevQty} -> ${targetQty} ${existing.unit || 'EA'})`,
            silent: true
        });
        syncExactSkuTo3dSupabase(existing.sku, targetQty, Number(existing.min_qty) || 0);
        updateSidebarInventoryBadge();
        renderInventoryView();
        return res;
    }

    function setExactMinSafetyQty(idOrSku, newMinVal) {
        if (!window.ERPState) return null;
        const existing = getInventoryItems().find(i => i.id === idOrSku || String(i.sku).toUpperCase() === String(idOrSku).toUpperCase());
        if (!existing) return null;

        const targetMin = Math.max(0, Math.round(Number(newMinVal) || 0));
        const prevMin = Math.round(Number(existing.min_qty) || 0);
        if (targetMin === prevMin) return existing;

        const idx = window.ERPState.inventory.findIndex(i => i.id === existing.id || i.sku === existing.sku);
        if (idx !== -1) {
            window.ERPState.inventory[idx] = window.ERPState._computeInventoryStatus({
                ...window.ERPState.inventory[idx],
                min_qty: targetMin
            });
            window.ERPState.saveAll({ source: '3d-map-db-sync', silentUi: true });
        }
        syncExactSkuTo3dSupabase(existing.sku, Number(existing.stock_qty) || 0, targetMin);
        updateSidebarInventoryBadge();
        renderInventoryView();
        return window.ERPState.inventory[idx];
    }

    function adjustStockQty(idOrSku, qtyDelta, txType = 'ADJUST', notes = '') {
        if (!window.ERPState || typeof window.ERPState.adjustStock !== 'function') return null;
        const delta = Number(qtyDelta) || 0;
        const existing = getInventoryItems().find(i => i.id === idOrSku || String(i.sku).toUpperCase() === String(idOrSku).toUpperCase());
        if (!existing) return null;

        const prevQty = Number(existing.stock_qty) || 0;
        const targetQty = Math.max(0, Math.round(prevQty + delta));
        const actualDelta = targetQty - prevQty;
        const resolvedType = txType === 'ADJUST'
            ? (delta >= 0 ? 'RESTOCK' : 'MANUAL_ADJ')
            : txType;

        const res = window.ERPState.adjustStock(existing.sku, actualDelta, resolvedType, {
            notes: notes || (delta >= 0 ? `Quick restock (+${delta})` : `Quick deduction (${delta})`),
            silent: true
        });
        syncExactSkuTo3dSupabase(existing.sku, targetQty, Number(existing.min_qty) || 0);
        updateSidebarInventoryBadge();
        renderInventoryView();
        return res;
    }

    function compressInventoryImageFile(file, maxDim = 280) {
        return new Promise((resolve, reject) => {
            if (!file || !file.type || !file.type.startsWith('image/')) {
                reject(new Error('Invalid image file'));
                return;
            }
            const reader = new FileReader();
            reader.onload = (ev) => {
                const rawUrl = String(ev.target?.result || '');
                const img = new Image();
                img.onload = () => {
                    try {
                        let w = img.naturalWidth || img.width || maxDim;
                        let h = img.naturalHeight || img.height || maxDim;
                        if (w > maxDim || h > maxDim) {
                            if (w >= h) {
                                h = Math.max(1, Math.round((h * maxDim) / w));
                                w = maxDim;
                            } else {
                                w = Math.max(1, Math.round((w * maxDim) / h));
                                h = maxDim;
                            }
                        }
                        const canvas = document.createElement('canvas');
                        canvas.width = w;
                        canvas.height = h;
                        const ctx = canvas.getContext('2d');
                        ctx.fillStyle = '#ffffff';
                        ctx.fillRect(0, 0, w, h);
                        ctx.drawImage(img, 0, 0, w, h);
                        const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
                        resolve(dataUrl);
                    } catch (_) {
                        resolve(rawUrl);
                    }
                };
                img.onerror = () => resolve(rawUrl);
                img.src = rawUrl;
            };
            reader.onerror = () => reject(new Error('Failed to read image file'));
            reader.readAsDataURL(file);
        });
    }

    let pendingQuickImgSku = '';

    function savePartItem(itemPayload, editId = null) {
        if (!window.ERPState || typeof window.ERPState.saveInventoryItem !== 'function') return;

        const existing = editId ? getInventoryItems().find(i => i.id === editId || i.sku === editId) : null;
        if (existing) {
            const diff = Number((Number(itemPayload.stock_qty) - Number(existing.stock_qty)).toFixed(2));
            if (Math.abs(diff) >= 0.01) {
                window.ERPState.adjustStock(existing.sku, diff, diff > 0 ? 'RESTOCK' : 'MANUAL_ADJ', {
                    notes: `Stock updated via Part Editor (${existing.stock_qty} -> ${itemPayload.stock_qty} ${itemPayload.unit || existing.unit})`,
                    silent: true
                });
            }
        }

        const mergedPayload = existing
            ? { ...existing, ...itemPayload }
            : itemPayload;
        const resolvedType = (mergedPayload.item_type === 'PART') ? 'PART' : 'PROFILE';
        mergedPayload.item_type = resolvedType;
        mergedPayload.db_source = resolvedType === 'PART' ? 'part_catalog' : 'profile_catalog';
        mergedPayload.source_part_db = resolvedType === 'PART';
        mergedPayload.source_3d = resolvedType === 'PROFILE';
        if (resolvedType === 'PROFILE') {
            mergedPayload.category = 'Extrusions / Aluminium Profiles';
        }

        window.ERPState.saveInventoryItem(mergedPayload, editId);
        persistSeparatedLocalStores(window.ERPState.inventory || []);
        if (mergedPayload && mergedPayload.sku) {
            const explicitlyClearedImg = Boolean(itemPayload._imgExplicitlyCleared)
                || Boolean(existing && existing.img && Object.prototype.hasOwnProperty.call(itemPayload, 'img') && !String(itemPayload.img || '').trim());
            syncExactSkuTo3dSupabase(
                mergedPayload.sku,
                Number(mergedPayload.stock_qty) || 0,
                Number(mergedPayload.min_qty) || 0,
                {
                    itemType: resolvedType,
                    preferredRackId: itemPayload.preferred_rack_id || '',
                    preferredTier: itemPayload.preferred_tier || 1,
                    allowEmptyImg: explicitlyClearedImg
                }
            );
        }
        updateSidebarInventoryBadge();
        renderInventoryView();
    }

    function deletePartItem(idOrSku) {
        if (!window.ERPState || typeof window.ERPState.deleteInventoryItem !== 'function') return;
        const existing = getInventoryItems().find(i => i.id === idOrSku || i.sku === idOrSku);
        if (!existing) return;

        const targetSku = String(existing.sku || '').trim();
        const targetSkuUpper = targetSku.toUpperCase();
        const isPart = existing.item_type === 'PART';

        // Collect all code variants (main SKU + every rack db_profile_code) so nothing stays orphaned
        const codeSet = new Set();
        if (targetSku) {
            codeSet.add(targetSku);
            codeSet.add(targetSkuUpper);
        }
        const invRowIds = [];
        if (Array.isArray(existing.rack_locations)) {
            existing.rack_locations.forEach(loc => {
                if (loc && loc.db_profile_code) codeSet.add(String(loc.db_profile_code).trim());
                if (loc && loc.inv_row_id) invRowIds.push(String(loc.inv_row_id).trim());
            });
        }
        const codesToDelete = Array.from(codeSet).filter(Boolean);

        // 1. Remove from ERPState + local separated DB stores + 3D Map local caches
        window.ERPState.deleteInventoryItem(idOrSku);
        persistSeparatedLocalStores(window.ERPState.inventory || []);
        try {
            const rawCat = localStorage.getItem(STORAGE_KEY_3D_CATALOG);
            if (rawCat) {
                const parsed = JSON.parse(rawCat);
                const itemsArr = Array.isArray(parsed) ? parsed : (parsed && Array.isArray(parsed.items) ? parsed.items : null);
                if (itemsArr) {
                    const filtered = itemsArr.filter(it => String(it?.code || '').trim().toUpperCase() !== targetSkuUpper);
                    localStorage.setItem(STORAGE_KEY_3D_CATALOG, JSON.stringify(
                        Array.isArray(parsed) ? filtered : { ...parsed, items: filtered }
                    ));
                }
            }
        } catch (_) {}
        if (!isPart) {
            try {
                const rawMap = localStorage.getItem(STORAGE_KEY_3D_MAP);
                if (rawMap) {
                    const parsed = JSON.parse(rawMap);
                    const blocks = Array.isArray(parsed) ? parsed : (parsed && Array.isArray(parsed.blocks) ? parsed.blocks : null);
                    if (blocks) {
                        blocks.forEach(b => {
                            if (Array.isArray(b.profiles)) {
                                b.profiles = b.profiles.filter(p => String(p?.code || p?.profile_code || '').trim().toUpperCase() !== targetSkuUpper);
                            }
                        });
                        localStorage.setItem(STORAGE_KEY_3D_MAP, JSON.stringify(
                            Array.isArray(parsed) ? blocks : { ...parsed, blocks }
                        ));
                    }
                }
            } catch (_) {}
        }

        updateSidebarInventoryBadge();
        renderInventoryView();

        // 2. Delete from ALL matching Supabase tables under Realtime lock so deleted rows never resurrect
        const sbClient = get3dSupabaseClient();
        if (sbClient && codesToDelete.length > 0) {
            isPushingErpTo3dDb = true;
            activeSkuSyncCount += 1;
            showDbSyncToast(t(`Deleting ${targetSku} from Supabase...`, `${targetSku} Supabase 삭제 중...`), 'saving');

            (async () => {
                try {
                    if (isPart) {
                        const [partRes] = await Promise.allSettled([
                            sbClient.from('part_catalog').delete().in('code', codesToDelete),
                            sbClient.from('catalog_items').delete().in('code', codesToDelete)
                        ]);
                        const partErr = partRes.status === 'fulfilled' ? partRes.value?.error : partRes.reason;
                        if (partErr && isMissingTableError(partErr)) {
                            await syncAllPartsFallbackToErpSettings(sbClient);
                        } else {
                            try { await syncAllPartsFallbackToErpSettings(sbClient); } catch (_) {}
                        }
                    } else {
                        // Delete rack_inventory first (FK -> profiles), then profiles, profile_catalog, AND legacy catalog_items
                        const rackDeletes = [
                            sbClient.from('rack_inventory').delete().in('profile_code', codesToDelete)
                        ];
                        if (invRowIds.length > 0) {
                            rackDeletes.push(sbClient.from('rack_inventory').delete().in('id', invRowIds));
                        }
                        await Promise.allSettled(rackDeletes);

                        await Promise.allSettled([
                            sbClient.from('profiles').delete().in('code', codesToDelete),
                            sbClient.from('profile_catalog').delete().in('code', codesToDelete),
                            sbClient.from('catalog_items').delete().in('code', codesToDelete)
                        ]);
                    }
                    showDbSyncToast(t(`Deleted ${targetSku} (Synced to Supabase)`, `${targetSku} 삭제 완료 (Supabase 반영)`), 'success');
                } catch (err) {
                    console.error('[InventoryModule] Delete Supabase sync error:', err);
                    showDbSyncToast(t(`Delete failed on DB: ${err?.message || 'Error'}`, `DB 삭제 오류: ${err?.message || '오류'}`), 'error');
                } finally {
                    activeSkuSyncCount = Math.max(0, activeSkuSyncCount - 1);
                    setTimeout(() => {
                        if (activeSkuSyncCount === 0 && pendingSkuSyncPayloads.size === 0) {
                            isPushingErpTo3dDb = false;
                            syncFromSupabase3dMapDatabase({ silent: true });
                        }
                    }, 450);
                }
            })();
        }
    }

    function restockAllLowItems() {
        const lowItems = getInventoryItems().filter(isItemLowStockAlert);
        if (!lowItems.length) return 0;

        lowItems.forEach(item => {
            const targetStock = Math.max(Number(item.min_qty) * 2, Number(item.stock_qty) + 25);
            const addDelta = Number((targetStock - Number(item.stock_qty)).toFixed(2));
            if (addDelta > 0 && window.ERPState) {
                window.ERPState.adjustStock(item.sku, addDelta, 'RESTOCK', {
                    ref_order_no: item.supplier_card_id || 'SP2000101',
                    notes: `Safety Stock Auto-Replenishment from ${getSupplierName(item.supplier_card_id)}`,
                    silent: true
                });
                syncExactSkuTo3dSupabase(item.sku, targetStock, Number(item.min_qty) || 0);
            }
        });

        if (window.ERPState && typeof window.ERPState.saveAll === 'function') {
            window.ERPState.saveAll({ source: 'inventory-restock-all', count: lowItems.length });
        }
        updateSidebarInventoryBadge();
        renderInventoryView();
        return lowItems.length;
    }

    // ============================================================
    // 4. Analytics & Visual Health Bar Helpers
    // ============================================================

    function getStockHealthStatus(item) {
        const stock = Number(item.stock_qty || 0);
        const rawMin = Number(item.min_qty || 0);
        const hasRacks = Array.isArray(item.rack_locations) && item.rack_locations.length > 0;

        if (!hasRacks && stock === 0 && rawMin === 0) {
            return {
                level: 'unplaced',
                barColor: 'slate',
                badgeClass: 'badge-unplaced',
                label: t('Unplaced (0 EA)', '랙 미배정 (0 EA)'),
                pct: 0
            };
        }

        if (rawMin <= 0 && stock > 0) {
            return {
                level: 'healthy',
                barColor: 'green',
                badgeClass: 'badge-healthy',
                label: t('In Stock', '적재중'),
                pct: 100
            };
        }

        const min = Math.max(1, rawMin);
        const ratio = stock / min;
        const pct = Math.min(100, Math.max(6, Math.round((stock / (min * 2.0)) * 100)));

        if (stock <= min) {
            return {
                level: 'danger',
                barColor: 'red',
                badgeClass: 'badge-shortage',
                label: stock <= 0 ? t('Out of Stock', '품절') : t('Low Stock', '안전재고 미달'),
                pct
            };
        }
        if (ratio <= 1.3) {
            return {
                level: 'warning',
                barColor: 'amber',
                badgeClass: 'badge-low',
                label: t('Near Min', '소진 임박'),
                pct
            };
        }
        return {
            level: 'healthy',
            barColor: 'green',
            badgeClass: 'badge-healthy',
            label: t('Healthy', '정상'),
            pct
        };
    }

    function computeKpiSummary(items, txs) {
        const totalSkus = items.length;
        const totalValuation = items.reduce((acc, item) => {
            return acc + (Number(item.stock_qty || 0) * Number(item.unit_cost || 0));
        }, 0);
        const totalRackUnits = items.reduce((acc, item) => acc + Number(item.stock_qty || 0), 0);
        const lowStockCount = items.filter(isItemLowStockAlert).length;
        const nearMinCount = items.filter(i => {
            const s = Number(i.stock_qty);
            const m = Number(i.min_qty);
            return m > 0 && s > m && s <= m * 1.3;
        }).length;

        const profileItems = items.filter(i => (i.item_type || 'PROFILE') === 'PROFILE');
        const catalogProfiles = profileItems.filter(i => i.in_master_catalog);
        const profileUniqueNoCount = new Set(
            (catalogProfiles.length > 0 ? catalogProfiles : profileItems)
                .map(i => Number(i.item_no))
                .filter(n => n > 0 && n < 9999)
        ).size;
        const partItems = items.filter(i => i.item_type === 'PART');
        const onRackCount = items.filter(i => (Array.isArray(i.rack_locations) && i.rack_locations.length > 0) || Number(i.stock_qty) > 0).length;

        const autoDeductTxs = txs.filter(tItem => tItem.tx_type === 'JOB_DEDUCT' || Number(tItem.qty_change) < 0);

        return {
            totalSkus,
            totalValuation,
            totalRackUnits,
            lowStockCount,
            nearMinCount,
            profileRowsCount: profileItems.length,
            profileUniqueNoCount,
            partRowsCount: partItems.length,
            onRackCount,
            todayDeductCount: autoDeductTxs.length
        };
    }

    function computeConsumptionByProduct(txs, items) {
        const costMap = {};
        items.forEach(i => {
            costMap[i.sku] = Number(i.unit_cost || 25);
        });

        const map = {};
        PRODUCT_LINES.forEach(p => {
            map[p] = {
                product: p,
                txCount: 0,
                unitsConsumed: 0,
                costAud: 0
            };
        });

        txs.filter(txItem => Number(txItem.qty_change) < 0).forEach(tx => {
            const prod = PRODUCT_LINES.find(p => p.toLowerCase() === String(tx.product_code || '').toLowerCase()) || 'FAA';
            const absQty = Math.abs(Number(tx.qty_change || 0));
            const uCost = costMap[tx.sku] || 30;
            map[prod].txCount += 1;
            map[prod].unitsConsumed = Number((map[prod].unitsConsumed + absQty).toFixed(2));
            map[prod].costAud = Number((map[prod].costAud + absQty * uCost).toFixed(2));
        });

        return Object.values(map);
    }

    // ============================================================
    // 5. Render #view-inventory (Optimized for 1280x720 Zero Clipping)
    // ============================================================

    function ensureInventoryStyles() {
        if (document.getElementById('gsworld-inventory-scoped-styles')) return;
        const style = document.createElement('style');
        style.id = 'gsworld-inventory-scoped-styles';
        style.textContent = `
            html:has(body[data-page="inventory"]),
            body[data-page="inventory"] {
                height: 100vh !important;
                overflow: hidden !important;
            }
            body[data-page="inventory"] .erp-layout {
                height: 100vh !important;
                overflow: hidden !important;
            }
            body[data-page="inventory"] .main-content {
                height: 100vh !important;
                overflow: hidden !important;
                padding-bottom: 14px !important;
                display: flex !important;
                flex-direction: column !important;
            }
            #view-inventory {
                display: flex;
                flex-direction: column;
                gap: 12px;
                flex: 1 1 auto;
                min-height: 0;
                height: 100%;
                overflow: hidden;
            }
            #view-inventory > .top-header {
                flex-shrink: 0;
                margin-bottom: 0 !important;
            }
            #view-inventory > .kpi-grid {
                flex-shrink: 0;
                margin-bottom: 0 !important;
            }
            #view-inventory > .inv-subtabs-bar {
                flex-shrink: 0;
            }
            #invStockPane,
            #invLogsPane {
                display: flex;
                flex-direction: column;
                flex: 1 1 auto;
                min-height: 0;
                overflow: hidden;
            }
            #invStockPane.hidden,
            #invLogsPane.hidden,
            #invBomPane.hidden {
                display: none !important;
            }
            #invStockPane > .toolbar,
            #invStockPane > .inv-cat-pills,
            #invLogsPane > .inv-card-head {
                flex-shrink: 0;
            }
            #invStockPane > .table-container,
            #invLogsPane > .table-container {
                flex: 1 1 auto;
                min-height: 0;
                overflow: auto !important;
                position: relative;
            }
            #invBomPane {
                flex: 1 1 auto;
                min-height: 0;
                overflow-y: auto;
                align-content: start;
            }
            #inventoryTable thead th,
            #inventoryTransactionsTable thead th {
                position: sticky !important;
                top: 0 !important;
                z-index: 8 !important;
                background: #eef3f9 !important;
                box-shadow: 0 1px 0 var(--border-strong, rgba(15, 23, 42, 0.14));
            }
            html[data-theme="dark-glass"] #inventoryTable thead th,
            html[data-theme="dark-glass"] #inventoryTransactionsTable thead th {
                background: #161d2b !important;
            }
            @media (max-width: 860px) {
                html:has(body[data-page="inventory"]),
                body[data-page="inventory"],
                body[data-page="inventory"] .erp-layout,
                body[data-page="inventory"] .main-content,
                #view-inventory {
                    height: auto !important;
                    overflow: visible !important;
                }
            }
            .inv-cat-pills {
                display: flex;
                flex-wrap: wrap;
                gap: 6px;
            }
            .inv-cat-pill {
                padding: 4px 10px;
                border-radius: 99px;
                border: 1px solid #cbd5e1;
                background: #ffffff;
                color: #334155;
                font-size: 11.5px;
                font-weight: 600;
                cursor: pointer;
                transition: all 0.15s;
            }
            .inv-cat-pill:hover {
                background: #f1f5f9;
            }
            .inv-cat-pill.active {
                background: #2563eb;
                color: #ffffff;
                border-color: #2563eb;
            }
            .inv-low-filter-btn {
                padding: 6px 11px;
                border-radius: 6px;
                border: 1px solid #fca5a5;
                background: #fff1f2;
                color: #be123c;
                font-size: 12px;
                font-weight: 700;
                cursor: pointer;
                white-space: nowrap;
            }
            .inv-low-filter-btn.active {
                background: #e11d48;
                color: #ffffff;
                border-color: #be123c;
            }
            .stock-health-wrap {
                min-width: 130px;
            }
            .stock-bar-track {
                height: 7px;
                background: #e2e8f0;
                border-radius: 99px;
                overflow: hidden;
                margin-top: 4px;
            }
            .stock-bar-fill {
                height: 100%;
                border-radius: 99px;
                transition: width 0.25s ease;
            }
            .stock-bar-fill.healthy, .stock-bar-fill.green { background: #10b981; }
            .stock-bar-fill.warning, .stock-bar-fill.amber { background: #f59e0b; }
            .stock-bar-fill.danger, .stock-bar-fill.red { background: #ef4444; }
            .stock-bar-fill.unplaced, .stock-bar-fill.slate { background: #94a3b8; }
            .qty-adjust-group {
                display: inline-flex;
                align-items: center;
                gap: 3px;
            }
            .btn-qty-adj {
                min-width: 24px;
                height: 24px;
                padding: 0 5px;
                border-radius: 4px;
                border: 1px solid #cbd5e1;
                background: #f8fafc;
                color: #0f172a;
                font-size: 12px;
                font-weight: 700;
                cursor: pointer;
            }
            .btn-qty-adj:hover {
                background: #2563eb;
                color: #ffffff;
                border-color: #2563eb;
            }
            .inv-inline-num-input {
                width: 68px;
                padding: 4px 6px;
                border: 1px solid #cbd5e1;
                border-radius: 5px;
                font-family: 'Consolas', monospace;
                font-size: 13px;
                font-weight: 800;
                text-align: right;
                color: #0f172a;
                background: #f8fafc;
                transition: border-color 0.15s, background 0.15s, box-shadow 0.15s;
            }
            .inv-inline-num-input:hover {
                border-color: #94a3b8;
                background: #ffffff;
            }
            .inv-inline-num-input:focus {
                outline: none;
                border-color: #2563eb;
                background: #ffffff;
                box-shadow: 0 0 0 2px rgba(37, 99, 235, 0.18);
            }
            .inv-inline-num-input.min-input {
                width: 60px;
                font-weight: 600;
                color: #475569;
            }
            .badge-healthy { background: #dcfce7; color: #15803d; }
            .badge-low { background: #fef3c7; color: #b45309; }
            .badge-shortage { background: #fee2e2; color: #b91c1c; }
            .badge-unplaced { background: #f1f5f9; color: #64748b; }
            .inv-analytics-2col {
                display: grid;
                grid-template-columns: 1fr 1fr;
                gap: 12px;
            }
            .inv-card-box {
                background: #ffffff;
                border: 1px solid #e2e8f0;
                border-radius: 8px;
                padding: 13px 16px;
                box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
            }
            .inv-card-head {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 8px;
                margin-bottom: 10px;
                padding-bottom: 7px;
                border-bottom: 1px solid #f1f5f9;
            }
            .inv-card-head h3 {
                font-size: 14px;
                font-weight: 800;
                color: #0f172a;
                margin: 0;
            }
            .inv-modal-overlay {
                position: fixed;
                inset: 0;
                background: rgba(15, 23, 42, 0.55);
                display: flex;
                align-items: center;
                justify-content: center;
                z-index: 1150;
                padding: 16px;
            }
            .inv-modal-box {
                background: #ffffff;
                width: 100%;
                max-width: 620px;
                max-height: 90vh;
                border-radius: 8px;
                box-shadow: 0 20px 45px rgba(0, 0, 0, 0.25);
                display: flex;
                flex-direction: column;
                overflow: hidden;
            }
            .inv-modal-grid {
                display: grid;
                grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
                gap: 12px 14px;
                padding: 16px 20px;
                overflow-y: auto;
                overflow-x: hidden;
            }
            .inv-field {
                display: flex;
                flex-direction: column;
                gap: 4px;
                min-width: 0;
            }
            .inv-field.full {
                grid-column: 1 / -1;
            }
            .inv-field label {
                font-size: 12px;
                font-weight: 700;
                color: #334155;
            }
            .inv-field input,
            .inv-field select {
                width: 100%;
                min-width: 0;
                box-sizing: border-box;
                padding: 7px 9px;
                border: 1px solid #cbd5e1;
                border-radius: 5px;
                font-size: 13px;
            }
            @media (max-width: 1150px) {
                .inv-analytics-2col {
                    grid-template-columns: 1fr;
                }
            }
        `;
        document.head.appendChild(style);
    }

    // Check if an Inventory sub-tab (e.g. 'profiles', 'parts') is restricted for the current employee level
    function isInventoryTabRestrictedForCurrentUser(tabKey) {
        const cleanTab = String(tabKey || '').trim().toLowerCase();
        if (!cleanTab) return false;
        try {
            if (window.parent && window.parent !== window && window.parent.ERPApp && typeof window.parent.ERPApp.getRestrictedInventoryTabs === 'function') {
                const restrictedParent = window.parent.ERPApp.getRestrictedInventoryTabs();
                if (Array.isArray(restrictedParent)) return restrictedParent.includes(cleanTab);
            }
            if (window.ERPApp && typeof window.ERPApp.getRestrictedInventoryTabs === 'function') {
                const restricted = window.ERPApp.getRestrictedInventoryTabs();
                if (Array.isArray(restricted)) return restricted.includes(cleanTab);
            }
            const emp = (window.ERPApp && typeof window.ERPApp.getActiveEmployee === 'function')
                ? window.ERPApp.getActiveEmployee()
                : null;
            if (emp) {
                if (Boolean(emp.is_admin)) return false;
                if (Array.isArray(emp.restricted_inv_tabs) && emp.restricted_inv_tabs.includes(cleanTab)) return true;
                const lvl = String(emp.level || emp.role || '').trim();
                if (lvl === 'Level C' && (cleanTab === 'profiles' || cleanTab === 'parts')) return true;
            }
            const rawSession = sessionStorage.getItem('gsworld_erp_employee_auth_v1') || localStorage.getItem('gsworld_erp_active_auth_mirror_v1');
            if (rawSession) {
                const parsedSession = JSON.parse(rawSession);
                const sLvl = String(parsedSession?.level || parsedSession?.employee_level || parsedSession?.role || '').trim();
                if (sLvl === 'Level C' && (cleanTab === 'profiles' || cleanTab === 'parts')) return true;
                const rawContacts = localStorage.getItem('gsworld_erp_contacts_v2') || localStorage.getItem('gsworld_erp_contacts');
                if (rawContacts) {
                    const contacts = JSON.parse(rawContacts);
                    const loginKey = String(parsedSession?.login_id || parsedSession?.card_id || parsedSession?.email || '').trim().toLowerCase();
                    const matched = Array.isArray(contacts)
                        ? contacts.find(c =>
                            String(c.login_id || '').trim().toLowerCase() === loginKey
                            || String(c.card_id || '').trim().toLowerCase() === loginKey
                            || String(c.email || '').trim().toLowerCase() === loginKey
                        )
                        : null;
                    if (matched) {
                        const cLvl = String(matched.employee_level || matched.role || '').trim();
                        if (cLvl === 'Level C' && (cleanTab === 'profiles' || cleanTab === 'parts')) return true;
                    }
                }
            }
        } catch (_) {}
        return false;
    }

    function setMainView(viewKey, focusSku = '') {
        let resolvedView = viewKey;
        if (isInventoryTabRestrictedForCurrentUser(resolvedView)) {
            resolvedView = 'full-inventory';
        }
        if (resolvedView === '3d-map') {
            uiState.activeMainView = '3d-map';
        } else if (resolvedView === 'full-inventory') {
            uiState.activeMainView = 'full-inventory';
        } else if (resolvedView === 'parts') {
            uiState.activeMainView = 'parts';
            uiState.activeSubTab = 'parts';
        } else if (resolvedView === 'profiles') {
            uiState.activeMainView = 'profiles';
            uiState.activeSubTab = 'profiles';
        } else {
            uiState.activeMainView = isInventoryTabRestrictedForCurrentUser('profiles') ? 'full-inventory' : 'profiles';
            if (uiState.activeMainView === 'profiles') uiState.activeSubTab = 'profiles';
        }
        try {
            window.history.replaceState(null, '', `inventory.html?tab=${uiState.activeMainView}`);
        } catch (_) {}
        renderInventoryView(focusSku);
    }

    function open3dMapForItem(skuOrRack = '') {
        uiState.activeMainView = '3d-map';
        try {
            window.history.replaceState(null, '', 'inventory.html?tab=3d-map');
        } catch (_) {}
        renderInventoryView(skuOrRack);
    }

    function renderInventoryView(focus3dQuery = '') {
        ensureInventoryStyles();
        updateSidebarInventoryBadge();

        // Enforce Level C / restricted inventory tab guard
        if (isInventoryTabRestrictedForCurrentUser(uiState.activeMainView)) {
            uiState.activeMainView = 'full-inventory';
            try {
                window.history.replaceState(null, '', 'inventory.html?tab=full-inventory');
            } catch (_) {}
        }

        // Sync sidebar sub-menu visibility & active state
        document.querySelectorAll('#navSubmenuInventory .nav-subitem[data-inv-tab]').forEach(el => {
            const tabKey = el.getAttribute('data-inv-tab');
            const isRestricted = isInventoryTabRestrictedForCurrentUser(tabKey);
            el.classList.toggle('hidden', isRestricted);
            el.style.display = isRestricted ? 'none' : '';
            const isMatch = !isRestricted && (
                (tabKey === uiState.activeMainView)
                || (tabKey === 'overview' && uiState.activeMainView === 'profiles')
            );
            el.classList.toggle('active', isMatch);
        });

        const container = document.getElementById('view-inventory');
        if (!container) return;

        const prevTableScrollEl = container.querySelector('#invStockPane > .table-container');
        const prevTableSubTab = prevTableScrollEl ? prevTableScrollEl.getAttribute('data-inv-scroll-tab') : '';
        const prevTableScrollTop = (prevTableScrollEl && prevTableSubTab === uiState.activeSubTab)
            ? prevTableScrollEl.scrollTop
            : 0;

        // If 3D MAP or Full Inventory sub-menu is active, render or preserve the 3D Map Kiosk / Full Inventory view
        if (is3dIframeView()) {
            const target3dPage = uiState.activeMainView === 'full-inventory' ? 'inventory' : 'map';
            try {
                sessionStorage.removeItem(STORAGE_KEY_3D_ADMIN);
            } catch (_) {}

            const existingIframe = container.querySelector('#erpInventory3dIframe');
            if (existingIframe) {
                if (existingIframe.contentWindow) {
                    try {
                        existingIframe.contentWindow.postMessage({ type: 'ERP_3D_SET_PAGE', page: target3dPage }, '*');
                        if (focus3dQuery && typeof focus3dQuery === 'string') {
                            if (focus3dQuery.startsWith('__CATALOG__:')) {
                                const catTab = focus3dQuery.split(':')[1] === 'PART' ? 'PART' : 'PROFILE';
                                existingIframe.contentWindow.postMessage({ type: 'ERP_OPEN_CATALOG', tab: catTab }, '*');
                            } else {
                                existingIframe.contentWindow.postMessage({ type: 'ERP_3D_FOCUS', query: focus3dQuery }, '*');
                            }
                        }
                    } catch (_) {}
                }
                return;
            }

            let iframeParams = 'v=55';
            if (target3dPage === 'inventory') {
                iframeParams += '&page=inventory';
            }
            if (focus3dQuery && typeof focus3dQuery === 'string') {
                if (focus3dQuery.startsWith('__CATALOG__:')) {
                    const catTab = focus3dQuery.split(':')[1] === 'PART' ? 'PART' : 'PROFILE';
                    iframeParams += `&catalog=${encodeURIComponent(catTab)}`;
                } else {
                    iframeParams += `&focus=${encodeURIComponent(focus3dQuery)}`;
                }
            }

            container.innerHTML = `
                <div style="width:100%; flex:1 1 auto; height:100%; min-height:0; border-radius:12px; overflow:hidden; border:1px solid var(--border-strong); box-shadow:var(--shadow-card); background:var(--bg);">
                    <iframe id="erpInventory3dIframe" src="inventory3d/index.html?${iframeParams}" style="width:100%; height:100%; border:none; display:block; background:var(--bg);" allow="clipboard-read; clipboard-write"></iframe>
                </div>
            `;
            return;
        }

        const items = getInventoryItems();
        const profileItems = items.filter(i => (i.item_type || 'PROFILE') === 'PROFILE');
        const partItems = items.filter(i => i.item_type === 'PART');
        const txs = getInventoryTransactions();
        const kpi = computeKpiSummary(items, txs);
        const prodStats = computeConsumptionByProduct(txs, items);
        const canViewCost = canCurrentUserViewUnitCost();

        const isProfilesTab = uiState.activeSubTab === 'profiles';
        const isPartsTab = uiState.activeSubTab === 'parts';
        const showStock = isProfilesTab || isPartsTab;
        const showLogs = uiState.activeSubTab === 'logs';
        const showBom = uiState.activeSubTab === 'bom';

        const activePool = isPartsTab ? partItems : profileItems;
        const availableProducts = Array.from(new Set(
            activePool.map(it => String(it.product_group || '').trim().toUpperCase()).filter(Boolean)
        )).sort((a, b) => a.localeCompare(b));
        const availablePartColours = isPartsTab
            ? Array.from(new Set(partItems.map(it => String(it.colour || '').trim().toUpperCase()).filter(c => c && c !== '-'))).sort((a, b) => a.localeCompare(b))
            : [];
        const availablePartSizes = isPartsTab
            ? Array.from(new Set(partItems.map(it => String(it.size || it.length_mm || '').trim().toUpperCase()).filter(s => s && s !== '-'))).sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
            : [];

        // Filter active DB pool (Profiles DB or Parts DB)
        const filteredItems = activePool.filter(item => {
            if (isProfilesTab && uiState.profileOnRackOnly) {
                const onRack = (Array.isArray(item.rack_locations) && item.rack_locations.length > 0) || Number(item.stock_qty) > 0;
                if (!onRack) return false;
            }
            if (uiState.productFilter !== 'ALL') {
                const pGrp = String(item.product_group || '').trim().toUpperCase();
                const pLines = (item.product_lines || []).map(x => String(x).toUpperCase());
                if (pGrp !== uiState.productFilter && !pLines.includes(uiState.productFilter)) return false;
            }
            if (isPartsTab && uiState.partTypeFilter !== 'ALL') {
                const pt = inferPartSubtype(item, item.sku);
                if (pt !== uiState.partTypeFilter) return false;
            }
            if (isPartsTab && uiState.partColourFilter !== 'ALL') {
                if (String(item.colour || '').trim().toUpperCase() !== uiState.partColourFilter) return false;
            }
            if (isPartsTab && uiState.partSizeFilter !== 'ALL') {
                const sz = String(item.size || item.length_mm || '').trim().toUpperCase();
                if (sz !== uiState.partSizeFilter) return false;
            }
            if (uiState.lowStockOnly && !isItemLowStockAlert(item)) return false;
            if (uiState.searchQuery) {
                const q = uiState.searchQuery.toLowerCase();
                const hay = `${item.item_no || ''} ${item.sku} ${item.name} ${item.oztech_name || ''} ${item.product_group || ''} ${item.part_type || ''} ${item.category} ${item.colour || ''} ${item.size || ''} ${item.length_mm || ''} ${item.mold_no || ''} ${item.manufacture || ''} ${item.made_in || ''} ${item.location || ''}`.toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });

        // Sort filtered Profile DB / Part DB rows (supports Product, Type, No., Code, Name)
        const sortDirMul = uiState.sortDir === 'desc' ? -1 : 1;
        const resolveSortProduct = (it) => String(it.product_group || ((it.product_lines && it.product_lines[0]) || '')).trim().toUpperCase();
        const resolveSortType = (it) => (it.item_type === 'PART' ? inferPartSubtype(it, it.sku) : 'PROFILE');
        filteredItems.sort((a, b) => {
            if (uiState.sortKey === 'product') {
                const pa = resolveSortProduct(a) || 'ZZZ';
                const pb = resolveSortProduct(b) || 'ZZZ';
                const cmp = pa.localeCompare(pb, 'en', { numeric: true, sensitivity: 'base' });
                if (cmp !== 0) return cmp * sortDirMul;
                const aNo = (Number(a.item_no) && Number(a.item_no) < 9999) ? Number(a.item_no) : 9999;
                const bNo = (Number(b.item_no) && Number(b.item_no) < 9999) ? Number(b.item_no) : 9999;
                if (aNo !== bNo) return aNo - bNo;
                return String(a.sku || '').localeCompare(String(b.sku || ''), 'en', { numeric: true });
            }
            if (uiState.sortKey === 'type') {
                const ta = resolveSortType(a);
                const tb = resolveSortType(b);
                const cmp = ta.localeCompare(tb, 'en', { sensitivity: 'base' });
                if (cmp !== 0) return cmp * sortDirMul;
                const pCmp = resolveSortProduct(a).localeCompare(resolveSortProduct(b), 'en', { sensitivity: 'base' });
                if (pCmp !== 0) return pCmp;
                return String(a.sku || '').localeCompare(String(b.sku || ''), 'en', { numeric: true });
            }
            if (uiState.sortKey === 'sku') {
                return String(a.sku || '').localeCompare(String(b.sku || ''), 'en', { numeric: true }) * sortDirMul;
            }
            if (uiState.sortKey === 'name') {
                const cmp = String(a.name || '').localeCompare(String(b.name || ''), 'en', { numeric: true, sensitivity: 'base' });
                if (cmp !== 0) return cmp * sortDirMul;
                return String(a.sku || '').localeCompare(String(b.sku || ''), 'en', { numeric: true });
            }
            // Default: item_no
            const aNo = (Number(a.item_no) && Number(a.item_no) < 9999) ? Number(a.item_no) : 9999;
            const bNo = (Number(b.item_no) && Number(b.item_no) < 9999) ? Number(b.item_no) : 9999;
            if (aNo !== bNo) return (aNo - bNo) * sortDirMul;
            return String(a.sku || '').localeCompare(String(b.sku || ''), 'en', { numeric: true }) * sortDirMul;
        });

        const renderSortInd = (key) => {
            if (uiState.sortKey === key) {
                return `<span style="color:var(--primary); font-weight:900; margin-left:3px;">${uiState.sortDir === 'asc' ? '▲' : '▼'}</span>`;
            }
            return `<span style="color:#94a3b8; font-size:10px; margin-left:3px; opacity:0.75;">⇅</span>`;
        };

        const activeLowStockCount = activePool.filter(isItemLowStockAlert).length;
        const profileTotalUnits = profileItems.reduce((s, i) => s + (Number(i.stock_qty) || 0), 0);
        const partTotalUnits = partItems.reduce((s, i) => s + (Number(i.stock_qty) || 0), 0);
        const profileOnRackCount = profileItems.filter(i => (Array.isArray(i.rack_locations) && i.rack_locations.length > 0) || Number(i.stock_qty) > 0).length;
        const partLowCount = partItems.filter(isItemLowStockAlert).length;
        const profileLowCount = profileItems.filter(isItemLowStockAlert).length;

        // Filter stock movement / BOM deduction logs
        const filteredTxs = txs.filter(tx => {
            if (uiState.logTypeFilter !== 'ALL' && tx.tx_type !== uiState.logTypeFilter) return false;
            if (uiState.logSearchQuery) {
                const q = uiState.logSearchQuery.toLowerCase();
                const hay = `${tx.ref_job_no} ${tx.ref_order_no} ${tx.sku} ${tx.item_name} ${tx.product_code} ${tx.notes} ${tx.performed_by}`.toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });

        // Simulated BOM Recipe preview
        const simReqs = calculateBOMForJob({
            product_code: uiState.bomSimProduct,
            width_mm: uiState.bomSimWidth,
            drop_mm: uiState.bomSimDrop,
            qty: uiState.bomSimQty,
            motor_type: uiState.bomSimMotor,
            frame_color: uiState.bomSimColor
        });

        const editingItem = uiState.editingPartId
            ? items.find(i => i.id === uiState.editingPartId || i.sku === uiState.editingPartId)
            : null;
        const activeModalType = editingItem
            ? ((editingItem.item_type === 'PART') ? 'PART' : 'PROFILE')
            : uiState.modalItemType;
        const bothSplitTablesReady = uiState.splitDbStatus.profileCatalogReady && uiState.splitDbStatus.partCatalogReady;
        const makerSuggestions = Array.from(new Set([
            'OZTECH', 'DUOCAI', 'ULK', 'GAIGER', 'SOMFY',
            ...items.map(it => String(it.manufacture || '').trim().toUpperCase()).filter(Boolean)
        ])).sort();
        const originSuggestions = Array.from(new Set([
            'KOREA', 'CHINA', 'MALAYSIA', 'GERMANY', 'AUSTRALIA', 'VIETNAM', 'TAIWAN', 'ITALY',
            ...items.map(it => String(it.made_in || '').trim().toUpperCase()).filter(Boolean)
        ])).sort();

        container.innerHTML = `
            <!-- Header -->
            <header class="top-header" style="margin-bottom: 4px;">
                <div class="header-left">
                    <h2>${isPartsTab ? t('Part Inventory', 'Part Inventory') : t('Profile Inventory', 'Profile Inventory')}</h2>
                </div>
                <div class="header-actions" style="display:flex; gap:6px; flex-wrap:wrap;">
                    <button type="button" class="btn btn-secondary" id="btnInvImportCsv">
                        <i data-lucide="upload"></i>
                        <span>${t('Import', 'Import')}</span>
                    </button>
                    <button type="button" class="btn btn-secondary" id="btnInvExportCsv">
                        <i data-lucide="download"></i>
                        <span>${t('Export', 'Export')}</span>
                    </button>
                    <button type="button" class="btn ${isProfilesTab ? 'btn-primary' : 'btn-secondary'}" id="btnInvAddProfile">
                        <i data-lucide="plus"></i>
                        <span>${t('+ Add Profile', '+ 신규 프로파일 등록')}</span>
                    </button>
                    <button type="button" class="btn ${isPartsTab ? 'btn-primary' : 'btn-secondary'}" id="btnInvAddPart">
                        <i data-lucide="plus"></i>
                        <span>${t('+ Add Part', '+ 신규 파트 등록')}</span>
                    </button>
                </div>
            </header>

            <!-- 4 KPI Cards (Profile DB vs Part DB clearly separated) -->
            <section class="kpi-grid" style="display:grid; grid-template-columns:repeat(4,1fr); gap:12px;">
                <div class="kpi-card inv-card-box" id="invKpiCardProfiles" style="cursor:pointer; border-top:2px solid var(--primary-bright);">
                    <div style="display:flex; justify-content:space-between; align-items:center; font-size:12px; font-weight:700; color:var(--text-muted);">
                        <span>${t('PROFILE DATABASE', '프로파일 전용 DB')}</span>
                        <span class="badge badge-info">${profileOnRackCount} On Rack</span>
                    </div>
                    <div class="mono" style="font-size:22px; font-weight:800; margin:5px 0; color:var(--primary-light);" id="invKpiTotalProfiles">
                        ${profileItems.length} <span style="font-size:12.5px; color:var(--text-muted); font-weight:600;">Profiles · ${profileTotalUnits.toLocaleString('en-AU')} EA</span>
                    </div>
                    <div style="font-size:11.5px; color:var(--text-muted);">${t(`public.profile_catalog · ${profileLowCount} Low Stock`, `profile_catalog · 안전재고 미달 ${profileLowCount}건`)}</div>
                </div>

                <div class="kpi-card inv-card-box" id="invKpiCardParts" style="cursor:pointer; border-top:2px solid var(--violet);">
                    <div style="display:flex; justify-content:space-between; align-items:center; font-size:12px; font-weight:700; color:var(--text-muted);">
                        <span>${t('PART DATABASE', '파트(부품) 전용 DB')}</span>
                        <span class="badge" style="background:var(--violet-soft); color:var(--violet);">${PART_CATEGORIES.length} Categories</span>
                    </div>
                    <div class="mono" style="font-size:22px; font-weight:800; margin:5px 0; color:var(--violet);" id="invKpiTotalParts">
                        ${partItems.length} <span style="font-size:12.5px; color:var(--text-muted); font-weight:600;">Parts · ${partTotalUnits.toLocaleString('en-AU')} Units</span>
                    </div>
                    <div style="font-size:11.5px; color:var(--text-muted);">${t(`public.part_catalog · ${partLowCount} Low Stock`, `part_catalog · 안전재고 미달 ${partLowCount}건`)}</div>
                </div>

                <div class="kpi-card inv-card-box" style="border-top:2px solid var(--rose-solid);">
                    <div style="display:flex; justify-content:space-between; align-items:center; font-size:12px; font-weight:700; color:var(--text-muted);">
                        <span>${t('LOW STOCK ALERTS', '안전재고 미달 알림')}</span>
                        <span class="badge ${kpi.lowStockCount > 0 ? 'badge-shortage' : 'badge-healthy'}">${kpi.lowStockCount > 0 ? t('Reorder Now', '발주 필요') : t('Healthy', '정상')}</span>
                    </div>
                    <div class="mono" style="font-size:22px; font-weight:800; margin:5px 0; color:${kpi.lowStockCount > 0 ? 'var(--rose)' : 'var(--emerald)'};" id="invKpiLowStock">
                        ${kpi.lowStockCount} <span style="font-size:12.5px; color:var(--text-muted); font-weight:600;">${t('Codes', '건')}</span>
                    </div>
                    <div style="font-size:11.5px; color:var(--text-muted);">${t(`Profiles: ${profileLowCount} · Parts: ${partLowCount}`, `프로파일 ${profileLowCount}건 · 파트 ${partLowCount}건`)}</div>
                </div>

                <div class="kpi-card inv-card-box" style="border-top:2px solid var(--emerald);">
                    <div style="display:flex; justify-content:space-between; align-items:center; font-size:12px; font-weight:700; color:var(--text-muted);">
                        <span>${canViewCost ? t('INVENTORY VALUATION', '총 재고 자산 가치') : t('AUTO-BOM DEDUCTIONS', '자동 차감 누적 건수')}</span>
                        <span class="badge badge-ok">Auto-BOM</span>
                    </div>
                    <div class="mono" style="font-size:21px; font-weight:800; margin:5px 0; color:var(--emerald);" id="invKpiValuation">
                        ${canViewCost
                            ? `$${kpi.totalValuation.toLocaleString('en-AU', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`
                            : `${kpi.todayDeductCount} ${t('Logs', '건')}`}
                    </div>
                    <div style="font-size:11.5px; color:var(--text-muted);">${t(`${kpi.todayDeductCount} Auto-BOM deduction logs recorded`, `작업지시서 자동 차감 ${kpi.todayDeductCount}건 기록`)}</div>
                </div>
            </section>

            <!-- Sub-navigation Segmented Tabs (Profiles DB | Parts DB | Logs | BOM) -->
            <div class="inv-subtabs-bar" style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:10px;">
                <div class="sub-tabs" id="invMainSubTabs">
                    <button type="button" class="sub-tab-btn ${uiState.activeSubTab === 'profiles' ? 'active' : ''}" data-inv-subtab="profiles">
                        ${t('Profile DB (Extrusions)', '프로파일 DB (Profile)')} (${profileItems.length})
                    </button>
                    <button type="button" class="sub-tab-btn ${uiState.activeSubTab === 'parts' ? 'active' : ''}" data-inv-subtab="parts">
                        ${t('Part DB (Components)', '파트 DB (Part)')} (${partItems.length})
                    </button>
                    <button type="button" class="sub-tab-btn ${uiState.activeSubTab === 'logs' ? 'active' : ''}" data-inv-subtab="logs">
                        ${t('Stock Movement & Auto-BOM Logs', '입출고 / 자동 차감 이력')} (${txs.length})
                    </button>
                    <button type="button" class="sub-tab-btn ${uiState.activeSubTab === 'bom' ? 'active' : ''}" data-inv-subtab="bom">
                        ${t('BOM Recipes & Analytics', '제품별 BOM 레시피')}
                    </button>
                </div>
                <div class="mono" style="font-size:12px; color:var(--text-muted); font-weight:700;">
                    ${isPartsTab ? 'PART DB' : 'PROFILE DB'}: <strong style="color:var(--text);">${filteredItems.length}</strong> / ${activePool.length} Codes
                </div>
            </div>

            <!-- 1. SEPARATED PROFILE DB OR PART DB TABLE SECTION -->
            <div class="${showStock ? '' : 'hidden'}" id="invStockPane">
                <div class="toolbar" style="margin-bottom:10px;">
                        <div class="search-box">
                        <i data-lucide="search"></i>
                        <input type="text" id="invSearchInput" value="${escapeHtml(uiState.searchQuery)}" placeholder="${isPartsTab
                            ? t('Search Part Code (FA-PCH-A1-15WH...), Name, Oztech Name, Colour, SIZE...', '파트 Code (FA-PCH-A1-15WH...), 품목명, 오즈텍명, 색상, 사이즈 검색...')
                            : t('Search Profile Code (FA-PKO-A1, FA-PMA-A6...), Name, Length, Colour, Mold, 3D Rack...', '프로파일 Code (FA-PKO-A1, FA-PMA-A6...), 품목명, 길이, 색상, 금형, 3D 랙 검색...')}">
                    </div>
                    <div class="filter-group" style="align-items:center;">
                        <select id="invProductFilter" class="form-select">
                            <option value="ALL" ${uiState.productFilter === 'ALL' ? 'selected' : ''}>${t('Product: ALL', '제품군: 전체')}</option>
                            ${availableProducts.map(prod => `
                                <option value="${escapeHtml(prod)}" ${uiState.productFilter === prod ? 'selected' : ''}>${escapeHtml(prod)}</option>
                            `).join('')}
                        </select>
                        ${isPartsTab ? `
                            <select id="invPartColourFilter" class="form-select">
                                <option value="ALL" ${uiState.partColourFilter === 'ALL' ? 'selected' : ''}>${t('Colour: ALL', '컬러: 전체')}</option>
                                ${availablePartColours.map(col => `
                                    <option value="${escapeHtml(col)}" ${uiState.partColourFilter === col ? 'selected' : ''}>${escapeHtml(col)}</option>
                                `).join('')}
                            </select>
                            <select id="invPartSizeFilter" class="form-select">
                                <option value="ALL" ${uiState.partSizeFilter === 'ALL' ? 'selected' : ''}>${t('SIZE: ALL', '사이즈: 전체')}</option>
                                ${availablePartSizes.map(sz => `
                                    <option value="${escapeHtml(sz)}" ${uiState.partSizeFilter === sz ? 'selected' : ''}>${escapeHtml(sz)}</option>
                                `).join('')}
                            </select>
                            <button type="button" class="btn-mini" id="btnInvApplyMasterParts" title="${t('Replace Part DB with official 166-part Master List & sync to Supabase', '공식 166개 마스터 파트 리스트로 덮어쓰기 및 Supabase 동기화')}">
                                ↻ ${t('Sync Master Parts (166)', '마스터 파트 반영 (166)')}
                            </button>
                        ` : `
                            <button type="button" class="btn-mini ${uiState.profileOnRackOnly ? 'btn-primary' : ''}" id="btnInvProfileOnRackOnly">
                                ${t('3D Rack Stock Only', '3D 랙 적재만 보기')} (${profileOnRackCount})
                            </button>
                        `}
                        <button type="button" class="inv-low-filter-btn ${uiState.lowStockOnly ? 'active' : ''}" id="btnInvLowStockOnly">
                            ${t('Low Stock Only', '안전재고 미달')} (${activeLowStockCount})
                        </button>
                    </div>
                </div>

                ${isPartsTab ? `
                    <!-- Part Sub-Type Pills (PART / BRACKET / IDLER) -->
                    <div class="inv-cat-pills" style="margin-bottom:10px;">
                        <button type="button" class="inv-cat-pill ${uiState.partTypeFilter === 'ALL' ? 'active' : ''}" data-inv-part-type="ALL">
                            ${t('All Parts', '전체 파트')} (${partItems.length})
                        </button>
                        ${PART_SUBTYPES.map(pt => {
                            const cnt = partItems.filter(i => inferPartSubtype(i, i.sku) === pt).length;
                            return `
                                <button type="button" class="inv-cat-pill ${uiState.partTypeFilter === pt ? 'active' : ''}" data-inv-part-type="${escapeHtml(pt)}">
                                    ${escapeHtml(pt)} (${cnt})
                                </button>
                            `;
                        }).join('')}
                    </div>
                ` : ''}

                <!-- Main Separated Inventory Table (Profile DB vs Part DB have distinct columns!) -->
                <div class="table-container" data-inv-scroll-tab="${escapeHtml(uiState.activeSubTab)}">
                    <table class="erp-table" id="inventoryTable">
                        <thead>
                            ${isPartsTab ? `
                                <tr>
                                    <th data-inv-sort="item_no" style="width:54px; cursor:pointer; user-select:none; white-space:nowrap;">No.${renderSortInd('item_no')}</th>
                                    <th data-inv-sort="sku" style="cursor:pointer; user-select:none; white-space:nowrap;">${t('Part Code', '파트 Code')}${renderSortInd('sku')}</th>
                                    <th data-inv-sort="product" style="cursor:pointer; user-select:none; white-space:nowrap;">${t('Product', '제품군')}${renderSortInd('product')}</th>
                                    <th data-inv-sort="type" style="cursor:pointer; user-select:none; white-space:nowrap;">${t('Type', '구분')}${renderSortInd('type')}</th>
                                    <th data-inv-sort="name" style="cursor:pointer; user-select:none;">${t('PART NAME (Eng / Oztech)', '파트명 (PART NAME)')}${renderSortInd('name')}</th>
                                    <th>${t('Colour', '컬러 (Colour)')}</th>
                                    <th>${t('SIZE', '사이즈 (SIZE)')}</th>
                                    <th>${t('Stock Status', '재고 상태')}</th>
                                    ${canViewCost ? `<th class="text-right">${t('Unit Cost', '단가 (AUD)')}</th>` : ''}
                                    <th>${t('Maker / Origin', '제조사 / 원산지')}</th>
                                    <th class="text-right">${t('Action', '관리')}</th>
                                </tr>
                            ` : `
                                <tr>
                                    <th data-inv-sort="item_no" style="width:54px; cursor:pointer; user-select:none; white-space:nowrap;">No.${renderSortInd('item_no')}</th>
                                    <th data-inv-sort="sku" style="cursor:pointer; user-select:none; white-space:nowrap;">${t('Profile Code / 3D Rack', '프로파일 Code / 3D 랙 위치')}${renderSortInd('sku')}</th>
                                    <th data-inv-sort="product" style="cursor:pointer; user-select:none; white-space:nowrap;">${t('Product', '제품군')}${renderSortInd('product')}</th>
                                    <th data-inv-sort="type" style="cursor:pointer; user-select:none; white-space:nowrap;">${t('Type', '구분')}${renderSortInd('type')}</th>
                                    <th data-inv-sort="name" style="cursor:pointer; user-select:none;">${t('PROFILE NAME (Eng)', '프로파일명 (PROFILE NAME)')}${renderSortInd('name')}</th>
                                    <th>${t('Spec (Length · Colour · Mold · Weight)', '규격 (길이 · 색상 · 금형 · 중량)')}</th>
                                    <th>${t('Stock Status', '재고 상태')}</th>
                                    ${canViewCost ? `<th class="text-right">${t('Unit Cost', '단가 (AUD)')}</th>` : ''}
                                    <th>${t('Maker / Origin', '제조사 / 원산지')}</th>
                                    <th class="text-right">${t('Action', '관리')}</th>
                                </tr>
                            `}
                        </thead>
                        <tbody id="inventoryTableBody">
                            ${filteredItems.length === 0 ? `
                                <tr>
                                    <td colspan="${isPartsTab ? (canViewCost ? 11 : 10) : (canViewCost ? 10 : 9)}" style="text-align:center; padding:32px; color:var(--text-muted);">
                                        <div style="margin-bottom:8px; font-weight:600; color:var(--text-secondary);">
                                            ${isPartsTab
                                                ? t('No matching parts found in Part DB. Click "+ Add Part" or adjust your filter.', '파트 DB에 일치하는 항목이 없습니다. "+ 신규 파트 등록" 버튼을 누르거나 필터를 변경해보세요.')
                                                : t('No matching profiles found in Profile DB. Click "Sync DB" or "+ Add Profile".', '프로파일 DB에 일치하는 항목이 없습니다. "DB 동기화" 또는 "+ 신규 프로파일 등록"을 이용하세요.')}
                                        </div>
                                    </td>
                                </tr>
                            ` : filteredItems.map(item => {
                                const h = getStockHealthStatus(item);
                                const isPart = item.item_type === 'PART';
                                const itemNoText = (item.item_no && item.item_no < 9999) ? String(item.item_no) : '-';
                                const prodBadge = item.product_group || ((item.product_lines && item.product_lines[0]) || '-');
                                const partSubtype = isPart ? inferPartSubtype(item, item.sku) : 'PROFILE';
                                const hasRackLoc = !isPart && Array.isArray(item.rack_locations) && item.rack_locations.length > 0;
                                const locDisplay = isPart
                                    ? (item.location || 'Parts Shelf')
                                    : (hasRackLoc
                                        ? item.location
                                        : (item.location && item.location !== 'Unassigned' ? item.location : t('Unassigned (Click for 3D Map)', '3D 랙 미배정 (클릭 시 확인)')));
                                const lenDisplay = (item.length_mm && item.length_mm !== '-')
                                    ? (String(item.length_mm).endsWith('mm') ? item.length_mm : `${item.length_mm}mm`)
                                    : '-';
                                const colDisplay = (item.colour && item.colour !== '-') ? item.colour : '-';
                                const sizeDisplay = (item.size && item.size !== '-')
                                    ? item.size
                                    : ((item.length_mm && item.length_mm !== '-') ? item.length_mm : '-');
                                const isInactive = String(item.active || 'YES').toUpperCase() === 'NO';

                                return `
                                    <tr data-id="${escapeHtml(item.id)}" data-sku="${escapeHtml(item.sku)}" style="${isInactive ? 'opacity:0.6;' : ''}">
                                        <td class="mono" style="font-weight:700; color:var(--text-muted);">
                                            ${escapeHtml(itemNoText)}
                                        </td>
                                        <td>
                                            <span class="card-id-code">${escapeHtml(item.sku)}</span>
                                            <div style="font-size:11px; color:${hasRackLoc ? 'var(--cyan)' : 'var(--text-muted)'}; margin-top:3px; font-weight:600; ${!isPart ? 'cursor:pointer;' : ''}" ${!isPart ? `data-open-3d-sku="${escapeHtml(item.sku)}" title="${t('Click to inspect on 3D Map', '클릭하여 3D 맵에서 위치 확인')}"` : ''}>
                                                📍 ${escapeHtml(locDisplay)}
                                            </div>
                                        </td>
                                        <td style="white-space:nowrap;">
                                            <span class="disc-tag" style="font-weight:700;">${escapeHtml(prodBadge)}</span>
                                        </td>
                                        <td style="white-space:nowrap;">
                                            <div style="display:inline-flex; gap:4px; align-items:center;">
                                                <span class="badge" style="font-size:10px; padding:2px 8px; background:${isPart ? (partSubtype === 'BRACKET' ? 'var(--amber-soft)' : (partSubtype === 'IDLER' ? 'var(--emerald-soft)' : 'var(--violet-soft)')) : 'var(--cyan-soft)'}; color:${isPart ? (partSubtype === 'BRACKET' ? 'var(--amber)' : (partSubtype === 'IDLER' ? 'var(--emerald)' : 'var(--violet)')) : 'var(--cyan)'};">
                                                    ${escapeHtml(partSubtype)}
                                                </span>
                                                ${isInactive ? `<span class="badge" style="font-size:10px;">NO</span>` : ''}
                                            </div>
                                        </td>
                                        <td class="primary-cell">
                                            <div style="display:flex; align-items:center; gap:9px;">
                                                <button type="button" data-quick-img-sku="${escapeHtml(item.sku)}" title="${item.img ? t('Click to change image', '클릭하여 이미지 변경') : t('Click to upload image', '클릭하여 이미지 등록')}" style="width:36px; height:36px; padding:0; border-radius:7px; border:${item.img ? '1px solid var(--border-strong)' : '1.5px dashed #94a3b8'}; background:#ffffff; cursor:pointer; display:inline-flex; align-items:center; justify-content:center; flex-shrink:0; overflow:hidden; transition:border-color 0.15s;">
                                                    ${item.img
                                                        ? `<img src="${escapeHtml(item.img)}" alt="" style="width:100%; height:100%; object-fit:contain; display:block;">`
                                                        : `<span style="font-size:14px; color:#94a3b8; line-height:1;">📷</span>`}
                                                </button>
                                                <div>
                                                    <strong>${escapeHtml(item.name)}</strong>
                                                    ${isPart && item.oztech_name ? `<div style="font-size:11px; color:var(--text-muted); margin-top:1px;">${escapeHtml(item.oztech_name)}</div>` : ''}
                                                </div>
                                            </div>
                                        </td>
                                        ${isPartsTab ? `
                                            <td style="font-size:12px; font-weight:700; color:var(--amber); white-space:nowrap;">
                                                ${escapeHtml(colDisplay)}
                                            </td>
                                            <td class="mono" style="font-size:12px; font-weight:800; color:var(--emerald); white-space:nowrap;">
                                                ${escapeHtml(sizeDisplay)}
                                            </td>
                                        ` : `
                                            <td style="font-size:11.5px; color:var(--text-secondary);">
                                                <div>
                                                    <strong class="mono" style="color:var(--emerald);">${escapeHtml(lenDisplay)}</strong><span style="color:var(--border-strong); margin:0 4px;">|</span>
                                                    <strong style="color:var(--amber);">${escapeHtml(colDisplay)}</strong>
                                                </div>
                                                ${(item.mold_no || item.weight_kg) ? `
                                                    <div class="mono" style="font-size:11px; color:var(--text-muted); margin-top:2px;">
                                                        ${item.mold_no ? `Mold: ${escapeHtml(item.mold_no)}` : ''}${item.mold_no && item.weight_kg ? ' · ' : ''}${item.weight_kg ? `${escapeHtml(item.weight_kg)} kg/m²` : ''}
                                                    </div>
                                                ` : ''}
                                            </td>
                                        `}
                                        <td>
                                            <div class="stock-health-wrap">
                                                <div style="display:flex; justify-content:space-between; align-items:center; font-size:11px; font-weight:700;">
                                                    <span class="badge ${h.badgeClass}">${h.label}</span>
                                                    ${h.level !== 'unplaced' ? `<span style="color:var(--text-muted);">${h.pct}%</span>` : ''}
                                                </div>
                                                <div class="stock-bar-track">
                                                    <div class="stock-bar-fill ${h.level} ${h.barColor}" style="width:${h.pct}%;"></div>
                                                </div>
                                            </div>
                                        </td>
                                        ${canViewCost ? `
                                            <td class="text-right money-val" style="white-space:nowrap; font-size:12.5px; color:var(--text-secondary);">
                                                $${Number(item.unit_cost || 0).toLocaleString('en-AU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                            </td>
                                        ` : ''}
                                        <td class="primary-cell">
                                            <strong style="font-size:12px;">${escapeHtml(item.manufacture || item.made_in || '-')}</strong>
                                            <small>${escapeHtml(item.manufacture && item.made_in ? item.made_in : '')}</small>
                                        </td>
                                        <td class="text-right">
                                            <div class="row-actions">
                                                <button type="button" class="btn-icon edit" data-edit-sku="${escapeHtml(item.id)}" title="${t('Edit', '수정')}">
                                                    <i data-lucide="pencil"></i>
                                                </button>
                                                <button type="button" class="btn-icon delete" data-del-sku="${escapeHtml(item.id)}" title="${t('Delete', '삭제')}">
                                                    <i data-lucide="trash-2"></i>
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                `;
                            }).join('')}
                        </tbody>
                    </table>
                </div>
            </div>

            <!-- 2. PRODUCT LINE CONSUMPTION ANALYTICS & LIVE BOM CALCULATOR -->
            <div class="inv-analytics-2col ${showBom ? '' : 'hidden'}" id="invBomPane">
                <div class="inv-card-box">
                    <div class="inv-card-head">
                        <h3>${t('Consumption Statistics by Product Line', '제품군별 부품 소모 통계')}</h3>
                        <span class="badge badge-healthy">FAA · WA · OZTECH · Genius · TruScreen · Louvre</span>
                    </div>
                    <div style="display:flex; flex-direction:column; gap:8px;">
                        ${prodStats.map(st => {
                            const maxUnits = Math.max(10, ...prodStats.map(p => p.unitsConsumed));
                            const maxCost = Math.max(400, ...prodStats.map(p => p.costAud));
                            const pct = canViewCost
                                ? (st.costAud > 0 ? Math.min(100, Math.max(8, Math.round((st.costAud / maxCost) * 100))) : 0)
                                : (st.unitsConsumed > 0 ? Math.min(100, Math.max(8, Math.round((st.unitsConsumed / maxUnits) * 100))) : 0);
                            return `
                                <div style="display:grid; grid-template-columns:85px 1fr ${canViewCost ? '110px' : '70px'}; align-items:center; gap:10px; font-size:12px;">
                                    <div>
                                        <strong style="color:#1e40af;">${escapeHtml(st.product)}</strong>
                                        <div style="font-size:10.5px; color:#64748b;">${st.txCount} ${t('deductions', '건 차감')}</div>
                                    </div>
                                    <div>
                                        <div class="stock-bar-track" style="height:8px; margin-top:0;">
                                            <div class="stock-bar-fill healthy" style="width:${pct}%; background:#2563eb;"></div>
                                        </div>
                                        <div style="font-size:11px; color:#475569; margin-top:2px;">
                                            ${t('Consumed', '누적 소모량')}: <strong>${st.unitsConsumed}</strong> units/m/sqm
                                        </div>
                                    </div>
                                    <div class="text-right money-val">
                                        ${canViewCost ? `$${st.costAud.toLocaleString('en-AU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : `${st.unitsConsumed}`}
                                    </div>
                                </div>
                            `;
                        }).join('')}
                    </div>
                </div>

                <div class="inv-card-box">
                    <div class="inv-card-head">
                        <h3>${t('Auto-BOM Recipe Preview & Test Job Deduction', '제품별 BOM 소요량 계산기 및 차감 테스트')}</h3>
                        <button type="button" class="btn-mini" id="btnInvSimulateBom" style="background:#2563eb; color:#fff; border-color:#1d4ed8;">
                            ${t('Test Auto-BOM Deduction', 'BOM 자동 차감 시뮬레이션')}
                        </button>
                    </div>
                    <div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:8px; margin-bottom:10px;">
                        <div class="inv-field">
                            <label>${t('Product Line', '제품군')}</label>
                            <select id="invSimProduct">
                                ${PRODUCT_LINES.map(p => `<option value="${p}" ${uiState.bomSimProduct === p ? 'selected' : ''}>${p}</option>`).join('')}
                            </select>
                        </div>
                        <div class="inv-field">
                            <label>${t('Width (mm)', '가로 폭 (mm)')}</label>
                            <input type="number" id="invSimWidth" value="${uiState.bomSimWidth}" step="100" min="600" max="12000">
                        </div>
                        <div class="inv-field">
                            <label>${t('Drop / Proj (mm)', '돌출 / 높이 (mm)')}</label>
                            <input type="number" id="invSimDrop" value="${uiState.bomSimDrop}" step="100" min="600" max="8000">
                        </div>
                    </div>
                    <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:6px; padding:8px 10px; font-size:12px;">
                        <div style="font-weight:700; color:#0f172a; margin-bottom:6px;">
                            ${t('BOM Deduction Formula for', 'BOM 자동 차감 산출 내역:')} <strong>${escapeHtml(uiState.bomSimProduct)}</strong> (${uiState.bomSimWidth}mm × ${uiState.bomSimDrop}mm):
                        </div>
                        <div style="display:flex; flex-wrap:wrap; gap:5px;">
                            ${simReqs.map(r => `
                                <span class="disc-tag" style="background:${r.sufficient ? '#eff6ff' : '#fef2f2'}; color:${r.sufficient ? '#1e40af' : '#dc2626'}; border-color:${r.sufficient ? '#bfdbfe' : '#fecaca'};">
                                    <strong>${escapeHtml(r.sku)}</strong>: -${r.required_qty}${escapeHtml(r.unit)} (${t('Stock', '재고')}: ${r.available_qty})
                                </span>
                            `).join('')}
                        </div>
                    </div>
                </div>
            </div>

            <!-- 3. STOCK MOVEMENT / AUTO-BOM DEDUCTION LOG TABLE -->
            <div class="inv-card-box ${showLogs ? '' : 'hidden'}" id="invLogsPane">
                <div class="inv-card-head" style="flex-wrap:wrap;">
                    <div>
                        <h3>${t('Stock Movement & Work Order Auto-BOM Deduction Log', '재고 입출고 및 작업지시서 자동 차감 이력')}</h3>
                    </div>
                    <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                        <input type="text" id="invLogSearchInput" value="${escapeHtml(uiState.logSearchQuery)}" placeholder="${t('Search Job ID, Order No, Code...', '작업지시서 번호, 오더 번호, Code 검색...')}" style="padding:5px 10px; border:1px solid #cbd5e1; border-radius:5px; font-size:12.5px;">
                        <select id="invLogTypeFilter" class="form-select" style="padding:5px 9px; font-size:12.5px;">
                            <option value="ALL" ${uiState.logTypeFilter === 'ALL' ? 'selected' : ''}>${t('All Movements', '전체 이력')} (${txs.length})</option>
                            <option value="JOB_DEDUCT" ${uiState.logTypeFilter === 'JOB_DEDUCT' ? 'selected' : ''}>${t('Work Order Auto-BOM Deductions', '작업지시서 BOM 자동 차감')}</option>
                            <option value="RESTOCK" ${uiState.logTypeFilter === 'RESTOCK' ? 'selected' : ''}>${t('Restock / Inbound', '입고 / 재고 보충')}</option>
                            <option value="MANUAL_ADJ" ${uiState.logTypeFilter === 'MANUAL_ADJ' ? 'selected' : ''}>${t('Manual Adjustments', '수동 재고 조정')}</option>
                        </select>
                    </div>
                </div>

                <div class="table-container">
                    <table class="erp-table" id="inventoryTransactionsTable">
                        <thead>
                            <tr>
                                <th>${t('Date / Time', '일시')}</th>
                                <th>${t('Type', '구분')}</th>
                                <th>${t('Job ID & Order No', '작업지시서 / 오더 번호')}</th>
                                <th>${t('Product Line', '제품군')}</th>
                                <th>${t('Code & Part Name', 'Code / 품목명')}</th>
                                <th class="text-right">${t('Qty Change', '수량 변동')}</th>
                                <th class="text-right">${t('Before → After Stock', '차감 전 → 차감 후')}</th>
                                <th>${t('Operator & Deduction Detail', '작업자 / 상세 내역')}</th>
                            </tr>
                        </thead>
                        <tbody id="inventoryTransactionsBody">
                            ${filteredTxs.length === 0 ? `
                                <tr>
                                    <td colspan="8" style="text-align:center; padding:22px; color:#64748b;">
                                        ${t('No stock movement or BOM deduction logs recorded yet.', '표시할 재고 입출고/자동 차감 이력이 없습니다.')}
                                    </td>
                                </tr>
                            ` : filteredTxs.slice(0, 50).map(tx => {
                                const isDeduct = Number(tx.qty_change) < 0;
                                const bClass = tx.tx_type === 'JOB_DEDUCT'
                                    ? 'badge-shortage'
                                    : (tx.tx_type === 'RESTOCK' ? 'badge-healthy' : 'badge-low');
                                return `
                                    <tr>
                                        <td style="font-size:11.5px; color:#475569; white-space:nowrap;">${escapeHtml(tx.timestamp)}</td>
                                        <td><span class="badge ${bClass}">${escapeHtml(tx.tx_type)}</span></td>
                                        <td>
                                            <span class="card-id-code">${escapeHtml(tx.ref_job_no || '-')}</span>
                                            ${tx.ref_order_no && tx.ref_order_no !== '-' ? `<div style="font-size:11px; color:#64748b; margin-top:2px;">Order: ${escapeHtml(tx.ref_order_no)}</div>` : ''}
                                        </td>
                                        <td><span class="disc-tag">${escapeHtml(tx.product_code)}</span></td>
                                        <td class="primary-cell">
                                            <strong>${escapeHtml(tx.sku)}</strong>
                                            <small>${escapeHtml(tx.item_name)}</small>
                                        </td>
                                        <td class="text-right money-val" style="color:${isDeduct ? '#dc2626' : '#15803d'}; font-weight:800;">
                                            ${isDeduct ? '' : '+'}${Number(tx.qty_change).toLocaleString('en-AU', { maximumFractionDigits: 2 })} ${escapeHtml(tx.unit)}
                                        </td>
                                        <td class="text-right money-val" style="font-size:12px; color:#475569;">
                                            ${Number(tx.before_qty).toLocaleString('en-AU', { maximumFractionDigits: 2 })} → <strong>${Number(tx.after_qty).toLocaleString('en-AU', { maximumFractionDigits: 2 })}</strong> ${escapeHtml(tx.unit)}
                                        </td>
                                        <td class="primary-cell">
                                            <strong style="font-size:12px;">${escapeHtml(tx.performed_by)}</strong>
                                            <small>${escapeHtml(tx.notes)}</small>
                                        </td>
                                    </tr>
                                `;
                            }).join('')}
                        </tbody>
                    </table>
                </div>
            </div>

            <!-- MODAL: ADD / EDIT PROFILE OR PART (SEPARATED DB) -->
            ${uiState.isModalOpen ? `
                <div class="inv-modal-overlay" id="invPartModal">
                    <div class="inv-modal-box">
                        <div class="modal-header">
                            <div class="modal-title-wrap">
                                <h3>${editingItem
                                    ? (activeModalType === 'PART' ? t('EDIT PART (PART DB)', '파트 정보 수정 (파트 전용 DB)') : t('EDIT PROFILE (PROFILE DB)', '프로파일 정보 수정 (프로파일 전용 DB)'))
                                    : (activeModalType === 'PART' ? t('ADD NEW PART (PART DB)', '신규 파트 등록 (파트 전용 DB)') : t('ADD NEW PROFILE (PROFILE DB)', '신규 프로파일 등록 (프로파일 전용 DB)'))}</h3>
                                <span class="card-id-pill">${activeModalType === 'PART' ? 'PART DB' : 'PROFILE DB'} · ${editingItem ? escapeHtml(editingItem.sku) : 'NEW'}</span>
                            </div>
                            <button type="button" class="btn-close" id="btnInvCloseModal">✕</button>
                        </div>
                        <form id="invPartForm">
                            <input type="hidden" id="invFormItemType" value="${activeModalType}">
                            <datalist id="invMadeInDatalist">
                                ${originSuggestions.map(v => `<option value="${escapeHtml(v)}"></option>`).join('')}
                            </datalist>
                            <datalist id="invMakerDatalist">
                                ${makerSuggestions.map(v => `<option value="${escapeHtml(v)}"></option>`).join('')}
                            </datalist>
                            <div class="inv-modal-grid">
                                ${activeModalType === 'PART' ? `
                                    <div class="inv-field">
                                        <label for="invFormPartNo">${t('No. *', '번호 (No.) *')}</label>
                                        <input type="number" min="1" step="1" id="invFormPartNo" required value="${editingItem && editingItem.item_no && editingItem.item_no < 9999 ? editingItem.item_no : (partItems.reduce((mx, p) => Math.max(mx, (Number(p.item_no) < 9999 ? Number(p.item_no) : 0)), 0) + 1)}">
                                    </div>
                                    <div class="inv-field">
                                        <label for="invFormProduct">${t('Product *', '제품군 (Product) *')}</label>
                                        <select id="invFormProduct" required>
                                            ${PRODUCT_LINES.map(p => `
                                                <option value="${escapeHtml(p)}" ${(editingItem ? String(editingItem.product_group || 'FAA').toUpperCase() : 'FAA') === p.toUpperCase() ? 'selected' : ''}>${escapeHtml(p)}</option>
                                            `).join('')}
                                        </select>
                                    </div>
                                    <div class="inv-field">
                                        <label for="invFormPartSubtype">${t('Part Type *', '파트 구분 (Type) *')}</label>
                                        <select id="invFormPartSubtype" required>
                                            ${PART_SUBTYPES.map(st => `
                                                <option value="${escapeHtml(st)}" ${(editingItem ? inferPartSubtype(editingItem, editingItem.sku) : 'PART') === st ? 'selected' : ''}>${escapeHtml(st)}</option>
                                            `).join('')}
                                        </select>
                                        <input type="hidden" id="invFormCategory" value="${escapeHtml(editingItem ? (editingItem.category || 'Hardware & Brackets') : 'Hardware & Brackets')}">
                                    </div>
                                    <div class="inv-field">
                                        <label for="invFormActive">${t('ACTIVE', '활성 (ACTIVE)')}</label>
                                        <select id="invFormActive">
                                            <option value="YES" ${!editingItem || String(editingItem.active || 'YES').toUpperCase() !== 'NO' ? 'selected' : ''}>YES</option>
                                            <option value="NO" ${editingItem && String(editingItem.active || '').toUpperCase() === 'NO' ? 'selected' : ''}>NO</option>
                                        </select>
                                    </div>
                                    <div class="inv-field">
                                        <label for="invFormManufacture">${t('Maker (Manufacture)', '제조사 (Maker)')}</label>
                                        <input type="text" id="invFormManufacture" list="invMakerDatalist" value="${escapeHtml(editingItem ? (editingItem.manufacture || '') : '')}" placeholder="OZTECH / DUOCAI / ULK / GAIGER">
                                    </div>
                                    <div class="inv-field">
                                        <label for="invFormMadeIn">${t('Origin (MADE IN)', '원산지 (Origin)')}</label>
                                        <input type="text" id="invFormMadeIn" list="invMadeInDatalist" value="${escapeHtml(editingItem ? (editingItem.made_in || '') : 'KOREA')}" placeholder="KOREA / CHINA / GERMANY / AUSTRALIA">
                                    </div>
                                    <div class="inv-field">
                                        <label for="invFormColour">${t('Colour *', '컬러 (Colour) *')}</label>
                                        <input type="text" id="invFormColour" required list="invPartColourDatalist" value="${escapeHtml(editingItem && editingItem.colour && editingItem.colour !== '-' ? editingItem.colour : 'WHITE')}" placeholder="WHITE / BLACK / CHARCOAL / WOODLAND GREY / MF / NO">
                                        <datalist id="invPartColourDatalist">
                                            ${PART_COLOUR_PRESETS.map(c => `<option value="${escapeHtml(c)}"></option>`).join('')}
                                        </datalist>
                                    </div>
                                    <div class="inv-field">
                                        <label for="invFormSize">${t('SIZE *', '사이즈 (SIZE) *')}</label>
                                        <input type="text" id="invFormSize" required list="invPartSizeDatalist" value="${escapeHtml(editingItem && (editingItem.size || editingItem.length_mm) && (editingItem.size || editingItem.length_mm) !== '-' ? (editingItem.size || editingItem.length_mm) : 'EA')}" placeholder="1500 / 2000 / 2500 / 3000 / LEFT / RIGHT / COMMON / KIT / EA / PAIR">
                                        <datalist id="invPartSizeDatalist">
                                            ${PART_SIZE_PRESETS.map(s => `<option value="${escapeHtml(s)}"></option>`).join('')}
                                        </datalist>
                                    </div>
                                    <div class="inv-field full">
                                        <div style="display:flex; align-items:center; justify-content:space-between; gap:8px;">
                                            <label for="invFormSku" style="margin:0;">${t('Part Code *', '파트 코드 (Part Code) *')}</label>
                                            <button type="button" id="btnInvAutoPartCode" class="btn-mini" style="font-size:11px; padding:2px 8px;">↻ ${t('Auto Code', '코드 자동생성')}</button>
                                        </div>
                                        <input type="text" id="invFormSku" required value="${escapeHtml(editingItem ? editingItem.sku : '')}" placeholder="e.g. FA-PCH-A1-15WH / FA-BKO-A13-KIMF" style="font-family:var(--font-mono); font-weight:800; color:var(--primary-light);">
                                        <div id="invPartCodeRuleHint" style="font-size:11px; color:var(--text-muted); margin-top:2px; font-family:var(--font-mono);"></div>
                                    </div>
                                    <div class="inv-field">
                                        <label for="invFormName">${t('PART NAME (Eng) *', '파트명 (Eng) *')}</label>
                                        <input type="text" id="invFormName" required value="${escapeHtml(editingItem ? editingItem.name : '')}" placeholder="e.g. TITAN ARM / WALL BRACKET">
                                    </div>
                                    <div class="inv-field">
                                        <label for="invFormOztechName">${t('OZTECH NAME (Korean)', '오즈텍명 (한글)')}</label>
                                        <input type="text" id="invFormOztechName" value="${escapeHtml(editingItem ? (editingItem.oztech_name || '') : '')}" placeholder="e.g. 타이탄용 암 / 벽 브라켓">
                                    </div>
                                ` : `
                                    <div class="inv-field">
                                        <label for="invFormNo">${t('No. *', '번호 (No.) *')}</label>
                                        <input type="number" min="1" step="1" id="invFormNo" required value="${editingItem && editingItem.item_no && editingItem.item_no < 9999 ? editingItem.item_no : (profileItems.reduce((mx, p) => Math.max(mx, (Number(p.item_no) < 9999 ? Number(p.item_no) : 0)), 0) + 1)}" placeholder="e.g. 1">
                                    </div>
                                    <div class="inv-field">
                                        <label for="invFormSku">${t('Profile Code *', '프로파일 Code *')}</label>
                                        <input type="text" id="invFormSku" required value="${escapeHtml(editingItem ? editingItem.sku : `FA-PKO-NEW-${Math.floor(100 + Math.random() * 899)}`)}" placeholder="e.g. FA-PKO-A1-4.7WH">
                                    </div>
                                    <div class="inv-field">
                                        <label for="invFormProduct">${t('Product Line', '제품군 (Product)')}</label>
                                        <select id="invFormProduct">
                                            <option value="">ALL / Common</option>
                                            ${PRODUCT_LINES.map(p => `
                                                <option value="${escapeHtml(p)}" ${editingItem && String(editingItem.product_group || '').toUpperCase() === p.toUpperCase() ? 'selected' : ''}>${escapeHtml(p)}</option>
                                            `).join('')}
                                        </select>
                                    </div>
                                    <div class="inv-field">
                                        <label for="invFormLengthMm">${t('Length (mm)', '바 길이 (mm)')}</label>
                                        <input type="text" id="invFormLengthMm" value="${escapeHtml(editingItem && editingItem.length_mm && editingItem.length_mm !== '-' ? editingItem.length_mm : '')}" placeholder="e.g. 4700 / 5800 / 6700 / 11000">
                                    </div>
                                    <div class="inv-field">
                                        <label for="invFormManufacture">${t('Maker (Manufacture)', '제조사 (Maker)')}</label>
                                        <input type="text" id="invFormManufacture" list="invMakerDatalist" value="${escapeHtml(editingItem ? (editingItem.manufacture || '') : '')}" placeholder="OZTECH / DUOCAI / ULK / ...">
                                    </div>
                                    <div class="inv-field">
                                        <label for="invFormMadeIn">${t('Origin (MADE IN)', '원산지 (Origin)')}</label>
                                        <input type="text" id="invFormMadeIn" list="invMadeInDatalist" value="${escapeHtml(editingItem ? (editingItem.made_in || '') : '')}" placeholder="KOREA / CHINA / MALAYSIA / AUSTRALIA">
                                    </div>
                                    <input type="hidden" id="invFormCategory" value="Extrusions / Aluminium Profiles">
                                    <div class="inv-field">
                                        <label for="invFormColour">${t('Colour', '색상 (Colour)')}</label>
                                        <input type="text" id="invFormColour" value="${escapeHtml(editingItem && editingItem.colour && editingItem.colour !== '-' ? editingItem.colour : '')}" placeholder="e.g. White, Black, Mill Finish">
                                    </div>
                                    <div class="inv-field">
                                        <label for="invFormName">${t('Profile Name (Eng) *', '프로파일명 (Eng) *')}</label>
                                        <input type="text" id="invFormName" required value="${escapeHtml(editingItem ? editingItem.name : '')}" placeholder="e.g. FAMILY FRONT BAR / SQUARE BAR">
                                    </div>
                                `}
                                <div class="inv-field">
                                    <label for="invFormUnit">${t('Unit *', '단위 *')}</label>
                                    <select id="invFormUnit">
                                        ${['EA', 'PAIR', 'KIT', 'SET', 'm', 'sqm', 'kg', 'roll'].map(u => `
                                            <option value="${u}" ${editingItem && String(editingItem.unit || 'EA').toUpperCase() === u.toUpperCase() ? 'selected' : ''}>${u}</option>
                                        `).join('')}
                                    </select>
                                </div>
                                ${canViewCost ? `
                                    <div class="inv-field">
                                        <label for="invFormUnitCost">${t('Unit Cost ($ AUD) *', '단가 ($ AUD) *')}</label>
                                        <input type="number" step="0.01" min="0" id="invFormUnitCost" required value="${editingItem ? editingItem.unit_cost : (activeModalType === 'PART' ? 15.00 : 38.00)}">
                                    </div>
                                ` : ''}
                                ${activeModalType === 'PART' ? `
                                    <div class="inv-field ${canViewCost ? 'full' : ''}">
                                        <label for="invFormPartLocation">${t('Bin / Shelf Location (Part DB)', '파트 보관 위치 (선반/박스)')}</label>
                                        <input type="text" id="invFormPartLocation" value="${escapeHtml(editingItem ? (editingItem.location || 'Parts Shelf') : 'Parts Shelf')}" placeholder="e.g. Bin H-01 / Motor Cage M-01 / Roll Bay F-01">
                                    </div>
                                ` : `
                                    <div class="inv-field ${canViewCost ? 'full' : ''}">
                                        <label for="invFormRackSelect">${t('3D Warehouse Rack & Level (Profile DB)', '3D 창고 랙 및 적재 단수 (프로파일 DB)')}</label>
                                        <div style="display:flex; gap:6px; min-width:0;">
                                            <select id="invFormRackSelect" style="flex:1; min-width:0;">
                                                <option value="">${t('Keep Current / Auto Rack', '현재 랙 유지 / 기본 랙 자동배정')}</option>
                                                ${(uiState.racks3dList || []).map(r => {
                                                    const curRackId = (editingItem && Array.isArray(editingItem.rack_locations) && editingItem.rack_locations[0])
                                                        ? editingItem.rack_locations[0].rack_id
                                                        : '';
                                                    return `<option value="${escapeHtml(r.id)}" ${curRackId === r.id ? 'selected' : ''}>${escapeHtml(r.codeLabel)} (${escapeHtml(r.fac)} · ${r.floor === 'MEZZANINE' ? '2F' : '1F'})</option>`;
                                                }).join('')}
                                            </select>
                                            <select id="invFormTierSelect" style="width:76px; flex-shrink:0;">
                                                ${[1, 2, 3, 4, 5, 6].map(tNum => {
                                                    const curTier = (editingItem && Array.isArray(editingItem.rack_locations) && editingItem.rack_locations[0])
                                                        ? Number(editingItem.rack_locations[0].tier) || 1
                                                        : 1;
                                                    return `<option value="${tNum}" ${curTier === tNum ? 'selected' : ''}>L${tNum}</option>`;
                                                }).join('')}
                                            </select>
                                        </div>
                                        <input type="hidden" id="invFormLocation" value="${escapeHtml(editingItem ? (editingItem.location || 'Unassigned') : 'C-1F-A1')}">
                                    </div>
                                `}
                                <!-- Item Image Upload & Preview (Profile DB & Part DB) -->
                                <div class="inv-field full">
                                    <label for="invFormImgUrl">${t('Item Image (Upload File, Paste Screenshot Ctrl+V, or Image URL)', '품목 이미지 (파일 업로드, 스크린샷 붙여넣기 Ctrl+V 또는 이미지 URL)')}</label>
                                    <div style="display:flex; align-items:center; gap:12px; padding:10px 12px; border:1px solid #cbd5e1; border-radius:8px; background:#f8fafc;">
                                        <div id="invFormImgPreviewBox" style="width:68px; height:68px; border-radius:8px; border:1px solid #cbd5e1; background:#ffffff; display:flex; align-items:center; justify-content:center; overflow:hidden; flex-shrink:0;">
                                            ${editingItem && editingItem.img
                                                ? `<img id="invFormImgPreview" src="${escapeHtml(editingItem.img)}" alt="Preview" style="width:100%; height:100%; object-fit:contain; display:block;">`
                                                : `<span id="invFormImgPlaceholder" style="font-size:24px; color:#94a3b8;">📷</span>`}
                                        </div>
                                        <div style="flex:1; min-width:0; display:flex; flex-direction:column; gap:7px;">
                                            <div style="display:flex; flex-wrap:wrap; align-items:center; gap:6px;">
                                                <input type="file" id="invFormImgFile" accept="image/*" style="display:none;">
                                                <button type="button" class="btn btn-secondary" id="btnInvFormImgUpload" style="padding:5px 11px; font-size:12px; font-weight:700;">
                                                    📷 ${t('Upload Image', '이미지 파일 선택')}
                                                </button>
                                                <button type="button" class="btn-mini" id="btnInvFormImgClear" style="${editingItem && editingItem.img ? '' : 'display:none;'} color:#dc2626; border-color:#fecaca; background:#fef2f2; font-weight:700;">
                                                    ✕ ${t('Remove', '이미지 삭제')}
                                                </button>
                                            </div>
                                            <input type="text" id="invFormImgUrl" value="${escapeHtml(editingItem && editingItem.img ? editingItem.img : '')}" placeholder="${t('Image URL or auto-filled after upload...', '이미지 URL 입력 또는 파일 업로드 시 자동 입력...')}" style="font-size:12px;">
                                        </div>
                                    </div>
                                </div>
                            </div>
                            <div class="modal-footer-full" style="padding:12px 20px; border-top:1px solid var(--border); display:flex; justify-content:flex-end; gap:8px;">
                                <button type="button" class="btn btn-secondary" id="btnInvCancelModal">${t('Cancel', '취소')}</button>
                                <button type="submit" class="btn btn-primary" id="btnInvSaveModal">${activeModalType === 'PART' ? t('Save to Part DB', '파트 DB 저장') : t('Save to Profile DB', '프로파일 DB 저장')}</button>
                            </div>
                        </form>
                    </div>
                </div>
            ` : ''}
            <input type="file" id="invQuickImgFileInput" accept="image/*" style="display:none;">
        `;

        bindInventoryDomEvents(container);
        if (prevTableScrollTop > 0) {
            const nextTableScrollEl = container.querySelector('#invStockPane > .table-container');
            if (nextTableScrollEl) nextTableScrollEl.scrollTop = prevTableScrollTop;
        }
        if (window.lucide && typeof window.lucide.createIcons === 'function') {
            try { window.lucide.createIcons(); } catch (e) {}
        }
    }

    function bindInventoryDomEvents(container) {
        // Copy Split DB SQL helper (when profile_catalog / part_catalog not yet created in Supabase)
        const btnCopySplitSql = container.querySelector('#btnInvCopySplitSql');
        if (btnCopySplitSql) {
            btnCopySplitSql.addEventListener('click', async () => {
                try {
                    const res = await fetch(`supabase_inventory_split.sql?t=${Date.now()}`);
                    const sqlText = res.ok ? await res.text() : 'Run supabase_inventory_split.sql in Supabase SQL Editor.';
                    if (navigator.clipboard && navigator.clipboard.writeText) {
                        await navigator.clipboard.writeText(sqlText);
                        showDbSyncToast(t('Copied supabase_inventory_split.sql! Paste into Supabase SQL Editor & Run.', 'supabase_inventory_split.sql이 복사되었습니다! Supabase SQL Editor에서 실행하세요.'), 'success');
                    }
                } catch (_) {
                    showDbSyncToast(t('Open supabase_inventory_split.sql in workspace and run it in Supabase SQL Editor.', '워크스페이스의 supabase_inventory_split.sql 파일을 Supabase SQL Editor에서 실행하세요.'), 'saving');
                }
            });
        }

        // 3D Map Sync & Open buttons
        const btnSync3d = container.querySelector('#btnInvSync3dDb');
        if (btnSync3d) {
            btnSync3d.addEventListener('click', () => {
                syncFromSupabase3dMapDatabase({ silent: false });
            });
        }
        const btnOpen3dView = container.querySelector('#btnInvOpen3dMapView');
        if (btnOpen3dView) {
            btnOpen3dView.addEventListener('click', () => {
                setMainView('3d-map');
            });
        }
        const kpiProfCard = container.querySelector('#invKpiCardProfiles');
        if (kpiProfCard) {
            kpiProfCard.addEventListener('click', () => {
                uiState.activeMainView = 'profiles';
                uiState.activeSubTab = 'profiles';
                uiState.categoryFilter = 'ALL';
                renderInventoryView();
            });
        }
        const kpiPartCard = container.querySelector('#invKpiCardParts');
        if (kpiPartCard) {
            kpiPartCard.addEventListener('click', () => {
                uiState.activeMainView = 'parts';
                uiState.activeSubTab = 'parts';
                uiState.categoryFilter = 'ALL';
                renderInventoryView();
            });
        }
        container.querySelectorAll('[data-open-3d-sku]').forEach(locEl => {
            locEl.addEventListener('click', (e) => {
                e.stopPropagation();
                open3dMapForItem(locEl.getAttribute('data-open-3d-sku'));
            });
        });

        const btnOnRackOnly = container.querySelector('#btnInvProfileOnRackOnly');
        if (btnOnRackOnly) {
            btnOnRackOnly.addEventListener('click', () => {
                uiState.profileOnRackOnly = !uiState.profileOnRackOnly;
                renderInventoryView();
            });
        }

        // Product dropdown
        const prodSel = container.querySelector('#invProductFilter');
        if (prodSel) {
            prodSel.addEventListener('change', (e) => {
                uiState.productFilter = e.target.value;
                renderInventoryView();
            });
        }

        // Column header sorting (Product, Type, No., Code, Name)
        container.querySelectorAll('[data-inv-sort]').forEach(th => {
            th.addEventListener('click', () => {
                const key = th.getAttribute('data-inv-sort');
                if (!key) return;
                if (uiState.sortKey === key) {
                    uiState.sortDir = uiState.sortDir === 'asc' ? 'desc' : 'asc';
                } else {
                    uiState.sortKey = key;
                    uiState.sortDir = 'asc';
                }
                renderInventoryView();
            });
        });

        // Sub-tabs (Profiles DB / Parts DB / Logs / BOM)
        container.querySelectorAll('[data-inv-subtab]').forEach(btn => {
            btn.addEventListener('click', () => {
                const nextTab = btn.dataset.invSubtab;
                uiState.activeSubTab = nextTab;
                if (nextTab === 'profiles' || nextTab === 'parts') {
                    uiState.activeMainView = nextTab;
                    uiState.categoryFilter = 'ALL';
                    uiState.productFilter = 'ALL';
                    try { window.history.replaceState(null, '', `inventory.html?tab=${nextTab}`); } catch (_) {}
                }
                renderInventoryView();
            });
        });

        // Search input
        const searchInp = container.querySelector('#invSearchInput');
        if (searchInp) {
            searchInp.addEventListener('input', (e) => {
                uiState.searchQuery = e.target.value;
                const pos = e.target.selectionStart;
                renderInventoryView();
                const nextEl = document.getElementById('invSearchInput');
                if (nextEl) {
                    nextEl.focus();
                    try { nextEl.setSelectionRange(pos, pos); } catch (err) {}
                }
            });
        }

        // Part Colour, SIZE, Sub-type, and Master Part Replace controls
        const partColSel = container.querySelector('#invPartColourFilter');
        if (partColSel) {
            partColSel.addEventListener('change', (e) => {
                uiState.partColourFilter = e.target.value;
                renderInventoryView();
            });
        }
        const partSizeSel = container.querySelector('#invPartSizeFilter');
        if (partSizeSel) {
            partSizeSel.addEventListener('change', (e) => {
                uiState.partSizeFilter = e.target.value;
                renderInventoryView();
            });
        }
        container.querySelectorAll('[data-inv-part-type]').forEach(pill => {
            pill.addEventListener('click', () => {
                uiState.partTypeFilter = pill.dataset.invPartType || 'ALL';
                renderInventoryView();
            });
        });
        const btnApplyMasterParts = container.querySelector('#btnInvApplyMasterParts');
        if (btnApplyMasterParts) {
            btnApplyMasterParts.addEventListener('click', () => {
                const cnt = Array.isArray(window.GSWORLD_PART_MASTER_LIST) ? window.GSWORLD_PART_MASTER_LIST.length : 166;
                if (!confirm(t(
                    `Replace all existing items in Part DB with the official ${cnt}-part Master List and sync to Supabase?`,
                    `기존 파트 DB의 모든 항목을 제거하고 공식 ${cnt}개 마스터 파트 리스트로 업데이트(Supabase 동기화 포함)하시겠습니까?`
                ))) return;
                replacePartDatabaseWithMasterList({ force: true, pushCloud: true });
            });
        }

        // Category dropdown (legacy fallback)
        const catSel = container.querySelector('#invCategoryFilter');
        if (catSel) {
            catSel.addEventListener('change', (e) => {
                uiState.categoryFilter = e.target.value;
                renderInventoryView();
            });
        }

        // Category pills (legacy fallback)
        container.querySelectorAll('[data-inv-cat]').forEach(pill => {
            pill.addEventListener('click', () => {
                uiState.categoryFilter = pill.dataset.invCat;
                renderInventoryView();
            });
        });

        // Low stock filter
        const btnLow = container.querySelector('#btnInvLowStockOnly');
        if (btnLow) {
            btnLow.addEventListener('click', () => {
                uiState.lowStockOnly = !uiState.lowStockOnly;
                renderInventoryView();
            });
        }

        // Direct inline Stock Qty input -> saves immediately to Supabase DB
        container.querySelectorAll('[data-inline-qty-sku]').forEach(inp => {
            inp.addEventListener('click', (e) => {
                e.stopPropagation();
                inp.select();
            });
            inp.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    inp.blur();
                }
            });
            inp.addEventListener('change', (e) => {
                e.stopPropagation();
                const sku = inp.getAttribute('data-inline-qty-sku');
                const nextVal = Math.max(0, Math.round(Number(inp.value) || 0));
                inp.value = String(nextVal);
                setExactStockQty(sku, nextVal, `Inline stock edit (${nextVal})`);
            });
        });

        // Direct inline Min Safety Stock input -> saves immediately to Supabase DB
        container.querySelectorAll('[data-inline-min-sku]').forEach(inp => {
            inp.addEventListener('click', (e) => {
                e.stopPropagation();
                inp.select();
            });
            inp.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    inp.blur();
                }
            });
            inp.addEventListener('change', (e) => {
                e.stopPropagation();
                const sku = inp.getAttribute('data-inline-min-sku');
                const nextMin = Math.max(0, Math.round(Number(inp.value) || 0));
                inp.value = String(nextMin);
                setExactMinSafetyQty(sku, nextMin);
            });
        });

        // Quick 1-Click Image Upload from Profile DB / Part DB table rows
        const quickImgFileInput = container.querySelector('#invQuickImgFileInput');
        container.querySelectorAll('[data-quick-img-sku]').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const sku = btn.getAttribute('data-quick-img-sku');
                if (!sku || !quickImgFileInput) return;
                pendingQuickImgSku = sku;
                quickImgFileInput.value = '';
                quickImgFileInput.click();
            });
        });
        if (quickImgFileInput) {
            quickImgFileInput.addEventListener('change', async (e) => {
                const file = e.target.files && e.target.files[0];
                const sku = pendingQuickImgSku;
                pendingQuickImgSku = '';
                if (!file || !sku) return;
                const targetItem = getInventoryItems().find(i => String(i.sku || '').trim().toUpperCase() === String(sku).trim().toUpperCase());
                if (!targetItem) return;
                try {
                    const dataUrl = await compressInventoryImageFile(file, 280);
                    savePartItem({ ...targetItem, img: dataUrl }, targetItem.id);
                    showDbSyncToast(t(`Image updated for [${targetItem.sku}] & syncing to Supabase...`, `[${targetItem.sku}] 이미지 등록 완료 (Supabase 동기화 중)...`), 'success');
                } catch (err) {
                    showDbSyncToast(t('Failed to process image file.', '이미지 파일을 처리할 수 없습니다.'), 'error');
                }
            });
        }

        // Edit Part
        container.querySelectorAll('[data-edit-sku]').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                uiState.editingPartId = btn.dataset.editSku;
                uiState.isModalOpen = true;
                renderInventoryView();
            });
        });

        // Delete Part
        container.querySelectorAll('[data-del-sku]').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                deletePartItem(btn.dataset.delSku);
            });
        });

        // Add Profile (Profile DB)
        const btnAddProfile = container.querySelector('#btnInvAddProfile');
        if (btnAddProfile) {
            btnAddProfile.addEventListener('click', () => {
                uiState.editingPartId = null;
                uiState.modalItemType = 'PROFILE';
                uiState.isModalOpen = true;
                renderInventoryView();
            });
        }

        // Add Part (Part DB)
        const btnAdd = container.querySelector('#btnInvAddPart');
        if (btnAdd) {
            btnAdd.addEventListener('click', () => {
                uiState.editingPartId = null;
                uiState.modalItemType = 'PART';
                uiState.isModalOpen = true;
                renderInventoryView();
            });
        }

        // Restock All Low Stock
        const btnRestockAll = container.querySelector('#btnInvRestockAll');
        if (btnRestockAll) {
            btnRestockAll.addEventListener('click', () => {
                restockAllLowItems();
            });
        }

        // Import CSV / Excel (Part Inventory & Profile Inventory)
        const btnImport = container.querySelector('#btnInvImportCsv');
        if (btnImport) {
            btnImport.addEventListener('click', () => {
                openInventoryImportModal(uiState.activeSubTab === 'parts' ? 'PART' : 'PROFILE');
            });
        }

        // Export CSV
        const btnExport = container.querySelector('#btnInvExportCsv');
        if (btnExport) {
            btnExport.addEventListener('click', exportInventoryCsv);
        }

        // BOM Simulator controls
        const simProd = container.querySelector('#invSimProduct');
        const simWidth = container.querySelector('#invSimWidth');
        const simDrop = container.querySelector('#invSimDrop');
        [simProd, simWidth, simDrop].forEach(el => {
            if (el) {
                el.addEventListener('change', () => {
                    if (simProd) uiState.bomSimProduct = simProd.value;
                    if (simWidth) uiState.bomSimWidth = Number(simWidth.value) || 3600;
                    if (simDrop) uiState.bomSimDrop = Number(simDrop.value) || 2500;
                    renderInventoryView();
                });
            }
        });

        const btnSimBom = container.querySelector('#btnInvSimulateBom');
        if (btnSimBom) {
            btnSimBom.addEventListener('click', () => {
                const simNo = Math.floor(5200 + Math.random() * 799);
                deductPartsForJob({
                    job_no: `JOB-2026-${simNo}`,
                    order_no: `ORD-2026-${simNo}`,
                    product_code: uiState.bomSimProduct,
                    width_mm: uiState.bomSimWidth,
                    drop_mm: uiState.bomSimDrop,
                    qty: 1,
                    motor_type: uiState.bomSimMotor,
                    frame_color: uiState.bomSimColor
                }, { force: true });
            });
        }

        // Log search & filter
        const logSearch = container.querySelector('#invLogSearchInput');
        if (logSearch) {
            logSearch.addEventListener('input', (e) => {
                uiState.logSearchQuery = e.target.value;
                const pos = e.target.selectionStart;
                renderInventoryView();
                const nextLogEl = document.getElementById('invLogSearchInput');
                if (nextLogEl) {
                    nextLogEl.focus();
                    try { nextLogEl.setSelectionRange(pos, pos); } catch (err) {}
                }
            });
        }

        const logTypeSel = container.querySelector('#invLogTypeFilter');
        if (logTypeSel) {
            logTypeSel.addEventListener('change', (e) => {
                uiState.logTypeFilter = e.target.value;
                renderInventoryView();
            });
        }

        // Modal Close / Cancel / Submit
        const btnClose = container.querySelector('#btnInvCloseModal');
        const btnCancel = container.querySelector('#btnInvCancelModal');
        [btnClose, btnCancel].forEach(b => {
            if (b) {
                b.addEventListener('click', () => {
                    uiState.isModalOpen = false;
                    uiState.editingPartId = null;
                    renderInventoryView();
                });
            }
        });

        const form = container.querySelector('#invPartForm');
        if (form) {
            // Modal Image Upload, URL Preview, Remove & Clipboard Paste (Ctrl+V)
            const imgUrlInput = form.querySelector('#invFormImgUrl');
            const imgFileInput = form.querySelector('#invFormImgFile');
            const btnImgUpload = form.querySelector('#btnInvFormImgUpload');
            const btnImgClear = form.querySelector('#btnInvFormImgClear');
            const imgPreviewBox = form.querySelector('#invFormImgPreviewBox');

            const syncModalImgPreview = (val) => {
                const clean = String(val || '').trim();
                if (imgPreviewBox) {
                    imgPreviewBox.innerHTML = clean
                        ? `<img id="invFormImgPreview" src="${escapeHtml(clean)}" alt="Preview" style="width:100%; height:100%; object-fit:contain; display:block;">`
                        : `<span id="invFormImgPlaceholder" style="font-size:24px; color:#94a3b8;">📷</span>`;
                }
                if (btnImgClear) {
                    btnImgClear.style.display = clean ? '' : 'none';
                }
            };

            if (btnImgUpload && imgFileInput) {
                btnImgUpload.addEventListener('click', () => {
                    imgFileInput.value = '';
                    imgFileInput.click();
                });
                imgFileInput.addEventListener('change', async (e) => {
                    const file = e.target.files && e.target.files[0];
                    if (!file) return;
                    try {
                        const dataUrl = await compressInventoryImageFile(file, 280);
                        if (imgUrlInput) imgUrlInput.value = dataUrl;
                        syncModalImgPreview(dataUrl);
                    } catch (_) {
                        showDbSyncToast(t('Failed to load selected image.', '선택한 이미지를 불러오지 못했습니다.'), 'error');
                    }
                });
            }
            if (btnImgClear && imgUrlInput) {
                btnImgClear.addEventListener('click', () => {
                    imgUrlInput.value = '';
                    syncModalImgPreview('');
                });
            }
            if (imgUrlInput) {
                imgUrlInput.addEventListener('input', () => syncModalImgPreview(imgUrlInput.value));
                imgUrlInput.addEventListener('change', () => syncModalImgPreview(imgUrlInput.value));
            }
            form.addEventListener('paste', async (e) => {
                const items = e.clipboardData && e.clipboardData.items;
                if (!items) return;
                for (let i = 0; i < items.length; i++) {
                    if (items[i].type && items[i].type.startsWith('image/')) {
                        const file = items[i].getAsFile();
                        if (!file) continue;
                        e.preventDefault();
                        try {
                            const dataUrl = await compressInventoryImageFile(file, 280);
                            if (imgUrlInput) imgUrlInput.value = dataUrl;
                            syncModalImgPreview(dataUrl);
                            showDbSyncToast(t('Image pasted! Click Save to apply.', '이미지가 붙여넣기 되었습니다. 저장 버튼을 눌러 반영하세요.'), 'success');
                        } catch (_) {}
                        break;
                    }
                }
            });

            const modalTypeInit = document.getElementById('invFormItemType')?.value;
            if (modalTypeInit === 'PART' && window.GSWORLD_PART_CODE_UTILS) {
                const { buildPartCode, extractPartSizeCode2, extractPartColourCode2, inferUnitFromPartSize } = window.GSWORLD_PART_CODE_UTILS;
                const isEditingPart = Boolean(uiState.editingPartId);
                let userManuallyEditedSku = isEditingPart;
                const skuInputEl = document.getElementById('invFormSku');
                if (skuInputEl) {
                    skuInputEl.addEventListener('input', () => {
                        userManuallyEditedSku = true;
                    });
                }
                const syncPartAutoCode = (forceApply = false) => {
                    const noVal = document.getElementById('invFormPartNo')?.value;
                    const prodVal = document.getElementById('invFormProduct')?.value;
                    const stVal = document.getElementById('invFormPartSubtype')?.value;
                    const madeVal = document.getElementById('invFormMadeIn')?.value;
                    const actVal = document.getElementById('invFormActive')?.value;
                    const sizeVal = document.getElementById('invFormSize')?.value;
                    const colVal = document.getElementById('invFormColour')?.value;
                    const skuEl = document.getElementById('invFormSku');
                    const hintEl = document.getElementById('invPartCodeRuleHint');
                    const unitEl = document.getElementById('invFormUnit');

                    const autoCode = buildPartCode({
                        product: prodVal,
                        partType: stVal,
                        madeIn: madeVal,
                        active: actVal,
                        no: noVal,
                        size: sizeVal,
                        colour: colVal
                    });
                    if (skuEl && autoCode && (forceApply || !userManuallyEditedSku)) {
                        skuEl.value = autoCode;
                    }
                    if (unitEl && !isEditingPart) {
                        unitEl.value = inferUnitFromPartSize(sizeVal);
                    }
                    if (hintEl) {
                        const s2 = extractPartSizeCode2(sizeVal) || '--';
                        const c2 = extractPartColourCode2(colVal) || '--';
                        hintEl.textContent = `SIZE("${String(sizeVal || '').trim().toUpperCase()}") → ${s2} + Colour("${String(colVal || '').trim().toUpperCase()}") → ${c2} ⇒ Suffix: -${s2}${c2}`;
                    }
                };
                ['invFormPartNo', 'invFormProduct', 'invFormPartSubtype', 'invFormMadeIn', 'invFormActive', 'invFormSize', 'invFormColour'].forEach(id => {
                    const el = document.getElementById(id);
                    if (el) {
                        el.addEventListener('input', () => syncPartAutoCode(false));
                        el.addEventListener('change', () => syncPartAutoCode(false));
                    }
                });
                const btnAutoCode = document.getElementById('btnInvAutoPartCode');
                if (btnAutoCode) {
                    btnAutoCode.addEventListener('click', () => {
                        userManuallyEditedSku = false;
                        syncPartAutoCode(true);
                    });
                }
                syncPartAutoCode(false);
            }

            form.addEventListener('submit', (e) => {
                e.preventDefault();
                const editId = uiState.editingPartId;
                const prevItem = editId ? getInventoryItems().find(i => i.id === editId || i.sku === editId) : null;
                const modalType = (document.getElementById('invFormItemType')?.value === 'PART') ? 'PART' : 'PROFILE';
                const stockQtyEl = document.getElementById('invFormStockQty');
                const minQtyEl = document.getElementById('invFormMinQty');
                const rawStock = stockQtyEl ? parseFloat(stockQtyEl.value) : (prevItem ? Number(prevItem.stock_qty) || 0 : 0);
                const rawMin = minQtyEl ? parseFloat(minQtyEl.value) : (prevItem ? Number(prevItem.min_qty) || 0 : 0);
                const unitCostInp = document.getElementById('invFormUnitCost');
                const resolvedUnitCost = unitCostInp
                    ? (parseFloat(unitCostInp.value) || 0)
                    : (prevItem ? (Number(prevItem.unit_cost) || 0) : (modalType === 'PART' ? 15 : 38));
                const prodVal = (document.getElementById('invFormProduct')?.value || '').trim().toUpperCase();
                const colourVal = (document.getElementById('invFormColour')?.value || '').trim().toUpperCase() || '-';
                const sizeVal = (document.getElementById('invFormSize')?.value || '').trim().toUpperCase() || '-';
                const lenVal = (document.getElementById('invFormLengthMm')?.value || '').trim().replace(/mm$/i, '') || '-';
                const noInputEl = document.getElementById('invFormPartNo') || document.getElementById('invFormNo');
                const parsedItemNo = noInputEl ? parseInt(noInputEl.value, 10) : NaN;
                const resolvedItemNo = (!isNaN(parsedItemNo) && parsedItemNo > 0)
                    ? parsedItemNo
                    : (prevItem && Number(prevItem.item_no) && Number(prevItem.item_no) < 9999 ? Number(prevItem.item_no) : 1);
                const partSubtypeVal = (document.getElementById('invFormPartSubtype')?.value || 'PART').trim().toUpperCase();
                const madeInVal = (document.getElementById('invFormMadeIn')?.value || '').trim().toUpperCase();
                const mfgVal = (document.getElementById('invFormManufacture')?.value || '').trim().toUpperCase();
                const activeVal = (document.getElementById('invFormActive')?.value || 'YES').trim().toUpperCase();
                const ozNameVal = (document.getElementById('invFormOztechName')?.value || '').trim();
                const rackSelEl = document.getElementById('invFormRackSelect');
                const tierSelEl = document.getElementById('invFormTierSelect');
                const prefRackId = (modalType === 'PROFILE' && rackSelEl) ? rackSelEl.value.trim() : '';
                const prefTier = (modalType === 'PROFILE' && tierSelEl) ? (parseInt(tierSelEl.value, 10) || 1) : 1;
                const matchedRack = prefRackId
                    ? (uiState.racks3dList || []).find(r => r.id === prefRackId)
                    : null;
                const computedLoc = modalType === 'PART'
                    ? ((document.getElementById('invFormPartLocation')?.value || '').trim() || 'Parts Shelf')
                    : (matchedRack
                        ? `${matchedRack.codeLabel || matchedRack.id} (L${prefTier})`
                        : (document.getElementById('invFormLocation')?.value.trim() || 'Unassigned'));

                let finalSku = document.getElementById('invFormSku').value.trim().toUpperCase();
                if (!editId && modalType === 'PART' && window.GSWORLD_PART_CODE_UTILS && sizeVal !== '-' && colourVal !== '-') {
                    const expectedSuffix = `-${window.GSWORLD_PART_CODE_UTILS.extractPartSizeCode2(sizeVal)}${window.GSWORLD_PART_CODE_UTILS.extractPartColourCode2(colourVal)}`;
                    if (expectedSuffix.length > 1 && !finalSku.endsWith(expectedSuffix)) {
                        finalSku = window.GSWORLD_PART_CODE_UTILS.applySizeColourSuffixToPartCode(finalSku, sizeVal, colourVal);
                    }
                }

                const payload = {
                    sku: finalSku,
                    item_no: resolvedItemNo,
                    item_type: modalType,
                    part_type: modalType === 'PART' ? partSubtypeVal : 'PROFILE',
                    db_source: modalType === 'PART' ? 'part_catalog' : 'profile_catalog',
                    product_group: prodVal || (prevItem ? (prevItem.product_group || '') : ''),
                    category: modalType === 'PART'
                        ? (document.getElementById('invFormCategory')?.value || 'Hardware & Brackets')
                        : 'Extrusions / Aluminium Profiles',
                    name: document.getElementById('invFormName').value.trim(),
                    oztech_name: modalType === 'PART' ? ozNameVal : (prevItem ? (prevItem.oztech_name || '') : ''),
                    made_in: madeInVal,
                    manufacture: mfgVal,
                    active: modalType === 'PART' ? activeVal : (prevItem ? (prevItem.active || 'YES') : 'YES'),
                    colour: colourVal,
                    size: modalType === 'PART' ? sizeVal : '',
                    length_mm: modalType === 'PROFILE' ? lenVal : '-',
                    mold_no: modalType === 'PART' ? '' : (prevItem ? (prevItem.mold_no || '') : ''),
                    weight_kg: modalType === 'PART' ? '' : (prevItem ? (prevItem.weight_kg || '') : ''),
                    stock_qty: Number.isFinite(rawStock) ? Math.max(0, rawStock) : 0,
                    min_qty: Number.isFinite(rawMin) ? Math.max(0, rawMin) : 0,
                    unit: document.getElementById('invFormUnit').value,
                    unit_cost: resolvedUnitCost,
                    supplier_card_id: prevItem ? (prevItem.supplier_card_id || '') : '',
                    img: (document.getElementById('invFormImgUrl')?.value || '').trim(),
                    location: computedLoc,
                    preferred_rack_id: prefRackId,
                    preferred_tier: prefTier
                };
                uiState.isModalOpen = false;
                uiState.editingPartId = null;
                savePartItem(payload, editId);
            });
        }
    }

    function exportInventoryCsv() {
        const isParts = uiState.activeSubTab === 'parts';
        const items = getInventoryItems().filter(i => isParts ? i.item_type === 'PART' : (i.item_type || 'PROFILE') === 'PROFILE');
        const canViewCost = canCurrentUserViewUnitCost();
        let headers;
        let rows;
        if (isParts) {
            headers = canViewCost
                ? ['No.', 'Code', 'Product', 'Type', 'MADE IN', 'ACTIVE', 'Manufacture', 'PART NAME(Eng)', 'OZTECH NAME', 'Colour', 'SIZE', 'Stock Qty', 'Min Safety Qty', 'Unit', 'Unit Cost (AUD)', 'Location', 'Status']
                : ['No.', 'Code', 'Product', 'Type', 'MADE IN', 'ACTIVE', 'Manufacture', 'PART NAME(Eng)', 'OZTECH NAME', 'Colour', 'SIZE', 'Stock Qty', 'Min Safety Qty', 'Unit', 'Location', 'Status'];
            rows = items.map(i => {
                const base = [
                    (i.item_no && i.item_no < 9999) ? i.item_no : '',
                    i.sku,
                    i.product_group || '',
                    inferPartSubtype(i, i.sku),
                    i.made_in || '',
                    i.active || 'YES',
                    i.manufacture || '',
                    i.name,
                    i.oztech_name || '',
                    i.colour || '-',
                    (i.size && i.size !== '-') ? i.size : (i.length_mm || '-'),
                    i.stock_qty,
                    i.min_qty,
                    i.unit
                ];
                if (canViewCost) base.push(Number(i.unit_cost).toFixed(2));
                base.push(i.location || 'Parts Shelf', i.status || 'Healthy');
                return base;
            });
        } else {
            headers = canViewCost
                ? ['Code', 'DB', 'Product', 'Name', 'Category', 'Length', 'Colour', 'Stock Qty', 'Min Safety Qty', 'Unit', 'Unit Cost (AUD)', 'Valuation (AUD)', 'Maker', 'Origin', 'Location', 'Status']
                : ['Code', 'DB', 'Product', 'Name', 'Category', 'Length', 'Colour', 'Stock Qty', 'Min Safety Qty', 'Unit', 'Maker', 'Origin', 'Location', 'Status'];
            rows = items.map(i => canViewCost ? [
                i.sku, 'PROFILE_DB', i.product_group || '', i.name, i.category, i.length_mm || '-', i.colour || '-',
                i.stock_qty, i.min_qty, i.unit, Number(i.unit_cost).toFixed(2), (Number(i.stock_qty) * Number(i.unit_cost)).toFixed(2),
                i.manufacture || '', i.made_in || '', i.location, i.status || 'Healthy'
            ] : [
                i.sku, 'PROFILE_DB', i.product_group || '', i.name, i.category, i.length_mm || '-', i.colour || '-',
                i.stock_qty, i.min_qty, i.unit, i.manufacture || '', i.made_in || '', i.location, i.status || 'Healthy'
            ]);
        }
        const csvContent = '\uFEFF' + [headers, ...rows]
            .map(row => row.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))
            .join('\n');
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `GSWORLD_${isParts ? 'Parts_DB' : 'Profiles_DB'}_${new Date().toISOString().slice(0, 10)}.csv`;
        a.click();
        URL.revokeObjectURL(url);
    }

    // ============================================================
    // Import Engine (Excel .xlsx / .xls & CSV / Paste) — Part & Profile Inventory
    // ============================================================
    function parseDelimitedTextToMatrix(rawText) {
        const text = String(rawText || '').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
        const firstNonEmpty = text.split('\n').find(l => l.trim() !== '') || '';
        const tabCount = (firstNonEmpty.match(/\t/g) || []).length;
        const commaCount = (firstNonEmpty.match(/,/g) || []).length;
        const delimiter = tabCount > commaCount ? '\t' : ',';

        const rows = [];
        let row = [];
        let cell = '';
        let inQuotes = false;
        for (let i = 0; i < text.length; i++) {
            const ch = text[i];
            if (inQuotes) {
                if (ch === '"') {
                    if (text[i + 1] === '"') {
                        cell += '"';
                        i++;
                    } else {
                        inQuotes = false;
                    }
                } else {
                    cell += ch;
                }
            } else if (ch === '"') {
                inQuotes = true;
            } else if (ch === delimiter) {
                row.push(cell);
                cell = '';
            } else if (ch === '\n') {
                row.push(cell);
                rows.push(row);
                row = [];
                cell = '';
            } else {
                cell += ch;
            }
        }
        if (cell.length > 0 || row.length > 0) {
            row.push(cell);
            rows.push(row);
        }
        return rows.filter(r => r.some(v => String(v ?? '').trim() !== ''));
    }

    function normalizeImportHeaderKey(raw) {
        return String(raw ?? '')
            .replace(/^\uFEFF/, '')
            .trim()
            .toLowerCase()
            .replace(/[\s._\-()/%]+/g, '');
    }

    function matrixToImportObjects(matrix) {
        if (!Array.isArray(matrix) || matrix.length < 2) return [];
        // Locate header row (first row containing Code/SKU/Name/No)
        let headerRowIdx = 0;
        for (let i = 0; i < Math.min(matrix.length, 6); i++) {
            const normCells = matrix[i].map(normalizeImportHeaderKey);
            if (normCells.some(c => ['code', 'sku', 'partcode', 'profilecode', 'partnameeng', 'name'].includes(c))) {
                headerRowIdx = i;
                break;
            }
        }
        const headers = matrix[headerRowIdx].map(normalizeImportHeaderKey);
        const objects = [];
        for (let r = headerRowIdx + 1; r < matrix.length; r++) {
            const cells = matrix[r];
            if (!Array.isArray(cells) || !cells.some(v => String(v ?? '').trim() !== '')) continue;
            const obj = {};
            headers.forEach((h, cIdx) => {
                if (!h) return;
                const val = cells[cIdx] !== undefined && cells[cIdx] !== null ? String(cells[cIdx]).trim() : '';
                if (val !== '' || obj[h] === undefined) obj[h] = val;
            });
            objects.push(obj);
        }
        return objects;
    }

    function pickImportField(obj, aliases) {
        for (const k of aliases) {
            if (obj[k] !== undefined && String(obj[k]).trim() !== '') {
                return String(obj[k]).trim();
            }
        }
        return '';
    }

    function parseImportNumber(val) {
        if (val === undefined || val === null || String(val).trim() === '') return undefined;
        const cleaned = String(val).replace(/[$,\s]/g, '');
        const num = Number(cleaned);
        return Number.isFinite(num) ? num : undefined;
    }

    function normalizeImportedInventoryRow(rawObj, targetType, rowIdx, existingBySkuMap) {
        const isPart = targetType === 'PART';
        const rawNo = pickImportField(rawObj, ['no', 'itemno', 'num', 'seq', '#']);
        const rawProduct = pickImportField(rawObj, ['product', 'productgroup', 'productline', 'prod']).toUpperCase();
        const rawType = pickImportField(rawObj, ['type', 'parttype', 'subtype', 'itemtype']).toUpperCase();
        const rawMadeIn = pickImportField(rawObj, ['madein', 'origin', 'country']).toUpperCase();
        const rawActive = pickImportField(rawObj, ['active', 'isactive']).toUpperCase();
        const rawMfg = pickImportField(rawObj, ['manufacture', 'manufacturer', 'maker', 'supplier', 'brand']).toUpperCase();
        const rawNameEng = pickImportField(rawObj, ['partnameeng', 'profilenameeng', 'partname', 'profilename', 'name', 'engname', 'description']);
        const rawOztechName = pickImportField(rawObj, ['oztechname', 'koreanname', 'korname', 'namekr']);
        const rawColour = pickImportField(rawObj, ['colour', 'color']);
        const rawSize = pickImportField(rawObj, ['size', 'partsize']);
        const rawLength = pickImportField(rawObj, ['length', 'lengthmm', 'lengthm', 'len']);
        const rawMoldNo = pickImportField(rawObj, ['moldno', 'mold', 'dieno']);
        const rawWeight = pickImportField(rawObj, ['weight', 'weightkg', 'wt']);
        const rawCategory = pickImportField(rawObj, ['category', 'cat']);
        const rawLocation = pickImportField(rawObj, ['location', 'bin', 'rack', 'shelf']);
        const rawUnit = pickImportField(rawObj, ['unit', 'uom']).toUpperCase();
        const stockVal = parseImportNumber(pickImportField(rawObj, ['stockqty', 'stock', 'qty', 'quantity', 'onhand']));
        const minVal = parseImportNumber(pickImportField(rawObj, ['minqty', 'minsafetyqty', 'minstock', 'safetyqty', 'min']));
        const costVal = parseImportNumber(pickImportField(rawObj, ['unitcostaud', 'unitcost', 'cost', 'price']));
        const rawImg = pickImportField(rawObj, ['img', 'image', 'imageurl']);

        let code = pickImportField(rawObj, ['code', 'sku', 'partcode', 'profilecode', 'itemcode']).toUpperCase();
        const resolvedSize = isPart ? (rawSize || rawLength) : '';
        const resolvedLen = isPart ? '' : rawLength.replace(/mm$/i, '').trim();

        if (!code && isPart && window.GSWORLD_PART_CODE_UTILS && rawProduct && rawMadeIn && rawNo) {
            code = window.GSWORLD_PART_CODE_UTILS.buildPartCode({
                product: rawProduct,
                partType: rawType || 'PART',
                madeIn: rawMadeIn,
                active: rawActive || 'YES',
                no: rawNo,
                size: resolvedSize,
                colour: rawColour
            });
        }
        if (!code) return null;

        const prev = existingBySkuMap ? existingBySkuMap.get(code) : null;
        const itemNo = parseInt(rawNo, 10) || (prev && Number(prev.item_no) < 9999 ? Number(prev.item_no) : (rowIdx + 1));
        const activeClean = rawActive === 'NO' ? 'NO' : 'YES';
        const nameClean = rawNameEng || (prev ? prev.name : code);

        if (isPart) {
            const partSubtype = inferPartSubtype({ part_type: rawType }, code);
            const inferredUnit = rawUnit
                || (window.GSWORLD_PART_CODE_UTILS
                    ? window.GSWORLD_PART_CODE_UTILS.inferUnitFromPartSize(resolvedSize, code, nameClean)
                    : (prev ? prev.unit : 'EA'));
            const finalUnit = /^FA-PCH-A[123]-/i.test(code) ? 'PAIR' : inferredUnit;
            const prodLines = inferProductLinesFrom3dItem(code, nameClean, rawProduct || (prev ? prev.product_group : ''));
            return {
                id: (prev && prev.id) || `inv-part-${code.replace(/[^A-Z0-9_-]/gi, '_')}`,
                sku: code,
                item_no: itemNo,
                name: nameClean,
                oztech_name: rawOztechName || (prev ? prev.oztech_name : ''),
                product_group: rawProduct || (prev ? prev.product_group : '') || (prodLines[0] || 'FAA'),
                part_type: partSubtype,
                category: rawCategory || (prev ? prev.category : '') || inferCategoryFrom3dItem(code, nameClean, 'PART', rawColour),
                item_type: 'PART',
                db_source: 'part_catalog',
                in_master_catalog: true,
                active: activeClean,
                unit: finalUnit || 'EA',
                stock_qty: stockVal !== undefined ? Math.max(0, stockVal) : (prev ? Number(prev.stock_qty) || 0 : 0),
                min_qty: minVal !== undefined ? Math.max(0, minVal) : (prev ? Number(prev.min_qty) || 0 : 0),
                unit_cost: costVal !== undefined ? Math.max(0, costVal) : (prev ? Number(prev.unit_cost) || 15 : 15),
                supplier_card_id: (rawMfg || rawMadeIn)
                    ? `${rawMfg}${rawMfg && rawMadeIn ? ' · ' : ''}${rawMadeIn}`
                    : (prev ? prev.supplier_card_id : 'SP2000101'),
                supplier_name: (rawMfg || rawMadeIn)
                    ? `${rawMfg || 'Supplier'}${rawMadeIn ? ` (${rawMadeIn})` : ''}`
                    : (prev ? prev.supplier_name : 'Parts Supplier'),
                made_in: rawMadeIn || (prev ? prev.made_in : ''),
                manufacture: rawMfg || (prev ? prev.manufacture : ''),
                colour: rawColour || (prev ? prev.colour : '-'),
                size: resolvedSize || (prev ? prev.size : '-'),
                length_mm: '-',
                material: 'Hardware / Component',
                mold_no: '',
                weight_kg: '',
                img: rawImg || (prev ? prev.img : ''),
                product_lines: prodLines,
                rack_locations: [],
                location: rawLocation || (prev ? prev.location : 'Parts Shelf'),
                source_3d: false,
                source_part_db: true
            };
        }

        // PROFILE row
        const prodLines = inferProductLinesFrom3dItem(code, nameClean, rawProduct || (prev ? prev.product_group : ''));
        const lenClean = resolvedLen || (prev && prev.length_mm && prev.length_mm !== '-' ? String(prev.length_mm).replace(/mm$/i, '').trim() : '-');
        const wtClean = rawWeight || (prev ? prev.weight_kg : '');
        const weightNum = parseFloat(wtClean) || 0;
        const resolvedCost = costVal !== undefined
            ? Math.max(0, costVal)
            : ((prev && Number(prev.unit_cost) > 0) ? Number(prev.unit_cost) : (weightNum > 0 ? Number((weightNum * 18).toFixed(2)) : 38.00));

        return {
            id: (prev && prev.id) || `inv-prof-${code.replace(/[^A-Z0-9_-]/gi, '_')}`,
            sku: code,
            item_no: itemNo,
            name: nameClean,
            oztech_name: rawOztechName || (prev ? prev.oztech_name : ''),
            product_group: rawProduct || (prev ? prev.product_group : '') || (prodLines[0] || ''),
            category: 'Extrusions / Aluminium Profiles',
            item_type: 'PROFILE',
            db_source: 'profile_catalog',
            in_master_catalog: true,
            active: activeClean,
            unit: rawUnit || (prev ? prev.unit : 'EA') || 'EA',
            stock_qty: stockVal !== undefined ? Math.max(0, stockVal) : (prev ? Number(prev.stock_qty) || 0 : 0),
            min_qty: minVal !== undefined ? Math.max(0, minVal) : (prev ? Number(prev.min_qty) || 0 : 0),
            unit_cost: resolvedCost,
            supplier_card_id: (rawMfg || rawMadeIn)
                ? `${rawMfg}${rawMfg && rawMadeIn ? ' · ' : ''}${rawMadeIn}`
                : (prev ? prev.supplier_card_id : 'SP2000102'),
            supplier_name: (rawMfg || rawMadeIn)
                ? `${rawMfg || 'Factory'}${rawMadeIn ? ` (${rawMadeIn})` : ''}`
                : (prev ? prev.supplier_name : '3D Map Rack'),
            made_in: rawMadeIn || (prev ? prev.made_in : ''),
            manufacture: rawMfg || (prev ? prev.manufacture : ''),
            length_mm: lenClean || '-',
            colour: rawColour || (prev ? prev.colour : '-'),
            material: (prev && prev.material) || 'A6063-T5',
            mold_no: rawMoldNo || (prev ? prev.mold_no : ''),
            weight_kg: wtClean,
            img: rawImg || (prev ? prev.img : ''),
            product_lines: prodLines,
            rack_locations: (prev && Array.isArray(prev.rack_locations)) ? prev.rack_locations : [],
            location: rawLocation || (prev ? prev.location : 'Unassigned'),
            source_3d: true,
            source_part_db: false
        };
    }

    function buildProfileCatalogDbRow(p, fallbackNo = 1) {
        const now = new Date().toISOString();
        const lenClean = String((p.length_mm && p.length_mm !== '-') ? p.length_mm : (p.length || '')).replace(/mm$/i, '').trim();
        const colClean = String((p.colour && p.colour !== '-') ? p.colour : '').trim();
        return {
            code: String(p.sku || p.code || '').trim(),
            item_no: (Number(p.item_no ?? p.no) && Number(p.item_no ?? p.no) < 9999) ? Number(p.item_no ?? p.no) : fallbackNo,
            product: String(p.product_group ?? p.product ?? '').toUpperCase(),
            made_in: String(p.made_in ?? p.madeIn ?? ''),
            active: String(p.active || 'YES').toUpperCase() === 'NO' ? 'NO' : 'YES',
            manufacture: String(p.manufacture || ''),
            part_name_eng: String(p.name ?? p.part_name_eng ?? p.sku ?? p.code ?? ''),
            oztech_name: String(p.oztech_name ?? p.oztechName ?? ''),
            colour: colClean,
            length: lenClean,
            mold_no: String(p.mold_no ?? p.moldNo ?? ''),
            weight: String(p.weight_kg ?? p.weight ?? ''),
            unit_cost: Number(p.unit_cost) || 38,
            img: String(p.img || ''),
            updated_at: now
        };
    }

    async function applyImportedInventoryRows(parsedItems, targetType = 'PART', mode = 'merge') {
        if (!Array.isArray(parsedItems) || parsedItems.length === 0) return { count: 0, cloudOk: false };
        const isPart = targetType === 'PART';
        const isReplace = mode === 'replace';

        // Deduplicate imported rows by SKU (last row wins)
        const dedupMap = new Map();
        parsedItems.forEach(item => {
            if (item && item.sku) dedupMap.set(String(item.sku).trim().toUpperCase(), item);
        });
        const uniqueImported = Array.from(dedupMap.values());
        if (uniqueImported.length === 0) return { count: 0, cloudOk: false };

        const currentAll = (window.ERPState && Array.isArray(window.ERPState.inventory)) ? [...window.ERPState.inventory] : [];
        const otherItems = currentAll.filter(i => isPart ? (i.item_type || 'PROFILE') !== 'PART' : (i.item_type === 'PART'));
        const targetExisting = currentAll.filter(i => isPart ? (i.item_type === 'PART') : ((i.item_type || 'PROFILE') !== 'PART'));

        let nextTargetList = [];
        if (isReplace) {
            nextTargetList = uniqueImported.map(it => window.ERPState ? window.ERPState._computeInventoryStatus(it) : it);
        } else {
            const mergedMap = new Map();
            targetExisting.forEach(it => {
                if (it && it.sku) mergedMap.set(String(it.sku).trim().toUpperCase(), it);
            });
            uniqueImported.forEach(it => {
                mergedMap.set(String(it.sku).trim().toUpperCase(), window.ERPState ? window.ERPState._computeInventoryStatus(it) : it);
            });
            nextTargetList = Array.from(mergedMap.values());
        }

        // Sort cleanly by item_no then SKU
        nextTargetList.sort((a, b) => {
            const aNo = Number(a.item_no) || 9999;
            const bNo = Number(b.item_no) || 9999;
            if (aNo !== bNo) return aNo - bNo;
            return String(a.sku || '').localeCompare(String(b.sku || ''), 'en', { numeric: true });
        });

        const nextAll = isPart ? [...otherItems, ...nextTargetList] : [...nextTargetList, ...otherItems];
        if (window.ERPState) {
            window.ERPState.inventory = nextAll;
            persistSeparatedLocalStores(nextAll);
            window.ERPState.saveAll({ source: isPart ? 'parts-import' : 'profiles-import', count: uniqueImported.length, silentUi: true });
        }

        // Keep 3D Map local catalog cache synced without heavy base64 bloat
        try {
            const strippedCatalog = nextAll.map((it, idx) => {
                const n = normalize3dCatalogRow(it, idx + 1, it.item_type === 'PART' ? 'PART' : 'PROFILE');
                if (n && typeof n.img === 'string' && n.img.length > 512) n.img = '';
                return n;
            }).filter(Boolean);
            localStorage.setItem(STORAGE_KEY_3D_CATALOG, JSON.stringify({
                revision: Date.now(),
                dirty: false,
                items: strippedCatalog
            }));
        } catch (_) {}

        if (isPart) {
            const ver = window.GSWORLD_PART_MASTER_VERSION || '2026-12-07-v2';
            try { localStorage.setItem(STORAGE_KEY_PARTS_MASTER_VER, ver); } catch (_) {}
        }

        // Sync to Supabase DB under Realtime lock so mid-upload events never revert imported rows
        let cloudOk = false;
        let cloudErrMsg = '';
        const sbClient = get3dSupabaseClient();
        if (sbClient) {
            isPushingErpTo3dDb = true;
            activeSkuSyncCount += 1;
            showDbSyncToast(
                t(`Importing ${uniqueImported.length} ${isPart ? 'parts' : 'profiles'} to Supabase DB...`, `Supabase DB에 ${isPart ? '파트' : '프로파일'} ${uniqueImported.length}건 저장 중...`),
                'saving'
            );
            try {
                if (isPart) {
                    if (isReplace) {
                        const keepSet = new Set(nextTargetList.map(r => String(r.sku).trim()));
                        const { data: remRows, error: selErr } = await sbClient.from('part_catalog').select('code').range(0, 4999);
                        if (!selErr && Array.isArray(remRows)) {
                            const staleCodes = remRows.map(r => r.code).filter(c => c && !keepSet.has(c));
                            for (let i = 0; i < staleCodes.length; i += 100) {
                                await sbClient.from('part_catalog').delete().in('code', staleCodes.slice(i, i + 100));
                            }
                        }
                    }
                    const rowsToSync = (isReplace ? nextTargetList : uniqueImported).map((r, idx) => buildPartCatalogDbRow(r, idx + 1, true));
                    const upsertRes = await upsertPartCatalogRowsResilient(sbClient, rowsToSync);
                    if (upsertRes.missingTable) {
                        await syncAllPartsFallbackToErpSettings(sbClient);
                        cloudOk = true;
                    } else if (upsertRes.ok) {
                        uiState.splitDbStatus.partCatalogReady = true;
                        try { await sbClient.from('catalog_items').delete().eq('item_type', 'PART'); } catch (_) {}
                        try { await syncAllPartsFallbackToErpSettings(sbClient); } catch (_) {}
                        cloudOk = true;
                    } else if (upsertRes.error) {
                        cloudErrMsg = upsertRes.error.message || 'Supabase part_catalog upsert failed';
                        console.error('[InventoryModule] Part import Supabase error:', upsertRes.error);
                    }
                } else {
                    if (isReplace) {
                        const keepSet = new Set(nextTargetList.map(r => String(r.sku).trim()));
                        const { data: remProfs, error: selErr } = await sbClient.from('profile_catalog').select('code').range(0, 4999);
                        if (!selErr && Array.isArray(remProfs)) {
                            const staleCodes = remProfs.map(r => r.code).filter(c => c && !keepSet.has(c));
                            for (let i = 0; i < staleCodes.length; i += 100) {
                                await sbClient.from('profile_catalog').delete().in('code', staleCodes.slice(i, i + 100));
                            }
                        }
                    }
                    const profCatRows = (isReplace ? nextTargetList : uniqueImported).map((r, idx) => buildProfileCatalogDbRow(r, idx + 1));
                    let profErr = null;
                    for (let i = 0; i < profCatRows.length; i += 100) {
                        const { error } = await sbClient.from('profile_catalog').upsert(profCatRows.slice(i, i + 100), { onConflict: 'code' });
                        if (error) { profErr = error; break; }
                    }
                    if (profErr && isMissingColumnError(profErr)) {
                        const compatProfRows = profCatRows.map(({ unit_cost, ...rest }) => rest);
                        profErr = null;
                        for (let i = 0; i < compatProfRows.length; i += 100) {
                            const { error } = await sbClient.from('profile_catalog').upsert(compatProfRows.slice(i, i + 100), { onConflict: 'code' });
                            if (error) { profErr = error; break; }
                        }
                    }
                    if (profErr && isMissingTableError(profErr)) {
                        const legacyRows = profCatRows.map(r => ({
                            code: r.code,
                            item_no: r.item_no,
                            product: r.product,
                            item_type: 'PROFILE',
                            made_in: r.made_in,
                            active: r.active,
                            manufacture: r.manufacture,
                            part_name_eng: r.part_name_eng,
                            oztech_name: r.oztech_name,
                            colour: r.colour,
                            length: r.length,
                            mold_no: r.mold_no,
                            weight: r.weight,
                            img: r.img,
                            updated_at: r.updated_at
                        }));
                        profErr = null;
                        for (let i = 0; i < legacyRows.length; i += 100) {
                            const { error } = await sbClient.from('catalog_items').upsert(legacyRows.slice(i, i + 100), { onConflict: 'code' });
                            if (error) { profErr = error; break; }
                        }
                    }
                    // Also sync master public.profiles table for 3D Map compatibility
                    const nowIso = new Date().toISOString();
                    const masterProfRows = (isReplace ? nextTargetList : uniqueImported).map(r => ({
                        code: String(r.sku).trim(),
                        name: String(r.name || r.sku).trim(),
                        length: (r.length_mm && r.length_mm !== '-') ? (String(r.length_mm).endsWith('mm') ? String(r.length_mm) : `${r.length_mm}mm`) : '-',
                        color: (r.colour && r.colour !== '-') ? String(r.colour) : '-',
                        material: String(r.material || 'A6063-T5'),
                        default_min_qty: Math.max(0, Math.round(Number(r.min_qty) || 0)),
                        updated_at: nowIso
                    }));
                    for (let i = 0; i < masterProfRows.length; i += 100) {
                        try {
                            await sbClient.from('profiles').upsert(masterProfRows.slice(i, i + 100), { onConflict: 'code' });
                        } catch (_) {}
                    }
                    if (!profErr) {
                        uiState.splitDbStatus.profileCatalogReady = true;
                        cloudOk = true;
                    }
                }
            } catch (err) {
                cloudErrMsg = (err && err.message) ? err.message : 'Cloud sync error';
                console.warn('[InventoryModule] Import Supabase sync warning:', err);
            } finally {
                activeSkuSyncCount = Math.max(0, activeSkuSyncCount - 1);
                const iframe = document.getElementById('erpInventory3dIframe');
                if (cloudOk && iframe && iframe.contentWindow) {
                    try { iframe.contentWindow.postMessage({ type: 'ERP_PULL_SUPABASE_NOW' }, '*'); } catch (_) {}
                }
                setTimeout(() => {
                    if (activeSkuSyncCount === 0 && pendingSkuSyncPayloads.size === 0) {
                        isPushingErpTo3dDb = false;
                    }
                }, 800);
            }
        }

        uiState.activeMainView = isPart ? 'parts' : 'profiles';
        uiState.activeSubTab = isPart ? 'parts' : 'profiles';
        updateSidebarInventoryBadge();
        renderInventoryView();
        showDbSyncToast(
            cloudOk
                ? t(`Imported ${uniqueImported.length} ${isPart ? 'parts' : 'profiles'} (Total: ${nextTargetList.length}) & synced to Supabase`, `${isPart ? '파트' : '프로파일'} ${uniqueImported.length}건 Import 완료 (총 ${nextTargetList.length}건 · Supabase 저장됨)`)
                : t(`Imported ${uniqueImported.length} locally, but Supabase sync failed: ${cloudErrMsg || 'check connection'}`, `로컬 ${uniqueImported.length}건 반영 (Supabase 저장 실패: ${cloudErrMsg || '연결 확인 필요'})`),
            cloudOk ? 'success' : 'error'
        );
        return { count: uniqueImported.length, cloudOk };
    }

    function downloadImportTemplateCsv(targetType = 'PART') {
        const isPart = targetType === 'PART';
        const rows = isPart
            ? [
                ['No.', 'Code', 'Product', 'Type', 'MADE IN', 'ACTIVE', 'Manufacture', 'PART NAME(Eng)', 'OZTECH NAME', 'Colour', 'SIZE', 'Stock Qty', 'Min Safety Qty', 'Location'],
                ['1', 'FA-PCH-A1-15WH', 'FAA', 'PART', 'CHINA', 'YES', 'DUOCAI', 'TITAN ARM', '타이탄용 암', 'WHITE', '1500', '10', '2', 'Parts Shelf'],
                ['2', 'FA-PCH-A2-25BL', 'FAA', 'PART', 'CHINA', 'YES', 'DUOCAI', 'FAMILY ARM', '패밀리용 암', 'BLACK', '2500', '8', '2', 'Parts Shelf']
            ]
            : [
                ['No.', 'Code', 'Product', 'MADE IN', 'ACTIVE', 'Manufacture', 'PART NAME(Eng)', 'OZTECH NAME', 'Colour', 'Length', 'Mold No', 'Weight', 'Stock Qty', 'Min Safety Qty'],
                ['1', 'FA-PKO-A1-4.7WH', 'FAA', 'KOREA', 'YES', 'OZTECH', 'FAMILY FRONT PROFILE', '패밀리 프론트 바', 'WHITE', '4700', 'M-01', '2.15', '20', '5'],
                ['2', 'FA-PKO-A105-6WH', 'FAA', 'KOREA', 'YES', 'OZTECH', 'SQUARE BAR 40x40', '사각바', 'WHITE', '6000', 'M-05', '3.40', '15', '5']
            ];
        const csv = '\uFEFF' + rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = isPart ? 'GSWORLD_Part_Import_Template.csv' : 'GSWORLD_Profile_Import_Template.csv';
        a.click();
        URL.revokeObjectURL(url);
    }

    function openInventoryImportModal(defaultTarget = 'PART') {
        const prevOverlay = document.getElementById('invImportModalOverlay');
        if (prevOverlay) prevOverlay.remove();

        let targetType = defaultTarget === 'PROFILE' ? 'PROFILE' : 'PART';
        let importMode = 'merge'; // 'merge' | 'replace'
        let rawObjects = [];
        let parsedPreview = [];
        let sourceLabel = '';

        const overlay = document.createElement('div');
        overlay.id = 'invImportModalOverlay';
        overlay.className = 'inv-modal-overlay';
        overlay.style.zIndex = '1300';

        const recomputeParsed = () => {
            const existingMap = new Map();
            getInventoryItems()
                .filter(i => targetType === 'PART' ? i.item_type === 'PART' : (i.item_type || 'PROFILE') === 'PROFILE')
                .forEach(i => { if (i && i.sku) existingMap.set(String(i.sku).trim().toUpperCase(), i); });
            parsedPreview = rawObjects
                .map((obj, idx) => normalizeImportedInventoryRow(obj, targetType, idx, existingMap))
                .filter(Boolean);
        };

        const renderModalContent = () => {
            const isPart = targetType === 'PART';
            const previewSlice = parsedPreview.slice(0, 8);
            overlay.innerHTML = `
                <div class="inv-modal-box" style="max-width:780px; width:96%;">
                    <div class="modal-header" style="padding:14px 20px; border-bottom:1px solid var(--border); display:flex; justify-content:space-between; align-items:center;">
                        <h3 style="margin:0; font-size:15px; font-weight:800;">
                            ${isPart ? t('Import Part Inventory (Excel / CSV)', 'Part Inventory 가져오기 (Excel / CSV)') : t('Import Profile Inventory (Excel / CSV)', 'Profile Inventory 가져오기 (Excel / CSV)')}
                        </h3>
                        <button type="button" class="btn-close" id="btnInvImportClose">✕</button>
                    </div>
                    <div style="padding:16px 20px; overflow-y:auto; display:flex; flex-direction:column; gap:14px;">
                        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
                            <div style="display:inline-flex; gap:6px; background:#f1f5f9; padding:4px; border-radius:8px; border:1px solid #cbd5e1;">
                                <button type="button" data-import-target="PART" style="padding:5px 12px; border-radius:6px; border:none; font-size:12px; font-weight:800; cursor:pointer; background:${isPart ? '#2563eb' : 'transparent'}; color:${isPart ? '#fff' : '#475569'};">
                                    Part Inventory
                                </button>
                                <button type="button" data-import-target="PROFILE" style="padding:5px 12px; border-radius:6px; border:none; font-size:12px; font-weight:800; cursor:pointer; background:${!isPart ? '#2563eb' : 'transparent'}; color:${!isPart ? '#fff' : '#475569'};">
                                    Profile Inventory
                                </button>
                            </div>
                            <button type="button" class="btn btn-secondary" id="btnInvImportTemplate" style="padding:5px 11px; font-size:12px;">
                                <i data-lucide="file-spreadsheet"></i>
                                <span>${t('Download Template CSV', '템플릿 CSV 다운로드')}</span>
                            </button>
                        </div>

                        <div id="invImportDropZone" style="border:2px dashed #93c5fd; background:#eff6ff; border-radius:10px; padding:18px; text-align:center; cursor:pointer;">
                            <input type="file" id="invImportFileInput" accept=".xlsx,.xls,.csv,.tsv,.txt" style="display:none;">
                            <div style="font-size:13.5px; font-weight:800; color:#1e40af; margin-bottom:4px;">
                                ${sourceLabel ? `✓ ${escapeHtml(sourceLabel)}` : t('Click or drag & drop an Excel (.xlsx / .xls) or CSV file here', '여기를 클릭하거나 Excel(.xlsx / .xls) 또는 CSV 파일을 끌어다 놓으세요')}
                            </div>
                            <div style="font-size:11.5px; color:#475569;">
                                ${isPart
                                    ? 'Columns: No., Code, Product, Type, MADE IN, ACTIVE, Manufacture, PART NAME(Eng), OZTECH NAME, Colour, SIZE, Stock Qty'
                                    : 'Columns: No., Code, Product, MADE IN, ACTIVE, Manufacture, PART NAME(Eng), OZTECH NAME, Colour, Length, Mold No, Weight, Stock Qty'}
                            </div>
                        </div>

                        <div>
                            <label style="display:block; font-size:11.5px; font-weight:700; color:#475569; margin-bottom:4px;">
                                ${t('Or paste CSV / Excel rows directly (Ctrl+C → Ctrl+V):', '또는 엑셀/CSV 내용을 직접 붙여넣기 (Ctrl+C → Ctrl+V):')}
                            </label>
                            <textarea id="invImportPasteArea" rows="3" placeholder="No.,Code,Product,Type,MADE IN,ACTIVE,Manufacture,PART NAME(Eng),OZTECH NAME,Colour,SIZE" style="width:100%; border:1px solid #cbd5e1; border-radius:6px; padding:8px; font-family:Consolas,monospace; font-size:11.5px; resize:vertical;"></textarea>
                        </div>

                        <div style="display:flex; gap:14px; flex-wrap:wrap; align-items:center; background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:10px 12px; font-size:12.5px;">
                            <span style="font-weight:800; color:#0f172a;">${t('Import Mode:', '가져오기 방식:')}</span>
                            <label style="display:inline-flex; align-items:center; gap:6px; cursor:pointer; font-weight:700; color:#1e293b;">
                                <input type="radio" name="invImportMode" value="merge" ${importMode === 'merge' ? 'checked' : ''}>
                                <span>${t('Merge / Upsert (Update matching codes & add new)', '병합 (동일 코드 업데이트 + 신규 추가)')}</span>
                            </label>
                            <label style="display:inline-flex; align-items:center; gap:6px; cursor:pointer; font-weight:700; color:#b91c1c;">
                                <input type="radio" name="invImportMode" value="replace" ${importMode === 'replace' ? 'checked' : ''}>
                                <span>${t('Replace All (Clear existing & replace)', '전체 교체 (기존 목록 삭제 후 교체)')}</span>
                            </label>
                        </div>

                        ${parsedPreview.length > 0 ? `
                            <div>
                                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
                                    <span style="font-size:12.5px; font-weight:800; color:#047857;">
                                        ✓ ${t(`Ready to import ${parsedPreview.length} valid ${isPart ? 'parts' : 'profiles'}`, `${parsedPreview.length}건의 ${isPart ? '파트' : '프로파일'} 확인 완료`)}
                                        ${parsedPreview.length > previewSlice.length ? ` (${t(`showing first ${previewSlice.length}`, `상위 ${previewSlice.length}건 미리보기`)})` : ''}
                                    </span>
                                </div>
                                <div style="max-height:220px; overflow:auto; border:1px solid #cbd5e1; border-radius:6px;">
                                    <table class="erp-table" style="font-size:11.5px; margin:0;">
                                        <thead>
                                            <tr>
                                                <th>No</th>
                                                <th>Code</th>
                                                <th>Product</th>
                                                <th>Name (Eng)</th>
                                                <th>Colour</th>
                                                <th>${isPart ? 'SIZE' : 'Length'}</th>
                                                <th class="text-right">Stock</th>
                                                <th>Unit</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            ${previewSlice.map(it => `
                                                <tr>
                                                    <td>${escapeHtml(it.item_no)}</td>
                                                    <td><code style="font-weight:700; color:#1d4ed8;">${escapeHtml(it.sku)}</code></td>
                                                    <td>${escapeHtml(it.product_group || '-')}</td>
                                                    <td><strong>${escapeHtml(it.name)}</strong>${it.oztech_name ? ` <span style="color:#64748b;">(${escapeHtml(it.oztech_name)})</span>` : ''}</td>
                                                    <td>${escapeHtml(it.colour || '-')}</td>
                                                    <td>${escapeHtml(isPart ? (it.size || '-') : (it.length_mm || '-'))}</td>
                                                    <td class="text-right">${escapeHtml(it.stock_qty)}</td>
                                                    <td>${escapeHtml(it.unit)}</td>
                                                </tr>
                                            `).join('')}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        ` : `
                            <div style="font-size:12px; color:#64748b; text-align:center; padding:6px 0;">
                                ${t('Select an Excel/CSV file or paste rows above to preview before importing.', '엑셀/CSV 파일을 선택하거나 위 입력란에 붙여넣으면 미리보기가 표시됩니다.')}
                            </div>
                        `}
                    </div>
                    <div class="modal-footer-full" style="padding:12px 20px; border-top:1px solid var(--border); display:flex; justify-content:flex-end; gap:8px;">
                        <button type="button" class="btn btn-secondary" id="btnInvImportCancel">${t('Cancel', '취소')}</button>
                        <button type="button" class="btn btn-primary" id="btnInvImportConfirm" ${parsedPreview.length === 0 ? 'disabled style="opacity:0.5; cursor:not-allowed;"' : ''}>
                            <i data-lucide="upload"></i>
                            <span>${t(`Import ${parsedPreview.length} Items`, `${parsedPreview.length}건 Import 실행`)}</span>
                        </button>
                    </div>
                </div>
            `;

            const closeModal = () => overlay.remove();
            overlay.querySelector('#btnInvImportClose')?.addEventListener('click', closeModal);
            overlay.querySelector('#btnInvImportCancel')?.addEventListener('click', closeModal);
            overlay.querySelector('#btnInvImportTemplate')?.addEventListener('click', () => downloadImportTemplateCsv(targetType));

            overlay.querySelectorAll('[data-import-target]').forEach(btn => {
                btn.addEventListener('click', () => {
                    targetType = btn.getAttribute('data-import-target') === 'PROFILE' ? 'PROFILE' : 'PART';
                    recomputeParsed();
                    renderModalContent();
                });
            });

            overlay.querySelectorAll('input[name="invImportMode"]').forEach(rad => {
                rad.addEventListener('change', (e) => {
                    importMode = e.target.value === 'replace' ? 'replace' : 'merge';
                });
            });

            const handleSelectedFile = async (file) => {
                if (!file) return;
                sourceLabel = file.name;
                const lower = file.name.toLowerCase();
                try {
                    if ((lower.endsWith('.xlsx') || lower.endsWith('.xls')) && window.XLSX) {
                        const buf = await file.arrayBuffer();
                        const wb = window.XLSX.read(buf, { type: 'array' });
                        const firstSheetName = wb.SheetNames[0];
                        const ws = wb.Sheets[firstSheetName];
                        const matrix = window.XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });
                        rawObjects = matrixToImportObjects(matrix);
                    } else if (lower.endsWith('.xlsx') || lower.endsWith('.xls')) {
                        alert(t('Excel parser library (SheetJS) is still loading or offline. Please save as CSV or refresh the page.', '엑셀 파서(SheetJS)가 로드되지 않았습니다. CSV로 저장하거나 새로고침 후 다시 시도해주세요.'));
                        return;
                    } else {
                        const text = await file.text();
                        const matrix = parseDelimitedTextToMatrix(text);
                        rawObjects = matrixToImportObjects(matrix);
                    }
                    recomputeParsed();
                    renderModalContent();
                } catch (err) {
                    console.error('[InventoryModule] Import file parse error:', err);
                    alert(t('Failed to read file. Please check the file format (Excel .xlsx or CSV).', '파일을 읽지 못했습니다. Excel(.xlsx) 또는 CSV 형식을 확인해주세요.'));
                }
            };

            const fileInput = overlay.querySelector('#invImportFileInput');
            const dropZone = overlay.querySelector('#invImportDropZone');
            if (dropZone && fileInput) {
                dropZone.addEventListener('click', () => fileInput.click());
                dropZone.addEventListener('dragover', (e) => {
                    e.preventDefault();
                    dropZone.style.borderColor = '#2563eb';
                    dropZone.style.background = '#dbeafe';
                });
                dropZone.addEventListener('dragleave', () => {
                    dropZone.style.borderColor = '#93c5fd';
                    dropZone.style.background = '#eff6ff';
                });
                dropZone.addEventListener('drop', (e) => {
                    e.preventDefault();
                    dropZone.style.borderColor = '#93c5fd';
                    dropZone.style.background = '#eff6ff';
                    const file = e.dataTransfer?.files?.[0];
                    if (file) handleSelectedFile(file);
                });
                fileInput.addEventListener('change', (e) => {
                    const file = e.target.files?.[0];
                    if (file) handleSelectedFile(file);
                });
            }

            const pasteArea = overlay.querySelector('#invImportPasteArea');
            if (pasteArea) {
                pasteArea.addEventListener('input', (e) => {
                    const txt = e.target.value || '';
                    if (!txt.trim()) return;
                    const matrix = parseDelimitedTextToMatrix(txt);
                    const objs = matrixToImportObjects(matrix);
                    if (objs.length > 0) {
                        sourceLabel = `Pasted Data (${objs.length} rows)`;
                        rawObjects = objs;
                        recomputeParsed();
                        const btnConfirm = overlay.querySelector('#btnInvImportConfirm');
                        if (btnConfirm) {
                            btnConfirm.disabled = parsedPreview.length === 0;
                            btnConfirm.style.opacity = parsedPreview.length === 0 ? '0.5' : '1';
                            btnConfirm.style.cursor = parsedPreview.length === 0 ? 'not-allowed' : 'pointer';
                            const span = btnConfirm.querySelector('span');
                            if (span) span.textContent = t(`Import ${parsedPreview.length} Items`, `${parsedPreview.length}건 Import 실행`);
                        }
                    }
                });
                pasteArea.addEventListener('paste', () => {
                    setTimeout(() => {
                        const txt = pasteArea.value || '';
                        if (!txt.trim()) return;
                        const matrix = parseDelimitedTextToMatrix(txt);
                        rawObjects = matrixToImportObjects(matrix);
                        sourceLabel = `Pasted Data (${rawObjects.length} rows)`;
                        recomputeParsed();
                        renderModalContent();
                    }, 30);
                });
            }

            const btnConfirm = overlay.querySelector('#btnInvImportConfirm');
            if (btnConfirm) {
                btnConfirm.addEventListener('click', async () => {
                    if (parsedPreview.length === 0) return;
                    if (importMode === 'replace') {
                        const label = targetType === 'PART' ? 'Part Inventory' : 'Profile Inventory';
                        if (!confirm(t(
                            `Replace ALL existing items in ${label} with these ${parsedPreview.length} imported items?`,
                            `${label}의 기존 데이터를 모두 삭제하고 업로드한 ${parsedPreview.length}건으로 전체 교체하시겠습니까?`
                        ))) return;
                    }
                    btnConfirm.disabled = true;
                    await applyImportedInventoryRows(parsedPreview, targetType, importMode);
                    closeModal();
                });
            }

            if (window.lucide && typeof window.lucide.createIcons === 'function') {
                try { window.lucide.createIcons(); } catch (_) {}
            }
        };

        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) overlay.remove();
        });

        document.body.appendChild(overlay);
        renderModalContent();
    }

    function formatAuDateTime(isoOrDate) {
        const d = isoOrDate ? new Date(isoOrDate) : new Date();
        if (isNaN(d.getTime())) return String(isoOrDate || '');
        return d.toLocaleString('en-AU', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: 'numeric',
            minute: '2-digit',
            second: '2-digit',
            hour12: true
        }).toUpperCase();
    }

    function escapeHtml(str) {
        return String(str ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }

    function initInventoryModule() {
        try {
            const params = new URLSearchParams(window.location.search);
            const tabParam = params.get('tab');
            if (tabParam === '3d-map') {
                uiState.activeMainView = '3d-map';
            } else if (tabParam === 'profiles' && !isInventoryTabRestrictedForCurrentUser('profiles')) {
                uiState.activeMainView = 'profiles';
                uiState.activeSubTab = 'profiles';
            } else if (tabParam === 'parts' && !isInventoryTabRestrictedForCurrentUser('parts')) {
                uiState.activeMainView = 'parts';
                uiState.activeSubTab = 'parts';
            } else {
                uiState.activeMainView = 'full-inventory';
            }
        } catch (_) {}

        document.querySelectorAll('#navSubmenuInventory .nav-subitem[data-inv-tab]').forEach(subLink => {
            if (subLink.dataset.invBound === '1') return;
            subLink.dataset.invBound = '1';
            subLink.addEventListener('click', (e) => {
                const targetTab = subLink.getAttribute('data-inv-tab');
                if (!targetTab) return;
                if (isInventoryTabRestrictedForCurrentUser(targetTab)) {
                    e.preventDefault();
                    return;
                }
                const invContainer = document.getElementById('view-inventory');
                if (invContainer) {
                    e.preventDefault();
                    if (is3dIframeView() && targetTab !== '3d-map' && targetTab !== 'full-inventory') {
                        syncFromLocal3dStorageToErp({ silentUi: true });
                    }
                    setMainView(targetTab);
                }
            });
        });

        // Sync local 3D Map storage immediately if present, then apply one-time master part list update if pending, then pull latest from Supabase & subscribe Realtime
        syncFromLocal3dStorageToErp({ silentUi: true });
        updateSidebarInventoryBadge();
        renderInventoryView();
        (async () => {
            await replacePartDatabaseWithMasterList({ force: false, pushCloud: true });
            await syncFromSupabase3dMapDatabase({ silent: true });
            subscribeErpTo3dSupabaseRealtime();
        })();
    }

    // Listen for page switches initiated inside the embedded 3D Map / Full Inventory iframe
    window.addEventListener('message', (e) => {
        const data = e && e.data;
        if (!data || data.type !== 'ERP_3D_PAGE_CHANGED') return;
        const mappedTab = data.page === 'inventory' ? 'full-inventory' : '3d-map';
        if (uiState.activeMainView === mappedTab) return;
        if (uiState.activeMainView !== 'full-inventory' && uiState.activeMainView !== '3d-map') return;
        uiState.activeMainView = mappedTab;
        try {
            window.history.replaceState(null, '', `inventory.html?tab=${mappedTab}`);
        } catch (_) {}
        document.querySelectorAll('#navSubmenuInventory .nav-subitem[data-inv-tab]').forEach(el => {
            el.classList.toggle('active', el.getAttribute('data-inv-tab') === mappedTab);
        });
        try {
            if (window.parent && window.parent !== window) {
                let syncedDirect = false;
                try {
                    if (window.parent.ERPApp && typeof window.parent.ERPApp.syncShellRouteFromChild === 'function') {
                        window.parent.ERPApp.syncShellRouteFromChild('inventory', `?tab=${mappedTab}`);
                        syncedDirect = true;
                    }
                } catch (_) {}
                if (!syncedDirect) {
                    window.parent.postMessage({
                        type: 'ERP_CHILD_SYNC',
                        event: 'route',
                        mod: 'inventory',
                        url: `?tab=${mappedTab}`
                    }, '*');
                }
            }
        } catch (_) {}
    });

    // Listen for 3D Map localStorage updates from the embedded iframe
    window.addEventListener('storage', (e) => {
        if (e.key === STORAGE_KEY_3D_MAP || e.key === STORAGE_KEY_3D_CATALOG) {
            syncFromLocal3dStorageToErp({ silentUi: true });
            updateSidebarInventoryBadge();
            if (!is3dIframeView()) {
                renderInventoryView();
            }
        }
    });

    // Listen for job creation, global data changes, and language toggle events
    ['erp-job-created', 'job-created', 'work-order-created'].forEach(evtName => {
        window.addEventListener(evtName, (e) => {
            const jobOrOrder = (e && e.detail && (e.detail.job || e.detail.order || e.detail)) || null;
            if (jobOrOrder && !jobOrOrder.bom_deducted) {
                deductPartsForJob(jobOrOrder);
            } else {
                updateSidebarInventoryBadge();
                if (!is3dIframeView()) renderInventoryView();
            }
        });
    });

    window.addEventListener('erp-data-changed', (e) => {
        updateSidebarInventoryBadge();
        if (e && e.detail && e.detail.silentUi) return;
        if (!is3dIframeView()) {
            renderInventoryView();
        }
    });

    window.addEventListener('erp-language-changed', () => {
        renderInventoryView();
    });

    window.addEventListener('erp-role-changed', () => {
        if (isInventoryTabRestrictedForCurrentUser(uiState.activeMainView)) {
            setMainView('full-inventory');
            return;
        }
        if (!is3dIframeView()) {
            renderInventoryView();
        }
    });

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initInventoryModule);
    } else {
        setTimeout(initInventoryModule, 0);
    }

    // Expose public API on window.InventoryModule
    window.InventoryModule = {
        init: initInventoryModule,
        render: renderInventoryView,
        renderInventory: renderInventoryView,
        refresh: renderInventoryView,
        setMainView: setMainView,
        open3dMapForItem: open3dMapForItem,
        syncFrom3dMapDb: syncFromSupabase3dMapDatabase,
        getInventory: getInventoryItems,
        getProfiles: () => getInventoryItems().filter(i => (i.item_type || 'PROFILE') === 'PROFILE'),
        getParts: () => getInventoryItems().filter(i => i.item_type === 'PART'),
        getItems: getInventoryItems,
        getLowStockItems: () => getInventoryItems().filter(isItemLowStockAlert),
        getLogs: getInventoryTransactions,
        getTransactions: getInventoryTransactions,
        calculateBOMForJob: calculateBOMForJob,
        deductPartsForJob: deductPartsForJob,
        deductBOM: deductPartsForJob,
        autoDeductForJob: deductPartsForJob,
        processJobDeduction: deductPartsForJob,
        adjustStock: adjustStockQty,
        setStockQty: setExactStockQty,
        setMinSafetyQty: setExactMinSafetyQty,
        savePart: savePartItem,
        deletePart: deletePartItem,
        openImportModal: openInventoryImportModal,
        resetPartDatabase: () => replacePartDatabaseWithMasterList({ force: true, pushCloud: true }),
        restockLowItems: restockAllLowItems,
        CATEGORIES: INVENTORY_CATEGORIES
    };
})(window);
