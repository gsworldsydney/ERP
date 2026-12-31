// ============================================================
// GSWORLD TOTAL ERP SYSTEM - Admin Settings & Master Data Center
// Bilingual (EN default / KO toggle via window.L) & Clean Data Reset Tools
// ============================================================

(function () {
    'use strict';

    function t(en, ko) {
        return typeof window.L === 'function' ? window.L(en, ko) : en;
    }

    function getTabs() {
        return [
            { key: 'catalog', label: t('1. Product Management', '1. Product Management (대분류/중분류 제품 관리)') },
            { key: 'products', label: t('2. Product Pricing & Matrix', '2. Product Pricing & Matrix (품목별 치수 단가표)') },
            { key: 'colors', label: t('3. Frame / Powder Coat Colors ($)', '3. Frame / Powder Coat Colors (파우더코팅 단가 DB)') },
            { key: 'motors', label: t('4. Motors & Controls ($)', '4. Motors & Controls (모터/리모컨 단가 DB)') },
            { key: 'fabrics', label: t('5. Fabrics & Mesh ($/m²)', '5. Fabrics & Mesh (원단 서차지 DB)') },
            { key: 'upgrades', label: t('6. Upgrade Management', '6. Upgrade Management (업그레이드/기타 품목)') },
            { key: 'parts', label: t('7. Part Management', '7. Part Management (파트/브라켓 단가 관리)') },
            { key: 'bom', label: t('8. BOM Auto-Deduction Rules', '8. BOM Auto-Deduction Rules (자동 차감 레시피)') },
            { key: 'wd_mapping', label: t('9. WD Profile/Part Mapping', '9. WD Profile/Part Mapping (작업지시서 맵핑)') },
            { key: 'hr_location', label: t('10. HR Location (GPS)', '10. HR Location (출퇴근 GPS 위치 설정)') }
        ];
    }

    function getFormulaOptions() {
        return [
            { value: 'width_m', label: t('width_m (Proportional to Width m)', 'width_m (가로 m 비례)') },
            { value: 'drop_m_x2', label: t('drop_m_x2 (Drop/Projection m × 2)', 'drop_m_x2 (세로/돌출 m × 2)') },
            { value: 'area_sqm', label: t('area_sqm (Proportional to Area sqm)', 'area_sqm (면적 ㎡ 비례)') },
            { value: 'perimeter_m', label: t('perimeter_m (Proportional to Perimeter m)', 'perimeter_m (둘레 m 비례)') },
            { value: 'louvre_blades_m', label: t('louvre_blades_m (Total Louvre Blades m)', 'louvre_blades_m (루버 블레이드 총 m)') },
            { value: 'fixed_per_unit', label: t('fixed_per_unit (Fixed Qty per Set)', 'fixed_per_unit (세트당 고정 수량)') }
        ];
    }

    let activeSubTab = 'catalog';
    let selectedBomProduct = 'FAA';
    let statusMessage = '';

    // State for 2. Frame / Powder Coat Colors (Live Price DB)
    let pcSubView = 'options'; // 'options' | 'product_prices' | 'oztech_louvre'
    let pcSelectedModelKey = 'titan_open';
    let editingPcOptionKey = null;

    // State for 3. Motors & Controls (Live Price DB)
    const FAA_MOTOR_WIDTHS = [3000, 3600, 4200, 4800, 5400, 6000, 6500, 7200, 7800, 8400, 9000];
    let motorSubView = 'faa_motors'; // 'faa_motors' | 'product_motors' | 'sensors'
    let motorSelectedModelKey = 'genius_zip';
    let sensorSelectedBrand = 'somfy'; // 'ace' | 'alpha' | 'becker' | 'somfy' | 'grand_louvre' | custom
    let editingSensorId = null;

    // State for 4. Fabrics & Mesh (Live Price DB Surcharges)
    let fabricDbGroup = 'standard'; // 'standard' (db.fabrics) | 'oztech' (db.oztechFabrics)
    let fabricCategoryFilter = 'ALL';
    let fabricSearchQuery = '';
    let editingFabricKey = null; // { group: 'standard'|'oztech', key: string } | null

    // State for 5. Upgrade Management
    let upgradeSearchQuery = '';
    let upgradeStatusFilter = 'ALL';
    let editingUpgradeNo = null;

    // State for 6. Part Management (418 Spare Parts List + Order Brackets/Extras DB)
    let partSubView = 'parts_catalog'; // 'parts_catalog' | 'brackets_extras'
    let partBracketGroup = 'faa'; // 'faa' (db.bracketsAndExtras) | 'genius' (db.geniusBrackets)
    let editingBracketId = null;
    let partSearchQuery = '';
    let partStatusFilter = 'ALL';
    let editingPartNo = null;

    // State for 8. Work Direction Profile/Part Mapping
    let wdMapProductFilter = 'ALL';
    let wdMapTypeFilter = 'ALL';
    let wdMapStatusFilter = 'ALL'; // 'ALL' | 'MAPPED' | 'UNMAPPED' | 'AUTODEDUCT'
    let wdMapSearchQuery = '';
    let editingWdMapId = null;
    let wdCatalogCache = []; // Combined Profile DB + Part DB entries for live code picker
    let wdCatalogLoaded = false;
    let wdCatalogLoading = false;
    let wdCodePickerTarget = 'primary'; // 'primary' | 'paired'
    let wdCodePickerQuery = '';

    // State for 1. Product Catalog & 2. Product Pricing Matrix Editor
    let selectedMatrixCategory = 'FAA';
    let selectedMatrixModelKey = 'titan_open';
    let selectedMatrixPriceType = 'prices'; // 'prices' | 'kitPrices' | 'springPrices' | 'motorisedPrices' | 'module_single' | 'module_double' | 'module_triple'
    let productCatalogFilterCat = 'ALL';
    let productCatalogSearch = '';
    let productModalState = null; // null | { mode: 'create'|'edit'|'copy', targetKey: string|null, cloneFromKey: string|null, draftCategory?: string }
    let categoryModalState = null; // null | { mode: 'create'|'edit', targetKey: string|null }

    const CATEGORY_COLOR_PRESETS = [
        { name: 'Blue',    bg: '#dbeafe', fg: '#1e40af' },
        { name: 'Indigo',  bg: '#e0e7ff', fg: '#3730a3' },
        { name: 'Amber',   bg: '#fef3c7', fg: '#92400e' },
        { name: 'Emerald', bg: '#dcfce7', fg: '#166534' },
        { name: 'Purple',  bg: '#f3e8ff', fg: '#6b21a8' },
        { name: 'Cyan',    bg: '#cffafe', fg: '#155e75' },
        { name: 'Rose',    bg: '#ffe4e6', fg: '#9f1239' },
        { name: 'Slate',   bg: '#e2e8f0', fg: '#334155' }
    ];

    const PRODUCT_CATEGORY_META = [
        { key: 'FAA', label: 'FAA (Folding Arm Awning)', short: 'FAA', bg: '#dbeafe', fg: '#1e40af' },
        { key: 'OZTECH', label: 'OZTECH (Retractable Pergola)', short: 'OZTECH', bg: '#dcfce7', fg: '#166534' },
        { key: 'LOUVRE', label: 'LOUVRE (Opening Roof)', short: 'LOUVRE', bg: '#f3e8ff', fg: '#6b21a8' },
        { key: 'DROP A', label: 'DROP AWNING (Genius / TruScreen)', short: 'DROP AWNING', bg: '#e0e7ff', fg: '#3730a3' },
        { key: 'WINDOW AWNINGS', label: 'WINDOW AWNINGS (Pivot / Auto / Straight)', short: 'WINDOW AWNINGS', bg: '#fef3c7', fg: '#92400e' },
        { key: 'SKIN ONLY', label: 'SKIN ONLY (Replacement Awning Skins)', short: 'SKIN ONLY', bg: '#cffafe', fg: '#0e7490' }
    ];

    function getDynamicCategoryMetaList(dbObj) {
        const dbRef = dbObj || window.PRICE_CALC_DB || {};
        if (window.ERPPriceDB && typeof window.ERPPriceDB.getOrderedCategoryEntries === 'function') {
            const list = window.ERPPriceDB.getOrderedCategoryEntries(dbRef);
            if (list && list.length > 0) return list;
        }
        return PRODUCT_CATEGORY_META;
    }

    function parseNumericTiersCsv(rawText, fallbackArr = []) {
        const nums = String(rawText || '')
            .split(/[,\s;/]+/)
            .map(s => Math.round(Number(String(s).replace(/[^0-9.]/g, ''))))
            .filter(n => !isNaN(n) && n > 0);
        const uniqueSorted = Array.from(new Set(nums)).sort((a, b) => a - b);
        return uniqueSorted.length > 0 ? uniqueSorted : [...fallbackArr];
    }

    function syncMatrixToDimensions(existingMatrix, projections, widths) {
        const src = (existingMatrix && typeof existingMatrix === 'object') ? existingMatrix : {};
        const next = {};
        (projections || []).forEach(p => {
            next[p] = {};
            const row = src[p] || src[String(p)] || {};
            (widths || []).forEach(w => {
                const rawVal = row[w] !== undefined ? row[w] : row[String(w)];
                next[p][w] = (rawVal !== undefined && !isNaN(Number(rawVal))) ? Math.max(0, Math.round(Number(rawVal))) : 0;
            });
        });
        return next;
    }

    function slugifyProductKey(rawText, categoryKey = 'FAA') {
        let slug = String(rawText || '')
            .toLowerCase()
            .replace(/\+/g, '_plus_')
            .replace(/[^a-z0-9]+/g, '_')
            .replace(/^_+|_+$/g, '');
        if (!slug) slug = 'custom_product';
        if (categoryKey === 'OZTECH' && !slug.startsWith('oztech_')) slug = 'oztech_' + slug;
        else if (categoryKey === 'WINDOW AWNINGS' && !slug.startsWith('window_')) slug = 'window_' + slug;
        return slug;
    }

    function getDefaultTiersForCategory(categoryKey) {
        if (categoryKey === 'FAA') {
            return {
                widths: [3000, 3600, 4200, 4800, 5400, 6000, 6500, 7200, 7800, 8400, 9000],
                projections: [1600, 2100, 2600, 3100, 3600]
            };
        }
        if (categoryKey === 'DROP A' || categoryKey === 'WINDOW AWNINGS') {
            return {
                widths: [1000, 1500, 2000, 2500, 3000, 3500, 4000, 4500, 5000],
                projections: [1200, 1600, 2000, 2400, 2800, 3200]
            };
        }
        if (categoryKey === 'OZTECH') {
            return {
                widths: [2000, 2500, 3000, 3500, 4000, 4500, 5000],
                projections: [2500, 3000, 3500, 4000, 4500, 5000, 5500, 6000]
            };
        }
        if (categoryKey === 'LOUVRE') {
            return {
                widths: [2000, 2500, 3000, 3500, 4000],
                projections: [2000, 2500, 3000, 3500, 4000, 4500, 5000]
            };
        }
        return {
            widths: [2000, 3000, 4000, 5000],
            projections: [2000, 2500, 3000, 3500]
        };
    }

    function getProductSizeRangeSummary(prod) {
        if (!prod) return '-';
        const projs = Array.isArray(prod.projections) ? prod.projections : [];
        let widths = Array.isArray(prod.widths) ? prod.widths : [];
        if ((!widths || widths.length === 0) && prod.modulePrices) {
            const db = window.PRICE_CALC_DB || {};
            const allW = new Set();
            Object.keys(prod.modulePrices).forEach(mk => {
                const cfg = (prod.moduleConfig && prod.moduleConfig[mk]) || (db.oztechModules && db.oztechModules[mk]) || {};
                (cfg.widths || []).forEach(w => allW.add(Number(w)));
                (cfg.overhangWidths || []).forEach(w => allW.add(Number(w)));
            });
            widths = Array.from(allW).filter(n => !isNaN(n) && n > 0).sort((a, b) => a - b);
        }
        const wText = widths.length ? `${widths[0]}–${widths[widths.length - 1]}` : '-';
        const pText = projs.length ? `${projs[0]}–${projs[projs.length - 1]}` : '-';
        return `W ${wText} × P ${pText} mm (${widths.length}×${projs.length})`;
    }

    function getMatrixPriceTypesForProduct(product) {
        if (!product) return [{ key: 'prices', label: 'Standard / Complete Prices' }];
        const types = [];
        if (product.prices) types.push({ key: 'prices', label: 'Standard / Complete Prices' });
        if (product.kitPrices) types.push({ key: 'kitPrices', label: 'KIT Only Prices' });
        if (product.springPrices) types.push({ key: 'springPrices', label: 'Spring Operation Prices' });
        if (product.motorisedPrices) types.push({ key: 'motorisedPrices', label: 'Motorised Operation Prices' });
        if (product.modulePrices) {
            if (product.modulePrices.single) types.push({ key: 'module_single', label: 'Single Module (1-Bay) Prices' });
            if (product.modulePrices.double) types.push({ key: 'module_double', label: 'Double Module (2-Bay) Prices' });
            if (product.modulePrices.triple) types.push({ key: 'module_triple', label: 'Triple Module (3-Bay) Prices' });
        }
        return types.length > 0 ? types : [{ key: 'prices', label: 'Standard Prices' }];
    }

    function getMatrixDataRef(product, priceTypeKey) {
        if (!product) return { widths: [], projections: [], matrix: {} };
        const projections = product.projections || [];
        if (priceTypeKey === 'kitPrices') {
            if (!product.kitPrices) product.kitPrices = {};
            return {
                widths: product.kitWidths || product.widths || [],
                projections,
                matrix: product.kitPrices
            };
        }
        if (priceTypeKey === 'springPrices') {
            if (!product.springPrices) product.springPrices = {};
            return {
                widths: product.widths || [],
                projections,
                matrix: product.springPrices
            };
        }
        if (priceTypeKey === 'motorisedPrices') {
            if (!product.motorisedPrices) product.motorisedPrices = {};
            return {
                widths: product.widths || [],
                projections,
                matrix: product.motorisedPrices
            };
        }
        if (priceTypeKey && priceTypeKey.startsWith('module_')) {
            const modKey = priceTypeKey.replace('module_', '');
            if (!product.modulePrices) product.modulePrices = {};
            if (!product.modulePrices[modKey]) product.modulePrices[modKey] = {};
            const db = window.PRICE_CALC_DB || {};
            const modCfg = (product.moduleConfig && product.moduleConfig[modKey])
                || (db.oztechModules && db.oztechModules[modKey])
                || {};
            const wList = modCfg.overhangWidths && modCfg.overhangWidths.length
                ? [...(modCfg.widths || []), ...modCfg.overhangWidths]
                : (modCfg.widths || product.widths || []);
            return {
                widths: wList,
                projections,
                matrix: product.modulePrices[modKey]
            };
        }
        if (!product.prices) product.prices = {};
        return {
            widths: product.widths || [],
            projections,
            matrix: product.prices
        };
    }

    async function syncMasterSettingsToSupabase(settingsObj) {
        try {
            const client = window.erpSupabaseClient;
            if (!client) return;
            await client.from('erp_settings').upsert({
                setting_key: 'erp_master_settings',
                setting_value: settingsObj,
                updated_at: new Date().toISOString()
            }, { onConflict: 'setting_key' });
        } catch (err) {
            console.warn('[SettingsModule] Supabase master settings sync warning:', err);
        }
    }

    // ------------------------------------------------------------
    // Per-Section Single-Sheet Excel (.xlsx / .csv) Export & Import
    // Exports ONLY the single sheet for the active task & imports back cleanly
    // ------------------------------------------------------------
    function sanitizeExcelSheetName(rawName) {
        const cleaned = String(rawName || 'Sheet1')
            .replace(/[\\/?*[\]:]/g, '_')
            .replace(/\s+/g, ' ')
            .trim();
        return (cleaned || 'Sheet1').slice(0, 31);
    }

    function sanitizeFileSlug(raw) {
        return String(raw || 'sheet')
            .replace(/[^a-zA-Z0-9_-]+/g, '_')
            .replace(/^_+|_+$/g, '');
    }

    function downloadSingleSheetWorkbook(aoa, sheetName, fileBaseName, colWidths = []) {
        if (window.XLSX && window.XLSX.utils) {
            const wb = window.XLSX.utils.book_new();
            const ws = window.XLSX.utils.aoa_to_sheet(aoa);
            if (Array.isArray(colWidths) && colWidths.length > 0) {
                ws['!cols'] = colWidths.map(wch => ({ wch }));
            }
            window.XLSX.utils.book_append_sheet(wb, ws, sanitizeExcelSheetName(sheetName));
            window.XLSX.writeFile(wb, `${fileBaseName}.xlsx`);
            return `${fileBaseName}.xlsx`;
        }

        // CSV Fallback
        const csvLines = aoa
            .map(r => r.map(c => `"${String(c ?? '').replace(/"/g, '""')}"`).join(','))
            .join('\r\n');
        const blob = new Blob(['\uFEFF' + csvLines], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${fileBaseName}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        return `${fileBaseName}.csv`;
    }

    function parseCsvLineSimple(line) {
        const out = [];
        let cur = '';
        let inQuotes = false;
        for (let i = 0; i < line.length; i++) {
            const ch = line[i];
            if (inQuotes) {
                if (ch === '"' && line[i + 1] === '"') {
                    cur += '"';
                    i++;
                } else if (ch === '"') {
                    inQuotes = false;
                } else {
                    cur += ch;
                }
            } else if (ch === '"') {
                inQuotes = true;
            } else if (ch === ',') {
                out.push(cur.trim());
                cur = '';
            } else {
                cur += ch;
            }
        }
        out.push(cur.trim());
        return out;
    }

    function readFirstSheetAoAFromFile(file) {
        return new Promise((resolve, reject) => {
            if (!file) return reject(new Error('No file selected'));
            const reader = new FileReader();
            reader.onerror = () => reject(new Error('Failed to read file'));
            reader.onload = (e) => {
                try {
                    if (window.XLSX && !file.name.toLowerCase().endsWith('.csv')) {
                        const data = new Uint8Array(e.target.result);
                        const wb = window.XLSX.read(data, { type: 'array' });
                        const firstSheetName = wb.SheetNames[0];
                        if (!firstSheetName || !wb.Sheets[firstSheetName]) {
                            return reject(new Error('No worksheet found in Excel file'));
                        }
                        const aoa = window.XLSX.utils.sheet_to_json(wb.Sheets[firstSheetName], { header: 1, defval: '' });
                        resolve(aoa);
                    } else {
                        const text = new TextDecoder('utf-8').decode(e.target.result).replace(/^\uFEFF/, '');
                        const lines = text.split(/\r?\n/).filter(l => l.trim().length > 0);
                        resolve(lines.map(parseCsvLineSimple));
                    }
                } catch (err) {
                    reject(err);
                }
            };
            reader.readAsArrayBuffer(file);
        });
    }

    function parseDimMmValue(rawCell) {
        if (rawCell === null || rawCell === undefined || rawCell === '') return NaN;
        if (typeof rawCell === 'number') {
            return (rawCell > 0 && rawCell < 50) ? Math.round(rawCell * 1000) : Math.round(rawCell);
        }
        const s = String(rawCell).trim();
        if (!s) return NaN;
        const isMeterSuffix = /\d+(\.\d+)?\s*m$/i.test(s) && !/mm$/i.test(s);
        const num = parseFloat(s.replace(/[^0-9.-]/g, ''));
        if (isNaN(num) || num <= 0) return NaN;
        if (isMeterSuffix || num < 50) return Math.round(num * 1000);
        return Math.round(num);
    }

    function parsePriceCellValue(rawCell) {
        if (rawCell === null || rawCell === undefined || rawCell === '') return NaN;
        if (typeof rawCell === 'number') return rawCell;
        const s = String(rawCell).replace(/[$,\s]/g, '').trim();
        if (!s || /^(n\/a|-)$/i.test(s)) return 0;
        const num = Number(s);
        return isNaN(num) ? NaN : num;
    }

    // 1-A) Export ONLY Currently Selected Product Price Matrix (1 Single Sheet)
    function exportCurrentMatrixSheet() {
        const db = window.PRICE_CALC_DB || {};
        const prod = db.products && db.products[selectedMatrixModelKey];
        if (!prod) return;

        const priceTypes = getMatrixPriceTypesForProduct(prod);
        const ptObj = priceTypes.find(pt => pt.key === selectedMatrixPriceType) || { key: selectedMatrixPriceType, label: selectedMatrixPriceType };
        const ref = getMatrixDataRef(prod, selectedMatrixPriceType);
        const dateTag = new Date().toISOString().slice(0, 10);

        const aoa = [
            ['ModelKey', selectedMatrixModelKey, 'PriceType', selectedMatrixPriceType, 'ModelName', prod.name || selectedMatrixModelKey, 'TableLabel', ptObj.label],
            ['Proj / Drop (mm) \\ Width (mm)', ...ref.widths]
        ];

        ref.projections.forEach(proj => {
            const row = [Number(proj)];
            ref.widths.forEach(w => {
                const val = (ref.matrix[proj] && ref.matrix[proj][w] !== undefined) ? Number(ref.matrix[proj][w]) : 0;
                row.push(val);
            });
            aoa.push(row);
        });

        const colWidths = [26, ...ref.widths.map(() => 13)];
        const fileBase = `PriceMatrix_${sanitizeFileSlug(prod.name || selectedMatrixModelKey)}_${sanitizeFileSlug(selectedMatrixPriceType)}_${dateTag}`;
        const savedFile = downloadSingleSheetWorkbook(aoa, `${prod.name || selectedMatrixModelKey}`, fileBase, colWidths);

        statusMessage = t(
            `Exported current price sheet only: ${savedFile} (${prod.name} — ${ptObj.label})`,
            `현재 선택된 가격표 시트만 추출 완료: ${savedFile} (${prod.name} — ${ptObj.label})`
        );
        render();
    }

    // 1-B) Import ONLY Into Currently Selected Product Price Matrix (1 Single Sheet)
    async function importCurrentMatrixSheet(file, settings) {
        if (!file) return;
        const db = window.PRICE_CALC_DB || {};
        try {
            const aoa = await readFirstSheetAoAFromFile(file);
            if (!Array.isArray(aoa) || aoa.length < 2) {
                alert(t('The selected file has no valid price table rows.', '선택한 파일에 유효한 가격표 데이터가 없습니다.'));
                return;
            }

            let targetModelKey = selectedMatrixModelKey;
            let targetPriceType = selectedMatrixPriceType;
            let importedModelName = '';

            // Optional metadata check on Row 1
            const r0 = aoa[0] || [];
            const c0 = String(r0[0] || '').trim();
            if (c0 === 'ModelKey' && r0[1]) {
                const fModelKey = String(r0[1]).trim();
                const fPriceType = String(r0[3] || targetPriceType).trim();
                importedModelName = String(r0[5] || '').trim();
                if (db.products && db.products[fModelKey] && (fModelKey !== selectedMatrixModelKey || fPriceType !== selectedMatrixPriceType)) {
                    const fProd = db.products[fModelKey];
                    const curProd = db.products[selectedMatrixModelKey];
                    const switchToFileTarget = confirm(t(
                        `This sheet was exported from [${fProd.name} — ${fPriceType}].\nClick [OK] to update [${fProd.name} — ${fPriceType}], or [Cancel] to import into currently open [${curProd ? curProd.name : selectedMatrixModelKey} — ${selectedMatrixPriceType}].`,
                        `이 시트는 [${fProd.name} — ${fPriceType}]에서 추출된 파일입니다.\n[확인]을 누르면 [${fProd.name}] 가격표에 반영하고, [취소]를 누르면 현재 열려 있는 [${curProd ? curProd.name : selectedMatrixModelKey}] 가격표에 입력합니다.`
                    ));
                    if (switchToFileTarget) {
                        targetModelKey = fModelKey;
                        targetPriceType = fPriceType;
                        selectedMatrixCategory = fProd.category || selectedMatrixCategory;
                        selectedMatrixModelKey = fModelKey;
                        selectedMatrixPriceType = fPriceType;
                    }
                }
            } else if (c0.startsWith('[') && c0.endsWith(']') && c0.includes('|')) {
                const [fModelKey, fPriceType] = c0.slice(1, -1).split('|');
                if (db.products && db.products[fModelKey]) {
                    targetModelKey = fModelKey;
                    targetPriceType = fPriceType || targetPriceType;
                    selectedMatrixCategory = db.products[fModelKey].category || selectedMatrixCategory;
                    selectedMatrixModelKey = targetModelKey;
                    selectedMatrixPriceType = targetPriceType;
                }
            }

            const targetProd = db.products && db.products[targetModelKey];
            if (!targetProd) {
                alert(t('Target product model not found.', '대상 제품 모델을 찾을 수 없습니다.'));
                return;
            }

            // Locate the Width header row (first row with >= 2 valid width dimensions in cols 1..N)
            let headerRowIdx = -1;
            let parsedWidths = [];
            for (let rIdx = 0; rIdx < Math.min(aoa.length, 12); rIdx++) {
                const row = aoa[rIdx] || [];
                if (String(row[0] || '').trim() === 'ModelKey') continue;
                const candidateWidths = [];
                for (let cIdx = 1; cIdx < row.length; cIdx++) {
                    const wMm = parseDimMmValue(row[cIdx]);
                    if (!isNaN(wMm) && wMm >= 300) {
                        candidateWidths.push({ colIdx: cIdx, widthMm: wMm });
                    }
                }
                if (candidateWidths.length >= 2) {
                    headerRowIdx = rIdx;
                    parsedWidths = candidateWidths;
                    break;
                }
            }

            if (headerRowIdx === -1 || parsedWidths.length === 0) {
                alert(t(
                    'Could not find Width header row (e.g. 2000, 2500, 3000...) in the sheet.',
                    '시트에서 가로(Width) 헤더 행(예: 2000, 2500, 3000...)을 찾을 수 없습니다.'
                ));
                return;
            }

            const ref = getMatrixDataRef(targetProd, targetPriceType);
            let updatedCells = 0;
            const seenProjs = [];

            for (let rIdx = headerRowIdx + 1; rIdx < aoa.length; rIdx++) {
                const row = aoa[rIdx] || [];
                const projMm = parseDimMmValue(row[0]);
                if (isNaN(projMm) || projMm < 300) continue;
                if (!ref.matrix[projMm]) ref.matrix[projMm] = {};
                if (!seenProjs.includes(projMm)) seenProjs.push(projMm);

                parsedWidths.forEach(({ colIdx, widthMm }) => {
                    const pVal = parsePriceCellValue(row[colIdx]);
                    if (!isNaN(pVal) && pVal >= 0) {
                        ref.matrix[projMm][widthMm] = Math.round(pVal);
                        updatedCells++;
                    }
                });
            }

            if (updatedCells === 0) {
                alert(t('No valid price cells were found in the uploaded sheet.', '업로드한 시트에서 유효한 단가 셀을 찾지 못했습니다.'));
                return;
            }

            if (importedModelName && targetModelKey === String(r0[1] || '').trim()) {
                targetProd.name = importedModelName;
            }

            if (window.ERPPriceDB && typeof window.ERPPriceDB.saveAndSyncToSupabase === 'function') {
                await window.ERPPriceDB.saveAndSyncToSupabase(db);
            }
            saveSettings(
                settings,
                `Imported ${updatedCells} prices into [${targetProd.name} — ${targetPriceType}] & synced to Supabase!`,
                `[${targetProd.name} — ${targetPriceType}] 가격표에 ${updatedCells}개 셀 입력 및 Supabase DB 반영이 완료되었습니다!`
            );
        } catch (err) {
            console.error('Matrix sheet import error:', err);
            alert(t('Failed to import sheet: ' + err.message, '시트 입력 오류: ' + err.message));
        }
    }

    // 2-A) Export ONLY Additional Brackets & Extras Sheet
    function exportBracketsSheet() {
        const db = window.PRICE_CALC_DB || {};
        const dateTag = new Date().toISOString().slice(0, 10);
        const aoa = [
            ['Group', 'Bracket_ID', 'Display_Name', 'Unit_Price_AUD', 'Unit']
        ];
        (db.bracketsAndExtras || []).forEach(b => {
            aoa.push(['FAA_OZTECH', b.id, b.name, Number(b.price || 0), b.unit || 'ea']);
        });
        (db.geniusBrackets || []).forEach(b => {
            aoa.push(['DROP_WINDOW', b.id, b.name, Number(b.price || 0), b.unit || 'pair']);
        });

        const savedFile = downloadSingleSheetWorkbook(aoa, 'Brackets_And_Extras', `Brackets_Pricing_${dateTag}`, [18, 26, 46, 16, 12]);
        statusMessage = t(`Exported Brackets sheet only: ${savedFile}`, `추가 브라켓/부자재 단가 시트만 추출 완료: ${savedFile}`);
        render();
    }

    // 2-B) Import ONLY Additional Brackets & Extras Sheet
    async function importBracketsSheet(file, settings) {
        if (!file) return;
        const db = window.PRICE_CALC_DB || {};
        try {
            const aoa = await readFirstSheetAoAFromFile(file);
            if (!Array.isArray(aoa) || aoa.length < 2) {
                alert(t('No bracket rows found in the sheet.', '시트에 브라켓 데이터가 없습니다.'));
                return;
            }
            const nextFaaBrk = [];
            const nextGenBrk = [];
            for (let i = 1; i < aoa.length; i++) {
                const r = aoa[i] || [];
                const grp = String(r[0] || 'FAA_OZTECH').trim().toUpperCase();
                const id = String(r[1] || '').trim();
                const name = String(r[2] || '').trim();
                const price = parsePriceCellValue(r[3]);
                const unit = String(r[4] || (grp.includes('DROP') ? 'pair' : 'ea')).trim();
                if (!id || !name) continue;
                const item = { id, name, price: isNaN(price) ? 0 : price, unit };
                if (grp.includes('DROP') || grp.includes('WINDOW') || grp.includes('GENIUS')) {
                    nextGenBrk.push(item);
                } else {
                    nextFaaBrk.push(item);
                }
            }
            if (nextFaaBrk.length === 0 && nextGenBrk.length === 0) {
                alert(t('No valid bracket rows found in the uploaded sheet.', '유효한 브라켓 행을 찾지 못했습니다.'));
                return;
            }
            if (nextFaaBrk.length > 0) db.bracketsAndExtras = nextFaaBrk;
            if (nextGenBrk.length > 0) db.geniusBrackets = nextGenBrk;

            if (window.ERPPriceDB && typeof window.ERPPriceDB.saveAndSyncToSupabase === 'function') {
                await window.ERPPriceDB.saveAndSyncToSupabase(db);
            }
            saveSettings(
                settings,
                `Imported ${nextFaaBrk.length + nextGenBrk.length} brackets & synced to Supabase!`,
                `브라켓/부자재 ${nextFaaBrk.length + nextGenBrk.length}개 항목 입력 및 Supabase DB 반영이 완료되었습니다!`
            );
        } catch (err) {
            alert(t('Failed to import Brackets sheet: ' + err.message, '브라켓 시트 입력 오류: ' + err.message));
        }
    }

    // 3) Single-Sheet Export & Import for Frame Colors / Motors / Fabrics
    function exportSimpleMasterSheet(kind, settings) {
        const dateTag = new Date().toISOString().slice(0, 10);
        if (kind === 'colors') {
            const db = (window.ERPPriceDB && window.ERPPriceDB.getDb()) || window.PRICE_CALC_DB || {};
            if (pcSubView === 'product_prices') {
                const aoa = [['Model_Key', 'Model_Name', 'Tier', 'Widths_mm', 'Prices_AUD']];
                Object.entries(db.products || {}).forEach(([pk, pv]) => {
                    if (!pv || !pv.powderCoat) return;
                    const ws = (pv.widths || []).join(',');
                    if (pv.powderCoat.standard) {
                        aoa.push([pk, pv.name || pk, 'standard', ws, (pv.powderCoat.standard.prices || []).join(',')]);
                    }
                    if (pv.powderCoat.non_standard) {
                        aoa.push([pk, pv.name || pk, 'non_standard', ws, (pv.powderCoat.non_standard.prices || []).join(',')]);
                    }
                });
                const f = downloadSingleSheetWorkbook(aoa, 'Product_PC_Prices', `Product_PC_Prices_${dateTag}`, [22, 24, 15, 42, 42]);
                statusMessage = t(`Exported Product Powder Coat Prices: ${f}`, `제품별 파우더코팅 단가표 추출 완료: ${f}`);
            } else if (pcSubView === 'oztech_louvre') {
                const ozPc = db.oztechFullPowderCoat || { widths: [], projections: [], prices: {} };
                const aoa = [['Proj_mm \\ Width_mm', ...(ozPc.widths || [])]];
                (ozPc.projections || []).forEach(p => {
                    aoa.push([p, ...(ozPc.widths || []).map(w => Number(ozPc.prices?.[p]?.[w] || 0))]);
                });
                const f = downloadSingleSheetWorkbook(aoa, 'OZTECH_Full_PC_Matrix', `OZTECH_Full_PC_Matrix_${dateTag}`, [18, ...(ozPc.widths || []).map(() => 11)]);
                statusMessage = t(`Exported OZTECH Full PC Matrix: ${f}`, `OZTECH Full PC 단가 매트릭스 추출 완료: ${f}`);
            } else {
                const aoa = [['Key', 'Display_Label', 'Tier (included / standard / non_standard)']];
                Object.entries(db.powderCoatOptions || {}).forEach(([k, v]) => {
                    aoa.push([k, v.label || k, v.tier || 'included']);
                });
                const f = downloadSingleSheetWorkbook(aoa, 'PowderCoat_Colours', `PowderCoat_Colours_${dateTag}`, [22, 28, 32]);
                statusMessage = t(`Exported Powder Coat Colours: ${f}`, `파우더코팅 컬러 목록 추출 완료: ${f}`);
            }
        } else if (kind === 'motors') {
            const db = (window.ERPPriceDB && window.ERPPriceDB.getDb()) || window.PRICE_CALC_DB || {};
            if (motorSubView === 'product_motors') {
                const aoa = [['Product_Key', 'Product_Name', 'Brand_Key', 'Brand_Name', 'Widths_mm', 'Prices_AUD_Comma_Separated']];
                Object.entries(db.products || {}).forEach(([pk, pv]) => {
                    if (!pv || !pv.motors) return;
                    const wStr = (pv.widths || []).join(',');
                    Object.entries(pv.motors).forEach(([mk, mv]) => {
                        aoa.push([pk, pv.name || pk, mk, mv.name || mk, wStr, (mv.prices || []).join(',')]);
                    });
                });
                const f = downloadSingleSheetWorkbook(aoa, 'Product_Motors_DB', `Product_Motors_DB_${dateTag}`, [24, 28, 16, 36, 38, 42]);
                statusMessage = t(`Exported Model-Specific Motor DB: ${f}`, `제품별 모터 단가표 추출 완료: ${f}`);
            } else if (motorSubView === 'sensors') {
                const aoa = [['Brand_Key', 'Option_ID', 'Option_Name', 'Price_AUD']];
                Object.entries(db.sensorAndRemotes || {}).forEach(([bk, arr]) => {
                    (arr || []).forEach(sr => aoa.push([bk, sr.id || '', sr.name || '', Number(sr.price || 0)]));
                });
                (db.products?.grand_louvre?.sensorAndRemotes || []).forEach(sr => {
                    aoa.push(['grand_louvre', sr.id || '', sr.name || '', Number(sr.price || 0)]);
                });
                const lfDim = db.products?.louvre_flex?.dimmerByMotor?.becker;
                if (lfDim) {
                    aoa.push(['louvre_flex_dimmer', lfDim.id || 'louvre_flex_dimmer', lfDim.name || 'Dimmer Option (Becker Exclusive)', Number(lfDim.price || 0)]);
                }
                const f = downloadSingleSheetWorkbook(aoa, 'Sensors_Remotes_DB', `Sensors_Remotes_DB_${dateTag}`, [20, 26, 46, 14]);
                statusMessage = t(`Exported Sensors & Remotes DB: ${f}`, `센서/리모컨 단가 DB 추출 완료: ${f}`);
            } else {
                const aoa = [['Brand_Key', 'Brand_Name', ...FAA_MOTOR_WIDTHS.map(w => `${(w / 1000).toFixed(1)}M (${w})`)]];
                Object.entries(db.motors || {}).forEach(([mk, mv]) => {
                    const row = [mk, mv.name || mk];
                    FAA_MOTOR_WIDTHS.forEach((_, idx) => row.push(Number((mv.prices && mv.prices[idx]) ?? (mv.prices && mv.prices[0]) ?? 0)));
                    aoa.push(row);
                });
                const f = downloadSingleSheetWorkbook(aoa, 'FAA_Motors_DB', `FAA_Motors_DB_${dateTag}`, [16, 22, ...FAA_MOTOR_WIDTHS.map(() => 12)]);
                statusMessage = t(`Exported FAA Standard Motor DB: ${f}`, `FAA 기본 모터 단가표 추출 완료: ${f}`);
            }
        } else if (kind === 'fabrics') {
            const db = (window.ERPPriceDB && window.ERPPriceDB.getDb()) || window.PRICE_CALC_DB || {};
            const aoa = [['Group', 'Key', 'Category', 'Fabric_Name', 'Roll_Width_mm', 'Surcharge_Per_Sqm_AUD']];
            Object.entries(db.fabrics || {}).forEach(([fk, fv]) => {
                aoa.push(['STANDARD', fk, fv.category || 'Acrylic', fv.name || fk, '', Number(fv.rate || 0)]);
            });
            Object.entries(db.oztechFabrics || {}).forEach(([fk, fv]) => {
                aoa.push(['OZTECH', fk, fv.category || 'Translucent', fv.name || fk, Number(fv.fabricWidth || 3000), Number(fv.rate || 0)]);
            });
            const f = downloadSingleSheetWorkbook(aoa, 'Fabrics_Surcharge_DB', `Fabrics_Surcharge_DB_${dateTag}`, [14, 24, 16, 30, 16, 22]);
            statusMessage = t(`Exported Fabrics Surcharge DB: ${f}`, `원단 서차지 DB 추출 완료: ${f}`);
        } else if (kind === 'parts') {
            const db = (window.ERPPriceDB && window.ERPPriceDB.getDb()) || window.PRICE_CALC_DB || {};
            const aoa = [['Group', 'Option_ID', 'Option_Name', 'Unit', 'Price_AUD']];
            (db.bracketsAndExtras || []).forEach(b => {
                aoa.push(['FAA', b.id || '', b.name || '', b.unit || 'EA', Number(b.price || 0)]);
            });
            (db.geniusBrackets || []).forEach(b => {
                aoa.push(['GENIUS', b.id || '', b.name || '', b.unit || 'Set', Number(b.price || 0)]);
            });
            const f = downloadSingleSheetWorkbook(aoa, 'Order_Brackets_Extras_DB', `Order_Brackets_Extras_DB_${dateTag}`, [12, 26, 48, 10, 14]);
            statusMessage = t(`Exported Order Brackets & Extras DB: ${f}`, `오더 브라켓/부자재 단가 DB 추출 완료: ${f}`);
        }
        render();
    }

    async function importSimpleMasterSheet(kind, file, settings) {
        if (!file) return;
        try {
            const aoa = await readFirstSheetAoAFromFile(file);
            if (!Array.isArray(aoa) || aoa.length < 2) {
                alert(t('No data rows found in sheet.', '시트에 데이터 행이 없습니다.'));
                return;
            }
            if (kind === 'colors') {
                const db = (window.ERPPriceDB && window.ERPPriceDB.getDb()) || window.PRICE_CALC_DB;
                if (!db) return alert(t('Price DB not loaded.', '단가 DB가 로드되지 않았습니다.'));
                if (pcSubView === 'product_prices') {
                    let updatedRows = 0;
                    for (let i = 1; i < aoa.length; i++) {
                        const r = aoa[i] || [];
                        const pk = String(r[0] || '').trim();
                        const tier = String(r[2] || '').trim().toLowerCase();
                        const pricesRaw = String(r[4] || '').trim();
                        if (!pk || !db.products?.[pk]?.powderCoat?.[tier] || !pricesRaw) continue;
                        const parsed = pricesRaw.split(',').map(v => Math.max(0, Number(String(v).trim()) || 0));
                        if (parsed.length > 0) {
                            db.products[pk].powderCoat[tier].prices = parsed;
                            updatedRows++;
                        }
                    }
                    if (!updatedRows) return alert(t('No valid Product PC price rows found.', '유효한 제품별 PC 단가 행이 없습니다.'));
                    if (window.ERPPriceDB?.saveAndSyncToSupabase) await window.ERPPriceDB.saveAndSyncToSupabase(db);
                    statusMessage = t(`Imported ${updatedRows} Product PC price rows & synced to Orders!`, `제품별 파우더코팅 단가 ${updatedRows}행이 반영되었습니다!`);
                    render();
                } else if (pcSubView === 'oztech_louvre') {
                    const hdr = aoa[0] || [];
                    const widths = hdr.slice(1).map(v => Math.round(parsePriceCellValue(v))).filter(v => !isNaN(v) && v > 0);
                    if (!widths.length) return alert(t('Invalid OZTECH PC header widths.', 'OZTECH PC 시트의 너비 헤더가 올바르지 않습니다.'));
                    const nextPrices = {};
                    const nextProjs = [];
                    for (let i = 1; i < aoa.length; i++) {
                        const r = aoa[i] || [];
                        const p = Math.round(parsePriceCellValue(r[0]));
                        if (isNaN(p) || p <= 0) continue;
                        nextProjs.push(p);
                        nextPrices[p] = {};
                        widths.forEach((w, wIdx) => {
                            const val = parsePriceCellValue(r[wIdx + 1]);
                            nextPrices[p][w] = isNaN(val) ? 0 : Math.max(0, Math.round(val));
                        });
                    }
                    if (!nextProjs.length) return alert(t('No valid OZTECH PC rows found.', '유효한 OZTECH PC 매트릭스 행이 없습니다.'));
                    if (!db.oztechFullPowderCoat) db.oztechFullPowderCoat = { duratecRate: 0.128 };
                    db.oztechFullPowderCoat.widths = widths;
                    db.oztechFullPowderCoat.projections = nextProjs;
                    db.oztechFullPowderCoat.prices = nextPrices;
                    if (window.ERPPriceDB?.saveAndSyncToSupabase) await window.ERPPriceDB.saveAndSyncToSupabase(db);
                    statusMessage = t(`Imported OZTECH Full PC Matrix (${nextProjs.length}×${widths.length}) & synced to Orders!`, `OZTECH Full PC 단가 매트릭스(${nextProjs.length}×${widths.length})가 반영되었습니다!`);
                    render();
                } else {
                    const nextOpts = {};
                    let count = 0;
                    for (let i = 1; i < aoa.length; i++) {
                        const r = aoa[i] || [];
                        const keyRaw = String(r[0] || '').trim().toLowerCase().replace(/[^a-z0-9_]/g, '_');
                        const label = String(r[1] || '').trim();
                        const tierRaw = String(r[2] || '').trim().toLowerCase();
                        if (!label) continue;
                        const k = keyRaw || label.toLowerCase().replace(/[^a-z0-9]+/g, '_');
                        const tier = (tierRaw === 'standard' || tierRaw === 'non_standard') ? tierRaw : null;
                        nextOpts[k] = { label, tier };
                        count++;
                    }
                    if (!count) return alert(t('No valid colour rows found.', '유효한 컬러 행이 없습니다.'));
                    db.powderCoatOptions = nextOpts;
                    editingPcOptionKey = null;
                    if (window.ERPPriceDB?.saveAndSyncToSupabase) await window.ERPPriceDB.saveAndSyncToSupabase(db);
                    statusMessage = t(`Imported ${count} Powder Coat Colours & synced to Orders!`, `파우더코팅 컬러 ${count}개가 오더 DB에 반영되었습니다!`);
                    render();
                }
            } else if (kind === 'motors') {
                const db = (window.ERPPriceDB && window.ERPPriceDB.getDb()) || window.PRICE_CALC_DB;
                if (!db) return alert(t('Price DB not loaded.', '단가 DB가 로드되지 않았습니다.'));
                if (motorSubView === 'product_motors') {
                    let updatedRows = 0;
                    for (let i = 1; i < aoa.length; i++) {
                        const r = aoa[i] || [];
                        const pk = String(r[0] || '').trim();
                        const mk = String(r[2] || '').trim().toLowerCase();
                        const mName = String(r[3] || '').trim();
                        const pricesRaw = String(r[5] || '').trim();
                        if (!pk || !mk || !db.products?.[pk]?.motors || !pricesRaw) continue;
                        const parsed = pricesRaw.split(',').map(v => Math.max(0, Math.round(Number(String(v).trim()) || 0)));
                        if (!parsed.length) continue;
                        if (!db.products[pk].motors[mk]) db.products[pk].motors[mk] = { name: mName || mk, prices: parsed };
                        else {
                            if (mName) db.products[pk].motors[mk].name = mName;
                            db.products[pk].motors[mk].prices = parsed;
                        }
                        updatedRows++;
                    }
                    if (!updatedRows) return alert(t('No valid Product Motor rows found.', '유효한 제품별 모터 행이 없습니다.'));
                    if (window.ERPPriceDB?.saveAndSyncToSupabase) await window.ERPPriceDB.saveAndSyncToSupabase(db);
                    statusMessage = t(`Imported ${updatedRows} Model-Specific Motor rows & synced to Orders!`, `제품별 모터 단가 ${updatedRows}행이 오더 DB에 반영되었습니다!`);
                    render();
                } else if (motorSubView === 'sensors') {
                    const grouped = {};
                    const nextGrand = [];
                    let nextLfDim = null;
                    let count = 0;
                    for (let i = 1; i < aoa.length; i++) {
                        const r = aoa[i] || [];
                        const bk = String(r[0] || '').trim().toLowerCase();
                        const idRaw = String(r[1] || '').trim();
                        const name = String(r[2] || '').trim();
                        const price = parsePriceCellValue(r[3]);
                        if (!bk || !name) continue;
                        const id = (idRaw || `${bk}_${sanitizeFileSlug(name)}`).replace(/[^a-z0-9_]/gi, '_').toLowerCase();
                        const priceVal = isNaN(price) ? 0 : Math.max(0, Math.round(price));
                        if (bk === 'grand_louvre') {
                            nextGrand.push({ id, name, price: priceVal });
                        } else if (bk === 'louvre_flex_dimmer') {
                            nextLfDim = { id, name, price: priceVal };
                        } else {
                            if (!grouped[bk]) grouped[bk] = [];
                            grouped[bk].push({ id, name, price: priceVal });
                        }
                        count++;
                    }
                    if (!count) return alert(t('No valid Sensor / Remote rows found.', '유효한 센서/리모컨 행이 없습니다.'));
                    if (Object.keys(grouped).length > 0) db.sensorAndRemotes = { ...(db.sensorAndRemotes || {}), ...grouped };
                    if (nextGrand.length > 0 && db.products?.grand_louvre) db.products.grand_louvre.sensorAndRemotes = nextGrand;
                    if (nextLfDim && db.products?.louvre_flex) {
                        if (!db.products.louvre_flex.dimmerByMotor) db.products.louvre_flex.dimmerByMotor = {};
                        db.products.louvre_flex.dimmerByMotor.becker = nextLfDim;
                    }
                    editingSensorId = null;
                    if (window.ERPPriceDB?.saveAndSyncToSupabase) await window.ERPPriceDB.saveAndSyncToSupabase(db);
                    statusMessage = t(`Imported ${count} Sensors & Remotes & synced to Orders!`, `센서/리모컨 ${count}종이 오더 DB에 반영되었습니다!`);
                    render();
                } else {
                    const nextMotors = {};
                    let count = 0;
                    for (let i = 1; i < aoa.length; i++) {
                        const r = aoa[i] || [];
                        const mkRaw = String(r[0] || '').trim().toLowerCase().replace(/[^a-z0-9_]/g, '_');
                        const name = String(r[1] || '').trim();
                        if (!name && !mkRaw) continue;
                        const mk = mkRaw || name.toLowerCase().replace(/[^a-z0-9]+/g, '_');
                        const prices = FAA_MOTOR_WIDTHS.map((_, idx) => {
                            const v = parsePriceCellValue(r[idx + 2]);
                            return isNaN(v) ? 0 : Math.max(0, Math.round(v));
                        });
                        nextMotors[mk] = { name: name || mk, prices };
                        count++;
                    }
                    if (!count) return alert(t('No valid FAA Motor rows found.', '유효한 FAA 모터 행이 없습니다.'));
                    db.motors = nextMotors;
                    if (window.ERPPriceDB?.saveAndSyncToSupabase) await window.ERPPriceDB.saveAndSyncToSupabase(db);
                    statusMessage = t(`Imported ${count} FAA Standard Motor brands & synced to Orders!`, `FAA 기본 모터 ${count}브랜드가 오더 DB에 반영되었습니다!`);
                    render();
                }
            } else if (kind === 'fabrics') {
                const db = (window.ERPPriceDB && window.ERPPriceDB.getDb()) || window.PRICE_CALC_DB;
                if (!db) return alert(t('Price DB not loaded.', '단가 DB가 로드되지 않았습니다.'));
                const nextStd = {};
                const nextOz = {};
                let stdCount = 0;
                let ozCount = 0;
                for (let i = 1; i < aoa.length; i++) {
                    const r = aoa[i] || [];
                    const grpRaw = String(r[0] || '').trim().toUpperCase();
                    const keyRaw = String(r[1] || '').trim();
                    const cat = String(r[2] || '').trim();
                    const name = String(r[3] || '').trim();
                    const rollW = parsePriceCellValue(r[4]);
                    const rate = parsePriceCellValue(r[5]);
                    if (!name) continue;
                    const safeKey = (keyRaw || sanitizeFileSlug(name).toLowerCase()).replace(/[^a-z0-9_]/gi, '_').toLowerCase();
                    if (!safeKey) continue;
                    const rateVal = isNaN(rate) ? 0 : Math.max(0, Number(rate));
                    if (grpRaw === 'OZTECH' || safeKey.startsWith('oz_')) {
                        const ozKey = safeKey.startsWith('oz_') ? safeKey : `oz_${safeKey}`;
                        nextOz[ozKey] = {
                            category: cat || 'Translucent',
                            name,
                            fabricWidth: (!isNaN(rollW) && rollW > 0) ? Math.round(rollW) : 3000,
                            rate: rateVal
                        };
                        ozCount++;
                    } else {
                        nextStd[safeKey] = {
                            category: cat || 'Acrylic',
                            name,
                            rate: rateVal
                        };
                        stdCount++;
                    }
                }
                if (stdCount === 0 && ozCount === 0) {
                    return alert(t('No valid fabric rows found. Columns: Group, Key, Category, Fabric_Name, Roll_Width_mm, Surcharge_Per_Sqm_AUD', '유효한 원단 행이 없습니다. (열 순서: Group, Key, Category, Fabric_Name, Roll_Width_mm, Surcharge_Per_Sqm_AUD)'));
                }
                if (stdCount > 0) db.fabrics = nextStd;
                if (ozCount > 0) db.oztechFabrics = nextOz;
                editingFabricKey = null;
                if (window.ERPPriceDB && typeof window.ERPPriceDB.saveAndSyncToSupabase === 'function') {
                    await window.ERPPriceDB.saveAndSyncToSupabase(db);
                }
                statusMessage = t(
                    `Imported ${stdCount} Standard + ${ozCount} OZTECH fabrics & synced to Order Pricing!`,
                    `일반 원단 ${stdCount}종 + OZTECH 원단 ${ozCount}종이 오더 단가 DB에 반영되었습니다!`
                );
                render();
            } else if (kind === 'parts') {
                const db = (window.ERPPriceDB && window.ERPPriceDB.getDb()) || window.PRICE_CALC_DB;
                if (!db) return alert(t('Price DB not loaded.', '단가 DB가 로드되지 않았습니다.'));
                const nextFaa = [];
                const nextGenius = [];
                for (let i = 1; i < aoa.length; i++) {
                    const r = aoa[i] || [];
                    const grp = String(r[0] || '').trim().toUpperCase();
                    const idRaw = String(r[1] || '').trim();
                    const name = String(r[2] || '').trim();
                    const unit = String(r[3] || '').trim();
                    const price = parsePriceCellValue(r[4]);
                    if (!name) continue;
                    const id = (idRaw || `${grp.toLowerCase() || 'part'}_${sanitizeFileSlug(name)}`).replace(/[^a-z0-9_]/gi, '_').toLowerCase();
                    const priceVal = isNaN(price) ? 0 : Math.max(0, Math.round(price));
                    if (grp === 'GENIUS' || id.startsWith('genius_')) {
                        nextGenius.push({ id, name, unit: unit || 'Set', price: priceVal });
                    } else {
                        const item = { id, name, price: priceVal };
                        if (unit && unit !== 'EA') item.unit = unit;
                        nextFaa.push(item);
                    }
                }
                if (nextFaa.length === 0 && nextGenius.length === 0) {
                    return alert(t('No valid Bracket / Extra rows found.', '유효한 브라켓/부자재 행이 없습니다.'));
                }
                if (nextFaa.length > 0) db.bracketsAndExtras = nextFaa;
                if (nextGenius.length > 0) db.geniusBrackets = nextGenius;
                editingBracketId = null;
                if (window.ERPPriceDB?.saveAndSyncToSupabase) await window.ERPPriceDB.saveAndSyncToSupabase(db);
                statusMessage = t(
                    `Imported ${nextFaa.length} FAA Brackets/Extras + ${nextGenius.length} Genius Brackets & synced to Orders!`,
                    `FAA 브라켓/부자재 ${nextFaa.length}종 + Genius 브라켓 ${nextGenius.length}종이 오더 DB에 반영되었습니다!`
                );
                render();
            }
        } catch (err) {
            alert(t('Failed to import sheet: ' + err.message, '시트 입력 오류: ' + err.message));
        }
    }

    // ------------------------------------------------------------
    // Settings Data Access
    // ------------------------------------------------------------
    function getSettings() {
        if (window.ERPState && typeof window.ERPState.getSettings === 'function') {
            return window.ERPState.getSettings();
        }
        const raw = localStorage.getItem('gsworld_erp_settings_v1');
        if (raw) {
            try { return JSON.parse(raw); } catch (e) {}
        }
        return {
            company: {
                name: 'GSWORLD PTY LTD',
                abn: '48 612 904 881',
                phone: '02 9648 5500',
                email: 'orders@gsworld.com.au',
                address: '15 Factory Rd, Silverwater NSW 2128, Australia',
                gst_rate: 0.10
            },
            products: [
                { code: 'FAA', name: 'Folding Arm Awning (FAA)', category: 'Motorized Awning', base_price: 1650, price_per_sqm: 195, min_width_mm: 2000, max_width_mm: 7000, min_drop_mm: 1500, max_drop_mm: 4000, default_fabric: 'Dickson Acrylic Canvas', default_motor: 'Somfy RTS 50Nm' },
                { code: 'WA', name: 'Window / Pivot Arm Awning (WA)', category: 'Window Awning', base_price: 780, price_per_sqm: 135, min_width_mm: 900, max_width_mm: 5000, min_drop_mm: 900, max_drop_mm: 3200, default_fabric: 'Outlook Mode 95% Mesh', default_motor: 'Alpha Tubular 25Nm' },
                { code: 'OZTECH', name: 'OZTECH Retractable Pergola System', category: 'Retractable Pergola', base_price: 4200, price_per_sqm: 310, min_width_mm: 2500, max_width_mm: 12000, min_drop_mm: 2500, max_drop_mm: 7000, default_fabric: 'Ferrari Precontraint 502 PVC', default_motor: 'Somfy IO 85Nm Heavy Duty' },
                { code: 'Genius', name: 'Genius Cassette Roller Blind', category: 'External Blind', base_price: 920, price_per_sqm: 150, min_width_mm: 1000, max_width_mm: 5500, min_drop_mm: 1000, max_drop_mm: 3600, default_fabric: 'Ferrari Soltis 86', default_motor: 'Somfy RTS 40Nm' },
                { code: 'TruScreen', name: 'TruScreen Zip Track Outdoor Blind', category: 'Zip Guided Blind', base_price: 1150, price_per_sqm: 175, min_width_mm: 1000, max_width_mm: 6000, min_drop_mm: 1000, max_drop_mm: 3800, default_fabric: 'ZipScreen Visiontex Plus 94%', default_motor: 'Alpha WS-35Nm Obstacle Detect' },
                { code: 'Louvre', name: 'Motorized Aluminium Bioclimatic Louvre', category: 'Opening Roof / Shutter', base_price: 3600, price_per_sqm: 340, min_width_mm: 1500, max_width_mm: 8000, min_drop_mm: 1500, max_drop_mm: 6000, default_fabric: '200mm Extruded Aluminium Blade', default_motor: 'Linak Linear Actuator 24V' }
            ],
            frameColors: [
                { code: 'MONUMENT', name: 'Dulux Monument Matt', surcharge: 0 },
                { code: 'BLACK', name: 'Dulux Satin Black', surcharge: 0 },
                { code: 'SURFMIST', name: 'Colorbond Surfmist', surcharge: 0 },
                { code: 'WOODLAND_GREY', name: 'Colorbond Woodland Grey', surcharge: 45 },
                { code: 'PEARL_WHITE', name: 'Dulux Pearl White Gloss', surcharge: 0 }
            ],
            motors: [
                { code: 'SOMFY_RTS_50', name: 'Somfy RTS 50Nm + Situo 1 Remote', brand: 'Somfy', price: 390, sku: 'MOT-SOM-50RTS' },
                { code: 'SOMFY_IO_85', name: 'Somfy IO 85Nm Heavy Duty + Wind Sensor', brand: 'Somfy', price: 620, sku: 'MOT-SOM-85IO' },
                { code: 'ALPHA_RTS_35', name: 'Alpha Tubular 35Nm RTS + 1ch Remote', brand: 'Alpha', price: 245, sku: 'MOT-ALP-35RTS' },
                { code: 'MANUAL_CRANK', name: 'Manual Heavy-Duty Gearbox + Crank Handle', brand: 'GSWORLD', price: 0, sku: 'HDW-MAN-GEAR' }
            ],
            fabrics: [
                { code: 'DICKSON_ACRYLIC', name: 'Dickson Orchestra Acrylic Canvas (France)', product_types: ['FAA', 'WA'], sku: 'FAB-DIC-ACR' },
                { code: 'FERRARI_502', name: 'Ferrari Precontraint 502 Waterproof PVC', product_types: ['OZTECH', 'FAA'], sku: 'FAB-FER-502' },
                { code: 'ZIPSCREEN_94', name: 'Visiontex Plus 94% UV Outdoor Mesh', product_types: ['TruScreen', 'Genius', 'WA'], sku: 'FAB-VIS-94M' },
                { code: 'OUTLOOK_MODE', name: 'Outlook Mode 95% Charcoal Mesh', product_types: ['TruScreen', 'Genius', 'WA'], sku: 'FAB-OUT-95M' }
            ],
            bomRecipes: {
                FAA: [{ sku: 'EXT-CAS-135', label: 'FAA Full Cassette Profile (m)', formula: 'width_m', multiplier: 1.05 }]
            }
        };
    }

    function saveSettings(newSettings, msgEn = 'Settings saved and applied across all modules.', msgKo = '설정이 저장되어 전 모듈에 즉시 반영되었습니다.') {
        localStorage.setItem('gsworld_erp_settings_v1', JSON.stringify(newSettings));
        if (window.ERPState && typeof window.ERPState.saveSettings === 'function') {
            window.ERPState.saveSettings(newSettings);
        } else {
            window.dispatchEvent(new CustomEvent('erp-data-changed', { detail: { source: 'settings' } }));
        }
        statusMessage = t(msgEn, msgKo);
        render();
    }

    // ------------------------------------------------------------
    // Main Render into #view-settings
    // ------------------------------------------------------------
    function render() {
        const container = document.getElementById('view-settings');
        if (!container) return;

        const settings = getSettings();
        const tabs = getTabs();

        container.innerHTML = `
            <div class="module-header" style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;gap:12px;flex-wrap:wrap;">
                <div>
                    <h2>${t('Admin Settings & Master Configuration', 'Admin Settings & Master Configuration (시스템 마스터 설정)')}</h2>
                </div>
            </div>

            <!-- Sub-Tabs -->
            <div class="sub-tabs" style="display:flex;gap:6px;margin-bottom:14px;flex-wrap:wrap;background:#fff;padding:6px;border-radius:8px;border:1px solid #cbd5e1;">
                ${tabs.map(tb => {
                    const isAct = activeSubTab === tb.key;
                    return `
                        <button type="button" class="sub-tab-btn ${isAct ? 'active' : ''}" data-set-tab="${tb.key}"
                            style="padding:7px 12px;border-radius:6px;border:none;font-size:12.5px;font-weight:700;cursor:pointer;background:${isAct ? '#2563eb' : 'transparent'};color:${isAct ? '#fff' : '#334155'};">
                            ${escapeHtml(tb.label)}
                        </button>
                    `;
                }).join('')}
            </div>

            ${statusMessage ? `
                <div style="background:#ecfdf5;border:1px solid #6ee7b7;color:#065f46;padding:9px 14px;border-radius:8px;margin-bottom:14px;font-size:13px;font-weight:700;display:flex;justify-content:space-between;align-items:center;">
                    <span>✅ ${escapeHtml(statusMessage)}</span>
                    <button type="button" class="btn-mini" id="setCloseBanner">${t('Dismiss', '닫기')}</button>
                </div>
            ` : ''}

            ${renderActiveTabContent(settings)}
        `;

        bindSettingsEvents(container, settings);
    }

    function renderActiveTabContent(settings) {
        if (activeSubTab === 'catalog') return renderCatalogTab();
        if (activeSubTab === 'products') return renderProductsTab(settings);
        if (activeSubTab === 'colors') return renderColorsTab(settings);
        if (activeSubTab === 'motors') return renderMotorsTab(settings);
        if (activeSubTab === 'fabrics') return renderFabricsTab(settings);
        if (activeSubTab === 'upgrades') return renderUpgradesTab();
        if (activeSubTab === 'parts') return renderPartsTab();
        if (activeSubTab === 'bom') return renderBomTab(settings);
        if (activeSubTab === 'wd_mapping') return renderWdMappingTab();
        if (activeSubTab === 'hr_location') return renderHrLocationTab();
        return renderCatalogTab();
    }

    // ------------------------------------------------------------
    // 10. HR Location (Factory GPS Geofence Settings — Moved from HR Timesheet)
    // ------------------------------------------------------------
    const HR_GEOFENCE_STORAGE_KEY = 'gsworld_erp_hr_geofence_v1';
    const HR_GEOFENCE_CLOUD_KEY = 'erp_hr_geofence_v1';
    const HR_DEFAULT_GEOFENCE_RADIUS_M = 1000;
    let hrGeoCloudSynced = false;
    let hrGeoCloudLoaded = false;

    function getSettingsSupabaseClient() {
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
        } catch (_) {}
        return null;
    }

    function loadHrGeofenceConfig() {
        const defaults = {
            enabled: true,
            name: 'GSWORLD Factory',
            address: '',
            lat: null,
            lng: null,
            radius_m: HR_DEFAULT_GEOFENCE_RADIUS_M,
            updated_at: ''
        };
        try {
            const raw = localStorage.getItem(HR_GEOFENCE_STORAGE_KEY);
            if (!raw) return defaults;
            const parsed = JSON.parse(raw);
            if (!parsed || typeof parsed !== 'object') return defaults;
            const lat = (parsed.lat !== null && parsed.lat !== '' && !isNaN(Number(parsed.lat))) ? Number(parsed.lat) : null;
            const lng = (parsed.lng !== null && parsed.lng !== '' && !isNaN(Number(parsed.lng))) ? Number(parsed.lng) : null;
            const rad = Math.max(50, Math.min(50000, parseInt(parsed.radius_m, 10) || HR_DEFAULT_GEOFENCE_RADIUS_M));
            return {
                ...defaults,
                ...parsed,
                enabled: parsed.enabled !== false,
                lat,
                lng,
                radius_m: rad
            };
        } catch (_) {
            return defaults;
        }
    }

    function parseHrGeoCoordinatesInput(rawText) {
        const s = String(rawText || '').trim();
        if (!s) return null;
        const m = s.match(/(-?\d{1,2}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)/);
        if (!m) return null;
        const lat = parseFloat(m[1]);
        const lng = parseFloat(m[2]);
        if (isNaN(lat) || isNaN(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
        return { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) };
    }

    async function saveHrGeofenceConfigAndSync(cfg) {
        const clean = {
            enabled: cfg.enabled !== false,
            name: String(cfg.name || 'GSWORLD Factory').trim() || 'GSWORLD Factory',
            address: String(cfg.address || '').trim(),
            lat: (cfg.lat !== null && cfg.lat !== '' && !isNaN(Number(cfg.lat))) ? Number(Number(cfg.lat).toFixed(6)) : null,
            lng: (cfg.lng !== null && cfg.lng !== '' && !isNaN(Number(cfg.lng))) ? Number(Number(cfg.lng).toFixed(6)) : null,
            radius_m: Math.max(50, Math.min(50000, parseInt(cfg.radius_m, 10) || HR_DEFAULT_GEOFENCE_RADIUS_M)),
            updated_at: new Date().toISOString()
        };
        try {
            localStorage.setItem(HR_GEOFENCE_STORAGE_KEY, JSON.stringify(clean));
        } catch (_) {}
        let cloudOk = false;
        const client = getSettingsSupabaseClient();
        if (client) {
            try {
                const { error } = await client
                    .from('erp_settings')
                    .upsert({
                        setting_key: HR_GEOFENCE_CLOUD_KEY,
                        setting_value: clean,
                        updated_at: clean.updated_at
                    }, { onConflict: 'setting_key' });
                if (!error) {
                    cloudOk = true;
                    hrGeoCloudSynced = true;
                }
            } catch (_) {}
        }
        window.dispatchEvent(new CustomEvent('erp-hr-geofence-changed', { detail: { config: clean } }));
        return { config: clean, cloudOk };
    }

    async function pullHrGeofenceFromCloud(forceRender = false) {
        const client = getSettingsSupabaseClient();
        if (!client) return false;
        try {
            const { data, error } = await client
                .from('erp_settings')
                .select('setting_value, updated_at')
                .eq('setting_key', HR_GEOFENCE_CLOUD_KEY)
                .maybeSingle();
            if (!error && data && data.setting_value && typeof data.setting_value === 'object') {
                localStorage.setItem(HR_GEOFENCE_STORAGE_KEY, JSON.stringify(data.setting_value));
                hrGeoCloudSynced = true;
                hrGeoCloudLoaded = true;
                if (forceRender && activeSubTab === 'hr_location') render();
                return true;
            }
        } catch (_) {}
        hrGeoCloudLoaded = true;
        return false;
    }

    function renderHrLocationTab() {
        if (!hrGeoCloudLoaded) {
            pullHrGeofenceFromCloud(true);
        }
        const cfg = loadHrGeofenceConfig();
        const isConfigured = cfg.lat !== null && cfg.lng !== null;
        const radiusLabel = cfg.radius_m >= 1000 ? `${(cfg.radius_m / 1000).toFixed(cfg.radius_m % 1000 === 0 ? 0 : 2)}km (${cfg.radius_m}m)` : `${cfg.radius_m}m`;
        const mapsLink = isConfigured ? `https://www.google.com/maps?q=${cfg.lat},${cfg.lng}` : '';
        const updatedStr = cfg.updated_at ? new Date(cfg.updated_at).toLocaleString('en-AU') : '';

        return `
            <div style="display:flex; flex-direction:column; gap:16px; max-width:920px;">
                <!-- Status Header Banner -->
                <div class="table-container" style="padding:16px 20px; background:${!cfg.enabled ? '#f8fafc' : (isConfigured ? '#ecfdf5' : '#fffbeb')}; border:1.5px solid ${!cfg.enabled ? '#cbd5e1' : (isConfigured ? '#6ee7b7' : '#fcd34d')}; border-radius:10px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px;">
                    <div>
                        <div style="font-size:15px; font-weight:800; color:#0f172a; display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                            <span>📍 ${t('HR Timesheet — Factory GPS Geofence Settings', 'HR 출/퇴근 위치 기반(GPS) 반경 설정')}</span>
                            <span class="badge" style="background:${!cfg.enabled ? '#e2e8f0' : (isConfigured ? '#dcfce7' : '#fef3c7')}; color:${!cfg.enabled ? '#475569' : (isConfigured ? '#15803d' : '#b45309')}; font-weight:800;">
                                ${!cfg.enabled
                                    ? t('Restriction OFF', '위치 제한 꺼짐')
                                    : (isConfigured ? t(`Active · ${radiusLabel}`, `적용 중 · 반경 ${radiusLabel}`) : t('Coordinates Not Set', '좌표 미설정'))}
                            </span>
                            ${hrGeoCloudSynced ? `<span class="badge" style="background:#dbeafe; color:#1d4ed8; font-weight:800;">☁️ Supabase Synced</span>` : ''}
                        </div>
                        <div style="font-size:12.5px; color:#475569; margin-top:4px;">
                            ${isConfigured
                                ? `${escapeHtml(cfg.name)} · Lat: <strong>${cfg.lat}</strong>, Lng: <strong>${cfg.lng}</strong>${updatedStr ? ` · Updated: ${escapeHtml(updatedStr)}` : ''}`
                                : t('Set your factory GPS center coordinates so staff can only Clock In within the allowed radius. Clock Out is always allowed anywhere (for field / site visits).', '공장 중심 GPS 좌표를 등록하면 지정된 반경 이내에서만 출근(Clock In)이 가능합니다. 외근·현장 퇴근(Clock Out)은 위치와 무관하게 허용됩니다.')}
                        </div>
                    </div>
                    <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
                        ${mapsLink ? `
                            <a href="${mapsLink}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary" style="text-decoration:none; font-weight:700; padding:7px 12px; font-size:12.5px;">
                                🗺️ ${t('View on Google Maps', '구글 지도에서 확인')}
                            </a>
                        ` : ''}
                        <button type="button" class="btn btn-secondary" id="setBtnSyncHrGeoCloud" style="font-weight:700; padding:7px 12px; font-size:12.5px;">
                            🔄 ${t('Sync Cloud', '클라우드 동기화')}
                        </button>
                    </div>
                </div>

                <!-- Main Geofence Configuration Form -->
                <div class="table-container" style="padding:20px 22px; background:#ffffff; border:1px solid #cbd5e1; border-radius:10px;">
                    <form id="setHrGeofenceForm" style="display:flex; flex-direction:column; gap:16px;">
                        <label style="display:flex; align-items:center; gap:10px; font-weight:800; font-size:14px; color:#0f172a; cursor:pointer; padding:12px 14px; border-radius:10px; background:#eff6ff; border:1.5px solid #bfdbfe;">
                            <input type="checkbox" id="setHrGeoEnabled" ${cfg.enabled ? 'checked' : ''} style="width:19px; height:19px; accent-color:#2563eb;">
                            <span>${t('Enforce Factory Radius for Clock In (Clock Out is always allowed off-site)', '출근(Clock In) 시 공장 반경 위치 제한 적용 (외근/현장 퇴근 Clock Out은 위치 무관 허용)')}</span>
                        </label>

                        <div style="display:grid; grid-template-columns: 1.5fr 1fr; gap:14px;">
                            <div>
                                <label for="setHrGeoName" style="display:block; font-size:12px; font-weight:700; color:#334155; margin-bottom:5px;">${t('Factory Name', '공장 명칭')}</label>
                                <input type="text" id="setHrGeoName" value="${escapeHtml(cfg.name)}" placeholder="GSWORLD Factory" style="width:100%; padding:9px 12px; border:1px solid #cbd5e1; border-radius:6px; font-size:13.5px; font-weight:700;">
                            </div>
                            <div>
                                <label for="setHrGeoRadius" style="display:block; font-size:12px; font-weight:700; color:#334155; margin-bottom:5px;">${t('Allowed Radius (meters)', '허용 반경 (미터)')}</label>
                                <input type="number" id="setHrGeoRadius" min="50" max="50000" step="50" value="${cfg.radius_m}" style="width:100%; padding:9px 12px; border:1px solid #cbd5e1; border-radius:6px; font-size:13.5px; font-weight:800; font-family:var(--font-mono);">
                                <div style="display:flex; gap:6px; margin-top:6px; flex-wrap:wrap;">
                                    ${[200, 500, 1000, 2000].map(r => `
                                        <button type="button" class="btn-mini set-hr-geo-radius-preset" data-radius="${r}" style="font-size:11px; font-weight:700; padding:3px 9px; background:${cfg.radius_m === r ? '#2563eb' : '#f1f5f9'}; color:${cfg.radius_m === r ? '#fff' : '#334155'}; border-color:${cfg.radius_m === r ? '#2563eb' : '#cbd5e1'};">
                                            ${r >= 1000 ? `${r / 1000}km` : `${r}m`}
                                        </button>
                                    `).join('')}
                                </div>
                            </div>
                        </div>

                        <div>
                            <label for="setHrGeoAddress" style="display:block; font-size:12px; font-weight:700; color:#334155; margin-bottom:5px;">${t('Factory Address (Reference Memo)', '공장 주소 (참고용 메모)')}</label>
                            <input type="text" id="setHrGeoAddress" value="${escapeHtml(cfg.address || '')}" placeholder="e.g. 15 Factory Rd, Silverwater NSW 2128" style="width:100%; padding:9px 12px; border:1px solid #cbd5e1; border-radius:6px; font-size:13px;">
                        </div>

                        <div style="padding:14px; border-radius:8px; background:#f8fafc; border:1px solid #cbd5e1; display:flex; flex-direction:column; gap:12px;">
                            <div style="font-size:12.5px; font-weight:800; color:#1e293b;">
                                📌 ${t('Factory Center Coordinates (Latitude & Longitude)', '공장 중심 GPS 좌표 설정 (위도 · 경도)')}
                            </div>
                            <div>
                                <label for="setHrGeoPasteCoords" style="display:block; font-size:11.5px; font-weight:700; color:#475569; margin-bottom:5px;">${t('Quick Paste: Google Maps URL or "Lat, Lng"', '구글 지도 URL 또는 "위도, 경도" 붙여넣기')}</label>
                                <div style="display:flex; gap:8px;">
                                    <input type="text" id="setHrGeoPasteCoords" placeholder="e.g. -33.833000, 151.045000 or https://maps.google.com/..." style="flex:1; padding:8px 12px; border:1px solid #cbd5e1; border-radius:6px; font-size:13px; background:#ffffff;">
                                    <button type="button" class="btn btn-secondary" id="setBtnParseHrGeoCoords" style="font-weight:700; white-space:nowrap;">${t('Apply', '적용')}</button>
                                </div>
                            </div>
                            <div style="display:grid; grid-template-columns: 1fr 1fr; gap:12px;">
                                <div>
                                    <label for="setHrGeoLat" style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:5px;">${t('Factory Latitude (위도)', '공장 위도 (Latitude)')}</label>
                                    <input type="number" id="setHrGeoLat" step="0.000001" value="${cfg.lat !== null ? cfg.lat : ''}" placeholder="-33.833000" style="width:100%; padding:9px 12px; border:1px solid #cbd5e1; border-radius:6px; font-size:13.5px; font-weight:800; font-family:var(--font-mono); background:#ffffff;">
                                </div>
                                <div>
                                    <label for="setHrGeoLng" style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:5px;">${t('Factory Longitude (경도)', '공장 경도 (Longitude)')}</label>
                                    <input type="number" id="setHrGeoLng" step="0.000001" value="${cfg.lng !== null ? cfg.lng : ''}" placeholder="151.045000" style="width:100%; padding:9px 12px; border:1px solid #cbd5e1; border-radius:6px; font-size:13.5px; font-weight:800; font-family:var(--font-mono); background:#ffffff;">
                                </div>
                            </div>
                            <div>
                                <button type="button" class="btn btn-secondary" id="setBtnHrGeoUseCurrent" style="width:100%; justify-content:center; font-weight:800; padding:10px 14px;">
                                    🎯 ${t('Set My Current GPS Location as Factory Center', '현재 내 GPS 위치를 공장 중심으로 자동 입력')}
                                </button>
                            </div>
                        </div>

                        <div style="font-size:12px; color:#64748b; line-height:1.5;">
                            ℹ️ ${t(
                                'Default radius is 1,000m (1km). Applies to Clock In only — Clock Out remains clickable anywhere for field/site visits (distance & Off-site badge are logged automatically when GPS is available). Browser GPS requires HTTPS or localhost.',
                                '기본 허용 반경은 1,000m(1km)이며 출근(Clock In) 시에만 제한됩니다. 외근·현장 퇴근(Clock Out)은 어느 위치에서나 가능하며 GPS가 확인되면 거리와 Off-site 표시가 자동 기록됩니다.'
                            )}
                        </div>

                        <div style="display:flex; justify-content:flex-end; gap:10px; padding-top:8px; border-top:1px solid #e2e8f0;">
                            <button type="submit" class="btn btn-primary" style="background:#1d4ed8; font-weight:800; padding:10px 22px; font-size:13.5px;">
                                💾 ${t('Save Factory Location & Sync Cloud', '공장 위치 저장 및 클라우드 동기화')}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        `;
    }

    // ------------------------------------------------------------
    // Shared Modals for 1. Product Catalog & 2. Product Pricing
    // ------------------------------------------------------------
    function renderCategoryCrudModalHtml(db) {
        if (!categoryModalState) return '';
        const isEdit = categoryModalState.mode === 'edit';
        const targetKey = categoryModalState.targetKey || '';
        const catList = getDynamicCategoryMetaList(db);
        const existing = isEdit ? catList.find(c => c.key === targetKey) : null;

        const initKey = isEdit ? targetKey : '';
        const initShort = existing ? (existing.short || existing.key) : '';
        const initLabel = existing ? (existing.label || existing.key) : '';
        const initBg = existing ? (existing.bg || '#dbeafe') : '#cffafe';
        const initFg = existing ? (existing.fg || '#1e40af') : '#155e75';
        const initDisc = existing ? (existing.discountCode || '') : '';

        return `
            <div class="modal-backdrop" id="setCategoryCrudModal" style="z-index:1650;">
                <div class="modal" style="max-width:540px; width:94vw;">
                    <div class="modal-header">
                        <h3>${isEdit
                            ? t(`✏️ Edit Major Category — ${targetKey}`, `✏️ 대분류 수정 — ${targetKey}`)
                            : t('➕ Add New Major Category (대분류 추가)', '➕ 신규 대분류 추가 (예: FAA, OZTECH, SHUTTER 등)')}
                        </h3>
                        <button type="button" class="btn-close" id="btnCloseCatCrudModal">&times;</button>
                    </div>
                    <form id="setCategoryCrudForm" class="modal-body" style="display:flex; flex-direction:column; gap:12px;">
                        <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px;">
                            <div class="form-group" style="margin:0;">
                                <label for="catCrudKey">${t('Major Category Code', '대분류 코드 (고유 키)')} <span class="req">*</span></label>
                                <input type="text" id="catCrudKey" required ${isEdit ? 'readonly style="font-family:var(--font-mono); font-weight:800; opacity:0.75;"' : 'style="font-family:var(--font-mono); font-weight:800; text-transform:uppercase;"'} value="${escapeHtml(initKey)}" placeholder="${t('e.g. SHUTTER, PERGOLA, CANOPY', '예: SHUTTER, PERGOLA, CANOPY')}">
                            </div>
                            <div class="form-group" style="margin:0;">
                                <label for="catCrudShort">${t('Short Button Label (New Order)', '버튼 표시명 (New Order)')} <span class="req">*</span></label>
                                <input type="text" id="catCrudShort" required value="${escapeHtml(initShort)}" placeholder="${t('e.g. SHUTTER', '예: SHUTTER')}" style="font-weight:700;">
                            </div>
                        </div>

                        <div class="form-group" style="margin:0;">
                            <label for="catCrudLabel">${t('Full Display Name', '전체 표시명 (Settings / 드롭다운)')} <span class="req">*</span></label>
                            <input type="text" id="catCrudLabel" required value="${escapeHtml(initLabel)}" placeholder="${t('e.g. SHUTTER (Aluminium Plantation Shutter)', '예: SHUTTER (알루미늄 셔터 시스템)')}" style="font-weight:700;">
                        </div>

                        <div class="form-group" style="margin:0;">
                            <label>${t('Category Badge Colour', '대분류 배지 색상')}</label>
                            <input type="hidden" id="catCrudBg" value="${escapeHtml(initBg)}">
                            <input type="hidden" id="catCrudFg" value="${escapeHtml(initFg)}">
                            <div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:4px;">
                                ${CATEGORY_COLOR_PRESETS.map(p => {
                                    const isSel = p.bg.toLowerCase() === initBg.toLowerCase();
                                    return `
                                        <button type="button" class="cat-color-swatch-btn" data-bg="${p.bg}" data-fg="${p.fg}" style="padding:5px 12px; border-radius:999px; font-size:11.5px; font-weight:800; cursor:pointer; background:${p.bg}; color:${p.fg}; border:2px solid ${isSel ? '#0f172a' : 'transparent'}; box-shadow:${isSel ? '0 0 0 2px rgba(37,99,235,0.28)' : 'none'};">
                                            ${isSel ? '✓ ' : ''}${p.name}
                                        </button>
                                    `;
                                }).join('')}
                            </div>
                        </div>

                        <div class="form-group" style="margin:0;">
                            <label for="catCrudDiscountCode">${t('Customer Discount Group (Optional)', '거래처 할인율 연동 그룹 (선택)')}</label>
                            <select id="catCrudDiscountCode">
                                <option value="" ${!initDisc ? 'selected' : ''}>${t('Use Own Category Code', '자체 대분류 코드 사용')}</option>
                                ${['FAA', 'WA', 'OZTECH', 'Genius', 'TruScreen', 'Louvre'].map(dc => `<option value="${dc}" ${initDisc === dc ? 'selected' : ''}>${dc}</option>`).join('')}
                            </select>
                        </div>

                        <div class="modal-footer" style="margin-top:4px;">
                            <button type="button" class="btn btn-secondary" id="btnCancelCatCrudModal">${t('Cancel', '취소')}</button>
                            <button type="submit" class="btn btn-primary" style="font-weight:800;">
                                💾 ${isEdit ? t('Save Category & Sync DB', '대분류 수정 및 DB 저장') : t('Create Major Category & Sync DB', '신규 대분류 생성 및 DB 저장')}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        `;
    }

    function renderProductCrudModalHtml(db) {
        if (!productModalState) return '';
        const allDbProducts = (db && db.products) || {};
        const catMetaList = getDynamicCategoryMetaList(db);
        const allProductEntries = Object.entries(allDbProducts).filter(([, p]) => p && typeof p === 'object');

        const mode = productModalState.mode || 'create';
        const isEdit = mode === 'edit';
        const isCopy = mode === 'copy';
        const sourceKey = isEdit ? productModalState.targetKey : productModalState.cloneFromKey;
        const sourceProd = (sourceKey && allDbProducts[sourceKey]) ? allDbProducts[sourceKey] : null;

        const initCat = productModalState.draftCategory || (sourceProd?.category) || selectedMatrixCategory || (catMetaList[0]?.key || 'FAA');
        const defTiers = getDefaultTiersForCategory(initCat);
        const initName = isEdit
            ? (sourceProd?.name || sourceKey || '')
            : (isCopy && sourceProd ? `${sourceProd.name} (Copy)` : '');
        const initKey = isEdit
            ? (sourceKey || '')
            : (isCopy && sourceKey ? `${sourceKey}_copy` : '');
        const initGroup = sourceProd?.group || sourceProd?.series || (initCat === 'DROP A' ? 'GENIUS' : (initCat === 'OZTECH' ? 'TERA' : (initCat === 'FAA' ? 'Custom Series' : '')));
        const initSubModel = sourceProd?.subModel || sourceProd?.subType || (initCat === 'OZTECH' ? 'STANDARD' : '');

        let initWidthsArr = (sourceProd && Array.isArray(sourceProd.widths) && sourceProd.widths.length)
            ? sourceProd.widths
            : defTiers.widths;
        if (initCat === 'OZTECH' && sourceProd && sourceProd.moduleConfig?.single?.widths?.length) {
            initWidthsArr = sourceProd.moduleConfig.single.widths;
        }
        const initProjsArr = (sourceProd && Array.isArray(sourceProd.projections) && sourceProd.projections.length)
            ? sourceProd.projections
            : defTiers.projections;

        const hasKit = isEdit || isCopy ? Boolean(sourceProd?.kitPrices) : (initCat === 'FAA');
        const hasSpring = isEdit || isCopy ? Boolean(sourceProd?.springPrices) : false;
        const hasMotorised = isEdit || isCopy ? Boolean(sourceProd?.motorisedPrices) : false;
        const hasModSingle = isEdit || isCopy ? Boolean(sourceProd?.modulePrices?.single) : (initCat === 'OZTECH');
        const hasModDouble = isEdit || isCopy ? Boolean(sourceProd?.modulePrices?.double) : (initCat === 'OZTECH');
        const hasModTriple = isEdit || isCopy ? Boolean(sourceProd?.modulePrices?.triple) : false;

        const templateOptions = allProductEntries
            .filter(([, p]) => p.category === initCat)
            .map(([k, p]) => `<option value="${escapeHtml(k)}" ${sourceKey === k ? 'selected' : ''}>${escapeHtml(p.name || k)} (${escapeHtml(k)})</option>`)
            .join('');

        const existingGroups = Array.from(new Set(
            allProductEntries
                .filter(([, p]) => p.category === initCat)
                .map(([, p]) => p.group || p.series || '')
                .filter(Boolean)
        ));

        const modalTitle = isEdit
            ? t(`✏️ Edit Sub-Category / Model — ${sourceProd?.name || sourceKey}`, `✏️ 중분류 제품 수정 — ${sourceProd?.name || sourceKey}`)
            : (isCopy
                ? t(`📋 Duplicate Model from ${sourceProd?.name || sourceKey}`, `📋 중분류 제품 복제 (${sourceProd?.name || sourceKey} 기반)`)
                : t('➕ Add New Sub-Category / Model (중분류 추가)', '➕ 신규 중분류 제품 추가 (예: TITAN TRENDY, TERA, GRAND LOUVRE 등)'));

        return `
            <div class="modal-backdrop" id="setProductCrudModal" style="z-index:1600;">
                <div class="modal" style="max-width:680px; width:95vw; max-height:90vh; overflow-y:auto;">
                    <div class="modal-header">
                        <h3>${modalTitle}</h3>
                        <button type="button" class="btn-close" id="btnCloseProdCrudModal">&times;</button>
                    </div>
                    <form id="setProductCrudForm" class="modal-body" style="display:flex; flex-direction:column; gap:12px;">
                        <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px;">
                            <div class="form-group" style="margin:0;">
                                <label for="prodCrudCategory">${t('Major Category (대분류)', '대분류 선택')} <span class="req">*</span></label>
                                <select id="prodCrudCategory" style="font-weight:700;">
                                    ${catMetaList.map(cm => `<option value="${escapeHtml(cm.key)}" ${initCat === cm.key ? 'selected' : ''}>${escapeHtml(cm.label)}</option>`).join('')}
                                </select>
                            </div>
                            ${!isEdit ? `
                            <div class="form-group" style="margin:0;">
                                <label for="prodCrudTemplate">${t('Copy Specs & Prices From Template', '기준 템플릿 복사 (선택)')}</label>
                                <select id="prodCrudTemplate">
                                    <option value="">${t('— Blank Price Matrix (Start from $0) —', '— 빈 가격표로 시작 ($0) —')}</option>
                                    ${templateOptions}
                                </select>
                            </div>
                            ` : `
                            <div class="form-group" style="margin:0;">
                                <label>${t('Product Key (System ID)', '제품 고유 키 (System ID)')}</label>
                                <input type="text" id="prodCrudKey" value="${escapeHtml(initKey)}" readonly style="font-family:var(--font-mono); font-weight:700; opacity:0.75;">
                            </div>
                            `}
                        </div>

                        <div style="display:grid; grid-template-columns:1.3fr 1fr; gap:12px;">
                            <div class="form-group" style="margin:0;">
                                <label for="prodCrudName">${t('Sub-Category / Model Name', '중분류 / 제품 표시명 (오더 표시)')} <span class="req">*</span></label>
                                <input type="text" id="prodCrudName" required value="${escapeHtml(initName)}" placeholder="${t('e.g. TITAN - PRO, TERA - STANDARD, GRAND LOUVRE', '예: TITAN - PRO, TERA - STANDARD, GRAND LOUVRE')}" style="font-weight:700;">
                            </div>
                            ${!isEdit ? `
                            <div class="form-group" style="margin:0;">
                                <label for="prodCrudKey">${t('Product Key (Auto / Unique ID)', '제품 고유 키 (자동 생성)')} <span class="req">*</span></label>
                                <input type="text" id="prodCrudKey" required value="${escapeHtml(initKey)}" placeholder="e.g. titan_pro" style="font-family:var(--font-mono); font-weight:700;">
                            </div>
                            ` : `
                            <div class="form-group" style="margin:0;">
                                <label for="prodCrudGroup">${t('Series / Group', '시리즈 / 그룹명')}</label>
                                <input type="text" id="prodCrudGroup" list="prodCrudGroupList" value="${escapeHtml(initGroup)}" placeholder="${t('e.g. TITAN Series, GENIUS, TERA', '예: TITAN Series, GENIUS, TERA')}">
                            </div>
                            `}
                        </div>

                        <datalist id="prodCrudGroupList">
                            ${existingGroups.map(g => `<option value="${escapeHtml(g)}">`).join('')}
                        </datalist>

                        <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px;">
                            ${!isEdit ? `
                            <div class="form-group" style="margin:0;">
                                <label for="prodCrudGroup">${t('Series / Group', '시리즈 / 그룹명')}</label>
                                <input type="text" id="prodCrudGroup" list="prodCrudGroupList" value="${escapeHtml(initGroup)}" placeholder="${t('e.g. TITAN Series, GENIUS, TERA', '예: TITAN Series, GENIUS, TERA')}">
                            </div>
                            ` : ''}
                            <div class="form-group" style="margin:0; ${isEdit ? 'grid-column:1 / -1;' : ''}">
                                <label for="prodCrudSubModel">${t('Sub-Type / Variant Label (for OZTECH / DROP A)', '세부 타입명 (OZTECH / DROP A 버튼명)')}</label>
                                <input type="text" id="prodCrudSubModel" value="${escapeHtml(initSubModel)}" placeholder="${t('e.g. STANDARD, FREESTANDING, ZIP, PIVOT', '예: STANDARD, FREESTANDING, ZIP, PIVOT')}">
                            </div>
                        </div>

                        <div style="background:#f8fafc; border:1px solid #cbd5e1; border-radius:8px; padding:12px; display:flex; flex-direction:column; gap:10px;">
                            <div style="font-size:12px; font-weight:800; color:#1e3a8a;">
                                📐 ${t('Price Matrix Dimension Tiers (mm, comma-separated)', '가격표 치수 구간 설정 (mm 단위, 쉼표 구분)')}
                            </div>
                            <div class="form-group" style="margin:0;">
                                <label for="prodCrudWidths">${t('Width Tiers (mm)', '너비 구간 — Width (mm)')} <span class="req">*</span></label>
                                <input type="text" id="prodCrudWidths" required value="${escapeHtml(initWidthsArr.join(', '))}" style="font-family:var(--font-mono); font-size:12px;">
                                <small style="font-size:11px; color:#64748b;">
                                    ${initCat === 'OZTECH'
                                        ? t('For OZTECH, standard Single/Double/Triple module widths are preserved from template or oztechModules defaults.', 'OZTECH 모델은 기본 모듈별 너비(Single/Double/Triple)가 자동 적용됩니다.')
                                        : t('Adding a number adds a new column in the price table; removing a number removes that column (existing prices stay intact).', '숫자를 추가하면 가격표 열이 늘어나고, 제거하면 해당 열이 삭제됩니다. (기존 입력 단가는 유지)')}
                                </small>
                            </div>
                            <div class="form-group" style="margin:0;">
                                <label for="prodCrudProjs">${t('Projection / Drop Tiers (mm)', '돌출 / 드롭 구간 — Projection / Drop (mm)')} <span class="req">*</span></label>
                                <input type="text" id="prodCrudProjs" required value="${escapeHtml(initProjsArr.join(', '))}" style="font-family:var(--font-mono); font-size:12px;">
                            </div>
                        </div>

                        <div style="background:#f8fafc; border:1px solid #cbd5e1; border-radius:8px; padding:12px;">
                            <div style="font-size:12px; font-weight:800; color:#1e3a8a; margin-bottom:8px;">
                                💲 ${t('Enabled Price Tables for This Product', '이 제품에 사용할 가격표 구성')}
                            </div>
                            <div style="display:flex; flex-wrap:wrap; gap:14px; font-size:12.5px; font-weight:700;">
                                ${initCat === 'OZTECH' ? `
                                    <label style="display:inline-flex; align-items:center; gap:6px; cursor:pointer;"><input type="checkbox" id="prodCrudModSingle" ${hasModSingle ? 'checked' : ''}> Single Module (1-Bay)</label>
                                    <label style="display:inline-flex; align-items:center; gap:6px; cursor:pointer;"><input type="checkbox" id="prodCrudModDouble" ${hasModDouble ? 'checked' : ''}> Double Module (2-Bay)</label>
                                    <label style="display:inline-flex; align-items:center; gap:6px; cursor:pointer;"><input type="checkbox" id="prodCrudModTriple" ${hasModTriple ? 'checked' : ''}> Triple Module (3-Bay)</label>
                                ` : initCat === 'FAA' ? `
                                    <label style="display:inline-flex; align-items:center; gap:6px; cursor:pointer;"><input type="checkbox" checked disabled> Standard / Complete Prices</label>
                                    <label style="display:inline-flex; align-items:center; gap:6px; cursor:pointer;"><input type="checkbox" id="prodCrudHasKit" ${hasKit ? 'checked' : ''}> KIT Only Prices</label>
                                ` : `
                                    <label style="display:inline-flex; align-items:center; gap:6px; cursor:pointer;"><input type="checkbox" checked disabled> Standard / Manual Prices</label>
                                    <label style="display:inline-flex; align-items:center; gap:6px; cursor:pointer;"><input type="checkbox" id="prodCrudHasSpring" ${hasSpring ? 'checked' : ''}> Spring Operation Prices</label>
                                    <label style="display:inline-flex; align-items:center; gap:6px; cursor:pointer;"><input type="checkbox" id="prodCrudHasMotorised" ${hasMotorised ? 'checked' : ''}> Motorised Operation Prices</label>
                                `}
                            </div>
                        </div>

                        <div class="modal-footer" style="margin-top:4px;">
                            <button type="button" class="btn btn-secondary" id="btnCancelProdCrudModal">${t('Cancel', '취소')}</button>
                            <button type="submit" class="btn btn-primary" style="font-weight:800;">
                                💾 ${isEdit ? t('Save Changes & Sync DB', '수정 저장 및 DB 동기화') : t('Create Product & Sync DB', '신규 중분류 등록 및 DB 동기화')}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        `;
    }

    // ------------------------------------------------------------
    // 1. Independent Product Catalog Tab (Major Categories + Sub-Categories / Models CRUD)
    // ------------------------------------------------------------
    function renderCatalogTab() {
        const db = window.PRICE_CALC_DB || { products: {}, categories: {} };
        const allDbProducts = db.products || {};
        const catMetaList = getDynamicCategoryMetaList(db);
        const allProductEntries = Object.entries(allDbProducts).filter(([, p]) => p && typeof p === 'object');

        const catCounts = { ALL: allProductEntries.length };
        catMetaList.forEach(cm => {
            catCounts[cm.key] = allProductEntries.filter(([, p]) => p.category === cm.key).length;
        });

        if (productCatalogFilterCat !== 'ALL' && !catMetaList.some(c => c.key === productCatalogFilterCat)) {
            productCatalogFilterCat = 'ALL';
        }

        const searchLow = productCatalogSearch.trim().toLowerCase();
        const filteredCatalogProducts = allProductEntries.filter(([k, p]) => {
            if (productCatalogFilterCat !== 'ALL' && p.category !== productCatalogFilterCat) return false;
            if (searchLow) {
                const hay = [k, p.name, p.category, p.series, p.group, p.subModel, p.subType].filter(Boolean).join(' ').toLowerCase();
                if (!hay.includes(searchLow)) return false;
            }
            return true;
        });

        const cloudSynced = Boolean(window.ERPPriceDB && window.ERPPriceDB.isCloudSynced);
        const lastSyncStr = (window.ERPPriceDB && window.ERPPriceDB.lastSyncedAt)
            ? new Date(window.ERPPriceDB.lastSyncedAt).toLocaleString('en-AU')
            : '';

        return `
            <div style="display:flex; flex-direction:column; gap:18px;">
                <!-- Section A: Major Categories (대분류) Management -->
                <div class="table-container" style="padding:16px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:12px; padding-bottom:10px; border-bottom:1px solid #e2e8f0;">
                        <div>
                            <div class="panel-header" style="margin-bottom:2px; border-bottom:none;">
                                ${t(`1. MAJOR CATEGORIES (${catMetaList.length}) — e.g. FAA, DROP AWNING, WINDOW AWNINGS, OZTECH, LOUVRE`, `1. 대분류 관리 (${catMetaList.length}개) — FAA, OZTECH, LOUVRE 등`)}
                            </div>
                            <small style="color:#64748b;">
                                ${t('Major Categories appear as STEP 1. SYSTEM buttons in New Order. Click any card to filter its Sub-Categories below.', '대분류는 New Order의 [STEP 1. SYSTEM] 버튼으로 표시됩니다. 카드를 클릭하면 아래에서 해당 대분류의 중분류 목록만 필터링됩니다.')}
                            </small>
                        </div>
                        <button type="button" class="btn btn-primary" id="setBtnOpenAddCategoryModal" style="background:#2563eb; border-color:#1d4ed8; font-weight:800; padding:8px 14px;">
                            + ${t('Add Major Category', '대분류 추가')}
                        </button>
                    </div>

                    <div style="display:grid; grid-template-columns:repeat(auto-fill, minmax(235px, 1fr)); gap:10px;">
                        ${catMetaList.map(cm => {
                            const cnt = catCounts[cm.key] || 0;
                            const isFiltered = productCatalogFilterCat === cm.key;
                            return `
                                <div class="set-major-cat-card" data-cat-card="${escapeHtml(cm.key)}" style="border:1.5px solid ${isFiltered ? '#2563eb' : '#cbd5e1'}; background:${isFiltered ? '#eff6ff' : '#ffffff'}; border-radius:10px; padding:12px 13px; display:flex; flex-direction:column; gap:8px; cursor:pointer; box-shadow:${isFiltered ? '0 0 0 3px rgba(37,99,235,0.14)' : '0 1px 2px rgba(15,23,42,0.04)'}; transition:border-color 0.14s ease;">
                                    <div style="display:flex; align-items:center; justify-content:space-between; gap:6px;">
                                        <span class="badge" style="background:${cm.bg}; color:${cm.fg}; font-weight:800; font-size:11.5px; padding:3px 9px;">${escapeHtml(cm.short || cm.key)}</span>
                                        <span style="font-family:var(--font-mono); font-size:11px; font-weight:800; color:#475569; background:#f1f5f9; padding:2px 8px; border-radius:999px;">${cnt} ${t('models', '모델')}</span>
                                    </div>
                                    <div style="min-width:0;">
                                        <div style="font-size:13px; font-weight:800; color:#0f172a; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" title="${escapeHtml(cm.label)}">${escapeHtml(cm.label)}</div>
                                        <div style="font-family:var(--font-mono); font-size:10.5px; color:#64748b; margin-top:2px;">Code: ${escapeHtml(cm.key)}</div>
                                    </div>
                                    <div style="display:flex; align-items:center; justify-content:space-between; gap:5px; padding-top:6px; border-top:1px solid #e2e8f0;">
                                        <button type="button" class="btn-mini set-cat-add-sub-btn" data-cat-key="${escapeHtml(cm.key)}" style="background:#ecfdf5; color:#047857; border-color:#86efac; font-weight:800; font-size:11px; padding:4px 8px;">
                                            + ${t('Add Model', '중분류 추가')}
                                        </button>
                                        <div style="display:inline-flex; gap:4px;">
                                            <button type="button" class="btn-mini set-cat-edit-btn" data-cat-key="${escapeHtml(cm.key)}" title="${t('Edit Major Category', '대분류 수정')}" style="font-size:11px; padding:4px 7px; font-weight:700;">✏️</button>
                                            <button type="button" class="btn-mini set-cat-delete-btn" data-cat-key="${escapeHtml(cm.key)}" title="${t('Delete Major Category', '대분류 삭제')}" style="font-size:11px; padding:4px 7px; color:#dc2626; border-color:#fecaca; background:#fef2f2; font-weight:700;">🗑️</button>
                                        </div>
                                    </div>
                                </div>
                            `;
                        }).join('')}
                    </div>
                </div>

                <!-- Section B: Sub-Categories / Product Models (중분류) Management -->
                <div class="table-container" style="padding:16px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:12px; padding-bottom:10px; border-bottom:1px solid #e2e8f0;">
                        <div>
                            <div class="panel-header" style="margin-bottom:2px; border-bottom:none;">
                                ${t(`2. SUB-CATEGORIES / PRODUCT MODELS (${allProductEntries.length}) — e.g. FAA - TITAN TRENDY, OZTECH - TERA, LOUVRE - GRAND LOUVRE`, `2. 중분류 제품 목록 관리 (${allProductEntries.length}개) — FAA - TITAN TRENDY, OZTECH - TERA 등`)}
                            </div>
                            <small style="color:#64748b;">
                                ${t('Click any product row to edit its info & dimension tiers, click a Price Table pill to view/edit prices, toggle the switch to show/hide in New Order, or delete.', '제품 행을 클릭하면 수정 모달이 열리며, 가격표 버튼을 눌러 단가를 확인·수정하거나 토글 스위치로 New Order 표시 여부를 숨김/보이기 전환할 수 있습니다.')}
                            </small>
                        </div>
                        <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                            <input type="text" id="setProdCatalogSearchInput" value="${escapeHtml(productCatalogSearch)}" placeholder="${t('Search model name, key, series...', '중분류명, 키, 시리즈 검색...')}" style="padding:6px 11px; border:1px solid #cbd5e1; border-radius:6px; font-size:12.5px; min-width:210px;">
                            <button type="button" class="btn btn-primary" id="setBtnOpenAddProductModal" style="background:#2563eb; border-color:#1d4ed8; font-weight:800; padding:8px 14px;">
                                + ${t('Add Sub-Category / Model', '중분류 제품 추가')}
                            </button>
                        </div>
                    </div>

                    <!-- Dynamic Major Category Filter Pills -->
                    <div style="display:flex; gap:6px; flex-wrap:wrap; margin-bottom:12px;">
                        <button type="button" class="btn-mini set-prod-cat-pill" data-cat-filter="ALL" style="font-weight:800; padding:5px 11px; ${productCatalogFilterCat === 'ALL' ? 'background:#0f172a; color:#ffffff; border-color:#0f172a;' : 'background:#f8fafc; color:#334155; border-color:#cbd5e1;'}">
                            ALL (${catCounts.ALL})
                        </button>
                        ${catMetaList.map(cm => {
                            const isAct = productCatalogFilterCat === cm.key;
                            return `
                                <button type="button" class="btn-mini set-prod-cat-pill" data-cat-filter="${escapeHtml(cm.key)}" style="font-weight:800; padding:5px 11px; ${isAct ? 'background:#2563eb; color:#ffffff; border-color:#1d4ed8;' : `background:${cm.bg}; color:${cm.fg}; border-color:transparent;`}">
                                    ${escapeHtml(cm.short || cm.key)} (${catCounts[cm.key] || 0})
                                </button>
                            `;
                        }).join('')}
                    </div>

                    <!-- Scrollable Sub-Categories / Product Models Table -->
                    <div style="max-height:520px; overflow-y:auto; border:1px solid #e2e8f0; border-radius:8px;">
                        <table class="erp-table" style="font-size:12.5px; margin:0;">
                            <thead style="position:sticky; top:0; z-index:2; background:#f8fafc;">
                                <tr>
                                    <th style="width:140px;">${t('Major Category', '대분류')}</th>
                                    <th>${t('Sub-Category / Model Name & Key', '중분류 제품명 / 고유 키')}</th>
                                    <th style="width:175px;">${t('Series / Group', '시리즈 / 타입')}</th>
                                    <th style="width:220px;">${t('Dimensions (Width × Proj)', '치수 구간 (W × P)')}</th>
                                    <th style="width:190px;">${t('Price Tables (Click to View)', '가격표 확인 (클릭)')}</th>
                                    <th class="text-right" style="width:140px;">${t('Show / Delete', '표시 / 삭제')}</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${filteredCatalogProducts.length > 0 ? filteredCatalogProducts.map(([k, p]) => {
                                    const cm = catMetaList.find(x => x.key === p.category) || { short: p.category || '-', bg: '#f1f5f9', fg: '#334155' };
                                    const isHidden = Boolean(p.hidden);
                                    const priceBtns = [];
                                    if (p.prices) priceBtns.push({ type: 'prices', label: 'Std' });
                                    if (p.kitPrices) priceBtns.push({ type: 'kitPrices', label: 'KIT' });
                                    if (p.springPrices) priceBtns.push({ type: 'springPrices', label: 'Spring' });
                                    if (p.motorisedPrices) priceBtns.push({ type: 'motorisedPrices', label: 'Motor' });
                                    if (p.modulePrices) {
                                        const modOrder = ['single', 'double', 'triple'];
                                        const modKeys = [
                                            ...modOrder.filter(m => p.modulePrices[m]),
                                            ...Object.keys(p.modulePrices).filter(m => !modOrder.includes(m))
                                        ];
                                        modKeys.forEach(m => {
                                            const shortM = m === 'single' ? '1B' : (m === 'double' ? '2B' : (m === 'triple' ? '3B' : m));
                                            priceBtns.push({ type: `module_${m}`, label: shortM });
                                        });
                                    }
                                    if (priceBtns.length === 0) priceBtns.push({ type: 'prices', label: 'Prices' });
                                    const grpDisplay = [p.group || p.series || '', p.subModel || p.subType || ''].filter(Boolean).join(' · ') || '-';
                                    return `
                                        <tr class="set-prod-catalog-row" data-prod-key="${escapeHtml(k)}" title="${t('Click row to edit this product', '클릭하여 이 제품 정보 수정')}" style="cursor:pointer; ${isHidden ? 'opacity:0.54; background:rgba(148,163,184,0.08);' : ''}">
                                            <td>
                                                <span class="badge" style="background:${cm.bg}; color:${cm.fg}; font-weight:800; font-size:10.5px; white-space:nowrap;">${escapeHtml(cm.short || cm.key)}</span>
                                            </td>
                                            <td>
                                                <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                                                    <strong style="color:#0f172a; font-size:13px;">${escapeHtml(p.name || k)}</strong>
                                                    ${isHidden ? `<span class="badge" style="background:#f1f5f9; color:#64748b; border:1px solid #cbd5e1; font-size:9.5px; padding:1px 6px;">${t('Hidden', '숨김')}</span>` : ''}
                                                </div>
                                                <div style="font-family:var(--font-mono); font-size:11px; color:#64748b;">${escapeHtml(k)}</div>
                                            </td>
                                            <td style="font-size:12px; color:#334155; font-weight:600;">${escapeHtml(grpDisplay)}</td>
                                            <td style="font-family:var(--font-mono); font-size:11.5px; color:#334155;">${escapeHtml(getProductSizeRangeSummary(p))}</td>
                                            <td>
                                                <div style="display:flex; gap:5px; flex-wrap:wrap; align-items:center;">
                                                    ${priceBtns.map(pb => `
                                                        <button type="button" class="btn-mini set-prod-select-matrix-btn" data-prod-key="${escapeHtml(k)}" data-prod-cat="${escapeHtml(p.category || 'FAA')}" data-price-type="${escapeHtml(pb.type)}" title="${t(`View / edit ${pb.label} price table`, `${pb.label} 가격표 확인 및 수정`)}" style="background:#eff6ff; color:#1d4ed8; border-color:#93c5fd; font-weight:800; font-size:11px; padding:3px 8px; white-space:nowrap;">
                                                            💲 ${escapeHtml(pb.label)}
                                                        </button>
                                                    `).join('')}
                                                </div>
                                            </td>
                                            <td class="text-right" style="white-space:nowrap;">
                                                <div style="display:inline-flex; gap:10px; align-items:center; justify-content:flex-end;">
                                                    <label class="toggle-switch set-prod-vis-wrap" title="${isHidden ? t('Hidden in New Order — Click to Show', '숨김 상태 (New Order 미표시) — 클릭하여 보이기') : t('Visible in New Order — Click to Hide', '표시 중 (New Order 노출) — 클릭하여 숨기기')}" style="margin:0;">
                                                        <input type="checkbox" class="set-prod-visibility-toggle" data-prod-key="${escapeHtml(k)}" ${!isHidden ? 'checked' : ''}>
                                                        <span class="toggle-slider"></span>
                                                    </label>
                                                    <button type="button" class="btn-mini set-prod-delete-btn" data-prod-key="${escapeHtml(k)}" title="${t('Delete this product', '제품 삭제')}" style="color:#dc2626; border-color:#fecaca; background:#fef2f2; font-weight:700;">
                                                        🗑️
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    `;
                                }).join('') : `
                                    <tr><td colspan="6" class="text-center" style="padding:24px; color:#64748b;">${t('No sub-categories/models match the current filter. Click [+ New Sub-Category / Model] to add one.', '조건에 맞는 중분류 제품이 없습니다. [+ 신규 중분류 추가] 버튼으로 추가하세요.')}</td></tr>
                                `}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
            ${renderCategoryCrudModalHtml(db)}
            ${renderProductCrudModalHtml(db)}
        `;
    }

    // ------------------------------------------------------------
    // 2. Product Pricing & Matrix Editor + Brackets + Excel Export/Import + Supabase Sync
    // ------------------------------------------------------------
    function renderProductsTab(settings) {
        const db = window.PRICE_CALC_DB || { products: {}, bracketsAndExtras: [], geniusBrackets: [] };
        const allDbProducts = db.products || {};

        const categoryList = getDynamicCategoryMetaList(db);
        if (categoryList.length > 0 && !categoryList.some(c => c.key === selectedMatrixCategory)) {
            selectedMatrixCategory = categoryList[0].key;
        }

        const modelsInCategory = Object.entries(allDbProducts)
            .filter(([_, p]) => p && p.category === selectedMatrixCategory)
            .map(([k, p]) => ({ key: k, name: p.name || k }));

        if (!modelsInCategory.some(m => m.key === selectedMatrixModelKey) && modelsInCategory.length > 0) {
            selectedMatrixModelKey = modelsInCategory[0].key;
        }

        const currentMatrixProd = allDbProducts[selectedMatrixModelKey];
        const availablePriceTypes = getMatrixPriceTypesForProduct(currentMatrixProd);
        if (!availablePriceTypes.some(pt => pt.key === selectedMatrixPriceType)) {
            selectedMatrixPriceType = availablePriceTypes[0].key;
        }

        const matrixRef = getMatrixDataRef(currentMatrixProd, selectedMatrixPriceType);
        const cloudSynced = Boolean(window.ERPPriceDB && window.ERPPriceDB.isCloudSynced);
        const lastSyncStr = (window.ERPPriceDB && window.ERPPriceDB.lastSyncedAt)
            ? new Date(window.ERPPriceDB.lastSyncedAt).toLocaleString('en-AU')
            : '';

        const faaBrackets = db.bracketsAndExtras || [];
        const genBrackets = db.geniusBrackets || [];

        return `
            <div style="display:flex; flex-direction:column; gap:18px;">
                <!-- Top Action Bar: Save & Sync to Supabase -->
                <div class="table-container" style="padding:14px 18px; background:#eff6ff; border:1.5px solid #93c5fd; border-radius:8px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px;">
                    <div>
                        <div style="font-size:14px; font-weight:800; color:#1e3a8a; display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                            <span>☁️ ${t('PRODUCT PRICING & AWNING FULL SET MATRIX CENTER (Supabase DB Sync)', '완제품(Awning Full Set) 치수별 단가표 관리 (Supabase DB 실시간 연동)')}</span>
                            <span class="badge" style="background:${cloudSynced ? '#dcfce7' : '#fef3c7'}; color:${cloudSynced ? '#15803d' : '#b45309'}; font-weight:800;">
                                ${cloudSynced ? '✓ Supabase DB Synced' : 'Local + Cloud Ready'}
                            </span>
                        </div>
                        <div style="font-size:12px; color:#334155; margin-top:3px;">
                            ${t(
                                'Edit Width × Projection price matrices or Export/Import single sheets. To add/remove Major Categories or Sub-Categories, use Tab 1 (Product Management).',
                                '치수별(Width × Projection) 가격표 수정 및 엑셀 시트 추출/입력이 가능합니다. 대분류·중분류 추가/삭제는 [1. Product Management] 탭에서 관리하세요.'
                            )}
                            ${lastSyncStr ? `<span style="margin-left:8px; color:#1d4ed8; font-weight:700;">(Last Synced: ${escapeHtml(lastSyncStr)})</span>` : ''}
                        </div>
                    </div>

                    <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
                        <button type="button" class="btn btn-secondary" data-set-tab="catalog" style="font-weight:800; padding:8px 14px;">
                            ← ${t('1. Product Management', '1. 제품 관리 (Product Management)')}
                        </button>
                        <button type="button" class="btn btn-primary" id="setBtnSaveProducts" style="background:#1d4ed8; font-weight:800; padding:8px 16px;">
                            💾 ${t('Save All & Sync to Supabase DB', '전체 단가 저장 + Supabase DB 적용')}
                        </button>
                    </div>
                </div>

                <!-- Section A: Awning Full Set (완제품) Width × Projection Price Matrix Editor -->
                <div class="table-container" id="setMatrixEditorSection" style="padding:16px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:12px; padding-bottom:10px; border-bottom:1px solid #e2e8f0;">
                        <div>
                            <div class="panel-header" style="margin-bottom:2px; border-bottom:none;">
                                ${t('1. AWNING FULL SET — SYSTEM PRICE MATRIX EDITOR (Width × Projection/Drop)', '1. 완제품(Awning Full Set) 모델별 치수 가격표 수정/편집 (Width × Projection/Drop)')}
                            </div>
                            <small style="color:#64748b;">
                                ${t('Select Category, Model, and Price Table below — Export/Import extracts or updates ONLY this single table.', '아래에서 카테고리 · 모델 · 가격표 구분을 선택한 뒤 [현재 가격표 추출 / 입력]을 누르면 해당 표 시트 1장만 추출·반영됩니다.')}
                            </small>
                        </div>
                        <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                            <input type="file" id="setMatrixSheetImportInput" accept=".xlsx,.xls,.csv" style="display:none;">
                            <button type="button" class="btn-mini" id="setBtnExportCurrentMatrix" style="background:#f0fdfa; color:#0f766e; border-color:#14b8a6; font-weight:800; padding:6px 11px;">
                                📥 ${t('Export Current Table (.xlsx)', '현재 가격표 추출 (.xlsx)')}
                            </button>
                            <button type="button" class="btn-mini" id="setBtnImportCurrentMatrix" style="background:#eff6ff; color:#1d4ed8; border-color:#60a5fa; font-weight:800; padding:6px 11px;">
                                📤 ${t('Import Current Table (.xlsx / .csv)', '현재 가격표 입력 (.xlsx / .csv)')}
                            </button>
                            <span style="width:1px; height:18px; background:#cbd5e1; margin:0 2px;"></span>
                            <span style="font-size:12px; font-weight:700; color:#475569;">${t('Bulk % Adjust:', '일괄 % 조정:')}</span>
                            <input type="number" id="setMatrixBulkPctInput" step="0.5" value="5" style="width:64px; padding:5px 8px; border:1px solid #cbd5e1; border-radius:4px; font-weight:700;">
                            <button type="button" class="btn-mini" id="setBtnApplyBulkPct" style="background:#eff6ff; color:#1d4ed8; border-color:#93c5fd; font-weight:700;">
                                ${t('Apply %', '% 적용')}
                            </button>
                            <button type="button" class="btn-mini" id="setBtnResetDefaultPriceDb" style="color:#b45309; border-color:#fcd34d; background:#fffbeb;">
                                ${t('Restore Defaults', '초기값 복원')}
                            </button>
                        </div>
                    </div>

                    <!-- Category / Model / Table Type Selectors -->
                    <div style="display:grid; grid-template-columns: 1.1fr 1.3fr 1.1fr 1.2fr; gap:12px; margin-bottom:14px; background:#f8fafc; padding:12px; border-radius:6px; border:1px solid #cbd5e1;">
                        <div>
                            <label style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:4px;">${t('Category', '카테고리')}</label>
                            <select id="setMatrixCategorySelect" class="form-select" style="width:100%; font-weight:800; color:#1e40af;">
                                ${categoryList.map(c => `<option value="${c.key}" ${selectedMatrixCategory === c.key ? 'selected' : ''}>${escapeHtml(c.label)}</option>`).join('')}
                            </select>
                        </div>
                        <div>
                            <label style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:4px;">${t('Product Model', '세부 모델 선택')}</label>
                            <select id="setMatrixModelSelect" class="form-select" style="width:100%; font-weight:700;">
                                ${modelsInCategory.map(m => `<option value="${m.key}" ${selectedMatrixModelKey === m.key ? 'selected' : ''}>${escapeHtml(m.name)} (${m.key})</option>`).join('')}
                            </select>
                        </div>
                        <div>
                            <label style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:4px;">${t('Price Table Type', '가격표 구분')}</label>
                            <select id="setMatrixPriceTypeSelect" class="form-select" style="width:100%; font-weight:700;">
                                ${availablePriceTypes.map(pt => `<option value="${pt.key}" ${selectedMatrixPriceType === pt.key ? 'selected' : ''}>${escapeHtml(pt.label)}</option>`).join('')}
                            </select>
                        </div>
                        <div>
                            <label style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:4px;">${t('Model Display Name & Settings', '모델 표시명 및 구성 편집')}</label>
                            <div style="display:flex; gap:6px; align-items:center;">
                                <input type="text" id="setMatrixModelNameInput" value="${escapeHtml(currentMatrixProd ? currentMatrixProd.name : '')}" style="flex:1; min-width:0; padding:6px 10px; border:1px solid #94a3b8; border-radius:4px; font-weight:700;">
                                ${currentMatrixProd ? `
                                    <button type="button" class="btn-mini set-prod-edit-btn" data-prod-key="${escapeHtml(selectedMatrixModelKey)}" title="${t('Edit product info & dimension tiers', '제품 정보 및 치수 구간 편집')}" style="padding:6px 9px; font-weight:800; white-space:nowrap;">✏️</button>
                                    <button type="button" class="btn-mini set-prod-delete-btn" data-prod-key="${escapeHtml(selectedMatrixModelKey)}" title="${t('Delete this product', '현재 모델 삭제')}" style="padding:6px 9px; color:#dc2626; border-color:#fecaca; background:#fef2f2; font-weight:800; white-space:nowrap;">🗑️</button>
                                ` : ''}
                            </div>
                        </div>
                    </div>

                    <!-- Editable 2D Width × Projection Price Grid -->
                    ${(matrixRef.widths.length > 0 && matrixRef.projections.length > 0) ? `
                        <div style="overflow-x:auto; border:1px solid #cbd5e1; border-radius:6px;">
                            <table class="erp-table" style="font-size:12px; margin:0;">
                                <thead>
                                    <tr>
                                        <th style="background:#1e293b; color:#fff; position:sticky; left:0; z-index:2; min-width:130px;">
                                            Proj / Drop (mm) \\ Width (mm)
                                        </th>
                                        ${matrixRef.widths.map(w => `
                                            <th class="text-center" style="background:#f1f5f9; color:#0f172a; font-weight:800; min-width:92px;">
                                                ${w} mm
                                            </th>
                                        `).join('')}
                                    </tr>
                                </thead>
                                <tbody>
                                    ${matrixRef.projections.map(proj => `
                                        <tr>
                                            <td style="background:#f8fafc; font-weight:800; color:#1e40af; position:sticky; left:0; z-index:1; border-right:1px solid #cbd5e1;">
                                                ${proj} mm
                                            </td>
                                            ${matrixRef.widths.map(w => {
                                                const val = (matrixRef.matrix[proj] && matrixRef.matrix[proj][w] !== undefined)
                                                    ? Number(matrixRef.matrix[proj][w])
                                                    : 0;
                                                return `
                                                    <td style="padding:4px 6px; text-align:center;">
                                                        <input type="number" step="1" class="set-matrix-cell-input" data-proj="${proj}" data-width="${w}" value="${val}"
                                                            style="width:82px; padding:4px 6px; border:1px solid ${val > 0 ? '#cbd5e1' : '#fca5a5'}; border-radius:4px; text-align:right; font-family:Consolas, monospace; font-weight:700; font-size:12px; background:${val > 0 ? '#ffffff' : '#fef2f2'}; color:${val > 0 ? '#0f172a' : '#b91c1c'};">
                                                    </td>
                                                `;
                                            }).join('')}
                                        </tr>
                                    `).join('')}
                                </tbody>
                            </table>
                        </div>
                    ` : `
                        <div style="padding:20px; text-align:center; color:#64748b; background:#f8fafc; border-radius:6px;">
                            ${t('No price matrix defined for this model/type.', '해당 모델의 가격 매트릭스 데이터가 없습니다.')}
                        </div>
                    `}
                </div>

                <!-- Section B: Additional Brackets & Extras Editor -->
                <div class="table-container" style="padding:16px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px; flex-wrap:wrap; gap:8px;">
                        <div class="panel-header" style="margin-bottom:0; border-bottom:none;">
                            ${t('2. ADDITIONAL BRACKETS & EXTRAS PRICING (FAA / OZTECH / DROP AWNING / WINDOW AWNINGS)', '2. 추가 브라켓 및 부자재 단가 수정/추가/삭제 (Additional Brackets & Extras)')}
                        </div>
                        <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                            <input type="file" id="setBracketsSheetImportInput" accept=".xlsx,.xls,.csv" style="display:none;">
                            <button type="button" class="btn-mini" id="setBtnExportBracketsSheet" style="background:#f0fdfa; color:#0f766e; border-color:#14b8a6; font-weight:800; padding:6px 11px;">
                                📥 ${t('Export Brackets Sheet (.xlsx)', '브라켓 시트 추출 (.xlsx)')}
                            </button>
                            <button type="button" class="btn-mini" id="setBtnImportBracketsSheet" style="background:#eff6ff; color:#1d4ed8; border-color:#60a5fa; font-weight:800; padding:6px 11px;">
                                📤 ${t('Import Brackets Sheet (.xlsx / .csv)', '브라켓 시트 입력 (.xlsx / .csv)')}
                            </button>
                            <button type="button" class="btn-mini" id="setBtnAddBracketRow" style="background:#eff6ff; color:#1d4ed8; border-color:#93c5fd; font-weight:800; padding:6px 11px;">
                                + ${t('Add New Bracket / Extra Item', '신규 브라켓/옵션 추가')}
                            </button>
                        </div>
                    </div>
                    <table class="erp-table" style="font-size:12.5px;">
                        <thead>
                            <tr>
                                <th style="width:170px;">Applicable Group</th>
                                <th style="width:190px;">Bracket ID</th>
                                <th>Bracket / Extra Display Name</th>
                                <th style="width:130px;">Unit Price ($ AUD)</th>
                                <th style="width:100px;">Unit</th>
                                <th class="text-right" style="width:80px;">Action</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${faaBrackets.map((b, idx) => `
                                <tr>
                                    <td><span class="badge" style="background:#dbeafe; color:#1e40af; font-weight:700;">FAA / OZTECH</span></td>
                                    <td><input type="text" class="set-brk-id" data-list="faa" data-idx="${idx}" value="${escapeHtml(b.id)}" style="width:100%; padding:4px 7px; border:1px solid #cbd5e1; border-radius:4px; font-family:Consolas,monospace; font-size:12px;"></td>
                                    <td><input type="text" class="set-brk-name" data-list="faa" data-idx="${idx}" value="${escapeHtml(b.name)}" style="width:100%; padding:4px 7px; border:1px solid #cbd5e1; border-radius:4px; font-weight:600;"></td>
                                    <td><input type="number" step="1" class="set-brk-price" data-list="faa" data-idx="${idx}" value="${Number(b.price || 0)}" style="width:100%; padding:4px 7px; border:1px solid #cbd5e1; border-radius:4px; font-family:Consolas,monospace; font-weight:800;"></td>
                                    <td><input type="text" class="set-brk-unit" data-list="faa" data-idx="${idx}" value="${escapeHtml(b.unit || 'ea')}" style="width:100%; padding:4px 7px; border:1px solid #cbd5e1; border-radius:4px;"></td>
                                    <td class="text-right">
                                        <button type="button" class="btn-mini" data-del-brk-list="faa" data-del-brk-idx="${idx}" style="color:#dc2626;">${t('Delete', '삭제')}</button>
                                    </td>
                                </tr>
                            `).join('')}
                            ${genBrackets.map((b, idx) => `
                                <tr>
                                    <td><span class="badge" style="background:#e0e7ff; color:#3730a3; font-weight:700;">DROP / WINDOW</span></td>
                                    <td><input type="text" class="set-brk-id" data-list="genius" data-idx="${idx}" value="${escapeHtml(b.id)}" style="width:100%; padding:4px 7px; border:1px solid #cbd5e1; border-radius:4px; font-family:Consolas,monospace; font-size:12px;"></td>
                                    <td><input type="text" class="set-brk-name" data-list="genius" data-idx="${idx}" value="${escapeHtml(b.name)}" style="width:100%; padding:4px 7px; border:1px solid #cbd5e1; border-radius:4px; font-weight:600;"></td>
                                    <td><input type="number" step="1" class="set-brk-price" data-list="genius" data-idx="${idx}" value="${Number(b.price || 0)}" style="width:100%; padding:4px 7px; border:1px solid #cbd5e1; border-radius:4px; font-family:Consolas,monospace; font-weight:800;"></td>
                                    <td><input type="text" class="set-brk-unit" data-list="genius" data-idx="${idx}" value="${escapeHtml(b.unit || 'pair')}" style="width:100%; padding:4px 7px; border:1px solid #cbd5e1; border-radius:4px;"></td>
                                    <td class="text-right">
                                        <button type="button" class="btn-mini" data-del-brk-list="genius" data-del-brk-idx="${idx}" style="color:#dc2626;">${t('Delete', '삭제')}</button>
                                    </td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
            </div>
            ${renderProductCrudModalHtml(db)}
        `;
    }

    // ------------------------------------------------------------
    // 2. Frame / Powder Coat Colors (Live Order Price DB)
    // ------------------------------------------------------------
    function renderColorsTab() {
        const db = (window.ERPPriceDB && window.ERPPriceDB.getDb()) || window.PRICE_CALC_DB || {};
        const pcOpts = db.powderCoatOptions || {};
        const pcOptEntries = Object.entries(pcOpts);
        const pcProducts = Object.entries(db.products || {}).filter(([, p]) => p && p.powderCoat);
        if (!pcProducts.some(([pk]) => pk === pcSelectedModelKey) && pcProducts.length > 0) {
            pcSelectedModelKey = pcProducts[0][0];
        }
        const selectedProd = (db.products && db.products[pcSelectedModelKey]) || null;
        const ozPc = db.oztechFullPowderCoat || { duratecRate: 0.128, widths: [], projections: [], prices: {} };
        const louvreProd = (db.products && (db.products.grand_louvre || db.products.louvre_flex)) || null;
        const louvreDuratecPct = Number(((louvreProd?.powderCoatRule?.duratecRate ?? 0.0128) * 100).toFixed(3));
        const ozDuratecPct = Number(((ozPc.duratecRate ?? 0.128) * 100).toFixed(3));

        const topBarHtml = `
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:14px; padding:10px 14px; border-radius:10px; background:rgba(37,99,235,0.06); border:1px solid rgba(37,99,235,0.2);">
                <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
                    <button type="button" class="btn ${pcSubView === 'options' ? 'btn-primary' : 'btn-secondary'}" data-pc-subview="options" style="padding:7px 14px; font-size:12.5px; font-weight:800;">
                        ${t(`1. Colour Options & Tiers (${pcOptEntries.length})`, `1. 프레임 컬러 및 등급 (${pcOptEntries.length}종)`)}
                    </button>
                    <button type="button" class="btn ${pcSubView === 'product_prices' ? 'btn-primary' : 'btn-secondary'}" data-pc-subview="product_prices" style="padding:7px 14px; font-size:12.5px; font-weight:800;">
                        ${t(`2. FAA / Drop / Window PC Prices (${pcProducts.length})`, `2. 제품별 너비당 PC 단가표 (${pcProducts.length}모델)`)}
                    </button>
                    <button type="button" class="btn ${pcSubView === 'oztech_louvre' ? 'btn-primary' : 'btn-secondary'}" data-pc-subview="oztech_louvre" style="padding:7px 14px; font-size:12.5px; font-weight:800;">
                        ${t('3. OZTECH & Louvre PC Rules', '3. OZTECH Full PC & 루버 Duratec %')}
                    </button>
                </div>
                <div style="font-size:11.5px; font-weight:700; color:#1d4ed8;">
                    ⚡ ${t('Live-synced with New Order Powder Coat Pricing & Supabase DB', 'New Order 파우더코팅 단가 및 Supabase DB와 실시간 연동')}
                </div>
            </div>
        `;

        if (pcSubView === 'product_prices') {
            const widths = (selectedProd && selectedProd.widths) || [];
            const stdPrices = (selectedProd?.powderCoat?.standard?.prices) || [];
            const nonStdPrices = (selectedProd?.powderCoat?.non_standard?.prices) || [];
            return `
                ${topBarHtml}
                <div class="table-container" style="padding:16px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:14px;">
                        <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
                            <strong style="font-size:13px;">${t('Select Product Model:', '제품 모델 선택:')}</strong>
                            <select id="setPcModelSelect" style="padding:7px 12px; border:1.5px solid #93c5fd; border-radius:7px; font-weight:800; font-size:13px; min-width:260px;">
                                ${pcProducts.map(([pk, pv]) => `<option value="${escapeHtml(pk)}" ${pk === pcSelectedModelKey ? 'selected' : ''}>[${escapeHtml(pv.category || 'FAA')}] ${escapeHtml(pv.name || pk)}</option>`).join('')}
                            </select>
                        </div>
                        <div style="display:flex; gap:6px; flex-wrap:wrap;">
                            <button type="button" class="btn-mini" id="btnSaveProductPcPrices" style="background:#1d4ed8; color:#fff; border-color:#1d4ed8; font-weight:800;">💾 ${t('Save PC Prices', 'PC 단가 저장')}</button>
                            <input type="file" id="setMasterSheetImportColors" data-master-import="colors" accept=".xlsx,.xls,.csv" style="display:none;">
                            <button type="button" class="btn-mini" data-master-export="colors" style="background:#f0fdfa; color:#0f766e; border-color:#14b8a6; font-weight:800;">📥 ${t('Export All (.xlsx)', '전체 추출 (.xlsx)')}</button>
                            <button type="button" class="btn-mini" data-master-import-btn="colors" style="background:#eff6ff; color:#1d4ed8; border-color:#60a5fa; font-weight:800;">📤 ${t('Import', '불러오기')}</button>
                            <button type="button" class="btn-mini" id="btnResetProductPcPrices" style="color:#b45309; border-color:#fcd34d; background:#fffbeb; font-weight:700;">↺ ${t('Reset Model Default', '기본값 복원')}</button>
                        </div>
                    </div>
                    <p style="font-size:12px; color:var(--text-muted); margin-bottom:12px;">
                        ${t('Prices ($ Ex-GST) applied in New Order according to Product Width and Colour Tier (Standard = Black/Charcoal/Paperbark/APO Grey/Woodland Grey · Non-Standard = OTHERS).', 'New Order에서 제품 너비(Width)와 컬러 등급(Standard: Black/Charcoal/Paperbark/APO Grey/Woodland Grey · Non-Standard: OTHERS)에 따라 실제 가산되는 금액($ Ex-GST)입니다.')}
                    </p>
                    <div style="overflow-x:auto;">
                        <table class="erp-table">
                            <thead>
                                <tr>
                                    <th style="min-width:210px;">${t('Colour Pricing Tier', '컬러 단가 등급')}</th>
                                    ${widths.map(w => `<th class="text-right" style="min-width:74px;">${(w / 1000).toFixed(1)}M<div style="font-size:10px; font-weight:600; color:var(--text-muted);">${w}mm</div></th>`).join('')}
                                </tr>
                            </thead>
                            <tbody>
                                <tr>
                                    <td>
                                        <span style="display:inline-block; padding:2px 8px; border-radius:999px; font-size:11px; font-weight:800; background:#dcfce7; color:#166534;">Included ($0)</span>
                                        <div style="font-size:11px; color:var(--text-muted); margin-top:3px;">White (Default)</div>
                                    </td>
                                    ${widths.map(() => `<td class="text-right mono" style="color:#64748b; font-weight:700;">$0</td>`).join('')}
                                </tr>
                                ${selectedProd?.powderCoat?.standard ? `
                                <tr>
                                    <td>
                                        <span style="display:inline-block; padding:2px 8px; border-radius:999px; font-size:11px; font-weight:800; background:#dbeafe; color:#1e40af;">Standard Colour</span>
                                        <div style="font-size:11px; color:var(--text-muted); margin-top:3px;">${escapeHtml(selectedProd.powderCoat.standard.name || 'Standard Colours')}</div>
                                    </td>
                                    ${widths.map((w, idx) => `
                                        <td class="text-right">
                                            <input type="number" class="set-pc-prod-price" data-tier="standard" data-widx="${idx}" step="1" min="0" value="${Number(stdPrices[idx] || 0)}" style="width:66px; padding:4px 5px; text-align:right; font-family:var(--font-mono); font-weight:800; border:1px solid var(--border); border-radius:5px;">
                                        </td>
                                    `).join('')}
                                </tr>
                                ` : ''}
                                ${selectedProd?.powderCoat?.non_standard ? `
                                <tr>
                                    <td>
                                        <span style="display:inline-block; padding:2px 8px; border-radius:999px; font-size:11px; font-weight:800; background:#fef3c7; color:#92400e;">Non-Standard (OTHERS)</span>
                                        <div style="font-size:11px; color:var(--text-muted); margin-top:3px;">${escapeHtml(selectedProd.powderCoat.non_standard.name || 'Custom Powder Coat')}</div>
                                    </td>
                                    ${widths.map((w, idx) => `
                                        <td class="text-right">
                                            <input type="number" class="set-pc-prod-price" data-tier="non_standard" data-widx="${idx}" step="1" min="0" value="${Number(nonStdPrices[idx] || 0)}" style="width:66px; padding:4px 5px; text-align:right; font-family:var(--font-mono); font-weight:800; color:#b45309; border:1px solid var(--border); border-radius:5px;">
                                        </td>
                                    `).join('')}
                                </tr>
                                ` : ''}
                            </tbody>
                        </table>
                    </div>
                </div>
            `;
        }

        if (pcSubView === 'oztech_louvre') {
            const widths = ozPc.widths || [];
            const projs = ozPc.projections || [];
            return `
                ${topBarHtml}
                <div class="table-container" style="padding:16px; margin-bottom:16px;">
                    <div class="panel-header">${t('DURATEC FINISH SURCHARGE RATES (%) — OZTECH & LOUVRE', 'DURATEC 마감 추가 요율 (%) — OZTECH & LOUVRE')}</div>
                    <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap:14px; align-items:end;">
                        <div class="field-row">
                            <label>${t('OZTECH Duratec Surcharge (% of Base Price)', 'OZTECH Duratec 추가율 (기본가 대비 %)')}</label>
                            <div style="display:flex; align-items:center; gap:6px;">
                                <input type="number" id="setOztechDuratecPct" step="0.1" min="0" max="100" value="${ozDuratecPct}" style="width:110px; font-weight:800; font-family:var(--font-mono);">
                                <strong>%</strong>
                                <span style="font-size:11.5px; color:var(--text-muted);">(Duralloy = 0%)</span>
                            </div>
                        </div>
                        <div class="field-row">
                            <label>${t('Louvre (Grand / Flex) Duratec Surcharge (% of Base Price)', 'Louvre (Grand / Flex) Duratec 추가율 (기본가 대비 %)')}</label>
                            <div style="display:flex; align-items:center; gap:6px;">
                                <input type="number" id="setLouvreDuratecPct" step="0.01" min="0" max="100" value="${louvreDuratecPct}" style="width:110px; font-weight:800; font-family:var(--font-mono);">
                                <strong>%</strong>
                                <span style="font-size:11.5px; color:var(--text-muted);">(Duralloy = 0% Included)</span>
                            </div>
                        </div>
                        <div style="display:flex; gap:8px; justify-content:flex-end;">
                            <button type="button" class="btn btn-primary" id="btnSaveOztechLouvrePc" style="padding:8px 16px;">💾 ${t('Save Rates & Matrix', '요율 + 매트릭스 저장')}</button>
                        </div>
                    </div>
                </div>

                <div class="table-container" style="padding:16px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
                        <div class="panel-header" style="margin-bottom:0; border-bottom:none;">${t('OZTECH FULL POWDER COAT MATRIX ($ Ex-GST — Width × Projection)', 'OZTECH Full Powder Coat 단가 매트릭스 ($ Ex-GST)')}</div>
                        <div style="display:flex; gap:6px; flex-wrap:wrap;">
                            <input type="file" id="setMasterSheetImportColors" data-master-import="colors" accept=".xlsx,.xls,.csv" style="display:none;">
                            <button type="button" class="btn-mini" data-master-export="colors" style="background:#f0fdfa; color:#0f766e; border-color:#14b8a6; font-weight:800;">📥 ${t('Export Matrix (.xlsx)', '매트릭스 추출 (.xlsx)')}</button>
                            <button type="button" class="btn-mini" data-master-import-btn="colors" style="background:#eff6ff; color:#1d4ed8; border-color:#60a5fa; font-weight:800;">📤 ${t('Import Matrix', '불러오기')}</button>
                            <button type="button" class="btn-mini" id="btnResetOztechPcDefault" style="color:#b45309; border-color:#fcd34d; background:#fffbeb; font-weight:700;">↺ ${t('Reset Defaults', '기본값 복원')}</button>
                        </div>
                    </div>
                    <div style="overflow-x:auto;">
                        <table class="erp-table">
                            <thead>
                                <tr>
                                    <th style="min-width:86px;">Proj \\ Width</th>
                                    ${widths.map(w => `<th class="text-right" style="min-width:68px;">${(w / 1000).toFixed(0)}M</th>`).join('')}
                                </tr>
                            </thead>
                            <tbody>
                                ${projs.map(p => `
                                    <tr>
                                        <td><strong>${(p / 1000).toFixed(0)}M</strong> <span style="font-size:10px; color:var(--text-muted);">(${p})</span></td>
                                        ${widths.map(w => `
                                            <td class="text-right">
                                                <input type="number" class="set-oz-pc-cell" data-proj="${p}" data-width="${w}" step="1" min="0" value="${Number(ozPc.prices?.[p]?.[w] || 0)}" style="width:62px; padding:3px 4px; text-align:right; font-family:var(--font-mono); font-size:11.5px; font-weight:700; border:1px solid var(--border); border-radius:4px;">
                                            </td>
                                        `).join('')}
                                    </tr>
                                `).join('')}
                            </tbody>
                        </table>
                    </div>
                </div>
            `;
        }

        // Default sub-view: Colour Options & Tiers (db.powderCoatOptions)
        const isEditing = Boolean(editingPcOptionKey && pcOpts[editingPcOptionKey]);
        const editObj = isEditing ? pcOpts[editingPcOptionKey] : null;
        const tierBadge = (tier) => {
            if (tier === 'standard') return `<span style="padding:2px 8px; border-radius:999px; font-size:11px; font-weight:800; background:#dbeafe; color:#1e40af;">Standard PC</span>`;
            if (tier === 'non_standard') return `<span style="padding:2px 8px; border-radius:999px; font-size:11px; font-weight:800; background:#fef3c7; color:#92400e;">Non-Standard (OTHERS)</span>`;
            return `<span style="padding:2px 8px; border-radius:999px; font-size:11px; font-weight:800; background:#dcfce7; color:#166534;">Included ($0)</span>`;
        };
        const sampleProd = db.products?.titan_open || pcProducts[0]?.[1];
        const sampleStdRange = sampleProd?.powderCoat?.standard?.prices?.length
            ? `$${Math.min(...sampleProd.powderCoat.standard.prices)} ~ $${Math.max(...sampleProd.powderCoat.standard.prices)}`
            : '$70 ~ $105';
        const sampleNonStdRange = sampleProd?.powderCoat?.non_standard?.prices?.length
            ? `$${Math.min(...sampleProd.powderCoat.non_standard.prices)} ~ $${Math.max(...sampleProd.powderCoat.non_standard.prices)}`
            : '$228 ~ $563';

        return `
            ${topBarHtml}
            <div style="display:grid; grid-template-columns:340px 1fr; gap:16px; align-items:start;">
                <div class="table-container" style="padding:16px;">
                    <div class="panel-header" style="display:flex; justify-content:space-between; align-items:center;">
                        <span>${isEditing ? t(`EDIT COLOUR (${editingPcOptionKey})`, `컬러 수정 (${editingPcOptionKey})`) : t('ADD FRAME / PC COLOUR', '프레임 / PC 컬러 추가')}</span>
                        ${isEditing ? `<button type="button" class="btn-mini" id="btnCancelEditPcOpt">${t('Cancel', '취소')}</button>` : ''}
                    </div>
                    <form id="setAddColorForm" style="display:flex; flex-direction:column; gap:10px;">
                        <div class="field-row">
                            <label>${t('Display Colour Name', '표시 컬러명')} <span class="req">*</span></label>
                            <input type="text" id="setColorName" required value="${escapeHtml(editObj ? editObj.label : '')}" placeholder="${t('e.g. Monument / Surfmist', '예: Monument / Surfmist')}">
                        </div>
                        <div class="field-row">
                            <label>${t('Pricing Tier (Used in New Order)', '단가 등급 (New Order 적용 기준)')} <span class="req">*</span></label>
                            <select id="setColorTier" style="padding:8px 10px; border-radius:6px; border:1px solid var(--border); font-weight:700;">
                                <option value="included" ${(!editObj || !editObj.tier) ? 'selected' : ''}>${t('Included ($0 — No Surcharge)', '기본 포함 ($0 — 추가비용 없음)')}</option>
                                <option value="standard" ${(editObj && editObj.tier === 'standard') ? 'selected' : ''}>${t(`Standard Colour (e.g. ${sampleStdRange})`, `Standard 컬러 (예: ${sampleStdRange})`)}</option>
                                <option value="non_standard" ${(editObj && editObj.tier === 'non_standard') ? 'selected' : ''}>${t(`Non-Standard / OTHERS (e.g. ${sampleNonStdRange})`, `Non-Standard / OTHERS (예: ${sampleNonStdRange})`)}</option>
                            </select>
                        </div>
                        <div class="field-row">
                            <label>${t('Key ID (Auto if blank)', '키 ID (미입력 시 자동 생성)')}</label>
                            <input type="text" id="setColorCode" ${isEditing ? 'readonly style="background:#f1f5f9; color:#64748b;"' : ''} value="${escapeHtml(isEditing ? editingPcOptionKey : '')}" placeholder="${t('e.g. monument / surfmist', '예: monument / surfmist')}">
                        </div>
                        <button type="submit" class="btn btn-primary" style="justify-content:center; margin-top:4px;">
                            ${isEditing ? `💾 ${t('Save Colour Changes', '수정 내용 저장')}` : `+ ${t('Add Colour to Order DB', '오더 컬러 DB에 추가')}`}
                        </button>
                    </form>
                </div>

                <div class="table-container" style="padding:16px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
                        <div class="panel-header" style="margin-bottom:0; border-bottom:none;">${t('ACTIVE NEW ORDER FRAME COLOURS', '실제 New Order 프레임 컬러 목록')} (${pcOptEntries.length})</div>
                        <div style="display:flex; gap:6px; flex-wrap:wrap;">
                            <button type="button" class="btn-mini" id="btnSaveAllPcOptions" style="background:#1d4ed8; color:#fff; border-color:#1d4ed8; font-weight:800;">💾 ${t('Save All Colours', '전체 저장')}</button>
                            <input type="file" id="setMasterSheetImportColors" data-master-import="colors" accept=".xlsx,.xls,.csv" style="display:none;">
                            <button type="button" class="btn-mini" data-master-export="colors" style="background:#f0fdfa; color:#0f766e; border-color:#14b8a6; font-weight:800;">📥 ${t('Export (.xlsx)', '추출 (.xlsx)')}</button>
                            <button type="button" class="btn-mini" data-master-import-btn="colors" style="background:#eff6ff; color:#1d4ed8; border-color:#60a5fa; font-weight:800;">📤 ${t('Import', '불러오기')}</button>
                            <button type="button" class="btn-mini" id="btnResetDefaultPcOptions" style="color:#b45309; border-color:#fcd34d; background:#fffbeb; font-weight:700;">↺ ${t('Reset Defaults', '기본값 복원')}</button>
                        </div>
                    </div>
                    <table class="erp-table">
                        <thead>
                            <tr>
                                <th style="width:20%;">${t('Key ID', '키 ID')}</th>
                                <th style="width:28%;">${t('Display Name', '컬러명')}</th>
                                <th style="width:32%;">${t('Pricing Tier (Width-Based)', '단가 등급 (너비별 단가표 연동)')}</th>
                                <th class="text-right" style="width:20%;">${t('Action', '관리')}</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${pcOptEntries.map(([k, v]) => {
                                const isProtected = (k === 'white' || k === 'other_durolly');
                                return `
                                <tr style="${isEditing && editingPcOptionKey === k ? 'background:rgba(37,99,235,0.08);' : ''}">
                                    <td><span class="card-id-code">${escapeHtml(k)}</span></td>
                                    <td>
                                        <input type="text" class="set-pc-opt-label" data-pc-key="${escapeHtml(k)}" value="${escapeHtml(v.label || k)}" style="width:100%; padding:4px 7px; font-weight:700; border:1px solid var(--border); border-radius:5px;">
                                    </td>
                                    <td>
                                        <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                                            <select class="set-pc-opt-tier" data-pc-key="${escapeHtml(k)}" style="padding:4px 7px; border:1px solid var(--border); border-radius:5px; font-size:12px; font-weight:700;">
                                                <option value="included" ${!v.tier ? 'selected' : ''}>Included ($0)</option>
                                                <option value="standard" ${v.tier === 'standard' ? 'selected' : ''}>Standard PC</option>
                                                <option value="non_standard" ${v.tier === 'non_standard' ? 'selected' : ''}>Non-Standard (OTHERS)</option>
                                            </select>
                                            ${tierBadge(v.tier)}
                                        </div>
                                    </td>
                                    <td class="text-right" style="white-space:nowrap;">
                                        <button type="button" class="btn-mini" data-edit-pc-opt="${escapeHtml(k)}" style="margin-right:4px;">${t('Edit', '수정')}</button>
                                        ${isProtected
                                            ? `<span style="font-size:11px; color:var(--text-muted); font-weight:600;">${t('Core', '필수')}</span>`
                                            : `<button type="button" class="btn-mini" data-del-color="${escapeHtml(k)}" style="color:#dc2626;">${t('Delete', '삭제')}</button>`
                                        }
                                    </td>
                                </tr>
                            `;
                            }).join('')}
                        </tbody>
                    </table>
                </div>
            </div>
        `;
    }

    // ------------------------------------------------------------
    // 3. Motors & Controls (Live Order Pricing DB — FAA / Model-Specific / Sensors & Remotes)
    // ------------------------------------------------------------
    function renderMotorsTab() {
        const db = (window.ERPPriceDB && window.ERPPriceDB.getDb()) || window.PRICE_CALC_DB || {};
        const faaMotors = db.motors || {};
        const faaEntries = Object.entries(faaMotors);

        const modelMotorProducts = Object.entries(db.products || {}).filter(([, p]) => p && p.motors && Object.keys(p.motors).length > 0);
        if (modelMotorProducts.length > 0 && !modelMotorProducts.some(([k]) => k === motorSelectedModelKey)) {
            motorSelectedModelKey = modelMotorProducts[0][0];
        }
        const selectedProd = (db.products && db.products[motorSelectedModelKey]) || (modelMotorProducts[0] && modelMotorProducts[0][1]) || null;

        const sensorMap = db.sensorAndRemotes || {};
        const grandLouvreSensors = (db.products?.grand_louvre?.sensorAndRemotes) || [];
        const lfDimmer = db.products?.louvre_flex?.dimmerByMotor?.becker || { id: 'louvre_flex_dimmer', name: 'Dimmer Option (Becker Exclusive)', price: 350 };
        const totalSensorsCount = Object.values(sensorMap).reduce((sum, arr) => sum + (Array.isArray(arr) ? arr.length : 0), 0) + grandLouvreSensors.length + 1;

        const topBarHtml = `
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:14px; padding:10px 14px; border-radius:10px; background:rgba(37,99,235,0.06); border:1px solid rgba(37,99,235,0.2);">
                <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
                    <button type="button" class="btn ${motorSubView === 'faa_motors' ? 'btn-primary' : 'btn-secondary'}" data-motor-subview="faa_motors" style="padding:7px 14px; font-size:12.5px; font-weight:800;">
                        ${t(`1. FAA Standard Motors (${faaEntries.length})`, `1. FAA 기본 모터 단가표 (${faaEntries.length}브랜드)`)}
                    </button>
                    <button type="button" class="btn ${motorSubView === 'product_motors' ? 'btn-primary' : 'btn-secondary'}" data-motor-subview="product_motors" style="padding:7px 14px; font-size:12.5px; font-weight:800;">
                        ${t(`2. Model-Specific Motors (${modelMotorProducts.length})`, `2. 제품별 모터 단가표 (${modelMotorProducts.length}모델)`)}
                    </button>
                    <button type="button" class="btn ${motorSubView === 'sensors' ? 'btn-primary' : 'btn-secondary'}" data-motor-subview="sensors" style="padding:7px 14px; font-size:12.5px; font-weight:800;">
                        ${t(`3. Sensors & Remotes (${totalSensorsCount})`, `3. 센서 & 리모컨 단가 (${totalSensorsCount}종)`)}
                    </button>
                </div>
                <div style="font-size:11.5px; font-weight:700; color:#1d4ed8;">
                    ⚡ ${t('Live-synced with New Order Motor/Control Pricing & Supabase DB', 'New Order 모터/리모컨 단가 및 Supabase DB와 실시간 연동')}
                </div>
            </div>
        `;

        // Sub-view 2: Model-Specific Motor Tables (Drop A, Window Awnings, Louvre, OZTECH IZI)
        if (motorSubView === 'product_motors') {
            const widths = (selectedProd && selectedProd.widths) || [];
            const prodMotors = (selectedProd && selectedProd.motors) || {};
            const prodMotorEntries = Object.entries(prodMotors);
            return `
                ${topBarHtml}
                <div class="table-container" style="padding:16px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:14px;">
                        <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
                            <strong style="font-size:13px;">${t('Select Product Model:', '제품 모델 선택:')}</strong>
                            <select id="setMotorModelSelect" style="padding:7px 12px; border:1.5px solid #93c5fd; border-radius:7px; font-weight:800; font-size:13px; min-width:280px;">
                                ${modelMotorProducts.map(([pk, pv]) => `<option value="${escapeHtml(pk)}" ${pk === motorSelectedModelKey ? 'selected' : ''}>[${escapeHtml(pv.category || 'MODEL')}] ${escapeHtml(pv.name || pk)}</option>`).join('')}
                            </select>
                        </div>
                        <div style="display:flex; gap:6px; flex-wrap:wrap;">
                            <button type="button" class="btn-mini" id="btnSaveProductMotors" style="background:#1d4ed8; color:#fff; border-color:#1d4ed8; font-weight:800;">💾 ${t('Save Model Motor Prices', '모델 모터 단가 저장')}</button>
                            <input type="file" id="setMasterSheetImportMotors" data-master-import="motors" accept=".xlsx,.xls,.csv" style="display:none;">
                            <button type="button" class="btn-mini" data-master-export="motors" style="background:#f0fdfa; color:#0f766e; border-color:#14b8a6; font-weight:800;">📥 ${t('Export All (.xlsx)', '전체 추출 (.xlsx)')}</button>
                            <button type="button" class="btn-mini" data-master-import-btn="motors" style="background:#eff6ff; color:#1d4ed8; border-color:#60a5fa; font-weight:800;">📤 ${t('Import', '불러오기')}</button>
                            <button type="button" class="btn-mini" id="btnResetProductMotors" style="color:#b45309; border-color:#fcd34d; background:#fffbeb; font-weight:700;">↺ ${t('Reset Model Default', '기본값 복원')}</button>
                        </div>
                    </div>
                    <p style="font-size:12px; color:var(--text-muted); margin-bottom:12px;">
                        ${t('Model-specific motor upgrade/add-on prices ($ Ex-GST) applied in New Order by Width. Use "Fill" to apply a uniform flat price across all widths in one click.', 'New Order에서 해당 모델 선택 시 너비(Width)별로 적용되는 모터 추가 금액($ Ex-GST)입니다. 전 너비 동일 단가인 경우 "Fill" 버튼으로 한 번에 일괄 적용할 수 있습니다.')}
                    </p>
                    <div style="overflow-x:auto;">
                        <table class="erp-table">
                            <thead>
                                <tr>
                                    <th style="min-width:210px;">${t('Motor Brand / Label', '모터 브랜드 / 표시명')}</th>
                                    <th style="min-width:118px; text-align:center;">${t('Quick Flat Fill', '전 너비 일괄적용')}</th>
                                    ${widths.map(w => `<th class="text-right" style="min-width:68px;">${(w / 1000).toFixed(1)}M<div style="font-size:10px; font-weight:600; color:var(--text-muted);">${w}mm</div></th>`).join('')}
                                </tr>
                            </thead>
                            <tbody>
                                ${prodMotorEntries.map(([mk, mv]) => {
                                    const prices = Array.isArray(mv.prices) ? mv.prices : [];
                                    const firstVal = Number(prices[0] ?? 0);
                                    return `
                                        <tr>
                                            <td>
                                                <div style="display:flex; align-items:center; gap:6px; margin-bottom:4px;">
                                                    <span class="card-id-code">${escapeHtml(mk)}</span>
                                                </div>
                                                <input type="text" class="set-prod-motor-name" data-mkey="${escapeHtml(mk)}" value="${escapeHtml(mv.name || mk)}" style="width:100%; padding:4px 7px; font-size:12px; font-weight:700; border:1px solid var(--border); border-radius:5px;">
                                            </td>
                                            <td style="text-align:center; white-space:nowrap;">
                                                <div style="display:inline-flex; align-items:center; gap:4px;">
                                                    <input type="number" class="set-prod-motor-fill-val" data-mkey="${escapeHtml(mk)}" step="1" min="0" value="${firstVal}" style="width:58px; padding:4px 5px; text-align:right; font-family:var(--font-mono); font-size:11.5px; font-weight:700; border:1px solid #93c5fd; border-radius:4px;">
                                                    <button type="button" class="btn-mini" data-fill-prod-motor="${escapeHtml(mk)}" style="padding:4px 7px; font-weight:800; background:#eff6ff; color:#1d4ed8; border-color:#93c5fd;">Fill</button>
                                                </div>
                                            </td>
                                            ${widths.map((w, idx) => `
                                                <td class="text-right">
                                                    <input type="number" class="set-prod-motor-price" data-mkey="${escapeHtml(mk)}" data-widx="${idx}" step="1" min="0" value="${Number(prices[idx] ?? firstVal)}" style="width:62px; padding:4px 5px; text-align:right; font-family:var(--font-mono); font-size:12px; font-weight:800; border:1px solid var(--border); border-radius:5px;">
                                                </td>
                                            `).join('')}
                                        </tr>
                                    `;
                                }).join('')}
                            </tbody>
                        </table>
                    </div>
                </div>
            `;
        }

        // Sub-view 3: Sensors & Remotes (db.sensorAndRemotes + Grand Louvre + LouvreFlex Becker Dimmer)
        if (motorSubView === 'sensors') {
            const brandKeys = Array.from(new Set([
                ...Object.keys(faaMotors),
                ...Object.keys(sensorMap),
                'grand_louvre'
            ]));
            if (!brandKeys.includes(sensorSelectedBrand)) {
                sensorSelectedBrand = brandKeys[0] || 'somfy';
            }
            const brandLabel = (bk) => {
                if (bk === 'grand_louvre') return 'Grand Louvre';
                return (faaMotors[bk] && faaMotors[bk].name) || bk.toUpperCase();
            };
            const activeList = sensorSelectedBrand === 'grand_louvre'
                ? grandLouvreSensors
                : (sensorMap[sensorSelectedBrand] || []);
            const editObj = editingSensorId ? activeList.find(x => x.id === editingSensorId) : null;
            const isEditing = Boolean(editObj);

            return `
                ${topBarHtml}
                <div style="display:flex; gap:6px; flex-wrap:wrap; margin-bottom:14px;">
                    ${brandKeys.map(bk => {
                        const cnt = bk === 'grand_louvre' ? grandLouvreSensors.length : ((sensorMap[bk] || []).length);
                        const isAct = bk === sensorSelectedBrand;
                        return `
                            <button type="button" class="btn-mini" data-sensor-brand="${escapeHtml(bk)}" style="padding:7px 14px; font-size:12.5px; font-weight:800; ${isAct ? 'background:#1d4ed8; color:#fff; border-color:#1d4ed8;' : 'background:#fff; color:#334155; border-color:#cbd5e1;'}">
                                ${escapeHtml(brandLabel(bk))} <span style="opacity:0.8;">(${cnt})</span>
                            </button>
                        `;
                    }).join('')}
                </div>

                <div style="display:grid; grid-template-columns:340px 1fr; gap:16px; align-items:start;">
                    <div class="table-container" style="padding:16px;">
                        <div class="panel-header" style="display:flex; justify-content:space-between; align-items:center;">
                            <span>${isEditing ? t(`EDIT OPTION (${editObj.id})`, `옵션 수정 (${editObj.id})`) : t(`ADD ${brandLabel(sensorSelectedBrand).toUpperCase()} SENSOR / REMOTE`, `${brandLabel(sensorSelectedBrand)} 센서/리모컨 추가`)}</span>
                            ${isEditing ? `<button type="button" class="btn-mini" id="btnCancelEditSensor">${t('Cancel', '취소')}</button>` : ''}
                        </div>
                        <form id="setAddSensorForm" style="display:flex; flex-direction:column; gap:10px;">
                            <div class="field-row">
                                <label>${t('Motor Brand / Group', '적용 브랜드 / 그룹')}</label>
                                <input type="text" readonly value="${escapeHtml(brandLabel(sensorSelectedBrand))}" style="background:#f1f5f9; color:#475569; font-weight:700;">
                            </div>
                            <div class="field-row">
                                <label>${t('Option Name', '옵션명')} <span class="req">*</span></label>
                                <input type="text" id="setSensorName" required value="${escapeHtml(editObj ? editObj.name : '')}" placeholder="${t('e.g. Add 1ch Remote / Wind Sensor', '예: Add 1ch Remote / Wind Sensor')}">
                            </div>
                            <div class="field-row">
                                <label>${t('Price ($ AUD Ex-GST)', '단가 ($ AUD Ex-GST)')} <span class="req">*</span></label>
                                <input type="number" id="setSensorPrice" required step="1" min="0" value="${editObj ? Number(editObj.price || 0) : 70}" style="font-family:var(--font-mono); font-weight:800;">
                            </div>
                            <div class="field-row">
                                <label>${t('Option ID (Auto if blank)', '옵션 ID (미입력 시 자동 생성)')}</label>
                                <input type="text" id="setSensorId" ${isEditing ? 'readonly style="background:#f1f5f9; color:#64748b;"' : ''} value="${escapeHtml(isEditing ? editObj.id : '')}" placeholder="${t('e.g. somfy_add_1ch', '예: somfy_add_1ch')}">
                            </div>
                            <button type="submit" class="btn btn-primary" style="justify-content:center; margin-top:4px;">
                                ${isEditing ? `💾 ${t('Save Option Changes', '수정 내용 저장')}` : `+ ${t('Add Sensor / Remote', '센서/리모컨 추가')}`}
                            </button>
                        </form>
                    </div>

                    <div style="display:flex; flex-direction:column; gap:14px;">
                        <div class="table-container" style="padding:16px;">
                            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
                                <div class="panel-header" style="margin-bottom:0; border-bottom:none;">
                                    ${escapeHtml(brandLabel(sensorSelectedBrand).toUpperCase())} — ${t('SENSORS & REMOTES', '센서 및 리모컨 단가 목록')} (${activeList.length})
                                </div>
                                <div style="display:flex; gap:6px; flex-wrap:wrap;">
                                    <button type="button" class="btn-mini" id="btnSaveAllSensors" style="background:#1d4ed8; color:#fff; border-color:#1d4ed8; font-weight:800;">💾 ${t('Save All Changes', '전체 저장')}</button>
                                    <input type="file" id="setMasterSheetImportMotors" data-master-import="motors" accept=".xlsx,.xls,.csv" style="display:none;">
                                    <button type="button" class="btn-mini" data-master-export="motors" style="background:#f0fdfa; color:#0f766e; border-color:#14b8a6; font-weight:800;">📥 ${t('Export All (.xlsx)', '전체 추출 (.xlsx)')}</button>
                                    <button type="button" class="btn-mini" data-master-import-btn="motors" style="background:#eff6ff; color:#1d4ed8; border-color:#60a5fa; font-weight:800;">📤 ${t('Import', '불러오기')}</button>
                                    <button type="button" class="btn-mini" id="btnResetSensorsDefault" style="color:#b45309; border-color:#fcd34d; background:#fffbeb; font-weight:700;">↺ ${t('Reset Defaults', '기본값 복원')}</button>
                                </div>
                            </div>
                            <table class="erp-table">
                                <thead>
                                    <tr>
                                        <th style="width:24%;">${t('Option ID', '옵션 ID')}</th>
                                        <th style="width:44%;">${t('Option Name', '옵션명')}</th>
                                        <th class="text-right" style="width:16%;">${t('Price ($)', '단가 ($)')}</th>
                                        <th class="text-right" style="width:16%;">${t('Action', '관리')}</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    ${activeList.length === 0 ? `
                                        <tr><td colspan="4" style="text-align:center; padding:22px; color:var(--text-muted);">${t('No sensors or remotes registered for this brand yet.', '등록된 센서/리모컨 옵션이 없습니다.')}</td></tr>
                                    ` : activeList.map((sr) => `
                                        <tr style="${isEditing && editingSensorId === sr.id ? 'background:rgba(37,99,235,0.08);' : ''}">
                                            <td><span class="card-id-code">${escapeHtml(sr.id)}</span></td>
                                            <td>
                                                <input type="text" class="set-sensor-inline-name" data-sid="${escapeHtml(sr.id)}" value="${escapeHtml(sr.name)}" style="width:100%; padding:4px 7px; font-weight:700; border:1px solid var(--border); border-radius:5px;">
                                            </td>
                                            <td class="text-right">
                                                <input type="number" class="set-sensor-inline-price" data-sid="${escapeHtml(sr.id)}" step="1" min="0" value="${Number(sr.price || 0)}" style="width:82px; padding:4px 6px; text-align:right; font-family:var(--font-mono); font-weight:800; color:#1d4ed8; border:1px solid var(--border); border-radius:5px;">
                                            </td>
                                            <td class="text-right" style="white-space:nowrap;">
                                                <button type="button" class="btn-mini" data-edit-sensor="${escapeHtml(sr.id)}" style="margin-right:4px;">${t('Edit', '수정')}</button>
                                                <button type="button" class="btn-mini" data-del-sensor="${escapeHtml(sr.id)}" style="color:#dc2626;">${t('Delete', '삭제')}</button>
                                            </td>
                                        </tr>
                                    `).join('')}
                                </tbody>
                            </table>
                        </div>

                        <div class="table-container" style="padding:14px 16px;">
                            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
                                <div>
                                    <div style="font-size:12px; font-weight:800; color:#0f172a;">${t('LOUVREFLEX — BECKER LED DIMMER OPTION', 'LOUVREFLEX — BECKER 전용 LED 디머 옵션')}</div>
                                    <div style="font-size:11.5px; color:var(--text-muted);">${t('Applied in New Order when LouvreFlex + Becker Motor + LED Dimmer is selected.', 'New Order에서 LouvreFlex + Becker 모터 선택 시 LED Dimmer 체크 시 적용되는 단가입니다.')}</div>
                                </div>
                                <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                                    <input type="text" id="setLouvreDimmerName" value="${escapeHtml(lfDimmer.name || 'Dimmer Option (Becker Exclusive)')}" style="width:240px; padding:5px 8px; font-size:12px; font-weight:700; border:1px solid var(--border); border-radius:5px;">
                                    <div style="display:inline-flex; align-items:center; gap:4px;">
                                        <strong>$</strong>
                                        <input type="number" id="setLouvreDimmerPrice" step="1" min="0" value="${Number(lfDimmer.price ?? 350)}" style="width:84px; padding:5px 7px; text-align:right; font-family:var(--font-mono); font-weight:800; color:#1d4ed8; border:1px solid var(--border); border-radius:5px;">
                                    </div>
                                    <button type="button" class="btn-mini" id="btnSaveLouvreDimmer" style="background:#1d4ed8; color:#fff; border-color:#1d4ed8; font-weight:800;">💾 ${t('Save', '저장')}</button>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            `;
        }

        // Default Sub-view 1: FAA Standard Motors (db.motors — 11 Standard Widths)
        return `
            ${topBarHtml}
            <div class="table-container" style="padding:16px; margin-bottom:16px;">
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
                    <div class="panel-header" style="margin-bottom:0; border-bottom:none;">
                        ${t('FAA STANDARD MOTOR PRICING BY WIDTH ($ Ex-GST)', 'FAA 기본 모터 너비별 단가표 ($ Ex-GST)')} (${faaEntries.length})
                    </div>
                    <div style="display:flex; gap:6px; flex-wrap:wrap;">
                        <button type="button" class="btn-mini" id="btnSaveFaaMotors" style="background:#1d4ed8; color:#fff; border-color:#1d4ed8; font-weight:800;">💾 ${t('Save FAA Motor Prices', 'FAA 모터 단가 저장')}</button>
                        <input type="file" id="setMasterSheetImportMotors" data-master-import="motors" accept=".xlsx,.xls,.csv" style="display:none;">
                        <button type="button" class="btn-mini" data-master-export="motors" style="background:#f0fdfa; color:#0f766e; border-color:#14b8a6; font-weight:800;">📥 ${t('Export (.xlsx)', '추출 (.xlsx)')}</button>
                        <button type="button" class="btn-mini" data-master-import-btn="motors" style="background:#eff6ff; color:#1d4ed8; border-color:#60a5fa; font-weight:800;">📤 ${t('Import', '불러오기')}</button>
                        <button type="button" class="btn-mini" id="btnResetFaaMotorsDefault" style="color:#b45309; border-color:#fcd34d; background:#fffbeb; font-weight:700;">↺ ${t('Reset Defaults', '기본값 복원')}</button>
                    </div>
                </div>
                <p style="font-size:12px; color:var(--text-muted); margin-bottom:12px;">
                    ${t('Applied automatically to all Folding Arm Awnings (Titan Open, Trendy, Family, Basic, Kompakt, Flex) and any product without a model-specific motor override.', '모든 Folding Arm Awning(Titan Open, Trendy, Family, Basic, Kompakt, Flex) 오더의 모터 선택 시 너비별로 자동 가산되는 단가표입니다.')}
                </p>
                <div style="overflow-x:auto;">
                    <table class="erp-table">
                        <thead>
                            <tr>
                                <th style="min-width:90px;">${t('Brand Key', '키 ID')}</th>
                                <th style="min-width:130px;">${t('Brand Name', '브랜드명')}</th>
                                ${FAA_MOTOR_WIDTHS.map(w => `<th class="text-right" style="min-width:68px;">${(w / 1000).toFixed(1)}M<div style="font-size:10px; font-weight:600; color:var(--text-muted);">${w}mm</div></th>`).join('')}
                                <th class="text-right" style="min-width:68px;">${t('Action', '관리')}</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${faaEntries.map(([mk, mv]) => {
                                const prices = Array.isArray(mv.prices) ? mv.prices : [];
                                const isCore = ['ace', 'alpha', 'becker', 'somfy'].includes(mk);
                                return `
                                    <tr>
                                        <td><span class="card-id-code">${escapeHtml(mk)}</span></td>
                                        <td>
                                            <input type="text" class="set-faa-motor-name" data-mkey="${escapeHtml(mk)}" value="${escapeHtml(mv.name || mk)}" style="width:100%; padding:4px 7px; font-weight:800; border:1px solid var(--border); border-radius:5px;">
                                        </td>
                                        ${FAA_MOTOR_WIDTHS.map((w, idx) => `
                                            <td class="text-right">
                                                <input type="number" class="set-faa-motor-price" data-mkey="${escapeHtml(mk)}" data-widx="${idx}" step="1" min="0" value="${Number(prices[idx] ?? prices[0] ?? 0)}" style="width:62px; padding:4px 5px; text-align:right; font-family:var(--font-mono); font-size:12px; font-weight:800; color:#1d4ed8; border:1px solid var(--border); border-radius:5px;">
                                            </td>
                                        `).join('')}
                                        <td class="text-right">
                                            ${isCore
                                                ? `<span style="font-size:11px; color:var(--text-muted); font-weight:600;">${t('Core', '필수')}</span>`
                                                : `<button type="button" class="btn-mini" data-del-faa-motor="${escapeHtml(mk)}" style="color:#dc2626;">${t('Delete', '삭제')}</button>`
                                            }
                                        </td>
                                    </tr>
                                `;
                            }).join('')}
                        </tbody>
                    </table>
                </div>
            </div>

            <div class="table-container" style="padding:14px 16px;">
                <div class="panel-header" style="margin-bottom:10px;">${t('ADD NEW FAA MOTOR BRAND', '신규 FAA 모터 브랜드 추가')}</div>
                <form id="setAddFaaMotorForm" style="display:flex; flex-wrap:wrap; gap:10px; align-items:flex-end;">
                    <div class="field-row" style="min-width:160px;">
                        <label>${t('Brand Key ID', '키 ID (영문소문자)')}</label>
                        <input type="text" id="setNewFaaMotorKey" placeholder="${t('e.g. dooya', '예: dooya')}">
                    </div>
                    <div class="field-row" style="min-width:200px; flex:1;">
                        <label>${t('Brand Display Name', '브랜드 표시명')} <span class="req">*</span></label>
                        <input type="text" id="setNewFaaMotorName" required placeholder="${t('e.g. Dooya', '예: Dooya')}">
                    </div>
                    <div class="field-row" style="width:160px;">
                        <label>${t('Initial Price ($ all widths)', '초기 단가 ($ 전 너비)')}</label>
                        <input type="number" id="setNewFaaMotorPrice" step="1" min="0" value="250" style="font-family:var(--font-mono); font-weight:800;">
                    </div>
                    <button type="submit" class="btn btn-primary" style="padding:8px 16px;">+ ${t('Add Brand', '브랜드 추가')}</button>
                </form>
            </div>
        `;
    }

    // ------------------------------------------------------------
    // 4. Fabrics & Mesh (Live Order Surcharge DB — $/m²)
    // ------------------------------------------------------------
    function renderFabricsTab() {
        const db = (window.ERPPriceDB && window.ERPPriceDB.getDb()) || window.PRICE_CALC_DB || {};
        const stdDict = db.fabrics || {};
        const ozDict = db.oztechFabrics || {};
        const stdEntries = Object.entries(stdDict);
        const ozEntries = Object.entries(ozDict);

        const isOz = fabricDbGroup === 'oztech';
        const activeEntries = isOz ? ozEntries : stdEntries;
        const catOptions = isOz
            ? ['Translucent', 'Blockout']
            : ['Acrylic', 'Canvas', 'Clear PVC', 'Shade Mesh'];

        if (fabricCategoryFilter !== 'ALL' && !catOptions.includes(fabricCategoryFilter)) {
            fabricCategoryFilter = 'ALL';
        }

        const q = String(fabricSearchQuery || '').trim().toLowerCase();
        const filteredEntries = activeEntries.filter(([fk, fv]) => {
            if (fabricCategoryFilter !== 'ALL' && String(fv.category || '') !== fabricCategoryFilter) return false;
            if (q && !fk.toLowerCase().includes(q) && !String(fv.name || '').toLowerCase().includes(q) && !String(fv.category || '').toLowerCase().includes(q)) return false;
            return true;
        });

        const isEditing = Boolean(editingFabricKey && editingFabricKey.group === fabricDbGroup && (isOz ? ozDict[editingFabricKey.key] : stdDict[editingFabricKey.key]));
        const editObj = isEditing ? (isOz ? ozDict[editingFabricKey.key] : stdDict[editingFabricKey.key]) : null;

        const catBadgeColors = {
            'Acrylic': '#2563eb',
            'Canvas': '#d97706',
            'Clear PVC': '#0891b2',
            'Shade Mesh': '#059669',
            'Translucent': '#7c3aed',
            'Blockout': '#334155'
        };

        return `
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:14px; padding:10px 14px; border-radius:10px; background:rgba(37,99,235,0.06); border:1px solid rgba(37,99,235,0.2);">
                <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
                    <button type="button" class="btn ${!isOz ? 'btn-primary' : 'btn-secondary'}" data-fabric-group="standard" style="padding:7px 14px; font-size:12.5px; font-weight:800;">
                        ${t(`Standard Fabrics — FAA / Drop A / Window (${stdEntries.length})`, `일반 원단 — FAA / Drop A / Window (${stdEntries.length}종)`)}
                    </button>
                    <button type="button" class="btn ${isOz ? 'btn-primary' : 'btn-secondary'}" data-fabric-group="oztech" style="padding:7px 14px; font-size:12.5px; font-weight:800;">
                        ${t(`OZTECH Roof Fabrics (${ozEntries.length})`, `OZTECH 전용 원단 (${ozEntries.length}종)`)}
                    </button>
                </div>
                <div style="font-size:11.5px; font-weight:700; color:#1d4ed8;">
                    ⚡ ${t('Live-synced with New Order Surcharge ($/m²) & Supabase Cloud', 'New Order 원단 서차지($/m²) 및 Supabase DB와 실시간 연동')}
                </div>
            </div>

            <div style="display:grid; grid-template-columns:340px 1fr; gap:16px; align-items:start;">
                <!-- Left: Add / Edit Fabric Surcharge Form -->
                <div class="table-container" style="padding:16px;">
                    <div class="panel-header" style="display:flex; justify-content:space-between; align-items:center;">
                        <span>${isEditing
                            ? t(`EDIT FABRIC (${editingFabricKey.key})`, `원단 수정 (${editingFabricKey.key})`)
                            : (isOz
                                ? t('ADD OZTECH FABRIC', 'OZTECH 원단 추가')
                                : t('ADD STANDARD FABRIC', '일반 원단 추가'))
                        }</span>
                        ${isEditing ? `<button type="button" class="btn-mini" id="btnCancelEditFabric">${t('Cancel', '취소')}</button>` : ''}
                    </div>
                    <form id="setAddFabricForm" style="display:flex; flex-direction:column; gap:10px;">
                        <div class="field-row">
                            <label>${t('Category', '카테고리')} <span class="req">*</span></label>
                            <select id="setFabricCategory" required style="padding:8px 10px; border-radius:6px; border:1px solid var(--border);">
                                ${catOptions.map(c => `<option value="${escapeHtml(c)}" ${(editObj && editObj.category === c) ? 'selected' : ''}>${escapeHtml(c)}</option>`).join('')}
                            </select>
                        </div>
                        <div class="field-row">
                            <label>${t('Fabric Name', '원단명')} <span class="req">*</span></label>
                            <input type="text" id="setFabricName" required value="${escapeHtml(editObj ? editObj.name : '')}" placeholder="${isOz ? 'e.g. Ferrari 602' : 'e.g. Docril / Visiontex Plus'}">
                        </div>
                        <div class="field-row">
                            <label>${t('Surcharge ($ / m² Ex-GST)', '서차지 단가 ($ / m²)')} <span class="req">*</span></label>
                            <input type="number" id="setFabricRate" required step="0.5" min="0" value="${editObj ? Number(editObj.rate || 0) : 0}" style="font-weight:800;">
                            <small style="color:var(--text-muted); font-size:11px;">${t('0 = Standard Included ($0/m²). Applied per m² in New Order.', '0 = 기본 포함($0/m²). New Order에서 면적(m²)당 자동 가산됩니다.')}</small>
                        </div>
                        ${isOz ? `
                        <div class="field-row">
                            <label>${t('Fabric Roll Width (mm)', '원단 폭 (mm)')} <span class="req">*</span></label>
                            <input type="number" id="setFabricRollWidth" required step="10" min="500" max="5000" value="${editObj ? Number(editObj.fabricWidth || 3000) : 3000}">
                        </div>
                        ` : ''}
                        <div class="field-row">
                            <label>${t('Key ID (Auto if blank)', '키 ID (미입력 시 자동 생성)')}</label>
                            <input type="text" id="setFabricCode" ${isEditing ? 'readonly style="background:#f1f5f9; color:#64748b;"' : ''} value="${escapeHtml(isEditing ? editingFabricKey.key : '')}" placeholder="${isOz ? 'e.g. oz_ferrari_602' : 'e.g. docril'}">
                        </div>
                        <button type="submit" class="btn btn-primary" style="justify-content:center; margin-top:4px;">
                            ${isEditing ? `💾 ${t('Save Fabric Changes', '수정 내용 저장')}` : `+ ${t('Add Fabric to Order DB', '오더 원단 DB에 추가')}`}
                        </button>
                    </form>
                </div>

                <!-- Right: Live Surcharge Table -->
                <div class="table-container" style="padding:16px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
                        <div class="panel-header" style="margin-bottom:0; border-bottom:none;">
                            ${isOz
                                ? t('OZTECH ROOF FABRICS ($/m²)', 'OZTECH 원단 서차지 목록 ($/m²)')
                                : t('STANDARD FABRICS & MESH ($/m²)', '일반 원단/메쉬 서차지 목록 ($/m²)')
                            } (${filteredEntries.length} / ${activeEntries.length})
                        </div>
                        <div style="display:flex; gap:6px; flex-wrap:wrap;">
                            <button type="button" class="btn-mini" id="btnSaveAllFabricRates" style="background:#1d4ed8; color:#fff; border-color:#1d4ed8; font-weight:800;">💾 ${t('Save All Rates', '전체 서차지 저장')}</button>
                            <input type="file" id="setMasterSheetImportFabrics" data-master-import="fabrics" accept=".xlsx,.xls,.csv" style="display:none;">
                            <button type="button" class="btn-mini" data-master-export="fabrics" style="background:#f0fdfa; color:#0f766e; border-color:#14b8a6; font-weight:800;">📥 ${t('Export (.xlsx)', '추출 (.xlsx)')}</button>
                            <button type="button" class="btn-mini" data-master-import-btn="fabrics" style="background:#eff6ff; color:#1d4ed8; border-color:#60a5fa; font-weight:800;">📤 ${t('Import', '불러오기')}</button>
                            <button type="button" class="btn-mini" id="btnResetDefaultFabrics" style="color:#b45309; border-color:#fcd34d; background:#fffbeb; font-weight:700;">↺ ${t('Reset Defaults', '기본값 복원')}</button>
                        </div>
                    </div>

                    <!-- Category Filter Pills + Search -->
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
                        <div style="display:flex; gap:5px; flex-wrap:wrap;">
                            ${['ALL', ...catOptions].map(cat => `
                                <button type="button" class="btn-mini" data-fabric-cat="${escapeHtml(cat)}" style="${fabricCategoryFilter === cat ? 'background:#1e293b; color:#fff; border-color:#1e293b; font-weight:800;' : 'font-weight:700;'}">
                                    ${cat === 'ALL' ? t('All', '전체') : escapeHtml(cat)}
                                </button>
                            `).join('')}
                        </div>
                        <input type="text" id="setFabricSearchInput" value="${escapeHtml(fabricSearchQuery)}" placeholder="${t('Search fabric name...', '원단명 검색...')}" style="padding:5px 10px; border:1px solid var(--border); border-radius:6px; font-size:12px; min-width:180px;">
                    </div>

                    <div style="max-height:540px; overflow-y:auto;">
                        <table class="erp-table">
                            <thead>
                                <tr>
                                    <th style="width:18%;">${t('Category', '카테고리')}</th>
                                    <th>${t('Fabric Name', '원단명')}</th>
                                    ${isOz ? `<th class="text-right" style="width:16%;">${t('Roll Width (mm)', '원단폭 (mm)')}</th>` : ''}
                                    <th class="text-right" style="width:20%;">${t('Surcharge ($/m²)', '서차지 ($/m²)')}</th>
                                    <th class="text-right" style="width:16%;">${t('Action', '관리')}</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${filteredEntries.map(([fk, fv]) => {
                                    const badgeCol = catBadgeColors[fv.category] || '#475569';
                                    const rateVal = Number(fv.rate || 0);
                                    return `
                                    <tr style="${isEditing && editingFabricKey.key === fk ? 'background:rgba(37,99,235,0.08);' : ''}">
                                        <td>
                                            <span style="display:inline-block; padding:2px 8px; border-radius:999px; font-size:11px; font-weight:800; background:${badgeCol}18; color:${badgeCol};">
                                                ${escapeHtml(fv.category || '-')}
                                            </span>
                                        </td>
                                        <td>
                                            <strong>${escapeHtml(fv.name || fk)}</strong>
                                            <div style="font-size:10.5px; color:var(--text-muted); font-family:var(--font-mono);">${escapeHtml(fk)}</div>
                                        </td>
                                        ${isOz ? `
                                        <td class="text-right">
                                            <input type="number" class="set-fabric-inline-width" data-fabric-key="${escapeHtml(fk)}" step="10" min="500" max="5000" value="${Number(fv.fabricWidth || 3000)}" style="width:76px; padding:4px 6px; text-align:right; font-family:var(--font-mono); font-weight:700; border:1px solid var(--border); border-radius:5px;">
                                        </td>
                                        ` : ''}
                                        <td class="text-right">
                                            <div style="display:inline-flex; align-items:center; gap:4px; justify-content:flex-end;">
                                                <span style="font-size:12px; font-weight:800; color:${rateVal > 0 ? '#1d4ed8' : '#64748b'};">+$</span>
                                                <input type="number" class="set-fabric-inline-rate" data-fabric-key="${escapeHtml(fk)}" step="0.5" min="0" value="${rateVal}" style="width:70px; padding:4px 6px; text-align:right; font-family:var(--font-mono); font-weight:800; color:${rateVal > 0 ? '#1d4ed8' : 'var(--text)'}; border:1px solid var(--border); border-radius:5px;">
                                                <span style="font-size:11px; color:var(--text-muted);">/m²</span>
                                            </div>
                                        </td>
                                        <td class="text-right" style="white-space:nowrap;">
                                            <button type="button" class="btn-mini" data-edit-fabric="${escapeHtml(fk)}" style="margin-right:4px;">${t('Edit', '수정')}</button>
                                            <button type="button" class="btn-mini" data-del-fabric="${escapeHtml(fk)}" style="color:#dc2626;">${t('Delete', '삭제')}</button>
                                        </td>
                                    </tr>
                                `;
                                }).join('') || `<tr><td colspan="${isOz ? 5 : 4}" style="text-align:center; padding:20px; color:var(--text-muted);">${t('No matching fabrics.', '검색된 원단이 없습니다.')}</td></tr>`}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        `;
    }

    // ------------------------------------------------------------
    // 5. BOM Auto-Deduction Rules per Product
    // ------------------------------------------------------------
    function renderBomTab(settings) {
        const bomRecipes = settings.bomRecipes || {};
        const prodList = ['FAA', 'WA', 'OZTECH', 'Genius', 'TruScreen', 'Louvre'];
        const currentRules = bomRecipes[selectedBomProduct] || [];
        const formulaOpts = getFormulaOptions();

        return `
            <div class="toolbar" style="margin-bottom:14px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
                <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                    <strong style="font-size:13px;">${t('Select Product BOM Recipe:', '품목별 BOM 레시피 선택:')}</strong>
                    ${prodList.map(p => `
                        <button type="button" class="btn-mini" data-bom-prod="${p}"
                            style="font-weight:800;padding:6px 12px;${selectedBomProduct === p ? 'background:#2563eb;color:#fff;border-color:#2563eb;' : ''}">
                            ${p} (${(bomRecipes[p] || []).length} rules)
                        </button>
                    `).join('')}
                </div>
                <span style="font-size:12px;color:#64748b;">${t('Parts are automatically deducted from Inventory according to these rules when a Job Sheet is generated.', '작업지시서(Job Sheet) 생성 시 아래 규칙에 따라 재고(Inventory)에서 자동 차감됩니다.')}</span>
            </div>

            <div style="display:grid;grid-template-columns:1fr 1.6fr;gap:16px;">
                <div class="table-container" style="padding:16px;">
                    <div class="panel-header">ADD BOM RULE FOR [${selectedBomProduct}]</div>
                    <form id="setAddBomForm" style="display:flex;flex-direction:column;gap:10px;">
                        <div class="field-row">
                            <label>Part SKU <span class="req">*</span></label>
                            <input type="text" id="setBomSku" required placeholder="${t('e.g. EXT-CAS-135', '예: EXT-CAS-135')}">
                        </div>
                        <div class="field-row">
                            <label>Part Label <span class="req">*</span></label>
                            <input type="text" id="setBomLabel" required placeholder="${t('e.g. Full Cassette Profile (m)', '예: Full Cassette Profile (m)')}">
                        </div>
                        <div class="field-row">
                            <label>Formula Type</label>
                            <select id="setBomFormula" class="form-select">
                                ${formulaOpts.map(fo => `<option value="${fo.value}">${escapeHtml(fo.label)}</option>`).join('')}
                            </select>
                        </div>
                        <div class="field-row">
                            <label>${t('Multiplier', 'Multiplier (계수)')}</label>
                            <input type="number" step="0.01" id="setBomMult" value="1.00">
                        </div>
                        <button type="submit" class="btn btn-primary" style="justify-content:center;">+ ${t(`Add [${selectedBomProduct}] BOM Rule`, `[${selectedBomProduct}] BOM 차감 규칙 추가`)}</button>
                    </form>
                </div>

                <div class="table-container" style="padding:16px;">
                    <div class="panel-header">[${selectedBomProduct}] ACTIVE BOM DEDUCTION RULES (${currentRules.length})</div>
                    <table class="erp-table">
                        <thead>
                            <tr>
                                <th>Target Inventory SKU</th>
                                <th>Component Description</th>
                                <th>Calculation Formula</th>
                                <th class="text-right">Multiplier</th>
                                <th class="text-right">Action</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${currentRules.map((r, idx) => `
                                <tr>
                                    <td><span class="card-id-code">${escapeHtml(r.sku)}</span></td>
                                    <td><strong>${escapeHtml(r.label)}</strong></td>
                                    <td><span class="badge" style="background:#f1f5f9;color:#334155;">${escapeHtml(r.formula)}</span></td>
                                    <td class="text-right money-val">× ${Number(r.multiplier || 1).toFixed(2)}</td>
                                    <td class="text-right">
                                        <button type="button" class="btn-mini" data-del-bom="${idx}" style="color:#dc2626;">${t('Delete', '삭제')}</button>
                                    </td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
            </div>
        `;
    }

    // ------------------------------------------------------------
    // 6. Upgrade Management (UG001 ~ UG133 — Used in Orders > Others)
    // ------------------------------------------------------------
    function getUpgradeCatalogList() {
        if (window.ERPUpgradeCatalog && typeof window.ERPUpgradeCatalog.getAll === 'function') {
            return window.ERPUpgradeCatalog.getAll();
        }
        return [];
    }

    function filterUpgradeItems(items) {
        const q = String(upgradeSearchQuery || '').trim().toLowerCase();
        return (items || []).filter(it => {
            if (upgradeStatusFilter !== 'ALL' && it.status !== upgradeStatusFilter) return false;
            if (q) {
                const hay = `${it.upgrade_no || ''} ${it.name || ''} ${it.status || ''}`.toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });
    }

    function fmtUpgradePrice4(val) {
        const n = Number(val);
        if (!Number.isFinite(n)) return '0.0000';
        return n.toLocaleString('en-AU', { minimumFractionDigits: 4, maximumFractionDigits: 4 });
    }

    function renderUpgradeTableRowsHtml(filtered) {
        if (!filtered || filtered.length === 0) {
            return `<tr><td colspan="7" style="text-align:center;padding:28px;color:#64748b;font-weight:600;">${t('No upgrade items match your filter.', '검색 조건에 맞는 업그레이드 항목이 없습니다.')}</td></tr>`;
        }
        return filtered.map(it => {
            const isAct = it.status === 'Active';
            const isEditingRow = editingUpgradeNo && editingUpgradeNo === it.upgrade_no;
            const wpColor = Number(it.whole_price) < 0 ? '#dc2626' : '#0f172a';
            const rpColor = Number(it.retail_price) < 0 ? '#dc2626' : '#1e40af';
            return `
                <tr style="${isEditingRow ? 'background:#eff6ff;' : ''}">
                    <td style="font-family:'JetBrains Mono','Consolas',monospace;font-weight:800;white-space:nowrap;">
                        <span style="display:inline-block;padding:2px 8px;border-radius:5px;background:#eef2ff;color:#1e40af;border:1px solid #c7d2fe;">${escapeHtml(it.upgrade_no)}</span>
                    </td>
                    <td style="font-weight:700;color:#0f172a;">${escapeHtml(it.name)}</td>
                    <td style="text-align:right;font-family:'JetBrains Mono','Consolas',monospace;font-weight:700;color:${wpColor};white-space:nowrap;">$${fmtUpgradePrice4(it.whole_price)}</td>
                    <td style="text-align:right;font-family:'JetBrains Mono','Consolas',monospace;font-weight:700;color:${rpColor};white-space:nowrap;">$${fmtUpgradePrice4(it.retail_price)}</td>
                    <td style="text-align:center;white-space:nowrap;">
                        <button type="button" class="btn-mini set-upg-toggle-status" data-upg-no="${escapeHtml(it.upgrade_no)}" title="${t('Click to toggle Active / Inactive', '클릭하여 Active / Inactive 전환')}" style="font-weight:800;border-radius:999px;padding:2px 10px;background:${isAct ? '#dcfce7' : '#f1f5f9'};color:${isAct ? '#15803d' : '#64748b'};border:1px solid ${isAct ? '#86efac' : '#cbd5e1'};cursor:pointer;">
                            ${escapeHtml(it.status)}
                        </button>
                    </td>
                    <td style="text-align:center;font-size:11.5px;color:#64748b;white-space:nowrap;">${escapeHtml(it.updated_at || '-')}</td>
                    <td style="text-align:right;white-space:nowrap;">
                        <button type="button" class="btn-mini set-upg-edit-btn" data-upg-no="${escapeHtml(it.upgrade_no)}" style="background:#eff6ff;color:#1d4ed8;border-color:#93c5fd;font-weight:700;margin-right:4px;">
                            ${t('Edit', '수정')}
                        </button>
                        <button type="button" class="btn-mini set-upg-del-btn" data-upg-no="${escapeHtml(it.upgrade_no)}" style="background:#fef2f2;color:#dc2626;border-color:#fecaca;font-weight:700;">
                            ${t('Delete', '삭제')}
                        </button>
                    </td>
                </tr>
            `;
        }).join('');
    }

    function renderUpgradesTab() {
        const allItems = getUpgradeCatalogList();
        const activeCount = allItems.filter(i => i.status === 'Active').length;
        const inactiveCount = allItems.length - activeCount;
        const filtered = filterUpgradeItems(allItems);
        const editTarget = editingUpgradeNo ? allItems.find(i => i.upgrade_no === editingUpgradeNo) : null;
        const nextAutoNo = (window.ERPUpgradeCatalog && typeof window.ERPUpgradeCatalog.generateNextUpgradeNo === 'function')
            ? window.ERPUpgradeCatalog.generateNextUpgradeNo(allItems)
            : `UG${String(allItems.length + 1).padStart(3, '0')}`;

        return `
            <div style="display:flex;flex-direction:column;gap:14px;">
                <!-- Header & Summary Strip -->
                <div class="panel-card" style="background:#fff;border:1px solid #cbd5e1;border-radius:10px;padding:14px 16px;">
                    <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;">
                        <div>
                            <h3 style="margin:0;font-size:15.5px;font-weight:800;color:#0f172a;">
                                ${t('Upgrade Management (Orders → Others Items)', 'Upgrade Management (오더 입력 → Others 품목 관리)')}
                            </h3>
                            <p style="margin:3px 0 0;font-size:12px;color:#64748b;">
                                ${t('Master list of Upgrades, Sensors, Packing, Brackets & Extra Charges. Active items appear directly under Orders → New Order → Others.', '업그레이드, 센서, 포장, 브라켓, 추가 비용 마스터 리스트입니다. Active 항목은 [Orders → New Order → Others]에서 즉시 선택할 수 있습니다.')}
                            </p>
                        </div>
                        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                            <span style="padding:5px 10px;border-radius:6px;background:#eff6ff;color:#1e40af;border:1px solid #bfdbfe;font-size:12px;font-weight:800;">
                                ${t('Total', '전체')}: ${allItems.length}
                            </span>
                            <span style="padding:5px 10px;border-radius:6px;background:#dcfce7;color:#15803d;border:1px solid #86efac;font-size:12px;font-weight:800;">
                                Active: ${activeCount}
                            </span>
                            <span style="padding:5px 10px;border-radius:6px;background:#f1f5f9;color:#475569;border:1px solid #cbd5e1;font-size:12px;font-weight:800;">
                                Inactive: ${inactiveCount}
                            </span>
                        </div>
                    </div>
                </div>

                <!-- Add / Edit Upgrade Form Card -->
                <div class="panel-card" style="background:${editTarget ? '#eff6ff' : '#ffffff'};border:1.5px solid ${editTarget ? '#3b82f6' : '#cbd5e1'};border-radius:10px;padding:14px 16px;">
                    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
                        <strong style="font-size:13.5px;color:${editTarget ? '#1e40af' : '#0f172a'};">
                            ${editTarget
                                ? t(`Edit Upgrade Item: ${editTarget.upgrade_no}`, `업그레이드 항목 수정: ${editTarget.upgrade_no}`)
                                : t('+ Add New Upgrade Item', '+ 신규 업그레이드 항목 추가')}
                        </strong>
                        ${editTarget ? `<button type="button" class="btn-mini" id="setUpgCancelEditBtn" style="background:#fff;color:#475569;">${t('Cancel Edit', '수정 취소')}</button>` : ''}
                    </div>
                    <form id="setUpgradeForm" style="display:grid;grid-template-columns:130px 2.4fr 150px 150px 120px auto;gap:10px;align-items:end;">
                        <div>
                            <label style="display:block;font-size:11px;font-weight:700;color:#475569;margin-bottom:4px;">Upgrade No. *</label>
                            <input type="text" id="setUpgNo" required value="${escapeHtml(editTarget ? editTarget.upgrade_no : nextAutoNo)}" ${editTarget ? 'readonly' : ''} style="width:100%;padding:7px 10px;border:1px solid #cbd5e1;border-radius:6px;font-size:13px;font-family:'JetBrains Mono','Consolas',monospace;font-weight:800;background:${editTarget ? '#f1f5f9' : '#fff'};">
                        </div>
                        <div>
                            <label style="display:block;font-size:11px;font-weight:700;color:#475569;margin-bottom:4px;">Upgrade Name *</label>
                            <input type="text" id="setUpgName" required value="${escapeHtml(editTarget ? editTarget.name : '')}" placeholder="${t('e.g. Upgrade to Somfy 5 Channel Remote Controller', '예: Upgrade to Somfy 5 Channel Remote Controller')}" style="width:100%;padding:7px 10px;border:1px solid #cbd5e1;border-radius:6px;font-size:13px;">
                        </div>
                        <div>
                            <label style="display:block;font-size:11px;font-weight:700;color:#475569;margin-bottom:4px;">Whole Price ($)</label>
                            <input type="number" step="0.0001" id="setUpgWholePrice" value="${editTarget ? Number(editTarget.whole_price).toFixed(4) : '0.0000'}" style="width:100%;padding:7px 10px;border:1px solid #cbd5e1;border-radius:6px;font-size:13px;font-family:'JetBrains Mono','Consolas',monospace;text-align:right;">
                        </div>
                        <div>
                            <label style="display:block;font-size:11px;font-weight:700;color:#475569;margin-bottom:4px;">Retail Price ($)</label>
                            <input type="number" step="0.0001" id="setUpgRetailPrice" value="${editTarget ? Number(editTarget.retail_price).toFixed(4) : '0.0000'}" style="width:100%;padding:7px 10px;border:1px solid #cbd5e1;border-radius:6px;font-size:13px;font-family:'JetBrains Mono','Consolas',monospace;text-align:right;">
                        </div>
                        <div>
                            <label style="display:block;font-size:11px;font-weight:700;color:#475569;margin-bottom:4px;">Status</label>
                            <select id="setUpgStatus" class="form-select" style="width:100%;padding:7px 8px;font-size:13px;font-weight:700;">
                                <option value="Active" ${(!editTarget || editTarget.status === 'Active') ? 'selected' : ''}>Active</option>
                                <option value="Inactive" ${(editTarget && editTarget.status === 'Inactive') ? 'selected' : ''}>Inactive</option>
                            </select>
                        </div>
                        <div>
                            <button type="submit" class="btn btn-primary" style="padding:8px 16px;font-size:13px;font-weight:800;white-space:nowrap;">
                                ${editTarget ? t('Update Item', '수정 저장') : t('+ Add Upgrade', '+ 항목 추가')}
                            </button>
                        </div>
                    </form>
                </div>

                <!-- Search, Filter, Export / Import Toolbar + Table -->
                <div class="panel-card" style="background:#fff;border:1px solid #cbd5e1;border-radius:10px;padding:14px 16px;">
                    <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:12px;">
                        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;flex:1;min-width:260px;">
                            <input type="text" id="setUpgSearchInput" value="${escapeHtml(upgradeSearchQuery)}" placeholder="${t('Search by Upgrade No. (UG001...) or Upgrade Name...', 'Upgrade No. (UG001...) 또는 품목명 검색...')}" style="flex:1;min-width:220px;max-width:420px;padding:7px 12px;border:1px solid #cbd5e1;border-radius:6px;font-size:13px;">
                            <select id="setUpgStatusFilter" class="form-select" style="padding:7px 10px;font-size:12.5px;font-weight:700;">
                                <option value="ALL" ${upgradeStatusFilter === 'ALL' ? 'selected' : ''}>${t('All Status', '전체 상태')}</option>
                                <option value="Active" ${upgradeStatusFilter === 'Active' ? 'selected' : ''}>Active</option>
                                <option value="Inactive" ${upgradeStatusFilter === 'Inactive' ? 'selected' : ''}>Inactive</option>
                            </select>
                            <span id="setUpgFilteredCount" style="font-size:12px;font-weight:700;color:#475569;">
                                ${t(`Showing ${filtered.length} of ${allItems.length}`, `${allItems.length}건 중 ${filtered.length}건 표시`)}
                            </span>
                        </div>
                        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                            <button type="button" class="btn btn-secondary" id="setBtnExportUpgrades" style="padding:6px 12px;font-size:12px;font-weight:700;">
                                📤 ${t('Export Excel', '엑셀 내보내기')}
                            </button>
                            <button type="button" class="btn btn-secondary" id="setBtnImportUpgrades" style="padding:6px 12px;font-size:12px;font-weight:700;">
                                📥 ${t('Import Excel/CSV', '엑셀/CSV 가져오기')}
                            </button>
                            <input type="file" id="setUpgImportFileInput" accept=".xlsx,.xls,.csv" style="display:none;">
                            <button type="button" class="btn btn-secondary" id="setBtnResetUpgrades" style="padding:6px 12px;font-size:12px;font-weight:700;color:#b45309;border-color:#fcd34d;background:#fffbeb;">
                                🔄 ${t('Restore Default 133', '기본 133개 복원')}
                            </button>
                        </div>
                    </div>

                    <div class="table-container" style="max-height:540px;overflow-y:auto;border:1px solid #e2e8f0;border-radius:8px;">
                        <table class="erp-table" style="font-size:12.5px;margin:0;">
                            <thead style="position:sticky;top:0;z-index:2;background:#f8fafc;">
                                <tr>
                                    <th style="width:110px;">Upgrade No.</th>
                                    <th>Upgrade Name</th>
                                    <th class="text-right" style="width:140px;">Whole Price</th>
                                    <th class="text-right" style="width:140px;">Retail Price</th>
                                    <th class="text-center" style="width:105px;">Status</th>
                                    <th class="text-center" style="width:120px;">Update Date</th>
                                    <th class="text-right" style="width:130px;">Action</th>
                                </tr>
                            </thead>
                            <tbody id="setUpgradesTableBody">
                                ${renderUpgradeTableRowsHtml(filtered)}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        `;
    }

    function exportUpgradesSheet() {
        const list = getUpgradeCatalogList();
        const aoa = [
            ['Upgrade No.', 'Upgrade Name', 'Whole Price', 'Retail Price', 'Status', 'Update Date'],
            ...list.map(it => [
                it.upgrade_no,
                it.name,
                Number(it.whole_price || 0),
                Number(it.retail_price || 0),
                it.status || 'Active',
                it.updated_at || ''
            ])
        ];
        const dateTag = new Date().toISOString().slice(0, 10);
        const savedFile = downloadSingleSheetWorkbook(aoa, 'Upgrade List', `GSWORLD_Upgrade_List_${dateTag}`, [14, 52, 16, 16, 12, 16]);
        statusMessage = t(
            `Exported ${list.length} Upgrade items to ${savedFile}.`,
            `업그레이드 품목 ${list.length}개를 ${savedFile}로 내보냈습니다.`
        );
        render();
    }

    async function importUpgradesSheet(file) {
        if (!file || !window.ERPUpgradeCatalog) return;
        try {
            const aoa = await readFirstSheetAoAFromFile(file);
            if (!Array.isArray(aoa) || aoa.length < 2) {
                alert(t('The selected file has no valid Upgrade rows.', '선택한 파일에 유효한 업그레이드 데이터가 없습니다.'));
                return;
            }
            const todayStr = new Date().toISOString().slice(0, 10);
            const imported = [];
            for (let i = 1; i < aoa.length; i++) {
                const r = aoa[i] || [];
                const upgNo = String(r[0] || '').trim().toUpperCase();
                const name = String(r[1] || '').trim();
                if (!upgNo && !name) continue;
                const wp = parsePriceCellValue(r[2]);
                const rp = parsePriceCellValue(r[3]);
                const statusRaw = String(r[4] || 'Active').trim();
                const updDate = String(r[5] || todayStr).trim();
                imported.push(window.ERPUpgradeCatalog.normalizeUpgradeItem({
                    upgrade_no: upgNo || `UG${String(imported.length + 1).padStart(3, '0')}`,
                    name: name || upgNo,
                    whole_price: isNaN(wp) ? 0 : wp,
                    retail_price: isNaN(rp) ? 0 : rp,
                    status: statusRaw,
                    updated_at: updDate
                }, imported.length + 1));
            }
            if (imported.length === 0) {
                alert(t('No valid Upgrade rows found in the file.', '유효한 업그레이드 행을 찾지 못했습니다.'));
                return;
            }
            await window.ERPUpgradeCatalog.saveAll(imported, { source: 'settings-import', syncCloud: true });
            editingUpgradeNo = null;
            statusMessage = t(
                `Imported ${imported.length} Upgrade items and synced to Supabase DB!`,
                `업그레이드 품목 ${imported.length}개가 반영되어 Supabase DB에 동기화되었습니다!`
            );
            render();
        } catch (err) {
            alert(t('Failed to import Upgrade sheet: ' + err.message, '업그레이드 시트 가져오기 오류: ' + err.message));
        }
    }

    // ------------------------------------------------------------
    // 6. Part Management (Order Brackets & Extras DB + Spare Parts Sales Catalog)
    // ------------------------------------------------------------
    function getPartCatalogList() {
        if (window.ERPPartCatalog && typeof window.ERPPartCatalog.getAll === 'function') {
            return window.ERPPartCatalog.getAll();
        }
        return [];
    }

    function filterPartCatalogItems(items) {
        const q = String(partSearchQuery || '').trim().toLowerCase();
        return (items || []).filter(it => {
            if (partStatusFilter !== 'ALL' && it.status !== partStatusFilter) return false;
            if (q) {
                const hay = `${it.part_no || ''} ${it.name || ''} ${it.status || ''}`.toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });
    }

    function renderPartCatalogRowsHtml(filtered) {
        if (!filtered || filtered.length === 0) {
            return `<tr><td colspan="7" style="text-align:center;padding:28px;color:#64748b;font-weight:600;">${t('No parts match your filter.', '검색 조건에 맞는 파트 항목이 없습니다.')}</td></tr>`;
        }
        return filtered.map(it => {
            const isAct = it.status === 'Active';
            const isEditingRow = editingPartNo && String(editingPartNo) === String(it.part_no);
            return `
                <tr style="${isEditingRow ? 'background:#eff6ff;' : ''}">
                    <td style="font-family:'JetBrains Mono','Consolas',monospace;font-weight:800;white-space:nowrap;">
                        <span style="display:inline-block;padding:2px 8px;border-radius:5px;background:#eef2ff;color:#1e40af;border:1px solid #c7d2fe;">#${escapeHtml(it.part_no)}</span>
                    </td>
                    <td style="font-weight:700;color:#0f172a;">${escapeHtml(it.name)}</td>
                    <td style="text-align:right;font-family:'JetBrains Mono','Consolas',monospace;font-weight:700;color:#0f172a;white-space:nowrap;">$${Number(it.whole_price || 0).toLocaleString('en-AU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                    <td style="text-align:right;font-family:'JetBrains Mono','Consolas',monospace;font-weight:700;color:#1e40af;white-space:nowrap;">$${Number(it.retail_price || 0).toLocaleString('en-AU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                    <td style="text-align:center;white-space:nowrap;">
                        <button type="button" class="btn-mini set-part-toggle-status" data-part-no="${escapeHtml(it.part_no)}" style="font-weight:800;border-radius:999px;padding:2px 10px;background:${isAct ? '#dcfce7' : '#f1f5f9'};color:${isAct ? '#15803d' : '#64748b'};border:1px solid ${isAct ? '#86efac' : '#cbd5e1'};cursor:pointer;">
                            ${escapeHtml(it.status)}
                        </button>
                    </td>
                    <td style="text-align:center;font-size:11.5px;color:#64748b;white-space:nowrap;">${escapeHtml(it.updated_at || '-')}</td>
                    <td style="text-align:right;white-space:nowrap;">
                        <button type="button" class="btn-mini set-part-edit-btn" data-part-no="${escapeHtml(it.part_no)}" style="background:#eff6ff;color:#1d4ed8;border-color:#93c5fd;font-weight:700;margin-right:4px;">${t('Edit', '수정')}</button>
                        <button type="button" class="btn-mini set-part-del-btn" data-part-no="${escapeHtml(it.part_no)}" style="background:#fef2f2;color:#dc2626;border-color:#fecaca;font-weight:700;">${t('Delete', '삭제')}</button>
                    </td>
                </tr>
            `;
        }).join('');
    }

    function exportPartsCatalogSheet() {
        const list = getPartCatalogList();
        const dateTag = new Date().toISOString().slice(0, 10);
        const aoa = [['Part No.', 'Part Name', 'Whole Price', 'Retail Price', 'Status', 'Updated']];
        list.forEach(it => {
            aoa.push([it.part_no, it.name, Number(it.whole_price || 0), Number(it.retail_price || 0), it.status || 'Active', it.updated_at || '']);
        });
        const f = downloadSingleSheetWorkbook(aoa, 'Part List', `GSWORLD_Part_List_${dateTag}`, [12, 52, 16, 16, 12, 14]);
        statusMessage = t(`Exported Part List (${list.length} items): ${f}`, `파트 리스트 ${list.length}개 추출 완료: ${f}`);
        render();
    }

    async function importPartsCatalogSheet(file) {
        if (!file || !window.ERPPartCatalog) return;
        try {
            const aoa = await readFirstSheetAoAFromFile(file);
            if (!Array.isArray(aoa) || aoa.length < 2) {
                alert(t('No data rows found in sheet.', '시트에 데이터 행이 없습니다.'));
                return;
            }
            const hdr = (aoa[0] || []).map(c => String(c || '').trim().toLowerCase());
            let idxNo = hdr.findIndex(h => h.includes('no') || h.includes('code') || h.includes('sku'));
            let idxName = hdr.findIndex(h => h.includes('name') || h.includes('desc'));
            if (idxName === idxNo) idxName = 1;
            let idxWhole = hdr.findIndex(h => h.includes('whole') || h.includes('trade'));
            let idxRetail = hdr.findIndex(h => h.includes('retail') || h.includes('rrp'));
            let idxStatus = hdr.findIndex(h => h.includes('status'));
            if (idxNo < 0) idxNo = 0;
            if (idxName < 0) idxName = 1;
            if (idxWhole < 0) idxWhole = 2;
            if (idxRetail < 0) idxRetail = 3;

            const todayAu = (() => {
                const d = new Date();
                return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
            })();
            const imported = [];
            for (let i = 1; i < aoa.length; i++) {
                const r = aoa[i] || [];
                const name = String(r[idxName] ?? '').trim();
                if (!name) continue;
                const noRaw = String(r[idxNo] ?? (imported.length + 1)).trim();
                const wp = parsePriceCellValue(r[idxWhole]);
                const rp = parsePriceCellValue(r[idxRetail]);
                imported.push(window.ERPPartCatalog.normalizePartItem({
                    part_no: noRaw,
                    name,
                    whole_price: isNaN(wp) ? 0 : wp,
                    retail_price: isNaN(rp) ? 0 : rp,
                    status: idxStatus >= 0 ? String(r[idxStatus] ?? 'Active') : 'Active',
                    updated_at: todayAu
                }, imported.length + 1));
            }
            if (!imported.length) return alert(t('No valid part rows found.', '유효한 파트 행이 없습니다.'));
            await window.ERPPartCatalog.saveAll(imported, { source: 'settings-parts', syncCloud: true });
            editingPartNo = null;
            statusMessage = t(`Imported ${imported.length} Parts & synced to Orders → Parts!`, `파트 ${imported.length}개 항목을 가져와 New Order → Parts에 반영했습니다!`);
            render();
        } catch (err) {
            alert(t('Failed to import Part sheet: ' + err.message, '파트 시트 가져오기 오류: ' + err.message));
        }
    }

    function renderPartsTab() {
        const db = (window.ERPPriceDB && window.ERPPriceDB.getDb()) || window.PRICE_CALC_DB || {};
        const faaBrackets = Array.isArray(db.bracketsAndExtras) ? db.bracketsAndExtras : [];
        const geniusBrackets = Array.isArray(db.geniusBrackets) ? db.geniusBrackets : [];
        const totalBrackets = faaBrackets.length + geniusBrackets.length;
        const catalogItems = getPartCatalogList();

        const topBarHtml = `
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-bottom:14px; padding:10px 14px; border-radius:10px; background:rgba(37,99,235,0.06); border:1px solid rgba(37,99,235,0.2);">
                <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
                    <button type="button" class="btn ${partSubView === 'parts_catalog' ? 'btn-primary' : 'btn-secondary'}" data-part-subview="parts_catalog" style="padding:7px 14px; font-size:12.5px; font-weight:800;">
                        ${t(`1. Part List — Orders > Parts (${catalogItems.length})`, `1. 파트 리스트 — Orders > Parts (${catalogItems.length}종)`)}
                    </button>
                    <button type="button" class="btn ${partSubView === 'brackets_extras' ? 'btn-primary' : 'btn-secondary'}" data-part-subview="brackets_extras" style="padding:7px 14px; font-size:12.5px; font-weight:800;">
                        ${t(`2. Order Brackets & Extras DB (${totalBrackets})`, `2. 오더 브라켓 & 부자재 단가 DB (${totalBrackets}종)`)}
                    </button>
                </div>
                <div style="font-size:11.5px; font-weight:700; color:#1d4ed8;">
                    ⚡ ${t('Live-synced with New Order → Parts, Brackets/Extras & Supabase Cloud', 'New Order → Parts / 브라켓 단가 및 Supabase DB와 실시간 연동')}
                </div>
            </div>
        `;

        if (partSubView === 'parts_catalog') {
            const activeCount = catalogItems.filter(i => i.status === 'Active').length;
            const inactiveCount = catalogItems.length - activeCount;
            const filtered = filterPartCatalogItems(catalogItems);
            const editTarget = editingPartNo ? catalogItems.find(i => String(i.part_no) === String(editingPartNo)) : null;
            const nextAutoNo = (window.ERPPartCatalog && typeof window.ERPPartCatalog.generateNextPartNo === 'function')
                ? window.ERPPartCatalog.generateNextPartNo(catalogItems)
                : String(catalogItems.length + 1);

            return `
                ${topBarHtml}
                <div style="display:flex;flex-direction:column;gap:14px;">
                    <div class="panel-card" style="background:#fff;border:1px solid #cbd5e1;border-radius:10px;padding:14px 16px;">
                        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;">
                            <div>
                                <h3 style="margin:0;font-size:15.5px;font-weight:800;color:#0f172a;">
                                    ${t('Part Management (Orders → Parts Items)', 'Part Management (오더 입력 → Parts 품목 관리)')}
                                </h3>
                                <p style="margin:3px 0 0;font-size:12px;color:#64748b;">
                                    ${t('Master list of Spare Parts (Part No. 1 ~ 760). Active items appear directly under Orders → New Order → Parts.', '스페어 파트 마스터 리스트(Part No. 1 ~ 760)입니다. Active 항목은 [Orders → New Order → Parts]에서 즉시 선택할 수 있습니다.')}
                                </p>
                            </div>
                            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                                <span style="padding:5px 10px;border-radius:6px;background:#eff6ff;color:#1e40af;border:1px solid #bfdbfe;font-size:12px;font-weight:800;">
                                    ${t('Total', '전체')}: ${catalogItems.length}
                                </span>
                                <span style="padding:5px 10px;border-radius:6px;background:#dcfce7;color:#15803d;border:1px solid #86efac;font-size:12px;font-weight:800;">
                                    Active: ${activeCount}
                                </span>
                                <span style="padding:5px 10px;border-radius:6px;background:#f1f5f9;color:#475569;border:1px solid #cbd5e1;font-size:12px;font-weight:800;">
                                    Inactive: ${inactiveCount}
                                </span>
                            </div>
                        </div>
                    </div>

                    <div class="panel-card" style="background:${editTarget ? '#eff6ff' : '#ffffff'};border:1.5px solid ${editTarget ? '#3b82f6' : '#cbd5e1'};border-radius:10px;padding:14px 16px;">
                        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
                            <strong style="font-size:13.5px;color:${editTarget ? '#1e40af' : '#0f172a'};">
                                ${editTarget ? t(`Edit Part Item: #${editTarget.part_no}`, `파트 항목 수정: #${editTarget.part_no}`) : t('+ Add New Part Item', '+ 신규 파트 항목 추가')}
                            </strong>
                            ${editTarget ? `<button type="button" class="btn-mini" id="setPartCancelEditBtn" style="background:#fff;color:#475569;">${t('Cancel Edit', '수정 취소')}</button>` : ''}
                        </div>
                        <form id="setPartCatalogForm" style="display:grid;grid-template-columns:120px 2.5fr 150px 150px 120px auto;gap:10px;align-items:end;">
                            <div>
                                <label style="display:block;font-size:11px;font-weight:700;color:#475569;margin-bottom:4px;">Part No. *</label>
                                <input type="text" id="setPartNo" required value="${escapeHtml(editTarget ? editTarget.part_no : nextAutoNo)}" ${editTarget ? 'readonly' : ''} style="width:100%;padding:7px 10px;border:1px solid #cbd5e1;border-radius:6px;font-size:13px;font-family:'JetBrains Mono','Consolas',monospace;font-weight:800;background:${editTarget ? '#f1f5f9' : '#fff'};">
                            </div>
                            <div>
                                <label style="display:block;font-size:11px;font-weight:700;color:#475569;margin-bottom:4px;">Part Name *</label>
                                <input type="text" id="setPartName" required value="${escapeHtml(editTarget ? editTarget.name : '')}" placeholder="${t('e.g. Arm brackets, compl. for Titan Left', '예: Arm brackets, compl. for Titan Left')}" style="width:100%;padding:7px 10px;border:1px solid #cbd5e1;border-radius:6px;font-size:13px;">
                            </div>
                            <div>
                                <label style="display:block;font-size:11px;font-weight:700;color:#475569;margin-bottom:4px;">Whole Price ($)</label>
                                <input type="number" step="0.01" id="setPartWholePrice" value="${editTarget ? Number(editTarget.whole_price).toFixed(2) : '0.00'}" style="width:100%;padding:7px 10px;border:1px solid #cbd5e1;border-radius:6px;font-size:13px;font-family:'JetBrains Mono','Consolas',monospace;text-align:right;">
                            </div>
                            <div>
                                <label style="display:block;font-size:11px;font-weight:700;color:#475569;margin-bottom:4px;">Retail Price ($)</label>
                                <input type="number" step="0.01" id="setPartRetailPrice" value="${editTarget ? Number(editTarget.retail_price).toFixed(2) : '0.00'}" style="width:100%;padding:7px 10px;border:1px solid #cbd5e1;border-radius:6px;font-size:13px;font-family:'JetBrains Mono','Consolas',monospace;text-align:right;">
                            </div>
                            <div>
                                <label style="display:block;font-size:11px;font-weight:700;color:#475569;margin-bottom:4px;">Status</label>
                                <select id="setPartStatus" class="form-select" style="width:100%;padding:7px 8px;font-size:13px;font-weight:700;">
                                    <option value="Active" ${(!editTarget || editTarget.status === 'Active') ? 'selected' : ''}>Active</option>
                                    <option value="Inactive" ${(editTarget && editTarget.status === 'Inactive') ? 'selected' : ''}>Inactive</option>
                                </select>
                            </div>
                            <div>
                                <button type="submit" class="btn btn-primary" style="padding:8px 16px;font-size:13px;font-weight:800;white-space:nowrap;">
                                    ${editTarget ? t('Update Item', '수정 저장') : t('+ Add Part', '+ 파트 추가')}
                                </button>
                            </div>
                        </form>
                    </div>

                    <div class="panel-card" style="background:#fff;border:1px solid #cbd5e1;border-radius:10px;padding:14px 16px;">
                        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:12px;">
                            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;flex:1;min-width:260px;">
                                <input type="text" id="setPartSearchInput" value="${escapeHtml(partSearchQuery)}" placeholder="${t('Search by Part No. (1~760) or Part Name...', 'Part No. (1~760) 또는 파트명 검색...')}" style="flex:1;min-width:220px;max-width:420px;padding:7px 12px;border:1px solid #cbd5e1;border-radius:6px;font-size:13px;">
                                <select id="setPartStatusFilter" class="form-select" style="padding:7px 10px;font-size:12.5px;font-weight:700;">
                                    <option value="ALL" ${partStatusFilter === 'ALL' ? 'selected' : ''}>${t('All Status', '전체 상태')}</option>
                                    <option value="Active" ${partStatusFilter === 'Active' ? 'selected' : ''}>Active</option>
                                    <option value="Inactive" ${partStatusFilter === 'Inactive' ? 'selected' : ''}>Inactive</option>
                                </select>
                                <span id="setPartFilteredCount" style="font-size:12px;font-weight:700;color:#475569;">
                                    ${t(`Showing ${filtered.length} of ${catalogItems.length}`, `${catalogItems.length}건 중 ${filtered.length}건 표시`)}
                                </span>
                            </div>
                            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                                <button type="button" class="btn btn-secondary" id="setBtnExportPartCatalog" style="padding:6px 12px;font-size:12px;font-weight:700;">📤 ${t('Export Excel', '엑셀 내보내기')}</button>
                                <button type="button" class="btn btn-secondary" id="setBtnImportPartCatalog" style="padding:6px 12px;font-size:12px;font-weight:700;">📥 ${t('Import Excel/CSV', '엑셀/CSV 가져오기')}</button>
                                <input type="file" id="setPartImportFileInput" accept=".xlsx,.xls,.csv" style="display:none;">
                                <button type="button" class="btn btn-secondary" id="setBtnResetPartCatalog" style="padding:6px 12px;font-size:12px;font-weight:700;color:#b45309;border-color:#fcd34d;background:#fffbeb;">🔄 ${t('Restore Default 418', '기본 418개 복원')}</button>
                            </div>
                        </div>
                        <div class="table-container" style="max-height:540px;overflow-y:auto;border:1px solid #e2e8f0;border-radius:8px;">
                            <table class="erp-table" style="font-size:12.5px;margin:0;">
                                <thead style="position:sticky;top:0;z-index:2;background:#f8fafc;">
                                    <tr>
                                        <th style="width:95px;">Part No.</th>
                                        <th>Part Name</th>
                                        <th style="width:130px;text-align:right;">Whole Price ($)</th>
                                        <th style="width:130px;text-align:right;">Retail Price ($)</th>
                                        <th style="width:95px;text-align:center;">Status</th>
                                        <th style="width:105px;text-align:center;">Updated</th>
                                        <th style="width:135px;text-align:right;">Action</th>
                                    </tr>
                                </thead>
                                <tbody id="setPartsCatalogTableBody">
                                    ${renderPartCatalogRowsHtml(filtered)}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            `;
        }

        // Default Sub-view 1: Order Brackets & Extras DB (db.bracketsAndExtras + db.geniusBrackets)
        const isGenius = partBracketGroup === 'genius';
        const activeList = isGenius ? geniusBrackets : faaBrackets;
        const editObj = editingBracketId ? activeList.find(x => x.id === editingBracketId) : null;
        const isEditing = Boolean(editObj);

        return `
            ${topBarHtml}
            <div style="display:flex; gap:6px; flex-wrap:wrap; margin-bottom:14px;">
                <button type="button" class="btn-mini" data-bracket-group="faa" style="padding:7px 14px; font-size:12.5px; font-weight:800; ${!isGenius ? 'background:#1d4ed8; color:#fff; border-color:#1d4ed8;' : 'background:#fff; color:#334155; border-color:#cbd5e1;'}">
                    ${t(`FAA Brackets, Poles & Extras (${faaBrackets.length})`, `FAA 브라켓 / 폴 / 추가옵션 (${faaBrackets.length}종)`)}
                </button>
                <button type="button" class="btn-mini" data-bracket-group="genius" style="padding:7px 14px; font-size:12.5px; font-weight:800; ${isGenius ? 'background:#1d4ed8; color:#fff; border-color:#1d4ed8;' : 'background:#fff; color:#334155; border-color:#cbd5e1;'}">
                    ${t(`Genius / Window Brackets (${geniusBrackets.length})`, `Genius / Window 브라켓 (${geniusBrackets.length}종)`)}
                </button>
            </div>

            <div style="display:grid; grid-template-columns:340px 1fr; gap:16px; align-items:start;">
                <div class="table-container" style="padding:16px;">
                    <div class="panel-header" style="display:flex; justify-content:space-between; align-items:center;">
                        <span>${isEditing ? t(`EDIT PART (${editObj.id})`, `부자재 수정 (${editObj.id})`) : (isGenius ? t('ADD GENIUS / WINDOW BRACKET', 'Genius / Window 브라켓 추가') : t('ADD FAA BRACKET / EXTRA', 'FAA 브라켓 / 부자재 추가'))}</span>
                        ${isEditing ? `<button type="button" class="btn-mini" id="btnCancelEditBracket">${t('Cancel', '취소')}</button>` : ''}
                    </div>
                    <form id="setAddBracketForm" style="display:flex; flex-direction:column; gap:10px;">
                        <div class="field-row">
                            <label>${t('Option Name', '부자재 / 브라켓 명칭')} <span class="req">*</span></label>
                            <input type="text" id="setBracketName" required value="${escapeHtml(editObj ? editObj.name : '')}" placeholder="${t('e.g. Wall Mount Bracket', '예: Wall Mount Bracket')}">
                        </div>
                        <div class="field-row">
                            <label>${t('Unit Price ($ AUD Ex-GST)', '단가 ($ AUD Ex-GST)')} <span class="req">*</span></label>
                            <input type="number" id="setBracketPrice" required step="1" min="0" value="${editObj ? Number(editObj.price || 0) : 20}" style="font-family:var(--font-mono); font-weight:800;">
                        </div>
                        ${isGenius ? `
                        <div class="field-row">
                            <label>${t('Unit (e.g. Set / EA)', '단위 (예: Set / EA)')}</label>
                            <input type="text" id="setBracketUnit" value="${escapeHtml(editObj ? (editObj.unit || 'Set') : 'Set')}" placeholder="Set">
                        </div>
                        ` : ''}
                        <div class="field-row">
                            <label>${t('Option ID (Auto if blank)', '옵션 ID (미입력 시 자동 생성)')}</label>
                            <input type="text" id="setBracketId" ${isEditing ? 'readonly style="background:#f1f5f9; color:#64748b;"' : ''} value="${escapeHtml(isEditing ? editObj.id : '')}" placeholder="${isGenius ? 'e.g. genius_ceiling_bracket' : 'e.g. wall_mount_bracket'}">
                        </div>
                        <button type="submit" class="btn btn-primary" style="justify-content:center; margin-top:4px;">
                            ${isEditing ? `💾 ${t('Save Changes', '수정 내용 저장')}` : `+ ${t('Add to Order DB', '오더 DB에 추가')}`}
                        </button>
                    </form>
                </div>

                <div class="table-container" style="padding:16px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
                        <div class="panel-header" style="margin-bottom:0; border-bottom:none;">
                            ${isGenius ? t('GENIUS / WINDOW BRACKETS', 'GENIUS / WINDOW 브라켓 목록') : t('FAA BRACKETS & EXTRAS', 'FAA 브라켓 & 부자재 목록')} (${activeList.length})
                        </div>
                        <div style="display:flex; gap:6px; flex-wrap:wrap;">
                            <button type="button" class="btn-mini" id="btnSaveAllBrackets" style="background:#1d4ed8; color:#fff; border-color:#1d4ed8; font-weight:800;">💾 ${t('Save All Changes', '전체 저장')}</button>
                            <input type="file" id="setMasterSheetImportParts" data-master-import="parts" accept=".xlsx,.xls,.csv" style="display:none;">
                            <button type="button" class="btn-mini" data-master-export="parts" style="background:#f0fdfa; color:#0f766e; border-color:#14b8a6; font-weight:800;">📥 ${t('Export All (.xlsx)', '전체 추출 (.xlsx)')}</button>
                            <button type="button" class="btn-mini" data-master-import-btn="parts" style="background:#eff6ff; color:#1d4ed8; border-color:#60a5fa; font-weight:800;">📤 ${t('Import', '불러오기')}</button>
                            <button type="button" class="btn-mini" id="btnResetBracketsDefault" style="color:#b45309; border-color:#fcd34d; background:#fffbeb; font-weight:700;">↺ ${t('Reset Defaults', '기본값 복원')}</button>
                        </div>
                    </div>
                    <table class="erp-table">
                        <thead>
                            <tr>
                                <th style="width:22%;">${t('Option ID', '옵션 ID')}</th>
                                <th>${t('Option Name', '부자재 / 브라켓 명칭')}</th>
                                ${isGenius ? `<th style="width:12%;">${t('Unit', '단위')}</th>` : ''}
                                <th class="text-right" style="width:15%;">${t('Price ($)', '단가 ($)')}</th>
                                <th class="text-right" style="width:16%;">${t('Action', '관리')}</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${activeList.map(b => `
                                <tr style="${isEditing && editingBracketId === b.id ? 'background:rgba(37,99,235,0.08);' : ''}">
                                    <td><span class="card-id-code">${escapeHtml(b.id)}</span></td>
                                    <td>
                                        <input type="text" class="set-bracket-inline-name" data-bid="${escapeHtml(b.id)}" value="${escapeHtml(b.name)}" style="width:100%; padding:4px 7px; font-weight:700; border:1px solid var(--border); border-radius:5px;">
                                    </td>
                                    ${isGenius ? `
                                    <td>
                                        <input type="text" class="set-bracket-inline-unit" data-bid="${escapeHtml(b.id)}" value="${escapeHtml(b.unit || 'Set')}" style="width:68px; padding:4px 6px; font-weight:700; border:1px solid var(--border); border-radius:5px;">
                                    </td>
                                    ` : ''}
                                    <td class="text-right">
                                        <input type="number" class="set-bracket-inline-price" data-bid="${escapeHtml(b.id)}" step="1" min="0" value="${Number(b.price || 0)}" style="width:80px; padding:4px 6px; text-align:right; font-family:var(--font-mono); font-weight:800; color:#1d4ed8; border:1px solid var(--border); border-radius:5px;">
                                    </td>
                                    <td class="text-right" style="white-space:nowrap;">
                                        <button type="button" class="btn-mini" data-edit-bracket="${escapeHtml(b.id)}" style="margin-right:4px;">${t('Edit', '수정')}</button>
                                        <button type="button" class="btn-mini" data-del-bracket="${escapeHtml(b.id)}" style="color:#dc2626;">${t('Delete', '삭제')}</button>
                                    </td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
            </div>
        `;
    }

    // ------------------------------------------------------------
    // 8. Work Direction Profile & Part Mapping Editor
    // ------------------------------------------------------------
    function getWdMappingsList() {
        if (window.ERPWdMapping && typeof window.ERPWdMapping.getAll === 'function') {
            return window.ERPWdMapping.getAll();
        }
        return [];
    }

    function extractWdBaseCode(rawCode) {
        const clean = String(rawCode || '').trim().toUpperCase();
        if (!clean) return '';
        const segs = clean.split('-');
        if (segs.length >= 4 && /^[0-9A-Z.]{2,8}$/.test(segs[segs.length - 1])) {
            return segs.slice(0, 3).join('-');
        }
        return clean;
    }

    function seedWdCatalogFromLocal() {
        const byCode = new Map();
        const addItem = (raw, fallbackType = 'PROFILE') => {
            if (!raw) return;
            const code = String(raw.code || raw.sku || '').trim().toUpperCase();
            if (!code) return;
            const typeRaw = String(raw.item_type || raw.type || fallbackType).trim().toUpperCase();
            const itemType = (typeRaw === 'PART' || typeRaw === 'BRACKET' || typeRaw === 'IDLER') ? 'PART' : 'PROFILE';
            const prev = byCode.get(code);
            byCode.set(code, {
                code,
                baseCode: extractWdBaseCode(code),
                item_type: itemType,
                product: String(raw.product || (prev ? prev.product : '') || '').trim().toUpperCase(),
                name: String(raw.part_name_eng || raw.partNameEng || raw.name || (prev ? prev.name : '') || '').trim(),
                colour: String(raw.colour || raw.color || (prev ? prev.colour : '') || '').trim(),
                length: String(raw.length || raw.length_mm || raw.size || (prev ? prev.length : '') || '').trim(),
                img: String(raw.img || (prev ? prev.img : '') || '').trim()
            });
        };

        if (window.ERPState && Array.isArray(window.ERPState.inventory)) {
            window.ERPState.inventory.forEach(it => addItem(it, it.item_type || 'PROFILE'));
        }
        [
            { key: 'gsworld_erp_profiles_db_v1', kind: 'PROFILE' },
            { key: 'gsworld_erp_parts_db_v1', kind: 'PART' },
            { key: 'smart_factory_master_catalog_v1', kind: '' }
        ].forEach(({ key, kind }) => {
            try {
                const raw = localStorage.getItem(key);
                if (!raw) return;
                const parsed = JSON.parse(raw);
                const arr = Array.isArray(parsed) ? parsed : (parsed && Array.isArray(parsed.items) ? parsed.items : []);
                if (Array.isArray(arr)) arr.forEach(it => addItem(it, kind || it.item_type || it.type || 'PROFILE'));
            } catch (_) {}
        });

        wdCatalogCache = Array.from(byCode.values()).sort((a, b) => a.code.localeCompare(b.code));
        return wdCatalogCache;
    }

    function getWdSupabaseClient() {
        if (window.erpSupabaseClient) return window.erpSupabaseClient;
        if (window.ERPState && typeof window.ERPState._getSharedSupabaseClient === 'function') {
            const s = window.ERPState._getSharedSupabaseClient();
            if (s) return s;
        }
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
    }

    async function ensureWdCatalogHydrated(forceReload = false) {
        if (wdCatalogCache.length === 0) {
            seedWdCatalogFromLocal();
        }
        if ((wdCatalogLoaded && !forceReload) || wdCatalogLoading) return;
        const sb = getWdSupabaseClient();
        if (!sb) return;
        wdCatalogLoading = true;
        try {
            const [profRes, partRes, legacyRes, partFallbackRes] = await Promise.all([
                sb.from('profile_catalog').select('*').range(0, 4999),
                sb.from('part_catalog').select('*').range(0, 4999),
                sb.from('catalog_items').select('*').range(0, 4999),
                sb.from('erp_settings').select('setting_value').eq('setting_key', 'part_inventory_db_v1').maybeSingle()
            ]);
            const byCode = new Map();
            wdCatalogCache.forEach(it => byCode.set(it.code, it));
            const mergeRows = (rows, fallbackKind) => {
                if (!Array.isArray(rows)) return;
                rows.forEach(r => {
                    if (!r || !(r.code || r.sku)) return;
                    const code = String(r.code || r.sku).trim().toUpperCase();
                    if (!code) return;
                    const rawType = String(r.item_type || r.type || fallbackKind || 'PROFILE').trim().toUpperCase();
                    const kind = (rawType === 'PART' || rawType === 'BRACKET' || rawType === 'IDLER') ? 'PART' : 'PROFILE';
                    const prev = byCode.get(code);
                    byCode.set(code, {
                        code,
                        baseCode: extractWdBaseCode(code),
                        item_type: kind,
                        product: String(r.product || (prev ? prev.product : '') || '').trim().toUpperCase(),
                        name: String(r.part_name_eng || r.partNameEng || r.name || (prev ? prev.name : '') || '').trim(),
                        colour: String(r.colour || r.color || (prev ? prev.colour : '') || '').trim(),
                        length: String(r.size || r.length || r.length_mm || (prev ? prev.length : '') || '').trim(),
                        img: String(r.img || (prev ? prev.img : '') || '').trim()
                    });
                });
            };
            let anySuccess = false;
            if (legacyRes && !legacyRes.error && Array.isArray(legacyRes.data)) {
                mergeRows(legacyRes.data, 'PROFILE');
                anySuccess = true;
            }
            if (partFallbackRes && !partFallbackRes.error && partFallbackRes.data && Array.isArray(partFallbackRes.data.setting_value)) {
                mergeRows(partFallbackRes.data.setting_value, 'PART');
                anySuccess = true;
            }
            if (profRes && !profRes.error && Array.isArray(profRes.data)) {
                mergeRows(profRes.data, 'PROFILE');
                anySuccess = true;
            }
            if (partRes && !partRes.error && Array.isArray(partRes.data)) {
                mergeRows(partRes.data, 'PART');
                anySuccess = true;
            }
            wdCatalogCache = Array.from(byCode.values()).sort((a, b) => a.code.localeCompare(b.code));
            if (anySuccess) wdCatalogLoaded = true;
            if (activeSubTab === 'wd_mapping') {
                const container = document.getElementById('view-settings');
                if (container) {
                    const tbody = container.querySelector('#setWdMapTableBody');
                    const pickerEl = container.querySelector('#setWdCodePickerList');
                    const catCountEl = container.querySelector('#setWdCatalogCountBadge');
                    if (catCountEl) catCountEl.textContent = `DB: ${wdCatalogCache.length} codes`;
                    if (tbody) {
                        const filtered = filterWdMappings(getWdMappingsList());
                        tbody.innerHTML = renderWdMappingRowsHtml(filtered);
                        bindWdMappingRowButtons(container);
                    }
                    if (pickerEl) {
                        pickerEl.innerHTML = renderWdCodePickerItemsHtml(wdCodePickerQuery, (container.querySelector('#setWdMapType') || {}).value || '');
                        bindWdCodePickerButtons(container);
                    }
                }
            }
        } catch (err) {
            console.warn('[SettingsModule] WD catalog hydration warning:', err);
        } finally {
            wdCatalogLoading = false;
        }
    }

    function lookupWdCatalogPreview(codeStr, itemType = '') {
        const clean = String(codeStr || '').trim().toUpperCase();
        if (!clean) return null;
        if (wdCatalogCache.length === 0) seedWdCatalogFromLocal();
        const base = extractWdBaseCode(clean);
        const isBaseMatch = (c) => (c.baseCode === base || c.code.startsWith(`${clean}-`) || c.code.startsWith(`${base}-`));

        const exact = wdCatalogCache.find(c => c.code === clean);
        if (exact) {
            if (exact.img) return exact;
            // Borrow thumbnail from a sibling colour/length variant sharing the same baseCode if available
            const siblingWithImg = wdCatalogCache.find(c => isBaseMatch(c) && c.img && (!itemType || c.item_type === itemType))
                || wdCatalogCache.find(c => isBaseMatch(c) && c.img);
            return siblingWithImg ? { ...exact, img: siblingWithImg.img } : exact;
        }

        // For Base Code mappings (e.g. OZ-PMA-A56), prefer a matching variant that HAS an image registered
        const sameTypeCandidates = wdCatalogCache.filter(c => isBaseMatch(c) && (!itemType || c.item_type === itemType));
        const anyCandidates = sameTypeCandidates.length > 0 ? sameTypeCandidates : wdCatalogCache.filter(c => isBaseMatch(c));
        if (anyCandidates.length === 0) return null;
        return anyCandidates.find(c => c.img) || anyCandidates[0];
    }

    function filterWdMappings(list) {
        const q = String(wdMapSearchQuery || '').trim().toLowerCase();
        return (list || []).filter(item => {
            if (!item) return false;
            if (wdMapProductFilter !== 'ALL' && item.product !== wdMapProductFilter) return false;
            if (wdMapTypeFilter !== 'ALL' && item.item_type !== wdMapTypeFilter) return false;
            if (wdMapStatusFilter === 'MAPPED' && !item.code) return false;
            if (wdMapStatusFilter === 'UNMAPPED' && item.code) return false;
            if (wdMapStatusFilter === 'AUTODEDUCT' && !item.auto_deduct) return false;
            if (!q) return true;
            const hay = [
                item.product,
                item.item_type,
                item.wd_key,
                item.display_name,
                item.code,
                (item.paired_codes || []).join(' '),
                item.notes
            ].join(' ').toLowerCase();
            return hay.includes(q);
        });
    }

    function getWdMatchModeBadge(mode) {
        const map = {
            EXACT: { label: 'EXACT', bg: '#eff6ff', color: '#1d4ed8', border: '#93c5fd', tip: 'Exact SKU code' },
            COLOR_LENGTH: { label: 'COLOR+LEN', bg: '#f0fdf4', color: '#15803d', border: '#86efac', tip: 'Auto-resolve by Colour & Cut Length' },
            COLOR_ONLY: { label: 'COLOR', bg: '#fef3c7', color: '#b45309', border: '#fcd34d', tip: 'Auto-append Order Colour suffix (WH/BL/CH/WO/MF)' },
            BASE_CODE: { label: 'BASE', bg: '#f1f5f9', color: '#475569', border: '#cbd5e1', tip: 'Base code for Display & Image lookup' }
        };
        const m = map[mode] || map.EXACT;
        return `<span title="${escapeHtml(m.tip)}" style="display:inline-block;padding:1px 6px;border-radius:4px;font-size:10px;font-weight:800;background:${m.bg};color:${m.color};border:1px solid ${m.border};">${m.label}</span>`;
    }

    function renderWdMappingRowsHtml(filtered) {
        if (!filtered || filtered.length === 0) {
            return `<tr><td colspan="7" style="text-align:center;padding:28px;color:#64748b;font-weight:600;">${t('No mapping rules match the current filter.', '조건에 맞는 작업지시서 맵핑 항목이 없습니다.')}</td></tr>`;
        }
        return filtered.map(item => {
            const isEditRow = editingWdMapId === item.id;
            const cat = lookupWdCatalogPreview(item.code, item.item_type);
            const imgHtml = (cat && cat.img)
                ? `<img src="${escapeHtml(cat.img)}" alt="${escapeHtml(item.code)}" style="width:34px;height:26px;object-fit:contain;border-radius:4px;border:1px solid #e2e8f0;background:#fff;display:block;margin:0 auto;">`
                : `<div style="width:34px;height:26px;border-radius:4px;border:1px dashed #cbd5e1;display:flex;align-items:center;justify-content:center;color:#94a3b8;font-size:9px;font-weight:700;margin:0 auto;">${item.code ? 'DB' : '-'}</div>`;
            const isRenamed = item.display_name && item.wd_key && item.display_name.toUpperCase() !== item.wd_key.toUpperCase();
            const typeBg = item.item_type === 'PROFILE' ? '#e0f2fe' : '#f3e8ff';
            const typeColor = item.item_type === 'PROFILE' ? '#0369a1' : '#7e22ce';
            const pairedHtml = (Array.isArray(item.paired_codes) && item.paired_codes.length > 0)
                ? `<div style="margin-top:3px;display:flex;flex-wrap:wrap;gap:3px;">${item.paired_codes.map(pc => `<span style="font-family:var(--font-mono);font-size:10.5px;font-weight:800;color:#0369a1;background:#e0f2fe;padding:1px 5px;border-radius:4px;border:1px solid #bae6fd;">+ ${escapeHtml(pc)}</span>`).join('')}</div>`
                : '';

            return `
                <tr style="${isEditRow ? 'background:rgba(37,99,235,0.08);' : ''}">
                    <td style="text-align:center;padding:6px 4px;">${imgHtml}</td>
                    <td>
                        <span style="display:inline-block;padding:2px 6px;border-radius:4px;font-size:10.5px;font-weight:800;background:#0f172a;color:#fff;margin-right:4px;">${escapeHtml(item.product)}</span>
                        <span style="display:inline-block;padding:2px 6px;border-radius:4px;font-size:10px;font-weight:800;background:${typeBg};color:${typeColor};">${escapeHtml(item.item_type)}</span>
                    </td>
                    <td>
                        <div style="font-weight:800;color:#0f172a;font-size:12.5px;">${escapeHtml(item.display_name || item.wd_key)}</div>
                        ${isRenamed ? `<div style="font-size:10.5px;color:#64748b;">WD Key: <span style="font-family:var(--font-mono);">${escapeHtml(item.wd_key)}</span></div>` : ''}
                        ${item.notes ? `<div style="font-size:11px;color:#64748b;margin-top:1px;">${escapeHtml(item.notes)}</div>` : ''}
                    </td>
                    <td>
                        ${item.code
                            ? `<div style="display:flex;align-items:center;gap:5px;flex-wrap:wrap;"><span class="card-id-code" style="font-size:11.5px;">${escapeHtml(item.code)}</span>${getWdMatchModeBadge(item.match_mode)}</div>`
                            : `<span style="font-size:11px;color:#94a3b8;font-style:italic;">${t('Not Mapped', '미연결')}</span>`}
                        ${cat && cat.name ? `<div style="font-size:10.5px;color:#475569;margin-top:2px;">DB: ${escapeHtml(cat.name)}${cat.colour ? ` · ${escapeHtml(cat.colour)}` : ''}${cat.length ? ` · ${escapeHtml(cat.length)}` : ''}</div>` : ''}
                    </td>
                    <td>
                        ${pairedHtml || '<span style="color:#cbd5e1;font-size:11px;">-</span>'}
                    </td>
                    <td style="text-align:center;">
                        <button type="button" class="btn-mini set-wd-toggle-deduct" data-wd-id="${escapeHtml(item.id)}" style="padding:2px 8px;font-size:10.5px;font-weight:800;${item.auto_deduct ? 'background:#dcfce7;color:#15803d;border-color:#86efac;' : 'background:#f1f5f9;color:#64748b;border-color:#cbd5e1;'}">
                            ${item.auto_deduct ? 'BOM ON' : 'OFF'}
                        </button>
                    </td>
                    <td style="text-align:right;white-space:nowrap;">
                        <button type="button" class="btn-mini set-wd-edit-btn" data-wd-id="${escapeHtml(item.id)}" style="margin-right:4px;">${t('Edit', '수정')}</button>
                        <button type="button" class="btn-mini set-wd-del-btn" data-wd-id="${escapeHtml(item.id)}" style="color:#dc2626;">${t('Delete', '삭제')}</button>
                    </td>
                </tr>
            `;
        }).join('');
    }

    function renderWdCodePickerItemsHtml(query = '', typeFilter = '') {
        if (wdCatalogCache.length === 0) seedWdCatalogFromLocal();
        const q = String(query || '').trim().toLowerCase();
        const tf = String(typeFilter || '').trim().toUpperCase();
        const matches = wdCatalogCache.filter(it => {
            if (tf && (tf === 'PROFILE' || tf === 'PART') && it.item_type !== tf) return false;
            if (!q) return true;
            return `${it.code} ${it.baseCode} ${it.name} ${it.product} ${it.colour} ${it.length}`.toLowerCase().includes(q);
        }).slice(0, 30);

        if (matches.length === 0) {
            return `<div style="padding:10px;font-size:11.5px;color:#64748b;text-align:center;">${t('No matching Profile/Part DB codes found.', '일치하는 Profile/Part DB 코드가 없습니다.')}</div>`;
        }
        return matches.map(it => {
            const resolvedImg = it.img || (it.baseCode
                ? ((wdCatalogCache.find(c => c.baseCode === it.baseCode && c.img && c.item_type === it.item_type) || wdCatalogCache.find(c => c.baseCode === it.baseCode && c.img) || {}).img || '')
                : '');
            const imgEl = resolvedImg
                ? `<img src="${escapeHtml(resolvedImg)}" style="width:28px;height:22px;object-fit:contain;border-radius:3px;border:1px solid #e2e8f0;background:#fff;flex-shrink:0;">`
                : `<span style="width:28px;height:22px;display:inline-flex;align-items:center;justify-content:center;border:1px dashed #cbd5e1;border-radius:3px;font-size:8.5px;color:#94a3b8;flex-shrink:0;">${it.item_type === 'PROFILE' ? 'PR' : 'PT'}</span>`;
            const showBaseBtn = it.baseCode && it.baseCode !== it.code;
            return `
                <div style="display:flex;align-items:center;gap:7px;padding:5px 7px;border-bottom:1px solid #f1f5f9;font-size:11.5px;">
                    ${imgEl}
                    <div style="min-width:0;flex:1;">
                        <div style="font-family:var(--font-mono);font-weight:800;color:#0f172a;font-size:11.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(it.code)}</div>
                        <div style="font-size:10.5px;color:#64748b;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(it.name || '-')}${it.colour ? ` · ${escapeHtml(it.colour)}` : ''}${it.length ? ` · ${escapeHtml(it.length)}` : ''}</div>
                    </div>
                    <div style="display:flex;gap:3px;flex-shrink:0;">
                        <button type="button" class="btn-mini set-wd-pick-code" data-pick-code="${escapeHtml(it.code)}" style="padding:2px 6px;font-size:10px;font-weight:800;background:#eff6ff;color:#1d4ed8;border-color:#93c5fd;">${t('Exact', '정확')}</button>
                        ${showBaseBtn ? `<button type="button" class="btn-mini set-wd-pick-code" data-pick-code="${escapeHtml(it.baseCode)}" style="padding:2px 6px;font-size:10px;font-weight:800;background:#f0fdf4;color:#15803d;border-color:#86efac;">${t('Base', '기본')}</button>` : ''}
                    </div>
                </div>
            `;
        }).join('');
    }

    function exportWdMappingsSheet() {
        const list = getWdMappingsList();
        const aoa = [['ID', 'Product', 'Type', 'WD_Key', 'Display_Name', 'Mapped_Code', 'Match_Mode', 'Paired_Codes', 'Auto_Deduct', 'Notes']];
        list.forEach(m => {
            aoa.push([
                m.id || '',
                m.product || 'OZTECH',
                m.item_type || 'PART',
                m.wd_key || '',
                m.display_name || '',
                m.code || '',
                m.match_mode || 'EXACT',
                (m.paired_codes || []).join(', '),
                m.auto_deduct ? 'YES' : 'NO',
                m.notes || ''
            ]);
        });
        const dateTag = new Date().toISOString().slice(0, 10);
        const f = downloadSingleSheetWorkbook(aoa, 'WD_Profile_Part_Mapping', `WD_Profile_Part_Mapping_${dateTag}`, [24, 12, 10, 32, 32, 22, 14, 24, 12, 36]);
        statusMessage = t(`Exported ${list.length} Work Direction mappings: ${f}`, `작업지시서 맵핑 ${list.length}건을 엑셀로 내보냈습니다: ${f}`);
        render();
    }

    async function importWdMappingsSheet(file) {
        if (!file || !window.ERPWdMapping) return;
        try {
            const aoa = await readFirstSheetAoAFromFile(file);
            if (!Array.isArray(aoa) || aoa.length < 2) {
                alert(t('No mapping rows found in the uploaded file.', '업로드된 파일에 맵핑 데이터가 없습니다.'));
                return;
            }
            const nextList = [];
            for (let i = 1; i < aoa.length; i++) {
                const r = aoa[i] || [];
                const wdKey = String(r[3] || '').trim();
                const displayName = String(r[4] || wdKey).trim();
                if (!wdKey && !displayName) continue;
                nextList.push(window.ERPWdMapping.normalizeItem({
                    id: String(r[0] || '').trim(),
                    product: String(r[1] || 'OZTECH').trim(),
                    item_type: String(r[2] || 'PART').trim(),
                    wd_key: wdKey || displayName,
                    display_name: displayName || wdKey,
                    code: String(r[5] || '').trim(),
                    match_mode: String(r[6] || '').trim(),
                    paired_codes: String(r[7] || '').trim(),
                    auto_deduct: String(r[8] || 'NO').trim(),
                    notes: String(r[9] || '').trim(),
                    active: true
                }, i));
            }
            if (nextList.length === 0) {
                alert(t('No valid mapping rows found. Columns: ID, Product, Type, WD_Key, Display_Name, Mapped_Code, Match_Mode, Paired_Codes, Auto_Deduct, Notes', '유효한 맵핑 행이 없습니다.'));
                return;
            }
            editingWdMapId = null;
            const res = await window.ERPWdMapping.saveAll(nextList, { source: 'settings-wd-mapping', syncCloud: true });
            statusMessage = res.cloudOk
                ? t(`Imported ${nextList.length} WD mappings & synced to Supabase!`, `작업지시서 맵핑 ${nextList.length}건을 불러와 Supabase에 동기화했습니다!`)
                : t(`Imported ${nextList.length} WD mappings locally.`, `작업지시서 맵핑 ${nextList.length}건을 로컬에 반영했습니다.`);
            render();
        } catch (err) {
            alert(t('Failed to import mappings: ' + err.message, '맵핑 가져오기 오류: ' + err.message));
        }
    }

    function renderWdMappingTab() {
        ensureWdCatalogHydrated();
        const allList = getWdMappingsList();
        const filtered = filterWdMappings(allList);
        const mappedCount = allList.filter(x => x.code).length;
        const autoDeductCount = allList.filter(x => x.auto_deduct).length;
        const productsSet = Array.from(new Set(['OZTECH', 'FAA', 'LOUVRE', 'TRUSCREEN', ...allList.map(x => x.product).filter(Boolean)]));
        const editObj = editingWdMapId ? allList.find(x => x.id === editingWdMapId) : null;
        const isEditing = Boolean(editObj);
        const formType = editObj ? editObj.item_type : (wdMapTypeFilter !== 'ALL' ? wdMapTypeFilter : 'PART');
        const formProd = editObj ? editObj.product : (wdMapProductFilter !== 'ALL' ? wdMapProductFilter : 'OZTECH');

        return `
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;background:#fff;padding:12px 16px;border-radius:10px;border:1px solid #cbd5e1;margin-bottom:14px;">
                <div>
                    <div style="font-size:14.5px;font-weight:800;color:#0f172a;">
                        🔗 ${t('Work Direction Profile & Part Code Mapping', '작업지시서 프로파일 / 파트 코드 맵핑 관리')}
                    </div>
                    <div style="font-size:12px;color:#64748b;margin-top:2px;">
                        ${t('Configure display names, Profile/Part DB codes, Colour+Length auto-matching, and Paired-Set Auto-BOM deductions directly in the ERP. Changes apply immediately to Work Directions & Inventory Auto-BOM.', '작업지시서에 표시되는 프로파일·파트의 명칭, DB 코드(고정/색상·길이 자동매칭), 세트 동반 재고차감 코드를 프로그램에서 직접 관리합니다. 저장 즉시 작업지시서와 Auto-BOM에 반영됩니다.')}
                    </div>
                </div>
                <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                    <span id="setWdCatalogCountBadge" style="font-size:11.5px;font-weight:800;padding:4px 9px;border-radius:999px;background:#f1f5f9;color:#334155;border:1px solid #cbd5e1;">
                        DB: ${wdCatalogCache.length} codes
                    </span>
                    <span style="font-size:11.5px;font-weight:800;padding:4px 9px;border-radius:999px;background:#ecfdf5;color:#047857;border:1px solid #a7f3d0;">
                        ${t(`Mapped ${mappedCount}/${allList.length} · BOM ${autoDeductCount}`, `맵핑 ${mappedCount}/${allList.length} · 자동차감 ${autoDeductCount}`)}
                    </span>
                    <button type="button" class="btn-mini" id="setBtnSyncWdMappings" style="background:#eff6ff;color:#1d4ed8;border-color:#93c5fd;font-weight:800;">☁️ ${t('Cloud Sync', '클라우드 동기화')}</button>
                    <button type="button" class="btn-mini" id="setBtnExportWdMappings" style="background:#f0fdfa;color:#0f766e;border-color:#14b8a6;font-weight:800;">📤 ${t('Export Excel', '엑셀 내보내기')}</button>
                    <button type="button" class="btn-mini" id="setBtnImportWdMappings" style="background:#eff6ff;color:#1d4ed8;border-color:#60a5fa;font-weight:800;">📥 ${t('Import Excel/CSV', '가져오기')}</button>
                    <input type="file" id="setWdMappingImportFile" accept=".xlsx,.xls,.csv" style="display:none;">
                    <button type="button" class="btn-mini" id="setBtnResetWdMappings" style="color:#b45309;border-color:#fcd34d;background:#fffbeb;font-weight:700;">↺ ${t('Reset Defaults', '기본값 복원')}</button>
                </div>
            </div>

            <!-- Filter Bar -->
            <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:14px;">
                <div style="display:flex;gap:5px;flex-wrap:wrap;align-items:center;">
                    <button type="button" class="btn-mini" data-wd-prod="ALL" style="padding:6px 12px;font-weight:800;${wdMapProductFilter === 'ALL' ? 'background:#0f172a;color:#fff;border-color:#0f172a;' : 'background:#fff;color:#334155;border-color:#cbd5e1;'}">ALL (${allList.length})</button>
                    ${productsSet.map(p => {
                        const cnt = allList.filter(x => x.product === p).length;
                        const act = wdMapProductFilter === p;
                        return `<button type="button" class="btn-mini" data-wd-prod="${escapeHtml(p)}" style="padding:6px 12px;font-weight:800;${act ? 'background:#1d4ed8;color:#fff;border-color:#1d4ed8;' : 'background:#fff;color:#334155;border-color:#cbd5e1;'}">${escapeHtml(p)} (${cnt})</button>`;
                    }).join('')}
                </div>
                <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
                    <div style="display:inline-flex;background:#fff;border:1px solid #cbd5e1;border-radius:7px;padding:2px;">
                        ${['ALL', 'PROFILE', 'PART'].map(tp => `
                            <button type="button" data-wd-type="${tp}" style="border:none;padding:4px 10px;border-radius:5px;font-size:11.5px;font-weight:800;cursor:pointer;${wdMapTypeFilter === tp ? 'background:#2563eb;color:#fff;' : 'background:transparent;color:#475569;'}">${tp}</button>
                        `).join('')}
                    </div>
                    <select id="setWdMapStatusFilter" style="padding:5px 9px;border:1px solid #cbd5e1;border-radius:7px;font-size:12px;font-weight:700;background:#fff;">
                        <option value="ALL" ${wdMapStatusFilter === 'ALL' ? 'selected' : ''}>${t('Status: ALL', '전체 상태')}</option>
                        <option value="MAPPED" ${wdMapStatusFilter === 'MAPPED' ? 'selected' : ''}>${t('Mapped Code Only', '코드 연결됨')}</option>
                        <option value="UNMAPPED" ${wdMapStatusFilter === 'UNMAPPED' ? 'selected' : ''}>${t('Unmapped Only', '미연결 항목만')}</option>
                        <option value="AUTODEDUCT" ${wdMapStatusFilter === 'AUTODEDUCT' ? 'selected' : ''}>${t('Auto-BOM ON Only', '자동 차감 ON만')}</option>
                    </select>
                    <input type="text" id="setWdMapSearchInput" value="${escapeHtml(wdMapSearchQuery)}" placeholder="${t('Search name, code, paired...', '명칭, 코드, 동반코드 검색...')}" style="width:210px;padding:6px 10px;border:1px solid #cbd5e1;border-radius:7px;font-size:12px;">
                </div>
            </div>

            <div style="display:grid;grid-template-columns:390px 1fr;gap:16px;align-items:start;">
                <!-- Left Panel: Add / Edit Mapping + Live Profile/Part DB Code Picker -->
                <div class="table-container" style="padding:16px;">
                    <div class="panel-header" style="display:flex;justify-content:space-between;align-items:center;">
                        <span>${isEditing ? t(`EDIT MAPPING (${editObj.wd_key})`, `맵핑 수정 (${editObj.wd_key})`) : t('ADD NEW MAPPING RULE', '새 작업지시서 맵핑 추가')}</span>
                        ${isEditing ? `<button type="button" class="btn-mini" id="setWdCancelEditBtn">${t('Cancel', '취소')}</button>` : ''}
                    </div>
                    <form id="setWdMappingForm" style="display:flex;flex-direction:column;gap:10px;">
                        <style>
                            #setWdMappingForm .wd-map-field {
                                display: flex;
                                flex-direction: column;
                                gap: 4px;
                                min-width: 0;
                            }
                            #setWdMappingForm .wd-map-field label {
                                font-size: 11.5px;
                                font-weight: 700;
                                color: #334155;
                                display: flex;
                                justify-content: space-between;
                                align-items: center;
                                gap: 6px;
                            }
                            #setWdMappingForm .wd-map-field input[type="text"],
                            #setWdMappingForm .wd-map-field select {
                                width: 100%;
                                box-sizing: border-box;
                                padding: 7px 10px;
                                border: 1px solid #cbd5e1;
                                border-radius: 6px;
                                font-size: 12.5px;
                                color: #0f172a;
                                background: #ffffff;
                            }
                            #setWdMappingForm .wd-map-field input[type="text"]:focus,
                            #setWdMappingForm .wd-map-field select:focus {
                                outline: none;
                                border-color: #2563eb;
                                box-shadow: 0 0 0 2px rgba(37, 99, 235, 0.14);
                            }
                        </style>
                        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
                            <div class="wd-map-field">
                                <label><span>${t('Product', '제품군')} <span class="req">*</span></span></label>
                                <select id="setWdMapProduct" required>
                                    ${['OZTECH', 'FAA', 'LOUVRE', 'TRUSCREEN', 'WA', 'GENIUS'].map(p => `<option value="${p}" ${formProd === p ? 'selected' : ''}>${p}</option>`).join('')}
                                </select>
                            </div>
                            <div class="wd-map-field">
                                <label><span>${t('Type', '구분')} <span class="req">*</span></span></label>
                                <select id="setWdMapType" required>
                                    <option value="PROFILE" ${formType === 'PROFILE' ? 'selected' : ''}>PROFILE (프로파일)</option>
                                    <option value="PART" ${formType === 'PART' ? 'selected' : ''}>PART (파트/부품)</option>
                                </select>
                            </div>
                        </div>

                        <div class="wd-map-field">
                            <label><span>${t('Work Direction Key (Original Item Name)', '작업지시서 기준 키 (원본 항목명)')} <span class="req">*</span></span></label>
                            <input type="text" id="setWdMapKey" required value="${escapeHtml(editObj ? editObj.wd_key : '')}" placeholder="${t('e.g. MIDDLE BAR, SLIDER SMALL', '예: MIDDLE BAR, SLIDER SMALL')}" style="font-family:var(--font-mono);font-weight:700;">
                            <small style="font-size:10.5px;color:#64748b;line-height:1.35;">${t('Matches Work Direction item name (suffixes like LEFT/RIGHT/END are auto-preserved).', '작업지시서 항목명과 매칭됩니다. (LEFT/RIGHT/END 등 접미사는 자동 유지)')}</small>
                        </div>

                        <div class="wd-map-field">
                            <label><span>${t('Display Name on Work Direction', '작업지시서 표시 명칭')} <span class="req">*</span></span></label>
                            <input type="text" id="setWdMapDisplayName" required value="${escapeHtml(editObj ? editObj.display_name : '')}" placeholder="${t('e.g. LED MIDDLE END PLUG', '예: LED MIDDLE END PLUG')}">
                        </div>

                        <div class="wd-map-field">
                            <label>
                                <span>${t('Mapped DB Code (Exact or Base)', '연결 DB 코드 (정확코드 또는 기본코드)')}</span>
                                <button type="button" class="btn-mini" id="setWdPickForPrimary" style="padding:2px 8px;font-size:10.5px;flex-shrink:0;${wdCodePickerTarget === 'primary' ? 'background:#1d4ed8;color:#fff;border-color:#1d4ed8;' : ''}">${t('Pick from DB ↓', 'DB에서 선택 ↓')}</button>
                            </label>
                            <input type="text" id="setWdMapCode" value="${escapeHtml(editObj ? editObj.code : '')}" placeholder="${t('e.g. OZ-PCH-H42-EAPA or OZ-PMA-A59', '예: OZ-PCH-H42-EAPA 또는 OZ-PMA-A59')}" style="font-family:var(--font-mono);font-weight:800;text-transform:uppercase;">
                        </div>

                        <div class="wd-map-field">
                            <label><span>${t('Code Match Mode', '코드 매칭 방식')}</span></label>
                            <select id="setWdMapMatchMode">
                                <option value="EXACT" ${(editObj?.match_mode || (formType === 'PART' ? 'EXACT' : 'BASE_CODE')) === 'EXACT' ? 'selected' : ''}>EXACT — ${t('Fixed SKU Code as entered', '고정 코드 (입력한 SKU 그대로 적용)')}</option>
                                <option value="COLOR_LENGTH" ${editObj?.match_mode === 'COLOR_LENGTH' ? 'selected' : ''}>COLOR_LENGTH — ${t('Auto-match by Colour & Cut Length', '색상 + 커팅길이 자동 매칭 (Profile DB)')}</option>
                                <option value="COLOR_ONLY" ${editObj?.match_mode === 'COLOR_ONLY' ? 'selected' : ''}>COLOR_ONLY — ${t('Auto-append Order Colour suffix (WH/BL/CH/WO/MF)', '오더 색상 접미사 자동 결합 (WH/BL/CH/WO/MF)')}</option>
                                <option value="BASE_CODE" ${(editObj?.match_mode || (formType === 'PROFILE' ? 'BASE_CODE' : '')) === 'BASE_CODE' ? 'selected' : ''}>BASE_CODE — ${t('Base Code link (Display & Image)', '기본 코드 연결 (표시 및 이미지 매칭)')}</option>
                            </select>
                        </div>

                        <div class="wd-map-field">
                            <label>
                                <span>${t('Paired Deduction Codes (Comma-separated)', '세트 동반 차감 코드 (쉼표 구분)')}</span>
                                <button type="button" class="btn-mini" id="setWdPickForPaired" style="padding:2px 8px;font-size:10.5px;flex-shrink:0;${wdCodePickerTarget === 'paired' ? 'background:#0369a1;color:#fff;border-color:#0369a1;' : ''}">${t('+ Add from DB ↓', '+ DB에서 추가 ↓')}</button>
                            </label>
                            <input type="text" id="setWdMapPairedCodes" value="${escapeHtml(editObj ? (editObj.paired_codes || []).join(', ') : '')}" placeholder="${t('e.g. OZ-PCH-H47-EAPA', '예: OZ-PCH-H47-EAPA')}" style="font-family:var(--font-mono);font-weight:700;text-transform:uppercase;">
                            <small style="font-size:10.5px;color:#64748b;line-height:1.35;">${t('Deducted together with the same quantity whenever this item is deducted.', '메인 항목이 차감될 때 동일 수량으로 함께 차감되는 세트 부품 코드입니다.')}</small>
                        </div>

                        <div class="wd-map-field">
                            <label><span>${t('Notes / Remarks', '메모 / 설명')}</span></label>
                            <input type="text" id="setWdMapNotes" value="${escapeHtml(editObj ? editObj.notes : '')}" placeholder="${t('Optional description...', '선택 메모...')}">
                        </div>

                        <label style="display:flex;align-items:center;gap:8px;font-size:12.5px;font-weight:700;color:#0f172a;background:#f8fafc;padding:8px 10px;border-radius:7px;border:1px solid #e2e8f0;cursor:pointer;">
                            <input type="checkbox" id="setWdMapAutoDeduct" ${editObj ? (editObj.auto_deduct ? 'checked' : '') : (formType === 'PART' ? 'checked' : '')} style="width:16px;height:16px;">
                            <span>${t('Enable Auto-BOM Stock Deduction for this item', '이 항목의 Auto-BOM 재고 자동 차감 활성화')}</span>
                        </label>

                        <button type="submit" class="btn btn-primary" style="justify-content:center;margin-top:2px;">
                            ${isEditing ? `💾 ${t('Save Mapping & Sync', '맵핑 저장 및 동기화')}` : `+ ${t('Add Mapping & Sync', '맵핑 추가 및 동기화')}`}
                        </button>
                    </form>

                    <!-- Live Profile DB / Part DB Code Picker -->
                    <div style="margin-top:14px;padding-top:12px;border-top:1px dashed #cbd5e1;">
                        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
                            <span style="font-size:11.5px;font-weight:800;color:#1e293b;">
                                🔎 ${t('Profile / Part DB Live Code Picker', 'Profile / Part DB 코드 빠른 검색')}
                                <span id="setWdPickerTargetTag" style="font-size:10px;padding:1px 6px;border-radius:4px;margin-left:4px;background:${wdCodePickerTarget === 'paired' ? '#e0f2fe' : '#eff6ff'};color:${wdCodePickerTarget === 'paired' ? '#0369a1' : '#1d4ed8'};">
                                    → ${wdCodePickerTarget === 'paired' ? t('Paired Code', '동반 코드') : t('Main Code', '메인 코드')}
                                </span>
                            </span>
                        </div>
                        <input type="text" id="setWdCodePickerSearch" value="${escapeHtml(wdCodePickerQuery)}" placeholder="${t('Type code or part name (e.g. OZ-PCH, A59, SLIDER)...', '코드 또는 부품명 검색 (예: OZ-PCH, A59, SLIDER)...')}" style="width:100%;padding:6px 9px;border:1px solid #cbd5e1;border-radius:6px;font-size:12px;margin-bottom:6px;">
                        <div id="setWdCodePickerList" style="max-height:220px;overflow-y:auto;border:1px solid #e2e8f0;border-radius:7px;background:#fff;">
                            ${renderWdCodePickerItemsHtml(wdCodePickerQuery, formType)}
                        </div>
                    </div>
                </div>

                <!-- Right Panel: Mapping Table -->
                <div class="table-container" style="padding:16px;">
                    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
                        <div class="panel-header" style="margin:0;border:none;">
                            ${t('WORK DIRECTION MAPPING LIST', '작업지시서 프로파일 / 파트 맵핑 목록')}
                        </div>
                        <span id="setWdMapCountLabel" style="font-size:12px;font-weight:700;color:#475569;">
                            ${t(`Showing ${filtered.length} of ${allList.length}`, `${allList.length}건 중 ${filtered.length}건 표시`)}
                        </span>
                    </div>
                    <div style="max-height:680px;overflow-y:auto;border:1px solid #e2e8f0;border-radius:8px;">
                        <table class="erp-table" style="font-size:12px;margin:0;">
                            <thead style="position:sticky;top:0;z-index:2;background:#f8fafc;">
                                <tr>
                                    <th style="width:46px;text-align:center;">IMG</th>
                                    <th style="width:128px;">${t('Product / Type', '제품 / 구분')}</th>
                                    <th>${t('Work Direction Name', '작업지시서 명칭')}</th>
                                    <th style="width:235px;">${t('Mapped DB Code & Mode', '연결 DB 코드 / 방식')}</th>
                                    <th style="width:145px;">${t('Paired Set', '동반 차감')}</th>
                                    <th style="width:76px;text-align:center;">BOM</th>
                                    <th style="width:118px;text-align:right;">${t('Action', '관리')}</th>
                                </tr>
                            </thead>
                            <tbody id="setWdMapTableBody">
                                ${renderWdMappingRowsHtml(filtered)}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        `;
    }

    function bindWdMappingRowButtons(container) {
        container.querySelectorAll('.set-wd-edit-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                editingWdMapId = btn.getAttribute('data-wd-id');
                wdCodePickerTarget = 'primary';
                render();
                const formEl = document.getElementById('setWdMappingForm');
                if (formEl) formEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            });
        });
        container.querySelectorAll('.set-wd-del-btn').forEach(btn => {
            btn.addEventListener('click', async () => {
                if (!window.ERPWdMapping) return;
                const id = btn.getAttribute('data-wd-id');
                const list = getWdMappingsList();
                const target = list.find(x => x.id === id);
                if (!target) return;
                if (!confirm(t(`Delete mapping [${target.product} · ${target.display_name || target.wd_key}]?`, `맵핑 [${target.product} · ${target.display_name || target.wd_key}]을(를) 삭제하시겠습니까?`))) return;
                const nextList = list.filter(x => x.id !== id);
                if (editingWdMapId === id) editingWdMapId = null;
                const res = await window.ERPWdMapping.saveAll(nextList, { source: 'settings-wd-mapping', syncCloud: true });
                statusMessage = res.cloudOk
                    ? t(`Deleted mapping [${target.wd_key}] & synced to Supabase.`, `맵핑 [${target.wd_key}] 삭제 및 동기화 완료.`)
                    : t(`Deleted mapping [${target.wd_key}].`, `맵핑 [${target.wd_key}] 삭제 완료.`);
                render();
            });
        });
        container.querySelectorAll('.set-wd-toggle-deduct').forEach(btn => {
            btn.addEventListener('click', async () => {
                if (!window.ERPWdMapping) return;
                const id = btn.getAttribute('data-wd-id');
                const nextList = getWdMappingsList().map(x => x.id === id ? { ...x, auto_deduct: !x.auto_deduct } : x);
                await window.ERPWdMapping.saveAll(nextList, { source: 'settings-wd-mapping', syncCloud: true });
                render();
            });
        });
    }

    function bindWdCodePickerButtons(container) {
        container.querySelectorAll('.set-wd-pick-code').forEach(btn => {
            btn.addEventListener('click', () => {
                const code = btn.getAttribute('data-pick-code') || '';
                if (!code) return;
                if (wdCodePickerTarget === 'paired') {
                    const pairedInp = container.querySelector('#setWdMapPairedCodes');
                    if (pairedInp) {
                        const cur = window.ERPWdMapping ? window.ERPWdMapping.normalizePairedCodes(pairedInp.value) : [];
                        if (!cur.includes(code)) cur.push(code);
                        pairedInp.value = cur.join(', ');
                        pairedInp.focus();
                    }
                } else {
                    const codeInp = container.querySelector('#setWdMapCode');
                    if (codeInp) {
                        codeInp.value = code;
                        codeInp.focus();
                    }
                }
            });
        });
    }

    // ------------------------------------------------------------
    // Event Binding
    // ------------------------------------------------------------
    function bindSettingsEvents(container, settings) {
        container.querySelectorAll('[data-set-tab]').forEach(btn => {
            btn.addEventListener('click', () => {
                activeSubTab = btn.getAttribute('data-set-tab');
                render();
            });
        });

        const closeBanner = container.querySelector('#setCloseBanner');
        if (closeBanner) {
            closeBanner.addEventListener('click', () => {
                statusMessage = '';
                render();
            });
        }

        // 1) Major Categories (대분류) & Sub-Categories / Product Models (중분류) CRUD + Price Matrix
        const db = window.PRICE_CALC_DB || { products: {}, categories: {}, bracketsAndExtras: [], geniusBrackets: [] };

        // 1-0) Major Category (대분류) Cards, Create, Edit, Delete
        const openCreateCategoryModal = () => {
            categoryModalState = { mode: 'create', targetKey: null };
            render();
        };
        container.querySelector('#setBtnOpenAddCategoryModal')?.addEventListener('click', openCreateCategoryModal);
        container.querySelector('#setBtnAddCategoryInline')?.addEventListener('click', openCreateCategoryModal);

        container.querySelectorAll('.set-major-cat-card').forEach(card => {
            card.addEventListener('click', (e) => {
                if (e.target.closest('button')) return;
                const ck = card.getAttribute('data-cat-card');
                if (!ck) return;
                productCatalogFilterCat = (productCatalogFilterCat === ck) ? 'ALL' : ck;
                render();
            });
        });

        container.querySelectorAll('.set-cat-add-sub-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const ck = btn.getAttribute('data-cat-key') || 'FAA';
                const firstInCat = Object.keys(db.products || {}).find(k => db.products[k]?.category === ck) || null;
                productModalState = {
                    mode: 'create',
                    targetKey: null,
                    cloneFromKey: firstInCat,
                    draftCategory: ck
                };
                render();
            });
        });

        container.querySelectorAll('.set-cat-edit-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const ck = btn.getAttribute('data-cat-key');
                if (!ck) return;
                categoryModalState = { mode: 'edit', targetKey: ck };
                render();
            });
        });

        container.querySelectorAll('.set-cat-delete-btn').forEach(btn => {
            btn.addEventListener('click', async (e) => {
                e.stopPropagation();
                const ck = btn.getAttribute('data-cat-key');
                if (!ck) return;
                const childKeys = Object.keys(db.products || {}).filter(k => db.products[k]?.category === ck);
                const msg = childKeys.length > 0
                    ? t(
                        `Major Category "${ck}" contains ${childKeys.length} sub-category model(s).\nDeleting this category will ALSO delete those ${childKeys.length} model(s). Continue?`,
                        `대분류 "${ck}" 아래에 ${childKeys.length}개의 중분류 제품이 등록되어 있습니다.\n대분류를 삭제하면 하위 중분류 제품 ${childKeys.length}개도 함께 삭제됩니다. 계속하시겠습니까?`
                    )
                    : t(
                        `Delete Major Category "${ck}"?`,
                        `대분류 "${ck}"을(를) 삭제하시겠습니까?`
                    );
                if (!confirm(msg)) return;

                if (db.categories && typeof db.categories === 'object') {
                    delete db.categories[ck];
                }
                if (!Array.isArray(db.deletedCategoryKeys)) db.deletedCategoryKeys = [];
                if (!db.deletedCategoryKeys.includes(ck)) db.deletedCategoryKeys.push(ck);

                if (childKeys.length > 0) {
                    if (!Array.isArray(db.deletedProductKeys)) db.deletedProductKeys = [];
                    childKeys.forEach(pk => {
                        delete db.products[pk];
                        if (!db.deletedProductKeys.includes(pk)) db.deletedProductKeys.push(pk);
                    });
                }

                if (window.ERPPriceDB && typeof window.ERPPriceDB.rebuildCategoryModelIndexes === 'function') {
                    window.ERPPriceDB.rebuildCategoryModelIndexes(db);
                }
                let cloudOk = false;
                if (window.ERPPriceDB && typeof window.ERPPriceDB.saveAndSyncToSupabase === 'function') {
                    const res = await window.ERPPriceDB.saveAndSyncToSupabase(db);
                    cloudOk = Boolean(res && res.ok);
                }
                if (productCatalogFilterCat === ck) productCatalogFilterCat = 'ALL';
                if (selectedMatrixCategory === ck) {
                    const remaining = getDynamicCategoryMetaList(db);
                    selectedMatrixCategory = remaining[0]?.key || 'FAA';
                }
                statusMessage = cloudOk
                    ? t(`Deleted Major Category "${ck}" & synced to Supabase DB!`, `대분류 "${ck}" 삭제 완료 및 Supabase DB 동기화 완료!`)
                    : t(`Deleted Major Category "${ck}".`, `대분류 "${ck}" 삭제 완료.`);
                render();
            });
        });

        // Major Category Modal Events
        const catModalEl = container.querySelector('#setCategoryCrudModal');
        if (catModalEl && categoryModalState) {
            const closeCatModal = () => {
                categoryModalState = null;
                render();
            };
            catModalEl.querySelector('#btnCloseCatCrudModal')?.addEventListener('click', closeCatModal);
            catModalEl.querySelector('#btnCancelCatCrudModal')?.addEventListener('click', closeCatModal);
            catModalEl.addEventListener('click', (e) => {
                if (e.target === catModalEl) closeCatModal();
            });

            // Auto-fill Short & Label when typing Key in Create mode
            const catKeyInp = catModalEl.querySelector('#catCrudKey');
            const catShortInp = catModalEl.querySelector('#catCrudShort');
            const catLabelInp = catModalEl.querySelector('#catCrudLabel');
            if (catKeyInp && categoryModalState.mode !== 'edit') {
                if (catShortInp) catShortInp.addEventListener('input', () => { catShortInp.dataset.manual = '1'; });
                if (catLabelInp) catLabelInp.addEventListener('input', () => { catLabelInp.dataset.manual = '1'; });
                catKeyInp.addEventListener('input', () => {
                    const up = catKeyInp.value.toUpperCase();
                    if (catShortInp && catShortInp.dataset.manual !== '1') catShortInp.value = up;
                    if (catLabelInp && catLabelInp.dataset.manual !== '1') catLabelInp.value = up;
                });
            }

            catModalEl.querySelectorAll('.cat-color-swatch-btn').forEach(sw => {
                sw.addEventListener('click', () => {
                    const bg = sw.getAttribute('data-bg');
                    const fg = sw.getAttribute('data-fg');
                    const bgInp = catModalEl.querySelector('#catCrudBg');
                    const fgInp = catModalEl.querySelector('#catCrudFg');
                    if (bgInp) bgInp.value = bg;
                    if (fgInp) fgInp.value = fg;
                    catModalEl.querySelectorAll('.cat-color-swatch-btn').forEach(other => {
                        const isSel = other === sw;
                        other.style.borderColor = isSel ? '#0f172a' : 'transparent';
                        other.style.boxShadow = isSel ? '0 0 0 2px rgba(37,99,235,0.28)' : 'none';
                        const rawTxt = other.textContent.replace(/^✓\s*/, '');
                        other.textContent = (isSel ? '✓ ' : '') + rawTxt;
                    });
                });
            });

            catModalEl.querySelector('#setCategoryCrudForm')?.addEventListener('submit', async (e) => {
                e.preventDefault();
                const isEdit = categoryModalState.mode === 'edit';
                const rawKey = isEdit
                    ? categoryModalState.targetKey
                    : String((catModalEl.querySelector('#catCrudKey') || {}).value || '').trim().toUpperCase().replace(/\s+/g, ' ');
                const shortVal = String((catModalEl.querySelector('#catCrudShort') || {}).value || rawKey).trim();
                const labelVal = String((catModalEl.querySelector('#catCrudLabel') || {}).value || rawKey).trim();
                const bgVal = String((catModalEl.querySelector('#catCrudBg') || {}).value || '#cffafe').trim();
                const fgVal = String((catModalEl.querySelector('#catCrudFg') || {}).value || '#155e75').trim();
                const discVal = String((catModalEl.querySelector('#catCrudDiscountCode') || {}).value || '').trim();

                if (!rawKey) {
                    alert(t('Please enter a Major Category Code.', '대분류 코드를 입력해 주세요.'));
                    return;
                }
                if (!db.categories || typeof db.categories !== 'object' || Array.isArray(db.categories)) {
                    db.categories = {};
                }
                if (!isEdit && db.categories[rawKey]) {
                    alert(t(`Major Category "${rawKey}" already exists.`, `대분류 "${rawKey}"이(가) 이미 존재합니다.`));
                    return;
                }

                db.categories[rawKey] = {
                    ...(db.categories[rawKey] || {}),
                    label: labelVal || rawKey,
                    short: shortVal || rawKey,
                    bg: bgVal,
                    fg: fgVal,
                    discountCode: discVal,
                    ready: true
                };
                if (Array.isArray(db.deletedCategoryKeys)) {
                    db.deletedCategoryKeys = db.deletedCategoryKeys.filter(k => k !== rawKey);
                }

                let cloudOk = false;
                if (window.ERPPriceDB && typeof window.ERPPriceDB.saveAndSyncToSupabase === 'function') {
                    const res = await window.ERPPriceDB.saveAndSyncToSupabase(db);
                    cloudOk = Boolean(res && res.ok);
                }

                categoryModalState = null;
                productCatalogFilterCat = rawKey;
                statusMessage = isEdit
                    ? (cloudOk
                        ? t(`Updated Major Category "${rawKey}" & synced to Supabase DB!`, `대분류 "${rawKey}" 수정 완료 및 Supabase DB 동기화 완료!`)
                        : t(`Updated Major Category "${rawKey}"!`, `대분류 "${rawKey}" 수정 완료!`))
                    : (cloudOk
                        ? t(`Created Major Category "${rawKey}" & synced to New Order / Supabase DB!`, `신규 대분류 "${rawKey}" 생성 완료! 이제 [+ 중분류 추가]로 하위 제품을 등록할 수 있습니다.`)
                        : t(`Created Major Category "${rawKey}"!`, `신규 대분류 "${rawKey}" 생성 완료!`));
                render();
            });
        }

        // 1-A) Product Catalog Filter / Search / Add / Edit / Copy / Delete
        container.querySelectorAll('.set-prod-cat-pill').forEach(btn => {
            btn.addEventListener('click', () => {
                productCatalogFilterCat = btn.getAttribute('data-cat-filter') || 'ALL';
                render();
            });
        });

        const prodSearchInp = container.querySelector('#setProdCatalogSearchInput');
        if (prodSearchInp) {
            prodSearchInp.addEventListener('input', (e) => {
                productCatalogSearch = e.target.value;
                render();
                const restored = container.querySelector('#setProdCatalogSearchInput');
                if (restored) {
                    restored.focus();
                    restored.setSelectionRange(productCatalogSearch.length, productCatalogSearch.length);
                }
            });
        }

        const openCreateProductModal = () => {
            flushDomEditsToMemory();
            const defaultCat = (productCatalogFilterCat !== 'ALL') ? productCatalogFilterCat : (selectedMatrixCategory || 'FAA');
            const firstInCat = Object.keys(db.products || {}).find(k => db.products[k]?.category === defaultCat) || null;
            productModalState = {
                mode: 'create',
                targetKey: null,
                cloneFromKey: firstInCat,
                draftCategory: defaultCat
            };
            render();
        };
        container.querySelector('#setBtnOpenAddProductModal')?.addEventListener('click', openCreateProductModal);
        container.querySelector('#setBtnAddProductInline')?.addEventListener('click', openCreateProductModal);

        container.querySelectorAll('.set-prod-catalog-row').forEach(row => {
            row.addEventListener('click', (e) => {
                if (e.target.closest('button, input, label, a, .toggle-switch, .set-prod-select-matrix-btn, .set-prod-delete-btn')) return;
                flushDomEditsToMemory();
                const pk = row.getAttribute('data-prod-key');
                if (!pk || !db.products?.[pk]) return;
                productModalState = {
                    mode: 'edit',
                    targetKey: pk,
                    cloneFromKey: null,
                    draftCategory: db.products[pk].category || 'FAA'
                };
                render();
            });
        });

        container.querySelectorAll('.set-prod-visibility-toggle').forEach(chk => {
            chk.addEventListener('click', (e) => e.stopPropagation());
            chk.addEventListener('change', async (e) => {
                e.stopPropagation();
                const pk = chk.getAttribute('data-prod-key');
                if (!pk || !db.products?.[pk]) return;
                const willShow = Boolean(chk.checked);
                db.products[pk].hidden = !willShow;
                if (window.ERPPriceDB && typeof window.ERPPriceDB.rebuildCategoryModelIndexes === 'function') {
                    window.ERPPriceDB.rebuildCategoryModelIndexes(db);
                }
                let cloudOk = false;
                if (window.ERPPriceDB && typeof window.ERPPriceDB.saveAndSyncToSupabase === 'function') {
                    const res = await window.ERPPriceDB.saveAndSyncToSupabase(db);
                    cloudOk = Boolean(res && res.ok);
                }
                const prodLabel = db.products[pk].name || pk;
                statusMessage = willShow
                    ? (cloudOk
                        ? t(`"${prodLabel}" is now VISIBLE in New Order (synced to Supabase).`, `"${prodLabel}" 항목이 New Order에 표시되도록 변경되었습니다. (DB 동기화 완료)`)
                        : t(`"${prodLabel}" is now VISIBLE in New Order.`, `"${prodLabel}" 항목이 New Order에 표시되도록 변경되었습니다.`))
                    : (cloudOk
                        ? t(`"${prodLabel}" is now HIDDEN from New Order (synced to Supabase).`, `"${prodLabel}" 항목이 New Order에서 숨김 처리되었습니다. (DB 동기화 완료)`)
                        : t(`"${prodLabel}" is now HIDDEN from New Order.`, `"${prodLabel}" 항목이 New Order에서 숨김 처리되었습니다.`));
                render();
            });
        });

        container.querySelectorAll('.set-prod-select-matrix-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                flushDomEditsToMemory();
                const pk = btn.getAttribute('data-prod-key');
                const pc = btn.getAttribute('data-prod-cat');
                const pt = btn.getAttribute('data-price-type');
                if (pc) selectedMatrixCategory = pc;
                if (pk) selectedMatrixModelKey = pk;
                if (pt) selectedMatrixPriceType = pt;
                activeSubTab = 'products';
                render();
                const matEl = document.getElementById('setMatrixEditorSection');
                if (matEl) matEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
            });
        });

        container.querySelectorAll('.set-prod-edit-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                flushDomEditsToMemory();
                const pk = btn.getAttribute('data-prod-key');
                if (!pk || !db.products?.[pk]) return;
                productModalState = {
                    mode: 'edit',
                    targetKey: pk,
                    cloneFromKey: null,
                    draftCategory: db.products[pk].category || 'FAA'
                };
                render();
            });
        });

        container.querySelectorAll('.set-prod-copy-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                flushDomEditsToMemory();
                const pk = btn.getAttribute('data-prod-key');
                if (!pk || !db.products?.[pk]) return;
                productModalState = {
                    mode: 'copy',
                    targetKey: null,
                    cloneFromKey: pk,
                    draftCategory: db.products[pk].category || 'FAA'
                };
                render();
            });
        });

        container.querySelectorAll('.set-prod-delete-btn').forEach(btn => {
            btn.addEventListener('click', async (e) => {
                e.stopPropagation();
                flushDomEditsToMemory();
                const pk = btn.getAttribute('data-prod-key');
                if (!pk || !db.products?.[pk]) return;
                const targetProd = db.products[pk];
                const sameCatCount = Object.values(db.products).filter(p => p && p.category === targetProd.category).length;
                if (sameCatCount <= 1) {
                    if (!confirm(t(
                        `"${targetProd.name || pk}" is the LAST product in [${targetProd.category}]. Delete anyway?`,
                        `"${targetProd.name || pk}"은(는) [${targetProd.category}] 카테고리의 마지막 제품입니다. 정말 삭제하시겠습니까?`
                    ))) return;
                } else {
                    if (!confirm(t(
                        `Delete product "${targetProd.name || pk}" (${pk})?\nIt will be removed from Settings & New Order immediately.`,
                        `제품 "${targetProd.name || pk}" (${pk})을(를) 삭제하시겠습니까?\nSettings와 New Order 메뉴에서 즉시 제거됩니다.`
                    ))) return;
                }

                delete db.products[pk];
                if (!Array.isArray(db.deletedProductKeys)) db.deletedProductKeys = [];
                if (!db.deletedProductKeys.includes(pk)) db.deletedProductKeys.push(pk);

                if (window.ERPPriceDB && typeof window.ERPPriceDB.rebuildCategoryModelIndexes === 'function') {
                    window.ERPPriceDB.rebuildCategoryModelIndexes(db);
                }

                let cloudOk = false;
                if (window.ERPPriceDB && typeof window.ERPPriceDB.saveAndSyncToSupabase === 'function') {
                    const res = await window.ERPPriceDB.saveAndSyncToSupabase(db);
                    cloudOk = Boolean(res && res.ok);
                }

                if (selectedMatrixModelKey === pk) {
                    const fallbackKey = Object.keys(db.products).find(k => db.products[k]?.category === selectedMatrixCategory)
                        || Object.keys(db.products)[0]
                        || '';
                    selectedMatrixModelKey = fallbackKey;
                }

                statusMessage = cloudOk
                    ? t(`Deleted product "${targetProd.name || pk}" & synced to Supabase DB!`, `제품 "${targetProd.name || pk}" 삭제 완료 및 Supabase DB 동기화 완료!`)
                    : t(`Deleted product "${targetProd.name || pk}" (saved locally).`, `제품 "${targetProd.name || pk}" 삭제 완료.`);
                render();
            });
        });

        // Product Add / Edit / Copy Modal Events
        const prodModalEl = container.querySelector('#setProductCrudModal');
        if (prodModalEl && productModalState) {
            const closeProdModal = () => {
                productModalState = null;
                render();
            };
            prodModalEl.querySelector('#btnCloseProdCrudModal')?.addEventListener('click', closeProdModal);
            prodModalEl.querySelector('#btnCancelProdCrudModal')?.addEventListener('click', closeProdModal);
            prodModalEl.addEventListener('click', (e) => {
                if (e.target === prodModalEl) closeProdModal();
            });

            const catSelEl = prodModalEl.querySelector('#prodCrudCategory');
            if (catSelEl) {
                catSelEl.addEventListener('change', () => {
                    const nextCat = catSelEl.value;
                    if (productModalState.mode === 'edit') {
                        productModalState = {
                            ...productModalState,
                            draftCategory: nextCat
                        };
                    } else {
                        const firstInCat = Object.keys(db.products || {}).find(k => db.products[k]?.category === nextCat) || null;
                        productModalState = {
                            ...productModalState,
                            draftCategory: nextCat,
                            cloneFromKey: firstInCat
                        };
                    }
                    render();
                });
            }

            const tplSelEl = prodModalEl.querySelector('#prodCrudTemplate');
            if (tplSelEl && productModalState.mode !== 'edit') {
                tplSelEl.addEventListener('change', () => {
                    productModalState = {
                        ...productModalState,
                        cloneFromKey: tplSelEl.value || null
                    };
                    render();
                });
            }

            const nameInpEl = prodModalEl.querySelector('#prodCrudName');
            const keyInpEl = prodModalEl.querySelector('#prodCrudKey');
            if (nameInpEl && keyInpEl && productModalState.mode !== 'edit') {
                keyInpEl.addEventListener('input', () => { keyInpEl.dataset.manualEdit = '1'; });
                nameInpEl.addEventListener('input', () => {
                    if (keyInpEl.dataset.manualEdit === '1') return;
                    const curCat = (catSelEl ? catSelEl.value : productModalState.draftCategory) || 'FAA';
                    keyInpEl.value = slugifyProductKey(nameInpEl.value, curCat);
                });
            }

            const crudForm = prodModalEl.querySelector('#setProductCrudForm');
            if (crudForm) {
                crudForm.addEventListener('submit', async (e) => {
                    e.preventDefault();
                    const isEdit = productModalState.mode === 'edit';
                    const cat = (catSelEl && catSelEl.value)
                        || productModalState.draftCategory
                        || (isEdit ? db.products[productModalState.targetKey]?.category : '')
                        || 'FAA';
                    const displayName = ((prodModalEl.querySelector('#prodCrudName') || {}).value || '').trim();
                    const rawKey = isEdit
                        ? productModalState.targetKey
                        : (((prodModalEl.querySelector('#prodCrudKey') || {}).value || '').trim() || slugifyProductKey(displayName, cat));
                    const cleanKey = isEdit
                        ? rawKey
                        : rawKey.toLowerCase().replace(/[^a-z0-9_]+/g, '_').replace(/^_+|_+$/g, '');
                    const groupVal = ((prodModalEl.querySelector('#prodCrudGroup') || {}).value || '').trim();
                    const subModelVal = ((prodModalEl.querySelector('#prodCrudSubModel') || {}).value || '').trim();

                    if (!displayName) {
                        alert(t('Please enter a Product Display Name.', '제품 표시명을 입력해 주세요.'));
                        return;
                    }
                    if (!cleanKey) {
                        alert(t('Please enter a valid Product Key (letters/numbers/underscore).', '유효한 제품 키(영문/숫자/밑줄)를 입력해 주세요.'));
                        return;
                    }
                    if (!isEdit && db.products && db.products[cleanKey]) {
                        alert(t(
                            `Product Key "${cleanKey}" already exists. Please choose a different key.`,
                            `제품 키 "${cleanKey}"이(가) 이미 존재합니다. 다른 키를 입력해 주세요.`
                        ));
                        return;
                    }

                    const defTiers = getDefaultTiersForCategory(cat);
                    const widthsArr = parseNumericTiersCsv((prodModalEl.querySelector('#prodCrudWidths') || {}).value, defTiers.widths);
                    const projsArr = parseNumericTiersCsv((prodModalEl.querySelector('#prodCrudProjs') || {}).value, defTiers.projections);

                    const tplKey = !isEdit ? ((tplSelEl && tplSelEl.value) || productModalState.cloneFromKey || '') : '';
                    const baseObj = isEdit
                        ? JSON.parse(JSON.stringify(db.products[cleanKey]))
                        : (tplKey && db.products[tplKey]
                            ? JSON.parse(JSON.stringify(db.products[tplKey]))
                            : { category: cat });

                    baseObj.category = cat;
                    baseObj.name = displayName;
                    if (cat === 'FAA') {
                        baseObj.series = groupVal || baseObj.series || 'Custom Series';
                    } else if (cat === 'DROP A' || cat === 'OZTECH') {
                        baseObj.group = (groupVal || baseObj.group || (cat === 'OZTECH' ? 'CUSTOM' : 'GENIUS')).toUpperCase();
                        if (subModelVal) {
                            baseObj.subModel = subModelVal.toUpperCase();
                            if (cat === 'OZTECH') baseObj.subType = subModelVal.toUpperCase();
                        } else if (!baseObj.subModel) {
                            baseObj.subModel = displayName.toUpperCase();
                        }
                    } else if (groupVal) {
                        baseObj.series = groupVal;
                    }

                    baseObj.projections = projsArr;

                    if (cat === 'OZTECH') {
                        const wantSingle = Boolean(prodModalEl.querySelector('#prodCrudModSingle')?.checked);
                        const wantDouble = Boolean(prodModalEl.querySelector('#prodCrudModDouble')?.checked);
                        const wantTriple = Boolean(prodModalEl.querySelector('#prodCrudModTriple')?.checked);
                        const enabledMods = [];
                        if (wantSingle) enabledMods.push('single');
                        if (wantDouble) enabledMods.push('double');
                        if (wantTriple) enabledMods.push('triple');
                        if (enabledMods.length === 0) enabledMods.push('single');

                        if (!baseObj.modulePrices || typeof baseObj.modulePrices !== 'object') baseObj.modulePrices = {};
                        const defaultOzMods = db.oztechModules || {};
                        ['single', 'double', 'triple'].forEach(mk => {
                            if (enabledMods.includes(mk)) {
                                const modCfg = (baseObj.moduleConfig && baseObj.moduleConfig[mk]) || defaultOzMods[mk] || {};
                                const modWidths = modCfg.overhangWidths && modCfg.overhangWidths.length
                                    ? [...(modCfg.widths || widthsArr), ...modCfg.overhangWidths]
                                    : (modCfg.widths || widthsArr);
                                baseObj.modulePrices[mk] = syncMatrixToDimensions(baseObj.modulePrices[mk], projsArr, modWidths);
                            } else {
                                delete baseObj.modulePrices[mk];
                            }
                        });
                        baseObj.widths = widthsArr;
                    } else {
                        baseObj.widths = widthsArr;
                        baseObj.prices = syncMatrixToDimensions(baseObj.prices, projsArr, widthsArr);

                        if (cat === 'FAA') {
                            const wantKit = Boolean(prodModalEl.querySelector('#prodCrudHasKit')?.checked);
                            if (wantKit) {
                                baseObj.kitWidths = [...widthsArr];
                                baseObj.kitPrices = syncMatrixToDimensions(baseObj.kitPrices || baseObj.prices, projsArr, widthsArr);
                            } else {
                                delete baseObj.kitPrices;
                                delete baseObj.kitWidths;
                            }
                            if (!baseObj.powderCoat) {
                                baseObj.powderCoat = {
                                    standard: { name: 'Black, Charcoal, Paperbark, APO Grey, Woodland Grey', prices: widthsArr.map(() => 70) },
                                    non_standard: { name: 'NON STANDARD FRAME COLOUR (OTHERS)', prices: widthsArr.map(() => 250) }
                                };
                            }
                        } else {
                            const wantSpring = Boolean(prodModalEl.querySelector('#prodCrudHasSpring')?.checked);
                            const wantMotorised = Boolean(prodModalEl.querySelector('#prodCrudHasMotorised')?.checked);
                            if (wantSpring) {
                                baseObj.springPrices = syncMatrixToDimensions(baseObj.springPrices, projsArr, widthsArr);
                            } else {
                                delete baseObj.springPrices;
                            }
                            if (wantMotorised) {
                                baseObj.motorisedPrices = syncMatrixToDimensions(baseObj.motorisedPrices, projsArr, widthsArr);
                            } else {
                                delete baseObj.motorisedPrices;
                            }
                            if ((cat === 'DROP A' || cat === 'WINDOW AWNINGS') && !baseObj.powderCoat) {
                                baseObj.powderCoat = {
                                    standard: { name: 'Standard Colours', prices: widthsArr.map(() => 50) },
                                    non_standard: { name: 'NON STANDARD FRAME COLOUR (OTHERS)', prices: widthsArr.map(() => 180) }
                                };
                            }
                        }
                    }

                    // Sync Powder Coat price array length to match updated widths length if present
                    if (baseObj.powderCoat && Array.isArray(baseObj.widths)) {
                        ['standard', 'non_standard'].forEach(tierKey => {
                            const arr = baseObj.powderCoat[tierKey]?.prices;
                            if (Array.isArray(arr) && arr.length !== baseObj.widths.length) {
                                const lastVal = arr.length > 0 ? arr[arr.length - 1] : 0;
                                baseObj.powderCoat[tierKey].prices = baseObj.widths.map((_, idx) => arr[idx] !== undefined ? arr[idx] : lastVal);
                            }
                        });
                    }

                    if (!db.products) db.products = {};
                    db.products[cleanKey] = baseObj;
                    if (Array.isArray(db.deletedProductKeys)) {
                        db.deletedProductKeys = db.deletedProductKeys.filter(k => k !== cleanKey);
                    }
                    if (window.ERPPriceDB && typeof window.ERPPriceDB.rebuildCategoryModelIndexes === 'function') {
                        window.ERPPriceDB.rebuildCategoryModelIndexes(db);
                    }

                    let cloudOk = false;
                    if (window.ERPPriceDB && typeof window.ERPPriceDB.saveAndSyncToSupabase === 'function') {
                        const res = await window.ERPPriceDB.saveAndSyncToSupabase(db);
                        cloudOk = Boolean(res && res.ok);
                    }

                    selectedMatrixCategory = cat;
                    selectedMatrixModelKey = cleanKey;
                    const availTypes = getMatrixPriceTypesForProduct(baseObj);
                    if (!availTypes.some(pt => pt.key === selectedMatrixPriceType)) {
                        selectedMatrixPriceType = availTypes[0].key;
                    }
                    productModalState = null;
                    statusMessage = isEdit
                        ? (cloudOk
                            ? t(`Updated product "${displayName}" & synced to Supabase DB!`, `제품 "${displayName}" 수정 완료 및 Supabase DB 동기화 완료!`)
                            : t(`Updated product "${displayName}"!`, `제품 "${displayName}" 수정 완료!`))
                        : (cloudOk
                            ? t(`Created new product "${displayName}" & synced to New Order / Supabase DB!`, `신규 제품 "${displayName}" 등록 완료! (New Order 및 Supabase DB 즉시 반영)`)
                            : t(`Created new product "${displayName}"!`, `신규 제품 "${displayName}" 등록 완료!`));
                    render();
                });
            }
        }

        const flushDomEditsToMemory = () => {
            const currentProd = db.products && db.products[selectedMatrixModelKey];
            const modelNameInput = container.querySelector('#setMatrixModelNameInput');
            if (currentProd && modelNameInput && modelNameInput.value.trim()) {
                currentProd.name = modelNameInput.value.trim();
            }
            if (currentProd) {
                const ref = getMatrixDataRef(currentProd, selectedMatrixPriceType);
                container.querySelectorAll('.set-matrix-cell-input').forEach(inp => {
                    const p = Number(inp.getAttribute('data-proj'));
                    const w = Number(inp.getAttribute('data-width'));
                    const val = Number(inp.value) || 0;
                    if (!ref.matrix[p]) ref.matrix[p] = {};
                    ref.matrix[p][w] = val;
                });
            }

            // Flush Bracket Edits
            container.querySelectorAll('.set-brk-id').forEach(el => {
                const listKey = el.getAttribute('data-list');
                const idx = Number(el.getAttribute('data-idx'));
                const targetArr = listKey === 'genius' ? db.geniusBrackets : db.bracketsAndExtras;
                if (targetArr && targetArr[idx]) targetArr[idx].id = el.value.trim();
            });
            container.querySelectorAll('.set-brk-name').forEach(el => {
                const listKey = el.getAttribute('data-list');
                const idx = Number(el.getAttribute('data-idx'));
                const targetArr = listKey === 'genius' ? db.geniusBrackets : db.bracketsAndExtras;
                if (targetArr && targetArr[idx]) targetArr[idx].name = el.value.trim();
            });
            container.querySelectorAll('.set-brk-price').forEach(el => {
                const listKey = el.getAttribute('data-list');
                const idx = Number(el.getAttribute('data-idx'));
                const targetArr = listKey === 'genius' ? db.geniusBrackets : db.bracketsAndExtras;
                if (targetArr && targetArr[idx]) targetArr[idx].price = Number(el.value) || 0;
            });
            container.querySelectorAll('.set-brk-unit').forEach(el => {
                const listKey = el.getAttribute('data-list');
                const idx = Number(el.getAttribute('data-idx'));
                const targetArr = listKey === 'genius' ? db.geniusBrackets : db.bracketsAndExtras;
                if (targetArr && targetArr[idx]) targetArr[idx].unit = el.value.trim() || 'ea';
            });

            return settings.products || [];
        };

        const matCatSel = container.querySelector('#setMatrixCategorySelect');
        if (matCatSel) {
            matCatSel.addEventListener('change', () => {
                flushDomEditsToMemory();
                selectedMatrixCategory = matCatSel.value;
                render();
            });
        }

        const matModSel = container.querySelector('#setMatrixModelSelect');
        if (matModSel) {
            matModSel.addEventListener('change', () => {
                flushDomEditsToMemory();
                selectedMatrixModelKey = matModSel.value;
                render();
            });
        }

        const matTypeSel = container.querySelector('#setMatrixPriceTypeSelect');
        if (matTypeSel) {
            matTypeSel.addEventListener('change', () => {
                flushDomEditsToMemory();
                selectedMatrixPriceType = matTypeSel.value;
                render();
            });
        }

        const btnBulkPct = container.querySelector('#setBtnApplyBulkPct');
        if (btnBulkPct) {
            btnBulkPct.addEventListener('click', () => {
                flushDomEditsToMemory();
                const pctInput = container.querySelector('#setMatrixBulkPctInput');
                const pct = parseFloat(pctInput ? pctInput.value : '0') || 0;
                if (pct === 0) return;
                const currentProd = db.products && db.products[selectedMatrixModelKey];
                if (!currentProd) return;
                const ref = getMatrixDataRef(currentProd, selectedMatrixPriceType);
                const factor = 1 + (pct / 100);
                ref.projections.forEach(p => {
                    if (!ref.matrix[p]) return;
                    ref.widths.forEach(w => {
                        const oldVal = Number(ref.matrix[p][w]) || 0;
                        if (oldVal > 0) {
                            ref.matrix[p][w] = Math.round(oldVal * factor);
                        }
                    });
                });
                statusMessage = t(
                    `Applied ${pct > 0 ? '+' : ''}${pct}% adjustment to [${currentProd.name}] price table. Click [Save All & Sync to Supabase DB] to persist.`,
                    `[${currentProd.name}] 가격표에 ${pct > 0 ? '+' : ''}${pct}% 일괄 조정이 적용되었습니다. [전체 단가 저장 + Supabase DB 적용]을 눌러 확정하세요.`
                );
                render();
            });
        }

        const btnResetPriceDb = container.querySelector('#setBtnResetDefaultPriceDb');
        if (btnResetPriceDb) {
            btnResetPriceDb.addEventListener('click', async () => {
                if (!confirm(t('Restore all Awning Full Set price matrices to factory defaults and sync to Supabase?', '모든 완제품(Awning Full Set) 가격 매트릭스를 초기 기본값으로 복원하고 Supabase에 반영하시겠습니까?'))) return;
                if (window.ERPPriceDB && typeof window.ERPPriceDB.resetToDefaultAndSync === 'function') {
                    await window.ERPPriceDB.resetToDefaultAndSync();
                }
                statusMessage = t('Restored factory default Full Set price matrices and synced to Supabase.', '완제품 초기 단가표가 복원되어 Supabase DB에 반영되었습니다.');
                render();
            });
        }

        const btnAddBracket = container.querySelector('#setBtnAddBracketRow');
        if (btnAddBracket) {
            btnAddBracket.addEventListener('click', () => {
                flushDomEditsToMemory();
                if (!Array.isArray(db.bracketsAndExtras)) db.bracketsAndExtras = [];
                db.bracketsAndExtras.push({
                    id: 'custom_bracket_' + (db.bracketsAndExtras.length + 1),
                    name: 'New Custom Bracket / Extra',
                    price: 50,
                    unit: 'ea'
                });
                render();
            });
        }

        container.querySelectorAll('[data-del-brk-idx]').forEach(btn => {
            btn.addEventListener('click', () => {
                flushDomEditsToMemory();
                const listKey = btn.getAttribute('data-del-brk-list');
                const idx = Number(btn.getAttribute('data-del-brk-idx'));
                if (listKey === 'genius' && Array.isArray(db.geniusBrackets)) {
                    db.geniusBrackets.splice(idx, 1);
                } else if (Array.isArray(db.bracketsAndExtras)) {
                    db.bracketsAndExtras.splice(idx, 1);
                }
                render();
            });
        });

        // Section 1: Export / Import Current Price Matrix Sheet Only
        const btnExportCurMatrix = container.querySelector('#setBtnExportCurrentMatrix');
        if (btnExportCurMatrix) {
            btnExportCurMatrix.addEventListener('click', () => {
                flushDomEditsToMemory();
                exportCurrentMatrixSheet();
            });
        }

        const btnImportCurMatrix = container.querySelector('#setBtnImportCurrentMatrix');
        const matrixSheetInput = container.querySelector('#setMatrixSheetImportInput');
        if (btnImportCurMatrix && matrixSheetInput) {
            btnImportCurMatrix.addEventListener('click', () => {
                matrixSheetInput.value = '';
                matrixSheetInput.click();
            });
            matrixSheetInput.addEventListener('change', (e) => {
                const file = e.target.files && e.target.files[0];
                if (file) {
                    flushDomEditsToMemory();
                    importCurrentMatrixSheet(file, settings);
                }
            });
        }

        // Section 2: Export / Import Brackets Sheet Only
        const btnExportBrackets = container.querySelector('#setBtnExportBracketsSheet');
        if (btnExportBrackets) {
            btnExportBrackets.addEventListener('click', () => {
                flushDomEditsToMemory();
                exportBracketsSheet();
            });
        }

        const btnImportBrackets = container.querySelector('#setBtnImportBracketsSheet');
        const bracketsSheetInput = container.querySelector('#setBracketsSheetImportInput');
        if (btnImportBrackets && bracketsSheetInput) {
            btnImportBrackets.addEventListener('click', () => {
                bracketsSheetInput.value = '';
                bracketsSheetInput.click();
            });
            bracketsSheetInput.addEventListener('change', (e) => {
                const file = e.target.files && e.target.files[0];
                if (file) {
                    flushDomEditsToMemory();
                    importBracketsSheet(file, settings);
                }
            });
        }

        // Tabs 2 / 3 / 4: Export / Import Individual Master Sheet (Colors / Motors / Fabrics)
        container.querySelectorAll('[data-master-export]').forEach(btn => {
            btn.addEventListener('click', () => {
                exportSimpleMasterSheet(btn.getAttribute('data-master-export'), settings);
            });
        });
        container.querySelectorAll('[data-master-import-btn]').forEach(btn => {
            btn.addEventListener('click', () => {
                const kind = btn.getAttribute('data-master-import-btn');
                const inp = container.querySelector(`[data-master-import="${kind}"]`);
                if (inp) {
                    inp.value = '';
                    inp.click();
                }
            });
        });
        container.querySelectorAll('[data-master-import]').forEach(inp => {
            inp.addEventListener('change', (e) => {
                const file = e.target.files && e.target.files[0];
                const kind = inp.getAttribute('data-master-import');
                if (file && kind) {
                    importSimpleMasterSheet(kind, file, settings);
                }
            });
        });

        const saveProdBtn = container.querySelector('#setBtnSaveProducts');
        if (saveProdBtn) {
            saveProdBtn.addEventListener('click', async () => {
                flushDomEditsToMemory();

                let cloudOk = false;
                if (window.ERPPriceDB && typeof window.ERPPriceDB.saveAndSyncToSupabase === 'function') {
                    const res = await window.ERPPriceDB.saveAndSyncToSupabase(db);
                    cloudOk = Boolean(res && res.ok);
                }

                saveSettings(
                    settings,
                    cloudOk
                        ? 'All Awning Full Set matrices and brackets saved & synced to Supabase DB!'
                        : 'All Awning Full Set matrices and brackets saved locally!',
                    cloudOk
                        ? '완제품(Awning Full Set) 전체 가격 매트릭스 및 브라켓 단가가 저장되어 Supabase DB에 즉시 반영되었습니다!'
                        : '완제품(Awning Full Set) 가격 매트릭스 및 브라켓 단가가 저장되었습니다!'
                );
            });
        }

        // 2) Live Frame / Powder Coat Colors DB (Options, Product Width Prices, OZTECH & Louvre)
        container.querySelectorAll('[data-pc-subview]').forEach(btn => {
            btn.addEventListener('click', () => {
                const nextView = btn.getAttribute('data-pc-subview') || 'options';
                if (nextView !== pcSubView) {
                    pcSubView = nextView;
                    editingPcOptionKey = null;
                    render();
                }
            });
        });
        const pcModelSel = container.querySelector('#setPcModelSelect');
        if (pcModelSel) {
            pcModelSel.addEventListener('change', () => {
                pcSelectedModelKey = pcModelSel.value;
                render();
            });
        }
        const btnCancelEditPcOpt = container.querySelector('#btnCancelEditPcOpt');
        if (btnCancelEditPcOpt) {
            btnCancelEditPcOpt.addEventListener('click', () => {
                editingPcOptionKey = null;
                render();
            });
        }
        const addColorForm = container.querySelector('#setAddColorForm');
        if (addColorForm) {
            addColorForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                const curDb = (window.ERPPriceDB && window.ERPPriceDB.getDb()) || window.PRICE_CALC_DB;
                if (!curDb) return;
                if (!curDb.powderCoatOptions) curDb.powderCoatOptions = {};
                const label = ((container.querySelector('#setColorName') || {}).value || '').trim();
                const tierRaw = ((container.querySelector('#setColorTier') || {}).value || 'included').trim();
                let key = ((container.querySelector('#setColorCode') || {}).value || '').trim().toLowerCase().replace(/[^a-z0-9_]/g, '_');
                if (!label) return;
                if (editingPcOptionKey) {
                    key = editingPcOptionKey;
                } else if (!key) {
                    key = label.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || `colour_${Date.now()}`;
                }
                const tier = (tierRaw === 'standard' || tierRaw === 'non_standard') ? tierRaw : null;
                curDb.powderCoatOptions[key] = { label, tier };
                const wasEdit = Boolean(editingPcOptionKey);
                editingPcOptionKey = null;
                if (window.ERPPriceDB?.saveAndSyncToSupabase) await window.ERPPriceDB.saveAndSyncToSupabase(curDb);
                statusMessage = wasEdit
                    ? t(`Updated colour [${label}] & synced to Orders!`, `컬러 [${label}] 수정 및 오더 DB 반영 완료!`)
                    : t(`Added colour [${label}] & synced to Orders!`, `컬러 [${label}] 추가 및 오더 DB 반영 완료!`);
                render();
            });
        }
        container.querySelectorAll('[data-edit-pc-opt]').forEach(btn => {
            btn.addEventListener('click', () => {
                editingPcOptionKey = btn.getAttribute('data-edit-pc-opt');
                render();
            });
        });
        container.querySelectorAll('[data-del-color]').forEach(btn => {
            btn.addEventListener('click', async () => {
                const key = btn.getAttribute('data-del-color');
                const curDb = (window.ERPPriceDB && window.ERPPriceDB.getDb()) || window.PRICE_CALC_DB;
                if (!curDb?.powderCoatOptions?.[key]) return;
                if (key === 'white' || key === 'other_durolly') return;
                const label = curDb.powderCoatOptions[key].label || key;
                if (!window.confirm(t(`Delete colour [${label}] from New Order options?`, `컬러 [${label}] 항목을 오더 옵션에서 삭제하시겠습니까?`))) return;
                delete curDb.powderCoatOptions[key];
                if (editingPcOptionKey === key) editingPcOptionKey = null;
                if (window.ERPPriceDB?.saveAndSyncToSupabase) await window.ERPPriceDB.saveAndSyncToSupabase(curDb);
                statusMessage = t(`Deleted colour [${label}] & synced to Orders.`, `컬러 [${label}] 항목이 삭제되었습니다.`);
                render();
            });
        });
        const btnSaveAllPcOptions = container.querySelector('#btnSaveAllPcOptions');
        if (btnSaveAllPcOptions) {
            btnSaveAllPcOptions.addEventListener('click', async () => {
                const curDb = (window.ERPPriceDB && window.ERPPriceDB.getDb()) || window.PRICE_CALC_DB;
                if (!curDb?.powderCoatOptions) return;
                container.querySelectorAll('.set-pc-opt-label').forEach(inp => {
                    const k = inp.getAttribute('data-pc-key');
                    if (k && curDb.powderCoatOptions[k]) {
                        const val = inp.value.trim();
                        if (val) curDb.powderCoatOptions[k].label = val;
                    }
                });
                container.querySelectorAll('.set-pc-opt-tier').forEach(sel => {
                    const k = sel.getAttribute('data-pc-key');
                    if (k && curDb.powderCoatOptions[k]) {
                        const tv = sel.value;
                        curDb.powderCoatOptions[k].tier = (tv === 'standard' || tv === 'non_standard') ? tv : null;
                    }
                });
                if (window.ERPPriceDB?.saveAndSyncToSupabase) await window.ERPPriceDB.saveAndSyncToSupabase(curDb);
                statusMessage = t('Saved all Powder Coat colours & synced to New Order & Supabase!', '모든 파우더코팅 컬러 설정이 New Order 및 클라우드 DB에 저장되었습니다!');
                render();
            });
        }
        const btnResetDefaultPcOptions = container.querySelector('#btnResetDefaultPcOptions');
        if (btnResetDefaultPcOptions) {
            btnResetDefaultPcOptions.addEventListener('click', async () => {
                const curDb = (window.ERPPriceDB && window.ERPPriceDB.getDb()) || window.PRICE_CALC_DB;
                const defDb = window.DEFAULT_PRICE_CALC_DB;
                if (!curDb || !defDb?.powderCoatOptions) return;
                if (!window.confirm(t('Restore default Powder Coat colour list?', '파우더코팅 컬러 목록을 기본값으로 복원하시겠습니까?'))) return;
                curDb.powderCoatOptions = JSON.parse(JSON.stringify(defDb.powderCoatOptions));
                if (curDb.powderCoatOptions.other_durolly) curDb.powderCoatOptions.other_durolly.label = 'OTHERS';
                editingPcOptionKey = null;
                if (window.ERPPriceDB?.saveAndSyncToSupabase) await window.ERPPriceDB.saveAndSyncToSupabase(curDb);
                statusMessage = t('Restored default Powder Coat colours.', '파우더코팅 컬러 목록이 기본값으로 복원되었습니다.');
                render();
            });
        }
        const btnSaveProductPcPrices = container.querySelector('#btnSaveProductPcPrices');
        if (btnSaveProductPcPrices) {
            btnSaveProductPcPrices.addEventListener('click', async () => {
                const curDb = (window.ERPPriceDB && window.ERPPriceDB.getDb()) || window.PRICE_CALC_DB;
                const prod = curDb?.products?.[pcSelectedModelKey];
                if (!prod?.powderCoat) return;
                container.querySelectorAll('.set-pc-prod-price').forEach(inp => {
                    const tier = inp.getAttribute('data-tier');
                    const widx = parseInt(inp.getAttribute('data-widx'), 10);
                    if (tier && !isNaN(widx) && prod.powderCoat[tier]?.prices) {
                        prod.powderCoat[tier].prices[widx] = Math.max(0, Math.round(Number(inp.value) || 0));
                    }
                });
                if (window.ERPPriceDB?.saveAndSyncToSupabase) await window.ERPPriceDB.saveAndSyncToSupabase(curDb);
                statusMessage = t(`Saved Powder Coat prices for [${prod.name}] & synced to Orders!`, `[${prod.name}] 파우더코팅 너비별 단가가 저장되어 오더에 즉시 반영되었습니다!`);
                render();
            });
        }
        const btnResetProductPcPrices = container.querySelector('#btnResetProductPcPrices');
        if (btnResetProductPcPrices) {
            btnResetProductPcPrices.addEventListener('click', async () => {
                const curDb = (window.ERPPriceDB && window.ERPPriceDB.getDb()) || window.PRICE_CALC_DB;
                const defProd = window.DEFAULT_PRICE_CALC_DB?.products?.[pcSelectedModelKey];
                const prod = curDb?.products?.[pcSelectedModelKey];
                if (!prod || !defProd?.powderCoat) return;
                if (!window.confirm(t(`Restore default Powder Coat prices for [${prod.name}]?`, `[${prod.name}] 파우더코팅 단가를 기본값으로 복원하시겠습니까?`))) return;
                prod.powderCoat = JSON.parse(JSON.stringify(defProd.powderCoat));
                if (window.ERPPriceDB?.saveAndSyncToSupabase) await window.ERPPriceDB.saveAndSyncToSupabase(curDb);
                statusMessage = t(`Restored default PC prices for [${prod.name}].`, `[${prod.name}] 파우더코팅 단가가 기본값으로 복원되었습니다.`);
                render();
            });
        }
        const btnSaveOztechLouvrePc = container.querySelector('#btnSaveOztechLouvrePc');
        if (btnSaveOztechLouvrePc) {
            btnSaveOztechLouvrePc.addEventListener('click', async () => {
                const curDb = (window.ERPPriceDB && window.ERPPriceDB.getDb()) || window.PRICE_CALC_DB;
                if (!curDb) return;
                const ozPct = Math.max(0, Number((container.querySelector('#setOztechDuratecPct') || {}).value) || 0);
                const lvPct = Math.max(0, Number((container.querySelector('#setLouvreDuratecPct') || {}).value) || 0);
                if (!curDb.oztechFullPowderCoat) curDb.oztechFullPowderCoat = { duratecRate: 0.128, widths: [], projections: [], prices: {} };
                curDb.oztechFullPowderCoat.duratecRate = Number((ozPct / 100).toFixed(6));
                ['grand_louvre', 'louvre_flex'].forEach(lk => {
                    if (curDb.products?.[lk]) {
                        if (!curDb.products[lk].powderCoatRule) curDb.products[lk].powderCoatRule = { included: 'All Duralloy Colours (Included)', duratecRate: 0.0128 };
                        curDb.products[lk].powderCoatRule.duratecRate = Number((lvPct / 100).toFixed(6));
                    }
                });
                container.querySelectorAll('.set-oz-pc-cell').forEach(inp => {
                    const p = Number(inp.getAttribute('data-proj'));
                    const w = Number(inp.getAttribute('data-width'));
                    if (!curDb.oztechFullPowderCoat.prices[p]) curDb.oztechFullPowderCoat.prices[p] = {};
                    curDb.oztechFullPowderCoat.prices[p][w] = Math.max(0, Math.round(Number(inp.value) || 0));
                });
                if (window.ERPPriceDB?.saveAndSyncToSupabase) await window.ERPPriceDB.saveAndSyncToSupabase(curDb);
                statusMessage = t(`Saved OZTECH Full PC Matrix & Duratec rates (OZTECH +${ozPct}%, Louvre +${lvPct}%)!`, `OZTECH Full PC 단가표 및 Duratec 추가율(OZTECH +${ozPct}%, Louvre +${lvPct}%)이 저장되었습니다!`);
                render();
            });
        }
        const btnResetOztechPcDefault = container.querySelector('#btnResetOztechPcDefault');
        if (btnResetOztechPcDefault) {
            btnResetOztechPcDefault.addEventListener('click', async () => {
                const curDb = (window.ERPPriceDB && window.ERPPriceDB.getDb()) || window.PRICE_CALC_DB;
                const defDb = window.DEFAULT_PRICE_CALC_DB;
                if (!curDb || !defDb?.oztechFullPowderCoat) return;
                if (!window.confirm(t('Restore default OZTECH Full PC Matrix & Duratec rates?', 'OZTECH Full PC 단가표 및 Duratec 요율을 기본값으로 복원하시겠습니까?'))) return;
                curDb.oztechFullPowderCoat = JSON.parse(JSON.stringify(defDb.oztechFullPowderCoat));
                ['grand_louvre', 'louvre_flex'].forEach(lk => {
                    if (curDb.products?.[lk] && defDb.products?.[lk]?.powderCoatRule) {
                        curDb.products[lk].powderCoatRule = JSON.parse(JSON.stringify(defDb.products[lk].powderCoatRule));
                    }
                });
                if (window.ERPPriceDB?.saveAndSyncToSupabase) await window.ERPPriceDB.saveAndSyncToSupabase(curDb);
                statusMessage = t('Restored default OZTECH & Louvre Powder Coat rules.', 'OZTECH 및 Louvre 파우더코팅 기본값이 복원되었습니다.');
                render();
            });
        }

        // 3) Live Motors & Controls DB (FAA Standard / Model-Specific / Sensors & Remotes)
        container.querySelectorAll('[data-motor-subview]').forEach(btn => {
            btn.addEventListener('click', () => {
                const nextV = btn.getAttribute('data-motor-subview') || 'faa_motors';
                if (nextV !== motorSubView) {
                    motorSubView = nextV;
                    editingSensorId = null;
                    render();
                }
            });
        });

        // 3a) FAA Standard Motors (db.motors)
        const btnSaveFaaMotors = container.querySelector('#btnSaveFaaMotors');
        if (btnSaveFaaMotors) {
            btnSaveFaaMotors.addEventListener('click', async () => {
                const curDb = (window.ERPPriceDB && window.ERPPriceDB.getDb()) || window.PRICE_CALC_DB;
                if (!curDb || !curDb.motors) return;
                container.querySelectorAll('.set-faa-motor-name').forEach(inp => {
                    const mk = inp.getAttribute('data-mkey');
                    if (mk && curDb.motors[mk]) {
                        const v = inp.value.trim();
                        if (v) curDb.motors[mk].name = v;
                    }
                });
                container.querySelectorAll('.set-faa-motor-price').forEach(inp => {
                    const mk = inp.getAttribute('data-mkey');
                    const wIdx = Number(inp.getAttribute('data-widx'));
                    if (mk && curDb.motors[mk] && !isNaN(wIdx)) {
                        if (!Array.isArray(curDb.motors[mk].prices)) curDb.motors[mk].prices = FAA_MOTOR_WIDTHS.map(() => 0);
                        curDb.motors[mk].prices[wIdx] = Math.max(0, Math.round(Number(inp.value) || 0));
                    }
                });
                if (window.ERPPriceDB?.saveAndSyncToSupabase) await window.ERPPriceDB.saveAndSyncToSupabase(curDb);
                statusMessage = t('Saved FAA Standard Motor prices & synced to Orders!', 'FAA 기본 모터 단가표가 저장되어 New Order에 실시간 반영되었습니다!');
                render();
            });
        }
        const addFaaMotorForm = container.querySelector('#setAddFaaMotorForm');
        if (addFaaMotorForm) {
            addFaaMotorForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                const curDb = (window.ERPPriceDB && window.ERPPriceDB.getDb()) || window.PRICE_CALC_DB;
                if (!curDb) return;
                const name = ((container.querySelector('#setNewFaaMotorName') || {}).value || '').trim();
                const keyInput = ((container.querySelector('#setNewFaaMotorKey') || {}).value || '').trim().toLowerCase().replace(/[^a-z0-9_]/g, '_');
                const initPrice = Math.max(0, Math.round(Number((container.querySelector('#setNewFaaMotorPrice') || {}).value) || 0));
                if (!name) return;
                const key = keyInput || name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || `motor_${Date.now()}`;
                if (!curDb.motors) curDb.motors = {};
                curDb.motors[key] = { name, prices: FAA_MOTOR_WIDTHS.map(() => initPrice) };
                if (!curDb.sensorAndRemotes) curDb.sensorAndRemotes = {};
                if (!curDb.sensorAndRemotes[key]) curDb.sensorAndRemotes[key] = [];
                if (window.ERPPriceDB?.saveAndSyncToSupabase) await window.ERPPriceDB.saveAndSyncToSupabase(curDb);
                statusMessage = t(`Added FAA Motor brand [${name}] ($${initPrice}) & synced to Orders!`, `FAA 모터 브랜드 [${name}] ($${initPrice})가 추가되어 오더 DB에 반영되었습니다!`);
                render();
            });
        }
        container.querySelectorAll('[data-del-faa-motor]').forEach(btn => {
            btn.addEventListener('click', async () => {
                const mk = btn.getAttribute('data-del-faa-motor');
                const curDb = (window.ERPPriceDB && window.ERPPriceDB.getDb()) || window.PRICE_CALC_DB;
                if (!curDb?.motors?.[mk]) return;
                if (['ace', 'alpha', 'becker', 'somfy'].includes(mk)) return;
                const label = curDb.motors[mk].name || mk;
                if (!window.confirm(t(`Delete FAA motor brand "${label}"?`, `FAA 모터 브랜드 "${label}"을(를) 삭제하시겠습니까?`))) return;
                delete curDb.motors[mk];
                if (window.ERPPriceDB?.saveAndSyncToSupabase) await window.ERPPriceDB.saveAndSyncToSupabase(curDb);
                statusMessage = t(`Deleted FAA Motor brand [${label}].`, `FAA 모터 브랜드 [${label}]이(가) 삭제되었습니다.`);
                render();
            });
        });
        const btnResetFaaMotorsDefault = container.querySelector('#btnResetFaaMotorsDefault');
        if (btnResetFaaMotorsDefault) {
            btnResetFaaMotorsDefault.addEventListener('click', async () => {
                const curDb = (window.ERPPriceDB && window.ERPPriceDB.getDb()) || window.PRICE_CALC_DB;
                const defDb = window.DEFAULT_PRICE_CALC_DB;
                if (!curDb || !defDb?.motors) return;
                if (!window.confirm(t('Restore default FAA Standard Motor prices?', 'FAA 기본 모터 단가표를 기본값으로 복원하시겠습니까?'))) return;
                curDb.motors = JSON.parse(JSON.stringify(defDb.motors));
                if (window.ERPPriceDB?.saveAndSyncToSupabase) await window.ERPPriceDB.saveAndSyncToSupabase(curDb);
                statusMessage = t('Restored default FAA Standard Motor prices.', 'FAA 기본 모터 단가표가 기본값으로 복원되었습니다.');
                render();
            });
        }

        // 3b) Model-Specific Motors (product.motors)
        const motorModelSel = container.querySelector('#setMotorModelSelect');
        if (motorModelSel) {
            motorModelSel.addEventListener('change', () => {
                motorSelectedModelKey = motorModelSel.value;
                render();
            });
        }
        container.querySelectorAll('[data-fill-prod-motor]').forEach(btn => {
            btn.addEventListener('click', () => {
                const mk = btn.getAttribute('data-mkey') || btn.getAttribute('data-fill-prod-motor');
                const fillInp = container.querySelector(`.set-prod-motor-fill-val[data-mkey="${mk}"]`);
                const val = Math.max(0, Math.round(Number(fillInp && fillInp.value) || 0));
                container.querySelectorAll(`.set-prod-motor-price[data-mkey="${mk}"]`).forEach(inp => {
                    inp.value = String(val);
                });
            });
        });
        const btnSaveProductMotors = container.querySelector('#btnSaveProductMotors');
        if (btnSaveProductMotors) {
            btnSaveProductMotors.addEventListener('click', async () => {
                const curDb = (window.ERPPriceDB && window.ERPPriceDB.getDb()) || window.PRICE_CALC_DB;
                const prod = curDb?.products?.[motorSelectedModelKey];
                if (!prod || !prod.motors) return;
                const widthCount = (prod.widths || []).length;
                container.querySelectorAll('.set-prod-motor-name').forEach(inp => {
                    const mk = inp.getAttribute('data-mkey');
                    if (mk && prod.motors[mk]) {
                        const v = inp.value.trim();
                        if (v) prod.motors[mk].name = v;
                    }
                });
                Object.keys(prod.motors).forEach(mk => {
                    const curPrices = Array.isArray(prod.motors[mk].prices) ? [...prod.motors[mk].prices] : [];
                    const nextPrices = [];
                    for (let i = 0; i < widthCount; i++) {
                        const inp = container.querySelector(`.set-prod-motor-price[data-mkey="${mk}"][data-widx="${i}"]`);
                        nextPrices.push(inp ? Math.max(0, Math.round(Number(inp.value) || 0)) : Number(curPrices[i] ?? 0));
                    }
                    // Preserve any extra trailing entries beyond widths.length (e.g. izi_slope)
                    for (let i = widthCount; i < curPrices.length; i++) {
                        nextPrices.push(nextPrices[widthCount - 1] ?? curPrices[i] ?? 0);
                    }
                    prod.motors[mk].prices = nextPrices;
                    if (typeof prod.motors[mk].subDesc === 'string' && nextPrices.length > 0) {
                        const allSame = nextPrices.slice(0, widthCount).every(v => v === nextPrices[0]);
                        if (allSame) {
                            prod.motors[mk].subDesc = nextPrices[0] === 0 ? 'Included (+$0)' : `+$${nextPrices[0]}`;
                        }
                    }
                });
                if (window.ERPPriceDB?.saveAndSyncToSupabase) await window.ERPPriceDB.saveAndSyncToSupabase(curDb);
                statusMessage = t(`Saved Motor prices for [${prod.name}] & synced to Orders!`, `[${prod.name}] 모델별 모터 단가가 저장되어 New Order에 반영되었습니다!`);
                render();
            });
        }
        const btnResetProductMotors = container.querySelector('#btnResetProductMotors');
        if (btnResetProductMotors) {
            btnResetProductMotors.addEventListener('click', async () => {
                const curDb = (window.ERPPriceDB && window.ERPPriceDB.getDb()) || window.PRICE_CALC_DB;
                const defDb = window.DEFAULT_PRICE_CALC_DB;
                const prod = curDb?.products?.[motorSelectedModelKey];
                const defProd = defDb?.products?.[motorSelectedModelKey];
                if (!prod || !defProd?.motors) return;
                if (!window.confirm(t(`Restore default Motor prices for "${prod.name}"?`, `"${prod.name}"의 모터 단가를 기본값으로 복원하시겠습니까?`))) return;
                prod.motors = JSON.parse(JSON.stringify(defProd.motors));
                if (window.ERPPriceDB?.saveAndSyncToSupabase) await window.ERPPriceDB.saveAndSyncToSupabase(curDb);
                statusMessage = t(`Restored default Motor prices for [${prod.name}].`, `[${prod.name}] 모터 단가가 기본값으로 복원되었습니다.`);
                render();
            });
        }

        // 3c) Sensors & Remotes (db.sensorAndRemotes + Grand Louvre + LouvreFlex Becker Dimmer)
        container.querySelectorAll('[data-sensor-brand]').forEach(btn => {
            btn.addEventListener('click', () => {
                const nextB = btn.getAttribute('data-sensor-brand') || 'somfy';
                if (nextB !== sensorSelectedBrand) {
                    sensorSelectedBrand = nextB;
                    editingSensorId = null;
                    render();
                }
            });
        });
        const btnCancelEditSensor = container.querySelector('#btnCancelEditSensor');
        if (btnCancelEditSensor) {
            btnCancelEditSensor.addEventListener('click', () => {
                editingSensorId = null;
                render();
            });
        }
        const addSensorForm = container.querySelector('#setAddSensorForm');
        if (addSensorForm) {
            addSensorForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                const curDb = (window.ERPPriceDB && window.ERPPriceDB.getDb()) || window.PRICE_CALC_DB;
                if (!curDb) return;
                const name = ((container.querySelector('#setSensorName') || {}).value || '').trim();
                const price = Math.max(0, Math.round(Number((container.querySelector('#setSensorPrice') || {}).value) || 0));
                const idInput = ((container.querySelector('#setSensorId') || {}).value || '').trim().toLowerCase().replace(/[^a-z0-9_]/g, '_');
                if (!name) return;

                let listRef;
                if (sensorSelectedBrand === 'grand_louvre') {
                    if (!curDb.products?.grand_louvre) return;
                    if (!Array.isArray(curDb.products.grand_louvre.sensorAndRemotes)) curDb.products.grand_louvre.sensorAndRemotes = [];
                    listRef = curDb.products.grand_louvre.sensorAndRemotes;
                } else {
                    if (!curDb.sensorAndRemotes) curDb.sensorAndRemotes = {};
                    if (!Array.isArray(curDb.sensorAndRemotes[sensorSelectedBrand])) curDb.sensorAndRemotes[sensorSelectedBrand] = [];
                    listRef = curDb.sensorAndRemotes[sensorSelectedBrand];
                }

                if (editingSensorId) {
                    const target = listRef.find(x => x.id === editingSensorId);
                    if (target) {
                        target.name = name;
                        target.price = price;
                    }
                    editingSensorId = null;
                } else {
                    const newId = idInput || `${sensorSelectedBrand}_${name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || Date.now()}`;
                    const existing = listRef.find(x => x.id === newId);
                    if (existing) {
                        existing.name = name;
                        existing.price = price;
                    } else {
                        listRef.push({ id: newId, name, price });
                    }
                }
                if (window.ERPPriceDB?.saveAndSyncToSupabase) await window.ERPPriceDB.saveAndSyncToSupabase(curDb);
                statusMessage = t(`Saved Sensor/Remote [${name}] ($${price}) & synced to Orders!`, `센서/리모컨 [${name}] ($${price})이(가) 오더 DB에 반영되었습니다!`);
                render();
            });
        }
        container.querySelectorAll('[data-edit-sensor]').forEach(btn => {
            btn.addEventListener('click', () => {
                editingSensorId = btn.getAttribute('data-edit-sensor');
                render();
            });
        });
        container.querySelectorAll('[data-del-sensor]').forEach(btn => {
            btn.addEventListener('click', async () => {
                const sid = btn.getAttribute('data-del-sensor');
                const curDb = (window.ERPPriceDB && window.ERPPriceDB.getDb()) || window.PRICE_CALC_DB;
                if (!curDb) return;
                if (!window.confirm(t(`Delete option "${sid}"?`, `옵션 "${sid}"을(를) 삭제하시겠습니까?`))) return;
                if (sensorSelectedBrand === 'grand_louvre') {
                    if (curDb.products?.grand_louvre?.sensorAndRemotes) {
                        curDb.products.grand_louvre.sensorAndRemotes = curDb.products.grand_louvre.sensorAndRemotes.filter(x => x.id !== sid);
                    }
                } else if (curDb.sensorAndRemotes?.[sensorSelectedBrand]) {
                    curDb.sensorAndRemotes[sensorSelectedBrand] = curDb.sensorAndRemotes[sensorSelectedBrand].filter(x => x.id !== sid);
                }
                if (editingSensorId === sid) editingSensorId = null;
                if (window.ERPPriceDB?.saveAndSyncToSupabase) await window.ERPPriceDB.saveAndSyncToSupabase(curDb);
                statusMessage = t(`Deleted Sensor/Remote [${sid}].`, `센서/리모컨 [${sid}]이(가) 삭제되었습니다.`);
                render();
            });
        });
        const btnSaveAllSensors = container.querySelector('#btnSaveAllSensors');
        if (btnSaveAllSensors) {
            btnSaveAllSensors.addEventListener('click', async () => {
                const curDb = (window.ERPPriceDB && window.ERPPriceDB.getDb()) || window.PRICE_CALC_DB;
                if (!curDb) return;
                const listRef = sensorSelectedBrand === 'grand_louvre'
                    ? (curDb.products?.grand_louvre?.sensorAndRemotes || [])
                    : (curDb.sensorAndRemotes?.[sensorSelectedBrand] || []);
                let updated = 0;
                listRef.forEach(item => {
                    const nInp = container.querySelector(`.set-sensor-inline-name[data-sid="${item.id}"]`);
                    const pInp = container.querySelector(`.set-sensor-inline-price[data-sid="${item.id}"]`);
                    if (nInp && nInp.value.trim()) item.name = nInp.value.trim();
                    if (pInp) item.price = Math.max(0, Math.round(Number(pInp.value) || 0));
                    updated++;
                });
                const dimNameInp = container.querySelector('#setLouvreDimmerName');
                const dimPriceInp = container.querySelector('#setLouvreDimmerPrice');
                if (curDb.products?.louvre_flex && dimPriceInp) {
                    if (!curDb.products.louvre_flex.dimmerByMotor) curDb.products.louvre_flex.dimmerByMotor = {};
                    curDb.products.louvre_flex.dimmerByMotor.becker = {
                        id: 'louvre_flex_dimmer',
                        name: (dimNameInp && dimNameInp.value.trim()) || 'Dimmer Option (Becker Exclusive)',
                        price: Math.max(0, Math.round(Number(dimPriceInp.value) || 0))
                    };
                }
                if (window.ERPPriceDB?.saveAndSyncToSupabase) await window.ERPPriceDB.saveAndSyncToSupabase(curDb);
                statusMessage = t(`Saved ${updated} Sensors/Remotes & LouvreFlex Dimmer to Order DB!`, `센서/리모컨 ${updated}건 및 LouvreFlex 디머 단가가 저장되었습니다!`);
                render();
            });
        }
        const btnSaveLouvreDimmer = container.querySelector('#btnSaveLouvreDimmer');
        if (btnSaveLouvreDimmer) {
            btnSaveLouvreDimmer.addEventListener('click', async () => {
                const curDb = (window.ERPPriceDB && window.ERPPriceDB.getDb()) || window.PRICE_CALC_DB;
                if (!curDb?.products?.louvre_flex) return;
                const name = ((container.querySelector('#setLouvreDimmerName') || {}).value || '').trim() || 'Dimmer Option (Becker Exclusive)';
                const price = Math.max(0, Math.round(Number((container.querySelector('#setLouvreDimmerPrice') || {}).value) || 0));
                if (!curDb.products.louvre_flex.dimmerByMotor) curDb.products.louvre_flex.dimmerByMotor = {};
                curDb.products.louvre_flex.dimmerByMotor.becker = { id: 'louvre_flex_dimmer', name, price };
                if (window.ERPPriceDB?.saveAndSyncToSupabase) await window.ERPPriceDB.saveAndSyncToSupabase(curDb);
                statusMessage = t(`Saved LouvreFlex Becker Dimmer ($${price}) & synced to Orders!`, `LouvreFlex Becker 디머 단가 ($${price})가 오더 DB에 반영되었습니다!`);
                render();
            });
        }
        const btnResetSensorsDefault = container.querySelector('#btnResetSensorsDefault');
        if (btnResetSensorsDefault) {
            btnResetSensorsDefault.addEventListener('click', async () => {
                const curDb = (window.ERPPriceDB && window.ERPPriceDB.getDb()) || window.PRICE_CALC_DB;
                const defDb = window.DEFAULT_PRICE_CALC_DB;
                if (!curDb || !defDb?.sensorAndRemotes) return;
                if (!window.confirm(t('Restore default Sensors, Remotes & LouvreFlex Dimmer prices?', '센서/리모컨 및 LouvreFlex 디머 단가를 기본값으로 복원하시겠습니까?'))) return;
                curDb.sensorAndRemotes = JSON.parse(JSON.stringify(defDb.sensorAndRemotes));
                if (curDb.products?.grand_louvre && defDb.products?.grand_louvre?.sensorAndRemotes) {
                    curDb.products.grand_louvre.sensorAndRemotes = JSON.parse(JSON.stringify(defDb.products.grand_louvre.sensorAndRemotes));
                }
                if (curDb.products?.louvre_flex && defDb.products?.louvre_flex?.dimmerByMotor) {
                    curDb.products.louvre_flex.dimmerByMotor = JSON.parse(JSON.stringify(defDb.products.louvre_flex.dimmerByMotor));
                }
                editingSensorId = null;
                if (window.ERPPriceDB?.saveAndSyncToSupabase) await window.ERPPriceDB.saveAndSyncToSupabase(curDb);
                statusMessage = t('Restored default Sensors & Remotes.', '센서 및 리모컨 기본값이 복원되었습니다.');
                render();
            });
        }

        // 4) Live Order Fabric Surcharge DB (Standard & OZTECH)
        container.querySelectorAll('[data-fabric-group]').forEach(btn => {
            btn.addEventListener('click', () => {
                const nextGrp = btn.getAttribute('data-fabric-group') || 'standard';
                if (nextGrp !== fabricDbGroup) {
                    fabricDbGroup = nextGrp;
                    fabricCategoryFilter = 'ALL';
                    fabricSearchQuery = '';
                    editingFabricKey = null;
                    render();
                }
            });
        });
        container.querySelectorAll('[data-fabric-cat]').forEach(btn => {
            btn.addEventListener('click', () => {
                fabricCategoryFilter = btn.getAttribute('data-fabric-cat') || 'ALL';
                render();
            });
        });
        const fabSearchInp = container.querySelector('#setFabricSearchInput');
        if (fabSearchInp) {
            fabSearchInp.addEventListener('input', () => {
                fabricSearchQuery = fabSearchInp.value || '';
                const curPos = fabSearchInp.selectionStart;
                render();
                const reFocused = container.querySelector('#setFabricSearchInput');
                if (reFocused) {
                    reFocused.focus();
                    try { reFocused.setSelectionRange(curPos, curPos); } catch (_) {}
                }
            });
        }
        const btnCancelEditFabric = container.querySelector('#btnCancelEditFabric');
        if (btnCancelEditFabric) {
            btnCancelEditFabric.addEventListener('click', () => {
                editingFabricKey = null;
                render();
            });
        }
        const addFabricForm = container.querySelector('#setAddFabricForm');
        if (addFabricForm) {
            addFabricForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                const db = (window.ERPPriceDB && window.ERPPriceDB.getDb()) || window.PRICE_CALC_DB;
                if (!db) return alert(t('Price DB is not loaded.', '단가 DB가 로드되지 않았습니다.'));
                const isOz = fabricDbGroup === 'oztech';
                const dict = isOz ? (db.oztechFabrics = db.oztechFabrics || {}) : (db.fabrics = db.fabrics || {});
                const category = ((container.querySelector('#setFabricCategory') || {}).value || (isOz ? 'Translucent' : 'Acrylic')).trim();
                const name = ((container.querySelector('#setFabricName') || {}).value || '').trim();
                const rate = Math.max(0, Number((container.querySelector('#setFabricRate') || {}).value) || 0);
                const rollWidth = isOz ? Math.max(500, Math.round(Number((container.querySelector('#setFabricRollWidth') || {}).value) || 3000)) : null;
                let key = ((container.querySelector('#setFabricCode') || {}).value || '').trim().toLowerCase().replace(/[^a-z0-9_]/g, '_');
                if (!name) return;
                if (editingFabricKey && editingFabricKey.group === fabricDbGroup) {
                    key = editingFabricKey.key;
                } else {
                    if (!key) {
                        const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || `fabric_${Date.now()}`;
                        key = isOz && !slug.startsWith('oz_') ? `oz_${slug}` : slug;
                    } else if (isOz && !key.startsWith('oz_')) {
                        key = `oz_${key}`;
                    }
                }
                dict[key] = isOz
                    ? { category, name, fabricWidth: rollWidth, rate }
                    : { category, name, rate };
                const wasEdit = Boolean(editingFabricKey);
                editingFabricKey = null;
                if (window.ERPPriceDB && typeof window.ERPPriceDB.saveAndSyncToSupabase === 'function') {
                    await window.ERPPriceDB.saveAndSyncToSupabase(db);
                }
                statusMessage = wasEdit
                    ? t(`Updated fabric [${name}] (+$${rate}/m²) & synced to Orders!`, `원단 [${name}] (+$${rate}/m²) 수정 및 오더 단가 DB 반영 완료!`)
                    : t(`Added fabric [${name}] (+$${rate}/m²) & synced to Orders!`, `원단 [${name}] (+$${rate}/m²) 추가 및 오더 단가 DB 반영 완료!`);
                render();
            });
        }
        container.querySelectorAll('[data-edit-fabric]').forEach(btn => {
            btn.addEventListener('click', () => {
                const fk = btn.getAttribute('data-edit-fabric');
                if (!fk) return;
                editingFabricKey = { group: fabricDbGroup, key: fk };
                render();
            });
        });
        container.querySelectorAll('[data-del-fabric]').forEach(btn => {
            btn.addEventListener('click', async () => {
                const fk = btn.getAttribute('data-del-fabric');
                const db = (window.ERPPriceDB && window.ERPPriceDB.getDb()) || window.PRICE_CALC_DB;
                if (!db || !fk) return;
                const isOz = fabricDbGroup === 'oztech';
                const dict = isOz ? (db.oztechFabrics || {}) : (db.fabrics || {});
                const item = dict[fk];
                if (!item) return;
                if (!window.confirm(t(`Delete fabric [${item.name}] from Order Surcharge DB?`, `원단 [${item.name}] 항목을 오더 서차지 DB에서 삭제하시겠습니까?`))) return;
                delete dict[fk];
                if (editingFabricKey && editingFabricKey.key === fk) editingFabricKey = null;
                if (window.ERPPriceDB && typeof window.ERPPriceDB.saveAndSyncToSupabase === 'function') {
                    await window.ERPPriceDB.saveAndSyncToSupabase(db);
                }
                statusMessage = t(`Deleted fabric [${item.name}] & synced to Orders.`, `원단 [${item.name}] 항목이 삭제되었습니다.`);
                render();
            });
        });
        const btnSaveAllFabricRates = container.querySelector('#btnSaveAllFabricRates');
        if (btnSaveAllFabricRates) {
            btnSaveAllFabricRates.addEventListener('click', async () => {
                const db = (window.ERPPriceDB && window.ERPPriceDB.getDb()) || window.PRICE_CALC_DB;
                if (!db) return;
                const isOz = fabricDbGroup === 'oztech';
                const dict = isOz ? (db.oztechFabrics || {}) : (db.fabrics || {});
                let updatedCount = 0;
                container.querySelectorAll('.set-fabric-inline-rate').forEach(inp => {
                    const fk = inp.getAttribute('data-fabric-key');
                    if (!fk || !dict[fk]) return;
                    const nextRate = Math.max(0, Number(inp.value) || 0);
                    if (Number(dict[fk].rate || 0) !== nextRate) {
                        dict[fk].rate = nextRate;
                        updatedCount++;
                    }
                });
                if (isOz) {
                    container.querySelectorAll('.set-fabric-inline-width').forEach(inp => {
                        const fk = inp.getAttribute('data-fabric-key');
                        if (!fk || !dict[fk]) return;
                        const nextW = Math.max(500, Math.round(Number(inp.value) || 3000));
                        if (Number(dict[fk].fabricWidth || 3000) !== nextW) {
                            dict[fk].fabricWidth = nextW;
                            updatedCount++;
                        }
                    });
                }
                if (window.ERPPriceDB && typeof window.ERPPriceDB.saveAndSyncToSupabase === 'function') {
                    await window.ERPPriceDB.saveAndSyncToSupabase(db);
                }
                statusMessage = t(
                    `Saved all fabric surcharges (${updatedCount} updated) & synced to New Order & Supabase!`,
                    `원단 서차지 저장 완료 (${updatedCount}개 변경) — New Order 및 클라우드 DB에 즉시 반영되었습니다!`
                );
                render();
            });
        }
        const btnResetDefaultFabrics = container.querySelector('#btnResetDefaultFabrics');
        if (btnResetDefaultFabrics) {
            btnResetDefaultFabrics.addEventListener('click', async () => {
                const db = (window.ERPPriceDB && window.ERPPriceDB.getDb()) || window.PRICE_CALC_DB;
                const defDb = window.DEFAULT_PRICE_CALC_DB;
                if (!db || !defDb) return;
                const isOz = fabricDbGroup === 'oztech';
                const label = isOz ? 'OZTECH Roof Fabrics (14)' : 'Standard Fabrics (28)';
                if (!window.confirm(t(`Restore ${label} back to default surcharges?`, `${label} 원단 서차지 목록을 기본값으로 복원하시겠습니까?`))) return;
                if (isOz) {
                    db.oztechFabrics = JSON.parse(JSON.stringify(defDb.oztechFabrics || {}));
                } else {
                    db.fabrics = JSON.parse(JSON.stringify(defDb.fabrics || {}));
                }
                editingFabricKey = null;
                if (window.ERPPriceDB && typeof window.ERPPriceDB.saveAndSyncToSupabase === 'function') {
                    await window.ERPPriceDB.saveAndSyncToSupabase(db);
                }
                statusMessage = t(`Restored ${label} to default values.`, `${label} 기본값으로 복원되었습니다.`);
                render();
            });
        }

        // 5) BOM Rules
        container.querySelectorAll('[data-bom-prod]').forEach(btn => {
            btn.addEventListener('click', () => {
                selectedBomProduct = btn.getAttribute('data-bom-prod');
                render();
            });
        });
        const addBomForm = container.querySelector('#setAddBomForm');
        if (addBomForm) {
            addBomForm.addEventListener('submit', (e) => {
                e.preventDefault();
                const sku = (container.querySelector('#setBomSku') || {}).value.trim();
                const label = (container.querySelector('#setBomLabel') || {}).value.trim();
                const formula = (container.querySelector('#setBomFormula') || {}).value;
                const multiplier = Number((container.querySelector('#setBomMult') || {}).value) || 1;
                if (!sku || !label) return;
                const recipes = { ...(settings.bomRecipes || {}) };
                recipes[selectedBomProduct] = [...(recipes[selectedBomProduct] || []), { sku, label, formula, multiplier }];
                saveSettings(
                    { ...settings, bomRecipes: recipes },
                    `BOM auto-deduction rule added for [${selectedBomProduct}].`,
                    `[${selectedBomProduct}] 품목의 BOM 자동 차감 규칙이 추가되었습니다.`
                );
            });
        }
        container.querySelectorAll('[data-del-bom]').forEach(btn => {
            btn.addEventListener('click', () => {
                const idx = Number(btn.getAttribute('data-del-bom'));
                const recipes = { ...(settings.bomRecipes || {}) };
                recipes[selectedBomProduct] = (recipes[selectedBomProduct] || []).filter((_, i) => i !== idx);
                saveSettings(
                    { ...settings, bomRecipes: recipes },
                    `[${selectedBomProduct}] BOM rule removed.`,
                    `[${selectedBomProduct}] BOM 차감 규칙이 삭제되었습니다.`
                );
            });
        });

        // 6) Upgrade Management CRUD + Live Search + Excel Export/Import + Supabase Sync
        const bindUpgradeRowActions = () => {
            const tbody = container.querySelector('#setUpgradesTableBody');
            if (!tbody) return;
            tbody.querySelectorAll('.set-upg-toggle-status').forEach(btn => {
                btn.addEventListener('click', async () => {
                    if (!window.ERPUpgradeCatalog) return;
                    const no = btn.getAttribute('data-upg-no');
                    const todayStr = new Date().toISOString().slice(0, 10);
                    const nextList = getUpgradeCatalogList().map(it =>
                        it.upgrade_no === no
                            ? { ...it, status: it.status === 'Active' ? 'Inactive' : 'Active', updated_at: todayStr }
                            : it
                    );
                    await window.ERPUpgradeCatalog.saveAll(nextList, { source: 'settings-upgrades', syncCloud: true });
                    statusMessage = t(`Updated status for [${no}].`, `[${no}] 상태가 변경되어 저장되었습니다.`);
                    render();
                });
            });
            tbody.querySelectorAll('.set-upg-edit-btn').forEach(btn => {
                btn.addEventListener('click', () => {
                    editingUpgradeNo = btn.getAttribute('data-upg-no');
                    render();
                    const formEl = container.querySelector('#setUpgradeForm');
                    if (formEl) formEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
                });
            });
            tbody.querySelectorAll('.set-upg-del-btn').forEach(btn => {
                btn.addEventListener('click', async () => {
                    if (!window.ERPUpgradeCatalog) return;
                    const no = btn.getAttribute('data-upg-no');
                    if (!confirm(t(`Delete Upgrade item [${no}]?`, `업그레이드 항목 [${no}]을 삭제하시겠습니까?`))) return;
                    const nextList = getUpgradeCatalogList().filter(it => it.upgrade_no !== no);
                    if (editingUpgradeNo === no) editingUpgradeNo = null;
                    await window.ERPUpgradeCatalog.saveAll(nextList, { source: 'settings-upgrades', syncCloud: true });
                    statusMessage = t(`Upgrade item [${no}] deleted.`, `업그레이드 항목 [${no}]이 삭제되었습니다.`);
                    render();
                });
            });
        };

        const upgForm = container.querySelector('#setUpgradeForm');
        if (upgForm) {
            upgForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                if (!window.ERPUpgradeCatalog) return;
                const upgNo = String((container.querySelector('#setUpgNo') || {}).value || '').trim().toUpperCase();
                const name = String((container.querySelector('#setUpgName') || {}).value || '').trim();
                const wholePrice = parseFloat((container.querySelector('#setUpgWholePrice') || {}).value) || 0;
                const retailPrice = parseFloat((container.querySelector('#setUpgRetailPrice') || {}).value) || 0;
                const status = (container.querySelector('#setUpgStatus') || {}).value || 'Active';
                if (!upgNo || !name) return;

                const todayStr = new Date().toISOString().slice(0, 10);
                const list = getUpgradeCatalogList();
                const existingIdx = list.findIndex(it => it.upgrade_no.toUpperCase() === upgNo);
                const newItem = window.ERPUpgradeCatalog.normalizeUpgradeItem({
                    upgrade_no: upgNo,
                    name,
                    whole_price: wholePrice,
                    retail_price: retailPrice,
                    status,
                    updated_at: todayStr
                });

                let nextList;
                if (existingIdx >= 0) {
                    nextList = list.map((it, i) => (i === existingIdx ? newItem : it));
                    statusMessage = t(`Upgrade [${upgNo}] updated and synced.`, `업그레이드 [${upgNo}] 수정 및 동기화 완료.`);
                } else {
                    nextList = [...list, newItem];
                    statusMessage = t(`Upgrade [${upgNo} - ${name}] added and synced.`, `업그레이드 [${upgNo} - ${name}] 추가 및 동기화 완료.`);
                }
                editingUpgradeNo = null;
                await window.ERPUpgradeCatalog.saveAll(nextList, { source: 'settings-upgrades', syncCloud: true });
                render();
            });
        }

        const upgCancelBtn = container.querySelector('#setUpgCancelEditBtn');
        if (upgCancelBtn) {
            upgCancelBtn.addEventListener('click', () => {
                editingUpgradeNo = null;
                render();
            });
        }

        const upgSearchInput = container.querySelector('#setUpgSearchInput');
        if (upgSearchInput) {
            upgSearchInput.addEventListener('input', () => {
                upgradeSearchQuery = upgSearchInput.value;
                const all = getUpgradeCatalogList();
                const filtered = filterUpgradeItems(all);
                const tbody = container.querySelector('#setUpgradesTableBody');
                const cntEl = container.querySelector('#setUpgFilteredCount');
                if (tbody) tbody.innerHTML = renderUpgradeTableRowsHtml(filtered);
                if (cntEl) cntEl.textContent = t(`Showing ${filtered.length} of ${all.length}`, `${all.length}건 중 ${filtered.length}건 표시`);
                bindUpgradeRowActions();
            });
        }

        const upgStatusSel = container.querySelector('#setUpgStatusFilter');
        if (upgStatusSel) {
            upgStatusSel.addEventListener('change', () => {
                upgradeStatusFilter = upgStatusSel.value;
                render();
            });
        }

        const btnExportUpgrades = container.querySelector('#setBtnExportUpgrades');
        if (btnExportUpgrades) {
            btnExportUpgrades.addEventListener('click', exportUpgradesSheet);
        }

        const btnImportUpgrades = container.querySelector('#setBtnImportUpgrades');
        const upgFileInput = container.querySelector('#setUpgImportFileInput');
        if (btnImportUpgrades && upgFileInput) {
            btnImportUpgrades.addEventListener('click', () => {
                upgFileInput.value = '';
                upgFileInput.click();
            });
            upgFileInput.addEventListener('change', (e) => {
                const file = e.target.files && e.target.files[0];
                if (file) importUpgradesSheet(file);
            });
        }

        const btnResetUpgrades = container.querySelector('#setBtnResetUpgrades');
        if (btnResetUpgrades) {
            btnResetUpgrades.addEventListener('click', async () => {
                if (!window.ERPUpgradeCatalog) return;
                if (!confirm(t('Restore all 133 default Upgrade items (UG001~UG133) and sync to Supabase?', '기본 업그레이드 133개 품목(UG001~UG133)으로 복원하고 Supabase에 반영하시겠습니까?'))) return;
                await window.ERPUpgradeCatalog.resetToDefault();
                editingUpgradeNo = null;
                statusMessage = t('Restored default 133 Upgrade items and synced to Supabase.', '기본 133개 업그레이드 품목이 복원되어 Supabase에 동기화되었습니다.');
                render();
            });
        }

        bindUpgradeRowActions();

        // 6) Part Management (Order Brackets & Extras DB + Spare Parts Sales Catalog)
        container.querySelectorAll('[data-part-subview]').forEach(btn => {
            btn.addEventListener('click', () => {
                const nextV = btn.getAttribute('data-part-subview') || 'brackets_extras';
                if (nextV !== partSubView) {
                    partSubView = nextV;
                    editingBracketId = null;
                    editingPartNo = null;
                    render();
                }
            });
        });
        container.querySelectorAll('[data-bracket-group]').forEach(btn => {
            btn.addEventListener('click', () => {
                const nextG = btn.getAttribute('data-bracket-group') || 'faa';
                if (nextG !== partBracketGroup) {
                    partBracketGroup = nextG;
                    editingBracketId = null;
                    render();
                }
            });
        });
        const btnCancelEditBracket = container.querySelector('#btnCancelEditBracket');
        if (btnCancelEditBracket) {
            btnCancelEditBracket.addEventListener('click', () => {
                editingBracketId = null;
                render();
            });
        }
        const addBracketForm = container.querySelector('#setAddBracketForm');
        if (addBracketForm) {
            addBracketForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                const curDb = (window.ERPPriceDB && window.ERPPriceDB.getDb()) || window.PRICE_CALC_DB;
                if (!curDb) return;
                const isG = partBracketGroup === 'genius';
                const name = ((container.querySelector('#setBracketName') || {}).value || '').trim();
                const price = Math.max(0, Math.round(Number((container.querySelector('#setBracketPrice') || {}).value) || 0));
                const unit = isG ? (((container.querySelector('#setBracketUnit') || {}).value || '').trim() || 'Set') : '';
                const idInput = ((container.querySelector('#setBracketId') || {}).value || '').trim().toLowerCase().replace(/[^a-z0-9_]/g, '_');
                if (!name) return;

                if (isG) {
                    if (!Array.isArray(curDb.geniusBrackets)) curDb.geniusBrackets = [];
                } else {
                    if (!Array.isArray(curDb.bracketsAndExtras)) curDb.bracketsAndExtras = [];
                }
                const listRef = isG ? curDb.geniusBrackets : curDb.bracketsAndExtras;

                if (editingBracketId) {
                    const target = listRef.find(x => x.id === editingBracketId);
                    if (target) {
                        target.name = name;
                        target.price = price;
                        if (isG) target.unit = unit;
                    }
                    editingBracketId = null;
                } else {
                    const newId = idInput || `${isG ? 'genius_' : ''}${name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || Date.now()}`;
                    const existing = listRef.find(x => x.id === newId);
                    if (existing) {
                        existing.name = name;
                        existing.price = price;
                        if (isG) existing.unit = unit;
                    } else {
                        listRef.push(isG ? { id: newId, name, unit, price } : { id: newId, name, price });
                    }
                }
                if (window.ERPPriceDB?.saveAndSyncToSupabase) await window.ERPPriceDB.saveAndSyncToSupabase(curDb);
                statusMessage = t(`Saved [${name}] ($${price}) & synced to Orders!`, `[${name}] ($${price}) 항목이 오더 DB에 반영되었습니다!`);
                render();
            });
        }
        container.querySelectorAll('[data-edit-bracket]').forEach(btn => {
            btn.addEventListener('click', () => {
                editingBracketId = btn.getAttribute('data-edit-bracket');
                render();
            });
        });
        container.querySelectorAll('[data-del-bracket]').forEach(btn => {
            btn.addEventListener('click', async () => {
                const bid = btn.getAttribute('data-del-bracket');
                const curDb = (window.ERPPriceDB && window.ERPPriceDB.getDb()) || window.PRICE_CALC_DB;
                if (!curDb) return;
                if (!window.confirm(t(`Delete item "${bid}"?`, `항목 "${bid}"을(를) 삭제하시겠습니까?`))) return;
                if (partBracketGroup === 'genius') {
                    curDb.geniusBrackets = (curDb.geniusBrackets || []).filter(x => x.id !== bid);
                } else {
                    curDb.bracketsAndExtras = (curDb.bracketsAndExtras || []).filter(x => x.id !== bid);
                }
                if (editingBracketId === bid) editingBracketId = null;
                if (window.ERPPriceDB?.saveAndSyncToSupabase) await window.ERPPriceDB.saveAndSyncToSupabase(curDb);
                statusMessage = t(`Deleted [${bid}] from Order DB.`, `[${bid}] 항목이 오더 DB에서 삭제되었습니다.`);
                render();
            });
        });
        const btnSaveAllBrackets = container.querySelector('#btnSaveAllBrackets');
        if (btnSaveAllBrackets) {
            btnSaveAllBrackets.addEventListener('click', async () => {
                const curDb = (window.ERPPriceDB && window.ERPPriceDB.getDb()) || window.PRICE_CALC_DB;
                if (!curDb) return;
                const isG = partBracketGroup === 'genius';
                const listRef = isG ? (curDb.geniusBrackets || []) : (curDb.bracketsAndExtras || []);
                let updated = 0;
                listRef.forEach(item => {
                    const nInp = container.querySelector(`.set-bracket-inline-name[data-bid="${item.id}"]`);
                    const pInp = container.querySelector(`.set-bracket-inline-price[data-bid="${item.id}"]`);
                    const uInp = isG ? container.querySelector(`.set-bracket-inline-unit[data-bid="${item.id}"]`) : null;
                    if (nInp && nInp.value.trim()) item.name = nInp.value.trim();
                    if (pInp) item.price = Math.max(0, Math.round(Number(pInp.value) || 0));
                    if (uInp && uInp.value.trim()) item.unit = uInp.value.trim();
                    updated++;
                });
                if (window.ERPPriceDB?.saveAndSyncToSupabase) await window.ERPPriceDB.saveAndSyncToSupabase(curDb);
                statusMessage = t(`Saved ${updated} Brackets/Extras & synced to Orders!`, `브라켓/부자재 ${updated}건이 저장되어 New Order에 반영되었습니다!`);
                render();
            });
        }
        const btnResetBracketsDefault = container.querySelector('#btnResetBracketsDefault');
        if (btnResetBracketsDefault) {
            btnResetBracketsDefault.addEventListener('click', async () => {
                const curDb = (window.ERPPriceDB && window.ERPPriceDB.getDb()) || window.PRICE_CALC_DB;
                const defDb = window.DEFAULT_PRICE_CALC_DB;
                if (!curDb || !defDb) return;
                if (!window.confirm(t('Restore default Brackets & Extras prices?', '브라켓 및 부자재 단가를 기본값으로 복원하시겠습니까?'))) return;
                if (defDb.bracketsAndExtras) curDb.bracketsAndExtras = JSON.parse(JSON.stringify(defDb.bracketsAndExtras));
                if (defDb.geniusBrackets) curDb.geniusBrackets = JSON.parse(JSON.stringify(defDb.geniusBrackets));
                editingBracketId = null;
                if (window.ERPPriceDB?.saveAndSyncToSupabase) await window.ERPPriceDB.saveAndSyncToSupabase(curDb);
                statusMessage = t('Restored default Brackets & Extras.', '브라켓 및 부자재 기본값이 복원되었습니다.');
                render();
            });
        }

        // 6b) Spare Parts Sales Catalog (ERPPartCatalog)
        const bindPartCatalogRowActions = () => {
            container.querySelectorAll('.set-part-edit-btn').forEach(btn => {
                btn.addEventListener('click', () => {
                    editingPartNo = btn.getAttribute('data-part-no');
                    render();
                });
            });
            container.querySelectorAll('.set-part-del-btn').forEach(btn => {
                btn.addEventListener('click', async () => {
                    if (!window.ERPPartCatalog) return;
                    const pNo = btn.getAttribute('data-part-no');
                    const list = getPartCatalogList();
                    const target = list.find(x => x.part_no === pNo);
                    if (!target) return;
                    if (!confirm(t(`Delete Part [${pNo} - ${target.name}]?`, `파트 [${pNo} - ${target.name}]을(를) 삭제하시겠습니까?`))) return;
                    const nextList = list.filter(x => x.part_no !== pNo);
                    if (editingPartNo === pNo) editingPartNo = null;
                    await window.ERPPartCatalog.saveAll(nextList, { source: 'settings-parts', syncCloud: true });
                    statusMessage = t(`Deleted Part [${pNo}].`, `파트 [${pNo}]이(가) 삭제되었습니다.`);
                    render();
                });
            });
            container.querySelectorAll('.set-part-toggle-status').forEach(btn => {
                btn.addEventListener('click', async () => {
                    if (!window.ERPPartCatalog) return;
                    const pNo = btn.getAttribute('data-part-no');
                    const list = getPartCatalogList().map(x => {
                        if (x.part_no !== pNo) return x;
                        return { ...x, status: x.status === 'Active' ? 'Inactive' : 'Active' };
                    });
                    await window.ERPPartCatalog.saveAll(list, { source: 'settings-parts', syncCloud: true });
                    render();
                });
            });
        };

        const partCatalogForm = container.querySelector('#setPartCatalogForm');
        if (partCatalogForm) {
            partCatalogForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                if (!window.ERPPartCatalog) return;
                const pNo = ((container.querySelector('#setPartNo') || {}).value || '').trim();
                const name = ((container.querySelector('#setPartName') || {}).value || '').trim();
                const wholePrice = parseFloat((container.querySelector('#setPartWholePrice') || {}).value) || 0;
                const retailPrice = parseFloat((container.querySelector('#setPartRetailPrice') || {}).value) || 0;
                const status = ((container.querySelector('#setPartStatus') || {}).value || 'Active').trim();
                if (!pNo || !name) return;

                const d = new Date();
                const todayAu = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
                const list = getPartCatalogList();
                const newItem = window.ERPPartCatalog.normalizePartItem({
                    part_no: pNo,
                    name,
                    whole_price: wholePrice,
                    retail_price: retailPrice,
                    status,
                    updated_at: todayAu
                });

                const idx = list.findIndex(x => String(x.part_no).trim().toUpperCase() === pNo.toUpperCase());
                let nextList;
                if (idx >= 0) {
                    nextList = list.map((x, i) => i === idx ? newItem : x);
                    statusMessage = t(`Part [#${pNo} - ${name}] updated & synced.`, `파트 [#${pNo} - ${name}] 수정 및 동기화 완료.`);
                } else {
                    nextList = [...list, newItem];
                    statusMessage = t(`Part [#${pNo} - ${name}] added & synced.`, `파트 [#${pNo} - ${name}] 추가 및 동기화 완료.`);
                }
                editingPartNo = null;
                await window.ERPPartCatalog.saveAll(nextList, { source: 'settings-parts', syncCloud: true });
                render();
            });
        }
        const btnResetPartCatalog = container.querySelector('#setBtnResetPartCatalog');
        if (btnResetPartCatalog) {
            btnResetPartCatalog.addEventListener('click', async () => {
                if (!window.ERPPartCatalog) return;
                if (!confirm(t('Restore all 418 default Part List items (Part No. 1~760) and sync to Supabase?', '기본 파트 리스트 418개 품목(Part No. 1~760)으로 복원하고 Supabase에 반영하시겠습니까?'))) return;
                await window.ERPPartCatalog.resetToDefault();
                editingPartNo = null;
                statusMessage = t('Restored default 418 Part List items and synced to Supabase.', '기본 418개 파트 리스트가 복원되어 Supabase에 동기화되었습니다.');
                render();
            });
        }
        const partCancelBtn = container.querySelector('#setPartCancelEditBtn');
        if (partCancelBtn) {
            partCancelBtn.addEventListener('click', () => {
                editingPartNo = null;
                render();
            });
        }
        const partSearchInput = container.querySelector('#setPartSearchInput');
        if (partSearchInput) {
            partSearchInput.addEventListener('input', () => {
                partSearchQuery = partSearchInput.value;
                const all = getPartCatalogList();
                const filtered = filterPartCatalogItems(all);
                const tbody = container.querySelector('#setPartsCatalogTableBody');
                const cntEl = container.querySelector('#setPartFilteredCount');
                if (tbody) tbody.innerHTML = renderPartCatalogRowsHtml(filtered);
                if (cntEl) cntEl.textContent = t(`Showing ${filtered.length} of ${all.length}`, `${all.length}건 중 ${filtered.length}건 표시`);
                bindPartCatalogRowActions();
            });
        }
        const partStatusSel = container.querySelector('#setPartStatusFilter');
        if (partStatusSel) {
            partStatusSel.addEventListener('change', () => {
                partStatusFilter = partStatusSel.value;
                render();
            });
        }
        const btnExportPartCatalog = container.querySelector('#setBtnExportPartCatalog');
        if (btnExportPartCatalog) {
            btnExportPartCatalog.addEventListener('click', exportPartsCatalogSheet);
        }
        const btnImportPartCatalog = container.querySelector('#setBtnImportPartCatalog');
        const partFileInput = container.querySelector('#setPartImportFileInput');
        if (btnImportPartCatalog && partFileInput) {
            btnImportPartCatalog.addEventListener('click', () => {
                partFileInput.value = '';
                partFileInput.click();
            });
            partFileInput.addEventListener('change', (e) => {
                const file = e.target.files && e.target.files[0];
                if (file) importPartsCatalogSheet(file);
            });
        }
        bindPartCatalogRowActions();

        // 8) Work Direction Profile & Part Mapping Events
        container.querySelectorAll('[data-wd-prod]').forEach(btn => {
            btn.addEventListener('click', () => {
                wdMapProductFilter = btn.getAttribute('data-wd-prod') || 'ALL';
                render();
            });
        });
        container.querySelectorAll('[data-wd-type]').forEach(btn => {
            btn.addEventListener('click', () => {
                wdMapTypeFilter = btn.getAttribute('data-wd-type') || 'ALL';
                render();
            });
        });
        const wdStatusSel = container.querySelector('#setWdMapStatusFilter');
        if (wdStatusSel) {
            wdStatusSel.addEventListener('change', () => {
                wdMapStatusFilter = wdStatusSel.value;
                render();
            });
        }
        const wdSearchInp = container.querySelector('#setWdMapSearchInput');
        if (wdSearchInp) {
            wdSearchInp.addEventListener('input', () => {
                wdMapSearchQuery = wdSearchInp.value;
                const all = getWdMappingsList();
                const filtered = filterWdMappings(all);
                const tbody = container.querySelector('#setWdMapTableBody');
                const cntEl = container.querySelector('#setWdMapCountLabel');
                if (tbody) tbody.innerHTML = renderWdMappingRowsHtml(filtered);
                if (cntEl) cntEl.textContent = t(`Showing ${filtered.length} of ${all.length}`, `${all.length}건 중 ${filtered.length}건 표시`);
                bindWdMappingRowButtons(container);
            });
        }
        const wdCancelBtn = container.querySelector('#setWdCancelEditBtn');
        if (wdCancelBtn) {
            wdCancelBtn.addEventListener('click', () => {
                editingWdMapId = null;
                render();
            });
        }
        const wdPickPrimaryBtn = container.querySelector('#setWdPickForPrimary');
        const wdPickPairedBtn = container.querySelector('#setWdPickForPaired');
        const updateWdPickerTargetUi = (nextTarget) => {
            wdCodePickerTarget = nextTarget;
            const tag = container.querySelector('#setWdPickerTargetTag');
            if (tag) {
                tag.textContent = `→ ${nextTarget === 'paired' ? t('Paired Code', '동반 코드') : t('Main Code', '메인 코드')}`;
                tag.style.background = nextTarget === 'paired' ? '#e0f2fe' : '#eff6ff';
                tag.style.color = nextTarget === 'paired' ? '#0369a1' : '#1d4ed8';
            }
            if (wdPickPrimaryBtn) {
                wdPickPrimaryBtn.style.background = nextTarget === 'primary' ? '#1d4ed8' : '';
                wdPickPrimaryBtn.style.color = nextTarget === 'primary' ? '#fff' : '';
                wdPickPrimaryBtn.style.borderColor = nextTarget === 'primary' ? '#1d4ed8' : '';
            }
            if (wdPickPairedBtn) {
                wdPickPairedBtn.style.background = nextTarget === 'paired' ? '#0369a1' : '';
                wdPickPairedBtn.style.color = nextTarget === 'paired' ? '#fff' : '';
                wdPickPairedBtn.style.borderColor = nextTarget === 'paired' ? '#0369a1' : '';
            }
            const searchEl = container.querySelector('#setWdCodePickerSearch');
            if (searchEl) searchEl.focus();
        };
        if (wdPickPrimaryBtn) wdPickPrimaryBtn.addEventListener('click', () => updateWdPickerTargetUi('primary'));
        if (wdPickPairedBtn) wdPickPairedBtn.addEventListener('click', () => updateWdPickerTargetUi('paired'));

        const wdPickerSearch = container.querySelector('#setWdCodePickerSearch');
        const wdTypeSel = container.querySelector('#setWdMapType');
        const refreshWdCodePicker = () => {
            const listEl = container.querySelector('#setWdCodePickerList');
            if (!listEl) return;
            const typeVal = wdTypeSel ? wdTypeSel.value : '';
            listEl.innerHTML = renderWdCodePickerItemsHtml(wdCodePickerQuery, typeVal);
            bindWdCodePickerButtons(container);
        };
        if (wdPickerSearch) {
            wdPickerSearch.addEventListener('input', () => {
                wdCodePickerQuery = wdPickerSearch.value;
                refreshWdCodePicker();
            });
        }
        if (wdTypeSel) {
            wdTypeSel.addEventListener('change', refreshWdCodePicker);
        }

        const wdForm = container.querySelector('#setWdMappingForm');
        if (wdForm) {
            wdForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                if (!window.ERPWdMapping) return;
                const product = ((container.querySelector('#setWdMapProduct') || {}).value || 'OZTECH').trim().toUpperCase();
                const item_type = ((container.querySelector('#setWdMapType') || {}).value || 'PART').trim().toUpperCase();
                const wd_key = ((container.querySelector('#setWdMapKey') || {}).value || '').trim().toUpperCase();
                const display_name = ((container.querySelector('#setWdMapDisplayName') || {}).value || '').trim() || wd_key;
                const code = ((container.querySelector('#setWdMapCode') || {}).value || '').trim().toUpperCase();
                const match_mode = ((container.querySelector('#setWdMapMatchMode') || {}).value || 'EXACT').trim().toUpperCase();
                const paired_codes = ((container.querySelector('#setWdMapPairedCodes') || {}).value || '').trim();
                const notes = ((container.querySelector('#setWdMapNotes') || {}).value || '').trim();
                const auto_deduct = Boolean((container.querySelector('#setWdMapAutoDeduct') || {}).checked);
                if (!wd_key) return;

                const list = getWdMappingsList();
                const newItem = window.ERPWdMapping.normalizeItem({
                    id: editingWdMapId || undefined,
                    product,
                    item_type,
                    wd_key,
                    display_name,
                    code,
                    match_mode,
                    paired_codes,
                    auto_deduct,
                    notes,
                    active: true
                }, list.length + 1);

                let nextList;
                if (editingWdMapId) {
                    nextList = list.map(x => x.id === editingWdMapId ? newItem : x);
                } else {
                    const dupIdx = list.findIndex(x => x.product === product && x.item_type === item_type && x.wd_key === wd_key);
                    if (dupIdx >= 0) {
                        newItem.id = list[dupIdx].id;
                        nextList = list.map((x, idx) => idx === dupIdx ? newItem : x);
                    } else {
                        nextList = [...list, newItem];
                    }
                }
                const wasEdit = Boolean(editingWdMapId);
                editingWdMapId = null;
                const res = await window.ERPWdMapping.saveAll(nextList, { source: 'settings-wd-mapping', syncCloud: true });
                statusMessage = wasEdit
                    ? t(`Updated mapping [${display_name} → ${code || 'Unmapped'}]${res.cloudOk ? ' & synced to Supabase!' : '.'}`, `맵핑 [${display_name} → ${code || '미연결'}] 수정${res.cloudOk ? ' 및 Supabase 동기화 완료!' : ' 완료.'}`)
                    : t(`Added mapping [${display_name} → ${code || 'Unmapped'}]${res.cloudOk ? ' & synced to Supabase!' : '.'}`, `맵핑 [${display_name} → ${code || '미연결'}] 추가${res.cloudOk ? ' 및 Supabase 동기화 완료!' : ' 완료.'}`);
                render();
            });
        }

        const btnSyncWd = container.querySelector('#setBtnSyncWdMappings');
        if (btnSyncWd) {
            btnSyncWd.addEventListener('click', async () => {
                if (!window.ERPWdMapping) return;
                await ensureWdCatalogHydrated(true);
                const res = await window.ERPWdMapping.syncFromSupabase(true);
                statusMessage = res.ok
                    ? t(`Synced ${res.list.length} Work Direction mappings from Supabase.`, `Supabase에서 작업지시서 맵핑 ${res.list.length}건을 동기화했습니다.`)
                    : t('No cloud mapping record found yet — saving current mappings to Supabase...', '클라우드 맵핑 기록이 없어 현재 맵핑을 Supabase에 업로드합니다...');
                if (!res.ok) {
                    await window.ERPWdMapping.saveAll(getWdMappingsList(), { source: 'settings-wd-mapping', syncCloud: true });
                    statusMessage = t('Uploaded current Work Direction mappings to Supabase!', '현재 작업지시서 맵핑을 Supabase에 업로드했습니다!');
                }
                render();
            });
        }
        const btnExportWd = container.querySelector('#setBtnExportWdMappings');
        if (btnExportWd) btnExportWd.addEventListener('click', exportWdMappingsSheet);

        const btnImportWd = container.querySelector('#setBtnImportWdMappings');
        const wdFileInp = container.querySelector('#setWdMappingImportFile');
        if (btnImportWd && wdFileInp) {
            btnImportWd.addEventListener('click', () => {
                wdFileInp.value = '';
                wdFileInp.click();
            });
            wdFileInp.addEventListener('change', (e) => {
                const f = e.target.files && e.target.files[0];
                if (f) importWdMappingsSheet(f);
            });
        }
        const btnResetWd = container.querySelector('#setBtnResetWdMappings');
        if (btnResetWd) {
            btnResetWd.addEventListener('click', async () => {
                if (!window.ERPWdMapping) return;
                if (!confirm(t('Restore all Work Direction Profile & Part mappings to factory defaults and sync to Supabase?', '작업지시서 프로파일/파트 맵핑을 초기 기본값으로 복원하고 Supabase에 반영하시겠습니까?'))) return;
                await window.ERPWdMapping.resetToDefault();
                editingWdMapId = null;
                statusMessage = t('Restored default Work Direction mappings & synced to Supabase.', '작업지시서 기본 맵핑이 복원되어 Supabase에 동기화되었습니다.');
                render();
            });
        }
        bindWdMappingRowButtons(container);
        bindWdCodePickerButtons(container);

        // 10. HR Location (Factory GPS Geofence) Events
        const hrGeoForm = container.querySelector('#setHrGeofenceForm');
        if (hrGeoForm) {
            container.querySelectorAll('.set-hr-geo-radius-preset').forEach(btn => {
                btn.addEventListener('click', () => {
                    const r = parseInt(btn.dataset.radius, 10) || HR_DEFAULT_GEOFENCE_RADIUS_M;
                    const inp = container.querySelector('#setHrGeoRadius');
                    if (inp) inp.value = String(r);
                    container.querySelectorAll('.set-hr-geo-radius-preset').forEach(b => {
                        const isSel = parseInt(b.dataset.radius, 10) === r;
                        b.style.background = isSel ? '#2563eb' : '#f1f5f9';
                        b.style.color = isSel ? '#fff' : '#334155';
                        b.style.borderColor = isSel ? '#2563eb' : '#cbd5e1';
                    });
                });
            });

            container.querySelector('#setBtnParseHrGeoCoords')?.addEventListener('click', () => {
                const raw = container.querySelector('#setHrGeoPasteCoords')?.value || '';
                const parsed = parseHrGeoCoordinatesInput(raw);
                if (!parsed) {
                    alert(t(
                        'Could not find coordinates. Paste a Google Maps link or "Latitude, Longitude" (e.g. -33.833000, 151.045000).',
                        '좌표를 인식할 수 없습니다. 구글 지도 URL 또는 "위도, 경도" 형식으로 입력해 주세요. (예: -33.833000, 151.045000)'
                    ));
                    return;
                }
                const latEl = container.querySelector('#setHrGeoLat');
                const lngEl = container.querySelector('#setHrGeoLng');
                if (latEl) latEl.value = String(parsed.lat);
                if (lngEl) lngEl.value = String(parsed.lng);
            });

            container.querySelector('#setBtnHrGeoUseCurrent')?.addEventListener('click', () => {
                if (!navigator.geolocation) {
                    alert(t('This browser does not support GPS geolocation.', '이 브라우저는 GPS 위치 기능을 지원하지 않습니다.'));
                    return;
                }
                const btn = container.querySelector('#setBtnHrGeoUseCurrent');
                const origHtml = btn ? btn.innerHTML : '';
                if (btn) {
                    btn.disabled = true;
                    btn.textContent = t('⏳ Detecting current GPS...', '⏳ 현재 GPS 위치 확인 중...');
                }
                navigator.geolocation.getCurrentPosition(
                    (pos) => {
                        const lat = Number(pos.coords.latitude.toFixed(6));
                        const lng = Number(pos.coords.longitude.toFixed(6));
                        const latEl = container.querySelector('#setHrGeoLat');
                        const lngEl = container.querySelector('#setHrGeoLng');
                        if (latEl) latEl.value = String(lat);
                        if (lngEl) lngEl.value = String(lng);
                        if (btn) {
                            btn.disabled = false;
                            btn.innerHTML = origHtml;
                        }
                        statusMessage = t(`Detected current GPS (${lat}, ${lng}). Click [Save Factory Location] to apply.`, `현재 GPS 좌표(${lat}, ${lng})를 입력했습니다. [공장 위치 저장] 버튼을 눌러 적용하세요.`);
                        render();
                        const latAfter = document.getElementById('setHrGeoLat');
                        const lngAfter = document.getElementById('setHrGeoLng');
                        if (latAfter) latAfter.value = String(lat);
                        if (lngAfter) lngAfter.value = String(lng);
                    },
                    (err) => {
                        if (btn) {
                            btn.disabled = false;
                            btn.innerHTML = origHtml;
                        }
                        alert(t(
                            `Failed to get GPS location (${err?.message || 'Permission denied'}). You can paste coordinates from Google Maps instead.`,
                            `현재 위치를 가져오지 못했습니다 (${err?.message || '권한 거부'}). 구글 지도에서 좌표를 복사해 붙여넣어 주세요.`
                        ));
                    },
                    { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
                );
            });

            container.querySelector('#setBtnSyncHrGeoCloud')?.addEventListener('click', async () => {
                const ok = await pullHrGeofenceFromCloud(false);
                statusMessage = ok
                    ? t('Synced Factory GPS Location from Supabase cloud.', 'Supabase 클라우드에서 공장 위치 설정을 동기화했습니다.')
                    : t('No saved cloud Factory GPS record yet — save below to upload.', '클라우드에 저장된 공장 위치가 없습니다. 아래에서 저장하면 업로드됩니다.');
                render();
            });

            hrGeoForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                const enabled = Boolean(container.querySelector('#setHrGeoEnabled')?.checked);
                const name = String(container.querySelector('#setHrGeoName')?.value || 'GSWORLD Factory').trim() || 'GSWORLD Factory';
                const address = String(container.querySelector('#setHrGeoAddress')?.value || '').trim();
                const radius_m = Math.max(50, Math.min(50000, parseInt(container.querySelector('#setHrGeoRadius')?.value, 10) || HR_DEFAULT_GEOFENCE_RADIUS_M));
                const latRaw = String(container.querySelector('#setHrGeoLat')?.value || '').trim();
                const lngRaw = String(container.querySelector('#setHrGeoLng')?.value || '').trim();
                const lat = latRaw !== '' && !isNaN(Number(latRaw)) ? Number(latRaw) : null;
                const lng = lngRaw !== '' && !isNaN(Number(lngRaw)) ? Number(lngRaw) : null;

                if (enabled && (lat === null || lng === null)) {
                    alert(t(
                        'Please enter valid Factory Latitude and Longitude (or uncheck Enforce Factory Radius).',
                        '공장 위도/경도를 입력하거나, 위치 제한 체크박스를 해제해 주세요.'
                    ));
                    return;
                }

                const res = await saveHrGeofenceConfigAndSync({ enabled, name, address, lat, lng, radius_m });
                statusMessage = res.cloudOk
                    ? t(`Saved Factory GPS Location (${res.config.name} · ${res.config.radius_m}m) & synced to Supabase!`, `공장 위치 설정(${res.config.name} · 반경 ${res.config.radius_m}m)이 저장 및 Supabase에 동기화되었습니다!`)
                    : t(`Saved Factory GPS Location (${res.config.name} · ${res.config.radius_m}m) locally.`, `공장 위치 설정(${res.config.name} · 반경 ${res.config.radius_m}m)이 저장되었습니다.`);
                render();
            });
        }
    }

    function escapeHtml(str) {
        return String(str ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function setSubTab(tabKey) {
        const validKeys = ['catalog', 'products', 'colors', 'motors', 'fabrics', 'upgrades', 'parts', 'bom', 'wd_mapping', 'hr_location'];
        activeSubTab = validKeys.includes(tabKey) ? tabKey : 'catalog';
        render();
    }

    function init() {
        render();
    }

    window.SettingsModule = {
        init,
        render,
        setSubTab,
        switchSubTab: setSubTab,
        getSettings,
        saveSettings
    };

    document.addEventListener('DOMContentLoaded', () => {
        render();
    });

    window.addEventListener('erp-data-changed', (e) => {
        if (e && e.detail && e.detail.source === 'settings') return;
        render();
    });

    window.addEventListener('erp-price-db-synced', () => {
        render();
    });

    window.addEventListener('erp-upgrades-changed', (e) => {
        if (e && e.detail && e.detail.source === 'settings-upgrades') return;
        if (activeSubTab === 'upgrades') render();
    });

    window.addEventListener('erp-part-catalog-changed', (e) => {
        if (e && e.detail && e.detail.source === 'settings-parts') return;
        if (activeSubTab === 'parts') render();
    });

    window.addEventListener('erp-wd-mappings-changed', (e) => {
        if (e && e.detail && e.detail.source === 'settings-wd-mapping') return;
        if (activeSubTab === 'wd_mapping') render();
    });

    window.addEventListener('erp-language-changed', () => {
        render();
    });
})();
