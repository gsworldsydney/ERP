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
            { key: 'products', label: t('1. Product Lines & Pricing', '1. Product Lines & Pricing (품목/기본단가)') },
            { key: 'colors', label: t('2. Frame / Powder Coat Colors', '2. Frame / Powder Coat Colors (프레임 컬러)') },
            { key: 'motors', label: t('3. Motors & Controls', '3. Motors & Controls (모터/컨트롤러)') },
            { key: 'fabrics', label: t('4. Fabrics & Mesh', '4. Fabrics & Mesh (원단/메쉬 스펙)') },
            { key: 'bom', label: t('5. BOM Auto-Deduction Rules', '5. BOM Auto-Deduction Rules (자동 차감 레시피)') },
            { key: 'system', label: t('6. System, Supabase & Data Reset', '6. System, Supabase & Backup (DB/초기화)') }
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

    let activeSubTab = 'products';
    let selectedBomProduct = 'FAA';
    let statusMessage = '';

    // State for Awning Full Set Matrix Editor in 1. Product Lines & Pricing
    let selectedMatrixCategory = 'FAA';
    let selectedMatrixModelKey = 'titan_open';
    let selectedMatrixPriceType = 'prices'; // 'prices' | 'kitPrices' | 'springPrices' | 'motorisedPrices' | 'module_single' | 'module_double' | 'module_triple'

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
            const aoa = [['Color_Code', 'Display_Name', 'Surcharge_AUD']];
            (settings.frameColors || []).forEach(c => aoa.push([c.code, c.name, Number(c.surcharge || 0)]));
            const f = downloadSingleSheetWorkbook(aoa, 'Frame_Colors', `Frame_Colors_${dateTag}`, [20, 34, 16]);
            statusMessage = t(`Exported Frame Colors sheet: ${f}`, `프레임 컬러 시트 추출 완료: ${f}`);
        } else if (kind === 'motors') {
            const aoa = [['Motor_Code', 'Brand', 'Motor_Name', 'Price_AUD', 'Linked_SKU']];
            (settings.motors || []).forEach(m => aoa.push([m.code || '', m.brand || '', m.name || '', Number(m.price || 0), m.sku || '']));
            const f = downloadSingleSheetWorkbook(aoa, 'Motors_Controls', `Motors_Controls_${dateTag}`, [20, 16, 38, 14, 20]);
            statusMessage = t(`Exported Motors & Controls sheet: ${f}`, `모터/컨트롤러 시트 추출 완료: ${f}`);
        } else if (kind === 'fabrics') {
            const aoa = [['Fabric_Code', 'Fabric_Name', 'Product_Lines', 'Linked_SKU']];
            (settings.fabrics || []).forEach(fb => aoa.push([
                fb.code || '',
                fb.name || '',
                Array.isArray(fb.product_types) ? fb.product_types.join(', ') : (fb.product_types || ''),
                fb.sku || ''
            ]));
            const f = downloadSingleSheetWorkbook(aoa, 'Fabrics_Specs', `Fabrics_Specs_${dateTag}`, [22, 36, 28, 20]);
            statusMessage = t(`Exported Fabrics sheet: ${f}`, `원단/메쉬 스펙 시트 추출 완료: ${f}`);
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
                const nextColors = [];
                for (let i = 1; i < aoa.length; i++) {
                    const r = aoa[i] || [];
                    const code = String(r[0] || '').trim().toUpperCase();
                    const name = String(r[1] || '').trim();
                    const surcharge = parsePriceCellValue(r[2]);
                    if (!code || !name) continue;
                    nextColors.push({ code, name, surcharge: isNaN(surcharge) ? 0 : surcharge });
                }
                if (!nextColors.length) return alert(t('No valid color rows found.', '유효한 컬러 행이 없습니다.'));
                const next = { ...settings, frameColors: nextColors };
                await syncMasterSettingsToSupabase(next);
                saveSettings(next, `Imported ${nextColors.length} Frame Colors!`, `프레임 컬러 ${nextColors.length}개 항목이 반영되었습니다!`);
            } else if (kind === 'motors') {
                const nextMotors = [];
                for (let i = 1; i < aoa.length; i++) {
                    const r = aoa[i] || [];
                    const code = String(r[0] || '').trim().toUpperCase();
                    const brand = String(r[1] || '').trim();
                    const name = String(r[2] || '').trim();
                    const price = parsePriceCellValue(r[3]);
                    const sku = String(r[4] || '').trim();
                    if (!name) continue;
                    nextMotors.push({ code: code || sanitizeFileSlug(name).toUpperCase(), brand, name, price: isNaN(price) ? 0 : price, sku });
                }
                if (!nextMotors.length) return alert(t('No valid motor rows found.', '유효한 모터 행이 없습니다.'));
                const next = { ...settings, motors: nextMotors };
                await syncMasterSettingsToSupabase(next);
                saveSettings(next, `Imported ${nextMotors.length} Motors & Controls!`, `모터/컨트롤러 ${nextMotors.length}개 항목이 반영되었습니다!`);
            } else if (kind === 'fabrics') {
                const nextFabrics = [];
                for (let i = 1; i < aoa.length; i++) {
                    const r = aoa[i] || [];
                    const code = String(r[0] || '').trim().toUpperCase();
                    const name = String(r[1] || '').trim();
                    const product_types = String(r[2] || 'FAA').split(',').map(s => s.trim()).filter(Boolean);
                    const sku = String(r[3] || '').trim();
                    if (!code || !name) continue;
                    nextFabrics.push({ code, name, product_types, sku });
                }
                if (!nextFabrics.length) return alert(t('No valid fabric rows found.', '유효한 원단 행이 없습니다.'));
                const next = { ...settings, fabrics: nextFabrics };
                await syncMasterSettingsToSupabase(next);
                saveSettings(next, `Imported ${nextFabrics.length} Fabric Specs!`, `원단/메쉬 ${nextFabrics.length}개 항목이 반영되었습니다!`);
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
            <div class="module-header" style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:14px;gap:12px;flex-wrap:wrap;">
                <div>
                    <h2 style="font-size:20px;font-weight:800;color:#0f172a;">${t('7. Admin Settings & Master Configuration', '7. Admin Settings & Master Configuration (시스템 마스터 설정)')}</h2>
                    <p style="font-size:12.5px;color:#64748b;margin-top:2px;">
                        ${t('Manage Product Line Base Pricing, Powder Coat Colors, Motors, Fabrics, Auto-BOM Deduction Recipes, and Database Reset/Backup.', '품목별 기본 단가(Base Price), 파우더코팅 프레임 컬러, 모터/컨트롤러, 원단 스펙, 작업지시서 BOM 자동 차감 공식 및 DB 관리')}
                    </p>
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
        if (activeSubTab === 'products') return renderProductsTab(settings);
        if (activeSubTab === 'colors') return renderColorsTab(settings);
        if (activeSubTab === 'motors') return renderMotorsTab(settings);
        if (activeSubTab === 'fabrics') return renderFabricsTab(settings);
        if (activeSubTab === 'bom') return renderBomTab(settings);
        return renderSystemTab(settings);
    }

    // ------------------------------------------------------------
    // 1. Products & Base Pricing + Awning Full Set Matrix Editor + Excel Export/Import + Supabase Sync
    // ------------------------------------------------------------
    function renderProductsTab(settings) {
        const products = settings.products || [];
        const db = window.PRICE_CALC_DB || { products: {}, bracketsAndExtras: [], geniusBrackets: [] };
        const allDbProducts = db.products || {};

        const categoryList = [
            { key: 'FAA', label: 'FAA (Folding Arm Awning)' },
            { key: 'DROP A', label: 'DROP AWNING (Genius / TruScreen)' },
            { key: 'WINDOW AWNINGS', label: 'WINDOW AWNINGS (Pivot / Auto / Straight)' },
            { key: 'OZTECH', label: 'OZTECH (Retractable Pergola)' },
            { key: 'LOUVRE', label: 'LOUVRE (Opening Roof)' }
        ];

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
                        <div style="font-size:14px; font-weight:800; color:#1e3a8a; display:flex; align-items:center; gap:8px;">
                            <span>☁️ ${t('PRODUCT LINES & AWNING FULL SET PRICING CENTER (Supabase DB Sync)', '제품 라인 및 완제품(Awning Full Set) 단가표 관리 (Supabase DB 실시간 연동)')}</span>
                            <span class="badge" style="background:${cloudSynced ? '#dcfce7' : '#fef3c7'}; color:${cloudSynced ? '#15803d' : '#b45309'}; font-weight:800;">
                                ${cloudSynced ? '✓ Supabase DB Synced' : 'Local + Cloud Ready'}
                            </span>
                        </div>
                        <div style="font-size:12px; color:#334155; margin-top:3px;">
                            ${t(
                                'Each section below provides its own single-sheet Excel Export & Import so you can edit only the table you are working on.',
                                '각 작업 영역(현재 선택된 모델 가격표 / 브라켓 단가표)별로 해당 시트 1장만 개별 추출(Export) 및 입력(Import)할 수 있습니다.'
                            )}
                            ${lastSyncStr ? `<span style="margin-left:8px; color:#1d4ed8; font-weight:700;">(Last Synced: ${escapeHtml(lastSyncStr)})</span>` : ''}
                        </div>
                    </div>

                    <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
                        <button type="button" class="btn btn-primary" id="setBtnSaveProducts" style="background:#1d4ed8; font-weight:800; padding:8px 16px;">
                            💾 ${t('Save All & Sync to Supabase DB', '전체 단가 저장 + Supabase DB 적용')}
                        </button>
                    </div>
                </div>

                <!-- Section A: Awning Full Set (완제품) Width × Projection Price Matrix Editor -->
                <div class="table-container" style="padding:16px;">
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
                            <label style="display:block; font-size:11.5px; font-weight:700; color:#334155; margin-bottom:4px;">${t('Model Display Name', '모델 표시명 수정')}</label>
                            <input type="text" id="setMatrixModelNameInput" value="${escapeHtml(currentMatrixProd ? currentMatrixProd.name : '')}" style="width:100%; padding:6px 10px; border:1px solid #94a3b8; border-radius:4px; font-weight:700;">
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
        `;
    }

    // ------------------------------------------------------------
    // 2. Frame / Powder Coat Colors
    // ------------------------------------------------------------
    function renderColorsTab(settings) {
        const colors = settings.frameColors || [];
        return `
            <div style="display:grid;grid-template-columns:1fr 1.6fr;gap:16px;">
                <div class="table-container" style="padding:16px;">
                    <div class="panel-header">${t('ADD FRAME / POWDER COAT COLOR', 'ADD FRAME / POWDER COAT COLOR (신규 컬러 추가)')}</div>
                    <form id="setAddColorForm" style="display:flex;flex-direction:column;gap:10px;">
                        <div class="field-row">
                            <label>Color Code <span class="req">*</span></label>
                            <input type="text" id="setColorCode" required placeholder="${t('e.g. MONUMENT / IRONSTONE', '예: MONUMENT / IRONSTONE')}">
                        </div>
                        <div class="field-row">
                            <label>Color Name <span class="req">*</span></label>
                            <input type="text" id="setColorName" required placeholder="${t('e.g. Dulux Ironstone Matt', '예: Dulux Ironstone Matt')}">
                        </div>
                        <div class="field-row">
                            <label>Surcharge ($ AUD)</label>
                            <input type="number" step="5" id="setColorSurcharge" value="0">
                        </div>
                        <button type="submit" class="btn btn-primary" style="justify-content:center;">+ ${t('Add Frame Color', '프레임 컬러 추가 (Add Color)')}</button>
                    </form>
                </div>

                <div class="table-container" style="padding:16px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
                        <div class="panel-header" style="margin-bottom:0; border-bottom:none;">${t('REGISTERED FRAME COLORS', 'REGISTERED FRAME COLORS')} (${colors.length})</div>
                        <div style="display:flex; gap:6px;">
                            <input type="file" id="setMasterSheetImportColors" data-master-import="colors" accept=".xlsx,.xls,.csv" style="display:none;">
                            <button type="button" class="btn-mini" data-master-export="colors" style="background:#f0fdfa; color:#0f766e; border-color:#14b8a6; font-weight:800;">📥 ${t('Export Sheet (.xlsx)', '컬러 시트 추출 (.xlsx)')}</button>
                            <button type="button" class="btn-mini" data-master-import-btn="colors" style="background:#eff6ff; color:#1d4ed8; border-color:#60a5fa; font-weight:800;">📤 ${t('Import Sheet (.xlsx / .csv)', '컬러 시트 입력')}</button>
                        </div>
                    </div>
                    <table class="erp-table">
                        <thead>
                            <tr>
                                <th>Color Code</th>
                                <th>Display Name</th>
                                <th class="text-right">Extra Surcharge ($)</th>
                                <th class="text-right">Action</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${colors.map((c, idx) => `
                                <tr>
                                    <td><span class="card-id-code">${escapeHtml(c.code)}</span></td>
                                    <td><strong>${escapeHtml(c.name)}</strong></td>
                                    <td class="text-right money-val">${Number(c.surcharge) > 0 ? `+$${Number(c.surcharge).toFixed(2)}` : 'Standard ($0)'}</td>
                                    <td class="text-right">
                                        <button type="button" class="btn-mini" data-del-color="${idx}" style="color:#dc2626;">${t('Delete', '삭제')}</button>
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
    // 3. Motors & Controls
    // ------------------------------------------------------------
    function renderMotorsTab(settings) {
        const motors = settings.motors || [];
        return `
            <div style="display:grid;grid-template-columns:1fr 1.6fr;gap:16px;">
                <div class="table-container" style="padding:16px;">
                    <div class="panel-header">${t('ADD MOTOR / CONTROL OPTION', 'ADD MOTOR / CONTROL OPTION (모터 옵션 추가)')}</div>
                    <form id="setAddMotorForm" style="display:flex;flex-direction:column;gap:10px;">
                        <div class="field-row">
                            <label>Motor Code <span class="req">*</span></label>
                            <input type="text" id="setMotorCode" required placeholder="${t('e.g. SOMFY_WT_60', '예: SOMFY_WT_60')}">
                        </div>
                        <div class="field-row">
                            <label>Motor Name <span class="req">*</span></label>
                            <input type="text" id="setMotorName" required placeholder="${t('e.g. Somfy WT 60Nm Wired Motor', '예: Somfy WT 60Nm Wired Motor')}">
                        </div>
                        <div class="field-row">
                            <label>Brand</label>
                            <input type="text" id="setMotorBrand" value="Somfy" placeholder="Somfy / Alpha / Linak">
                        </div>
                        <div class="field-row">
                            <label>Option Price ($)</label>
                            <input type="number" step="5" id="setMotorPrice" value="350">
                        </div>
                        <div class="field-row">
                            <label>Linked Stock SKU</label>
                            <input type="text" id="setMotorSku" value="MOT-SOM-50RTS" placeholder="${t('Linked Inventory SKU', '재고 차감 연동 SKU')}">
                        </div>
                        <button type="submit" class="btn btn-primary" style="justify-content:center;">+ ${t('Add Motor Option', '모터 옵션 추가 (Add Motor)')}</button>
                    </form>
                </div>

                <div class="table-container" style="padding:16px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
                        <div class="panel-header" style="margin-bottom:0; border-bottom:none;">${t('REGISTERED MOTORS & CONTROLS', 'REGISTERED MOTORS & CONTROLS')} (${motors.length})</div>
                        <div style="display:flex; gap:6px;">
                            <input type="file" id="setMasterSheetImportMotors" data-master-import="motors" accept=".xlsx,.xls,.csv" style="display:none;">
                            <button type="button" class="btn-mini" data-master-export="motors" style="background:#f0fdfa; color:#0f766e; border-color:#14b8a6; font-weight:800;">📥 ${t('Export Sheet (.xlsx)', '모터 시트 추출 (.xlsx)')}</button>
                            <button type="button" class="btn-mini" data-master-import-btn="motors" style="background:#eff6ff; color:#1d4ed8; border-color:#60a5fa; font-weight:800;">📤 ${t('Import Sheet (.xlsx / .csv)', '모터 시트 입력')}</button>
                        </div>
                    </div>
                    <table class="erp-table">
                        <thead>
                            <tr>
                                <th>Brand</th>
                                <th>Motor Option Name</th>
                                <th>Linked Inventory SKU</th>
                                <th class="text-right">Add-on Price ($)</th>
                                <th class="text-right">Action</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${motors.map((m, idx) => `
                                <tr>
                                    <td><span class="badge" style="background:#eff6ff;color:#1d4ed8;">${escapeHtml(m.brand || 'Motor')}</span></td>
                                    <td><strong>${escapeHtml(m.name)}</strong></td>
                                    <td><span class="card-id-code">${escapeHtml(m.sku || '-')}</span></td>
                                    <td class="text-right money-val">$${Number(m.price || 0).toFixed(2)}</td>
                                    <td class="text-right">
                                        <button type="button" class="btn-mini" data-del-motor="${idx}" style="color:#dc2626;">${t('Delete', '삭제')}</button>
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
    // 4. Fabrics & Mesh Ranges
    // ------------------------------------------------------------
    function renderFabricsTab(settings) {
        const fabrics = settings.fabrics || [];
        return `
            <div style="display:grid;grid-template-columns:1fr 1.6fr;gap:16px;">
                <div class="table-container" style="padding:16px;">
                    <div class="panel-header">${t('ADD FABRIC / MESH SPEC', 'ADD FABRIC / MESH SPEC (원단/메쉬 추가)')}</div>
                    <form id="setAddFabricForm" style="display:flex;flex-direction:column;gap:10px;">
                        <div class="field-row">
                            <label>Fabric Code <span class="req">*</span></label>
                            <input type="text" id="setFabricCode" required placeholder="${t('e.g. FERRARI_502_SATIN', '예: FERRARI_502_SATIN')}">
                        </div>
                        <div class="field-row">
                            <label>Fabric Name <span class="req">*</span></label>
                            <input type="text" id="setFabricName" required placeholder="${t('e.g. Ferrari 502 Satin Charcoal', '예: Ferrari 502 Satin Charcoal')}">
                        </div>
                        <div class="field-row">
                            <label>Applicable Products</label>
                            <input type="text" id="setFabricProducts" value="FAA, OZTECH, TruScreen" placeholder="${t('Comma-separated (e.g. FAA, WA)', '콤마 구분 (예: FAA, WA)')}">
                        </div>
                        <div class="field-row">
                            <label>Inventory Roll SKU</label>
                            <input type="text" id="setFabricSku" value="FAB-FER-502">
                        </div>
                        <button type="submit" class="btn btn-primary" style="justify-content:center;">+ ${t('Add Fabric Spec', '원단 스펙 추가 (Add Fabric)')}</button>
                    </form>
                </div>

                <div class="table-container" style="padding:16px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
                        <div class="panel-header" style="margin-bottom:0; border-bottom:none;">${t('REGISTERED FABRIC / MESH RANGES', 'REGISTERED FABRIC / MESH RANGES')} (${fabrics.length})</div>
                        <div style="display:flex; gap:6px;">
                            <input type="file" id="setMasterSheetImportFabrics" data-master-import="fabrics" accept=".xlsx,.xls,.csv" style="display:none;">
                            <button type="button" class="btn-mini" data-master-export="fabrics" style="background:#f0fdfa; color:#0f766e; border-color:#14b8a6; font-weight:800;">📥 ${t('Export Sheet (.xlsx)', '원단 시트 추출 (.xlsx)')}</button>
                            <button type="button" class="btn-mini" data-master-import-btn="fabrics" style="background:#eff6ff; color:#1d4ed8; border-color:#60a5fa; font-weight:800;">📤 ${t('Import Sheet (.xlsx / .csv)', '원단 시트 입력')}</button>
                        </div>
                    </div>
                    <table class="erp-table">
                        <thead>
                            <tr>
                                <th>Code</th>
                                <th>Fabric / Mesh Range Name</th>
                                <th>Product Lines</th>
                                <th>Linked Roll SKU</th>
                                <th class="text-right">Action</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${fabrics.map((f, idx) => `
                                <tr>
                                    <td><span class="card-id-code">${escapeHtml(f.code)}</span></td>
                                    <td><strong>${escapeHtml(f.name)}</strong></td>
                                    <td>${escapeHtml(Array.isArray(f.product_types) ? f.product_types.join(', ') : (f.product_types || 'ALL'))}</td>
                                    <td><span class="card-id-code">${escapeHtml(f.sku || '-')}</span></td>
                                    <td class="text-right">
                                        <button type="button" class="btn-mini" data-del-fabric="${idx}" style="color:#dc2626;">${t('Delete', '삭제')}</button>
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
    // 6. System, Supabase Connection & Backup/Reset
    // ------------------------------------------------------------
    function renderSystemTab(settings) {
        const comp = settings.company || {};
        return `
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;">
                <div class="table-container" style="padding:16px;">
                    <div class="panel-header">1. COMPANY & AUSTRALIAN GST PROFILE</div>
                    <form id="setCompanyForm" style="display:flex;flex-direction:column;gap:10px;">
                        <div class="field-row">
                            <label>Company Name</label>
                            <input type="text" id="setCompName" value="${escapeHtml(comp.name || 'GSWORLD PTY LTD')}">
                        </div>
                        <div class="field-row">
                            <label>ABN</label>
                            <input type="text" id="setCompAbn" value="${escapeHtml(comp.abn || '48 612 904 881')}">
                        </div>
                        <div class="field-row">
                            <label>Factory Phone</label>
                            <input type="text" id="setCompPhone" value="${escapeHtml(comp.phone || '02 9648 5500')}">
                        </div>
                        <div class="field-row">
                            <label>Factory Address</label>
                            <input type="text" id="setCompAddr" value="${escapeHtml(comp.address || '15 Factory Rd, Silverwater NSW 2128')}">
                        </div>
                        <div class="field-row">
                            <label>GST Rate (0.10 = 10%)</label>
                            <input type="number" step="0.01" id="setCompGst" value="${Number(comp.gst_rate ?? 0.10)}">
                        </div>
                        <button type="submit" class="btn btn-primary" style="justify-content:center;">💾 ${t('Save Company Profile & GST Rate', '회사 정보 및 GST 세율 저장')}</button>
                    </form>
                </div>

                <div class="table-container" style="padding:16px;display:flex;flex-direction:column;gap:14px;">
                    <div>
                        <div class="panel-header">2. SUPABASE CLOUD DB & DATA RESET / BACKUP TOOLS</div>
                        <p style="font-size:12.5px;color:#475569;margin-bottom:12px;">
                            ${t('Configure Supabase Cloud DB connection (`lrpmdelrvebjzuqaskni`), export full JSON backup, clear all business records to start empty, or load Australian factory demo data.', '현재 GSWORLD ERP (lrpmdelrvebjzuqaskni) 클라우드 연동 설정을 열거나, 전체 로컬 데이터를 초기화/백업할 수 있습니다.')}
                        </p>
                        <div style="display:flex;flex-direction:column;gap:10px;">
                            <button type="button" class="btn btn-secondary" id="setBtnOpenSupabaseModal" style="justify-content:center;">
                                ☁️ ${t('Configure Supabase Database Connection', 'Supabase 데이터베이스 연결 설정 열기 (Configure Supabase)')}
                            </button>
                            <button type="button" class="btn btn-secondary" id="setBtnExportBackupJson" style="justify-content:center;">
                                📦 ${t('Export Full ERP JSON Backup', '전체 ERP 데이터 JSON 백업 다운로드 (Export Full JSON Backup)')}
                            </button>
                            <button type="button" class="btn btn-secondary" id="setBtnClearAllData" style="justify-content:center;background:#fef2f2;color:#dc2626;border-color:#fecaca;font-weight:700;">
                                🗑️ ${t('Clear All Business Data (Reset to Empty)', '모든 업무 데이터 비우기 (Clear All Business Data)')}
                            </button>
                            <button type="button" class="btn btn-secondary" id="setBtnResetFactoryData" style="justify-content:center;">
                                🔄 ${t('Load Australian Factory Demo Sample Data', '호주 공장 초기 샘플 데이터 적재 (Load Sample Data)')}
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        `;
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

        // 1) Product Lines & Full Set Matrix Editor + Excel Export/Import + Supabase Sync
        const db = window.PRICE_CALC_DB || { products: {}, bracketsAndExtras: [], geniusBrackets: [] };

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

        // 2) Add / Delete Color
        const addColorForm = container.querySelector('#setAddColorForm');
        if (addColorForm) {
            addColorForm.addEventListener('submit', (e) => {
                e.preventDefault();
                const code = (container.querySelector('#setColorCode') || {}).value.trim().toUpperCase();
                const name = (container.querySelector('#setColorName') || {}).value.trim();
                const surcharge = Number((container.querySelector('#setColorSurcharge') || {}).value) || 0;
                if (!code || !name) return;
                const nextColors = [...(settings.frameColors || []), { code, name, surcharge }];
                saveSettings(
                    { ...settings, frameColors: nextColors },
                    `Frame color [${name}] added.`,
                    `프레임 컬러 [${name}] 항목이 추가되었습니다.`
                );
            });
        }
        container.querySelectorAll('[data-del-color]').forEach(btn => {
            btn.addEventListener('click', () => {
                const idx = Number(btn.getAttribute('data-del-color'));
                const nextColors = (settings.frameColors || []).filter((_, i) => i !== idx);
                saveSettings({ ...settings, frameColors: nextColors }, 'Frame color removed.', '프레임 컬러가 삭제되었습니다.');
            });
        });

        // 3) Add / Delete Motor
        const addMotorForm = container.querySelector('#setAddMotorForm');
        if (addMotorForm) {
            addMotorForm.addEventListener('submit', (e) => {
                e.preventDefault();
                const code = (container.querySelector('#setMotorCode') || {}).value.trim().toUpperCase();
                const name = (container.querySelector('#setMotorName') || {}).value.trim();
                const brand = (container.querySelector('#setMotorBrand') || {}).value.trim();
                const price = Number((container.querySelector('#setMotorPrice') || {}).value) || 0;
                const sku = (container.querySelector('#setMotorSku') || {}).value.trim();
                if (!code || !name) return;
                const nextMotors = [...(settings.motors || []), { code, name, brand, price, sku }];
                saveSettings(
                    { ...settings, motors: nextMotors },
                    `Motor option [${name}] added.`,
                    `모터 옵션 [${name}] 항목이 추가되었습니다.`
                );
            });
        }
        container.querySelectorAll('[data-del-motor]').forEach(btn => {
            btn.addEventListener('click', () => {
                const idx = Number(btn.getAttribute('data-del-motor'));
                const nextMotors = (settings.motors || []).filter((_, i) => i !== idx);
                saveSettings({ ...settings, motors: nextMotors }, 'Motor option removed.', '모터 옵션이 삭제되었습니다.');
            });
        });

        // 4) Add / Delete Fabric
        const addFabricForm = container.querySelector('#setAddFabricForm');
        if (addFabricForm) {
            addFabricForm.addEventListener('submit', (e) => {
                e.preventDefault();
                const code = (container.querySelector('#setFabricCode') || {}).value.trim().toUpperCase();
                const name = (container.querySelector('#setFabricName') || {}).value.trim();
                const prodsRaw = (container.querySelector('#setFabricProducts') || {}).value || 'FAA';
                const sku = (container.querySelector('#setFabricSku') || {}).value.trim();
                const product_types = prodsRaw.split(',').map(s => s.trim()).filter(Boolean);
                if (!code || !name) return;
                const nextFabrics = [...(settings.fabrics || []), { code, name, product_types, sku }];
                saveSettings(
                    { ...settings, fabrics: nextFabrics },
                    `Fabric specification [${name}] added.`,
                    `원단 스펙 [${name}] 항목이 추가되었습니다.`
                );
            });
        }
        container.querySelectorAll('[data-del-fabric]').forEach(btn => {
            btn.addEventListener('click', () => {
                const idx = Number(btn.getAttribute('data-del-fabric'));
                const nextFabrics = (settings.fabrics || []).filter((_, i) => i !== idx);
                saveSettings({ ...settings, fabrics: nextFabrics }, 'Fabric specification removed.', '원단 스펙이 삭제되었습니다.');
            });
        });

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

        // 6) System & Backup / Reset
        const compForm = container.querySelector('#setCompanyForm');
        if (compForm) {
            compForm.addEventListener('submit', (e) => {
                e.preventDefault();
                const company = {
                    name: (container.querySelector('#setCompName') || {}).value.trim(),
                    abn: (container.querySelector('#setCompAbn') || {}).value.trim(),
                    phone: (container.querySelector('#setCompPhone') || {}).value.trim(),
                    address: (container.querySelector('#setCompAddr') || {}).value.trim(),
                    gst_rate: Number((container.querySelector('#setCompGst') || {}).value) || 0.10
                };
                saveSettings(
                    { ...settings, company },
                    'Company profile and Australian GST rate saved.',
                    '회사 프로필 및 호주 GST 세율이 저장되었습니다.'
                );
            });
        }

        const openSbBtn = container.querySelector('#setBtnOpenSupabaseModal');
        if (openSbBtn) {
            openSbBtn.addEventListener('click', () => {
                const modal = document.getElementById('dbConfigModal');
                if (modal) modal.classList.remove('hidden');
            });
        }

        const backupBtn = container.querySelector('#setBtnExportBackupJson');
        if (backupBtn) {
            backupBtn.addEventListener('click', () => {
                const backupPayload = {
                    exported_at: new Date().toISOString(),
                    settings: getSettings(),
                    contacts: window.ERPState ? window.ERPState.getContacts() : [],
                    orders: window.ERPState ? window.ERPState.getOrders() : [],
                    jobs: window.ERPState ? window.ERPState.getJobs() : [],
                    inventory: window.ERPState ? window.ERPState.getInventory() : [],
                    payments: window.ERPState ? window.ERPState.getPayments() : []
                };
                const blob = new Blob([JSON.stringify(backupPayload, null, 2)], { type: 'application/json' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `GSWORLD_ERP_Full_Backup_${new Date().toISOString().slice(0, 10)}.json`;
                a.click();
                URL.revokeObjectURL(url);
            });
        }

        const clearAllBtn = container.querySelector('#setBtnClearAllData');
        if (clearAllBtn) {
            clearAllBtn.addEventListener('click', () => {
                if (window.ERPState && typeof window.ERPState.clearAllData === 'function') {
                    window.ERPState.clearAllData();
                } else {
                    const keysToEmpty = [
                        'gsworld_erp_contacts_v2',
                        'gsworld_erp_orders_v1',
                        'gsworld_erp_orders',
                        'gsworld_erp_jobs_v1',
                        'gsworld_erp_jobs',
                        'gsworld_erp_inventory_v1',
                        'gsworld_erp_inventory',
                        'gsworld_erp_inventory_tx_v1',
                        'gsworld_erp_payments_v1',
                        'gsworld_erp_payments'
                    ];
                    keysToEmpty.forEach(k => localStorage.setItem(k, '[]'));
                    if (window.ERPState) {
                        window.ERPState.contacts = [];
                        window.ERPState.orders = [];
                        window.ERPState.jobs = [];
                        window.ERPState.inventory = [];
                        window.ERPState.inventoryTx = [];
                        window.ERPState.payments = [];
                        if (typeof window.ERPState.saveAll === 'function') {
                            window.ERPState.saveAll({ source: 'clearAllData' });
                        }
                    }
                    window.dispatchEvent(new CustomEvent('erp-data-changed', { detail: { source: 'clearAllData' } }));
                }
                statusMessage = t(
                    'All business records (Contacts, Orders, Work Orders, Inventory, Payments) have been cleared to empty ([]).',
                    '모든 업무 데이터(연락처, 주문, 작업지시서, 재고, 결제내역)가 빈 상태([])로 초기화되었습니다.'
                );
                render();
            });
        }

        const resetBtn = container.querySelector('#setBtnResetFactoryData');
        if (resetBtn) {
            resetBtn.addEventListener('click', () => {
                if (window.ERPState && typeof window.ERPState.resetAllSampleData === 'function') {
                    window.ERPState.resetAllSampleData();
                    statusMessage = t(
                        'Australian factory demo sample data loaded across all modules.',
                        '호주 공장 초기 샘플 데이터가 모든 모듈에 성공적으로 적재되었습니다.'
                    );
                    render();
                }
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
        activeSubTab = tabKey || 'products';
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

    window.addEventListener('erp-language-changed', () => {
        render();
    });
})();
