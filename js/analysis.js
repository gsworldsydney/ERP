// ============================================================
// GSWORLD TOTAL ERP SYSTEM - Order & Product Statistics / Analysis Module
// File: js/analysis.js
// Provides period-based analytics (default: last 6 months),
// category/model share (e.g. FAA subtypes), width distribution,
// projection/drop counts, powder coating ratios & colors,
// Width x Projection matrix, CSV/PDF export & live Supabase sync.
// ============================================================

(function (window) {
    'use strict';

    const PALETTE = [
        '#3b82f6', // Sapphire Blue
        '#34d399', // Emerald
        '#a78bfa', // Violet
        '#f59e0b', // Amber
        '#38bdf8', // Cyan
        '#fb7185', // Rose
        '#14b8a6', // Teal
        '#f97316', // Orange
        '#818cf8', // Indigo
        '#84cc16'  // Lime
    ];

    const WIDTH_BUCKETS = [
        { key: 'w_le_2500', label: '≤ 2,500mm', min: 0, max: 2500 },
        { key: 'w_2501_3500', label: '2,501 – 3,500mm', min: 2501, max: 3500 },
        { key: 'w_3501_4500', label: '3,501 – 4,500mm', min: 3501, max: 4500 },
        { key: 'w_4501_5500', label: '4,501 – 5,500mm', min: 4501, max: 5500 },
        { key: 'w_5501_6500', label: '5,501 – 6,500mm', min: 5501, max: 6500 },
        { key: 'w_gt_6500', label: '> 6,500mm', min: 6501, max: Infinity }
    ];

    const DROP_BUCKETS = [
        { key: 'd_le_1800', label: '≤ 1,800mm', min: 0, max: 1800 },
        { key: 'd_1801_2200', label: '1,801 – 2,200mm', min: 1801, max: 2200 },
        { key: 'd_2201_2700', label: '2,201 – 2,700mm', min: 2201, max: 2700 },
        { key: 'd_2701_3200', label: '2,701 – 3,200mm', min: 2701, max: 3200 },
        { key: 'd_3201_3700', label: '3,201 – 3,700mm', min: 3201, max: 3700 },
        { key: 'd_gt_3700', label: '> 3,700mm', min: 3701, max: Infinity }
    ];

    const KNOWN_CATEGORIES = ['FAA', 'WA', 'OZTECH', 'Genius', 'TruScreen', 'Louvre'];

    // Default range: Today minus 6 months -> Today
    function formatDateYmd(d) {
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return `${y}-${m}-${day}`;
    }

    function subtractMonthsClamped(dateObj, months) {
        const y = dateObj.getFullYear();
        const m = dateObj.getMonth() - months;
        const d = dateObj.getDate();
        const targetFirst = new Date(y, m, 1);
        const lastDay = new Date(targetFirst.getFullYear(), targetFirst.getMonth() + 1, 0).getDate();
        return new Date(targetFirst.getFullYear(), targetFirst.getMonth(), Math.min(d, lastDay));
    }

    function computePresetRange(preset) {
        const now = new Date();
        const to = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        let from = new Date(to);

        if (preset === '1M') {
            from = subtractMonthsClamped(to, 1);
        } else if (preset === '3M') {
            from = subtractMonthsClamped(to, 3);
        } else if (preset === '6M') {
            from = subtractMonthsClamped(to, 6);
        } else if (preset === '1Y') {
            from = subtractMonthsClamped(to, 12);
        } else if (preset === 'YTD') {
            from = new Date(to.getFullYear(), 0, 1);
        } else if (preset === 'ALL') {
            return { fromDate: '', toDate: '' };
        }
        return {
            fromDate: formatDateYmd(from),
            toDate: formatDateYmd(to)
        };
    }

    const defaultSixMonths = computePresetRange('6M');

    const state = {
        preset: '6M',
        fromDate: defaultSixMonths.fromDate,
        toDate: defaultSixMonths.toDate,
        docType: 'CONFIRMED', // CONFIRMED (ORDER+INVOICE), ALL, ORDER, INVOICE, QUOTE
        category: 'ALL',      // ALL, FAA, WA, OZTECH, Genius, TruScreen, Louvre
        model: 'ALL',
        powderCoat: 'ALL',    // ALL, YES, NO
        searchQuery: '',
        widthMode: 'BUCKET',  // BUCKET | EXACT
        dropMode: 'EXACT',    // EXACT | BUCKET
        drillWidthKey: '',    // Optional bucket filter when clicking a width bar
        drillDropKey: '',     // Optional drop/projection filter when clicking a drop bar
        sortField: 'dateStr',
        sortDir: 'desc',
        isSyncing: false,
        lastSyncAt: ''
    };

    let lastComputedDataset = null;
    let stylesInjected = false;

    function t(en, ko) {
        return window.L ? window.L(en, ko) : en;
    }

    function esc(str) {
        return String(str ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }

    function fmtNum(n) {
        return Math.round(Number(n) || 0).toLocaleString('en-AU');
    }

    function fmtPct(part, total) {
        if (!total || total <= 0) return '0.0%';
        return `${((part / total) * 100).toFixed(1)}%`;
    }

    function fmtAud(n) {
        return '$' + Number(n || 0).toLocaleString('en-AU', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
    }

    function fmtAudExact(n) {
        return '$' + Number(n || 0).toLocaleString('en-AU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }

    function stripPriceInfo(val) {
        if (val === null || val === undefined) return '';
        return String(val)
            .replace(/[ \t]*\(\s*[+\-]?\s*\$[\d,.]+[^)]*\)/gi, '')
            .replace(/[ \t]*\(\s*[+\-]\s*[\d.]+\s*%\s*\)/gi, '')
            .replace(/[ \t]*\(\s*Included\s*\)/gi, '')
            .replace(/[ \t]*[+\-]?\$\s*[\d,.]+(?:\s*\/\s*[a-zA-Z0-9²]+)?/g, '')
            .replace(/[ \t]{2,}/g, ' ')
            .trim();
    }

    function parseOrderDate(ord) {
        const candidates = [ord?.order_date, ord?.created_at, ord?.updated_at, ord?.invoice_date];
        for (const raw of candidates) {
            if (!raw) continue;
            const s = String(raw).trim();
            if (!s) continue;

            // YYYY-MM-DD or ISO timestamp
            const isoMatch = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
            if (isoMatch) {
                const y = parseInt(isoMatch[1], 10);
                const m = parseInt(isoMatch[2], 10) - 1;
                const d = parseInt(isoMatch[3], 10);
                const dt = new Date(y, m, d);
                if (!isNaN(dt.getTime())) return dt;
            }

            // DD/MM/YYYY or DD-MM-YYYY (AU standard)
            const auMatch = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
            if (auMatch) {
                const d = parseInt(auMatch[1], 10);
                const m = parseInt(auMatch[2], 10) - 1;
                const y = parseInt(auMatch[3], 10);
                const dt = new Date(y, m, d);
                if (!isNaN(dt.getTime())) return dt;
            }

            const parsed = new Date(s);
            if (!isNaN(parsed.getTime())) {
                return new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
            }
        }
        return null;
    }

    function normalizeCategory(rawCode, rawModel) {
        const codeUp = String(rawCode || '').trim().toUpperCase();
        const modUp = String(rawModel || '').trim().toUpperCase();
        if (codeUp === 'FAA' || modUp.includes('FAMILY') || modUp.includes('MILLENNIUM') || modUp.includes('KOMPAKT') || modUp.includes('TITAN')) return 'FAA';
        if (codeUp === 'WA' || codeUp.includes('WINDOW') || modUp.includes('WINDOW AWNING') || modUp.includes('PIVOT ARM')) return 'WA';
        if (codeUp === 'OZTECH' || modUp.includes('OZTECH') || modUp.includes('PERGOLA')) return 'OZTECH';
        if (codeUp === 'GENIUS' || modUp.includes('GENIUS')) return 'Genius';
        if (codeUp === 'TRUSCREEN' || modUp.includes('TRUSCREEN')) return 'TruScreen';
        if (codeUp === 'LOUVRE' || modUp.includes('LOUVRE')) return 'Louvre';
        return rawCode ? String(rawCode).trim() : 'Other';
    }

    function normalizeModelName(category, rawModel, isKit) {
        let clean = stripPriceInfo(String(rawModel || ''))
            .replace(/\s*\(\+\d+\s*more\)/gi, '')
            .replace(/\s*\(KIT\)/gi, '')
            .replace(/\s*-\s*(?:SINGLE|DOUBLE|TRIPLE)\s+MODULE.*$/i, '')
            .trim();

        const low = clean.toLowerCase();
        if (category === 'FAA') {
            if (low.includes('kompakt')) clean = 'Family Kompakt-C';
            else if (low.includes('millennium')) clean = 'Millennium';
            else if (low.includes('family') && low.includes('flex')) clean = 'Family Flex';
            else if (low.includes('titan') && low.includes('flex')) clean = 'Family Flex';
            else if (low.includes('flex')) clean = 'Family Flex';
            else if (low.includes('basic')) clean = 'Family Basic';
            else if (low.includes('trendy')) clean = 'Titan Trendy';
            else if (low.includes('titan')) clean = 'Titan Open';
            else if (low.includes('family') || !clean || low === 'faa') clean = 'Family Complete';
        } else if (!clean) {
            clean = category;
        }

        return isKit ? `${clean} (KIT)` : clean;
    }

    function normalizeOperation(rawMotor) {
        const s = stripPriceInfo(String(rawMotor || '')).trim();
        const low = s.toLowerCase();
        if (!s || low === 'n/a' || low === 'none') return 'N/A';
        if (low.includes('manual') || low.includes('crank') || low.includes('gearbox')) return 'Manual (Crank)';
        if (low.includes('spring')) return 'Spring';
        if (low.includes('somfy')) return 'Motorised (Somfy)';
        if (low.includes('alpha')) return 'Motorised (Alpha)';
        if (low.includes('linak')) return 'Motorised (Linak)';
        if (low.includes('motor')) return 'Motorised (Other)';
        return s;
    }

    function resolveColorSwatch(colorName) {
        const low = String(colorName || '').toLowerCase();
        if (low.includes('monument')) return '#3a3d40';
        if (low.includes('black') || low.includes('night sky') || low.includes('ebony')) return '#111827';
        if (low.includes('woodland') || low.includes('basalt') || low.includes('charcoal')) return '#4b5563';
        if (low.includes('surfmist') || low.includes('off-white') || low.includes('classic cream')) return '#e5e7eb';
        if (low.includes('pearl white') || low === 'white' || low.includes('white')) return '#f8fafc';
        if (low.includes('silver') || low.includes('anodis')) return '#94a3b8';
        if (low.includes('paperbark') || low.includes('dune') || low.includes('sand') || low.includes('beige')) return '#c7b89e';
        if (low.includes('jasper') || low.includes('bronze') || low.includes('brown')) return '#6f5c4d';
        if (low.includes('ironstone') || low.includes('deep ocean') || low.includes('blue')) return '#334155';
        if (low.includes('pale eucalypt') || low.includes('cottage green') || low.includes('green')) return '#4d6b53';
        if (low.includes('mill finish')) return '#cbd5e1';
        return '#60a5fa';
    }

    function getAllRawOrders() {
        if (window.ERPState && typeof window.ERPState.getOrders === 'function') {
            const list = window.ERPState.getOrders();
            if (Array.isArray(list)) return list;
        }
        try {
            const raw = localStorage.getItem('gsworld_erp_orders_v1') || localStorage.getItem('gsworld_erp_orders');
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed)) return parsed;
            }
        } catch (_) {}
        return [];
    }

    function extractNormalizedLineItems(orders) {
        const rows = [];
        (orders || []).forEach(ord => {
            if (!ord) return;
            const dateObj = parseOrderDate(ord);
            const dateStr = dateObj ? formatDateYmd(dateObj) : '';
            const monthKey = dateObj ? `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, '0')}` : 'Unknown';
            const docType = String(ord.doc_type || 'ORDER').trim().toUpperCase();
            const orderNo = String(ord.sales_no || ord.order_no || ord.id || '-').trim();
            const customerName = String(ord.customer_name || 'Walk-in / Unknown').trim();
            const customerCardId = String(ord.customer_card_id || '').trim();
            const source = String(ord.source || 'Internal').trim();
            const rawItems = (Array.isArray(ord.items) && ord.items.length > 0) ? ord.items : [ord];

            rawItems.forEach((it, idx) => {
                if (!it) return;
                const qty = Math.max(1, parseInt(it.qty ?? ord.qty ?? 1, 10) || 1);
                const category = normalizeCategory(it.product_code || ord.product_code, it.product_model || ord.product_model);
                const isKit = ord.order_kind === 'kit_only'
                    || String(it.fabric_spec || ord.fabric_spec || '').toLowerCase().includes('kit only')
                    || String(it.product_model || ord.product_model || '').toLowerCase().includes('(kit)');
                const model = normalizeModelName(category, it.product_model || ord.product_model || it.product_code || ord.product_code, isKit);
                const widthMm = Math.round(Number(it.width_mm ?? ord.width_mm) || 0);
                const dropMm = Math.round(Number(it.drop_mm ?? ord.drop_mm) || 0);

                const rawFrameColor = stripPriceInfo(it.frame_color || ord.frame_color || 'White') || 'White';
                const cleanColor = rawFrameColor
                    .replace(/\s*\(FRAME ONLY\)/i, '')
                    .replace(/\s*\(FULL\)/i, '')
                    .trim() || 'White';

                const ledRaw = String(it.led_summary || ord.led_summary || '').toUpperCase();
                const hasLed = Boolean(ledRaw && !ledRaw.includes('NO LED') && !ledRaw.includes('NONE') && !/\(N\/A/i.test(ledRaw));
                const isMaxiLed = hasLed && ledRaw.includes('MAXI');
                const isMillennium = model.toLowerCase().includes('millennium');
                const isFamilyBasic = model.toLowerCase().includes('basic');
                const isDefaultWhite = /^white$/i.test(cleanColor);

                const ov = (it.work_direction_overrides && typeof it.work_direction_overrides === 'object')
                    ? it.work_direction_overrides
                    : ((ord.work_direction_overrides && typeof ord.work_direction_overrides === 'object') ? ord.work_direction_overrides : {});

                let pcApplied = true;
                if (ov.pcApplied !== undefined && String(ov.pcApplied).trim() !== '') {
                    pcApplied = String(ov.pcApplied).trim().toUpperCase() === 'YES';
                } else {
                    pcApplied = !(isDefaultWhite && !isMaxiLed && !isMillennium);
                }

                let pcType = 'Standard (No PC)';
                if (pcApplied) {
                    if (ov.pcType) {
                        pcType = String(ov.pcType).trim();
                    } else if (isFamilyBasic && isDefaultWhite && !isMaxiLed) {
                        pcType = 'Part Only';
                    } else if (rawFrameColor.toUpperCase().includes('FRAME ONLY')) {
                        pcType = 'Frame Only';
                    } else {
                        pcType = 'Full PC';
                    }
                }

                const fabric = stripPriceInfo(it.fabric_spec || ord.fabric_spec || '') || (isKit ? 'KIT Only (No Fabric)' : 'Unspecified');
                const operation = normalizeOperation(it.motor_type || ord.motor_type);
                const hasValance = Boolean(
                    it.valance_enabled || ord.valance_enabled
                    || ((it.valance_type || ord.valance_type) && String(it.valance_type || ord.valance_type).toLowerCase() !== 'no valance')
                );
                const rawDisp = String(it.dispatch_type || ord.dispatch_type || '').trim();
                const dispatchType = /pick/i.test(rawDisp) ? 'Pick Up' : (/deliv/i.test(rawDisp) ? 'Delivery' : (ord.ship_to ? 'Delivery' : 'Pick Up'));

                let amount = Number(it.total_amount);
                if (!Number.isFinite(amount) || amount <= 0) {
                    amount = rawItems.length === 1 ? (Number(ord.total_amount) || 0) : (Number(it.subtotal) || 0);
                }

                rows.push({
                    uid: `${orderNo}-${idx}`,
                    order_id: ord.id || orderNo,
                    order_no: orderNo,
                    doc_type: docType,
                    dateObj,
                    dateStr,
                    monthKey,
                    customer_name: customerName,
                    customer_card_id: customerCardId,
                    source,
                    category,
                    model,
                    is_kit: isKit,
                    width_mm: widthMm,
                    drop_mm: dropMm,
                    qty,
                    frame_color: cleanColor,
                    powder_coat_applied: pcApplied,
                    powder_coat_type: pcType,
                    fabric,
                    operation,
                    has_led: hasLed,
                    has_valance: hasValance,
                    dispatch_type: dispatchType,
                    amount
                });
            });
        });
        return rows;
    }

    function matchesDateRange(row) {
        if (!state.fromDate && !state.toDate) return true;
        if (!row.dateStr) return false;
        if (state.fromDate && row.dateStr < state.fromDate) return false;
        if (state.toDate && row.dateStr > state.toDate) return false;
        return true;
    }

    function matchesDocType(row, docFilter = state.docType) {
        if (docFilter === 'ALL') return true;
        if (docFilter === 'CONFIRMED') return row.doc_type === 'ORDER' || row.doc_type === 'INVOICE';
        return row.doc_type === docFilter;
    }

    function getWidthBucket(mm) {
        const n = Number(mm) || 0;
        if (n <= 0) return { key: 'w_unknown', label: 'Unspecified', min: 0, max: 0 };
        return WIDTH_BUCKETS.find(b => n >= b.min && n <= b.max) || WIDTH_BUCKETS[WIDTH_BUCKETS.length - 1];
    }

    function getDropBucket(mm) {
        const n = Number(mm) || 0;
        if (n <= 0) return { key: 'd_unknown', label: 'Unspecified', min: 0, max: 0 };
        return DROP_BUCKETS.find(b => n >= b.min && n <= b.max) || DROP_BUCKETS[DROP_BUCKETS.length - 1];
    }

    function computeAnalytics() {
        const allOrders = getAllRawOrders();
        const allLines = extractNormalizedLineItems(allOrders);

        // Step 1: Date range filter
        const inRangeAllDocTypes = allLines.filter(matchesDateRange);

        // Count how many quotes/pending exist in range if confirmed is empty
        const quoteLinesInRange = inRangeAllDocTypes.filter(r => r.doc_type === 'QUOTE' || r.doc_type === 'PENDING');

        // Step 2: Doc Type filter (for category pill counters)
        const inRangeDocFiltered = inRangeAllDocTypes.filter(r => matchesDocType(r, state.docType));

        const categoryUnitCounts = { ALL: 0 };
        KNOWN_CATEGORIES.forEach(c => { categoryUnitCounts[c] = 0; });
        inRangeDocFiltered.forEach(r => {
            categoryUnitCounts.ALL += r.qty;
            categoryUnitCounts[r.category] = (categoryUnitCounts[r.category] || 0) + r.qty;
        });

        // Step 3: Category filter (for model dropdown options)
        const categoryFiltered = state.category === 'ALL'
            ? inRangeDocFiltered
            : inRangeDocFiltered.filter(r => r.category === state.category);

        const availableModelsMap = new Map();
        categoryFiltered.forEach(r => {
            availableModelsMap.set(r.model, (availableModelsMap.get(r.model) || 0) + r.qty);
        });
        const availableModels = Array.from(availableModelsMap.entries())
            .sort((a, b) => b[1] - a[1])
            .map(([name, qty]) => ({ name, qty }));

        // If selected model no longer exists in this category, reset to ALL
        if (state.model !== 'ALL' && !availableModelsMap.has(state.model)) {
            state.model = 'ALL';
        }

        // Step 4: Model, Powder Coat, Search Query filters
        const q = String(state.searchQuery || '').trim().toLowerCase();
        const baseFiltered = categoryFiltered.filter(r => {
            if (state.model !== 'ALL' && r.model !== state.model) return false;
            if (state.powderCoat === 'YES' && !r.powder_coat_applied) return false;
            if (state.powderCoat === 'NO' && r.powder_coat_applied) return false;
            if (q) {
                const hay = `${r.order_no} ${r.customer_name} ${r.category} ${r.model} ${r.frame_color} ${r.fabric} ${r.operation} ${r.width_mm} ${r.drop_mm}`.toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });

        // Aggregations on baseFiltered
        const uniqueOrderNos = new Set();
        let totalUnits = 0;
        let totalAmount = 0;
        let pcYesUnits = 0;
        let pcNoUnits = 0;
        let widthWeightedSum = 0;
        let widthWeightUnits = 0;
        let minWidth = Infinity;
        let maxWidth = 0;
        let dropWeightedSum = 0;
        let dropWeightUnits = 0;
        let minDrop = Infinity;
        let maxDrop = 0;

        const breakdownMap = new Map(); // Category (when ALL) or Model (when category selected)
        const pcTypeMap = new Map();
        const colorMap = new Map();
        const widthBucketMap = new Map();
        WIDTH_BUCKETS.forEach(b => widthBucketMap.set(b.key, { key: b.key, label: b.label, units: 0, orders: new Set(), dropSum: 0, dropUnits: 0 }));
        const exactWidthMap = new Map();
        const exactDropMap = new Map();
        const dropBucketMap = new Map();
        DROP_BUCKETS.forEach(b => dropBucketMap.set(b.key, { key: b.key, label: b.label, units: 0, orders: new Set() }));

        const opMap = new Map();
        const fabricMap = new Map();
        const customerMap = new Map();
        const dispatchMap = new Map();
        const monthMap = new Map();
        const matrixMap = new Map(); // widthBucketKey -> Map(dropVal -> units)
        let ledUnits = 0;
        let valanceUnits = 0;
        let kitUnits = 0;

        baseFiltered.forEach(r => {
            uniqueOrderNos.add(r.order_no);
            totalUnits += r.qty;
            totalAmount += r.amount;

            if (r.powder_coat_applied) pcYesUnits += r.qty;
            else pcNoUnits += r.qty;

            pcTypeMap.set(r.powder_coat_type, (pcTypeMap.get(r.powder_coat_type) || 0) + r.qty);

            if (r.width_mm > 0) {
                widthWeightedSum += r.width_mm * r.qty;
                widthWeightUnits += r.qty;
                if (r.width_mm < minWidth) minWidth = r.width_mm;
                if (r.width_mm > maxWidth) maxWidth = r.width_mm;

                const wb = getWidthBucket(r.width_mm);
                if (widthBucketMap.has(wb.key)) {
                    const entry = widthBucketMap.get(wb.key);
                    entry.units += r.qty;
                    entry.orders.add(r.order_no);
                    if (r.drop_mm > 0) {
                        entry.dropSum += r.drop_mm * r.qty;
                        entry.dropUnits += r.qty;
                    }
                }
                exactWidthMap.set(r.width_mm, (exactWidthMap.get(r.width_mm) || 0) + r.qty);
            }

            if (r.drop_mm > 0) {
                dropWeightedSum += r.drop_mm * r.qty;
                dropWeightUnits += r.qty;
                if (r.drop_mm < minDrop) minDrop = r.drop_mm;
                if (r.drop_mm > maxDrop) maxDrop = r.drop_mm;

                exactDropMap.set(r.drop_mm, (exactDropMap.get(r.drop_mm) || 0) + r.qty);
                const db = getDropBucket(r.drop_mm);
                if (dropBucketMap.has(db.key)) {
                    const entry = dropBucketMap.get(db.key);
                    entry.units += r.qty;
                    entry.orders.add(r.order_no);
                }
            }

            if (r.width_mm > 0 && r.drop_mm > 0) {
                const wbKey = getWidthBucket(r.width_mm).key;
                if (!matrixMap.has(wbKey)) matrixMap.set(wbKey, new Map());
                const colMap = matrixMap.get(wbKey);
                colMap.set(r.drop_mm, (colMap.get(r.drop_mm) || 0) + r.qty);
            }

            // Primary breakdown key: Category if ALL, Model if specific Category
            const bKey = state.category === 'ALL' ? r.category : r.model;
            if (!breakdownMap.has(bKey)) {
                breakdownMap.set(bKey, { label: bKey, units: 0, orders: new Set(), amount: 0, pcYes: 0 });
            }
            const bEntry = breakdownMap.get(bKey);
            bEntry.units += r.qty;
            bEntry.orders.add(r.order_no);
            bEntry.amount += r.amount;
            if (r.powder_coat_applied) bEntry.pcYes += r.qty;

            // Color
            if (!colorMap.has(r.frame_color)) {
                colorMap.set(r.frame_color, { label: r.frame_color, units: 0, pcYes: 0 });
            }
            const cEntry = colorMap.get(r.frame_color);
            cEntry.units += r.qty;
            if (r.powder_coat_applied) cEntry.pcYes += r.qty;

            // Secondary specs
            opMap.set(r.operation, (opMap.get(r.operation) || 0) + r.qty);
            fabricMap.set(r.fabric, (fabricMap.get(r.fabric) || 0) + r.qty);
            dispatchMap.set(r.dispatch_type, (dispatchMap.get(r.dispatch_type) || 0) + r.qty);
            if (r.has_led) ledUnits += r.qty;
            if (r.has_valance) valanceUnits += r.qty;
            if (r.is_kit) kitUnits += r.qty;

            // Customer
            if (!customerMap.has(r.customer_name)) {
                customerMap.set(r.customer_name, { name: r.customer_name, units: 0, orders: new Set(), amount: 0 });
            }
            const cuEntry = customerMap.get(r.customer_name);
            cuEntry.units += r.qty;
            cuEntry.orders.add(r.order_no);
            cuEntry.amount += r.amount;

            // Month trend
            if (r.monthKey && r.monthKey !== 'Unknown') {
                if (!monthMap.has(r.monthKey)) {
                    monthMap.set(r.monthKey, { monthKey: r.monthKey, units: 0, orders: new Set(), amount: 0 });
                }
                const mEntry = monthMap.get(r.monthKey);
                mEntry.units += r.qty;
                mEntry.orders.add(r.order_no);
                mEntry.amount += r.amount;
            }
        });

        // Build complete monthly sequence for the active date range (up to 18 months so 6M / 1Y look smooth)
        const monthSeries = buildMonthSeries(monthMap);

        const breakdownList = Array.from(breakdownMap.values())
            .map(e => ({ ...e, orderCount: e.orders.size }))
            .sort((a, b) => b.units - a.units);

        const colorList = Array.from(colorMap.values()).sort((a, b) => b.units - a.units);
        const pcTypeList = Array.from(pcTypeMap.entries())
            .map(([label, units]) => ({ label, units }))
            .sort((a, b) => b.units - a.units);

        const widthBucketList = Array.from(widthBucketMap.values()).map(e => ({
            key: e.key,
            label: e.label,
            units: e.units,
            orderCount: e.orders.size,
            avgDrop: e.dropUnits > 0 ? Math.round(e.dropSum / e.dropUnits) : 0
        }));

        const exactWidthList = Array.from(exactWidthMap.entries())
            .map(([mm, units]) => ({ key: String(mm), mm, label: `${fmtNum(mm)}mm`, units }))
            .sort((a, b) => b.units - a.units || a.mm - b.mm);

        const exactDropList = Array.from(exactDropMap.entries())
            .map(([mm, units]) => ({ key: String(mm), mm, label: `${fmtNum(mm)}mm`, units }))
            .sort((a, b) => a.mm - b.mm);

        const dropBucketList = Array.from(dropBucketMap.values()).map(e => ({
            key: e.key,
            label: e.label,
            units: e.units,
            orderCount: e.orders.size
        }));

        const opList = Array.from(opMap.entries())
            .map(([label, units]) => ({ label, units }))
            .sort((a, b) => b.units - a.units);

        const fabricList = Array.from(fabricMap.entries())
            .map(([label, units]) => ({ label, units }))
            .sort((a, b) => b.units - a.units);

        const customerList = Array.from(customerMap.values())
            .map(e => ({ name: e.name, units: e.units, orderCount: e.orders.size, amount: e.amount }))
            .sort((a, b) => b.units - a.units || b.amount - a.amount);

        const dispatchList = Array.from(dispatchMap.entries())
            .map(([label, units]) => ({ label, units }))
            .sort((a, b) => b.units - a.units);

        // Top distinct projection/drop columns for Width x Projection heatmap (max 8 columns sorted ascending)
        const matrixCols = Array.from(exactDropMap.entries())
            .sort((a, b) => b[1] - a[1])
            .slice(0, 8)
            .map(([mm]) => mm)
            .sort((a, b) => a - b);

        // Apply optional drill-down filter for the bottom raw line-items table
        let tableRows = baseFiltered.slice();
        if (state.drillWidthKey) {
            if (state.widthMode === 'BUCKET') {
                tableRows = tableRows.filter(r => getWidthBucket(r.width_mm).key === state.drillWidthKey);
            } else {
                tableRows = tableRows.filter(r => String(r.width_mm) === state.drillWidthKey);
            }
        }
        if (state.drillDropKey) {
            if (state.dropMode === 'EXACT') {
                tableRows = tableRows.filter(r => String(r.drop_mm) === state.drillDropKey);
            } else {
                tableRows = tableRows.filter(r => getDropBucket(r.drop_mm).key === state.drillDropKey);
            }
        }

        // Sort tableRows
        tableRows.sort((a, b) => {
            const dir = state.sortDir === 'asc' ? 1 : -1;
            const f = state.sortField;
            if (f === 'width_mm' || f === 'drop_mm' || f === 'qty' || f === 'amount') {
                return ((Number(a[f]) || 0) - (Number(b[f]) || 0)) * dir;
            }
            return String(a[f] || '').localeCompare(String(b[f] || '')) * dir;
        });

        return {
            totalOrdersAllDb: allOrders.length,
            quoteLinesInRangeCount: quoteLinesInRange.length,
            categoryUnitCounts,
            availableModels,
            filteredLines: baseFiltered,
            tableRows,
            kpis: {
                orderCount: uniqueOrderNos.size,
                lineCount: baseFiltered.length,
                totalUnits,
                totalAmount,
                avgOrderValue: uniqueOrderNos.size > 0 ? totalAmount / uniqueOrderNos.size : 0,
                pcYesUnits,
                pcNoUnits,
                pcRate: totalUnits > 0 ? (pcYesUnits / totalUnits) * 100 : 0,
                avgWidth: widthWeightUnits > 0 ? Math.round(widthWeightedSum / widthWeightUnits) : 0,
                minWidth: minWidth === Infinity ? 0 : minWidth,
                maxWidth,
                avgDrop: dropWeightUnits > 0 ? Math.round(dropWeightedSum / dropWeightUnits) : 0,
                minDrop: minDrop === Infinity ? 0 : minDrop,
                maxDrop,
                topItem: breakdownList[0] || null
            },
            monthSeries,
            breakdownList,
            pcTypeList,
            colorList,
            widthBucketList,
            exactWidthList,
            exactDropList,
            dropBucketList,
            matrixCols,
            matrixMap,
            opList,
            fabricList,
            customerList,
            dispatchList,
            extras: { ledUnits, valanceUnits, kitUnits }
        };
    }

    function buildMonthSeries(monthMap) {
        const series = [];
        if (state.fromDate && state.toDate) {
            const [fy, fm] = state.fromDate.split('-').map(Number);
            const [ty, tm] = state.toDate.split('-').map(Number);
            if (fy && fm && ty && tm) {
                const start = new Date(fy, fm - 1, 1);
                const end = new Date(ty, tm - 1, 1);
                const cur = new Date(start);
                let guard = 0;
                while (cur <= end && guard < 24) {
                    const key = `${cur.getFullYear()}-${String(cur.getMonth() + 1).padStart(2, '0')}`;
                    const hit = monthMap.get(key);
                    series.push({
                        monthKey: key,
                        label: cur.toLocaleDateString('en-AU', { month: 'short', year: '2-digit' }),
                        units: hit ? hit.units : 0,
                        orders: hit ? hit.orders.size : 0,
                        amount: hit ? hit.amount : 0
                    });
                    cur.setMonth(cur.getMonth() + 1);
                    guard++;
                }
                return series;
            }
        }
        return Array.from(monthMap.values())
            .sort((a, b) => a.monthKey.localeCompare(b.monthKey))
            .slice(-12)
            .map(e => {
                const [yy, mm] = e.monthKey.split('-').map(Number);
                const d = new Date(yy, (mm || 1) - 1, 1);
                return {
                    monthKey: e.monthKey,
                    label: isNaN(d.getTime()) ? e.monthKey : d.toLocaleDateString('en-AU', { month: 'short', year: '2-digit' }),
                    units: e.units,
                    orders: e.orders.size,
                    amount: e.amount
                };
            });
    }

    // ------------------------------------------------------------
    // SVG Chart Renderers (Zero External Dependencies, Theme Native)
    // ------------------------------------------------------------
    function renderDonutSvg(segments, centerTop, centerBottom, size = 168) {
        const total = segments.reduce((acc, s) => acc + (Number(s.value) || 0), 0);
        const r = 60;
        const cx = size / 2;
        const cy = size / 2;
        const circ = 2 * Math.PI * r;

        if (total <= 0) {
            return `
                <svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" class="an-donut-svg">
                    <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="var(--border-strong)" stroke-width="18" opacity="0.45"></circle>
                    <text x="${cx}" y="${cy - 2}" text-anchor="middle" fill="var(--text-muted)" font-size="14" font-weight="800">0</text>
                    <text x="${cx}" y="${cy + 15}" text-anchor="middle" fill="var(--text-muted)" font-size="10" font-weight="600">${esc(centerBottom)}</text>
                </svg>
            `;
        }

        let offset = 0;
        const arcs = segments.filter(s => s.value > 0).map(seg => {
            const frac = seg.value / total;
            const dash = Math.max(2, frac * circ - (segments.length > 1 ? 2 : 0));
            const gap = Math.max(0, circ - dash);
            const dashOffset = -offset;
            offset += frac * circ;
            return `
                <circle
                    cx="${cx}" cy="${cy}" r="${r}"
                    fill="none"
                    stroke="${seg.color}"
                    stroke-width="18"
                    stroke-dasharray="${dash.toFixed(2)} ${gap.toFixed(2)}"
                    stroke-dashoffset="${dashOffset.toFixed(2)}"
                    stroke-linecap="butt"
                    transform="rotate(-90 ${cx} ${cy})"
                >
                    <title>${esc(seg.label)}: ${fmtNum(seg.value)} (${fmtPct(seg.value, total)})</title>
                </circle>
            `;
        }).join('');

        return `
            <svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" class="an-donut-svg">
                <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="var(--surface-subtle)" stroke-width="18"></circle>
                ${arcs}
                <text x="${cx}" y="${cy - 3}" text-anchor="middle" fill="var(--text)" font-size="18" font-weight="800" font-family="var(--font-mono)">${esc(centerTop)}</text>
                <text x="${cx}" y="${cy + 14}" text-anchor="middle" fill="var(--text-muted)" font-size="10.5" font-weight="600">${esc(centerBottom)}</text>
            </svg>
        `;
    }

    function renderMonthlyTrendSvg(series) {
        if (!series || series.length === 0) {
            return `<div class="an-empty-mini">${t('No monthly trend data in selected range.', '선택된 기간에 월별 데이터가 없습니다.')}</div>`;
        }
        const maxUnits = Math.max(1, ...series.map(s => s.units));
        const W = 720;
        const H = 188;
        const padL = 36;
        const padR = 16;
        const padT = 22;
        const padB = 34;
        const plotW = W - padL - padR;
        const plotH = H - padT - padB;
        const step = plotW / Math.max(1, series.length);
        const barW = Math.min(44, Math.max(14, step * 0.56));

        const gridLines = [0, 0.25, 0.5, 0.75, 1].map(f => {
            const y = padT + plotH * (1 - f);
            const val = Math.round(maxUnits * f);
            return `
                <line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="var(--border)" stroke-dasharray="${f === 0 ? '' : '3 3'}"/>
                <text x="${padL - 6}" y="${(y + 3.5).toFixed(1)}" text-anchor="end" fill="var(--text-muted)" font-size="10" font-family="var(--font-mono)">${val}</text>
            `;
        }).join('');

        const bars = series.map((s, idx) => {
            const cx = padL + step * idx + step / 2;
            const h = s.units > 0 ? Math.max(4, (s.units / maxUnits) * plotH) : 0;
            const y = padT + plotH - h;
            const x = cx - barW / 2;
            return `
                <g class="an-trend-bar-group">
                    <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${h.toFixed(1)}" rx="5" fill="url(#anSapphireGrad)">
                        <title>${esc(s.label)}: ${fmtNum(s.units)} units · ${fmtNum(s.orders)} orders · ${fmtAud(s.amount)}</title>
                    </rect>
                    ${s.units > 0 ? `<text x="${cx.toFixed(1)}" y="${Math.max(12, y - 5).toFixed(1)}" text-anchor="middle" fill="var(--text)" font-size="10.5" font-weight="700" font-family="var(--font-mono)">${fmtNum(s.units)}</text>` : ''}
                    <text x="${cx.toFixed(1)}" y="${H - 12}" text-anchor="middle" fill="var(--text-muted)" font-size="10.5" font-weight="600">${esc(s.label)}</text>
                </g>
            `;
        }).join('');

        return `
            <svg viewBox="0 0 ${W} ${H}" style="width:100%; height:190px; display:block;" role="img" aria-label="Monthly Units Trend">
                <defs>
                    <linearGradient id="anSapphireGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stop-color="#60a5fa" stop-opacity="0.96"/>
                        <stop offset="100%" stop-color="#2563eb" stop-opacity="0.78"/>
                    </linearGradient>
                </defs>
                ${gridLines}
                ${bars}
            </svg>
        `;
    }

    // ------------------------------------------------------------
    // Scoped Dark Glass + Light Glass Styles
    // ------------------------------------------------------------
    function ensureStyles() {
        if (stylesInjected) return;
        stylesInjected = true;
        const styleEl = document.createElement('style');
        styleEl.id = 'gsworld-analysis-styles';
        styleEl.textContent = `
            .an-wrap { display: flex; flex-direction: column; gap: 16px; }
            .an-header-bar { display: flex; align-items: flex-start; justify-content: space-between; flex-wrap: wrap; gap: 14px; }
            .an-title-group h2 { margin: 0; font-size: 22px; font-weight: 800; color: var(--text); letter-spacing: -0.02em; display: flex; align-items: center; gap: 10px; }
            .an-title-group p { margin: 4px 0 0; font-size: 13px; color: var(--text-muted); }
            .an-period-chip { display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border-radius: 999px; background: var(--primary-soft); border: 1px solid rgba(59,130,246,0.32); color: var(--primary-light); font-size: 11.5px; font-weight: 700; font-family: var(--font-mono); }
            .an-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }

            .an-card { background: var(--surface); border: 1px solid var(--border); border-radius: 16px; padding: 18px 20px; box-shadow: var(--shadow-card); backdrop-filter: blur(18px); -webkit-backdrop-filter: blur(18px); }
            .an-card-header { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 10px; margin-bottom: 14px; }
            .an-card-title { font-size: 14.5px; font-weight: 800; color: var(--text); display: flex; align-items: center; gap: 8px; margin: 0; }
            .an-card-sub { font-size: 12px; color: var(--text-muted); font-weight: 500; }

            .an-filter-panel { display: flex; flex-direction: column; gap: 12px; }
            .an-filter-row { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
            .an-preset-group { display: inline-flex; align-items: center; gap: 4px; padding: 4px; border-radius: 11px; background: var(--surface-pill-track); border: 1px solid var(--border); }
            .an-preset-btn { padding: 6px 11px; border-radius: 8px; border: 1px solid transparent; background: transparent; color: var(--text-secondary); font-size: 12px; font-weight: 700; cursor: pointer; transition: all 0.16s ease; }
            .an-preset-btn:hover { color: var(--text); background: var(--surface-hover); }
            .an-preset-btn.active { background: var(--primary); color: #fff; box-shadow: 0 4px 12px var(--primary-glow); }

            .an-date-pair { display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border-radius: 10px; background: var(--surface-input); border: 1px solid var(--border); }
            .an-date-pair label { font-size: 11.5px; font-weight: 700; color: var(--text-muted); }
            .an-date-pair input[type="date"] { background: transparent; border: none; color: var(--text); font-family: var(--font-mono); font-size: 12.5px; font-weight: 700; outline: none; padding: 3px 2px; }

            .an-cat-tabs { display: flex; flex-wrap: wrap; gap: 6px; }
            .an-cat-pill { display: inline-flex; align-items: center; gap: 7px; padding: 7px 13px; border-radius: 999px; border: 1px solid var(--border); background: var(--surface-subtle); color: var(--text-secondary); font-size: 12.5px; font-weight: 700; cursor: pointer; transition: all 0.18s ease; }
            .an-cat-pill:hover { border-color: var(--primary-bright); color: var(--text); background: var(--surface-hover); }
            .an-cat-pill.active { background: var(--primary); border-color: var(--primary-bright); color: #fff; box-shadow: 0 6px 16px var(--primary-glow); }
            .an-cat-pill .an-pill-cnt { padding: 1px 7px; border-radius: 999px; font-size: 11px; font-family: var(--font-mono); background: rgba(255,255,255,0.14); color: inherit; }
            .an-cat-pill:not(.active) .an-pill-cnt { background: var(--surface-pill-track); color: var(--text-muted); }

            .an-select, .an-search-inp { height: 36px; padding: 0 11px; border-radius: 10px; border: 1px solid var(--border); background: var(--surface-input); color: var(--text); font-size: 12.5px; font-weight: 600; outline: none; }
            .an-select:focus, .an-search-inp:focus { border-color: var(--primary-bright); box-shadow: 0 0 0 3px var(--primary-soft); }
            .an-search-inp { min-width: 220px; flex: 1 1 220px; }

            .an-kpi-grid { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 12px; }
            @media (max-width: 1280px) { .an-kpi-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
            @media (max-width: 820px) { .an-kpi-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
            .an-kpi-card { background: var(--surface); border: 1px solid var(--border); border-radius: 14px; padding: 15px 16px; box-shadow: var(--shadow-card); display: flex; flex-direction: column; gap: 6px; position: relative; overflow: hidden; }
            .an-kpi-label { font-size: 11.5px; font-weight: 700; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.04em; display: flex; align-items: center; justify-content: space-between; }
            .an-kpi-val { font-size: 24px; font-weight: 800; color: var(--text); font-family: var(--font-mono); letter-spacing: -0.02em; line-height: 1.15; }
            .an-kpi-sub { font-size: 12px; color: var(--text-secondary); font-weight: 600; }

            .an-grid-2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; }
            .an-grid-3 { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; }
            @media (max-width: 1100px) { .an-grid-2, .an-grid-3 { grid-template-columns: 1fr; } }

            .an-donut-layout { display: grid; grid-template-columns: 176px minmax(0, 1fr); gap: 18px; align-items: center; }
            @media (max-width: 680px) { .an-donut-layout { grid-template-columns: 1fr; justify-items: center; } }
            .an-donut-svg { display: block; flex-shrink: 0; }

            .an-rank-list { display: flex; flex-direction: column; gap: 9px; width: 100%; }
            .an-rank-item { display: flex; flex-direction: column; gap: 4px; padding: 6px 8px; border-radius: 9px; border: 1px solid transparent; transition: background 0.15s, border-color 0.15s; }
            .an-rank-item.clickable { cursor: pointer; }
            .an-rank-item.clickable:hover { background: var(--surface-subtle); border-color: var(--border); }
            .an-rank-item.active-drill { background: var(--primary-soft); border-color: var(--primary-bright); }
            .an-rank-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; font-size: 12.5px; }
            .an-rank-name { display: inline-flex; align-items: center; gap: 7px; font-weight: 700; color: var(--text); min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
            .an-dot { width: 10px; height: 10px; border-radius: 50%; flex-shrink: 0; border: 1px solid rgba(148,163,184,0.45); }
            .an-rank-meta { display: inline-flex; align-items: center; gap: 8px; flex-shrink: 0; font-family: var(--font-mono); font-size: 12px; font-weight: 700; color: var(--text-secondary); }
            .an-rank-pct { color: var(--primary-light); min-width: 44px; text-align: right; }
            .an-bar-track { width: 100%; height: 7px; border-radius: 999px; background: var(--surface-pill-track); overflow: hidden; }
            .an-bar-fill { height: 100%; border-radius: 999px; transition: width 0.35s var(--ease-out-expo); }

            .an-mini-toggle { display: inline-flex; gap: 3px; padding: 3px; border-radius: 8px; background: var(--surface-pill-track); border: 1px solid var(--border); }
            .an-mini-toggle button { padding: 4px 9px; border-radius: 6px; border: none; background: transparent; color: var(--text-muted); font-size: 11px; font-weight: 700; cursor: pointer; }
            .an-mini-toggle button.active { background: var(--primary); color: #fff; }

            .an-matrix-wrap { overflow-x: auto; }
            .an-matrix-tbl { width: 100%; border-collapse: separate; border-spacing: 4px; font-size: 12px; }
            .an-matrix-tbl th { padding: 7px 8px; text-align: center; color: var(--text-muted); font-weight: 700; font-family: var(--font-mono); font-size: 11px; }
            .an-matrix-tbl th.an-row-hdr { text-align: left; color: var(--text-secondary); white-space: nowrap; }
            .an-matrix-cell { text-align: center; padding: 9px 6px; border-radius: 8px; font-family: var(--font-mono); font-weight: 800; font-size: 12px; border: 1px solid var(--border); transition: transform 0.15s; }
            .an-matrix-cell:hover { transform: scale(1.04); }

            .an-notice { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 10px; padding: 12px 16px; border-radius: 12px; background: var(--amber-soft); border: 1px solid rgba(245,158,11,0.35); color: var(--text); font-size: 13px; font-weight: 600; }
            .an-drill-chip { display: inline-flex; align-items: center; gap: 6px; padding: 4px 10px; border-radius: 999px; background: var(--primary-soft); border: 1px solid var(--primary-bright); color: var(--primary-light); font-size: 11.5px; font-weight: 700; cursor: pointer; }
            .an-empty-mini { padding: 28px 14px; text-align: center; color: var(--text-muted); font-size: 13px; font-weight: 600; }

            .an-tbl-scroll { overflow-x: auto; max-height: 460px; overflow-y: auto; border-radius: 10px; border: 1px solid var(--border); }
            .an-tbl { width: 100%; border-collapse: collapse; font-size: 12.5px; }
            .an-tbl thead th { position: sticky; top: 0; z-index: 2; background: var(--bg-elevated); color: var(--text-secondary); font-weight: 700; font-size: 11.5px; text-align: left; padding: 10px 10px; border-bottom: 1px solid var(--border-strong); white-space: nowrap; cursor: pointer; user-select: none; }
            .an-tbl thead th:hover { color: var(--text); }
            .an-tbl tbody td { padding: 9px 10px; border-bottom: 1px solid var(--border); color: var(--text); white-space: nowrap; }
            .an-tbl tbody tr:hover { background: var(--surface-subtle); }
            .an-badge { display: inline-flex; align-items: center; gap: 5px; padding: 2px 8px; border-radius: 999px; font-size: 11px; font-weight: 800; }
            .an-badge-pc-yes { background: var(--violet-soft); color: var(--violet); border: 1px solid rgba(167,139,250,0.3); }
            .an-badge-pc-no { background: var(--surface-pill-track); color: var(--text-muted); border: 1px solid var(--border); }
            .an-badge-order { background: var(--primary-soft); color: var(--primary-light); }
            .an-badge-invoice { background: var(--emerald-soft); color: var(--emerald); }
            .an-badge-quote { background: var(--amber-soft); color: var(--amber); }
            .an-mono { font-family: var(--font-mono); font-weight: 700; }
        `;
        document.head.appendChild(styleEl);
    }

    // ------------------------------------------------------------
    // Main Render
    // ------------------------------------------------------------
    function render() {
        const container = document.getElementById('view-analysis');
        if (!container) return;
        ensureStyles();

        const data = computeAnalytics();
        lastComputedDataset = data;
        const k = data.kpis;
        const isProjectionCategory = state.category === 'FAA' || state.category === 'OZTECH';
        const dropTermEn = isProjectionCategory ? 'Projection' : (state.category === 'ALL' ? 'Projection / Drop' : 'Drop / Length');
        const dropTermKo = isProjectionCategory ? '돌출 (Projection)' : (state.category === 'ALL' ? '돌출 / 길이' : '드롭 / 길이');

        const periodText = (state.fromDate && state.toDate)
            ? `${state.fromDate} ~ ${state.toDate}`
            : t('All Time', '전체 기간');

        // Donut 1: Category or Model Breakdown
        const breakdownTop = data.breakdownList.slice(0, 7);
        const breakdownOtherUnits = data.breakdownList.slice(7).reduce((s, x) => s + x.units, 0);
        const donut1Segs = breakdownTop.map((item, idx) => ({
            label: item.label,
            value: item.units,
            color: PALETTE[idx % PALETTE.length]
        }));
        if (breakdownOtherUnits > 0) {
            donut1Segs.push({ label: t('Others', '기타'), value: breakdownOtherUnits, color: '#64748b' });
        }

        // Donut 2: Powder Coating YES vs NO
        const pcDonutSegs = [
            { label: t('Powder Coat YES', '파우더 코팅 적용'), value: k.pcYesUnits, color: '#a78bfa' },
            { label: t('Standard / No PC', '기본 / 코팅 없음'), value: k.pcNoUnits, color: '#475569' }
        ];

        // Width list (Bucket or Exact)
        const widthRows = state.widthMode === 'BUCKET'
            ? data.widthBucketList
            : data.exactWidthList.slice(0, 14);
        const maxWidthBarUnits = Math.max(1, ...widthRows.map(x => x.units));

        // Drop / Projection list (Exact or Bucket)
        const dropRows = state.dropMode === 'EXACT'
            ? data.exactDropList
            : data.dropBucketList;
        const maxDropBarUnits = Math.max(1, ...dropRows.map(x => x.units));

        // Colors top 10
        const topColors = data.colorList.slice(0, 10);
        const maxColorUnits = Math.max(1, ...topColors.map(c => c.units));

        // Width x Projection Heatmap max
        let matrixMax = 1;
        data.matrixMap.forEach(colMap => {
            colMap.forEach(v => { if (v > matrixMax) matrixMax = v; });
        });

        const activeCategories = Array.from(new Set([
            ...KNOWN_CATEGORIES,
            ...Object.keys(data.categoryUnitCounts).filter(c => c !== 'ALL' && data.categoryUnitCounts[c] > 0)
        ]));

        container.innerHTML = `
            <div class="an-wrap">
                <!-- Header & Export Actions -->
                <div class="an-header-bar">
                    <div class="an-title-group">
                        <h2>
                            <i data-lucide="bar-chart-3" style="width:24px; height:24px; color:var(--primary-bright);"></i>
                            <span>${t('Order & Product Analysis', '오더 및 제품 통계 분석')}</span>
                            <span class="an-period-chip">
                                <i data-lucide="calendar-range" style="width:13px; height:13px;"></i>
                                ${esc(periodText)}${state.preset === '6M' ? ` · ${t('6M Default', '기본 6개월')}` : ''}
                            </span>
                        </h2>
                        <p>${t(
                            'Analyze received orders by product category, model mix, width & projection distribution, powder coating ratio, colours, and extract CSV / print reports.',
                            '설정 기간 내 접수된 오더의 제품별·모델별 비율, 너비 및 돌출(길이) 분포, 파우더 코팅 비율 및 색상을 조회하고 CSV·리포트로 추출합니다.'
                        )}</p>
                    </div>
                    <div class="an-actions">
                        <button type="button" class="btn btn-secondary" id="anBtnSyncCloud" ${state.isSyncing ? 'disabled' : ''}>
                            <i data-lucide="refresh-cw" style="width:15px; height:15px;"></i>
                            <span>${state.isSyncing ? t('Syncing...', '동기화 중...') : t('Sync Cloud', '클라우드 동기화')}</span>
                        </button>
                        <button type="button" class="btn btn-secondary" id="anBtnExportSummaryCsv">
                            <i data-lucide="file-spreadsheet" style="width:15px; height:15px;"></i>
                            <span>${t('Export Summary CSV', '통계 요약 CSV')}</span>
                        </button>
                        <button type="button" class="btn btn-secondary" id="anBtnExportDetailCsv">
                            <i data-lucide="download" style="width:15px; height:15px;"></i>
                            <span>${t('Export Line Items CSV', '상세 내역 CSV')}</span>
                        </button>
                        <button type="button" class="btn btn-primary" id="anBtnPrintReport">
                            <i data-lucide="printer" style="width:15px; height:15px;"></i>
                            <span>${t('Print Report', '리포트 인쇄')}</span>
                        </button>
                    </div>
                </div>

                <!-- Filter & Search Control Card -->
                <div class="an-card an-filter-panel">
                    <!-- Row 1: Period Presets + Exact Date Pickers + Doc Type -->
                    <div class="an-filter-row" style="justify-content: space-between;">
                        <div class="an-filter-row">
                            <div class="an-preset-group" role="group" aria-label="Date Range Presets">
                                ${[
                                    { id: '1M', en: '1M', ko: '1개월' },
                                    { id: '3M', en: '3M', ko: '3개월' },
                                    { id: '6M', en: '6M', ko: '6개월' },
                                    { id: '1Y', en: '1Y', ko: '1년' },
                                    { id: 'YTD', en: 'YTD', ko: '올해' },
                                    { id: 'ALL', en: 'All', ko: '전체' }
                                ].map(p => `
                                    <button type="button" class="an-preset-btn ${state.preset === p.id ? 'active' : ''}" data-an-preset="${p.id}">
                                        ${t(p.en, p.ko)}
                                    </button>
                                `).join('')}
                            </div>

                            <div class="an-date-pair">
                                <label for="anFromDate">${t('From', '시작일')}</label>
                                <input type="date" id="anFromDate" value="${esc(state.fromDate)}">
                                <span style="color:var(--text-muted); font-weight:700;">~</span>
                                <label for="anToDate">${t('To', '종료일')}</label>
                                <input type="date" id="anToDate" value="${esc(state.toDate)}">
                            </div>
                        </div>

                        <div class="an-filter-row">
                            <select id="anDocTypeSelect" class="an-select" title="Order Document Type">
                                <option value="CONFIRMED" ${state.docType === 'CONFIRMED' ? 'selected' : ''}>${t('Confirmed Orders (ORDER + INVOICE)', '확정 오더 (ORDER + INVOICE)')}</option>
                                <option value="ALL" ${state.docType === 'ALL' ? 'selected' : ''}>${t('All Records (incl. QUOTE)', '전체 기록 (견적 포함)')}</option>
                                <option value="ORDER" ${state.docType === 'ORDER' ? 'selected' : ''}>${t('ORDER Only', 'ORDER 전용')}</option>
                                <option value="INVOICE" ${state.docType === 'INVOICE' ? 'selected' : ''}>${t('INVOICE Only', 'INVOICE 전용')}</option>
                                <option value="QUOTE" ${state.docType === 'QUOTE' ? 'selected' : ''}>${t('QUOTE Only', 'QUOTE (견적) 전용')}</option>
                            </select>

                            <select id="anModelSelect" class="an-select" title="Model Sub-Type">
                                <option value="ALL">${t('All Models / Types', '모든 모델 / 종류')}</option>
                                ${data.availableModels.map(m => `
                                    <option value="${esc(m.name)}" ${state.model === m.name ? 'selected' : ''}>
                                        ${esc(m.name)} (${fmtNum(m.qty)})
                                    </option>
                                `).join('')}
                            </select>

                            <select id="anPcSelect" class="an-select" title="Powder Coating Filter">
                                <option value="ALL" ${state.powderCoat === 'ALL' ? 'selected' : ''}>${t('Powder Coat: All', '파우더 코팅: 전체')}</option>
                                <option value="YES" ${state.powderCoat === 'YES' ? 'selected' : ''}>${t('Powder Coat: YES', '파우더 코팅: 적용(YES)')}</option>
                                <option value="NO" ${state.powderCoat === 'NO' ? 'selected' : ''}>${t('Standard / No PC', '기본 / 코팅 없음(NO)')}</option>
                            </select>
                        </div>
                    </div>

                    <!-- Row 2: Product Category Pills + Keyword Search + Reset -->
                    <div class="an-filter-row" style="justify-content: space-between;">
                        <div class="an-cat-tabs" role="tablist">
                            <button type="button" class="an-cat-pill ${state.category === 'ALL' ? 'active' : ''}" data-an-cat="ALL">
                                <span>${t('All Products', '전체 제품')}</span>
                                <span class="an-pill-cnt">${fmtNum(data.categoryUnitCounts.ALL || 0)}</span>
                            </button>
                            ${activeCategories.map(cat => `
                                <button type="button" class="an-cat-pill ${state.category === cat ? 'active' : ''}" data-an-cat="${esc(cat)}">
                                    <span>${esc(cat)}</span>
                                    <span class="an-pill-cnt">${fmtNum(data.categoryUnitCounts[cat] || 0)}</span>
                                </button>
                            `).join('')}
                        </div>

                        <div class="an-filter-row" style="flex: 0 1 340px;">
                            <input type="search" id="anSearchInput" class="an-search-inp"
                                value="${esc(state.searchQuery)}"
                                placeholder="${t('Search customer, order#, colour, fabric...', '고객사, 오더번호, 색상, 원단 검색...')}">
                            <button type="button" class="btn btn-secondary" id="anBtnResetFilters" style="height:36px; padding:0 12px; font-size:12px;">
                                <i data-lucide="rotate-ccw" style="width:14px; height:14px;"></i>
                                <span>${t('Reset', '초기화')}</span>
                            </button>
                        </div>
                    </div>
                </div>

                ${(k.totalUnits === 0 && state.docType === 'CONFIRMED' && data.quoteLinesInRangeCount > 0) ? `
                    <div class="an-notice">
                        <span>
                            <i data-lucide="info" style="width:16px; height:16px; vertical-align:-3px; margin-right:6px; color:var(--amber);"></i>
                            ${t(
                                `No confirmed ORDER/INVOICE items found in ${periodText}, but ${data.quoteLinesInRangeCount} QUOTE/PENDING item(s) exist in this period.`,
                                `${periodText} 기간에 확정된 ORDER/INVOICE는 없지만, 견적(QUOTE/PENDING) ${data.quoteLinesInRangeCount}건이 있습니다.`
                            )}
                        </span>
                        <button type="button" class="btn btn-primary" id="anBtnIncludeQuotes" style="padding:6px 12px; font-size:12px;">
                            ${t(`Include Quotes (${data.quoteLinesInRangeCount})`, `견적 포함하여 보기 (${data.quoteLinesInRangeCount})`)}
                        </button>
                    </div>
                ` : ''}

                <!-- KPI Strip -->
                <div class="an-kpi-grid">
                    <div class="an-kpi-card">
                        <div class="an-kpi-label">
                            <span>${t('Total Units / Orders', '총 접수 수량 / 오더')}</span>
                            <i data-lucide="package-check" style="width:15px; height:15px; color:var(--primary-light);"></i>
                        </div>
                        <div class="an-kpi-val">${fmtNum(k.totalUnits)} <span style="font-size:13px; font-weight:700; color:var(--text-muted);">EA</span></div>
                        <div class="an-kpi-sub">${fmtNum(k.orderCount)} ${t('Orders', '건 오더')} · ${fmtNum(k.lineCount)} ${t('Line Items', '품목')}</div>
                    </div>

                    <div class="an-kpi-card">
                        <div class="an-kpi-label">
                            <span>${t('Order Revenue (AUD)', '기간 내 오더 매출')}</span>
                            <i data-lucide="dollar-sign" style="width:15px; height:15px; color:var(--emerald);"></i>
                        </div>
                        <div class="an-kpi-val">${fmtAud(k.totalAmount)}</div>
                        <div class="an-kpi-sub">${t('Avg / Order:', '건당 평균:')} ${fmtAud(k.avgOrderValue)}</div>
                    </div>

                    <div class="an-kpi-card">
                        <div class="an-kpi-label">
                            <span>${t('Powder Coating Rate', '파우더 코팅 비율')}</span>
                            <i data-lucide="paint-bucket" style="width:15px; height:15px; color:var(--violet);"></i>
                        </div>
                        <div class="an-kpi-val">${k.pcRate.toFixed(1)}%</div>
                        <div class="an-kpi-sub">
                            <span style="color:var(--violet);">${t('PC YES:', '코팅:')} ${fmtNum(k.pcYesUnits)}</span> ·
                            <span>${t('Std/No:', '기본:')} ${fmtNum(k.pcNoUnits)}</span>
                        </div>
                    </div>

                    <div class="an-kpi-card">
                        <div class="an-kpi-label">
                            <span>${t('Avg Width ×', '평균 너비 ×')} ${t(isProjectionCategory ? 'Proj' : 'Drop', isProjectionCategory ? '돌출' : '길이')}</span>
                            <i data-lucide="ruler" style="width:15px; height:15px; color:var(--cyan);"></i>
                        </div>
                        <div class="an-kpi-val" style="font-size:20px;">${k.avgWidth ? fmtNum(k.avgWidth) : '-'} × ${k.avgDrop ? fmtNum(k.avgDrop) : '-'}</div>
                        <div class="an-kpi-sub">
                            ${k.minWidth ? `W: ${fmtNum(k.minWidth)}–${fmtNum(k.maxWidth)}mm` : t('No dimensions', '치수 데이터 없음')}
                        </div>
                    </div>

                    <div class="an-kpi-card">
                        <div class="an-kpi-label">
                            <span>${state.category === 'ALL' ? t('Top Product Line', '최다 제품군') : t(`Top ${state.category} Model`, `최다 ${state.category} 모델`)}</span>
                            <i data-lucide="award" style="width:15px; height:15px; color:var(--amber);"></i>
                        </div>
                        <div class="an-kpi-val" style="font-size:18px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" title="${esc(k.topItem ? k.topItem.label : '-')}">
                            ${esc(k.topItem ? k.topItem.label : '-')}
                        </div>
                        <div class="an-kpi-sub">
                            ${k.topItem ? `${fmtNum(k.topItem.units)} EA (${fmtPct(k.topItem.units, k.totalUnits)})` : t('No matching orders', '데이터 없음')}
                        </div>
                    </div>
                </div>

                <!-- Monthly Trend Card -->
                <div class="an-card">
                    <div class="an-card-header">
                        <h3 class="an-card-title">
                            <i data-lucide="trending-up" style="width:17px; height:17px; color:var(--primary-light);"></i>
                            <span>${t('Monthly Order Volume Trend', '월별 오더 접수 추이')}</span>
                        </h3>
                        <span class="an-card-sub">${state.category === 'ALL' ? t('All Products', '전체 제품') : esc(state.category)} · ${t('Units (EA) per Month', '월별 접수 수량 (EA)')}</span>
                    </div>
                    ${renderMonthlyTrendSvg(data.monthSeries)}
                </div>

                <!-- Row 1: Product/Model Breakdown + Powder Coating & Colours -->
                <div class="an-grid-2">
                    <!-- Product / Model Share -->
                    <div class="an-card">
                        <div class="an-card-header">
                            <h3 class="an-card-title">
                                <i data-lucide="pie-chart" style="width:17px; height:17px; color:var(--primary-light);"></i>
                                <span>${state.category === 'ALL'
                                    ? t('Product Category Mix', '제품군별 비율 및 갯수')
                                    : t(`${state.category} Type / Model Breakdown`, `${state.category} 종류별 비율 및 갯수`)}</span>
                            </h3>
                            <span class="an-card-sub">
                                ${state.category === 'ALL'
                                    ? t('Click a category to drill down', '항목 클릭 시 세부 분석으로 이동')
                                    : t('Click a model to filter', '모델 클릭 시 필터링')}
                            </span>
                        </div>
                        ${data.breakdownList.length === 0 ? `
                            <div class="an-empty-mini">${t('No data for current filter.', '현재 조건에 해당하는 데이터가 없습니다.')}</div>
                        ` : `
                            <div class="an-donut-layout">
                                ${renderDonutSvg(donut1Segs, fmtNum(k.totalUnits), t('TOTAL EA', '총 수량'))}
                                <div class="an-rank-list">
                                    ${data.breakdownList.map((item, idx) => {
                                        const color = PALETTE[idx % PALETTE.length];
                                        const pct = k.totalUnits > 0 ? (item.units / k.totalUnits) * 100 : 0;
                                        const pcShare = item.units > 0 ? ((item.pcYes / item.units) * 100).toFixed(0) : '0';
                                        const isActiveModel = state.category !== 'ALL' && state.model === item.label;
                                        return `
                                            <div class="an-rank-item clickable ${isActiveModel ? 'active-drill' : ''}"
                                                data-an-breakdown-click="${esc(item.label)}"
                                                data-an-breakdown-mode="${state.category === 'ALL' ? 'cat' : 'model'}">
                                                <div class="an-rank-top">
                                                    <span class="an-rank-name">
                                                        <span class="an-dot" style="background:${color};"></span>
                                                        <span>${esc(item.label)}</span>
                                                    </span>
                                                    <span class="an-rank-meta">
                                                        <span>${fmtNum(item.units)} EA</span>
                                                        <span style="color:var(--text-muted); font-size:11px;">(${fmtNum(item.orderCount)} ord · PC ${pcShare}%)</span>
                                                        <span class="an-rank-pct">${pct.toFixed(1)}%</span>
                                                    </span>
                                                </div>
                                                <div class="an-bar-track">
                                                    <div class="an-bar-fill" style="width:${Math.max(2, pct).toFixed(1)}%; background:${color};"></div>
                                                </div>
                                            </div>
                                        `;
                                    }).join('')}
                                </div>
                            </div>
                        `}
                    </div>

                    <!-- Powder Coating Ratio & Top Colours -->
                    <div class="an-card">
                        <div class="an-card-header">
                            <h3 class="an-card-title">
                                <i data-lucide="palette" style="width:17px; height:17px; color:var(--violet);"></i>
                                <span>${t('Powder Coating Ratio & Frame Colours', '파우더 코팅 비율 및 색상 분포')}</span>
                            </h3>
                            <span class="an-card-sub">${t('PC YES vs Standard + Top Colours', '코팅 적용률 및 주요 프레임 색상')}</span>
                        </div>
                        ${k.totalUnits === 0 ? `
                            <div class="an-empty-mini">${t('No data for current filter.', '현재 조건에 해당하는 데이터가 없습니다.')}</div>
                        ` : `
                            <div class="an-donut-layout" style="margin-bottom:14px;">
                                ${renderDonutSvg(pcDonutSegs, `${k.pcRate.toFixed(1)}%`, t('POWDER COAT', '파우더 코팅'))}
                                <div class="an-rank-list">
                                    <div class="an-rank-item clickable ${state.powderCoat === 'YES' ? 'active-drill' : ''}" data-an-pc-click="YES">
                                        <div class="an-rank-top">
                                            <span class="an-rank-name"><span class="an-dot" style="background:#a78bfa;"></span>${t('Powder Coat Applied (YES)', '파우더 코팅 적용 (YES)')}</span>
                                            <span class="an-rank-meta"><span>${fmtNum(k.pcYesUnits)} EA</span><span class="an-rank-pct">${fmtPct(k.pcYesUnits, k.totalUnits)}</span></span>
                                        </div>
                                        <div class="an-bar-track"><div class="an-bar-fill" style="width:${k.pcRate.toFixed(1)}%; background:#a78bfa;"></div></div>
                                    </div>
                                    <div class="an-rank-item clickable ${state.powderCoat === 'NO' ? 'active-drill' : ''}" data-an-pc-click="NO">
                                        <div class="an-rank-top">
                                            <span class="an-rank-name"><span class="an-dot" style="background:#475569;"></span>${t('Standard / No Powder Coat (NO)', '기본 색상 / 코팅 없음 (NO)')}</span>
                                            <span class="an-rank-meta"><span>${fmtNum(k.pcNoUnits)} EA</span><span class="an-rank-pct">${fmtPct(k.pcNoUnits, k.totalUnits)}</span></span>
                                        </div>
                                        <div class="an-bar-track"><div class="an-bar-fill" style="width:${(100 - k.pcRate).toFixed(1)}%; background:#64748b;"></div></div>
                                    </div>
                                    <div style="display:flex; flex-wrap:wrap; gap:6px; padding-top:4px;">
                                        ${data.pcTypeList.map(pt => `
                                            <span class="an-badge ${pt.label.includes('No PC') ? 'an-badge-pc-no' : 'an-badge-pc-yes'}">
                                                ${esc(pt.label)}: ${fmtNum(pt.units)} (${fmtPct(pt.units, k.totalUnits)})
                                            </span>
                                        `).join('')}
                                    </div>
                                </div>
                            </div>

                            <div style="border-top:1px solid var(--border); padding-top:12px;">
                                <div style="font-size:12px; font-weight:800; color:var(--text-secondary); margin-bottom:8px;">
                                    ${t('Top Frame / Powder Coat Colours', '주요 프레임 / 파우더 코팅 색상')}
                                </div>
                                <div class="an-rank-list" style="gap:6px;">
                                    ${topColors.map(c => {
                                        const pct = k.totalUnits > 0 ? (c.units / k.totalUnits) * 100 : 0;
                                        const barW = (c.units / maxColorUnits) * 100;
                                        const sw = resolveColorSwatch(c.label);
                                        return `
                                            <div class="an-rank-item" style="padding:3px 4px;">
                                                <div class="an-rank-top">
                                                    <span class="an-rank-name">
                                                        <span class="an-dot" style="background:${sw};"></span>
                                                        <span>${esc(c.label)}</span>
                                                    </span>
                                                    <span class="an-rank-meta">
                                                        <span>${fmtNum(c.units)} EA</span>
                                                        <span class="an-rank-pct">${pct.toFixed(1)}%</span>
                                                    </span>
                                                </div>
                                                <div class="an-bar-track" style="height:5px;">
                                                    <div class="an-bar-fill" style="width:${Math.max(2, barW).toFixed(1)}%; background:linear-gradient(90deg, #60a5fa, #a78bfa);"></div>
                                                </div>
                                            </div>
                                        `;
                                    }).join('')}
                                </div>
                            </div>
                        `}
                    </div>
                </div>

                <!-- Row 2: Width Distribution & Projection/Drop Distribution -->
                <div class="an-grid-2">
                    <!-- Width Distribution -->
                    <div class="an-card">
                        <div class="an-card-header">
                            <h3 class="an-card-title">
                                <i data-lucide="move-horizontal" style="width:17px; height:17px; color:var(--cyan);"></i>
                                <span>${t('Width Distribution', '너비별 분포 (Width)')}</span>
                            </h3>
                            <div class="an-mini-toggle">
                                <button type="button" class="${state.widthMode === 'BUCKET' ? 'active' : ''}" data-an-width-mode="BUCKET">${t('Range', '구간별')}</button>
                                <button type="button" class="${state.widthMode === 'EXACT' ? 'active' : ''}" data-an-width-mode="EXACT">${t('Exact Top', '정확 치수')}</button>
                            </div>
                        </div>
                        ${k.totalUnits === 0 ? `
                            <div class="an-empty-mini">${t('No width data in selected range.', '선택된 기간에 너비 데이터가 없습니다.')}</div>
                        ` : `
                            <div class="an-rank-list">
                                ${widthRows.map(w => {
                                    const pct = k.totalUnits > 0 ? (w.units / k.totalUnits) * 100 : 0;
                                    const barW = w.units > 0 ? Math.max(3, (w.units / maxWidthBarUnits) * 100) : 0;
                                    const isActive = state.drillWidthKey === w.key;
                                    return `
                                        <div class="an-rank-item clickable ${isActive ? 'active-drill' : ''}" data-an-drill-width="${esc(w.key)}">
                                            <div class="an-rank-top">
                                                <span class="an-rank-name an-mono">${esc(w.label)}</span>
                                                <span class="an-rank-meta">
                                                    <span>${fmtNum(w.units)} EA</span>
                                                    ${w.avgDrop ? `<span style="color:var(--text-muted); font-size:11px;">(avg ${isProjectionCategory ? 'P' : 'D'} ${fmtNum(w.avgDrop)})</span>` : ''}
                                                    <span class="an-rank-pct">${pct.toFixed(1)}%</span>
                                                </span>
                                            </div>
                                            <div class="an-bar-track">
                                                <div class="an-bar-fill" style="width:${barW.toFixed(1)}%; background:linear-gradient(90deg, #38bdf8, #3b82f6);"></div>
                                            </div>
                                        </div>
                                    `;
                                }).join('')}
                            </div>
                        `}
                    </div>

                    <!-- Projection / Drop Distribution -->
                    <div class="an-card">
                        <div class="an-card-header">
                            <h3 class="an-card-title">
                                <i data-lucide="move-vertical" style="width:17px; height:17px; color:var(--emerald);"></i>
                                <span>${t(`${dropTermEn} Distribution`, `${dropTermKo}별 갯수 및 비율`)}</span>
                            </h3>
                            <div class="an-mini-toggle">
                                <button type="button" class="${state.dropMode === 'EXACT' ? 'active' : ''}" data-an-drop-mode="EXACT">${t('Exact Sizes', '규격별')}</button>
                                <button type="button" class="${state.dropMode === 'BUCKET' ? 'active' : ''}" data-an-drop-mode="BUCKET">${t('Range', '구간별')}</button>
                            </div>
                        </div>
                        ${dropRows.length === 0 || k.totalUnits === 0 ? `
                            <div class="an-empty-mini">${t('No projection / drop data in selected range.', '선택된 기간에 돌출/길이 데이터가 없습니다.')}</div>
                        ` : `
                            <div class="an-rank-list">
                                ${dropRows.map(dr => {
                                    const pct = k.totalUnits > 0 ? (dr.units / k.totalUnits) * 100 : 0;
                                    const barW = dr.units > 0 ? Math.max(3, (dr.units / maxDropBarUnits) * 100) : 0;
                                    const isActive = state.drillDropKey === dr.key;
                                    return `
                                        <div class="an-rank-item clickable ${isActive ? 'active-drill' : ''}" data-an-drill-drop="${esc(dr.key)}">
                                            <div class="an-rank-top">
                                                <span class="an-rank-name an-mono">${esc(dr.label)}</span>
                                                <span class="an-rank-meta">
                                                    <span>${fmtNum(dr.units)} EA</span>
                                                    <span class="an-rank-pct">${pct.toFixed(1)}%</span>
                                                </span>
                                            </div>
                                            <div class="an-bar-track">
                                                <div class="an-bar-fill" style="width:${barW.toFixed(1)}%; background:linear-gradient(90deg, #34d399, #10b981);"></div>
                                            </div>
                                        </div>
                                    `;
                                }).join('')}
                            </div>
                        `}
                    </div>
                </div>

                <!-- Width x Projection Cross-Matrix Heatmap -->
                ${data.matrixCols.length > 0 ? `
                    <div class="an-card">
                        <div class="an-card-header">
                            <h3 class="an-card-title">
                                <i data-lucide="grid-3x3" style="width:17px; height:17px; color:var(--primary-light);"></i>
                                <span>${t(`Width × ${dropTermEn} Cross-Matrix`, `너비 × ${dropTermKo} 교차 분포 매트릭스`)}</span>
                            </h3>
                            <span class="an-card-sub">${t('Unit counts (EA) by Width range and top Projection/Drop sizes', '너비 구간별 × 주요 돌출/길이 규격별 접수 수량 (EA)')}</span>
                        </div>
                        <div class="an-matrix-wrap">
                            <table class="an-matrix-tbl">
                                <thead>
                                    <tr>
                                        <th class="an-row-hdr">${t('Width Range', '너비 구간')} \\ ${t(isProjectionCategory ? 'Proj' : 'Drop', isProjectionCategory ? '돌출' : '길이')}</th>
                                        ${data.matrixCols.map(mm => `<th>${fmtNum(mm)}mm</th>`).join('')}
                                        <th>${t('Total', '합계')}</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    ${WIDTH_BUCKETS.map(wb => {
                                        const colMap = data.matrixMap.get(wb.key) || new Map();
                                        let rowTotal = 0;
                                        data.matrixCols.forEach(mm => { rowTotal += (colMap.get(mm) || 0); });
                                        return `
                                            <tr>
                                                <th class="an-row-hdr">${esc(wb.label)}</th>
                                                ${data.matrixCols.map(mm => {
                                                    const val = colMap.get(mm) || 0;
                                                    const alpha = val > 0 ? (0.14 + 0.66 * (val / matrixMax)) : 0;
                                                    const bg = val > 0 ? `rgba(59, 130, 246, ${alpha.toFixed(2)})` : 'var(--surface-subtle)';
                                                    const fg = val > 0 && (val / matrixMax) > 0.45 ? '#ffffff' : (val > 0 ? 'var(--text)' : 'var(--text-muted)');
                                                    return `<td class="an-matrix-cell" style="background:${bg}; color:${fg};">${val > 0 ? fmtNum(val) : '·'}</td>`;
                                                }).join('')}
                                                <td class="an-matrix-cell" style="background:var(--surface-pill-track); color:var(--primary-light);">${fmtNum(rowTotal)}</td>
                                            </tr>
                                        `;
                                    }).join('')}
                                </tbody>
                            </table>
                        </div>
                    </div>
                ` : ''}

                <!-- Row 3: Operation / Fabric / Options & Top Customers -->
                <div class="an-grid-3">
                    <div class="an-card">
                        <div class="an-card-header">
                            <h3 class="an-card-title">
                                <i data-lucide="cpu" style="width:16px; height:16px; color:var(--amber);"></i>
                                <span>${t('Operation / Motor Type', '구동 방식 / 모터 분포')}</span>
                            </h3>
                        </div>
                        ${renderSimpleRankList(data.opList, k.totalUnits, '#f59e0b')}
                    </div>

                    <div class="an-card">
                        <div class="an-card-header">
                            <h3 class="an-card-title">
                                <i data-lucide="scissors" style="width:16px; height:16px; color:var(--rose);"></i>
                                <span>${t('Top Fabrics', '주요 원단 (Fabric)')}</span>
                            </h3>
                        </div>
                        ${renderSimpleRankList(data.fabricList.slice(0, 7), k.totalUnits, '#fb7185')}
                    </div>

                    <div class="an-card">
                        <div class="an-card-header">
                            <h3 class="an-card-title">
                                <i data-lucide="users" style="width:16px; height:16px; color:var(--emerald);"></i>
                                <span>${t('Top Customers & Options', '주요 고객사 및 옵션 비율')}</span>
                            </h3>
                        </div>
                        <div style="display:flex; flex-wrap:wrap; gap:6px; margin-bottom:12px;">
                            ${data.dispatchList.map(dp => `
                                <span class="an-badge an-badge-order">${esc(dp.label)}: ${fmtNum(dp.units)} (${fmtPct(dp.units, k.totalUnits)})</span>
                            `).join('')}
                            <span class="an-badge an-badge-pc-yes">LED: ${fmtNum(data.extras.ledUnits)} (${fmtPct(data.extras.ledUnits, k.totalUnits)})</span>
                            <span class="an-badge an-badge-invoice">Valance: ${fmtNum(data.extras.valanceUnits)} (${fmtPct(data.extras.valanceUnits, k.totalUnits)})</span>
                            ${data.extras.kitUnits > 0 ? `<span class="an-badge an-badge-quote">KIT Only: ${fmtNum(data.extras.kitUnits)} (${fmtPct(data.extras.kitUnits, k.totalUnits)})</span>` : ''}
                        </div>
                        ${data.customerList.length === 0 ? `
                            <div class="an-empty-mini">${t('No customers in range.', '데이터 없음')}</div>
                        ` : `
                            <div class="an-rank-list" style="gap:6px;">
                                ${data.customerList.slice(0, 5).map(cu => {
                                    const pct = k.totalUnits > 0 ? (cu.units / k.totalUnits) * 100 : 0;
                                    return `
                                        <div class="an-rank-item" style="padding:3px 4px;">
                                            <div class="an-rank-top">
                                                <span class="an-rank-name" title="${esc(cu.name)}">${esc(cu.name)}</span>
                                                <span class="an-rank-meta">
                                                    <span>${fmtNum(cu.units)} EA</span>
                                                    <span style="color:var(--emerald);">${fmtAud(cu.amount)}</span>
                                                </span>
                                            </div>
                                            <div class="an-bar-track" style="height:5px;">
                                                <div class="an-bar-fill" style="width:${Math.max(3, pct).toFixed(1)}%; background:var(--emerald);"></div>
                                            </div>
                                        </div>
                                    `;
                                }).join('')}
                            </div>
                        `}
                    </div>
                </div>

                <!-- Extracted Line-Items Detail Table -->
                <div class="an-card">
                    <div class="an-card-header">
                        <div style="display:flex; align-items:center; flex-wrap:wrap; gap:10px;">
                            <h3 class="an-card-title">
                                <i data-lucide="table-2" style="width:17px; height:17px; color:var(--primary-light);"></i>
                                <span>${t('Extracted Order Line Items', '추출된 오더 상세 목록')} (${fmtNum(data.tableRows.length)})</span>
                            </h3>
                            ${state.drillWidthKey ? `
                                <button type="button" class="an-drill-chip" id="anClearDrillWidth">
                                    <span>Width: ${esc(resolveDrillWidthLabel(state.drillWidthKey))}</span>
                                    <span>✕</span>
                                </button>
                            ` : ''}
                            ${state.drillDropKey ? `
                                <button type="button" class="an-drill-chip" id="anClearDrillDrop">
                                    <span>${esc(dropTermEn)}: ${esc(resolveDrillDropLabel(state.drillDropKey))}</span>
                                    <span>✕</span>
                                </button>
                            ` : ''}
                        </div>
                        <span class="an-card-sub">${t('Click any column header to sort · Ready for CSV export', '컬럼 헤더 클릭 시 정렬 · CSV 추출과 동일한 목록')}</span>
                    </div>

                    ${data.tableRows.length === 0 ? `
                        <div class="an-empty-mini">${t('No matching order records found for the selected filters.', '선택된 기간 및 필터 조건에 맞는 오더 내역이 없습니다.')}</div>
                    ` : `
                        <div class="an-tbl-scroll">
                            <table class="an-tbl">
                                <thead>
                                    <tr>
                                        ${renderSortTh('dateStr', t('Date', '접수일'))}
                                        ${renderSortTh('order_no', t('Order #', '오더번호'))}
                                        ${renderSortTh('doc_type', t('Type', '구분'))}
                                        ${renderSortTh('customer_name', t('Customer', '고객사'))}
                                        ${renderSortTh('category', t('Category', '제품군'))}
                                        ${renderSortTh('model', t('Model', '모델/종류'))}
                                        ${renderSortTh('width_mm', t('Width (mm)', '너비 (mm)'))}
                                        ${renderSortTh('drop_mm', t(isProjectionCategory ? 'Projection (mm)' : 'Proj/Drop (mm)', isProjectionCategory ? '돌출 (mm)' : '돌출/길이 (mm)'))}
                                        ${renderSortTh('powder_coat_applied', t('Powder Coat', '파우더코팅'))}
                                        ${renderSortTh('frame_color', t('Colour', '색상'))}
                                        ${renderSortTh('fabric', t('Fabric', '원단'))}
                                        ${renderSortTh('operation', t('Operation', '구동'))}
                                        ${renderSortTh('qty', t('Qty', '수량'))}
                                        ${renderSortTh('amount', t('Amount ($)', '금액 ($)'))}
                                    </tr>
                                </thead>
                                <tbody>
                                    ${data.tableRows.slice(0, 300).map(r => {
                                        const docCls = r.doc_type === 'INVOICE' ? 'an-badge-invoice' : (r.doc_type === 'ORDER' ? 'an-badge-order' : 'an-badge-quote');
                                        return `
                                            <tr>
                                                <td class="an-mono">${esc(r.dateStr || '-')}</td>
                                                <td class="an-mono" style="color:var(--primary-light);">${esc(r.order_no)}</td>
                                                <td><span class="an-badge ${docCls}">${esc(r.doc_type)}</span></td>
                                                <td style="max-width:190px; overflow:hidden; text-overflow:ellipsis;" title="${esc(r.customer_name)}">${esc(r.customer_name)}</td>
                                                <td><strong>${esc(r.category)}</strong></td>
                                                <td>${esc(r.model)}</td>
                                                <td class="an-mono">${r.width_mm ? fmtNum(r.width_mm) : '-'}</td>
                                                <td class="an-mono">${r.drop_mm ? fmtNum(r.drop_mm) : '-'}</td>
                                                <td>
                                                    <span class="an-badge ${r.powder_coat_applied ? 'an-badge-pc-yes' : 'an-badge-pc-no'}">
                                                        ${r.powder_coat_applied ? `YES · ${esc(r.powder_coat_type)}` : 'NO (Std)'}
                                                    </span>
                                                </td>
                                                <td>
                                                    <span style="display:inline-flex; align-items:center; gap:6px;">
                                                        <span class="an-dot" style="background:${resolveColorSwatch(r.frame_color)};"></span>
                                                        <span>${esc(r.frame_color)}</span>
                                                    </span>
                                                </td>
                                                <td style="max-width:170px; overflow:hidden; text-overflow:ellipsis;" title="${esc(r.fabric)}">${esc(r.fabric)}</td>
                                                <td>${esc(r.operation)}</td>
                                                <td class="an-mono">${fmtNum(r.qty)}</td>
                                                <td class="an-mono" style="color:var(--emerald);">${fmtAudExact(r.amount)}</td>
                                            </tr>
                                        `;
                                    }).join('')}
                                </tbody>
                            </table>
                        </div>
                        ${data.tableRows.length > 300 ? `
                            <div style="margin-top:8px; font-size:12px; color:var(--text-muted); text-align:right;">
                                ${t(`Showing first 300 of ${fmtNum(data.tableRows.length)} items. Use Export Line Items CSV to download all rows.`, `총 ${fmtNum(data.tableRows.length)}건 중 상위 300건 표시 중입니다. 전체 내역은 [상세 내역 CSV]로 다운로드하세요.`)}
                            </div>
                        ` : ''}
                    `}
                </div>
            </div>
        `;

        bindEvents(container);
        if (window.lucide) window.lucide.createIcons();
    }

    function renderSimpleRankList(items, totalUnits, barColor) {
        if (!items || items.length === 0 || totalUnits <= 0) {
            return `<div class="an-empty-mini">${t('No data available.', '데이터가 없습니다.')}</div>`;
        }
        const maxU = Math.max(1, ...items.map(i => i.units));
        return `
            <div class="an-rank-list" style="gap:7px;">
                ${items.map(it => {
                    const pct = (it.units / totalUnits) * 100;
                    const barW = Math.max(3, (it.units / maxU) * 100);
                    return `
                        <div class="an-rank-item" style="padding:3px 4px;">
                            <div class="an-rank-top">
                                <span class="an-rank-name" title="${esc(it.label)}">${esc(it.label)}</span>
                                <span class="an-rank-meta">
                                    <span>${fmtNum(it.units)} EA</span>
                                    <span class="an-rank-pct">${pct.toFixed(1)}%</span>
                                </span>
                            </div>
                            <div class="an-bar-track" style="height:6px;">
                                <div class="an-bar-fill" style="width:${barW.toFixed(1)}%; background:${barColor};"></div>
                            </div>
                        </div>
                    `;
                }).join('')}
            </div>
        `;
    }

    function renderSortTh(field, label) {
        const arrow = state.sortField === field ? (state.sortDir === 'asc' ? ' ▲' : ' ▼') : '';
        return `<th data-an-sort="${esc(field)}">${esc(label)}${arrow}</th>`;
    }

    function resolveDrillWidthLabel(key) {
        const b = WIDTH_BUCKETS.find(x => x.key === key);
        return b ? b.label : `${fmtNum(key)}mm`;
    }

    function resolveDrillDropLabel(key) {
        const b = DROP_BUCKETS.find(x => x.key === key);
        return b ? b.label : `${fmtNum(key)}mm`;
    }

    // ------------------------------------------------------------
    // Event Binding
    // ------------------------------------------------------------
    function bindEvents(container) {
        // Period presets
        container.querySelectorAll('[data-an-preset]').forEach(btn => {
            btn.addEventListener('click', () => {
                const preset = btn.dataset.anPreset;
                const rng = computePresetRange(preset);
                state.preset = preset;
                state.fromDate = rng.fromDate;
                state.toDate = rng.toDate;
                state.drillWidthKey = '';
                state.drillDropKey = '';
                render();
            });
        });

        const fromInp = container.querySelector('#anFromDate');
        const toInp = container.querySelector('#anToDate');
        if (fromInp) {
            fromInp.addEventListener('change', () => {
                state.fromDate = fromInp.value || '';
                state.preset = 'CUSTOM';
                render();
            });
        }
        if (toInp) {
            toInp.addEventListener('change', () => {
                state.toDate = toInp.value || '';
                state.preset = 'CUSTOM';
                render();
            });
        }

        // Category pills
        container.querySelectorAll('[data-an-cat]').forEach(btn => {
            btn.addEventListener('click', () => {
                state.category = btn.dataset.anCat || 'ALL';
                state.model = 'ALL';
                state.drillWidthKey = '';
                state.drillDropKey = '';
                render();
            });
        });

        // Selects & Search
        const docSel = container.querySelector('#anDocTypeSelect');
        if (docSel) docSel.addEventListener('change', () => { state.docType = docSel.value; render(); });

        const modSel = container.querySelector('#anModelSelect');
        if (modSel) modSel.addEventListener('change', () => { state.model = modSel.value; render(); });

        const pcSel = container.querySelector('#anPcSelect');
        if (pcSel) pcSel.addEventListener('change', () => { state.powderCoat = pcSel.value; render(); });

        const searchInp = container.querySelector('#anSearchInput');
        if (searchInp) {
            let debounceTimer = null;
            searchInp.addEventListener('input', () => {
                const val = searchInp.value;
                const pos = searchInp.selectionStart;
                clearTimeout(debounceTimer);
                debounceTimer = setTimeout(() => {
                    state.searchQuery = val;
                    render();
                    const restored = document.getElementById('anSearchInput');
                    if (restored) {
                        restored.focus();
                        try { restored.setSelectionRange(pos, pos); } catch (_) {}
                    }
                }, 180);
            });
        }

        const btnReset = container.querySelector('#anBtnResetFilters');
        if (btnReset) {
            btnReset.addEventListener('click', () => {
                const rng = computePresetRange('6M');
                state.preset = '6M';
                state.fromDate = rng.fromDate;
                state.toDate = rng.toDate;
                state.docType = 'CONFIRMED';
                state.category = 'ALL';
                state.model = 'ALL';
                state.powderCoat = 'ALL';
                state.searchQuery = '';
                state.drillWidthKey = '';
                state.drillDropKey = '';
                render();
            });
        }

        const btnIncludeQuotes = container.querySelector('#anBtnIncludeQuotes');
        if (btnIncludeQuotes) {
            btnIncludeQuotes.addEventListener('click', () => {
                state.docType = 'ALL';
                render();
            });
        }

        // Breakdown row click (drill into category or toggle model)
        container.querySelectorAll('[data-an-breakdown-click]').forEach(el => {
            el.addEventListener('click', () => {
                const val = el.dataset.anBreakdownClick;
                const mode = el.dataset.anBreakdownMode;
                if (mode === 'cat') {
                    state.category = val;
                    state.model = 'ALL';
                } else {
                    state.model = (state.model === val) ? 'ALL' : val;
                }
                render();
            });
        });

        // Powder coat donut legend click
        container.querySelectorAll('[data-an-pc-click]').forEach(el => {
            el.addEventListener('click', () => {
                const target = el.dataset.anPcClick;
                state.powderCoat = (state.powderCoat === target) ? 'ALL' : target;
                render();
            });
        });

        // Width & Drop view mode toggles
        container.querySelectorAll('[data-an-width-mode]').forEach(btn => {
            btn.addEventListener('click', () => {
                state.widthMode = btn.dataset.anWidthMode;
                state.drillWidthKey = '';
                render();
            });
        });
        container.querySelectorAll('[data-an-drop-mode]').forEach(btn => {
            btn.addEventListener('click', () => {
                state.dropMode = btn.dataset.anDropMode;
                state.drillDropKey = '';
                render();
            });
        });

        // Width & Drop bar drill clicks
        container.querySelectorAll('[data-an-drill-width]').forEach(el => {
            el.addEventListener('click', () => {
                const k = el.dataset.anDrillWidth;
                state.drillWidthKey = (state.drillWidthKey === k) ? '' : k;
                render();
            });
        });
        container.querySelectorAll('[data-an-drill-drop]').forEach(el => {
            el.addEventListener('click', () => {
                const k = el.dataset.anDrillDrop;
                state.drillDropKey = (state.drillDropKey === k) ? '' : k;
                render();
            });
        });

        const clearW = container.querySelector('#anClearDrillWidth');
        if (clearW) clearW.addEventListener('click', () => { state.drillWidthKey = ''; render(); });

        const clearD = container.querySelector('#anClearDrillDrop');
        if (clearD) clearD.addEventListener('click', () => { state.drillDropKey = ''; render(); });

        // Table sort
        container.querySelectorAll('[data-an-sort]').forEach(th => {
            th.addEventListener('click', () => {
                const f = th.dataset.anSort;
                if (state.sortField === f) {
                    state.sortDir = state.sortDir === 'asc' ? 'desc' : 'asc';
                } else {
                    state.sortField = f;
                    state.sortDir = (f === 'dateStr' || f === 'amount' || f === 'qty') ? 'desc' : 'asc';
                }
                render();
            });
        });

        // Cloud Sync & Export buttons
        const btnSync = container.querySelector('#anBtnSyncCloud');
        if (btnSync) btnSync.addEventListener('click', syncOrdersFromSupabaseNow);

        const btnSumCsv = container.querySelector('#anBtnExportSummaryCsv');
        if (btnSumCsv) btnSumCsv.addEventListener('click', exportSummaryCsv);

        const btnDetCsv = container.querySelector('#anBtnExportDetailCsv');
        if (btnDetCsv) btnDetCsv.addEventListener('click', exportDetailCsv);

        const btnPrint = container.querySelector('#anBtnPrintReport');
        if (btnPrint) btnPrint.addEventListener('click', openPrintableReport);
    }

    // ------------------------------------------------------------
    // Live Supabase Sync
    // ------------------------------------------------------------
    async function syncOrdersFromSupabaseNow() {
        const sb = window.erpSupabaseClient;
        if (!sb) {
            alert(t('Supabase client is not connected.', 'Supabase가 연결되어 있지 않습니다.'));
            return;
        }
        state.isSyncing = true;
        render();
        try {
            const [snapRes, tableRes] = await Promise.all([
                sb.from('erp_settings').select('setting_value,updated_at').eq('setting_key', 'orders_full_snapshot_v1').maybeSingle(),
                sb.from('orders').select('*').order('created_at', { ascending: false })
            ]);
            const snapOrders = (!snapRes.error && snapRes.data?.setting_value?.orders && Array.isArray(snapRes.data.setting_value.orders))
                ? snapRes.data.setting_value.orders
                : [];
            const tableOrders = (!tableRes.error && Array.isArray(tableRes.data)) ? tableRes.data : [];

            const mergedByNo = new Map();
            snapOrders.forEach(o => {
                const k = o && String(o.order_no || o.sales_no || '').trim().toUpperCase();
                if (k) mergedByNo.set(k, o);
            });
            tableOrders.forEach(ro => {
                const k = ro && String(ro.order_no || ro.sales_no || '').trim().toUpperCase();
                if (k && !mergedByNo.has(k)) {
                    mergedByNo.set(k, { ...ro, sales_no: ro.sales_no || ro.order_no });
                }
            });

            if (mergedByNo.size > 0 && window.ERPState) {
                window.ERPState.orders = Array.from(mergedByNo.values());
                window.ERPState.saveAll({ source: 'analysis-manual-sync' });
            }
            state.lastSyncAt = new Date().toLocaleTimeString('en-AU');
        } catch (err) {
            console.warn('[AnalysisModule] Cloud sync warning:', err);
        } finally {
            state.isSyncing = false;
            render();
        }
    }

    // ------------------------------------------------------------
    // CSV & Printable Report Extraction
    // ------------------------------------------------------------
    function csvCell(v) {
        const s = String(v ?? '');
        if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
        return s;
    }

    function downloadCsv(filename, rows) {
        const csvContent = '\uFEFF' + rows.map(r => r.map(csvCell).join(',')).join('\r\n');
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    function buildExportTag() {
        const cat = state.category === 'ALL' ? 'ALL' : state.category.replace(/[^A-Za-z0-9_-]/g, '');
        const p = (state.fromDate && state.toDate) ? `${state.fromDate}_to_${state.toDate}` : 'ALL_TIME';
        return `${cat}_${p}`;
    }

    function exportSummaryCsv() {
        const data = lastComputedDataset || computeAnalytics();
        const k = data.kpis;
        const rows = [];

        rows.push(['GSWORLD TOTAL ERP — ORDER & PRODUCT ANALYSIS SUMMARY']);
        rows.push(['Period', (state.fromDate && state.toDate) ? `${state.fromDate} ~ ${state.toDate}` : 'All Time']);
        rows.push(['Category Filter', state.category]);
        rows.push(['Model Filter', state.model]);
        rows.push(['Document Type', state.docType]);
        rows.push(['Powder Coat Filter', state.powderCoat]);
        rows.push([]);

        rows.push(['=== EXECUTIVE KPI SUMMARY ===']);
        rows.push(['Metric', 'Value']);
        rows.push(['Total Orders', k.orderCount]);
        rows.push(['Total Units (EA)', k.totalUnits]);
        rows.push(['Total Revenue ($AUD)', k.totalAmount.toFixed(2)]);
        rows.push(['Powder Coat YES (EA)', k.pcYesUnits]);
        rows.push(['Powder Coat NO / Standard (EA)', k.pcNoUnits]);
        rows.push(['Powder Coat Ratio (%)', `${k.pcRate.toFixed(1)}%`]);
        rows.push(['Average Width (mm)', k.avgWidth]);
        rows.push(['Average Projection/Drop (mm)', k.avgDrop]);
        rows.push([]);

        rows.push([state.category === 'ALL' ? '=== PRODUCT CATEGORY BREAKDOWN ===' : `=== ${state.category} MODEL BREAKDOWN ===`]);
        rows.push(['Name', 'Units (EA)', 'Share (%)', 'Orders', 'Powder Coat YES (EA)', 'PC Rate (%)', 'Amount ($AUD)']);
        data.breakdownList.forEach(item => {
            rows.push([
                item.label,
                item.units,
                fmtPct(item.units, k.totalUnits),
                item.orderCount,
                item.pcYes,
                fmtPct(item.pcYes, item.units),
                item.amount.toFixed(2)
            ]);
        });
        rows.push([]);

        rows.push(['=== WIDTH DISTRIBUTION (RANGE) ===']);
        rows.push(['Width Range', 'Units (EA)', 'Share (%)', 'Orders', 'Avg Proj/Drop (mm)']);
        data.widthBucketList.forEach(w => {
            rows.push([w.label, w.units, fmtPct(w.units, k.totalUnits), w.orderCount, w.avgDrop || '-']);
        });
        rows.push([]);

        rows.push(['=== PROJECTION / DROP DISTRIBUTION (EXACT) ===']);
        rows.push(['Projection / Drop (mm)', 'Units (EA)', 'Share (%)']);
        data.exactDropList.forEach(d => {
            rows.push([d.mm, d.units, fmtPct(d.units, k.totalUnits)]);
        });
        rows.push([]);

        rows.push(['=== POWDER COAT & FRAME COLOURS ===']);
        rows.push(['Colour', 'Units (EA)', 'Share (%)', 'Powder Coat YES (EA)']);
        data.colorList.forEach(c => {
            rows.push([c.label, c.units, fmtPct(c.units, k.totalUnits), c.pcYes]);
        });
        rows.push([]);

        rows.push(['=== OPERATION / MOTOR TYPE ===']);
        rows.push(['Operation', 'Units (EA)', 'Share (%)']);
        data.opList.forEach(o => {
            rows.push([o.label, o.units, fmtPct(o.units, k.totalUnits)]);
        });
        rows.push([]);

        rows.push(['=== TOP FABRICS ===']);
        rows.push(['Fabric', 'Units (EA)', 'Share (%)']);
        data.fabricList.forEach(f => {
            rows.push([f.label, f.units, fmtPct(f.units, k.totalUnits)]);
        });

        downloadCsv(`GSWORLD_Analysis_Summary_${buildExportTag()}.csv`, rows);
    }

    function exportDetailCsv() {
        const data = lastComputedDataset || computeAnalytics();
        const rows = [[
            'Order Date',
            'Order No',
            'Doc Type',
            'Source',
            'Customer',
            'Customer Card ID',
            'Category',
            'Model',
            'Width (mm)',
            'Projection / Drop (mm)',
            'Powder Coat Applied',
            'Powder Coat Type',
            'Frame Colour',
            'Fabric',
            'Operation / Motor',
            'LED',
            'Valance',
            'Dispatch',
            'Qty',
            'Amount ($AUD)'
        ]];

        data.tableRows.forEach(r => {
            rows.push([
                r.dateStr,
                r.order_no,
                r.doc_type,
                r.source,
                r.customer_name,
                r.customer_card_id,
                r.category,
                r.model,
                r.width_mm || '',
                r.drop_mm || '',
                r.powder_coat_applied ? 'YES' : 'NO',
                r.powder_coat_type,
                r.frame_color,
                r.fabric,
                r.operation,
                r.has_led ? 'YES' : 'NO',
                r.has_valance ? 'YES' : 'NO',
                r.dispatch_type,
                r.qty,
                Number(r.amount || 0).toFixed(2)
            ]);
        });

        downloadCsv(`GSWORLD_Analysis_Items_${buildExportTag()}.csv`, rows);
    }

    function openPrintableReport() {
        const data = lastComputedDataset || computeAnalytics();
        const k = data.kpis;
        const periodLabel = (state.fromDate && state.toDate) ? `${state.fromDate} ~ ${state.toDate}` : 'All Time';
        const win = window.open('', '_blank', 'width=1024,height=780');
        if (!win) {
            alert(t('Please allow pop-ups to print the analysis report.', '리포트 인쇄를 위해 팝업을 허용해주세요.'));
            return;
        }

        const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>GSWORLD Analysis Report — ${esc(state.category)} (${esc(periodLabel)})</title>
<style>
    body { font-family: 'Segoe UI', Arial, sans-serif; color: #0f172a; background: #fff; margin: 22px; font-size: 12px; }
    h1 { margin: 0 0 4px; font-size: 20px; border-bottom: 2px solid #0f172a; padding-bottom: 6px; }
    .meta { color: #475569; margin-bottom: 14px; font-size: 12px; }
    .kpis { display: grid; grid-template-columns: repeat(5, 1fr); gap: 8px; margin-bottom: 16px; }
    .kpi { border: 1px solid #cbd5e1; border-radius: 6px; padding: 8px 10px; background: #f8fafc; }
    .kpi small { display: block; color: #64748b; font-size: 10px; font-weight: 700; text-transform: uppercase; }
    .kpi strong { font-size: 16px; color: #0f172a; }
    .grid2 { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 16px; }
    h2 { font-size: 13px; margin: 0 0 6px; background: #e2e8f0; padding: 5px 8px; border-left: 4px solid #1d4ed8; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 10px; font-size: 11.5px; }
    th, td { border: 1px solid #cbd5e1; padding: 5px 7px; text-align: left; }
    th { background: #f1f5f9; font-weight: 700; }
    td.num, th.num { text-align: right; font-family: Consolas, monospace; }
    @media print { .no-print { display: none; } body { margin: 8mm; } }
</style>
</head>
<body>
    <div class="no-print" style="text-align:right; margin-bottom:10px;">
        <button onclick="window.print()" style="padding:7px 14px; font-weight:700; background:#1d4ed8; color:#fff; border:none; border-radius:6px; cursor:pointer;">Print / Save PDF</button>
    </div>
    <h1>GSWORLD PTY LTD — Order &amp; Product Statistical Analysis</h1>
    <div class="meta">
        <strong>Period:</strong> ${esc(periodLabel)} &nbsp;|&nbsp;
        <strong>Category:</strong> ${esc(state.category)} &nbsp;|&nbsp;
        <strong>Model:</strong> ${esc(state.model)} &nbsp;|&nbsp;
        <strong>Doc Type:</strong> ${esc(state.docType)} &nbsp;|&nbsp;
        <strong>Generated:</strong> ${new Date().toLocaleString('en-AU')}
    </div>
    <div class="kpis">
        <div class="kpi"><small>Total Units / Orders</small><strong>${fmtNum(k.totalUnits)} EA (${fmtNum(k.orderCount)})</strong></div>
        <div class="kpi"><small>Total Revenue</small><strong>${fmtAud(k.totalAmount)}</strong></div>
        <div class="kpi"><small>Powder Coat Rate</small><strong>${k.pcRate.toFixed(1)}% (${fmtNum(k.pcYesUnits)} / ${fmtNum(k.totalUnits)})</strong></div>
        <div class="kpi"><small>Avg Dimensions</small><strong>${k.avgWidth ? fmtNum(k.avgWidth) : '-'} × ${k.avgDrop ? fmtNum(k.avgDrop) : '-'}mm</strong></div>
        <div class="kpi"><small>Top Item</small><strong>${esc(k.topItem ? k.topItem.label : '-')}</strong></div>
    </div>
    <div class="grid2">
        <div>
            <h2>${state.category === 'ALL' ? 'Product Category Breakdown' : `${esc(state.category)} Model Breakdown`}</h2>
            <table>
                <thead><tr><th>Name</th><th class="num">Units</th><th class="num">Share</th><th class="num">PC YES</th><th class="num">Amount</th></tr></thead>
                <tbody>
                    ${data.breakdownList.map(b => `<tr><td>${esc(b.label)}</td><td class="num">${fmtNum(b.units)}</td><td class="num">${fmtPct(b.units, k.totalUnits)}</td><td class="num">${fmtNum(b.pcYes)}</td><td class="num">${fmtAud(b.amount)}</td></tr>`).join('')}
                </tbody>
            </table>
        </div>
        <div>
            <h2>Powder Coating &amp; Top Frame Colours</h2>
            <table>
                <thead><tr><th>Colour</th><th class="num">Units</th><th class="num">Share</th><th class="num">PC YES</th></tr></thead>
                <tbody>
                    ${data.colorList.slice(0, 12).map(c => `<tr><td>${esc(c.label)}</td><td class="num">${fmtNum(c.units)}</td><td class="num">${fmtPct(c.units, k.totalUnits)}</td><td class="num">${fmtNum(c.pcYes)}</td></tr>`).join('')}
                </tbody>
            </table>
        </div>
    </div>
    <div class="grid2">
        <div>
            <h2>Width Distribution</h2>
            <table>
                <thead><tr><th>Width Range</th><th class="num">Units</th><th class="num">Share</th><th class="num">Avg Proj/Drop</th></tr></thead>
                <tbody>
                    ${data.widthBucketList.map(w => `<tr><td>${esc(w.label)}</td><td class="num">${fmtNum(w.units)}</td><td class="num">${fmtPct(w.units, k.totalUnits)}</td><td class="num">${w.avgDrop ? `${fmtNum(w.avgDrop)}mm` : '-'}</td></tr>`).join('')}
                </tbody>
            </table>
        </div>
        <div>
            <h2>Projection / Drop Distribution</h2>
            <table>
                <thead><tr><th>Size (mm)</th><th class="num">Units</th><th class="num">Share</th></tr></thead>
                <tbody>
                    ${data.exactDropList.map(d => `<tr><td>${esc(d.label)}</td><td class="num">${fmtNum(d.units)}</td><td class="num">${fmtPct(d.units, k.totalUnits)}</td></tr>`).join('')}
                </tbody>
            </table>
        </div>
    </div>
</body>
</html>`;
        win.document.open();
        win.document.write(html);
        win.document.close();
    }

    // Re-render automatically when global orders sync finishes or language toggles
    window.addEventListener('erp-data-changed', () => {
        if (document.getElementById('view-analysis')) render();
    });
    window.addEventListener('erp-language-changed', () => {
        if (document.getElementById('view-analysis')) render();
    });

    window.AnalysisModule = {
        render,
        syncOrdersFromSupabaseNow,
        exportSummaryCsv,
        exportDetailCsv,
        getState: () => ({ ...state })
    };
})(window);
