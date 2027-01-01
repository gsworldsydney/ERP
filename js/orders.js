// ============================================================
// GSWORLD TOTAL ERP SYSTEM - Orders & Factory Job Sheet Module
// File: js/orders.js
// ============================================================

const STORAGE_KEY_ORDERS = 'gsworld_erp_orders_v1';
const STORAGE_KEY_JOBS = 'gsworld_erp_jobs_v1';
const STORAGE_KEY_INVENTORY = 'gsworld_erp_inventory_v1';
const STORAGE_KEY_INV_TX = 'gsworld_erp_inventory_tx_v1';

let activeOrdersTab = 'new-order';
let ordersFilterSource = 'ALL';
let ordersFilterProduct = 'ALL';
let ordersFilterDocType = 'ALL';
let ordersSearchQuery = '';
let preselectedCustomerCardId = '';
let currentDraftSalesNo = '';
let customerFinderSearchQuery = '';
let lastSavedOrderBanner = null;
let editingOrderId = null;
let editingOrderData = null;
let editingItemIdx = null;
let expandedSalesOrderIds = new Set();

// Customer Online Portal embedded New Order builder context
let portalOrderContext = {
    customer: null,
    editingDraftId: null,
    editingDraftNo: '',
    onSaveDraft: null,
    onSubmitQuote: null,
    onCancelDraftEdit: null
};

function isPortalOrderMode() {
    const el = document.getElementById('view-orders');
    return Boolean(el && el.getAttribute('data-portal-mode') === '1');
}

function stripAutoAppendedOrderNotes(rawNotes) {
    return String(rawNotes || '')
        .replace(/\s*\[Brackets:\s*[^\]]*\]/gi, '')
        .replace(/\s*\[Sensors:\s*[^\]]*\]/gi, '')
        .replace(/\s*\[LED:\s*[^\]]*\]/gi, '')
        .replace(/\s*\[Dispatch:\s*[^\]]*\]/gi, '')
        .replace(/\s*\[Valance:\s*[^\]]*\]/gi, '')
        .replace(/\s*\[Arm Length:\s*[^\]]*\]/gi, '')
        .replace(/\s*\[WA Options:\s*[^\]]*\]/gi, '')
        .replace(/\s*\[Skin Options:\s*[^\]]*\]/gi, '')
        .replace(/\s*\[Overhang:\s*[^\]]*\]/gi, '')
        .replace(/\s*\[(?:Front H|Height):\s*[^\]]*\]/gi, '')
        .trim();
}

function hydrateCalcSpecStateFromOrderItem(item, parentOrder = null) {
    const ord = parentOrder || item || {};
    const spec = item || ord;
    const db = getCalcDb();

    const specProdCodeUp = String(spec.product_code || '').trim().toUpperCase();
    const isKnownAwningCode = ['FAA', 'WA', 'OZTECH', 'LOUVRE', 'TRUSCREEN', 'GENIUS'].includes(specProdCodeUp);
    const isSavedPartsOrder = !isKnownAwningCode && (
        specProdCodeUp === 'PARTS'
        || String(spec.order_kind || '').toLowerCase() === 'parts'
        || Boolean(spec.part_no)
        || (!specProdCodeUp && String(ord.order_kind || '').toLowerCase() === 'parts')
    );

    if (isSavedPartsOrder) {
        calcSpecState.orderKind = 'parts';
        calcSpecState.partsPartNo = String(spec.part_no || '1').trim();
        calcSpecState.partsCustomName = String(spec.part_name || spec.product_model || '').replace(/^\[(?:P#|PT)?[^\]]+\]\s*/i, '').trim();
        calcSpecState.partsPriceTier = String(spec.part_price_tier || 'whole').toLowerCase() === 'retail' ? 'retail' : 'whole';
        calcSpecState.partsUnitPrice = Number(spec.unit_price ?? 0) || 0;
        calcSpecState.partsQty = Math.max(0.01, Number(spec.qty ?? 1) || 1);
        calcSpecState.partsDiscountPct = Number(spec.discount_percent ?? 0) || 0;
        calcSpecState.partsNotes = String(spec.notes || ord.notes || '').trim();
        calcSpecState.dispatchType = spec.dispatch_type || ord.dispatch_type || '';
        return;
    }

    const isSavedOthersOrder = !isKnownAwningCode && (
        specProdCodeUp === 'OTHERS'
        || String(spec.order_kind || '').toLowerCase() === 'others'
        || Boolean(spec.upgrade_no)
        || (!specProdCodeUp && String(ord.order_kind || '').toLowerCase() === 'others')
    );

    if (isSavedOthersOrder) {
        calcSpecState.orderKind = 'others';
        calcSpecState.othersUpgradeNo = String(spec.upgrade_no || 'UG001').trim().toUpperCase();
        calcSpecState.othersCustomName = String(spec.upgrade_name || spec.product_model || '').replace(/^\[UG\d+\]\s*/i, '').trim();
        calcSpecState.othersPriceTier = String(spec.upgrade_price_tier || 'whole').toLowerCase() === 'retail' ? 'retail' : 'whole';
        calcSpecState.othersUnitPrice = Number(spec.unit_price ?? 0) || 0;
        calcSpecState.othersQty = Math.max(0.01, Number(spec.qty ?? 1) || 1);
        calcSpecState.othersDiscountPct = Number(spec.discount_percent ?? 0) || 0;
        calcSpecState.othersNotes = String(spec.notes || ord.notes || '').trim();
        calcSpecState.dispatchType = spec.dispatch_type || ord.dispatch_type || '';
        return;
    }

    const isSavedKitOrder = String(spec.order_kind || '').toLowerCase() === 'kit_only'
        || (!spec.order_kind && String(ord.order_kind || '').toLowerCase() === 'kit_only')
        || String(spec.fabric_spec || '').includes('KIT Only')
        || String(spec.product_model || '').includes('(KIT)');
    const pCode = String(spec.product_code || ord.product_code || 'FAA').trim();
    const isSavedSkinOrder = pCode.toUpperCase() === 'SKIN ONLY'
        || String(spec.order_kind || '').toLowerCase() === 'skin_only'
        || (!spec.order_kind && String(ord.order_kind || '').toLowerCase() === 'skin_only');
    calcSpecState.orderKind = isSavedKitOrder ? 'kit_only' : (isSavedSkinOrder ? 'skin_only' : 'full_set');

    if (isSavedKitOrder) {
        calcSpecState.category = 'FAA';
        calcSpecState.supplyType = 'kit';
    } else if (isSavedSkinOrder) {
        calcSpecState.category = 'SKIN ONLY';
    } else if (pCode === 'OZTECH') {
        calcSpecState.category = 'OZTECH';
    } else if (pCode === 'Louvre') {
        calcSpecState.category = 'LOUVRE';
    } else if (pCode === 'WA') {
        calcSpecState.category = 'WINDOW AWNINGS';
    } else if (pCode === 'TruScreen' || pCode === 'Genius') {
        calcSpecState.category = 'DROP A';
        calcSpecState.dropAGroup = pCode === 'TruScreen' ? 'TRUSCREEN' : 'GENIUS';
    } else {
        calcSpecState.category = 'FAA';
        calcSpecState.supplyType = 'complete';
    }

    // Match exact product model key in PRICE_CALC_DB
    const cleanSavedModel = String(spec.product_model || ord.product_model || '')
        .replace(/\s*\(\+\d+\s*more\)/i, '')
        .replace(/\s*\(KIT\)/i, '')
        .replace(/\s*-\s*(?:SINGLE|DOUBLE|TRIPLE)\s+MODULE.*$/i, '')
        .trim();

    if (db && db.products && cleanSavedModel) {
        const norm = s => String(s || '').toLowerCase().replace(/[^a-z0-9+]/g, '');
        const targetNorm = norm(cleanSavedModel);
        let matchedKey = null;
        let matchedProd = null;

        for (const [pk, pv] of Object.entries(db.products)) {
            if (!pv || pv.category !== calcSpecState.category) continue;
            if (norm(pv.name) === targetNorm || pk.toLowerCase() === cleanSavedModel.toLowerCase()) {
                matchedKey = pk;
                matchedProd = pv;
                break;
            }
        }
        if (!matchedKey && calcSpecState.category === 'FAA') {
            if (/kompakt/i.test(cleanSavedModel)) matchedKey = 'family_kompakt_c';
            else if (/millennium/i.test(cleanSavedModel)) matchedKey = 'millennium';
            else if (/trendy/i.test(cleanSavedModel)) matchedKey = 'titan_trendy';
            else if (/titan/i.test(cleanSavedModel)) matchedKey = 'titan_open';
            else if (/flex/i.test(cleanSavedModel)) matchedKey = 'family_flex';
            else if (/basic/i.test(cleanSavedModel)) matchedKey = 'family_basic';
            else if (/family/i.test(cleanSavedModel)) matchedKey = 'family_complete';
            if (matchedKey) matchedProd = db.products[matchedKey];
        }

        if (matchedKey) {
            if (calcSpecState.category === 'FAA') {
                calcSpecState.faaModel = matchedKey;
            } else if (calcSpecState.category === 'DROP A') {
                calcSpecState.dropAModel = matchedKey;
                if (matchedProd && matchedProd.group) calcSpecState.dropAGroup = matchedProd.group;
            } else if (calcSpecState.category === 'WINDOW AWNINGS') {
                calcSpecState.windowAwningModel = matchedKey;
            } else if (calcSpecState.category === 'SKIN ONLY') {
                calcSpecState.skinModel = matchedKey;
            } else if (calcSpecState.category === 'OZTECH') {
                calcSpecState.oztechModel = matchedKey;
                if (matchedProd && matchedProd.group) calcSpecState.oztechGroup = matchedProd.group;
            } else if (calcSpecState.category === 'LOUVRE') {
                calcSpecState.louvreModel = matchedKey;
            }
        }
    }

    // Dimensions & Qty
    calcSpecState.widthMm = Number(spec.width_mm ?? ord.width_mm) || 3500;
    calcSpecState.dropMm = Number(spec.drop_mm ?? ord.drop_mm) || 2500;
    calcSpecState.qty = Math.max(1, parseInt(spec.qty ?? ord.qty ?? 1, 10) || 1);

    if (calcSpecState.category === 'OZTECH') {
        const rawSavedOzMod = String(spec.oztech_module ?? ord.oztech_module ?? '').trim();
        const savedWidthsRaw = Array.isArray(spec.oztech_module_widths)
            ? spec.oztech_module_widths
            : (Array.isArray(ord.oztech_module_widths) ? ord.oztech_module_widths : []);
        const savedWidthsClean = savedWidthsRaw.map(v => Math.round(Number(v) || 0)).filter(v => v > 0);

        if (rawSavedOzMod) {
            calcSpecState.oztechModule = normalizeOztechModuleKey(rawSavedOzMod);
        } else if (savedWidthsClean.length === 3) {
            calcSpecState.oztechModule = 'triple';
        } else if (savedWidthsClean.length === 2) {
            calcSpecState.oztechModule = 'double';
        } else if (calcSpecState.widthMm > 9000) {
            calcSpecState.oztechModule = 'triple';
        } else if (calcSpecState.widthMm > 5000) {
            calcSpecState.oztechModule = 'double';
        } else {
            calcSpecState.oztechModule = 'single';
        }

        const savedModCount = getOztechModuleCount(calcSpecState.oztechModule);
        const savedSizeMode = String(spec.oztech_module_size_mode ?? ord.oztech_module_size_mode ?? 'EVEN').trim().toUpperCase();
        if (savedModCount >= 2 && savedSizeMode === 'UNEVEN' && savedWidthsClean.length === savedModCount) {
            calcSpecState.oztechModuleSizeMode = 'UNEVEN';
            calcSpecState.oztechModuleWidths = savedWidthsClean;
        } else {
            calcSpecState.oztechModuleSizeMode = 'EVEN';
            calcSpecState.oztechModuleWidths = [];
        }
    } else {
        calcSpecState.oztechModuleSizeMode = 'EVEN';
        calcSpecState.oztechModuleWidths = [];
    }

    calcSpecState.oztechFrontHeightMm = spec.front_height_mm ? String(spec.front_height_mm) : '';
    calcSpecState.oztechBackHeightMm = spec.back_height_mm ? String(spec.back_height_mm) : '';
    calcSpecState.oztechHeightMm = spec.height_mm ? String(spec.height_mm) : '';
    calcSpecState.louvreHeightMm = spec.height_mm ? String(spec.height_mm) : '';
    const savedExclPostQty = Math.max(0, parseInt(spec.excluded_post_qty ?? ord.excluded_post_qty ?? 0, 10) || 0);
    calcSpecState.louvreNoPosts = calcSpecState.category === 'LOUVRE' && savedExclPostQty > 0;
    calcSpecState.louvreNoPostQty = calcSpecState.category === 'LOUVRE' ? savedExclPostQty : 0;
    calcSpecState.oztechNoPosts = calcSpecState.category === 'OZTECH' && savedExclPostQty > 0;
    calcSpecState.oztechNoPostQty = calcSpecState.category === 'OZTECH' ? savedExclPostQty : 0;
    const editOhL = Number(spec.overhang_left_mm) || 0;
    const editOhR = Number(spec.overhang_right_mm) || 0;
    calcSpecState.oztechOverhang = Boolean(editOhL > 0 || editOhR > 0 || spec.overhang_summary);
    calcSpecState.oztechOverhangLeftMm = editOhL;
    calcSpecState.oztechOverhangRightMm = editOhR;
    calcSpecState.dispatchType = spec.dispatch_type || ord.dispatch_type || '';

    calcSpecState.faaValance = Boolean(spec.valance_enabled || (spec.valance_type && spec.valance_type !== 'No Valance' && spec.valance_type !== 'NONE'));
    calcSpecState.faaValanceType = (spec.valance_type && spec.valance_type !== 'No Valance' && spec.valance_type !== 'NONE') ? spec.valance_type : 'Straight';
    calcSpecState.faaValanceLength = spec.valance_length_mm ? String(spec.valance_length_mm).replace(/mm$/i, '') : '180';

    // Window Awnings specific fields
    calcSpecState.waArmMm = (spec.wa_arm_mm !== undefined && spec.wa_arm_mm !== null && spec.wa_arm_mm !== '')
        ? Number(spec.wa_arm_mm) || 0
        : (calcSpecState.category === 'WINDOW AWNINGS' && spec.arm_length_mm ? Number(spec.arm_length_mm) || 0 : 0);
    calcSpecState.waValance = (calcSpecState.category === 'WINDOW AWNINGS' && spec.valance_enabled && spec.valance_type && spec.valance_type !== 'No Valance' && spec.valance_type !== 'NONE')
        ? spec.valance_type
        : 'NONE';
    calcSpecState.waValanceLength = spec.valance_length_mm ? String(spec.valance_length_mm).replace(/mm$/i, '') : '180';
    calcSpecState.waShape = String(spec.wa_shape || 'TYPE A').trim() || 'TYPE A';
    calcSpecState.waTopType = String(spec.wa_top_type || '').trim();
    calcSpecState.waJBar = String(spec.wa_j_bar || 'NONE').trim() || 'NONE';
    calcSpecState.waOptionsText = String(spec.wa_options || '').trim();

    // SKIN ONLY specific fields
    calcSpecState.skinLighting = String(spec.skin_lighting || 'No').trim() || 'No';
    calcSpecState.skinBackFlap = String(spec.skin_back_flap || 'No').trim() || 'No';
    calcSpecState.skinGeniusType = String(spec.skin_genius_type || 'PIVOT').trim() || 'PIVOT';
    calcSpecState.skinValance = (calcSpecState.category === 'SKIN ONLY' && spec.valance_enabled && spec.valance_type && spec.valance_type !== 'No Valance' && spec.valance_type !== 'NONE')
        ? spec.valance_type
        : 'NONE';
    calcSpecState.skinValanceLength = spec.valance_length_mm ? String(spec.valance_length_mm).replace(/mm$/i, '') : '180';
    calcSpecState.skinOptionsText = String(spec.skin_options || '').trim();
    const rawSavedTray = (spec.fabric_tray !== undefined && spec.fabric_tray !== null && spec.fabric_tray !== '')
        ? spec.fabric_tray
        : (ord.fabric_tray || '');
    calcSpecState.fabricTray = /^(yes|full|true)$/i.test(String(rawSavedTray).trim()) ? 'yes' : 'no';

    // Powder Coat Colour
    const rawColor = String(spec.frame_color || ord.frame_color || 'White').trim();
    if (calcSpecState.category === 'OZTECH') {
        calcSpecState.oztechPcType = /full\s*pc/i.test(rawColor) ? 'full' : 'frame';
        calcSpecState.oztechPcGrade = /duratec/i.test(rawColor) ? 'duratec' : 'duralloy';
        const codeMatch = rawColor.match(/\(([^)+%$]+)\)\s*$/);
        calcSpecState.pcOtherCode = codeMatch ? codeMatch[1].trim() : '';
    } else if (calcSpecState.category === 'LOUVRE') {
        calcSpecState.louvrePcGrade = /duratec/i.test(rawColor) ? 'duratec' : 'duralloy';
        const codeMatch = rawColor.match(/\(([^)+%$]+)\)\s*$/);
        calcSpecState.pcOtherCode = codeMatch ? codeMatch[1].trim() : '';
    } else if (/^others\b/i.test(rawColor)) {
        calcSpecState.pcColour = 'other_durolly';
        if (/protexture/i.test(rawColor)) calcSpecState.pcOtherType = 'Protexture';
        else if (/duratec/i.test(rawColor)) calcSpecState.pcOtherType = 'Duratec';
        else calcSpecState.pcOtherType = 'Duralloy';
        const codeMatch = rawColor.match(/\(([^)]+)\)/);
        calcSpecState.pcOtherCode = codeMatch ? codeMatch[1].trim() : '';
    } else if (db && db.powderCoatOptions) {
        let matchedPc = 'white';
        for (const [pk, pv] of Object.entries(db.powderCoatOptions)) {
            if (pk === 'other_durolly') continue;
            if (pv && pv.label && rawColor.toLowerCase().includes(pv.label.toLowerCase())) {
                matchedPc = pk;
                break;
            }
        }
        calcSpecState.pcColour = matchedPc;
        calcSpecState.pcOtherCode = '';
    }

    // Fabric & Fabric Code
    const rawFabric = String(spec.fabric_spec || ord.fabric_spec || '').trim();
    const fabCodeMatch = rawFabric.match(/\[([^\]]+)\]/);
    calcSpecState.fabricCode = fabCodeMatch ? fabCodeMatch[1].trim() : '';
    const cleanFabTitle = rawFabric
        .replace(/\[[^\]]*\]/g, '')
        .replace(/\([^)]*\)/g, '')
        .trim()
        .toLowerCase();
    if (db && cleanFabTitle && !/no fabric|kit only|louvre/i.test(cleanFabTitle)) {
        const useOzFabs = calcSpecState.category === 'OZTECH' || (calcSpecState.category === 'SKIN ONLY' && calcSpecState.skinModel === 'skin_oztech');
        const fabDict = useOzFabs ? (db.oztechFabrics || {}) : (db.fabrics || {});
        for (const [fk, fv] of Object.entries(fabDict)) {
            if (fv && fv.name && cleanFabTitle.includes(fv.name.toLowerCase())) {
                calcSpecState.fabricKey = fk;
                break;
            }
        }
    }

    // Operation, Motor Brand & Control Side
    const rawMotor = String(spec.motor_type || ord.motor_type || 'Motorised (Somfy)').trim();
    if (/rope/i.test(rawMotor)) {
        calcSpecState.operation = 'rope_pulley';
    } else if (/tape/i.test(rawMotor)) {
        calcSpecState.operation = 'tape';
    } else if (/cord/i.test(rawMotor)) {
        calcSpecState.operation = 'cord';
    } else if (/spring/i.test(rawMotor)) {
        calcSpecState.operation = 'spring';
    } else if (/manual/i.test(rawMotor)) {
        calcSpecState.operation = 'manual';
    } else {
        calcSpecState.operation = 'motorised';
        if (/becker/i.test(rawMotor)) calcSpecState.motorKey = 'becker';
        else if (/alpha/i.test(rawMotor)) calcSpecState.motorKey = 'alpha';
        else if (/\bace\b/i.test(rawMotor)) calcSpecState.motorKey = 'ace';
        else if (/direct/i.test(rawMotor)) calcSpecState.motorKey = 'direct_drive';
        else calcSpecState.motorKey = 'somfy';
    }
    calcSpecState.controlSide = String(spec.control_side || ord.control_side || 'Right').trim() === 'Left' ? 'Left' : 'Right';

    // LED Lighting
    const rawLed = String(spec.led_summary || ord.led_summary || '').toUpperCase();
    const validSavedLed = !rawLed.includes('(N/A');
    if (calcSpecState.category === 'FAA') {
        const hasArm = validSavedLed && rawLed.includes('ARM');
        const hasMaxi = validSavedLed && rawLed.includes('MAXI');
        if (hasArm && hasMaxi) calcSpecState.faaLed = 'arm_maxi_led';
        else if (hasMaxi) calcSpecState.faaLed = 'maxi_led';
        else if (hasArm) calcSpecState.faaLed = 'arm_led';
        else calcSpecState.faaLed = 'none';
        sanitizeFaaLedState(calcSpecState);
    } else if (calcSpecState.category === 'OZTECH') {
        if (validSavedLed && rawLed.includes('UNILED')) calcSpecState.oztechMainLed = 'uniled';
        else if (validSavedLed && rawLed.includes('MAXI')) calcSpecState.oztechMainLed = 'maxi_led';
        else calcSpecState.oztechMainLed = 'none';
        calcSpecState.oztechGutterLed = validSavedLed && rawLed.includes('GUTTER');
        calcSpecState.oztechDimmer = validSavedLed && rawLed.includes('DIMMER');
    } else if (calcSpecState.category === 'LOUVRE') {
        calcSpecState.louvreLed = (validSavedLed && rawLed.includes('GUTTER')) ? 'gutter_led' : 'none';
        calcSpecState.louvreDimmer = validSavedLed && rawLed.includes('DIMMER');
    }

    // Selected Brackets
    const nextBMap = {};
    const savedBrks = Array.isArray(spec.selected_brackets)
        ? spec.selected_brackets
        : (Array.isArray(ord.selected_brackets) ? ord.selected_brackets : []);
    savedBrks.forEach(b => {
        if (b && b.id && Number(b.qty) > 0) {
            nextBMap[b.id] = Number(b.qty);
        }
    });
    calcSpecState.selectedBrackets = nextBMap;

    // Selected Sensors
    const nextSensMap = {};
    const rawSensStr = String(spec.sensors_summary || ord.sensors_summary || '').toLowerCase();
    if (db && rawSensStr) {
        const prodObj = db.products?.[getCurrentCalcProductKey()];
        const availSens = getActiveSensorsForCalc(prodObj, calcSpecState.motorKey);
        availSens.forEach(sr => {
            if (sr && sr.name && rawSensStr.includes(sr.name.toLowerCase())) {
                nextSensMap[sr.id] = true;
            }
        });
    }
    calcSpecState.selectedSensors = nextSensMap;

    // Manual Base System Price override (if saved on this item)
    const hasOwnManualBase = spec.manual_base_price !== undefined && spec.manual_base_price !== null && spec.manual_base_price !== '';
    const hasOrdManualBase = !Array.isArray(ord.items) && ord.manual_base_price !== undefined && ord.manual_base_price !== null && ord.manual_base_price !== '';
    const rawManualBase = hasOwnManualBase ? Number(spec.manual_base_price) : (hasOrdManualBase ? Number(ord.manual_base_price) : null);
    calcSpecState.manualBasePrice = (rawManualBase !== null && Number.isFinite(rawManualBase) && rawManualBase >= 0)
        ? Math.round(rawManualBase * 100) / 100
        : null;
}

function getDocTypeTheme(docType) {
    const dt = String(docType || 'QUOTE').trim().toUpperCase();
    if (dt === 'ORDER') {
        return {
            code: 'ORDER',
            bg: '#dbeafe',
            fg: '#1d4ed8',
            border: '#3b82f6',
            rowBorder: '#2563eb'
        };
    }
    if (dt === 'INVOICE') {
        return {
            code: 'INVOICE',
            bg: '#dcfce7',
            fg: '#15803d',
            border: '#22c55e',
            rowBorder: '#16a34a'
        };
    }
    if (dt === 'PENDING') {
        return {
            code: 'PENDING',
            bg: '#fef3c7',
            fg: '#b45309',
            border: '#f59e0b',
            rowBorder: '#d97706'
        };
    }
    return {
        code: 'QUOTE',
        bg: '#f3e8ff',
        fg: '#6b21a8',
        border: '#c084fc',
        rowBorder: '#9333ea'
    };
}

function updateDocTypeSelectAndWorkDirButtonUI() {
    const ordDocType = document.getElementById('ordDocType');
    const btnSaveAndGenJob = document.getElementById('btnSaveAndGenJob');
    const docTypeVal = ordDocType ? ordDocType.value : 'QUOTE';
    const theme = getDocTypeTheme(docTypeVal);

    if (ordDocType) {
        ordDocType.style.background = theme.bg;
        ordDocType.style.color = theme.fg;
        ordDocType.style.borderColor = theme.border;
    }

    if (btnSaveAndGenJob) {
        const isOrder = theme.code === 'ORDER';
        btnSaveAndGenJob.disabled = !isOrder;
        if (isOrder) {
            btnSaveAndGenJob.style.background = '#1d4ed8';
            btnSaveAndGenJob.style.borderColor = '#1d4ed8';
            btnSaveAndGenJob.style.color = '#ffffff';
            btnSaveAndGenJob.style.cursor = 'pointer';
            btnSaveAndGenJob.style.opacity = '1';
            btnSaveAndGenJob.title = '';
        } else {
            btnSaveAndGenJob.style.background = '#e2e8f0';
            btnSaveAndGenJob.style.borderColor = '#cbd5e1';
            btnSaveAndGenJob.style.color = '#64748b';
            btnSaveAndGenJob.style.cursor = 'not-allowed';
            btnSaveAndGenJob.style.opacity = '0.75';
            btnSaveAndGenJob.title = tOrders(
                'Work Direction is only active when Sales Type is set to ORDER.',
                '상단 오더 타입을 ORDER로 선택했을 때만 작업지시서(Work Direction) 버튼이 활성화됩니다.'
            );
        }
    }
}

function startEditExistingOrder(orderId, focusItemIdx = 0) {
    const orders = getOrdersList();
    const target = orders.find(o => matchOrderRecord(o, orderId));
    if (!target) return;

    editingOrderId = target.id;
    editingOrderData = JSON.parse(JSON.stringify(target));
    activeOrdersTab = 'new-order';
    calcSpecState.isAddNewOpened = true;

    const existingItems = (Array.isArray(target.items) && target.items.length > 0)
        ? JSON.parse(JSON.stringify(target.items))
        : [JSON.parse(JSON.stringify(target))];
    currentSalesOrderItems = existingItems;
    const safeIdx = (Number.isInteger(focusItemIdx) && focusItemIdx >= 0 && focusItemIdx < existingItems.length) ? focusItemIdx : 0;
    editingItemIdx = safeIdx;

    hydrateCalcSpecStateFromOrderItem(existingItems[safeIdx], target);

    renderOrdersModule();
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function showSalesDeleteConfirmModal({ title, subtitle, summaryRows = [], warningText = '', confirmLabel = '', onConfirm }) {
    const existing = document.getElementById('salesDeleteConfirmModal');
    if (existing) existing.remove();

    const modal = document.createElement('div');
    modal.id = 'salesDeleteConfirmModal';
    modal.className = 'modal-backdrop';
    modal.style.zIndex = '2600';
    modal.innerHTML = `
        <div class="modal" style="max-width:480px; width:94vw; border:1.5px solid #fca5a5; border-radius:14px; overflow:hidden; box-shadow:0 24px 60px rgba(15,23,42,0.28);">
            <div class="modal-header" style="background:linear-gradient(135deg, #fef2f2 0%, #fee2e2 100%); border-bottom:1px solid #fecaca; padding:14px 18px;">
                <div style="display:flex; align-items:center; gap:10px;">
                    <div style="width:34px; height:34px; border-radius:10px; background:#dc2626; color:#ffffff; display:flex; align-items:center; justify-content:center; font-size:17px; flex-shrink:0;">🗑️</div>
                    <div>
                        <h3 style="margin:0; font-size:15.5px; font-weight:800; color:#991b1b;">${escapeOrdersHtml(title || tOrders('Confirm Order Deletion', '작업(오더) 삭제 확인'))}</h3>
                        ${subtitle ? `<div style="font-size:12px; color:#b91c1c; font-weight:600; margin-top:1px;">${escapeOrdersHtml(subtitle)}</div>` : ''}
                    </div>
                </div>
                <button type="button" class="btn-close" id="btnCloseSalesDelModal" style="color:#991b1b;">✕</button>
            </div>
            <div class="modal-body" style="padding:16px 18px; display:flex; flex-direction:column; gap:12px;">
                ${summaryRows.length > 0 ? `
                    <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:9px; padding:11px 13px; display:flex; flex-direction:column; gap:6px; font-size:13px;">
                        ${summaryRows.map(r => `
                            <div style="display:flex; justify-content:space-between; align-items:baseline; gap:12px;">
                                <span style="color:#64748b; font-weight:700; white-space:nowrap;">${escapeOrdersHtml(r.label)}</span>
                                <strong style="color:${r.color || '#0f172a'}; text-align:right; word-break:break-word;">${escapeOrdersHtml(r.value)}</strong>
                            </div>
                        `).join('')}
                    </div>
                ` : ''}
                ${warningText ? `
                    <div style="background:#fff7ed; border:1px solid #fdba74; border-radius:8px; padding:10px 12px; font-size:12.5px; color:#9a3412; font-weight:700; line-height:1.45;">
                        ⚠️ ${escapeOrdersHtml(warningText)}
                    </div>
                ` : ''}
                <div style="font-size:12px; color:#64748b;">
                    ${tOrders('This action cannot be undone.', '삭제된 내역은 복구할 수 없습니다.')}
                </div>
            </div>
            <div class="modal-footer" style="padding:12px 18px; background:#f8fafc; border-top:1px solid #e2e8f0; display:flex; justify-content:flex-end; gap:8px;">
                <button type="button" class="btn btn-secondary" id="btnCancelSalesDelModal" style="padding:8px 16px; font-weight:700;">
                    ${tOrders('Cancel', '취소')}
                </button>
                <button type="button" class="btn" id="btnConfirmSalesDelModal" style="background:#dc2626; color:#ffffff; border:none; padding:8px 18px; font-weight:800; border-radius:8px; cursor:pointer; box-shadow:0 4px 12px rgba(220,38,38,0.28);">
                    🗑️ ${escapeOrdersHtml(confirmLabel || tOrders('Delete Permanently', '삭제 확인'))}
                </button>
            </div>
        </div>
    `;

    document.body.appendChild(modal);

    const onKeyDown = (e) => {
        if (e.key === 'Escape') close();
    };
    const close = () => {
        document.removeEventListener('keydown', onKeyDown);
        modal.remove();
    };

    document.addEventListener('keydown', onKeyDown);
    modal.querySelector('#btnCloseSalesDelModal')?.addEventListener('click', close);
    modal.querySelector('#btnCancelSalesDelModal')?.addEventListener('click', close);
    modal.addEventListener('click', (e) => {
        if (e.target === modal) close();
    });
    modal.querySelector('#btnConfirmSalesDelModal')?.addEventListener('click', () => {
        close();
        if (typeof onConfirm === 'function') onConfirm();
    });

    // Focus Cancel by default to prevent accidental Enter key deletion
    setTimeout(() => modal.querySelector('#btnCancelSalesDelModal')?.focus(), 20);
}

function deleteLineItemFromSavedOrder(orderId, itemIdx) {
    const orders = getOrdersList();
    const target = orders.find(o => matchOrderRecord(o, orderId));
    if (!target) return;
    const items = (Array.isArray(target.items) && target.items.length > 0)
        ? [...target.items]
        : [target];
    if (itemIdx < 0 || itemIdx >= items.length) return;
    const victim = items[itemIdx];
    const label = `${victim.product_code || 'Item'} — ${victim.product_model || ''}`;
    if (items.length <= 1) {
        alert(tOrders(
            'This is the only item in this Sales#. Use the main Delete button on the Sales# row to delete the entire order.',
            '이 Sales#에 남은 마지막 품목입니다. 오더 전체를 삭제하려면 상단 행의 삭제 버튼을 사용해주세요.'
        ));
        return;
    }

    const salesNo = target.sales_no || target.order_no || '-';
    const fmt = (n) => Number(n || 0).toLocaleString('en-AU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    showSalesDeleteConfirmModal({
        title: tOrders('Delete Order Line Item', '세부 품목 삭제 확인'),
        subtitle: tOrders(`Remove Item #${itemIdx + 1} from ${salesNo}`, `${salesNo}의 #${itemIdx + 1}번 품목을 삭제합니다`),
        summaryRows: [
            { label: 'Sales#', value: salesNo, color: '#1d4ed8' },
            { label: tOrders('Customer', '고객사'), value: target.customer_name || '-' },
            { label: tOrders('Item', '삭제 품목'), value: `#${itemIdx + 1} ${label}` },
            { label: tOrders('Amount', '금액'), value: `$${fmt(victim.total_amount)}` }
        ],
        warningText: victim.job_no
            ? tOrders(`Linked Work Direction (${victim.job_no}) will also be unlinked from this order.`, `연결된 작업지시서(${victim.job_no}) 항목도 함께 제거됩니다.`)
            : '',
        confirmLabel: tOrders('Delete Item', '품목 삭제'),
        onConfirm: () => {
            const freshOrders = getOrdersList();
            const freshTarget = freshOrders.find(o => matchOrderRecord(o, orderId));
            if (!freshTarget) return;
            const freshItems = (Array.isArray(freshTarget.items) && freshTarget.items.length > 0)
                ? [...freshTarget.items]
                : [freshTarget];
            if (itemIdx < 0 || itemIdx >= freshItems.length || freshItems.length <= 1) return;

            freshItems.splice(itemIdx, 1);
            const reindexed = freshItems.map((it, i) => ({ ...it, item_no: i + 1 }));
            const first = reindexed[0];
            const sumSubtotal = Math.round(reindexed.reduce((s, it) => s + (Number(it.subtotal) || 0), 0) * 100) / 100;
            const sumGst = Math.round(reindexed.reduce((s, it) => s + (Number(it.gst) || 0), 0) * 100) / 100;
            const sumTotal = Math.round(reindexed.reduce((s, it) => s + (Number(it.total_amount) || 0), 0) * 100) / 100;
            const sumQty = reindexed.reduce((s, it) => s + (Number(it.qty) || 1), 0);

            const updatedOrder = {
                ...freshTarget,
                items: reindexed,
                product_code: first.product_code,
                product_model: reindexed.length > 1
                    ? `${first.product_model} (+${reindexed.length - 1} more)`
                    : first.product_model,
                qty: sumQty,
                subtotal: sumSubtotal,
                gst: sumGst,
                total_amount: sumTotal,
                updated_at: new Date().toISOString()
            };

            const nextOrders = freshOrders.map(o => matchOrderRecord(o, orderId) ? updatedOrder : o);
            saveOrdersList(nextOrders);
            syncOrderToSupabase(updatedOrder);
            renderOrdersModule();
        }
    });
}

function cancelEditOrderMode() {
    resetToFreshNewOrder();
}

function getOrdersSupabaseClient() {
    if (window.erpSupabaseClient) return window.erpSupabaseClient;
    try {
        let cfg = null;
        const raw = localStorage.getItem('gsworld_erp_supabase_config');
        if (raw) cfg = JSON.parse(raw);
        if ((!cfg || !cfg.url || !cfg.key) && typeof DEFAULT_SUPABASE_CONFIG !== 'undefined') {
            cfg = DEFAULT_SUPABASE_CONFIG;
        }
        if (cfg && cfg.url && cfg.key && window.supabase) {
            const cleanUrl = cfg.url.trim().replace(/\/rest\/v1\/?$/i, '').replace(/\/+$/, '');
            window.erpSupabaseClient = window.supabase.createClient(cleanUrl, cfg.key.trim());
            return window.erpSupabaseClient;
        }
    } catch (e) {
        console.warn('[OrdersModule] Supabase client init fallback:', e);
    }
    return null;
}

async function syncOrderToSupabase(orderObj) {
    const client = getOrdersSupabaseClient();
    if (!client || !orderObj) return;
    try {
        const rawCtrl = String(orderObj.control_side || 'Right');
        const dbControlSide = (rawCtrl === 'Left' || rawCtrl === 'Right' || rawCtrl === 'N/A') ? rawCtrl : 'Right';
        const row = {
            order_no: String(orderObj.order_no || orderObj.sales_no || '').trim(),
            sales_no: String(orderObj.sales_no || orderObj.order_no || '').trim(),
            doc_type: orderObj.doc_type || 'ORDER',
            source: orderObj.source === 'Portal' ? 'Portal' : 'Internal',
            portal_status: orderObj.portal_status || 'Approved',
            customer_card_id: orderObj.customer_card_id || null,
            customer_name: orderObj.customer_name || 'Customer',
            address_type: orderObj.address_type || 'Office',
            ship_to: orderObj.ship_to || '',
            order_date: orderObj.order_date || '',
            customer_email: orderObj.customer_email || '',
            order_by: orderObj.order_by || '',
            invoice_date: orderObj.invoice_date || '',
            product_code: orderObj.product_code || 'FAA',
            width_mm: Math.round(Number(orderObj.width_mm) || 3000),
            drop_mm: Math.round(Number(orderObj.drop_mm) || 2500),
            frame_color: orderObj.frame_color || 'White',
            fabric_spec: orderObj.fabric_spec || '',
            motor_type: orderObj.motor_type || '',
            control_side: dbControlSide,
            qty: Math.max(1, parseInt(orderObj.qty, 10) || 1),
            unit_price: Number(orderObj.unit_price || 0),
            discount_percent: Number(orderObj.discount_percent || 0),
            subtotal: Number(orderObj.subtotal || 0),
            gst: Number(orderObj.gst || 0),
            total_amount: Number(orderObj.total_amount || 0),
            payment_status: orderObj.payment_status || 'Unpaid',
            paid_amount: Number(orderObj.paid_amount || 0),
            production_stage: orderObj.production_stage || 'Order Confirmed',
            po_reference: orderObj.po_reference || '',
            notes: [
                orderObj.notes || '',
                (orderObj.dispatch_type && !(orderObj.notes || '').includes(`Dispatch: ${orderObj.dispatch_type}`))
                    ? `[Dispatch: ${orderObj.dispatch_type}]`
                    : '',
                (orderObj.valance_summary && !(orderObj.notes || '').includes(orderObj.valance_summary))
                    ? `[${orderObj.valance_summary}]`
                    : '',
                (orderObj.height_summary && !(orderObj.notes || '').includes(orderObj.height_summary))
                    ? `[${orderObj.height_summary}]`
                    : '',
                (orderObj.overhang_summary && !(orderObj.notes || '').includes(orderObj.overhang_summary))
                    ? `[${orderObj.overhang_summary}]`
                    : '',
                (orderObj.arm_length_summary && !(orderObj.notes || '').includes(orderObj.arm_length_summary))
                    ? `[${orderObj.arm_length_summary}]`
                    : ''
            ].filter(Boolean).join(' '),
            created_by: orderObj.created_by || 'jun',
            updated_at: new Date().toISOString()
        };

        await client.from('orders').upsert(row, { onConflict: 'order_no' });

        // Also store full orders snapshot (including multi-item arrays & job_no links) in erp_settings
        const allOrders = getOrdersList();
        await client.from('erp_settings').upsert({
            setting_key: 'orders_full_snapshot_v1',
            setting_value: { orders: allOrders },
            updated_at: new Date().toISOString()
        }, { onConflict: 'setting_key' });
        const allJobs = getJobsList();
        await client.from('erp_settings').upsert({
            setting_key: 'jobs_full_snapshot_v1',
            setting_value: { jobs: allJobs },
            updated_at: new Date().toISOString()
        }, { onConflict: 'setting_key' });
    } catch (err) {
        console.warn('[OrdersModule] Supabase order sync warning:', err);
    }
}

async function syncJobToSupabase(jobObj) {
    const client = getOrdersSupabaseClient();
    if (!client || !jobObj) return;
    try {
        const validStages = ['Pending', 'Fabric', 'Cutting', 'Coating', 'Assemble', 'Packing', 'Dispatch', 'Completed'];
        const stage = validStages.includes(jobObj.current_stage) ? jobObj.current_stage : 'Fabric';
        const row = {
            job_no: jobObj.job_no,
            order_no: jobObj.order_no,
            customer_name: jobObj.customer_name || 'Customer',
            product_code: jobObj.product_code || 'FAA',
            width_mm: Math.round(Number(jobObj.width_mm) || 3000),
            drop_mm: Math.round(Number(jobObj.drop_mm) || 2500),
            frame_color: jobObj.frame_color || '',
            fabric_spec: jobObj.fabric_spec || '',
            motor_type: jobObj.motor_type || '',
            control_side: jobObj.control_side || 'Right',
            qty: Math.max(1, parseInt(jobObj.qty, 10) || 1),
            current_stage: stage,
            assigned_worker: jobObj.assigned_worker || 'Minsoo Kim',
            has_issue: Boolean(jobObj.has_issue),
            issue_description: jobObj.issue_description || '',
            bom_deducted: Boolean(jobObj.bom_deducted),
            stage_history: Array.isArray(jobObj.stage_history) ? jobObj.stage_history : [],
            due_date: jobObj.due_date || null,
            updated_at: new Date().toISOString()
        };
        await client.from('work_orders').upsert(row, { onConflict: 'job_no' });

        // Also store full jobs snapshot (including active_stages, product_model, completion flags, overrides) in erp_settings
        const allJobs = getJobsList();
        await client.from('erp_settings').upsert({
            setting_key: 'jobs_full_snapshot_v1',
            setting_value: { jobs: allJobs },
            updated_at: new Date().toISOString()
        }, { onConflict: 'setting_key' });
    } catch (err) {
        console.warn('[OrdersModule] Supabase job sync warning:', err);
    }
}

async function deleteOrderFromSupabase(orderNo, jobNos = []) {
    const client = getOrdersSupabaseClient();
    if (!client) return;
    try {
        if (orderNo) {
            await client.from('orders').delete().eq('order_no', orderNo);
            await client.from('work_orders').delete().eq('order_no', orderNo);
            await client.from('work_orders').delete().like('order_no', `${orderNo}-#%`);
        }
        const cleanJobNos = (jobNos || []).map(s => String(s || '').trim()).filter(Boolean);
        if (cleanJobNos.length > 0) {
            await client.from('work_orders').delete().in('job_no', cleanJobNos);
        }
        const allOrders = getOrdersList();
        await client.from('erp_settings').upsert({
            setting_key: 'orders_full_snapshot_v1',
            setting_value: { orders: allOrders },
            updated_at: new Date().toISOString()
        }, { onConflict: 'setting_key' });
        const allJobs = getJobsList();
        await client.from('erp_settings').upsert({
            setting_key: 'jobs_full_snapshot_v1',
            setting_value: { jobs: allJobs },
            updated_at: new Date().toISOString()
        }, { onConflict: 'setting_key' });
    } catch (err) {
        console.warn('[OrdersModule] Supabase delete warning:', err);
    }
}

async function loadOrdersFromSupabase() {
    const client = getOrdersSupabaseClient();
    if (!client) return;
    try {
        const localOrders = getOrdersList();
        const localJobsBefore = getJobsList();
        const [snapRes, tableRes, jobsSnapRes, workOrdersRes] = await Promise.all([
            client.from('erp_settings').select('setting_value,updated_at').eq('setting_key', 'orders_full_snapshot_v1').maybeSingle(),
            client.from('orders').select('*').order('created_at', { ascending: false }),
            client.from('erp_settings').select('setting_value,updated_at').eq('setting_key', 'jobs_full_snapshot_v1').maybeSingle(),
            client.from('work_orders').select('*').order('created_at', { ascending: false })
        ]);
        const { data: snapData, error: snapErr } = snapRes || {};
        const { data: tableOrders, error: tableErr } = tableRes || {};

        // Hydrate cloud jobs (so Sales Resister Stage 5-boxes & View W/D stay synced across tabs/browsers)
        const snapJobs = (jobsSnapRes && !jobsSnapRes.error && Array.isArray(jobsSnapRes.data?.setting_value?.jobs))
            ? jobsSnapRes.data.setting_value.jobs
            : [];
        const tableJobs = (workOrdersRes && !workOrdersRes.error && Array.isArray(workOrdersRes.data))
            ? workOrdersRes.data
            : [];
        let jobsMergedChanged = false;
        if (snapJobs.length > 0 || tableJobs.length > 0) {
            const jobMap = new Map();
            localJobsBefore.forEach(j => {
                const k = String(j?.job_no || '').trim().toUpperCase();
                if (k) jobMap.set(k, j);
            });
            snapJobs.forEach(sj => {
                const k = String(sj?.job_no || '').trim().toUpperCase();
                if (!k) return;
                const ex = jobMap.get(k);
                if (!ex) {
                    jobMap.set(k, sj);
                    jobsMergedChanged = true;
                } else {
                    const cTs = Date.parse(sj.updated_at || sj.created_at || '') || 0;
                    const lTs = Date.parse(ex.updated_at || ex.created_at || '') || 0;
                    const cHist = Array.isArray(sj.stage_history) ? sj.stage_history.length : 0;
                    const lHist = Array.isArray(ex.stage_history) ? ex.stage_history.length : 0;
                    if (cTs > lTs + 1000 || cHist > lHist) {
                        jobMap.set(k, sj);
                        jobsMergedChanged = true;
                    }
                }
            });
            tableJobs.forEach(tj => {
                const k = String(tj?.job_no || '').trim().toUpperCase();
                if (!k || jobMap.has(k)) return;
                jobMap.set(k, tj);
                jobsMergedChanged = true;
            });
            if (jobsMergedChanged) {
                saveJobsList(Array.from(jobMap.values()));
            }
        }

        const hasSnap = !snapErr && snapData && snapData.setting_value && Array.isArray(snapData.setting_value.orders);
        const snapOrders = hasSnap ? snapData.setting_value.orders : [];

        if (!hasSnap && (tableErr || !Array.isArray(tableOrders))) {
            if (jobsMergedChanged) renderOrdersModule();
            return;
        }

        const orderHasJobLink = (ordObj) => {
            if (!ordObj) return false;
            if (ordObj.job_no && String(ordObj.job_no).trim() !== '') return true;
            return Array.isArray(ordObj.items) && ordObj.items.some(it => it && it.job_no && String(it.job_no).trim() !== '');
        };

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
            const localHasFreshJob = localMatch && orderHasJobLink(localMatch) && !orderHasJobLink(o);
            mergedByNo.set(key, (localMatch && (localTs > cloudTs || localHasFreshJob)) ? localMatch : o);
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

        const merged = Array.from(mergedByNo.values());

        // Backfill missing job_no links on orders from allJobs so W/D column & View W/D button always match Job Status
        const allSyncedJobs = getJobsList();
        let backfilledOrderJobLinks = false;
        if (Array.isArray(allSyncedJobs) && allSyncedJobs.length > 0) {
            merged.forEach(ord => {
                if (!ord) return;
                const ordNoUpper = String(ord.order_no || ord.sales_no || '').trim().toUpperCase();
                const ordIdStr = ord.id !== undefined && ord.id !== null ? String(ord.id) : '';
                const hasItemsArr = Array.isArray(ord.items) && ord.items.length > 0;
                const isMulti = hasItemsArr && ord.items.length > 1;
                const findJobForSlot = (it, idx) => {
                    const explicitJn = (it && it.job_no) || (!isMulti ? ord.job_no : '');
                    if (explicitJn) {
                        const byJn = allSyncedJobs.find(j => j && String(j.job_no || '').trim() === String(explicitJn).trim());
                        if (byJn) return byJn;
                    }
                    const slotOrdNo = isMulti ? `${ordNoUpper}-#${idx + 1}` : ordNoUpper;
                    return allSyncedJobs.find(j => {
                        if (!j) return false;
                        const jOrdNo = String(j.order_no || '').trim().toUpperCase();
                        const jSalesNo = String(j.sales_no || '').trim().toUpperCase();
                        const jBaseNo = jOrdNo.replace(/-#\d+$/i, '').trim();
                        if (isMulti) {
                            if (jOrdNo === slotOrdNo) return true;
                            if (ordIdStr && j.order_id !== undefined && String(j.order_id) === ordIdStr && Number(j.item_index) === idx) return true;
                            if ((jBaseNo === ordNoUpper || jSalesNo === ordNoUpper) && Number(j.item_index) === idx) return true;
                            return false;
                        }
                        if (ordIdStr && j.order_id !== undefined && String(j.order_id) === ordIdStr) return true;
                        if (ordNoUpper && (jOrdNo === ordNoUpper || jBaseNo === ordNoUpper || jSalesNo === ordNoUpper)) return true;
                        return false;
                    }) || null;
                };

                if (hasItemsArr) {
                    ord.items.forEach((it, idx) => {
                        const matched = findJobForSlot(it, idx);
                        if (matched && matched.job_no && it.job_no !== matched.job_no) {
                            it.job_no = matched.job_no;
                            backfilledOrderJobLinks = true;
                        }
                    });
                    const combined = ord.items.map(it => it && it.job_no).filter(Boolean).join(', ');
                    if (combined && ord.job_no !== combined) {
                        ord.job_no = combined;
                        backfilledOrderJobLinks = true;
                    }
                } else {
                    const matched = findJobForSlot(ord, 0);
                    if (matched && matched.job_no && ord.job_no !== matched.job_no) {
                        ord.job_no = matched.job_no;
                        backfilledOrderJobLinks = true;
                    }
                }
            });
        }

        const orderSig = (list) => list.map(o => {
            const itemJns = Array.isArray(o?.items) ? o.items.map(it => it?.job_no || '').join(',') : '';
            return `${o?.order_no || o?.sales_no || ''}:${o?.doc_type || ''}:${o?.job_no || ''}:${itemJns}:${o?.updated_at || ''}`;
        }).join('|');
        const prevSig = orderSig(localOrders);
        const nextSig = orderSig(merged);
        if (prevSig !== nextSig || merged.length !== localOrders.length || jobsMergedChanged || backfilledOrderJobLinks) {
            if (prevSig !== nextSig || merged.length !== localOrders.length || backfilledOrderJobLinks) {
                saveOrdersList(merged);
            }
            const curJobs = getJobsList();
            if (Array.isArray(curJobs) && curJobs.length > 0 && merged.length > 0) {
                const aliveOrderNos = new Set(merged.map(o => String(o.order_no || o.sales_no || '').trim().toUpperCase()).filter(Boolean));
                const aliveJobNos = new Set();
                merged.forEach(o => {
                    if (o.job_no) String(o.job_no).split(',').map(s => s.trim()).filter(Boolean).forEach(j => aliveJobNos.add(j));
                    if (Array.isArray(o.items)) o.items.forEach(it => { if (it && it.job_no) aliveJobNos.add(String(it.job_no).trim()); });
                });
                const prunedJobs = curJobs.filter(j => {
                    if (!j) return false;
                    const baseOrd = String(j.order_no || '').replace(/-#\d+$/i, '').trim().toUpperCase();
                    const sNo = String(j.sales_no || '').trim().toUpperCase();
                    return (baseOrd && aliveOrderNos.has(baseOrd))
                        || (sNo && aliveOrderNos.has(sNo))
                        || (j.job_no && aliveJobNos.has(String(j.job_no).trim()));
                });
                if (prunedJobs.length !== curJobs.length) {
                    saveJobsList(prunedJobs);
                }
            }
            renderOrdersModule();
            if (window.ERPApp && typeof window.ERPApp.updateNavBadges === 'function') {
                window.ERPApp.updateNavBadges();
            }
        }
    } catch (err) {
        console.warn('[OrdersModule] Cloud order load fallback:', err);
    }
}

function tOrders(en, ko) {
    return window.L ? window.L(en, ko) : en;
}

// ============================================================
// Sales Number Rule: S + YY (2-digit year, e.g. 26) + 000001 (6-digit seq)
// Non-duplicating across local storage, ERPState & Supabase RPC
// ============================================================
function getYearYY() {
    return String(new Date().getFullYear()).slice(-2);
}

function formatAuDateDDMMYYYY(d = new Date()) {
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    return `${day}/${month}/${year}`;
}

function getAllExistingSalesNumbers() {
    const set = new Set();
    const orders = getOrdersList();
    orders.forEach(o => {
        const no = String(o.order_no || o.sales_no || '').trim().toUpperCase();
        if (no) set.add(no);
    });
    return set;
}

function computeNextSalesNumber(reserveInStorage = false) {
    const yy = getYearYY();
    const prefix = `S${yy}`;
    const seqKey = `gsworld_erp_sales_seq_${yy}`;
    const existingSet = getAllExistingSalesNumbers();

    let maxFromOrders = 0;
    existingSet.forEach(code => {
        if (code.startsWith(prefix)) {
            const numericPart = parseInt(code.slice(prefix.length).replace(/\D/g, ''), 10);
            if (!isNaN(numericPart) && numericPart > maxFromOrders) {
                maxFromOrders = numericPart;
            }
        }
    });

    const savedSeq = parseInt(localStorage.getItem(seqKey) || '0', 10) || 0;
    let nextSeq = Math.max(maxFromOrders, savedSeq) + 1;
    let candidate = `${prefix}${String(nextSeq).padStart(6, '0')}`;

    while (existingSet.has(candidate)) {
        nextSeq += 1;
        candidate = `${prefix}${String(nextSeq).padStart(6, '0')}`;
    }

    if (reserveInStorage) {
        localStorage.setItem(seqKey, String(nextSeq));
    }
    return candidate;
}

async function allocateSalesNumberFromCloudOrLocal(reserveNow = false) {
    const yy = getYearYY();
    const prefix = `S${yy}`;
    const seqKey = `gsworld_erp_sales_seq_${yy}`;

    // Try Supabase atomic RPC or max query if connected
    try {
        const client = getOrdersSupabaseClient();
        if (client) {
            if (reserveNow) {
                const { data: rpcNo, error: rpcErr } = await client.rpc('allocate_next_sales_number', { p_year_yy: yy });
                if (!rpcErr && rpcNo && typeof rpcNo === 'string' && rpcNo.startsWith(prefix)) {
                    const seqNum = parseInt(rpcNo.slice(prefix.length), 10);
                    if (!isNaN(seqNum)) {
                        const localMax = parseInt(localStorage.getItem(seqKey) || '0', 10) || 0;
                        localStorage.setItem(seqKey, String(Math.max(localMax, seqNum)));
                    }
                    return rpcNo;
                }
            } else {
                const { data: rows } = await client
                    .from('orders')
                    .select('order_no')
                    .ilike('order_no', `${prefix}%`)
                    .order('order_no', { ascending: false })
                    .limit(20);
                if (Array.isArray(rows) && rows.length > 0) {
                    let cloudMax = 0;
                    rows.forEach(r => {
                        const num = parseInt(String(r.order_no || '').slice(prefix.length).replace(/\D/g, ''), 10);
                        if (!isNaN(num) && num > cloudMax) cloudMax = num;
                    });
                    const localMax = parseInt(localStorage.getItem(seqKey) || '0', 10) || 0;
                    if (cloudMax > localMax) {
                        localStorage.setItem(seqKey, String(cloudMax));
                    }
                }
            }
        }
    } catch (err) {
        console.warn('Cloud sales number sync fallback to local:', err);
    }

    return computeNextSalesNumber(reserveNow);
}

function getAllContactsForOrders() {
    if (isPortalOrderMode() && portalOrderContext.customer) {
        return [{ ...portalOrderContext.customer, category: 'Customer' }];
    }
    let all = [];
    if (window.ContactsModule && typeof window.ContactsModule.getContacts === 'function') {
        all = window.ContactsModule.getContacts();
    } else if (window.ERPState && typeof window.ERPState.getCustomers === 'function') {
        all = window.ERPState.getCustomers();
    } else {
        try {
            const raw = JSON.parse(localStorage.getItem('gsworld_erp_contacts_v2') || '[]');
            all = Array.isArray(raw) ? raw : [];
        } catch {
            all = [];
        }
    }
    return Array.isArray(all) ? all.filter(Boolean) : [];
}

function getOnlyCustomerContacts() {
    if (isPortalOrderMode() && portalOrderContext.customer) {
        return [{ ...portalOrderContext.customer, category: 'Customer' }];
    }
    return getAllContactsForOrders().filter(c => c.category === 'Customer' && c.status !== 'Inactive');
}

function findCustomerContactForOrder(cardId = '', customerName = '') {
    if (isPortalOrderMode() && portalOrderContext.customer) {
        return { ...portalOrderContext.customer, category: 'Customer' };
    }
    const all = getAllContactsForOrders();
    if (all.length === 0) return null;
    const normId = String(cardId || '').trim().toLowerCase();
    const normName = String(customerName || '').trim().toLowerCase();

    if (normId) {
        const custById = all.find(c => c.category === 'Customer' && String(c.card_id || '').trim().toLowerCase() === normId);
        if (custById) return custById;
        const anyById = all.find(c => String(c.card_id || '').trim().toLowerCase() === normId);
        if (anyById) return anyById;
    }
    if (normName) {
        const custByName = all.find(c => c.category === 'Customer' && String(c.name || '').trim().toLowerCase() === normName);
        if (custByName) return custByName;
        const anyByName = all.find(c => String(c.name || '').trim().toLowerCase() === normName);
        if (anyByName) return anyByName;
    }
    return null;
}

async function syncContactsFromSupabaseForOrders() {
    const client = getOrdersSupabaseClient();
    if (!client) return;
    try {
        const PAGE_SIZE = 1000;
        const data = [];
        const seenKeys = new Set();
        let from = 0;
        while (true) {
            const { data: chunk, error } = await client
                .from('contacts')
                .select('*')
                .order('created_at', { ascending: false })
                .order('id', { ascending: true })
                .range(from, from + PAGE_SIZE - 1);
            if (error) return;
            if (!Array.isArray(chunk) || chunk.length === 0) break;
            chunk.forEach(row => {
                const key = row && (row.id !== undefined && row.id !== null ? `id:${row.id}` : `cid:${String(row.card_id || '').trim().toLowerCase()}`);
                if (key && seenKeys.has(key)) return;
                if (key) seenKeys.add(key);
                data.push(row);
            });
            if (chunk.length < PAGE_SIZE) break;
            from += PAGE_SIZE;
        }
        if (data.length === 0) return;

        // Preserve any local-only fields (like start_date) when merging cloud contacts
        let localExisting = [];
        try {
            const raw = JSON.parse(localStorage.getItem('gsworld_erp_contacts_v2') || '[]');
            if (Array.isArray(raw)) localExisting = raw;
        } catch (_) {}
        const localById = new Map();
        localExisting.forEach(c => {
            if (c && c.card_id) localById.set(String(c.card_id).trim().toLowerCase(), c);
        });
        const merged = data.map(c => {
            const loc = c && c.card_id ? localById.get(String(c.card_id).trim().toLowerCase()) : null;
            return (loc && loc.start_date && !c.start_date) ? { ...c, start_date: loc.start_date } : c;
        });

        safeLocalStorageSet('gsworld_erp_contacts_v2', JSON.stringify(merged));
        if (window.ERPState) {
            if (Array.isArray(window.ERPState.contacts)) window.ERPState.contacts = merged;
            if (window.ERPState.state && Array.isArray(window.ERPState.state.contacts)) window.ERPState.state.contacts = merged;
        }

        // If user is currently in Edit Order mode, refresh customer metadata/discounts in-place without losing edits
        if (activeOrdersTab === 'new-order' && editingOrderId && editingOrderData) {
            const matched = findCustomerContactForOrder(editingOrderData.customer_card_id, editingOrderData.customer_name);
            if (matched) {
                const prevShip = document.getElementById('ordShipTo')?.value;
                const prevOrderBy = document.getElementById('ordOrderBy')?.value;
                const prevDisc = document.getElementById('ordDiscountPercent')?.value;
                applySelectedCustomerToOrderForm(matched, editingOrderData);
                const shipEl = document.getElementById('ordShipTo');
                if (shipEl && prevShip) shipEl.value = prevShip;
                const orderByEl = document.getElementById('ordOrderBy');
                if (orderByEl && prevOrderBy) orderByEl.value = prevOrderBy;
                const discEl = document.getElementById('ordDiscountPercent');
                if (discEl && prevDisc !== undefined && prevDisc !== '') discEl.value = prevDisc;
                recalculateNewOrderForm('manual_disc');
            }
        }
    } catch (err) {
        console.warn('[OrdersModule] Cloud contacts sync fallback:', err);
    }
}

// ============================================================
// Data Access Helpers (Synced with ERPState & localStorage)
// ============================================================
function getOrdersList() {
    if (window.ERPState && typeof window.ERPState.getOrders === 'function') {
        const list = window.ERPState.getOrders();
        if (Array.isArray(list)) return list;
    }
    if (window.ERPState && Array.isArray(window.ERPState.orders)) {
        return window.ERPState.orders;
    }
    const raw = localStorage.getItem(STORAGE_KEY_ORDERS);
    if (!raw) {
        localStorage.setItem(STORAGE_KEY_ORDERS, JSON.stringify([]));
        return [];
    }
    try {
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

function safeLocalStorageSet(key, serialized) {
    try {
        localStorage.setItem(key, serialized);
        return true;
    } catch (_) {
        // Purge heavy duplicate inventory image caches and retry so Orders/Jobs ALWAYS persist
        [
            'gsworld_erp_inventory',
            'gsworld_erp_profiles_db_v1',
            'smart_factory_master_catalog_v1',
            'gsworld_erp_jobs_v2',
            'gsworld_jobs'
        ].forEach(bk => {
            try { localStorage.removeItem(bk); } catch (__) {}
        });
        try {
            localStorage.setItem(key, serialized);
            return true;
        } catch (err2) {
            console.error('[OrdersModule] localStorage quota exceeded even after cleanup for', key, err2);
            return false;
        }
    }
}

function saveOrdersList(list) {
    const serialized = JSON.stringify(list);
    safeLocalStorageSet(STORAGE_KEY_ORDERS, serialized);
    if (window.ERPState) {
        if (Array.isArray(window.ERPState.orders)) window.ERPState.orders = list;
        if (window.ERPState.state && Array.isArray(window.ERPState.state.orders)) window.ERPState.state.orders = list;
        if (typeof window.ERPState.saveOrders === 'function') {
            try { window.ERPState.saveOrders(list); } catch {}
        }
    }
}

function getJobsList() {
    if (window.ERPState && typeof window.ERPState.getJobs === 'function') {
        const list = window.ERPState.getJobs();
        if (Array.isArray(list)) return list;
    }
    if (window.ERPState && Array.isArray(window.ERPState.jobs)) {
        return window.ERPState.jobs;
    }
    const raw = localStorage.getItem(STORAGE_KEY_JOBS);
    if (!raw) {
        safeLocalStorageSet(STORAGE_KEY_JOBS, '[]');
        return [];
    }
    try {
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

function saveJobsList(list) {
    const serialized = JSON.stringify(list);
    safeLocalStorageSet(STORAGE_KEY_JOBS, serialized);
    try { localStorage.setItem('gsworld_erp_jobs', serialized); } catch (_) {}
    if (window.ERPState) {
        if (Array.isArray(window.ERPState.jobs)) window.ERPState.jobs = list;
        if (window.ERPState.state && Array.isArray(window.ERPState.state.jobs)) window.ERPState.state.jobs = list;
        if (typeof window.ERPState.saveJobs === 'function') {
            try { window.ERPState.saveJobs(list); } catch {}
        }
    }
}

function calculateBomRequirements(order) {
    if (window.ERPState && typeof window.ERPState.calculateBomRequirements === 'function') {
        const erpReqs = window.ERPState.calculateBomRequirements(order);
        if (Array.isArray(erpReqs) && erpReqs.length > 0) {
            return erpReqs.map(r => ({
                sku: r.sku,
                name: r.name,
                category: r.category || 'Factory Part',
                qty_required: r.required_qty ?? r.qty_required ?? 1,
                unit: r.unit || 'EA'
            }));
        }
    }
    const prod = order.product_code || 'FAA';
    const qty = Math.max(1, parseInt(order.qty, 10) || 1);
    const widthM = Math.max(1, (parseFloat(order.width_mm) || 3000) / 1000);
    const dropM = Math.max(1, (parseFloat(order.drop_mm) || 2500) / 1000);
    const areaSqm = Number((widthM * dropM).toFixed(2));

    const items = [];
    if (prod === 'Louvre') {
        const bladeCount = Math.ceil(((parseFloat(order.drop_mm) || 3000) / 185)) * qty;
        items.push({
            sku: 'EXT-LOUV-200',
            name: 'Louvre 200mm Aero Blade Profile',
            category: 'Extrusions / Aluminium Profiles',
            qty_required: bladeCount,
            unit: 'm'
        });
    } else {
        items.push({
            sku: 'EXT-CAS-135',
            name: `${prod} Heavy-Duty Cassette & Front Bar Extrusion`,
            category: 'Extrusions / Aluminium Profiles',
            qty_required: Number((widthM * 2 * qty).toFixed(1)),
            unit: 'm'
        });
    }

    const isManual = String(order.motor_type || '').toLowerCase().includes('manual');
    if (!isManual) {
        const isSomfy = String(order.motor_type || '').toLowerCase().includes('somfy');
        items.push({
            sku: isSomfy ? 'MOT-SOM-50RTS' : 'MOT-ALP-50WS',
            name: order.motor_type || 'Somfy Altus 50 RTS + Remote',
            category: 'Motors & Electronics',
            qty_required: qty,
            unit: 'ea'
        });
    }

    if (prod !== 'Louvre') {
        items.push({
            sku: prod === 'TruScreen' ? 'FAB-ZIP-95' : 'FAB-ACR-DICKSON',
            name: order.fabric_spec || 'Outdoor Acrylic / ZipScreen Mesh Roll',
            category: 'Fabrics & Mesh',
            qty_required: Number((areaSqm * qty).toFixed(1)),
            unit: 'sqm'
        });
    }

    items.push({
        sku: 'HDW-BRK-SS316',
        name: '316 Marine Grade Stainless Mounting Bracket Kit',
        category: 'Hardware & Brackets',
        qty_required: qty * 2,
        unit: 'set'
    });

    items.push({
        sku: 'PWD-DLX-MON',
        name: `Powder Coat Material (${order.frame_color || 'Dulux Monument'})`,
        category: 'Powder Coat & Consumables',
        qty_required: Number((qty * 1.5).toFixed(1)),
        unit: 'kg'
    });

    return items;
}

function performBomInventoryDeduction(job, order) {
    const bomRequirements = calculateBomRequirements(order);

    if (window.InventoryModule && typeof window.InventoryModule.deductPartsForJob === 'function') {
        try {
            const res = window.InventoryModule.deductPartsForJob(job, bomRequirements);
            if (res && Array.isArray(res)) return res;
        } catch (err) {
            console.warn('InventoryModule.deductPartsForJob fallback:', err);
        }
    }

    if (window.ERPState && typeof window.ERPState.deductBomForJob === 'function') {
        try {
            window.ERPState.deductBomForJob(job, bomRequirements);
        } catch (err) {
            console.warn('ERPState.deductBomForJob fallback:', err);
        }
    }

    let invList = [];
    try {
        invList = JSON.parse(localStorage.getItem(STORAGE_KEY_INVENTORY) || '[]');
    } catch {
        invList = [];
    }

    let txList = [];
    try {
        txList = JSON.parse(localStorage.getItem(STORAGE_KEY_INV_TX) || '[]');
    } catch {
        txList = [];
    }

    const activeUser = (window.ERPApp && window.ERPApp.getActiveEmployee)
        ? window.ERPApp.getActiveEmployee().login_id
        : 'jun';

    const results = bomRequirements.map(req => {
        let matchedItem = invList.find(it => it.sku === req.sku)
            || invList.find(it => (it.category || '').toLowerCase().includes(req.category.split(' ')[0].toLowerCase()));

        let beforeQty = matchedItem ? (parseFloat(matchedItem.stock_qty) || 0) : 25;
        let afterQty = Math.max(0, Number((beforeQty - req.qty_required).toFixed(2)));

        if (matchedItem) {
            matchedItem.stock_qty = afterQty;
        }

        const txEntry = {
            id: 'tx-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
            sku: matchedItem ? matchedItem.sku : req.sku,
            part_name: matchedItem ? matchedItem.name : req.name,
            tx_type: 'JOB_DEDUCT',
            qty_change: -req.qty_required,
            after_qty: afterQty,
            unit: req.unit,
            ref_job_no: job.job_no,
            ref_order_no: order.order_no,
            performed_by: activeUser,
            notes: `Auto BOM Deduction for ${order.product_code} (${order.width_mm}x${order.drop_mm}mm)`,
            created_at: new Date().toISOString()
        };
        txList.unshift(txEntry);

        return {
            ...req,
            sku: matchedItem ? matchedItem.sku : req.sku,
            before_qty: beforeQty,
            after_qty: afterQty,
            status: 'Deducted'
        };
    });

    if (invList.length > 0) {
        localStorage.setItem(STORAGE_KEY_INVENTORY, JSON.stringify(invList));
        if (window.ERPState && Array.isArray(window.ERPState.inventory)) {
            window.ERPState.inventory = invList;
        }
    }
    localStorage.setItem(STORAGE_KEY_INV_TX, JSON.stringify(txList));
    if (window.ERPState && Array.isArray(window.ERPState.inventoryTransactions)) {
        window.ERPState.inventoryTransactions = txList;
    }

    return results;
}

// ============================================================
// Render Orders Module (#view-orders)
// ============================================================
function renderOrdersModule() {
    const container = document.getElementById('view-orders');
    if (!container) return;

    if (isPortalOrderMode()) {
        activeOrdersTab = 'new-order';
        calcSpecState.isAddNewOpened = true;
        if (!calcSpecState.orderKind) {
            calcSpecState.orderKind = 'full_set';
        }
        const portalCustomers = portalOrderContext.customer ? [{ ...portalOrderContext.customer, category: 'Customer' }] : [];
        container.innerHTML = `<div id="ordersTabContent">${renderNewOrderTabHtml(portalCustomers)}</div>`;
        bindOrdersEvents();
        renderCalcSpecControls();
        renderCalcBracketsBox();
        if (calcSpecState.orderKind === 'others') {
            renderOthersUpgradePickerSection();
        } else if (calcSpecState.orderKind === 'parts') {
            renderPartsPickerSection();
        }
        if (portalOrderContext.customer) {
            applySelectedCustomerToOrderForm({ ...portalOrderContext.customer, category: 'Customer' }, editingOrderData);
            if (editingOrderData) {
                const shipEl = document.getElementById('ordShipTo');
                if (shipEl && editingOrderData.ship_to) shipEl.value = editingOrderData.ship_to;
                const orderByEl = document.getElementById('ordOrderBy');
                if (orderByEl && editingOrderData.order_by) orderByEl.value = editingOrderData.order_by;
                const poEl = document.getElementById('ordPoRef');
                if (poEl && editingOrderData.po_reference !== undefined) poEl.value = editingOrderData.po_reference || '';
            }
        } else {
            recalculateNewOrderForm();
        }
        if (window.lucide) lucide.createIcons();
        return;
    }

    const orders = getOrdersList();
    const pendingPortalOrders = orders.filter(o => o.source === 'Portal' && o.portal_status === 'Pending Approval');
    const customers = getOnlyCustomerContacts();

    if (!currentDraftSalesNo || getAllExistingSalesNumbers().has(currentDraftSalesNo)) {
        currentDraftSalesNo = computeNextSalesNumber(false);
        allocateSalesNumberFromCloudOrLocal(false).then(cloudNo => {
            if (cloudNo && cloudNo !== currentDraftSalesNo) {
                currentDraftSalesNo = cloudNo;
                const salesNoInput = document.getElementById('ordSalesNo');
                if (salesNoInput) salesNoInput.value = currentDraftSalesNo;
            }
        });
    }

    const navBadgeOrders = document.getElementById('navBadgeOrders');
    if (navBadgeOrders) {
        navBadgeOrders.textContent = pendingPortalOrders.length > 0
            ? `${orders.length} (${pendingPortalOrders.length} New)`
            : String(orders.length);
    }

    const navBadgeSalesRes = document.getElementById('navBadgeSalesResister');
    if (navBadgeSalesRes) {
        navBadgeSalesRes.textContent = String(orders.length);
    }

    const navBadgePortalOrd = document.getElementById('navBadgePortalOrders');
    if (navBadgePortalOrd) {
        navBadgePortalOrd.textContent = String(pendingPortalOrders.length);
        navBadgePortalOrd.className = pendingPortalOrders.length > 0 ? 'nav-badge badge-alert' : 'nav-badge';
    }

    document.querySelectorAll('#navSubmenuOrders .nav-subitem[data-orders-tab]').forEach(subEl => {
        if (subEl.dataset.ordersTab === activeOrdersTab) {
            subEl.classList.add('active');
        } else {
            subEl.classList.remove('active');
        }
    });

    const activeSubTitle = activeOrdersTab === 'order-list'
        ? tOrders(`Orders — Sales Resister (${orders.length})`, `Orders — Sales Resister (${orders.length})`)
        : (activeOrdersTab === 'portal-orders'
            ? tOrders(`Orders — Portal Orders (${pendingPortalOrders.length})`, `Orders — Portal Orders (${pendingPortalOrders.length})`)
            : tOrders('Orders — New Order', 'Orders — New Order (신규 오더)'));

    container.innerHTML = `
        <header class="top-header">
            <div class="header-left">
                <h2>${activeSubTitle}</h2>
            </div>
            ${activeOrdersTab === 'new-order' ? '' : `
            <div class="header-actions">
                <button type="button" class="btn btn-primary" id="btnSwitchToNewOrder">
                    <i data-lucide="plus"></i>
                    <span>${tOrders('+ New Order', '+ 신규 오더 작성')}</span>
                </button>
            </div>
            `}
        </header>

        ${lastSavedOrderBanner ? `
            <div id="ordersSavedNotificationBanner" style="background:#ecfdf5; border:1.5px solid #10b981; color:#065f46; border-radius:8px; padding:12px 16px; margin-bottom:16px; display:flex; align-items:center; justify-content:space-between; gap:12px; box-shadow:0 2px 8px rgba(16,185,129,0.15);">
                <div style="font-size:13.5px; font-weight:700;">
                    ✅ ${tOrders(
                        `Saved! [${lastSavedOrderBanner.doc_type}] Sales# ${lastSavedOrderBanner.sales_no} for ${lastSavedOrderBanner.customer_name} ($${Number(lastSavedOrderBanner.total_amount || 0).toLocaleString('en-AU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} AUD, ${lastSavedOrderBanner.item_count} item(s)) is recorded in Sales Resister & synced to Supabase DB.`,
                        `저장 완료! [${lastSavedOrderBanner.doc_type}] Sales# ${lastSavedOrderBanner.sales_no} (${lastSavedOrderBanner.customer_name} · $${Number(lastSavedOrderBanner.total_amount || 0).toLocaleString('en-AU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} AUD · ${lastSavedOrderBanner.item_count}개 제품) 오더가 [Sales Resister] 및 Supabase DB에 저장되었습니다.`
                    )}
                </div>
                <button type="button" class="btn-mini" id="btnDismissOrderSavedBanner" style="background:#fff; color:#047857; border-color:#6ee7b7; font-weight:700;">${tOrders('Dismiss', '닫기')}</button>
            </div>
        ` : ''}

        <div id="ordersTabContent">
            ${activeOrdersTab === 'new-order' ? renderNewOrderTabHtml(customers) : ''}
            ${activeOrdersTab === 'order-list' ? renderOrderListTabHtml(orders) : ''}
            ${activeOrdersTab === 'portal-orders' ? renderPortalOrdersTabHtml(orders) : ''}
        </div>

        <!-- Customer Finder Modal (Opened by [Find] button) -->
        <div class="modal-backdrop hidden" id="customerFinderModal">
            <div class="modal modal-xl" style="max-width: 860px;">
                <div class="modal-header">
                    <div class="modal-title-wrap">
                        <h3>${tOrders('FIND CUSTOMER (Contacts — Customer Only)', '고객사 검색 및 선택 (Contacts — Customer 전용)')}</h3>
                    </div>
                    <button type="button" class="btn-close" id="btnCloseCustomerFinder"><i data-lucide="x"></i></button>
                </div>
                <div class="modal-body" style="padding:16px 20px;">
                    <div class="toolbar" style="margin-bottom:12px;">
                        <div class="search-box">
                            <i data-lucide="search"></i>
                            <input type="text" id="customerFinderSearchInput" placeholder="${tOrders('Search Customer by Name, Card ID (CF...), Contact Person, Phone, Suburb...', '고객명, Card ID (CF...), 담당자, 전화번호, 주소 검색...')}">
                        </div>
                    </div>
                    <div class="table-container" style="max-height:380px; overflow-y:auto;">
                        <table class="erp-table">
                            <thead>
                                <tr>
                                    <th>Card ID (CFNO)</th>
                                    <th>Customer Name</th>
                                    <th>Address Type</th>
                                    <th>Address</th>
                                    <th>Contact Person</th>
                                    <th>Phone</th>
                                    <th class="text-right">Credit Limit</th>
                                    <th class="text-right">Balance</th>
                                    <th class="text-right">Select</th>
                                </tr>
                            </thead>
                            <tbody id="customerFinderTableBody">
                                <!-- Populated dynamically -->
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>
    `;

    bindOrdersEvents();
    if (activeOrdersTab === 'new-order') {
        renderCalcSpecControls();
        renderCalcBracketsBox();
        if (calcSpecState.isAddNewOpened && calcSpecState.orderKind === 'others') {
            renderOthersUpgradePickerSection();
        } else if (calcSpecState.isAddNewOpened && calcSpecState.orderKind === 'parts') {
            renderPartsPickerSection();
        }
        if (editingOrderId && editingOrderData) {
            const matchedEditCust = findCustomerContactForOrder(
                editingOrderData.customer_card_id,
                editingOrderData.customer_name
            );
            if (matchedEditCust) {
                applySelectedCustomerToOrderForm(matchedEditCust, editingOrderData);
            } else {
                // Fallback: preserve saved order customer details even if not yet in local Contacts
                const custHidden = document.getElementById('ordCustomerSelect');
                const custSearch = document.getElementById('ordCustomerSearchInput');
                const cfnoInput = document.getElementById('ordCfno');
                const addrTypeInput = document.getElementById('ordAddressType');
                const emailLink = document.getElementById('ordCustomerEmailLink');
                const hintEl = document.getElementById('ordSelectedCustomerHint');
                if (custHidden) custHidden.value = editingOrderData.customer_card_id || '';
                if (custSearch) custSearch.value = editingOrderData.customer_name || '';
                if (cfnoInput) cfnoInput.value = editingOrderData.customer_card_id || '';
                if (addrTypeInput) addrTypeInput.value = editingOrderData.address_type || 'Office';
                if (emailLink && editingOrderData.customer_email) {
                    emailLink.textContent = editingOrderData.customer_email;
                    emailLink.href = `mailto:${editingOrderData.customer_email}`;
                }
                if (hintEl && (editingOrderData.customer_name || editingOrderData.customer_card_id)) {
                    hintEl.innerHTML = `<span style="color:#059669; font-weight:700;">✓ ${escapeOrdersHtml(editingOrderData.customer_name || '')}${editingOrderData.customer_card_id ? ` (${escapeOrdersHtml(editingOrderData.customer_card_id)})` : ''}</span>`;
                }
            }
            const shipEl = document.getElementById('ordShipTo');
            if (shipEl && editingOrderData.ship_to) shipEl.value = editingOrderData.ship_to;
            const orderByEl = document.getElementById('ordOrderBy');
            if (orderByEl && editingOrderData.order_by) orderByEl.value = editingOrderData.order_by;
            const discEl = document.getElementById('ordDiscountPercent');
            if (discEl && editingOrderData.discount_percent !== undefined) {
                discEl.value = editingOrderData.discount_percent;
            }
            recalculateNewOrderForm('manual_disc');
        } else {
            const pendingCardId = sessionStorage.getItem('gsworld_preselect_customer_card_id');
            if (pendingCardId) {
                sessionStorage.removeItem('gsworld_preselect_customer_card_id');
                preselectedCustomerCardId = pendingCardId;
            }
            if (preselectedCustomerCardId) {
                const matched = customers.find(c => c.card_id === preselectedCustomerCardId);
                if (matched) applySelectedCustomerToOrderForm(matched);
            }
            recalculateNewOrderForm();
        }
        updateDocTypeSelectAndWorkDirButtonUI();
    }
    if (window.lucide) lucide.createIcons();
}

// ============================================================
// System Price Calculator Integration State (from SYSTEM PRICE CALCULATOR)
// ============================================================
const ORDER_KIND_OPTIONS = [
    { key: 'full_set', label_en: 'Awning Full Set', label_ko: 'Awning Full Set (1. 완제품)' },
    { key: 'kit_only', label_en: 'Folding Arm Awning Kit Only', label_ko: 'Folding Arm Awning Kit Only (2. 키트제품)' },
    { key: 're_service', label_en: 'Awning Re-Service', label_ko: 'Awning Re-Service (3. 제품 서비스 관련)' },
    { key: 'skin_only', label_en: 'Awning Skin Only', label_ko: 'Awning Skin Only (4. 제품 원단만)' },
    { key: 'parts', label_en: 'Parts', label_ko: 'Parts (5. 파트)' },
    { key: 'others', label_en: 'Others', label_ko: 'Others (6. 그외)' }
];

const FULL_SET_CATEGORIES = [
    { key: 'FAA', label: 'FAA' },
    { key: 'OZTECH', label: 'OZTECH' },
    { key: 'LOUVRE', label: 'LOUVRE' },
    { key: 'DROP A', label: 'DROP AWNING' },
    { key: 'WINDOW AWNINGS', label: 'WINDOW AWNINGS' },
    { key: 'SKIN ONLY', label: 'SKIN ONLY' }
];

function getDynamicFullSetCategories() {
    const db = getCalcDb();
    if (window.ERPPriceDB && typeof window.ERPPriceDB.getOrderedCategoryEntries === 'function') {
        const entries = window.ERPPriceDB.getOrderedCategoryEntries(db);
        if (entries.length > 0) {
            return entries.map(e => ({
                key: e.key,
                label: String(e.short || e.label || e.key).toUpperCase()
            }));
        }
    }
    return FULL_SET_CATEGORIES;
}

const LOUVRE_FLEX_MODULES = [
    { key: 'single', label: 'SINGLE MODULE', minW: 500, maxW: 3500, defaultW: 3000 },
    { key: 'double', label: 'DOUBLE MODULE', minW: 3501, maxW: 6000, defaultW: 4500 },
    { key: 'triple', label: 'TRIPLE MODULE', minW: 6001, maxW: 8000, defaultW: 6500 }
];

function getLouvreFlexModuleByWidth(widthMm) {
    const w = Number(widthMm) || 3500;
    if (w <= 3500) return LOUVRE_FLEX_MODULES[0];
    if (w <= 6000) return LOUVRE_FLEX_MODULES[1];
    return LOUVRE_FLEX_MODULES[2];
}

// Helper: OZTECH Module Count & Even/Uneven Width Split Helpers
function normalizeOztechModuleKey(modStr) {
    const clean = String(modStr || '').trim().toLowerCase();
    if (clean === 'triple' || clean === '3' || clean.includes('triple') || clean.includes('3bay') || clean.includes('3-bay') || clean.includes('3 module')) return 'triple';
    if (clean === 'double' || clean === '2' || clean.includes('double') || clean.includes('2bay') || clean.includes('2-bay') || clean.includes('2 module')) return 'double';
    return 'single';
}

function getOztechModuleCount(modStr) {
    const key = normalizeOztechModuleKey(modStr);
    if (key === 'triple') return 3;
    if (key === 'double') return 2;
    return 1;
}

function buildEvenOztechModuleWidths(totalWidthMm, modCount) {
    const cnt = Math.max(1, parseInt(modCount, 10) || 1);
    const total = Math.max(0, Math.round(Number(totalWidthMm) || 0));
    if (cnt === 1) return [total];
    const base = Math.floor(total / cnt);
    const rem = total - base * cnt;
    const arr = [];
    for (let i = 0; i < cnt; i++) {
        arr.push(base + (i < rem ? 1 : 0));
    }
    return arr;
}

function getOztechRafterSystemWidth(s, readFromDom = true) {
    const totalW = Math.max(0, Math.round(Number(s.widthMm) || 0));
    let ohL = 0;
    let ohR = 0;
    if (s.category === 'OZTECH' && s.oztechOverhang) {
        const domL = readFromDom ? document.getElementById('ordOzOverhangLeftMm') : null;
        const domR = readFromDom ? document.getElementById('ordOzOverhangRightMm') : null;
        ohL = Math.max(0, parseInt(domL ? domL.value : s.oztechOverhangLeftMm, 10) || 0);
        ohR = Math.max(0, parseInt(domR ? domR.value : s.oztechOverhangRightMm, 10) || 0);
    }
    const rafterWidth = Math.max(0, totalW - ohL - ohR);
    return { totalW, ohL, ohR, rafterWidth };
}

function getActiveOztechModuleWidths(s, readFromDom = true) {
    const modCount = getOztechModuleCount(s.oztechModule);
    const { rafterWidth } = getOztechRafterSystemWidth(s, readFromDom);
    if (modCount < 2) return [rafterWidth];
    if (s.oztechModuleSizeMode !== 'UNEVEN') {
        return buildEvenOztechModuleWidths(rafterWidth, modCount);
    }
    const vals = [];
    for (let i = 0; i < modCount; i++) {
        const domEl = readFromDom ? document.getElementById(`ordOzModWidth${i + 1}`) : null;
        if (domEl) {
            const parsed = parseInt(domEl.value, 10);
            vals.push(isNaN(parsed) ? 0 : Math.max(0, parsed));
        } else {
            const stVal = Array.isArray(s.oztechModuleWidths) ? parseInt(s.oztechModuleWidths[i], 10) : NaN;
            vals.push(isNaN(stVal) ? 0 : Math.max(0, stVal));
        }
    }
    return vals;
}

function updateOztechModuleSizeLiveUi() {
    const s = calcSpecState;
    if (s.category !== 'OZTECH') return;
    const modCount = getOztechModuleCount(s.oztechModule);
    if (modCount < 2) return;
    const { totalW, ohL, ohR, rafterWidth } = getOztechRafterSystemWidth(s, true);
    const hasOh = (ohL > 0 || ohR > 0);
    const targetDescEn = hasOh
        ? `Rafter Width: ${rafterWidth.toLocaleString()} mm (${totalW.toLocaleString()} − O.H L:${ohL} / R:${ohR})`
        : `Total Width: ${rafterWidth.toLocaleString()} mm`;
    const targetDescKo = hasOh
        ? `라프터 너비: ${rafterWidth.toLocaleString()} mm (${totalW.toLocaleString()} − O.H 좌:${ohL} / 우:${ohR})`
        : `총 너비: ${rafterWidth.toLocaleString()} mm`;

    const targetLblEl = document.getElementById('ordOzModuleTargetLabel');
    if (targetLblEl) {
        targetLblEl.textContent = tOrders(targetDescEn, targetDescKo);
    }

    const evenPreviewEl = document.getElementById('ordOzEvenPreviewText');
    if (evenPreviewEl) {
        const evenArr = buildEvenOztechModuleWidths(rafterWidth, modCount);
        evenPreviewEl.textContent = `${evenArr.map(v => v.toLocaleString()).join(' + ')} mm = ${rafterWidth.toLocaleString()} mm${hasOh ? ` (O.H L:${ohL}/R:${ohR})` : ''}`;
    }

    const statusEl = document.getElementById('ordOzModuleSumStatus');
    if (statusEl && s.oztechModuleSizeMode === 'UNEVEN') {
        const widths = getActiveOztechModuleWidths(s, true);
        const sumW = widths.reduce((acc, v) => acc + v, 0);
        const hasZero = widths.some(v => v <= 0);
        const diff = sumW - rafterWidth;
        const isMatch = !hasZero && diff === 0 && rafterWidth > 0;

        for (let i = 0; i < modCount; i++) {
            const inpEl = document.getElementById(`ordOzModWidth${i + 1}`);
            if (!inpEl) continue;
            const val = widths[i] || 0;
            if (isMatch) {
                inpEl.style.borderColor = '#10b981';
                inpEl.style.background = '#f0fdf4';
            } else if (val <= 0 || diff !== 0) {
                inpEl.style.borderColor = '#ef4444';
                inpEl.style.background = '#fef2f2';
            } else {
                inpEl.style.borderColor = '#60a5fa';
                inpEl.style.background = '#eff6ff';
            }
            inpEl.style.boxShadow = '';
        }

        if (isMatch) {
            statusEl.innerHTML = `
                <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap; padding:6px 10px; border-radius:6px; background:#ecfdf5; border:1px solid #a7f3d0; color:#047857; font-size:12px; font-weight:700;">
                    <span>✓ ${tOrders(`Module Sum: ${sumW.toLocaleString()} mm = ${targetDescEn} (Matched)`, `모듈 합계: ${sumW.toLocaleString()} mm = ${targetDescKo} (일치)`)}</span>
                </div>
            `;
        } else {
            const diffStr = diff > 0 ? `+${diff.toLocaleString()} mm` : `${diff.toLocaleString()} mm`;
            const msg = hasZero
                ? tOrders(
                    `Every module width must be greater than 0 mm. (Sum: ${sumW.toLocaleString()} mm / ${targetDescEn})`,
                    `각 모듈 너비는 0mm보다 커야 합니다. (현재 합계: ${sumW.toLocaleString()} mm / ${targetDescKo})`
                )
                : tOrders(
                    `Module Sum (${sumW.toLocaleString()} mm) ≠ ${targetDescEn} · Diff: ${diffStr}`,
                    `모듈 합계(${sumW.toLocaleString()} mm)가 ${targetDescKo}와 일치하지 않습니다 · 차이: ${diffStr}`
                );
            statusEl.innerHTML = `
                <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap; padding:6px 10px; border-radius:6px; background:#fef2f2; border:1px solid #fecaca; color:#dc2626; font-size:12px; font-weight:700;">
                    <span>⚠️ ${msg}</span>
                    <div style="display:inline-flex; align-items:center; gap:6px;">
                        <button type="button" id="btnOzModAutoBalance" style="padding:3px 9px; border-radius:5px; border:1px solid #f87171; background:#ffffff; color:#b91c1c; font-size:11px; font-weight:800; cursor:pointer; white-space:nowrap;">
                            ${tOrders(`Auto-fill Module ${modCount}`, `모듈 ${modCount} 자동 맞춤`)}
                        </button>
                        <button type="button" id="btnOzModResetEven" style="padding:3px 9px; border-radius:5px; border:1px solid #cbd5e1; background:#ffffff; color:#334155; font-size:11px; font-weight:700; cursor:pointer; white-space:nowrap;">
                            ${tOrders('Reset Even', '균등 맞춤')}
                        </button>
                    </div>
                </div>
            `;
            const autoBtn = document.getElementById('btnOzModAutoBalance');
            if (autoBtn) {
                autoBtn.addEventListener('click', () => {
                    const cur = getActiveOztechModuleWidths(s, true);
                    const sumPrev = cur.slice(0, modCount - 1).reduce((a, b) => a + b, 0);
                    const lastVal = Math.max(0, rafterWidth - sumPrev);
                    cur[modCount - 1] = lastVal;
                    s.oztechModuleWidths = cur;
                    const lastInp = document.getElementById(`ordOzModWidth${modCount}`);
                    if (lastInp) lastInp.value = String(lastVal);
                    updateOztechModuleSizeLiveUi();
                    recalculateNewOrderForm('spec');
                });
            }
            const resetEvenBtn = document.getElementById('btnOzModResetEven');
            if (resetEvenBtn) {
                resetEvenBtn.addEventListener('click', () => {
                    const evenArr = buildEvenOztechModuleWidths(rafterWidth, modCount);
                    s.oztechModuleWidths = [...evenArr];
                    evenArr.forEach((v, idx) => {
                        const inp = document.getElementById(`ordOzModWidth${idx + 1}`);
                        if (inp) inp.value = String(v);
                    });
                    updateOztechModuleSizeLiveUi();
                    recalculateNewOrderForm('spec');
                });
            }
        }
    }
}

function validateOztechModuleWidths() {
    if (calcSpecState.orderKind === 'others' || calcSpecState.orderKind === 'parts') return true;
    if (calcSpecState.category !== 'OZTECH') return true;
    const modCount = getOztechModuleCount(calcSpecState.oztechModule);
    if (modCount < 2 || calcSpecState.oztechModuleSizeMode !== 'UNEVEN') return true;

    const domWidthEl = document.getElementById('ordWidthMm');
    if (domWidthEl && String(domWidthEl.value).trim() !== '') {
        const parsedW = parseInt(domWidthEl.value, 10);
        if (!isNaN(parsedW) && parsedW > 0) calcSpecState.widthMm = parsedW;
    }

    const { totalW, ohL, ohR, rafterWidth } = getOztechRafterSystemWidth(calcSpecState, true);
    const hasOh = (ohL > 0 || ohR > 0);
    const widths = getActiveOztechModuleWidths(calcSpecState, true);
    const sumW = widths.reduce((acc, v) => acc + v, 0);
    const firstZeroIdx = widths.findIndex(v => v <= 0);
    const diff = sumW - rafterWidth;

    if (firstZeroIdx !== -1 || diff !== 0 || rafterWidth <= 0) {
        updateOztechModuleSizeLiveUi();
        const targetEn = hasOh
            ? `Rafter Width (${rafterWidth.toLocaleString()} mm = ${totalW.toLocaleString()} − O.H L:${ohL}/R:${ohR})`
            : `Total Width (${rafterWidth.toLocaleString()} mm)`;
        const targetKo = hasOh
            ? `라프터 너비(${rafterWidth.toLocaleString()} mm = ${totalW.toLocaleString()} − O.H 좌:${ohL}/우:${ohR})`
            : `총 너비(${rafterWidth.toLocaleString()} mm)`;
        const diffStr = diff > 0 ? `+${diff.toLocaleString()} mm` : `${diff.toLocaleString()} mm`;
        const msg = firstZeroIdx !== -1
            ? tOrders(
                `UNEVEN Module Size: Please enter a valid width (> 0 mm) for all ${modCount} modules.\nCurrent Sum: ${sumW.toLocaleString()} mm / Required ${targetEn}`,
                `UNEVEN 모듈 사이즈: ${modCount}개 모듈의 너비(0mm 초과)를 모두 입력해주세요.\n현재 합계: ${sumW.toLocaleString()} mm / 기준 ${targetKo}`
            )
            : tOrders(
                `UNEVEN Module Widths (${widths.map(v => v.toLocaleString()).join(' + ')} = ${sumW.toLocaleString()} mm) must equal ${targetEn}.\nDifference: ${diffStr}`,
                `UNEVEN 각 모듈 너비의 합(${widths.map(v => v.toLocaleString()).join(' + ')} = ${sumW.toLocaleString()} mm)이 ${targetKo}와 일치해야 합니다.\n차이: ${diffStr}`
            );
        alert(msg);
        const boxEl = document.getElementById('ordOzModuleSizeBox');
        if (boxEl) {
            boxEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
        const focusIdx = firstZeroIdx !== -1 ? firstZeroIdx : (modCount - 1);
        const focusInp = document.getElementById(`ordOzModWidth${focusIdx + 1}`);
        if (focusInp) {
            focusInp.style.borderColor = '#ef4444';
            focusInp.style.boxShadow = '0 0 0 3px rgba(239,68,68,0.22)';
            focusInp.focus();
            focusInp.select();
        }
        return false;
    }
    return true;
}

function showOrderValidationErrorModal({ title, message, missingItems = [], focusElId = '' } = {}) {
    let modal = document.getElementById('ordValidationErrorModal');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'ordValidationErrorModal';
        modal.className = 'modal-backdrop hidden';
        modal.style.zIndex = '2200';
        modal.innerHTML = `
            <div class="modal" style="max-width:440px; width:92vw; border-top:4px solid #dc2626;">
                <div class="modal-header" style="background:rgba(220,38,38,0.07); border-bottom:1px solid rgba(220,38,38,0.2);">
                    <h3 id="ordValErrTitle" style="color:#dc2626; display:flex; align-items:center; gap:8px; margin:0; font-size:16px; font-weight:800;">
                        <span>⚠️ Required Input Error</span>
                    </h3>
                    <button type="button" class="btn-close" id="btnCloseOrdValErrModal">&times;</button>
                </div>
                <div class="modal-body" style="padding:18px 20px; display:flex; flex-direction:column; gap:12px;">
                    <div id="ordValErrMsg" style="font-size:13.5px; font-weight:700; color:var(--text, #0f172a); line-height:1.5;"></div>
                    <ul id="ordValErrList" style="margin:0; padding:10px 14px 10px 28px; border-radius:8px; background:rgba(239,68,68,0.08); border:1px solid rgba(239,68,68,0.28); color:#b91c1c; font-size:13px; font-weight:800; display:flex; flex-direction:column; gap:5px;"></ul>
                </div>
                <div class="modal-footer" style="padding:12px 20px; display:flex; justify-content:flex-end;">
                    <button type="button" class="btn btn-primary" id="btnOkOrdValErrModal" style="background:#dc2626; border-color:#dc2626; min-width:96px; font-weight:800;">OK</button>
                </div>
            </div>
        `;
        document.body.appendChild(modal);
    }

    const titleEl = modal.querySelector('#ordValErrTitle');
    const msgEl = modal.querySelector('#ordValErrMsg');
    const listEl = modal.querySelector('#ordValErrList');
    const okBtn = modal.querySelector('#btnOkOrdValErrModal');
    const closeBtn = modal.querySelector('#btnCloseOrdValErrModal');

    if (titleEl) titleEl.innerHTML = `<span>⚠️ ${escapeOrdersHtml(title || tOrders('Required Input Missing', '필수 입력 항목 누락'))}</span>`;
    if (msgEl) msgEl.textContent = message || tOrders('Please fill in all required dimensions before continuing.', '필수 치수 항목을 입력한 뒤 진행해 주세요.');
    if (listEl) {
        if (Array.isArray(missingItems) && missingItems.length > 0) {
            listEl.style.display = 'flex';
            listEl.innerHTML = missingItems.map(item => `<li>${escapeOrdersHtml(item)}</li>`).join('');
        } else {
            listEl.style.display = 'none';
            listEl.innerHTML = '';
        }
    }
    if (okBtn) okBtn.textContent = tOrders('OK', '확인');

    const closeModal = () => {
        modal.classList.add('hidden');
        document.removeEventListener('keydown', onEsc);
        if (focusElId) {
            const targetEl = document.getElementById(focusElId);
            if (targetEl) {
                targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
                setTimeout(() => {
                    targetEl.focus();
                    if (typeof targetEl.select === 'function') targetEl.select();
                }, 80);
            }
        }
    };
    const onEsc = (e) => {
        if (e.key === 'Escape') closeModal();
    };

    if (okBtn) okBtn.onclick = closeModal;
    if (closeBtn) closeBtn.onclick = closeModal;
    modal.onclick = (e) => { if (e.target === modal) closeModal(); };
    document.addEventListener('keydown', onEsc);

    modal.classList.remove('hidden');
    if (okBtn) setTimeout(() => okBtn.focus(), 40);
}

function formatDimInputVal(v) {
    if (v === '' || v === null || v === undefined) return '';
    const n = Number(v);
    return (!isNaN(n) && n > 0) ? String(n) : '';
}

function validateRequiredDimensionsWithModal() {
    if (calcSpecState.orderKind === 'others' || calcSpecState.orderKind === 'parts') return true;
    const widthEl = document.getElementById('ordWidthMm');
    const dropEl = document.getElementById('ordDropMm');
    const rawW = widthEl ? String(widthEl.value || '').trim() : String(calcSpecState.widthMm ?? '').trim();
    const rawD = dropEl ? String(dropEl.value || '').trim() : String(calcSpecState.dropMm ?? '').trim();
    const parsedW = rawW === '' ? NaN : parseFloat(rawW);
    const parsedD = rawD === '' ? NaN : parseFloat(rawD);

    const missingWidth = !rawW || isNaN(parsedW) || parsedW <= 0;
    const missingDrop = !rawD || isNaN(parsedD) || parsedD <= 0;

    if (widthEl) {
        widthEl.style.borderColor = missingWidth ? '#ef4444' : '#cbd5e1';
        widthEl.style.boxShadow = missingWidth ? '0 0 0 3px rgba(239,68,68,0.2)' : '';
    }
    if (dropEl) {
        dropEl.style.borderColor = missingDrop ? '#ef4444' : '#cbd5e1';
        dropEl.style.boxShadow = missingDrop ? '0 0 0 3px rgba(239,68,68,0.2)' : '';
    }

    if (!missingWidth && !missingDrop) {
        calcSpecState.widthMm = Math.round(parsedW);
        calcSpecState.dropMm = Math.round(parsedD);
        return true;
    }

    const isProjCat = ['FAA', 'OZTECH', 'LOUVRE'].includes(calcSpecState.category)
        || (calcSpecState.category === 'SKIN ONLY' && calcSpecState.skinModel === 'skin_oztech');
    const dropLabel = isProjCat
        ? tOrders('Projection (mm) — Required', '돌출 Projection (mm) — 필수 입력')
        : tOrders('Drop (mm) — Required', '돌출/길이 Drop (mm) — 필수 입력');
    const widthLabel = tOrders('Width (mm) — Required', '너비 Width (mm) — 필수 입력');

    const missingItems = [];
    if (missingWidth) missingItems.push(widthLabel);
    if (missingDrop) missingItems.push(dropLabel);

    showOrderValidationErrorModal({
        title: tOrders('Required Size Missing', '필수 치수 입력 오류'),
        message: tOrders(
            'Width and Projection/Drop are required fields for all products. Please enter valid values (mm) before saving or adding the item.',
            '모든 제품은 너비(Width)와 돌출/길이(Projection/Drop)가 필수 입력 항목입니다. 아래 항목을 입력한 뒤 다시 시도해 주세요.'
        ),
        missingItems,
        focusElId: missingWidth ? 'ordWidthMm' : 'ordDropMm'
    });
    return false;
}

function validateOztechRequiredCodes() {
    if (calcSpecState.orderKind === 'others' || calcSpecState.orderKind === 'parts') return true;
    if (calcSpecState.category !== 'OZTECH') return true;
    const fabEl = document.getElementById('calcFabricCodeInput');
    const pcEl = document.getElementById('calcPcOtherCodeInput');
    const fabVal = String(fabEl ? fabEl.value : (calcSpecState.fabricCode || '')).trim();
    const pcVal = String(pcEl ? pcEl.value : (calcSpecState.pcOtherCode || '')).trim();
    calcSpecState.fabricCode = fabVal;
    calcSpecState.pcOtherCode = pcVal;

    if (!fabVal) {
        alert(tOrders(
            'Fabric Code is required for OZTECH orders. Please enter the Fabric Code.',
            'OZTECH 오더 입력 시 Fabric Code는 필수 입력 항목입니다. Fabric Code를 입력해주세요.'
        ));
        if (fabEl) {
            fabEl.style.borderColor = '#ef4444';
            fabEl.style.boxShadow = '0 0 0 3px rgba(239,68,68,0.18)';
            fabEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
            fabEl.focus();
        }
        return false;
    }
    if (!pcVal) {
        alert(tOrders(
            'Powder Coat Colour / Code is required for OZTECH orders. Please enter the Powder Coat Code.',
            'OZTECH 오더 입력 시 Powder Coat Code는 필수 입력 항목입니다. Powder Coat Colour / Code를 입력해주세요.'
        ));
        if (pcEl) {
            pcEl.style.borderColor = '#ef4444';
            pcEl.style.boxShadow = '0 0 0 3px rgba(239,68,68,0.18)';
            pcEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
            pcEl.focus();
        }
        return false;
    }
    return true;
}

// Holds multiple product line items added to a single Sales# before saving
let currentSalesOrderItems = [];

function getFaaDualLedCapability(state = calcSpecState) {
    const s = state || calcSpecState;
    const isMotorised = s.operation === 'motorised';
    const motor = String(s.motorKey || '').trim().toLowerCase();
    const widthMm = Number(s.widthMm) || 0;
    const projMm = Number(s.dropMm) || 0;

    if (isMotorised && (motor === 'becker' || motor === 'somfy')) {
        return {
            allowBoth: true,
            requiresExtraLightBox: true,
            reason: 'becker_somfy',
            motorName: motor === 'becker' ? 'Becker' : 'Somfy'
        };
    }
    if (isMotorised && motor === 'alpha') {
        const withinLimit = widthMm > 0 && widthMm < 3500 && projMm > 0 && projMm < 2000;
        return {
            allowBoth: withinLimit,
            requiresExtraLightBox: false,
            reason: withinLimit ? 'alpha_small' : 'alpha_size_limit',
            motorName: 'Alpha'
        };
    }
    return {
        allowBoth: false,
        requiresExtraLightBox: false,
        reason: isMotorised ? 'motor_not_supported' : 'manual',
        motorName: isMotorised ? (motor.toUpperCase() || 'Motor') : 'Manual Gear'
    };
}

function getFaaLedFlags(faaLedVal) {
    const val = String(faaLedVal || 'none').trim().toLowerCase();
    return {
        arm: val === 'arm_led' || val === 'arm_maxi_led',
        maxi: val === 'maxi_led' || val === 'arm_maxi_led',
        both: val === 'arm_maxi_led'
    };
}

function sanitizeFaaLedState(state = calcSpecState) {
    const s = state || calcSpecState;
    if (!s || s.category !== 'FAA') return false;
    if (!['none', 'arm_led', 'maxi_led', 'arm_maxi_led'].includes(s.faaLed)) {
        s.faaLed = 'none';
        return true;
    }
    if (s.faaLed === 'arm_maxi_led') {
        const cap = getFaaDualLedCapability(s);
        if (!cap.allowBoth) {
            const projMm = Number(s.dropMm) || 0;
            s.faaLed = projMm > 3100 ? 'maxi_led' : 'arm_led';
            return true;
        }
    }
    return false;
}

function buildFaaLedHintHtml(state = calcSpecState) {
    const s = state || calcSpecState;
    const cap = getFaaDualLedCapability(s);
    const flags = getFaaLedFlags(s.faaLed);
    const projMm = Number(s.dropMm) || 0;
    const armProjWarn = flags.arm && projMm > 3100
        ? `<div style="margin-top:4px; font-size:11px; font-weight:700; color:#b45309;">⚠️ ${tOrders('ARM LED is supported up to 3,100mm projection.', 'ARM LED는 돌출 3,100mm 이하 제품에만 적용 가능합니다.')}</div>`
        : '';

    if (flags.both && cap.requiresExtraLightBox) {
        return `
            <div style="margin-top:6px; padding:5px 9px; border-radius:6px; border:1px solid #93c5fd; background:#eff6ff; color:#1d4ed8; font-size:11.5px; font-weight:700; line-height:1.35;">
                ✓ ${tOrders(
                    `ARM LED + MAXI LED Active (${cap.motorName}) — Additional Light Box required`,
                    `ARM LED + MAXI LED 동시 선택 (${cap.motorName}) — 추가 라이트박스(Extra Light Box) 제작 적용`
                )}
            </div>
            ${armProjWarn}
        `;
    }
    if (flags.both && cap.reason === 'alpha_small') {
        return `
            <div style="margin-top:6px; padding:5px 9px; border-radius:6px; border:1px solid #86efac; background:#f0fdf4; color:#15803d; font-size:11.5px; font-weight:700; line-height:1.35;">
                ✓ ${tOrders(
                    'ARM LED + MAXI LED Active (Alpha · Width < 3,500mm & Projection < 2,000mm)',
                    'ARM LED + MAXI LED 동시 선택 (Alpha · 너비 3.5m 미만 & 돌출 2m 미만)'
                )}
            </div>
            ${armProjWarn}
        `;
    }
    if (cap.allowBoth && cap.requiresExtraLightBox) {
        return `
            <div style="margin-top:6px; font-size:11px; color:#1e40af; font-weight:600; line-height:1.35;">
                💡 ${tOrders(
                    `${cap.motorName}: ARM LED & MAXI LED can be selected together (+ Additional Light Box)`,
                    `${cap.motorName}: ARM LED와 MAXI LED 동시 선택 가능 (추가 라이트박스 적용)`
                )}
            </div>
            ${armProjWarn}
        `;
    }
    if (cap.allowBoth && cap.reason === 'alpha_small') {
        return `
            <div style="margin-top:6px; font-size:11px; color:#15803d; font-weight:600; line-height:1.35;">
                💡 ${tOrders(
                    'Alpha (< 3.5m Width & < 2.0m Projection): ARM LED & MAXI LED can be selected together',
                    'Alpha (너비 3.5m 미만 & 돌출 2m 미만): ARM LED와 MAXI LED 동시 선택 가능'
                )}
            </div>
            ${armProjWarn}
        `;
    }
    if (cap.reason === 'alpha_size_limit') {
        return `
            <div style="margin-top:6px; font-size:11px; color:#64748b; font-weight:600; line-height:1.35;">
                ℹ️ ${tOrders(
                    'Alpha dual LED (ARM + MAXI) requires Width < 3,500mm & Projection < 2,000mm.',
                    'Alpha 모터는 너비 3.5m 미만 및 돌출 2m 미만일 때만 ARM + MAXI LED 동시 선택이 가능합니다.'
                )}
            </div>
            ${armProjWarn}
        `;
    }
    return `
        <div style="margin-top:6px; font-size:11px; color:#64748b; font-weight:600; line-height:1.35;">
            ℹ️ ${tOrders(
                'Dual LED (ARM + MAXI) is available with Becker / Somfy (+ Extra Light Box), or Alpha (< 3.5m W & < 2.0m Proj).',
                'ARM + MAXI LED 동시 선택은 Becker / Somfy(추가 라이트박스) 또는 Alpha(너비 3.5m 미만 & 돌출 2m 미만)에서 가능합니다.'
            )}
        </div>
        ${armProjWarn}
    `;
}

function syncFaaLedUiInPlace() {
    if (calcSpecState.category !== 'FAA') return false;
    const changed = sanitizeFaaLedState(calcSpecState);
    const flags = getFaaLedFlags(calcSpecState.faaLed);
    document.querySelectorAll('.calc-faa-led-btn').forEach(btn => {
        const val = btn.dataset.led || 'none';
        const isSelected = val === 'none'
            ? calcSpecState.faaLed === 'none'
            : (val === 'arm_led' ? flags.arm : flags.maxi);
        btn.classList.toggle('active', isSelected);
        btn.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
    });
    const hintBox = document.getElementById('calcFaaLedHintBox');
    if (hintBox) {
        hintBox.innerHTML = buildFaaLedHintHtml(calcSpecState);
    }
    return changed;
}

function createDefaultCalcSpecState() {
    return {
        isAddNewOpened: false,
        orderKind: '',
        category: 'FAA',
        faaModel: 'titan_open',
        supplyType: 'complete',
        dropAGroup: 'GENIUS',
        dropAModel: 'genius_zip',
        windowAwningModel: 'window_sys2000_lockarm',
        waArmMm: 0,
        waValance: 'NONE',
        waValanceLength: '180',
        waShape: 'TYPE A',
        waTopType: '',
        waJBar: 'NONE',
        waOptionsText: '',
        skinModel: 'skin_oztech',
        skinLighting: 'No',
        skinBackFlap: 'No',
        skinGeniusType: 'PIVOT',
        skinValance: 'NONE',
        skinValanceLength: '180',
        skinOptionsText: '',
        oztechGroup: 'IZI',
        oztechModel: 'oztech_izi_wall_bracket',
        oztechModule: 'single',
        oztechModuleSizeMode: 'EVEN',
        oztechModuleWidths: [],
        oztechOverhang: false,
        oztechOverhangLeftMm: 0,
        oztechOverhangRightMm: 0,
        oztechNoPosts: false,
        oztechNoPostQty: 0,
        oztechGutterCover: false,
        oztechOnSiteAssembly: false,
        oztechPcType: 'frame',
        oztechPcGrade: 'duralloy',
        oztechMainLed: 'none',
        oztechGutterLed: false,
        oztechDimmer: false,
        louvreModel: 'grand_louvre',
        louvrePcGrade: 'duralloy',
        louvreLed: 'none',
        louvreDimmer: false,
        louvreNoPosts: false,
        louvreNoPostQty: 0,
        louvreHeightMm: '',
        oztechHeightMm: '',
        oztechFrontHeightMm: '',
        oztechBackHeightMm: '',
        widthMm: '',
        dropMm: '',
        qty: 1,
        fabricKey: 'solscape',
        fabricCode: '',
        operation: 'motorised',
        motorKey: 'somfy',
        controlSide: 'Right',
        selectedSensors: {},
        pcColour: 'white',
        pcOtherType: 'Duralloy',
        pcOtherCode: '',
        faaLed: 'none',
        faaValance: false,
        faaValanceType: 'Straight',
        faaValanceLength: '180',
        fabricTray: 'no',
        manualBasePrice: null,
        dispatchType: '',
        selectedBrackets: {},
        // Others / Upgrade Items state (linked to Settings > 5. Upgrade Management)
        othersUpgradeNo: 'UG002',
        othersSearchQuery: '',
        othersPriceTier: 'whole',
        othersCustomName: '',
        othersUnitPrice: 61,
        othersQty: 1,
        othersDiscountPct: 0,
        othersNotes: '',
        // Spare Parts Items state (linked to Settings > 6. Part Management)
        partsPartNo: '1',
        partsSearchQuery: '',
        partsPriceTier: 'whole',
        partsCustomName: '',
        partsUnitPrice: 30,
        partsQty: 1,
        partsDiscountPct: 0,
        partsNotes: ''
    };
}

let calcSpecState = createDefaultCalcSpecState();

function hasActiveNewOrderWork() {
    if (editingOrderId || editingOrderData) return true;
    if (Array.isArray(currentSalesOrderItems) && currentSalesOrderItems.length > 0) return true;
    if (calcSpecState && calcSpecState.isAddNewOpened) return true;
    const fieldIds = ['ordCustomerSelect', 'ordCustomerSearchInput', 'ordPoRef', 'ordOrderBy', 'ordShipTo', 'ordNotes'];
    for (const id of fieldIds) {
        const el = document.getElementById(id);
        if (el && String(el.value || '').trim() !== '') return true;
    }
    return false;
}

function resetToFreshNewOrder() {
    editingOrderId = null;
    editingOrderData = null;
    editingItemIdx = null;
    preselectedCustomerCardId = null;
    currentSalesOrderItems = [];
    lastSavedOrderBanner = null;
    calcSpecState = createDefaultCalcSpecState();
    activeOrdersTab = 'new-order';
    try {
        window.history.replaceState(null, '', 'orders.html?tab=new-order');
    } catch (_) {}
    renderOrdersModule();
}

function confirmAndResetToNewOrder() {
    if (hasActiveNewOrderWork()) {
        const msg = tOrders(
            'All currently entered or edited order information will be lost.\nDo you want to cancel your current work and start a new order?',
            '현재 입력 또는 수정 중인 오더 정보가 모두 소실됩니다.\n모든 작업을 취소하고 새 오더(New Order) 초기 화면으로 이동하시겠습니까?'
        );
        if (!window.confirm(msg)) {
            return false;
        }
    }
    resetToFreshNewOrder();
    return true;
}

function getAvailableUpgradeItemsForOrders() {
    if (window.ERPUpgradeCatalog && typeof window.ERPUpgradeCatalog.getActive === 'function') {
        return window.ERPUpgradeCatalog.getActive();
    }
    return [];
}

function resolveDefaultOthersPriceTierForCustomer(customer) {
    const ct = String(customer?.card_type || '').toLowerCase();
    return ct.includes('retail') ? 'retail' : 'whole';
}

function selectUpgradeItemIntoOthersState(upgradeNo, preserveCustomPrice = false) {
    const items = getAvailableUpgradeItemsForOrders();
    const matched = items.find(it => it.upgrade_no.toUpperCase() === String(upgradeNo || '').trim().toUpperCase()) || items[0] || null;
    if (!matched) return;
    calcSpecState.othersUpgradeNo = matched.upgrade_no;
    calcSpecState.othersCustomName = matched.name;
    if (!preserveCustomPrice) {
        calcSpecState.othersUnitPrice = calcSpecState.othersPriceTier === 'retail'
            ? Number(matched.retail_price || 0)
            : Number(matched.whole_price || 0);
    }
}

function findOrderCustomerByCardId(cardId) {
    const clean = String(cardId || '').trim();
    if (!clean) return null;
    if (typeof getOnlyCustomerContacts === 'function') {
        const hit = getOnlyCustomerContacts().find(c => String(c.card_id || '').trim() === clean);
        if (hit) return hit;
    }
    if (window.ContactsModule && typeof window.ContactsModule.getCustomerByCardId === 'function') {
        return window.ContactsModule.getCustomerByCardId(clean);
    }
    return null;
}

function buildCurrentOthersOrderItem() {
    const cardId = document.getElementById('ordCustomerSelect')?.value || '';
    const customer = findOrderCustomerByCardId(cardId);
    const upgNo = String(calcSpecState.othersUpgradeNo || 'UG001').trim().toUpperCase();
    const nameInp = document.getElementById('ordOthersCustomName');
    const unitInp = document.getElementById('ordOthersUnitPrice');
    const qtyInp = document.getElementById('ordOthersQty');
    const discInp = document.getElementById('ordOthersDiscountPct');
    const notesInp = document.getElementById('ordOthersNotes');

    const descName = String(nameInp ? nameInp.value : calcSpecState.othersCustomName).trim();
    const rawUnitPrice = unitInp ? parseFloat(unitInp.value) : Number(calcSpecState.othersUnitPrice);
    const unitPrice = Number.isFinite(rawUnitPrice) ? rawUnitPrice : 0;
    const rawQty = qtyInp ? parseFloat(qtyInp.value) : Number(calcSpecState.othersQty);
    const qty = (Number.isFinite(rawQty) && rawQty > 0) ? rawQty : 1;
    const rawDisc = discInp ? parseFloat(discInp.value) : Number(calcSpecState.othersDiscountPct);
    const discPct = Number.isFinite(rawDisc) ? Math.max(0, Math.min(100, rawDisc)) : 0;
    const notesVal = String(notesInp ? notesInp.value : (calcSpecState.othersNotes || '')).trim();

    calcSpecState.othersCustomName = descName;
    calcSpecState.othersUnitPrice = unitPrice;
    calcSpecState.othersQty = qty;
    calcSpecState.othersDiscountPct = discPct;
    calcSpecState.othersNotes = notesVal;

    const grossSubtotal = Math.round(unitPrice * qty * 100) / 100;
    const discountAmount = Math.round(grossSubtotal * (discPct / 100) * 100) / 100;
    const netSubtotal = Math.round((grossSubtotal - discountAmount) * 100) / 100;
    const gstRate = (window.ERPState && window.ERPState.getSettings) ? (Number(window.ERPState.getSettings()?.company?.gst_rate) || 0.10) : 0.10;
    const gstAmount = Math.round(netSubtotal * gstRate * 100) / 100;
    const totalAmount = Math.round((netSubtotal + gstAmount) * 100) / 100;

    const docType = document.getElementById('ordDocType')?.value || 'QUOTE';
    const salesNoVal = document.getElementById('ordSalesNo')?.value || currentDraftSalesNo || computeNextSalesNumber(false);
    const addrTypeVal = document.getElementById('ordAddressType')?.value || (customer ? customer.address_type : '');
    const shipToVal = document.getElementById('ordShipTo')?.value || (customer ? customer.address : '');
    const ordDateVal = document.getElementById('ordDateInput')?.value || '';
    const ordByVal = document.getElementById('ordOrderBy')?.value || '';
    const invDateVal = docType === 'INVOICE' ? ordDateVal : '';

    return {
        sales_no: salesNoVal,
        order_no: salesNoVal,
        doc_type: docType,
        order_kind: 'others',
        customer_card_id: cardId,
        customer_name: customer ? customer.name : (document.getElementById('ordCustomerSearchInput')?.value.trim() || ''),
        address_type: addrTypeVal,
        ship_to: shipToVal,
        order_date: ordDateVal,
        customer_email: customer ? (customer.email || '') : '',
        order_by: ordByVal,
        invoice_date: invDateVal,
        product_code: 'Others',
        product_model: `[${upgNo}] ${descName || 'Others'}`,
        upgrade_no: upgNo,
        upgrade_name: descName || 'Others',
        upgrade_price_tier: calcSpecState.othersPriceTier || 'whole',
        matched_tier: calcSpecState.othersPriceTier === 'retail' ? 'Retail Price' : 'Whole Price',
        width_mm: 0,
        drop_mm: 0,
        front_height_mm: null,
        back_height_mm: null,
        height_mm: null,
        height_summary: '',
        oztech_module: '',
        oztech_module_size_mode: '',
        oztech_module_widths: [],
        oztech_module_widths_summary: '',
        excluded_post_qty: 0,
        overhang_left_mm: 0,
        overhang_right_mm: 0,
        overhang_summary: '',
        arm_length_mm: null,
        arm_length_summary: '',
        valance_enabled: false,
        valance_type: 'No Valance',
        valance_length_mm: '',
        valance_summary: '',
        dispatch_type: calcSpecState.dispatchType || '',
        frame_color: '-',
        fabric_spec: '-',
        motor_type: '-',
        control_side: 'N/A',
        selected_brackets: [],
        brackets_summary: '',
        sensors_summary: '',
        led_summary: 'No LED',
        qty,
        unit_price: unitPrice,
        discount_percent: discPct,
        discount_amount: discountAmount,
        subtotal: netSubtotal,
        gst: gstAmount,
        total_amount: totalAmount,
        po_reference: document.getElementById('ordPoRef')?.value.trim() || '',
        notes: notesVal
    };
}

function updateOthersLivePriceBox() {
    const box = document.getElementById('ordOthersLivePriceBox');
    if (!box) return null;
    const item = buildCurrentOthersOrderItem();
    const fmt = (n) => Number(n || 0).toLocaleString('en-AU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const tierLabel = item.upgrade_price_tier === 'retail' ? 'Retail Price' : 'Whole Price';
    box.innerHTML = `
        <div style="font-size:12.5px;font-weight:800;color:#0f172a;margin-bottom:10px;padding-bottom:8px;border-bottom:1px solid #e2e8f0;display:flex;justify-content:space-between;align-items:center;">
            <span>${tOrders('OTHERS / UPGRADE PRICE SUMMARY', 'OTHERS / 업그레이드 금액 요약')}</span>
            <span style="padding:2px 8px;border-radius:999px;background:#eff6ff;color:#1d4ed8;font-size:11px;font-weight:800;">${tierLabel}</span>
        </div>
        <div style="font-size:12.5px;display:flex;flex-direction:column;gap:7px;">
            <div style="display:flex;justify-content:space-between;gap:8px;">
                <span style="color:#64748b;font-weight:600;">${tOrders('Item:', '선택 품목:')}</span>
                <strong style="color:#0f172a;text-align:right;">${escapeOrdersHtml(item.product_model)}</strong>
            </div>
            <div style="display:flex;justify-content:space-between;">
                <span style="color:#64748b;font-weight:600;">${tOrders('Unit Price × Qty:', '단가 × 수량:')}</span>
                <strong style="font-family:'JetBrains Mono','Consolas',monospace;">$${fmt(item.unit_price)} × ${item.qty}</strong>
            </div>
            ${item.discount_percent > 0 ? `
                <div style="display:flex;justify-content:space-between;color:#dc2626;">
                    <span style="font-weight:600;">${tOrders(`Discount (${item.discount_percent}%):`, `할인 (${item.discount_percent}%):`)}</span>
                    <strong style="font-family:'JetBrains Mono','Consolas',monospace;">-$${fmt(item.discount_amount)}</strong>
                </div>
            ` : ''}
            <div style="border-top:1px dashed #cbd5e1;padding-top:7px;display:flex;justify-content:space-between;">
                <span style="color:#334155;font-weight:700;">Ex-GST Subtotal:</span>
                <strong style="font-family:'JetBrains Mono','Consolas',monospace;">$${fmt(item.subtotal)}</strong>
            </div>
            <div style="display:flex;justify-content:space-between;">
                <span style="color:#334155;font-weight:700;">GST (10%):</span>
                <strong style="font-family:'JetBrains Mono','Consolas',monospace;">$${fmt(item.gst)}</strong>
            </div>
            <div style="border-top:1.5px solid #0f172a;padding-top:8px;margin-top:2px;display:flex;justify-content:space-between;align-items:center;">
                <span style="font-size:13.5px;font-weight:800;color:#0f172a;">Total ($AUD):</span>
                <strong style="font-size:18px;font-weight:900;color:#1d4ed8;font-family:'JetBrains Mono','Consolas',monospace;">$${fmt(item.total_amount)}</strong>
            </div>
        </div>
    `;
    return item;
}

function renderOthersUpgradePickerSection() {
    const wrap = document.getElementById('productSpecOthersSection');
    if (!wrap) return;
    const allActive = getAvailableUpgradeItemsForOrders();
    if (allActive.length > 0 && !calcSpecState.othersCustomName) {
        selectUpgradeItemIntoOthersState(calcSpecState.othersUpgradeNo || allActive[0].upgrade_no, false);
    }

    const q = String(calcSpecState.othersSearchQuery || '').trim().toLowerCase();
    const filtered = allActive.filter(it => {
        if (!q) return true;
        return `${it.upgrade_no} ${it.name}`.toLowerCase().includes(q);
    });
    const tier = calcSpecState.othersPriceTier === 'retail' ? 'retail' : 'whole';
    const isEdit = Boolean(editingOrderId && editingOrderData);
    const isPortal = isPortalOrderMode();
    const fmt2 = (n) => Number(n || 0).toLocaleString('en-AU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

    const rowsHtml = filtered.length === 0
        ? `<tr><td colspan="4" style="text-align:center;padding:22px;color:#64748b;">${tOrders('No active upgrade items match your search.', '검색 조건에 맞는 업그레이드 품목이 없습니다.')}</td></tr>`
        : filtered.map(it => {
            const isSel = it.upgrade_no === calcSpecState.othersUpgradeNo;
            const activePrice = tier === 'retail' ? it.retail_price : it.whole_price;
            return `
                <tr class="ord-others-upg-row" data-upg-no="${escapeOrdersHtml(it.upgrade_no)}" style="cursor:pointer;background:${isSel ? '#dbeafe' : '#ffffff'};font-weight:${isSel ? '800' : '500'};">
                    <td style="padding:7px 10px;font-family:'JetBrains Mono','Consolas',monospace;font-weight:800;color:#1e40af;white-space:nowrap;">${escapeOrdersHtml(it.upgrade_no)}</td>
                    <td style="padding:7px 10px;color:#0f172a;">${escapeOrdersHtml(it.name)}</td>
                    <td style="padding:7px 10px;text-align:right;font-family:'JetBrains Mono','Consolas',monospace;color:${tier === 'whole' ? '#0f172a' : '#94a3b8'};font-weight:${tier === 'whole' ? '800' : '500'};white-space:nowrap;">$${fmt2(it.whole_price)}</td>
                    <td style="padding:7px 10px;text-align:right;font-family:'JetBrains Mono','Consolas',monospace;color:${tier === 'retail' ? '#1d4ed8' : '#94a3b8'};font-weight:${tier === 'retail' ? '800' : '500'};white-space:nowrap;">$${fmt2(it.retail_price)}</td>
                </tr>
            `;
        }).join('');

    wrap.innerHTML = `
        <div style="padding-bottom:12px;margin-bottom:14px;border-bottom:1px solid #e2e8f0;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
            <div>
                <div style="font-size:13.5px;font-weight:800;color:#0f172a;letter-spacing:0.2px;">
                    ${tOrders('OTHERS — UPGRADE & EXTRA ITEMS (Settings → Upgrade Management)', 'OTHERS — 업그레이드 및 기타 품목 선택 (Settings → Upgrade Management 연동)')}
                </div>
                <div style="font-size:12px;color:#64748b;margin-top:2px;">
                    ${tOrders('Select any Upgrade item below (UG001~UG133). Price auto-loads from Whole / Retail Price and can be customized per line.', '아래 목록(UG001~UG133)에서 업그레이드 품목을 선택하면 도매/소매 단가가 자동 입력되며 필요 시 직접 수정할 수 있습니다.')}
                </div>
            </div>
            ${isPortal ? '' : `
            <div style="display:flex;align-items:center;gap:6px;">
                <span style="font-size:11.5px;font-weight:700;color:#475569;">${tOrders('Price Tier:', '적용 단가:')}</span>
                <button type="button" class="ord-pill-btn ord-others-tier-btn ${tier === 'whole' ? 'active' : ''}" data-tier="whole" style="padding:5px 12px;font-size:12px;">Whole Price</button>
                <button type="button" class="ord-pill-btn ord-others-tier-btn ${tier === 'retail' ? 'active' : ''}" data-tier="retail" style="padding:5px 12px;font-size:12px;">Retail Price</button>
            </div>
            `}
        </div>

        <div class="ord-spec-2col-grid">
            <!-- Left Column: Upgrade Picker + Item Details + Dispatch + Notes -->
            <div style="display:flex;flex-direction:column;gap:14px;min-width:0;">
                <!-- Searchable Upgrade Catalog List -->
                <div style="border:1px solid #cbd5e1;border-radius:8px;background:#ffffff;padding:12px 14px;">
                    <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:10px;flex-wrap:wrap;">
                        <input type="text" id="ordOthersSearchInput" value="${escapeOrdersHtml(calcSpecState.othersSearchQuery || '')}" placeholder="${tOrders('Search Upgrade No. (UG001...) or Name (Somfy, Oztech, Packing, Remote...)', 'Upgrade No. (UG001...) 또는 품목명 검색 (Somfy, Oztech, Packing...)')}" style="flex:1;min-width:220px;padding:8px 12px;border:1px solid #94a3b8;border-radius:6px;font-size:13px;">
                        <span id="ordOthersMatchCount" style="font-size:12px;font-weight:700;color:#475569;white-space:nowrap;">${filtered.length} / ${allActive.length} ${tOrders('Active', '활성')}</span>
                    </div>
                    <div style="max-height:260px;overflow-y:auto;border:1px solid #e2e8f0;border-radius:6px;">
                        <table class="erp-table" style="font-size:12px;margin:0;">
                            <thead style="position:sticky;top:0;background:#f8fafc;z-index:1;">
                                <tr>
                                    <th style="width:92px;">No.</th>
                                    <th>Upgrade Name</th>
                                    <th class="text-right" style="width:110px;">Whole ($)</th>
                                    <th class="text-right" style="width:110px;">Retail ($)</th>
                                </tr>
                            </thead>
                            <tbody id="ordOthersUpgradeTableBody">
                                ${rowsHtml}
                            </tbody>
                        </table>
                    </div>
                </div>

                <!-- Selected Upgrade Line Editor -->
                <div style="border:1.5px solid #93c5fd;border-radius:8px;background:#f8fbff;padding:14px;">
                    <div style="font-size:12px;font-weight:800;color:#1e40af;margin-bottom:10px;">
                        ${tOrders('SELECTED ITEM SPECIFICATION & PRICING', '선택된 업그레이드 품목 상세 및 금액 설정')}
                    </div>
                    <div style="display:grid;grid-template-columns:105px 2.3fr 130px 100px 95px;gap:10px;align-items:end;">
                        <div>
                            <label style="display:block;font-size:11px;font-weight:700;color:#475569;margin-bottom:4px;">Upgrade No.</label>
                            <input type="text" id="ordOthersUpgradeNoDisplay" readonly value="${escapeOrdersHtml(calcSpecState.othersUpgradeNo || 'UG001')}" style="width:100%;padding:8px 10px;border:1px solid #cbd5e1;border-radius:6px;font-size:13px;font-family:'JetBrains Mono','Consolas',monospace;font-weight:800;background:#eff6ff;color:#1e40af;text-align:center;">
                        </div>
                        <div>
                            <label style="display:block;font-size:11px;font-weight:700;color:#475569;margin-bottom:4px;">Description / Item Name *</label>
                            <input type="text" id="ordOthersCustomName" value="${escapeOrdersHtml(calcSpecState.othersCustomName || '')}" placeholder="${tOrders('Enter item description...', '품목명 또는 내용 입력...')}" style="width:100%;padding:8px 10px;border:1px solid #cbd5e1;border-radius:6px;font-size:13px;font-weight:700;background:#fff;color:#0f172a;">
                        </div>
                        <div>
                            <label style="display:block;font-size:11px;font-weight:700;color:#475569;margin-bottom:4px;">Unit Price ($ Ex-GST)</label>
                            <input type="number" step="0.01" id="ordOthersUnitPrice" ${isPortal ? 'readonly' : ''} value="${Number(calcSpecState.othersUnitPrice || 0).toFixed(2)}" style="width:100%;padding:8px 10px;border:1px solid #cbd5e1;border-radius:6px;font-size:13px;font-family:'JetBrains Mono','Consolas',monospace;font-weight:800;text-align:right;background:${isPortal ? '#f1f5f9' : '#fff'};">
                        </div>
                        <div>
                            <label style="display:block;font-size:11px;font-weight:700;color:#475569;margin-bottom:4px;">Qty / m</label>
                            <input type="number" step="0.1" min="0.01" id="ordOthersQty" value="${Number(calcSpecState.othersQty || 1)}" style="width:100%;padding:8px 8px;border:1px solid #cbd5e1;border-radius:6px;font-size:13px;font-family:'JetBrains Mono','Consolas',monospace;font-weight:800;text-align:center;background:#fff;">
                        </div>
                        <div>
                            <label style="display:block;font-size:11px;font-weight:700;color:#475569;margin-bottom:4px;">Disc (%)</label>
                            <input type="number" step="0.5" min="0" max="100" id="ordOthersDiscountPct" ${isPortal ? 'readonly' : ''} value="${Number(calcSpecState.othersDiscountPct || 0)}" style="width:100%;padding:8px 8px;border:1px solid #cbd5e1;border-radius:6px;font-size:13px;font-family:'JetBrains Mono','Consolas',monospace;font-weight:800;text-align:center;background:${isPortal ? '#f1f5f9' : '#fff'};">
                        </div>
                    </div>
                </div>

                <!-- Dispatch Method (Synced with Full Set Dispatch) -->
                <div id="ordOthersDispatchBox" style="border:1px solid #cbd5e1;border-radius:8px;background:#ffffff;padding:12px 14px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;">
                    <div>
                        <span style="font-size:12.5px;font-weight:800;color:#0f172a;">
                            ${tOrders('Dispatch Method', '수령 방식 선택 (Delivery / Pick Up)')} <span class="req">*</span>
                        </span>
                        <span id="ordOthersDispatchHint" style="font-size:11.5px;color:${calcSpecState.dispatchType ? '#059669' : '#dc2626'};font-weight:700;margin-left:8px;">
                            ${calcSpecState.dispatchType ? `✓ ${escapeOrdersHtml(calcSpecState.dispatchType)}` : tOrders('(Required)', '(필수 선택)')}
                        </span>
                    </div>
                    <div style="display:flex;gap:10px;">
                        <button type="button" class="ord-pill-btn ord-others-dispatch-btn ${calcSpecState.dispatchType === 'Delivery' ? 'active' : ''}" data-dispatch="Delivery" style="min-width:128px;">🚚 Delivery</button>
                        <button type="button" class="ord-pill-btn ord-others-dispatch-btn ${calcSpecState.dispatchType === 'Pick Up' ? 'active' : ''}" data-dispatch="Pick Up" style="min-width:128px;">🏭 Pick Up</button>
                    </div>
                </div>

                <!-- Notes -->
                <div>
                    <label style="display:block;font-size:11.5px;font-weight:700;color:#334155;margin-bottom:5px;">${tOrders('Notes / Remarks', '비고 / 요청사항 메모')}</label>
                    <input type="text" id="ordOthersNotes" value="${escapeOrdersHtml(calcSpecState.othersNotes || '')}" placeholder="${tOrders('Optional line note (e.g. length, colour, packing detail)...', '추가 메모 (예: 길이, 색상, 포장 요청사항 등)...')}" style="width:100%;padding:8px 11px;border:1px solid #cbd5e1;border-radius:6px;font-size:12.5px;">
                </div>
            </div>

            <!-- Right Sticky Sidebar: Live Summary + Add to Multi-Item Queue + Save Order -->
            <div class="ord-sticky-sidebar">
                <div id="ordOthersLivePriceBox" style="background:#ffffff;border:1px solid #cbd5e1;border-radius:8px;padding:14px 16px;margin-bottom:10px;box-shadow:0 1px 2px rgba(15,23,42,0.04);">
                </div>
                <button type="button" class="btn btn-primary" id="btnAddOthersLineItem" style="width:100%;margin-bottom:10px;justify-content:center;padding:10px 14px;background:linear-gradient(180deg, #0ea5e9 0%, #0284c7 100%);border-color:#0284c7;font-size:13.5px;font-weight:700;">
                    <span>+ ${isPortal ? 'Add This Item to Current Order (Multi-Item)' : tOrders('Add This Item to Current Sales# (Multi-Item Order)', '현재 Sales#에 이 항목 추가 (다중 품목 오더)')}</span>
                </button>
                ${isPortal ? `
                    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
                        <button type="button" class="btn btn-secondary" id="btnPortalOthersSaveDraft" style="justify-content:center;padding:10px 10px;font-size:12.5px;font-weight:800;border:1.5px solid #7c3aed;color:#6d28d9;background:#f5f3ff;">
                            💾 ${portalOrderContext.editingDraftId ? 'Update Draft' : 'Save Draft'}
                        </button>
                        <button type="button" class="btn btn-primary" id="btnPortalOthersSubmitQuote" style="justify-content:center;padding:10px 10px;font-size:12.5px;font-weight:800;background:linear-gradient(135deg,#059669,#10b981);border-color:#059669;">
                            📨 Submit (Quote)
                        </button>
                    </div>
                ` : `
                    <button type="button" class="btn btn-primary" id="btnSaveOthersOrderOnly" style="width:100%;justify-content:center;padding:10px 14px;background:#1d4ed8;font-size:13.5px;font-weight:700;">
                        <span>${isEdit ? tOrders('Update Order', '오더 수정 저장') : tOrders('Save Order', '오더 저장')}</span>
                    </button>
                `}
            </div>
        </div>
    `;

    const bindRowClicks = () => {
        wrap.querySelectorAll('.ord-others-upg-row').forEach(tr => {
            tr.addEventListener('click', () => {
                const no = tr.getAttribute('data-upg-no');
                if (!no) return;
                selectUpgradeItemIntoOthersState(no, false);
                renderOthersUpgradePickerSection();
            });
        });
    };
    bindRowClicks();

    const searchInp = document.getElementById('ordOthersSearchInput');
    if (searchInp) {
        searchInp.addEventListener('input', () => {
            calcSpecState.othersSearchQuery = searchInp.value;
            const list = getAvailableUpgradeItemsForOrders();
            const q2 = searchInp.value.trim().toLowerCase();
            const sub = list.filter(it => !q2 || `${it.upgrade_no} ${it.name}`.toLowerCase().includes(q2));
            const tbody = document.getElementById('ordOthersUpgradeTableBody');
            const cnt = document.getElementById('ordOthersMatchCount');
            if (cnt) cnt.textContent = `${sub.length} / ${list.length} ${tOrders('Active', '활성')}`;
            if (tbody) {
                tbody.innerHTML = sub.length === 0
                    ? `<tr><td colspan="4" style="text-align:center;padding:22px;color:#64748b;">${tOrders('No active upgrade items match your search.', '검색 조건에 맞는 업그레이드 품목이 없습니다.')}</td></tr>`
                    : sub.map(it => {
                        const isSel = it.upgrade_no === calcSpecState.othersUpgradeNo;
                        return `
                            <tr class="ord-others-upg-row" data-upg-no="${escapeOrdersHtml(it.upgrade_no)}" style="cursor:pointer;background:${isSel ? '#dbeafe' : '#ffffff'};font-weight:${isSel ? '800' : '500'};">
                                <td style="padding:7px 10px;font-family:'JetBrains Mono','Consolas',monospace;font-weight:800;color:#1e40af;white-space:nowrap;">${escapeOrdersHtml(it.upgrade_no)}</td>
                                <td style="padding:7px 10px;color:#0f172a;">${escapeOrdersHtml(it.name)}</td>
                                <td style="padding:7px 10px;text-align:right;font-family:'JetBrains Mono','Consolas',monospace;color:${tier === 'whole' ? '#0f172a' : '#94a3b8'};font-weight:${tier === 'whole' ? '800' : '500'};white-space:nowrap;">$${fmt2(it.whole_price)}</td>
                                <td style="padding:7px 10px;text-align:right;font-family:'JetBrains Mono','Consolas',monospace;color:${tier === 'retail' ? '#1d4ed8' : '#94a3b8'};font-weight:${tier === 'retail' ? '800' : '500'};white-space:nowrap;">$${fmt2(it.retail_price)}</td>
                            </tr>
                        `;
                    }).join('');
                bindRowClicks();
            }
        });
    }

    wrap.querySelectorAll('.ord-others-tier-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const nextTier = btn.getAttribute('data-tier') === 'retail' ? 'retail' : 'whole';
            calcSpecState.othersPriceTier = nextTier;
            selectUpgradeItemIntoOthersState(calcSpecState.othersUpgradeNo, false);
            renderOthersUpgradePickerSection();
        });
    });

    ['ordOthersCustomName', 'ordOthersUnitPrice', 'ordOthersQty', 'ordOthersDiscountPct', 'ordOthersNotes'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.addEventListener('input', updateOthersLivePriceBox);
    });

    wrap.querySelectorAll('.ord-others-dispatch-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const disp = btn.getAttribute('data-dispatch');
            if (!disp) return;
            calcSpecState.dispatchType = disp;
            // Sync dispatch buttons in Full Set, Parts, and Others panels
            document.querySelectorAll('.ord-dispatch-btn, .ord-others-dispatch-btn, .ord-parts-dispatch-btn').forEach(b => {
                b.classList.toggle('active', b.dataset.dispatch === disp);
            });
            ['ordDispatchReqHint', 'ordOthersDispatchHint', 'ordPartsDispatchHint'].forEach(hid => {
                const h = document.getElementById(hid);
                if (h) { h.style.color = '#059669'; h.textContent = `✓ ${disp}`; }
            });
            ['ordDispatchTypeBox', 'ordOthersDispatchBox', 'ordPartsDispatchBox'].forEach(bid => {
                const bEl = document.getElementById(bid);
                if (bEl) { bEl.style.borderColor = '#cbd5e1'; bEl.style.boxShadow = 'none'; }
            });
        });
    });

    const btnAddOthers = document.getElementById('btnAddOthersLineItem');
    if (btnAddOthers) {
        btnAddOthers.addEventListener('click', () => {
            const item = buildCurrentOthersOrderItem();
            if (!item.upgrade_name) {
                alert(tOrders('Please enter an item description or select an Upgrade item.', '품목명을 입력하거나 업그레이드 품목을 선택해주세요.'));
                return;
            }
            if (editingItemIdx !== null && currentSalesOrderItems[editingItemIdx] && currentSalesOrderItems[editingItemIdx].product_code === 'Others') {
                currentSalesOrderItems[editingItemIdx] = {
                    ...currentSalesOrderItems[editingItemIdx],
                    ...item,
                    item_no: editingItemIdx + 1
                };
                editingItemIdx = null;
            } else {
                currentSalesOrderItems.push({
                    ...item,
                    item_no: currentSalesOrderItems.length + 1,
                    job_no: '',
                    production_stage: 'Order Confirmed'
                });
                editingItemIdx = null;
            }
            calcSpecState.othersNotes = '';
            const nEl = document.getElementById('ordOthersNotes');
            if (nEl) nEl.value = '';
            renderSalesOrderItemsListCard();
            const listCard = document.getElementById('salesOrderItemsListCard');
            if (listCard) listCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        });
    }

    const btnSaveOthers = document.getElementById('btnSaveOthersOrderOnly');
    if (btnSaveOthers) {
        btnSaveOthers.addEventListener('click', () => {
            createNewOrderRecord(false);
        });
    }
    document.getElementById('btnPortalOthersSaveDraft')?.addEventListener('click', () => handlePortalOrderAction('draft'));
    document.getElementById('btnPortalOthersSubmitQuote')?.addEventListener('click', () => handlePortalOrderAction('quote'));

    updateOthersLivePriceBox();
}

// ============================================================
// Spare Parts Order Builder (Linked to Settings > 6. Part Management)
// ============================================================
function getAvailablePartItemsForOrders() {
    if (window.ERPPartCatalog && typeof window.ERPPartCatalog.getActive === 'function') {
        return window.ERPPartCatalog.getActive();
    }
    return [];
}

function selectPartItemIntoPartsState(partNo, preserveCustomPrice = false) {
    const items = getAvailablePartItemsForOrders();
    const targetKey = String(partNo ?? '').trim().toUpperCase();
    const matched = items.find(it => String(it.part_no).trim().toUpperCase() === targetKey) || items[0] || null;
    if (!matched) return;
    calcSpecState.partsPartNo = String(matched.part_no);
    calcSpecState.partsCustomName = matched.name;
    if (!preserveCustomPrice) {
        calcSpecState.partsUnitPrice = calcSpecState.partsPriceTier === 'retail'
            ? Number(matched.retail_price || 0)
            : Number(matched.whole_price || 0);
    }
}

function buildCurrentPartsOrderItem() {
    const cardId = document.getElementById('ordCustomerSelect')?.value || '';
    const customer = findOrderCustomerByCardId(cardId);
    const partNo = String(calcSpecState.partsPartNo || '1').trim();
    const nameInp = document.getElementById('ordPartsCustomName');
    const unitInp = document.getElementById('ordPartsUnitPrice');
    const qtyInp = document.getElementById('ordPartsQty');
    const discInp = document.getElementById('ordPartsDiscountPct');
    const notesInp = document.getElementById('ordPartsNotes');

    const descName = String(nameInp ? nameInp.value : calcSpecState.partsCustomName).trim();
    const rawUnitPrice = unitInp ? parseFloat(unitInp.value) : Number(calcSpecState.partsUnitPrice);
    const unitPrice = Number.isFinite(rawUnitPrice) ? rawUnitPrice : 0;
    const rawQty = qtyInp ? parseFloat(qtyInp.value) : Number(calcSpecState.partsQty);
    const qty = (Number.isFinite(rawQty) && rawQty > 0) ? rawQty : 1;
    const rawDisc = discInp ? parseFloat(discInp.value) : Number(calcSpecState.partsDiscountPct);
    const discPct = Number.isFinite(rawDisc) ? Math.max(0, Math.min(100, rawDisc)) : 0;
    const notesVal = String(notesInp ? notesInp.value : (calcSpecState.partsNotes || '')).trim();

    calcSpecState.partsCustomName = descName;
    calcSpecState.partsUnitPrice = unitPrice;
    calcSpecState.partsQty = qty;
    calcSpecState.partsDiscountPct = discPct;
    calcSpecState.partsNotes = notesVal;

    const grossSubtotal = Math.round(unitPrice * qty * 100) / 100;
    const discountAmount = Math.round(grossSubtotal * (discPct / 100) * 100) / 100;
    const netSubtotal = Math.round((grossSubtotal - discountAmount) * 100) / 100;
    const gstRate = (window.ERPState && window.ERPState.getSettings) ? (Number(window.ERPState.getSettings()?.company?.gst_rate) || 0.10) : 0.10;
    const gstAmount = Math.round(netSubtotal * gstRate * 100) / 100;
    const totalAmount = Math.round((netSubtotal + gstAmount) * 100) / 100;

    const docType = document.getElementById('ordDocType')?.value || 'QUOTE';
    const salesNoVal = document.getElementById('ordSalesNo')?.value || currentDraftSalesNo || computeNextSalesNumber(false);
    const addrTypeVal = document.getElementById('ordAddressType')?.value || (customer ? customer.address_type : '');
    const shipToVal = document.getElementById('ordShipTo')?.value || (customer ? customer.address : '');
    const ordDateVal = document.getElementById('ordDateInput')?.value || '';
    const ordByVal = document.getElementById('ordOrderBy')?.value || '';
    const invDateVal = docType === 'INVOICE' ? ordDateVal : '';

    return {
        sales_no: salesNoVal,
        order_no: salesNoVal,
        doc_type: docType,
        order_kind: 'parts',
        customer_card_id: cardId,
        customer_name: customer ? customer.name : (document.getElementById('ordCustomerSearchInput')?.value.trim() || ''),
        address_type: addrTypeVal,
        ship_to: shipToVal,
        order_date: ordDateVal,
        customer_email: customer ? (customer.email || '') : '',
        order_by: ordByVal,
        invoice_date: invDateVal,
        product_code: 'Parts',
        product_model: `[#${partNo}] ${descName || 'Part'}`,
        part_no: partNo,
        part_name: descName || 'Part',
        part_price_tier: calcSpecState.partsPriceTier || 'whole',
        matched_tier: calcSpecState.partsPriceTier === 'retail' ? 'Retail Price' : 'Whole Price',
        width_mm: 0,
        drop_mm: 0,
        front_height_mm: null,
        back_height_mm: null,
        height_mm: null,
        height_summary: '',
        oztech_module: '',
        oztech_module_size_mode: '',
        oztech_module_widths: [],
        oztech_module_widths_summary: '',
        excluded_post_qty: 0,
        overhang_left_mm: 0,
        overhang_right_mm: 0,
        overhang_summary: '',
        arm_length_mm: null,
        arm_length_summary: '',
        valance_enabled: false,
        valance_type: 'No Valance',
        valance_length_mm: '',
        valance_summary: '',
        dispatch_type: calcSpecState.dispatchType || '',
        frame_color: '-',
        fabric_spec: '-',
        motor_type: '-',
        control_side: 'N/A',
        selected_brackets: [],
        brackets_summary: '',
        sensors_summary: '',
        led_summary: 'No LED',
        qty,
        unit_price: unitPrice,
        discount_percent: discPct,
        discount_amount: discountAmount,
        subtotal: netSubtotal,
        gst: gstAmount,
        total_amount: totalAmount,
        po_reference: document.getElementById('ordPoRef')?.value.trim() || '',
        notes: notesVal
    };
}

function updatePartsLivePriceBox() {
    const box = document.getElementById('ordPartsLivePriceBox');
    if (!box) return null;
    const item = buildCurrentPartsOrderItem();
    const fmt = (n) => Number(n || 0).toLocaleString('en-AU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const tierLabel = item.part_price_tier === 'retail' ? 'Retail Price' : 'Whole Price';
    box.innerHTML = `
        <div style="font-size:12.5px;font-weight:800;color:#0f172a;margin-bottom:10px;padding-bottom:8px;border-bottom:1px solid #e2e8f0;display:flex;justify-content:space-between;align-items:center;">
            <span>${tOrders('PARTS PRICE SUMMARY', '파트 단품 금액 요약')}</span>
            <span style="padding:2px 8px;border-radius:999px;background:#eff6ff;color:#1d4ed8;font-size:11px;font-weight:800;">${tierLabel}</span>
        </div>
        <div style="font-size:12.5px;display:flex;flex-direction:column;gap:7px;">
            <div style="display:flex;justify-content:space-between;gap:8px;">
                <span style="color:#64748b;font-weight:600;">${tOrders('Part:', '선택 파트:')}</span>
                <strong style="color:#0f172a;text-align:right;">${escapeOrdersHtml(item.product_model)}</strong>
            </div>
            <div style="display:flex;justify-content:space-between;">
                <span style="color:#64748b;font-weight:600;">${tOrders('Unit Price × Qty:', '단가 × 수량:')}</span>
                <strong style="font-family:'JetBrains Mono','Consolas',monospace;">$${fmt(item.unit_price)} × ${item.qty}</strong>
            </div>
            ${item.discount_percent > 0 ? `
                <div style="display:flex;justify-content:space-between;color:#dc2626;">
                    <span style="font-weight:600;">${tOrders(`Discount (${item.discount_percent}%):`, `할인 (${item.discount_percent}%):`)}</span>
                    <strong style="font-family:'JetBrains Mono','Consolas',monospace;">-$${fmt(item.discount_amount)}</strong>
                </div>
            ` : ''}
            <div style="border-top:1px dashed #cbd5e1;padding-top:7px;display:flex;justify-content:space-between;">
                <span style="color:#334155;font-weight:700;">Ex-GST Subtotal:</span>
                <strong style="font-family:'JetBrains Mono','Consolas',monospace;">$${fmt(item.subtotal)}</strong>
            </div>
            <div style="display:flex;justify-content:space-between;">
                <span style="color:#334155;font-weight:700;">GST (10%):</span>
                <strong style="font-family:'JetBrains Mono','Consolas',monospace;">$${fmt(item.gst)}</strong>
            </div>
            <div style="border-top:1.5px solid #0f172a;padding-top:8px;margin-top:2px;display:flex;justify-content:space-between;align-items:center;">
                <span style="font-size:13.5px;font-weight:800;color:#0f172a;">Total ($AUD):</span>
                <strong style="font-size:18px;font-weight:900;color:#1d4ed8;font-family:'JetBrains Mono','Consolas',monospace;">$${fmt(item.total_amount)}</strong>
            </div>
        </div>
    `;
    return item;
}

function renderPartsPickerSection() {
    const wrap = document.getElementById('productSpecPartsSection');
    if (!wrap) return;
    const allActive = getAvailablePartItemsForOrders();
    if (allActive.length > 0 && !calcSpecState.partsCustomName) {
        selectPartItemIntoPartsState(calcSpecState.partsPartNo || allActive[0].part_no, false);
    }

    const q = String(calcSpecState.partsSearchQuery || '').trim().toLowerCase();
    const filtered = allActive.filter(it => {
        if (!q) return true;
        return `${it.part_no} ${it.name}`.toLowerCase().includes(q);
    });
    const tier = calcSpecState.partsPriceTier === 'retail' ? 'retail' : 'whole';
    const isEdit = Boolean(editingOrderId && editingOrderData);
    const isPortal = isPortalOrderMode();
    const fmt2 = (n) => Number(n || 0).toLocaleString('en-AU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

    const renderPartRows = (list) => list.length === 0
        ? `<tr><td colspan="4" style="text-align:center;padding:22px;color:#64748b;">${tOrders('No active parts match your search.', '검색 조건에 맞는 파트 품목이 없습니다.')}</td></tr>`
        : list.map(it => {
            const isSel = String(it.part_no) === String(calcSpecState.partsPartNo);
            return `
                <tr class="ord-parts-item-row" data-part-no="${escapeOrdersHtml(it.part_no)}" style="cursor:pointer;background:${isSel ? '#dbeafe' : '#ffffff'};font-weight:${isSel ? '800' : '500'};">
                    <td style="padding:7px 10px;font-family:'JetBrains Mono','Consolas',monospace;font-weight:800;color:#1e40af;white-space:nowrap;">#${escapeOrdersHtml(it.part_no)}</td>
                    <td style="padding:7px 10px;color:#0f172a;">${escapeOrdersHtml(it.name)}</td>
                    <td style="padding:7px 10px;text-align:right;font-family:'JetBrains Mono','Consolas',monospace;color:${tier === 'whole' ? '#0f172a' : '#94a3b8'};font-weight:${tier === 'whole' ? '800' : '500'};white-space:nowrap;">$${fmt2(it.whole_price)}</td>
                    <td style="padding:7px 10px;text-align:right;font-family:'JetBrains Mono','Consolas',monospace;color:${tier === 'retail' ? '#1d4ed8' : '#94a3b8'};font-weight:${tier === 'retail' ? '800' : '500'};white-space:nowrap;">$${fmt2(it.retail_price)}</td>
                </tr>
            `;
        }).join('');

    wrap.innerHTML = `
        <div style="padding-bottom:12px;margin-bottom:14px;border-bottom:1px solid #e2e8f0;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
            <div>
                <div style="font-size:13.5px;font-weight:800;color:#0f172a;letter-spacing:0.2px;">
                    ${tOrders('PARTS — SPARE PARTS CATALOG (Settings → 6. Part Management)', 'PARTS — 파트 단품 선택 (Settings → 6. Part Management 연동)')}
                </div>
                <div style="font-size:12px;color:#64748b;margin-top:2px;">
                    ${tOrders('Select any Part below (Part No. 1~760). Price auto-loads from Whole / Retail Price and can be customized per line.', '아래 파트 리스트(Part No. 1~760)에서 품목을 선택하면 도매/소매 단가가 자동 입력되며 필요 시 직접 수정할 수 있습니다.')}
                </div>
            </div>
            ${isPortal ? '' : `
            <div style="display:flex;align-items:center;gap:6px;">
                <span style="font-size:11.5px;font-weight:700;color:#475569;">${tOrders('Price Tier:', '적용 단가:')}</span>
                <button type="button" class="ord-pill-btn ord-parts-tier-btn ${tier === 'whole' ? 'active' : ''}" data-tier="whole" style="padding:5px 12px;font-size:12px;">Whole Price</button>
                <button type="button" class="ord-pill-btn ord-parts-tier-btn ${tier === 'retail' ? 'active' : ''}" data-tier="retail" style="padding:5px 12px;font-size:12px;">Retail Price</button>
            </div>
            `}
        </div>

        <div class="ord-spec-2col-grid">
            <div style="display:flex;flex-direction:column;gap:14px;min-width:0;">
                <div style="border:1px solid #cbd5e1;border-radius:8px;background:#ffffff;padding:12px 14px;">
                    <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:10px;flex-wrap:wrap;">
                        <input type="text" id="ordPartsSearchInput" value="${escapeOrdersHtml(calcSpecState.partsSearchQuery || '')}" placeholder="${tOrders('Search Part No. (1~760) or Part Name (Bracket, Arm, Roller, Motor, Remote...)', 'Part No. (1~760) 또는 파트명 검색 (Bracket, Arm, Roller, Motor, Remote...)')}" style="flex:1;min-width:220px;padding:8px 12px;border:1px solid #94a3b8;border-radius:6px;font-size:13px;">
                        <span id="ordPartsMatchCount" style="font-size:12px;font-weight:700;color:#475569;white-space:nowrap;">${filtered.length} / ${allActive.length} ${tOrders('Active', '활성')}</span>
                    </div>
                    <div style="max-height:280px;overflow-y:auto;border:1px solid #e2e8f0;border-radius:6px;">
                        <table class="erp-table" style="font-size:12px;margin:0;">
                            <thead style="position:sticky;top:0;background:#f8fafc;z-index:1;">
                                <tr>
                                    <th style="width:86px;">Part No.</th>
                                    <th>Part Name</th>
                                    <th class="text-right" style="width:110px;">Whole ($)</th>
                                    <th class="text-right" style="width:110px;">Retail ($)</th>
                                </tr>
                            </thead>
                            <tbody id="ordPartsTableBody">
                                ${renderPartRows(filtered)}
                            </tbody>
                        </table>
                    </div>
                </div>

                <div style="border:1.5px solid #93c5fd;border-radius:8px;background:#f8fbff;padding:14px;">
                    <div style="font-size:12px;font-weight:800;color:#1e40af;margin-bottom:10px;">
                        ${tOrders('SELECTED PART SPECIFICATION & PRICING', '선택된 파트 품목 상세 및 금액 설정')}
                    </div>
                    <div style="display:grid;grid-template-columns:100px 2.3fr 130px 100px 95px;gap:10px;align-items:end;">
                        <div>
                            <label style="display:block;font-size:11px;font-weight:700;color:#475569;margin-bottom:4px;">Part No.</label>
                            <input type="text" id="ordPartsNoDisplay" readonly value="#${escapeOrdersHtml(calcSpecState.partsPartNo || '1')}" style="width:100%;padding:8px 10px;border:1px solid #cbd5e1;border-radius:6px;font-size:13px;font-family:'JetBrains Mono','Consolas',monospace;font-weight:800;background:#eff6ff;color:#1e40af;text-align:center;">
                        </div>
                        <div>
                            <label style="display:block;font-size:11px;font-weight:700;color:#475569;margin-bottom:4px;">Part Name *</label>
                            <input type="text" id="ordPartsCustomName" value="${escapeOrdersHtml(calcSpecState.partsCustomName || '')}" placeholder="${tOrders('Enter part name...', '파트명 입력...')}" style="width:100%;padding:8px 10px;border:1px solid #cbd5e1;border-radius:6px;font-size:13px;font-weight:700;background:#fff;color:#0f172a;">
                        </div>
                        <div>
                            <label style="display:block;font-size:11px;font-weight:700;color:#475569;margin-bottom:4px;">Unit Price ($ Ex-GST)</label>
                            <input type="number" step="0.01" id="ordPartsUnitPrice" ${isPortal ? 'readonly' : ''} value="${Number(calcSpecState.partsUnitPrice || 0).toFixed(2)}" style="width:100%;padding:8px 10px;border:1px solid #cbd5e1;border-radius:6px;font-size:13px;font-family:'JetBrains Mono','Consolas',monospace;font-weight:800;text-align:right;background:${isPortal ? '#f1f5f9' : '#fff'};">
                        </div>
                        <div>
                            <label style="display:block;font-size:11px;font-weight:700;color:#475569;margin-bottom:4px;">Qty / m</label>
                            <input type="number" step="0.1" min="0.01" id="ordPartsQty" value="${Number(calcSpecState.partsQty || 1)}" style="width:100%;padding:8px 8px;border:1px solid #cbd5e1;border-radius:6px;font-size:13px;font-family:'JetBrains Mono','Consolas',monospace;font-weight:800;text-align:center;background:#fff;">
                        </div>
                        <div>
                            <label style="display:block;font-size:11px;font-weight:700;color:#475569;margin-bottom:4px;">Disc (%)</label>
                            <input type="number" step="0.5" min="0" max="100" id="ordPartsDiscountPct" ${isPortal ? 'readonly' : ''} value="${Number(calcSpecState.partsDiscountPct || 0)}" style="width:100%;padding:8px 8px;border:1px solid #cbd5e1;border-radius:6px;font-size:13px;font-family:'JetBrains Mono','Consolas',monospace;font-weight:800;text-align:center;background:${isPortal ? '#f1f5f9' : '#fff'};">
                        </div>
                    </div>
                </div>

                <div id="ordPartsDispatchBox" style="border:1px solid #cbd5e1;border-radius:8px;background:#ffffff;padding:12px 14px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;">
                    <div>
                        <span style="font-size:12.5px;font-weight:800;color:#0f172a;">
                            ${tOrders('Dispatch Method', '수령 방식 선택 (Delivery / Pick Up)')} <span class="req">*</span>
                        </span>
                        <span id="ordPartsDispatchHint" style="font-size:11.5px;color:${calcSpecState.dispatchType ? '#059669' : '#dc2626'};font-weight:700;margin-left:8px;">
                            ${calcSpecState.dispatchType ? `✓ ${escapeOrdersHtml(calcSpecState.dispatchType)}` : tOrders('(Required)', '(필수 선택)')}
                        </span>
                    </div>
                    <div style="display:flex;gap:10px;">
                        <button type="button" class="ord-pill-btn ord-parts-dispatch-btn ${calcSpecState.dispatchType === 'Delivery' ? 'active' : ''}" data-dispatch="Delivery" style="min-width:128px;">🚚 Delivery</button>
                        <button type="button" class="ord-pill-btn ord-parts-dispatch-btn ${calcSpecState.dispatchType === 'Pick Up' ? 'active' : ''}" data-dispatch="Pick Up" style="min-width:128px;">🏭 Pick Up</button>
                    </div>
                </div>

                <div>
                    <label style="display:block;font-size:11.5px;font-weight:700;color:#334155;margin-bottom:5px;">${tOrders('Notes / Remarks', '비고 / 요청사항 메모')}</label>
                    <input type="text" id="ordPartsNotes" value="${escapeOrdersHtml(calcSpecState.partsNotes || '')}" placeholder="${tOrders('Optional part note (e.g. colour, left/right, cutting length)...', '추가 메모 (예: 색상, 좌/우, 컷팅 길이 등)...')}" style="width:100%;padding:8px 11px;border:1px solid #cbd5e1;border-radius:6px;font-size:12.5px;">
                </div>
            </div>

            <div class="ord-sticky-sidebar">
                <div id="ordPartsLivePriceBox" style="background:#ffffff;border:1px solid #cbd5e1;border-radius:8px;padding:14px 16px;margin-bottom:10px;box-shadow:0 1px 2px rgba(15,23,42,0.04);">
                </div>
                <button type="button" class="btn btn-primary" id="btnAddPartsLineItem" style="width:100%;margin-bottom:10px;justify-content:center;padding:10px 14px;background:linear-gradient(180deg, #0ea5e9 0%, #0284c7 100%);border-color:#0284c7;font-size:13.5px;font-weight:700;">
                    <span>+ ${isPortal ? 'Add This Part to Current Order (Multi-Item)' : tOrders('Add This Part to Current Sales# (Multi-Item Order)', '현재 Sales#에 이 파트 추가 (다중 품목 오더)')}</span>
                </button>
                ${isPortal ? `
                    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
                        <button type="button" class="btn btn-secondary" id="btnPortalPartsSaveDraft" style="justify-content:center;padding:10px 10px;font-size:12.5px;font-weight:800;border:1.5px solid #7c3aed;color:#6d28d9;background:#f5f3ff;">
                            💾 ${portalOrderContext.editingDraftId ? 'Update Draft' : 'Save Draft'}
                        </button>
                        <button type="button" class="btn btn-primary" id="btnPortalPartsSubmitQuote" style="justify-content:center;padding:10px 10px;font-size:12.5px;font-weight:800;background:linear-gradient(135deg,#059669,#10b981);border-color:#059669;">
                            📨 Submit (Quote)
                        </button>
                    </div>
                ` : `
                    <button type="button" class="btn btn-primary" id="btnSavePartsOrderOnly" style="width:100%;justify-content:center;padding:10px 14px;background:#1d4ed8;font-size:13.5px;font-weight:700;">
                        <span>${isEdit ? tOrders('Update Order', '오더 수정 저장') : tOrders('Save Order', '오더 저장')}</span>
                    </button>
                `}
            </div>
        </div>
    `;

    const bindRowClicks = () => {
        wrap.querySelectorAll('.ord-parts-item-row').forEach(tr => {
            tr.addEventListener('click', () => {
                const no = tr.getAttribute('data-part-no');
                if (!no) return;
                selectPartItemIntoPartsState(no, false);
                renderPartsPickerSection();
            });
        });
    };
    bindRowClicks();

    const searchInp = document.getElementById('ordPartsSearchInput');
    if (searchInp) {
        searchInp.addEventListener('input', () => {
            calcSpecState.partsSearchQuery = searchInp.value;
            const list = getAvailablePartItemsForOrders();
            const q2 = searchInp.value.trim().toLowerCase();
            const sub = list.filter(it => !q2 || `${it.part_no} ${it.name}`.toLowerCase().includes(q2));
            const tbody = document.getElementById('ordPartsTableBody');
            const cnt = document.getElementById('ordPartsMatchCount');
            if (cnt) cnt.textContent = `${sub.length} / ${list.length} ${tOrders('Active', '활성')}`;
            if (tbody) {
                tbody.innerHTML = renderPartRows(sub);
                bindRowClicks();
            }
        });
    }

    wrap.querySelectorAll('.ord-parts-tier-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const nextTier = btn.getAttribute('data-tier') === 'retail' ? 'retail' : 'whole';
            calcSpecState.partsPriceTier = nextTier;
            selectPartItemIntoPartsState(calcSpecState.partsPartNo, false);
            renderPartsPickerSection();
        });
    });

    ['ordPartsCustomName', 'ordPartsUnitPrice', 'ordPartsQty', 'ordPartsDiscountPct', 'ordPartsNotes'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.addEventListener('input', updatePartsLivePriceBox);
    });

    wrap.querySelectorAll('.ord-parts-dispatch-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const disp = btn.getAttribute('data-dispatch');
            if (!disp) return;
            calcSpecState.dispatchType = disp;
            document.querySelectorAll('.ord-dispatch-btn, .ord-others-dispatch-btn, .ord-parts-dispatch-btn').forEach(b => {
                b.classList.toggle('active', b.dataset.dispatch === disp);
            });
            ['ordDispatchReqHint', 'ordOthersDispatchHint', 'ordPartsDispatchHint'].forEach(hid => {
                const h = document.getElementById(hid);
                if (h) { h.style.color = '#059669'; h.textContent = `✓ ${disp}`; }
            });
            ['ordDispatchTypeBox', 'ordOthersDispatchBox', 'ordPartsDispatchBox'].forEach(bid => {
                const bEl = document.getElementById(bid);
                if (bEl) { bEl.style.borderColor = '#cbd5e1'; bEl.style.boxShadow = 'none'; }
            });
        });
    });

    const btnAddPart = document.getElementById('btnAddPartsLineItem');
    if (btnAddPart) {
        btnAddPart.addEventListener('click', () => {
            const item = buildCurrentPartsOrderItem();
            if (!item.part_name) {
                alert(tOrders('Please enter a part name or select a Part item.', '파트명을 입력하거나 파트 품목을 선택해주세요.'));
                return;
            }
            if (editingItemIdx !== null && currentSalesOrderItems[editingItemIdx] && currentSalesOrderItems[editingItemIdx].product_code === 'Parts') {
                currentSalesOrderItems[editingItemIdx] = {
                    ...currentSalesOrderItems[editingItemIdx],
                    ...item,
                    item_no: editingItemIdx + 1
                };
                editingItemIdx = null;
            } else {
                currentSalesOrderItems.push({
                    ...item,
                    item_no: currentSalesOrderItems.length + 1,
                    job_no: '',
                    production_stage: 'Order Confirmed'
                });
                editingItemIdx = null;
            }
            calcSpecState.partsNotes = '';
            const nEl = document.getElementById('ordPartsNotes');
            if (nEl) nEl.value = '';
            renderSalesOrderItemsListCard();
            const listCard = document.getElementById('salesOrderItemsListCard');
            if (listCard) listCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        });
    }

    const btnSaveParts = document.getElementById('btnSavePartsOrderOnly');
    if (btnSaveParts) {
        btnSaveParts.addEventListener('click', () => {
            createNewOrderRecord(false);
        });
    }
    document.getElementById('btnPortalPartsSaveDraft')?.addEventListener('click', () => handlePortalOrderAction('draft'));
    document.getElementById('btnPortalPartsSubmitQuote')?.addEventListener('click', () => handlePortalOrderAction('quote'));

    updatePartsLivePriceBox();
}

function getCalcDb() {
    return window.PRICE_CALC_DB || null;
}

function getCurrentCalcProductKey() {
    const s = calcSpecState;
    if (s.category === 'FAA') return s.faaModel;
    if (s.category === 'DROP A') return s.dropAModel;
    if (s.category === 'WINDOW AWNINGS') return s.windowAwningModel || 'window_sys2000_lockarm';
    if (s.category === 'SKIN ONLY') return s.skinModel || 'skin_oztech';
    if (s.category === 'OZTECH') return s.oztechModel;
    if (s.category === 'LOUVRE') return s.louvreModel;
    const db = getCalcDb();
    if (s.customModelByCat && s.customModelByCat[s.category] && db?.products?.[s.customModelByCat[s.category]]) {
        return s.customModelByCat[s.category];
    }
    const firstCustomKey = Object.keys(db?.products || {}).find(k => db.products[k]?.category === s.category && !db.products[k]?.hidden);
    return firstCustomKey || s.faaModel;
}

function getMappedDiscountProductCode() {
    const s = calcSpecState;
    if (s.category === 'FAA') return 'FAA';
    if (s.category === 'WINDOW AWNINGS') return 'WA';
    if (s.category === 'OZTECH') return 'OZTECH';
    if (s.category === 'LOUVRE') return 'Louvre';
    if (s.category === 'SKIN ONLY') {
        const sk = String(s.skinModel || 'skin_oztech').toLowerCase();
        if (sk.includes('oztech')) return 'OZTECH';
        if (sk.includes('faa')) return 'FAA';
        if (sk.includes('genius')) return 'Genius';
        if (sk.includes('wa')) return 'WA';
        return 'OZTECH';
    }
    if (s.category === 'DROP A') {
        if (s.dropAGroup === 'TRUSCREEN') return 'TruScreen';
        return 'Genius';
    }
    const db = getCalcDb();
    const catMeta = db?.categories?.[s.category];
    return (catMeta && catMeta.discountCode) ? catMeta.discountCode : (s.category || 'FAA');
}

function getActiveBracketsForCalc(product) {
    const db = getCalcDb();
    if (!db || !product) return [];
    if (calcSpecState.category === 'FAA') {
        const isMillennium = getCurrentCalcProductKey() === 'millennium';
        return (db.bracketsAndExtras || []).filter(b =>
            isMillennium ? b.id !== 'wall_mount_bracket' : b.id !== 'millennium_wall_bracket'
        );
    }
    if (calcSpecState.category === 'OZTECH') {
        const allowed = ['fascia_rafter_10', 'fascia_rafter_22', 'roof_tile_rafter'];
        return (db.bracketsAndExtras || []).filter(b => allowed.includes(b.id));
    }
    if ((calcSpecState.category === 'DROP A' && product.group === 'GENIUS') || calcSpecState.category === 'WINDOW AWNINGS') {
        return db.geniusBrackets || [];
    }
    return [];
}

function getActiveMotorsForCalc(product) {
    const db = getCalcDb();
    if (!db) return {};
    if (product && product.motors) return product.motors;
    return db.motors || {};
}

function getActiveSensorsForCalc(product, motorKey) {
    const db = getCalcDb();
    if (!db) return [];
    if (product && product.sensorAndRemotes) return product.sensorAndRemotes;
    let list = (db.sensorAndRemotes && db.sensorAndRemotes[motorKey]) ? db.sensorAndRemotes[motorKey] : [];
    if (product && product.excludeMotionSensors) {
        list = list.filter(s => !s.id.includes('motion'));
    }
    return list;
}

function renderNewOrderTabHtml(customers) {
    const isPortal = isPortalOrderMode();
    const isEdit = !isPortal && Boolean(editingOrderId && editingOrderData);
    const isPortalDraftEdit = isPortal && Boolean(portalOrderContext.editingDraftId);
    const portalCust = isPortal ? portalOrderContext.customer : null;
    const todayStr = (isEdit && editingOrderData.order_date)
        ? editingOrderData.order_date
        : formatAuDateDDMMYYYY(new Date());
    const salesNo = isPortal
        ? (isPortalDraftEdit ? (portalOrderContext.editingDraftNo || 'DRAFT') : 'NEW QUOTE')
        : (isEdit
            ? (editingOrderData.sales_no || editingOrderData.order_no)
            : (currentDraftSalesNo || computeNextSalesNumber(false)));
    const currentDocType = isPortal ? 'QUOTE' : (isEdit ? (editingOrderData.doc_type || 'QUOTE') : 'QUOTE');
    const docTheme = getDocTypeTheme(currentDocType);
    const poRefVal = (isEdit || isPortalDraftEdit) ? ((editingOrderData && editingOrderData.po_reference) || '') : '';
    const orderByVal = (isEdit || isPortalDraftEdit)
        ? ((editingOrderData && editingOrderData.order_by) || (portalCust?.contact_name || ''))
        : (portalCust?.contact_name || '');
    const editCustNameVal = isPortal ? (portalCust?.name || '') : (isEdit ? (editingOrderData.customer_name || '') : '');
    const editCustCardIdVal = isPortal ? (portalCust?.card_id || '') : (isEdit ? (editingOrderData.customer_card_id || '') : '');
    const editAddrTypeVal = isPortal ? (portalCust?.address_type || 'Office') : (isEdit ? (editingOrderData.address_type || '') : '');
    const editShipToVal = (isEdit || isPortalDraftEdit)
        ? ((editingOrderData && editingOrderData.ship_to) || '')
        : (isPortal ? [portalCust?.street, [portalCust?.suburb, portalCust?.state, portalCust?.postcode].filter(Boolean).join(' ')].filter(Boolean).join(', ') : '');
    const editEmailVal = isPortal ? (portalCust?.email || '') : (isEdit ? (editingOrderData.customer_email || '') : '');
    const invDateVal = currentDocType === 'INVOICE' ? todayStr : '-';

    return `
        <form id="newOrderForm" style="display:flex; flex-direction:column; gap:16px;">
            ${isPortalDraftEdit ? `
                <div style="background:#f5f3ff; border:2px solid #7c3aed; border-radius:8px; padding:12px 16px; display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:10px;">
                    <div style="font-size:13.5px; color:#5b21b6; font-weight:800;">
                        ✏️ Editing Private Draft: ${escapeOrdersHtml(portalOrderContext.editingDraftNo || '')} — Update specs/items below and click [Update Draft] or [Submit (Quote)].
                    </div>
                    <button type="button" class="btn-mini" id="btnPortalCancelDraftEdit" style="background:#fff; color:#dc2626; border-color:#fca5a5; font-weight:800; padding:6px 12px;">
                        ✕ Cancel Draft Edit
                    </button>
                </div>
            ` : ''}
            ${isEdit ? `
                <div style="background:#eff6ff; border:2px solid #2563eb; border-radius:8px; padding:12px 16px; display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:10px;">
                    <div style="font-size:13.5px; color:#1e3a8a; font-weight:800;">
                        ✏️ ${tOrders(
                            `EDITING ORDER: Sales# ${salesNo} (${editingOrderData.customer_name || ''}) — You can change Sales Type (e.g. QUOTE → ORDER), Customer, PO#, or Product Specs below and click [Update Order].`,
                            `오더 수정 모드: Sales# ${salesNo} (${editingOrderData.customer_name || ''}) — 오더 타입(PENDING / QUOTE / ORDER / INVOICE), 고객 정보, 제품 사양을 수정한 뒤 하단 [오더 수정 저장]을 누르세요.`
                        )}
                    </div>
                    <button type="button" class="btn-mini" id="btnCancelEditOrder" style="background:#fff; color:#dc2626; border-color:#fca5a5; font-weight:800; padding:6px 12px;">
                        ✕ ${tOrders('Cancel Edit (New Order)', '수정 취소 (신규 오더로 전환)')}
                    </button>
                </div>
            ` : ''}
            <!-- Top Row: Left = Customer Order Entry Box | Right = Select Order Category Box (Revealed on [Add New]) -->
            <div style="display:grid; grid-template-columns: minmax(0, 1.75fr) minmax(260px, 0.95fr); gap:16px; align-items:stretch;">
            <!-- Left Box: Compact Multi-Column Customer Order Entry Box (2~3 items per row) -->
            <div class="panel-card order-customer-entry-box" style="background:#ffffff; border:1px solid #cbd5e1; border-radius:8px; padding:16px 20px; box-shadow:0 1px 3px rgba(15,23,42,0.06);">
                <input type="hidden" id="ordCustomerSelect" value="${escapeOrdersHtml(editCustCardIdVal)}">

                <!-- Row 1: Order Type (PENDING / QUOTE / ORDER / INVOICE) | Sales# | Credit Limit | Balance -->
                <div style="display:grid; grid-template-columns: 1.1fr 1.1fr 1fr 1fr; gap:14px; align-items:center; padding-bottom:12px; margin-bottom:12px; border-bottom:1px solid #f1f5f9;">
                    <div style="display:flex; align-items:center; gap:8px;">
                        ${isPortal ? `
                            <input type="hidden" id="ordDocType" value="QUOTE">
                            <span style="flex:1; padding:6px 10px; border:1.5px solid #c084fc; border-radius:4px; font-weight:800; font-size:12.5px; color:#6b21a8; background:#f3e8ff; text-align:center;">ONLINE QUOTE</span>
                        ` : `
                            <span style="font-weight:700; color:#475569; font-size:13px;">1</span>
                            <select id="ordDocType" style="flex:1; padding:6px 10px; border:1.5px solid ${docTheme.border}; border-radius:4px; font-weight:800; font-size:13px; color:${docTheme.fg}; background:${docTheme.bg};">
                                <option value="PENDING" ${currentDocType === 'PENDING' ? 'selected' : ''}>PENDING</option>
                                <option value="QUOTE" ${currentDocType === 'QUOTE' ? 'selected' : ''}>QUOTE</option>
                                <option value="ORDER" ${currentDocType === 'ORDER' ? 'selected' : ''}>ORDER</option>
                                <option value="INVOICE" ${currentDocType === 'INVOICE' ? 'selected' : ''}>INVOICE</option>
                            </select>
                        `}
                    </div>

                    <div style="display:flex; align-items:center; gap:8px;">
                        <label for="ordSalesNo" style="font-weight:700; color:#334155; font-size:13px; white-space:nowrap; min-width:55px;">${isPortal ? 'Ref#' : 'Sales#'}</label>
                        <input type="text" id="ordSalesNo" value="${escapeOrdersHtml(salesNo)}" readonly style="flex:1; padding:6px 10px; border:1px solid #cbd5e1; border-radius:4px; font-size:13px; font-weight:700; background:#e9ecef; color:#1e293b;">
                    </div>

                    <div style="display:flex; align-items:center; gap:8px;">
                        <label for="ordCreditLimit" style="font-weight:600; color:#475569; font-size:12.5px; white-space:nowrap;">Credit Limit:</label>
                        <input type="text" id="ordCreditLimit" value="${isPortal ? Number(portalCust?.credit_limit || 0) : 0}" readonly style="flex:1; width:100%; padding:6px 10px; border:1px solid #94a3b8; border-radius:4px; font-size:13px; color:#0f172a; background:#f8fafc;">
                    </div>

                    <div style="display:flex; align-items:center; gap:8px;">
                        <label for="ordBalance" style="font-weight:600; color:#475569; font-size:12.5px; white-space:nowrap;">Balance:</label>
                        <input type="text" id="ordBalance" value="${isPortal ? Number(portalCust?.ar_balance || 0) : 0}" readonly style="flex:1; width:100%; padding:6px 10px; border:1px solid #94a3b8; border-radius:4px; font-size:13px; color:#0f172a; background:#f8fafc;">
                    </div>
                </div>

                <!-- Row 2: Customer (Search + Find) | CFNO (Card ID) | Type (Address Type) -->
                <div style="display:grid; grid-template-columns: 1.6fr 1fr 1fr; gap:14px; align-items:center; margin-bottom:12px;">
                    <div style="display:flex; align-items:center; gap:8px; position:relative;">
                        <label for="ordCustomerSearchInput" style="font-weight:600; color:#334155; font-size:13px; white-space:nowrap; min-width:72px;">Customer:</label>
                        <div style="position:relative; flex:1;">
                            <input type="text" id="ordCustomerSearchInput" autocomplete="off" ${isPortal ? 'readonly' : ''} value="${escapeOrdersHtml(editCustNameVal)}" placeholder="${tOrders('Type Customer Name or click Find...', '고객사명 검색 또는 Find 클릭...')}" style="width:100%; padding:6px 10px; border:1px solid ${isPortal ? '#cbd5e1' : '#64748b'}; border-radius:4px; font-size:13px; ${isPortal ? 'background:#f8fafc; font-weight:700; color:#0f172a;' : ''}">
                            ${isPortal ? '' : `
                            <div id="ordCustomerAutocompleteList" class="hidden" style="position:absolute; top:100%; left:0; right:0; z-index:350; background:#fff; border:1px solid #64748b; border-radius:4px; max-height:220px; overflow-y:auto; box-shadow:0 8px 20px rgba(15,23,42,0.18); margin-top:2px;">
                                <!-- Live matching Customer contacts -->
                            </div>
                            `}
                        </div>
                        ${isPortal ? '' : `<button type="button" id="btnFindCustomer" style="background:#006994; color:#ffffff; border:none; border-radius:4px; padding:6px 14px; font-size:13px; font-weight:700; cursor:pointer; white-space:nowrap;">Find</button>`}
                    </div>

                    <div style="display:flex; align-items:center; gap:8px;">
                        <label for="ordCfno" style="font-weight:600; color:#334155; font-size:13px; white-space:nowrap; min-width:50px;">CFNO:</label>
                        <input type="text" id="ordCfno" readonly value="${escapeOrdersHtml(editCustCardIdVal)}" placeholder="${tOrders('Auto Card ID', 'Card ID 자동입력')}" style="flex:1; width:100%; padding:6px 10px; border:1px solid #cbd5e1; border-radius:4px; font-size:13px; font-weight:600; background:#f8fafc; color:#0f172a;">
                    </div>

                    <div style="display:flex; align-items:center; gap:8px;">
                        <label for="ordAddressType" style="font-weight:600; color:#334155; font-size:13px; white-space:nowrap; min-width:45px;">Type:</label>
                        <input type="text" id="ordAddressType" readonly value="${escapeOrdersHtml(editAddrTypeVal)}" placeholder="${tOrders('Auto Address Type', '주소 Type 자동입력')}" style="flex:1; width:100%; padding:6px 10px; border:1px solid #cbd5e1; border-radius:4px; font-size:13px; background:#f8fafc; color:#0f172a;">
                    </div>
                </div>

                <!-- Row 3: Ship to | Date | E-mail -->
                <div style="display:grid; grid-template-columns: 1.6fr 1fr 1fr; gap:14px; align-items:start; margin-bottom:12px;">
                    <div style="display:flex; align-items:flex-start; gap:8px;">
                        <label for="ordShipTo" style="font-weight:600; color:#334155; font-size:13px; white-space:nowrap; min-width:72px; padding-top:5px;">Ship to:</label>
                        <textarea id="ordShipTo" rows="2" placeholder="${tOrders('Auto-loaded customer shipping address...', '고객사 배송지 주소 자동 입력...')}" style="flex:1; width:100%; padding:6px 10px; border:1px solid #94a3b8; border-radius:4px; font-size:13px; resize:vertical;">${escapeOrdersHtml(editShipToVal)}</textarea>
                    </div>

                    <div style="display:flex; align-items:center; gap:8px; padding-top:2px;">
                        <label for="ordDateInput" style="font-weight:600; color:#334155; font-size:13px; white-space:nowrap; min-width:50px;">Date:</label>
                        <input type="text" id="ordDateInput" value="${escapeOrdersHtml(todayStr)}" ${isPortal ? 'readonly' : ''} style="flex:1; width:100%; padding:6px 10px; border:1px solid #94a3b8; border-radius:4px; font-size:13px; color:#0f172a; ${isPortal ? 'background:#f8fafc;' : ''}">
                    </div>

                    <div style="display:flex; align-items:center; gap:8px; padding-top:6px;">
                        <label style="font-weight:600; color:#334155; font-size:13px; white-space:nowrap; min-width:45px;">E-mail:</label>
                        <a href="${editEmailVal ? `mailto:${escapeOrdersHtml(editEmailVal)}` : '#'}" id="ordCustomerEmailLink" style="color:#0284c7; font-size:13px; font-weight:600; text-decoration:none; word-break:break-all;">${escapeOrdersHtml(editEmailVal || 'e-mail')}</a>
                    </div>
                </div>

                <!-- Row 4: Customer PO# | Order by | Invoice Date & [Add New] Button -->
                <div style="display:grid; grid-template-columns: ${isPortal ? '1.2fr 1fr auto' : '1.2fr 1fr 0.8fr auto'}; gap:14px; align-items:center;">
                    <div style="display:flex; align-items:center; gap:8px;">
                        <label for="ordPoRef" style="font-weight:600; color:#334155; font-size:13px; white-space:nowrap; min-width:72px;">Customer PO#</label>
                        <input type="text" id="ordPoRef" value="${escapeOrdersHtml(poRefVal)}" placeholder="${tOrders('PO Reference', '고객 PO 번호')}" style="flex:1; width:100%; padding:6px 10px; border:1px solid #cbd5e1; border-radius:4px; font-size:13px;">
                    </div>

                    <div style="display:flex; align-items:center; gap:8px;">
                        <label for="ordOrderBy" style="font-weight:600; color:#334155; font-size:13px; white-space:nowrap; min-width:65px;">Order by :</label>
                        <input type="text" id="ordOrderBy" value="${escapeOrdersHtml(orderByVal)}" placeholder="${tOrders('Contact person', '주문자명')}" style="flex:1; width:100%; padding:6px 10px; border:1px solid #cbd5e1; border-radius:4px; font-size:13px;">
                    </div>

                    ${isPortal ? '' : `
                    <div style="display:flex; align-items:center; gap:6px;">
                        <label style="font-weight:600; color:#334155; font-size:13px; white-space:nowrap;">Invoice Date:</label>
                        <span id="ordInvoiceDateDisplay" style="font-size:13px; font-weight:600; color:#0f172a;">${escapeOrdersHtml(invDateVal)}</span>
                    </div>
                    `}

                    <div style="display:flex; align-items:center; gap:10px; justify-content:flex-end;">
                        <small id="ordSelectedCustomerHint" style="color:#64748b; font-size:12px; white-space:nowrap;">${(isPortal || (isEdit && (editCustNameVal || editCustCardIdVal))) ? `<span style="color:#059669; font-weight:700;">✓ ${escapeOrdersHtml(editCustNameVal)}${editCustCardIdVal ? ` (${escapeOrdersHtml(editCustCardIdVal)})` : ''}</span>` : tOrders('Select a Customer above', '상단에서 고객 선택')}</small>
                        ${isPortal ? '' : `<button type="button" id="btnAddNewOrder" class="btn-jelly-add-new">Add New</button>`}
                    </div>
                </div>
            </div>

            <!-- Right Box: Order Kind Radio-Button Selector (Revealed on the right side when [Add New] is clicked) -->
            <div id="orderKindSelectorSection" class="panel-card ord-kind-jelly-panel ${calcSpecState.isAddNewOpened ? '' : 'hidden'}" role="radiogroup" aria-label="Select Order Category" style="background:#ffffff; border:1px solid #cbd5e1; padding:16px 18px; box-shadow:0 1px 3px rgba(15,23,42,0.06); display:flex; flex-direction:column; justify-content:center;">
                <div style="font-size:12.5px; font-weight:800; color:#334155; margin-bottom:10px;">
                    ${tOrders('Select Order Category:', '진행할 오더 종류 선택:')}
                </div>
                <div style="display:grid; grid-template-columns: repeat(2, 1fr); gap:8px;">
                    ${ORDER_KIND_OPTIONS.map(opt => {
                        const isSelected = calcSpecState.orderKind === opt.key;
                        return `
                            <button type="button" role="radio" aria-checked="${isSelected ? 'true' : 'false'}" class="ord-kind-btn ${isSelected ? 'is-selected' : ''}" data-kind="${opt.key}">
                                <span>${tOrders(opt.label_en, opt.label_ko)}</span>
                            </button>
                        `;
                    }).join('')}
                </div>
            </div>
            </div>

            <!-- Shared Multi-Product / Upgrade Line Items List under Current Sales# (Always visible right above builder) -->
            <div id="salesOrderItemsListCard" style="margin-bottom:14px;">
                <!-- Populated dynamically by renderSalesOrderItemsListCard() -->
            </div>

            <!-- Placeholder when a non-calculator order kind (#3 Re-Service) is selected -->
            <div id="otherOrderKindPlaceholder" class="panel-card ${(calcSpecState.isAddNewOpened && calcSpecState.orderKind && calcSpecState.orderKind !== 'full_set' && calcSpecState.orderKind !== 'kit_only' && calcSpecState.orderKind !== 'skin_only' && calcSpecState.orderKind !== 'parts' && calcSpecState.orderKind !== 'others') ? '' : 'hidden'}" style="background:#f8fafc; border:1px dashed #94a3b8; border-radius:8px; padding:18px 20px; color:#334155; font-size:13.5px;">
                <strong id="otherOrderKindTitle" style="color:#0f172a;">
                    ${escapeOrdersHtml((ORDER_KIND_OPTIONS.find(o => o.key === calcSpecState.orderKind)?.label_en) || '')}
                </strong>
                <span style="margin-left:8px; color:#64748b;">
                    ${tOrders('selected. (PRODUCT SPECIFICATION is activated for "Awning Full Set", "Kit Only", "Skin Only", "Parts", or "Others".)', '선택됨. (현재 "1. 완제품", "2. 키트제품", "4. 원단만(Skin Only)", "5. Parts (파트)", "6. Others (업그레이드)" 선택 시 입력 폼이 활성화됩니다.)')}
                </span>
            </div>

            <!-- Spare Parts Order Builder (Activated when "Parts" is selected) -->
            <div id="productSpecPartsSection" class="panel-card price-summary-card ${(calcSpecState.isAddNewOpened && calcSpecState.orderKind === 'parts') ? '' : 'hidden'}" style="background:#fff; border:1px solid #cbd5e1; border-radius:10px; padding:18px 22px; box-shadow:0 2px 8px rgba(15,23,42,0.06);">
                <!-- Populated dynamically by renderPartsPickerSection() -->
            </div>

            <!-- Others / Upgrade Items Order Builder (Activated when "Others" is selected) -->
            <div id="productSpecOthersSection" class="panel-card price-summary-card ${(calcSpecState.isAddNewOpened && calcSpecState.orderKind === 'others') ? '' : 'hidden'}" style="background:#fff; border:1px solid #cbd5e1; border-radius:10px; padding:18px 22px; box-shadow:0 2px 8px rgba(15,23,42,0.06);">
                <!-- Populated dynamically by renderOthersUpgradePickerSection() -->
            </div>

            <!-- Bottom Section: System Price Calculator + Product Spec & Job Sheet Builder (Activated for "Awning Full Set", "Kit Only", and "Skin Only") -->
            <div id="productSpecFullSetSection" class="panel-card price-summary-card ${(calcSpecState.isAddNewOpened && (calcSpecState.orderKind === 'full_set' || calcSpecState.orderKind === 'kit_only' || calcSpecState.orderKind === 'skin_only')) ? '' : 'hidden'}" style="background:#fff; border:1px solid #cbd5e1; border-radius:10px; padding:18px 22px; box-shadow:0 2px 8px rgba(15,23,42,0.06);">
                <div style="padding-bottom:12px; margin-bottom:16px; border-bottom:1px solid #e2e8f0;">
                    <div id="productSpecSectionTitle" style="font-size:13.5px; font-weight:800; color:#0f172a; letter-spacing:0.2px;">
                        ${calcSpecState.orderKind === 'kit_only'
                            ? tOrders('PRODUCT SPECIFICATION & PRICE CALCULATOR (Folding Arm Awning Kit Only)', 'PRODUCT SPECIFICATION & PRICE CALCULATOR (Folding Arm Awning Kit Only)')
                            : (calcSpecState.orderKind === 'skin_only'
                                ? tOrders('PRODUCT SPECIFICATION & PRICE CALCULATOR (Awning Skin Only)', 'PRODUCT SPECIFICATION & PRICE CALCULATOR (Awning Skin Only)')
                                : tOrders('PRODUCT SPECIFICATION & PRICE CALCULATOR (Awning Full Set)', 'PRODUCT SPECIFICATION & PRICE CALCULATOR (Awning Full Set)'))
                        }
                    </div>
                </div>

                <input type="hidden" id="ordDiscountPercent" value="${isEdit && editingOrderData.discount_percent !== undefined ? escapeOrdersHtml(editingOrderData.discount_percent) : '0'}">

                <div class="ord-spec-2col-grid">
                    <!-- Left Column: Step 1 ~ Step 5 + Additional Brackets & Extras + Factory Notes -->
                    <div style="display:flex; flex-direction:column; gap:14px; min-width:0;">
                        <!-- STEP 1. SYSTEM -->
                        <div class="ord-step-block" style="margin-bottom:2px;">
                            <div class="ord-step-heading">STEP 1. SYSTEM</div>
                            <div id="calcCategoryTabs" style="display:flex; gap:8px; flex-wrap:wrap;">
                                ${getDynamicFullSetCategories().map(catObj => {
                                    const hiddenInKit = calcSpecState.orderKind === 'kit_only' && catObj.key !== 'FAA';
                                    const hiddenInSkin = calcSpecState.orderKind === 'skin_only' && catObj.key !== 'SKIN ONLY';
                                    return `
                                        <button type="button" class="calc-cat-btn ord-sys-btn ${calcSpecState.category === catObj.key ? 'active' : ''} ${(hiddenInKit || hiddenInSkin) ? 'hidden' : ''}" data-cat="${escapeOrdersHtml(catObj.key)}">
                                            ${escapeOrdersHtml(catObj.label)}
                                        </button>
                                    `;
                                }).join('')}
                            </div>
                        </div>

                        <!-- Dynamic Category/Model/Size/Options Container (STEP 2 ~ STEP 5) -->
                        <div id="calcSpecControlsContainer">
                            <!-- Populated dynamically by renderCalcSpecControls() -->
                        </div>

                        <!-- Additional Brackets & Extras (Multi-Select + Qty) -->
                        <div id="calcBracketsBox" style="border:1px solid #cbd5e1; border-radius:8px; background:#ffffff; padding:14px;">
                            <!-- Populated dynamically by renderCalcBracketsBox() -->
                        </div>

                        <!-- Mandatory Dispatch Type Selector (Delivery vs Pick Up) -->
                        <div id="ordDispatchTypeBox" style="border:1px solid #cbd5e1; border-radius:8px; background:#ffffff; padding:12px 14px; display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:10px;">
                            <div>
                                <span style="font-size:12.5px; font-weight:800; color:#0f172a;">
                                    ${tOrders('Dispatch Method', '수령 방식 선택 (Delivery / Pick Up)')} <span class="req">*</span>
                                </span>
                                <span id="ordDispatchReqHint" style="font-size:11.5px; color:${calcSpecState.dispatchType ? '#059669' : '#dc2626'}; font-weight:700; margin-left:8px;">
                                    ${calcSpecState.dispatchType
                                        ? `✓ ${escapeOrdersHtml(calcSpecState.dispatchType)}`
                                        : tOrders('(Required)', '(필수 선택)')}
                                </span>
                            </div>
                            <div role="radiogroup" aria-label="Dispatch Method" style="display:flex; gap:10px;">
                                <button type="button" role="radio" aria-checked="${calcSpecState.dispatchType === 'Delivery' ? 'true' : 'false'}" class="ord-pill-btn ord-dispatch-btn ${calcSpecState.dispatchType === 'Delivery' ? 'active' : ''}" data-dispatch="Delivery" style="min-width:128px;">
                                    🚚 Delivery
                                </button>
                                <button type="button" role="radio" aria-checked="${calcSpecState.dispatchType === 'Pick Up' ? 'true' : 'false'}" class="ord-pill-btn ord-dispatch-btn ${calcSpecState.dispatchType === 'Pick Up' ? 'active' : ''}" data-dispatch="Pick Up" style="min-width:128px;">
                                    🏭 Pick Up
                                </button>
                            </div>
                        </div>

                        <div>
                            <label style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:5px;">${tOrders('Factory / Installation Notes', '공장 제작/시공 특이사항 메모')}</label>
                            <input type="text" id="ordNotes" value="${isEdit ? escapeOrdersHtml(stripAutoAppendedOrderNotes((editingItemIdx !== null && currentSalesOrderItems[editingItemIdx]?.notes) || editingOrderData.notes || '')) : ''}" placeholder="${tOrders('Special Factory / Delivery Notes...', '공장 제작/시공 특이사항 메모...')}" style="width:100%; padding:8px 11px; border:1px solid #cbd5e1; border-radius:6px; font-size:12.5px;">
                        </div>
                    </div>

                    <!-- Right Column: Sticky Customer Info, Discount Rate, Live Price Breakdown & Save Actions -->
                    <div id="ordStickyRightSidebar" class="ord-sticky-sidebar">
                        <!-- Customer Info & Registered Product Discounts Card -->
                        <div id="ordCustomerDiscountBanner" style="${isPortal ? 'display:none;' : ''}background:#ffffff; border:1px solid #cbd5e1; border-radius:8px; padding:12px 14px; margin-bottom:12px; font-size:12px; box-shadow:0 1px 2px rgba(15,23,42,0.04);">
                            <!-- Populated dynamically -->
                        </div>

                        <!-- Itemized System Price Breakdown Card -->
                        <div id="ordLivePriceBox" style="background:#ffffff; border:1px solid #cbd5e1; border-radius:8px; padding:14px 16px; margin-bottom:10px; box-shadow:0 1px 2px rgba(15,23,42,0.04);">
                            <!-- Populated dynamically -->
                        </div>

                        <div id="ordBomPreviewBox" class="hidden"></div>

                        <!-- Add Product to Current Sales# Button (Supports multiple products per single Sales#) -->
                        <button type="button" class="btn btn-primary" id="btnAddProductLineItem" style="width:100%; margin-bottom:10px; justify-content:center; padding:10px 14px; background:linear-gradient(180deg, #0ea5e9 0%, #0284c7 100%); border-color:#0284c7; font-size:13.5px; font-weight:700;">
                            <span>+ ${isPortal ? 'Add This Product to Current Order (Multi-Product)' : tOrders('Add This Product to Current Sales# (Multi-Product Order)', '현재 Sales#에 이 제품 추가 (다중 제품 오더)')}</span>
                        </button>

                        ${isPortal ? `
                            <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
                                <button type="button" class="btn btn-secondary" id="btnPortalErpSaveDraft" style="justify-content:center; padding:10px 10px; font-size:12.5px; font-weight:800; border:1.5px solid #7c3aed; color:#6d28d9; background:#f5f3ff;">
                                    💾 ${isPortalDraftEdit ? 'Update Draft' : 'Save as Draft'}
                                </button>
                                <button type="button" class="btn btn-primary" id="btnPortalErpSubmitQuote" style="justify-content:center; padding:10px 10px; font-size:12.5px; font-weight:800; background:linear-gradient(135deg,#059669,#10b981); border-color:#059669;">
                                    📨 Submit (Quote)
                                </button>
                            </div>
                        ` : `
                            <div style="display:flex;">
                                <button type="button" class="btn btn-primary" id="btnSaveOrderOnly" style="width:100%; justify-content:center; padding:10px 14px; background:#1d4ed8; font-size:13.5px; font-weight:700;">
                                    <i data-lucide="save"></i>
                                    <span>${isEdit ? tOrders('Update Order', '오더 수정 저장') : tOrders('Save Order', '오더 저장')}</span>
                                </button>
                            </div>
                        `}
                    </div>
                </div>
            </div>
        </form>
    `;
}

function applySelectedCustomerToOrderForm(customerOrCardId, fallbackOrderData = null) {
    let customer = customerOrCardId;
    if (typeof customerOrCardId === 'string') {
        const targetId = customerOrCardId.trim();
        customer = findCustomerContactForOrder(targetId, fallbackOrderData?.customer_name || '')
            || (window.ContactsModule && typeof window.ContactsModule.getCustomerByCardId === 'function'
                ? window.ContactsModule.getCustomerByCardId(targetId)
                : null);
    }
    if (!customer) return;

    const custHidden = document.getElementById('ordCustomerSelect');
    const custSearch = document.getElementById('ordCustomerSearchInput');
    const cfnoInput = document.getElementById('ordCfno');
    const addrTypeInput = document.getElementById('ordAddressType');
    const shipToInput = document.getElementById('ordShipTo');
    const creditLimitInput = document.getElementById('ordCreditLimit');
    const balanceInput = document.getElementById('ordBalance');
    const emailLink = document.getElementById('ordCustomerEmailLink');
    const orderByInput = document.getElementById('ordOrderBy');
    const hintEl = document.getElementById('ordSelectedCustomerHint');
    const autoList = document.getElementById('ordCustomerAutocompleteList');

    if (custHidden) custHidden.value = customer.card_id || '';
    if (custSearch) custSearch.value = customer.name || '';
    if (cfnoInput) cfnoInput.value = customer.card_id || '';
    if (addrTypeInput) addrTypeInput.value = customer.address_type || 'Office';

    const formattedAddress = [
        customer.street,
        [customer.suburb, customer.state, customer.postcode].filter(Boolean).join(' ')
    ].filter(Boolean).join(', ') || customer.address || customer.remark || '';

    if (shipToInput) shipToInput.value = formattedAddress;
    if (creditLimitInput) creditLimitInput.value = Number(customer.credit_limit || 0);
    if (balanceInput) balanceInput.value = Number(customer.ar_balance || 0);

    if (emailLink) {
        const emailAddr = (customer.email || '').trim();
        emailLink.textContent = emailAddr || 'e-mail';
        emailLink.href = emailAddr ? `mailto:${emailAddr}` : '#';
    }

    if (orderByInput) {
        orderByInput.value = customer.contact_name || '';
    }

    if (hintEl) {
        hintEl.innerHTML = `<span style="color:#059669; font-weight:700;">✓ ${escapeOrdersHtml(customer.name)} (${escapeOrdersHtml(customer.card_id)})</span>`;
    }

    if (autoList) autoList.classList.add('hidden');
    // Auto-select Wholesale vs Retail price tier for Others / Parts based on Customer Card Type
    const autoTier = resolveDefaultOthersPriceTierForCustomer(customer);
    if (calcSpecState.othersPriceTier !== autoTier) {
        calcSpecState.othersPriceTier = autoTier;
        if (calcSpecState.orderKind === 'others') {
            selectUpgradeItemIntoOthersState(calcSpecState.othersUpgradeNo, false);
            renderOthersUpgradePickerSection();
        }
    }
    if (calcSpecState.partsPriceTier !== autoTier) {
        calcSpecState.partsPriceTier = autoTier;
        if (calcSpecState.orderKind === 'parts') {
            selectPartItemIntoPartsState(calcSpecState.partsPartNo, false);
            renderPartsPickerSection();
        }
    }
    recalculateNewOrderForm('customer');
}

function renderCustomerAutocompleteDropdown(queryText = '') {
    const autoList = document.getElementById('ordCustomerAutocompleteList');
    if (!autoList) return;

    const customers = getOnlyCustomerContacts();
    const q = String(queryText || '').trim().toLowerCase();

    const matches = customers.filter(c => {
        if (!q) return true;
        const hay = `${c.name || ''} ${c.card_id || ''} ${c.contact_name || ''} ${c.phone || ''} ${c.suburb || ''}`.toLowerCase();
        return hay.includes(q);
    });

    if (matches.length === 0) {
        autoList.innerHTML = `
            <div style="padding:10px 12px; font-size:12.5px; color:#64748b;">
                ${customers.length === 0
                    ? tOrders('No Customer contacts registered in Contacts yet. Please add a Customer in 1. Contacts.', '등록된 Customer 거래처가 없습니다. 1. Contacts에서 Customer를 먼저 등록해주세요.')
                    : tOrders('No matching Customer found in Contacts.', '일치하는 Customer 거래처가 없습니다.')}
            </div>
        `;
        autoList.classList.remove('hidden');
        return;
    }

    autoList.innerHTML = matches.map(c => {
        const addr = [c.street, c.suburb, c.state, c.postcode].filter(Boolean).join(' ');
        return `
            <div class="cust-auto-item" data-card-id="${escapeOrdersHtml(c.card_id)}" style="padding:8px 12px; border-bottom:1px solid #f1f5f9; cursor:pointer; display:flex; justify-content:space-between; align-items:center;">
                <div>
                    <strong style="font-size:13px; color:#0f172a;">${escapeOrdersHtml(c.name)}</strong>
                    <div style="font-size:11.5px; color:#64748b;">${escapeOrdersHtml(addr || c.contact_name || '')}</div>
                </div>
                <div style="text-align:right;">
                    <span class="card-id-code" style="font-size:11.5px;">${escapeOrdersHtml(c.card_id)}</span>
                    <div style="font-size:11px; color:#475569;">${escapeOrdersHtml(c.address_type || 'Office')}</div>
                </div>
            </div>
        `;
    }).join('');

    autoList.classList.remove('hidden');
}

function openCustomerFinderModal() {
    const modal = document.getElementById('customerFinderModal');
    const searchInput = document.getElementById('customerFinderSearchInput');
    if (!modal) return;

    customerFinderSearchQuery = '';
    if (searchInput) searchInput.value = '';
    renderCustomerFinderTable('');
    modal.classList.remove('hidden');
    if (searchInput) setTimeout(() => searchInput.focus(), 50);
}

function renderCustomerFinderTable(queryOverride = null) {
    const tbody = document.getElementById('customerFinderTableBody');
    if (!tbody) return;

    if (queryOverride !== null) {
        customerFinderSearchQuery = String(queryOverride);
    }

    const customers = getOnlyCustomerContacts();
    const q = customerFinderSearchQuery.trim().toLowerCase();

    const filtered = customers.filter(c => {
        if (!q) return true;
        const hay = `${c.card_id || ''} ${c.name || ''} ${c.contact_name || ''} ${c.phone || ''} ${c.street || ''} ${c.suburb || ''} ${c.address_type || ''}`.toLowerCase();
        return hay.includes(q);
    });

    if (filtered.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="9" class="text-center" style="padding:28px; color:#64748b;">
                    ${customers.length === 0
                        ? tOrders('No Customer contacts registered in 1. Contacts yet.', '1. Contacts에 등록된 Customer 업체가 없습니다.')
                        : tOrders('No matching Customer contacts found.', '검색 조건에 맞는 Customer 업체가 없습니다.')}
                </td>
            </tr>
        `;
        return;
    }

    tbody.innerHTML = filtered.map(c => {
        const addr = [c.street, c.suburb, c.state, c.postcode].filter(Boolean).join(' ');
        return `
            <tr class="finder-cust-row" data-card-id="${escapeOrdersHtml(c.card_id)}" style="cursor:pointer;">
                <td><span class="card-id-code">${escapeOrdersHtml(c.card_id)}</span></td>
                <td><strong>${escapeOrdersHtml(c.name)}</strong></td>
                <td>${escapeOrdersHtml(c.address_type || 'Office')}</td>
                <td>${escapeOrdersHtml(addr || '-')}</td>
                <td>${escapeOrdersHtml(c.contact_name || '-')}</td>
                <td>${escapeOrdersHtml(c.phone || c.contact_phone || '-')}</td>
                <td class="text-right money-val">$${Number(c.credit_limit || 0).toFixed(2)}</td>
                <td class="text-right money-val">$${Number(c.ar_balance || 0).toFixed(2)}</td>
                <td class="text-right">
                    <button type="button" class="btn-mini btn-select-finder-customer" data-card-id="${escapeOrdersHtml(c.card_id)}" style="background:#006994; color:#fff; border-color:#005577; font-weight:700;">Select</button>
                </td>
            </tr>
        `;
    }).join('');
}

function ensureOrdersOverdueWdStyles() {
    if (document.getElementById('ordersOverdueWdStyles')) return;
    const style = document.createElement('style');
    style.id = 'ordersOverdueWdStyles';
    style.textContent = `
        tr.sales-summary-row.sales-row-wd-overdue {
            background: #ffedd5 !important;
            border-left: 4px solid #f97316 !important;
        }
        tr.sales-summary-row.sales-row-wd-overdue:hover {
            background: #fed7aa !important;
        }
        tr.sales-summary-row.sales-row-wd-overdue.is-expanded {
            background: #fed7aa !important;
        }
        tr.sales-detail-row-wd-overdue {
            background: #fff7ed !important;
        }
        [data-theme="dark-glass"] tr.sales-summary-row.sales-row-wd-overdue {
            background: rgba(249, 115, 22, 0.22) !important;
            border-left: 4px solid #fb923c !important;
        }
        [data-theme="dark-glass"] tr.sales-summary-row.sales-row-wd-overdue:hover,
        [data-theme="dark-glass"] tr.sales-summary-row.sales-row-wd-overdue.is-expanded {
            background: rgba(249, 115, 22, 0.32) !important;
        }
        [data-theme="dark-glass"] tr.sales-detail-row-wd-overdue {
            background: rgba(249, 115, 22, 0.14) !important;
        }
    `;
    document.head.appendChild(style);
}

function evaluateOrderOverdueWdLocal(order, allJobs) {
    if (window.ERPState && typeof window.ERPState.evaluateOrderOverdueWd === 'function') {
        return window.ERPState.evaluateOrderOverdueWd(order, allJobs);
    }
    const empty = { isOverdue: false, daysElapsed: 0, unissuedItemCount: 0, totalWdItems: 0, refDateYmd: '' };
    if (!order) return empty;
    const docUp = String(order.doc_type || 'QUOTE').trim().toUpperCase();
    if (docUp !== 'ORDER' || (order.source === 'Portal' && order.portal_status === 'Pending Approval')) return empty;
    const items = (Array.isArray(order.items) && order.items.length > 0) ? order.items : [order];
    const isMulti = items.length > 1;
    let totalWdItems = 0;
    let unissuedItemCount = 0;
    items.forEach((it) => {
        if (!it) return;
        const pc = String(it.product_code || '').trim().toUpperCase();
        if (pc === 'OTHERS' || pc === 'PARTS') return;
        totalWdItems += 1;
        const jn = it.job_no || (!isMulti ? order.job_no : '');
        if (!String(jn || '').trim()) unissuedItemCount += 1;
    });
    if (unissuedItemCount <= 0) return { isOverdue: false, daysElapsed: 0, unissuedItemCount: 0, totalWdItems, refDateYmd: '' };
    const rawDt = order.ordered_at || order.order_date || order.created_at;
    if (!rawDt) return { isOverdue: false, daysElapsed: 0, unissuedItemCount, totalWdItems, refDateYmd: '' };
    let refDay = null;
    const dmy = String(rawDt).trim().match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
    if (dmy) refDay = new Date(Number(dmy[3]), Number(dmy[2]) - 1, Number(dmy[1]));
    else {
        const p = new Date(rawDt);
        if (!isNaN(p.getTime())) refDay = new Date(p.getFullYear(), p.getMonth(), p.getDate());
    }
    if (!refDay || isNaN(refDay.getTime())) return { isOverdue: false, daysElapsed: 0, unissuedItemCount, totalWdItems, refDateYmd: '' };
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const daysElapsed = Math.floor((todayStart.getTime() - refDay.getTime()) / 86400000);
    return { isOverdue: daysElapsed >= 2, daysElapsed, unissuedItemCount, totalWdItems, refDateYmd: '' };
}

function renderOrderListTabHtml(orders) {
    ensureOrdersOverdueWdStyles();
    const allJobs = getJobsList();
    const allSalesList = Array.isArray(orders) ? orders : [];

    const overdueMap = new Map();
    let overdueWdCount = 0;
    allSalesList.forEach(o => {
        const key = String(o.id ?? o.order_no ?? o.sales_no ?? '');
        const info = evaluateOrderOverdueWdLocal(o, allJobs);
        overdueMap.set(key, info);
        if (info.isOverdue) overdueWdCount += 1;
    });

    const countByType = {
        ALL: allSalesList.length,
        ORDER: allSalesList.filter(o => String(o.doc_type || 'QUOTE').trim().toUpperCase() === 'ORDER').length,
        QUOTE: allSalesList.filter(o => String(o.doc_type || 'QUOTE').trim().toUpperCase() === 'QUOTE').length,
        INVOICE: allSalesList.filter(o => String(o.doc_type || 'QUOTE').trim().toUpperCase() === 'INVOICE').length,
        PENDING: allSalesList.filter(o => String(o.doc_type || 'QUOTE').trim().toUpperCase() === 'PENDING').length,
        OVERDUE_WD: overdueWdCount,
        PORTAL: allSalesList.filter(o => o.source === 'Portal').length
    };

    const filtered = allSalesList.filter(o => {
        if (ordersFilterSource !== 'ALL' && o.source !== ordersFilterSource) return false;
        const oDocType = String(o.doc_type || 'QUOTE').trim().toUpperCase();
        if (ordersFilterDocType === 'OVERDUE_WD') {
            const oKey = String(o.id ?? o.order_no ?? o.sales_no ?? '');
            const ov = overdueMap.get(oKey);
            if (!ov || !ov.isOverdue) return false;
        } else if (ordersFilterDocType !== 'ALL' && oDocType !== ordersFilterDocType) {
            return false;
        }
        const itemCodes = Array.isArray(o.items) && o.items.length > 0
            ? o.items.map(it => it.product_code)
            : [o.product_code];
        if (ordersFilterProduct !== 'ALL' && !itemCodes.includes(ordersFilterProduct)) return false;
        if (ordersSearchQuery) {
            const itemSearchText = Array.isArray(o.items)
                ? o.items.map(it => `${it.product_code || ''} ${it.product_model || ''} ${it.width_mm || ''}x${it.drop_mm || ''} ${it.frame_color || ''} ${it.fabric_spec || ''} ${it.motor_type || ''} ${it.notes || ''} ${it.job_no || ''}`).join(' ')
                : `${o.width_mm || ''}x${o.drop_mm || ''} ${o.frame_color || ''} ${o.fabric_spec || ''} ${o.motor_type || ''} ${o.notes || ''}`;
            const hay = `${o.order_no || ''} ${o.sales_no || ''} ${oDocType} ${o.source || ''} ${o.customer_card_id || ''} ${o.customer_name || ''} ${o.product_code || ''} ${o.product_model || ''} ${o.po_reference || ''} ${o.order_by || ''} ${o.order_date || ''} ${o.job_no || ''} ${itemSearchText}`.toLowerCase();
            if (!hay.includes(ordersSearchQuery.toLowerCase())) return false;
        }
        return true;
    });

    const filteredTotalAud = filtered.reduce((acc, o) => acc + (Number(o.total_amount) || 0), 0);

    const STAGE_PROGRESS_STEPS = [
        { key: 'fabric',   label: 'Fabric',   color: '#126d7c' },
        { key: 'cutting',  label: 'Cutting',  color: '#124f82' },
        { key: 'coating',  label: 'Coating',  color: '#a842c8' },
        { key: 'assemble', label: 'Assemble', color: '#8ac926' },
        { key: 'invoice',  label: 'Invoice',  color: '#4a76a8' }
    ];

    const resolveItemStageFlags = (job, item, order) => {
        const docUpper = String(order?.doc_type || '').trim().toUpperCase();
        const invoiceDone = docUpper === 'INVOICE'
            || (Boolean(order?.invoice_date) && String(order.invoice_date).trim() !== '' && String(order.invoice_date).trim() !== '-');

        if (!job) {
            const itemFabDone = Boolean(item?.fabric_completed);
            const itemFabOrdered = !itemFabDone && (String(item?.fabric_status || '').toLowerCase() === 'ordered' || Boolean(item?.fabric_ordered));
            return {
                fabric: itemFabDone,
                fabricOrdered: itemFabOrdered,
                cutting: Boolean(item?.cutting_completed),
                coating: Boolean(item?.coating_completed),
                assemble: Boolean(item?.assemble_completed),
                invoice: invoiceDone
            };
        }

        const activeStages = Array.isArray(job.active_stages) ? job.active_stages : [];
        const cur = String(job.current_stage || job.stage || '');
        const isDispatched = Boolean(job.is_dispatched) || cur === 'Dispatch' || cur === 'Completed';
        const isPostCoating = ['Assemble', 'Packing', 'Dispatch', 'Completed'].includes(cur) || isDispatched;
        const isPostAssemble = ['Packing', 'Dispatch', 'Completed'].includes(cur) || isDispatched;
        const isLouvre = String(job.product_code || item?.product_code || '') === 'Louvre';

        const fabricDone = job.fabric_completed === true
            || (!isLouvre && job.fabric_completed !== false && !activeStages.includes('Fabric') && isPostCoating);
        const cuttingDone = job.cutting_completed === true
            || (job.cutting_completed !== false && !activeStages.includes('Cutting') && (activeStages.includes('Coating') || job.coating_completed === true || cur === 'Coating' || isPostCoating));
        const coatingDone = job.coating_completed === true
            || (job.coating_completed !== false && !activeStages.includes('Cutting') && !activeStages.includes('Coating') && isPostCoating);
        const assembleDone = job.assemble_completed === true
            || (job.assemble_completed !== false && !activeStages.includes('Assemble') && isPostAssemble);

        const fabricOrdered = !fabricDone && !isLouvre && (String(job.fabric_status || '').toLowerCase() === 'ordered' || Boolean(job.fabric_ordered));

        return {
            fabric: fabricDone,
            fabricOrdered,
            cutting: cuttingDone,
            coating: coatingDone,
            assemble: assembleDone,
            invoice: invoiceDone
        };
    };

    const renderStageProgressBoxesHtml = (flagsList) => {
        const list = Array.isArray(flagsList) && flagsList.length > 0
            ? flagsList
            : [{ fabric: false, fabricOrdered: false, cutting: false, coating: false, assemble: false, invoice: false }];
        const total = list.length;

        const boxesHtml = STAGE_PROGRESS_STEPS.map((step, idx) => {
            const doneCount = list.filter(f => Boolean(f && f[step.key])).length;
            const orderedCount = step.key === 'fabric'
                ? list.filter(f => Boolean(f && !f.fabric && f.fabricOrdered)).length
                : 0;
            const isAllDone = doneCount === total && total > 0;
            const isPartial = doneCount > 0 && doneCount < total;
            const isFabricOrderedOnly = step.key === 'fabric' && doneCount === 0 && orderedCount > 0;
            const fillBg = isAllDone
                ? step.color
                : (isPartial
                    ? `linear-gradient(135deg, ${step.color} 50%, #e2e8f0 50%)`
                    : (isFabricOrderedOnly ? 'linear-gradient(135deg, #f59e0b 50%, #fef3c7 50%)' : 'transparent'));
            const tipText = total > 1
                ? (isFabricOrderedOnly
                    ? `Fabric: Ordered (${orderedCount}/${total})`
                    : `${step.label}: ${doneCount}/${total} ${isAllDone ? 'Completed' : (isPartial ? 'Partial' : 'Pending')}`)
                : (isFabricOrderedOnly
                    ? 'Fabric: Ordered'
                    : `${step.label}: ${isAllDone ? 'Completed' : (step.key === 'fabric' ? 'Not yet' : 'Pending')}`);
            return `<span title="${escapeOrdersHtml(tipText)}" style="display:inline-flex; align-items:center; justify-content:center; width:17px; height:17px; box-sizing:border-box; border:1px solid ${isFabricOrderedOnly ? '#d97706' : '#94a3b8'}; background:#ffffff; padding:1.5px; ${idx > 0 ? 'margin-left:-1px;' : ''}"><span style="display:block; width:100%; height:100%; background:${fillBg};"></span></span>`;
        }).join('');

        return `<div class="erp-stage-progress-bar" style="display:inline-flex; align-items:center; vertical-align:middle;">${boxesHtml}</div>`;
    };

    const renderStageLegendHtml = () => `
        <div style="display:inline-flex; align-items:center; gap:14px; flex-wrap:wrap; font-size:12px; font-weight:700; color:#334155;">
            ${STAGE_PROGRESS_STEPS.map(step => `
                <span style="display:inline-flex; align-items:center; gap:5px; white-space:nowrap;">
                    <span style="display:inline-block; width:14px; height:14px; background:${step.color}; border-radius:2px; box-shadow:inset 0 0 0 1px rgba(15,23,42,0.12);"></span>
                    <span>${step.label}</span>
                </span>
            `).join('')}
        </div>
    `;

    const renderXeroCellHtml = (order) => {
        if (order && (order.xero_invoice_id || order.xero_invoice_no || order.xero_synced)) {
            const refLabel = order.xero_invoice_no || 'Synced';
            return `<span class="badge" style="background:#e0f2fe; color:#0369a1; border:1px solid #7dd3fc; font-weight:800; font-size:10px; padding:2px 6px; white-space:nowrap;" title="${escapeOrdersHtml(order.xero_invoice_id ? `Xero ID: ${order.xero_invoice_id}` : 'Synced with Xero')}">✓ ${escapeOrdersHtml(refLabel)}</span>`;
        }
        return `<span style="display:inline-flex; align-items:center; font-size:10px; font-weight:700; color:#94a3b8; background:#f8fafc; border:1px dashed #cbd5e1; border-radius:999px; padding:2px 6px; white-space:nowrap;" title="${tOrders('Xero integration planned — Not synced yet', '추후 Xero 시스템 연동 예정 (미연동)')}">${tOrders('Not Synced', '미연동')}</span>`;
    };

    const rowsHtml = filtered.map(o => {
        const orderKey = String(o.id ?? o.order_no ?? o.sales_no ?? '');
        const orderItems = (Array.isArray(o.items) && o.items.length > 0) ? o.items : [o];
        const isMultiItem = orderItems.length > 1;
        const isExpanded = expandedSalesOrderIds.has(orderKey) || expandedSalesOrderIds.has(o.id);
        const docTheme = getDocTypeTheme(o.doc_type || 'QUOTE');
        const isOrderType = docTheme.code === 'ORDER' || docTheme.code === 'INVOICE';

        const payBadge = o.payment_status === 'Paid'
            ? `<span class="badge badge-paid" style="background:#dcfce7; color:#166534; font-size:10.5px; padding:2px 6px; white-space:nowrap;">Paid</span>`
            : (o.payment_status === 'Partial'
                ? `<span class="badge" style="background:#fef3c7; color:#b45309; font-size:10.5px; padding:2px 6px; white-space:nowrap;">Partial</span>`
                : `<span class="badge badge-unpaid" style="background:#fee2e2; color:#991b1b; font-size:10.5px; padding:2px 6px; white-space:nowrap;">Unpaid</span>`);

        // Single-line Product Summary (Compact for zero horizontal scroll)
        const firstItem = orderItems[0] || o;
        const firstModelTitle = firstItem.product_model
            ? `${firstItem.product_code} — ${firstItem.product_model}`
            : (firstItem.product_code || 'FAA');
        const totalQty = orderItems.reduce((sum, it) => sum + (Number(it.qty) || 1), 0);
        const multiItemTooltip = isMultiItem
            ? `${firstModelTitle} (+${orderItems.length - 1} more · ${orderItems.length} items · ${totalQty}EA)`
            : `${firstModelTitle}${totalQty > 1 ? ` × ${totalQty}EA` : ''}`;
        const singleLineProductHtml = `
            <div title="${escapeOrdersHtml(multiItemTooltip)}" style="display:flex; align-items:center; gap:5px; max-width:205px; overflow:hidden; white-space:nowrap;">
                <strong style="color:#1e40af; font-size:12px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${escapeOrdersHtml(firstModelTitle)}</strong>
                ${isMultiItem
                    ? `<span class="badge" style="background:#dbeafe; color:#1d4ed8; border:1px solid #93c5fd; font-weight:800; font-size:10px; padding:1px 5px; flex-shrink:0;">+${orderItems.length - 1}</span>`
                    : (totalQty > 1 ? `<span style="font-size:11px; color:#64748b; font-weight:600; flex-shrink:0;">×${totalQty}</span>` : '')
                }
            </div>
        `;

        // Per-item W/D & Stage resolution (also falls back to matching allJobs by order_no / sales_no / order_id)
        const orderNoUpper = String(o.order_no || o.sales_no || '').trim().toUpperCase();
        const orderIdStr = o.id !== undefined && o.id !== null ? String(o.id) : '';
        const itemResolvedList = orderItems.map((it, idx) => {
            const explicitJobNo = it.job_no || (!isMultiItem ? o.job_no : '');
            let linkedJobObj = explicitJobNo
                ? allJobs.find(j => j && String(j.job_no || '').trim() === String(explicitJobNo).trim())
                : null;
            if (!linkedJobObj) {
                const slotOrdNo = isMultiItem ? `${orderNoUpper}-#${idx + 1}` : orderNoUpper;
                linkedJobObj = allJobs.find(j => {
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
                }) || null;
            }
            const itemJobNo = explicitJobNo || (linkedJobObj ? linkedJobObj.job_no : '');
            const activeSt = (linkedJobObj && Array.isArray(linkedJobObj.active_stages) && linkedJobObj.active_stages.length > 0)
                ? linkedJobObj.active_stages.join(' & ')
                : (it.production_stage || o.production_stage || 'Fabric & Cutting');
            const itemStage = (activeSt === 'Fabric' && (!linkedJobObj || (linkedJobObj.stage_history || []).length <= 1))
                ? 'Fabric & Cutting'
                : activeSt;
            const stageFlags = resolveItemStageFlags(linkedJobObj, it, o);
            return { it, idx, itemJobNo, itemStage, stageFlags };
        });

        const issuedCount = itemResolvedList.filter(r => Boolean(r.itemJobNo)).length;
        const wdOverdueInfo = overdueMap.get(orderKey) || evaluateOrderOverdueWdLocal(o, allJobs);
        const isOverdueWdRow = Boolean(wdOverdueInfo && wdOverdueInfo.isOverdue);
        let singleLineWdHtml = '';
        const singleLineStageHtml = renderStageProgressBoxesHtml(itemResolvedList.map(r => r.stageFlags));
        const xeroBadgeHtml = renderXeroCellHtml(o);
        if (!isMultiItem) {
            const r0 = itemResolvedList[0];
            if (r0.itemJobNo) {
                singleLineWdHtml = `<span class="card-id-code" style="background:#ecfdf5; color:#047857; font-size:11.5px; padding:2px 6px;">${escapeOrdersHtml(r0.itemJobNo)}</span>`;
            } else if (isOverdueWdRow) {
                singleLineWdHtml = `<span class="badge" style="background:#ea580c; color:#ffffff; border:1px solid #c2410c; font-weight:800; font-size:10.5px; padding:2px 6px; white-space:nowrap;" title="${tOrders(`Ordered ${wdOverdueInfo.daysElapsed} days ago — W/D still unissued`, `오더 전환 후 ${wdOverdueInfo.daysElapsed}일 경과 — 작업지시서 미생성`)}">${tOrders(`Unissued (+${wdOverdueInfo.daysElapsed}d)`, `미생성 (+${wdOverdueInfo.daysElapsed}일)`)}</span>`;
            } else if (isOrderType) {
                singleLineWdHtml = `<span class="badge" style="background:#fef3c7; color:#b45309; font-size:10.5px; padding:2px 6px; white-space:nowrap;">${tOrders('Unissued', '미발행')}</span>`;
            } else {
                singleLineWdHtml = `<span style="color:#94a3b8; font-size:11.5px; font-weight:700;" title="${tOrders(`ORDER Only (${docTheme.code})`, `ORDER 전용 (${docTheme.code})`)}">-</span>`;
            }
        } else {
            if (issuedCount === orderItems.length) {
                singleLineWdHtml = `<span class="badge" style="background:#dcfce7; color:#166534; border:1px solid #86efac; font-weight:800; font-size:10.5px; padding:2px 6px; white-space:nowrap;" title="${tOrders(`Issued ${issuedCount}/${orderItems.length}`, `발행 ${issuedCount}/${orderItems.length}`)}">✓ ${issuedCount}/${orderItems.length}</span>`;
            } else if (isOverdueWdRow) {
                singleLineWdHtml = `<span class="badge" style="background:#ea580c; color:#ffffff; border:1px solid #c2410c; font-weight:800; font-size:10.5px; padding:2px 6px; white-space:nowrap;" title="${tOrders(`Ordered ${wdOverdueInfo.daysElapsed} days ago — ${wdOverdueInfo.unissuedItemCount} item(s) missing W/D`, `오더 전환 후 ${wdOverdueInfo.daysElapsed}일 경과 — ${wdOverdueInfo.unissuedItemCount}개 품목 작업지시서 미생성`)}">${issuedCount}/${orderItems.length} (+${wdOverdueInfo.daysElapsed}d)</span>`;
            } else if (issuedCount > 0) {
                singleLineWdHtml = `<span class="badge" style="background:#dbeafe; color:#1e40af; border:1px solid #93c5fd; font-weight:800; font-size:10.5px; padding:2px 6px; white-space:nowrap;" title="${tOrders(`Issued ${issuedCount}/${orderItems.length}`, `부분 ${issuedCount}/${orderItems.length}`)}">⚡ ${issuedCount}/${orderItems.length}</span>`;
            } else if (isOrderType) {
                singleLineWdHtml = `<span class="badge" style="background:#fef3c7; color:#b45309; font-size:10.5px; padding:2px 6px; white-space:nowrap;">${tOrders(`0/${orderItems.length}`, `미발행 0/${orderItems.length}`)}</span>`;
            } else {
                singleLineWdHtml = `<span style="color:#94a3b8; font-size:11.5px; font-weight:700;" title="${tOrders(`ORDER Only (${docTheme.code})`, `ORDER 전용 (${docTheme.code})`)}">-</span>`;
            }
        }

        const renderItemWorkDirBtn = (r, showIndexPrefix) => {
            if (r.it && r.it.product_code === 'Others') {
                return `<span class="badge" style="background:#f1f5f9; color:#475569; border:1px solid #cbd5e1; font-weight:700; white-space:nowrap;">${tOrders('Upgrade / Others', '업그레이드/기타')}</span>`;
            }
            if (r.it && r.it.product_code === 'Parts') {
                return `<span class="badge" style="background:#eff6ff; color:#1e40af; border:1px solid #bfdbfe; font-weight:700; white-space:nowrap;">${tOrders('Spare Parts', '파트 단품')}</span>`;
            }
            const labelPrefix = showIndexPrefix ? `#${r.idx + 1} ` : '';
            if (r.itemJobNo) {
                return `
                    <button type="button" class="btn-mini btn-view-jobsheet" data-order-id="${escapeOrdersHtml(orderKey)}" data-item-idx="${r.idx}" style="background:#eff6ff; color:#1d4ed8; border-color:#93c5fd; font-weight:700; white-space:nowrap;">
                        ${labelPrefix}${tOrders('View W/D', 'W/D 보기')}
                    </button>
                `;
            }
            if (isOrderType) {
                return `
                    <button type="button" class="btn-mini btn-gen-jobsheet" data-order-id="${escapeOrdersHtml(orderKey)}" data-item-idx="${r.idx}" style="background:#2563eb; color:#fff; border-color:#1d4ed8; font-weight:700; white-space:nowrap;">
                        + ${labelPrefix}${tOrders('W/D', 'W/D 생성')}
                    </button>
                `;
            }
            return `
                <button type="button" class="btn-mini" disabled title="${tOrders('W/D is only active for ORDER / INVOICE status. Click [Edit] to change status to ORDER.', 'ORDER / INVOICE 상태일 때만 W/D 생성이 활성화됩니다. [Edit] 버튼을 눌러 ORDER로 변경하세요.')}" style="background:#f1f5f9; color:#94a3b8; border-color:#cbd5e1; font-weight:700; cursor:not-allowed; opacity:0.75; white-space:nowrap;">
                    + ${labelPrefix}${tOrders('W/D', 'W/D 생성')}
                </button>
            `;
        };

        const expandedDetailRowHtml = isExpanded ? `
            <tr class="sales-expanded-detail-row" style="background:#f8fafc;">
                <td colspan="10" style="padding:12px 18px 16px 24px; border-left:4px solid ${docTheme.rowBorder}; border-bottom:2px solid #cbd5e1;">
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:10px; padding-bottom:8px; border-bottom:1px solid #e2e8f0; font-size:12px; color:#334155;">
                        <div style="display:flex; align-items:center; gap:14px; flex-wrap:wrap;">
                            <span><strong>Sales#:</strong> ${escapeOrdersHtml(o.sales_no || o.order_no)}</span>
                            <span><strong>${tOrders('Customer:', '고객:')}</strong> ${escapeOrdersHtml(o.customer_name)} (${escapeOrdersHtml(o.customer_card_id)})</span>
                            ${o.order_date ? `<span><strong>${tOrders('Date:', '일자:')}</strong> ${escapeOrdersHtml(o.order_date)}</span>` : ''}
                            ${o.po_reference ? `<span><strong>PO:</strong> ${escapeOrdersHtml(o.po_reference)}</span>` : ''}
                            ${o.dispatch_type ? `<span style="background:#eff6ff; color:#1d4ed8; border:1px solid #bfdbfe; padding:1px 8px; border-radius:999px; font-weight:800;">${o.dispatch_type === 'Delivery' ? '🚚' : '🏭'} ${escapeOrdersHtml(o.dispatch_type)}</span>` : ''}
                            ${o.ship_to ? `<span><strong>${tOrders('Ship To:', '배송지:')}</strong> ${escapeOrdersHtml(o.ship_to)}</span>` : ''}
                        </div>
                        <div style="display:flex; align-items:center; gap:10px;">
                            <span>Ex-GST: <strong>$${Number(o.subtotal || 0).toLocaleString('en-AU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong> · GST: <strong>$${Number(o.gst || 0).toLocaleString('en-AU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong> · Total: <strong style="color:#1d4ed8;">$${Number(o.total_amount || 0).toLocaleString('en-AU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong></span>
                            <button type="button" class="btn-mini btn-view-sales-detail" data-order-id="${o.id}" style="background:#fff; color:#1e40af; border-color:#93c5fd; font-weight:700;">
                                🔍 ${tOrders('Full Summary Popup', '전체 팝업 보기')}
                            </button>
                        </div>
                    </div>

                    <table class="erp-table" style="background:#ffffff; border:1px solid #cbd5e1; border-radius:6px; font-size:12px; margin:0;">
                        <thead>
                            <tr style="background:#f1f5f9;">
                                <th style="padding:7px 10px; width:46px;">#</th>
                                <th style="padding:7px 10px;">${tOrders('Product / Model', '제품 / 모델')}</th>
                                <th style="padding:7px 10px;">${tOrders('Size (W × Drop) & Qty', '규격 및 수량')}</th>
                                <th style="padding:7px 10px;">${tOrders('Colour / Fabric / Motor / Options', '컬러 / 원단 / 모터 / 옵션 세부사양')}</th>
                                <th class="text-right" style="padding:7px 10px;">${tOrders('Price ($AUD)', '금액 ($AUD)')}</th>
                                <th style="padding:7px 10px;">${tOrders('W/D', 'W/D')}</th>
                                <th style="padding:7px 10px;">${tOrders('Stage', '공정')}</th>
                                <th class="text-right" style="padding:7px 10px;">${tOrders('W/D Action', 'W/D 관리')}</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${itemResolvedList.map(r => {
                                const it = r.it;
                                const modelLabel = it.product_model ? `${it.product_code} — ${it.product_model}` : (it.product_code || 'FAA');
                                const extraDetails = [
                                    it.wa_spec_summary || '',
                                    it.wa_options ? `Options: ${it.wa_options}` : '',
                                    it.skin_spec_summary || '',
                                    it.skin_options ? `Options: ${it.skin_options}` : '',
                                    it.valance_summary || '',
                                    it.led_summary && it.led_summary !== 'None' && it.led_summary !== 'No LED' ? `LED: ${it.led_summary}` : '',
                                    it.sensors_summary ? `Sensors: ${it.sensors_summary}` : '',
                                    it.brackets_summary ? `Brackets: ${it.brackets_summary}` : '',
                                    it.notes ? `Note: ${it.notes}` : ''
                                ].filter(Boolean).join(' · ');

                                const isItemOverdueWd = isOverdueWdRow && !r.itemJobNo && it.product_code !== 'Others' && it.product_code !== 'Parts';
                                return `
                                    <tr class="${isItemOverdueWd ? 'sales-detail-row-wd-overdue' : ''}">
                                        <td style="padding:8px 10px; font-weight:800; color:#334155;">#${r.idx + 1}</td>
                                        <td style="padding:8px 10px; font-weight:800; color:#1e40af;">${escapeOrdersHtml(modelLabel)}</td>
                                        <td style="padding:8px 10px; font-family:'Consolas',monospace; font-weight:700; white-space:nowrap;">
                                            ${(it.product_code === 'Others' || it.product_code === 'Parts')
                                                ? `<span style="color:#0f172a;">${it.qty || 1} × $${Number(it.unit_price || 0).toLocaleString('en-AU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>${it.matched_tier ? `<div style="font-size:11px; color:#475569; font-weight:600; margin-top:2px;">${escapeOrdersHtml(it.matched_tier)}</div>` : ''}`
                                                : `${it.width_mm} × ${it.drop_mm} mm · <span style="color:#0f172a;">${it.qty || 1} EA</span>`
                                            }
                                            ${it.arm_length_summary ? `<div style="font-size:11px; color:#1d4ed8; font-weight:700; margin-top:2px;">${escapeOrdersHtml(it.arm_length_summary)}</div>` : ''}
                                            ${it.overhang_summary ? `<div style="font-size:11px; color:#0369a1; font-weight:700; margin-top:2px;">${escapeOrdersHtml(it.overhang_summary)}</div>` : ''}
                                    ${it.oztech_module_widths_summary ? `<div style="font-size:11px; color:#4f46e5; font-weight:700; margin-top:2px;">Module: ${escapeOrdersHtml(it.oztech_module_widths_summary)}</div>` : ''}
                                            ${it.height_summary ? `<div style="font-size:11px; color:#1d4ed8; font-weight:700; margin-top:2px;">${escapeOrdersHtml(it.height_summary)}</div>` : ''}
                                    ${Number(it.excluded_post_qty) > 0 ? `<div style="font-size:11px; color:#059669; font-weight:700; margin-top:2px;">Excluded Posts: -${Number(it.excluded_post_qty)} EA</div>` : ''}
                                        </td>
                                        <td style="padding:8px 10px; color:#334155;">
                                            ${(it.product_code === 'Others' || it.product_code === 'Parts')
                                                ? `<div><strong>Ex-GST:</strong> $${Number(it.subtotal || 0).toLocaleString('en-AU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}${Number(it.discount_percent) > 0 ? ` · Disc ${it.discount_percent}%` : ''}</div>`
                                                : `<div><strong>Frame:</strong> ${escapeOrdersHtml(it.frame_color || '-')} | <strong>Fabric:</strong> ${escapeOrdersHtml(it.fabric_spec || '-')} | <strong>Motor:</strong> ${escapeOrdersHtml(it.motor_type || '-')} (${escapeOrdersHtml(it.control_side || 'Right')})</div>`
                                            }
                                            ${extraDetails ? `<div style="font-size:11px; color:#64748b; margin-top:2px;">${escapeOrdersHtml(extraDetails)}</div>` : ''}
                                        </td>
                                        <td class="text-right" style="padding:8px 10px; white-space:nowrap;">
                                            <div style="font-family:Consolas,monospace; font-weight:800; color:#0f172a; font-size:12.5px;">
                                                $${Number(it.total_amount ?? o.total_amount ?? 0).toLocaleString('en-AU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                            </div>
                                            <div style="font-size:10.5px; color:#64748b;">
                                                Ex: $${Number(it.subtotal ?? (Number(it.total_amount ?? o.total_amount ?? 0) / 1.1)).toLocaleString('en-AU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                            </div>
                                        </td>
                                        <td style="padding:8px 10px; white-space:nowrap;">
                                            ${(it.product_code === 'Others' || it.product_code === 'Parts')
                                                ? `<span style="color:#94a3b8; font-weight:700;">-</span>`
                                                : (r.itemJobNo
                                                    ? `<span class="card-id-code" style="background:#ecfdf5; color:#047857;">${escapeOrdersHtml(r.itemJobNo)}</span>`
                                                    : (isOrderType
                                                        ? `<span class="badge" style="background:#fef3c7; color:#b45309;">${tOrders('Unissued', '미발행')}</span>`
                                                        : `<span class="badge" style="background:#f1f5f9; color:#64748b; border:1px solid #cbd5e1;">${tOrders('ORDER Only', 'ORDER 전용')}</span>`))
                                            }
                                        </td>
                                        <td style="padding:8px 10px; white-space:nowrap;">
                                            ${(it.product_code === 'Others' || it.product_code === 'Parts') ? `<span style="color:#94a3b8; font-size:11px;">-</span>` : renderStageProgressBoxesHtml([r.stageFlags])}
                                        </td>
                                        <td class="text-right" style="padding:8px 10px; white-space:nowrap;">
                                            <div style="display:inline-flex; align-items:center; justify-content:flex-end; gap:5px;">
                                                ${renderItemWorkDirBtn(r, isMultiItem)}
                                                <button type="button" class="btn-mini btn-edit-order-item" data-order-id="${escapeOrdersHtml(orderKey)}" data-item-idx="${r.idx}" title="${tOrders('Edit this item', '이 항목 수정')}" style="background:#eff6ff; color:#1d4ed8; border-color:#93c5fd; font-weight:700;">
                                                    ✏️ ${tOrders('Edit', '수정')}
                                                </button>
                                                ${orderItems.length > 1 ? `
                                                    <button type="button" class="btn-mini btn-delete-order-item" data-order-id="${escapeOrdersHtml(orderKey)}" data-item-idx="${r.idx}" title="${tOrders('Delete this item', '이 항목 삭제')}" style="background:#fef2f2; color:#dc2626; border-color:#fecaca; font-weight:700;">
                                                        🗑️
                                                    </button>
                                                ` : ''}
                                            </div>
                                        </td>
                                    </tr>
                                `;
                            }).join('')}
                        </tbody>
                    </table>
                </td>
            </tr>
        ` : '';

        return `
            <tr class="sales-summary-row ${isOverdueWdRow ? 'sales-row-wd-overdue' : ''} ${isExpanded ? 'is-expanded' : ''}" data-order-id="${escapeOrdersHtml(orderKey)}" title="${isOverdueWdRow ? tOrders(`W/D Unissued (+${wdOverdueInfo.daysElapsed} days since ORDER) — Click to expand details`, `오더 전환 후 +${wdOverdueInfo.daysElapsed}일 경과 작업지시서 미생성 — 클릭하여 상세 보기`) : tOrders('Click row to expand/collapse item details', '클릭하면 세부 작업 내역이 펼쳐지거나 접힙니다')}" style="cursor:pointer; border-left: 4px solid ${isOverdueWdRow ? '#f97316' : docTheme.rowBorder}; background:${isOverdueWdRow ? (isExpanded ? '#fed7aa' : '#ffedd5') : (isExpanded ? '#eff6ff' : '#ffffff')}; transition:background 0.12s ease;">
                <td style="white-space:nowrap;">
                    <div style="display:inline-flex; align-items:center; gap:5px;">
                        <span style="font-size:10px; color:${isExpanded ? '#1d4ed8' : '#64748b'}; font-weight:900; width:10px; display:inline-block;">${isExpanded ? '▼' : '▶'}</span>
                        <span class="card-id-code" title="${escapeOrdersHtml((o.source === 'Portal' ? 'Portal · ' : '') + docTheme.code)}" style="background:${docTheme.bg}; color:${docTheme.fg}; border:1.5px solid ${docTheme.border}; font-weight:800; font-size:11.5px; padding:2px 7px;">${escapeOrdersHtml(o.sales_no || o.order_no)}</span>
                    </div>
                </td>
                <td style="white-space:nowrap; max-width:155px; overflow:hidden; text-overflow:ellipsis;" title="${escapeOrdersHtml(o.customer_name)}${o.customer_card_id ? ` (${escapeOrdersHtml(o.customer_card_id)})` : ''}">
                    <strong style="color:#0f172a; font-size:12px;">${escapeOrdersHtml(o.customer_name)}</strong>
                </td>
                <td style="white-space:nowrap; max-width:105px; overflow:hidden; text-overflow:ellipsis; font-size:11.5px; color:#475569; font-weight:600;" title="${escapeOrdersHtml(o.po_reference || '-')}">
                    ${escapeOrdersHtml(o.po_reference || '-')}
                </td>
                <td style="white-space:nowrap;">
                    ${singleLineProductHtml}
                </td>
                <td class="text-right money-val" style="white-space:nowrap; font-size:12px;" title="Ex GST: $${Number(o.subtotal || 0).toFixed(2)}">
                    <strong>$${Number(o.total_amount || 0).toLocaleString('en-AU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
                </td>
                <td class="text-center" style="white-space:nowrap;">${payBadge}</td>
                <td style="white-space:nowrap;">
                    ${singleLineWdHtml}
                </td>
                <td style="white-space:nowrap;">
                    ${singleLineStageHtml}
                </td>
                <td class="text-center" style="white-space:nowrap;">
                    ${xeroBadgeHtml}
                </td>
                <td class="text-right" style="white-space:nowrap;">
                    <div class="row-actions" style="display:inline-flex; align-items:center; justify-content:flex-end; gap:4px; flex-wrap:nowrap;">
                        ${!isMultiItem ? renderItemWorkDirBtn(itemResolvedList[0], false) : ''}
                        <button type="button" class="btn-mini btn-edit-order" data-order-id="${escapeOrdersHtml(orderKey)}" title="${tOrders('Edit Order / Change Type', '오더 수정 / 상태 변경')}" style="background:#fff; color:#0f172a; border-color:#94a3b8; font-weight:700; white-space:nowrap; padding:3px 7px; font-size:11px;">
                            ✏️ ${tOrders('Edit', '수정')}
                        </button>
                        <button type="button" class="btn-row delete btn-delete-order" data-order-id="${escapeOrdersHtml(orderKey)}" title="${tOrders('Delete Order', '오더 삭제')}" style="width:26px; height:26px;">
                            <i data-lucide="trash-2"></i>
                        </button>
                    </div>
                </td>
            </tr>
            ${expandedDetailRowHtml}
        `;
    }).join('');

    return `
        <!-- Sales Resister Summary & Quick Filter Strip -->
        <div style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:8px; background:#f8fafc; border:1px solid #cbd5e1; border-radius:8px; padding:10px 14px; margin-bottom:12px;">
            <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                <span style="font-size:12.5px; font-weight:800; color:#0f172a; margin-right:4px;">📋 ${tOrders('Sales Resister Summary:', '세일즈 등록 현황:')}</span>
                <button type="button" class="btn-mini btn-quick-doctype-filter" data-doctype="ALL" style="font-weight:800; background:${ordersFilterDocType === 'ALL' ? '#0f172a' : '#fff'}; color:${ordersFilterDocType === 'ALL' ? '#fff' : '#334155'}; border-color:#94a3b8;">
                    ${tOrders('All Sales', '전체')} (${countByType.ALL})
                </button>
                <button type="button" class="btn-mini btn-quick-doctype-filter" data-doctype="ORDER" style="font-weight:800; background:${ordersFilterDocType === 'ORDER' ? '#1d4ed8' : '#dbeafe'}; color:${ordersFilterDocType === 'ORDER' ? '#fff' : '#1e40af'}; border-color:#60a5fa;">
                    ORDER (${countByType.ORDER})
                </button>
                <button type="button" class="btn-mini btn-quick-doctype-filter" data-doctype="QUOTE" style="font-weight:800; background:${ordersFilterDocType === 'QUOTE' ? '#7e22ce' : '#f3e8ff'}; color:${ordersFilterDocType === 'QUOTE' ? '#fff' : '#6b21a8'}; border-color:#c084fc;">
                    QUOTE (${countByType.QUOTE})
                </button>
                <button type="button" class="btn-mini btn-quick-doctype-filter" data-doctype="INVOICE" style="font-weight:800; background:${ordersFilterDocType === 'INVOICE' ? '#15803d' : '#dcfce7'}; color:${ordersFilterDocType === 'INVOICE' ? '#fff' : '#166534'}; border-color:#4ade80;">
                    INVOICE (${countByType.INVOICE})
                </button>
                <button type="button" class="btn-mini btn-quick-doctype-filter" data-doctype="PENDING" style="font-weight:800; background:${ordersFilterDocType === 'PENDING' ? '#b45309' : '#fef3c7'}; color:${ordersFilterDocType === 'PENDING' ? '#fff' : '#92400e'}; border-color:#fbbf24;">
                    PENDING (${countByType.PENDING})
                </button>
                ${countByType.OVERDUE_WD > 0 ? `
                <button type="button" class="btn-mini btn-quick-doctype-filter" data-doctype="OVERDUE_WD" style="font-weight:800; background:${ordersFilterDocType === 'OVERDUE_WD' ? '#ea580c' : '#ffedd5'}; color:${ordersFilterDocType === 'OVERDUE_WD' ? '#fff' : '#c2410c'}; border-color:#fb923c;">
                    🟠 ${tOrders('W/D +2d Overdue', 'W/D +2일 미생성')} (${countByType.OVERDUE_WD})
                </button>
                ` : ''}
            </div>
            <div style="font-size:12.5px; color:#334155;">
                ${tOrders('Showing:', '조회 건수:')} <strong>${filtered.length}</strong> / ${countByType.ALL} ·
                ${tOrders('Total Amount:', '조회 합계:')} <strong style="color:#1d4ed8; font-size:13.5px;">$${filteredTotalAud.toLocaleString('en-AU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} AUD</strong>
            </div>
        </div>

        <section class="toolbar">
            <div class="search-box">
                <i data-lucide="search"></i>
                <input type="text" id="ordersSearchInput" value="${escapeOrdersHtml(ordersSearchQuery)}" placeholder="${tOrders('Search Sales#, Customer Name, Card ID, Type, Product, Model, Size, PO Ref, Work Direction (26GSA...)...', 'Sales#, 고객명, Card ID, 상태(ORDER/QUOTE 등), 제품명, 규격, PO 번호, 작업지시서 번호(26GSA...) 검색...')}">
            </div>
            <div class="filter-group">
                <select id="ordersDocTypeFilter" class="form-select" style="font-weight:700;">
                    <option value="ALL" ${ordersFilterDocType === 'ALL' ? 'selected' : ''}>${tOrders('All Types (ORDER/QUOTE/INVOICE/PENDING)', '전체 구분 (ORDER/QUOTE/INVOICE/PENDING)')}</option>
                    <option value="ORDER" ${ordersFilterDocType === 'ORDER' ? 'selected' : ''}>ORDER (Blue)</option>
                    <option value="QUOTE" ${ordersFilterDocType === 'QUOTE' ? 'selected' : ''}>QUOTE (Purple)</option>
                    <option value="INVOICE" ${ordersFilterDocType === 'INVOICE' ? 'selected' : ''}>INVOICE (Green)</option>
                    <option value="PENDING" ${ordersFilterDocType === 'PENDING' ? 'selected' : ''}>PENDING (Amber)</option>
                    <option value="OVERDUE_WD" ${ordersFilterDocType === 'OVERDUE_WD' ? 'selected' : ''}>W/D +2d Overdue (Orange)</option>
                </select>
                <select id="ordersSourceFilter" class="form-select">
                    <option value="ALL" ${ordersFilterSource === 'ALL' ? 'selected' : ''}>${tOrders('All Sources (Internal + Portal)', '모든 접수처 (내부+포탈)')}</option>
                    <option value="Internal" ${ordersFilterSource === 'Internal' ? 'selected' : ''}>Internal ERP Orders</option>
                    <option value="Portal" ${ordersFilterSource === 'Portal' ? 'selected' : ''}>Online Portal Orders</option>
                </select>
                <select id="ordersProductFilter" class="form-select">
                    <option value="ALL" ${ordersFilterProduct === 'ALL' ? 'selected' : ''}>${tOrders('All Products', '전 품목')}</option>
                    ${DISCOUNT_PRODUCTS.map(p => `<option value="${p}" ${ordersFilterProduct === p ? 'selected' : ''}>${p}</option>`).join('')}
                </select>
            </div>
        </section>

        <section class="table-container">
            <div style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:10px; padding:7px 12px; background:#f8fafc; border-bottom:1px solid #e2e8f0;">
                <div style="display:inline-flex; align-items:center; gap:10px; flex-wrap:wrap; font-size:11.5px; font-weight:700; color:#475569;">
                    <span style="color:#64748b;">Sales# Colour:</span>
                    <span style="display:inline-flex; align-items:center; gap:4px;"><span style="width:10px; height:10px; border-radius:2px; background:#dbeafe; border:1.5px solid #3b82f6; display:inline-block;"></span><span style="color:#1d4ed8;">ORDER</span></span>
                    <span style="display:inline-flex; align-items:center; gap:4px;"><span style="width:10px; height:10px; border-radius:2px; background:#f3e8ff; border:1.5px solid #c084fc; display:inline-block;"></span><span style="color:#6b21a8;">QUOTE</span></span>
                    <span style="display:inline-flex; align-items:center; gap:4px;"><span style="width:10px; height:10px; border-radius:2px; background:#dcfce7; border:1.5px solid #22c55e; display:inline-block;"></span><span style="color:#15803d;">INVOICE</span></span>
                    <span style="display:inline-flex; align-items:center; gap:4px;"><span style="width:10px; height:10px; border-radius:2px; background:#fef3c7; border:1.5px solid #f59e0b; display:inline-block;"></span><span style="color:#b45309;">PENDING</span></span>
                </div>
                ${renderStageLegendHtml()}
            </div>
            <table class="erp-table sales-register-table">
                <thead>
                    <tr>
                        <th>Sales#</th>
                        <th>Customer</th>
                        <th>PO Ref</th>
                        <th>Product</th>
                        <th class="text-right">Total ($AUD)</th>
                        <th class="text-center">Payment</th>
                        <th>W/D</th>
                        <th>Stage</th>
                        <th class="text-center">Xero</th>
                        <th class="text-right">Actions</th>
                    </tr>
                </thead>
                <tbody>
                    ${rowsHtml || `<tr><td colspan="10" class="text-center" style="padding:32px; color:#64748b;">${tOrders('No sales records match your search/filter.', '조건에 맞는 세일즈 내역이 없습니다.')}</td></tr>`}
                </tbody>
            </table>
        </section>
    `;
}

function renderPortalOrdersTabHtml(orders) {
    const portalOrders = orders.filter(o => o.source === 'Portal');

    const rowsHtml = portalOrders.map(o => {
        const isPending = o.portal_status === 'Pending Approval' || String(o.doc_type || '').toUpperCase() !== 'ORDER';
        const hasJob = Boolean(o.job_no);
        return `
            <tr style="${isPending ? 'background:#fffbeb;' : ''}">
                <td>
                    <span class="card-id-code">${escapeOrdersHtml(o.sales_no || o.order_no)}</span>
                    <div style="font-size:11px; color:#64748b; margin-top:2px;">${new Date(o.created_at || Date.now()).toLocaleDateString('en-AU')}</div>
                </td>
                <td class="primary-cell">
                    <strong>${escapeOrdersHtml(o.customer_name)}</strong>
                    <small>Card ID: ${escapeOrdersHtml(o.customer_card_id)} · PO: ${escapeOrdersHtml(o.po_reference || '-')}</small>
                </td>
                <td class="primary-cell">
                    <strong style="color:#1d4ed8;">${escapeOrdersHtml(o.product_model || o.product_code)}${(Number(o.width_mm) > 0 && Number(o.drop_mm) > 0) ? ` — ${o.width_mm}mm (W) × ${o.drop_mm}mm (D)` : ''} × ${o.qty}EA</strong>
                    <small>${escapeOrdersHtml(o.frame_color || '-')} | ${escapeOrdersHtml(o.fabric_spec || '-')} | ${escapeOrdersHtml(o.motor_type || '-')}${o.dispatch_type ? ` | Dispatch: ${escapeOrdersHtml(o.dispatch_type)}` : ''}</small>
                    ${o.notes ? `<small style="color:#b45309; font-weight:600;">${tOrders('Note:', '요청사항:')} ${escapeOrdersHtml(o.notes)}</small>` : ''}
                </td>
                <td class="text-center">
                    <span class="disc-tag">${Number(o.discount_percent || 0)}% Auto</span>
                </td>
                <td class="text-right money-val">
                    <strong>$${Number(o.total_amount || 0).toLocaleString('en-AU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
                </td>
                <td class="text-center">
                    ${isPending
                        ? `<span class="badge" style="background:#fef3c7; color:#b45309; font-weight:700;">${tOrders('Pending Intake', '온라인 접수 대기')}</span>`
                        : `<span class="badge badge-approved" style="background:#dbeafe; color:#1d4ed8; font-weight:700;">${tOrders('Accepted as ORDER', 'ORDER 접수 완료')}${hasJob ? ` (${escapeOrdersHtml(o.job_no)})` : ''}</span>`
                    }
                </td>
                <td class="text-right">
                    <div class="row-actions" style="display:flex; align-items:center; justify-content:flex-end; gap:6px; flex-wrap:wrap;">
                        <button type="button" class="btn-mini btn-view-sales-detail" data-order-id="${o.id}" style="background:#f8fafc; color:#1e40af; border-color:#93c5fd; font-weight:700;">
                            🔍 ${tOrders('Detail', '내역 확인')}
                        </button>
                        ${isPending
                            ? `<button type="button" class="btn-mini btn-accept-portal-as-order" data-order-id="${o.id}" style="background:#059669; color:#fff; border-color:#047857; font-weight:700;">
                                   ✓ ${tOrders('Accept as ORDER', '오더(ORDER)로 접수')}
                               </button>
                               <button type="button" class="btn btn-primary btn-approve-portal-order" data-order-id="${o.id}" style="padding:5px 10px; font-size:11.5px;">
                                   <span>✓ ${tOrders('Accept + Work Direction', '오더 접수 + 작업지시서')}</span>
                               </button>`
                            : (hasJob
                                ? `<button type="button" class="btn-mini btn-view-jobsheet" data-order-id="${o.id}" style="background:#eff6ff; color:#1d4ed8; border-color:#93c5fd; font-weight:700;">
                                       ${tOrders('View Work Direction', '작업지시서 보기')} (${escapeOrdersHtml(o.job_no)})
                                   </button>`
                                : `<button type="button" class="btn-mini btn-gen-jobsheet" data-order-id="${o.id}" style="background:#2563eb; color:#fff; border-color:#1d4ed8; font-weight:700;">
                                       + ${tOrders('Work Direction', '작업지시서 생성')}
                                   </button>`)
                        }
                    </div>
                </td>
            </tr>
        `;
    }).join('');

    return `
        <div class="panel-card" style="background:#eff6ff; border:1px solid #bfdbfe; border-radius:8px; padding:12px 16px; margin-bottom:14px; display:flex; align-items:center; justify-content:space-between;">
            <div style="font-size:13px; color:#1e3a8a;">
                <strong>${tOrders('Online Order Intake & Review:', '온라인 포탈 접수 내역 확인 및 오더 승인:')}</strong>
                ${tOrders(
                    'Review orders submitted from the Online Customer Portal here. Click [Detail] to inspect specifications, [Accept as ORDER] to register in Sales Resister as an official ORDER, or [Accept + Work Direction] to also issue a Work Direction (26GSA0001) to 1. Fabric & 2. Cutting.',
                    '온라인 포탈에서 접수된 주문 내역을 확인하고 [오더(ORDER)로 접수]를 누르면 Sales Resister에 정식 ORDER로 등록됩니다. [오더 접수 + 작업지시서] 클릭 시 작업지시서(26GSA0001)까지 즉시 생성되어 1. Fabric 및 2. Cutting 공정에 동시 배정됩니다.'
                )}
            </div>
        </div>

        <section class="table-container">
            <table class="erp-table">
                <thead>
                    <tr>
                        <th>Portal Order No</th>
                        <th>Customer / Card ID</th>
                        <th>Ordered Product &amp; Custom Specs</th>
                        <th class="text-center">Customer Discount</th>
                        <th class="text-right">Total ($AUD)</th>
                        <th class="text-center">Intake Status</th>
                        <th class="text-right">Review &amp; Order Intake</th>
                    </tr>
                </thead>
                <tbody>
                    ${rowsHtml || `<tr><td colspan="7" class="text-center" style="padding:32px; color:#64748b;">${tOrders('No portal orders submitted yet.', '온라인 포탈에서 접수된 주문이 없습니다.')}</td></tr>`}
                </tbody>
            </table>
        </section>
    `;
}

// ============================================================
// System Price Calculator Rendering & Live Pricing Engine
// ============================================================
function getOrderedPowderCoatEntries(db) {
    const rawEntries = Object.entries((db && db.powderCoatOptions) || {});
    const preferredOrder = ['white', 'black', 'charcoal', 'paperbark', 'apo_grey', 'woodland_grey'];
    return rawEntries
        .map(([pk, pv]) => [pk, { ...pv, label: pk === 'other_durolly' ? 'OTHERS' : pv.label }])
        .sort(([keyA], [keyB]) => {
            if (keyA === 'other_durolly') return 1;
            if (keyB === 'other_durolly') return -1;
            const idxA = preferredOrder.indexOf(keyA);
            const idxB = preferredOrder.indexOf(keyB);
            if (idxA !== -1 && idxB !== -1) return idxA - idxB;
            if (idxA !== -1) return -1;
            if (idxB !== -1) return 1;
            return keyA.localeCompare(keyB);
        });
}

function isWindowVerandahModel(modelKey, product) {
    const mk = String(modelKey || '').toLowerCase();
    const nm = String(product?.name || '').toLowerCase();
    const wt = String(product?.windowType || '').toLowerCase();
    return wt === 'verandah' || mk === 'window_verandah_straight_drop' || nm.includes('verandah') || nm.includes('straight drop');
}

function isWindowLockarmModel(modelKey, product) {
    const mk = String(modelKey || '').toLowerCase();
    const nm = String(product?.name || '').toLowerCase();
    const wt = String(product?.windowType || '').toLowerCase();
    return wt === 'lockarm' || mk.includes('lockarm') || nm.includes('lockarm');
}

function formatPillBtnLabel(raw) {
    return String(raw || '')
        .replace(/\s*\([^)]*\)/g, '')
        .replace(/^Change to\s+/i, '')
        .trim();
}

function renderCalcSpecControls() {
    const container = document.getElementById('calcSpecControlsContainer');
    const db = getCalcDb();
    if (!container || !db) return;

    const s = calcSpecState;
    if (s.orderKind === 'kit_only') {
        s.category = 'FAA';
        s.supplyType = 'kit';
    } else if (s.orderKind === 'skin_only') {
        s.category = 'SKIN ONLY';
    } else if (s.category === 'FAA') {
        s.supplyType = 'complete';
    }
    const prodKey = getCurrentCalcProductKey();
    const categoryProducts = Object.entries(db.products || {}).filter(([, p]) => p && p.category === s.category && !p.hidden);
    const product = (db.products[prodKey] && !db.products[prodKey].hidden)
        ? db.products[prodKey]
        : ((categoryProducts[0] && categoryProducts[0][1]) || Object.values(db.products || {}).find(p => p && !p.hidden) || Object.values(db.products || {})[0]);
    if (!product) {
        container.innerHTML = `<div style="padding:18px; border:1px dashed #cbd5e1; border-radius:8px; color:#64748b; text-align:center;">No products registered in this category yet. Add products in Settings → 1. Product Lines & Pricing.</div>`;
        return;
    }
    const pcOtherTypes = ['Duralloy', 'Duratec', 'Protexture'];
    if (!pcOtherTypes.includes(s.pcOtherType)) s.pcOtherType = 'Duralloy';
    if (s.controlSide !== 'Left' && s.controlSide !== 'Right') s.controlSide = 'Right';

    // =========================================================
    // FAA DEDICATED STEP-BY-STEP LAYOUT (Matches Reference UI)
    // =========================================================
    if (s.category === 'FAA') {
        const preferredFaaOrder = [
            'titan_open',
            'titan_trendy',
            'family_complete',
            'family_flex',
            'family_basic',
            'family_kompakt_c',
            'millennium'
        ];
        const faaEntries = Object.entries(db.products || {}).filter(([, p]) => p && p.category === 'FAA' && !p.hidden);
        faaEntries.sort(([a], [b]) => {
            const ia = preferredFaaOrder.indexOf(a);
            const ib = preferredFaaOrder.indexOf(b);
            if (ia !== -1 && ib !== -1) return ia - ib;
            if (ia !== -1) return -1;
            if (ib !== -1) return 1;
            return a.localeCompare(b);
        });
        const faaModels = faaEntries.map(([key, p]) => ({
            key,
            label: String(p.name || key).toUpperCase()
        }));
        if (faaModels.length > 0 && !faaModels.some(m => m.key === s.faaModel)) {
            s.faaModel = faaModels[0].key;
        }
        const activeFaaProd = db.products[s.faaModel] || product;

        const isKit = s.supplyType === 'kit';

        // Requirement 4: Only Acrylic fabrics for FAA + Fabric Code textbox
        const acrylicFabrics = Object.entries(db.fabrics || {}).filter(
            ([, fv]) => String(fv.category || '').trim().toLowerCase() === 'acrylic'
        );
        if (!acrylicFabrics.some(([fk]) => fk === s.fabricKey)) {
            s.fabricKey = acrylicFabrics[0]?.[0] || 'solscape';
        }

        // Requirement 3: Powder Coat Colour ('OTHERS' strictly at bottom + conditional Type & Code)
        const pcOpts = getOrderedPowderCoatEntries(db);
        if (!db.powderCoatOptions[s.pcColour]) s.pcColour = 'white';
        const isPcOthers = s.pcColour === 'other_durolly';

        // Operation & Motor Brand pill order: Becker, Somfy, ACE, Alpha
        const activeMotors = getActiveMotorsForCalc(activeFaaProd);
        const preferredMotorOrder = ['becker', 'somfy', 'ace', 'alpha'];
        const motorKeys = [
            ...preferredMotorOrder.filter(k => activeMotors[k]),
            ...Object.keys(activeMotors).filter(k => !preferredMotorOrder.includes(k))
        ];
        if (!motorKeys.includes(s.motorKey)) s.motorKey = motorKeys[0] || 'somfy';
        if (s.operation !== 'manual' && s.operation !== 'motorised') s.operation = 'motorised';

        sanitizeFaaLedState(s);
        const faaLedFlags = getFaaLedFlags(s.faaLed);
        const hasTray = Boolean(activeFaaProd.fabricTray);
        const sensorsList = s.operation === 'motorised' ? getActiveSensorsForCalc(activeFaaProd, s.motorKey) : [];
        const faaLedOptions = [
            { val: 'none', label: 'NONE' },
            { val: 'arm_led', label: 'ARM LED' },
            { val: 'maxi_led', label: 'MAXI LED' }
        ];

        // FAA Projection selectable options (standard 1600~4100mm merged with any custom model projections)
        const baseFaaProjs = [1600, 2100, 2600, 3100, 3600, 4100];
        const modelProjsClean = (activeFaaProd.projections || []).map(Number).filter(n => !isNaN(n) && n > 0);
        const faaProjChoices = Array.from(new Set([...baseFaaProjs, ...modelProjsClean])).sort((a, b) => a - b);
        const activeFaaProjs = modelProjsClean.length > 0 ? modelProjsClean : baseFaaProjs;
        const hasFaaDrop = s.dropMm !== '' && s.dropMm !== null && s.dropMm !== undefined && Number(s.dropMm) > 0;
        if (hasFaaDrop && !activeFaaProjs.includes(Number(s.dropMm))) {
            s.dropMm = '';
        }
        const selectedFaaDrop = (s.dropMm !== '' && Number(s.dropMm) > 0) ? Number(s.dropMm) : 0;
        const faaArmLengthMm = selectedFaaDrop > 0 ? Math.max(0, selectedFaaDrop - 100) : null;

        container.innerHTML = `
            <div style="display:flex; flex-direction:column;">
                <!-- STEP 2. MODEL* -->
                <div class="ord-step-block">
                    <div class="ord-step-heading">STEP 2. MODEL<span class="req">*</span></div>
                    <div style="display:flex; flex-wrap:wrap; gap:8px;">
                        ${faaModels.map(m => `
                            <button type="button" class="ord-pill-btn calc-faa-model-btn ${s.faaModel === m.key ? 'active' : ''}" data-model="${m.key}">
                                ${m.label}
                            </button>
                        `).join('')}
                    </div>
                </div>

                <!-- STEP 3. TYPE -->
                <div class="ord-step-block">
                    <div class="ord-step-heading">STEP 3. TYPE</div>
                    <div style="display:flex; flex-wrap:wrap; gap:10px;">
                        ${isKit ? `
                            <button type="button" class="ord-pill-btn active" style="cursor:default;">
                                KIT
                            </button>
                        ` : `
                            <button type="button" class="ord-pill-btn active" style="cursor:default;">
                                COMPLETE SYSTEM
                            </button>
                        `}
                    </div>
                </div>

                <!-- STEP 4. DETAILS -->
                <div class="ord-step-block">
                    <div class="ord-step-heading">STEP 4. DETAILS</div>
                    <div style="display:flex; flex-direction:column; gap:15px;">
                        <!-- Row 1: Width | Projection (Select) | Arm Length (Proj - 100mm) | Qty -->
                        <div style="display:grid; grid-template-columns: minmax(150px, 1fr) minmax(175px, 1.15fr) minmax(145px, 0.95fr) 105px; gap:14px; align-items:end; width:100%;">
                            <div>
                                <label style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:5px;">Width (mm) <span class="req">*</span></label>
                                <input type="number" id="ordWidthMm" required min="500" max="15000" step="10" value="${formatDimInputVal(s.widthMm)}" placeholder="${tOrders('Required (mm)', '필수 입력 (mm)')}" style="width:100%; padding:8px 12px; border:1px solid #cbd5e1; border-radius:6px; font-size:13.5px; font-weight:700; color:#0f172a;">
                            </div>
                            <div>
                                <label style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:5px;">Projection (mm) <span class="req">*</span></label>
                                <select id="ordDropMm" required class="form-select" style="width:100%; padding:8px 12px; font-size:13.5px; font-weight:700; color:${selectedFaaDrop > 0 ? '#0f172a' : '#64748b'};">
                                    <option value="" ${selectedFaaDrop === 0 ? 'selected' : ''}>${tOrders('-- Select Projection (mm) --', '-- 돌출 선택 (필수) --')}</option>
                                    ${faaProjChoices.map(p => {
                                        const armLen = p - 100;
                                        const supported = activeFaaProjs.includes(p);
                                        return `<option value="${p}" ${selectedFaaDrop === p ? 'selected' : ''} ${!supported ? 'disabled' : ''}>${p} mm (Arm: ${armLen} mm)${!supported ? ' — N/A' : ''}</option>`;
                                    }).join('')}
                                </select>
                            </div>
                            <div>
                                <label style="display:block; font-size:11.5px; font-weight:700; color:#1e40af; margin-bottom:5px;">Arm Length (mm)</label>
                                <div id="ordFaaArmLengthBox" style="width:100%; padding:8px 12px; border:1px solid #93c5fd; border-radius:6px; font-size:13.5px; font-weight:800; background:#eff6ff; color:#1d4ed8; display:flex; align-items:center; justify-content:space-between;">
                                    <span>${faaArmLengthMm !== null ? `${faaArmLengthMm} mm` : '-'}</span>
                                    <span style="font-size:11px; font-weight:600; color:#3b82f6;">(-100mm)</span>
                                </div>
                            </div>
                            <div>
                                <label style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:5px;">Qty</label>
                                <input type="number" id="ordQty" min="1" max="100" step="1" value="${s.qty}" style="width:100%; padding:8px 10px; border:1px solid #cbd5e1; border-radius:6px; font-size:13.5px; font-weight:700; color:#0f172a; text-align:center;">
                            </div>
                        </div>

                        <!-- Row 1-B (Right after Qty): FAA Valance Option (Type: Straight / Scallop + Length: default 180mm editable) -->
                        ${(() => {
                            if (isKit) s.faaValance = false;
                            if (!['Straight', 'Scallop'].includes(s.faaValanceType)) s.faaValanceType = 'Straight';
                            if (s.faaValanceLength === undefined || s.faaValanceLength === null || s.faaValanceLength === '') s.faaValanceLength = '180';
                            return `
                                <div style="border:1px solid ${(!isKit && s.faaValance) ? '#93c5fd' : '#e2e8f0'}; border-radius:8px; padding:10px 12px; background:${(!isKit && s.faaValance) ? '#f8fbff' : '#f8fafc'}; display:flex; flex-wrap:wrap; align-items:flex-end; gap:14px;">
                                    <div>
                                        <div style="height:16px; line-height:16px; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:5px;">Valance</div>
                                        <label title="${isKit ? tOrders('Not applicable to KIT Only orders', 'KIT 전용 주문에는 적용되지 않습니다') : ''}" style="display:inline-flex; align-items:center; gap:7px; height:38px; box-sizing:border-box; padding:0 14px; border-radius:6px; border:1.5px solid ${isKit ? '#e2e8f0' : (s.faaValance ? '#2563eb' : '#cbd5e1')}; background:${isKit ? '#f1f5f9' : (s.faaValance ? '#2563eb' : '#ffffff')}; color:${isKit ? '#94a3b8' : (s.faaValance ? '#ffffff' : '#1e293b')}; font-size:12.5px; font-weight:800; cursor:${isKit ? 'not-allowed' : 'pointer'}; user-select:none;">
                                            <input type="checkbox" id="calcFaaValanceChk" ${s.faaValance ? 'checked' : ''} ${isKit ? 'disabled' : ''} style="accent-color:#ffffff; margin:0;">
                                            <span>VALANCE${isKit ? ' (KIT N/A)' : ''}</span>
                                        </label>
                                    </div>
                                    ${(!isKit && s.faaValance) ? `
                                        <div style="min-width:165px;">
                                            <label style="display:block; height:16px; line-height:16px; font-size:11.5px; font-weight:700; color:#1e40af; margin-bottom:5px;">Type</label>
                                            <select id="calcFaaValanceTypeSelect" class="form-select" style="width:100%; height:38px; padding:0 12px; font-size:13px; font-weight:700; border-color:#60a5fa; background:#ffffff; color:#0f172a;">
                                                <option value="Straight" ${s.faaValanceType === 'Straight' ? 'selected' : ''}>Straight</option>
                                                <option value="Scallop" ${s.faaValanceType === 'Scallop' ? 'selected' : ''}>Scallop</option>
                                            </select>
                                        </div>
                                        <div style="width:135px;">
                                            <label style="display:block; height:16px; line-height:16px; font-size:11.5px; font-weight:700; color:#1e40af; margin-bottom:5px;">Length (mm)</label>
                                            <input type="number" id="calcFaaValanceLengthInput" min="50" max="1000" step="10" value="${escapeOrdersHtml(s.faaValanceLength)}" style="width:100%; height:38px; box-sizing:border-box; padding:0 10px; border:1.5px solid #60a5fa; border-radius:6px; font-size:13.5px; font-weight:700; background:#ffffff; color:#0f172a;">
                                        </div>
                                    ` : ''}
                                </div>
                            `;
                        })()}

                        <!-- Row 2: Fabric ($/sqm) [Acrylic Only] | Fabric Code. (Expanded full width) -->
                        <div style="display:grid; grid-template-columns: minmax(220px, 1fr) minmax(240px, 1.2fr); gap:14px; align-items:end; width:100%;">
                            <div>
                                <label style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:5px;">Fabric ($/sqm)</label>
                                ${isKit ? `
                                    <input type="text" value="No Fabric (KIT Only)" readonly class="form-select" style="width:100%; padding:8px 12px; background:#f1f5f9; color:#64748b;">
                                ` : `
                                    <select id="calcFabricSelect" class="form-select" style="width:100%; padding:8px 12px; font-size:13px;">
                                        ${acrylicFabrics.map(([fk, fv]) => `<option value="${fk}" ${s.fabricKey === fk ? 'selected' : ''}>[Acrylic] ${escapeOrdersHtml(fv.name)} (+$${fv.rate}/m²)</option>`).join('')}
                                    </select>
                                `}
                            </div>
                            <div>
                                <label style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:5px;">Fabric Code.</label>
                                <input
                                    type="text"
                                    id="calcFabricCodeInput"
                                    value="${isKit ? '' : escapeOrdersHtml(s.fabricCode || '')}"
                                    placeholder="${isKit ? 'N/A (KIT Only)' : tOrders('Enter Fabric Code...', '원단 코드 입력...')}"
                                    ${isKit ? 'disabled' : ''}
                                    style="width:100%; padding:8px 12px; border:1px solid #cbd5e1; border-radius:6px; font-size:13px; background:${isKit ? '#f1f5f9' : '#ffffff'}; color:#0f172a;"
                                >
                            </div>
                        </div>

                        <!-- Row 3: Powder Coat Colour | (When OTHERS selected -> Powder Coat Type + Powder Coat Code.) -->
                        <div style="display:grid; grid-template-columns: ${isPcOthers ? 'minmax(155px, 0.85fr) minmax(165px, 0.9fr) minmax(220px, 1.45fr)' : 'minmax(240px, 340px)'}; gap:14px; align-items:end; width:100%;">
                            <div>
                                <label style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:5px;">Powder Coat Colour</label>
                                <select id="calcPcColourSelect" class="form-select" style="width:100%; padding:8px 12px; font-size:13px;">
                                    ${pcOpts.map(([pk, pv]) => `<option value="${pk}" ${s.pcColour === pk ? 'selected' : ''}>${escapeOrdersHtml(pv.label)}</option>`).join('')}
                                </select>
                            </div>
                            ${isPcOthers ? `
                                <div>
                                    <label style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:5px;">Powder Coat Type</label>
                                    <select id="calcPcOtherTypeSelect" class="form-select" style="width:100%; padding:8px 12px; font-size:13px;">
                                        ${pcOtherTypes.map(pt => `<option value="${pt}" ${s.pcOtherType === pt ? 'selected' : ''}>${pt}</option>`).join('')}
                                    </select>
                                </div>
                                <div>
                                    <label style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:5px;">Powder Coat Code.</label>
                                    <input
                                        type="text"
                                        id="calcPcOtherCodeInput"
                                        value="${escapeOrdersHtml(s.pcOtherCode || '')}"
                                        placeholder="${tOrders('Enter Powder Coat Code...', '파우더 코팅 코드 입력...')}"
                                        style="width:100%; padding:8px 12px; border:1px solid #cbd5e1; border-radius:6px; font-size:13px; color:#0f172a;"
                                    >
                                </div>
                            ` : ''}
                        </div>

                        <!-- Row 4: Operation | Motor Brand | Control Side -->
                        <div style="display:flex; flex-wrap:wrap; align-items:flex-end; gap:14px; padding-top:2px;">
                            <div>
                                <label style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:5px;">Operation</label>
                                <div style="display:flex; gap:6px;">
                                    <button type="button" class="ord-pill-btn calc-faa-op-btn ${s.operation === 'manual' ? 'active' : ''}" data-op="manual" style="min-width:96px;">Manual Gear</button>
                                    <button type="button" class="ord-pill-btn calc-faa-op-btn ${s.operation === 'motorised' ? 'active' : ''}" data-op="motorised" style="min-width:96px;">Motorised</button>
                                </div>
                            </div>

                            <div style="border-left:1px solid #cbd5e1; padding-left:14px;">
                                <label style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:5px;">Motor Brand</label>
                                <div style="display:flex; flex-wrap:wrap; gap:6px;">
                                    ${motorKeys.map(mk => `
                                        <button type="button" class="ord-pill-btn calc-faa-motor-btn ${s.operation === 'motorised' && s.motorKey === mk ? 'active' : ''}" data-motor="${mk}" ${s.operation !== 'motorised' ? 'disabled' : ''} style="min-width:74px;">
                                            ${escapeOrdersHtml(activeMotors[mk].name)}
                                        </button>
                                    `).join('')}
                                </div>
                            </div>

                            <div style="border-left:1px solid #cbd5e1; padding-left:14px; min-width:140px; flex:1; max-width:200px;">
                                <label style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:5px;">Control Side</label>
                                <select id="ordControlSide" class="form-select" style="width:100%; padding:8px 12px; font-size:13px;">
                                    <option value="Right" ${s.controlSide === 'Right' ? 'selected' : ''}>Right</option>
                                    <option value="Left" ${s.controlSide === 'Left' ? 'selected' : ''}>Left</option>
                                </select>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- STEP 5. OPTIONS -->
                <div class="ord-step-block" style="border-bottom:none; padding-bottom:2px; margin-bottom:0;">
                    <div class="ord-step-heading">STEP 5. OPTIONS</div>
                    <div style="display:flex; flex-direction:column; gap:12px;">
                        <div style="display:flex; flex-wrap:wrap; align-items:flex-start; gap:18px;">
                            <div>
                                <label style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:5px;">LED Lighting</label>
                                <div role="group" aria-label="LED Lighting" style="display:flex; flex-wrap:wrap; gap:8px;">
                                    ${faaLedOptions.map(opt => {
                                        const isSelected = opt.val === 'none'
                                            ? s.faaLed === 'none'
                                            : (opt.val === 'arm_led' ? faaLedFlags.arm : faaLedFlags.maxi);
                                        return `
                                            <button
                                                type="button"
                                                aria-pressed="${isSelected ? 'true' : 'false'}"
                                                class="ord-pill-btn calc-faa-led-btn ${isSelected ? 'active' : ''}"
                                                data-led="${opt.val}"
                                                style="min-width:104px;"
                                            >
                                                ${opt.label}
                                            </button>
                                        `;
                                    }).join('')}
                                </div>
                                <div id="calcFaaLedHintBox">${buildFaaLedHintHtml(s)}</div>
                            </div>
                            ${hasTray ? `
                                <div style="border-left:1px solid #cbd5e1; padding-left:18px;">
                                    <label style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:5px;">Fabric Tray (FAMILY)</label>
                                    <div role="radiogroup" aria-label="Fabric Tray (FAMILY)" style="display:flex; flex-wrap:wrap; gap:8px;">
                                        ${[
                                            { val: 'no', label: 'None' },
                                            { val: 'yes', label: 'Fabric Tray' }
                                        ].map(opt => {
                                            const isSelected = (s.fabricTray === 'yes' ? 'yes' : 'no') === opt.val;
                                            return `
                                                <button
                                                    type="button"
                                                    role="radio"
                                                    aria-checked="${isSelected ? 'true' : 'false'}"
                                                    class="ord-pill-btn calc-faa-tray-btn ${isSelected ? 'active' : ''}"
                                                    data-tray="${opt.val}"
                                                    style="min-width:104px;"
                                                >
                                                    ${opt.label}
                                                </button>
                                            `;
                                        }).join('')}
                                    </div>
                                </div>
                            ` : ''}
                        </div>

                        ${sensorsList.length > 0 ? `
                            <div style="border:1px solid #cbd5e1; border-radius:8px; padding:10px 12px; background:#ffffff;">
                                <div style="font-size:11.5px; font-weight:700; color:#334155; margin-bottom:8px;">
                                    ${tOrders('Sensors & Remotes', '센서 및 리모컨 옵션')} (${escapeOrdersHtml(activeMotors[s.motorKey]?.name || s.motorKey)})
                                </div>
                                <div style="display:grid; grid-template-columns: repeat(auto-fill, minmax(175px, 1fr)); gap:8px;">
                                    ${sensorsList.map(sr => `
                                        <label style="display:flex; align-items:center; justify-content:space-between; gap:8px; font-size:12px; padding:8px 10px; border-radius:6px; border:1px solid ${s.selectedSensors[sr.id] ? '#2563eb' : '#cbd5e1'}; background:${s.selectedSensors[sr.id] ? '#eff6ff' : '#f8fafc'}; cursor:pointer;">
                                            <span style="display:flex; align-items:flex-start; gap:6px; line-height:1.3;">
                                                <input type="checkbox" class="calc-sensor-cb" data-sensor-id="${sr.id}" ${s.selectedSensors[sr.id] ? 'checked' : ''} style="margin-top:2px;">
                                                <span>${escapeOrdersHtml(sr.name)}</span>
                                            </span>
                                            <strong style="color:#1e40af; white-space:nowrap;">+$${sr.price}</strong>
                                        </label>
                                    `).join('')}
                                </div>
                            </div>
                        ` : ''}
                    </div>
                </div>
            </div>
        `;

        bindCalcSpecControlEvents();
        return;
    }

    // =========================================================
    // SKIN ONLY DEDICATED LAYOUT (OZTECH SKIN / FAA SKIN / GENIUS SKIN / WA SKIN)
    // =========================================================
    if (s.category === 'SKIN ONLY') {
        const skinModels = (Array.isArray(db.skinOnlyModels) && db.skinOnlyModels.length > 0)
            ? db.skinOnlyModels
            : [
                { key: 'skin_oztech', name: 'OZTECH SKIN' },
                { key: 'skin_faa', name: 'FAA SKIN' },
                { key: 'skin_genius', name: 'GENIUS SKIN' },
                { key: 'skin_wa', name: 'WA SKIN' }
            ];
        if (!skinModels.some(m => m.key === s.skinModel)) {
            s.skinModel = skinModels[0]?.key || 'skin_oztech';
        }
        const activeSkinProd = db.products[s.skinModel] || product;
        const skinType = String(activeSkinProd?.skinType || '').toLowerCase()
            || (s.skinModel.includes('oztech') ? 'oztech'
                : (s.skinModel.includes('faa') ? 'faa'
                    : (s.skinModel.includes('genius') ? 'genius' : 'wa')));

        const isOzSkin = skinType === 'oztech';
        const isFaaSkin = skinType === 'faa';
        const isGeniusSkin = skinType === 'genius';
        const isWaSkin = skinType === 'wa';

        const fabricEntries = isOzSkin
            ? Object.entries(db.oztechFabrics || {})
            : (isFaaSkin
                ? Object.entries(db.fabrics || {}).filter(([, fv]) => String(fv.category || '').trim().toLowerCase() === 'acrylic')
                : Object.entries(db.fabrics || {}));
        const finalFabEntries = fabricEntries.length > 0 ? fabricEntries : Object.entries(db.fabrics || {});
        if (!finalFabEntries.some(([fk]) => fk === s.fabricKey)) {
            s.fabricKey = finalFabEntries[0]?.[0] || (isOzSkin ? 'oz_solscape' : 'solscape');
        }

        const skinValVal = ['NONE', 'Straight', 'Scallop'].includes(s.skinValance) ? s.skinValance : 'NONE';
        const showSkinValLen = (isFaaSkin || isWaSkin) && skinValVal !== 'NONE';
        const systemSizeNoticeHtml = (isOzSkin || isGeniusSkin)
            ? `<div style="padding:7px 12px; border-radius:6px; background:#fef2f2; border:1px solid #fecaca; color:#dc2626; font-size:12.5px; font-weight:800; display:flex; align-items:center; gap:6px;">
                   <span>⚠️ Please input the system size, not fabric size.</span>
               </div>`
            : '';

        let detailsRowsHtml = '';
        if (isOzSkin) {
            detailsRowsHtml = `
                ${systemSizeNoticeHtml}
                <!-- Row 1 (OZTECH SKIN): Width | Front Height | Back Height | Projection | Qty -->
                <div style="display:grid; grid-template-columns: repeat(4, minmax(110px, 1fr)) 78px; gap:12px; align-items:end; width:100%;">
                    <div>
                        <label style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:5px;">Width (mm) <span class="req">*</span></label>
                        <input type="number" id="ordWidthMm" required min="500" max="15000" step="10" value="${formatDimInputVal(s.widthMm)}" placeholder="${tOrders('Required', '필수')}" style="width:100%; padding:8px 10px; border:1px solid #cbd5e1; border-radius:6px; font-size:13.5px; font-weight:700; color:#0f172a;">
                    </div>
                    <div>
                        <label style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:5px;">Front Height (mm)</label>
                        <input type="number" id="ordOzFrontHeightMm" min="0" max="15000" step="10" value="${escapeOrdersHtml(s.oztechFrontHeightMm || '')}" placeholder="0" style="width:100%; padding:8px 10px; border:1px solid #cbd5e1; border-radius:6px; font-size:13.5px; font-weight:700; color:#0f172a;">
                    </div>
                    <div>
                        <label style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:5px;">Back Height (mm)</label>
                        <input type="number" id="ordOzBackHeightMm" min="0" max="15000" step="10" value="${escapeOrdersHtml(s.oztechBackHeightMm || '')}" placeholder="0" style="width:100%; padding:8px 10px; border:1px solid #cbd5e1; border-radius:6px; font-size:13.5px; font-weight:700; color:#0f172a;">
                    </div>
                    <div>
                        <label style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:5px;">Projection (mm) <span class="req">*</span></label>
                        <input type="number" id="ordDropMm" required min="500" max="20000" step="10" value="${formatDimInputVal(s.dropMm)}" placeholder="${tOrders('Required', '필수')}" style="width:100%; padding:8px 10px; border:1px solid #cbd5e1; border-radius:6px; font-size:13.5px; font-weight:700; color:#0f172a;">
                    </div>
                    <div>
                        <label style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:5px;">Qty</label>
                        <input type="number" id="ordQty" min="1" max="100" step="1" value="${s.qty}" style="width:100%; padding:8px 8px; border:1px solid #cbd5e1; border-radius:6px; font-size:13.5px; font-weight:700; color:#0f172a; text-align:center;">
                    </div>
                </div>

                <!-- Row 2 (OZTECH SKIN): Fabric | Fabric Colour | Lighting | Back Flap -->
                <div style="display:grid; grid-template-columns: minmax(190px, 1.25fr) minmax(170px, 1.1fr) 130px 115px; gap:12px; align-items:end; width:100%;">
                    <div>
                        <label style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:5px;">Fabric ($/sqm)</label>
                        <select id="calcFabricSelect" class="form-select" style="width:100%; padding:8px 10px; font-size:13px;">
                            ${finalFabEntries.map(([fk, fv]) => `<option value="${fk}" ${s.fabricKey === fk ? 'selected' : ''}>[${escapeOrdersHtml(fv.category)}] ${escapeOrdersHtml(fv.name)} (+$${fv.rate}/m²)</option>`).join('')}
                        </select>
                    </div>
                    <div>
                        <label style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:5px;">Fabric Colour</label>
                        <input type="text" id="calcFabricCodeInput" value="${escapeOrdersHtml(s.fabricCode || '')}" placeholder="${tOrders('Enter Fabric Colour / Code...', '원단 컬러 / 코드 입력...')}" style="width:100%; padding:8px 10px; border:1px solid #cbd5e1; border-radius:6px; font-size:13px; background:#ffffff; color:#0f172a;">
                    </div>
                    <div>
                        <label for="calcSkinLightingSelect" style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:5px;">Lighting</label>
                        <select id="calcSkinLightingSelect" class="form-select" style="width:100%; padding:8px 10px; font-size:13px; font-weight:700;">
                            ${['No', 'Yes', 'UNILED', 'MAXI LED'].map(opt => `<option value="${opt}" ${(s.skinLighting || 'No') === opt ? 'selected' : ''}>${opt}</option>`).join('')}
                        </select>
                    </div>
                    <div>
                        <label for="calcSkinBackFlapSelect" style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:5px;">Back Flap</label>
                        <select id="calcSkinBackFlapSelect" class="form-select" style="width:100%; padding:8px 10px; font-size:13px; font-weight:700;">
                            ${['No', 'Yes'].map(opt => `<option value="${opt}" ${(s.skinBackFlap || 'No') === opt ? 'selected' : ''}>${opt}</option>`).join('')}
                        </select>
                    </div>
                </div>
            `;
        } else if (isGeniusSkin) {
            detailsRowsHtml = `
                ${systemSizeNoticeHtml}
                <!-- Row 1 (GENIUS SKIN): Type | Width | Drop | Qty -->
                <div style="display:grid; grid-template-columns: minmax(150px, 1fr) minmax(135px, 1fr) minmax(135px, 1fr) 90px; gap:12px; align-items:end; width:100%;">
                    <div>
                        <label for="calcSkinGeniusTypeSelect" style="display:block; font-size:11.5px; font-weight:700; color:#1e40af; margin-bottom:5px;">Type</label>
                        <select id="calcSkinGeniusTypeSelect" class="form-select" style="width:100%; padding:8px 10px; font-size:13px; font-weight:800; border-color:#93c5fd; background:#f8fbff;">
                            ${['PIVOT', 'ZIP', 'FLEXI ZIP', 'WIRE GUIDE', 'DROP'].map(gt => `<option value="${gt}" ${(s.skinGeniusType || 'PIVOT') === gt ? 'selected' : ''}>${gt}</option>`).join('')}
                        </select>
                    </div>
                    <div>
                        <label style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:5px;">Width (mm) <span class="req">*</span></label>
                        <input type="number" id="ordWidthMm" required min="500" max="15000" step="10" value="${formatDimInputVal(s.widthMm)}" placeholder="${tOrders('Required', '필수')}" style="width:100%; padding:8px 10px; border:1px solid #cbd5e1; border-radius:6px; font-size:13.5px; font-weight:700; color:#0f172a;">
                    </div>
                    <div>
                        <label style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:5px;">Drop (mm) <span class="req">*</span></label>
                        <input type="number" id="ordDropMm" required min="500" max="20000" step="10" value="${formatDimInputVal(s.dropMm)}" placeholder="${tOrders('Required', '필수')}" style="width:100%; padding:8px 10px; border:1px solid #cbd5e1; border-radius:6px; font-size:13.5px; font-weight:700; color:#0f172a;">
                    </div>
                    <div>
                        <label style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:5px;">Qty</label>
                        <input type="number" id="ordQty" min="1" max="100" step="1" value="${s.qty}" style="width:100%; padding:8px 8px; border:1px solid #cbd5e1; border-radius:6px; font-size:13.5px; font-weight:700; color:#0f172a; text-align:center;">
                    </div>
                </div>

                <!-- Row 2 (GENIUS SKIN): Fabric | Fabric Colour -->
                <div style="display:grid; grid-template-columns: minmax(220px, 1fr) minmax(220px, 1.15fr); gap:14px; align-items:end; width:100%;">
                    <div>
                        <label style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:5px;">Fabric ($/sqm)</label>
                        <select id="calcFabricSelect" class="form-select" style="width:100%; padding:8px 12px; font-size:13px;">
                            ${finalFabEntries.map(([fk, fv]) => `<option value="${fk}" ${s.fabricKey === fk ? 'selected' : ''}>[${escapeOrdersHtml(fv.category)}] ${escapeOrdersHtml(fv.name)} (+$${fv.rate}/m²)</option>`).join('')}
                        </select>
                    </div>
                    <div>
                        <label style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:5px;">Fabric Colour</label>
                        <input type="text" id="calcFabricCodeInput" value="${escapeOrdersHtml(s.fabricCode || '')}" placeholder="${tOrders('Enter Fabric Colour / Code...', '원단 컬러 / 코드 입력...')}" style="width:100%; padding:8px 12px; border:1px solid #cbd5e1; border-radius:6px; font-size:13px; background:#ffffff; color:#0f172a;">
                    </div>
                </div>
            `;
        } else {
            // FAA SKIN & WA SKIN
            detailsRowsHtml = `
                <!-- Row 1 (FAA SKIN / WA SKIN): Width | Drop | Qty -->
                <div style="display:grid; grid-template-columns: minmax(170px, 1fr) minmax(170px, 1fr) 110px; gap:14px; align-items:end; width:100%;">
                    <div>
                        <label style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:5px;">Width (mm) <span class="req">*</span></label>
                        <input type="number" id="ordWidthMm" required min="500" max="15000" step="10" value="${formatDimInputVal(s.widthMm)}" placeholder="${tOrders('Required (mm)', '필수 입력 (mm)')}" style="width:100%; padding:8px 12px; border:1px solid #cbd5e1; border-radius:6px; font-size:13.5px; font-weight:700; color:#0f172a;">
                    </div>
                    <div>
                        <label style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:5px;">Drop (mm) <span class="req">*</span></label>
                        <input type="number" id="ordDropMm" required min="500" max="20000" step="10" value="${formatDimInputVal(s.dropMm)}" placeholder="${tOrders('Required (mm)', '필수 입력 (mm)')}" style="width:100%; padding:8px 12px; border:1px solid #cbd5e1; border-radius:6px; font-size:13.5px; font-weight:700; color:#0f172a;">
                    </div>
                    <div>
                        <label style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:5px;">Qty</label>
                        <input type="number" id="ordQty" min="1" max="100" step="1" value="${s.qty}" style="width:100%; padding:8px 10px; border:1px solid #cbd5e1; border-radius:6px; font-size:13.5px; font-weight:700; color:#0f172a; text-align:center;">
                    </div>
                </div>

                <!-- Row 2 (FAA SKIN / WA SKIN): Fabric | Fabric Colour | Valance -->
                <div style="display:grid; grid-template-columns: minmax(200px, 1.1fr) minmax(180px, 1fr) minmax(135px, 0.75fr) ${showSkinValLen ? '110px' : ''}; gap:12px; align-items:end; width:100%;">
                    <div>
                        <label style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:5px;">Fabric ($/sqm)</label>
                        <select id="calcFabricSelect" class="form-select" style="width:100%; padding:8px 12px; font-size:13px;">
                            ${finalFabEntries.map(([fk, fv]) => `<option value="${fk}" ${s.fabricKey === fk ? 'selected' : ''}>[${escapeOrdersHtml(fv.category)}] ${escapeOrdersHtml(fv.name)} (+$${fv.rate}/m²)</option>`).join('')}
                        </select>
                    </div>
                    <div>
                        <label style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:5px;">Fabric Colour</label>
                        <input type="text" id="calcFabricCodeInput" value="${escapeOrdersHtml(s.fabricCode || '')}" placeholder="${tOrders('Enter Fabric Colour / Code...', '원단 컬러 / 코드 입력...')}" style="width:100%; padding:8px 12px; border:1px solid #cbd5e1; border-radius:6px; font-size:13px; background:#ffffff; color:#0f172a;">
                    </div>
                    <div>
                        <label for="calcSkinValanceSelect" style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:5px;">Valance</label>
                        <select id="calcSkinValanceSelect" class="form-select" style="width:100%; padding:8px 10px; font-size:13px; font-weight:700;">
                            <option value="NONE" ${skinValVal === 'NONE' ? 'selected' : ''}>NONE</option>
                            <option value="Straight" ${skinValVal === 'Straight' ? 'selected' : ''}>Straight</option>
                            <option value="Scallop" ${skinValVal === 'Scallop' ? 'selected' : ''}>Scallop</option>
                        </select>
                    </div>
                    ${showSkinValLen ? `
                        <div>
                            <label for="calcSkinValanceLenInput" style="display:block; font-size:11.5px; font-weight:700; color:#1e40af; margin-bottom:5px;">Valance (mm)</label>
                            <input type="number" id="calcSkinValanceLenInput" min="50" max="1000" step="10" value="${escapeOrdersHtml(s.skinValanceLength || '180')}" style="width:100%; padding:8px 10px; border:1.5px solid #60a5fa; border-radius:6px; font-size:13px; font-weight:700; background:#eff6ff; color:#0f172a;">
                        </div>
                    ` : ''}
                </div>
            `;
        }

        container.innerHTML = `
            <div style="display:flex; flex-direction:column;">
                <!-- STEP 2. MODEL* -->
                <div class="ord-step-block">
                    <div class="ord-step-heading">STEP 2. MODEL<span class="req">*</span></div>
                    <div style="display:flex; flex-wrap:wrap; gap:8px;">
                        ${skinModels.map(m => `
                            <button type="button" class="ord-pill-btn calc-skin-model-btn ${s.skinModel === m.key ? 'active' : ''}" data-model="${escapeOrdersHtml(m.key)}" style="min-width:128px;">
                                ${escapeOrdersHtml(String(m.name || m.key).toUpperCase())}
                            </button>
                        `).join('')}
                    </div>
                </div>

                <!-- STEP 3. DETAILS -->
                <div class="ord-step-block">
                    <div class="ord-step-heading">STEP 3. DETAILS</div>
                    <div style="display:flex; flex-direction:column; gap:14px;">
                        ${detailsRowsHtml}
                    </div>
                </div>

                <!-- STEP 4. OPTIONS -->
                <div class="ord-step-block" style="border-bottom:none; padding-bottom:2px; margin-bottom:0;">
                    <div class="ord-step-heading">STEP 4. OPTIONS</div>
                    <div style="border:1px solid #cbd5e1; border-radius:8px; padding:10px 12px; background:#ffffff;">
                        <label for="calcSkinOptionsInput" style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:6px;">${tOrders('Options (Spline, Welding, Pockets, Special Finishing, etc.)', '옵션 (Options — 스플라인, 웰딩, 포켓, 특수 마감 등)')}</label>
                        <input type="text" id="calcSkinOptionsInput" value="${escapeOrdersHtml(s.skinOptionsText || '')}" placeholder="${tOrders('Enter Skin Only options...', 'Skin Only 추가 옵션을 입력하세요...')}" style="width:100%; padding:8px 12px; border:1px solid #cbd5e1; border-radius:6px; font-size:13px; color:#0f172a; background:#ffffff;">
                    </div>
                </div>
            </div>
        `;

        bindCalcSpecControlEvents();
        return;
    }

    // =========================================================
    // UNIFIED STEP-BY-STEP LAYOUT FOR DROP AWNING / WINDOW AWNINGS / OZTECH / LOUVRE
    // (Matches FAA STEP 2 -> STEP 3 -> STEP 4 -> STEP 5 Pill-Button Design)
    // =========================================================
    const activeMotors = getActiveMotorsForCalc(product);
    const preferredMotorOrder = ['becker', 'somfy', 'ace', 'alpha', 'direct_drive'];
    const motorKeys = [
        ...preferredMotorOrder.filter(k => activeMotors[k]),
        ...Object.keys(activeMotors).filter(k => !preferredMotorOrder.includes(k))
    ];
    if (!motorKeys.includes(s.motorKey)) s.motorKey = motorKeys[0] || 'somfy';

    let opOptions = [];
    const isWaCat = s.category === 'WINDOW AWNINGS';
    const isWaVerandah = isWaCat && isWindowVerandahModel(s.windowAwningModel, product);
    const isWaLockarm = isWaCat && isWindowLockarmModel(s.windowAwningModel, product);
    if (s.category === 'DROP A') {
        opOptions = [{ val: 'manual', label: 'Manual Gear' }];
        if (product.springPrices) opOptions.push({ val: 'spring', label: 'Spring' });
        opOptions.push({ val: 'motorised', label: 'Motorised' });
    } else if (isWaCat) {
        if (isWaVerandah) {
            opOptions = [
                { val: 'rope_pulley', label: 'Rope & Pulley' },
                { val: 'spring', label: 'Spring' },
                { val: 'manual', label: 'Manual Gear' },
                { val: 'motorised', label: 'Motorised' }
            ];
        } else if (isWaLockarm) {
            opOptions = [
                { val: 'spring', label: 'Spring' },
                { val: 'manual', label: 'Manual Gear' },
                { val: 'motorised', label: 'Motorised' }
            ];
        } else {
            opOptions = [
                { val: 'manual', label: 'Manual Gear' },
                { val: 'tape', label: 'Tape' },
                { val: 'cord', label: 'Cord' },
                { val: 'motorised', label: 'Motorised' }
            ];
        }
    } else {
        opOptions = [{ val: 'motorised', label: 'Motorised' }];
        s.operation = 'motorised';
    }
    if (!opOptions.some(o => o.val === s.operation)) s.operation = opOptions[0].val;

    // Build STEP 2 & STEP 3 per category
    let step2And3Html = '';
    if (s.category === 'DROP A') {
        const preferredDropOrder = ['GENIUS', 'TRUSCREEN', 'FIXED'];
        const rawGroups = Object.keys(db.dropAModels);
        const groups = [
            ...preferredDropOrder.filter(g => rawGroups.includes(g)),
            ...rawGroups.filter(g => !preferredDropOrder.includes(g))
        ];
        if (!groups.includes(s.dropAGroup)) s.dropAGroup = groups[0] || 'GENIUS';
        const subModels = db.dropAModels[s.dropAGroup] || [];
        if (!subModels.some(m => m.key === s.dropAModel)) s.dropAModel = subModels[0]?.key || 'genius_zip';

        step2And3Html = `
            <!-- STEP 2. SERIES* -->
            <div class="ord-step-block">
                <div class="ord-step-heading">STEP 2. SERIES<span class="req">*</span></div>
                <div style="display:flex; flex-wrap:wrap; gap:8px;">
                    ${groups.map(g => `
                        <button type="button" class="ord-pill-btn calc-dropa-group-btn ${s.dropAGroup === g ? 'active' : ''}" data-group="${escapeOrdersHtml(g)}" style="min-width:110px;">
                            ${escapeOrdersHtml(g)}
                        </button>
                    `).join('')}
                </div>
            </div>

            <!-- STEP 3. MODEL* -->
            <div class="ord-step-block">
                <div class="ord-step-heading">STEP 3. MODEL<span class="req">*</span></div>
                <div style="display:flex; flex-wrap:wrap; gap:8px;">
                    ${subModels.map(m => `
                        <button type="button" class="ord-pill-btn calc-dropa-model-btn ${s.dropAModel === m.key ? 'active' : ''}" data-model="${m.key}" style="min-width:104px;">
                            ${escapeOrdersHtml(formatPillBtnLabel(m.name))}
                        </button>
                    `).join('')}
                </div>
            </div>
        `;
    } else if (s.category === 'WINDOW AWNINGS') {
        const waModels = (Array.isArray(db.windowAwningModels) && db.windowAwningModels.length > 0)
            ? db.windowAwningModels
            : [
                { key: 'window_sys2000_lockarm', name: 'SYSTEM 2000 LOCKARM' },
                { key: 'window_sys2000_pivotarm', name: 'SYSTEM 2000 PIVOTARM' },
                { key: 'window_auto_lockarm', name: 'AUTOMATIC LOCKARM' },
                { key: 'window_robusta_pivotarm', name: 'ROBUSTA PIVOTARM' },
                { key: 'window_verandah_straight_drop', name: 'VERANDAH STRAIGHT DROP' }
            ];
        if (!waModels.some(m => m.key === s.windowAwningModel)) s.windowAwningModel = waModels[0]?.key || 'window_sys2000_lockarm';

        step2And3Html = `
            <!-- STEP 2. MODEL* -->
            <div class="ord-step-block">
                <div class="ord-step-heading">STEP 2. MODEL<span class="req">*</span></div>
                <div style="display:flex; flex-wrap:wrap; gap:8px;">
                    ${waModels.map(m => `
                        <button type="button" class="ord-pill-btn calc-wa-model-btn ${s.windowAwningModel === m.key ? 'active' : ''}" data-model="${m.key}">
                            ${escapeOrdersHtml(formatPillBtnLabel(m.name.replace(/^Window\s*-\s*/i, '')).toUpperCase())}
                        </button>
                    `).join('')}
                </div>
            </div>
        `;
    } else if (s.category === 'OZTECH') {
        const preferredOzGroups = ['IZI', 'IZI SLOPE', 'MUSE', 'TERA', 'ARISTO', 'HALO', 'HALO+', 'HARBOUR', 'HARBOUR+'];
        const rawOzGroups = Object.keys(db.oztechModels);
        const ozGroups = [
            ...preferredOzGroups.filter(g => rawOzGroups.includes(g)),
            ...rawOzGroups.filter(g => !preferredOzGroups.includes(g))
        ];
        if (!ozGroups.includes(s.oztechGroup)) s.oztechGroup = ozGroups[0] || 'IZI';
        const ozSubList = db.oztechModels[s.oztechGroup] || [];
        if (!ozSubList.some(m => m.key === s.oztechModel)) s.oztechModel = ozSubList[0]?.key || 'oztech_izi_wall_bracket';
        const modCfg = (product && product.moduleConfig) ? product.moduleConfig : db.oztechModules;
        const canonicalModOrder = ['single', 'double', 'triple'];
        const rawAvailMods = Object.keys(modCfg).filter(mk => !product?.modulePrices || product.modulePrices[mk]);
        const availableModules = [
            ...canonicalModOrder.filter(mk => rawAvailMods.includes(mk)),
            ...rawAvailMods.filter(mk => !canonicalModOrder.includes(mk))
        ];
        if (!availableModules.includes(s.oztechModule)) {
            s.oztechModule = availableModules[0] || 'single';
        }
        const curModCfg = modCfg[s.oztechModule] || {};
        const rafterCount = curModCfg.noRafters || (product?.raftersByModule && product.raftersByModule[s.oztechModule]) || null;

        step2And3Html = `
            <!-- STEP 2. MODEL* -->
            <div class="ord-step-block">
                <div class="ord-step-heading">STEP 2. MODEL<span class="req">*</span></div>
                <div style="display:flex; flex-wrap:wrap; gap:8px;">
                    ${ozGroups.map(g => `
                        <button type="button" class="ord-pill-btn calc-oz-group-btn ${s.oztechGroup === g ? 'active' : ''}" data-group="${escapeOrdersHtml(g)}" style="min-width:86px;">
                            ${escapeOrdersHtml(g)}
                        </button>
                    `).join('')}
                </div>
            </div>

            <!-- STEP 3. TYPE & MODULE -->
            <div class="ord-step-block">
                <div class="ord-step-heading">STEP 3. TYPE &amp; MODULE</div>
                <div style="display:flex; flex-direction:column; gap:10px;">
                    <div style="display:flex; flex-wrap:wrap; align-items:flex-end; gap:16px;">
                        <div>
                            <label style="display:block; font-size:11px; font-weight:700; color:#475569; margin-bottom:5px;">Structure Type</label>
                            <div style="display:flex; flex-wrap:wrap; gap:8px;">
                                ${ozSubList.map(m => `
                                    <button type="button" class="ord-pill-btn calc-oz-model-btn ${s.oztechModel === m.key ? 'active' : ''}" data-model="${m.key}">
                                        ${escapeOrdersHtml(formatPillBtnLabel(m.name))}
                                    </button>
                                `).join('')}
                            </div>
                        </div>
                        <div style="border-left:1px solid #cbd5e1; padding-left:16px;">
                            <label style="display:block; font-size:11px; font-weight:700; color:#475569; margin-bottom:5px;">Module</label>
                            <div style="display:flex; flex-wrap:wrap; gap:8px;">
                                ${availableModules.map(mk => `
                                    <button type="button" class="ord-pill-btn calc-oz-module-btn ${s.oztechModule === mk ? 'active' : ''}" data-module="${mk}">
                                        ${escapeOrdersHtml(formatPillBtnLabel((modCfg[mk]?.label) || mk.toUpperCase()))}
                                    </button>
                                `).join('')}
                            </div>
                        </div>
                    </div>
                    ${(rafterCount || product?.motorBoxNote) ? `
                        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; font-size:12px; background:#eff6ff; color:#1e40af; padding:7px 12px; border-radius:6px; border:1px solid #bfdbfe; font-weight:700;">
                            ${rafterCount ? `<span>No. Rafters: ${rafterCount}</span>` : ''}
                            ${product?.motorBoxNote ? `<span>✓ ${escapeOrdersHtml(product.motorBoxNote)}</span>` : ''}
                        </div>
                    ` : ''}
                </div>
            </div>
        `;
    } else if (s.category === 'LOUVRE') {
        const lvModels = db.louvreModels || [];
        if (!lvModels.some(m => m.key === s.louvreModel)) s.louvreModel = lvModels[0]?.key || 'grand_louvre';
        const isLouvreFlex = s.louvreModel === 'louvre_flex';
        const curLvMod = getLouvreFlexModuleByWidth(s.widthMm);
        const lvTipText = tOrders(
            'Single: up to 3,500mm · Double: 3,501 ~ 6,000mm · Triple: 6,001 ~ 8,000mm',
            'Single: ~3,500mm · Double: 3,501~6,000mm · Triple: 6,001~8,000mm'
        );

        step2And3Html = `
            <!-- STEP 2. MODEL* -->
            <div class="ord-step-block">
                <div class="ord-step-heading">STEP 2. MODEL<span class="req">*</span></div>
                <div style="display:flex; flex-wrap:wrap; gap:8px;">
                    ${lvModels.map(m => `
                        <button type="button" class="ord-pill-btn calc-louvre-model-btn ${s.louvreModel === m.key ? 'active' : ''}" data-model="${m.key}" style="min-width:130px;">
                            ${escapeOrdersHtml(m.name.toUpperCase())}
                        </button>
                    `).join('')}
                </div>
            </div>

            <!-- STEP 3. MODULE -->
            <div class="ord-step-block">
                <div class="ord-step-heading">STEP 3. MODULE</div>
                <div style="display:flex; flex-wrap:wrap; align-items:center; gap:8px;">
                    ${isLouvreFlex ? `
                        ${LOUVRE_FLEX_MODULES.map(mod => `
                            <button type="button" class="ord-pill-btn calc-louvre-mod-btn ${curLvMod.key === mod.key ? 'active' : ''}" data-lvmod="${mod.key}">
                                ${mod.label}
                            </button>
                        `).join('')}
                        <div class="ord-help-tip-wrap" tabindex="0" aria-label="${escapeOrdersHtml(lvTipText)}">
                            <span class="ord-help-tip-badge">?</span>
                            <div class="ord-help-tip-popup" role="tooltip">${escapeOrdersHtml(lvTipText)}</div>
                        </div>
                    ` : `
                        <button type="button" class="ord-pill-btn active" style="cursor:default;">
                            SINGLE MODULE
                        </button>
                    `}
                </div>
            </div>
        `;
    } else {
        // Custom Major Category added via Settings -> 1. Product Catalog
        if (!s.customModelByCat || typeof s.customModelByCat !== 'object') s.customModelByCat = {};
        const customModels = Object.entries(db.products || {})
            .filter(([, p]) => p && p.category === s.category && !p.hidden)
            .map(([k, p]) => ({ key: k, name: p.name || k, group: p.group || p.series || '' }));
        if (customModels.length > 0 && !customModels.some(m => m.key === s.customModelByCat[s.category])) {
            s.customModelByCat[s.category] = customModels[0].key;
        }
        const activeCustomKey = s.customModelByCat[s.category] || '';
        if (opOptions.length === 1 && s.operation === 'motorised' && product && (product.prices || product.springPrices)) {
            opOptions = [{ val: 'manual', label: 'Manual Gear' }];
            if (product.springPrices) opOptions.push({ val: 'spring', label: 'Spring' });
            opOptions.push({ val: 'motorised', label: 'Motorised' });
        }

        step2And3Html = `
            <!-- STEP 2. MODEL* -->
            <div class="ord-step-block">
                <div class="ord-step-heading">STEP 2. MODEL<span class="req">*</span></div>
                <div style="display:flex; flex-wrap:wrap; gap:8px;">
                    ${customModels.length > 0 ? customModels.map(m => `
                        <button type="button" class="ord-pill-btn calc-custom-model-btn ${activeCustomKey === m.key ? 'active' : ''}" data-model="${escapeOrdersHtml(m.key)}" style="min-width:120px;">
                            ${escapeOrdersHtml(String(m.name).toUpperCase())}
                        </button>
                    `).join('') : `
                        <div style="font-size:12.5px; color:#64748b; padding:6px 10px; background:#f8fafc; border:1px dashed #cbd5e1; border-radius:6px;">
                            ${tOrders('No models registered in this category yet. Add models in Settings → 1. Product Management.', '이 대분류에 등록된 중분류 제품이 없습니다. Settings → 1. Product Management에서 추가하세요.')}
                        </div>
                    `}
                </div>
            </div>

            <!-- STEP 3. TYPE -->
            <div class="ord-step-block">
                <div class="ord-step-heading">STEP 3. TYPE</div>
                <div style="display:flex; flex-wrap:wrap; gap:10px;">
                    <button type="button" class="ord-pill-btn active" style="cursor:default;">
                        COMPLETE SYSTEM
                    </button>
                </div>
            </div>
        `;
    }

    // Build Fabric Row inside STEP 4. DETAILS
    let fabricRowHtml = '';
    if (s.category === 'LOUVRE') {
        fabricRowHtml = `
            <div style="display:grid; grid-template-columns: 1fr; gap:14px; width:100%;">
                <div>
                    <label style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:5px;">Blades / Roof</label>
                    <input type="text" value="Aluminium Louvre Blades (Included)" readonly class="form-select" style="width:100%; padding:8px 12px; font-size:13px; background:#f1f5f9; color:#475569;">
                </div>
            </div>
        `;
    } else if (s.category === 'OZTECH') {
        const ozFabs = Object.entries(db.oztechFabrics || {});
        if (!db.oztechFabrics[s.fabricKey]) s.fabricKey = 'oz_solscape';
        fabricRowHtml = `
            <div style="display:grid; grid-template-columns: minmax(220px, 1fr) minmax(240px, 1.2fr); gap:14px; align-items:end; width:100%;">
                <div>
                    <label style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:5px;">OZTECH Fabric ($/sqm)</label>
                    <select id="calcFabricSelect" class="form-select" style="width:100%; padding:8px 12px; font-size:13px;">
                        ${ozFabs.map(([fk, fv]) => `<option value="${fk}" ${s.fabricKey === fk ? 'selected' : ''}>[${escapeOrdersHtml(fv.category)}] ${escapeOrdersHtml(fv.name)} (+$${fv.rate}/m²)</option>`).join('')}
                    </select>
                </div>
                <div>
                    <label style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:5px;">Fabric Code. <span style="color:#dc2626; font-weight:900;">*</span></label>
                    <input type="text" id="calcFabricCodeInput" required value="${escapeOrdersHtml(s.fabricCode || '')}" placeholder="${tOrders('Enter Fabric Code (Required)...', '원단 코드 입력 (필수)...')}" style="width:100%; padding:8px 12px; border:${String(s.fabricCode || '').trim() ? '1px solid #cbd5e1' : '1.5px solid #fca5a5'}; border-radius:6px; font-size:13px; background:${String(s.fabricCode || '').trim() ? '#ffffff' : '#fef2f2'}; color:#0f172a;">
                </div>
            </div>
        `;
    } else if (isWaCat) {
        const stdFabs = Object.entries(db.fabrics || {});
        if (!db.fabrics[s.fabricKey]) s.fabricKey = 'solscape';
        const waValVal = ['NONE', 'Straight', 'Scallop'].includes(s.waValance) ? s.waValance : 'NONE';
        const showWaValLen = waValVal !== 'NONE';
        fabricRowHtml = `
            <div style="display:grid; grid-template-columns: minmax(200px, 1.1fr) minmax(180px, 1fr) minmax(135px, 0.75fr) ${showWaValLen ? '110px' : ''}; gap:12px; align-items:end; width:100%;">
                <div>
                    <label style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:5px;">Fabric ($/sqm)</label>
                    <select id="calcFabricSelect" class="form-select" style="width:100%; padding:8px 12px; font-size:13px;">
                        ${stdFabs.map(([fk, fv]) => `<option value="${fk}" ${s.fabricKey === fk ? 'selected' : ''}>[${escapeOrdersHtml(fv.category)}] ${escapeOrdersHtml(fv.name)} (+$${fv.rate}/m²)</option>`).join('')}
                    </select>
                </div>
                <div>
                    <label style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:5px;">Fabric Colour</label>
                    <input type="text" id="calcFabricCodeInput" value="${escapeOrdersHtml(s.fabricCode || '')}" placeholder="${tOrders('Enter Fabric Colour / Code...', '원단 컬러 / 코드 입력...')}" style="width:100%; padding:8px 12px; border:1px solid #cbd5e1; border-radius:6px; font-size:13px; background:#ffffff; color:#0f172a;">
                </div>
                <div>
                    <label style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:5px;">Valance</label>
                    <select id="calcWaValanceSelect" class="form-select" style="width:100%; padding:8px 10px; font-size:13px; font-weight:700;">
                        <option value="NONE" ${waValVal === 'NONE' ? 'selected' : ''}>NONE</option>
                        <option value="Straight" ${waValVal === 'Straight' ? 'selected' : ''}>Straight</option>
                        <option value="Scallop" ${waValVal === 'Scallop' ? 'selected' : ''}>Scallop</option>
                    </select>
                </div>
                ${showWaValLen ? `
                    <div>
                        <label style="display:block; font-size:11.5px; font-weight:700; color:#1e40af; margin-bottom:5px;">Valance (mm)</label>
                        <input type="number" id="calcWaValanceLenInput" min="50" max="1000" step="10" value="${escapeOrdersHtml(s.waValanceLength || '180')}" style="width:100%; padding:8px 10px; border:1.5px solid #60a5fa; border-radius:6px; font-size:13px; font-weight:700; background:#eff6ff; color:#0f172a;">
                    </div>
                ` : ''}
            </div>
        `;
    } else {
        const stdFabs = Object.entries(db.fabrics || {});
        if (!db.fabrics[s.fabricKey]) s.fabricKey = 'solscape';
        fabricRowHtml = `
            <div style="display:grid; grid-template-columns: minmax(220px, 1fr) minmax(240px, 1.2fr); gap:14px; align-items:end; width:100%;">
                <div>
                    <label style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:5px;">Fabric ($/sqm)</label>
                    <select id="calcFabricSelect" class="form-select" style="width:100%; padding:8px 12px; font-size:13px;">
                        ${stdFabs.map(([fk, fv]) => `<option value="${fk}" ${s.fabricKey === fk ? 'selected' : ''}>[${escapeOrdersHtml(fv.category)}] ${escapeOrdersHtml(fv.name)} (+$${fv.rate}/m²)</option>`).join('')}
                    </select>
                </div>
                <div>
                    <label style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:5px;">Fabric Code.</label>
                    <input type="text" id="calcFabricCodeInput" value="${escapeOrdersHtml(s.fabricCode || '')}" placeholder="${tOrders('Enter Fabric Code...', '원단 코드 입력...')}" style="width:100%; padding:8px 12px; border:1px solid #cbd5e1; border-radius:6px; font-size:13px; background:#ffffff; color:#0f172a;">
                </div>
            </div>
        `;
    }

    // Build Powder Coat Row inside STEP 4. DETAILS
    let pcRowHtml = '';
    if (s.category === 'OZTECH') {
        pcRowHtml = `
            <div style="display:flex; flex-wrap:wrap; align-items:flex-end; gap:14px; width:100%;">
                <div>
                    <label style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:5px;">Powder Coat Scope</label>
                    <div style="display:flex; gap:6px;">
                        <button type="button" class="ord-pill-btn calc-oz-pctype-btn ${s.oztechPcType === 'frame' ? 'active' : ''}" data-pctype="frame">Frame Only</button>
                        <button type="button" class="ord-pill-btn calc-oz-pctype-btn ${s.oztechPcType === 'full' ? 'active' : ''}" data-pctype="full">Full PC</button>
                    </div>
                </div>
                <div style="border-left:1px solid #cbd5e1; padding-left:14px;">
                    <label style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:5px;">Finish Grade</label>
                    <div style="display:flex; gap:6px;">
                        <button type="button" class="ord-pill-btn calc-oz-pcgrade-btn ${s.oztechPcGrade === 'duralloy' ? 'active' : ''}" data-pcgrade="duralloy">Duralloy</button>
                        <button type="button" class="ord-pill-btn calc-oz-pcgrade-btn ${s.oztechPcGrade === 'duratec' ? 'active' : ''}" data-pcgrade="duratec">Duratec</button>
                    </div>
                </div>
                <div style="flex:1; min-width:190px;">
                    <label style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:5px;">Powder Coat Colour / Code. <span style="color:#dc2626; font-weight:900;">*</span></label>
                    <input type="text" id="calcPcOtherCodeInput" required value="${escapeOrdersHtml(s.pcOtherCode || '')}" placeholder="${tOrders('Enter Colour / Code (Required)...', '파우더 코팅 컬러/코드 입력 (필수)...')}" style="width:100%; padding:8px 12px; border:${String(s.pcOtherCode || '').trim() ? '1px solid #cbd5e1' : '1.5px solid #fca5a5'}; border-radius:6px; font-size:13px; background:${String(s.pcOtherCode || '').trim() ? '#ffffff' : '#fef2f2'}; color:#0f172a;">
                </div>
            </div>
        `;
    } else if (s.category === 'LOUVRE') {
        pcRowHtml = `
            <div style="display:flex; flex-wrap:wrap; align-items:flex-end; gap:14px; width:100%;">
                <div>
                    <label style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:5px;">Powder Coat Grade</label>
                    <div style="display:flex; gap:6px;">
                        <button type="button" class="ord-pill-btn calc-louvre-pcgrade-btn ${s.louvrePcGrade === 'duralloy' ? 'active' : ''}" data-pcgrade="duralloy">Duralloy</button>
                        <button type="button" class="ord-pill-btn calc-louvre-pcgrade-btn ${s.louvrePcGrade === 'duratec' ? 'active' : ''}" data-pcgrade="duratec">Duratec</button>
                    </div>
                </div>
                <div style="flex:1; min-width:210px;">
                    <label style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:5px;">Powder Coat Colour / Code.</label>
                    <input type="text" id="calcPcOtherCodeInput" value="${escapeOrdersHtml(s.pcOtherCode || '')}" placeholder="${tOrders('Enter Colour / Code...', '파우더 코팅 컬러/코드 입력...')}" style="width:100%; padding:8px 12px; border:1px solid #cbd5e1; border-radius:6px; font-size:13px; color:#0f172a;">
                </div>
            </div>
        `;
    } else {
        const pcOpts = getOrderedPowderCoatEntries(db);
        if (!db.powderCoatOptions[s.pcColour]) s.pcColour = 'white';
        const isPcOthers = s.pcColour === 'other_durolly';
        pcRowHtml = `
            <div style="display:grid; grid-template-columns: ${isPcOthers ? 'minmax(155px, 0.85fr) minmax(165px, 0.9fr) minmax(220px, 1.45fr)' : 'minmax(240px, 340px)'}; gap:14px; align-items:end; width:100%;">
                <div>
                    <label style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:5px;">${isWaCat ? 'Frame Colour Type' : 'Powder Coat Colour'}</label>
                    <select id="calcPcColourSelect" class="form-select" style="width:100%; padding:8px 12px; font-size:13px;">
                        ${pcOpts.map(([pk, pv]) => `<option value="${pk}" ${s.pcColour === pk ? 'selected' : ''}>${escapeOrdersHtml(pv.label)}</option>`).join('')}
                    </select>
                </div>
                ${isPcOthers ? `
                    <div>
                        <label style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:5px;">Powder Coat Type</label>
                        <select id="calcPcOtherTypeSelect" class="form-select" style="width:100%; padding:8px 12px; font-size:13px;">
                            ${pcOtherTypes.map(pt => `<option value="${pt}" ${s.pcOtherType === pt ? 'selected' : ''}>${pt}</option>`).join('')}
                        </select>
                    </div>
                    <div>
                        <label style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:5px;">Powder Coat Code.</label>
                        <input type="text" id="calcPcOtherCodeInput" value="${escapeOrdersHtml(s.pcOtherCode || '')}" placeholder="${tOrders('Enter Powder Coat Code...', '파우더 코팅 코드 입력...')}" style="width:100%; padding:8px 12px; border:1px solid #cbd5e1; border-radius:6px; font-size:13px; color:#0f172a;">
                    </div>
                ` : ''}
            </div>
        `;
    }

    // Build STEP 5. OPTIONS
    const sensorsList = s.operation === 'motorised' ? getActiveSensorsForCalc(product, s.motorKey) : [];
    const sensorsBoxHtml = sensorsList.length > 0 ? `
        <div style="border:1px solid #cbd5e1; border-radius:8px; padding:10px 12px; background:#ffffff;">
            <div style="font-size:11.5px; font-weight:700; color:#334155; margin-bottom:8px;">
                ${tOrders('Sensors & Remotes', '센서 및 리모컨 옵션')} (${escapeOrdersHtml(activeMotors[s.motorKey]?.shortName || activeMotors[s.motorKey]?.name || s.motorKey)})
            </div>
            <div style="display:grid; grid-template-columns: repeat(auto-fill, minmax(175px, 1fr)); gap:8px;">
                ${sensorsList.map(sr => `
                    <label style="display:flex; align-items:center; justify-content:space-between; gap:8px; font-size:12px; padding:8px 10px; border-radius:6px; border:1px solid ${s.selectedSensors[sr.id] ? '#2563eb' : '#cbd5e1'}; background:${s.selectedSensors[sr.id] ? '#eff6ff' : '#f8fafc'}; cursor:pointer;">
                        <span style="display:flex; align-items:flex-start; gap:6px; line-height:1.3;">
                            <input type="checkbox" class="calc-sensor-cb" data-sensor-id="${sr.id}" ${s.selectedSensors[sr.id] ? 'checked' : ''} style="margin-top:2px;">
                            <span>${escapeOrdersHtml(sr.name)}</span>
                        </span>
                        <strong style="color:#1e40af; white-space:nowrap;">+$${sr.price}</strong>
                    </label>
                `).join('')}
            </div>
        </div>
    ` : '';

    let step5OptionsInnerHtml = '';
    if (s.category === 'OZTECH') {
        const curModCfg = (product?.moduleConfig && product.moduleConfig[s.oztechModule]) || db.oztechModules[s.oztechModule] || {};
        const overhangHint = curModCfg.overhangLabel && curModCfg.overhangLabel !== 'No Overhang'
            ? ` (${curModCfg.overhangLabel})`
            : '';
        const gutterDef = db.oztechLedLighting?.gutter_led;
        const canUseGutterLed = gutterDef
            ? (!gutterDef.excludedGroups.includes(product.group) && !gutterDef.excludedSubTypes.includes(product.subType))
            : true;
        if (!canUseGutterLed) s.oztechGutterLed = false;

        const isOzNoLed = s.oztechMainLed === 'none' && !s.oztechGutterLed;
        const canUseOzDimmer = s.operation === 'motorised' && s.motorKey === 'becker';
        if (!canUseOzDimmer) s.oztechDimmer = false;

        step5OptionsInnerHtml = `
            <div style="border:1px solid #cbd5e1; border-radius:8px; padding:10px 12px; background:#ffffff;">
                <label style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:8px;">LED Lighting &amp; Dimmer</label>
                <div style="display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:10px;">
                    <div aria-label="OZTECH LED Lighting" style="display:flex; flex-wrap:wrap; gap:8px;">
                        <button type="button" aria-pressed="${isOzNoLed ? 'true' : 'false'}" class="ord-pill-btn calc-oz-led-btn ${isOzNoLed ? 'active' : ''}" data-ozled="none" style="min-width:96px;">
                            NONE
                        </button>
                        <button type="button" aria-pressed="${s.oztechMainLed === 'uniled' ? 'true' : 'false'}" class="ord-pill-btn calc-oz-led-btn ${s.oztechMainLed === 'uniled' ? 'active' : ''}" data-ozled="uniled" style="min-width:96px;">
                            UNILED
                        </button>
                        <button type="button" aria-pressed="${s.oztechMainLed === 'maxi_led' ? 'true' : 'false'}" class="ord-pill-btn calc-oz-led-btn ${s.oztechMainLed === 'maxi_led' ? 'active' : ''}" data-ozled="maxi_led" style="min-width:96px;">
                            MAXI LED
                        </button>
                        <button type="button" aria-pressed="${s.oztechGutterLed ? 'true' : 'false'}" class="ord-pill-btn calc-oz-led-btn ${s.oztechGutterLed ? 'active' : ''}" data-ozled="gutter_led" ${!canUseGutterLed ? 'disabled title="Not applicable to this model"' : ''} style="min-width:106px;">
                            GUTTER LED
                        </button>
                    </div>
                    <label title="${canUseOzDimmer ? '' : tOrders('Available only when Becker motor is selected', 'Becker 모터 선택 시에만 활성화됩니다')}" style="display:inline-flex; align-items:center; gap:7px; font-size:12px; font-weight:600; padding:8px 12px; border-radius:6px; border:1px solid ${!canUseOzDimmer ? '#e2e8f0' : (s.oztechDimmer ? '#2563eb' : '#cbd5e1')}; background:${!canUseOzDimmer ? '#f1f5f9' : (s.oztechDimmer ? '#eff6ff' : '#f8fafc')}; color:${!canUseOzDimmer ? '#94a3b8' : '#0f172a'}; cursor:${canUseOzDimmer ? 'pointer' : 'not-allowed'}; white-space:nowrap;">
                        <input type="checkbox" id="calcOzDimmer" ${s.oztechDimmer ? 'checked' : ''} ${!canUseOzDimmer ? 'disabled' : ''}>
                        <span>LED Dimmer Option${!canUseOzDimmer ? ' (Becker Only)' : ''}</span>
                    </label>
                </div>
            </div>

            <div style="border:1px solid #cbd5e1; border-radius:8px; padding:10px 12px; background:#ffffff;">
                <label style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:8px;">${tOrders('Structure & Assembly Options', '구조 및 시공 옵션')}</label>
                <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap:8px;">
                    <label style="display:flex; align-items:center; gap:7px; font-size:12px; font-weight:600; padding:8px 10px; border-radius:6px; border:1px solid ${s.oztechGutterCover ? '#2563eb' : '#cbd5e1'}; background:${s.oztechGutterCover ? '#eff6ff' : '#f8fafc'}; cursor:pointer;">
                        <input type="checkbox" id="calcOzGutterCover" ${s.oztechGutterCover ? 'checked' : ''}>
                        <span>Gutter Cover (+$45/m)</span>
                    </label>
                    <label style="display:flex; align-items:center; gap:7px; font-size:12px; font-weight:700; color:#1d4ed8; padding:8px 10px; border-radius:6px; border:1px solid ${s.oztechOnSiteAssembly ? '#2563eb' : '#cbd5e1'}; background:${s.oztechOnSiteAssembly ? '#eff6ff' : '#f8fafc'}; cursor:pointer;">
                        <input type="checkbox" id="calcOzOnSite" ${s.oztechOnSiteAssembly ? 'checked' : ''}>
                        <span>On-Site Assembly (-7%)</span>
                    </label>
                    <div style="display:flex; align-items:center; justify-content:space-between; gap:6px; font-size:12px; font-weight:600; padding:6px 10px; border-radius:6px; border:1px solid ${s.oztechNoPosts ? '#2563eb' : '#cbd5e1'}; background:${s.oztechNoPosts ? '#eff6ff' : '#f8fafc'};">
                        <label style="display:flex; align-items:center; gap:7px; cursor:pointer;">
                            <input type="checkbox" id="calcOzNoPosts" ${s.oztechNoPosts ? 'checked' : ''}>
                            <span>Exclude Posts (-$80/ea)</span>
                        </label>
                        ${s.oztechNoPosts ? `
                            <input type="number" id="calcOzNoPostQty" min="0" max="6" value="${s.oztechNoPostQty || 0}" style="width:54px; padding:3px 6px; border:1px solid #94a3b8; border-radius:4px; text-align:center; font-weight:700; background:#fff;">
                        ` : ''}
                    </div>
                </div>
            </div>

            ${sensorsBoxHtml}
        `;
    } else if (s.category === 'LOUVRE') {
        const louvreLedOpts = [
            { val: 'none', label: 'NONE' },
            { val: 'gutter_led', label: 'GUTTER LED' }
        ];
        const isGrandLouvre = s.louvreModel === 'grand_louvre';
        const canUseLouvreDimmer = isGrandLouvre
            ? (s.louvreLed === 'gutter_led')
            : (s.operation === 'motorised' && s.motorKey === 'becker');
        if (!canUseLouvreDimmer) s.louvreDimmer = false;
        const lfDimmerPrice = Number(product?.dimmerByMotor?.becker?.price ?? 350);
        const louvreDimmerText = isGrandLouvre
            ? (canUseLouvreDimmer ? 'LED Dimmer Option (Included)' : 'LED Dimmer Option')
            : (canUseLouvreDimmer ? `LED Dimmer Option (+$${lfDimmerPrice})` : 'LED Dimmer Option (Becker Only)');
        const louvreDimmerTitle = canUseLouvreDimmer
            ? ''
            : (isGrandLouvre
                ? tOrders('Select [GUTTER LED] to enable included Dimmer', '[GUTTER LED] 선택 시 기본 적용됩니다')
                : tOrders('Available only when Becker motor is selected', 'Becker 모터 선택 시에만 활성화됩니다'));
        step5OptionsInnerHtml = `
            <div style="border:1px solid #cbd5e1; border-radius:8px; padding:10px 12px; background:#ffffff;">
                <label style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:8px;">LED Lighting &amp; Dimmer</label>
                <div style="display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:10px;">
                    <div role="radiogroup" aria-label="Louvre LED Lighting" style="display:flex; flex-wrap:wrap; gap:8px;">
                        ${louvreLedOpts.map(opt => {
                            const isSelected = s.louvreLed === opt.val;
                            return `
                                <button type="button" role="radio" aria-checked="${isSelected ? 'true' : 'false'}" class="ord-pill-btn calc-louvre-led-btn ${isSelected ? 'active' : ''}" data-led="${opt.val}" style="min-width:104px;">
                                    ${opt.label}
                                </button>
                            `;
                        }).join('')}
                    </div>
                    <label title="${louvreDimmerTitle}" style="display:inline-flex; align-items:center; gap:7px; font-size:12px; font-weight:600; padding:8px 12px; border-radius:6px; border:1px solid ${!canUseLouvreDimmer ? '#e2e8f0' : (s.louvreDimmer ? '#2563eb' : '#cbd5e1')}; background:${!canUseLouvreDimmer ? '#f1f5f9' : (s.louvreDimmer ? '#eff6ff' : '#f8fafc')}; color:${!canUseLouvreDimmer ? '#94a3b8' : '#0f172a'}; cursor:${canUseLouvreDimmer ? 'pointer' : 'not-allowed'}; white-space:nowrap;">
                        <input type="checkbox" id="calcLouvreDimmerChk" ${s.louvreDimmer ? 'checked' : ''} ${!canUseLouvreDimmer ? 'disabled' : ''}>
                        <span>${louvreDimmerText}</span>
                    </label>
                </div>
            </div>

            <div style="border:1px solid #cbd5e1; border-radius:8px; padding:10px 12px; background:#ffffff;">
                <label style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:8px;">${tOrders('Structure Options', '구조 옵션')}</label>
                <div style="display:grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap:8px;">
                    <div style="display:flex; align-items:center; justify-content:space-between; gap:6px; font-size:12px; font-weight:600; padding:6px 10px; border-radius:6px; border:1px solid ${s.louvreNoPosts ? '#2563eb' : '#cbd5e1'}; background:${s.louvreNoPosts ? '#eff6ff' : '#f8fafc'};">
                        <label style="display:flex; align-items:center; gap:7px; cursor:pointer;">
                            <input type="checkbox" id="calcLouvreNoPostsChk" ${s.louvreNoPosts ? 'checked' : ''}>
                            <span>Exclude Posts (-$80/ea)</span>
                        </label>
                        ${s.louvreNoPosts ? `
                            <input type="number" id="calcLouvreNoPostQty" min="0" max="8" value="${s.louvreNoPostQty || 0}" style="width:54px; padding:3px 6px; border:1px solid #94a3b8; border-radius:4px; text-align:center; font-weight:700; background:#fff;">
                        ` : ''}
                    </div>
                </div>
            </div>

            ${sensorsBoxHtml}
        `;
    } else if (isWaCat) {
        step5OptionsInnerHtml = `
            <div style="border:1px solid #cbd5e1; border-radius:8px; padding:10px 12px; background:#ffffff;">
                <label for="calcWaOptionsInput" style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:6px;">${tOrders('Options (Hood, Pull Stick, Straps, Special Hardware, etc.)', '옵션 (Options — 후드, 풀스틱, 스트랩, 특수 부자재 등)')}</label>
                <input type="text" id="calcWaOptionsInput" value="${escapeOrdersHtml(s.waOptionsText || '')}" placeholder="${tOrders('Enter Window Awning options (e.g. Hood, Pull Stick, Side Straps)...', 'Window Awning 추가 옵션을 입력하세요 (예: Hood, Pull Stick, Straps)...')}" style="width:100%; padding:8px 12px; border:1px solid #cbd5e1; border-radius:6px; font-size:13px; color:#0f172a; background:#ffffff;">
            </div>
            ${sensorsBoxHtml}
        `;
    } else {
        step5OptionsInnerHtml = sensorsBoxHtml || `
            <div style="font-size:12px; color:#64748b; background:#f8fafc; border:1px solid #e2e8f0; border-radius:6px; padding:8px 12px;">
                ${s.operation === 'motorised'
                    ? tOrders('No additional sensor options for this motor.', '선택한 모터의 추가 센서 옵션이 없습니다.')
                    : tOrders('Select [Motorised] in STEP 4 to configure remote & sensor options.', 'STEP 4에서 [Motorised]를 선택하면 리모컨 및 센서 옵션이 표시됩니다.')
                }
            </div>
        `;
    }

    container.innerHTML = `
        <div style="display:flex; flex-direction:column;">
            ${step2And3Html}

            <!-- STEP 4. DETAILS -->
            <div class="ord-step-block">
                <div class="ord-step-heading">STEP 4. DETAILS</div>
                <div style="display:flex; flex-direction:column; gap:15px;">
                    ${s.category === 'LOUVRE' ? `
                        <!-- Row 1 (LOUVRE): Width | Projection | Height | Qty -->
                        <div style="display:grid; grid-template-columns: minmax(145px, 1fr) minmax(145px, 1fr) minmax(145px, 1fr) 105px; gap:14px; align-items:end; width:100%;">
                            <div>
                                <label style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:5px;">Width (mm) <span class="req">*</span></label>
                                <input type="number" id="ordWidthMm" required min="500" max="15000" step="10" value="${formatDimInputVal(s.widthMm)}" placeholder="${tOrders('Required (mm)', '필수 입력 (mm)')}" style="width:100%; padding:8px 12px; border:1px solid #cbd5e1; border-radius:6px; font-size:13.5px; font-weight:700; color:#0f172a;">
                            </div>
                            <div>
                                <label style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:5px;">Projection (mm) <span class="req">*</span></label>
                                <input type="number" id="ordDropMm" required min="500" max="20000" step="10" value="${formatDimInputVal(s.dropMm)}" placeholder="${tOrders('Required (mm)', '필수 입력 (mm)')}" style="width:100%; padding:8px 12px; border:1px solid #cbd5e1; border-radius:6px; font-size:13.5px; font-weight:700; color:#0f172a;">
                            </div>
                            <div>
                                <label style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:5px;">Height (mm)</label>
                                <input type="number" id="ordLouvreHeightMm" min="0" max="15000" step="10" value="${escapeOrdersHtml(s.louvreHeightMm)}" placeholder="${tOrders('Enter Height...', '높이(mm) 입력...')}" style="width:100%; padding:8px 12px; border:1px solid #cbd5e1; border-radius:6px; font-size:13.5px; font-weight:700; color:#0f172a;">
                            </div>
                            <div>
                                <label style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:5px;">Qty</label>
                                <input type="number" id="ordQty" min="1" max="100" step="1" value="${s.qty}" style="width:100%; padding:8px 10px; border:1px solid #cbd5e1; border-radius:6px; font-size:13.5px; font-weight:700; color:#0f172a; text-align:center;">
                            </div>
                        </div>
                        <div id="louvreBladeHelperBar"></div>
                    ` : s.category === 'OZTECH' ? `
                        <!-- Row 1 (OZTECH Single-Line): Width | OVERHANG (LEFT / RIGHT / ?) | Projection | Height | Qty -->
                        <div class="ord-oztech-dim-row">
                            <div style="flex:1 1 108px; min-width:88px; max-width:140px;">
                                <label style="display:block; height:16px; line-height:16px; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:5px; white-space:nowrap;">Width (mm) <span class="req">*</span></label>
                                <input type="number" id="ordWidthMm" required min="500" max="15000" step="10" value="${formatDimInputVal(s.widthMm)}" placeholder="${tOrders('Required', '필수')}" style="width:100%; height:38px; box-sizing:border-box; padding:0 9px; border:1px solid #cbd5e1; border-radius:6px; font-size:13px; font-weight:700; color:#0f172a;">
                            </div>
                            <div style="flex:0 0 auto;">
                                <div style="height:16px; margin-bottom:5px;"></div>
                                <label style="display:inline-flex; align-items:center; gap:5px; height:38px; box-sizing:border-box; padding:0 10px; border-radius:6px; border:1.5px solid ${s.oztechOverhang ? '#2563eb' : '#cbd5e1'}; background:${s.oztechOverhang ? '#2563eb' : '#f8fafc'}; color:${s.oztechOverhang ? '#ffffff' : '#1e293b'}; font-size:11.5px; font-weight:800; cursor:pointer; user-select:none; white-space:nowrap;">
                                    <input type="checkbox" id="calcOzOverhang" ${s.oztechOverhang ? 'checked' : ''} style="accent-color:#ffffff; margin:0;">
                                    <span>OVERHANG</span>
                                </label>
                            </div>
                            ${s.oztechOverhang ? (() => {
                                const maxOh = s.oztechGroup === 'IZI SLOPE' ? 400 : 1000;
                                const tipText = tOrders(
                                    `0 = Not applied · Min 150mm ~ Max ${maxOh}mm`,
                                    `0 = 미적용 · 최소 150mm ~ 최대 ${maxOh}mm`
                                );
                                return `
                                    <div style="flex:0 0 72px; width:72px;">
                                        <label style="display:block; height:16px; line-height:16px; font-size:11px; font-weight:800; color:#1e40af; margin-bottom:5px; white-space:nowrap;">LEFT (mm)</label>
                                        <input type="number" id="ordOzOverhangLeftMm" min="0" max="${maxOh}" step="10" value="${Number(s.oztechOverhangLeftMm) || 0}" style="width:100%; height:38px; box-sizing:border-box; padding:0 7px; border:1.5px solid #60a5fa; border-radius:6px; font-size:13px; font-weight:700; background:#eff6ff; color:#0f172a;">
                                    </div>
                                    <div style="flex:0 0 72px; width:72px;">
                                        <label style="display:block; height:16px; line-height:16px; font-size:11px; font-weight:800; color:#1e40af; margin-bottom:5px; white-space:nowrap;">RIGHT (mm)</label>
                                        <input type="number" id="ordOzOverhangRightMm" min="0" max="${maxOh}" step="10" value="${Number(s.oztechOverhangRightMm) || 0}" style="width:100%; height:38px; box-sizing:border-box; padding:0 7px; border:1.5px solid #60a5fa; border-radius:6px; font-size:13px; font-weight:700; background:#eff6ff; color:#0f172a;">
                                    </div>
                                    <div style="flex:0 0 auto;">
                                        <div style="height:16px; margin-bottom:5px;"></div>
                                        <div class="ord-help-tip-wrap" tabindex="0" aria-label="${escapeOrdersHtml(tipText)}">
                                            <span class="ord-help-tip-badge">?</span>
                                            <div class="ord-help-tip-popup" role="tooltip">${escapeOrdersHtml(tipText)}</div>
                                        </div>
                                    </div>
                                `;
                            })() : ''}
                            <div style="flex:1 1 108px; min-width:88px; max-width:140px;">
                                <label style="display:block; height:16px; line-height:16px; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:5px; white-space:nowrap;">Projection (mm) <span class="req">*</span></label>
                                <input type="number" id="ordDropMm" required min="500" max="20000" step="10" value="${formatDimInputVal(s.dropMm)}" placeholder="${tOrders('Required', '필수')}" style="width:100%; height:38px; box-sizing:border-box; padding:0 9px; border:1px solid #cbd5e1; border-radius:6px; font-size:13px; font-weight:700; color:#0f172a;">
                            </div>
                            ${s.oztechGroup === 'IZI' ? '' : ['IZI SLOPE', 'HARBOUR', 'HARBOUR+'].includes(s.oztechGroup) ? `
                                <div style="flex:1 1 110px; min-width:88px; max-width:150px;">
                                    <label style="display:block; height:16px; line-height:16px; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:5px; white-space:nowrap;">Height (mm)</label>
                                    <input type="number" id="ordOzSingleHeightMm" min="0" max="15000" step="10" value="${escapeOrdersHtml(s.oztechHeightMm)}" placeholder="${tOrders('Height...', '높이...')}" style="width:100%; height:38px; box-sizing:border-box; padding:0 9px; border:1px solid #cbd5e1; border-radius:6px; font-size:13px; font-weight:700; color:#0f172a;">
                                </div>
                            ` : `
                                <div style="flex:1 1 105px; min-width:92px; max-width:140px;">
                                    <label style="display:block; height:16px; line-height:16px; font-size:11px; font-weight:700; color:#334155; margin-bottom:5px; white-space:nowrap;">Front Height (mm)</label>
                                    <input type="number" id="ordOzFrontHeightMm" min="0" max="15000" step="10" value="${escapeOrdersHtml(s.oztechFrontHeightMm)}" placeholder="${tOrders('Front...', '전면...')}" style="width:100%; height:38px; box-sizing:border-box; padding:0 8px; border:1px solid #cbd5e1; border-radius:6px; font-size:13px; font-weight:700; color:#0f172a;">
                                </div>
                                <div style="flex:1 1 105px; min-width:92px; max-width:140px;">
                                    <label style="display:block; height:16px; line-height:16px; font-size:11px; font-weight:700; color:#334155; margin-bottom:5px; white-space:nowrap;">Back Height (mm)</label>
                                    <input type="number" id="ordOzBackHeightMm" min="0" max="15000" step="10" value="${escapeOrdersHtml(s.oztechBackHeightMm)}" placeholder="${tOrders('Back...', '후면...')}" style="width:100%; height:38px; box-sizing:border-box; padding:0 8px; border:1px solid #cbd5e1; border-radius:6px; font-size:13px; font-weight:700; color:#0f172a;">
                                </div>
                            `}
                            <div style="flex:0 0 64px; width:64px;">
                                <label style="display:block; height:16px; line-height:16px; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:5px; white-space:nowrap;">Qty</label>
                                <input type="number" id="ordQty" min="1" max="100" step="1" value="${s.qty}" style="width:100%; height:38px; box-sizing:border-box; padding:0 6px; border:1px solid #cbd5e1; border-radius:6px; font-size:13px; font-weight:700; color:#0f172a; text-align:center;">
                            </div>
                        </div>
                    ` : isWaCat && isWaVerandah ? `
                        <!-- Row 1 (WINDOW AWNINGS — VERANDAH STRAIGHT DROP): Shape | Top Type | Width | Drop | Qty -->
                        <div style="display:grid; grid-template-columns: minmax(125px, 0.85fr) minmax(150px, 1.05fr) minmax(115px, 0.9fr) minmax(115px, 0.9fr) 78px; gap:12px; align-items:end; width:100%;">
                            <div>
                                <div style="display:flex; align-items:center; gap:5px; margin-bottom:5px;">
                                    <label for="calcWaShapeSelect" style="font-size:11.5px; font-weight:700; color:#334155;">Shape</label>
                                    <div class="ord-help-tip-wrap" tabindex="0" aria-label="Shape Type A / B / C / D">
                                        <span class="ord-help-tip-badge" style="width:15px; height:15px; font-size:10px;">i</span>
                                        <div class="ord-help-tip-popup" role="tooltip">${tOrders('TYPE A: Standard Rectangular · TYPE B/C/D: Cutout / Angled Verandah Drop', 'TYPE A: 기본 직사각형 · TYPE B/C/D: 컷아웃/사선 베란다 드롭')}</div>
                                    </div>
                                </div>
                                <select id="calcWaShapeSelect" class="form-select" style="width:100%; padding:8px 10px; font-size:13px; font-weight:700;">
                                    ${['TYPE A', 'TYPE B', 'TYPE C', 'TYPE D'].map(sh => `<option value="${sh}" ${(s.waShape || 'TYPE A') === sh ? 'selected' : ''}>${sh}</option>`).join('')}
                                </select>
                            </div>
                            <div>
                                <div style="display:flex; align-items:center; gap:5px; margin-bottom:5px;">
                                    <label for="calcWaTopTypeSelect" style="font-size:11.5px; font-weight:700; color:#334155;">Top Type</label>
                                    <div class="ord-help-tip-wrap" tabindex="0" aria-label="Verandah Straight Drop Top Fixing Type">
                                        <span class="ord-help-tip-badge" style="width:15px; height:15px; font-size:10px;">i</span>
                                        <div class="ord-help-tip-popup" role="tooltip">${tOrders('Select top mounting/fixing type (Fixed, Sail Track, Roll Up, Rope & Pulley, Hood)', '상단 고정 방식 선택 (Fixed, Sail Track, Roll Up, Rope & Pulley, Hood)')}</div>
                                    </div>
                                </div>
                                <select id="calcWaTopTypeSelect" class="form-select" style="width:100%; padding:8px 10px; font-size:13px; font-weight:600;">
                                    <option value="" ${!s.waTopType ? 'selected' : ''}>Select Top Type</option>
                                    ${['Fixed', 'Sail Track', 'Roll Up', 'Rope & Pulley', 'Hood / Pelmet'].map(tt => `<option value="${tt}" ${s.waTopType === tt ? 'selected' : ''}>${tt}</option>`).join('')}
                                </select>
                            </div>
                            <div>
                                <label style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:5px;">Width (mm) <span class="req">*</span></label>
                                <input type="number" id="ordWidthMm" required min="500" max="15000" step="10" value="${formatDimInputVal(s.widthMm)}" placeholder="${tOrders('Required', '필수')}" style="width:100%; padding:8px 10px; border:1px solid #cbd5e1; border-radius:6px; font-size:13.5px; font-weight:700; color:#0f172a;">
                            </div>
                            <div>
                                <label style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:5px;">Drop (mm) <span class="req">*</span></label>
                                <input type="number" id="ordDropMm" required min="500" max="20000" step="10" value="${formatDimInputVal(s.dropMm)}" placeholder="${tOrders('Required', '필수')}" style="width:100%; padding:8px 10px; border:1px solid #cbd5e1; border-radius:6px; font-size:13.5px; font-weight:700; color:#0f172a;">
                            </div>
                            <div>
                                <label style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:5px;">Qty</label>
                                <input type="number" id="ordQty" min="1" max="100" step="1" value="${s.qty}" style="width:100%; padding:8px 8px; border:1px solid #cbd5e1; border-radius:6px; font-size:13.5px; font-weight:700; color:#0f172a; text-align:center;">
                            </div>
                        </div>
                    ` : isWaCat ? `
                        <!-- Row 1 (WINDOW AWNINGS — LOCKARM / PIVOTARM): Width | Drop | Arm | Qty -->
                        <div style="display:grid; grid-template-columns: minmax(145px, 1fr) minmax(145px, 1fr) minmax(145px, 1fr) 95px; gap:14px; align-items:end; width:100%;">
                            <div>
                                <label style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:5px;">Width (mm) <span class="req">*</span></label>
                                <input type="number" id="ordWidthMm" required min="500" max="15000" step="10" value="${formatDimInputVal(s.widthMm)}" placeholder="${tOrders('Required (mm)', '필수 입력 (mm)')}" style="width:100%; padding:8px 12px; border:1px solid #cbd5e1; border-radius:6px; font-size:13.5px; font-weight:700; color:#0f172a;">
                            </div>
                            <div>
                                <label style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:5px;">Drop (mm) <span class="req">*</span></label>
                                <input type="number" id="ordDropMm" required min="500" max="20000" step="10" value="${formatDimInputVal(s.dropMm)}" placeholder="${tOrders('Required (mm)', '필수 입력 (mm)')}" style="width:100%; padding:8px 12px; border:1px solid #cbd5e1; border-radius:6px; font-size:13.5px; font-weight:700; color:#0f172a;">
                            </div>
                            <div>
                                <label for="ordWaArmMm" style="display:block; font-size:11.5px; font-weight:700; color:#1e40af; margin-bottom:5px;">Arm (mm)</label>
                                <input type="number" id="ordWaArmMm" min="0" max="5000" step="10" value="${Number(s.waArmMm) || 0}" placeholder="${tOrders('Arm length (mm)...', '암 길이 (mm)...')}" style="width:100%; padding:8px 12px; border:1.5px solid #93c5fd; border-radius:6px; font-size:13.5px; font-weight:700; color:#0f172a; background:#f8fbff;">
                            </div>
                            <div>
                                <label style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:5px;">Qty</label>
                                <input type="number" id="ordQty" min="1" max="100" step="1" value="${s.qty}" style="width:100%; padding:8px 10px; border:1px solid #cbd5e1; border-radius:6px; font-size:13.5px; font-weight:700; color:#0f172a; text-align:center;">
                            </div>
                        </div>
                    ` : `
                        <!-- Row 1 (DROP A): Width | Drop | Qty -->
                        <div style="display:grid; grid-template-columns: minmax(180px, 1fr) minmax(180px, 1fr) 120px; gap:14px; align-items:end; width:100%;">
                            <div>
                                <label style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:5px;">Width (mm) <span class="req">*</span></label>
                                <input type="number" id="ordWidthMm" required min="500" max="15000" step="10" value="${formatDimInputVal(s.widthMm)}" placeholder="${tOrders('Required (mm)', '필수 입력 (mm)')}" style="width:100%; padding:8px 12px; border:1px solid #cbd5e1; border-radius:6px; font-size:13.5px; font-weight:700; color:#0f172a;">
                            </div>
                            <div>
                                <label style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:5px;">Drop (mm) <span class="req">*</span></label>
                                <input type="number" id="ordDropMm" required min="500" max="20000" step="10" value="${formatDimInputVal(s.dropMm)}" placeholder="${tOrders('Required (mm)', '필수 입력 (mm)')}" style="width:100%; padding:8px 12px; border:1px solid #cbd5e1; border-radius:6px; font-size:13.5px; font-weight:700; color:#0f172a;">
                            </div>
                            <div>
                                <label style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:5px;">Qty</label>
                                <input type="number" id="ordQty" min="1" max="100" step="1" value="${s.qty}" style="width:100%; padding:8px 10px; border:1px solid #cbd5e1; border-radius:6px; font-size:13.5px; font-weight:700; color:#0f172a; text-align:center;">
                            </div>
                        </div>
                    `}

                    <!-- Row 1.5 (OZTECH 2-Module / 3-Module Only): MODULE SIZE (EVEN / UNEVEN) + Divider before FABRIC -->
                    ${(s.category === 'OZTECH' && getOztechModuleCount(s.oztechModule) >= 2) ? (() => {
                        const modCount = getOztechModuleCount(s.oztechModule);
                        const isUneven = s.oztechModuleSizeMode === 'UNEVEN';
                        const { totalW, ohL, ohR, rafterWidth } = getOztechRafterSystemWidth(s, false);
                        const hasOh = (ohL > 0 || ohR > 0);
                        const evenSplit = buildEvenOztechModuleWidths(rafterWidth, modCount);
                        if (isUneven && (!Array.isArray(s.oztechModuleWidths) || s.oztechModuleWidths.length !== modCount)) {
                            s.oztechModuleWidths = [...evenSplit];
                        }
                        const modLabels = modCount === 3
                            ? [
                                tOrders('Module 1 — Left (mm)', '모듈 1 — 좌측 (mm)'),
                                tOrders('Module 2 — Middle (mm)', '모듈 2 — 중앙 (mm)'),
                                tOrders('Module 3 — Right (mm)', '모듈 3 — 우측 (mm)')
                            ]
                            : [
                                tOrders('Module 1 — Left (mm)', '모듈 1 — 좌측 (mm)'),
                                tOrders('Module 2 — Right (mm)', '모듈 2 — 우측 (mm)')
                            ];
                        const unevenInputsHtml = isUneven ? `
                            <div style="display:grid; grid-template-columns: repeat(${modCount}, minmax(130px, 1fr)); gap:12px; margin-top:10px;">
                                ${modLabels.map((lbl, i) => `
                                    <div>
                                        <label for="ordOzModWidth${i + 1}" style="display:block; font-size:11px; font-weight:800; color:#1e40af; margin-bottom:4px;">${lbl}</label>
                                        <input type="number" id="ordOzModWidth${i + 1}" class="ord-oz-mod-width-input" data-mod-idx="${i}" min="100" max="15000" step="10" value="${Number(s.oztechModuleWidths[i]) || 0}" style="width:100%; height:36px; box-sizing:border-box; padding:0 10px; border:1.5px solid #60a5fa; border-radius:6px; font-size:13px; font-weight:700; background:#eff6ff; color:#0f172a;">
                                    </div>
                                `).join('')}
                            </div>
                            <div id="ordOzModuleSumStatus" style="margin-top:8px;"></div>
                        ` : '';
                        return `
                            <div id="ordOzModuleSizeBox" style="padding:10px 12px; border-radius:8px; background:#f8fafc; border:1.5px solid ${isUneven ? '#93c5fd' : '#cbd5e1'};">
                                <div style="display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap;">
                                    <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
                                        <span style="font-size:11.5px; font-weight:800; color:#1e293b; letter-spacing:0.02em;">MODULE SIZE (${modCount === 3 ? 'TRIPLE · 3 MODULES' : 'DOUBLE · 2 MODULES'})</span>
                                        <div role="radiogroup" aria-label="OZTECH Module Size Mode" style="display:inline-flex; gap:6px;">
                                            <button type="button" role="radio" aria-checked="${!isUneven ? 'true' : 'false'}" class="ord-pill-btn calc-oz-modsize-btn ${!isUneven ? 'active' : ''}" data-modsize="EVEN" style="padding:5px 14px; font-size:12px;">EVEN</button>
                                            <button type="button" role="radio" aria-checked="${isUneven ? 'true' : 'false'}" class="ord-pill-btn calc-oz-modsize-btn ${isUneven ? 'active' : ''}" data-modsize="UNEVEN" style="padding:5px 14px; font-size:12px;">UNEVEN</button>
                                        </div>
                                    </div>
                                    ${!isUneven ? `
                                        <span style="font-size:12px; font-weight:700; color:#475569; background:#e2e8f0; padding:3px 9px; border-radius:999px;">
                                            ${tOrders('Equal Split:', '균등 분할:')} <strong id="ordOzEvenPreviewText" style="color:#0f172a;">${evenSplit.map(v => v.toLocaleString()).join(' + ')} mm = ${rafterWidth.toLocaleString()} mm${hasOh ? ` (O.H L:${ohL}/R:${ohR})` : ''}</strong>
                                        </span>
                                    ` : `
                                        <span id="ordOzModuleTargetLabel" style="font-size:11.5px; font-weight:700; color:#1d4ed8;">
                                            ${hasOh
                                                ? tOrders(`Rafter Width: ${rafterWidth.toLocaleString()} mm (${totalW.toLocaleString()} − O.H L:${ohL} / R:${ohR})`, `라프터 너비: ${rafterWidth.toLocaleString()} mm (${totalW.toLocaleString()} − O.H 좌:${ohL} / 우:${ohR})`)
                                                : tOrders(`Total Width: ${rafterWidth.toLocaleString()} mm`, `총 너비: ${rafterWidth.toLocaleString()} mm`)
                                            }
                                        </span>
                                    `}
                                </div>
                                ${unevenInputsHtml}
                            </div>
                            <hr style="border:none; border-top:1.5px solid #cbd5e1; margin:0;">
                        `;
                    })() : ''}

                    <!-- Row 2: Fabric / Blades -->
                    ${fabricRowHtml}

                    <!-- Row 3: Powder Coat -->
                    ${pcRowHtml}

                    <!-- Row 4: Operation | Motor Brand | Control Side -->
                    <div style="display:flex; flex-wrap:wrap; align-items:flex-end; gap:14px; padding-top:2px;">
                        <div>
                            <label style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:5px;">Operation</label>
                            <div style="display:flex; flex-wrap:wrap; gap:6px;">
                                ${opOptions.map(o => `
                                    <button type="button" class="ord-pill-btn calc-faa-op-btn ${s.operation === o.val ? 'active' : ''}" data-op="${o.val}" style="min-width:96px;">
                                        ${escapeOrdersHtml(o.label)}
                                    </button>
                                `).join('')}
                            </div>
                        </div>

                        ${isWaVerandah ? `
                            <div style="border-left:1px solid #cbd5e1; padding-left:14px; min-width:125px;">
                                <label for="calcWaJBarSelect" style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:5px;">J-Bar</label>
                                <select id="calcWaJBarSelect" class="form-select" style="width:100%; padding:8px 10px; font-size:13px; font-weight:700;">
                                    ${['NONE', 'YES', 'LEFT', 'RIGHT', 'BOTH'].map(jb => `<option value="${jb}" ${(s.waJBar || 'NONE') === jb ? 'selected' : ''}>${jb}</option>`).join('')}
                                </select>
                            </div>
                        ` : ''}

                        <div style="border-left:1px solid #cbd5e1; padding-left:14px;">
                            <label style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:5px;">Motor Brand</label>
                            <div style="display:flex; flex-wrap:wrap; gap:6px;">
                                ${motorKeys.map(mk => {
                                    const mObj = activeMotors[mk];
                                    const btnLabel = formatPillBtnLabel(mObj.shortName || mObj.name);
                                    return `
                                        <button type="button" class="ord-pill-btn calc-faa-motor-btn ${s.operation === 'motorised' && s.motorKey === mk ? 'active' : ''}" data-motor="${mk}" ${s.operation !== 'motorised' ? 'disabled' : ''} title="${escapeOrdersHtml(mObj.name)}" style="min-width:74px;">
                                            ${escapeOrdersHtml(btnLabel)}
                                        </button>
                                    `;
                                }).join('')}
                            </div>
                        </div>

                        <div style="border-left:1px solid #cbd5e1; padding-left:14px; min-width:140px; flex:1; max-width:200px;">
                            <label style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:5px;">${isWaCat ? 'Position' : 'Control Side'}</label>
                            <select id="ordControlSide" class="form-select" style="width:100%; padding:8px 12px; font-size:13px;">
                                <option value="Right" ${s.controlSide === 'Right' ? 'selected' : ''}>Right</option>
                                <option value="Left" ${s.controlSide === 'Left' ? 'selected' : ''}>Left</option>
                            </select>
                        </div>
                    </div>
                </div>
            </div>

            <!-- STEP 5. OPTIONS -->
            <div class="ord-step-block" style="border-bottom:none; padding-bottom:2px; margin-bottom:0;">
                <div class="ord-step-heading">STEP 5. OPTIONS</div>
                <div style="display:flex; flex-direction:column; gap:12px;">
                    ${step5OptionsInnerHtml}
                </div>
            </div>
        </div>
    `;

    bindCalcSpecControlEvents();
}

function renderCalcBracketsBox() {
    const box = document.getElementById('calcBracketsBox');
    const db = getCalcDb();
    if (!box || !db) return;

    if (calcSpecState.category === 'SKIN ONLY') {
        box.style.display = 'none';
        box.innerHTML = '';
        return;
    }
    box.style.display = '';

    const prodKey = getCurrentCalcProductKey();
    const product = db.products[prodKey];
    const activeBrackets = getActiveBracketsForCalc(product);

    const prevScrollEl = box.querySelector('.calc-brackets-scroll');
    const prevScrollTop = (prevScrollEl && prevScrollEl.dataset.prodKey === prodKey)
        ? prevScrollEl.scrollTop
        : 0;

    if (!activeBrackets || activeBrackets.length === 0) {
        box.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:center;">
                <strong style="font-size:12.5px; color:#334155;">${tOrders('Additional Brackets & Extras', '추가 브라켓 및 부자재 (Brackets & Extras)')}</strong>
                <span style="font-size:12px; color:#64748b;">${tOrders('No additional brackets for this model', '선택한 모델에는 추가 브라켓 옵션이 없습니다.')}</span>
            </div>
        `;
        return;
    }

    const computeWallAddonHintHtml = (b, isChecked, qty) => {
        const isWallAddon = calcSpecState.category === 'FAA' && (b.id === 'wall_mount_bracket' || b.id === 'millennium_wall_bracket');
        if (!isWallAddon) return '';
        const wMm = Math.max(100, Math.round(Number(calcSpecState.widthMm) || 3500));
        const baseWallQty = b.id === 'millennium_wall_bracket'
            ? Math.max(2, Math.ceil(wMm / 1500))
            : ((calcSpecState.faaModel === 'titan_open' || calcSpecState.faaModel === 'titan_trendy')
                ? (wMm <= 2800 ? 2 : (Math.ceil(wMm / 1500) + 1))
                : Math.max(2, Math.ceil(wMm / 1200)));
        return isChecked
            ? `<span class="calc-bracket-wall-hint" style="font-size:11px; color:#1d4ed8; font-weight:700; margin-left:4px;">(Base ${baseWallQty} + ${qty} = Total ${baseWallQty + qty})</span>`
            : `<span class="calc-bracket-wall-hint" style="font-size:11px; color:#64748b; font-weight:500; margin-left:4px;">(Base ${baseWallQty} incl.)</span>`;
    };

    let selectedCount = 0;
    let totalBracketCost = 0;
    const rowsHtml = activeBrackets.map(b => {
        const savedQty = calcSpecState.selectedBrackets[b.id];
        const isChecked = Number(savedQty) > 0;
        const qty = isChecked ? Number(savedQty) : 1;
        const sub = isChecked ? b.price * qty : 0;
        if (isChecked) {
            selectedCount++;
            totalBracketCost += sub;
        }
        const wallAddonHint = computeWallAddonHintHtml(b, isChecked, qty);
        return `
            <tr class="calc-bracket-row" data-bracket-id="${b.id}" style="background:${isChecked ? '#eff6ff' : '#ffffff'}; border-bottom:1px solid #e2e8f0;">
                <td style="padding:5px 8px;">
                    <label class="calc-bracket-label" style="display:flex; align-items:center; gap:7px; cursor:pointer; font-size:12px; font-weight:${isChecked ? '700' : '500'}; color:#0f172a;">
                        <input type="checkbox" class="calc-bracket-cb" data-bracket-id="${b.id}" ${isChecked ? 'checked' : ''}>
                        <span class="calc-bracket-name-wrap">${escapeOrdersHtml(b.name)}${wallAddonHint}</span>
                    </label>
                </td>
                <td class="text-right" style="padding:5px 8px; font-size:12px; color:#475569; white-space:nowrap;">$${b.price}${b.unit ? '/' + b.unit : ''}</td>
                <td class="text-center" style="padding:5px 8px; width:74px;">
                    <input type="number" class="calc-bracket-qty" data-bracket-id="${b.id}" min="1" max="99" value="${qty}" ${isChecked ? '' : 'disabled'} style="width:56px; padding:3px 6px; border:1px solid #94a3b8; border-radius:4px; text-align:center; font-size:12px; background:${isChecked ? '#fff' : '#f1f5f9'};">
                </td>
                <td class="text-right calc-bracket-sub" style="padding:5px 8px; font-size:12px; font-weight:700; color:${isChecked ? '#1d4ed8' : '#94a3b8'}; white-space:nowrap;">
                    +$${sub.toLocaleString()}
                </td>
            </tr>
        `;
    }).join('');

    box.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
            <strong style="font-size:12.5px; color:#0f172a;">${tOrders('Additional Brackets & Extras (Multi-Select + Qty)', '추가 브라켓 및 부자재 (복수 선택 + 수량)')}</strong>
            <span id="calcBracketsSummaryBadge" class="badge" style="background:${selectedCount > 0 ? '#dbeafe' : '#e2e8f0'}; color:${selectedCount > 0 ? '#1d4ed8' : '#475569'}; font-weight:700;">
                ${selectedCount} selected (+$${totalBracketCost.toLocaleString()})
            </span>
        </div>
        <div class="calc-brackets-scroll" data-prod-key="${escapeOrdersHtml(prodKey)}" style="max-height:210px; overflow-y:auto; border:1px solid #cbd5e1; border-radius:6px; background:#fff;">
            <table class="erp-table" style="font-size:12px; margin:0;">
                <thead>
                    <tr>
                        <th style="padding:5px 8px;">Bracket / Extra Item</th>
                        <th class="text-right" style="padding:5px 8px;">Unit Price</th>
                        <th class="text-center" style="padding:5px 8px;">Qty</th>
                        <th class="text-right" style="padding:5px 8px;">Subtotal</th>
                    </tr>
                </thead>
                <tbody>
                    ${rowsHtml}
                </tbody>
            </table>
        </div>
    `;

    const nextScrollEl = box.querySelector('.calc-brackets-scroll');
    if (nextScrollEl && prevScrollTop > 0) {
        nextScrollEl.scrollTop = prevScrollTop;
    }

    const syncBracketsUiInPlace = (targetBid, syncQtyInputValue = false) => {
        let selCnt = 0;
        let totCost = 0;
        activeBrackets.forEach(b => {
            const q = Number(calcSpecState.selectedBrackets[b.id]) || 0;
            if (q > 0) {
                selCnt++;
                totCost += b.price * q;
            }
        });

        const badgeEl = box.querySelector('#calcBracketsSummaryBadge');
        if (badgeEl) {
            badgeEl.textContent = `${selCnt} selected (+$${totCost.toLocaleString()})`;
            badgeEl.style.background = selCnt > 0 ? '#dbeafe' : '#e2e8f0';
            badgeEl.style.color = selCnt > 0 ? '#1d4ed8' : '#475569';
        }

        if (!targetBid) return;
        const bObj = activeBrackets.find(item => item.id === targetBid);
        const rowEl = box.querySelector(`.calc-bracket-row[data-bracket-id="${targetBid}"]`);
        if (!bObj || !rowEl) return;

        const savedQty = calcSpecState.selectedBrackets[targetBid];
        const isChecked = Number(savedQty) > 0;
        const qty = isChecked ? Number(savedQty) : 1;
        const sub = isChecked ? bObj.price * qty : 0;

        rowEl.style.background = isChecked ? '#eff6ff' : '#ffffff';
        const labelEl = rowEl.querySelector('.calc-bracket-label');
        if (labelEl) labelEl.style.fontWeight = isChecked ? '700' : '500';

        const nameWrapEl = rowEl.querySelector('.calc-bracket-name-wrap');
        if (nameWrapEl) {
            nameWrapEl.innerHTML = `${escapeOrdersHtml(bObj.name)}${computeWallAddonHintHtml(bObj, isChecked, qty)}`;
        }

        const qtyEl = rowEl.querySelector('.calc-bracket-qty');
        if (qtyEl) {
            qtyEl.disabled = !isChecked;
            qtyEl.style.background = isChecked ? '#fff' : '#f1f5f9';
            if (syncQtyInputValue || !isChecked) {
                qtyEl.value = String(qty);
            }
        }

        const subEl = rowEl.querySelector('.calc-bracket-sub');
        if (subEl) {
            subEl.textContent = `+$${sub.toLocaleString()}`;
            subEl.style.color = isChecked ? '#1d4ed8' : '#94a3b8';
        }
    };

    box.querySelectorAll('.calc-bracket-cb').forEach(cb => {
        cb.addEventListener('change', () => {
            const bid = cb.dataset.bracketId;
            if (cb.checked) {
                const qtyEl = box.querySelector(`.calc-bracket-qty[data-bracket-id="${bid}"]`);
                calcSpecState.selectedBrackets[bid] = Math.max(1, parseInt(qtyEl?.value, 10) || 1);
            } else {
                delete calcSpecState.selectedBrackets[bid];
            }
            syncBracketsUiInPlace(bid, false);
            recalculateNewOrderForm('spec');
        });
    });

    box.querySelectorAll('.calc-bracket-qty').forEach(inp => {
        inp.addEventListener('input', () => {
            const bid = inp.dataset.bracketId;
            if (calcSpecState.selectedBrackets[bid] !== undefined) {
                calcSpecState.selectedBrackets[bid] = Math.max(1, parseInt(inp.value, 10) || 1);
                syncBracketsUiInPlace(bid, false);
                recalculateNewOrderForm('spec');
            }
        });
        inp.addEventListener('change', () => {
            const bid = inp.dataset.bracketId;
            if (calcSpecState.selectedBrackets[bid] !== undefined) {
                calcSpecState.selectedBrackets[bid] = Math.max(1, parseInt(inp.value, 10) || 1);
                syncBracketsUiInPlace(bid, true);
                recalculateNewOrderForm('spec');
            }
        });
    });
}

function bindCalcSpecControlEvents() {
    const db = getCalcDb();
    if (!db) return;
    const s = calcSpecState;

    // FAA Pill Buttons: STEP 2. MODEL
    document.querySelectorAll('.calc-faa-model-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const mk = btn.dataset.model;
            if (!mk || s.faaModel === mk) return;
            s.faaModel = mk;
            renderCalcSpecControls();
            renderCalcBracketsBox();
            recalculateNewOrderForm('product');
        });
    });

    // FAA Pill Buttons: STEP 3. TYPE (Complete vs KIT)
    document.querySelectorAll('.calc-faa-type-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const tp = btn.dataset.type;
            if (!tp || s.supplyType === tp) return;
            s.supplyType = tp;
            renderCalcSpecControls();
            recalculateNewOrderForm('spec');
        });
    });

    // FAA Pill Buttons: Operation (Manual Gear vs Motorised)
    document.querySelectorAll('.calc-faa-op-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const op = btn.dataset.op;
            if (!op || s.operation === op) return;
            s.operation = op;
            renderCalcSpecControls();
            recalculateNewOrderForm('spec');
        });
    });

    // FAA Pill Buttons: Motor Brand (Becker, Somfy, ACE, Alpha)
    document.querySelectorAll('.calc-faa-motor-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            if (btn.disabled || s.operation !== 'motorised') return;
            const mk = btn.dataset.motor;
            if (!mk || s.motorKey === mk) return;
            s.motorKey = mk;
            s.selectedSensors = {};
            if (mk !== 'becker') {
                s.oztechDimmer = false;
                s.louvreDimmer = false;
            }
            renderCalcSpecControls();
            recalculateNewOrderForm('spec');
        });
    });

    // FAA Toggle Pill Buttons: LED Lighting (NONE / ARM LED / MAXI LED; dual ARM+MAXI allowed for Becker/Somfy or Alpha <3.5m W & <2.0m Proj)
    document.querySelectorAll('.calc-faa-led-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const ledVal = btn.dataset.led || 'none';
            if (ledVal === 'none') {
                if (s.faaLed === 'none') return;
                s.faaLed = 'none';
            } else {
                const cap = getFaaDualLedCapability(s);
                const flags = getFaaLedFlags(s.faaLed);
                if (cap.allowBoth) {
                    const nextArm = ledVal === 'arm_led' ? !flags.arm : flags.arm;
                    const nextMaxi = ledVal === 'maxi_led' ? !flags.maxi : flags.maxi;
                    s.faaLed = (nextArm && nextMaxi)
                        ? 'arm_maxi_led'
                        : (nextArm ? 'arm_led' : (nextMaxi ? 'maxi_led' : 'none'));
                } else {
                    if (ledVal === 'arm_led') {
                        s.faaLed = (s.faaLed === 'arm_led') ? 'none' : 'arm_led';
                    } else if (ledVal === 'maxi_led') {
                        s.faaLed = (s.faaLed === 'maxi_led') ? 'none' : 'maxi_led';
                    }
                }
            }
            renderCalcSpecControls();
            recalculateNewOrderForm('spec');
        });
    });

    // FAA Radio Pill Buttons: Fabric Tray (None / Fabric Tray)
    document.querySelectorAll('.calc-faa-tray-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const trayVal = btn.dataset.tray === 'yes' ? 'yes' : 'no';
            if (s.fabricTray === trayVal) return;
            s.fabricTray = trayVal;
            renderCalcSpecControls();
            recalculateNewOrderForm('spec');
        });
    });

    // DROP AWNING Pill Buttons: STEP 2. SERIES & STEP 3. MODEL
    document.querySelectorAll('.calc-dropa-group-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const grp = btn.dataset.group;
            if (!grp || s.dropAGroup === grp) return;
            s.dropAGroup = grp;
            const list = db.dropAModels[s.dropAGroup] || [];
            s.dropAModel = list[0]?.key || 'genius_zip';
            renderCalcSpecControls();
            renderCalcBracketsBox();
            recalculateNewOrderForm('product');
        });
    });

    document.querySelectorAll('.calc-dropa-model-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const mk = btn.dataset.model;
            if (!mk || s.dropAModel === mk) return;
            s.dropAModel = mk;
            renderCalcSpecControls();
            renderCalcBracketsBox();
            recalculateNewOrderForm('product');
        });
    });

    // WINDOW AWNINGS Pill Buttons: STEP 2. MODEL
    document.querySelectorAll('.calc-wa-model-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const mk = btn.dataset.model;
            if (!mk || s.windowAwningModel === mk) return;
            s.windowAwningModel = mk;
            renderCalcSpecControls();
            renderCalcBracketsBox();
            recalculateNewOrderForm('product');
        });
    });

    // SKIN ONLY Pill Buttons: STEP 2. MODEL
    document.querySelectorAll('.calc-skin-model-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const mk = btn.dataset.model;
            if (!mk || s.skinModel === mk) return;
            s.skinModel = mk;
            if (mk === 'skin_oztech') {
                if (!db.oztechFabrics?.[s.fabricKey]) s.fabricKey = 'oz_solscape';
            } else {
                if (!db.fabrics?.[s.fabricKey]) s.fabricKey = 'solscape';
            }
            renderCalcSpecControls();
            renderCalcBracketsBox();
            recalculateNewOrderForm('product');
        });
    });

    // OZTECH Pill Buttons: STEP 2. MODEL, STEP 3. STRUCTURE & MODULE, PC, MAIN LED
    const getOrderedOzModules = (nextProd) => {
        const nextModCfg = (nextProd && nextProd.moduleConfig) ? nextProd.moduleConfig : db.oztechModules;
        const canonical = ['single', 'double', 'triple'];
        const raw = Object.keys(nextModCfg).filter(mk => !nextProd?.modulePrices || nextProd.modulePrices[mk]);
        return [
            ...canonical.filter(mk => raw.includes(mk)),
            ...raw.filter(mk => !canonical.includes(mk))
        ];
    };

    document.querySelectorAll('.calc-oz-group-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const grp = btn.dataset.group;
            if (!grp || s.oztechGroup === grp) return;
            s.oztechGroup = grp;
            const list = db.oztechModels[s.oztechGroup] || [];
            s.oztechModel = list[0]?.key || 'oztech_izi_wall_bracket';
            const nextProd = db.products[s.oztechModel];
            const availMods = getOrderedOzModules(nextProd);
            if (!availMods.includes(s.oztechModule)) s.oztechModule = availMods[0] || 'single';
            const nextModCnt = getOztechModuleCount(s.oztechModule);
            if (nextModCnt >= 2) {
                if (s.oztechModuleSizeMode === 'UNEVEN' && Number(s.widthMm) > 0) {
                    const { rafterWidth } = getOztechRafterSystemWidth(s, false);
                    s.oztechModuleWidths = buildEvenOztechModuleWidths(rafterWidth, nextModCnt);
                }
            } else {
                s.oztechModuleSizeMode = 'EVEN';
                s.oztechModuleWidths = [];
            }
            renderCalcSpecControls();
            renderCalcBracketsBox();
            recalculateNewOrderForm('product');
        });
    });

    document.querySelectorAll('.calc-oz-model-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const mk = btn.dataset.model;
            if (!mk || s.oztechModel === mk) return;
            s.oztechModel = mk;
            const nextProd = db.products[s.oztechModel];
            const availMods = getOrderedOzModules(nextProd);
            if (!availMods.includes(s.oztechModule)) s.oztechModule = availMods[0] || 'single';
            const nextModCnt = getOztechModuleCount(s.oztechModule);
            if (nextModCnt < 2) {
                s.oztechModuleSizeMode = 'EVEN';
                s.oztechModuleWidths = [];
            } else if (s.oztechModuleSizeMode === 'UNEVEN' && (!Array.isArray(s.oztechModuleWidths) || s.oztechModuleWidths.length !== nextModCnt)) {
                const { rafterWidth } = getOztechRafterSystemWidth(s, false);
                s.oztechModuleWidths = buildEvenOztechModuleWidths(rafterWidth, nextModCnt);
            }
            renderCalcSpecControls();
            renderCalcBracketsBox();
            recalculateNewOrderForm('product');
        });
    });

    document.querySelectorAll('.calc-oz-module-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const modVal = btn.dataset.module;
            if (!modVal || s.oztechModule === modVal) return;
            s.oztechModule = modVal;
            const curProd = db.products[getCurrentCalcProductKey()];
            const mCfg = (curProd?.moduleConfig && curProd.moduleConfig[s.oztechModule]) || db.oztechModules[s.oztechModule] || {};
            const minW = mCfg.widths?.[0] || mCfg.minWidth || 2000;
            const maxW = mCfg.overhangMaxWidth || mCfg.maxWidth || 15000;
            if (s.widthMm !== '' && Number(s.widthMm) > 0) {
                if (Number(s.widthMm) < minW) s.widthMm = minW;
                if (Number(s.widthMm) > maxW) s.widthMm = mCfg.maxWidth || maxW;
            }
            const newCnt = getOztechModuleCount(s.oztechModule);
            if (newCnt < 2) {
                s.oztechModuleSizeMode = 'EVEN';
                s.oztechModuleWidths = [];
            } else if (s.oztechModuleSizeMode === 'UNEVEN') {
                const { rafterWidth } = getOztechRafterSystemWidth(s, false);
                s.oztechModuleWidths = buildEvenOztechModuleWidths(rafterWidth, newCnt);
            }
            renderCalcSpecControls();
            recalculateNewOrderForm('spec');
        });
    });

    document.querySelectorAll('.calc-oz-modsize-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const nextMode = btn.dataset.modsize === 'UNEVEN' ? 'UNEVEN' : 'EVEN';
            if (s.oztechModuleSizeMode === nextMode) return;
            s.oztechModuleSizeMode = nextMode;
            const cnt = getOztechModuleCount(s.oztechModule);
            if (nextMode === 'UNEVEN' && cnt >= 2) {
                if (!Array.isArray(s.oztechModuleWidths) || s.oztechModuleWidths.length !== cnt) {
                    const { rafterWidth } = getOztechRafterSystemWidth(s, true);
                    s.oztechModuleWidths = buildEvenOztechModuleWidths(rafterWidth, cnt);
                }
            }
            renderCalcSpecControls();
            recalculateNewOrderForm('spec');
            if (nextMode === 'UNEVEN') {
                const firstModInp = document.getElementById('ordOzModWidth1');
                if (firstModInp) {
                    firstModInp.focus();
                    firstModInp.select();
                }
            }
        });
    });

    document.querySelectorAll('.ord-oz-mod-width-input').forEach(inp => {
        const onModInput = () => {
            const idx = parseInt(inp.dataset.modIdx, 10);
            const cnt = getOztechModuleCount(s.oztechModule);
            if (isNaN(idx) || idx < 0 || idx >= cnt) return;
            if (!Array.isArray(s.oztechModuleWidths) || s.oztechModuleWidths.length !== cnt) {
                s.oztechModuleWidths = buildEvenOztechModuleWidths(s.widthMm, cnt);
            }
            const parsed = parseInt(inp.value, 10);
            s.oztechModuleWidths[idx] = isNaN(parsed) ? 0 : Math.max(0, parsed);
            updateOztechModuleSizeLiveUi();
            recalculateNewOrderForm('spec');
        };
        inp.addEventListener('input', onModInput);
        inp.addEventListener('change', onModInput);
    });
    updateOztechModuleSizeLiveUi();

    document.querySelectorAll('.calc-oz-pctype-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const pt = btn.dataset.pctype;
            if (!pt || s.oztechPcType === pt) return;
            s.oztechPcType = pt;
            renderCalcSpecControls();
            recalculateNewOrderForm('spec');
        });
    });

    document.querySelectorAll('.calc-oz-pcgrade-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const pg = btn.dataset.pcgrade;
            if (!pg || s.oztechPcGrade === pg) return;
            s.oztechPcGrade = pg;
            renderCalcSpecControls();
            recalculateNewOrderForm('spec');
        });
    });

    document.querySelectorAll('.calc-oz-led-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            if (btn.disabled) return;
            const ledVal = btn.dataset.ozled || 'none';
            if (ledVal === 'none') {
                if (s.oztechMainLed === 'none' && !s.oztechGutterLed) return;
                s.oztechMainLed = 'none';
                s.oztechGutterLed = false;
            } else if (ledVal === 'uniled' || ledVal === 'maxi_led') {
                // UNILED and MAXI LED are mutually exclusive, while preserving GUTTER LED
                s.oztechMainLed = (s.oztechMainLed === ledVal) ? 'none' : ledVal;
            } else if (ledVal === 'gutter_led') {
                // GUTTER LED can be combined with UNILED or MAXI LED (or used alone)
                s.oztechGutterLed = !s.oztechGutterLed;
            }
            renderCalcSpecControls();
            recalculateNewOrderForm('spec');
        });
    });

    // LOUVRE Pill Buttons: STEP 2. MODEL, STEP 3. MODULE, PC GRADE, LED
    document.querySelectorAll('.calc-louvre-model-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const mk = btn.dataset.model;
            if (!mk || s.louvreModel === mk) return;
            s.louvreModel = mk;
            if (mk === 'grand_louvre') {
                s.louvreDimmer = (s.louvreLed === 'gutter_led');
            } else if (s.motorKey !== 'becker') {
                s.louvreDimmer = false;
            }
            renderCalcSpecControls();
            renderCalcBracketsBox();
            recalculateNewOrderForm('product');
        });
    });

    // Custom Category Pill Buttons: STEP 2. MODEL
    document.querySelectorAll('.calc-custom-model-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const mk = btn.dataset.model;
            if (!mk) return;
            if (!s.customModelByCat || typeof s.customModelByCat !== 'object') s.customModelByCat = {};
            if (s.customModelByCat[s.category] === mk) return;
            s.customModelByCat[s.category] = mk;
            renderCalcSpecControls();
            renderCalcBracketsBox();
            recalculateNewOrderForm('product');
        });
    });

    document.querySelectorAll('.calc-louvre-mod-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const modKey = btn.dataset.lvmod;
            const modDef = LOUVRE_FLEX_MODULES.find(m => m.key === modKey);
            if (!modDef) return;
            const curW = Number(s.widthMm) || 3500;
            if (curW < modDef.minW || curW > modDef.maxW) {
                s.widthMm = modDef.defaultW;
            }
            renderCalcSpecControls();
            recalculateNewOrderForm('spec');
        });
    });

    document.querySelectorAll('.calc-louvre-pcgrade-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const pg = btn.dataset.pcgrade;
            if (!pg || s.louvrePcGrade === pg) return;
            s.louvrePcGrade = pg;
            renderCalcSpecControls();
            recalculateNewOrderForm('spec');
        });
    });

    document.querySelectorAll('.calc-louvre-led-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const ledVal = btn.dataset.led || 'none';
            if (s.louvreLed === ledVal) return;
            s.louvreLed = ledVal;
            if (s.louvreModel === 'grand_louvre') {
                s.louvreDimmer = (ledVal === 'gutter_led');
            }
            renderCalcSpecControls();
            recalculateNewOrderForm('spec');
        });
    });

    const faaSel = document.getElementById('calcFaaModelSelect');
    if (faaSel) {
        faaSel.addEventListener('change', () => {
            s.faaModel = faaSel.value;
            renderCalcSpecControls();
            renderCalcBracketsBox();
            recalculateNewOrderForm('product');
        });
    }

    const supSel = document.getElementById('calcSupplyTypeSelect');
    if (supSel) {
        supSel.addEventListener('change', () => {
            s.supplyType = supSel.value;
            renderCalcSpecControls();
            recalculateNewOrderForm('spec');
        });
    }

    const dropAGrp = document.getElementById('calcDropAGroupSelect');
    if (dropAGrp) {
        dropAGrp.addEventListener('change', () => {
            s.dropAGroup = dropAGrp.value;
            const list = db.dropAModels[s.dropAGroup] || [];
            s.dropAModel = list[0]?.key || 'genius_zip';
            s.widthMm = 3000;
            s.dropMm = 2500;
            renderCalcSpecControls();
            renderCalcBracketsBox();
            recalculateNewOrderForm('product');
        });
    }

    const dropAMod = document.getElementById('calcDropAModelSelect');
    if (dropAMod) {
        dropAMod.addEventListener('change', () => {
            s.dropAModel = dropAMod.value;
            renderCalcSpecControls();
            renderCalcBracketsBox();
            recalculateNewOrderForm('product');
        });
    }

    const waMod = document.getElementById('calcWindowAwningModelSelect');
    if (waMod) {
        waMod.addEventListener('change', () => {
            s.windowAwningModel = waMod.value;
            renderCalcSpecControls();
            renderCalcBracketsBox();
            recalculateNewOrderForm('product');
        });
    }

    const ozGrp = document.getElementById('calcOztechGroupSelect');
    if (ozGrp) {
        ozGrp.addEventListener('change', () => {
            s.oztechGroup = ozGrp.value;
            const list = db.oztechModels[s.oztechGroup] || [];
            s.oztechModel = list[0]?.key || 'oztech_izi_standard';
            const nextProd = db.products[s.oztechModel];
            const nextModCfg = (nextProd && nextProd.moduleConfig) ? nextProd.moduleConfig : db.oztechModules;
            const availMods = Object.keys(nextModCfg).filter(mk => !nextProd?.modulePrices || nextProd.modulePrices[mk]);
            if (!availMods.includes(s.oztechModule)) s.oztechModule = availMods[0] || 'single';
            s.widthMm = 4000;
            s.dropMm = 4000;
            renderCalcSpecControls();
            renderCalcBracketsBox();
            recalculateNewOrderForm('product');
        });
    }

    const ozMod = document.getElementById('calcOztechModelSelect');
    if (ozMod) {
        ozMod.addEventListener('change', () => {
            s.oztechModel = ozMod.value;
            renderCalcSpecControls();
            renderCalcBracketsBox();
            recalculateNewOrderForm('product');
        });
    }

    const ozModule = document.getElementById('calcOztechModuleSelect');
    if (ozModule) {
        ozModule.addEventListener('change', () => {
            s.oztechModule = ozModule.value;
            const curProd = db.products[getCurrentCalcProductKey()];
            const mCfg = (curProd?.moduleConfig && curProd.moduleConfig[s.oztechModule]) || db.oztechModules[s.oztechModule] || {};
            const minW = mCfg.widths?.[0] || mCfg.minWidth || 2000;
            const maxW = mCfg.overhangMaxWidth || mCfg.maxWidth || 15000;
            if (s.widthMm !== '' && Number(s.widthMm) > 0) {
                if (Number(s.widthMm) < minW) s.widthMm = minW;
                if (Number(s.widthMm) > maxW) s.widthMm = mCfg.maxWidth || maxW;
            }
            const newCnt = getOztechModuleCount(s.oztechModule);
            if (newCnt < 2) {
                s.oztechModuleSizeMode = 'EVEN';
                s.oztechModuleWidths = [];
            } else if (s.oztechModuleSizeMode === 'UNEVEN') {
                const { rafterWidth } = getOztechRafterSystemWidth(s, false);
                s.oztechModuleWidths = buildEvenOztechModuleWidths(rafterWidth, newCnt);
            }
            renderCalcSpecControls();
            recalculateNewOrderForm('spec');
        });
    }

    const louvreMod = document.getElementById('calcLouvreModelSelect');
    if (louvreMod) {
        louvreMod.addEventListener('change', () => {
            s.louvreModel = louvreMod.value;
            s.widthMm = 3500;
            s.dropMm = 4000;
            renderCalcSpecControls();
            renderCalcBracketsBox();
            recalculateNewOrderForm('product');
        });
    }

    const bindVal = (id, prop, isInt = false, rerender = false) => {
        const el = document.getElementById(id);
        if (!el) return;
        const handler = () => {
            s[prop] = isInt ? (parseInt(el.value, 10) || 0) : el.value;
            if (rerender) renderCalcSpecControls();
            recalculateNewOrderForm('spec');
        };
        el.addEventListener('change', handler);
        if (el.tagName === 'INPUT') el.addEventListener('input', handler);
    };

    const bindChk = (id, prop, rerender = false) => {
        const el = document.getElementById(id);
        if (!el) return;
        el.addEventListener('change', () => {
            s[prop] = el.checked;
            if (rerender) renderCalcSpecControls();
            recalculateNewOrderForm('spec');
        });
    };

    const bindDimVal = (id, prop, rerender = false) => {
        const el = document.getElementById(id);
        if (!el) return;
        const handler = () => {
            const raw = String(el.value || '').trim();
            if (raw === '') {
                s[prop] = '';
            } else {
                const parsed = parseInt(raw, 10);
                s[prop] = (!isNaN(parsed) && parsed > 0) ? parsed : '';
            }
            el.style.borderColor = '#cbd5e1';
            el.style.boxShadow = '';
            if (rerender) renderCalcSpecControls();
            recalculateNewOrderForm('spec');
        };
        el.addEventListener('change', handler);
        if (el.tagName === 'INPUT') el.addEventListener('input', handler);
    };

    bindDimVal('ordWidthMm', 'widthMm', false);
    const ordWidthElForBrackets = document.getElementById('ordWidthMm');
    if (ordWidthElForBrackets && s.category === 'FAA') {
        const refreshFaaWidthDependents = () => {
            const ledChanged = syncFaaLedUiInPlace();
            renderCalcBracketsBox();
            if (ledChanged) recalculateNewOrderForm('spec');
        };
        ordWidthElForBrackets.addEventListener('change', refreshFaaWidthDependents);
        ordWidthElForBrackets.addEventListener('input', refreshFaaWidthDependents);
    }
    bindDimVal('ordDropMm', 'dropMm', s.category === 'FAA');
    bindVal('ordQty', 'qty', true, false);
    bindVal('ordWaArmMm', 'waArmMm', true, false);
    bindVal('calcWaValanceSelect', 'waValance', false, true);
    bindVal('calcWaValanceLenInput', 'waValanceLength', false, false);
    bindVal('calcWaShapeSelect', 'waShape', false, false);
    bindVal('calcWaTopTypeSelect', 'waTopType', false, false);
    bindVal('calcWaJBarSelect', 'waJBar', false, false);
    bindVal('calcWaOptionsInput', 'waOptionsText', false, false);
    bindVal('calcSkinLightingSelect', 'skinLighting', false, false);
    bindVal('calcSkinBackFlapSelect', 'skinBackFlap', false, false);
    bindVal('calcSkinGeniusTypeSelect', 'skinGeniusType', false, false);
    bindVal('calcSkinValanceSelect', 'skinValance', false, true);
    bindVal('calcSkinValanceLenInput', 'skinValanceLength', false, false);
    bindVal('calcSkinOptionsInput', 'skinOptionsText', false, false);
    bindVal('ordOzOverhangLeftMm', 'oztechOverhangLeftMm', true, false);
    bindVal('ordOzOverhangRightMm', 'oztechOverhangRightMm', true, false);
    bindVal('ordOzSingleHeightMm', 'oztechHeightMm', false, false);
    bindVal('ordOzFrontHeightMm', 'oztechFrontHeightMm', false, false);
    bindVal('ordOzBackHeightMm', 'oztechBackHeightMm', false, false);
    bindVal('ordLouvreHeightMm', 'louvreHeightMm', false, false);
    bindVal('calcFabricSelect', 'fabricKey', false, false);
    bindVal('calcFabricCodeInput', 'fabricCode', false, false);
    bindVal('calcOperationSelect', 'operation', false, true);
    bindVal('calcMotorBrandSelect', 'motorKey', false, true);
    bindVal('calcPcColourSelect', 'pcColour', false, true);
    bindVal('calcPcOtherTypeSelect', 'pcOtherType', false, false);
    bindVal('calcPcOtherCodeInput', 'pcOtherCode', false, false);
    if (s.category === 'OZTECH') {
        ['calcFabricCodeInput', 'calcPcOtherCodeInput'].forEach(reqId => {
            const reqEl = document.getElementById(reqId);
            if (!reqEl) return;
            const syncReqStyle = () => {
                const filled = Boolean(String(reqEl.value || '').trim());
                reqEl.style.border = filled ? '1px solid #cbd5e1' : '1.5px solid #fca5a5';
                reqEl.style.background = filled ? '#ffffff' : '#fef2f2';
                reqEl.style.boxShadow = '';
            };
            reqEl.addEventListener('input', syncReqStyle);
            reqEl.addEventListener('change', syncReqStyle);
        });
    }
    bindVal('ordControlSide', 'controlSide', false, false);
    bindVal('calcFaaLedSelect', 'faaLed', false, false);
    const faaValChk = document.getElementById('calcFaaValanceChk');
    if (faaValChk) {
        faaValChk.addEventListener('change', () => {
            s.faaValance = faaValChk.checked;
            if (s.faaValance && (!s.faaValanceLength || String(s.faaValanceLength).trim() === '')) {
                s.faaValanceLength = '180';
            }
            renderCalcSpecControls();
            recalculateNewOrderForm('spec');
        });
    }
    bindVal('calcFaaValanceTypeSelect', 'faaValanceType', false, false);
    bindVal('calcFaaValanceLengthInput', 'faaValanceLength', false, false);
    bindVal('calcOzPcTypeSelect', 'oztechPcType', false, false);
    bindVal('calcOzPcGradeSelect', 'oztechPcGrade', false, false);
    bindVal('calcOzMainLedSelect', 'oztechMainLed', false, false);
    bindChk('calcOzGutterLed', 'oztechGutterLed', true);
    bindChk('calcOzDimmer', 'oztechDimmer', true);
    bindChk('calcOzGutterCover', 'oztechGutterCover', true);
    bindChk('calcOzOnSite', 'oztechOnSiteAssembly', true);
    const ozOverhangChk = document.getElementById('calcOzOverhang');
    if (ozOverhangChk) {
        ozOverhangChk.addEventListener('change', () => {
            s.oztechOverhang = ozOverhangChk.checked;
            if (!s.oztechOverhang) {
                s.oztechOverhangLeftMm = 0;
                s.oztechOverhangRightMm = 0;
            }
            renderCalcSpecControls();
            recalculateNewOrderForm('spec');
        });
    }
    bindChk('calcOzNoPosts', 'oztechNoPosts', true);
    bindVal('calcOzNoPostQty', 'oztechNoPostQty', true, false);
    bindVal('calcLouvrePcGradeSelect', 'louvrePcGrade', false, false);
    bindChk('calcLouvreDimmerChk', 'louvreDimmer', true);
    const louvreNoPostsEl = document.getElementById('calcLouvreNoPostsChk');
    if (louvreNoPostsEl) {
        louvreNoPostsEl.addEventListener('change', () => {
            s.louvreNoPosts = louvreNoPostsEl.checked;
            if (!s.louvreNoPosts) {
                s.louvreNoPostQty = 0;
            }
            renderCalcSpecControls();
            recalculateNewOrderForm('spec');
            if (s.louvreNoPosts) {
                const qtyInp = document.getElementById('calcLouvreNoPostQty');
                if (qtyInp) {
                    qtyInp.focus();
                    qtyInp.select();
                }
            }
        });
    }
    bindVal('calcLouvreNoPostQty', 'louvreNoPostQty', true, false);

    const louvreLedChk = document.getElementById('calcLouvreLedChk');
    if (louvreLedChk) {
        louvreLedChk.addEventListener('change', () => {
            s.louvreLed = louvreLedChk.checked ? 'gutter_led' : 'none';
            recalculateNewOrderForm('spec');
        });
    }

    const discInput = document.getElementById('ordDiscountPercent');
    if (discInput) {
        discInput.addEventListener('input', () => recalculateNewOrderForm('manual_disc'));
        discInput.addEventListener('change', () => recalculateNewOrderForm('manual_disc'));
    }

    document.querySelectorAll('.calc-sensor-cb').forEach(cb => {
        cb.addEventListener('change', () => {
            s.selectedSensors[cb.dataset.sensorId] = cb.checked;
            renderCalcSpecControls();
            recalculateNewOrderForm('spec');
        });
    });
}

function getLouvreBladeSpanResolution(product, rawProj) {
    if (!product || !Array.isArray(product.bladeRanges) || product.bladeRanges.length === 0) return null;
    const maxTableProj = Math.max(...(product.projections || [7000]));
    const exact = product.bladeRanges.find(b => rawProj >= b.min && rawProj <= b.max && rawProj <= maxTableProj) || null;
    if (exact) {
        return { exact, prev: null, next: null, rawProj };
    }

    const prevCandidates = product.bladeRanges.filter(b => b.max < rawProj && b.min <= maxTableProj);
    const prevRaw = prevCandidates.length > 0 ? prevCandidates[prevCandidates.length - 1] : null;
    const prev = prevRaw
        ? { mm: Math.min(prevRaw.max, maxTableProj), blades: prevRaw.blades, min: prevRaw.min, max: prevRaw.max }
        : null;

    const nextRaw = product.bladeRanges.find(b => b.min > rawProj && b.min <= maxTableProj) || null;
    const next = nextRaw
        ? { mm: nextRaw.min, blades: nextRaw.blades, min: nextRaw.min, max: nextRaw.max }
        : null;

    return { exact: null, prev, next, rawProj };
}

function buildLouvreProjectionSuggestionButtonsHtml(spanInfo) {
    if (!spanInfo || (!spanInfo.prev && !spanInfo.next)) return '';
    return `
        <div style="display:flex; flex-wrap:wrap; gap:8px; margin-top:8px;">
            ${spanInfo.prev ? `
                <button type="button" class="btn-apply-louvre-proj" data-proj="${spanInfo.prev.mm}" style="padding:7px 12px; border-radius:6px; border:1.5px solid #2563eb; background:#ffffff; color:#1d4ed8; font-size:12px; font-weight:800; cursor:pointer; display:inline-flex; align-items:center; gap:5px; box-shadow:0 1px 2px rgba(37,99,235,0.12);">
                    <span>◀ ${tOrders(`Apply Prev Max: ${spanInfo.prev.mm} mm (${spanInfo.prev.blades} Blades)`, `이전 구간 최대 돌출 적용: ${spanInfo.prev.mm} mm (${spanInfo.prev.blades} Blades)`)}</span>
                </button>
            ` : ''}
            ${spanInfo.next ? `
                <button type="button" class="btn-apply-louvre-proj" data-proj="${spanInfo.next.mm}" style="padding:7px 12px; border-radius:6px; border:1.5px solid #2563eb; background:#2563eb; color:#ffffff; font-size:12px; font-weight:800; cursor:pointer; display:inline-flex; align-items:center; gap:5px; box-shadow:0 1px 3px rgba(37,99,235,0.22);">
                    <span>${tOrders(`Apply Next Min: ${spanInfo.next.mm} mm (${spanInfo.next.blades} Blades)`, `다음 구간 최소 돌출 적용: ${spanInfo.next.mm} mm (${spanInfo.next.blades} Blades)`)} ▶</span>
                </button>
            ` : ''}
        </div>
    `;
}

function bindLouvreProjectionSuggestionButtons(rootEl) {
    if (!rootEl) return;
    rootEl.querySelectorAll('.btn-apply-louvre-proj').forEach(btn => {
        btn.addEventListener('click', () => {
            const targetProj = parseInt(btn.dataset.proj, 10);
            if (!targetProj || targetProj <= 0) return;
            calcSpecState.dropMm = targetProj;
            const dropEl = document.getElementById('ordDropMm');
            if (dropEl) dropEl.value = targetProj;
            recalculateNewOrderForm('spec');
        });
    });
}

function computeSystemCalculatorPricing(manualDiscRate) {
    const db = getCalcDb();
    if (!db) return { valid: false, error: 'Price database not loaded.' };

    const s = calcSpecState;
    if (s.orderKind === 'kit_only') {
        s.category = 'FAA';
        s.supplyType = 'kit';
    } else if (s.orderKind === 'skin_only') {
        s.category = 'SKIN ONLY';
    } else if (s.category === 'FAA') {
        s.supplyType = 'complete';
    }
    const prodKey = getCurrentCalcProductKey();
    const product = db.products[prodKey];
    if (!product) return { valid: false, error: 'Product not found.' };

    const rawWNum = (s.widthMm === '' || s.widthMm === null || s.widthMm === undefined) ? NaN : parseFloat(s.widthMm);
    const rawDNum = (s.dropMm === '' || s.dropMm === null || s.dropMm === undefined) ? NaN : parseFloat(s.dropMm);
    const missingWidth = isNaN(rawWNum) || rawWNum <= 0;
    const missingDrop = isNaN(rawDNum) || rawDNum <= 0;
    if (missingWidth || missingDrop) {
        return {
            valid: false,
            missingDimensions: true,
            missingWidth,
            missingDrop,
            error: tOrders(
                'Please enter required Width (mm) and Projection/Drop (mm) to calculate price.',
                '가격을 계산하려면 필수 항목인 너비(Width)와 돌출/길이(Projection/Drop)를 입력하세요.'
            )
        };
    }

    const rawWidth = Math.max(100, rawWNum);
    const rawProj = Math.max(100, rawDNum);
    const isKit = s.category === 'FAA' && s.supplyType === 'kit';

    // Determine valid widths & price matrix
    let validWidths = product.widths || [];
    let priceMatrix = product.prices;

    if (s.category === 'FAA' && isKit) {
        validWidths = product.kitWidths || product.widths;
        priceMatrix = product.kitPrices;
    } else if (s.category === 'DROP A' || s.category === 'WINDOW AWNINGS') {
        if (s.operation === 'spring' && product.springPrices) {
            priceMatrix = product.springPrices;
        } else if (s.operation === 'motorised' && product.motorisedPrices) {
            priceMatrix = product.motorisedPrices;
        }
    } else if (s.category === 'OZTECH') {
        const modCfg = (product.moduleConfig && product.moduleConfig[s.oztechModule])
            ? product.moduleConfig[s.oztechModule]
            : db.oztechModules[s.oztechModule];
        const allModWidths = modCfg.overhangWidths?.length
            ? [...modCfg.widths, ...modCfg.overhangWidths]
            : (modCfg.widths || product.widths);

        if (s.oztechOverhang) {
            const maxOh = s.oztechGroup === 'IZI SLOPE' ? 400 : 1000;
            const rawLeftEl = document.getElementById('ordOzOverhangLeftMm');
            const rawRightEl = document.getElementById('ordOzOverhangRightMm');
            const leftOh = rawLeftEl ? (parseInt(rawLeftEl.value, 10) || 0) : (parseInt(s.oztechOverhangLeftMm, 10) || 0);
            const rightOh = rawRightEl ? (parseInt(rawRightEl.value, 10) || 0) : (parseInt(s.oztechOverhangRightMm, 10) || 0);

            const isValidSide = (v) => v === 0 || (v >= 150 && v <= maxOh);
            if (!isValidSide(leftOh)) {
                return {
                    valid: false,
                    error: tOrders(
                        `OVERHANG LEFT (${leftOh}mm) must be 0 (not applied) or between 150mm and ${maxOh}mm.`,
                        `OVERHANG LEFT (${leftOh}mm) 값은 0(미적용) 또는 150mm ~ ${maxOh}mm 범위로 입력해주세요.`
                    )
                };
            }
            if (!isValidSide(rightOh)) {
                return {
                    valid: false,
                    error: tOrders(
                        `OVERHANG RIGHT (${rightOh}mm) must be 0 (not applied) or between 150mm and ${maxOh}mm.`,
                        `OVERHANG RIGHT (${rightOh}mm) 값은 0(미적용) 또는 150mm ~ ${maxOh}mm 범위로 입력해주세요.`
                    )
                };
            }
            validWidths = allModWidths;
        } else {
            validWidths = modCfg.widths || product.widths;
        }

        priceMatrix = product.modulePrices ? product.modulePrices[s.oztechModule] : null;
        if (!priceMatrix) {
            return { valid: false, error: `${product.name} (${s.oztechModule.toUpperCase()}) price table is not available.` };
        }

        // Validate OZTECH 2-Module / 3-Module UNEVEN module widths sum == Rafter System Width (Total Width - O.H L - O.H R)
        const ozModCount = getOztechModuleCount(s.oztechModule);
        if (ozModCount >= 2 && s.oztechModuleSizeMode === 'UNEVEN') {
            const { ohL, ohR, rafterWidth } = getOztechRafterSystemWidth({ ...s, widthMm: rawWidth }, true);
            const hasOh = (ohL > 0 || ohR > 0);
            const modWidths = getActiveOztechModuleWidths({ ...s, widthMm: rawWidth }, true);
            const sumModW = modWidths.reduce((acc, v) => acc + v, 0);
            const hasInvalid = modWidths.length !== ozModCount || modWidths.some(v => v <= 0);
            if (hasInvalid) {
                return {
                    valid: false,
                    error: tOrders(
                        `UNEVEN Module Size: Please enter a valid width (> 0 mm) for all ${ozModCount} modules.`,
                        `UNEVEN 모듈 사이즈: ${ozModCount}개 모듈의 너비(0mm 초과)를 모두 입력해주세요.`
                    )
                };
            }
            if (sumModW !== rafterWidth) {
                const diff = sumModW - rafterWidth;
                const diffText = diff > 0 ? `+${diff}mm` : `${diff}mm`;
                const targetEn = hasOh
                    ? `Rafter Width (${rafterWidth}mm = ${Math.round(rawWidth)} − O.H ${ohL}/${ohR})`
                    : `Total Width (${rafterWidth}mm)`;
                const targetKo = hasOh
                    ? `라프터 너비(${rafterWidth}mm = ${Math.round(rawWidth)} − O.H ${ohL}/${ohR})`
                    : `총 너비(${rafterWidth}mm)`;
                return {
                    valid: false,
                    error: tOrders(
                        `UNEVEN Module Widths (${modWidths.join(' + ')} = ${sumModW}mm) must equal ${targetEn}. Diff: ${diffText}`,
                        `UNEVEN 각 모듈 너비의 합(${modWidths.join(' + ')} = ${sumModW}mm)이 ${targetKo}와 일치해야 합니다. (차이: ${diffText})`
                    )
                };
            }
        }
    }

    const validProjs = product.projections || [];
    const matchedWidth = validWidths.find(w => w >= rawWidth);
    const matchedProj = validProjs.find(p => p >= rawProj);

    if (!matchedWidth) {
        if (s.category === 'OZTECH' && !s.oztechOverhang) {
            const modCfg = (product.moduleConfig && product.moduleConfig[s.oztechModule])
                ? product.moduleConfig[s.oztechModule]
                : db.oztechModules[s.oztechModule];
            const ohWidths = modCfg?.overhangWidths || [];
            if (ohWidths.some(w => w >= rawWidth)) {
                return {
                    valid: false,
                    error: tOrders(
                        `Width ${rawWidth}mm exceeds standard max (${Math.max(...validWidths)}mm). Check [OVERHANG] next to Width if overhang applies.`,
                        `Width ${rawWidth}mm는 기본 최대폭(${Math.max(...validWidths)}mm)을 초과합니다. 오버행 적용 시 Width 옆 [OVERHANG]을 체크해주세요.`
                    )
                };
            }
        }
        return { valid: false, error: `Width ${rawWidth}mm exceeds maximum ${Math.max(...validWidths)}mm for ${product.name}.` };
    }
    if (!matchedProj) {
        return { valid: false, error: `Projection/Drop ${rawProj}mm exceeds maximum ${Math.max(...validProjs)}mm for ${product.name}.` };
    }

    let bladeInfo = null;
    if (s.category === 'LOUVRE' && product.bladeRanges) {
        const spanRes = getLouvreBladeSpanResolution(product, rawProj);
        bladeInfo = spanRes ? spanRes.exact : null;
        if (!bladeInfo) {
            return {
                valid: false,
                error: tOrders(
                    `Projection ${rawProj}mm is outside buildable ${product.name} blade span ranges.`,
                    `입력한 돌출(${rawProj}mm)은 ${product.name} 블레이드 제작 가능 구간을 벗어났습니다. 아래 버튼으로 이전 구간 최대 또는 다음 구간 최소 돌출을 선택하세요.`
                ),
                louvreSpanSuggestions: spanRes
            };
        }
    }

    const autoBasePrice = priceMatrix && priceMatrix[matchedProj] ? (priceMatrix[matchedProj][matchedWidth] || 0) : 0;
    if (!autoBasePrice || autoBasePrice <= 0) {
        return { valid: false, error: `Size ${matchedWidth} × ${matchedProj}mm is not available (N/A) for ${product.name}.` };
    }
    const hasManualBase = s.manualBasePrice !== null && s.manualBasePrice !== undefined && s.manualBasePrice !== ''
        && Number.isFinite(Number(s.manualBasePrice)) && Number(s.manualBasePrice) >= 0;
    const basePrice = hasManualBase ? Math.round(Number(s.manualBasePrice) * 100) / 100 : autoBasePrice;
    const isManualBasePrice = hasManualBase && Math.abs(basePrice - autoBasePrice) > 0.005;

    const widthIndex = validWidths.indexOf(matchedWidth);
    const sqm = (rawWidth / 1000) * (rawProj / 1000);

    // Base System Discount (Customer % + optional OZTECH -7% On-Site Assembly)
    const onSiteDisc = (s.category === 'OZTECH' && s.oztechOnSiteAssembly) ? 7 : 0;
    const totalDiscountRate = Math.min(100, Math.max(0, (parseFloat(manualDiscRate) || 0) + onSiteDisc));
    const discountAmount = Math.round((basePrice * (totalDiscountRate / 100)) * 100) / 100;

    // 1. Fabric Surcharge
    let fabricCost = 0;
    let fabricLabel = 'No Fabric';
    const cleanFabCode = String(s.fabricCode || '').trim();
    const isSkinOnlyCat = s.category === 'SKIN ONLY';
    const isOztechSkin = isSkinOnlyCat && (String(product.skinType || '').toLowerCase() === 'oztech' || prodKey === 'skin_oztech');
    if (s.category === 'LOUVRE') {
        fabricLabel = 'Aluminium Louvre Blades (Included)';
    } else if (isKit) {
        fabricLabel = 'No Fabric (KIT Only)';
    } else if (s.category === 'OZTECH' || isOztechSkin) {
        const fab = db.oztechFabrics[s.fabricKey] || db.oztechFabrics.oz_solscape;
        fabricCost = Math.round(sqm * fab.rate * 100) / 100;
        fabricLabel = `${fab.name}${cleanFabCode ? ` [${cleanFabCode}]` : ''} ($${fab.rate}/m² × ${sqm.toFixed(2)}m²)`;
    } else {
        const fab = db.fabrics[s.fabricKey] || db.fabrics.solscape;
        fabricCost = Math.round(sqm * fab.rate * 100) / 100;
        fabricLabel = `${fab.name}${cleanFabCode ? ` [${cleanFabCode}]` : ''} ($${fab.rate}/m² × ${sqm.toFixed(2)}m²)`;
    }

    // 2. OZTECH / LOUVRE Post Exclusion & Gutter Cover
    let postDeduction = 0;
    let gutterCoverCost = 0;
    if (s.category === 'OZTECH') {
        if (s.oztechNoPosts && s.oztechNoPostQty > 0) postDeduction = s.oztechNoPostQty * 80;
        if (s.oztechGutterCover) gutterCoverCost = Math.round((rawWidth / 1000) * 45 * 100) / 100;
    } else if (s.category === 'LOUVRE') {
        if (s.louvreNoPosts && s.louvreNoPostQty > 0) postDeduction = s.louvreNoPostQty * 80;
    }

    // 3. Motor Cost
    const activeMotors = getActiveMotorsForCalc(product);
    let motorCost = 0;
    const opLabelMap = {
        spring: 'Spring',
        manual: 'Manual Gear',
        tape: 'Tape',
        cord: 'Cord',
        rope_pulley: 'Rope & Pulley'
    };
    let motorLabel = isSkinOnlyCat ? 'Skin Only' : (opLabelMap[s.operation] || 'Manual Gear');
    if (!isSkinOnlyCat && s.operation === 'motorised') {
        const mObj = activeMotors[s.motorKey];
        if (mObj && Array.isArray(mObj.prices)) {
            motorCost = mObj.prices[widthIndex] ?? mObj.prices[0] ?? 0;
        }
        motorLabel = `Motorised (${mObj ? mObj.name : s.motorKey})`;
    }

    // 4. Sensors & Remotes Cost
    let sensorCost = 0;
    const selectedSensors = [];
    if (!isSkinOnlyCat && s.operation === 'motorised') {
        const availSensors = getActiveSensorsForCalc(product, s.motorKey);
        availSensors.forEach(sr => {
            if (s.selectedSensors[sr.id]) {
                sensorCost += sr.price;
                selectedSensors.push(`${sr.name} ($${sr.price})`);
            }
        });
        if (s.category === 'LOUVRE' && s.louvreModel === 'louvre_flex' && s.motorKey === 'becker' && s.louvreDimmer) {
            const lfDimPrice = Number(product?.dimmerByMotor?.becker?.price ?? 350);
            const lfDimLabel = product?.dimmerByMotor?.becker?.name || 'Becker Dimmer';
            sensorCost += lfDimPrice;
            selectedSensors.push(`${lfDimLabel} ($${lfDimPrice})`);
        }
    }

    // 5. Powder Coat Cost
    let pcCost = 0;
    let pcLabel = isSkinOnlyCat ? 'Skin Only' : 'Standard (Included)';
    if (isSkinOnlyCat) {
        pcCost = 0;
        pcLabel = 'Skin Only';
    } else if (s.category === 'OZTECH') {
        let fullPcCost = 0;
        if (s.oztechPcType === 'full') {
            const pcW = db.oztechFullPowderCoat.widths.find(w => w >= matchedWidth) || 15000;
            const pcP = db.oztechFullPowderCoat.projections.find(p => p >= matchedProj) || 10000;
            fullPcCost = (db.oztechFullPowderCoat.prices[pcP] && db.oztechFullPowderCoat.prices[pcP][pcW]) || 0;
        }
        const ozDuratecRate = Number(db.oztechFullPowderCoat?.duratecRate ?? 0.128);
        const ozDuratecPctLabel = Number((ozDuratecRate * 100).toFixed(2));
        const duratecCost = s.oztechPcGrade === 'duratec' ? Math.round(basePrice * ozDuratecRate) : 0;
        const pCode = String(s.pcOtherCode || '').trim();
        pcCost = fullPcCost + duratecCost;
        pcLabel = `${s.oztechPcType === 'full' ? 'Full PC' : 'Frame Only'} / ${s.oztechPcGrade === 'duratec' ? `Duratec (+${ozDuratecPctLabel}%)` : 'Duralloy'}${pCode ? ` (${pCode})` : ''}`;
    } else if (s.category === 'LOUVRE') {
        const pCode = String(s.pcOtherCode || '').trim();
        if (s.louvrePcGrade === 'duratec') {
            const lvRate = Number(product.powderCoatRule?.duratecRate ?? 0.0128);
            const lvPctLabel = Number((lvRate * 100).toFixed(2));
            pcCost = Math.round(basePrice * lvRate);
            pcLabel = `Duratec (+${lvPctLabel}%)${pCode ? ` (${pCode})` : ''}`;
        } else {
            pcLabel = `Duralloy (Included)${pCode ? ` (${pCode})` : ''}`;
        }
    } else {
        const pcOpt = db.powderCoatOptions[s.pcColour];
        if (s.pcColour === 'other_durolly') {
            const pType = s.pcOtherType || 'Duralloy';
            const pCode = String(s.pcOtherCode || '').trim();
            pcLabel = `OTHERS - ${pType}${pCode ? ` (${pCode})` : ''}`;
        } else {
            pcLabel = pcOpt ? pcOpt.label : 'White';
        }
        if (pcOpt && pcOpt.tier && product.powderCoat && product.powderCoat[pcOpt.tier]) {
            const tierPrices = product.powderCoat[pcOpt.tier].prices;
            pcCost = tierPrices[widthIndex] ?? tierPrices[tierPrices.length - 1] ?? 0;
        }
    }

    // 6. LED Lighting Cost
    let ledCost = 0;
    let ledLabel = 'No LED';
    let ledBreakdown = [];
    let faaExtraLightBox = false;
    if (s.category === 'FAA') {
        sanitizeFaaLedState(s);
    }
    if (s.category === 'FAA' && s.faaLed !== 'none') {
        const resolveSingleFaaLed = (ledKey) => {
            const ledDef = db.ledLighting[ledKey];
            const effectiveLedMotorKey = (s.operation === 'motorised' && ledDef && ledDef.rows && ledDef.rows[s.motorKey])
                ? s.motorKey
                : (ledDef && ledDef.rows ? (ledDef.rows.alpha ? 'alpha' : Object.keys(ledDef.rows)[0]) : null);
            if (ledDef && matchedProj <= ledDef.maxProjection && effectiveLedMotorKey && ledDef.rows[effectiveLedMotorKey]) {
                const rowPrices = ledDef.rows[effectiveLedMotorKey].prices || [];
                const p = rowPrices[widthIndex] ?? rowPrices.filter(v => v > 0).slice(-1)[0] ?? 0;
                if (p > 0) {
                    return { ok: true, price: p, name: ledDef.name, reason: '' };
                }
                return { ok: false, price: 0, name: ledDef.name, reason: 'N/A for width' };
            }
            return { ok: false, price: 0, name: ledDef ? ledDef.name : 'LED', reason: 'N/A' };
        };

        const brandSuffix = s.operation === 'motorised' ? s.motorKey.toUpperCase() : 'MANUAL';
        if (s.faaLed === 'arm_maxi_led') {
            const cap = getFaaDualLedCapability(s);
            const armRes = resolveSingleFaaLed('arm_led');
            const maxiRes = resolveSingleFaaLed('maxi_led');
            faaExtraLightBox = Boolean(cap.requiresExtraLightBox);
            ledCost = (armRes.ok ? armRes.price : 0) + (maxiRes.ok ? maxiRes.price : 0);
            ledBreakdown = [
                { name: armRes.name, price: armRes.price, ok: armRes.ok, reason: armRes.reason },
                { name: maxiRes.name, price: maxiRes.price, ok: maxiRes.ok, reason: maxiRes.reason }
            ];
            const armPart = armRes.ok ? armRes.name : `${armRes.name} (${armRes.reason})`;
            const maxiPart = maxiRes.ok ? maxiRes.name : `${maxiRes.name} (${maxiRes.reason})`;
            const lbSuffix = faaExtraLightBox ? ' · + Extra Light Box' : '';
            ledLabel = `${armPart} + ${maxiPart} (${brandSuffix}${lbSuffix})`;
        } else {
            const singleRes = resolveSingleFaaLed(s.faaLed);
            if (singleRes.ok) {
                ledCost = singleRes.price;
                ledLabel = `${singleRes.name} (${brandSuffix})`;
            } else {
                ledLabel = `${singleRes.name} (${singleRes.reason})`;
            }
        }
    } else if (s.category === 'OZTECH') {
        const ozLedW = db.oztechLedLighting.widths.find(w => w >= matchedWidth) || 13000;
        const ozLedP = db.oztechLedLighting.projections.find(p => p >= matchedProj) || 10000;
        const parts = [];
        if (s.oztechMainLed !== 'none' && db.oztechLedLighting[s.oztechMainLed]) {
            const mainObj = db.oztechLedLighting[s.oztechMainLed];
            const mp = (mainObj.prices[ozLedP] && mainObj.prices[ozLedP][ozLedW]) || 0;
            ledCost += mp;
            parts.push(mainObj.shortName);
            if (s.oztechDimmer && s.motorKey === 'becker') {
                ledCost += mainObj.dimmerPrice;
                parts.push('Dimmer');
            }
        }
        if (s.oztechGutterLed) {
            const gObj = db.oztechLedLighting.gutter_led;
            if (!gObj.excludedGroups.includes(product.group) && !gObj.excludedSubTypes.includes(product.subType)) {
                const gp = gObj.pricesByWidth[ozLedW] || 0;
                ledCost += gp;
                parts.push('Gutter LED');
                if (s.oztechMainLed === 'none' && s.oztechDimmer && s.motorKey === 'becker') {
                    ledCost += (db.oztechLedLighting.uniled?.dimmerPrice || 350);
                    parts.push('Dimmer');
                }
            }
        }
        if (parts.length > 0) ledLabel = parts.join(' + ');
    } else if (s.category === 'LOUVRE' && s.louvreLed === 'gutter_led' && product.ledPrices) {
        const lw = (product.ledWidths || product.widths).find(w => w >= matchedWidth);
        const lp = (product.ledProjections || product.projections).find(p => p >= matchedProj);
        if (lw && lp && product.ledPrices[lp] && product.ledPrices[lp][lw]) {
            ledCost = product.ledPrices[lp][lw];
            ledLabel = (s.louvreModel === 'grand_louvre' && s.louvreDimmer)
                ? 'Gutter LED + Dimmer (Included)'
                : 'Gutter LED';
        }
    }

    // 7. Fabric Tray (Family - Complete)
    let trayCost = 0;
    if (s.category === 'FAA' && product.fabricTray && s.fabricTray === 'yes') {
        trayCost = product.fabricTray[widthIndex] || 0;
    }

    // 8. Additional Brackets & Extras (Multi-Select + Qty)
    let bracketCost = 0;
    const selectedBracketsList = [];
    const activeBrackets = getActiveBracketsForCalc(product);
    activeBrackets.forEach(b => {
        const bQty = parseInt(s.selectedBrackets[b.id], 10) || 0;
        if (bQty > 0) {
            const sub = b.price * bQty;
            bracketCost += sub;
            selectedBracketsList.push({
                id: b.id,
                name: b.name,
                unitPrice: b.price,
                qty: bQty,
                subtotal: sub
            });
        }
    });

    const netBasePrice = Math.round((basePrice - discountAmount) * 100) / 100;
    const unitNetExGst = Math.round((netBasePrice + fabricCost - postDeduction + gutterCoverCost + motorCost + sensorCost + pcCost + ledCost + trayCost + bracketCost) * 100) / 100;

    return {
        valid: true,
        product,
        prodKey,
        mappedCode: getMappedDiscountProductCode(),
        rawWidth,
        rawProj,
        matchedWidth,
        matchedProj,
        sqm,
        bladeInfo,
        basePrice,
        autoBasePrice,
        isManualBasePrice,
        totalDiscountRate,
        discountAmount,
        netBasePrice,
        fabricCost,
        fabricLabel,
        postDeduction,
        gutterCoverCost,
        motorCost,
        motorLabel,
        sensorCost,
        selectedSensors,
        pcCost,
        pcLabel,
        ledCost,
        ledLabel,
        ledBreakdown,
        faaExtraLightBox,
        trayCost,
        bracketCost,
        selectedBracketsList,
        unitNetExGst
    };
}

function recalculateNewOrderForm(triggerSource = '') {
    const custSelect = document.getElementById('ordCustomerSelect');
    const discInput = document.getElementById('ordDiscountPercent');
    const bannerEl = document.getElementById('ordCustomerDiscountBanner');
    const priceBoxEl = document.getElementById('ordLivePriceBox');
    const bomBoxEl = document.getElementById('ordBomPreviewBox');

    if (!custSelect || !discInput) return null;

    const cardId = (custSelect.value || '').trim();
    const typedCustName = (document.getElementById('ordCustomerSearchInput')?.value || '').trim();
    const mappedProdCode = getMappedDiscountProductCode();
    const customer = findCustomerContactForOrder(cardId, typedCustName)
        || (window.ContactsModule ? window.ContactsModule.getCustomerByCardId(cardId) : null);

    if (triggerSource === 'product') {
        calcSpecState.manualBasePrice = null;
    }

    if (triggerSource === 'customer' || triggerSource === 'product' || triggerSource === '') {
        const resolvedCardId = customer?.card_id || cardId;
        const autoDisc = (customer && customer.discounts && customer.discounts[mappedProdCode] !== undefined)
            ? (parseFloat(customer.discounts[mappedProdCode]) || 0)
            : ((resolvedCardId && window.ContactsModule)
                ? window.ContactsModule.getCustomerDiscount(resolvedCardId, mappedProdCode)
                : 0);
        discInput.value = autoDisc;
    }

    if (bannerEl) {
        const discObj = (customer && customer.discounts) ? customer.discounts : {};
        const badges = DISCOUNT_PRODUCTS.map(p => {
            const val = Number(discObj[p] || 0);
            const isSelected = p === mappedProdCode;
            return `<span style="display:inline-block; padding:3px 9px; border-radius:4px; font-size:11.5px; font-weight:${isSelected ? '800' : '600'}; background:${isSelected ? '#1d4ed8' : (val > 0 ? '#eff6ff' : '#f8fafc')}; color:${isSelected ? '#fff' : (val > 0 ? '#1e40af' : '#475569')}; border:1px solid ${isSelected ? '#1d4ed8' : '#cbd5e1'};">
                ${p}: ${val}%
            </span>`;
        }).join('');

        if (customer) {
            bannerEl.innerHTML = `
                <div style="font-size:12px; color:#334155; margin-bottom:8px; line-height:1.45;">
                    <strong style="color:#0f172a;">${escapeOrdersHtml(customer.name)}</strong> (${escapeOrdersHtml(customer.card_id)}) · Type: <strong style="color:#0f172a;">${escapeOrdersHtml(customer.address_type || 'Office')}</strong> · Balance: <strong style="color:#0f172a;">$${Number(customer.ar_balance || 0).toFixed(2)}</strong> · Credit Limit: <strong style="color:#0f172a;">$${Number(customer.credit_limit || 0).toFixed(2)}</strong>
                </div>
                <div style="display:flex; align-items:flex-start; gap:8px; flex-wrap:wrap;">
                    <strong style="font-size:12px; color:#0f172a; padding-top:3px;">${tOrders('Registered Product Discounts:', '등록 품목별 할인율:')}</strong>
                    <div style="display:flex; flex-wrap:wrap; gap:5px; flex:1; min-width:180px;">${badges}</div>
                </div>
            `;
        } else if (editingOrderId && editingOrderData && (typedCustName || editingOrderData.customer_name)) {
            const fallbackName = typedCustName || editingOrderData.customer_name;
            const fallbackId = cardId || editingOrderData.customer_card_id || '';
            bannerEl.innerHTML = `
                <div style="font-size:12px; color:#334155; margin-bottom:8px; line-height:1.45;">
                    <strong style="color:#0f172a;">${escapeOrdersHtml(fallbackName)}</strong>${fallbackId ? ` (${escapeOrdersHtml(fallbackId)})` : ''} · Type: <strong style="color:#0f172a;">${escapeOrdersHtml(editingOrderData.address_type || 'Office')}</strong>
                </div>
                <div style="display:flex; align-items:flex-start; gap:8px; flex-wrap:wrap;">
                    <strong style="font-size:12px; color:#0f172a; padding-top:3px;">${tOrders('Registered Product Discounts:', '등록 품목별 할인율:')}</strong>
                    <div style="display:flex; flex-wrap:wrap; gap:5px; flex:1; min-width:180px;">${badges}</div>
                </div>
            `;
        } else {
            bannerEl.innerHTML = `
                <div style="color:#475569; margin-bottom:6px; font-size:12px;">${tOrders('Please select a Customer above (type Customer name or click Find).', '상단 Customer 입력란에 업체명을 검색하거나 [Find] 버튼을 눌러 고객을 선택하세요.')}</div>
                <div style="display:flex; align-items:flex-start; gap:8px; flex-wrap:wrap;">
                    <strong style="font-size:12px; color:#0f172a; padding-top:3px;">${tOrders('Registered Product Discounts:', '등록 품목별 할인율:')}</strong>
                    <div style="display:flex; flex-wrap:wrap; gap:5px; flex:1; min-width:180px;">${badges}</div>
                </div>
            `;
        }
    }

    const domWidthEl = document.getElementById('ordWidthMm');
    if (domWidthEl) {
        const rawWStr = String(domWidthEl.value || '').trim();
        if (rawWStr === '') {
            calcSpecState.widthMm = '';
        } else {
            const parsedW = parseInt(rawWStr, 10);
            calcSpecState.widthMm = (!isNaN(parsedW) && parsedW > 0) ? parsedW : '';
        }
    }
    const domDropEl = document.getElementById('ordDropMm');
    if (domDropEl) {
        const rawDStr = String(domDropEl.value || '').trim();
        if (rawDStr === '') {
            calcSpecState.dropMm = '';
        } else {
            const parsedD = parseInt(rawDStr, 10);
            calcSpecState.dropMm = (!isNaN(parsedD) && parsedD > 0) ? parsedD : '';
        }
    }
    const domQtyEl = document.getElementById('ordQty');
    if (domQtyEl && String(domQtyEl.value).trim() !== '') {
        const parsedQ = parseInt(domQtyEl.value, 10);
        if (!isNaN(parsedQ) && parsedQ > 0) calcSpecState.qty = parsedQ;
    }
    const domLouvreNoPostsChk = document.getElementById('calcLouvreNoPostsChk');
    if (domLouvreNoPostsChk) {
        calcSpecState.louvreNoPosts = domLouvreNoPostsChk.checked;
    }
    const domLouvreNoPostQty = document.getElementById('calcLouvreNoPostQty');
    if (domLouvreNoPostQty && String(domLouvreNoPostQty.value).trim() !== '') {
        const parsedExcl = parseInt(domLouvreNoPostQty.value, 10);
        if (!isNaN(parsedExcl) && parsedExcl >= 0) calcSpecState.louvreNoPostQty = parsedExcl;
    }

    const manualDisc = Math.min(100, Math.max(0, parseFloat(discInput.value) || 0));
    const qty = Math.max(1, parseInt(calcSpecState.qty, 10) || 1);
    updateOztechModuleSizeLiveUi();
    const res = computeSystemCalculatorPricing(manualDisc);

    // Keep LouvreFlex STEP 3. MODULE pills live-synced as user types Width (mm)
    if (calcSpecState.category === 'LOUVRE' && calcSpecState.louvreModel === 'louvre_flex') {
        const activeLvMod = getLouvreFlexModuleByWidth(calcSpecState.widthMm);
        document.querySelectorAll('.calc-louvre-mod-btn').forEach(b => {
            b.classList.toggle('active', b.dataset.lvmod === activeLvMod.key);
        });
    }

    // Update inline Louvre blade span helper bar under STEP 4 Projection (mm)
    const louvreHelperEl = document.getElementById('louvreBladeHelperBar');
    if (louvreHelperEl) {
        const dbNow = getCalcDb();
        const curProd = dbNow?.products?.[getCurrentCalcProductKey()];
        const curRawProj = (calcSpecState.dropMm !== '' && Number(calcSpecState.dropMm) > 0) ? parseFloat(calcSpecState.dropMm) : 0;
        const spanInfo = (calcSpecState.category === 'LOUVRE' && curProd?.bladeRanges && curRawProj > 0)
            ? getLouvreBladeSpanResolution(curProd, curRawProj)
            : null;
        if (spanInfo && spanInfo.exact) {
            let lfExtraBarHtml = '';
            if (calcSpecState.louvreModel === 'louvre_flex' && window.ERPWorkDirection && typeof window.ERPWorkDirection.computeLouvreFlexSpec === 'function') {
                const lfPreview = window.ERPWorkDirection.computeLouvreFlexSpec({
                    widthMm: Math.max(100, parseFloat(calcSpecState.widthMm) || 3500),
                    projMm: curRawProj,
                    frontHeightMm: parseInt(calcSpecState.louvreHeightMm, 10) || 2400,
                    excludedPostQty: calcSpecState.louvreNoPosts ? (parseInt(calcSpecState.louvreNoPostQty, 10) || 0) : 0,
                    hasGutterLed: calcSpecState.louvreLed === 'gutter_led',
                    hasDimmer: Boolean(calcSpecState.louvreDimmer),
                    pcApplied: 'YES'
                });
                const isMotorWarn = String(lfPreview.motorSize || '').toUpperCase().includes('NOT SUPPORTED');
                lfExtraBarHtml = `
                    <span style="opacity:0.45;">|</span>
                    <span>Module: <strong>${escapeOrdersHtml(lfPreview.moduleName)}</strong></span>
                    <span style="opacity:0.45;">|</span>
                    <span>Posts: <strong>${lfPreview.frontPostQty} EA</strong>${lfPreview.postQtyReduce > 0 ? ` (-${lfPreview.postQtyReduce})` : ''}</span>
                    <span style="opacity:0.45;">|</span>
                    <span>Stopper: <strong>F ${lfPreview.frontStopper} / B ${lfPreview.backStopper}mm</strong></span>
                    <span style="opacity:0.45;">|</span>
                    <span>Folded: <strong>${lfPreview.foldedDimension}mm</strong></span>
                    <span style="opacity:0.45;">|</span>
                    <span style="${isMotorWarn ? 'color:#dc2626; font-weight:900;' : ''}">Motor: <strong>${escapeOrdersHtml(lfPreview.motorSize)}</strong> (${lfPreview.bladeWeightKg}kg)</span>
                `;
            } else if (calcSpecState.louvreModel === 'grand_louvre' && window.ERPWorkDirection && typeof window.ERPWorkDirection.computeGrandLouvreSpec === 'function') {
                const glPreview = window.ERPWorkDirection.computeGrandLouvreSpec({
                    widthMm: Math.max(100, parseFloat(calcSpecState.widthMm) || 3000),
                    projMm: curRawProj,
                    frontHeightMm: parseInt(calcSpecState.louvreHeightMm, 10) || 2400,
                    excludedPostQty: calcSpecState.louvreNoPosts ? (parseInt(calcSpecState.louvreNoPostQty, 10) || 0) : 0,
                    hasGutterLed: calcSpecState.louvreLed === 'gutter_led',
                    hasDimmer: Boolean(calcSpecState.louvreDimmer),
                    pcApplied: 'YES'
                });
                lfExtraBarHtml = `
                    <span style="opacity:0.45;">|</span>
                    <span>Bracket Gap: <strong>F ${glPreview.frontBracketGap} / B ${glPreview.backBracketGap}mm</strong></span>
                    <span style="opacity:0.45;">|</span>
                    <span>Posts: <strong>${glPreview.frontPostQty} EA</strong>${glPreview.postQtyReduce > 0 ? ` (-${glPreview.postQtyReduce})` : ''}</span>
                    <span style="opacity:0.45;">|</span>
                    <span>Actuator: <strong>${escapeOrdersHtml(String(glPreview.motorSize))}N</strong></span>
                `;
            }
            louvreHelperEl.innerHTML = `
                <div style="margin-top:-6px; padding:6px 11px; background:#eff6ff; border:1px solid #bfdbfe; border-radius:6px; font-size:12px; font-weight:700; color:#1e40af; display:inline-flex; flex-wrap:wrap; align-items:center; gap:6px;">
                    <span>✓ ${tOrders(`Buildable Blade Span: ${spanInfo.exact.blades} Blades (${spanInfo.exact.min} ~ ${spanInfo.exact.max} mm)`, `제작 가능 블레이드 구간: ${spanInfo.exact.blades} Blades (${spanInfo.exact.min} ~ ${spanInfo.exact.max} mm)`)}</span>
                    ${lfExtraBarHtml}
                </div>
            `;
        } else if (spanInfo && (spanInfo.prev || spanInfo.next)) {
            louvreHelperEl.innerHTML = `
                <div style="margin-top:-4px; padding:10px 12px; background:#fffbeb; border:1px solid #fcd34d; border-radius:8px;">
                    <div style="font-size:12px; font-weight:700; color:#b45309;">
                        ⚠️ ${tOrders(
                            `Projection ${curRawProj}mm cannot be built directly. Select an adjacent buildable projection:`,
                            `Projection ${curRawProj}mm는 구현 불가 구간입니다. 인접 구간의 돌출 치수를 선택하세요:`
                        )}
                    </div>
                    ${buildLouvreProjectionSuggestionButtonsHtml(spanInfo)}
                </div>
            `;
            bindLouvreProjectionSuggestionButtons(louvreHelperEl);
        } else {
            louvreHelperEl.innerHTML = '';
        }
    }

    if (!res.valid) {
        if (priceBoxEl) {
            if (res.missingDimensions) {
                priceBoxEl.innerHTML = `
                    <div style="padding:14px; background:#fffbeb; border:1px solid #fcd34d; border-radius:6px; color:#92400e; font-weight:700; font-size:13px; line-height:1.45;">
                        <div>📏 ${escapeOrdersHtml(res.error)}</div>
                    </div>
                `;
            } else {
                const louvreBtnsHtml = res.louvreSpanSuggestions
                    ? buildLouvreProjectionSuggestionButtonsHtml(res.louvreSpanSuggestions)
                    : '';
                priceBoxEl.innerHTML = `
                    <div style="padding:14px; background:#fef2f2; border:1px solid #fecaca; border-radius:6px; color:#b91c1c; font-weight:700; font-size:13px;">
                        <div>⚠️ ${escapeOrdersHtml(res.error)}</div>
                        ${louvreBtnsHtml}
                    </div>
                `;
                if (res.louvreSpanSuggestions) {
                    bindLouvreProjectionSuggestionButtons(priceBoxEl);
                }
            }
        }
        return null;
    }

    const netSubtotal = Math.round(res.unitNetExGst * qty * 100) / 100;
    const gstAmount = Math.round(netSubtotal * 0.10 * 100) / 100;
    const totalAmount = Math.round((netSubtotal + gstAmount) * 100) / 100;
    const fmt = (n) => Number(n || 0).toLocaleString('en-AU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

    // Compute OZTECH / OZTECH SKIN Height (Dual: Front/Back | Single: IZI SLOPE, HARBOUR, HARBOUR+ | None: IZI) or LOUVRE Height
    const isOzSkinDualHeight = calcSpecState.category === 'SKIN ONLY' && (calcSpecState.skinModel === 'skin_oztech' || String(res.product?.skinType || '').toLowerCase() === 'oztech');
    const isOztechSingleHeight = calcSpecState.category === 'OZTECH' && ['IZI SLOPE', 'HARBOUR', 'HARBOUR+'].includes(calcSpecState.oztechGroup);
    const isOztechDualHeight = isOzSkinDualHeight || (calcSpecState.category === 'OZTECH' && !['IZI', 'IZI SLOPE', 'HARBOUR', 'HARBOUR+'].includes(calcSpecState.oztechGroup));
    let frontHeightMm = null;
    let backHeightMm = null;
    let singleHeightMm = null;
    let heightSummary = '';
    if (isOztechDualHeight) {
        const fh = parseInt(calcSpecState.oztechFrontHeightMm, 10) || 0;
        const bh = parseInt(calcSpecState.oztechBackHeightMm, 10) || 0;
        frontHeightMm = fh > 0 ? fh : null;
        backHeightMm = bh > 0 ? bh : null;
        if (frontHeightMm || backHeightMm) {
            heightSummary = `Front H: ${frontHeightMm ? frontHeightMm + 'mm' : '-'} / Back H: ${backHeightMm ? backHeightMm + 'mm' : '-'}`;
        }
    } else if (isOztechSingleHeight) {
        const oh = parseInt(calcSpecState.oztechHeightMm, 10) || 0;
        singleHeightMm = oh > 0 ? oh : null;
        if (singleHeightMm) {
            heightSummary = `Height: ${singleHeightMm}mm`;
        }
    } else if (calcSpecState.category === 'LOUVRE') {
        const lh = parseInt(calcSpecState.louvreHeightMm, 10) || 0;
        singleHeightMm = lh > 0 ? lh : null;
        if (singleHeightMm) {
            heightSummary = `Height: ${singleHeightMm}mm`;
        }
    }

    // Compute FAA Arm Length (Projection - 100 mm) / Window Awnings Arm, Shape, Top Type, J-Bar & Valance
    let armLengthMm = null;
    let armLengthSummary = '';
    let valanceEnabled = false;
    let valanceTypeVal = 'No Valance';
    let valanceLengthVal = '';
    let valanceSummary = '';
    let waShapeVal = '';
    let waTopTypeVal = '';
    let waJBarVal = '';
    let waOptionsVal = '';
    let waSpecSummary = '';
    let skinLightingVal = '';
    let skinBackFlapVal = '';
    let skinGeniusTypeVal = '';
    let skinOptionsVal = '';
    let skinSpecSummary = '';
    if (calcSpecState.category === 'FAA') {
        armLengthMm = Math.max(0, Number(res.matchedProj) - 100);
        armLengthSummary = `Arm Length: ${armLengthMm}mm`;
        if (calcSpecState.supplyType !== 'kit' && calcSpecState.faaValance) {
            valanceEnabled = true;
            valanceTypeVal = ['Straight', 'Scallop'].includes(calcSpecState.faaValanceType) ? calcSpecState.faaValanceType : 'Straight';
            valanceLengthVal = String(calcSpecState.faaValanceLength || '180').trim() || '180';
            valanceSummary = `Valance: ${valanceTypeVal} (${valanceLengthVal}mm)`;
        }
    } else if (calcSpecState.category === 'WINDOW AWNINGS') {
        const isWaVer = isWindowVerandahModel(calcSpecState.windowAwningModel, res.product);
        if (!isWaVer) {
            const parsedArm = Math.max(0, parseInt(calcSpecState.waArmMm, 10) || 0);
            if (parsedArm > 0) {
                armLengthMm = parsedArm;
                armLengthSummary = `Arm: ${parsedArm}mm`;
            }
        } else {
            waShapeVal = String(calcSpecState.waShape || 'TYPE A').trim();
            waTopTypeVal = String(calcSpecState.waTopType || '').trim();
            waJBarVal = String(calcSpecState.waJBar || 'NONE').trim();
            const parts = [];
            if (waShapeVal) parts.push(`Shape: ${waShapeVal}`);
            if (waTopTypeVal) parts.push(`Top: ${waTopTypeVal}`);
            if (waJBarVal && waJBarVal !== 'NONE') parts.push(`J-Bar: ${waJBarVal}`);
            waSpecSummary = parts.join(' · ');
        }
        if (calcSpecState.waValance && calcSpecState.waValance !== 'NONE') {
            valanceEnabled = true;
            valanceTypeVal = calcSpecState.waValance;
            valanceLengthVal = String(calcSpecState.waValanceLength || '180').trim() || '180';
            valanceSummary = `Valance: ${valanceTypeVal} (${valanceLengthVal}mm)`;
        }
        waOptionsVal = String(calcSpecState.waOptionsText || '').trim();
    } else if (calcSpecState.category === 'SKIN ONLY') {
        const skType = String(res.product?.skinType || '').toLowerCase()
            || (calcSpecState.skinModel.includes('oztech') ? 'oztech'
                : (calcSpecState.skinModel.includes('faa') ? 'faa'
                    : (calcSpecState.skinModel.includes('genius') ? 'genius' : 'wa')));
        const skParts = [];
        if (skType === 'oztech') {
            skinLightingVal = String(calcSpecState.skinLighting || 'No').trim() || 'No';
            skinBackFlapVal = String(calcSpecState.skinBackFlap || 'No').trim() || 'No';
            skParts.push(`Lighting: ${skinLightingVal}`);
            skParts.push(`Back Flap: ${skinBackFlapVal}`);
        } else if (skType === 'genius') {
            skinGeniusTypeVal = String(calcSpecState.skinGeniusType || 'PIVOT').trim() || 'PIVOT';
            skParts.push(`Type: ${skinGeniusTypeVal}`);
        } else if (calcSpecState.skinValance && calcSpecState.skinValance !== 'NONE') {
            valanceEnabled = true;
            valanceTypeVal = calcSpecState.skinValance;
            valanceLengthVal = String(calcSpecState.skinValanceLength || '180').trim() || '180';
            valanceSummary = `Valance: ${valanceTypeVal} (${valanceLengthVal}mm)`;
        }
        skinSpecSummary = skParts.join(' · ');
        skinOptionsVal = String(calcSpecState.skinOptionsText || '').trim();
    }

    // Compute OZTECH Overhang (LEFT / RIGHT mm) & Module Size (EVEN / UNEVEN)
    let overhangLeftMm = 0;
    let overhangRightMm = 0;
    let overhangSummary = '';
    let ozModSizeMode = 'EVEN';
    let ozModWidths = [];
    let ozModWidthsSummary = '';
    if (calcSpecState.category === 'OZTECH') {
        if (calcSpecState.oztechOverhang) {
            overhangLeftMm = Math.max(0, parseInt(calcSpecState.oztechOverhangLeftMm, 10) || 0);
            overhangRightMm = Math.max(0, parseInt(calcSpecState.oztechOverhangRightMm, 10) || 0);
            if (overhangLeftMm > 0 || overhangRightMm > 0) {
                overhangSummary = `Overhang: L ${overhangLeftMm}mm / R ${overhangRightMm}mm`;
            }
        }
        const ozCnt = getOztechModuleCount(calcSpecState.oztechModule);
        if (ozCnt >= 2) {
            ozModSizeMode = calcSpecState.oztechModuleSizeMode === 'UNEVEN' ? 'UNEVEN' : 'EVEN';
            ozModWidths = getActiveOztechModuleWidths(calcSpecState, true);
            ozModWidthsSummary = `${ozModSizeMode} (${ozModWidths.join(' + ')} mm)`;
        }
    }

    if (priceBoxEl) {
        const bracketSummaryText = res.selectedBracketsList.length > 0
            ? res.selectedBracketsList.map(b => `${b.name} ×${b.qty}`).join(', ')
            : 'None';

        const liveArmLengthLineHtml = (armLengthMm !== null)
            ? `<div style="display:flex; justify-content:space-between; margin-bottom:4px; font-size:12.5px; color:#0369a1;">
                   <span>${calcSpecState.category === 'FAA' ? 'Arm Length (Proj - 100mm):' : 'Arm Length:'}</span>
                   <strong>${armLengthMm} mm</strong>
               </div>`
            : '';

        const liveWaVerandahLineHtml = (calcSpecState.category === 'WINDOW AWNINGS' && (waSpecSummary || waOptionsVal))
            ? `${waSpecSummary ? `<div style="display:flex; justify-content:space-between; margin-bottom:4px; font-size:12.5px; color:#0369a1;">
                   <span>Verandah Spec:</span>
                   <strong>${escapeOrdersHtml(waSpecSummary)}</strong>
               </div>` : ''}${waOptionsVal ? `<div style="display:flex; justify-content:space-between; margin-bottom:4px; font-size:12.5px; color:#334155;">
                   <span>Options:</span>
                   <strong>${escapeOrdersHtml(waOptionsVal)}</strong>
               </div>` : ''}`
            : '';

        const liveOverhangLineHtml = (calcSpecState.category === 'OZTECH' && calcSpecState.oztechOverhang)
            ? `<div style="display:flex; justify-content:space-between; margin-bottom:4px; font-size:12.5px; color:${(overhangLeftMm > 0 || overhangRightMm > 0) ? '#0369a1' : '#64748b'};">
                   <span>Overhang (Left / Right):</span>
                   <strong>L ${overhangLeftMm} mm / R ${overhangRightMm} mm</strong>
               </div>`
            : '';

        const liveModuleSizeLineHtml = (calcSpecState.category === 'OZTECH' && ozModWidths.length >= 2)
            ? `<div style="display:flex; justify-content:space-between; margin-bottom:4px; font-size:12.5px; color:${ozModSizeMode === 'UNEVEN' ? '#1d4ed8' : '#334155'};">
                   <span>Module Size (${ozModWidths.length} Modules):</span>
                   <strong>${escapeOrdersHtml(ozModWidthsSummary)}</strong>
               </div>`
            : '';

        const liveHeightLineHtml = isOztechDualHeight
            ? `<div style="display:flex; justify-content:space-between; margin-bottom:4px; font-size:12.5px; color:${(frontHeightMm || backHeightMm) ? '#0f172a' : '#64748b'};">
                   <span>Height (Front / Back):</span>
                   <strong>${frontHeightMm ? frontHeightMm + ' mm' : '-'} / ${backHeightMm ? backHeightMm + ' mm' : '-'}</strong>
               </div>`
            : ((isOztechSingleHeight || calcSpecState.category === 'LOUVRE')
                ? `<div style="display:flex; justify-content:space-between; margin-bottom:4px; font-size:12.5px; color:${singleHeightMm ? '#0f172a' : '#64748b'};">
                       <span>Height:</span>
                       <strong>${singleHeightMm ? singleHeightMm + ' mm' : '-'}</strong>
                   </div>`
                : '');

        const resolvedModelDisplay = calcSpecState.category === 'LOUVRE'
            ? `${res.product.name} — ${calcSpecState.louvreModel === 'louvre_flex' ? getLouvreFlexModuleByWidth(res.rawWidth).label : 'SINGLE MODULE'}`
            : `${res.product.name}${calcSpecState.category === 'FAA' ? ` (${calcSpecState.supplyType === 'kit' ? 'KIT' : 'Complete'})` : ''}`;

        const liveSkinOnlyLineHtml = (calcSpecState.category === 'SKIN ONLY' && (skinSpecSummary || skinOptionsVal))
            ? `${skinSpecSummary ? `<div style="display:flex; justify-content:space-between; margin-bottom:4px; font-size:12.5px; color:#0369a1;">
                   <span>Skin Spec:</span>
                   <strong>${escapeOrdersHtml(skinSpecSummary)}</strong>
               </div>` : ''}${skinOptionsVal ? `<div style="display:flex; justify-content:space-between; margin-bottom:4px; font-size:12.5px; color:#334155;">
                   <span>Options:</span>
                   <strong>${escapeOrdersHtml(skinOptionsVal)}</strong>
               </div>` : ''}`
            : '';

        const breakdownHtml = `
            ${liveArmLengthLineHtml}
            ${liveWaVerandahLineHtml}
            ${liveSkinOnlyLineHtml}
            ${liveOverhangLineHtml}
            ${liveModuleSizeLineHtml}
            ${liveHeightLineHtml}
            <div style="display:flex; justify-content:space-between; margin-bottom:4px; font-size:12.5px; color:#1d4ed8; font-weight:700;">
                <span>Base Discount (${isPortalOrderMode() ? `${res.totalDiscountRate}` : `${res.totalDiscountRate}% OFF`}):</span>
                <span>-$${fmt(res.discountAmount)}</span>
            </div>
            <div style="display:flex; justify-content:space-between; margin-bottom:4px; font-size:12.5px;">
                <span>Fabric (${escapeOrdersHtml(res.fabricLabel)}):${(calcSpecState.category === 'OZTECH' && !String(calcSpecState.fabricCode || '').trim()) ? ' <strong style="color:#dc2626;">[Code Required *]</strong>' : ''}</span>
                <span>+$${fmt(res.fabricCost)}</span>
            </div>
            ${valanceEnabled ? `
                <div style="display:flex; justify-content:space-between; margin-bottom:4px; font-size:12.5px; color:#0369a1;">
                    <span>Valance:</span>
                    <strong>${escapeOrdersHtml(valanceTypeVal)} (${escapeOrdersHtml(valanceLengthVal)} mm)</strong>
                </div>
            ` : ''}
            ${calcSpecState.category !== 'SKIN ONLY' ? `
                <div style="display:flex; justify-content:space-between; margin-bottom:4px; font-size:12.5px;">
                    <span>Operation (${escapeOrdersHtml(res.motorLabel)}):</span>
                    <span>+$${fmt(res.motorCost)}</span>
                </div>
                ${res.sensorCost > 0 ? `
                    <div style="display:flex; justify-content:space-between; margin-bottom:4px; font-size:12.5px;">
                        <span>Sensors &amp; Remotes (${res.selectedSensors.length}):</span>
                        <span>+$${fmt(res.sensorCost)}</span>
                    </div>
                ` : ''}
                <div style="display:flex; justify-content:space-between; margin-bottom:4px; font-size:12.5px;">
                    <span>Powder Coat (${escapeOrdersHtml(res.pcLabel)}):${(calcSpecState.category === 'OZTECH' && !String(calcSpecState.pcOtherCode || '').trim()) ? ' <strong style="color:#dc2626;">[Code Required *]</strong>' : ''}</span>
                    <span>+$${fmt(res.pcCost)}</span>
                </div>
            ` : ''}
            ${(res.ledCost > 0 || (calcSpecState.category === 'FAA' && calcSpecState.faaLed !== 'none')) ? `
                <div style="display:flex; justify-content:space-between; margin-bottom:${(Array.isArray(res.ledBreakdown) && res.ledBreakdown.length > 1) ? '2px' : '4px'}; font-size:12.5px; ${res.ledCost === 0 ? 'color:#b45309;' : ''}">
                    <span>LED (${escapeOrdersHtml(res.ledLabel)}):</span>
                    <span>+$${fmt(res.ledCost)}</span>
                </div>
                ${(Array.isArray(res.ledBreakdown) && res.ledBreakdown.length > 1) ? `
                    <div style="display:flex; justify-content:space-between; margin-bottom:4px; padding-left:10px; font-size:11px; color:#1e40af; font-weight:600;">
                        <span>└ ${res.ledBreakdown.map(lb => `${escapeOrdersHtml(lb.name)}: ${lb.ok ? `+$${fmt(lb.price)}` : escapeOrdersHtml(lb.reason)}`).join(' + ')}</span>
                        ${res.faaExtraLightBox ? `<span style="color:#b45309; font-weight:800;">+ Extra Light Box</span>` : '<span></span>'}
                    </div>
                ` : ''}
            ` : ''}
            ${res.trayCost > 0 ? `
                <div style="display:flex; justify-content:space-between; margin-bottom:4px; font-size:12.5px;">
                    <span>Fabric Tray:</span>
                    <span>+$${fmt(res.trayCost)}</span>
                </div>
            ` : ''}
            ${res.postDeduction > 0 ? `
                <div style="display:flex; justify-content:space-between; margin-bottom:4px; font-size:12.5px; color:#059669;">
                    <span>Excluded Posts Deduction:</span>
                    <span>-$${fmt(res.postDeduction)}</span>
                </div>
            ` : ''}
            ${res.gutterCoverCost > 0 ? `
                <div style="display:flex; justify-content:space-between; margin-bottom:4px; font-size:12.5px;">
                    <span>Gutter Cover:</span>
                    <span>+$${fmt(res.gutterCoverCost)}</span>
                </div>
            ` : ''}
            ${calcSpecState.category !== 'SKIN ONLY' ? `
                <div style="display:flex; justify-content:space-between; margin-bottom:6px; font-size:12.5px; color:${res.bracketCost > 0 ? '#0f172a' : '#64748b'}; font-weight:${res.bracketCost > 0 ? '700' : '400'};">
                    <span style="max-width:68%;">Brackets &amp; Extras (${escapeOrdersHtml(bracketSummaryText)}):</span>
                    <span>+$${fmt(res.bracketCost)}</span>
                </div>
            ` : ''}
            <div style="display:flex; justify-content:space-between; margin-bottom:6px; font-size:12.5px; color:${calcSpecState.dispatchType ? '#059669' : '#dc2626'}; font-weight:700;">
                <span>Dispatch Method:</span>
                <span>${calcSpecState.dispatchType ? escapeOrdersHtml(calcSpecState.dispatchType) : tOrders('Select Delivery or Pick Up *', 'Delivery / Pick Up 필수 선택 *')}</span>
            </div>

            <hr class="section-divider">
            <div style="display:flex; justify-content:space-between; margin-bottom:4px; font-size:12.5px;">
                <span>Unit Price (Ex-GST) × ${qty} EA:</span>
                <strong>$${fmt(res.unitNetExGst)} × ${qty}</strong>
            </div>
            <div style="display:flex; justify-content:space-between; margin-bottom:4px; font-size:13px;">
                <span>${tOrders('Net Subtotal (Ex-GST):', '공급가액 (Net Ex-GST):')}</span>
                <strong>$${fmt(netSubtotal)}</strong>
            </div>
            <div style="display:flex; justify-content:space-between; margin-bottom:8px; font-size:13px; color:#475569;">
                <span>${tOrders('Australian GST (10%):', '호주 부가세 (GST 10%):')}</span>
                <span>$${fmt(gstAmount)}</span>
            </div>
            <div class="price-line total" style="display:flex; justify-content:space-between; align-items:center; padding-top:8px; border-top:2px solid #0f172a; font-size:16px; font-weight:800; color:#0f172a;">
                <span>${tOrders('Total Amount ($AUD Inc. GST):', '최종 청구 금액 (Total AUD Inc. GST):')}</span>
                <span style="color:#2563eb;">$${fmt(totalAmount)}</span>
            </div>
        `;

        const existingBreakdownEl = document.getElementById('ordLivePriceBreakdownBody');
        const existingBaseInp = document.getElementById('ordManualBasePriceInput');
        if (triggerSource === 'manual_base_price' && existingBreakdownEl && existingBaseInp) {
            existingBreakdownEl.innerHTML = breakdownHtml;
            const autoHintEl = document.getElementById('ordManualBaseAutoHint');
            if (autoHintEl) {
                autoHintEl.textContent = res.isManualBasePrice ? `Auto: $${fmt(res.autoBasePrice)}` : '';
                autoHintEl.style.display = res.isManualBasePrice ? 'inline-block' : 'none';
            }
            const resetBtnEl = document.getElementById('btnResetManualBasePrice');
            if (resetBtnEl) {
                resetBtnEl.style.display = res.isManualBasePrice ? 'inline-flex' : 'none';
            }
            existingBaseInp.style.borderColor = res.isManualBasePrice ? '#f59e0b' : '#cbd5e1';
            existingBaseInp.style.background = res.isManualBasePrice ? '#fffbeb' : '#ffffff';
            existingBaseInp.style.color = res.isManualBasePrice ? '#b45309' : '#0f172a';
        } else {
            priceBoxEl.innerHTML = `
                <div style="font-size:12px; font-weight:800; color:#1e40af; margin-bottom:8px; padding-bottom:6px; border-bottom:1px solid #cbd5e1; display:flex; justify-content:space-between; align-items:center; gap:6px; flex-wrap:wrap;">
                    <span>${escapeOrdersHtml(resolvedModelDisplay)}</span>
                    <span style="background:#dbeafe; color:#1d4ed8; padding:2px 8px; border-radius:4px;">Tier: ${res.matchedWidth} × ${res.matchedProj} mm</span>
                </div>

                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:6px; font-size:12.5px;">
                    <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                        <span>Base System Price (${res.matchedWidth}×${res.matchedProj}):</span>
                        ${isPortalOrderMode() ? '' : `<span id="ordManualBaseAutoHint" style="display:${res.isManualBasePrice ? 'inline-block' : 'none'}; font-size:11px; font-weight:700; color:#b45309; background:#fef3c7; border:1px solid #fcd34d; border-radius:4px; padding:0 5px;">${res.isManualBasePrice ? `Auto: $${fmt(res.autoBasePrice)}` : ''}</span>`}
                    </div>
                    ${isPortalOrderMode() ? `
                        <strong style="font-family:Consolas,monospace; font-size:13px; font-weight:800; color:#0f172a;">$${fmt(res.autoBasePrice)}</strong>
                    ` : `
                    <div style="display:inline-flex; align-items:center; gap:4px; flex-shrink:0;">
                        <button type="button" id="btnResetManualBasePrice" title="${tOrders(`Reset to table price ($${fmt(res.autoBasePrice)})`, `기본 테이블 가격($${fmt(res.autoBasePrice)})으로 복원`)}" style="display:${res.isManualBasePrice ? 'inline-flex' : 'none'}; align-items:center; justify-content:center; width:22px; height:26px; border-radius:5px; border:1px solid #fcd34d; background:#fef3c7; color:#b45309; font-weight:800; font-size:12px; cursor:pointer; padding:0;">↺</button>
                        <span style="font-weight:800; color:#334155;">$</span>
                        <input type="number" id="ordManualBasePriceInput" step="0.01" min="0" value="${res.basePrice.toFixed(2)}" title="${tOrders('Click to override Base System Price', '클릭하여 시스템 기본 가격을 임의 수정')}" style="width:104px; padding:3px 7px; border:1.5px solid ${res.isManualBasePrice ? '#f59e0b' : '#cbd5e1'}; border-radius:6px; font-family:Consolas,monospace; font-size:13px; font-weight:800; text-align:right; color:${res.isManualBasePrice ? '#b45309' : '#0f172a'}; background:${res.isManualBasePrice ? '#fffbeb' : '#ffffff'};">
                    </div>
                    `}
                </div>
                <div id="ordLivePriceBreakdownBody">
                    ${breakdownHtml}
                </div>
            `;

            const manualBaseInp = document.getElementById('ordManualBasePriceInput');
            if (manualBaseInp) {
                manualBaseInp.addEventListener('input', () => {
                    const rawStr = String(manualBaseInp.value || '').trim();
                    if (rawStr === '') {
                        calcSpecState.manualBasePrice = null;
                    } else {
                        const parsed = parseFloat(rawStr);
                        if (!isNaN(parsed) && parsed >= 0) {
                            calcSpecState.manualBasePrice = Math.round(parsed * 100) / 100;
                        }
                    }
                    recalculateNewOrderForm('manual_base_price');
                });
                manualBaseInp.addEventListener('blur', () => {
                    const rawStr = String(manualBaseInp.value || '').trim();
                    const parsed = parseFloat(rawStr);
                    if (rawStr === '' || isNaN(parsed) || parsed < 0) {
                        calcSpecState.manualBasePrice = null;
                        recalculateNewOrderForm('spec');
                    } else {
                        const rounded = Math.round(parsed * 100) / 100;
                        calcSpecState.manualBasePrice = Math.abs(rounded - res.autoBasePrice) <= 0.005 ? null : rounded;
                        manualBaseInp.value = rounded.toFixed(2);
                        recalculateNewOrderForm('manual_base_price');
                    }
                });
                manualBaseInp.addEventListener('keydown', (e) => {
                    if (e.key === 'Enter') {
                        e.preventDefault();
                        manualBaseInp.blur();
                    }
                });
            }
            const resetBaseBtn = document.getElementById('btnResetManualBasePrice');
            if (resetBaseBtn) {
                resetBaseBtn.addEventListener('click', () => {
                    calcSpecState.manualBasePrice = null;
                    recalculateNewOrderForm('spec');
                });
            }
        }
    }

    if (bomBoxEl) {
        const draftOrder = {
            product_code: res.mappedCode,
            product_model: res.product?.name || '',
            width_mm: res.rawWidth,
            drop_mm: res.rawProj,
            arm_length_mm: armLengthMm,
            led_summary: res.ledLabel,
            qty,
            frame_color: res.pcLabel,
            fabric_spec: res.fabricLabel,
            motor_type: res.motorLabel
        };
        const bomItems = calculateBomRequirements(draftOrder);
        bomBoxEl.innerHTML = `
            <table class="erp-table" style="font-size:12px;">
                <thead>
                    <tr>
                        <th style="padding:6px 10px;">SKU</th>
                        <th style="padding:6px 10px;">${tOrders('Required Part Name', '소요 파트명')}</th>
                        <th class="text-right" style="padding:6px 10px;">${tOrders('Auto-Deduct Qty', '자동 차감 수량')}</th>
                    </tr>
                </thead>
                <tbody>
                    ${bomItems.map(b => `
                        <tr>
                            <td style="padding:6px 10px;"><code>${escapeOrdersHtml(b.sku)}</code></td>
                            <td style="padding:6px 10px;">${escapeOrdersHtml(b.name)}</td>
                            <td class="text-right" style="padding:6px 10px; font-weight:700; color:#dc2626;">-${b.qty_required} ${b.unit}</td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>
        `;
    }

    const docType = document.getElementById('ordDocType')?.value || 'QUOTE';
    const salesNoVal = document.getElementById('ordSalesNo')?.value || currentDraftSalesNo || computeNextSalesNumber(false);
    const addrTypeVal = document.getElementById('ordAddressType')?.value || (customer ? customer.address_type : '');
    const shipToVal = document.getElementById('ordShipTo')?.value || (customer ? customer.address : '');
    const ordDateVal = document.getElementById('ordDateInput')?.value || '';
    const ordByVal = document.getElementById('ordOrderBy')?.value || '';
    const invDateVal = docType === 'INVOICE' ? ordDateVal : '';

    const bracketsText = res.selectedBracketsList.length > 0
        ? res.selectedBracketsList.map(b => `${b.name} x${b.qty}`).join(', ')
        : '';

    return {
        sales_no: salesNoVal,
        order_no: salesNoVal,
        doc_type: docType,
        customer_card_id: cardId,
        customer_name: customer ? customer.name : (document.getElementById('ordCustomerSearchInput')?.value.trim() || ''),
        address_type: addrTypeVal,
        ship_to: shipToVal,
        order_date: ordDateVal,
        customer_email: customer ? (customer.email || '') : '',
        order_by: ordByVal,
        invoice_date: invDateVal,
        product_code: calcSpecState.category === 'SKIN ONLY' ? 'SKIN ONLY' : res.mappedCode,
        product_model: (calcSpecState.category === 'FAA' && calcSpecState.supplyType === 'kit')
            ? `${res.product.name} (KIT)`
            : (calcSpecState.category === 'LOUVRE'
                ? `${res.product.name} - ${calcSpecState.louvreModel === 'louvre_flex' ? getLouvreFlexModuleByWidth(res.rawWidth).label : 'SINGLE MODULE'}`
                : res.product.name),
        matched_tier: `${res.matchedWidth}x${res.matchedProj}`,
        width_mm: res.rawWidth,
        drop_mm: res.rawProj,
        front_height_mm: frontHeightMm,
        back_height_mm: backHeightMm,
        height_mm: singleHeightMm,
        height_summary: heightSummary,
        oztech_module: calcSpecState.category === 'OZTECH' ? (calcSpecState.oztechModule || '') : '',
        oztech_module_size_mode: calcSpecState.category === 'OZTECH' ? ozModSizeMode : '',
        oztech_module_widths: calcSpecState.category === 'OZTECH' ? ozModWidths : [],
        oztech_module_widths_summary: calcSpecState.category === 'OZTECH' ? ozModWidthsSummary : '',
        excluded_post_qty: (calcSpecState.category === 'LOUVRE' && calcSpecState.louvreNoPosts)
            ? Math.max(0, parseInt(calcSpecState.louvreNoPostQty, 10) || 0)
            : ((calcSpecState.category === 'OZTECH' && calcSpecState.oztechNoPosts)
                ? Math.max(0, parseInt(calcSpecState.oztechNoPostQty, 10) || 0)
                : 0),
        overhang_left_mm: overhangLeftMm,
        overhang_right_mm: overhangRightMm,
        overhang_summary: overhangSummary,
        arm_length_mm: armLengthMm,
        arm_length_summary: armLengthSummary,
        wa_arm_mm: (calcSpecState.category === 'WINDOW AWNINGS' && armLengthMm !== null) ? armLengthMm : null,
        wa_shape: waShapeVal,
        wa_top_type: waTopTypeVal,
        wa_j_bar: waJBarVal,
        wa_options: waOptionsVal,
        wa_spec_summary: waSpecSummary,
        skin_lighting: skinLightingVal,
        skin_back_flap: skinBackFlapVal,
        skin_genius_type: skinGeniusTypeVal,
        skin_options: skinOptionsVal,
        skin_spec_summary: skinSpecSummary,
        valance_enabled: valanceEnabled,
        valance_type: valanceTypeVal,
        valance_length_mm: valanceLengthVal,
        valance_summary: valanceSummary,
        fabric_tray: (calcSpecState.category === 'FAA' && res.product?.fabricTray)
            ? (calcSpecState.fabricTray === 'yes' ? 'yes' : 'no')
            : '',
        fabric_tray_summary: (calcSpecState.category === 'FAA' && res.product?.fabricTray && calcSpecState.fabricTray === 'yes')
            ? 'Fabric Tray'
            : '',
        dispatch_type: calcSpecState.dispatchType || '',
        frame_color: res.pcLabel,
        fabric_spec: res.fabricLabel,
        motor_type: res.motorLabel,
        control_side: document.getElementById('ordControlSide')?.value || 'Right',
        selected_brackets: res.selectedBracketsList,
        brackets_summary: bracketsText,
        sensors_summary: res.selectedSensors.join(', '),
        led_summary: res.ledLabel,
        qty,
        manual_base_price: res.isManualBasePrice ? res.basePrice : null,
        auto_base_price: res.autoBasePrice,
        unit_price: res.unitNetExGst,
        discount_percent: res.totalDiscountRate,
        discount_amount: Number((res.discountAmount * qty).toFixed(2)),
        subtotal: netSubtotal,
        gst: gstAmount,
        total_amount: totalAmount,
        po_reference: document.getElementById('ordPoRef')?.value.trim() || '',
        notes: [
            document.getElementById('ordNotes')?.value.trim() || '',
            waOptionsVal ? `[WA Options: ${waOptionsVal}]` : '',
            skinOptionsVal ? `[Skin Options: ${skinOptionsVal}]` : '',
            bracketsText ? `[Brackets: ${bracketsText}]` : '',
            res.selectedSensors.length ? `[Sensors: ${res.selectedSensors.join(', ')}]` : '',
            res.ledCost > 0 ? `[LED: ${res.ledLabel}]` : ''
        ].filter(Boolean).join(' ')
    };
}

// ============================================================
// Multi-Product Line Items per Single Sales# (S26000001)
// ============================================================
function renderSalesOrderItemsListCard() {
    const cardEl = document.getElementById('salesOrderItemsListCard');
    if (!cardEl) return;

    const salesNoVal = document.getElementById('ordSalesNo')?.value || currentDraftSalesNo || computeNextSalesNumber(false);
    const fmt = (n) => Number(n || 0).toLocaleString('en-AU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

    if (!Array.isArray(currentSalesOrderItems) || currentSalesOrderItems.length === 0) {
        cardEl.innerHTML = `
            <div style="background:#f8fafc; border:1px dashed #cbd5e1; border-radius:6px; padding:10px 14px; font-size:12.5px; color:#475569; display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:8px;">
                <span>
                    💡 <strong>${tOrders('Multi-Product Sales Order:', '하나의 Sales#에 여러 제품 등록 안내:')}</strong>
                    ${tOrders(
                        'If this Sales# has only 1 product, click [Save Order] directly. To register multiple products under the same Sales#, click [+ Add This Product to Current Sales#] for each product before saving.',
                        '단일 제품 오더는 바로 [오더 저장]을 누르시면 되며, 하나의 Sales#(' + salesNoVal + ')에 여러 제품을 넣으려면 위 [+ 현재 Sales#에 이 제품 추가] 버튼을 눌러 제품을 차례대로 추가하세요.'
                    )}
                </span>
                <span class="badge" style="background:#e2e8f0; color:#334155; font-weight:700;">0 ${tOrders('Products Queued', '추가된 제품 없음')}</span>
            </div>
        `;
        return;
    }

    const grandSubtotal = currentSalesOrderItems.reduce((acc, it) => acc + (Number(it.subtotal) || 0), 0);
    const grandGst = currentSalesOrderItems.reduce((acc, it) => acc + (Number(it.gst) || 0), 0);
    const grandTotal = currentSalesOrderItems.reduce((acc, it) => acc + (Number(it.total_amount) || 0), 0);

    const rowsHtml = currentSalesOrderItems.map((it, idx) => `
        <tr style="${editingItemIdx === idx ? 'background:#eff6ff; outline:1.5px solid #2563eb;' : ''}">
            <td style="font-weight:800; color:#1e40af;">
                #${idx + 1}
                ${editingItemIdx === idx ? `<div style="font-size:10px; color:#1d4ed8; font-weight:900;">EDITING</div>` : ''}
            </td>
            <td>
                <strong style="color:#0f172a;">${escapeOrdersHtml(it.product_code)} — ${escapeOrdersHtml(it.product_model || it.product_code)}</strong>
                ${(it.product_code === 'Others' || it.product_code === 'Parts')
                    ? `<div style="font-size:11.5px; color:#475569;">${escapeOrdersHtml(it.matched_tier || 'Whole Price')} · $${fmt(it.unit_price)} × ${it.qty}</div>`
                    : `<div style="font-size:11.5px; color:#475569;">${it.width_mm} × ${it.drop_mm} mm${it.arm_length_summary ? ` (${escapeOrdersHtml(it.arm_length_summary)})` : ''}${it.wa_spec_summary ? ` · ${escapeOrdersHtml(it.wa_spec_summary)}` : ''}${it.skin_spec_summary ? ` · ${escapeOrdersHtml(it.skin_spec_summary)}` : ''}${it.overhang_summary ? ` (${escapeOrdersHtml(it.overhang_summary)})` : ''}${it.oztech_module_widths_summary ? ` · Module: ${escapeOrdersHtml(it.oztech_module_widths_summary)}` : ''}${it.height_summary ? ` (${escapeOrdersHtml(it.height_summary)})` : ''}${Number(it.excluded_post_qty) > 0 ? ` · Excl. Posts: ${Number(it.excluded_post_qty)}` : ''} · ${escapeOrdersHtml(it.frame_color)} · ${escapeOrdersHtml(it.motor_type)}${it.led_summary && it.led_summary !== 'No LED' ? ` · LED: ${escapeOrdersHtml(it.led_summary)}` : ''}${it.valance_summary ? ` · ${escapeOrdersHtml(it.valance_summary)}` : ''}</div>`
                }
                ${it.notes ? `<div style="font-size:11px; color:#0369a1;">${escapeOrdersHtml(it.notes)}</div>` : ''}
            </td>
            <td class="text-center"><strong>${it.qty} EA</strong></td>
            <td class="text-center"><span class="disc-tag">${Number(it.discount_percent || 0)}%</span></td>
            <td class="text-right">$${fmt(it.subtotal)}</td>
            <td class="text-right">$${fmt(it.gst)}</td>
            <td class="text-right" style="font-weight:800; color:#1d4ed8;">$${fmt(it.total_amount)}</td>
            <td class="text-right" style="white-space:nowrap;">
                <button type="button" class="btn-mini btn-edit-sales-item" data-idx="${idx}" style="background:#eff6ff; color:#1d4ed8; border-color:#93c5fd; font-weight:700; margin-right:4px;">
                    ✏️ ${tOrders('Edit', '수정')}
                </button>
                <button type="button" class="btn-mini btn-remove-sales-item" data-idx="${idx}" style="background:#fef2f2; color:#dc2626; border-color:#fecaca; font-weight:700;">
                    ${tOrders('Remove', '삭제')}
                </button>
            </td>
        </tr>
    `).join('');

    cardEl.innerHTML = `
        <div style="border:1.5px solid #0284c7; border-radius:8px; background:#f0f9ff; padding:12px 16px;">
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
                <div>
                    <strong style="font-size:13.5px; color:#0369a1;">
                        ${tOrders('Products Added to Current Sales#', '현재 Sales#에 담긴 제품 목록')} (${escapeOrdersHtml(salesNoVal)})
                    </strong>
                    <span class="badge" style="background:#0284c7; color:#fff; font-weight:800; margin-left:6px;">
                        ${currentSalesOrderItems.length} ${tOrders('Product(s)', '개 제품')}
                    </span>
                </div>
                <div style="font-size:13px; color:#0f172a;">
                    Ex-GST: <strong>$${fmt(grandSubtotal)}</strong> · GST: <strong>$${fmt(grandGst)}</strong> ·
                    <span style="font-size:14.5px; font-weight:800; color:#1d4ed8; margin-left:4px;">
                        Grand Total: $${fmt(grandTotal)}
                    </span>
                </div>
            </div>
            <div style="background:#ffffff; border:1px solid #bae6fd; border-radius:6px; overflow:hidden;">
                <table class="erp-table" style="font-size:12px; margin:0;">
                    <thead>
                        <tr>
                            <th style="width:48px;">Item</th>
                            <th>Product &amp; Specifications (Separate Work Direction per Item)</th>
                            <th class="text-center">Qty</th>
                            <th class="text-center">Disc</th>
                            <th class="text-right">Ex-GST</th>
                            <th class="text-right">GST (10%)</th>
                            <th class="text-right">Total ($AUD)</th>
                            <th class="text-right" style="width:80px;">Action</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${rowsHtml}
                    </tbody>
                </table>
            </div>
        </div>
    `;

    cardEl.querySelectorAll('.btn-edit-sales-item').forEach(btn => {
        btn.addEventListener('click', () => {
            const idx = parseInt(btn.dataset.idx, 10);
            if (isNaN(idx) || !currentSalesOrderItems[idx]) return;
            // Save current edits into previously active item ONLY when switching to a different index and item type matches
            if (editingItemIdx !== null && editingItemIdx !== idx && currentSalesOrderItems[editingItemIdx]) {
                const prevItem = currentSalesOrderItems[editingItemIdx];
                const prevBucket = (String(prevItem.product_code || '').toUpperCase() === 'PARTS' || String(prevItem.order_kind || '').toLowerCase() === 'parts')
                    ? 'parts'
                    : ((String(prevItem.product_code || '').toUpperCase() === 'OTHERS' || String(prevItem.order_kind || '').toLowerCase() === 'others') ? 'others' : 'awning');
                const formBucket = calcSpecState.orderKind === 'parts' ? 'parts' : (calcSpecState.orderKind === 'others' ? 'others' : 'awning');
                if (prevBucket === formBucket) {
                    const prevCalc = formBucket === 'parts'
                        ? buildCurrentPartsOrderItem()
                        : (formBucket === 'others' ? buildCurrentOthersOrderItem() : recalculateNewOrderForm('submit'));
                    if (prevCalc) {
                        currentSalesOrderItems[editingItemIdx] = {
                            ...prevItem,
                            ...prevCalc,
                            item_no: editingItemIdx + 1
                        };
                    }
                }
            }
            editingItemIdx = idx;
            hydrateCalcSpecStateFromOrderItem(currentSalesOrderItems[idx], editingOrderData);

            // Sync top Order Category buttons (Awning Full Set / Kit Only / Parts / Others)
            document.querySelectorAll('.ord-kind-btn').forEach(b => {
                const isSel = b.dataset.kind === calcSpecState.orderKind;
                b.setAttribute('aria-checked', isSel ? 'true' : 'false');
                b.style.fontWeight = isSel ? '800' : '600';
                b.style.borderColor = isSel ? '#006994' : '#cbd5e1';
                b.style.background = isSel ? '#006994' : '#f8fafc';
                b.style.color = isSel ? '#ffffff' : '#1e293b';
                b.style.boxShadow = isSel ? '0 2px 6px rgba(0,105,148,0.25)' : 'none';
            });

            const fullSec = document.getElementById('productSpecFullSetSection');
            const partsSec = document.getElementById('productSpecPartsSection');
            const othersSec = document.getElementById('productSpecOthersSection');
            const placeholderSec = document.getElementById('otherOrderKindPlaceholder');
            const specTitleEl = document.getElementById('productSpecSectionTitle');

            if (calcSpecState.orderKind === 'parts') {
                if (fullSec) fullSec.classList.add('hidden');
                if (othersSec) othersSec.classList.add('hidden');
                if (placeholderSec) placeholderSec.classList.add('hidden');
                if (partsSec) partsSec.classList.remove('hidden');
                renderPartsPickerSection();
            } else if (calcSpecState.orderKind === 'others') {
                if (fullSec) fullSec.classList.add('hidden');
                if (partsSec) partsSec.classList.add('hidden');
                if (placeholderSec) placeholderSec.classList.add('hidden');
                if (othersSec) othersSec.classList.remove('hidden');
                renderOthersUpgradePickerSection();
            } else {
                if (partsSec) partsSec.classList.add('hidden');
                if (othersSec) othersSec.classList.add('hidden');
                if (placeholderSec) placeholderSec.classList.add('hidden');
                if (fullSec) fullSec.classList.remove('hidden');
                document.querySelectorAll('.calc-cat-btn').forEach(b => {
                    const isFaa = b.dataset.cat === 'FAA';
                    const isSkin = b.dataset.cat === 'SKIN ONLY';
                    b.classList.toggle('hidden', (calcSpecState.orderKind === 'kit_only' && !isFaa) || (calcSpecState.orderKind === 'skin_only' && !isSkin));
                    b.classList.toggle('active', b.dataset.cat === calcSpecState.category);
                });
                if (specTitleEl) {
                    specTitleEl.textContent = calcSpecState.orderKind === 'kit_only'
                        ? tOrders('PRODUCT SPECIFICATION & PRICE CALCULATOR (Folding Arm Awning Kit Only)', 'PRODUCT SPECIFICATION & PRICE CALCULATOR (Folding Arm Awning Kit Only)')
                        : (calcSpecState.orderKind === 'skin_only'
                            ? tOrders('PRODUCT SPECIFICATION & PRICE CALCULATOR (Awning Skin Only)', 'PRODUCT SPECIFICATION & PRICE CALCULATOR (Awning Skin Only)')
                            : tOrders('PRODUCT SPECIFICATION & PRICE CALCULATOR (Awning Full Set)', 'PRODUCT SPECIFICATION & PRICE CALCULATOR (Awning Full Set)'));
                }
                const notesEl = document.getElementById('ordNotes');
                if (notesEl) notesEl.value = stripAutoAppendedOrderNotes(currentSalesOrderItems[idx].notes || '');
                renderCalcSpecControls();
                renderCalcBracketsBox();
                recalculateNewOrderForm('spec');
            }
            renderSalesOrderItemsListCard();
        });
    });

    cardEl.querySelectorAll('.btn-remove-sales-item').forEach(btn => {
        btn.addEventListener('click', () => {
            const idx = parseInt(btn.dataset.idx, 10);
            if (!isNaN(idx)) {
                currentSalesOrderItems.splice(idx, 1);
                if (editingItemIdx === idx) editingItemIdx = currentSalesOrderItems.length > 0 ? 0 : null;
                else if (editingItemIdx !== null && editingItemIdx > idx) editingItemIdx -= 1;
                renderSalesOrderItemsListCard();
            }
        });
    });
}

function addProductLineItemToCurrentSalesOrder() {
    if (!validateRequiredDimensionsWithModal()) return;
    if (!validateOztechModuleWidths()) return;
    if (!validateOztechRequiredCodes()) return;
    const calc = recalculateNewOrderForm('add_item');
    if (!calc) return;

    currentSalesOrderItems.push({
        item_no: currentSalesOrderItems.length + 1,
        product_code: calc.product_code,
        product_model: calc.product_model,
        order_kind: calc.order_kind || calcSpecState.orderKind || 'full_set',
        matched_tier: calc.matched_tier,
        width_mm: calc.width_mm,
        drop_mm: calc.drop_mm,
        front_height_mm: calc.front_height_mm,
        back_height_mm: calc.back_height_mm,
        height_mm: calc.height_mm,
        height_summary: calc.height_summary,
        oztech_module: calc.oztech_module || '',
        oztech_module_size_mode: calc.oztech_module_size_mode || '',
        oztech_module_widths: Array.isArray(calc.oztech_module_widths) ? [...calc.oztech_module_widths] : [],
        oztech_module_widths_summary: calc.oztech_module_widths_summary || '',
        excluded_post_qty: calc.excluded_post_qty ?? 0,
        overhang_left_mm: calc.overhang_left_mm,
        overhang_right_mm: calc.overhang_right_mm,
        overhang_summary: calc.overhang_summary,
        arm_length_mm: calc.arm_length_mm,
        arm_length_summary: calc.arm_length_summary,
        valance_enabled: calc.valance_enabled,
        valance_type: calc.valance_type,
        valance_length_mm: calc.valance_length_mm,
        valance_summary: calc.valance_summary,
        fabric_tray: calc.fabric_tray || '',
        fabric_tray_summary: calc.fabric_tray_summary || '',
        dispatch_type: calc.dispatch_type,
        frame_color: calc.frame_color,
        fabric_spec: calc.fabric_spec,
        motor_type: calc.motor_type,
        control_side: calc.control_side,
        selected_brackets: calc.selected_brackets,
        brackets_summary: calc.brackets_summary,
        sensors_summary: calc.sensors_summary,
        led_summary: calc.led_summary,
        qty: calc.qty,
        manual_base_price: calc.manual_base_price ?? null,
        auto_base_price: calc.auto_base_price ?? null,
        unit_price: calc.unit_price,
        discount_percent: calc.discount_percent,
        discount_amount: calc.discount_amount,
        subtotal: calc.subtotal,
        gst: calc.gst,
        total_amount: calc.total_amount,
        notes: calc.notes,
        job_no: '',
        production_stage: 'Order Confirmed'
    });

    // Clear per-item dimensions, notes & brackets for next item convenience
    calcSpecState.widthMm = '';
    calcSpecState.dropMm = '';
    calcSpecState.selectedBrackets = {};
    calcSpecState.selectedSensors = {};
    calcSpecState.faaLed = 'none';
    calcSpecState.fabricTray = 'no';
    calcSpecState.manualBasePrice = null;
    calcSpecState.faaValance = false;
    calcSpecState.faaValanceType = 'Straight';
    calcSpecState.faaValanceLength = '180';
    calcSpecState.oztechOverhang = false;
    calcSpecState.oztechOverhangLeftMm = 0;
    calcSpecState.oztechOverhangRightMm = 0;
    calcSpecState.oztechModuleSizeMode = 'EVEN';
    calcSpecState.oztechModuleWidths = [];
    calcSpecState.louvreNoPosts = false;
    calcSpecState.louvreNoPostQty = 0;
    calcSpecState.fabricCode = '';
    calcSpecState.pcOtherCode = '';
    editingItemIdx = null;
    const notesEl = document.getElementById('ordNotes');
    if (notesEl) notesEl.value = '';
    renderCalcSpecControls();
    renderCalcBracketsBox();
    recalculateNewOrderForm('spec');
    renderSalesOrderItemsListCard();
}

// ============================================================
// Create Order & Generate Factory Work Order (Job Sheet)
// ============================================================
async function createNewOrderRecord(autoGenerateJob = false) {
    const isOthersMode = calcSpecState.orderKind === 'others';
    const isPartsMode = calcSpecState.orderKind === 'parts';
    if (!isOthersMode && !isPartsMode) {
        const wStr = String(document.getElementById('ordWidthMm')?.value || '').trim();
        const dStr = String(document.getElementById('ordDropMm')?.value || '').trim();
        const hasPartialInput = Boolean((wStr && !dStr) || (!wStr && dStr));
        if (currentSalesOrderItems.length === 0 || editingItemIdx !== null || hasPartialInput) {
            if (!validateRequiredDimensionsWithModal()) return null;
            if (!validateOztechModuleWidths()) return null;
            if (!validateOztechRequiredCodes()) return null;
        }
    }
    const calc = isPartsMode
        ? buildCurrentPartsOrderItem()
        : (isOthersMode ? buildCurrentOthersOrderItem() : recalculateNewOrderForm('submit'));
    if (!calc && currentSalesOrderItems.length === 0) return null;

    const selectedDocType = String(document.getElementById('ordDocType')?.value || (calc && calc.doc_type) || 'QUOTE').trim().toUpperCase();
    if (autoGenerateJob && selectedDocType !== 'ORDER') {
        alert(tOrders(
            'Work Direction can only be generated when Sales Type is set to ORDER. Please change the type to ORDER first.',
            '작업지시서(Work Direction)는 오더 타입이 ORDER일 때만 생성할 수 있습니다. 상단 타입을 ORDER로 변경해주세요.'
        ));
        return null;
    }

    // Validate mandatory Dispatch Method (Delivery or Pick Up) for ALL orders
    if (!calcSpecState.dispatchType || !['Delivery', 'Pick Up'].includes(calcSpecState.dispatchType)) {
        alert(tOrders(
            'Please select [Delivery] or [Pick Up] above Notes before saving the order.',
            'Notes 위의 수령 방식([Delivery] 또는 [Pick Up])을 반드시 선택해주세요.'
        ));
        const dispBox = document.getElementById(isPartsMode ? 'ordPartsDispatchBox' : (isOthersMode ? 'ordOthersDispatchBox' : 'ordDispatchTypeBox'));
        if (dispBox) {
            dispBox.style.borderColor = '#ef4444';
            dispBox.style.boxShadow = '0 0 0 3px rgba(239,68,68,0.18)';
            dispBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
        return null;
    }

    const custId = calc ? calc.customer_card_id : (document.getElementById('ordCustomerSelect')?.value || '');
    const typedCustName = (document.getElementById('ordCustomerSearchInput')?.value || '').trim();

    // Validate that a valid Customer from Contacts is selected (with Edit-mode preserved customer fallback)
    let matchedCust = findCustomerContactForOrder(custId, typedCustName);
    if (!matchedCust && editingOrderId && editingOrderData && (typedCustName || editingOrderData.customer_name)) {
        matchedCust = {
            card_id: custId || editingOrderData.customer_card_id || '',
            name: typedCustName || editingOrderData.customer_name
        };
    }
    if (!matchedCust) {
        alert(tOrders(
            'Please select a Customer first before saving the order.',
            '업체를 먼저 선택해주세요.'
        ));
        const searchEl = document.getElementById('ordCustomerSearchInput');
        if (searchEl) searchEl.focus();
        return null;
    }

    // If editing a multi-product order where an item is actively loaded, apply live edits ONLY if item kind matches active form
    if (calc && editingItemIdx !== null && currentSalesOrderItems[editingItemIdx]) {
        const targetEditItem = currentSalesOrderItems[editingItemIdx];
        const targetBucket = (String(targetEditItem.product_code || '').toUpperCase() === 'PARTS' || String(targetEditItem.order_kind || '').toLowerCase() === 'parts')
            ? 'parts'
            : ((String(targetEditItem.product_code || '').toUpperCase() === 'OTHERS' || String(targetEditItem.order_kind || '').toLowerCase() === 'others') ? 'others' : 'awning');
        const calcBucket = (String(calc.product_code || '').toUpperCase() === 'PARTS' || String(calc.order_kind || '').toLowerCase() === 'parts')
            ? 'parts'
            : ((String(calc.product_code || '').toUpperCase() === 'OTHERS' || String(calc.order_kind || '').toLowerCase() === 'others') ? 'others' : 'awning');
        if (targetBucket === calcBucket) {
            currentSalesOrderItems[editingItemIdx] = {
                ...targetEditItem,
                product_code: calc.product_code,
                product_model: calc.product_model,
                order_kind: calc.order_kind || calcSpecState.orderKind || 'full_set',
                upgrade_no: calc.upgrade_no || '',
                upgrade_name: calc.upgrade_name || '',
                upgrade_price_tier: calc.upgrade_price_tier || '',
                part_no: calc.part_no || '',
                part_name: calc.part_name || '',
                part_price_tier: calc.part_price_tier || '',
                matched_tier: calc.matched_tier,
                width_mm: calc.width_mm,
                drop_mm: calc.drop_mm,
                front_height_mm: calc.front_height_mm,
                back_height_mm: calc.back_height_mm,
                height_mm: calc.height_mm,
                height_summary: calc.height_summary,
                oztech_module: calc.oztech_module || '',
                oztech_module_size_mode: calc.oztech_module_size_mode || '',
                oztech_module_widths: Array.isArray(calc.oztech_module_widths) ? [...calc.oztech_module_widths] : [],
                oztech_module_widths_summary: calc.oztech_module_widths_summary || '',
                excluded_post_qty: calc.excluded_post_qty ?? 0,
                overhang_left_mm: calc.overhang_left_mm,
                overhang_right_mm: calc.overhang_right_mm,
                overhang_summary: calc.overhang_summary,
                arm_length_mm: calc.arm_length_mm,
                arm_length_summary: calc.arm_length_summary,
                valance_enabled: calc.valance_enabled,
                valance_type: calc.valance_type,
                valance_length_mm: calc.valance_length_mm,
                valance_summary: calc.valance_summary,
                fabric_tray: calc.fabric_tray || '',
                fabric_tray_summary: calc.fabric_tray_summary || '',
                dispatch_type: calcSpecState.dispatchType,
                frame_color: calc.frame_color,
                fabric_spec: calc.fabric_spec,
                motor_type: calc.motor_type,
                control_side: calc.control_side,
                selected_brackets: calc.selected_brackets,
                brackets_summary: calc.brackets_summary,
                sensors_summary: calc.sensors_summary,
                led_summary: calc.led_summary,
                qty: calc.qty,
                manual_base_price: calc.manual_base_price ?? null,
                auto_base_price: calc.auto_base_price ?? null,
                unit_price: calc.unit_price,
                discount_percent: calc.discount_percent,
                discount_amount: calc.discount_amount,
                subtotal: calc.subtotal,
                gst: calc.gst,
                total_amount: calc.total_amount,
                notes: calc.notes
            };
        }
    }

    // Build items array for this Sales# (either queued multi-items or single current item)
    const prevEditItems = (editingOrderId && editingOrderData && Array.isArray(editingOrderData.items))
        ? editingOrderData.items
        : [];
    const itemsToSave = currentSalesOrderItems.length > 0
        ? currentSalesOrderItems.map((it, idx) => {
            const prevIt = prevEditItems[idx] || {};
            return {
                ...it,
                item_no: idx + 1,
                dispatch_type: calcSpecState.dispatchType,
                job_no: it.job_no || prevIt.job_no || '',
                production_stage: it.production_stage || prevIt.production_stage || 'Order Confirmed',
                active_stages: it.active_stages || prevIt.active_stages || undefined
            };
        })
        : [{
            item_no: 1,
            product_code: calc.product_code,
            product_model: calc.product_model,
            order_kind: calc.order_kind || calcSpecState.orderKind || 'full_set',
            upgrade_no: calc.upgrade_no || '',
            upgrade_name: calc.upgrade_name || '',
            upgrade_price_tier: calc.upgrade_price_tier || '',
            matched_tier: calc.matched_tier,
            width_mm: calc.width_mm,
            drop_mm: calc.drop_mm,
            front_height_mm: calc.front_height_mm,
            back_height_mm: calc.back_height_mm,
            height_mm: calc.height_mm,
            height_summary: calc.height_summary,
            oztech_module: calc.oztech_module || '',
            oztech_module_size_mode: calc.oztech_module_size_mode || '',
            oztech_module_widths: Array.isArray(calc.oztech_module_widths) ? [...calc.oztech_module_widths] : [],
            oztech_module_widths_summary: calc.oztech_module_widths_summary || '',
            excluded_post_qty: calc.excluded_post_qty ?? 0,
            overhang_left_mm: calc.overhang_left_mm,
            overhang_right_mm: calc.overhang_right_mm,
            overhang_summary: calc.overhang_summary,
            arm_length_mm: calc.arm_length_mm,
            arm_length_summary: calc.arm_length_summary,
            valance_enabled: calc.valance_enabled,
            valance_type: calc.valance_type,
            valance_length_mm: calc.valance_length_mm,
            valance_summary: calc.valance_summary,
            fabric_tray: calc.fabric_tray || '',
            fabric_tray_summary: calc.fabric_tray_summary || '',
            dispatch_type: calcSpecState.dispatchType,
            frame_color: calc.frame_color,
            fabric_spec: calc.fabric_spec,
            motor_type: calc.motor_type,
            control_side: calc.control_side,
            selected_brackets: calc.selected_brackets,
            brackets_summary: calc.brackets_summary,
            sensors_summary: calc.sensors_summary,
            led_summary: calc.led_summary,
            qty: calc.qty,
            manual_base_price: calc.manual_base_price ?? null,
            auto_base_price: calc.auto_base_price ?? null,
            unit_price: calc.unit_price,
            discount_percent: calc.discount_percent,
            discount_amount: calc.discount_amount,
            subtotal: calc.subtotal,
            gst: calc.gst,
            total_amount: calc.total_amount,
            notes: calc.notes,
            job_no: (editingOrderData && Array.isArray(editingOrderData.items) && editingOrderData.items[0]?.job_no) || (editingOrderData && editingOrderData.job_no) || '',
            production_stage: autoGenerateJob ? 'Fabric' : ((editingOrderData && editingOrderData.production_stage) || 'Order Confirmed')
        }];

    const firstItem = itemsToSave[0];
    const sumSubtotal = Math.round(itemsToSave.reduce((s, it) => s + (Number(it.subtotal) || 0), 0) * 100) / 100;
    const sumGst = Math.round(itemsToSave.reduce((s, it) => s + (Number(it.gst) || 0), 0) * 100) / 100;
    const sumTotal = Math.round(itemsToSave.reduce((s, it) => s + (Number(it.total_amount) || 0), 0) * 100) / 100;
    const sumQty = itemsToSave.reduce((s, it) => s + (Number(it.qty) || 1), 0);

    const isEditing = Boolean(editingOrderId && editingOrderData);
    // Keep existing Sales# when editing; otherwise allocate unique Sales# (S + YY + 000001)
    const finalSalesNo = isEditing
        ? (editingOrderData.sales_no || editingOrderData.order_no)
        : await allocateSalesNumberFromCloudOrLocal(true);

    const preservedJobNos = itemsToSave.map(it => it.job_no).filter(Boolean).join(', ')
        || (isEditing && editingOrderData ? (editingOrderData.job_no || '') : '');

    const prevDocTypeUpper = (isEditing && editingOrderData)
        ? String(editingOrderData.doc_type || 'QUOTE').trim().toUpperCase()
        : '';
    let resolvedOrderedAt = (isEditing && editingOrderData && editingOrderData.ordered_at)
        ? editingOrderData.ordered_at
        : '';
    if (selectedDocType === 'ORDER') {
        if (!isEditing || prevDocTypeUpper !== 'ORDER') {
            resolvedOrderedAt = new Date().toISOString();
        }
    } else if (selectedDocType === 'QUOTE' || selectedDocType === 'PENDING') {
        resolvedOrderedAt = '';
    }

    const orderPayload = {
        ...(calc || {}),
        doc_type: selectedDocType,
        ordered_at: resolvedOrderedAt,
        sales_no: finalSalesNo,
        order_no: finalSalesNo,
        customer_card_id: matchedCust.card_id,
        customer_name: matchedCust.name,
        order_kind: firstItem.order_kind || (String(firstItem.product_code || '').toUpperCase() === 'PARTS' ? 'parts' : (String(firstItem.product_code || '').toUpperCase() === 'OTHERS' ? 'others' : 'full_set')),
        product_code: firstItem.product_code,
        product_model: itemsToSave.length > 1
            ? `${firstItem.product_model} (+${itemsToSave.length - 1} more)`
            : firstItem.product_model,
        width_mm: firstItem.width_mm,
        drop_mm: firstItem.drop_mm,
        front_height_mm: firstItem.front_height_mm ?? null,
        back_height_mm: firstItem.back_height_mm ?? null,
        height_mm: firstItem.height_mm ?? null,
        height_summary: firstItem.height_summary || '',
        oztech_module: firstItem.oztech_module || '',
        oztech_module_size_mode: firstItem.oztech_module_size_mode || '',
        oztech_module_widths: Array.isArray(firstItem.oztech_module_widths) ? [...firstItem.oztech_module_widths] : [],
        oztech_module_widths_summary: firstItem.oztech_module_widths_summary || '',
        excluded_post_qty: Number(firstItem.excluded_post_qty ?? 0) || 0,
        overhang_left_mm: firstItem.overhang_left_mm ?? 0,
        overhang_right_mm: firstItem.overhang_right_mm ?? 0,
        overhang_summary: firstItem.overhang_summary || '',
        arm_length_mm: firstItem.arm_length_mm ?? null,
        arm_length_summary: firstItem.arm_length_summary || '',
        valance_enabled: Boolean(firstItem.valance_enabled),
        valance_type: firstItem.valance_type || 'No Valance',
        valance_length_mm: firstItem.valance_length_mm || '',
        valance_summary: firstItem.valance_summary || '',
        fabric_tray: firstItem.fabric_tray || '',
        fabric_tray_summary: firstItem.fabric_tray_summary || '',
        dispatch_type: calcSpecState.dispatchType,
        frame_color: firstItem.frame_color,
        fabric_spec: firstItem.fabric_spec,
        motor_type: firstItem.motor_type,
        control_side: firstItem.control_side,
        qty: sumQty,
        manual_base_price: firstItem.manual_base_price ?? null,
        auto_base_price: firstItem.auto_base_price ?? null,
        unit_price: firstItem.unit_price,
        discount_percent: firstItem.discount_percent,
        subtotal: sumSubtotal,
        gst: sumGst,
        total_amount: sumTotal,
        job_no: preservedJobNos,
        items: itemsToSave
    };

    const activeUser = (window.ERPApp && window.ERPApp.getActiveEmployee)
        ? window.ERPApp.getActiveEmployee().login_id
        : 'jun';

    lastSavedOrderBanner = {
        sales_no: finalSalesNo,
        doc_type: selectedDocType,
        customer_name: matchedCust.name,
        total_amount: sumTotal,
        item_count: itemsToSave.length,
        saved_at: new Date().toISOString()
    };

    const targetEditId = editingOrderId;
    editingOrderId = null;
    editingOrderData = null;
    editingItemIdx = null;
    calcSpecState.isAddNewOpened = false;
    calcSpecState.orderKind = '';
    calcSpecState.dispatchType = '';
    calcSpecState.louvreNoPosts = false;
    calcSpecState.louvreNoPostQty = 0;
    currentSalesOrderItems = [];
    ordersSearchQuery = '';
    ordersFilterSource = 'ALL';
    ordersFilterProduct = 'ALL';
    ordersFilterDocType = 'ALL';
    activeOrdersTab = 'order-list';

    if (isEditing && targetEditId) {
        let updatedOrd = null;
        if (window.ERPState && typeof window.ERPState.updateOrder === 'function') {
            updatedOrd = window.ERPState.updateOrder(targetEditId, orderPayload);
        }
        const currentList = getOrdersList();
        const idx = currentList.findIndex(o => o.id === targetEditId || o.order_no === finalSalesNo);
        if (idx !== -1) {
            currentList[idx] = { ...currentList[idx], ...(updatedOrd || orderPayload) };
            updatedOrd = currentList[idx];
            saveOrdersList(currentList);
        }
        if (updatedOrd) {
            syncOrderToSupabase(updatedOrd);
            // Also sync any issued Work Directions (Jobs) updated by ERPState.updateOrder to localStorage & Supabase
            const allJobsNow = getJobsList();
            saveJobsList(allJobsNow);
            const linkedJobNos = new Set(
                [
                    ...(updatedOrd.job_no ? String(updatedOrd.job_no).split(',').map(s => s.trim()) : []),
                    ...((updatedOrd.items || []).map(it => it && it.job_no ? String(it.job_no).trim() : ''))
                ].filter(Boolean)
            );
            allJobsNow.forEach(j => {
                if (!j) return;
                const cleanBaseNo = String(j.order_no || '').replace(/-#\d+$/i, '').trim();
                if (j.order_id === updatedOrd.id || cleanBaseNo === finalSalesNo || j.sales_no === finalSalesNo || linkedJobNos.has(j.job_no)) {
                    syncJobToSupabase(j);
                }
            });
            window.dispatchEvent(new CustomEvent('erp-data-changed', { detail: { source: 'orders-edited', order_id: updatedOrd.id } }));
        }
        if (autoGenerateJob && selectedDocType === 'ORDER' && updatedOrd) {
            let firstJob = null;
            for (let i = 0; i < itemsToSave.length; i++) {
                const j = generateJobSheetForOrder(updatedOrd.id, false, i);
                if (i === 0) firstJob = j;
            }
            renderOrdersModule();
            window.scrollTo({ top: 0, behavior: 'smooth' });
            if (firstJob) openJobSheetModal(firstJob, updatedOrd, itemsToSave[0]);
        } else {
            renderOrdersModule();
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
        return updatedOrd;
    }

    if (window.ERPState && typeof window.ERPState.addOrder === 'function') {
        const createdOrder = window.ERPState.addOrder({
            source: 'Internal',
            portal_status: 'Approved',
            ...orderPayload,
            created_by: activeUser
        });

        // Guarantee createdOrder is present in getOrdersList() & localStorage immediately
        if (createdOrder) {
            const currentList = getOrdersList();
            if (!currentList.some(o => o.order_no === createdOrder.order_no || o.id === createdOrder.id)) {
                currentList.unshift(createdOrder);
                saveOrdersList(currentList);
            }
            if (!autoGenerateJob) {
                syncOrderToSupabase(createdOrder);
            }
        }
        currentDraftSalesNo = computeNextSalesNumber(false);

        if (autoGenerateJob && createdOrder) {
            let firstJob = null;
            for (let i = 0; i < itemsToSave.length; i++) {
                const j = generateJobSheetForOrder(createdOrder.id, false, i);
                if (i === 0) firstJob = j;
            }
            activeOrdersTab = 'order-list';
            renderOrdersModule();
            window.scrollTo({ top: 0, behavior: 'smooth' });
            if (firstJob) openJobSheetModal(firstJob, createdOrder, itemsToSave[0]);
        } else {
            activeOrdersTab = 'order-list';
            renderOrdersModule();
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
        return createdOrder;
    }

    const orders = getOrdersList();
    const newOrder = {
        id: 'ord-' + Date.now(),
        order_no: finalSalesNo,
        sales_no: finalSalesNo,
        source: 'Internal',
        portal_status: 'Approved',
        ...orderPayload,
        payment_status: 'Unpaid',
        paid_amount: 0,
        production_stage: autoGenerateJob ? 'Fabric' : 'Order Confirmed',
        job_no: '',
        created_by: activeUser,
        created_at: new Date().toISOString()
    };

    orders.unshift(newOrder);
    saveOrdersList(orders);
    currentDraftSalesNo = computeNextSalesNumber(false);
    syncOrderToSupabase(newOrder);

    if (window.ContactsModule && typeof window.ContactsModule.updateCustomerArBalance === 'function') {
        window.ContactsModule.updateCustomerArBalance(newOrder.customer_card_id, newOrder.total_amount, true);
    }

    if (autoGenerateJob) {
        let firstJob = null;
        for (let i = 0; i < itemsToSave.length; i++) {
            const j = generateJobSheetForOrder(newOrder.id, false, i);
            if (i === 0) firstJob = j;
        }
        activeOrdersTab = 'order-list';
        renderOrdersModule();
        window.scrollTo({ top: 0, behavior: 'smooth' });
        if (firstJob) openJobSheetModal(firstJob, newOrder, itemsToSave[0]);
    } else {
        activeOrdersTab = 'order-list';
        renderOrdersModule();
        window.scrollTo({ top: 0, behavior: 'smooth' });
        window.dispatchEvent(new CustomEvent('erp-data-changed', { detail: { source: 'orders' } }));
    }
    return newOrder;
}

function acceptPortalOrderAsErpOrder(orderId, autoGenerateJob = false) {
    const orders = getOrdersList();
    const ord = orders.find(o => o.id === orderId || o.order_no === orderId);
    if (!ord) return null;

    ord.doc_type = 'ORDER';
    if (!ord.ordered_at) {
        ord.ordered_at = new Date().toISOString();
    }
    ord.portal_status = 'Approved';
    if (!ord.production_stage || ord.production_stage === 'Pending') {
        ord.production_stage = 'Order Confirmed';
    }
    saveOrdersList(orders);
    if (window.ERPState && typeof window.ERPState.updateOrder === 'function') {
        window.ERPState.updateOrder(ord.id, {
            doc_type: 'ORDER',
            ordered_at: ord.ordered_at,
            portal_status: 'Approved',
            production_stage: ord.production_stage
        });
    }
    syncOrderToSupabase(ord);

    lastSavedOrderBanner = {
        sales_no: ord.sales_no || ord.order_no,
        doc_type: 'ORDER',
        customer_name: ord.customer_name,
        total_amount: ord.total_amount,
        item_count: Array.isArray(ord.items) && ord.items.length > 0 ? ord.items.length : 1,
        saved_at: new Date().toISOString()
    };

    if (autoGenerateJob) {
        return generateJobSheetForOrder(ord.id, true, null);
    }

    renderOrdersModule();
    window.dispatchEvent(new CustomEvent('erp-data-changed', { detail: { source: 'orders' } }));
    return ord;
}

function openSalesOrderDetailModal(orderId) {
    const orders = getOrdersList();
    const ord = orders.find(o => matchOrderRecord(o, orderId));
    if (!ord) return;

    let modal = document.getElementById('salesOrderDetailModal');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'salesOrderDetailModal';
        modal.className = 'modal-backdrop hidden';
        modal.style.zIndex = '1500';
        document.body.appendChild(modal);
    }

    const docTheme = getDocTypeTheme(ord.doc_type || 'QUOTE');
    const items = (Array.isArray(ord.items) && ord.items.length > 0) ? ord.items : [ord];
    const fmt = (n) => Number(n || 0).toLocaleString('en-AU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

    modal.innerHTML = `
        <div class="modal modal-xl" style="max-width:860px; max-height:90vh; overflow-y:auto;">
            <div class="modal-header" style="background:#0f172a; color:#fff;">
                <div class="modal-title-wrap" style="display:flex; align-items:center; gap:10px;">
                    <h3 style="color:#fff; margin:0;">${tOrders('SALES REGISTER DETAIL VIEW', '세일즈 등록 상세 내역 확인')}</h3>
                    <span class="card-id-pill" style="background:${docTheme.bg}; color:${docTheme.fg}; border:1px solid ${docTheme.border};">${escapeOrdersHtml(ord.sales_no || ord.order_no)} (${escapeOrdersHtml(docTheme.code)})</span>
                </div>
                <button type="button" class="btn-close" id="btnCloseSalesDetailModal" style="color:#fff; font-size:18px;">✕</button>
            </div>
            <div class="modal-body" style="padding:18px 22px;">
                <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:12px; background:#f8fafc; border:1px solid #cbd5e1; border-radius:8px; padding:12px 14px; margin-bottom:16px; font-size:12.5px;">
                    <div>
                        <small style="color:#64748b; display:block;">${tOrders('Customer / Card ID', '고객사 / Card ID')}</small>
                        <strong style="font-size:14px; color:#0f172a;">${escapeOrdersHtml(ord.customer_name)} (${escapeOrdersHtml(ord.customer_card_id || '-')})</strong>
                        <div style="color:#475569; margin-top:2px;">${tOrders('Order By:', '주문자:')} ${escapeOrdersHtml(ord.order_by || '-')}</div>
                    </div>
                    <div>
                        <small style="color:#64748b; display:block;">${tOrders('Sales# / PO Reference', 'Sales# / 고객 PO 번호')}</small>
                        <strong style="font-size:14px; color:#1d4ed8;">${escapeOrdersHtml(ord.sales_no || ord.order_no)}</strong>
                        <div style="color:#475569; margin-top:2px;">PO#: <strong>${escapeOrdersHtml(ord.po_reference || '-')}</strong> · Source: <strong>${escapeOrdersHtml(ord.source || 'Internal')}</strong></div>
                    </div>
                    <div>
                        <small style="color:#64748b; display:block;">${tOrders('Order Date, Dispatch & Shipping', '주문일자, 수령 방식 및 배송지')}</small>
                        <strong>${escapeOrdersHtml(ord.order_date || new Date(ord.created_at || Date.now()).toLocaleDateString('en-AU'))}</strong>
                        ${ord.dispatch_type ? `<span style="margin-left:6px; background:#eff6ff; color:#1d4ed8; border:1px solid #bfdbfe; padding:1px 8px; border-radius:999px; font-size:11.5px; font-weight:800;">${ord.dispatch_type === 'Delivery' ? '🚚' : '🏭'} ${escapeOrdersHtml(ord.dispatch_type)}</span>` : ''}
                        <div style="color:#475569; margin-top:2px;">${escapeOrdersHtml(ord.ship_to || '-')}</div>
                    </div>
                </div>

                <div class="panel-header" style="margin-bottom:8px;">${tOrders('REGISTERED PRODUCT LINE ITEMS', '등록된 제품 상세 사양 목록')} (${items.length})</div>
                <table class="erp-table" style="font-size:12px; margin-bottom:16px; border:1px solid #cbd5e1;">
                    <thead>
                        <tr>
                            <th>#</th>
                            <th>Product &amp; Model</th>
                            <th>Dimensions (W × D)</th>
                            <th>Color / Fabric / Motor / Options</th>
                            <th class="text-center">Qty</th>
                            <th class="text-center">Disc</th>
                            <th class="text-right">Total ($AUD)</th>
                            <th>Work Direction</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${items.map((it, idx) => `
                            <tr>
                                <td><strong>#${idx + 1}</strong></td>
                                <td>
                                    <strong style="color:#1e40af;">${escapeOrdersHtml(it.product_code)}</strong>
                                    <div style="font-size:11.5px; color:#334155;">${escapeOrdersHtml(it.product_model || it.product_code)}</div>
                                </td>
                                <td style="font-family:Consolas,monospace; font-weight:700;">
                                    ${it.width_mm} × ${it.drop_mm} mm
                                    ${it.arm_length_summary ? `<div style="font-size:11px; color:#1d4ed8; font-weight:700; margin-top:2px;">${escapeOrdersHtml(it.arm_length_summary)}</div>` : ''}
                                    ${it.overhang_summary ? `<div style="font-size:11px; color:#0369a1; font-weight:700; margin-top:2px;">${escapeOrdersHtml(it.overhang_summary)}</div>` : ''}
                                    ${it.oztech_module_widths_summary ? `<div style="font-size:11px; color:#4f46e5; font-weight:700; margin-top:2px;">Module: ${escapeOrdersHtml(it.oztech_module_widths_summary)}</div>` : ''}
                                    ${it.height_summary ? `<div style="font-size:11px; color:#1d4ed8; font-weight:700; margin-top:2px;">${escapeOrdersHtml(it.height_summary)}</div>` : ''}
                                    ${Number(it.excluded_post_qty) > 0 ? `<div style="font-size:11px; color:#059669; font-weight:700; margin-top:2px;">Excluded Posts: -${Number(it.excluded_post_qty)} EA</div>` : ''}
                                </td>
                                <td>
                                    <div>Frame: <strong>${escapeOrdersHtml(it.frame_color || '-')}</strong> · Control: <strong>${escapeOrdersHtml(it.control_side || '-')}</strong></div>
                                    <div style="color:#475569;">Fabric: ${escapeOrdersHtml(it.fabric_spec || '-')}</div>
                                    ${it.valance_summary ? `<div style="color:#1d4ed8; font-weight:700;">${escapeOrdersHtml(it.valance_summary)}</div>` : ''}
                                    ${it.fabric_tray === 'yes' ? `<div style="color:#0369a1; font-weight:700;">Fabric Tray: Included</div>` : ''}
                                    <div style="color:#0284c7;">Motor: ${escapeOrdersHtml(it.motor_type || '-')}</div>
                                    ${it.led_summary && it.led_summary !== 'No LED' ? `<div style="color:#1d4ed8; font-weight:700;">LED: ${escapeOrdersHtml(it.led_summary)}</div>` : ''}
                                    ${it.brackets_summary ? `<div style="color:#334155;">Brackets: ${escapeOrdersHtml(it.brackets_summary)}</div>` : ''}
                                    ${it.sensors_summary ? `<div style="color:#334155;">Sensors: ${escapeOrdersHtml(it.sensors_summary)}</div>` : ''}
                                    ${it.notes ? `<div style="color:#b45309; font-weight:600;">Note: ${escapeOrdersHtml(it.notes)}</div>` : ''}
                                </td>
                                <td class="text-center"><strong>${it.qty || 1} EA</strong></td>
                                <td class="text-center"><span class="disc-tag">${Number(it.discount_percent ?? ord.discount_percent ?? 0)}%</span></td>
                                <td class="text-right"><strong>$${fmt(it.total_amount ?? ord.total_amount)}</strong></td>
                                <td>
                                    ${(it.job_no || (!Array.isArray(ord.items) && ord.job_no))
                                        ? `<span class="card-id-code" style="background:#ecfdf5; color:#047857;">${escapeOrdersHtml(it.job_no || ord.job_no)}</span>`
                                        : `<span class="badge" style="background:#fef3c7; color:#b45309;">${tOrders('Unissued', '미발행')}</span>`
                                    }
                                </td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>

                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; background:#f8fafc; border:1px solid #cbd5e1; border-radius:8px; padding:12px 16px;">
                    <div style="font-size:13px;">
                        ${tOrders('Payment Status:', '결제 상태:')} <strong>${escapeOrdersHtml(ord.payment_status || 'Unpaid')}</strong>
                        · ${tOrders('Ex-GST Subtotal:', '공급가액:')} <strong>$${fmt(ord.subtotal)}</strong>
                        · ${tOrders('GST (10%):', '부가세:')} <strong>$${fmt(ord.gst)}</strong>
                    </div>
                    <div style="font-size:16px; font-weight:800; color:#1d4ed8;">
                        ${tOrders('Grand Total (Inc. GST):', '총 합계 금액:')} $${fmt(ord.total_amount)} AUD
                    </div>
                </div>
            </div>
            <div class="modal-footer-full" style="padding:12px 22px; border-top:1px solid #e2e8f0; display:flex; justify-content:flex-end; gap:8px;">
                <button type="button" class="btn btn-secondary" id="btnEditFromSalesDetail" data-order-id="${ord.id}">✏️ ${tOrders('Edit This Sales Record', '이 세일즈 내역 수정')}</button>
                <button type="button" class="btn btn-primary" id="btnCloseSalesDetailFooter">${tOrders('Close', '닫기')}</button>
            </div>
        </div>
    `;

    modal.classList.remove('hidden');

    const closeModal = () => modal.classList.add('hidden');
    document.getElementById('btnCloseSalesDetailModal')?.addEventListener('click', closeModal);
    document.getElementById('btnCloseSalesDetailFooter')?.addEventListener('click', closeModal);
    document.getElementById('btnEditFromSalesDetail')?.addEventListener('click', () => {
        closeModal();
        startEditExistingOrder(ord.id);
    });
}

function generateNextWorkDirectionNo(jobsList = [], ordersList = []) {
    if (window.ERPState && typeof window.ERPState.generateNextJobNo === 'function') {
        return window.ERPState.generateNextJobNo();
    }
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

    (jobsList || []).forEach(j => checkCode(j?.job_no));
    (ordersList || []).forEach(o => {
        if (o?.job_no) String(o.job_no).split(',').forEach(part => checkCode(part));
        if (Array.isArray(o?.items)) o.items.forEach(it => checkCode(it?.job_no));
    });

    const nextSeq = maxSeq + 1;
    const nextLetterIdx = Math.min(25, Math.floor(nextSeq / 9999));
    const nextNum = (nextSeq % 9999) + 1;
    const letterChar = String.fromCharCode(65 + nextLetterIdx);
    return `${yy}GS${letterChar}${String(nextNum).padStart(4, '0')}`;
}

function matchOrderRecord(o, key) {
    if (!o || key === undefined || key === null || key === '') return false;
    const k = String(key).trim();
    return (o.id !== undefined && o.id !== null && String(o.id) === k)
        || (o.order_no && String(o.order_no).trim() === k)
        || (o.sales_no && String(o.sales_no).trim() === k);
}

function generateJobSheetForOrder(orderId, openModalImmediately = true, itemIndex = null) {
    const parsedIdx = (itemIndex !== undefined && itemIndex !== null && itemIndex !== '')
        ? parseInt(itemIndex, 10)
        : null;

    const allOrdersCheck = getOrdersList();
    const checkOrder = allOrdersCheck.find(o => matchOrderRecord(o, orderId));
    const checkDocType = checkOrder ? String(checkOrder.doc_type || 'QUOTE').trim().toUpperCase() : '';
    if (checkOrder && checkOrder.source !== 'Portal' && !['ORDER', 'INVOICE'].includes(checkDocType)) {
        alert(tOrders(
            'Work Direction can only be generated when Order Type is set to ORDER (or INVOICE). Please click [Edit] to change the type to ORDER first.',
            '작업지시서(Work Direction)는 ORDER (또는 INVOICE) 상태인 오더에 대해서만 생성할 수 있습니다. [수정(Edit)] 버튼을 눌러 ORDER로 변경해주세요.'
        ));
        return null;
    }

    if (window.ERPState && typeof window.ERPState.generateJobFromOrder === 'function') {
        let orders = window.ERPState.getOrders();
        let order = orders.find(o => matchOrderRecord(o, orderId));
        if (!order && typeof window.ERPState.reloadFromStorage === 'function') {
            window.ERPState.reloadFromStorage();
            orders = window.ERPState.getOrders();
            order = orders.find(o => matchOrderRecord(o, orderId));
        }
        if (!order && checkOrder) {
            // Ensure cloud-loaded or newly synced order is registered in ERPState before generating W/D
            if (!checkOrder.id) checkOrder.id = 'ord-' + Date.now();
            window.ERPState.orders = Array.isArray(window.ERPState.orders) ? window.ERPState.orders : [];
            window.ERPState.orders.unshift(checkOrder);
            order = checkOrder;
        }

        if (order) {
            const targetItem = (Array.isArray(order.items) && parsedIdx !== null && order.items[parsedIdx])
                ? order.items[parsedIdx]
                : null;

            let createdJob = null;
            try {
                if (order.source === 'Portal' && order.portal_status !== 'Approved' && typeof window.ERPState.approvePortalOrder === 'function') {
                    const res = window.ERPState.approvePortalOrder(order.id ?? order.order_no, true);
                    createdJob = res ? res.job : null;
                } else {
                    createdJob = window.ERPState.generateJobFromOrder(order, { itemIndex: parsedIdx });
                }
            } catch (err) {
                console.error('[OrdersModule] ERPState.generateJobFromOrder error, falling back:', err);
            }

            if (createdJob) {
                order.updated_at = new Date().toISOString();
                createdJob.updated_at = new Date().toISOString();
                saveOrdersList(window.ERPState.getOrders());
                saveJobsList(window.ERPState.getJobs());
                syncJobToSupabase(createdJob);
                syncOrderToSupabase(order);
                renderOrdersModule();
                window.dispatchEvent(new CustomEvent('erp-data-changed', { detail: { source: 'orders-jobsheet', job_no: createdJob.job_no } }));
                if (openModalImmediately) {
                    openJobSheetModal(createdJob, order, targetItem);
                }
                return createdJob;
            }
        }
    }

    const orders = getOrdersList();
    const order = orders.find(o => matchOrderRecord(o, orderId));
    if (!order) return null;

    const hasItems = Array.isArray(order.items) && order.items.length > 0;
    const effIdx = parsedIdx !== null ? parsedIdx : (hasItems ? 0 : null);
    const targetItem = (hasItems && effIdx !== null && order.items[effIdx]) ? order.items[effIdx] : null;
    const specSource = targetItem || order;
    const itemOrderNo = (targetItem && order.items.length > 1)
        ? `${order.order_no}-#${effIdx + 1}`
        : order.order_no;

    const jobs = getJobsList();
    const ordNoUpperFallback = String(order.order_no || order.sales_no || '').trim().toUpperCase();
    const isMultiFallback = Array.isArray(order.items) && order.items.length > 1;
    let existingJob = jobs.find(j => {
        if (!j) return false;
        const jOrdUpper = String(j.order_no || '').trim().toUpperCase();
        const jSalesUpper = String(j.sales_no || '').trim().toUpperCase();
        const jBaseUpper = jOrdUpper.replace(/-#\d+$/i, '').trim();
        if (targetItem) {
            if (targetItem.job_no && j.job_no === targetItem.job_no) return true;
            if (j.order_id !== undefined && order.id !== undefined && String(j.order_id) === String(order.id) && Number(j.item_index) === effIdx) return true;
            if (isMultiFallback) {
                return jOrdUpper === String(itemOrderNo || '').trim().toUpperCase()
                    || ((jBaseUpper === ordNoUpperFallback || jSalesUpper === ordNoUpperFallback) && Number(j.item_index) === effIdx);
            }
            return Boolean(ordNoUpperFallback) && (jOrdUpper === ordNoUpperFallback || jBaseUpper === ordNoUpperFallback || jSalesUpper === ordNoUpperFallback);
        }
        return (j.order_id !== undefined && order.id !== undefined && String(j.order_id) === String(order.id))
            || (ordNoUpperFallback && (jOrdUpper === ordNoUpperFallback || jBaseUpper === ordNoUpperFallback || jSalesUpper === ordNoUpperFallback))
            || (order.job_no && j.job_no === order.job_no);
    });

    if (!existingJob) {
        const jobNo = generateNextWorkDirectionNo(jobs, orders);
        const activeUser = (window.ERPApp && window.ERPApp.getActiveEmployee)
            ? window.ERPApp.getActiveEmployee().name
            : 'Minsoo Kim';
        const nowStr = new Date().toLocaleString('en-AU');

        const rawIssueDt = order.order_date ? new Date(String(order.order_date).slice(0, 10) + 'T00:00:00') : new Date();
        const due = isNaN(rawIssueDt.getTime()) ? new Date() : rawIssueDt;
        due.setDate(due.getDate() + 21); // Default Due Date: Issue Date + 3 Weeks
        const dueYmdStr = `${due.getFullYear()}-${String(due.getMonth() + 1).padStart(2, '0')}-${String(due.getDate()).padStart(2, '0')}`;

        existingJob = {
            id: 'job-' + Date.now() + '-' + Math.random().toString(36).slice(2, 5),
            job_no: jobNo,
            order_id: order.id,
            order_no: itemOrderNo,
            sales_no: order.sales_no || order.order_no,
            po_reference: order.po_reference || specSource.po_reference || '',
            item_index: targetItem ? effIdx : 0,
            item_no: targetItem ? (effIdx + 1) : 1,
            customer_card_id: order.customer_card_id,
            customer_name: order.customer_name,
            product_code: specSource.product_code,
            product_model: specSource.product_model || '',
            width_mm: specSource.width_mm,
            drop_mm: specSource.drop_mm,
            front_height_mm: specSource.front_height_mm ?? null,
            back_height_mm: specSource.back_height_mm ?? null,
            height_mm: specSource.height_mm ?? null,
            height_summary: specSource.height_summary || '',
            oztech_module: specSource.oztech_module || order.oztech_module || '',
            oztech_module_size_mode: specSource.oztech_module_size_mode || order.oztech_module_size_mode || '',
            oztech_module_widths: Array.isArray(specSource.oztech_module_widths)
                ? [...specSource.oztech_module_widths]
                : (Array.isArray(order.oztech_module_widths) ? [...order.oztech_module_widths] : []),
            oztech_module_widths_summary: specSource.oztech_module_widths_summary || order.oztech_module_widths_summary || '',
            excluded_post_qty: Number(specSource.excluded_post_qty ?? order.excluded_post_qty ?? 0) || 0,
            overhang_left_mm: specSource.overhang_left_mm ?? 0,
            overhang_right_mm: specSource.overhang_right_mm ?? 0,
            overhang_summary: specSource.overhang_summary || '',
            arm_length_mm: specSource.arm_length_mm ?? null,
            arm_length_summary: specSource.arm_length_summary || '',
            valance_enabled: Boolean(specSource.valance_enabled),
            valance_type: specSource.valance_type || '',
            valance_length_mm: specSource.valance_length_mm ?? null,
            valance_summary: specSource.valance_summary || '',
            fabric_tray: specSource.fabric_tray || '',
            fabric_tray_summary: specSource.fabric_tray_summary || '',
            dispatch_type: order.dispatch_type || specSource.dispatch_type || '',
            frame_color: specSource.frame_color,
            fabric_spec: specSource.fabric_spec,
            motor_type: specSource.motor_type,
            control_side: specSource.control_side,
            selected_brackets: Array.isArray(specSource.selected_brackets)
                ? specSource.selected_brackets
                : (Array.isArray(order.selected_brackets) ? order.selected_brackets : []),
            brackets_summary: specSource.brackets_summary || '',
            sensors_summary: specSource.sensors_summary || '',
            led_summary: specSource.led_summary || '',
            notes: specSource.notes || '',
            qty: specSource.qty,
            current_stage: 'Fabric',
            active_stages: ['Fabric', 'Cutting'],
            assigned_worker: activeUser,
            has_issue: false,
            issue_description: '',
            bom_deducted: false,
            due_date: dueYmdStr,
            created_at: new Date().toISOString(),
            stage_history: [
                {
                    stage: 'Fabric & Cutting',
                    active_stages: ['Fabric', 'Cutting'],
                    worker: activeUser,
                    by: activeUser,
                    timestamp: nowStr,
                    at: nowStr,
                    note: `Work Direction ${jobNo} issued simultaneously to 1. Fabric & 2. Cutting`
                }
            ]
        };

        const deductedParts = performBomInventoryDeduction(existingJob, specSource);
        existingJob.bom_deducted = true;
        existingJob.deducted_bom_items = deductedParts;

        jobs.unshift(existingJob);
        saveJobsList(jobs);

        if (targetItem) {
            targetItem.job_no = jobNo;
            targetItem.production_stage = 'Fabric & Cutting';
            targetItem.active_stages = ['Fabric', 'Cutting'];
            order.job_no = order.items.map(it => it.job_no).filter(Boolean).join(', ');
        } else {
            order.job_no = jobNo;
        }
        order.portal_status = 'Approved';
        order.production_stage = 'Fabric';
        order.updated_at = new Date().toISOString();
        existingJob.updated_at = new Date().toISOString();
        saveOrdersList(orders);
        syncJobToSupabase(existingJob);
        syncOrderToSupabase(order);
    }

    renderOrdersModule();
    window.dispatchEvent(new CustomEvent('erp-data-changed', { detail: { source: 'orders-jobsheet', job_no: existingJob.job_no } }));

    if (openModalImmediately) {
        openJobSheetModal(existingJob, order, targetItem);
    }
    return existingJob;
}

let activeModalWorkDirectionCtx = null;

function openJobSheetModal(job, order = null, itemObj = null) {
    if (!job) return;

    if (!order) {
        const orders = getOrdersList();
        order = orders.find(o => o.order_no === job.order_no || o.sales_no === job.sales_no || o.id === job.order_id) || job;
    }

    const spec = itemObj || (Array.isArray(order?.items) && job.item_index !== undefined ? order.items[job.item_index] : null) || job || order;

    // Open Work Direction in a dedicated new browser tab so multiple sheets can be viewed simultaneously
    if (window.ERPWorkDirection && typeof window.ERPWorkDirection.openWorkDirectionInNewTab === 'function') {
        if (window.ERPWorkDirection.openWorkDirectionInNewTab(job, order, spec)) {
            return;
        }
    }

    const modal = document.getElementById('jobSheetModal');
    const badge = document.getElementById('jobSheetModalBadge');
    const body = document.getElementById('jobSheetModalBody');
    if (!modal || !body) return;

    activeModalWorkDirectionCtx = { job, order, itemObj: spec };

    if (badge) badge.textContent = job.job_no;

    if (window.ERPWorkDirection && typeof window.ERPWorkDirection.mountWorkDirectionIntoContainer === 'function') {
        window.ERPWorkDirection.mountWorkDirectionIntoContainer(body, job, order, spec);
        modal.classList.remove('hidden');
        if (window.lucide) lucide.createIcons();
        return;
    }

    const widthMm = Number(job.width_mm || spec.width_mm || 4000);
    const dropMm = Number(job.drop_mm || spec.drop_mm || 3000);
    const tubeCutMm = widthMm - 35;
    const frontBarCutMm = widthMm - 42;
    const fabricCutWidthMm = widthMm - 50;
    const fabricCutDropMm = dropMm + 150;

    const rawBomItems = (Array.isArray(job.bom_deduction_summary) && job.bom_deduction_summary.length > 0)
        ? job.bom_deduction_summary
        : (job.deducted_bom_items || calculateBomRequirements(job));
    const bomItems = rawBomItems.map(item => ({
        sku: item.sku || '-',
        name: item.name || item.part_name || 'Part',
        category: item.category || 'Factory BOM Part',
        qty_required: item.deducted_qty ?? item.qty_required ?? item.required_qty ?? 1,
        unit: item.unit || 'ea'
    }));

    const activeJobStages = Array.isArray(job.active_stages) && job.active_stages.length > 0
        ? job.active_stages
        : (job.current_stage === 'Fabric' ? ['Fabric', 'Cutting'] : [job.current_stage]);
    const stagesHtml = PRODUCTION_STAGES.map(st => {
        const isCurrent = activeJobStages.includes(st.key) || st.key === job.current_stage;
        return `
            <div style="flex:1; text-align:center; padding:7px 6px; border-radius:6px; font-size:11.5px; font-weight:700; border:1px solid ${isCurrent ? '#2563eb' : '#cbd5e1'}; background:${isCurrent ? '#2563eb' : '#f8fafc'}; color:${isCurrent ? '#fff' : '#475569'};">
                ${tOrders(st.label, st.label_ko || st.label)}
            </div>
        `;
    }).join('');

    body.innerHTML = `
        <div class="job-sheet-paper" style="border:2px solid #0f172a; border-radius:8px; padding:18px; background:#fff;">
            <div class="job-sheet-header" style="display:flex; justify-content:space-between; align-items:flex-start; border-bottom:2px solid #0f172a; padding-bottom:12px; margin-bottom:14px;">
                <div>
                    <div style="font-size:11px; font-weight:700; color:#2563eb; letter-spacing:1px;">GSWORLD AUSTRALIAN FACTORY PRODUCTION SYSTEM</div>
                    <h2 style="font-size:20px; font-weight:800; margin-top:2px;">WORK DIRECTION / FACTORY JOB SHEET ${job.item_no ? `(PRODUCT #${job.item_no})` : ''}</h2>
                    <div style="font-size:12.5px; color:#475569; margin-top:3px;">
                        Sales# / Ref: <strong>${escapeOrdersHtml(job.order_no)}</strong> · Customer: <strong>${escapeOrdersHtml(job.customer_name)} (${escapeOrdersHtml(job.customer_card_id || '-')})</strong>
                    </div>
                </div>
                <div class="job-sheet-barcode" style="text-align:right; background:#f8fafc; border:1px solid #94a3b8; padding:8px 14px; border-radius:6px;">
                    <div style="font-family:Consolas, monospace; font-size:17px; font-weight:800; color:#0f172a; letter-spacing:1.5px;">||| |||| ||| ${escapeOrdersHtml(job.job_no)}</div>
                    <small style="color:#475569;">${tOrders('Due Date:', '출고예정일:')} <strong>${escapeOrdersHtml(job.due_date || '-')}</strong></small>
                </div>
            </div>

            <!-- 6-Stage Pipeline Indicator -->
            <div style="margin-bottom:14px;">
                <div style="font-size:12px; font-weight:700; color:#334155; margin-bottom:6px;">${tOrders('Current Stage (6-Stage Factory Pipeline):', '현재 공정 단계 (6-Stage Factory Pipeline):')}</div>
                <div style="display:flex; gap:6px;">
                    ${stagesHtml}
                </div>
            </div>

            <!-- Main Product & Cutting Specifications -->
            <div class="job-sheet-specs-grid" style="display:grid; grid-template-columns: repeat(4, 1fr); gap:10px; margin-bottom:14px;">
                <div class="job-sheet-spec-box" style="background:#eff6ff; border:1px solid #93c5fd; padding:10px; border-radius:6px;">
                    <small style="color:#1e40af; font-weight:700; display:block;">PRODUCT LINE</small>
                    <strong style="font-size:15px; color:#1e3a8a;">${escapeOrdersHtml(job.product_model || spec.product_model || job.product_code)} × ${job.qty} EA</strong>
                </div>
                <div class="job-sheet-spec-box" style="background:#f8fafc; border:1px solid #cbd5e1; padding:10px; border-radius:6px;">
                    <small style="color:#475569; font-weight:700; display:block;">FINISHED SIZE (W × D)</small>
                    <strong style="font-size:16px; color:#0f172a;">${widthMm} × ${dropMm} mm</strong>
                    ${(job.arm_length_summary || spec.arm_length_summary || ((job.product_code || spec.product_code) === 'FAA' ? `Arm Length: ${Math.max(0, dropMm - 100)}mm` : '')) ? `<div style="font-size:11.5px; color:#1d4ed8; font-weight:700; margin-top:2px;">${escapeOrdersHtml(job.arm_length_summary || spec.arm_length_summary || `Arm Length: ${Math.max(0, dropMm - 100)}mm`)}</div>` : ''}
                    ${(job.overhang_summary || spec.overhang_summary) ? `<div style="font-size:11.5px; color:#0369a1; font-weight:700; margin-top:2px;">${escapeOrdersHtml(job.overhang_summary || spec.overhang_summary)}</div>` : ''}
                    ${(job.height_summary || spec.height_summary) ? `<div style="font-size:11.5px; color:#1d4ed8; font-weight:700; margin-top:2px;">${escapeOrdersHtml(job.height_summary || spec.height_summary)}</div>` : ''}
                </div>
                <div class="job-sheet-spec-box" style="background:#f8fafc; border:1px solid #cbd5e1; padding:10px; border-radius:6px;">
                    <small style="color:#475569; font-weight:700; display:block;">FRAME / POWDER COAT</small>
                    <strong style="font-size:13px; color:#0f172a;">${escapeOrdersHtml(job.frame_color)}</strong>
                </div>
                <div class="job-sheet-spec-box" style="background:#f8fafc; border:1px solid #cbd5e1; padding:10px; border-radius:6px;">
                    <small style="color:#475569; font-weight:700; display:block;">MOTOR &amp; CONTROL SIDE</small>
                    <strong style="font-size:12.5px; color:#0f172a;">${escapeOrdersHtml(job.control_side)} / ${escapeOrdersHtml(job.motor_type)}</strong>
                </div>
            </div>

            <!-- Factory Cutting Dimensions Box -->
            <div style="background:#fffbeb; border:1px solid #fde68a; border-radius:6px; padding:12px; margin-bottom:14px;">
                <div style="font-weight:800; font-size:13px; color:#92400e; margin-bottom:6px;">${tOrders('[Factory Cutting & Fabrication Specifications]', '[공장 재단/절단 정밀 치수 (Cutting & Fabrication Specs)]')}</div>
                <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:10px; font-size:12.5px;">
                    <div>• Top Tube / Cassette Cut: <strong>${tubeCutMm} mm</strong> (W - 35mm)</div>
                    <div>• Front Bar / Bottom Rail Cut: <strong>${frontBarCutMm} mm</strong> (W - 42mm)</div>
                    <div>• Fabric / Blade Cut Spec: <strong>${fabricCutWidthMm} × ${fabricCutDropMm} mm</strong></div>
                </div>
                <div style="margin-top:6px; font-size:12.5px; color:#78350f;">
                    • Fabric / Blade Material: <strong>${escapeOrdersHtml(job.fabric_spec)}</strong>
                    ${(spec.brackets_summary || order?.brackets_summary) ? ` · <strong>Brackets: ${escapeOrdersHtml(spec.brackets_summary || order.brackets_summary)}</strong>` : ''}
                    ${(spec.sensors_summary || order?.sensors_summary) ? ` · <strong>Sensors/Remotes: ${escapeOrdersHtml(spec.sensors_summary || order.sensors_summary)}</strong>` : ''}
                    ${(spec.led_summary || order?.led_summary) && (spec.led_summary || order?.led_summary) !== 'No LED' ? ` · <strong>LED: ${escapeOrdersHtml(spec.led_summary || order.led_summary)}</strong>` : ''}
                    ${(spec.notes || order?.notes) ? ` · <strong>Notes: ${escapeOrdersHtml(spec.notes || order.notes)}</strong>` : ''}
                </div>
            </div>

            <!-- Auto-Deducted BOM Parts Table -->
            <div>
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
                    <span style="font-weight:800; font-size:13px; color:#0f172a;">${tOrders('[Auto-Deducted BOM Inventory Parts]', '[재고 자동 차감 완료 BOM 부품 내역]')}</span>
                    <span class="badge" style="background:#dcfce7; color:#15803d; font-weight:700;">✓ Inventory BOM Auto-Deducted</span>
                </div>
                <table class="erp-table" style="font-size:12px;">
                    <thead>
                        <tr>
                            <th>SKU</th>
                            <th>Part Name</th>
                            <th>Category</th>
                            <th class="text-right">Deducted Qty</th>
                            <th class="text-center">Status</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${bomItems.map(item => `
                            <tr>
                                <td><code>${escapeOrdersHtml(item.sku)}</code></td>
                                <td><strong>${escapeOrdersHtml(item.name)}</strong></td>
                                <td>${escapeOrdersHtml(item.category)}</td>
                                <td class="text-right" style="font-weight:700; color:#dc2626;">-${item.qty_required} ${escapeOrdersHtml(item.unit)}</td>
                                <td class="text-center"><span class="badge" style="background:#ecfdf5; color:#047857;">${tOrders('Deducted', '차감완료')}</span></td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        </div>
    `;

    modal.classList.remove('hidden');
    if (window.lucide) lucide.createIcons();
}

// ============================================================
// Bind Orders Events
// ============================================================
function bindOrdersEvents() {
    const container = document.getElementById('view-orders');
    if (!container) return;

    container.querySelectorAll('.sub-tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            activeOrdersTab = btn.dataset.tab;
            renderOrdersModule();
        });
    });

    const btnSwitchToNewOrder = document.getElementById('btnSwitchToNewOrder');
    if (btnSwitchToNewOrder) {
        btnSwitchToNewOrder.addEventListener('click', () => {
            confirmAndResetToNewOrder();
        });
    }

    // ------------------------------------------------------------
    // Customer Entry Box Events (Search / Autocomplete / Find Modal)
    // ------------------------------------------------------------
    const custSearchInput = document.getElementById('ordCustomerSearchInput');
    const custAutoList = document.getElementById('ordCustomerAutocompleteList');
    const custSelect = document.getElementById('ordCustomerSelect');
    const btnFindCustomer = document.getElementById('btnFindCustomer');
    const finderModal = document.getElementById('customerFinderModal');
    const btnCloseCustomerFinder = document.getElementById('btnCloseCustomerFinder');
    const finderSearchInput = document.getElementById('customerFinderSearchInput');
    const finderTableBody = document.getElementById('customerFinderTableBody');
    const ordDocType = document.getElementById('ordDocType');
    const ordDateInput = document.getElementById('ordDateInput');
    const ordInvoiceDateDisplay = document.getElementById('ordInvoiceDateDisplay');
    const btnAddNewOrder = document.getElementById('btnAddNewOrder');

    if (custSearchInput) {
        custSearchInput.addEventListener('focus', () => {
            renderCustomerAutocompleteDropdown(custSearchInput.value);
        });
        custSearchInput.addEventListener('input', (e) => {
            const val = e.target.value;
            renderCustomerAutocompleteDropdown(val);
            // If exact match with a Customer contact name, auto-select; otherwise clear until selected
            const exact = getOnlyCustomerContacts().find(c => (c.name || '').toLowerCase() === val.trim().toLowerCase());
            if (exact) {
                applySelectedCustomerToOrderForm(exact);
            } else if (custSelect) {
                custSelect.value = '';
                const cfnoInput = document.getElementById('ordCfno');
                const typeInput = document.getElementById('ordAddressType');
                if (cfnoInput) cfnoInput.value = '';
                if (typeInput) typeInput.value = '';
                recalculateNewOrderForm('customer');
            }
        });
        custSearchInput.addEventListener('blur', () => {
            setTimeout(() => {
                if (custAutoList) custAutoList.classList.add('hidden');
            }, 180);
        });
    }

    if (custAutoList) {
        const handleSelectFromAuto = (e) => {
            const item = e.target.closest('.cust-auto-item');
            if (!item) return;
            e.preventDefault();
            e.stopPropagation();
            const cardId = item.dataset.cardId;
            if (cardId) {
                applySelectedCustomerToOrderForm(cardId);
            }
        };
        custAutoList.addEventListener('mousedown', handleSelectFromAuto);
        custAutoList.addEventListener('click', handleSelectFromAuto);
    }

    if (btnFindCustomer) {
        btnFindCustomer.addEventListener('click', () => {
            openCustomerFinderModal();
        });
    }

    if (btnCloseCustomerFinder && finderModal) {
        btnCloseCustomerFinder.addEventListener('click', () => {
            finderModal.classList.add('hidden');
        });
        finderModal.addEventListener('click', (e) => {
            if (e.target === finderModal) finderModal.classList.add('hidden');
        });
    }

    if (finderSearchInput) {
        finderSearchInput.addEventListener('input', (e) => {
            renderCustomerFinderTable(e.target.value);
        });
    }

    if (finderTableBody) {
        finderTableBody.addEventListener('click', (e) => {
            const btn = e.target.closest('.btn-select-finder-customer');
            const row = e.target.closest('.finder-cust-row');
            const cardId = (btn && btn.dataset.cardId) || (row && row.dataset.cardId);
            if (cardId) {
                applySelectedCustomerToOrderForm(cardId);
                if (finderModal) finderModal.classList.add('hidden');
            }
        });
    }

    const btnCancelEditOrder = document.getElementById('btnCancelEditOrder');
    if (btnCancelEditOrder) {
        btnCancelEditOrder.addEventListener('click', () => {
            cancelEditOrderMode();
        });
    }

    if (ordDocType) {
        ordDocType.addEventListener('change', () => {
            if (ordInvoiceDateDisplay) {
                ordInvoiceDateDisplay.textContent = ordDocType.value === 'INVOICE'
                    ? (ordDateInput ? ordDateInput.value : '-')
                    : '-';
            }
            updateDocTypeSelectAndWorkDirButtonUI();
        });
    }

    if (ordDateInput && ordDocType && ordInvoiceDateDisplay) {
        ordDateInput.addEventListener('input', () => {
            if (ordDocType.value === 'INVOICE') {
                ordInvoiceDateDisplay.textContent = ordDateInput.value;
            }
        });
    }

    if (btnAddNewOrder) {
        btnAddNewOrder.addEventListener('click', () => {
            btnAddNewOrder.classList.remove('is-jelly-squish');
            void btnAddNewOrder.offsetWidth;
            btnAddNewOrder.classList.add('is-jelly-squish');
            setTimeout(() => btnAddNewOrder.classList.remove('is-jelly-squish'), 580);

            const selectedCustId = (document.getElementById('ordCustomerSelect')?.value || '').trim();
            const validCust = selectedCustId
                ? getOnlyCustomerContacts().find(c => String(c.card_id || '').trim() === selectedCustId)
                : null;

            if (!validCust) {
                alert(tOrders(
                    'Please select a Customer first before clicking Add New.',
                    '업체를 먼저 선택해주세요.'
                ));
                if (custSearchInput) custSearchInput.focus();
                return;
            }

            calcSpecState.isAddNewOpened = true;
            const kindSection = document.getElementById('orderKindSelectorSection');
            if (kindSection) {
                kindSection.classList.remove('hidden', 'is-jelly-pop-in');
                void kindSection.offsetWidth;
                kindSection.classList.add('is-jelly-pop-in');
                kindSection.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            }
        });
    }

    container.querySelectorAll('.ord-kind-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const chosenKind = btn.dataset.kind;
            if (!chosenKind) return;

            // Preserve any currently edited item in currentSalesOrderItems before switching to a different Order Category
            if (editingItemIdx !== null && currentSalesOrderItems[editingItemIdx]) {
                const curItem = currentSalesOrderItems[editingItemIdx];
                const curBucket = (curItem.product_code === 'Parts' || curItem.order_kind === 'parts')
                    ? 'parts'
                    : ((curItem.product_code === 'Others' || curItem.order_kind === 'others') ? 'others' : 'awning');
                const nextBucket = chosenKind === 'parts' ? 'parts' : (chosenKind === 'others' ? 'others' : 'awning');
                if (curBucket !== nextBucket) {
                    const prevSnap = calcSpecState.orderKind === 'parts'
                        ? buildCurrentPartsOrderItem()
                        : (calcSpecState.orderKind === 'others' ? buildCurrentOthersOrderItem() : recalculateNewOrderForm('submit'));
                    if (prevSnap) {
                        currentSalesOrderItems[editingItemIdx] = {
                            ...curItem,
                            ...prevSnap,
                            item_no: editingItemIdx + 1
                        };
                    }
                    // Enter "Add Additional Item" mode so switching category never overwrites a different item type
                    editingItemIdx = null;
                }
            }

            calcSpecState.orderKind = chosenKind;

            const fullSetSection = document.getElementById('productSpecFullSetSection');
            const partsSection = document.getElementById('productSpecPartsSection');
            const othersSection = document.getElementById('productSpecOthersSection');
            const specTitleEl = document.getElementById('productSpecSectionTitle');
            const otherPlaceholder = document.getElementById('otherOrderKindPlaceholder');
            const otherTitle = document.getElementById('otherOrderKindTitle');

            // Update radio-button visual state (single-select) with jelly tap bounce
            container.querySelectorAll('.ord-kind-btn').forEach(b => {
                const isSelected = b.dataset.kind === chosenKind;
                b.setAttribute('aria-checked', isSelected ? 'true' : 'false');
                b.classList.toggle('is-selected', isSelected);
                b.classList.remove('is-jelly-chip-tap');
                if (isSelected) {
                    void b.offsetWidth;
                    b.classList.add('is-jelly-chip-tap');
                }
            });

            if (chosenKind === 'full_set' || chosenKind === 'kit_only' || chosenKind === 'skin_only') {
                if (chosenKind === 'kit_only') {
                    if (calcSpecState.category !== 'FAA') {
                        calcSpecState.category = 'FAA';
                        calcSpecState.widthMm = '';
                        calcSpecState.dropMm = '';
                        calcSpecState.selectedSensors = {};
                        calcSpecState.selectedBrackets = {};
                    }
                    calcSpecState.supplyType = 'kit';
                } else if (chosenKind === 'skin_only') {
                    if (calcSpecState.category !== 'SKIN ONLY') {
                        calcSpecState.category = 'SKIN ONLY';
                        calcSpecState.widthMm = '';
                        calcSpecState.dropMm = '';
                        calcSpecState.selectedSensors = {};
                        calcSpecState.selectedBrackets = {};
                    }
                } else {
                    if (calcSpecState.category === 'SKIN ONLY') {
                        calcSpecState.category = 'FAA';
                        calcSpecState.widthMm = '';
                        calcSpecState.dropMm = '';
                    }
                    calcSpecState.supplyType = 'complete';
                }

                // Show only FAA in STEP 1 when Kit Only; only SKIN ONLY when Skin Only; all categories for Full Set
                container.querySelectorAll('.calc-cat-btn').forEach(b => {
                    const isFaa = b.dataset.cat === 'FAA';
                    const isSkin = b.dataset.cat === 'SKIN ONLY';
                    b.classList.toggle('hidden', (chosenKind === 'kit_only' && !isFaa) || (chosenKind === 'skin_only' && !isSkin));
                    b.classList.toggle('active', b.dataset.cat === calcSpecState.category);
                });

                if (specTitleEl) {
                    specTitleEl.textContent = chosenKind === 'kit_only'
                        ? tOrders('PRODUCT SPECIFICATION & PRICE CALCULATOR (Folding Arm Awning Kit Only)', 'PRODUCT SPECIFICATION & PRICE CALCULATOR (Folding Arm Awning Kit Only)')
                        : (chosenKind === 'skin_only'
                            ? tOrders('PRODUCT SPECIFICATION & PRICE CALCULATOR (Awning Skin Only)', 'PRODUCT SPECIFICATION & PRICE CALCULATOR (Awning Skin Only)')
                            : tOrders('PRODUCT SPECIFICATION & PRICE CALCULATOR (Awning Full Set)', 'PRODUCT SPECIFICATION & PRICE CALCULATOR (Awning Full Set)'));
                }

                if (otherPlaceholder) otherPlaceholder.classList.add('hidden');
                if (partsSection) partsSection.classList.add('hidden');
                if (othersSection) othersSection.classList.add('hidden');
                if (fullSetSection) {
                    fullSetSection.classList.remove('hidden');
                    renderCalcSpecControls();
                    renderCalcBracketsBox();
                    recalculateNewOrderForm('product');
                    renderSalesOrderItemsListCard();
                    fullSetSection.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                }
            } else if (chosenKind === 'parts') {
                if (fullSetSection) fullSetSection.classList.add('hidden');
                if (othersSection) othersSection.classList.add('hidden');
                if (otherPlaceholder) otherPlaceholder.classList.add('hidden');
                const curCust = findOrderCustomerByCardId(document.getElementById('ordCustomerSelect')?.value || '');
                calcSpecState.partsPriceTier = resolveDefaultOthersPriceTierForCustomer(curCust);
                if (!calcSpecState.partsCustomName) {
                    selectPartItemIntoPartsState(calcSpecState.partsPartNo || '1', false);
                }
                if (partsSection) {
                    partsSection.classList.remove('hidden');
                    renderPartsPickerSection();
                    renderSalesOrderItemsListCard();
                    partsSection.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                }
            } else if (chosenKind === 'others') {
                if (fullSetSection) fullSetSection.classList.add('hidden');
                if (partsSection) partsSection.classList.add('hidden');
                if (otherPlaceholder) otherPlaceholder.classList.add('hidden');
                const curCust = findOrderCustomerByCardId(document.getElementById('ordCustomerSelect')?.value || '');
                calcSpecState.othersPriceTier = resolveDefaultOthersPriceTierForCustomer(curCust);
                if (!calcSpecState.othersCustomName) {
                    selectUpgradeItemIntoOthersState(calcSpecState.othersUpgradeNo || 'UG002', false);
                }
                if (othersSection) {
                    othersSection.classList.remove('hidden');
                    renderOthersUpgradePickerSection();
                    renderSalesOrderItemsListCard();
                    othersSection.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                }
            } else {
                if (fullSetSection) fullSetSection.classList.add('hidden');
                if (partsSection) partsSection.classList.add('hidden');
                if (othersSection) othersSection.classList.add('hidden');
                if (otherPlaceholder) {
                    const matchedOpt = ORDER_KIND_OPTIONS.find(o => o.key === chosenKind);
                    if (otherTitle && matchedOpt) {
                        otherTitle.textContent = tOrders(matchedOpt.label_en, matchedOpt.label_ko);
                    }
                    otherPlaceholder.classList.remove('hidden');
                }
            }
        });
    });

    const btnAddProductLineItem = document.getElementById('btnAddProductLineItem');
    if (btnAddProductLineItem) {
        btnAddProductLineItem.addEventListener('click', () => {
            addProductLineItemToCurrentSalesOrder();
        });
    }

    renderSalesOrderItemsListCard();

    container.querySelectorAll('.ord-dispatch-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const chosenDisp = btn.dataset.dispatch;
            if (!chosenDisp) return;
            calcSpecState.dispatchType = chosenDisp;
            document.querySelectorAll('.ord-dispatch-btn, .ord-others-dispatch-btn, .ord-parts-dispatch-btn').forEach(b => {
                const active = b.dataset.dispatch === chosenDisp;
                b.classList.toggle('active', active);
                b.setAttribute('aria-checked', active ? 'true' : 'false');
            });
            ['ordDispatchTypeBox', 'ordOthersDispatchBox', 'ordPartsDispatchBox'].forEach(bid => {
                const dispBox = document.getElementById(bid);
                if (dispBox) {
                    dispBox.style.borderColor = '#cbd5e1';
                    dispBox.style.boxShadow = 'none';
                }
            });
            ['ordDispatchReqHint', 'ordOthersDispatchHint', 'ordPartsDispatchHint'].forEach(hid => {
                const dispHint = document.getElementById(hid);
                if (dispHint) {
                    dispHint.style.color = '#059669';
                    dispHint.textContent = `✓ ${chosenDisp}`;
                }
            });
            recalculateNewOrderForm('spec');
        });
    });

    const btnSaveOrderOnly = document.getElementById('btnSaveOrderOnly');
    if (btnSaveOrderOnly) {
        btnSaveOrderOnly.addEventListener('click', () => {
            createNewOrderRecord(false);
        });
    }

    document.getElementById('btnPortalErpSaveDraft')?.addEventListener('click', () => handlePortalOrderAction('draft'));
    document.getElementById('btnPortalErpSubmitQuote')?.addEventListener('click', () => handlePortalOrderAction('quote'));
    document.getElementById('btnPortalCancelDraftEdit')?.addEventListener('click', () => {
        resetPortalBuilderState();
        if (typeof portalOrderContext.onCancelDraftEdit === 'function') {
            portalOrderContext.onCancelDraftEdit();
        }
    });

    if (custSelect) custSelect.addEventListener('change', () => recalculateNewOrderForm('customer'));

    container.querySelectorAll('.calc-cat-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const newCat = btn.dataset.cat;
            if (!newCat || calcSpecState.category === newCat) return;
            calcSpecState.category = newCat;
            calcSpecState.widthMm = '';
            calcSpecState.dropMm = '';
            if (!['FAA', 'DROP A', 'WINDOW AWNINGS', 'OZTECH', 'LOUVRE', 'SKIN ONLY'].includes(newCat)) {
                const dbRef = getCalcDb();
                const firstKey = Object.keys(dbRef?.products || {}).find(k => dbRef.products[k]?.category === newCat && !dbRef.products[k]?.hidden);
                if (!calcSpecState.customModelByCat) calcSpecState.customModelByCat = {};
                if (firstKey) {
                    calcSpecState.customModelByCat[newCat] = firstKey;
                }
            }
            calcSpecState.selectedSensors = {};
            calcSpecState.selectedBrackets = {};
            container.querySelectorAll('.calc-cat-btn').forEach(b => {
                b.classList.toggle('active', b.dataset.cat === newCat);
            });
            renderCalcSpecControls();
            renderCalcBracketsBox();
            recalculateNewOrderForm('product');
        });
    });

    const newOrderForm = document.getElementById('newOrderForm');
    if (newOrderForm) {
        newOrderForm.addEventListener('submit', (e) => {
            e.preventDefault();
            if (isPortalOrderMode()) {
                handlePortalOrderAction('quote');
                return;
            }
            createNewOrderRecord(false);
        });
    }

    const btnSaveAndGenJob = document.getElementById('btnSaveAndGenJob');
    if (btnSaveAndGenJob) {
        btnSaveAndGenJob.addEventListener('click', () => {
            createNewOrderRecord(true);
        });
    }

    const searchInput = document.getElementById('ordersSearchInput');
    const docTypeFilter = document.getElementById('ordersDocTypeFilter');
    const sourceFilter = document.getElementById('ordersSourceFilter');
    const productFilter = document.getElementById('ordersProductFilter');

    if (searchInput) {
        searchInput.addEventListener('input', (e) => {
            ordersSearchQuery = e.target.value;
            renderOrdersModule();
            const newSearch = document.getElementById('ordersSearchInput');
            if (newSearch) {
                newSearch.focus();
                newSearch.setSelectionRange(newSearch.value.length, newSearch.value.length);
            }
        });
    }
    if (docTypeFilter) {
        docTypeFilter.addEventListener('change', (e) => {
            ordersFilterDocType = e.target.value;
            renderOrdersModule();
        });
    }
    if (sourceFilter) {
        sourceFilter.addEventListener('change', (e) => {
            ordersFilterSource = e.target.value;
            renderOrdersModule();
        });
    }
    if (productFilter) {
        productFilter.addEventListener('change', (e) => {
            ordersFilterProduct = e.target.value;
            renderOrdersModule();
        });
    }

    container.querySelectorAll('.btn-quick-doctype-filter').forEach(btn => {
        btn.addEventListener('click', () => {
            ordersFilterDocType = btn.dataset.doctype || 'ALL';
            renderOrdersModule();
        });
    });

    container.querySelectorAll('.sales-summary-row').forEach(row => {
        row.addEventListener('click', (e) => {
            if (e.target.closest('button, a, select, input')) return;
            const orderId = row.dataset.orderId;
            if (!orderId) return;
            if (expandedSalesOrderIds.has(orderId)) {
                expandedSalesOrderIds.delete(orderId);
            } else {
                expandedSalesOrderIds.add(orderId);
            }
            renderOrdersModule();
        });
    });

    container.querySelectorAll('.btn-view-sales-detail').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            openSalesOrderDetailModal(btn.dataset.orderId);
        });
    });

    container.querySelectorAll('.btn-edit-order').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            startEditExistingOrder(btn.dataset.orderId, 0);
        });
    });

    container.querySelectorAll('.btn-edit-order-item').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const idx = parseInt(btn.dataset.itemIdx, 10);
            startEditExistingOrder(btn.dataset.orderId, isNaN(idx) ? 0 : idx);
        });
    });

    container.querySelectorAll('.btn-delete-order-item').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const idx = parseInt(btn.dataset.itemIdx, 10);
            if (!isNaN(idx)) {
                deleteLineItemFromSavedOrder(btn.dataset.orderId, idx);
            }
        });
    });

    container.querySelectorAll('.btn-accept-portal-as-order').forEach(btn => {
        btn.addEventListener('click', () => {
            acceptPortalOrderAsErpOrder(btn.dataset.orderId, false);
        });
    });

    container.querySelectorAll('.btn-approve-portal-order').forEach(btn => {
        btn.addEventListener('click', () => {
            acceptPortalOrderAsErpOrder(btn.dataset.orderId, true);
        });
    });

    container.querySelectorAll('.btn-gen-jobsheet').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const itemIdx = btn.dataset.itemIdx !== undefined ? parseInt(btn.dataset.itemIdx, 10) : null;
            generateJobSheetForOrder(btn.dataset.orderId, true, itemIdx);
        });
    });

    container.querySelectorAll('.btn-view-jobsheet').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const orderId = btn.dataset.orderId;
            const itemIdx = btn.dataset.itemIdx !== undefined ? parseInt(btn.dataset.itemIdx, 10) : null;
            const orders = getOrdersList();
            const order = orders.find(o => matchOrderRecord(o, orderId));
            const targetItem = (order && Array.isArray(order.items) && itemIdx !== null && order.items[itemIdx])
                ? order.items[itemIdx]
                : null;
            const jobs = getJobsList();
            const oNoUpper = order ? String(order.order_no || order.sales_no || '').trim().toUpperCase() : '';
            const isMultiOrd = Boolean(order && Array.isArray(order.items) && order.items.length > 1);
            const job = jobs.find(j => {
                if (!j) return false;
                if (targetItem && targetItem.job_no && j.job_no === targetItem.job_no) return true;
                const jOrdU = String(j.order_no || '').trim().toUpperCase();
                const jSalesU = String(j.sales_no || '').trim().toUpperCase();
                const jBaseU = jOrdU.replace(/-#\d+$/i, '').trim();
                if (isMultiOrd && itemIdx !== null) {
                    if (order && j.order_id !== undefined && String(j.order_id) === String(order.id) && Number(j.item_index) === itemIdx) return true;
                    if (oNoUpper && (jOrdU === `${oNoUpper}-#${itemIdx + 1}` || ((jBaseU === oNoUpper || jSalesU === oNoUpper) && Number(j.item_index) === itemIdx))) return true;
                    return false;
                }
                return (order && j.order_id !== undefined && String(j.order_id) === String(order.id))
                    || (order && order.job_no && j.job_no === order.job_no)
                    || (oNoUpper && (jOrdU === oNoUpper || jBaseU === oNoUpper || jSalesU === oNoUpper));
            });
            if (job) {
                openJobSheetModal(job, order, targetItem);
            } else if (order) {
                generateJobSheetForOrder(order.id ?? order.order_no, true, itemIdx);
            }
        });
    });

    const btnDismissBanner = document.getElementById('btnDismissOrderSavedBanner');
    if (btnDismissBanner) {
        btnDismissBanner.addEventListener('click', () => {
            lastSavedOrderBanner = null;
            renderOrdersModule();
        });
    }

    container.querySelectorAll('.btn-delete-order').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const orderId = btn.dataset.orderId;
            const targetOrd = getOrdersList().find(o => matchOrderRecord(o, orderId));
            const targetOrderNo = targetOrd ? (targetOrd.order_no || targetOrd.sales_no) : '';

            // Collect all linked job_no values for clear display in confirmation modal
            const previewJobNoSet = new Set();
            if (targetOrd) {
                if (targetOrd.job_no) {
                    String(targetOrd.job_no).split(',').map(s => s.trim()).filter(Boolean).forEach(jn => previewJobNoSet.add(jn));
                }
                if (Array.isArray(targetOrd.items)) {
                    targetOrd.items.forEach(it => {
                        if (it && it.job_no) previewJobNoSet.add(String(it.job_no).trim());
                    });
                }
            }
            getJobsList().forEach(j => {
                if (!j) return;
                const cleanBaseNo = String(j.order_no || '').replace(/-#\d+$/i, '').trim();
                const jSalesNo = String(j.sales_no || '').trim();
                const isLinked =
                    (orderId && j.order_id === orderId) ||
                    (targetOrderNo && (cleanBaseNo === targetOrderNo || jSalesNo === targetOrderNo)) ||
                    (j.job_no && previewJobNoSet.has(String(j.job_no).trim()));
                if (isLinked && j.job_no) previewJobNoSet.add(String(j.job_no).trim());
            });

            const linkedJobsArr = Array.from(previewJobNoSet);
            const fmt = (n) => Number(n || 0).toLocaleString('en-AU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
            const itemCount = (targetOrd && Array.isArray(targetOrd.items) && targetOrd.items.length > 0) ? targetOrd.items.length : 1;
            const productSummary = targetOrd
                ? `${targetOrd.product_code || ''} ${targetOrd.product_model || ''}`.trim() + (itemCount > 1 ? ` (${itemCount} items)` : '')
                : '-';

            const summaryRows = [
                { label: 'Sales#', value: `${targetOrderNo || orderId} (${String(targetOrd?.doc_type || 'ORDER').toUpperCase()})`, color: '#1d4ed8' },
                { label: tOrders('Customer', '고객사'), value: targetOrd?.customer_name || '-' },
                { label: tOrders('Product', '제품 내역'), value: productSummary },
                { label: tOrders('Total Amount', '총 금액'), value: `$${fmt(targetOrd?.total_amount || 0)}` }
            ];
            if (linkedJobsArr.length > 0) {
                summaryRows.push({ label: tOrders('Linked W/D (Job#)', '연결된 작업지시서'), value: linkedJobsArr.join(', '), color: '#b91c1c' });
            }

            showSalesDeleteConfirmModal({
                title: tOrders('Delete Sales Register Entry', 'Sales Register 작업 삭제 확인'),
                subtitle: tOrders('Are you sure you want to permanently delete this order?', '선택한 오더(작업)를 정말 삭제하시겠습니까?'),
                summaryRows,
                warningText: linkedJobsArr.length > 0
                    ? tOrders(
                        `Linked Work Directions / Job Status items (${linkedJobsArr.join(', ')}) will also be deleted permanently.`,
                        `연결된 작업지시서 및 Job Status 내역(${linkedJobsArr.join(', ')})도 함께 영구 삭제됩니다.`
                    )
                    : tOrders(
                        'This order will be permanently removed from Sales Register and Supabase cloud.',
                        '이 작업은 Sales Register 및 Supabase 클라우드 DB에서 영구 삭제됩니다.'
                    ),
                confirmLabel: tOrders('Delete Order', '삭제 확인'),
                onConfirm: () => {
                    const jobNoSet = new Set(linkedJobsArr);
                    const remainingJobs = getJobsList().filter(j => {
                        if (!j) return false;
                        const cleanBaseNo = String(j.order_no || '').replace(/-#\d+$/i, '').trim();
                        const jSalesNo = String(j.sales_no || '').trim();
                        const isLinked =
                            (orderId && j.order_id === orderId) ||
                            (targetOrderNo && (cleanBaseNo === targetOrderNo || jSalesNo === targetOrderNo)) ||
                            (j.job_no && jobNoSet.has(String(j.job_no).trim()));
                        if (isLinked && j.job_no) {
                            jobNoSet.add(String(j.job_no).trim());
                        }
                        return !isLinked;
                    });

                    if (window.ERPState && typeof window.ERPState.deleteOrder === 'function') {
                        window.ERPState.deleteOrder(orderId);
                    } else {
                        const list = getOrdersList().filter(o => !matchOrderRecord(o, orderId));
                        saveOrdersList(list);
                    }
                    saveJobsList(remainingJobs);

                    if (targetOrderNo || jobNoSet.size > 0) {
                        deleteOrderFromSupabase(targetOrderNo, Array.from(jobNoSet));
                    }
                    renderOrdersModule();
                    window.dispatchEvent(new CustomEvent('erp-data-changed', { detail: { source: 'orders' } }));
                }
            });
        });
    });
}

document.addEventListener('DOMContentLoaded', () => {
    try {
        const params = new URLSearchParams(window.location.search);
        const tabParam = params.get('tab');
        if (tabParam && ['new-order', 'order-list', 'portal-orders'].includes(tabParam)) {
            activeOrdersTab = tabParam;
        }
    } catch (_) {}

    document.querySelectorAll('#navSubmenuOrders .nav-subitem[data-orders-tab]').forEach(subLink => {
        subLink.addEventListener('click', (e) => {
            const targetTab = subLink.dataset.ordersTab;
            if (!targetTab) return;
            const ordersContainer = document.getElementById('view-orders');
            if (ordersContainer) {
                e.preventDefault();
                if (targetTab === 'new-order') {
                    confirmAndResetToNewOrder();
                    return;
                }
                if (targetTab === 'order-list') {
                    expandedSalesOrderIds.clear();
                }
                activeOrdersTab = targetTab;
                try {
                    window.history.replaceState(null, '', `orders.html?tab=${targetTab}`);
                } catch (_) {}
                renderOrdersModule();
            }
        });
    });

    const btnCloseJobSheet = document.getElementById('btnCloseJobSheetModal');
    const btnPrintJobSheet = document.getElementById('btnPrintJobSheet');
    const jobSheetModal = document.getElementById('jobSheetModal');

    if (btnCloseJobSheet && jobSheetModal) {
        btnCloseJobSheet.addEventListener('click', () => jobSheetModal.classList.add('hidden'));
    }
    if (btnPrintJobSheet) {
        btnPrintJobSheet.addEventListener('click', () => {
            if (activeModalWorkDirectionCtx && window.ERPWorkDirection && typeof window.ERPWorkDirection.printFullWorkDirection === 'function') {
                window.ERPWorkDirection.printFullWorkDirection(
                    activeModalWorkDirectionCtx.job,
                    activeModalWorkDirectionCtx.order,
                    activeModalWorkDirectionCtx.itemObj
                );
            } else {
                window.print();
            }
        });
    }

    setTimeout(() => {
        if (!isPortalOrderMode()) {
            syncContactsFromSupabaseForOrders();
            loadOrdersFromSupabase();
        }
    }, 400);

    window.addEventListener('erp-data-changed', (e) => {
        if (e.detail && e.detail.source === 'orders') return;
        if (isPortalOrderMode()) return;
        renderOrdersModule();
    });

    window.addEventListener('erp-language-changed', () => {
        renderOrdersModule();
    });

    window.addEventListener('erp-upgrades-changed', () => {
        if (activeOrdersTab === 'new-order' && calcSpecState.isAddNewOpened && calcSpecState.orderKind === 'others') {
            renderOthersUpgradePickerSection();
        }
    });

    window.addEventListener('erp-part-catalog-changed', () => {
        if (activeOrdersTab === 'new-order' && calcSpecState.isAddNewOpened && calcSpecState.orderKind === 'parts') {
            renderPartsPickerSection();
        }
    });
});

function escapeOrdersHtml(str) {
    return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

// ============================================================
// Customer Online Portal Embedded Builder API
// ============================================================
function buildPortalOrderSubmissionPayload(mode = 'quote') {
    const isDraft = mode === 'draft';
    const isOthersMode = calcSpecState.orderKind === 'others';
    const isPartsMode = calcSpecState.orderKind === 'parts';

    if (!isOthersMode && !isPartsMode) {
        const wStr = String(document.getElementById('ordWidthMm')?.value || '').trim();
        const dStr = String(document.getElementById('ordDropMm')?.value || '').trim();
        const hasPartialInput = Boolean((wStr && !dStr) || (!wStr && dStr));
        if (currentSalesOrderItems.length === 0 || editingItemIdx !== null || hasPartialInput) {
            if (!validateRequiredDimensionsWithModal()) return null;
            if (!validateOztechModuleWidths()) return null;
            if (!isDraft && !validateOztechRequiredCodes()) return null;
        }
    }

    const calc = isPartsMode
        ? buildCurrentPartsOrderItem()
        : (isOthersMode ? buildCurrentOthersOrderItem() : recalculateNewOrderForm('submit'));
    if (!calc && currentSalesOrderItems.length === 0) return null;

    if (!isDraft && (!calcSpecState.dispatchType || !['Delivery', 'Pick Up'].includes(calcSpecState.dispatchType))) {
        alert('Please select [Delivery] or [Pick Up] above Notes before submitting your Quote.');
        const dispBox = document.getElementById(isPartsMode ? 'ordPartsDispatchBox' : (isOthersMode ? 'ordOthersDispatchBox' : 'ordDispatchTypeBox'));
        if (dispBox) {
            dispBox.style.borderColor = '#ef4444';
            dispBox.style.boxShadow = '0 0 0 3px rgba(239,68,68,0.18)';
            dispBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
        return null;
    }

    const cust = portalOrderContext.customer;
    if (!cust) return null;

    const workingItems = Array.isArray(currentSalesOrderItems) ? currentSalesOrderItems.map(it => ({ ...it })) : [];
    if (calc && editingItemIdx !== null && workingItems[editingItemIdx]) {
        const targetEditItem = workingItems[editingItemIdx];
        const targetBucket = (String(targetEditItem.product_code || '').toUpperCase() === 'PARTS' || String(targetEditItem.order_kind || '').toLowerCase() === 'parts')
            ? 'parts'
            : ((String(targetEditItem.product_code || '').toUpperCase() === 'OTHERS' || String(targetEditItem.order_kind || '').toLowerCase() === 'others') ? 'others' : 'awning');
        const calcBucket = (String(calc.product_code || '').toUpperCase() === 'PARTS' || String(calc.order_kind || '').toLowerCase() === 'parts')
            ? 'parts'
            : ((String(calc.product_code || '').toUpperCase() === 'OTHERS' || String(calc.order_kind || '').toLowerCase() === 'others') ? 'others' : 'awning');
        if (targetBucket === calcBucket) {
            workingItems[editingItemIdx] = {
                ...targetEditItem,
                ...calc,
                order_kind: calc.order_kind || calcSpecState.orderKind || 'full_set',
                dispatch_type: calcSpecState.dispatchType || ''
            };
        }
    }

    const itemsToSave = workingItems.length > 0
        ? workingItems.map((it, idx) => ({
            ...it,
            item_no: idx + 1,
            dispatch_type: calcSpecState.dispatchType || it.dispatch_type || '',
            job_no: '',
            production_stage: 'Pending'
        }))
        : [{
            ...calc,
            item_no: 1,
            order_kind: calc.order_kind || calcSpecState.orderKind || 'full_set',
            dispatch_type: calcSpecState.dispatchType || '',
            job_no: '',
            production_stage: 'Pending'
        }];

    const firstItem = itemsToSave[0];
    const sumSubtotal = Math.round(itemsToSave.reduce((s, it) => s + (Number(it.subtotal) || 0), 0) * 100) / 100;
    const sumGst = Math.round(itemsToSave.reduce((s, it) => s + (Number(it.gst) || 0), 0) * 100) / 100;
    const sumTotal = Math.round(itemsToSave.reduce((s, it) => s + (Number(it.total_amount) || 0), 0) * 100) / 100;
    const sumQty = itemsToSave.reduce((s, it) => s + (Number(it.qty) || 1), 0);

    return {
        customer_id: cust.id || cust.card_id,
        customer_card_id: cust.card_id,
        customer_name: cust.name,
        customer_email: cust.email || '',
        address_type: cust.address_type || 'Office',
        ship_to: document.getElementById('ordShipTo')?.value || '',
        order_date: document.getElementById('ordDateInput')?.value || formatAuDateDDMMYYYY(new Date()),
        order_by: document.getElementById('ordOrderBy')?.value || cust.contact_name || '',
        po_reference: document.getElementById('ordPoRef')?.value.trim() || '',
        order_kind: firstItem.order_kind || 'full_set',
        product_code: firstItem.product_code,
        product_model: itemsToSave.length > 1
            ? `${firstItem.product_model} (+${itemsToSave.length - 1} more)`
            : firstItem.product_model,
        width_mm: Number(firstItem.width_mm) || 0,
        drop_mm: Number(firstItem.drop_mm) || 0,
        front_height_mm: firstItem.front_height_mm ?? null,
        back_height_mm: firstItem.back_height_mm ?? null,
        height_mm: firstItem.height_mm ?? null,
        height_summary: firstItem.height_summary || '',
        oztech_module: firstItem.oztech_module || '',
        oztech_module_size_mode: firstItem.oztech_module_size_mode || '',
        oztech_module_widths: Array.isArray(firstItem.oztech_module_widths) ? [...firstItem.oztech_module_widths] : [],
        oztech_module_widths_summary: firstItem.oztech_module_widths_summary || '',
        excluded_post_qty: Number(firstItem.excluded_post_qty ?? 0) || 0,
        overhang_left_mm: firstItem.overhang_left_mm ?? 0,
        overhang_right_mm: firstItem.overhang_right_mm ?? 0,
        overhang_summary: firstItem.overhang_summary || '',
        arm_length_mm: firstItem.arm_length_mm ?? null,
        arm_length_summary: firstItem.arm_length_summary || '',
        wa_arm_mm: firstItem.wa_arm_mm ?? null,
        wa_shape: firstItem.wa_shape || '',
        wa_top_type: firstItem.wa_top_type || '',
        wa_j_bar: firstItem.wa_j_bar || '',
        wa_options: firstItem.wa_options || '',
        wa_spec_summary: firstItem.wa_spec_summary || '',
        skin_lighting: firstItem.skin_lighting || '',
        skin_back_flap: firstItem.skin_back_flap || '',
        skin_genius_type: firstItem.skin_genius_type || '',
        skin_options: firstItem.skin_options || '',
        skin_spec_summary: firstItem.skin_spec_summary || '',
        valance_enabled: Boolean(firstItem.valance_enabled),
        valance_type: firstItem.valance_type || 'No Valance',
        valance_length_mm: firstItem.valance_length_mm || '',
        valance_summary: firstItem.valance_summary || '',
        fabric_tray: firstItem.fabric_tray || '',
        fabric_tray_summary: firstItem.fabric_tray_summary || '',
        dispatch_type: calcSpecState.dispatchType || firstItem.dispatch_type || '',
        frame_color: firstItem.frame_color || '-',
        fabric_spec: firstItem.fabric_spec || '-',
        motor_type: firstItem.motor_type || '-',
        control_side: firstItem.control_side || 'Right',
        selected_brackets: firstItem.selected_brackets || [],
        brackets_summary: firstItem.brackets_summary || '',
        sensors_summary: firstItem.sensors_summary || '',
        led_summary: firstItem.led_summary || '',
        qty: sumQty,
        unit_price: Number(firstItem.unit_price || 0),
        discount_percent: Number(firstItem.discount_percent || 0),
        discount_amount: Number(itemsToSave.reduce((s, it) => s + (Number(it.discount_amount) || 0), 0).toFixed(2)),
        subtotal: sumSubtotal,
        gst: sumGst,
        total_amount: sumTotal,
        notes: firstItem.notes || '',
        items: itemsToSave,
        editingDraftId: portalOrderContext.editingDraftId || null,
        editingDraftNo: portalOrderContext.editingDraftNo || ''
    };
}

async function handlePortalOrderAction(mode = 'quote') {
    const payload = buildPortalOrderSubmissionPayload(mode);
    if (!payload) return;
    if (mode === 'draft') {
        if (typeof portalOrderContext.onSaveDraft === 'function') {
            await portalOrderContext.onSaveDraft(payload);
        }
    } else {
        if (typeof portalOrderContext.onSubmitQuote === 'function') {
            await portalOrderContext.onSubmitQuote(payload);
        }
    }
}

function resetPortalBuilderState() {
    portalOrderContext.editingDraftId = null;
    portalOrderContext.editingDraftNo = '';
    editingOrderId = null;
    editingOrderData = null;
    editingItemIdx = null;
    currentSalesOrderItems = [];
    calcSpecState.isAddNewOpened = true;
    calcSpecState.orderKind = 'full_set';
    calcSpecState.widthMm = '';
    calcSpecState.dropMm = '';
    calcSpecState.qty = 1;
    calcSpecState.dispatchType = '';
    calcSpecState.selectedBrackets = {};
    calcSpecState.selectedSensors = {};
    calcSpecState.faaLed = 'none';
    calcSpecState.fabricTray = 'no';
    calcSpecState.manualBasePrice = null;
    calcSpecState.faaValance = false;
    calcSpecState.oztechOverhang = false;
    calcSpecState.oztechOverhangLeftMm = 0;
    calcSpecState.oztechOverhangRightMm = 0;
    calcSpecState.oztechModuleSizeMode = 'EVEN';
    calcSpecState.oztechModuleWidths = [];
    calcSpecState.louvreNoPosts = false;
    calcSpecState.louvreNoPostQty = 0;
    calcSpecState.fabricCode = '';
    calcSpecState.pcOtherCode = '';
    if (isPortalOrderMode()) {
        renderOrdersModule();
    }
}

function loadPortalDraftForEdit(draftObj) {
    if (!draftObj) return;
    portalOrderContext.editingDraftId = draftObj.id || null;
    portalOrderContext.editingDraftNo = draftObj.draft_no || '';
    editingOrderId = null;
    editingOrderData = JSON.parse(JSON.stringify(draftObj));

    const existingItems = (Array.isArray(draftObj.items) && draftObj.items.length > 0)
        ? JSON.parse(JSON.stringify(draftObj.items))
        : [JSON.parse(JSON.stringify(draftObj))];
    currentSalesOrderItems = existingItems.map((it, idx) => ({ ...it, item_no: idx + 1 }));
    editingItemIdx = 0;
    calcSpecState.isAddNewOpened = true;
    calcSpecState.dispatchType = draftObj.dispatch_type || existingItems[0]?.dispatch_type || '';
    hydrateCalcSpecStateFromOrderItem(existingItems[0], draftObj);
    if (isPortalOrderMode()) {
        renderOrdersModule();
    }
}

function selectPortalProductShortcut(productCode) {
    const codeUp = String(productCode || '').trim().toUpperCase();
    calcSpecState.isAddNewOpened = true;
    calcSpecState.orderKind = 'full_set';
    calcSpecState.supplyType = 'complete';
    calcSpecState.widthMm = '';
    calcSpecState.dropMm = '';
    calcSpecState.selectedSensors = {};
    calcSpecState.selectedBrackets = {};

    if (codeUp === 'FAA') {
        calcSpecState.category = 'FAA';
    } else if (codeUp === 'WA') {
        calcSpecState.category = 'WINDOW AWNINGS';
    } else if (codeUp === 'OZTECH') {
        calcSpecState.category = 'OZTECH';
    } else if (codeUp === 'LOUVRE') {
        calcSpecState.category = 'LOUVRE';
    } else if (codeUp === 'TRUSCREEN') {
        calcSpecState.category = 'DROP A';
        calcSpecState.dropAGroup = 'TRUSCREEN';
        const db = getCalcDb();
        calcSpecState.dropAModel = db?.dropAModels?.TRUSCREEN?.[0]?.key || 'truscreen_zip';
    } else if (codeUp === 'GENIUS') {
        calcSpecState.category = 'DROP A';
        calcSpecState.dropAGroup = 'GENIUS';
        const db = getCalcDb();
        calcSpecState.dropAModel = db?.dropAModels?.GENIUS?.[0]?.key || 'genius_zip';
    }

    if (isPortalOrderMode()) {
        renderOrdersModule();
    }
}

window.OrdersModule = {
    init: renderOrdersModule,
    render: renderOrdersModule,
    getOrders: getOrdersList,
    getJobs: getJobsList,
    generateJobSheetForOrder,
    openJobSheetModalByJobNo: (jobNo) => {
        const jobs = getJobsList();
        const job = jobs.find(j => j.job_no === jobNo);
        if (job) openJobSheetModal(job);
    },
    startNewOrderForCustomer: (cardId) => {
        preselectedCustomerCardId = cardId;
        activeOrdersTab = 'new-order';
        renderOrdersModule();
    },
    hasActiveNewOrderWork,
    resetToFreshNewOrder,
    confirmAndResetToNewOrder,
    switchSubTab: (tabName) => {
        if (tabName === 'order-list') {
            expandedSalesOrderIds.clear();
        }
        activeOrdersTab = tabName;
        try {
            window.history.replaceState(null, '', `orders.html?tab=${tabName}`);
        } catch (_) {}
        renderOrdersModule();
    },
    initPortalBuilder: (opts = {}) => {
        portalOrderContext = {
            ...portalOrderContext,
            customer: opts.customer || portalOrderContext.customer,
            onSaveDraft: opts.onSaveDraft || portalOrderContext.onSaveDraft,
            onSubmitQuote: opts.onSubmitQuote || portalOrderContext.onSubmitQuote,
            onCancelDraftEdit: opts.onCancelDraftEdit || portalOrderContext.onCancelDraftEdit
        };
        if (isPortalOrderMode()) {
            renderOrdersModule();
        }
    },
    setPortalCustomer: (customer) => {
        portalOrderContext.customer = customer || null;
        if (isPortalOrderMode()) {
            renderOrdersModule();
        }
    },
    selectPortalProductShortcut,
    loadPortalDraftForEdit,
    resetPortalBuilder: resetPortalBuilderState
};
