// ============================================================================
// GSWORLD OFFICIAL FACTORY WORK DIRECTION RENDERER & A4 LANDSCAPE PRINTER
// Modeled after the official 5-page GSWORLD Work Direction PDF specification:
//   Page 1: Main Work Direction (Product Info, Fabric Info, Options, Assemble Info, Remarks)
//   Page 2: Bracket Position, Fabric Position & Technical Diagrams
//   Page 3: Profile Info & Trimming Specifications
//   Page 4: Parts Info (2-Column Factory BOM Checklist)
//   Page 5: GS World Pty Ltd — Powder Coating Order Sheet
// ============================================================================
(function () {
    'use strict';

    const CODE39_MAP = {
        '0': 'nnnwwnwnn', '1': 'wnnwnnnnw', '2': 'nnwwnnnnw', '3': 'wnwwnnnnn',
        '4': 'nnnwwnnnw', '5': 'wnnwwnnnn', '6': 'nnwwwnnnn', '7': 'nnnwnnwnw',
        '8': 'wnnwnnwnn', '9': 'nnwwnnwnn', 'A': 'wnnnnwnnw', 'B': 'nnwnnwnnw',
        'C': 'wnwnnwnnn', 'D': 'nnnnwwnnw', 'E': 'wnnnwwnnn', 'F': 'nnwnwwnnn',
        'G': 'nnnnnwwnw', 'H': 'wnnnnwwnn', 'I': 'nnwnnwwnn', 'J': 'nnnnwwwnn',
        'K': 'wnnnnnnww', 'L': 'nnwnnnnww', 'M': 'wnwnnnnwn', 'N': 'nnnnwnnww',
        'O': 'wnnnwnnwn', 'P': 'nnwnwnnwn', 'Q': 'nnnnnnwww', 'R': 'wnnnnnwwn',
        'S': 'nnwnnnwwn', 'T': 'nnnnwnwwn', 'U': 'wwnnnnnnw', 'V': 'nwwnnnnnw',
        'W': 'wwwnnnnnn', 'X': 'nwnnwnnnw', 'Y': 'wwnnwnnnn', 'Z': 'nwwnwnnnn',
        '-': 'nwnnnnwnw', '.': 'wwnnnnwnn', ' ': 'nwwnnnwnn', '*': 'nwnnwnwnn'
    };

    function esc(str) {
        return String(str ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }

    function renderCode39BarcodeSvg(rawText, height = 34) {
        const clean = String(rawText || 'JOB0001').toUpperCase().replace(/[^0-9A-Z\-. ]/g, '');
        const encoded = `*${clean}*`;
        const narrow = 1.6;
        const wide = 3.8;
        const gap = 1.6;

        let x = 0;
        const rects = [];
        for (let i = 0; i < encoded.length; i++) {
            const pattern = CODE39_MAP[encoded[i]] || CODE39_MAP['0'];
            for (let j = 0; j < pattern.length; j++) {
                const w = pattern[j] === 'w' ? wide : narrow;
                if (j % 2 === 0) {
                    rects.push(`<rect x="${x.toFixed(1)}" y="0" width="${w.toFixed(1)}" height="${height}" fill="#000"/>`);
                }
                x += w;
            }
            x += gap;
        }
        const totalWidth = Math.max(80, Math.ceil(x));
        return `<svg viewBox="0 0 ${totalWidth} ${height}" style="width:100%; max-width:250px; height:${height}px; display:block;" aria-label="${esc(encoded)}">${rects.join('')}</svg>`;
    }

    function parseFlexibleDate(rawDate) {
        if (!rawDate) return new Date();
        const s = String(rawDate).trim();
        const dmy = s.match(/^(\d{2})[\/\-](\d{2})[\/\-](\d{4})$/);
        if (dmy) return new Date(Number(dmy[3]), Number(dmy[2]) - 1, Number(dmy[1]));
        const ymd = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
        if (ymd) return new Date(Number(ymd[1]), Number(ymd[2]) - 1, Number(ymd[3]));
        const parsed = new Date(s);
        return isNaN(parsed.getTime()) ? new Date() : parsed;
    }

    function addDaysDdMmYyyy(rawDate, days = 21) {
        const dt = parseFlexibleDate(rawDate);
        dt.setDate(dt.getDate() + (Number(days) || 0));
        return `${String(dt.getDate()).padStart(2, '0')}-${String(dt.getMonth() + 1).padStart(2, '0')}-${dt.getFullYear()}`;
    }

    function formatDdMmYyyy(rawDate) {
        if (!rawDate) {
            const d = new Date();
            return `${String(d.getDate()).padStart(2, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}-${d.getFullYear()}`;
        }
        const s = String(rawDate).trim();
        if (/^\d{2}[\/\-]\d{2}[\/\-]\d{4}$/.test(s)) {
            return s.replace(/\//g, '-');
        }
        if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
            const [yy, mm, dd] = s.slice(0, 10).split('-');
            return `${dd}-${mm}-${yy}`;
        }
        const parsed = new Date(s);
        if (!isNaN(parsed.getTime())) {
            return `${String(parsed.getDate()).padStart(2, '0')}-${String(parsed.getMonth() + 1).padStart(2, '0')}-${parsed.getFullYear()}`;
        }
        return s;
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

    function normalizeWdEmployeeLevel(obj) {
        if (!obj || typeof obj !== 'object') return '';
        const candidates = [obj.level, obj.role, obj.discount_note, obj.employee_level]
            .map(v => String(v || '').trim().toUpperCase())
            .filter(Boolean);
        for (const v of candidates) {
            if (
                v === 'LEVEL A' || v === 'LEVEL 1' || v === 'LEVEL S' || v === 'A' ||
                v === 'ADMIN' || v === 'SUPER ADMIN' || v === 'MASTER' ||
                /^LEVEL\s*A\b/.test(v) || /^LEVEL\s*1\b/.test(v)
            ) {
                return 'Level A';
            }
            if (
                v === 'LEVEL B' || v === 'LEVEL 2' || v === 'B' ||
                v === 'ACCOUNTING' || v === 'MANAGER' ||
                /^LEVEL\s*B\b/.test(v) || /^LEVEL\s*2\b/.test(v)
            ) {
                return 'Level B';
            }
            if (/^LEVEL\s*([C-F]|[3-6])\b/.test(v)) {
                const m = v.match(/^LEVEL\s*([C-F]|[3-6])\b/);
                const mapNum = { '3': 'C', '4': 'D', '5': 'E', '6': 'F' };
                return `Level ${mapNum[m[1]] || m[1]}`;
            }
        }
        const cardType = String(obj.card_type || '').trim().toUpperCase();
        if (Boolean(obj.is_admin) || cardType.includes('ADMIN') || cardType.includes('MANAGEMENT')) return 'Level A';
        if (cardType.includes('ACCOUNTING')) return 'Level B';
        return '';
    }

    function getCurrentWorkDirectionEmployeeLevel() {
        let emp = (window.ERPApp && typeof window.ERPApp.getActiveEmployee === 'function')
            ? window.ERPApp.getActiveEmployee()
            : null;
        if (!emp) {
            try {
                if (window.opener && window.opener.ERPApp && typeof window.opener.ERPApp.getActiveEmployee === 'function') {
                    emp = window.opener.ERPApp.getActiveEmployee();
                }
            } catch (_) {}
        }
        if (!emp) {
            try {
                const raw = sessionStorage.getItem('gsworld_erp_employee_auth_v1')
                    || localStorage.getItem('gsworld_erp_active_auth_mirror_v1');
                if (raw) emp = JSON.parse(raw);
            } catch (_) {}
        }
        if (!emp) return '';

        // 1. Check contacts store first (authoritative cloud/local employee card: role -> discount_note -> employee_level)
        try {
            const rawContacts = localStorage.getItem('gsworld_erp_contacts_v2') || localStorage.getItem('gsworld_erp_contacts');
            if (rawContacts) {
                const contacts = JSON.parse(rawContacts);
                const key = String(emp.login_id || emp.card_id || emp.email || '').trim().toLowerCase();
                if (key && Array.isArray(contacts)) {
                    const card = contacts.find(c =>
                        c && (
                            String(c.login_id || '').trim().toLowerCase() === key ||
                            String(c.card_id || '').trim().toLowerCase() === key ||
                            String(c.email || '').trim().toLowerCase() === key
                        )
                    );
                    if (card) {
                        const cardLvl = normalizeWdEmployeeLevel(card);
                        if (cardLvl) return cardLvl;
                    }
                }
            }
        } catch (_) {}

        // 2. Check active session employee object
        const empLvl = normalizeWdEmployeeLevel(emp);
        if (empLvl) return empLvl;

        // 3. Fallback to preset employee accounts if defined
        try {
            if (typeof ERP_EMPLOYEE_ACCOUNTS !== 'undefined' && Array.isArray(ERP_EMPLOYEE_ACCOUNTS)) {
                const key = String(emp.login_id || emp.card_id || emp.email || '').trim().toLowerCase();
                const preset = ERP_EMPLOYEE_ACCOUNTS.find(e =>
                    e && (String(e.login_id || '').trim().toLowerCase() === key || String(e.role || '').trim().toLowerCase() === key)
                );
                if (preset) {
                    const pLvl = normalizeWdEmployeeLevel(preset);
                    if (pLvl) return pLvl;
                }
            }
        } catch (_) {}

        return '';
    }

    function canCurrentUserEditWorkDirection() {
        const lvl = getCurrentWorkDirectionEmployeeLevel();
        if (window.ERPLevelConfig && typeof window.ERPLevelConfig.hasFeature === 'function' && lvl) {
            return window.ERPLevelConfig.hasFeature(lvl, 'can_edit_work_direction');
        }
        return lvl === 'Level A' || lvl === 'Level B';
    }

    function resolveLinkedOrder(job, explicitOrder = null) {
        if (explicitOrder && explicitOrder !== job) return explicitOrder;
        if (!job) return null;
        let orders = [];
        if (window.ERPState && typeof window.ERPState.getOrders === 'function') {
            orders = window.ERPState.getOrders() || [];
        } else {
            try {
                const raw = localStorage.getItem('gsworld_erp_orders_v1');
                if (raw) orders = JSON.parse(raw) || [];
            } catch (_) {}
        }
        const cleanOrderNo = String(job.order_no || '').replace(/-#\d+$/i, '').trim();
        return (orders || []).find(o =>
            (job.order_id && o.id === job.order_id) ||
            (job.sales_no && (o.sales_no === job.sales_no || o.order_no === job.sales_no)) ||
            (cleanOrderNo && (o.order_no === cleanOrderNo || o.sales_no === cleanOrderNo)) ||
            (job.job_no && String(o.job_no || '').split(',').map(s => s.trim()).includes(job.job_no))
        ) || null;
    }

    // ------------------------------------------------------------------------
    // Inventory Profile Image Lookup & Live Supabase Hydration (profile_catalog)
    // ------------------------------------------------------------------------
    const wdProfileImgCache = new Map();        // EXACT_CODE -> imgUrl
    const wdProfileBaseImgCache = new Map();    // BASE_CODE (e.g. FA-PMA-A2) -> imgUrl
    const wdProfileNoImgCache = new Map();      // ORIGIN-AGNOSTIC KEY (e.g. FA-P-A2) -> imgUrl
    const wdProfileNameImgList = [];            // [{ searchText, img }]
    const wdProfileCatalogCache = new Map();    // EXACT_CODE -> { code, baseCode, colour, lengthMm, name, stockQty }
    let wdProfileImgHydrationPromise = null;
    let wdProfileImgHydratedAt = 0;

    function parseProfileCatalogLengthMm(rawLen, rawCode = '') {
        const s = String(rawLen ?? '').replace(/,/g, '').trim().toUpperCase();
        if (s) {
            const mVal = s.match(/(\d+(?:\.\d+)?)\s*M\b/);
            if (mVal) {
                const n = parseFloat(mVal[1]);
                if (Number.isFinite(n) && n > 0) return n < 30 ? Math.round(n * 1000) : Math.round(n);
            }
            const numMatch = s.match(/(\d+(?:\.\d+)?)/);
            if (numMatch) {
                const n = parseFloat(numMatch[1]);
                if (Number.isFinite(n) && n > 0) return n < 30 ? Math.round(n * 1000) : Math.round(n);
            }
        }
        const c = String(rawCode || '').trim().toUpperCase();
        const segs = c.split('-');
        if (segs.length >= 4) {
            const tail = segs[segs.length - 1];
            const tm = tail.match(/^(\d+(?:\.\d+)?)/);
            if (tm) {
                const n = parseFloat(tm[1]);
                if (Number.isFinite(n) && n > 0) return n < 30 ? Math.round(n * 1000) : Math.round(n);
            }
        }
        return 0;
    }

    function registerProfileCatalogEntry(code, colour = '', rawLen = '', name = '', stockQty = 0, explicitKind = '') {
        const cleanCode = String(code || '').trim().toUpperCase();
        if (!cleanCode) return;
        const kind = inferImgEntryKind(cleanCode, explicitKind);
        if (kind !== 'PROFILE') return;
        const baseCode = extractBaseProfileCode(cleanCode);
        const lengthMm = parseProfileCatalogLengthMm(rawLen, cleanCode);
        const prev = wdProfileCatalogCache.get(cleanCode);
        const mergedColour = String(colour || '').trim().toUpperCase() || (prev ? prev.colour : '');
        const mergedLen = lengthMm || (prev ? prev.lengthMm : 0);
        const mergedName = String(name || '').trim() || (prev ? prev.name : '');
        const mergedStock = Number(stockQty) > 0 ? Number(stockQty) : (prev ? prev.stockQty : 0);
        wdProfileCatalogCache.set(cleanCode, {
            code: cleanCode,
            baseCode,
            colour: mergedColour,
            lengthMm: mergedLen,
            name: mergedName,
            stockQty: mergedStock
        });
    }

    function detectOztechColorFamily(rawText = '') {
        const clean = String(rawText || '').trim().toUpperCase();
        if (!clean) return '';
        if (/\b(MF|MILL\s*FINISH|UNPAINT|RAW|MILL)\b/.test(clean)) return 'MF';
        if (/SURFMIST|\bSM\b|\bSF\b/.test(clean)) return 'SM';
        if (/WOODLAND|\bWO\b|\bWG\b|우드랜드/.test(clean)) return 'WO';
        if (/MONUMENT|\bMO\b|\bMN\b/.test(clean)) return 'MO';
        if (/CHARCOAL|\bCH\b|차콜/.test(clean)) return 'CH';
        if (/PAPERBARK|\bPB\b|\bPA\b/.test(clean)) return 'PB';
        if (/CREAM|\bCR\b|\bCC\b|IVORY/.test(clean)) return 'CR';
        if (/ANODIS|SILVER|\bSI\b|\bSV\b|\bAN\b|실버/.test(clean)) return 'SI';
        if (/BLACK|\bBL\b|\bBK\b|블랙|검정/.test(clean)) return 'BL';
        if (/WHITE|\bWH\b|화이트|백색|흰색/.test(clean) && !/OFF[\s-]*WHITE/.test(clean)) return 'WH';
        if (/APO\s*GR|GREY|GRAY|\bGR\b|\bAP\b|그레이/.test(clean)) return 'GR';
        return '';
    }

    function extractProfileRowColorFamily(entry) {
        if (!entry) return '';
        if (entry.colour) {
            const byCol = detectOztechColorFamily(entry.colour);
            if (byCol) return byCol;
        }
        const segs = String(entry.code || '').trim().toUpperCase().split('-');
        const tail = segs.length >= 4 ? segs[segs.length - 1] : '';
        const sufMatch = tail.match(/([A-Z]{2,3})$/);
        if (sufMatch) {
            const suf = sufMatch[1];
            const map = {
                WH: 'WH', BL: 'BL', BK: 'BL', CH: 'CH', WO: 'WO', WG: 'WO',
                MO: 'MO', MN: 'MO', CR: 'CR', CC: 'CR', PB: 'PB', PA: 'PB',
                SM: 'SM', SF: 'SM', SI: 'SI', SV: 'SI', AN: 'SI', GR: 'GR',
                AP: 'GR', MF: 'MF'
            };
            if (map[suf]) return map[suf];
        }
        return '';
    }

    function parseCutLengthMaxMm(cutLengthRaw) {
        if (typeof cutLengthRaw === 'number' && Number.isFinite(cutLengthRaw)) {
            return Math.max(0, Math.round(cutLengthRaw));
        }
        const matches = String(cutLengthRaw ?? '').match(/\d+(?:\.\d+)?/g);
        if (!matches || matches.length === 0) return 0;
        return Math.max(...matches.map(m => Math.round(parseFloat(m) || 0)));
    }

    function resolveOztechProfileCodeByColorAndLength(baseCode, cutLengthRaw, pcColorRaw = '') {
        seedProfileImgCacheFromLocalSources();
        const baseUp = String(baseCode || '').trim().toUpperCase();
        if (!baseUp) return '';
        const cutMm = parseCutLengthMaxMm(cutLengthRaw);
        const cleanRawCol = stripPriceInfo(pcColorRaw || '');
        const hero = splitOztechPcColorDisplay(cleanRawCol);
        const targetMain = String(hero.mainColor || cleanRawCol || '').trim().toUpperCase();
        const targetFamily = detectOztechColorFamily(targetMain) || detectOztechColorFamily(cleanRawCol);

        // Collect all live profile_catalog rows belonging to this baseCode (e.g. OZ-PMA-A59-...)
        const candidates = [];
        wdProfileCatalogCache.forEach(entry => {
            if (entry.baseCode === baseUp || entry.code.startsWith(`${baseUp}-`)) {
                candidates.push(entry);
            }
        });

        const pickBestLength = (list) => {
            if (!list || list.length === 0) return null;
            const withLen = list.filter(e => e.lengthMm > 0);
            if (withLen.length === 0) return list[0];
            const fits = cutMm > 0 ? withLen.filter(e => e.lengthMm >= cutMm) : withLen;
            if (fits.length > 0) {
                fits.sort((a, b) => {
                    if (a.lengthMm !== b.lengthMm) return a.lengthMm - b.lengthMm;
                    return (b.stockQty || 0) - (a.stockQty || 0);
                });
                return fits[0];
            }
            // If cut length exceeds every stocked bar in this subset, return longest bar
            withLen.sort((a, b) => b.lengthMm - a.lengthMm);
            return withLen[0];
        };

        if (candidates.length > 0) {
            // 1. Exact colour match (by colour family OR direct colour string match)
            const colorMatched = candidates.filter(e => {
                const rowFam = extractProfileRowColorFamily(e);
                if (targetFamily && rowFam && rowFam === targetFamily) return true;
                if (targetMain && e.colour && (e.colour.includes(targetMain) || targetMain.includes(e.colour))) return true;
                return false;
            });
            const colorFits = colorMatched.filter(e => e.lengthMm <= 0 || cutMm <= 0 || e.lengthMm >= cutMm);
            if (colorFits.length > 0) {
                const picked = pickBestLength(colorFits);
                if (picked) return picked.code;
            }

            // 2. Fallback to Mill Finish (MF) for non-stocked / custom powder coat colours or over-length cuts
            const mfList = candidates.filter(e => extractProfileRowColorFamily(e) === 'MF');
            if (mfList.length > 0) {
                const pickedMf = pickBestLength(mfList);
                if (pickedMf) return pickedMf.code;
            }

            // 3. If no MF exists in DB for this baseCode, fall back to longest matching colour or any shortest-fit bar
            const pickedAny = pickBestLength(colorMatched.length > 0 ? colorMatched : candidates);
            if (pickedAny) return pickedAny.code;
        }

        // Offline / empty-DB fallback using GSWORLD length + colour suffix rule
        const isPrecoatedStd = ['WH', 'BL', 'CH', 'WO'].includes(targetFamily);
        let fallbackCol = isPrecoatedStd ? targetFamily : 'MF';
        let fallbackLenTag = '7';
        if (isPrecoatedStd && cutMm <= 6700) {
            if (cutMm <= 4700) fallbackLenTag = '4.7';
            else if (cutMm <= 5700) fallbackLenTag = '5.7';
            else fallbackLenTag = '6.7';
        } else {
            fallbackCol = 'MF';
            fallbackLenTag = cutMm <= 4700 ? '4.7' : (cutMm <= 5700 ? '5.7' : (cutMm <= 6700 ? '6.7' : '7'));
        }
        return `${baseUp}-${fallbackLenTag}${fallbackCol}`;
    }

    function extractBaseProfileCode(rawCode) {
        const clean = String(rawCode || '').trim().toUpperCase();
        if (!clean) return '';
        const segs = clean.split('-');
        if (segs.length >= 4 && /^[0-9A-Z.]{2,8}$/.test(segs[segs.length - 1])) {
            return segs.slice(0, 3).join('-');
        }
        return clean.replace(/(?:-(?:\d+(?:\.\d+)?(?:MM|M)?(?:WH|BL|CH|WO|WG|MF|SI|GR|BK|SV)|\d+(?:\.\d+)?M|\d{4,5}(?:MM)?|WH|BL|CH|WO|WG|MF|SI|GR|BK|SV))+$/i, '');
    }

    // Origin-agnostic key: FA-PKO-A2-4.7WH & FA-PMA-A2-6.7WO -> both map to "FA-P-A2"; OZ-PCH-H42-EAPA -> "OZ-P-H42"
    function extractOriginAgnosticCodeKey(rawCode) {
        const base = extractBaseProfileCode(rawCode);
        if (!base) return '';
        const m = base.match(/^([A-Z0-9]{2})-([A-Z])[A-Z]{2}-([A-Z]\d+)$/);
        if (!m) return '';
        return `${m[1]}-${m[2]}-${m[3]}`;
    }

    function inferImgEntryKind(code, explicitKind = '') {
        const exp = String(explicitKind || '').trim().toUpperCase();
        if (exp === 'PROFILE' || exp === 'PART') return exp;
        const c = String(code || '').trim().toUpperCase();
        if (/^[A-Z0-9]{2}-[BI][A-Z]{2}-/.test(c)) return 'PART';
        return 'PROFILE';
    }

    function registerProfileImgEntry(code, img, label = '', explicitKind = '', overwrite = false) {
        const cleanImg = String(img || '').trim();
        const cleanCode = String(code || '').trim().toUpperCase();
        if (!cleanCode || !cleanImg) return;
        const kind = inferImgEntryKind(cleanCode, explicitKind);
        wdProfileImgCache.set(cleanCode, cleanImg);
        const base = extractBaseProfileCode(cleanCode);
        if (base && (overwrite || !wdProfileBaseImgCache.has(base))) {
            wdProfileBaseImgCache.set(base, cleanImg);
        }
        const agnostic = extractOriginAgnosticCodeKey(cleanCode);
        if (agnostic && (overwrite || !wdProfileNoImgCache.has(agnostic))) {
            wdProfileNoImgCache.set(agnostic, cleanImg);
        }
        const searchText = `${cleanCode} ${String(label || '').trim().toUpperCase()}`.trim();
        if (searchText) {
            const existing = wdProfileNameImgList.find(x => x.searchText === searchText && x.kind === kind);
            if (existing) {
                if (overwrite) existing.img = cleanImg;
            } else {
                wdProfileNameImgList.push({ searchText, img: cleanImg, kind });
            }
        }
    }

    function seedProfileImgCacheFromLocalSources() {
        if (window.ERPState && Array.isArray(window.ERPState.inventory)) {
            window.ERPState.inventory.forEach(it => {
                if (!it) return;
                const code = it.sku || it.code;
                const name = it.name || it.part_name_eng || '';
                const kind = it.item_type || '';
                if (code) registerProfileCatalogEntry(code, it.colour || it.color || '', it.length_mm || it.length || '', name, it.stock_qty || 0, kind);
                if (it.img) registerProfileImgEntry(code, it.img, name, kind);
            });
        }
        if (Array.isArray(window.GSWORLD_PART_MASTER_LIST)) {
            window.GSWORLD_PART_MASTER_LIST.forEach(it => {
                if (it && it.img) registerProfileImgEntry(it.code || it.sku, it.img, it.part_name_eng || it.name || '', 'PART');
            });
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
                arr.forEach(it => {
                    if (!it) return;
                    const code = it.code || it.sku;
                    const effKind = it.item_type || it.type || kind;
                    if (code) {
                        registerProfileCatalogEntry(code, it.colour || it.color || '', it.length_mm || it.length || it.length_m || '', it.part_name_eng || it.partNameEng || it.name || '', it.stock_qty || 0, effKind);
                    }
                    if (it.img) {
                        const lbl = [it.part_name_eng || it.name || '', it.oztech_name || '', it.product || ''].filter(Boolean).join(' ');
                        registerProfileImgEntry(code, it.img, lbl, effKind);
                    }
                });
            } catch (_) {}
        });
    }

    function resolveProfileImageUrl(sku, fallbackKeyword = '', expectedKind = '') {
        seedProfileImgCacheFromLocalSources();
        const cleanSku = String(sku || '').trim().toUpperCase();
        if (cleanSku) {
            if (wdProfileImgCache.has(cleanSku)) return wdProfileImgCache.get(cleanSku);
            const base = extractBaseProfileCode(cleanSku);
            if (base && wdProfileBaseImgCache.has(base)) return wdProfileBaseImgCache.get(base);
            const agnostic = extractOriginAgnosticCodeKey(cleanSku);
            if (agnostic && wdProfileNoImgCache.has(agnostic)) return wdProfileNoImgCache.get(agnostic);
        }
        if (fallbackKeyword) {
            const expKind = String(expectedKind || '').trim().toUpperCase();
            const candidates = String(fallbackKeyword).split('|').map(s => s.trim().toUpperCase()).filter(Boolean);
            for (const cand of candidates) {
                const tokens = cand.replace(/[()\/,+]/g, ' ').split(/\s+/).filter(Boolean);
                if (tokens.length === 0) continue;
                if (expKind) {
                    const sameKindHit = wdProfileNameImgList.find(x => x.kind === expKind && tokens.every(t => x.searchText.includes(t)));
                    if (sameKindHit && sameKindHit.img) return sameKindHit.img;
                }
                const hit = wdProfileNameImgList.find(x => tokens.every(t => x.searchText.includes(t)));
                if (hit && hit.img) return hit.img;
            }
        }
        return '';
    }

    function buildOztechImgKeywordCandidates(rawName) {
        const up = String(rawName || '').trim().toUpperCase();
        if (!up) return '';
        const cleaned = up
            .replace(/\((?:LEFT|RIGHT|MID|MIDDLE|GUTTER|NEW LED|OLD|NEW|STD|STANDARD|PAIR|EA|SET)\)/g, ' ')
            .replace(/-\d+\b/g, ' ')
            .replace(/\b\d+\s*X\s*\d+\b/g, m => m.replace(/\s+/g, ''))
            .replace(/\s+/g, ' ')
            .trim();
        const cands = [up];
        if (cleaned && cleaned !== up) cands.push(cleaned);
        const noParens = up.replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
        if (noParens && !cands.includes(noParens)) cands.push(noParens);

        // Domain-specific OZTECH profile & part keyword aliases for DB matching
        if (/CONVEYOR\s+RAFTER|TERA\s+RAFTER/.test(up)) cands.push('TERA RAFTER', 'CONVEYOR RAFTER', 'RAFTER BAR');
        else if (/FRONT\s+RAFTER.*GUTTER|GUTTER\s+PROFILE|FRONT\s+GUTTER|\bGUTTER\b/.test(up)) cands.push('GUTTER', 'FRONT RAFTER', 'GUTTER PROFILE');
        else if (/COLUMN|FRONT\s+POST|BACK\s+POST/.test(up)) cands.push('FRONT POST', 'FRONT COLUMN', 'COLUMN PROFILE', 'POST PROFILE');
        else if (/TOP\s+(?:HOOD|COVER)\s+SUPPORT/.test(up)) cands.push('TOP HOOD SUPPORT BAR', 'TOP COVER SUPPORT', 'COVER SUPPORT');
        else if (/TOP\s+COVER/.test(up)) cands.push('TOP COVER');
        else if (/TRANSMISSION\s+BAR/.test(up)) cands.push('TRANSMISSION BAR', 'TRANSMISSION');
        else if (/WEIGHT\s+BAR/.test(up)) cands.push('WEIGHT BAR');
        else if (/LED\s+MIDDLE\s+BAR\s+COVER|MIDDLE\s+SUPPORT\s+BAR\s+COVER/.test(up)) cands.push('LED MIDDLE BAR COVER', 'MIDDLE SUPPORT BAR COVER', 'MIDDLE BAR COVER');
        else if (/LED\s+MIDDLE\s+BAR|MIDDLE\s+SUPPORT\s+BAR\s+FOR\s+NEW\s+LED/.test(up)) cands.push('LED MIDDLE BAR', 'MIDDLE SUPPORT BAR FOR NEW LED', 'LIGHT MIDDLE');
        else if (/LIGHT\s+MIDDLE/.test(up)) cands.push('LIGHT MIDDLE', 'LED MIDDLE BAR', 'MIDDLE SUPPORT BAR');
        else if (/MIDDLE\s+SUPPORT\s+BAR|\bMIDDLE\s+BAR\b/.test(up)) cands.push('MIDDLE BAR', 'MIDDLE SUPPORT BAR');
        else if (/PULLER\s+BAR/.test(up)) cands.push('PULLER BAR', 'PULLER');
        else if (/BACK\s+BEAM/.test(up)) cands.push('BACK BEAM');
        else if (/SIDE\s+RAFTER/.test(up)) cands.push('SIDE RAFTER');
        else if (/COUPLING\s+PROFILE/.test(up)) cands.push('COUPLING PROFILE', 'COUPLING');
        else if (/MOTORBOX|MOTOR\s+BOX/.test(up)) cands.push('MOTORBOX', 'MOTOR BOX');
        else if (/LED\s+MIDDLE\s+END\s+PLUG/.test(up)) cands.push('LED MIDDLE END PLUG', 'END CAP KIT OF MIDDLE SUPPORT BAR (NEW LED)', 'END CAP');
        else if (/NORMAL\s+MIDDLE\s+END\s+PLUG/.test(up)) cands.push('NORMAL MIDDLE END PLUG', 'END CAP KIT OF MIDDLE SUPPORT BAR', 'END CAP');
        else if (/PULLER\s+BAR\s+END\s+PLUG/.test(up)) cands.push('PULLER BAR END PLUG', 'END CAP KIT OF PULLER BAR', 'END CAP');
        else if (/END\s+CAP/.test(up)) cands.push('END CAP');
        else if (/SLIDER|CARRIAGE|RUNNER/.test(up)) cands.push('SLIDER', 'CARRIAGE', 'RUNNER');
        else if (/TIMING\s+BELT|DRIVE\s+BELT|BELT/.test(up)) cands.push('TIMING BELT', 'DRIVE BELT', 'BELT');
        else if (/LED\s+DRIVER|DRIVER/.test(up)) cands.push('LED DRIVER', 'DRIVER');
        else if (/U\s*BRACKET|L\s*BRACKET|BRACKET/.test(up)) cands.push(noParens, 'BRACKET');
        else if (/POST\s+BASE|BASE\s+PLATE/.test(up)) cands.push('POST BASE', 'BASE PLATE');

        return Array.from(new Set(cands.filter(Boolean))).join('|');
    }

    function renderOztechItemThumbTd(it, kind = 'PROFILE', isZero = false, extraCls = '') {
        const clsAttr = extraCls ? ` ${extraCls}` : '';
        if (!it || isZero) {
            return `<td class="ozwd-muted${clsAttr}" style="padding:2px; color:#cbd5e1; font-size:9px;">-</td>`;
        }
        const sku = String(it.code || it.sku || it.imgSku || '').trim();
        const kw = String(it.imgKw || '').trim() || buildOztechImgKeywordCandidates(it.name || '');
        const imgUrl = resolveProfileImageUrl(sku, kw, kind);
        const innerHtml = imgUrl
            ? `<img src="${esc(imgUrl)}" alt="${esc(it.name || sku || kind)}" style="width:36px; height:24px; object-fit:contain; display:block; margin:0 auto; background:#fff; border-radius:2px;">`
            : `<span style="display:inline-block; width:34px; height:22px; line-height:20px; border:1px dashed #cbd5e1; border-radius:3px; color:#cbd5e1; font-size:8px; font-weight:700;">IMG</span>`;
        return `<td${extraCls ? ` class="${extraCls}"` : ''} style="padding:2px 3px; background:#fff;" data-wd-profile-img-sku="${esc(sku)}" data-wd-profile-img-kw="${esc(kw)}" data-wd-img-compact="1" data-wd-img-kind="${esc(kind)}">${innerHtml}</td>`;
    }

    function renderProfileImgInnerHtml(sku, fallbackKeyword = '', compact = false, expectedKind = '', sizeVariant = '') {
        const imgUrl = resolveProfileImageUrl(sku, fallbackKeyword, expectedKind);
        if (!imgUrl) {
            return `<span style="color:#94a3b8; font-size:9.5px; font-weight:700;">-</span>`;
        }
        const sizeStyle = sizeVariant === 'faa-part'
            ? 'width:68px; height:44px;'
            : (compact
                ? 'width:38px; height:26px;'
                : 'width:46px; height:36px;');
        return `<img src="${esc(imgUrl)}" alt="${esc(sku || fallbackKeyword || 'Item')}" style="${sizeStyle} object-fit:contain; display:block; margin:0 auto; background:#fff;">`;
    }

    function renderProfileThumbTd(sku, isNa = false, fallbackKeyword = '') {
        if (isNa) {
            return `<td style="padding:3px; color:#94a3b8; font-size:10px;">-</td>`;
        }
        return `<td style="padding:3px; background:#fff;" data-wd-profile-img-sku="${esc(sku || '')}" data-wd-profile-img-kw="${esc(fallbackKeyword || '')}" data-wd-img-kind="PROFILE">${renderProfileImgInnerHtml(sku, fallbackKeyword, false, 'PROFILE')}</td>`;
    }

    function resolvePartDefaultImgSku(partName, d) {
        if (window.ERPWdMapping && typeof window.ERPWdMapping.findRule === 'function') {
            const rule = window.ERPWdMapping.findRule('FAA', 'PART', partName);
            if (rule && rule.code) return rule.code;
        }
        const nm = String(partName || '').trim().toUpperCase();
        if (!nm) return '';
        if (nm === 'ARM BRACKET' || nm === 'ARM BRACKET SMALL' || nm.includes('ARM BRACKET')) {
            if (d?.isTitanSeries) return 'FA-PCH-A4';
            if (d?.isMillennium) return 'FA-PCH-A11';
            if (d?.isFamilyFlex) return 'FA-PKO-A5';
            return 'FA-PKO-A9';
        }
        if (nm.includes('FRONT PROFILE BRACKET') || nm.includes('FRONT POLE BAR BRACKET')) return 'FA-BKO-A13';
        if (nm === 'ROLLER TUBE BRACKET') return 'FA-BKO-A14';
        if (nm === 'NYLON BUSH') return 'FA-BKO-A15';
        if (nm === 'TRAY BRACKET') return 'FA-BKO-A16';
        if (nm === 'HOOD BRACKET') return 'FA-BKO-A17';
        if (nm === 'BOTTOM BRACKET') return 'FA-BKO-A18';
        if (nm.includes('IDLE PLUG 70MM')) return 'FA-IKO-A20';
        if (nm.includes('IDLE PLUG 78MM')) return 'FA-IKO-A19';
        if (nm.includes('DRIVE END PLUG 70MM')) return 'FA-IKO-A23';
        if (nm.includes('DRIVE END PLUG 78MM')) return 'FA-IKO-A22';
        if (nm === 'END PLATE FOR HOOD') return d?.isMillennium ? 'FA-PKO-A25' : 'FA-PKO-A24';
        if (nm === 'COVER CAP FOR END PLATE' || nm === 'OPEN END COVER') return 'FA-PKO-A26';
        if (nm === 'END PLATE FOR FRONT PROFILE') {
            if (d?.isMillennium) return 'FA-PKO-A30';
            if (d?.isKompakt) return 'FA-PKO-A28';
            return 'FA-PKO-A28';
        }
        if (nm === 'COVER CAP FOR FRONT PROFILE') {
            if (d?.isMillennium) return 'FA-PCH-A31';
            if (d?.isKompakt) return 'FA-PCH-A29';
            return 'FA-PCH-A27';
        }
        if (nm === 'GEARBOX') return 'FA-PCH-A32';
        if (nm === 'WALL BRACKET') return d?.isMillennium ? 'FA-BCH-A36' : 'FA-BKO-A35';
        if (nm === 'TOP MOUNT BRACKET') return 'FA-BKO-A37';
        if (nm.includes('22 DEGREE RAFTER')) return 'FA-BKO-A38';
        if (nm.includes('10 DEGREE RAFTER')) return 'FA-BKO-A39';
        if (nm.includes('UNDER EAVE')) return 'FA-BKO-A40';
        if (nm.includes('ROOF TILE') || nm.includes('ROOF MOUNTING')) return 'FA-BKO-A41';
        return '';
    }

    function applyWdMappingRulesToList(items, product, itemType, ctx = {}) {
        if (!Array.isArray(items) || !window.ERPWdMapping || typeof window.ERPWdMapping.findRule !== 'function') {
            return items;
        }
        const pcColor = ctx.pcColor || '';
        const col2 = ctx.col2 || detectOztechColorFamily(pcColor) || 'MF';
        items.forEach(it => {
            if (!it || !it.name) return;
            const rule = (it.wdMapId && window.ERPWdMapping.getById(it.wdMapId))
                || window.ERPWdMapping.findRule(product, itemType, it.name);
            if (!rule) return;
            it.wdMapId = rule.id;
            it.wdMapKey = rule.wd_key;
            it.name = window.ERPWdMapping.applyDisplayNamePreservingSuffix(it.name, rule);
            if (rule.code) {
                if (rule.match_mode === 'COLOR_LENGTH') {
                    it.codeBase = rule.code;
                    it.code = resolveOztechProfileCodeByColorAndLength(rule.code, it.len, pcColor);
                } else if (rule.match_mode === 'COLOR_ONLY') {
                    delete it.codeBase;
                    it.code = window.ERPWdMapping.resolveRuleCode(rule, { col2 });
                } else {
                    delete it.codeBase;
                    it.code = rule.code;
                }
            } else {
                // Explicitly unmapped by user in Settings #8
                delete it.codeBase;
                it.code = '';
            }
            if (Array.isArray(rule.paired_codes)) {
                it.pairedCodes = [...rule.paired_codes];
            }
        });
        return items;
    }

    function renderPartThumbTd(p, d) {
        const mappedRule = (p && window.ERPWdMapping && typeof window.ERPWdMapping.findRule === 'function')
            ? window.ERPWdMapping.findRule('FAA', 'PART', p.name)
            : null;
        const mappedCode = mappedRule && mappedRule.code
            ? window.ERPWdMapping.resolveRuleCode(mappedRule, { col2: detectOztechColorFamily(d?.pcColor) || 'MF' })
            : '';
        const sku = mappedCode || (p && (p.code || p.imgSku)) || resolvePartDefaultImgSku(p?.name, d);
        const kw = (p && (p.imgKw || p.name)) || '';
        return `<td style="padding:2px 3px; background:#fff;" data-wd-profile-img-sku="${esc(sku || '')}" data-wd-profile-img-kw="${esc(kw)}" data-wd-img-size="faa-part" data-wd-img-kind="PART">${renderProfileImgInnerHtml(sku, kw, false, 'PART', 'faa-part')}</td>`;
    }

    function getWorkDirectionSupabaseClient() {
        if (window.erpSupabaseClient) return window.erpSupabaseClient;
        if (window.ERPState && typeof window.ERPState._getSharedSupabaseClient === 'function') {
            return window.ERPState._getSharedSupabaseClient();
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

    function hydrateProfileImagesFromSupabase(onUpdated) {
        const sb = getWorkDirectionSupabaseClient();
        if (!sb) return Promise.resolve(false);
        const isStale = (Date.now() - wdProfileImgHydratedAt) > 5000;
        if (!wdProfileImgHydrationPromise || isStale) {
            wdProfileImgHydrationPromise = (async () => {
                try {
                    const [profRes, partRes, legRes] = await Promise.all([
                        sb.from('profile_catalog').select('code, img, part_name_eng, colour, length').range(0, 4999),
                        sb.from('part_catalog').select('code, img, part_name_eng').neq('img', '').range(0, 4999),
                        sb.from('catalog_items').select('code, img, part_name_eng, item_type').neq('img', '').range(0, 4999)
                    ]);
                    let rows = [];
                    if (profRes && !profRes.error && Array.isArray(profRes.data)) {
                        profRes.data.forEach(r => {
                            if (r && r.code) {
                                registerProfileCatalogEntry(r.code, r.colour || '', r.length || '', r.part_name_eng || '', 0, 'PROFILE');
                            }
                        });
                        rows = rows.concat(profRes.data.filter(r => r && r.img).map(r => ({ ...r, _kind: 'PROFILE' })));
                    }
                    if (partRes && !partRes.error && Array.isArray(partRes.data)) {
                        rows = rows.concat(partRes.data.map(r => ({ ...r, _kind: 'PART' })));
                    }
                    if (legRes && !legRes.error && Array.isArray(legRes.data)) {
                        rows = rows.concat(legRes.data.map(r => ({
                            ...r,
                            _kind: String(r.item_type || '').toUpperCase() === 'PART' ? 'PART' : 'PROFILE'
                        })));
                    }
                    let added = 0;
                    rows.forEach(r => {
                        if (r && r.code && r.img) {
                            registerProfileImgEntry(r.code, r.img, r.part_name_eng || '', r._kind || '', true);
                            added++;
                            if (window.ERPState && Array.isArray(window.ERPState.inventory)) {
                                const codeUp = String(r.code).trim().toUpperCase();
                                const inv = window.ERPState.inventory.find(i => String(i.sku || '').trim().toUpperCase() === codeUp);
                                if (inv && !inv.img) inv.img = r.img;
                            }
                        }
                    });
                    wdProfileImgHydratedAt = Date.now();
                    return added > 0;
                } catch (_) {
                    return false;
                }
            })();
        }
        return wdProfileImgHydrationPromise.then(hasNew => {
            if (typeof onUpdated === 'function') onUpdated(hasNew);
            return hasNew;
        });
    }

    function patchProfileImagesInContainer(containerEl) {
        if (!containerEl) return;
        containerEl.querySelectorAll('[data-wd-oz-code-base]').forEach(span => {
            const base = span.getAttribute('data-wd-oz-code-base') || '';
            const lenRaw = span.getAttribute('data-wd-oz-code-len') || '';
            const colRaw = span.getAttribute('data-wd-oz-code-color') || '';
            if (!base) return;
            const resolved = resolveOztechProfileCodeByColorAndLength(base, lenRaw, colRaw);
            if (resolved && span.textContent !== resolved) {
                span.textContent = resolved;
                const nameTd = span.closest('td');
                const thumbTd = nameTd ? nameTd.previousElementSibling : null;
                if (thumbTd && thumbTd.hasAttribute('data-wd-profile-img-sku')) {
                    thumbTd.setAttribute('data-wd-profile-img-sku', resolved);
                }
            }
        });
        containerEl.querySelectorAll('[data-wd-profile-img-sku]').forEach(td => {
            const sku = td.getAttribute('data-wd-profile-img-sku') || '';
            const kw = td.getAttribute('data-wd-profile-img-kw') || '';
            const compact = td.getAttribute('data-wd-img-compact') === '1';
            const sizeVariant = td.getAttribute('data-wd-img-size') || '';
            const kind = td.getAttribute('data-wd-img-kind') || '';
            const imgUrl = resolveProfileImageUrl(sku, kw, kind);
            if (imgUrl) {
                const existingImg = td.querySelector('img');
                if (!existingImg || existingImg.getAttribute('src') !== imgUrl) {
                    td.innerHTML = renderProfileImgInnerHtml(sku, kw, compact, kind, sizeVariant);
                }
            }
        });
    }

    function resolveMatchedInventoryProfile(preferredSku, prefixUpper, targetLenMm, colourRegex, cutLengthMm = 0) {
        const fallback = { sku: preferredSku, stockLengthMm: targetLenMm, matched: false };
        if (!window.ERPState || !Array.isArray(window.ERPState.inventory)) return fallback;
        const list = window.ERPState.inventory;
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

            // If real inventory uses a different stock bar length (e.g. 5800mm / 6000mm / 6500mm) for this color, pick shortest bar >= cutLengthMm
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
    }

    function resolveMatchedInventorySku(preferredSku, prefixUpper, targetLenMm, colourRegex, cutLengthMm = 0) {
        return resolveMatchedInventoryProfile(preferredSku, prefixUpper, targetLenMm, colourRegex, cutLengthMm).sku;
    }

    function resolveFourColorStandardProfileInfo(baseCode, cutOffsetMm, widthMm, pcColorRaw, qty = 1, explicitCutLenMm = null) {
        const cutLengthMm = explicitCutLenMm !== null
            ? Math.max(100, Math.round(Number(explicitCutLenMm) || 200))
            : Math.max(100, Math.round(Number(widthMm) || 3560) - cutOffsetMm);
        const unitQty = Math.max(1, parseInt(qty, 10) || 1);
        const cleanColor = stripPriceInfo(pcColorRaw || 'White') || 'White';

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

        // Pre-coated colors (White WH, Black BL, Charcoal CH, Woodland Grey WO): 4.7M (4700mm), 5.7M (5700mm), 6.7M (6700mm)
        // Mill Finish (MF): 11M (11000mm) — used for non-stocked colors or when cutLengthMm > 6700mm
        let colorSuffix = 'MF';
        let stockColorName = 'Mill Finish';
        let colRegex = /mill|mf|unpaint/i;
        let hasPrecoatedColor = false;

        if (isWhite) {
            colorSuffix = 'WH';
            stockColorName = 'White';
            colRegex = /white|wh/i;
            hasPrecoatedColor = true;
        } else if (isBlack) {
            colorSuffix = 'BL';
            stockColorName = 'Black';
            colRegex = /black|bl/i;
            hasPrecoatedColor = true;
        } else if (isCharcoal) {
            colorSuffix = 'CH';
            stockColorName = 'Charcoal';
            colRegex = /charcoal|ch/i;
            hasPrecoatedColor = true;
        } else if (isWoodlandGrey) {
            colorSuffix = 'WO';
            stockColorName = 'Woodland Grey';
            colRegex = /woodland|wo|wg/i;
            hasPrecoatedColor = true;
        }

        let sku = `${baseCode}-11MF`;
        let stockLengthMm = 11000;
        let lenLabel = '11M (11,000MM)';

        if (hasPrecoatedColor && cutLengthMm <= 6700) {
            if (cutLengthMm <= 4700) {
                stockLengthMm = 4700;
                lenLabel = '4.7M (4,700MM)';
                sku = `${baseCode}-4.7${colorSuffix}`;
            } else if (cutLengthMm <= 5700) {
                stockLengthMm = 5700;
                lenLabel = '5.7M (5,700MM)';
                sku = `${baseCode}-5.7${colorSuffix}`;
            } else {
                stockLengthMm = 6700;
                lenLabel = '6.7M (6,700MM)';
                sku = `${baseCode}-6.7${colorSuffix}`;
            }
        } else {
            stockColorName = 'Mill Finish';
            colRegex = /mill|mf|unpaint/i;
        }

        const matchedProf = resolveMatchedInventoryProfile(sku, `${baseCode}-`, stockLengthMm, colRegex, cutLengthMm);
        sku = matchedProf.sku;
        if (matchedProf.stockLengthMm && matchedProf.stockLengthMm !== stockLengthMm) {
            stockLengthMm = matchedProf.stockLengthMm;
            const mVal = Number((stockLengthMm / 1000).toFixed(2));
            lenLabel = `${mVal}M (${stockLengthMm.toLocaleString('en-AU')}MM)`;
        }

        const remainMm = Math.max(0, stockLengthMm - cutLengthMm);
        const keepOffcut = remainMm >= 1000; // >= 1.0m (1000mm): KEEP, < 1.0m: SCRAP
        const remainLabel = keepOffcut
            ? `${remainMm}MM (KEEP)`
            : `SCRAP (${remainMm}MM)`;

        return {
            sku,
            stockLengthMm,
            stockLabel: `${stockColorName} ${lenLabel}`,
            cutLengthMm,
            remainMm,
            keepOffcut,
            remainLabel,
            qtyPerProduct: 1,
            requiredQty: 1 * unitQty,
            pcColor: cleanColor
        };
    }

    function resolveFamilySquareBarInfo(widthMm, pcColorRaw, qty = 1, cutOffsetMm = 20) {
        const cutLengthMm = Math.max(100, Math.round(Number(widthMm) || 3560) - cutOffsetMm);
        const unitQty = Math.max(1, parseInt(qty, 10) || 1);
        const cleanColor = stripPriceInfo(pcColorRaw || 'White') || 'White';

        const isCustomOthers = /^others\b/i.test(cleanColor);
        const isWhite = !isCustomOthers
            && /\bwhite\b|흰색|백색/i.test(cleanColor)
            && !/off[\s-]*white|surfmist/i.test(cleanColor);
        const isBlack = !isCustomOthers
            && /\bblack\b|검은색|검정|블랙/i.test(cleanColor);

        let sku = 'FA-PKO-A105-11MF';
        let stockLengthMm = 11000;
        let stockLabel = 'Mill Finish 11M (11,000MM)';
        let colRegex = /mill|mf|unpaint/i;

        if (isWhite && cutLengthMm <= 6000) {
            sku = 'FA-PKO-A105-6WH';
            stockLengthMm = 6000;
            stockLabel = 'White 6M (6,000MM)';
            colRegex = /white|wh/i;
        } else if (isBlack && cutLengthMm <= 6000) {
            sku = 'FA-PKO-A105-6BL';
            stockLengthMm = 6000;
            stockLabel = 'Black 6M (6,000MM)';
            colRegex = /black|bl/i;
        }

        const matchedProf = resolveMatchedInventoryProfile(sku, 'FA-PKO-A105-', stockLengthMm, colRegex, cutLengthMm);
        sku = matchedProf.sku;
        if (matchedProf.stockLengthMm && matchedProf.stockLengthMm !== stockLengthMm) {
            stockLengthMm = matchedProf.stockLengthMm;
            const mVal = Number((stockLengthMm / 1000).toFixed(2));
            stockLabel = `${isWhite ? 'White' : (isBlack ? 'Black' : 'Mill Finish')} ${mVal}M (${stockLengthMm.toLocaleString('en-AU')}MM)`;
        }

        const remainMm = Math.max(0, stockLengthMm - cutLengthMm);
        const keepOffcut = remainMm >= 1000; // >= 1.0m (1000mm): KEEP, < 1.0m: SCRAP
        const remainLabel = keepOffcut
            ? `${remainMm}MM (KEEP)`
            : `SCRAP (${remainMm}MM)`;

        return {
            sku,
            stockLengthMm,
            stockLabel,
            cutLengthMm,
            remainMm,
            keepOffcut,
            remainLabel,
            qtyPerProduct: 1,
            requiredQty: 1 * unitQty,
            pcColor: cleanColor
        };
    }

    function resolveKompaktSquareBarInfo(widthMm, pcColorRaw, qty = 1) {
        return resolveFamilySquareBarInfo(widthMm, pcColorRaw, qty, 20);
    }

    // Kompakt Front Bar keeps existing code FA-PMA-A6
    function resolveKompaktFrontProfileInfo(widthMm, pcColorRaw, qty = 1) {
        return resolveFourColorStandardProfileInfo('FA-PMA-A6', 88, widthMm, pcColorRaw, qty);
    }

    // Family, Family-Basic, Family-Flex Front Bar uses FA-PKO-A1
    function resolveFamilyFrontProfileInfo(widthMm, pcColorRaw, qty = 1, cutOffsetMm = 80) {
        return resolveFourColorStandardProfileInfo('FA-PKO-A1', cutOffsetMm, widthMm, pcColorRaw, qty);
    }

    // Family, Family-Basic, Family-Flex, Family-Kompakt Hood uses FA-PMA-A2
    function resolveFamilyHoodProfileInfo(widthMm, pcColorRaw, qty = 1) {
        return resolveFourColorStandardProfileInfo('FA-PMA-A2', 40, widthMm, pcColorRaw, qty);
    }

    function resolveKompaktHoodProfileInfo(widthMm, pcColorRaw, qty = 1) {
        return resolveFamilyHoodProfileInfo(widthMm, pcColorRaw, qty);
    }

    function resolveKompaktBottomProfileInfo(widthMm, pcColorRaw, qty = 1) {
        return resolveFourColorStandardProfileInfo('FA-PMA-A9', 40, widthMm, pcColorRaw, qty);
    }

    // Family, Family-Basic, Family-Flex, Family-Kompakt Tray uses FA-PMA-A3
    function resolveFamilyTrayProfileInfo(widthMm, pcColorRaw, qty = 1, explicitCutLenMm = null) {
        return resolveFourColorStandardProfileInfo('FA-PMA-A3', 40, widthMm, pcColorRaw, qty, explicitCutLenMm);
    }

    function resolveKompaktTrayProfileInfo(widthMm, pcColorRaw, qty = 1) {
        return resolveFamilyTrayProfileInfo(widthMm, pcColorRaw, qty);
    }

    function resolveLedBarProfileInfo(widthMm, pcColorRaw, qty = 1) {
        const cutLengthMm = Math.max(100, Math.round(Number(widthMm) || 3560) - 28);
        const unitQty = Math.max(1, parseInt(qty, 10) || 1);
        const cleanColor = stripPriceInfo(pcColorRaw || 'White') || 'White';

        // FA-PKO-A17 (LED BAR): 8M (8,000mm) Mill Finish (MF) only — always requires powder coating
        const stockLengthMm = 8000;
        const sku = resolveMatchedInventorySku('FA-PKO-A17-8MF', 'FA-PKO-A17-', stockLengthMm, /mill|mf|unpaint/i);
        const remainMm = Math.max(0, stockLengthMm - cutLengthMm);
        const keepOffcut = remainMm >= 1000; // >= 1.0m (1000mm): KEEP, < 1.0m: SCRAP
        const remainLabel = keepOffcut
            ? `${remainMm}MM (KEEP)`
            : `SCRAP (${remainMm}MM)`;

        return {
            sku,
            stockLengthMm,
            stockLabel: 'Mill Finish 8M (8,000MM)',
            cutLengthMm,
            remainMm,
            keepOffcut,
            remainLabel,
            qtyPerProduct: 1,
            requiredQty: 1 * unitQty,
            pcColor: cleanColor,
            powderCoatRequired: true
        };
    }

    function resolveMillenniumMfProfileInfo(baseCode, cutOffsetMm, widthMm, pcColorRaw, qty = 1) {
        const cutLengthMm = Math.max(100, Math.round(Number(widthMm) || 5453) - cutOffsetMm);
        const unitQty = Math.max(1, parseInt(qty, 10) || 1);
        const cleanColor = stripPriceInfo(pcColorRaw || 'White') || 'White';

        // Millennium profiles: 5.8M (5,800mm) Mill Finish (MF) only — always requires powder coating
        const stockLengthMm = 5800;
        const preferredSku = `${baseCode}-5.8MF`;
        const sku = resolveMatchedInventorySku(preferredSku, `${baseCode}-`, stockLengthMm, /mill|mf|unpaint/i);
        const exceedsStock = cutLengthMm > stockLengthMm;
        const remainMm = Math.max(0, stockLengthMm - cutLengthMm);
        const keepOffcut = !exceedsStock && remainMm >= 1000; // >= 1.0m (1000mm): KEEP, < 1.0m: SCRAP
        const remainLabel = exceedsStock
            ? `OVER 5800MM (+${cutLengthMm - stockLengthMm}MM)`
            : (keepOffcut ? `${remainMm}MM (KEEP)` : `SCRAP (${remainMm}MM)`);

        return {
            sku,
            stockLengthMm,
            stockLabel: 'Mill Finish 5.8M (5,800MM)',
            cutLengthMm,
            remainMm,
            exceedsStock,
            keepOffcut,
            remainLabel,
            qtyPerProduct: 1,
            requiredQty: 1 * unitQty,
            pcColor: cleanColor,
            powderCoatRequired: true
        };
    }

    function resolveMillenniumFrontProfileInfo(widthMm, pcColorRaw, qty = 1) {
        return resolveMillenniumMfProfileInfo('FA-PKO-A10', 75, widthMm, pcColorRaw, qty);
    }

    function resolveMillenniumTrayProfileInfo(widthMm, pcColorRaw, qty = 1) {
        return resolveMillenniumMfProfileInfo('FA-PKO-A11', 35, widthMm, pcColorRaw, qty);
    }

    function resolveMillenniumBottomProfileInfo(widthMm, pcColorRaw, qty = 1) {
        return resolveMillenniumMfProfileInfo('FA-PKO-A12', 35, widthMm, pcColorRaw, qty);
    }

    function resolveMillenniumHoodProfileInfo(widthMm, pcColorRaw, qty = 1) {
        return resolveMillenniumMfProfileInfo('FA-PKO-A13', 35, widthMm, pcColorRaw, qty);
    }

    // ========================================================================
    // LOUVRE FLEX ENGINEERING ENGINE (Single / Double / Triple Module)
    // Exact formulas derived from Official LouvreFlex Work Direction Excel:
    //   - PROJECTION (4~30 blades, 229mm pitch, 176mm moveable range, 63mm cover)
    //   - STOPPER POSITION (Front 162mm base / Back 101mm) & FOLDED DIMENSION
    //   - MOTORTABLE (Blade unit weight 3.18 kg/m -> 100 / 120 / 120x2 / NOT SUPPORTED)
    //   - MAXI LIGHT (Light Box Driver 40W~600W-24V, LED Covers & 50mm-step LED Strips)
    //   - MODULE PROFILES & PART BOX BOM (Single / Double / Triple)
    // ========================================================================
    const LOUVRE_FLEX_BLADE_RANGES = Array.from({ length: 27 }, (_, idx) => {
        const blades = 4 + idx;
        const min = 1050 + idx * 229;
        const max = min + 176;
        return { blades, min, max };
    });

    function resolveLouvreFlexBladeRange(projMm) {
        const p = Math.round(Number(projMm) || 0);
        const exact = LOUVRE_FLEX_BLADE_RANGES.find(r => p >= r.min && p <= r.max) || null;
        if (exact) return { valid: true, ...exact, prev: null, next: null };
        let prev = null;
        let next = null;
        for (const r of LOUVRE_FLEX_BLADE_RANGES) {
            if (r.max < p) prev = r;
            else if (r.min > p && !next) next = r;
        }
        return { valid: false, blades: 'X', min: null, max: null, prev, next };
    }

    function resolveLouvreFlexMotorSize(widthMm, bladeCount) {
        if (bladeCount === 'X' || !Number.isFinite(Number(bladeCount))) {
            return { motorSize: 'CHECK PROJECTION', bladeWeightKg: 0, matchedWidthTier: 2000 };
        }
        const n = Number(bladeCount);
        const w = Number(widthMm) || 2000;
        // MOTORTABLE width columns: 2000, 2500, ..., 14000 (Excel MATCH type 1: largest tier <= width, clamped >= 2000)
        const matchedWidthTier = Math.min(14000, Math.max(2000, Math.floor(w / 500) * 500));
        const bladeWeightKg = Math.ceil((((matchedWidthTier / 1000) * n * 3.18) - 1e-9) * 100) / 100;
        let motorSize = '100';
        if (bladeWeightKg > 800) motorSize = 'NOT SUPPORTED';
        else if (bladeWeightKg > 500) motorSize = '120x2';
        else if (bladeWeightKg > 416) motorSize = '120';
        return { motorSize, bladeWeightKg, matchedWidthTier };
    }

    function resolveLouvreFlexLightDriver(widthMm, projMm) {
        const load = ((Number(widthMm) || 0) * 2 + (Number(projMm) || 0) * 2) / 100;
        let driver = '40W - 24V';
        if (load >= 600) driver = 'X (OVER 600W)';
        else if (load >= 480) driver = '600W - 24V';
        else if (load >= 320) driver = '480W - 24V';
        else if (load >= 240) driver = '320W - 24V';
        else if (load >= 150) driver = '240W - 24V';
        else if (load >= 90) driver = '150W - 24V';
        else if (load >= 40) driver = '90W - 24V';
        return { lightLoad: Number(load.toFixed(1)), driver };
    }

    function fmtLfMm(val) {
        if (val === '' || val === null || val === undefined) return '';
        if (typeof val === 'string') return val;
        const num = Number(val);
        if (!Number.isFinite(num)) return String(val);
        return Number.isInteger(num) ? String(num) : String(Number(num.toFixed(1)));
    }

    function computeLouvreFlexSpec(params = {}) {
        const widthMm = Math.max(500, Math.round(Number(params.widthMm) || 3000));
        const projMm = Math.max(500, Math.round(Number(params.projMm) || 3000));
        const rawModel = String(params.rawModel || 'LouvreFlex').trim();
        const ov = (params.ov && typeof params.ov === 'object') ? params.ov : {};

        // 1. Module Count (SINGLE=1, DOUBLE=2, TRIPLE=3)
        let moduleCount = 1;
        const ovMod = String(ov.lfModule || '').trim().toUpperCase();
        if (ovMod === 'TRIPLE') moduleCount = 3;
        else if (ovMod === 'DOUBLE') moduleCount = 2;
        else if (ovMod === 'SINGLE') moduleCount = 1;
        else if (/triple/i.test(rawModel)) moduleCount = 3;
        else if (/double/i.test(rawModel)) moduleCount = 2;
        else if (/single/i.test(rawModel)) moduleCount = 1;
        else if (widthMm > 6000) moduleCount = 3;
        else if (widthMm > 3500) moduleCount = 2;
        else moduleCount = 1;

        const moduleName = moduleCount === 3 ? 'TRIPLE' : (moduleCount === 2 ? 'DOUBLE' : 'SINGLE');
        const rafterCount = moduleCount + 1;

        // 2. Blades, Stopper Position & Folded Dimension
        const bladeInfo = resolveLouvreFlexBladeRange(projMm);
        const isValidProj = bladeInfo.valid;
        const bladeCount = bladeInfo.blades;
        const backStopper = 101;
        let frontStopper = null;
        let projDiff = 0;
        let stopperPositionStr = 'CHECK PROJECTION';
        let foldedDimension = 'CHECK PROJECTION';
        if (isValidProj) {
            projDiff = projMm - bladeInfo.min;
            frontStopper = projDiff <= 63 ? 162 : ((projDiff - 63) + 162);
            stopperPositionStr = `${frontStopper} / ${backStopper}`;
            foldedDimension = Number((410 + (frontStopper - 162) + (bladeCount - 2) * 50.7).toFixed(1));
        }

        // 3. Motor Size (MOTORTABLE)
        const motorLookup = resolveLouvreFlexMotorSize(widthMm, bladeCount);
        const motorSize = (ov.motorSize !== undefined && String(ov.motorSize).trim() !== '')
            ? String(ov.motorSize).trim()
            : motorLookup.motorSize;
        const isDoubleMotor = /x2$/i.test(motorSize);

        // 4. Front Height, Post Length/Qty, Post Base Type, Angle Bar, Gutter LED & Dimmer
        const defaultFrontH = Number(params.frontHeightMm) > 0 ? Math.round(Number(params.frontHeightMm)) : 2400;
        const frontHeightMm = (ov.lfFrontHeight !== undefined && String(ov.lfFrontHeight).trim() !== '')
            ? Math.max(0, Math.round(Number(ov.lfFrontHeight) || 0))
            : defaultFrontH;
        const postLenReduce = Math.max(0, Math.round(Number(ov.lfPostLenReduce ?? 0) || 0));
        const defaultPostQtyReduce = Math.max(0, Math.round(Number(params.excludedPostQty || 0) || 0));
        const postQtyReduce = (ov.lfPostQtyReduce !== undefined && String(ov.lfPostQtyReduce).trim() !== '')
            ? Math.max(0, Math.round(Number(ov.lfPostQtyReduce) || 0))
            : defaultPostQtyReduce;
        const basePostQty = (moduleCount + 1) * 2; // Single=4, Double=6, Triple=8
        const frontPostQty = Math.max(0, basePostQty - postQtyReduce);
        const frontPostLen = frontHeightMm > 0 ? Math.max(0, frontHeightMm - 9 - 10 - postLenReduce) : 0;

        const postBaseType = String(ov.lfPostBaseType || 'PLATE').trim().toUpperCase() === 'BASE BRACKET' ? 'BASE BRACKET' : 'PLATE';
        const angleBar100x150 = String(ov.lfAngleBar100x150 || 'NO').trim().toUpperCase() === 'YES' ? 'YES' : 'NO';
        const hasAngleBar100x150 = angleBar100x150 === 'YES';

        const gutterLighting = ov.lfGutterLighting !== undefined
            ? String(ov.lfGutterLighting).trim().toUpperCase()
            : (params.hasGutterLed ? 'GUTTER LED ONLY' : 'NO');
        const hasGutterLed = /^GUT/i.test(gutterLighting);
        const dimmerVal = ov.lfDimmer !== undefined
            ? String(ov.lfDimmer).trim().toUpperCase()
            : (params.hasDimmer ? 'YES' : 'NO');

        // 5. Module Width & Bay Split (EVEN vs UNEVEN)
        const moduleTotalWidth = Math.max(100, widthMm - 161);
        const w1Override = Math.max(0, Number(ov.lfW1 || 0) || 0);
        const w2Override = Math.max(0, Number(ov.lfW2 || 0) || 0);
        const w3Override = Math.max(0, Number(ov.lfW3 || 0) || 0);

        let distributionMode = 'EVEN';
        let w1 = moduleTotalWidth;
        let w2 = 0;
        let w3 = 0;
        let unevenAlert = '';

        if (moduleCount === 2) {
            const evenW = ((widthMm - 100 - 161) / 2) + 50; // (W - 161) / 2
            const isUneven = w1Override > 0 || w2Override > 0;
            distributionMode = isUneven ? 'UNEVEN' : 'EVEN';
            w1 = isUneven ? w1Override : evenW;
            w2 = isUneven ? w2Override : evenW;
            if (isUneven) {
                unevenAlert = Math.abs((w1 + w2) - moduleTotalWidth) > 0.5
                    ? 'CHECK THE MODULE DISTANCE'
                    : 'CHECK THE CUTTING LENGTH';
            }
        } else if (moduleCount === 3) {
            const evenW1 = Math.floor(((widthMm - 161 - 100) / 3) + 50);
            const evenW2 = Math.floor((widthMm - 100 - 161) / 3);
            const evenW3 = evenW1;
            const isUneven = w1Override > 0 || w2Override > 0 || w3Override > 0;
            distributionMode = isUneven ? 'UNEVEN' : 'EVEN';
            w1 = isUneven ? w1Override : evenW1;
            w2 = isUneven ? w2Override : evenW2;
            w3 = isUneven ? w3Override : evenW3;
            if (isUneven) {
                unevenAlert = Math.abs((w1 + w2 + w3) - moduleTotalWidth) > 0.5
                    ? 'CHECK THE MODULE DISTANCE'
                    : 'CHECK THE CUTTING LENGTH';
            }
        }

        // 6. Lighting & Bracket Calculations
        const lightDriverInfo = resolveLouvreFlexLightDriver(widthMm, projMm);
        const lightBoxDriver = hasGutterLed ? lightDriverInfo.driver : 'No light';
        const gutterLedCoverW = hasGutterLed ? Math.max(0, widthMm - 363) : 'No light';
        const gutterLedCoverP = hasGutterLed ? Math.max(0, projMm - 363) : 'No light';
        const gutterLedCoverQty = hasGutterLed ? 2 : 0;
        const ledStripW = hasGutterLed ? Math.ceil(Math.max(0, widthMm - 363) / 50) * 50 : '';
        const ledStripP = hasGutterLed ? Math.ceil(Math.max(0, projMm - 363) / 50) * 50 : '';

        const t51 = (projMm <= 3000 ? 2 : (Math.floor(projMm / 3000) + 1)) * 2;
        const u51 = moduleCount * 4;
        const gutterCoverBracketQty = t51 + u51;
        const rafterHoldBracketQty = t51;

        const conveyorRafterLen = Math.max(0, projMm - 305);
        const angleBar150WLen = Math.max(0, widthMm - 415);
        const angleBar150PLen = Math.max(0, projMm - 415);
        const angleBar150Qty = hasAngleBar100x150 ? 'CHECK TO MANAGER' : 0;

        const pcYesNo = String(params.pcApplied || 'YES').toUpperCase() === 'YES' ? 'YES' : 'NO';
        const nVal = isValidProj ? bladeCount : 0;
        const midSliderQty = isValidProj ? Math.max(0, (bladeCount - 2) * rafterCount) : 0;
        const boltNutQty = isValidProj ? ((bladeCount + 1) * rafterCount * 2) : 0;

        // 7. Build Exact Profile Cutting Rows (Left & Right) + Part Box Rows (Left & Right)
        let profileLeft = [];
        let profileRight = [];
        let partLeft = [];
        let partRight = [];
        let pcItems = [];

        if (moduleCount === 1) {
            const modGapSingle = Math.floor(widthMm - 261 - 100);
            const motorSupLen = Math.floor(widthMm - 261 - 100 - 16);
            const bladePanelLen = Math.floor(widthMm - 261 - 33);
            const angleBarLen = motorSupLen + 14;
            const transBar1Len = Math.max(0, Math.floor((modGapSingle - 950 - 50) / 2));

            profileLeft = [
                { name: 'LED GUTTER(W)', sub: '45 DEGREE CUT BOTH SIDES', len: widthMm, qty: 2, coating: pcYesNo },
                { name: 'LED GUTTER(P)', sub: '45 DEGREE CUT BOTH SIDES', len: projMm, qty: 2, coating: pcYesNo },
                { name: 'CONVEYOR RAFTER FOR LOUVRE', sub: '100 x 155', len: conveyorRafterLen, qty: rafterCount, coating: pcYesNo },
                { name: 'FRONT POST FOR LOUVRE', sub: '100 x 130', len: frontPostLen, qty: frontPostQty, coating: pcYesNo },
                { name: 'MOTOR SUPPORT BAR FOR ARISTO', sub: '40 x 155', len: motorSupLen, qty: 2, coating: pcYesNo },
                { name: 'LOUVRE BLADE PANEL', sub: '', len: bladePanelLen, qty: isValidProj ? bladeCount : 'CHECK', coating: pcYesNo },
                { name: 'ANGLE BAR', sub: '25 X 75 X 1.5T', len: angleBarLen, qty: 1, coating: pcYesNo },
                { name: 'CORNER COVER - 40X40 OR 50x50 - 1.6T', sub: '※ CUTTING - 350mm, AFTER P/C CUT AGAIN', len: 308, qty: 4, coating: pcYesNo },
                { name: 'TRANSMISSION BAR 1', sub: '', len: transBar1Len, qty: 2, coating: pcYesNo },
                { name: 'GUTTER COVER PROFILE(W)', sub: '', len: widthMm, qty: 2, coating: pcYesNo },
                { name: 'GUTTER COVER PROFILE(P)', sub: '', len: projMm, qty: 2, coating: pcYesNo }
            ];
            profileRight = [
                { name: 'GUIDE FRONT CAP KIT OZTECH', sub: '', len: '', qty: rafterCount, coating: pcYesNo },
                { name: 'GUIDE BACK CAP KIT OZTECH', sub: '', len: '', qty: rafterCount, coating: pcYesNo },
                { name: 'POST BASE FOR LOUVRE', sub: postBaseType, len: '', qty: frontPostQty, coating: pcYesNo },
                { name: 'POST-GUTTER PLATE LEFT, RIGHT PAIR', sub: '', len: '', qty: '2 PAIRS', coating: pcYesNo },
                { name: 'RAFTER L BRACKET FOR MOTOR SIDE PAIR', sub: '', len: '', qty: moduleCount, coating: pcYesNo },
                { name: 'CORNER L BRACKET', sub: '', len: '', qty: 8, coating: pcYesNo },
                { name: 'GUTTER COVER BRACKET', sub: '2 HOLES', len: '', qty: gutterCoverBracketQty, coating: pcYesNo },
                { name: 'RAFTER HOLD BRACKET', sub: '', len: '', qty: rafterHoldBracketQty, coating: pcYesNo },
                { name: 'GUTTER LED COVER(W)', sub: '', len: gutterLedCoverW, qty: gutterLedCoverQty, coating: '' },
                { name: 'GUTTER LED COVER(P)', sub: '', len: gutterLedCoverP, qty: gutterLedCoverQty, coating: '' },
                { name: 'LIGHT BOX DRIVER', sub: hasGutterLed ? `Load: ${lightDriverInfo.lightLoad}W` : '', len: '', qty: lightBoxDriver, coating: '' },
                { name: 'MOTOR BOX + MOTOR BOX BRACKET PAIR', sub: '', len: '', qty: motorSize, coating: '' }
            ];
            partLeft = [
                { name: 'SQUARE PIN SMALL (165)', len: '', qty: 2, box: 'PART BOX' },
                { name: 'SQUARE PIN LONG (245)', len: '', qty: 0, box: 'PART BOX' },
                { name: 'RAFTER CAP GEAR KIT INC. TENSION BRACKET', len: '', qty: rafterCount, box: '' },
                { name: 'SLIDER LOCKING KIT (BENDED)', len: '', qty: rafterCount * 2, box: '' },
                { name: 'BELT FIXING KIT', len: '', qty: rafterCount, box: '' },
                { name: 'LIGHT CONNECTOR (50mm)', len: '', qty: hasGutterLed ? 4 : 0, box: '' },
                { name: 'LED STRIP(W)', len: ledStripW ? `${ledStripW}MM` : '-', qty: hasGutterLed ? 2 : '', box: '' },
                { name: 'LED STRIP(P)', len: ledStripP ? `${ledStripP}MM` : '-', qty: hasGutterLed ? 2 : '', box: '' },
                { name: 'MOTOR SUPPORT BAR BRACKET FOR FRONT (7T)', len: '', qty: 2, box: pcYesNo },
                { name: 'MOTOR SUPPORT BAR BRACKET FOR BACK (7T)', len: '', qty: 2, box: pcYesNo },
                { name: '150 X 100 X 10T L ANGLE BAR (WIDTH)', len: angleBar150WLen, qty: angleBar150Qty, box: '' },
                { name: '150 X 100 X 10T L ANGLE BAR (PROJECTION)', len: angleBar150PLen, qty: angleBar150Qty, box: '' }
            ];
            partRight = [
                { name: 'PULLER SLIDER + FIXED PLATE', len: '', qty: rafterCount, box: '' },
                { name: 'MIDDLE SLIDER', len: '', qty: midSliderQty, box: '' },
                { name: 'FRONT TENSION BRACKET', len: '', qty: rafterCount, box: 'PART BOX' },
                { name: 'MIDDLE TENSION BRACKET', len: '', qty: midSliderQty, box: 'PART BOX' },
                { name: 'END TENSION BRACKET', len: '', qty: rafterCount, box: 'PART BOX' },
                { name: 'BLADE PANEL END COVER PAIR (LEFT & RIGHT)', len: '', qty: nVal, box: 'PART BOX' },
                { name: 'END COVER PAIR (LEFT & RIGHT)', len: '', qty: nVal * moduleCount, box: '' },
                { name: 'BOLT AND NUT SET', len: '', qty: boltNutQty, box: 'PART BOX' },
                { name: 'SMART PANEL RUBBER SEAL', len: bladePanelLen, qty: nVal, box: '' }
            ];
        } else if (moduleCount === 2) {
            const motorSupR = Number((w1 - 16 - 150).toFixed(1));
            const motorSupL = Number((w2 - 150 - 16).toFixed(1));
            const angleBarR = Number((motorSupR + 14).toFixed(1));
            const angleBarL = Number((motorSupL + 14).toFixed(1));
            const bladeLeft = Number((w1 + 68 - 50 - 100).toFixed(1));
            const bladeRight = Number((w2 + 68 - 50 - 100).toFixed(1));
            const tb1Raw = ((w1 - 950 - 150) / 2) - 10;
            const transBar1Len = Math.max(0, Math.floor(tb1Raw));
            const transBar2Len = isDoubleMotor
                ? Math.max(0, Math.floor(tb1Raw))
                : Math.max(0, Math.floor(w2 - 50 - 150));
            const transBar2Qty = isDoubleMotor ? 2 : 1;

            profileLeft = [
                { name: 'LED GUTTER(W)', sub: '45 DEGREE CUT BOTH SIDES', len: widthMm, qty: 2, coating: pcYesNo },
                { name: 'LED GUTTER(P)', sub: '45 DEGREE CUT BOTH SIDES', len: projMm, qty: 2, coating: pcYesNo },
                { name: 'CONVEYOR RAFTER FOR LOUVRE', sub: '100 x 155', len: conveyorRafterLen, qty: rafterCount, coating: pcYesNo },
                { name: 'FRONT POST FOR LOUVRE', sub: '100 x 130', len: frontPostLen, qty: frontPostQty, coating: pcYesNo },
                { name: 'MOTOR SUPPORT BAR FOR ARISTO - RIGHT', sub: '40 x 155', len: motorSupR, qty: 2, coating: pcYesNo },
                { name: 'MOTOR SUPPORT BAR FOR ARISTO - LEFT', sub: '40 x 155', len: motorSupL, qty: 2, coating: pcYesNo },
                { name: 'CORNER COVER - 40X40 OR 50x50 - 1.6T', sub: '※ CUTTING - 350mm, AFTER P/C CUT AGAIN', len: 308, qty: 4, coating: pcYesNo },
                { name: 'ANGLE BAR - RIGHT', sub: '25 X 75 X 1.5T', len: angleBarR, qty: 1, coating: pcYesNo },
                { name: 'ANGLE BAR - LEFT', sub: '25 X 75 X 1.5T', len: angleBarL, qty: 1, coating: pcYesNo },
                { name: 'TRANSMISSION BAR - 1', sub: '', len: transBar1Len, qty: 2, coating: pcYesNo },
                { name: 'TRANSMISSION BAR - 2', sub: isDoubleMotor ? 'Double Motor (x2)' : '', len: transBar2Len, qty: transBar2Qty, coating: pcYesNo },
                { name: 'GUTTER COVER PROFILE(W)', sub: '', len: widthMm, qty: 2, coating: pcYesNo },
                { name: 'GUTTER COVER PROFILE(P)', sub: '', len: projMm, qty: 2, coating: pcYesNo }
            ];
            profileRight = [
                { name: 'GUIDE FRONT CAP KIT OZTECH', sub: '', len: '', qty: rafterCount, coating: pcYesNo },
                { name: 'GUIDE BACK CAP KIT OZTECH', sub: '', len: '', qty: rafterCount, coating: pcYesNo },
                { name: 'POST BASE FOR LOUVRE', sub: postBaseType, len: '', qty: frontPostQty, coating: pcYesNo },
                { name: 'POST-GUTTER PLATE LEFT, RIGHT PAIR', sub: '', len: '', qty: '2 PAIRS', coating: pcYesNo },
                { name: 'RAFTER L BRACKET FOR MOTOR SIDE PAIR', sub: '', len: '', qty: moduleCount, coating: pcYesNo },
                { name: 'CORNER L BRACKET', sub: '', len: '', qty: 8, coating: pcYesNo },
                { name: 'GUTTER COVER BRACKET', sub: '2 HOLES', len: '', qty: gutterCoverBracketQty, coating: pcYesNo },
                { name: 'RAFTER HOLD BRACKET', sub: '', len: '', qty: rafterHoldBracketQty, coating: pcYesNo },
                { name: 'GUTTER LED COVER(W)', sub: '', len: gutterLedCoverW, qty: gutterLedCoverQty, coating: '' },
                { name: 'GUTTER LED COVER(P)', sub: '', len: gutterLedCoverP, qty: gutterLedCoverQty, coating: '' },
                { name: 'LIGHT BOX DRIVER', sub: hasGutterLed ? `Load: ${lightDriverInfo.lightLoad}W` : '', len: '', qty: lightBoxDriver, coating: '' },
                { name: 'LOUVRE BLADE PANEL - LEFT', sub: '', len: bladeLeft, qty: isValidProj ? bladeCount : 'CHECK', coating: pcYesNo },
                { name: 'LOUVRE BLADE PANEL - RIGHT', sub: '', len: bladeRight, qty: isValidProj ? bladeCount : 'CHECK', coating: pcYesNo }
            ];
            partLeft = [
                { name: 'SQUARE PIN SMALL (165)', len: '', qty: 2, box: 'PART BOX' },
                { name: 'SQUARE PIN LONG (245)', len: '', qty: 1, box: 'PART BOX' },
                { name: 'RAFTER CAP GEAR KIT INC. TENSION BRACKET', len: '', qty: rafterCount, box: '' },
                { name: 'SLIDER LOCKING KIT (BENDED)', len: '', qty: rafterCount * 2, box: '' },
                { name: 'BELT FIXING KIT', len: '', qty: rafterCount, box: '' },
                { name: 'LIGHT CONNECTOR (50mm)', len: '', qty: hasGutterLed ? 4 : 0, box: '' },
                { name: 'LED STRIP(W)', len: ledStripW ? `${ledStripW}MM` : '-', qty: hasGutterLed ? 2 : '', box: '' },
                { name: 'LED STRIP(P)', len: ledStripP ? `${ledStripP}MM` : '-', qty: hasGutterLed ? 2 : '', box: '' },
                { name: 'MOTOR SUPPORT BAR BRACKET FOR FRONT (7T)', len: '', qty: 4, box: pcYesNo },
                { name: 'MOTOR SUPPORT BAR BRACKET FOR BACK (7T)', len: '', qty: 4, box: pcYesNo },
                { name: 'FRONT MOTOR SUP BAR BRACKET', len: '', qty: '', box: pcYesNo },
                { name: 'MOTOR BOX + MOTOR BOX BRACKET PAIR', len: '', qty: motorSize, box: '' }
            ];
            partRight = [
                { name: 'PULLER SLIDER + FIXED PLATE', len: '', qty: rafterCount, box: '' },
                { name: 'MIDDLE SLIDER', len: '', qty: midSliderQty, box: '' },
                { name: 'FRONT TENSION BRACKET', len: '', qty: rafterCount, box: 'PART BOX' },
                { name: 'MIDDLE TENSION BRACKET', len: '', qty: midSliderQty, box: 'PART BOX' },
                { name: 'END TENSION BRACKET', len: '', qty: rafterCount, box: 'PART BOX' },
                { name: 'BLADE PANEL END COVER PAIR (LEFT & RIGHT)', len: '', qty: nVal, box: 'PART BOX' },
                { name: 'END COVER PAIR (LEFT & RIGHT)', len: '', qty: nVal * moduleCount, box: '' },
                { name: 'BOLT AND NUT SET', len: '', qty: boltNutQty, box: 'PART BOX' },
                { name: 'SMART PANEL RUBBER SEAL', len: motorSupL, qty: nVal * 2, box: '' },
                { name: '150 X 100 X 10T L ANGLE BAR (WIDTH)', len: angleBar150WLen, qty: angleBar150Qty, box: '' },
                { name: '150 X 100 X 10T L ANGLE BAR (PROJECTION)', len: angleBar150PLen, qty: angleBar150Qty, box: '' }
            ];
        } else {
            // TRIPLE MODULE (M = 3)
            const motorSupL = Number((w1 - 16 - 50 - 100).toFixed(1));
            const motorSupC = Number((w2 - 16 - 100).toFixed(1));
            const motorSupR = Number((w3 - 16 - 50 - 100).toFixed(1));
            const bladeL = Number((w1 + 68 - 50 - 100).toFixed(1));
            const bladeC = Number((w2 + 68 - 100).toFixed(1));
            const bladeR = Number((w3 + 68 - 50 - 100).toFixed(1));
            const angleBarL = Number((motorSupL + 14).toFixed(1));
            const angleBarC = Number((motorSupC + 14).toFixed(1));
            const angleBarR = Number((motorSupR + 14).toFixed(1));

            // Transmission bars switch between x1 (single motor in center) and x2 (double motor in outer bays)
            const tb1Len = isDoubleMotor ? Math.max(0, Math.floor((w1 - 1100) / 2)) : Math.max(0, Math.floor(w1 - 50 - 150));
            const tb1Qty = isDoubleMotor ? 2 : 1;
            const tb2Len = isDoubleMotor ? Math.max(0, Math.floor(w2 - 50 - 100)) : Math.max(0, Math.floor((w2 - 1050) / 2));
            const tb2Qty = isDoubleMotor ? 1 : 2;
            const tb3Len = isDoubleMotor ? Math.max(0, Math.floor((w3 - 1100) / 2)) : Math.max(0, Math.floor(w3 - 50 - 150));
            const tb3Qty = isDoubleMotor ? 2 : 1;

            profileLeft = [
                { name: 'LED GUTTER(W)', sub: '45 DEGREE CUT BOTH SIDES', len: widthMm, qty: 2, coating: pcYesNo },
                { name: 'LED GUTTER(P)', sub: '45 DEGREE CUT BOTH SIDES', len: projMm, qty: 2, coating: pcYesNo },
                { name: 'CONVEYOR RAFTER FOR LOUVRE', sub: '100 x 155', len: conveyorRafterLen, qty: rafterCount, coating: pcYesNo },
                { name: 'FRONT POST FOR LOUVRE', sub: '100 x 130', len: frontPostLen, qty: frontPostQty, coating: pcYesNo },
                { name: 'MOTOR SUPPORT BAR FOR ARISTO - LEFT', sub: '40 x 155', len: motorSupL, qty: 2, coating: pcYesNo },
                { name: 'MOTOR SUPPORT BAR FOR ARISTO - CENTER', sub: '40 x 155', len: motorSupC, qty: 2, coating: pcYesNo },
                { name: 'MOTOR SUPPORT BAR FOR ARISTO - RIGHT', sub: '40 x 155', len: motorSupR, qty: 2, coating: pcYesNo },
                { name: 'CORNER COVER - 40X40 OR 50x50 - 1.6T', sub: '※ CUTTING - 350mm, AFTER P/C CUT AGAIN', len: 308, qty: 4, coating: pcYesNo },
                { name: 'TRANSMISSION BAR - 1', sub: isDoubleMotor ? 'Double Motor (x2)' : '', len: tb1Len, qty: tb1Qty, coating: pcYesNo },
                { name: 'TRANSMISSION BAR - 2', sub: isDoubleMotor ? 'Double Motor (x2)' : '', len: tb2Len, qty: tb2Qty, coating: pcYesNo },
                { name: 'TRANSMISSION BAR - 3', sub: isDoubleMotor ? 'Double Motor (x2)' : '', len: tb3Len, qty: tb3Qty, coating: pcYesNo },
                { name: 'GUTTER COVER PROFILE(W)', sub: '', len: widthMm, qty: 2, coating: pcYesNo },
                { name: 'GUTTER COVER PROFILE(P)', sub: '', len: projMm, qty: 2, coating: pcYesNo }
            ];
            profileRight = [
                { name: 'GUIDE FRONT, BACK CAP KIT OZTECH', sub: '', len: '', qty: rafterCount, coating: pcYesNo },
                { name: 'POST BASE FOR LOUVRE', sub: postBaseType, len: '', qty: frontPostQty, coating: pcYesNo },
                { name: 'POST-GUTTER PLATE LEFT, RIGHT PAIR', sub: '', len: '', qty: '2 PAIRS', coating: pcYesNo },
                { name: 'RAFTER L BRACKET FOR MOTOR SIDE PAIR', sub: '', len: '', qty: moduleCount, coating: pcYesNo },
                { name: 'LOUVRE BLADE PANEL - LEFT', sub: '40 x 155', len: bladeL, qty: isValidProj ? bladeCount : 'CHECK', coating: pcYesNo },
                { name: 'LOUVRE BLADE PANEL - CENTER', sub: '40 x 155', len: bladeC, qty: isValidProj ? bladeCount : 'CHECK', coating: pcYesNo },
                { name: 'LOUVRE BLADE PANEL - RIGHT', sub: '40 x 155', len: bladeR, qty: isValidProj ? bladeCount : 'CHECK', coating: pcYesNo },
                { name: 'ANGLE BAR - LEFT', sub: '25 X 75 X 1.5T', len: angleBarL, qty: 1, coating: pcYesNo },
                { name: 'ANGLE BAR - CENTER', sub: '25 X 75 X 1.5T', len: angleBarC, qty: 1, coating: pcYesNo },
                { name: 'ANGLE BAR - RIGHT', sub: '25 X 75 X 1.5T', len: angleBarR, qty: 1, coating: pcYesNo },
                { name: 'GUTTER LED COVER(W)', sub: '', len: gutterLedCoverW, qty: gutterLedCoverQty, coating: '' },
                { name: 'GUTTER LED COVER(P)', sub: '', len: gutterLedCoverP, qty: gutterLedCoverQty, coating: '' },
                { name: 'LIGHT BOX DRIVER', sub: hasGutterLed ? `Load: ${lightDriverInfo.lightLoad}W` : '', len: '', qty: lightBoxDriver, coating: '' }
            ];
            partLeft = [
                { name: 'SQUARE PIN SMALL (165)', len: '', qty: 2, box: 'PART BOX' },
                { name: 'SQUARE PIN LONG (245)', len: '', qty: 2, box: 'PART BOX' },
                { name: 'RAFTER CAP GEAR KIT INC. TENSION BRACKET', len: '', qty: rafterCount, box: '' },
                { name: 'SLIDER LOCKING KIT (BENDED)', len: '', qty: rafterCount * 2, box: '' },
                { name: 'BELT FIXING KIT', len: '', qty: rafterCount, box: '' },
                { name: 'LIGHT CONNECTOR (50mm)', len: '', qty: hasGutterLed ? 4 : 0, box: '' },
                { name: 'LED STRIP(W)', len: ledStripW ? `${ledStripW}MM` : '-', qty: hasGutterLed ? 2 : '', box: '' },
                { name: 'LED STRIP(P)', len: ledStripP ? `${ledStripP}MM` : '-', qty: hasGutterLed ? 2 : '', box: '' },
                { name: 'MOTOR SUPPORT BAR BRACKET FOR FRONT (7T)', len: '', qty: 6, box: pcYesNo },
                { name: 'MOTOR SUPPORT BAR BRACKET FOR BACK (7T)', len: '', qty: 6, box: pcYesNo },
                { name: 'FRONT MOTOR SUP BAR BRACKET', len: '', qty: '', box: pcYesNo },
                { name: 'MOTOR BOX + MOTOR BOX BRACKET PAIR', len: '', qty: motorSize, box: '' },
                { name: '150 X 100 X 10T L ANGLE BAR (WIDTH)', len: angleBar150WLen, qty: angleBar150Qty, box: '' }
            ];
            partRight = [
                { name: 'PULLER SLIDER + FIXED PLATE', len: '', qty: rafterCount, box: '' },
                { name: 'MIDDLE SLIDER', len: '', qty: midSliderQty, box: '' },
                { name: 'FRONT TENSION BRACKET', len: '', qty: rafterCount, box: 'PART BOX' },
                { name: 'MIDDLE TENSION BRACKET', len: '', qty: midSliderQty, box: 'PART BOX' },
                { name: 'END TENSION BRACKET', len: '', qty: rafterCount, box: 'PART BOX' },
                { name: 'BLADE PANEL END COVER PAIR (LEFT & RIGHT)', len: '', qty: nVal, box: 'PART BOX' },
                { name: 'END COVER PAIR (LEFT & RIGHT)', len: '', qty: nVal * moduleCount, box: '' },
                { name: 'BOLT AND NUT SET', len: '', qty: boltNutQty, box: 'PART BOX' },
                { name: 'SMART PANEL RUBBER SEAL', len: motorSupC, qty: nVal * 3, box: '' },
                { name: 'CORNER L BRACKET', len: '', qty: 8, box: pcYesNo },
                { name: 'GUTTER COVER BRACKET (2 HOLES)', len: '', qty: gutterCoverBracketQty, box: pcYesNo },
                { name: 'RAFTER HOLD BRACKET', len: '', qty: rafterHoldBracketQty, box: pcYesNo },
                { name: '150 X 100 X 10T L ANGLE BAR (PROJECTION)', len: angleBar150PLen, qty: angleBar150Qty, box: '' }
            ];
        }

        // Apply live Settings #8 Work Direction Mappings (LOUVRE)
        const lfPcColor = stripPriceInfo(params.pcColor || ov.pcColor || params.rawFrameColor || 'White');
        applyWdMappingRulesToList(profileLeft, 'LOUVRE', 'PROFILE', { pcColor: lfPcColor });
        applyWdMappingRulesToList(profileRight, 'LOUVRE', 'PROFILE', { pcColor: lfPcColor });
        applyWdMappingRulesToList(partLeft, 'LOUVRE', 'PART', { pcColor: lfPcColor });
        applyWdMappingRulesToList(partRight, 'LOUVRE', 'PART', { pcColor: lfPcColor });

        // Collect all Powder Coating Order items (profiles + coated brackets)
        [...profileLeft, ...profileRight].forEach(it => {
            if (it.coating === 'YES' && it.qty && it.qty !== 0) {
                pcItems.push({ item: it.name, len: it.len ? `${fmtLfMm(it.len)}MM` : '', qty: String(it.qty) });
            }
        });
        [...partLeft, ...partRight].forEach(it => {
            if (it.box === 'YES' && it.qty && it.qty !== 0) {
                pcItems.push({ item: it.name, len: it.len ? `${fmtLfMm(it.len)}MM` : '', qty: String(it.qty) });
            }
        });

        return {
            version: 'VER.03042025',
            moduleCount,
            moduleName,
            rafterCount,
            widthMm,
            projMm,
            frontHeightMm,
            postLenReduce,
            postQtyReduce,
            basePostQty,
            frontPostQty,
            frontPostLen,
            postBaseType,
            angleBar100x150,
            hasAngleBar100x150,
            gutterLighting,
            hasGutterLed,
            dimmerVal,
            isValidProj,
            bladeCount,
            bladeInfo,
            frontStopper,
            backStopper,
            stopperPositionStr,
            foldedDimension,
            motorSize,
            autoMotorSize: motorLookup.motorSize,
            bladeWeightKg: motorLookup.bladeWeightKg,
            isDoubleMotor,
            moduleTotalWidth,
            distributionMode,
            w1,
            w2,
            w3,
            w1Override,
            w2Override,
            w3Override,
            unevenAlert,
            lightLoad: lightDriverInfo.lightLoad,
            lightBoxDriver,
            gutterLedCoverW,
            gutterLedCoverP,
            ledStripW,
            ledStripP,
            gutterCoverBracketQty,
            rafterHoldBracketQty,
            conveyorRafterLen,
            profileLeft,
            profileRight,
            partLeft,
            partRight,
            pcItems
        };
    }

    // ========================================================================
    // GRAND LOUVRE ENGINEERING ENGINE (Single Module — Actuator Louvre)
    // Exact formulas derived from Official Grand Louvre Work Direction Excel:
    //   - PROJECTION (4~35 blades, 193mm pitch, 90mm max moveable, 40mm cover)
    //   - Front Bracket Gap & Back Bracket Gap (J17 - 13, (P-26) - Back - (N-1)*193 - 92)
    //   - MOTORTABLE (Blade unit weight 3.51 kg/m × 0.65 -> 750/1000/1500/2000/2500/3000N)
    //   - POST QTY (4EA <= 5500mm, 6EA > 5500mm) & POST LEN (BASE PLATE: H-20 | POST BASE: H-79)
    //   - ANGLE BAR 50x25x3T & 50x20x3T (split at 5920mm when >= 31 blades)
    //   - PROFILES, PARTS & POWDER COATING ORDER
    // ========================================================================
    const LOUVRE_GRAND_BLADE_RANGES = Array.from({ length: 32 }, (_, idx) => {
        const blades = 4 + idx;
        const min = 875 + idx * 193;
        const max = min + 90;
        return { blades, min, max };
    });

    function resolveGrandLouvreBladeRange(projMm) {
        const p = Math.round(Number(projMm) || 0);
        const exact = LOUVRE_GRAND_BLADE_RANGES.find(r => p >= r.min && p <= r.max) || null;
        if (exact) return { valid: true, ...exact, prev: null, next: null };
        let prev = null;
        let next = null;
        for (const r of LOUVRE_GRAND_BLADE_RANGES) {
            if (r.max < p) prev = r;
            else if (r.min > p && !next) next = r;
        }
        return { valid: false, blades: 'X', min: null, max: null, prev, next };
    }

    function resolveGrandLouvreMotorSize(widthMm, bladeCount) {
        if (bladeCount === 'X' || !Number.isFinite(Number(bladeCount))) {
            return { motorSize: 'CHECK PROJECTION', bladeWeightKg: 0, effectiveForceKg: 0, matchedWidthTier: 2000 };
        }
        const n = Number(bladeCount);
        const w = Number(widthMm) || 2000;
        // MOTORTABLE width columns: 2000, 2500, 3000, 3500, 4000 (round up to safe 500mm tier)
        const matchedWidthTier = Math.min(4000, Math.max(2000, Math.ceil(w / 500) * 500));
        const bladeWeightKg = Math.ceil((((matchedWidthTier / 1000) * n * 3.51) - 1e-9) * 100) / 100;
        const effectiveForceKg = Number((bladeWeightKg * 0.65).toFixed(3));
        // Grand Louvre always uses standard 2500N actuator motor
        const motorSize = '2500';
        return { motorSize, bladeWeightKg, effectiveForceKg, matchedWidthTier };
    }

    function computeGrandLouvreSpec(params = {}) {
        const widthMm = Math.max(500, Math.round(Number(params.widthMm) || 3000));
        const projMm = Math.max(500, Math.round(Number(params.projMm) || 4000));
        const ov = (params.ov && typeof params.ov === 'object') ? params.ov : {};

        // 1. Blades & Front/Back Bracket Gaps (PROJECTION sheet)
        const bladeInfo = resolveGrandLouvreBladeRange(projMm);
        const isValidProj = bladeInfo.valid;
        const bladeCount = bladeInfo.blades;
        let projDiff = 0;
        let lastBladeBracketPos = null;
        let backBracketGap = null;
        let frontBracketGap = null;
        if (isValidProj) {
            projDiff = projMm - bladeInfo.min;
            lastBladeBracketPos = projDiff >= 40 ? (90 + projDiff - 40) : 90;
            backBracketGap = lastBladeBracketPos - 13;
            frontBracketGap = (projMm - 26) - backBracketGap - ((bladeCount - 1) * 193) - 92;
        }

        // 2. Actuator Motor Size (MOTORTABLE)
        const motorLookup = resolveGrandLouvreMotorSize(widthMm, bladeCount);
        const motorSize = (ov.motorSize !== undefined && String(ov.motorSize).trim() !== '')
            ? String(ov.motorSize).trim()
            : motorLookup.motorSize;
        const motorTypeVal = (ov.glMotorType !== undefined && String(ov.glMotorType).trim() !== '')
            ? String(ov.glMotorType).trim().toUpperCase()
            : 'OTHER';
        const motorBrandVal = (ov.glMotorBrand !== undefined && String(ov.glMotorBrand).trim() !== '')
            ? String(ov.glMotorBrand).trim().toUpperCase()
            : 'ANT38';

        // 3. Front Height, Post Base Type, Post Length & Qty (4 posts <= 5500mm, 6 posts > 5500mm)
        const defaultFrontH = Number(params.frontHeightMm) > 0 ? Math.round(Number(params.frontHeightMm)) : 2400;
        const frontHeightMm = (ov.glFrontHeight !== undefined && String(ov.glFrontHeight).trim() !== '')
            ? Math.max(0, Math.round(Number(ov.glFrontHeight) || 0))
            : defaultFrontH;
        const postLenReduce = Math.max(0, Math.round(Number(ov.glPostLenReduce ?? 0) || 0));
        const defaultPostQtyReduce = Math.max(0, Math.round(Number(params.excludedPostQty || 0) || 0));
        const postQtyReduce = (ov.glPostQtyReduce !== undefined && String(ov.glPostQtyReduce).trim() !== '')
            ? Math.max(0, Math.round(Number(ov.glPostQtyReduce) || 0))
            : defaultPostQtyReduce;
        const basePostQty = projMm > 5500 ? 6 : 4;
        const frontPostQty = Math.max(0, basePostQty - postQtyReduce);
        const postBaseType = String(ov.glPostBaseType || 'BASE PLATE').trim().toUpperCase() === 'POST BASE'
            ? 'POST BASE'
            : 'BASE PLATE';
        const frontPostLen = frontHeightMm > 0
            ? Math.max(0, postBaseType === 'BASE PLATE'
                ? (frontHeightMm - 20 - postLenReduce)
                : (frontHeightMm - 9 - 70 - postLenReduce))
            : 0;
        const cornerPlateQty = Math.min(4, frontPostQty);
        const middlePlateQty = Math.max(0, frontPostQty - 4);

        // 4. Gutter LED & Dimmer
        const gutterLighting = ov.glGutterLighting !== undefined
            ? String(ov.glGutterLighting).trim().toUpperCase()
            : (params.hasGutterLed ? 'GUTTER LED' : 'NO');
        const hasGutterLed = /^GUT/i.test(gutterLighting);
        const dimmerVal = ov.glDimmer !== undefined
            ? String(ov.glDimmer).trim().toUpperCase()
            : (params.hasDimmer ? 'YES' : 'NO');

        // 5. Blade Panel, Angle Bars (split at 5920mm when >= 31 blades), LED & Screws
        const bladePanelLen = Math.max(0, widthMm - 152);
        const nVal = isValidProj ? bladeCount : 0;
        const isSplitAngleBar = isValidProj && bladeCount >= 31;
        let angleBarRawLen = isValidProj ? (((bladeCount - 1) * 193) + 70) : 0;
        let angleBarLenDisp = isValidProj
            ? (isSplitAngleBar ? `5920+${angleBarRawLen - 5920}` : angleBarRawLen)
            : 'CHECK';
        let angleBarQtyDisp = isValidProj ? (isSplitAngleBar ? '1+1' : 1) : 0;

        const gutterLedCoverW = hasGutterLed ? Math.max(0, widthMm - 363) : 'No light';
        const gutterLedCoverP = hasGutterLed ? Math.max(0, projMm - 363) : 'No light';
        const gutterLedCoverQty = hasGutterLed ? 2 : 0;
        const ledStripW = hasGutterLed ? Math.ceil(Math.max(0, widthMm - 363) / 50) * 50 : 0;
        const ledStripP = hasGutterLed ? Math.ceil(Math.max(0, projMm - 363) / 50) * 50 : 0;
        const totalLedWatt = hasGutterLed ? Number((((ledStripW + ledStripP) * 2) / 100).toFixed(1)) : 0;
        const lightDriverInfo = resolveLouvreFlexLightDriver(widthMm, projMm);
        const ledDriverSpec = hasGutterLed ? lightDriverInfo.driver : 'No light';
        const bladeHoldingScrewsQty = Math.ceil(((widthMm + projMm) * 2) / 1000) * 4;

        const pcYesNo = String(params.pcApplied || 'YES').toUpperCase() === 'YES' ? 'YES' : 'NO';

        const profileLeft = [
            { name: 'LED GUTTER(W)', sub: '45 DEGREE CUT BOTH SIDES', len: widthMm, qty: 2, coating: pcYesNo },
            { name: 'LED GUTTER(P)', sub: '45 DEGREE CUT BOTH SIDES', len: projMm, qty: 2, coating: pcYesNo },
            { name: 'BLADE HOLDING PROFILE(W)', sub: '45 DEGREE CUT BOTH SIDES', len: widthMm, qty: 2, coating: pcYesNo },
            { name: 'BLADE HOLDING PROFILE(P)', sub: '45 DEGREE CUT BOTH SIDES', len: projMm, qty: 2, coating: pcYesNo },
            { name: 'FRONT POST FOR LOUVRE', sub: '130 x 130', len: frontPostLen, qty: frontPostQty, coating: pcYesNo },
            { name: 'GRAND LOUVRE BLADE PANEL', sub: '', len: bladePanelLen, qty: isValidProj ? bladeCount : 'CHECK', coating: pcYesNo },
            { name: 'ANGLE BAR', sub: '50 X 25 X 3T', len: angleBarLenDisp, qty: angleBarQtyDisp, coating: pcYesNo },
            { name: 'ANGLE BAR', sub: '50 X 20 X 3T', len: angleBarLenDisp, qty: angleBarQtyDisp, coating: pcYesNo },
            { name: 'CORNER COVER', sub: '50(40) x 50(40) x 1.6T', len: 254, qty: 4, coating: pcYesNo }
        ];
        const profileRight = [
            { name: `${postBaseType} FOR LOUVRE`, sub: '', len: '', qty: frontPostQty, coating: pcYesNo },
            { name: 'New POST-GUTTER PLATE for Corner', sub: 'No direction, Welding Needed', len: '', qty: cornerPlateQty, coating: pcYesNo },
            { name: 'New POST-GUTTER PLATE for Middle post', sub: 'Manual machining is needed', len: '', qty: middlePlateQty, coating: pcYesNo },
            { name: 'CORNER L BRACKET', sub: '', len: '', qty: 4, coating: pcYesNo },
            { name: 'GUTTER LED COVER(W)', sub: '', len: gutterLedCoverW, qty: gutterLedCoverQty, coating: '' },
            { name: 'GUTTER LED COVER(P)', sub: '', len: gutterLedCoverP, qty: gutterLedCoverQty, coating: '' },
            { name: 'MOTOR DRIVER', sub: 'Actuator Power Supply', len: '', qty: '150W', coating: '' },
            { name: `${motorBrandVal} MOTOR + MOTOR BOX (RECEIVER + CONTROLLER) + LIGHT RECEIVER`, sub: `Force: ${motorSize}${/^\d+$/.test(String(motorSize)) ? 'N' : ''}`, len: '', qty: 1, coating: '' }
        ];
        const partLeft = [
            { name: 'BLADE HOLDING BRACKET KIT', sub: '2 Plastic parts, 2 screws', len: '', qty: nVal * 2, box: 'PART BOX' },
            { name: 'BLADE END BRACKET SET (LEFT, RIGHT)', sub: '', len: '', qty: nVal, box: pcYesNo },
            { name: 'MOTOR HOLDING BRACKET', sub: '', len: '', qty: 1, box: pcYesNo },
            { name: 'MOTOR CONNECTOR', sub: '', len: '', qty: 1, box: pcYesNo },
            { name: 'ACTUATOR MOTOR', sub: `${motorBrandVal} (${motorSize}${/^\d+$/.test(String(motorSize)) ? 'N' : ''})`, len: /^\d+$/.test(String(motorSize)) ? `${motorSize}N` : motorSize, qty: 1, box: '' },
            { name: 'LIGHT CONNECTOR (50mm)', sub: '', len: '', qty: hasGutterLed ? 4 : 0, box: '' },
            { name: 'LED STRIP(W)', sub: '', len: ledStripW ? `${ledStripW}MM` : '-', qty: hasGutterLed ? 2 : 0, box: '' },
            { name: 'LED STRIP(P)', sub: '', len: ledStripP ? `${ledStripP}MM` : '-', qty: hasGutterLed ? 2 : 0, box: '' },
            { name: 'TOTAL LED WATT', sub: hasGutterLed ? `Driver: ${ledDriverSpec}` : 'No Gutter LED', len: hasGutterLed ? `${totalLedWatt}W` : '-', qty: hasGutterLed ? ledDriverSpec : 'No light', box: '' }
        ];
        const partRight = [
            { name: 'SCREWS FOR BLADE HOLDING PROFILE', sub: '', len: '30mm', qty: bladeHoldingScrewsQty, box: 'PART BOX' },
            { name: 'BLADE SPACER (ID 10mm)', sub: 'One side only', len: '', qty: nVal, box: 'PART BOX' },
            { name: 'SMART PANEL RUBBER SEAL', sub: '', len: bladePanelLen, qty: nVal, box: '' }
        ];

        // Apply live Settings #8 Work Direction Mappings (LOUVRE)
        const glPcColor = stripPriceInfo(params.pcColor || ov.pcColor || params.rawFrameColor || 'White');
        applyWdMappingRulesToList(profileLeft, 'LOUVRE', 'PROFILE', { pcColor: glPcColor });
        applyWdMappingRulesToList(profileRight, 'LOUVRE', 'PROFILE', { pcColor: glPcColor });
        applyWdMappingRulesToList(partLeft, 'LOUVRE', 'PART', { pcColor: glPcColor });
        applyWdMappingRulesToList(partRight, 'LOUVRE', 'PART', { pcColor: glPcColor });

        // Collect all Powder Coating Order items (expanding split 5920+ angle bars into 2 clear lines)
        const pcItems = [];
        [...profileLeft, ...profileRight].forEach(it => {
            if (it.coating === 'YES' && it.qty && it.qty !== 0) {
                if (it.qty === '1+1' && typeof it.len === 'string' && it.len.includes('+')) {
                    const [l1, l2] = it.len.split('+');
                    pcItems.push({ item: `${it.name}${it.sub ? ' (' + it.sub + ')' : ''} - PART 1`, len: `${l1}MM`, qty: '1' });
                    pcItems.push({ item: `${it.name}${it.sub ? ' (' + it.sub + ')' : ''} - PART 2`, len: `${l2}MM`, qty: '1' });
                } else {
                    pcItems.push({ item: it.sub && it.name === 'ANGLE BAR' ? `${it.name} (${it.sub})` : it.name, len: it.len ? `${fmtLfMm(it.len)}MM` : '', qty: String(it.qty) });
                }
            }
        });
        [...partLeft, ...partRight].forEach(it => {
            if (it.box === 'YES' && it.qty && it.qty !== 0) {
                pcItems.push({ item: it.name, len: it.len ? `${fmtLfMm(it.len)}MM` : '', qty: String(it.qty) });
            }
        });

        return {
            moduleName: 'SINGLE',
            widthMm,
            projMm,
            frontHeightMm,
            postLenReduce,
            postQtyReduce,
            basePostQty,
            frontPostQty,
            frontPostLen,
            postBaseType,
            cornerPlateQty,
            middlePlateQty,
            gutterLighting,
            hasGutterLed,
            dimmerVal,
            isValidProj,
            bladeCount,
            bladeInfo,
            projDiff,
            lastBladeBracketPos,
            frontBracketGap,
            backBracketGap,
            motorType: motorTypeVal,
            motorBrand: motorBrandVal,
            motorSize,
            autoMotorSize: motorLookup.motorSize,
            bladeWeightKg: motorLookup.bladeWeightKg,
            effectiveForceKg: motorLookup.effectiveForceKg,
            bladePanelLen,
            isSplitAngleBar,
            angleBarLenDisp,
            angleBarQtyDisp,
            gutterLedCoverW,
            gutterLedCoverP,
            ledStripW,
            ledStripP,
            totalLedWatt,
            ledDriverSpec,
            bladeHoldingScrewsQty,
            profileLeft,
            profileRight,
            partLeft,
            partRight,
            pcItems
        };
    }

    // =========================================================================
    // TRUSCREEN ENGINEERING ENGINE (Zip Track Outdoor Blind — Spring / Manual / Motorised)
    // Exact formulas derived from Official TRUSCREEN Work Direction Excel:
    //   - Sheets: TRUSCREEN, Truscreen Deduction, SPRING TABLE
    // =========================================================================
    const TRUSCREEN_DEDUCTION_TABLE = {
        'SAMPLE SPRING': { headbox: 10, tube: 102, bottom: 144, outsideChannel: 135, insideChannel: 137, polyRail: 137, polyDamper: 153, fabric: 110 },
        'SPRING':        { headbox: 10, tube: 100, bottom: 144, outsideChannel: 135, insideChannel: 137, polyRail: 137, polyDamper: 153, fabric: 110 },
        'MANUAL':        { headbox: 10, tube: 69,  bottom: 142, outsideChannel: 135, insideChannel: 137, polyRail: 137, polyDamper: 153, fabric: 108 },
        'MOTOR ACE':     { headbox: 10, tube: 83,  bottom: 142, outsideChannel: 135, insideChannel: 137, polyRail: 137, polyDamper: 153, fabric: 108 },
        'MOTOR SOMFY':   { headbox: 10, tube: 83,  bottom: 142, outsideChannel: 135, insideChannel: 137, polyRail: 137, polyDamper: 153, fabric: 108 },
        'MOTOR BECKER':  { headbox: 10, tube: 83,  bottom: 142, outsideChannel: 135, insideChannel: 137, polyRail: 137, polyDamper: 153, fabric: 108 },
        'MOTOR ALPHA':   { headbox: 10, tube: 83,  bottom: 142, outsideChannel: 135, insideChannel: 137, polyRail: 137, polyDamper: 153, fabric: 108 }
    };

    const TRUSCREEN_SPRING_WIDTHS = [600, 900, 1200, 1500, 1800, 2100, 2400, 2700, 3000, 3300, 3600, 3900, 4200, 4500];
    const TRUSCREEN_SPRING_DROPS = [900, 1200, 1500, 1800, 2100, 2400, 2700, 3000];
    const TRUSCREEN_SPRING_FORCE_MATRIX = [
        // 600, 900, 1200, 1500, 1800, 2100, 2400, 2700, 3000, 3300, 3600, 3900, 4200, 4500
        [1, 2, 2, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8],   // Drop <= 900
        [2, 2, 3, 3, 4, 5, 5, 6, 6, 7, 7, 8, 9, 9],   // Drop <= 1200
        [2, 2, 3, 4, 4, 5, 6, 6, 7, 7, 8, 9, 9, 10],  // Drop <= 1500
        [2, 2, 3, 4, 5, 5, 6, 7, 7, 8, 9, 9, 10, 11], // Drop <= 1800
        [2, 3, 3, 4, 5, 6, 6, 7, 8, 9, 9, 10, 11, 12],// Drop <= 2100
        [2, 3, 4, 4, 5, 6, 7, 8, 8, 9, 10, 11, 12, 12],// Drop <= 2400
        [2, 3, 4, 5, 6, 6, 7, 8, 9, 10, 11, 11, 12, 13],// Drop <= 2700
        [2, 3, 4, 5, 6, 7, 8, 9, 9, 10, 11, 12, 13, 14] // Drop <= 3000
    ];

    function lookupTruScreenSpringForce(widthMm, dropMm) {
        const w = Number(widthMm) || 0;
        const d = Number(dropMm) || 0;
        const wIdx = TRUSCREEN_SPRING_WIDTHS.findIndex(v => v >= w);
        const dIdx = TRUSCREEN_SPRING_DROPS.findIndex(v => v >= d);
        const outOfRange = (wIdx < 0 || dIdx < 0);
        const force = outOfRange ? null : TRUSCREEN_SPRING_FORCE_MATRIX[dIdx][wIdx];
        const ceilN = (val, dec) => {
            const f = Math.pow(10, dec);
            return Math.ceil(val * f - 1e-9) / f;
        };
        const fabricKg = ceilN(Math.max(0, w - 50) * d / 1000000 * 0.6, 3);
        const bottomKg = ceilN(Math.max(0, w - 110) / 1000 * 1.25, 3);
        const totalKg = ceilN(fabricKg + bottomKg, 2);
        return {
            force,
            outOfRange,
            matchedW: wIdx >= 0 ? TRUSCREEN_SPRING_WIDTHS[wIdx] : null,
            matchedD: dIdx >= 0 ? TRUSCREEN_SPRING_DROPS[dIdx] : null,
            fabricKg,
            bottomKg,
            totalKg
        };
    }

    function isTruScreenInStockColour(colorName) {
        const c = String(colorName || '').trim().toLowerCase();
        if (!c || c.includes('other') || c.includes('custom')) return false;
        const stdList = [
            'sand white', 'white',
            'sand black', 'black',
            'sand monument', 'monument',
            'sand woodland gray', 'sand woodland grey', 'woodland grey', 'woodland gray',
            'sand classic cream', 'classic cream', 'cream',
            'sand paperbark', 'paperbark'
        ];
        return stdList.some(s => c === s || c.startsWith(s + ' ') || c.includes('(' + s + ')'));
    }

    function computeTruScreenSpec(params = {}) {
        const ov = (params.ov && typeof params.ov === 'object') ? params.ov : {};
        const widthMm = Math.max(100, Math.round(Number(ov.tsWidth !== undefined && ov.tsWidth !== '' ? ov.tsWidth : params.widthMm) || 3500));
        const dropMm = Math.max(100, Math.round(Number(ov.tsDrop !== undefined && ov.tsDrop !== '' ? ov.tsDrop : params.dropMm) || 2300));

        // Operation Type: SPRING | SAMPLE SPRING | MANUAL | MOTORISED
        const rawMotorStr = String(params.rawMotorStr || '').toLowerCase();
        let defaultOpType = 'MOTORISED';
        if (rawMotorStr.includes('sample spring')) defaultOpType = 'SAMPLE SPRING';
        else if (rawMotorStr.includes('spring')) defaultOpType = 'SPRING';
        else if (rawMotorStr.includes('manual') || rawMotorStr.includes('gear')) defaultOpType = 'MANUAL';

        const opTypeRaw = String(ov.tsOpType || defaultOpType).trim().toUpperCase();
        const opType = ['SPRING', 'SAMPLE SPRING', 'MANUAL', 'MOTORISED'].includes(opTypeRaw) ? opTypeRaw : defaultOpType;
        const isSpring = opType === 'SPRING' || opType === 'SAMPLE SPRING';
        const isManual = opType === 'MANUAL';
        const isMotorised = opType === 'MOTORISED';

        // Operation Side: LEFT | RIGHT
        const opSideRaw = String(ov.tsOpSide || params.opSide || 'RIGHT').trim().toUpperCase();
        const opSide = opSideRaw.includes('LEFT') ? 'LEFT' : 'RIGHT';

        // Motor Brand: ACE | ALPHA | BECKER | SOMFY
        let defaultMotorBrand = 'ACE';
        if (rawMotorStr.includes('somfy')) defaultMotorBrand = 'SOMFY';
        else if (rawMotorStr.includes('becker')) defaultMotorBrand = 'BECKER';
        else if (rawMotorStr.includes('alpha')) defaultMotorBrand = 'ALPHA';
        else if (rawMotorStr.includes('ace')) defaultMotorBrand = 'ACE';

        const motorBrandRaw = String(ov.tsMotorBrand || defaultMotorBrand).trim().toUpperCase();
        const motorBrand = ['ACE', 'ALPHA', 'BECKER', 'SOMFY'].includes(motorBrandRaw) ? motorBrandRaw : defaultMotorBrand;

        // Deduction key matching Truscreen Deduction!B3:I11
        let dedKey = 'MOTOR ACE';
        if (opType === 'SAMPLE SPRING') dedKey = 'SAMPLE SPRING';
        else if (opType === 'SPRING') dedKey = 'SPRING';
        else if (opType === 'MANUAL') dedKey = 'MANUAL';
        else dedKey = `MOTOR ${motorBrand}`;
        const ded = TRUSCREEN_DEDUCTION_TABLE[dedKey] || TRUSCREEN_DEDUCTION_TABLE['MOTOR ACE'];

        // Motor Size formula (TRUSCREEN!K7): =IF(G7="MANUAL","",IF(RIGHT(G7,6)="SPRING","",IF(I7="ace",30,IF(A7<5000,12,20))))
        let autoMotorSize = '';
        if (isMotorised) {
            autoMotorSize = motorBrand === 'ACE' ? '30NM' : (widthMm < 5000 ? '12NM' : '20NM');
        }
        const motorSize = (ov.tsMotorSize !== undefined && String(ov.tsMotorSize).trim() !== '')
            ? String(ov.tsMotorSize).trim()
            : autoMotorSize;

        // Roller Tube Diameter (TRUSCREEN!M7): 70 or 78
        const rollerTubeDia = String(ov.tsTubeDia || '70').replace(/[^0-9]/g, '') === '78' ? '78' : '70';

        // Install Type, Extra L Bar, Damper Type
        const installType = String(ov.tsInstallType || 'Face Fix').trim();
        const extraLBar = String(ov.tsExtraLBar || 'No').trim().toLowerCase() === 'yes' ? 'Yes' : 'No';
        const damperType = String(ov.tsDamperType || 'Tension Clip').trim().toLowerCase() === 'polydamper' ? 'PolyDamper' : 'Tension Clip';

        // Powder Coat Status & Colour (Truscreen Deduction!B14:C20)
        const pcColor = String(ov.pcColor !== undefined ? ov.pcColor : (params.rawFrameColor || 'Sand White')).trim() || 'Sand White';
        const autoPcStatus = isTruScreenInStockColour(pcColor) ? 'IN STOCK' : 'POWDER COAT';
        const pcStatus = (ov.tsPcStatus === 'IN STOCK' || ov.tsPcStatus === 'POWDER COAT') ? ov.tsPcStatus : autoPcStatus;

        // Fabric Cutting Calculations (TRUSCREEN!H14, K14)
        const skinWidthMm = widthMm - ded.fabric;
        const skinLengthMm = dropMm + 70;
        const fabricWidthMm = String(ov.tsFabricWidth !== undefined ? ov.tsFabricWidth : '').trim();

        // Profile Cutting Calculations (TRUSCREEN!C50:C53, M50:M53)
        const hoodFrontLen = widthMm - ded.headbox;
        const hoodBackLen = hoodFrontLen;
        const bottomLen = widthMm - ded.bottom;
        const rollerTubeLen = widthMm - ded.tube;
        const insideChannelLen = dropMm - ded.insideChannel;
        const outsideChannelLen = dropMm - ded.outsideChannel;
        const polyRailLen = dropMm - ded.polyRail;
        const polyDamperLen = damperType === 'PolyDamper' ? (dropMm - ded.polyDamper) : null;

        // Spring Table Lookup (TRUSCREEN!D66 = IF(G7="spring", 'SPRING TABLE'!E55, ""))
        const springLookup = lookupTruScreenSpringForce(widthMm, dropMm);
        const springForce = opType === 'SPRING' ? springLookup.force : null;

        // Parts Quantities (TRUSCREEN!A57:S66)
        const weightBarQty = (!isSpring && widthMm <= 2000) ? 1 : 0;
        const innerStopperQty = isSpring ? 2 : 0;
        const bottomSealMm = bottomLen;
        const tensionClipQty = damperType === 'Tension Clip' ? Math.round(dropMm / 300) * 2 : 0;
        const springDriveHolderQty = isSpring ? 1 : 0;
        const springTensionQty = isSpring ? 1 : 0;
        const manualGearQty = isManual ? 1 : 0;
        const extraLBarSpec = extraLBar === 'Yes' ? `${outsideChannelLen}MM × 2 PCS` : '';

        const profileLeft = [
            { name: 'TRUSCREEN HOOD FRONT', len: hoodFrontLen, qty: 1, coating: pcStatus },
            { name: 'TRUSCREEN HOOD BACK', len: hoodBackLen, qty: 1, coating: pcStatus },
            { name: 'TRUSCREEN BOTTOM', len: bottomLen, qty: 1, coating: pcStatus },
            { name: `ROLLER TUBE ${rollerTubeDia}mm`, len: rollerTubeLen, qty: 1, coating: pcStatus }
        ];
        const profileRight = [
            { name: 'TRUSCREEN SIDE CHANNEL Inside', len: insideChannelLen, qty: 2, coating: pcStatus },
            { name: 'TRUSCREEN SIDE CHANNEL Outside', len: outsideChannelLen, qty: 2, coating: pcStatus },
            { name: 'TRUSCREEN Inner PolyRail', len: polyRailLen, qty: 2, coating: 'X' },
            { name: 'TRUSCREEN Inner PolyDamper', len: polyDamperLen !== null ? polyDamperLen : 'X', qty: polyDamperLen !== null ? 2 : 0, coating: 'X' }
        ];

        const partLeft = [
            { name: 'NEW END PLATE FOR HOOD SET', sub: 'with Rubber Ring (2 each sides)', qty: '1 Pair (2PCS) L/R', coating: pcStatus },
            { name: 'Fabric Feeder', sub: '', qty: '2 PCS', coating: '' },
            { name: 'Inner Channel End Cover', sub: '', qty: '2 PCS', coating: '' },
            { name: 'Bottom bar end Plug Pair', sub: '', qty: '2 Pair (4PCS)', coating: '' },
            { name: `Idle holder (${rollerTubeDia}mm) with bolt, nut`, sub: '', qty: '1 Set', coating: '' },
            { name: 'EXTRA L BAR (40 × 40 × 2T)', sub: extraLBar === 'Yes' ? 'Selected' : 'Not Selected', qty: extraLBarSpec || '-', coating: extraLBar === 'Yes' ? pcStatus : '' }
        ];
        const partRight = [
            { name: 'WEIGHT (Round bar 16×16)', sub: !isSpring && widthMm <= 2000 ? 'W ≤ 2000mm' : '', qty: weightBarQty > 0 ? `${weightBarQty} PCS` : '-', coating: '' },
            { name: 'Inner Stopper for Spring', sub: '', qty: innerStopperQty > 0 ? `${innerStopperQty} PCS` : '-', coating: '' },
            { name: 'Bottom Seal', sub: '', qty: `${bottomSealMm} mm`, coating: '' },
            { name: 'TENSION CLIP', sub: damperType === 'Tension Clip' ? `ROUND(${dropMm}/300)×2` : 'PolyDamper used', qty: tensionClipQty > 0 ? `${tensionClipQty} PCS` : '-', coating: '' },
            { name: 'SPRING DRIVE HOLDER', sub: '', qty: springDriveHolderQty > 0 ? `${springDriveHolderQty} PCS` : '-', coating: '' },
            { name: 'SPRING TENSION', sub: '', qty: springTensionQty > 0 ? `${springTensionQty} PCS` : '-', coating: '' },
            { name: 'MANUAL GEAR', sub: '', qty: `${manualGearQty} PCS`, coating: '' }
        ];

        // Apply live Settings #8 Work Direction Mappings (TRUSCREEN)
        const tsPcColor = stripPriceInfo(params.pcColor || ov.pcColor || params.rawFrameColor || 'White');
        applyWdMappingRulesToList(profileLeft, 'TRUSCREEN', 'PROFILE', { pcColor: tsPcColor });
        applyWdMappingRulesToList(profileRight, 'TRUSCREEN', 'PROFILE', { pcColor: tsPcColor });
        applyWdMappingRulesToList(partLeft, 'TRUSCREEN', 'PART', { pcColor: tsPcColor });
        applyWdMappingRulesToList(partRight, 'TRUSCREEN', 'PART', { pcColor: tsPcColor });

        // Page 2 Cutting / Powder Coating Order items (TRUSCREEN!A74:S81)
        const cuttingItems = [
            { no: 1, item: 'TRUSCREEN HOOD FRONT', len: `${hoodFrontLen}MM`, qty: '1', pc: pcStatus },
            { no: 2, item: 'TRUSCREEN HOOD BACK', len: `${hoodBackLen}MM`, qty: '1', pc: pcStatus },
            { no: 3, item: 'TRUSCREEN BOTTOM', len: `${bottomLen}MM`, qty: '1', pc: pcStatus },
            { no: 4, item: `ROLLER TUBE ${rollerTubeDia}mm`, len: `${rollerTubeLen}MM`, qty: '1', pc: pcStatus },
            { no: 5, item: 'INNER POLYDAMPER / HOOK PROFILE', len: polyDamperLen !== null ? `${polyDamperLen}MM` : 'X', qty: polyDamperLen !== null ? '2' : '-', pc: 'X' },
            { no: 6, item: 'TRUSCREEN SIDE CHANNEL Inside', len: `${insideChannelLen}MM`, qty: '2', pc: pcStatus },
            { no: 7, item: 'TRUSCREEN SIDE CHANNEL Outside', len: `${outsideChannelLen}MM`, qty: '2', pc: pcStatus }
        ];
        const cuttingRightItems = [
            { no: 8, item: 'NEW END PLATE FOR HOOD SET (L/R)', len: '-', qty: pcStatus === 'POWDER COAT' ? '1 Pair' : '0', pc: pcStatus },
            ...(extraLBar === 'Yes' ? [{ no: 9, item: 'EXTRA L BAR (40 × 40 × 2T)', len: `${outsideChannelLen}MM`, qty: '2', pc: pcStatus }] : [])
        ];

        return {
            widthMm,
            dropMm,
            opType,
            isSpring,
            isManual,
            isMotorised,
            opSide,
            motorBrand,
            motorSize,
            autoMotorSize,
            rollerTubeDia,
            installType,
            extraLBar,
            damperType,
            pcColor,
            pcStatus,
            deductions: ded,
            dedKey,
            skinWidthMm,
            skinLengthMm,
            fabricWidthMm,
            hoodFrontLen,
            hoodBackLen,
            bottomLen,
            rollerTubeLen,
            insideChannelLen,
            outsideChannelLen,
            polyRailLen,
            polyDamperLen,
            springForce,
            springLookup,
            weightBarQty,
            innerStopperQty,
            bottomSealMm,
            tensionClipQty,
            springDriveHolderQty,
            springTensionQty,
            manualGearQty,
            extraLBarSpec,
            profileLeft,
            profileRight,
            partLeft,
            partRight,
            cuttingItems,
            cuttingRightItems
        };
    }

    // =========================================================================
    // OZTECH TERA / ARISTO (SINGLE / DOUBLE / TRIPLE MODULE) — EXACT ENGINEERING ENGINE
    // Derived from OZTECH TERA & ARISTO Production Sheet (1/2/3 Module + Hidden Tables)
    // =========================================================================
    const OZTECH_TERA_ANGLE_TABLE = {
        20: { 20: 2.7,  25: 3.5, 30: 4.5, 35: 5.0, 40: 5.7, 45: 6.0, 50: 7.0 },
        30: { 20: 2.7,  25: 3.5, 30: 4.5, 35: 5.0, 40: 5.7, 45: 6.0, 50: 7.0 },
        40: { 20: 2.7,  25: 3.5, 30: 4.5, 35: 5.0, 40: 5.7, 45: 6.0, 50: 7.0 },
        50: { 20: 3.43, 25: 4.5, 30: 5.5, 35: 6.0, 40: 6.0, 45: 6.5, 50: 7.5 },
        60: { 20: 3.43, 25: 4.5, 30: 5.5, 35: 6.0, 40: 6.0, 45: 7.5, 50: 8.5 },
        70: { 20: 3.43, 25: 4.5, 30: 5.5, 35: 6.0, 40: 7.0, 45: 7.5, 50: 8.5 },
        80: { 20: 4.5,  25: 5.5, 30: 6.5, 35: 7.0, 40: 7.0, 45: 9.0, 50: 10.0 },
        90: { 20: 4.5,  25: 5.5, 30: 6.5, 35: 7.0, 40: 8.0, 45: 9.0, 50: 10.0 },
        100:{ 20: 4.5,  25: 5.5, 30: 6.5, 35: 7.0, 40: 8.0, 45: 9.0, 50: 10.0 }
    };

    const OZTECH_TERA_MAXI_END_COVER_TABLE = {
        '1.0': { endCoverMm: 200, deductTotalMm: 400 },
        '1.5': { endCoverMm: 200, deductTotalMm: 400 },
        '2.0': { endCoverMm: 250, deductTotalMm: 500 },
        '2.5': { endCoverMm: 250, deductTotalMm: 500 },
        '3.0': { endCoverMm: 300, deductTotalMm: 600 },
        '3.5': { endCoverMm: 300, deductTotalMm: 600 },
        '4.0': { endCoverMm: 400, deductTotalMm: 800 },
        '4.5': { endCoverMm: 450, deductTotalMm: 900 },
        '5.0': { endCoverMm: 500, deductTotalMm: 1000 },
        '5.5': { endCoverMm: 350, deductTotalMm: 1400 },
        '6.0': { endCoverMm: 350, deductTotalMm: 1400 },
        '6.5': { endCoverMm: 450, deductTotalMm: 1800 },
        '7.0': { endCoverMm: 450, deductTotalMm: 1800 },
        '7.5': { endCoverMm: 450, deductTotalMm: 1800 },
        '8.0': { endCoverMm: 500, deductTotalMm: 2000 },
        '8.5': { endCoverMm: 550, deductTotalMm: 2200 },
        '9.0': { endCoverMm: 600, deductTotalMm: 2400 },
        '9.5': { endCoverMm: 500, deductTotalMm: 3000 },
        '10.0':{ endCoverMm: 550, deductTotalMm: 3300 },
        '10.5':{ endCoverMm: 600, deductTotalMm: 3600 },
        '11.0':{ endCoverMm: 700, deductTotalMm: 4200 },
        '11.5':{ endCoverMm: 750, deductTotalMm: 4500 },
        '12.0':{ endCoverMm: 800, deductTotalMm: 4800 },
        '12.5':{ endCoverMm: 850, deductTotalMm: 5100 },
        '13.0':{ endCoverMm: 900, deductTotalMm: 5400 }
    };

    function lookupOztechHarbourMotorSize(widthMm, projMm) {
        const wKey = Math.min(1500, Math.max(100, Math.ceil((Number(widthMm) || 1000) / 1000) * 100));
        const pKey = Math.min(1000, Math.max(100, Math.ceil((Number(projMm) || 1000) / 1000) * 100));
        if (wKey <= 400) {
            if (pKey <= 550) return '80';
            if (pKey <= 850) return '120';
            return '80X2';
        }
        if (wKey <= 900) {
            return pKey <= 850 ? '120' : '80X2';
        }
        if (pKey <= 450) return '120';
        if (pKey <= 650) return '80X2';
        return '120X2';
    }

    const OZTECH_HARBOUR_MAXI_TABLE = [
        { maxBars: 3,  lines: 1, pos: '2' },
        { maxBars: 5,  lines: 2, pos: '2, 4' },
        { maxBars: 7,  lines: 3, pos: '1, 4, 7' },
        { maxBars: 9,  lines: 3, pos: '2, 5, 8' },
        { maxBars: 11, lines: 5, pos: '1, 4, 6, 8, 11' },
        { maxBars: 13, lines: 5, pos: '1, 4, 7, 10, 13' },
        { maxBars: 15, lines: 6, pos: '1, 4, 7, 9, 12, 15' },
        { maxBars: 17, lines: 6, pos: '2, 5, 8, 10, 13, 16' },
        { maxBars: 19, lines: 7, pos: '1, 4, 7, 10, 13, 16, 19' },
        { maxBars: 21, lines: 8, pos: '1, 4, 7, 10, 12, 15, 18, 21' },
        { maxBars: 99, lines: 8, pos: '2, 5, 8, 11, 13, 16, 19, 22' }
    ];

    function lookupOztechHarbourMaxiLines(midBarCount) {
        const n = Math.max(1, Math.round(Number(midBarCount) || 3));
        const row = OZTECH_HARBOUR_MAXI_TABLE.find(r => n <= r.maxBars) || OZTECH_HARBOUR_MAXI_TABLE[OZTECH_HARBOUR_MAXI_TABLE.length - 1];
        return { lines: row.lines, posText: row.pos };
    }

    function lookupOztechTeraMotorSize(widthMm, projMm) {
        const wKey = Math.min(1500, Math.max(100, Math.ceil((Number(widthMm) || 1000) / 1000) * 100));
        const pKey = Math.min(1000, Math.max(100, Math.ceil((Number(projMm) || 1000) / 1000) * 100));
        if (wKey <= 400) {
            if (pKey <= 500) return '60';
            if (pKey <= 900) return '80';
            return '120';
        }
        if (wKey <= 900) {
            return pKey <= 600 ? '80' : '120';
        }
        if (pKey <= 600) return '80';
        if (pKey <= 850) return '120';
        return '120X2';
    }

    function lookupOztechTeraRecAngle(projMm, bayWidthMm, addMiddleBar) {
        const projRow = Math.min(100, Math.max(20, Math.ceil((Number(projMm) || 2000) / 1000) * 10));
        const widthCol = Math.min(50, Math.max(20, Math.ceil(((Number(bayWidthMm) || 2000) / 100) / 5) * 5));
        const rowMap = OZTECH_TERA_ANGLE_TABLE[projRow] || OZTECH_TERA_ANGLE_TABLE[50];
        const baseAngle = rowMap[widthCol] ?? 6.0;
        return Number((baseAngle * (String(addMiddleBar || 'NO').toUpperCase() === 'YES' ? 0.9 : 1)).toFixed(2));
    }

    function lookupOztechTeraMaxiEndCover(widthMm) {
        const halfM = Math.min(13.0, Math.max(1.0, Math.ceil(((Number(widthMm) || 1000) / 1000) * 2) / 2));
        const key = halfM.toFixed(1);
        const rec = OZTECH_TERA_MAXI_END_COVER_TABLE[key] || { endCoverMm: 900, deductTotalMm: 5400 };
        return { widthCeilHalfM: halfM, endCoverMm: rec.endCoverMm, deductTotalMm: rec.deductTotalMm };
    }

    function lookupOztechTeraMaxiDriver(watt) {
        const w = Number(watt) || 0;
        if (w <= 0) return '';
        if (w < 40) return '40W - 24V';
        if (w < 90) return '90W - 24V';
        if (w < 150) return '150W - 24V';
        if (w < 240) return '240W - 24V';
        if (w < 320) return '320W - 24V';
        if (w < 480) return '480W - 24V';
        if (w < 600) return '600W - 24V';
        return 'X (Split Driver)';
    }

    function lookupOztechTeraUniDriver(moduleCount, ledLines, uniMode) {
        const lines = Math.max(1, Math.min(15, Math.round(Number(ledLines) || 1)));
        const isExtra = String(uniMode || 'Normal').toUpperCase() === 'EXTRA';
        if (moduleCount === 1) {
            if (!isExtra) {
                if (lines <= 4) return 'NPF-16D-24';
                if (lines <= 6) return 'NPF-25D-24';
                return 'NPF-60D-24';
            }
            if (lines <= 2) return 'NPF-16D-24';
            if (lines <= 4) return 'NPF-25D-24';
            if (lines <= 10) return 'NPF-60D-24';
            return 'ELG-150-24B';
        }
        if (moduleCount === 2) {
            if (!isExtra) {
                if (lines <= 2) return 'NPF-16D-24';
                if (lines <= 3) return 'NPF-25D-24';
                if (lines <= 7) return 'NPF-60D-24';
                return 'ELG-150-24B';
            }
            if (lines <= 1) return 'NPF-16D-24';
            if (lines <= 2) return 'NPF-25D-24';
            if (lines <= 5) return 'NPF-60D-24';
            if (lines <= 11) return 'ELG-150-24B';
            return 'ELG-240-24B';
        }
        // Triple Module
        if (!isExtra) {
            if (lines <= 1) return 'NPF-16D-24';
            if (lines <= 4) return 'NPF-60D-24';
            if (lines <= 11) return 'ELG-150-24B';
            return 'ELG-240-24B';
        }
        if (lines <= 1) return 'NPF-16D-24';
        if (lines <= 3) return 'NPF-60D-24';
        if (lines <= 9) return 'ELG-150-24B';
        return 'ELG-240-24B';
    }

    function getOztechPullerStockHint(lenMm) {
        const v = Number(lenMm) || 0;
        if (v <= 0) return '';
        if (v > 6000) return 'Cannot Make (>6M)';
        if (v <= 2330) return '7M (3 cuts) or 3.75M';
        if (v <= 3490) return '7M (2 cuts) or 3.75M';
        if (v <= 3750) return '3.75M';
        if (v <= 4250) return '4.25M';
        if (v <= 4850) return '4.85M';
        return '7M (Single/O.H)';
    }

    function computeOztechTeraSpec(params = {}) {
        const ov = params.ov || {};
        const parseOvNum = (v) => (v !== undefined && v !== null && String(v).trim() !== '') ? Number(String(v).replace(/,/g, '').trim()) : NaN;
        const ovW = parseOvNum(ov.otWidth);
        const ovP = parseOvNum(ov.otProj);
        const widthMm = Math.max(1000, Math.round((!isNaN(ovW) && ovW > 0) ? ovW : (Number(params.widthMm) || 4800)));
        const projMm = Math.max(1000, Math.round((!isNaN(ovP) && ovP > 0) ? ovP : (Number(params.projMm) || 3500)));
        const rawModel = String(params.rawModel || 'OZTECH TERA');
        const rawOrderModule = String(params.orderModule || '').toUpperCase();

        // Module Count: SINGLE (1), DOUBLE (2), TRIPLE (3)
        let defaultMod = widthMm <= 5000 ? 'SINGLE' : (widthMm <= 9000 ? 'DOUBLE' : 'TRIPLE');
        if (/TRIPLE|3/.test(rawOrderModule) || /\bTRIPLE\b/i.test(rawModel)) defaultMod = 'TRIPLE';
        else if (/DOUBLE|2/.test(rawOrderModule) || /\bDOUBLE\b/i.test(rawModel)) defaultMod = 'DOUBLE';
        else if (/SINGLE|1/.test(rawOrderModule) || /\bSINGLE\b/i.test(rawModel)) defaultMod = 'SINGLE';

        const modRaw = String(ov.otModule ?? defaultMod).trim().toUpperCase();
        const moduleLabel = modRaw.includes('TRIPLE') ? 'TRIPLE' : (modRaw.includes('DOUBLE') ? 'DOUBLE' : 'SINGLE');
        const moduleCount = moduleLabel === 'TRIPLE' ? 3 : (moduleLabel === 'DOUBLE' ? 2 : 1);

        // System Family & Structure Type: OZTECH HALO / HALO+ / HARBOUR / HARBOUR+ / MUSE / iZi (WALL BRACKET / GENERAL) / TERA & ARISTO (STANDARD / FREESTANDING / CANTILEVER)
        const isHalo = Boolean(params.isHalo) || (/halo/i.test(rawModel) && !/(cantilever|free[\s-]*stand|plaza)/i.test(rawModel));
        const isHaloPlus = isHalo && (projMm > 7000 || /halo\s*\+|halo[\s_-]*plus/i.test(rawModel));
        const haloRafterType = isHalo ? (projMm > 7000 ? 'ARISTO' : 'TERA') : '';
        const isHarbour = !isHalo && (Boolean(params.isHarbour) || /harbour/i.test(rawModel));
        const isHarbourPlus = isHarbour && (projMm > 7000 || /harbour\s*\+|harbour[\s_-]*plus/i.test(rawModel));
        const harbourRafterType = isHarbour ? (projMm > 7000 ? 'ARISTO' : 'TERA') : '';
        const isMuse = !isHalo && !isHarbour && (Boolean(params.isMuse) || /\bmuse\b|oztech_muse/i.test(rawModel));
        const isIzi = !isHalo && !isHarbour && !isMuse && (Boolean(params.isIzi) || (/izi/i.test(rawModel) && !/slope/i.test(rawModel)));
        const defaultIziProjType = /general/i.test(rawModel) ? 'GENERAL' : 'WALL BRACKET';
        const iziProjectionType = String(ov.otIziProjType ?? defaultIziProjType).trim().toUpperCase().includes('GENERAL') ? 'GENERAL' : 'WALL BRACKET';
        const iziProjDeduct = isIzi ? (iziProjectionType === 'WALL BRACKET' ? -47 : 0) : 0;
        const hangKitQty = isIzi ? Math.max(0, parseInt(ov.otHangKitQty ?? 0, 10) || 0) : 0;

        const defaultIsCantilever = !isHalo && !isHarbour && !isMuse && !isIzi && /cantilever/i.test(rawModel);
        const defaultIsFreestanding = !isHalo && !isHarbour && !isMuse && !isIzi && !defaultIsCantilever && /free[\s-]*stand/i.test(rawModel);
        const defaultStructType = isHalo
            ? (isHaloPlus ? 'HALO PLUS' : 'HALO')
            : (isHarbour
                ? (isHarbourPlus ? 'HARBOUR PLUS' : 'HARBOUR')
                : (isMuse ? 'MUSE' : (isIzi ? iziProjectionType : (defaultIsCantilever ? 'CANTILEVER' : (defaultIsFreestanding ? 'FREESTANDING' : 'STANDARD')))));
        const structRaw = String(ov.otStructureType ?? defaultStructType).trim().toUpperCase();
        const isCantilever = !isHalo && !isHarbour && !isMuse && !isIzi && structRaw.includes('CANTILEVER');
        const isFreestanding = !isHalo && !isHarbour && !isMuse && !isIzi && !isCantilever && structRaw.includes('FREE');
        const structureType = isHalo
            ? (isHaloPlus ? 'HALO PLUS' : 'HALO')
            : (isHarbour
                ? (isHarbourPlus ? 'HARBOUR PLUS' : 'HARBOUR')
                : (isMuse ? 'MUSE' : (isIzi ? iziProjectionType : (isCantilever ? 'CANTILEVER' : (isFreestanding ? 'FREESTANDING' : 'STANDARD')))));
        const isNoFrontFrame = isCantilever || isIzi;
        const projOffsetFs = isFreestanding ? 100 : 0;
        const effProjMm = isIzi ? Math.max(500, projMm + iziProjDeduct) : Math.max(500, projMm - projOffsetFs);

        const radiusMm = isHalo
            ? Math.max(5000, Math.round(Number(ov.otRadius ?? 15634) || 15634))
            : (isHarbour ? Math.max(5000, Math.round(Number(ov.otRadius ?? 10058) || 10058)) : 0);
        const haloProfileWarn = isHalo && radiusMm > 15634;
        const harbourSideRafterBase = (isHarbour || isHalo)
            ? (String(ov.otSideRafterBase ?? 'SIDE RAFTER BRACKET').trim() || 'SIDE RAFTER BRACKET')
            : '';

        const defaultFrontH = Math.round(Number(params.frontHeightMm) || (
            isHalo
                ? (moduleCount === 1 ? 2000 : (moduleCount === 2 ? 2400 : 2500))
                : (isHarbour
                    ? (moduleCount === 3 ? 2500 : 2000)
                    : (isMuse
                        ? (moduleCount === 3 ? 1665 : 300)
                        : (isIzi
                            ? (moduleCount === 1 ? 2955 : 3075)
                            : (isCantilever && moduleCount === 1 ? 2100 : 2000))))
        ));
        const ovFH = parseOvNum(ov.otFrontHeight);
        const frontHeightMm = !isNaN(ovFH)
            ? Math.max(isHarbour ? 0 : (isMuse ? 150 : 500), Math.round(ovFH))
            : defaultFrontH;

        const recommendedBackHeight = isHalo
            ? Math.round(
                frontHeightMm + 290
                + (0.035 * (projMm - 97))
                + ((2 * radiusMm - Math.sqrt(Math.max(0, 4 * radiusMm * radiusMm - 4 * projMm * projMm))) / 2)
            )
            : 0;

        const defaultBackH = Math.round(Number(params.backHeightMm) || (
            isHalo
                ? recommendedBackHeight
                : (isHarbour
                    ? 2292
                    : (isMuse
                        ? 2400
                        : (isIzi
                            ? (moduleCount === 1 ? 3080 : 3200)
                            : (isCantilever
                                ? (moduleCount === 2 ? 2400 : 3500)
                                : (isFreestanding
                                    ? (moduleCount === 1 ? 3250 : (moduleCount === 2 ? 3200 : 3600))
                                    : (moduleCount === 1 ? 2950 : 3500))))))
        ));
        const ovBH = parseOvNum(ov.otBackHeight);
        const backHeightMm = Math.max(500, Math.round((!isNaN(ovBH) && ovBH > 0) ? ovBH : defaultBackH));

        const cantileverRodSize = Math.max(500, parseInt(ov.otCantileverRodSize ?? 2000, 10) || 2000);
        const defaultSideRafterQty = (isFreestanding || isHarbour) ? 2 : 0;
        const sideRafterQty = isNoFrontFrame ? 0 : Math.max(0, parseInt(ov.otSideRafterQty ?? defaultSideRafterQty, 10) || 0);
        const sideRafterSupportQty = isNoFrontFrame ? 0 : Math.max(0, parseInt(ov.otSideRafterSupportQty ?? 0, 10) || 0);

        // LED selection mapping from order summary
        const rawLed = String(params.ledRaw || '').toUpperCase();
        const hasValidLed = Boolean(rawLed && !/\(N\/A/i.test(rawLed));
        const ordUni = hasValidLed && rawLed.includes('UNI');
        const ordMaxi = hasValidLed && rawLed.includes('MAXI');
        const ordGutter = !isNoFrontFrame && hasValidLed && rawLed.includes('GUTTER');
        let defaultLedType = 'None';
        if (ordMaxi && ordGutter) defaultLedType = 'Maxi + Gutter';
        else if (ordUni && ordGutter) defaultLedType = 'Uni + Gutter';
        else if (ordMaxi) defaultLedType = 'Maxi LED';
        else if (ordUni) defaultLedType = 'Uni LED';
        else if (ordGutter) defaultLedType = 'Gutter LED Only';
        const ledTypeRaw = String(ov.otLedType ?? defaultLedType).trim() || 'None';
        const ledTypeUpRaw = ledTypeRaw.toUpperCase();
        const isMaxiMid = ledTypeUpRaw.startsWith('MAXI');
        const isUniMid = ledTypeUpRaw.startsWith('UNI');
        const hasMidLed = isMaxiMid || isUniMid;
        const hasGutterLed = !isNoFrontFrame && ledTypeUpRaw.includes('GUTTER');
        const ledType = isNoFrontFrame ? (isMaxiMid ? 'Maxi LED' : (isUniMid ? 'Uni LED' : 'None')) : ledTypeRaw;
        const hasAnyLed = hasMidLed || hasGutterLed;

        const defaultDimmer = (hasValidLed && rawLed.includes('DIMMER')) || /dimmer/i.test(String(params.sensorsRaw || '')) ? 'DIMMER' : 'ON-OFF';
        const dimmerMode = String(ov.otDimmerMode ?? defaultDimmer).toUpperCase() === 'DIMMER' ? 'DIMMER' : 'ON-OFF';
        const uniLedMode = String(ov.otUniLedMode ?? 'Normal').toUpperCase() === 'EXTRA' ? 'Extra' : 'Normal';

        const gutterType = String(ov.otGutterType ?? 'LED GUTTER').toUpperCase().startsWith('K') ? 'K Type' : 'LED GUTTER';
        const bracketType = String(ov.otBracketType ?? 'U Bracket').trim() || 'U Bracket';
        const isSpecialBracket = !isNoFrontFrame && !isMuse && !isHarbour && !isHalo && /^spe/i.test(bracketType);
        const isLBracket = !isNoFrontFrame && !isMuse && /^l\s*bracket/i.test(bracketType);

        const addMiddleBar = String(ov.otAddMiddleBar ?? 'NO').toUpperCase() === 'YES' ? 'YES' : 'NO';
        const defaultExtraTopSup = isHarbour
            ? (projMm < 5000 ? 0 : 1)
            : (isMuse ? (projMm >= 3500 ? 1 : 0) : (isCantilever ? 1 : 0));
        const extraTopSupportLines = isIzi ? 0 : Math.max(0, Math.min(2, parseInt(ov.otExtraTopSup ?? defaultExtraTopSup, 10) || 0));
        const backFlapRemove = String(ov.otBackFlapRemove ?? 'NO').toUpperCase() === 'YES' ? 'YES' : 'NO';

        const defaultOhL = Math.max(0, Math.round(Number(params.overhangLeftMm) || 0));
        const defaultOhR = Math.max(0, Math.round(Number(params.overhangRightMm) || 0));
        const defaultOhYes = (defaultOhL > 0 || defaultOhR > 0) ? 'YES' : 'NO';
        const overhangYesNo = String(ov.otOverhang ?? defaultOhYes).toUpperCase() === 'YES' ? 'YES' : 'NO';
        const overhangLeftMm = overhangYesNo === 'YES' ? Math.max(0, Math.round(Number(ov.otOverhangLeft ?? defaultOhL) || 0)) : 0;
        const overhangRightMm = overhangYesNo === 'YES' ? Math.max(0, Math.round(Number(ov.otOverhangRight ?? defaultOhR) || 0)) : 0;

        const postSizeReduce = Math.max(0, Math.round(Number(ov.otPostSizeReduce ?? 0) || 0));
        const defaultPostQtyReduce = Math.max(0, parseInt(params.excludedPostQty ?? 0, 10) || 0);
        const postQtyReduce = Math.max(0, parseInt(ov.otPostQtyReduce ?? defaultPostQtyReduce, 10) || 0);
        const doubleHangBracketQty = Math.max(0, parseInt(ov.otDoubleHangQty ?? 0, 10) || 0);
        const couplingProfile = String(ov.otCouplingProfile ?? 'NO').toUpperCase() === 'YES' ? 'YES' : 'NO';
        const postBaseRaw = String(ov.otPostBaseType ?? 'CASTING').trim().toUpperCase();
        const postBaseType = (postBaseRaw === 'FLAT' || postBaseRaw === 'OLD') ? 'FLAT' : 'CASTING';

        const defaultPcScope = String(params.rawFrameColor || '').toUpperCase().includes('FRAME ONLY') ? 'FRAME' : 'FULL';
        const pcScopeRaw = String(ov.otPcScope ?? defaultPcScope).toUpperCase();
        const pcScope = pcScopeRaw === 'FRAME' ? 'FRAME' : (pcScopeRaw === 'FABRIC SUPPORT' ? 'FABRIC SUPPORT' : 'FULL');
        const pcYes = String(params.pcApplied || 'YES').toUpperCase() === 'YES';

        const coatFrame = (qtyVal = 1) => (!pcYes || Number(qtyVal) <= 0 || pcScope === 'FABRIC SUPPORT') ? '' : 'YES';
        const coatFabricSup = (qtyVal = 1) => (!pcYes || Number(qtyVal) <= 0 || pcScope === 'FRAME') ? '' : 'YES';

        const opSide = String(ov.otOpSide ?? params.opSide ?? 'LEFT').toUpperCase() === 'RIGHT' ? 'RIGHT' : 'LEFT';
        const motorBrand = String(ov.otMotorBrand ?? params.motorBrand ?? 'SOMFY').toUpperCase();

        // System Name & Motor Size
        const isAristoModel = !isIzi && !isMuse && !isHarbour && !isHalo && /\baristo\b/i.test(rawModel);
        const isAristoRafter = isHalo
            ? (haloRafterType === 'ARISTO')
            : (isHarbour ? (harbourRafterType === 'ARISTO') : (!isIzi && !isMuse && (isAristoModel || projMm >= 7000)));
        const isAristoSystem = !isIzi && !isMuse && !isHarbour && !isHalo && (isAristoModel || (!isCantilever && projMm > 7000));
        const cantileverReinfWarn = isCantilever && projMm >= 7500;
        const aristoMustWarn = !isNoFrontFrame && !isMuse && !isHarbour && !isHalo && effProjMm >= 7500;
        const harbourAristoWarn = isHarbour && projMm >= 7500;
        const museProjWarn = isMuse && projMm > 5000;
        const autoMotorSize = (isHarbour || isHalo)
            ? lookupOztechHarbourMotorSize(widthMm, projMm)
            : lookupOztechTeraMotorSize(widthMm, isIzi ? projMm : effProjMm);
        const motorSize = String(ov.motorSize ?? autoMotorSize).trim().toUpperCase() || autoMotorSize;
        const isDualMotor = /x\s*2/i.test(motorSize) || (Number(motorSize) > 120);

        // Slope Geometry (TERA/ARISTO/MUSE/iZi), Curved Slope Geometry (HALO) vs Arched Dome Geometry (HARBOUR)
        const degToRad = (deg) => (deg * Math.PI) / 180;
        const radToDeg = (rad) => (rad * 180) / Math.PI;
        const heightDeduct = (isNoFrontFrame || isMuse) ? 125 : 292;
        const tanVal = isHarbour
            ? 0
            : (isHalo
                ? ((backHeightMm - frontHeightMm - 292) / Math.max(1, projMm - 105))
                : ((backHeightMm - frontHeightMm - heightDeduct) / Math.max(1, (isIzi ? projMm : effProjMm) - 103.5)));
        const angleDegRaw = isHarbour ? 0 : (57.29 * Math.atan(tanVal));
        const angleDeg = Number(angleDegRaw.toFixed(1));
        const cosVal = isHarbour ? 1 : Math.cos(angleDegRaw / 57.29);
        const inclPct = isHarbour ? 0 : Number((100 * Math.tan(angleDegRaw / 57.29)).toFixed(2));

        const x41 = 150.93 - 97.43; // 53.5
        const x42 = Math.tan(degToRad(angleDegRaw / 2)) * x41;
        const w42 = Math.tan(degToRad(angleDegRaw)) * (78.5 + x42);

        // Special Bracket Geometry (W61..W63)
        const w61 = Math.max(0, radToDeg(Math.atan((backHeightMm - frontHeightMm - 300.5) / Math.max(1, effProjMm - 235.7))));
        const w62 = Number(radToDeg(Math.atan(
            (backHeightMm - frontHeightMm - (300.5 + 73.4 * Math.sin(degToRad(w61)) + 177.2 * (1 - Math.cos(degToRad(w61)))))
            / Math.max(1, effProjMm - 235.7)
        )).toFixed(1));
        const w63 = Math.round((effProjMm - 235.7) / Math.cos(degToRad(w62))) - 1;

        // Conveyor Rafter Length (P78)
        const u78 = ((effProjMm - 150.93) / Math.max(0.01, cosVal)) + w42;
        const u78Cantilever = u78 - 100;
        const u78Izi = (effProjMm - 207) / Math.max(0.01, cosVal);
        const v78 = isFreestanding
            ? (((effProjMm + 20 - 150.93) / Math.max(0.01, cosVal)) + w42)
            : (u78 + 20);
        const haloProjEff = gutterType === 'K Type' ? projMm : (projMm + 20);
        const haloRafterLen = isHalo
            ? Math.ceil(Math.sqrt(Math.pow(haloProjEff - 158, 2) + Math.pow(backHeightMm - frontHeightMm - 290, 2)))
            : 0;
        const rafterLenRaw = isHalo
            ? haloRafterLen
            : (isHarbour
                ? (gutterType === 'K Type' ? projMm : (projMm + 40))
                : (isMuse
                    ? u78
                    : (isIzi
                        ? (u78Izi + (backFlapRemove === 'YES' ? 90 : 0))
                        : (isCantilever
                            ? (u78Cantilever + (backFlapRemove === 'YES' ? 90 : 0))
                            : (gutterType === 'K Type' ? u78 : (isSpecialBracket ? w63 : v78))))));
        const rafterLen = isHalo ? haloRafterLen : Math.round(rafterLenRaw);
        const rafterQty = moduleCount + 1;

        // HARBOUR & HALO Curved Rafter Metrics (Height of Rafter, Rafter Drop, Top Height)
        const rafterHeightMm = isHalo
            ? Math.round(radiusMm - Math.round(Math.sqrt(Math.max(0, radiusMm * radiusMm - Math.pow(rafterLen / 2, 2)))) + (projMm > 7000 ? 155 : 125))
            : (isHarbour
                ? Math.round(radiusMm - Math.round(Math.sqrt(Math.max(0, radiusMm * radiusMm - Math.pow(rafterLenRaw / 2, 2)))) + (projMm >= 7000 ? 155 : 125))
                : 0);
        const rafterDropRaw = isHarbour
            ? (125 + (2 * radiusMm - Math.sqrt(Math.max(0, 4 * radiusMm * radiusMm - projMm * projMm))) / 2)
            : 0;
        const rafterDropMm = isHalo ? Math.round(backHeightMm - frontHeightMm) : (isHarbour ? Math.round(rafterDropRaw) : 0);
        const topHeightMm = isHarbour ? Math.round(rafterDropRaw + frontHeightMm + 160) : 0;

        // Recommended Angle & Angle Check Warning (HALO checks Recommended Back Height AD30 > Back Height)
        const bayAvgWidth = widthMm / moduleCount;
        const recommendedAngle = (isIzi || isHarbour || isHalo) ? 0 : lookupOztechTeraRecAngle(projMm, bayAvgWidth, addMiddleBar);
        const checkAngleWarn = isHalo
            ? (recommendedBackHeight > backHeightMm)
            : (!isIzi && !isHarbour && recommendedAngle > angleDegRaw);

        // HALO Curved Arc Fabric Length (E59 = U59 + BackFlap 90)
        const haloArcFab = isHalo
            ? Math.round(((57.29 * Math.acos(Math.max(-1, Math.min(1, 1 - (rafterLen * rafterLen) / Math.max(1, 2 * radiusMm * radiusMm))))) / 360) * 2 * Math.PI * radiusMm + 10)
            : 0;
        const haloFabLen = isHalo ? (haloArcFab + (backFlapRemove === 'YES' ? 90 : 0)) : 0;

        // Middle Support Bars (A12) & Gap (A14) — HARBOUR is ALWAYS ODD: ODD(P78 / 470); HALO uses haloFabLen / 500
        const stepDiv = (isIzi || isHalo) ? 500 : (recommendedAngle >= 6 ? 500 : 520);
        const effRafterForBars = isHalo ? haloFabLen : (isNoFrontFrame ? rafterLenRaw : (rafterLenRaw + (backFlapRemove === 'YES' ? 90 : 0)));
        let midBarCount;
        if (isHarbour) {
            let oddCnt = Math.ceil(rafterLenRaw / 470);
            if (oddCnt % 2 === 0) oddCnt += 1;
            midBarCount = Math.max(3, oddCnt);
        } else {
            midBarCount = Math.max(1, Math.floor(effRafterForBars / stepDiv) - 1 + (addMiddleBar === 'YES' ? 1 : 0));
        }

        // HARBOUR Arched Fabric Length (E59) & Gap (E63/A14)
        const harbourArcLen = isHarbour
            ? ((2 * 57.29 * Math.asin(Math.min(1, projMm / Math.max(1, 2 * radiusMm)))) * 2 * Math.PI * radiusMm) / 360
            : 0;
        const harbourFabLen = isHarbour
            ? Math.round(harbourArcLen - 120 + 70 + 25 + 20 + (gutterType === 'K Type' ? 0 : 40))
            : 0;
        const midBarGap = isHarbour
            ? (radiusMm >= 15634
                ? Math.round((harbourFabLen - 2000) / Math.max(1, midBarCount - 5))
                : Math.round((harbourFabLen - 1300) / Math.max(1, midBarCount - 3)))
            : Math.round((effRafterForBars - (isNoFrontFrame ? 20 : 60) - 220) / (midBarCount + 1));
        const harbourSideGapsCount = isHarbour ? Math.max(0, (midBarCount - (radiusMm > 11730 ? 7 : 5)) / 2) : 0;
        const harbourCenterPattern = isHarbour
            ? (radiusMm > 11730 ? '350MM · 300MM · 200MM · 200MM · 300MM · 350MM' : '300MM · 200MM · 200MM · 300MM')
            : '';

        // LED Lines & Positions (HARBOUR uses odd-bar Maxi table; other OZTECH series use AF11:AG24 / AL11:AN25)
        const harbourMaxiInfo = isHarbour ? lookupOztechHarbourMaxiLines(midBarCount) : null;
        const maxiLines = isHarbour
            ? harbourMaxiInfo.lines
            : (midBarCount >= 23
                ? 8
                : (midBarCount >= 19 ? 7 : Math.max(1, Math.ceil(midBarCount / 3))));
        const maxiPosArr = [];
        if (!isHarbour) {
            for (let k = 0; k < maxiLines; k++) maxiPosArr.push(1 + k * 3);
        }
        const uniLines = Math.max(1, Math.trunc((midBarCount + 1.1) / 2));
        const uniPosArr = [];
        for (let k = 0; k < uniLines; k++) uniPosArr.push(1 + k * 2);

        const ledLines = isMaxiMid ? maxiLines : (isUniMid ? uniLines : 0);
        const ledPosText = isMaxiMid
            ? (isHarbour ? harbourMaxiInfo.posText : maxiPosArr.join(', '))
            : (isUniMid ? uniPosArr.join(', ') : (hasGutterLed ? 'Gutter Only' : '-'));
        const ledDistanceWarn = hasMidLed && (overhangYesNo === 'YES' || widthMm <= 2000);

        // Module Clear Widths (V30, X30, Z30) & Puller/Middle Bar Lengths (P92, P93, P94)
        const sysWidth = overhangYesNo === 'YES' ? Math.max(600, widthMm - overhangLeftMm - overhangRightMm) : widthMm;
        const orderModModeUp = String(params.orderModuleSizeMode || '').trim().toUpperCase();
        const orderModWidths = Array.isArray(params.orderModuleWidths)
            ? params.orderModuleWidths.map(v => Math.round(Number(v) || 0)).filter(v => v > 0)
            : [];
        const defaultModuleEven = (moduleCount >= 2 && orderModModeUp === 'UNEVEN' && orderModWidths.length === moduleCount) ? 'NO' : 'YES';
        const moduleEven = moduleCount === 1 ? 'YES' : (String(ov.otModuleEven ?? defaultModuleEven).toUpperCase() === 'NO' ? 'NO' : 'YES');
        const harbourRafterW = (isHarbour && harbourRafterType === 'ARISTO') ? 100 : 80;
        const totalRafterDeduct = (moduleCount + 1) * harbourRafterW;

        let mod1Clear = 0, mod2Clear = 0, mod3Clear = 0;
        let barLeft = 0, barMid = 0, barRight = 0;
        let w1Disp = widthMm, w2Disp = 0, w3Disp = 0;
        let moduleSumMismatch = false;

        if (moduleCount === 1) {
            mod1Clear = sysWidth - totalRafterDeduct;
            barLeft = mod1Clear + 30 + overhangLeftMm + overhangRightMm;
            w1Disp = sysWidth;
        } else if (moduleCount === 2) {
            const defHalf = Math.round(sysWidth / 2);
            let ordW1 = (orderModWidths.length === 2 && orderModWidths[0] > 0) ? orderModWidths[0] : defHalf;
            let ordW2 = (orderModWidths.length === 2 && orderModWidths[1] > 0) ? orderModWidths[1] : (sysWidth - ordW1);
            // Backward compatibility: if legacy order stored total-width-inclusive module widths with overhang, convert to rafter widths
            if (overhangYesNo === 'YES' && (overhangLeftMm > 0 || overhangRightMm > 0) && (ordW1 + ordW2) === widthMm && orderModWidths.length === 2) {
                ordW1 = Math.max(600, ordW1 - overhangLeftMm);
                ordW2 = Math.max(600, ordW2 - overhangRightMm);
            }
            const leftModIn = Math.max(600, Math.round(Number(ov.otLeftModuleMm ?? ordW1) || ordW1));
            const rightModIn = Math.max(600, Math.round(Number(ov.otRightModuleMm ?? ordW2) || ordW2));
            if (moduleEven === 'NO') {
                mod1Clear = leftModIn - (totalRafterDeduct / 2);
                mod2Clear = rightModIn - (totalRafterDeduct / 2);
                w1Disp = leftModIn;
                w2Disp = rightModIn;
                moduleSumMismatch = (leftModIn + rightModIn) !== sysWidth;
            } else {
                mod1Clear = (sysWidth - totalRafterDeduct) / 2;
                mod2Clear = (sysWidth - totalRafterDeduct) / 2;
                w1Disp = Math.round(sysWidth / 2);
                w2Disp = sysWidth - w1Disp;
            }
            barLeft = mod1Clear + 30 + overhangLeftMm;
            barRight = mod2Clear + 30 + overhangRightMm;
        } else {
            const defThird = Math.round(sysWidth / 3);
            let ordW1 = (orderModWidths.length === 3 && orderModWidths[0] > 0) ? orderModWidths[0] : defThird;
            let ordW2 = (orderModWidths.length === 3 && orderModWidths[1] > 0) ? orderModWidths[1] : defThird;
            let ordW3 = (orderModWidths.length === 3 && orderModWidths[2] > 0) ? orderModWidths[2] : (sysWidth - ordW1 - ordW2);
            if (overhangYesNo === 'YES' && (overhangLeftMm > 0 || overhangRightMm > 0) && (ordW1 + ordW2 + ordW3) === widthMm && orderModWidths.length === 3) {
                ordW1 = Math.max(600, ordW1 - overhangLeftMm);
                ordW3 = Math.max(600, ordW3 - overhangRightMm);
            }
            const leftModIn = Math.max(600, Math.round(Number(ov.otLeftModuleMm ?? ordW1) || ordW1));
            const midModIn = Math.max(600, Math.round(Number(ov.otMidModuleMm ?? ordW2) || ordW2));
            const rightModIn = Math.max(600, Math.round(Number(ov.otRightModuleMm ?? ordW3) || ordW3));
            if (moduleEven === 'NO') {
                mod1Clear = leftModIn - (harbourRafterW * 1.5);
                mod2Clear = midModIn - harbourRafterW;
                mod3Clear = rightModIn - (harbourRafterW * 1.5);
                w1Disp = leftModIn;
                w2Disp = midModIn;
                w3Disp = rightModIn;
                moduleSumMismatch = (leftModIn + midModIn + rightModIn) !== sysWidth;
            } else {
                mod1Clear = (sysWidth - totalRafterDeduct) / 3;
                mod2Clear = (sysWidth - totalRafterDeduct) / 3;
                mod3Clear = (sysWidth - totalRafterDeduct) / 3;
                w1Disp = Math.round(sysWidth / 3);
                w2Disp = Math.round(sysWidth / 3);
                w3Disp = sysWidth - w1Disp - w2Disp;
            }
            barLeft = mod1Clear + 30 + overhangLeftMm;
            barMid = mod2Clear + 30;
            barRight = mod3Clear + 30 + overhangRightMm;
        }

        const barLeftInt = Math.round(barLeft);
        const barMidInt = Math.round(barMid);
        const barRightInt = Math.round(barRight);

        // Fabric Cut & Welding Dimensions (E55, E59, E63, E67, E71)
        const weightBarBase = (barLeft + barMid + barRight) + 52 + 52 + (moduleCount - 1) * 50;
        const fabricWidthRaw = (weightBarBase * 0.9989) - 1;
        const fabricWidth = Math.round(fabricWidthRaw);
        const weightBarLen = isHarbour ? Math.round(weightBarBase) : Math.round(fabricWidthRaw - 6);

        let fabGapMid = midBarGap;
        let fabGapTop = isHarbour ? (midBarGap + 110) : (midBarGap + 150);
        let fabGapBottom = isHarbour ? (midBarGap + 110) : (midBarGap + 70);
        let fabricLength = isHalo
            ? haloFabLen
            : (isHarbour
                ? harbourFabLen
                : (midBarGap * (midBarCount - 1) + (midBarGap * 2 + 220) + 60 + 10));
        if (isSpecialBracket) {
            const w68 = w63 + 81;
            const w70 = midBarCount + 1;
            const w71 = (w68 - 190) / Math.max(1, w70);
            fabGapBottom = Math.round(w71 * 1.1 + 50);
            fabGapMid = Number(((w68 - (fabGapBottom + 50 + 90)) / Math.max(1, w70 - 1)).toFixed(1));
            fabGapTop = Math.floor(fabGapMid + 70);
            fabricLength = w68;
        }

        // Front Column Profile (K80/K81, P80/P81, Q80/Q81) — CASTING: -20mm, FLAT: -18mm; HARBOUR uses 2× posts; MUSE deducts extra 160mm
        const postBaseDeduct = postBaseType === 'FLAT' ? 18 : 20;
        const frontPostLenRaw = (isMuse
            ? (frontHeightMm - postBaseDeduct - 160)
            : (frontHeightMm - postBaseDeduct)) - postSizeReduce;
        const frontPostLen = isNoFrontFrame ? 0 : Math.max(0, Math.round(frontPostLenRaw));
        const frontPostQty = isNoFrontFrame
            ? 0
            : Math.max(0, (isHarbour ? ((moduleCount + 1) * 2) : (moduleCount + 1)) - postQtyReduce);

        // Front Gutter (P79, P80) — HARBOUR uses 2 gutters (front + rear); MUSE uses 80mm cap per column
        const rawGutter1 = (widthMm + 150 < 10000)
            ? (widthMm + 150)
            : (moduleCount === 2
                ? (mod1Clear + 75 + 40 + 80 + overhangLeftMm)
                : (mod1Clear + mod2Clear + 75 + 40 + 160 + overhangLeftMm));
        let gutter1Raw = 0;
        let gutter2Raw = 0;
        if (!isNoFrontFrame && !isMuse) {
            if (moduleCount === 3) {
                gutter1Raw = isLBracket ? rawGutter1 : (rawGutter1 - 40);
                const v80 = rawGutter1 <= widthMm ? ((widthMm + 150) - rawGutter1) : 0;
                gutter2Raw = isLBracket ? v80 : (v80 > 0 ? (v80 - 40) : 0);
            } else {
                gutter1Raw = isLBracket ? rawGutter1 : (rawGutter1 - 80);
                gutter2Raw = gutter1Raw <= widthMm ? ((widthMm + 150) - gutter1Raw) : 0;
            }
        }
        const gutter1Len = isNoFrontFrame ? 0 : (isMuse ? 80 : Math.round(gutter1Raw));
        const gutter1Qty = isNoFrontFrame ? 0 : (isMuse ? frontPostQty : (isHarbour ? 2 : 1));
        const gutter2Len = (isNoFrontFrame || isMuse) ? 0 : Math.round(gutter2Raw);
        const gutter2Qty = (!isNoFrontFrame && !isMuse && gutter1Raw <= widthMm && gutter2Len > 0) ? (isHarbour ? 2 : 1) : 0;

        // Cantilever Rods & Brackets (Proj > 4500mm doubles rods & bottom brackets)
        const cantileverBarQty = isCantilever ? (projMm > 4500 ? (rafterQty * 2) : rafterQty) : 0;
        const cantileverTopBrkQty = isCantilever ? rafterQty : 0;
        const cantileverBotBrkQty = isCantilever ? cantileverBarQty : 0;

        // Motorbox & Top Hood Support Bars
        // Coated Top Hood Support Bars (OZ-PKO-A82): topSupBase per bay (PC applied)
        // Rear Motor-Line Split (NO Powder Coating):
        //   - Single Module:  MOTOR BOX SUPPORT BAR x1 (Dual Motor: x2)
        //   - Double Module:  MOTOR BOX SUPPORT BAR x1 + TOP HOOD SUPPORT BAR x1 (Dual Motor: MOTOR x2 + TOP HOOD x0)
        //   - Triple Module:  MOTOR BOX SUPPORT BAR x1 + TOP HOOD SUPPORT BAR x2 (Dual Motor: MOTOR x2 + TOP HOOD x1)
        const supLen1 = Math.round(mod1Clear - 15);
        const supLen2 = moduleCount >= 2 ? Math.round(mod2Clear - 15) : 0;
        const supLen3 = moduleCount === 3 ? Math.round(mod3Clear - 15) : 0;
        const topSupBase = (isCantilever || isHarbour)
            ? (projMm >= 8000 ? 2 : 1)
            : (projMm >= 8000 ? 3 : (projMm >= 7500 ? 2 : 1));

        const supportBars = [];
        if (moduleCount === 1) {
            supportBars.push({ name: 'TOP HOOD SUPPORT BAR', code: 'OZ-PKO-A82', len: supLen1, qty: topSupBase, coating: coatFrame(topSupBase) });
            supportBars.push({ name: 'MOTOR BOX SUPPORT BAR', len: supLen1, qty: isDualMotor ? 2 : 1, coating: '' });
        } else if (moduleCount === 2) {
            // 1. Coated TOP HOOD SUPPORT BAR (OZ-PKO-A82)
            if (supLen1 === supLen2) {
                supportBars.push({ name: 'TOP HOOD SUPPORT BAR', code: 'OZ-PKO-A82', len: supLen1, qty: topSupBase * 2, coating: coatFrame(topSupBase * 2) });
            } else {
                supportBars.push({ name: 'TOP HOOD SUPPORT BAR (LEFT)', code: 'OZ-PKO-A82', len: supLen1, qty: topSupBase, coating: coatFrame(topSupBase) });
                supportBars.push({ name: 'TOP HOOD SUPPORT BAR (RIGHT)', code: 'OZ-PKO-A82', len: supLen2, qty: topSupBase, coating: coatFrame(topSupBase) });
            }
            // 2. Uncoated Split: MOTOR BOX SUPPORT BAR + TOP HOOD SUPPORT BAR (No PC)
            if (!isDualMotor) {
                const motorLen = opSide === 'LEFT' ? supLen1 : supLen2;
                const hoodLen = opSide === 'LEFT' ? supLen2 : supLen1;
                const hoodSide = opSide === 'LEFT' ? 'RIGHT' : 'LEFT';
                supportBars.push({ name: `MOTOR BOX SUPPORT BAR (${opSide})`, len: motorLen, qty: 1, coating: '' });
                supportBars.push({ name: `TOP HOOD SUPPORT BAR (${hoodSide})`, code: 'OZ-PKO-A82', sub: 'No PC (Rear Line)', len: hoodLen, qty: 1, coating: '' });
            } else {
                if (supLen1 === supLen2) {
                    supportBars.push({ name: 'MOTOR BOX SUPPORT BAR', len: supLen1, qty: 2, coating: '' });
                } else {
                    supportBars.push({ name: 'MOTOR BOX SUPPORT BAR (LEFT)', len: supLen1, qty: 1, coating: '' });
                    supportBars.push({ name: 'MOTOR BOX SUPPORT BAR (RIGHT)', len: supLen2, qty: 1, coating: '' });
                }
            }
        } else {
            // Triple Module
            // 1. Coated TOP HOOD SUPPORT BAR (OZ-PKO-A82)
            if (supLen1 === supLen2 && supLen2 === supLen3) {
                supportBars.push({ name: 'TOP HOOD SUPPORT BAR', code: 'OZ-PKO-A82', len: supLen1, qty: topSupBase * 3, coating: coatFrame(topSupBase * 3) });
            } else {
                supportBars.push({ name: 'TOP HOOD SUPPORT BAR (LEFT)', code: 'OZ-PKO-A82', len: supLen1, qty: topSupBase, coating: coatFrame(topSupBase) });
                supportBars.push({ name: 'TOP HOOD SUPPORT BAR (MID)', code: 'OZ-PKO-A82', len: supLen2, qty: topSupBase, coating: coatFrame(topSupBase) });
                supportBars.push({ name: 'TOP HOOD SUPPORT BAR (RIGHT)', code: 'OZ-PKO-A82', len: supLen3, qty: topSupBase, coating: coatFrame(topSupBase) });
            }
            // 2. Uncoated Split: Single Motor -> MOTOR 1 (MID) + TOP HOOD 2 (L & R); Dual Motor -> MOTOR 2 (L & R) + TOP HOOD 1 (MID) (No PC)
            if (!isDualMotor) {
                supportBars.push({ name: 'MOTOR BOX SUPPORT BAR (MID)', len: supLen2, qty: 1, coating: '' });
                if (supLen1 === supLen3) {
                    supportBars.push({ name: 'TOP HOOD SUPPORT BAR (L & R)', code: 'OZ-PKO-A82', sub: 'No PC (Rear Line)', len: supLen1, qty: 2, coating: '' });
                } else {
                    supportBars.push({ name: 'TOP HOOD SUPPORT BAR (LEFT)', code: 'OZ-PKO-A82', sub: 'No PC (Rear Line)', len: supLen1, qty: 1, coating: '' });
                    supportBars.push({ name: 'TOP HOOD SUPPORT BAR (RIGHT)', code: 'OZ-PKO-A82', sub: 'No PC (Rear Line)', len: supLen3, qty: 1, coating: '' });
                }
            } else {
                if (supLen1 === supLen3) {
                    supportBars.push({ name: 'MOTOR BOX SUPPORT BAR (L & R)', len: supLen1, qty: 2, coating: '' });
                } else {
                    supportBars.push({ name: 'MOTOR BOX SUPPORT BAR (LEFT)', len: supLen1, qty: 1, coating: '' });
                    supportBars.push({ name: 'MOTOR BOX SUPPORT BAR (RIGHT)', len: supLen3, qty: 1, coating: '' });
                }
                supportBars.push({ name: 'TOP HOOD SUPPORT BAR (MID)', code: 'OZ-PKO-A82', sub: 'No PC (Rear Line)', len: supLen2, qty: 1, coating: '' });
            }
        }

        // Transmission Bars
        const transmissionBars = [];
        if (moduleCount === 1) {
            if (isDualMotor) {
                const trSide = Math.max(0, Math.round((mod1Clear - 1900 - 230) / 2));
                transmissionBars.push({ name: 'TRANSMISSION BAR-1', len: trSide, qty: 1 });
                transmissionBars.push({ name: 'TRANSMISSION BAR-2', len: 230, qty: 1 });
                transmissionBars.push({ name: 'TRANSMISSION BAR-3', len: trSide, qty: 1 });
            } else {
                const trHalf = Math.max(0, Math.round((mod1Clear - 950) / 2));
                transmissionBars.push({ name: 'TRANSMISSION BAR-1', len: trHalf, qty: 1 });
                transmissionBars.push({ name: 'TRANSMISSION BAR-2', len: trHalf, qty: 1 });
            }
        } else if (moduleCount === 2) {
            const tr1Len = isDualMotor
                ? Math.round((mod1Clear - 950) / 2)
                : (opSide === 'RIGHT' ? Math.round(mod1Clear - 50) : Math.round((mod1Clear - 950) / 2));
            const tr1Qty = isDualMotor ? 2 : (opSide === 'RIGHT' ? 1 : 2);
            const tr2Len = isDualMotor
                ? Math.round((mod2Clear - 950) / 2)
                : (opSide === 'RIGHT' ? Math.round((mod2Clear - 950) / 2) : Math.round(mod2Clear - 50));
            const tr2Qty = isDualMotor ? 2 : (opSide === 'RIGHT' ? 2 : 1);
            transmissionBars.push({ name: 'TRANSMISSION BAR-1 (LEFT)', len: Math.max(0, tr1Len), qty: tr1Qty });
            transmissionBars.push({ name: 'TRANSMISSION BAR-2 (RIGHT)', len: Math.max(0, tr2Len), qty: tr2Qty });
        } else {
            const tr1Len = isDualMotor ? Math.round((mod1Clear - 950) / 2) : Math.round(mod1Clear - 50);
            const tr2Len = !isDualMotor ? Math.round((mod2Clear - 950) / 2) : Math.round(mod2Clear - 50);
            const tr3Len = isDualMotor ? Math.round((mod3Clear - 950) / 2) : Math.round(mod3Clear - 50);
            transmissionBars.push({ name: 'TRANSMISSION BAR-1 (LEFT)', len: Math.max(0, tr1Len), qty: isDualMotor ? 2 : 1 });
            transmissionBars.push({ name: 'TRANSMISSION BAR-2 (MID)', len: Math.max(0, tr2Len), qty: !isDualMotor ? 2 : 1 });
            transmissionBars.push({ name: 'TRANSMISSION BAR-3 (RIGHT)', len: Math.max(0, tr3Len), qty: isDualMotor ? 2 : 1 });
        }

        // Belt, Top Cover, Side Rafters, Coupling & Freestanding Back Steel Structure
        const beltName = isHalo
            ? (projMm > 5000 ? 'HALO BELT E' : 'HALO BELT A')
            : (isHarbour
                ? (projMm > 5000 ? 'RADIAN BELT E' : 'RADIAN BELT A')
                : ((isIzi || isMuse)
                    ? (projMm > 7000 ? 'WIDE NOVO BELT' : 'NARROW NOVO BELT')
                    : ((isAristoModel || effProjMm > 7000) ? 'WIDE TERA BELT' : 'NARROW TERA BELT')));
        const beltSize = (isHarbour || isHalo)
            ? Math.round(2 * (fabricLength + 60) + 500 + 10)
            : Math.round(2 * rafterLenRaw + 360 + 10);
        const topCoverSize = isHarbour
            ? ((midBarCount * 50) + 320 + 50)
            : ((midBarCount * 49) + 370 + 80 + (isFreestanding ? 100 : 0));
        const topCoverQty = isHalo ? Math.ceil(widthMm / 700) : Math.ceil(widthMm / 800);
        const topCoverScrewsQty = topCoverQty * 8;
        const autoSideRafterLen = sideRafterQty > 0
            ? Math.round(isHarbour ? (projMm - 17 - 240) : (effProjMm - 17 - 120))
            : 0;
        const ovSideRftLen = parseOvNum(ov.otSideRafterLen);
        const sideRafterLen = !isNaN(ovSideRftLen) && ovSideRftLen >= 0
            ? Math.round(ovSideRftLen)
            : autoSideRafterLen;
        const autoSideRafterSupLen = sideRafterSupportQty > 0
            ? Math.round(isHarbour ? (frontHeightMm - 142 - 18) : (frontHeightMm - 140 - 17 + 7.5))
            : 0;
        const ovSideRftSupLen = parseOvNum(ov.otSideRafterSupportLen);
        const sideRafterSupLen = !isNaN(ovSideRftSupLen) && ovSideRftSupLen >= 0
            ? Math.round(ovSideRftSupLen)
            : autoSideRafterSupLen;
        const sideRafterConnQty = isHalo ? (sideRafterQty * 2) : (sideRafterQty * 2 + sideRafterSupportQty * 2);
        const couplingLen = couplingProfile === 'YES' ? Math.round(rafterLenRaw - topCoverSize + 50) : 0;
        const couplingQty = couplingProfile === 'YES' ? 1 : 0;

        // Freestanding Steel Back Posts & Back Beams (100x100 Steel Pipe)
        const backPostLen = isFreestanding ? Math.max(0, Math.round(backHeightMm - 120)) : 0;
        const backPostQty = isFreestanding ? (moduleCount + 1) : 0;
        const backBeams = [];
        if (isFreestanding) {
            if (moduleCount === 1) {
                backBeams.push({ name: 'BACK BEAM (Steel pipe 100X100)', len: Math.round(widthMm + 150), qty: 1, coating: coatFrame(1) });
            } else if (moduleCount === 2) {
                const totalSpan = widthMm + 150;
                if (totalSpan > 8000) {
                    const halfSpan = Math.round(totalSpan / 2);
                    backBeams.push({ name: 'BACK BEAM (LEFT, Steel pipe 100X100)', len: halfSpan, qty: 1, coating: coatFrame(1) });
                    backBeams.push({ name: 'BACK BEAM (RIGHT, Steel pipe 100X100)', len: halfSpan, qty: 1, coating: coatFrame(1) });
                } else {
                    backBeams.push({ name: 'BACK BEAM (LEFT, Steel pipe 100X100)', len: Math.round(totalSpan), qty: 1, coating: coatFrame(1) });
                    backBeams.push({ name: 'BACK BEAM (RIGHT, Steel pipe 100X100)', len: 0, qty: 0, coating: '' });
                }
            } else {
                const testLen = ((widthMm - 80) / 3) * 2 + 40 + 75;
                if (testLen > 8000) {
                    const sideBeam = Math.round((widthMm - 80) / 3 + 40);
                    const midBeam = Math.round((widthMm - 80) / 3);
                    backBeams.push({ name: 'BACK BEAM (LEFT, Steel pipe 100X100)', len: sideBeam, qty: 1, coating: coatFrame(1) });
                    backBeams.push({ name: 'BACK BEAM (MIDDLE, Steel pipe 100X100)', len: midBeam, qty: 1, coating: coatFrame(1) });
                    backBeams.push({ name: 'BACK BEAM (RIGHT, Steel pipe 100X100)', len: sideBeam, qty: 1, coating: coatFrame(1) });
                } else {
                    const leftBeam = Math.round(testLen);
                    const rightBeam = Math.round((widthMm + 150) - testLen);
                    backBeams.push({ name: 'BACK BEAM (LEFT, Steel pipe 100X100)', len: leftBeam, qty: 1, coating: coatFrame(1) });
                    backBeams.push({ name: 'BACK BEAM (MIDDLE, Steel pipe 100X100)', len: 0, qty: 0, coating: '' });
                    backBeams.push({ name: 'BACK BEAM (RIGHT, Steel pipe 100X100)', len: rightBeam, qty: 1, coating: coatFrame(1) });
                }
            }
        }
        const effectiveConnectorBracketLabel = isHalo
            ? (projMm >= 7000 ? 'Reinforced L Bracket' : (isLBracket ? 'L Bracket' : 'U Bracket'))
            : ((projMm >= 7500 && (isLBracket || /^u\s*bracket/i.test(bracketType)))
                ? 'Reinforced U Bracket'
                : bracketType);

        // LED Covers, Wattage & Light Drivers
        const maxiInfo = lookupOztechTeraMaxiEndCover(widthMm);
        const maxiMidWatt = isMaxiMid ? Math.round(((maxiInfo.widthCeilHalfM * 1000 - maxiInfo.deductTotalMm) / 1000) * 9.6 * ledLines) : 0;
        const gutterLedWatt = hasGutterLed ? Math.round(((maxiInfo.widthCeilHalfM * 1000 - maxiInfo.deductTotalMm) / 1000) * 9.6 * 1) : 0;
        const midLedDriverSpec = isMaxiMid
            ? lookupOztechTeraMaxiDriver(maxiMidWatt)
            : (isUniMid ? lookupOztechTeraUniDriver(moduleCount, ledLines, uniLedMode) : '');
        const gutterLedDriverSpec = hasGutterLed ? lookupOztechTeraMaxiDriver(gutterLedWatt) : '';
        const midLedDriverWarn480 = isMaxiMid && maxiMidWatt >= 320;
        const lightBoxQty = (hasMidLed ? 1 : 0) + (hasGutterLed ? 1 : 0);

        const nonLedMidBarQty = hasMidLed ? Math.max(0, midBarCount - ledLines) : midBarCount;
        const ledEndCoverLen = isMaxiMid
            ? maxiInfo.endCoverMm
            : (isUniMid ? ((widthMm / moduleCount) >= 4000 ? 1000 : 500) : 0);
        const ledEndCoverQty = isMaxiMid
            ? (2 * moduleCount * ledLines)
            : (isUniMid ? (2 * ledLines) : 0);

        // Uni LED middle distance covers & Maxi/Uni module covers
        let uniMidCoverText = '';
        let uniMidCoverQty = 0;
        let uniMidJointText = '';
        let uniMidJointQty = '';
        if (isUniMid) {
            if (moduleCount === 1) {
                uniMidCoverText = String(Math.max(0, Math.round(barLeft - (ledEndCoverLen * 2 + 264 * 2))));
                uniMidCoverQty = ledLines;
            } else if (moduleCount === 2) {
                const d1 = Math.max(0, Math.floor((((widthMm - 130) - (ledEndCoverLen * 2 + 264)) / 3) - 264));
                const d2 = Math.max(0, Math.floor((d1 - 50) / 2));
                uniMidCoverText = `${d1} / ${d2}`;
                uniMidCoverQty = 2 * ledLines;
            } else {
                const dist = Math.max(0, Math.floor((((widthMm - 130) - (ledEndCoverLen * 2 + 264)) / 5) - 264));
                const mA = Math.max(0, Math.floor(barRight - (ledEndCoverLen + dist + 264 * 2)));
                const mB = Math.max(0, Math.floor((dist - Math.ceil(barRight - (ledEndCoverLen + dist + 264 * 2))) - 50));
                uniMidCoverText = String(dist);
                uniMidCoverQty = 3 * ledLines;
                uniMidJointText = `${mA} / ${mB}`;
                uniMidJointQty = `${ledLines * 2} SET`;
            }
        }

        const ledModuleCoverLeft = isMaxiMid ? Math.max(0, Math.floor(barLeft - maxiInfo.endCoverMm * 2 + 30)) : (isUniMid ? 264 : 0);
        const ledModuleCoverMid = moduleCount === 3 ? (isMaxiMid ? Math.max(0, Math.floor(barMid - maxiInfo.endCoverMm * 2 + 30)) : (isUniMid ? 264 : 0)) : 0;
        const ledModuleCoverRight = moduleCount >= 2 ? (isMaxiMid ? Math.max(0, Math.floor(barRight - maxiInfo.endCoverMm * 2 + 30)) : (isUniMid ? 264 : 0)) : 0;
        const ledModuleCoverBayQty = isMaxiMid ? ledLines : (isUniMid ? (2 * ledLines) : 0);
        const uniReflectorQty = isUniMid ? (ledModuleCoverBayQty * moduleCount) : 0;

        // =========================================================================
        // BUILD STRUCTURED PROFILES LIST (Page 2 — Left & Right columns)
        // =========================================================================
        const profilesAll = [];
        const isTera80x125Rafter = !isHalo && !isHarbour && !isMuse && !isIzi && !isAristoRafter;
        profilesAll.push({
            name: isHalo
                ? `CONVEYOR RAFTER BAR ${haloRafterType} (CURVED R=${radiusMm})`
                : (isHarbour
                    ? `CONVEYOR RAFTER BAR ${harbourRafterType} (ARCHED R=${radiusMm})`
                    : (isMuse
                        ? 'CONVEYOR RAFTER BAR MUSE 80 X 125'
                        : (isIzi
                            ? 'CONVEYOR RAFTER BAR iZi'
                            : (isAristoRafter ? 'CONVEYOR RAFTER BAR ARISTO 80 X 155' : 'TERA RAFTER')))),
            code: (isTera80x125Rafter || (isHalo && haloRafterType === 'TERA') || (isHarbour && harbourRafterType === 'TERA')) ? 'OZ-PMA-A60' : '',
            sub: isHalo
                ? `Height ${rafterHeightMm}mm · Drop ${rafterDropMm}mm · Rec BH ${recommendedBackHeight}mm`
                : (isHarbour ? `Height ${rafterHeightMm}mm · Drop ${rafterDropMm}mm` : (isIzi ? `${iziProjectionType}${iziProjDeduct ? ` (${iziProjDeduct}mm)` : ''}` : '')),
            len: rafterLen,
            qty: rafterQty,
            coating: coatFrame(rafterQty)
        });
        if (!isNoFrontFrame) {
            const haloGutterDim = moduleCount === 1 ? '160 X 145' : '160 X 160';
            profilesAll.push({
                name: isHalo
                    ? `GUTTER ${haloGutterDim}`
                    : ((isMuse || isHarbour) ? 'GUTTER 160 X 160' : 'GUTTER'),
                code: 'OZ-PMA-A63',
                sub: isMuse ? 'MUSE Front Gutter Cap (80mm/Post)' : (isHarbour ? `Front + Rear Dual Gutter (${gutterType} · ${bracketType})` : `${gutterType} · ${effectiveConnectorBracketLabel}`),
                len: gutter1Len,
                qty: gutter1Qty,
                coating: coatFrame(gutter1Qty)
            });
            if (gutter2Qty > 0) {
                profilesAll.push({
                    name: isHalo
                        ? `GUTTER 2 ${haloGutterDim}`
                        : (isHarbour ? 'GUTTER 2 160 X 160' : 'GUTTER 2'),
                    code: 'OZ-PMA-A63',
                    sub: isHarbour ? 'Split Dual Gutter (>10m)' : 'Split Gutter (>10m)',
                    len: gutter2Len,
                    qty: gutter2Qty,
                    coating: coatFrame(gutter2Qty)
                });
            }
            profilesAll.push({
                name: 'FRONT POST',
                code: 'OZ-PMA-A54',
                sub: [
                    `${postBaseType} Base`,
                    postSizeReduce > 0 || postQtyReduce > 0 ? `Len -${postSizeReduce}mm · Qty -${postQtyReduce}` : '',
                    isMuse ? 'MUSE Column (-160mm Cap)' : (isHarbour ? 'Front & Rear Columns (2× Rafters)' : '')
                ].filter(Boolean).join(' · '),
                len: frontPostLen,
                qty: frontPostQty,
                coating: coatFrame(frontPostQty)
            });
        }
        supportBars.forEach(sb => {
            profilesAll.push({
                name: sb.name,
                code: sb.code || '',
                sub: sb.sub || '',
                len: sb.len,
                qty: sb.qty,
                numQty: sb.numQty ?? sb.qty,
                coating: sb.coating
            });
        });
        transmissionBars.forEach(tb => {
            profilesAll.push({
                name: tb.name,
                len: tb.len,
                qty: tb.qty,
                coating: ''
            });
        });
        profilesAll.push({
            name: 'WEIGHT BAR',
            len: weightBarLen,
            qty: 1,
            coating: coatFabricSup(1)
        });
        if (!isNoFrontFrame && (!isMuse || hasGutterLed)) {
            profilesAll.push({
                name: 'GUTTER LED COVER',
                len: hasGutterLed ? (isMuse ? widthMm : gutter1Len) : 0,
                qty: hasGutterLed ? 1 : 0,
                coating: ''
            });
        }

        const ozPcColor = stripPriceInfo(params.pcColor || ov.pcColor || params.rawFrameColor || 'White');
        const resolveOzCode = (baseCode, lenRaw) => resolveOztechProfileCodeByColorAndLength(baseCode, lenRaw, ozPcColor);

        // Middle Bars (Standard / Non-LED — OZ-PMA-A59 by colour & length)
        if (moduleCount === 1) {
            profilesAll.push({ name: 'MIDDLE BAR', codeBase: 'OZ-PMA-A59', code: resolveOzCode('OZ-PMA-A59', barLeftInt), len: barLeftInt, qty: nonLedMidBarQty, coating: coatFabricSup(nonLedMidBarQty) });
        } else if (moduleCount === 2) {
            profilesAll.push({ name: 'MIDDLE BAR (LEFT)', codeBase: 'OZ-PMA-A59', code: resolveOzCode('OZ-PMA-A59', barLeftInt), len: barLeftInt, qty: nonLedMidBarQty, coating: coatFabricSup(nonLedMidBarQty) });
            profilesAll.push({ name: 'MIDDLE BAR (RIGHT)', codeBase: 'OZ-PMA-A59', code: resolveOzCode('OZ-PMA-A59', barRightInt), len: barRightInt, qty: nonLedMidBarQty, coating: coatFabricSup(nonLedMidBarQty) });
        } else {
            profilesAll.push({ name: 'MIDDLE BAR (LEFT)', codeBase: 'OZ-PMA-A59', code: resolveOzCode('OZ-PMA-A59', barLeftInt), len: barLeftInt, qty: nonLedMidBarQty, coating: coatFabricSup(nonLedMidBarQty) });
            profilesAll.push({ name: 'MIDDLE BAR (MID)', codeBase: 'OZ-PMA-A59', code: resolveOzCode('OZ-PMA-A59', barMidInt), len: barMidInt, qty: nonLedMidBarQty, coating: coatFabricSup(nonLedMidBarQty) });
            profilesAll.push({ name: 'MIDDLE BAR (RIGHT)', codeBase: 'OZ-PMA-A59', code: resolveOzCode('OZ-PMA-A59', barRightInt), len: barRightInt, qty: nonLedMidBarQty, coating: coatFabricSup(nonLedMidBarQty) });
        }

        // Puller Bars (with Stock Cutting Recommendation)
        if (moduleCount === 1) {
            profilesAll.push({ name: 'PULLER BAR', sub: `Cut Stock: ${getOztechPullerStockHint(barLeftInt)}`, len: barLeftInt, qty: 2, coating: coatFabricSup(2) });
        } else if (moduleCount === 2) {
            profilesAll.push({ name: 'PULLER BAR (LEFT)', sub: `Cut Stock: ${getOztechPullerStockHint(barLeftInt)}`, len: barLeftInt, qty: 2, coating: coatFabricSup(2) });
            profilesAll.push({ name: 'PULLER BAR (RIGHT)', sub: `Cut Stock: ${getOztechPullerStockHint(barRightInt)}`, len: barRightInt, qty: 2, coating: coatFabricSup(2) });
        } else {
            profilesAll.push({ name: 'PULLER BAR (LEFT)', sub: `Cut Stock: ${getOztechPullerStockHint(barLeftInt)}`, len: barLeftInt, qty: 2, coating: coatFabricSup(2) });
            profilesAll.push({ name: 'PULLER BAR (MID)', sub: `Cut Stock: ${getOztechPullerStockHint(barMidInt)}`, len: barMidInt, qty: 2, coating: coatFabricSup(2) });
            profilesAll.push({ name: 'PULLER BAR (RIGHT)', sub: `Cut Stock: ${getOztechPullerStockHint(barRightInt)}`, len: barRightInt, qty: 2, coating: coatFabricSup(2) });
        }

        // LED Middle Bars (OZ-PMA-A57) & LED Middle Bar Covers (OZ-PMA-A58) by colour & length
        if (hasMidLed) {
            if (moduleCount === 1) {
                profilesAll.push({ name: 'LED MIDDLE BAR', codeBase: 'OZ-PMA-A57', code: resolveOzCode('OZ-PMA-A57', barLeftInt), len: barLeftInt, qty: ledLines, coating: coatFabricSup(ledLines) });
            } else if (moduleCount === 2) {
                profilesAll.push({ name: 'LED MIDDLE BAR (LEFT)', codeBase: 'OZ-PMA-A57', code: resolveOzCode('OZ-PMA-A57', barLeftInt), len: barLeftInt, qty: ledLines, coating: coatFabricSup(ledLines) });
                profilesAll.push({ name: 'LED MIDDLE BAR (RIGHT)', codeBase: 'OZ-PMA-A57', code: resolveOzCode('OZ-PMA-A57', barRightInt), len: barRightInt, qty: ledLines, coating: coatFabricSup(ledLines) });
            } else {
                profilesAll.push({ name: 'LED MIDDLE BAR (LEFT)', codeBase: 'OZ-PMA-A57', code: resolveOzCode('OZ-PMA-A57', barLeftInt), len: barLeftInt, qty: ledLines, coating: coatFabricSup(ledLines) });
                profilesAll.push({ name: 'LED MIDDLE BAR (MID)', codeBase: 'OZ-PMA-A57', code: resolveOzCode('OZ-PMA-A57', barMidInt), len: barMidInt, qty: ledLines, coating: coatFabricSup(ledLines) });
                profilesAll.push({ name: 'LED MIDDLE BAR (RIGHT)', codeBase: 'OZ-PMA-A57', code: resolveOzCode('OZ-PMA-A57', barRightInt), len: barRightInt, qty: ledLines, coating: coatFabricSup(ledLines) });
            }
            profilesAll.push({
                name: 'LED MIDDLE BAR COVER (END)',
                codeBase: 'OZ-PMA-A58',
                code: resolveOzCode('OZ-PMA-A58', ledEndCoverLen),
                len: ledEndCoverLen,
                qty: ledEndCoverQty,
                coating: coatFabricSup(ledEndCoverQty)
            });
            if (isUniMid) {
                profilesAll.push({
                    name: moduleCount === 3 ? 'LED MIDDLE BAR COVER (DISTANCE)' : 'LED MIDDLE BAR COVER (MID)',
                    codeBase: 'OZ-PMA-A58',
                    code: resolveOzCode('OZ-PMA-A58', uniMidCoverText),
                    len: uniMidCoverText,
                    qty: uniMidCoverQty,
                    coating: coatFabricSup(uniMidCoverQty)
                });
                if (moduleCount === 3) {
                    profilesAll.push({
                        name: 'LED MIDDLE BAR COVER (-MID JOINT)',
                        codeBase: 'OZ-PMA-A58',
                        code: resolveOzCode('OZ-PMA-A58', uniMidJointText),
                        len: uniMidJointText,
                        qty: uniMidJointQty,
                        coating: coatFabricSup(1)
                    });
                }
            }
        }

        // Side Rafters, Cantilever Bars, Freestanding Back Posts & Back Beams, Harbour Back Cover, Coupling, Extra Top Support
        if (isCantilever) {
            profilesAll.push({
                name: 'CANTILEVER BAR (CUSTOM ORDER)',
                sub: projMm > 4500 ? 'Double Tension Rod (Proj > 4500mm)' : 'Tension Rod (Custom Order)',
                len: cantileverRodSize,
                qty: cantileverBarQty,
                coating: coatFrame(cantileverBarQty)
            });
        } else if (!isIzi) {
            profilesAll.push({
                name: isHalo ? 'SIDE RAFTER BAR 100 X 100' : (isHarbour ? 'SIDE RAFTER BAR 80 X 100 (POST PROFILE)' : 'SIDE RAFTER BAR'),
                len: sideRafterLen,
                qty: sideRafterQty,
                coating: coatFrame(sideRafterQty)
            });
            profilesAll.push({
                name: isHalo ? 'SIDE RAFTER BAR 100 X 100 (SUPPORT)' : (isHarbour ? 'SIDE RAFTER SUPPORT BAR 80 X 100 (POST PROFILE)' : 'SIDE RAFTER BAR (SUPPORT)'),
                len: sideRafterSupLen,
                qty: sideRafterSupportQty,
                coating: coatFrame(sideRafterSupportQty)
            });
        }
        if (isHarbour) {
            profilesAll.push({ name: `BACK COVER ${harbourRafterType}`, len: widthMm, qty: 1, coating: coatFrame(1) });
        }
        if (isFreestanding) {
            profilesAll.push({
                name: 'BACK POST (Steel pipe 100X100)',
                sub: 'Freestanding Steel Column (BH - 120)',
                len: backPostLen,
                qty: backPostQty,
                coating: coatFrame(backPostQty)
            });
            backBeams.forEach(bb => {
                profilesAll.push({
                    name: bb.name,
                    sub: bb.qty > 0 ? 'Freestanding Steel Beam' : '',
                    len: bb.len,
                    qty: bb.qty,
                    coating: bb.coating
                });
            });
        }
        if (couplingQty > 0) {
            profilesAll.push({ name: 'COUPLING PROFILE', len: couplingLen, qty: couplingQty, coating: coatFrame(couplingQty) });
        }
        if (extraTopSupportLines > 0) {
            const extraSupCoatSingle = isCantilever ? coatFabricSup(extraTopSupportLines) : coatFrame(extraTopSupportLines);
            const extraSupCoatMulti = (isCantilever || isMuse) ? coatFabricSup(extraTopSupportLines) : coatFrame(extraTopSupportLines);
            if (moduleCount === 1) {
                profilesAll.push({ name: 'EXTRA TOP HOOD SUPPORT BAR', code: 'OZ-PKO-A82', len: (isHarbour || isHalo) ? supLen1 : (supLen1 + 8), qty: extraTopSupportLines, coating: extraSupCoatSingle });
            } else if (moduleCount === 2) {
                const doubleExtraAdd = isMuse ? 8 : 0;
                profilesAll.push({ name: 'EXTRA TOP HOOD SUPPORT BAR (LEFT)', code: 'OZ-PKO-A82', len: supLen1 + doubleExtraAdd, qty: extraTopSupportLines, coating: extraSupCoatMulti });
                profilesAll.push({ name: 'EXTRA TOP HOOD SUPPORT BAR (RIGHT)', code: 'OZ-PKO-A82', len: supLen2 + doubleExtraAdd, qty: extraTopSupportLines, coating: extraSupCoatMulti });
            } else {
                const tripleExtraAdd = isCantilever ? 8 : 0;
                profilesAll.push({ name: 'EXTRA TOP HOOD SUPPORT BAR (LEFT)', code: 'OZ-PKO-A82', len: supLen1 + tripleExtraAdd, qty: extraTopSupportLines, coating: extraSupCoatMulti });
                profilesAll.push({ name: 'EXTRA TOP HOOD SUPPORT BAR (MID)', code: 'OZ-PKO-A82', len: supLen2 + tripleExtraAdd, qty: extraTopSupportLines, coating: extraSupCoatMulti });
                profilesAll.push({ name: 'EXTRA TOP HOOD SUPPORT BAR (RIGHT)', code: 'OZ-PKO-A82', len: supLen3 + tripleExtraAdd, qty: extraTopSupportLines, coating: extraSupCoatMulti });
            }
        }

        // Apply live Settings #8 Work Direction Profile Mappings (OZTECH PROFILE)
        applyWdMappingRulesToList(profilesAll, 'OZTECH', 'PROFILE', { pcColor: ozPcColor });

        const profHalf = Math.ceil(profilesAll.length / 2);
        const profileLeft = profilesAll.slice(0, profHalf);
        const profileRight = profilesAll.slice(profHalf);

        // =========================================================================
        // BUILD STRUCTURED ACCESSORIES / HARDWARE BOM (Page 3 — Exact Kit Numbers)
        // =========================================================================
        const hangBracketQty = Math.max(0, (moduleCount + 1) - doubleHangBracketQty);
        const iziInstallBrkQty = isIzi ? (iziProjectionType === 'WALL BRACKET' ? (moduleCount + 1) : 0) : (moduleCount + 1);
        const sliderSmallQty = (isIzi || backFlapRemove === 'NO')
            ? ((moduleCount + 1) * (midBarCount + 2) - moduleCount - 1)
            : ((moduleCount + 1) * (midBarCount + 2) - moduleCount - 1 - (moduleCount + 1));
        const sliderBigQty = moduleCount + 1;
        const sliderLockQty = (isIzi || backFlapRemove === 'NO') ? (moduleCount + 1) : 0;
        const endCapMidLedQty = hasMidLed ? (ledLines * 2) : 0;
        const endCapMidStdQty = hasMidLed ? (nonLedMidBarQty * 2) : (2 * midBarCount);
        const frontRafterConnQty = isLBracket ? (2 * hangBracketQty) : (moduleCount + 1);
        const jointMidLedQty = (moduleCount > 1 && hasMidLed) ? (ledLines * (moduleCount - 1)) : 0;
        const jointMidStdQty = moduleCount > 1 ? Math.max(0, (midBarCount * (moduleCount - 1)) - jointMidLedQty) : 0;
        const stopperQty = (!isIzi && backFlapRemove === 'YES') ? (moduleCount === 1 ? 2 : 3) : 0;
        const louverBracketQty = (isMuse && moduleCount === 3 && extraTopSupportLines > 0) ? (extraTopSupportLines * 6) : 0;

        const accessoriesAll = [
            { kit: '1',    name: 'SLIDER SMALL', code: 'OZ-PCH-H42-EAPA', size: '', qty: sliderSmallQty, coating: '' },
            { kit: '1',    name: 'SLIDER BIG', code: 'OZ-PCH-H43-EAPA', size: '', qty: sliderBigQty, coating: '' },
            { kit: '2',    name: 'SLIDER LOCKING KIT', code: 'OZ-PCH-H44-EAMF', size: '', qty: sliderLockQty, coating: '' },
            { kit: '3',    name: 'SLIDER FIXING PLATE', code: 'OZ-PCH-H74-EAPA', size: '', qty: moduleCount + 1, coating: '' },
            { kit: '4-1',  name: 'LED MIDDLE END PLUG', code: 'OZ-PCH-H45-EAPA', pairedCodes: ['OZ-PCH-H47-EAPA'], size: '', qty: endCapMidLedQty, coating: '' },
            { kit: '4',    name: 'NORMAL MIDDLE END PLUG', code: 'OZ-PCH-H46-EAPA', pairedCodes: ['OZ-PCH-H47-EAPA'], size: '', qty: endCapMidStdQty, coating: '' },
            { kit: '5',    name: 'PULLER BAR END PLUG', code: 'OZ-PCH-H48-EAPA', pairedCodes: ['OZ-PCH-H49-EAPA'], size: '', qty: 4, coating: '' },
            { kit: '6',    name: 'BELT FIXING KIT', size: '', qty: moduleCount + 1, coating: '' },
            { kit: '7',    name: beltName, size: `${beltSize} MM`, qty: moduleCount + 1, coating: '' },
            { kit: '12',   name: 'SQUARE PIN 165 mm', size: '165 MM', qty: 2, coating: '' },
            { kit: '27',   name: 'SQUARE PIN 245 mm', size: '245 MM', qty: Math.max(0, moduleCount - 1), coating: '' },
            ...(isHarbour ? [
                { kit: '16',   name: `GUIDE FRONT CAP KIT ${harbourRafterType}`, size: '', qty: moduleCount + 1, coating: coatFrame(moduleCount + 1) },
                { kit: '15',   name: 'GUIDE REAR CAP KIT TERA', size: '', qty: moduleCount + 1, coating: coatFrame(moduleCount + 1) },
                { kit: '17',   name: 'FRONT RAFTER END CAP (L-R)', size: '', qty: '2 PAIRS', numQty: 2, coating: coatFrame(2) },
                { kit: '18',   name: 'FRONT RAFTER CONNECTOR TERA', size: '', qty: moduleCount + 1, coating: coatFrame(moduleCount + 1) },
                { kit: '18M',  name: 'FRONT RAFTER CONNECTOR FOR MOTOR TERA', size: '', qty: moduleCount + 1, coating: coatFrame(moduleCount + 1) },
                { kit: '19',   name: 'POST - GUTTER BRACKET (DEPENDS ON GUTTER SHAPE)', size: '', qty: frontPostQty, coating: coatFrame(frontPostQty) },
                { kit: '20B',  name: `${postBaseType} FLOOR INSTALLATION BASE`, size: '', qty: frontPostQty, coating: coatFrame(frontPostQty) },
                { kit: '21',   name: 'TOP COV & MBOX SUPPORT CONNECTOR TERA', size: '', qty: 6 * moduleCount, coating: coatFrame(6 * moduleCount) }
            ] : (isMuse ? [
                { kit: '13',   name: 'INSTALLATION BRACKET MUSE 120X133.5', size: '', qty: moduleCount + 1, coating: coatFrame(moduleCount + 1) },
                { kit: '14',   name: 'HANG BRACKET KIT MUSE', size: '', qty: hangBracketQty, coating: coatFrame(hangBracketQty) },
                { kit: '14D',  name: 'DOUBLE HANG BRACKET KIT MUSE', size: '', qty: doubleHangBracketQty, coating: coatFrame(doubleHangBracketQty) },
                { kit: '16',   name: 'GUIDE FRONT CAP KIT MUSE', size: '', qty: hangBracketQty, coating: coatFrame(hangBracketQty) },
                { kit: '15',   name: 'GUIDE REAR CAP KIT MUSE', size: '', qty: hangBracketQty, coating: coatFrame(hangBracketQty) },
                { kit: '19',   name: `${postBaseType} COLUMN CONNECTOR`, size: '', qty: frontPostQty, coating: coatFrame(frontPostQty) },
                { kit: '20B',  name: `${postBaseType} FLOOR INSTALLATION BASE`, size: '', qty: frontPostQty, coating: coatFrame(frontPostQty) },
                { kit: '21',   name: 'TOP COV & MBOX SUPPORT CONNECTOR MUSE', size: '', qty: 4 * moduleCount, coating: coatFrame(4 * moduleCount) }
            ] : (isIzi ? [
                { kit: '13',   name: 'INSTALLATION BRACKET iZi 120X133.5', size: iziProjectionType === 'WALL BRACKET' ? 'WALL BRK' : 'NOT USED', qty: iziInstallBrkQty, coating: coatFrame(iziInstallBrkQty) },
                { kit: '14',   name: 'HANG BRACKET KIT iZi', size: iziProjectionType === 'WALL BRACKET' ? 'WALL BRK' : 'NOT USED', qty: iziInstallBrkQty, coating: coatFrame(iziInstallBrkQty) },
                { kit: '16',   name: 'GUIDE FRONT CAP KIT iZi', size: '', qty: moduleCount + 1, coating: coatFrame(moduleCount + 1) },
                { kit: '15',   name: 'GUIDE REAR CAP KIT iZi', size: '', qty: moduleCount + 1, coating: coatFrame(moduleCount + 1) },
                { kit: '21',   name: 'TOP COV & MBOX SUPPORT CONNECTOR iZi', size: '', qty: 4 * moduleCount, coating: coatFrame(4 * moduleCount) },
                { kit: '-',    name: 'HANG SUPPORT KIT', size: '', qty: hangKitQty, coating: coatFrame(hangKitQty) }
            ] : [
                { kit: '13',   name: isCantilever ? 'INSTALLATION BRACKET TERA 120X133.5' : 'INSTALLATION BRACKET TERA', size: '', qty: moduleCount + 1, coating: coatFrame(moduleCount + 1) },
                { kit: '14',   name: 'HANG BRACKET KIT TERA (KEYWAY, BOLTS SET)', size: '', qty: hangBracketQty, coating: coatFrame(hangBracketQty) },
                { kit: '14D',  name: 'DOUBLE HANG BRACKET KIT TERA', size: '', qty: doubleHangBracketQty, coating: coatFrame(doubleHangBracketQty) },
                { kit: '16',   name: 'GUIDE FRONT CAP KIT TERA', size: '', qty: hangBracketQty, coating: coatFrame(hangBracketQty) },
                { kit: '15',   name: 'GUIDE REAR CAP KIT TERA', size: '', qty: hangBracketQty, coating: coatFrame(hangBracketQty) },
                ...(!isCantilever ? [
                    { kit: '17',   name: 'FRONT RAFTER END CAP (L-R)', size: '', qty: 1, coating: coatFrame(1) },
                    { kit: '18',   name: `FRONT RAFTER CONNECTOR TERA (${effectiveConnectorBracketLabel})`, size: '', qty: frontRafterConnQty, coating: coatFrame(frontRafterConnQty) },
                    { kit: '19',   name: `${postBaseType} COLUMN CONNECTOR`, size: '', qty: frontPostQty, coating: coatFrame(frontPostQty) },
                    { kit: '20B',  name: `${postBaseType} FLOOR INSTALLATION BASE`, size: '', qty: frontPostQty, coating: coatFrame(frontPostQty) }
                ] : []),
                { kit: '21',   name: 'TOP COV & MBOX SUPPORT CONNECTOR TERA', size: '', qty: (isFreestanding ? 6 : 4) * moduleCount, coating: coatFrame((isFreestanding ? 6 : 4) * moduleCount) }
            ]))),
            ...(!isNoFrontFrame && !isMuse ? [
                { kit: '22',   name: 'GUTTER RING', size: '', qty: 2, coating: '' }
            ] : []),
            { kit: '23-1', name: 'JOINT KIT MIDDLE SUPPORT BAR (NEW LED)', size: '', qty: jointMidLedQty, coating: '' },
            { kit: '23',   name: 'JOINT KIT MIDDLE SUPPORT BAR', size: '', qty: jointMidStdQty, coating: '' },
            { kit: '24',   name: 'JOINT KIT PULLER BAR', size: '', qty: 2 * (moduleCount - 1), coating: '' },
            ...(!isNoFrontFrame && !isMuse ? [
                { kit: '26',   name: 'JOINT PLATE KIT OF FRONT RAFTER BAR', size: '', qty: gutter2Qty, coating: '' }
            ] : []),
            ...(isCantilever ? [
                { kit: 'CT',   name: 'CANTILEVER BRACKET TOP (CUSTOM ORDER)', size: '', qty: cantileverTopBrkQty, coating: coatFrame(cantileverTopBrkQty) },
                { kit: 'CB',   name: 'CANTILEVER BRACKET BOTTOM (CUSTOM ORDER)', size: '', qty: cantileverBotBrkQty, coating: coatFrame(cantileverBotBrkQty) }
            ] : []),
            ...(isFreestanding ? [{ kit: 'FS', name: 'BACK POST BASE AND BEAM BRACKET SET', size: '100×100 STEEL', qty: `${backPostQty} SET`, numQty: backPostQty, coating: coatFrame(backPostQty) }] : []),
            { kit: '28',   name: 'MOTORBOX', size: `${motorBrand} ${motorSize}NM`, qty: isDualMotor ? 2 : 1, coating: '' },
            { kit: '37',   name: 'TOP COVER', size: `${topCoverSize} MM`, qty: topCoverQty, coating: coatFrame(topCoverQty) },
            { kit: '38',   name: 'SCREW WITH GASKET FOR TOP COVER', size: '', qty: topCoverScrewsQty, coating: '' },
            ...(!isNoFrontFrame ? [
                { kit: '44',   name: isHalo ? 'SIDE RAFTER CONNECTOR FOR COLUMN' : (isHarbour ? `SIDE RAFTER BRACKET / SUPPORT BRACKET (${harbourSideRafterBase})` : 'SIDE RAFTER CONNECTOR'), size: '', qty: sideRafterConnQty, coating: coatFrame(sideRafterConnQty) },
                ...(isHalo && sideRafterQty > 0 ? [
                    {
                        kit: 'SB',
                        name: harbourSideRafterBase === "'U' SIDE RAFTER BRACKET"
                            ? "SIDE RAFTER SUPPORT BASE ('U' SIDE RAFTER BRACKET)"
                            : 'SIDE RAFTER SUPPORT TOP BRACKET (SIDE RAFTER BRACKET)',
                        size: '',
                        qty: sideRafterQty * 2,
                        coating: coatFrame(sideRafterQty * 2)
                    }
                ] : []),
                ...(!isHarbour ? [{ kit: '-', name: 'STOPPER BRACKET', size: '', qty: stopperQty, coating: coatFrame(stopperQty) }] : [])
            ] : (isCantilever ? [
                { kit: '-',    name: 'STOPPER BRACKET', size: '', qty: stopperQty, coating: coatFrame(stopperQty) }
            ] : [])),
            ...(louverBracketQty > 0 ? [
                { kit: '-',    name: 'LOUVER BRACKET', size: 'TRIPLE EXTRA SUP', qty: louverBracketQty, coating: coatFabricSup(louverBracketQty) }
            ] : [])
        ];

        // LED Covers, Reflectors & Drivers in Page 3 Accessories
        const ledCoverTypeLabel = isMaxiMid ? '(WHOLE STRIP TYPE)' : '(UNI LED TYPE)';
        if (hasMidLed) {
            if (moduleCount === 1) {
                accessoriesAll.push({ kit: 'LED', name: `LED MODULE COVER ${ledCoverTypeLabel}`, size: `${ledModuleCoverLeft} MM`, qty: ledModuleCoverBayQty, coating: '' });
            } else if (moduleCount === 2) {
                accessoriesAll.push({ kit: 'LED', name: `LED MODULE COVER - LEFT ${ledCoverTypeLabel}`, size: `${ledModuleCoverLeft} MM`, qty: ledModuleCoverBayQty, coating: '' });
                accessoriesAll.push({ kit: 'LED', name: `LED MODULE COVER - RIGHT ${ledCoverTypeLabel}`, size: `${ledModuleCoverRight} MM`, qty: ledModuleCoverBayQty, coating: '' });
            } else {
                accessoriesAll.push({ kit: 'LED', name: `LED MODULE COVER - LEFT ${ledCoverTypeLabel}`, size: `${ledModuleCoverLeft} MM`, qty: ledModuleCoverBayQty, coating: '' });
                accessoriesAll.push({ kit: 'LED', name: `LED MODULE COVER - MID ${ledCoverTypeLabel}`, size: `${ledModuleCoverMid} MM`, qty: ledModuleCoverBayQty, coating: '' });
                accessoriesAll.push({ kit: 'LED', name: `LED MODULE COVER - RIGHT ${ledCoverTypeLabel}`, size: `${ledModuleCoverRight} MM`, qty: ledModuleCoverBayQty, coating: '' });
            }
            if (isUniMid) {
                accessoriesAll.push({ kit: 'LED', name: 'NEW LED REFLECTOR FOR UNI LED', size: '', qty: uniReflectorQty, coating: '' });
            }
        }
        accessoriesAll.push({ kit: 'LED', name: 'LIGHT BOX', size: '', qty: lightBoxQty, coating: '' });
        accessoriesAll.push({
            kit: 'LED',
            name: `${dimmerMode} LIGHT DRIVER FOR MIDDLE LED`,
            size: hasMidLed ? `${midLedDriverSpec}${isMaxiMid ? ` (${maxiMidWatt}W)` : ` (${uniLedMode})`}` : '-',
            qty: hasMidLed ? 1 : 0,
            coating: ''
        });
        if (!isNoFrontFrame && (!isMuse || hasGutterLed)) {
            accessoriesAll.push({
                kit: 'LED',
                name: `${dimmerMode} LIGHT DRIVER FOR GUTTER LED`,
                size: hasGutterLed ? `${gutterLedDriverSpec} (${gutterLedWatt}W)` : '-',
                qty: hasGutterLed ? 1 : 0,
                coating: ''
            });
        }

        // Apply live Settings #8 Work Direction Part Mappings (OZTECH PART)
        applyWdMappingRulesToList(accessoriesAll, 'OZTECH', 'PART', { pcColor: ozPcColor });

        const accHalf = Math.ceil(accessoriesAll.length / 2);
        const partLeft = accessoriesAll.slice(0, accHalf);
        const partRight = accessoriesAll.slice(accHalf);

        // =========================================================================
        // BUILD POWDER COATING ORDER LIST (Page 4)
        // =========================================================================
        const pcItems = [];
        if (pcYes) {
            profilesAll.forEach(p => {
                if (p.coating === 'YES') {
                    const qn = typeof p.numQty === 'number' ? p.numQty : (typeof p.qty === 'number' ? p.qty : parseInt(p.qty, 10) || 1);
                    if (qn > 0) {
                        pcItems.push({
                            item: p.name,
                            len: p.len ? (typeof p.len === 'number' ? `${p.len}MM` : String(p.len)) : '',
                            qty: typeof p.qty === 'string' && p.qty.includes('+') ? p.qty : qn
                        });
                    }
                }
            });
            accessoriesAll.forEach(a => {
                const aNum = typeof a.numQty === 'number' ? a.numQty : Number(a.qty);
                if (a.coating === 'YES' && aNum > 0) {
                    pcItems.push({
                        item: a.name,
                        len: a.size || '',
                        qty: typeof a.qty === 'string' && /SET/i.test(a.qty) ? a.qty : aNum
                    });
                }
            });
        }

        const systemTitle = isHalo
            ? `OZTECH HALO${isHaloPlus ? ' PLUS' : ''} ${moduleLabel} MODULE`
            : (isHarbour
                ? `OZTECH HARBOUR${isHarbourPlus ? ' PLUS' : ''} ${moduleLabel} MODULE`
                : (isMuse
                    ? `OZTECH MUSE ${moduleLabel} MODULE`
                    : (isIzi
                        ? `OZTECH iZi ${moduleLabel} MODULE`
                        : (isCantilever
                            ? `OZTECH ${isAristoModel ? 'ARISTO' : 'TERA'} ${moduleLabel} MODULE CANTILEVER`
                            : (isFreestanding
                                ? `OZTECH ${isAristoSystem ? 'ARISTO' : 'TERA'} FREESTANDING ${moduleLabel} MODULE`
                                : `OZTECH ${isAristoSystem ? 'ARISTO' : 'TERA'} ${moduleLabel} MODULE`)))));

        return {
            moduleLabel,
            moduleCount,
            isHalo,
            isHaloPlus,
            haloRafterType,
            haloProfileWarn,
            recommendedBackHeight,
            isHarbour,
            isHarbourPlus,
            harbourRafterType,
            harbourAristoWarn,
            radiusMm,
            rafterHeightMm,
            rafterDropMm,
            topHeightMm,
            harbourSideGapsCount,
            harbourCenterPattern,
            harbourSideRafterBase,
            isMuse,
            museProjWarn,
            louverBracketQty,
            isIzi,
            iziProjectionType,
            iziProjDeduct,
            iziInstallBrkQty,
            hangKitQty,
            isFreestanding,
            isCantilever,
            structureType,
            effProjMm,
            systemTitle,
            isAristoModel,
            isAristoRafter,
            isAristoSystem,
            aristoMustWarn,
            cantileverReinfWarn,
            cantileverRodSize,
            cantileverBarQty,
            cantileverTopBrkQty,
            cantileverBotBrkQty,
            systemSeries: isHalo ? (isHaloPlus ? 'HALO+' : 'HALO') : (isHarbour ? (isHarbourPlus ? 'HARBOUR+' : 'HARBOUR') : (isMuse ? 'MUSE' : (isIzi ? 'iZi' : (isAristoSystem ? 'ARISTO' : 'TERA')))),
            backPostLen,
            backPostQty,
            backBeams,
            effectiveConnectorBracketLabel,
            widthMm,
            projMm,
            backHeightMm,
            frontHeightMm,
            sideRafterLen,
            sideRafterQty,
            sideRafterSupLen,
            sideRafterSupportQty,
            ledType,
            hasMidLed,
            isMaxiMid,
            isUniMid,
            hasGutterLed,
            hasAnyLed,
            dimmerMode,
            uniLedMode,
            ledLines,
            ledPosText,
            ledDistanceWarn,
            maxiMidWatt,
            gutterLedWatt,
            midLedDriverSpec,
            gutterLedDriverSpec,
            midLedDriverWarn480,
            gutterType,
            bracketType,
            isSpecialBracket,
            isLBracket,
            addMiddleBar,
            extraTopSupportLines,
            backFlapRemove,
            overhangYesNo,
            overhangLeftMm,
            overhangRightMm,
            sysWidth,
            moduleEven,
            w1Disp,
            w2Disp,
            w3Disp,
            moduleSumMismatch,
            mod1Clear: Math.round(mod1Clear),
            mod2Clear: Math.round(mod2Clear),
            mod3Clear: Math.round(mod3Clear),
            barLeft: barLeftInt,
            barMid: barMidInt,
            barRight: barRightInt,
            postSizeReduce,
            postQtyReduce,
            doubleHangBracketQty,
            couplingProfile,
            postBaseType,
            pcScope,
            opSide,
            motorBrand,
            motorSize,
            autoMotorSize,
            isDualMotor,
            angleDeg,
            cosVal: Number(cosVal.toFixed(3)),
            tanVal: Number(tanVal.toFixed(3)),
            inclPct,
            recommendedAngle,
            checkAngleWarn,
            rafterLen,
            rafterQty,
            midBarCount,
            midBarGap,
            fabricWidth,
            fabricLength,
            fabGapMid,
            fabGapTop,
            fabGapBottom,
            weightBarLen,
            gutter1Len,
            gutter1Qty,
            gutter2Len,
            gutter2Qty,
            frontPostLen,
            frontPostQty,
            beltName,
            beltSize,
            topCoverSize,
            topCoverQty,
            topCoverScrewsQty,
            transmissionBars,
            profileLeft,
            profileRight,
            partLeft,
            partRight,
            pcItems
        };
    }

    function deriveWorkDirectionData(job, order = null, itemObj = null) {
        const resolvedOrder = resolveLinkedOrder(job, order);
        const ord = resolvedOrder || order || job || {};
        const spec = itemObj
            || (Array.isArray(ord.items) && job?.item_index !== undefined ? ord.items[job.item_index] : null)
            || job
            || ord;

        const ov = (job && job.wd_overrides && typeof job.wd_overrides === 'object') ? job.wd_overrides : {};

        const prodCode = String(spec.product_code || job?.product_code || ord.product_code || 'FAA').trim();
        const rawModel = String(spec.product_model || job?.product_model || ord.product_model || prodCode).trim();
        const isLouvreFlex = /louvre\s*flex/i.test(rawModel) || (prodCode.toLowerCase() === 'louvre' && /flex/i.test(rawModel));
        const isGrandLouvre = !isLouvreFlex && (/grand\s*louvre/i.test(rawModel) || (prodCode.toLowerCase() === 'louvre' && /grand/i.test(rawModel)));
        const isTruScreen = prodCode.toUpperCase() === 'TRUSCREEN' || /tru\s*screen/i.test(rawModel);
        const isOztechHalo = prodCode.toUpperCase() === 'OZTECH' && /halo/i.test(rawModel) && !/(cantilever|free[\s-]*stand|plaza)/i.test(rawModel);
        const isOztechHarbour = !isOztechHalo && prodCode.toUpperCase() === 'OZTECH' && /harbour/i.test(rawModel);
        const isOztechMuse = !isOztechHalo && !isOztechHarbour && prodCode.toUpperCase() === 'OZTECH' && /muse/i.test(rawModel);
        const isOztechIzi = !isOztechHalo && !isOztechHarbour && !isOztechMuse && prodCode.toUpperCase() === 'OZTECH' && /izi/i.test(rawModel) && !/slope/i.test(rawModel);
        const isOztechTera = prodCode.toUpperCase() === 'OZTECH' && (/(tera|aristo)/i.test(rawModel) || isOztechIzi || isOztechMuse || isOztechHarbour || isOztechHalo);
        const isKompakt = /kompakt/i.test(rawModel);
        const isMillennium = /millennium/i.test(rawModel);
        const isTitanOpen = /titan/i.test(rawModel) && /\bopen\b/i.test(rawModel);
        const isTitanTrendy = /titan/i.test(rawModel) && /\btrendy\b/i.test(rawModel);
        const isTitanSeries = isTitanOpen || isTitanTrendy || /\btitan\b/i.test(rawModel);
        const isFamilyBasic = /\bbasic\b/i.test(rawModel);
        const isFamilyFlex = !isLouvreFlex && /\bflex\b/i.test(rawModel);
        const isFamilyComplete = /family/i.test(rawModel) && !isKompakt && !isFamilyBasic && !isFamilyFlex && !isMillennium && !isTitanSeries && !isLouvreFlex;
        const isKit = rawModel.toUpperCase().includes('(KIT)') || String(spec.fabric_spec || '').includes('KIT Only') || ord.order_kind === 'kit_only';

        let titleBanner = `${rawModel.toUpperCase()} WORK DIRECTION`;
        if (isLouvreFlex) {
            titleBanner = `LOUVRE FLEX WORK DIRECTION`;
        } else if (isGrandLouvre) {
            titleBanner = `GRAND LOUVRE SINGLE MODULE`;
        } else if (isTruScreen) {
            titleBanner = `TRUSCREEN WORK DIRECTION`;
        } else if (isMillennium) {
            titleBanner = `MILLENNIUM ${isKit ? 'KIT' : 'COMPLETE'} WORK DIRECTION`;
        } else if (isTitanOpen) {
            titleBanner = `TITAN OPEN ${isKit ? 'KIT' : 'COMPLETE'} WORK DIRECTION`;
        } else if (isTitanTrendy) {
            titleBanner = `TITAN TRENDY ${isKit ? 'KIT' : 'COMPLETE'} WORK DIRECTION`;
        } else if (isFamilyBasic) {
            titleBanner = `FAMILY BASIC ${isKit ? 'KIT' : 'COMPLETE'} WORK DIRECTION`;
        } else if (isFamilyFlex) {
            titleBanner = `FAMILY FLEX ${isKit ? 'KIT' : 'COMPLETE'} WORK DIRECTION`;
        } else if (isFamilyComplete) {
            titleBanner = `FAMILY ${isKit ? 'KIT' : 'COMPLETE'} WORK DIRECTION`;
        } else if (prodCode === 'FAA' && !titleBanner.includes('COMPLETE') && !titleBanner.includes('KIT')) {
            titleBanner = `${rawModel.replace(/\s*-\s*/g, ' ').toUpperCase()} ${isKit ? 'KIT' : 'COMPLETE'} WORK DIRECTION`;
        }
        const pcOrderTitle = titleBanner.replace(/\s*WORK DIRECTION$/i, '');

        const widthMm = Math.max(100, Math.round(Number(spec.width_mm || job?.width_mm || ord.width_mm) || 3560));
        const projMm = Math.max(100, Math.round(Number(spec.drop_mm || job?.drop_mm || ord.drop_mm) || 2600));
        const qty = Math.max(1, parseInt(spec.qty || job?.qty || ord.qty, 10) || 1);

        // Arm / Height / Overhang third-column metric
        let thirdColHeader = 'ARM SIZE';
        let thirdColVal = `${Math.max(0, projMm - 100)}MM`;
        if (prodCode === 'FAA') {
            const armMm = spec.arm_length_mm || job?.arm_length_mm || Math.max(0, projMm - 100);
            thirdColHeader = 'ARM SIZE';
            thirdColVal = `${armMm}MM`;
        } else if (prodCode === 'OZTECH') {
            thirdColHeader = 'HEIGHT / O.H';
            const parts = [
                spec.height_summary || job?.height_summary || '',
                spec.overhang_summary || job?.overhang_summary || ''
            ].filter(Boolean);
            thirdColVal = parts.length ? parts.join(' | ').replace(/Height:\s*/i, 'H ') : '-';
        } else if (prodCode === 'Louvre') {
            thirdColHeader = 'HEIGHT';
            const hVal = spec.height_mm || job?.height_mm;
            thirdColVal = hVal ? `${hVal}MM` : '-';
        } else {
            thirdColHeader = 'DROP SPEC';
            thirdColVal = `${projMm}MM`;
        }

        const opSide = String(spec.control_side || job?.control_side || ord.control_side || 'Right').toUpperCase();
        const rawMotorStr = String(spec.motor_type || job?.motor_type || ord.motor_type || 'Motorised (Somfy)');
        const isManual = rawMotorStr.toLowerCase().includes('manual');
        const isSpring = rawMotorStr.toLowerCase().includes('spring');
        const opType = isManual ? ((isFamilyBasic || isFamilyComplete) ? 'Manual(Crank)' : 'Manual') : (isSpring ? 'Spring' : 'Motorised');

        let motorBrand = (isFamilyBasic || isFamilyComplete) && isManual ? '' : 'N/A';
        if (!isManual && !isSpring) {
            const mMatch = rawMotorStr.match(/\(([^)]+)\)/);
            motorBrand = (mMatch ? mMatch[1] : rawMotorStr.replace(/Motorised/i, '')).trim().toUpperCase();
            motorBrand = motorBrand.replace(/\s*\(INCLUDED\)/i, '').replace(/^CHANGE TO\s+/i, '').trim() || 'SOMFY';
        }

        const isTitanOpenOrTrendy = isTitanOpen || isTitanTrendy;
        const usesFamilyArmTable = isFamilyComplete || isFamilyBasic || isKompakt || isFamilyFlex || isTitanOpenOrTrendy || isTitanSeries;
        const armSpacing = (usesFamilyArmTable && typeof window !== 'undefined' && window.ERPFaaArmTable && typeof window.ERPFaaArmTable.lookup === 'function')
            ? window.ERPFaaArmTable.lookup(widthMm, projMm)
            : null;
        const armCount = armSpacing ? armSpacing.armCount : (widthMm > 6000 ? 3 : 2);
        const titanMotorSpec = (isTitanOpenOrTrendy && typeof window !== 'undefined' && window.ERPFaaArmTable && typeof window.ERPFaaArmTable.resolveTitanMotorAndTube === 'function')
            ? window.ERPFaaArmTable.resolveTitanMotorAndTube(armCount, projMm, isManual)
            : null;

        const motorSubType = ov.motorSubType ?? (isTitanOpenOrTrendy ? (/override/i.test(rawMotorStr) ? 'Override' : 'Normal') : (motorBrand.includes('SOMFY') ? 'RTS' : 'Normal'));
        const defaultMotorSize = isTitanOpenOrTrendy && titanMotorSpec
            ? titanMotorSpec.motorSizeStr
            : (isManual
                ? (isFamilyBasic ? '0NM' : (isFamilyComplete ? '' : 'N/A'))
                : ((isMillennium || isFamilyFlex || isFamilyComplete)
                    ? (projMm <= 2100 ? '30NM' : (projMm >= 3600 || widthMm > 5400 ? '50NM' : '40NM'))
                    : (widthMm > 5400 ? '50NM' : '40NM')));
        const motorSize = ov.motorSize ?? defaultMotorSize;
        const rollerTubeDia = ov.rollerTubeDia ?? (prodCode === 'OZTECH'
            ? '85mm'
            : (prodCode === 'Louvre'
                ? 'N/A'
                : (isTitanOpenOrTrendy && titanMotorSpec ? titanMotorSpec.rollerTubeDia : '78mm')));

        // LED indicators
        const ledRaw = String(spec.led_summary || job?.led_summary || ord.led_summary || '').toUpperCase();
        const hasValidLed = !/\(N\/A/i.test(ledRaw);
        let ledCol1Header = (isFamilyFlex || isFamilyComplete) ? 'ARM LED' : 'ARM-LED';
        let ledCol2Header = (isFamilyBasic || isFamilyComplete) ? 'LED' : (isFamilyFlex ? 'MAXI LED' : 'MAXI-LED');
        let ledCol1Val = 'NO';
        let ledCol2Val = (isFamilyBasic || isFamilyFlex || isFamilyComplete) ? 'No' : 'NO';
        if (prodCode === 'OZTECH') {
            ledCol1Header = 'MAIN-LED';
            ledCol2Header = 'GUTTER-LED';
            ledCol1Val = (hasValidLed && ledRaw.includes('UNILED')) ? 'UNILED' : ((hasValidLed && ledRaw.includes('MAXI')) ? 'MAXI' : 'NO');
            ledCol2Val = (hasValidLed && ledRaw.includes('GUTTER')) ? 'YES' : 'NO';
        } else if (prodCode === 'Louvre') {
            ledCol1Header = 'GUTTER-LED';
            ledCol2Header = 'DIMMER';
            ledCol1Val = (hasValidLed && ledRaw.includes('GUTTER')) ? 'YES' : 'NO';
            ledCol2Val = ((hasValidLed && ledRaw.includes('DIMMER')) || String(spec.sensors_summary || '').toUpperCase().includes('DIMMER')) ? 'YES' : 'NO';
        } else {
            ledCol1Val = (hasValidLed && ledRaw.includes('ARM')) ? 'YES' : 'NO';
            ledCol2Val = (hasValidLed && ledRaw.includes('MAXI')) ? 'YES' : ((isFamilyBasic || isFamilyFlex || isFamilyComplete) ? 'No' : 'NO');
        }
        const isMaxiLed = prodCode === 'OZTECH' ? ledCol1Val === 'MAXI' : (prodCode !== 'Louvre' && ledCol2Val === 'YES');
        const isFaaDualLed = prodCode === 'FAA' && ledCol1Val === 'YES' && ledCol2Val === 'YES';
        const isFaaExtraLightBox = isFaaDualLed && (
            /BECKER|SOMFY/i.test(motorBrand) || /LIGHT\s*BOX/i.test(ledRaw)
        );

        // Powder Coat fields (Never include price/surcharge % on Work Direction)
        // Note: Millennium profiles (FA-PKO-A10~A13-5.8MF) & LED BAR (FA-PKO-A17-8MF) are Mill Finish only and always require Powder Coating
        const rawFrameColor = stripPriceInfo(spec.frame_color || job?.frame_color || ord.frame_color || 'White');
        const isDefaultWhite = /^white$/i.test(rawFrameColor);
        const pcApplied = ov.pcApplied ?? ((isDefaultWhite && !isMaxiLed && !isMillennium && !isFamilyBasic) ? 'NO' : 'YES');
        const defaultPcType = isFamilyBasic && isDefaultWhite && !isMaxiLed
            ? 'Part Only'
            : (rawFrameColor.toUpperCase().includes('FRAME ONLY') ? 'FRAME' : 'FULL');
        const pcType = ov.pcType ?? defaultPcType;
        const pcColor = stripPriceInfo(ov.pcColor ?? rawFrameColor);
        const defaultPcLocation = (isFamilyBasic && isDefaultWhite && !isMaxiLed) ? 'In stock' : 'KDL or ROPC';
        const pcLocation = ov.pcLocation ?? defaultPcLocation;
        const crankHandleLen = ov.crankHandleLen ?? '1.5';
        const crankHandleQty = ov.crankHandleQty ?? '1';
        const combinedOptText = `${spec.notes || ''} ${spec.brackets_summary || ''} ${spec.sensors_summary || ''} ${ord.notes || ''}`;
        const hoodOption = ov.hoodOption ?? (/hood/i.test(combinedOptText) ? 'YES' : 'NO');
        const rawFabricTray = (spec.fabric_tray !== undefined && spec.fabric_tray !== null && spec.fabric_tray !== '')
            ? spec.fabric_tray
            : ((job?.fabric_tray !== undefined && job?.fabric_tray !== null && job?.fabric_tray !== '')
                ? job.fabric_tray
                : (ord.fabric_tray || ''));
        const savedFabricTray = String(rawFabricTray).trim().toLowerCase();
        const defaultTrayOption = (savedFabricTray === 'yes' || savedFabricTray === 'full' || savedFabricTray === 'true')
            ? 'FULL'
            : ((savedFabricTray === 'no' || savedFabricTray === 'none' || savedFabricTray === 'default' || savedFabricTray === 'false')
                ? 'DEFAULT'
                : (/fabric\s*tray|full\s*tray/i.test(combinedOptText) ? 'FULL' : 'DEFAULT'));
        const trayOption = ov.trayOption ?? defaultTrayOption;

        // Fabric & Cutting Engineering Formulas (Matched to Kompakt-C, Millennium, Family Basic, Family Flex & Family Complete PDFs; zero price data)
        const rawFabric = String(spec.fabric_spec || job?.fabric_spec || ord.fabric_spec || 'Solscape').trim();
        const cleanFabricName = stripPriceInfo(rawFabric);
        const isNoSkin = isKit || prodCode === 'Louvre' || /no fabric/i.test(cleanFabricName);

        const hasValance = Boolean(
            spec.valance_enabled || job?.valance_enabled
            || ((spec.valance_type || job?.valance_type) && (spec.valance_type || job?.valance_type) !== 'No Valance')
        );
        const rawValLen = String(spec.valance_length_mm || job?.valance_length_mm || '').trim();
        const valanceType = ov.valanceType ?? (hasValance ? (spec.valance_type || job?.valance_type || 'Straight') : 'No Valance');
        const valanceSize = ov.valanceSize ?? (hasValance
            ? (rawValLen ? ((isFamilyBasic || isFamilyFlex || isFamilyComplete) ? rawValLen.replace(/mm$/i, '') : (/\d$/.test(rawValLen) ? `${rawValLen}MM` : rawValLen)) : ((isFamilyBasic || isFamilyFlex || isFamilyComplete) ? '180' : '180MM'))
            : (isMillennium ? '0' : ''));
        const stripePlain = ov.stripePlain ?? (isMillennium ? 'PLAIN' : '');

        const fabricRollWidth = prodCode === 'OZTECH' ? 3000 : 1200;
        // Titan Open / Trendy motor deduction from FOLDING ARM OPEN/TRENDY.xlsm (Y168:Z172 & U147: GSW Manual = KOREAN 55, SOMFY = 50, ALPHA/BECKER = 44)
        const titanMotorDeduct = isManual ? 55 : (motorBrand.includes('SOMFY') ? 50 : 44);
        const titanIsOverride = /override/i.test(String(motorSubType || ''));
        const tubeLengthMm = isTitanOpenOrTrendy
            ? (titanIsOverride ? Math.max(100, widthMm - 148) : Math.max(100, widthMm - 89 - titanMotorDeduct))
            : (isFamilyComplete
                ? Math.max(100, widthMm - 149)
                : (isMillennium
                    ? Math.max(100, widthMm - 148)
                    : (isKompakt
                        ? Math.max(100, widthMm - 139)
                        : (isFamilyBasic
                            ? Math.max(100, widthMm - 133)
                            : (prodCode === 'FAA'
                                ? Math.max(100, widthMm - 133)
                                : (prodCode === 'TruScreen' || prodCode === 'Genius' || prodCode === 'WA'
                                    ? Math.max(100, widthMm - 68)
                                    : Math.max(100, widthMm - 40)))))));

        const skinWidthMm = isNoSkin
            ? 0
            : (isTitanOpenOrTrendy
                ? Math.max(100, widthMm - 109 - titanMotorDeduct)
                : (isMillennium
                    ? Math.max(100, widthMm - 168)
                    : (isFamilyComplete
                        ? Math.max(100, widthMm - 160)
                        : (isKompakt
                            ? Math.max(100, widthMm - 159)
                            : (isFamilyBasic
                                ? Math.max(100, widthMm - 153)
                                : (prodCode === 'FAA' ? Math.max(100, widthMm - 153) : Math.max(100, widthMm - 82)))))));
        const skinLengthMm = isNoSkin
            ? 0
            : (isTitanOpenOrTrendy ? (projMm === 4100 ? 4100 : (projMm + 200)) : (projMm + 200));
        const valNumMm = parseInt(String(valanceSize || '').replace(/\D/g, ''), 10) || 180;
        const valanceCutAdd = hasValance
            ? ((isFamilyComplete || isTitanOpenOrTrendy)
                ? (valNumMm === 180 ? 200 : valNumMm + 50)
                : ((isFamilyBasic || isFamilyFlex) ? 200 : 0))
            : 0;
        const cutLengthMm = isNoSkin ? 0 : (skinLengthMm + 100 + valanceCutAdd);

        let fullWidthCountStr = '-';
        let cutWidthStr = '-';
        let totalLengthStr = '-';
        if (!isNoSkin && skinWidthMm > 0) {
            const numDrops = Math.max(1, Math.ceil(skinWidthMm / fabricRollWidth));
            if (numDrops === 1) {
                fullWidthCountStr = '0';
                cutWidthStr = `${skinWidthMm}mm X 1 Width`;
            } else {
                const fullCount = Math.max(0, numDrops - 2);
                const sideHemAdd = isFamilyComplete ? 96 : 90;
                // Verified against Kompakt (1173.5mm), Millennium (937.5mm), Family Basic (793mm), Family Flex (1021mm) & Family Complete (805.5mm)
                const sideCutWidth = Math.round(((skinWidthMm + (numDrops - 1) * 25 + sideHemAdd - (fullCount * fabricRollWidth)) / 2) * 10) / 10;
                fullWidthCountStr = String(fullCount);
                cutWidthStr = `${sideCutWidth}mm X 2 Widths`;
            }
            const totalMeters = (numDrops * cutLengthMm / 1000).toFixed(1);
            totalLengthStr = `${totalMeters}M`;
        }

        // Options 1 ~ 5 pre-populated from sensors, brackets, overhang, height (stripped of any price data)
        const autoOptions = [];
        const sensorsStr = String(spec.sensors_summary || job?.sensors_summary || ord.sensors_summary || '').trim();
        if (sensorsStr) {
            sensorsStr.split(',').map(s => stripPriceInfo(s)).filter(Boolean).forEach(s => autoOptions.push(s));
        }
        const bracketsStr = String(spec.brackets_summary || job?.brackets_summary || ord.brackets_summary || '').trim();
        if (bracketsStr) {
            bracketsStr.split(',').map(s => stripPriceInfo(s)).filter(Boolean).forEach(s => autoOptions.push(s));
        }
        if (ledRaw && ledRaw !== 'NO LED' && ledRaw !== 'NONE') {
            autoOptions.push(`LED: ${stripPriceInfo(spec.led_summary || job?.led_summary || ord.led_summary)}`);
            if (isFaaExtraLightBox && !/LIGHT\s*BOX/i.test(ledRaw)) {
                autoOptions.push('EXTRA LIGHT BOX REQUIRED (ARM + MAXI LED)');
            }
        }
        if (hasValance) {
            autoOptions.push(`Valance: ${valanceType} (${valanceSize})`);
        }
        if (spec.overhang_summary || job?.overhang_summary) {
            autoOptions.push(stripPriceInfo(spec.overhang_summary || job?.overhang_summary));
        }
        if (spec.height_summary || job?.height_summary) {
            autoOptions.push(stripPriceInfo(spec.height_summary || job?.height_summary));
        }
        const options5 = [0, 1, 2, 3, 4].map(idx => stripPriceInfo(ov[`option${idx + 1}`] !== undefined ? ov[`option${idx + 1}`] : (autoOptions[idx] || '')));

        // Dispatch & Assemble Info
        const savedDispRaw = String(ord.dispatch_type || job?.dispatch_type || spec.dispatch_type || '').trim();
        const mappedDisp = /pick/i.test(savedDispRaw)
            ? 'Pick-up'
            : (/deliv/i.test(savedDispRaw) ? 'Delivery' : (ord.ship_to ? 'Delivery' : 'Pick-up'));
        const dispatchType = ov.dispatchType ?? mappedDisp;
        const isFaaProd = prodCode.toUpperCase() === 'FAA';
        const defaultDispatchNote = (isFaaProd && dispatchType === 'Delivery')
            ? (widthMm >= 6000 ? 'Cardboard + Timber base' : ((isMillennium || isFamilyBasic || isFamilyFlex || isFamilyComplete || isTitanOpenOrTrendy) ? 'Cardboard Only' : 'Cardboard'))
            : ((isFamilyComplete || isTitanOpenOrTrendy) && dispatchType === 'Pick-up' ? 'Vinyl only' : '');
        const dispatchNote = stripPriceInfo(ov.dispatchNote ?? defaultDispatchNote);
        const armBracketPos = ov.armBracketPos ?? (armSpacing
            ? `${armSpacing.posC}MM`
            : (isFamilyBasic ? '100MM' : (isFamilyComplete ? '700MM' : ((isMillennium || isFamilyFlex || isKompakt) ? '800MM' : '200MM'))));

        const stdBracketQty = Math.max(2, Math.ceil(widthMm / 1200));
        const basicTrayHoodQty = Math.max(2, Math.floor(widthMm / 1000));
        const flexTrayHoodQty = Math.max(2, Math.floor(widthMm / 1125));
        const familyTrayHoodQty = Math.max(2, Math.floor(widthMm / 1000));
        const millenniumDefaultWallBracketQty = Math.max(2, Math.ceil(widthMm / 1500));
        // Titan Open / Trendy (FOLDING ARM OPEN/TRENDY.xlsm): TABLES!AA = ROUNDDOWN((widthBucket - 2000)/1220, 0) + 2; D176 = IF(W<=2800, 2, ROUNDUP(W/1500, 0) + 1)
        const titanWidthBucket = Math.ceil(widthMm / 100) * 100;
        const titanHoodBracketQty = Math.max(2, Math.floor((titanWidthBucket - 2000) / 1220) + 2);
        const titanHoodSpacingMm = Math.round(titanWidthBucket / (titanHoodBracketQty + 1));
        const titanDefaultWallBracketQty = widthMm <= 2800 ? 2 : (Math.ceil(widthMm / 1500) + 1);
        const titanOpSideDist = titanMotorDeduct - 9; // ALPHA/BECKER: 35, SOMFY: 41, KOREAN: 46
        const titanFabPosA = opSide === 'LEFT' ? String(titanOpSideDist) : '20';
        const titanFabPosB = opSide === 'RIGHT' ? String(titanOpSideDist) : '20';
        const titanWidthWarning = isTitanOpenOrTrendy
            ? ((armCount === 3 && projMm === 4100)
                ? 'WIDTH IS TOO WIDE FOR PROJECTION!!!'
                : (titanMotorSpec && widthMm < titanMotorSpec.minWidthMm ? `WIDTH IS TOO NARROW FOR PROJECTION!!!!! (MIN ${titanMotorSpec.minWidthMm}MM)` : ''))
            : '';
        const selectedBracketsArr = (Array.isArray(spec.selected_brackets) && spec.selected_brackets.length > 0)
            ? spec.selected_brackets
            : ((Array.isArray(job?.selected_brackets) && job.selected_brackets.length > 0)
                ? job.selected_brackets
                : (Array.isArray(ord.selected_brackets) ? ord.selected_brackets : []));

        const bracketQtyById = {};
        selectedBracketsArr.forEach(b => {
            const q = parseInt(b.qty, 10) || 0;
            if (b.id && q > 0) {
                bracketQtyById[b.id] = (bracketQtyById[b.id] || 0) + q;
            }
        });

        // Fallback parser for brackets_summary when selected_brackets array is absent on older records
        if (Object.keys(bracketQtyById).length === 0 && bracketsStr) {
            bracketsStr.split(',').forEach(token => {
                const t = token.trim();
                if (!t) return;
                const qMatch = t.match(/[x×]\s*(\d+)\s*$/i);
                const q = qMatch ? (parseInt(qMatch[1], 10) || 1) : 1;
                const lower = t.toLowerCase();
                if (lower.includes('millennium wall')) bracketQtyById.millennium_wall_bracket = (bracketQtyById.millennium_wall_bracket || 0) + q;
                else if (lower.includes('wall mount bracket')) bracketQtyById.wall_mount_bracket = (bracketQtyById.wall_mount_bracket || 0) + q;
                else if (lower.includes('fascia rafter') && lower.includes('10')) bracketQtyById.fascia_rafter_10 = (bracketQtyById.fascia_rafter_10 || 0) + q;
                else if (lower.includes('fascia rafter')) bracketQtyById.fascia_rafter_22 = (bracketQtyById.fascia_rafter_22 || 0) + q;
                else if (lower.includes('under eave')) bracketQtyById.under_eave_rafter = (bracketQtyById.under_eave_rafter || 0) + q;
                else if (lower.includes('top mounting')) bracketQtyById.top_mounting_alu = (bracketQtyById.top_mounting_alu || 0) + q;
                else if (lower.includes('roof tile')) bracketQtyById.roof_tile_rafter = (bracketQtyById.roof_tile_rafter || 0) + q;
                else if (lower.includes('ceiling bracket')) bracketQtyById.genius_ceiling_bracket = (bracketQtyById.genius_ceiling_bracket || 0) + q;
            });
        }

        // Special Bracket mapping for the 4 designated Special Brackets:
        // FASCIA RAFTER BRACKET, UNDER EAVE RAFTER, TOP MOUNTING BRACKET, ROOF TILE BRACKET
        const specialBracketDefs = [
            { id: 'fascia_rafter_22', label: 'FASCIA RAFTER BRACKET (22°)' },
            { id: 'fascia_rafter_10', label: 'FASCIA RAFTER BRACKET (10°)' },
            { id: 'under_eave_rafter', label: 'UNDER EAVE RAFTER' },
            { id: 'top_mounting_alu', label: 'TOP MOUNTING BRACKET' },
            { id: 'roof_tile_rafter', label: 'ROOF TILE BRACKET' }
        ];
        const matchedSpecialBrackets = [];
        let specialBracketTotal = 0;
        specialBracketDefs.forEach(sb => {
            const q = Number(bracketQtyById[sb.id]) || 0;
            if (q > 0) {
                matchedSpecialBrackets.push({ id: sb.id, label: sb.label, qty: q });
                specialBracketTotal += q;
            }
        });

        const extraWallBracketQty = (Number(bracketQtyById.wall_mount_bracket) || 0) + (Number(bracketQtyById.millennium_wall_bracket) || 0);
        const wallBracketQty = (isTitanOpenOrTrendy
            ? titanDefaultWallBracketQty
            : (isMillennium ? millenniumDefaultWallBracketQty : stdBracketQty)) + extraWallBracketQty;
        const defaultSpecialBracketLabel = matchedSpecialBrackets.length === 0
            ? 'No'
            : (matchedSpecialBrackets.length === 1
                ? matchedSpecialBrackets[0].label
                : matchedSpecialBrackets.map(m => `${m.label} (${m.qty})`).join(', '));
        const specialBracketYesNo = (ov.specialBracketYesNo !== undefined && !(ov.specialBracketYesNo === 'Yes' && matchedSpecialBrackets.length > 0))
            ? stripPriceInfo(ov.specialBracketYesNo)
            : defaultSpecialBracketLabel;
        const specialBracketQty = ov.specialBracketQty ?? specialBracketTotal;

        // Profile Cuts (Page 3 & Page 5)
        const squareBarMm = isFamilyComplete ? Math.max(100, widthMm - 40) : Math.max(100, widthMm - 20);
        const frontProfileMm = isFamilyComplete
            ? Math.max(100, widthMm - 80)
            : ((isFamilyBasic || isFamilyFlex || isTitanOpenOrTrendy)
                ? Math.max(100, widthMm - 98)
                : (isMillennium ? Math.max(100, widthMm - 75) : Math.max(100, widthMm - 88)));
        const hoodProfileMm = isMillennium ? Math.max(100, widthMm - 35) : Math.max(100, widthMm - 40);
        const bottomProfileMm = (isFamilyBasic || isFamilyFlex || isFamilyComplete || isTitanOpenOrTrendy) ? 0 : (isMillennium ? Math.max(100, widthMm - 35) : Math.max(100, widthMm - 40));
        const trayProfileMm = isMillennium ? Math.max(100, widthMm - 35) : Math.max(100, widthMm - 40);
        const ledBarMm = Math.max(100, widthMm - 28);
        const kompaktSquareBar = isKompakt ? resolveKompaktSquareBarInfo(widthMm, pcColor, qty) : null;
        const kompaktFrontProfile = isKompakt ? resolveKompaktFrontProfileInfo(widthMm, pcColor, qty) : null;
        const kompaktHoodProfile = isKompakt ? resolveKompaktHoodProfileInfo(widthMm, pcColor, qty) : null;
        const kompaktBottomProfile = isKompakt ? resolveKompaktBottomProfileInfo(widthMm, pcColor, qty) : null;
        const kompaktTrayProfile = isKompakt ? resolveKompaktTrayProfileInfo(widthMm, pcColor, qty) : null;

        // Family, Family-Basic, Family-Flex, Titan Open & Titan Trendy cutting profile matching:
        // Square Bar: FA-PKO-A105 | Front Bar: FA-PKO-A1 | Hood: FA-PMA-A2 | Tray: FA-PMA-A3
        const isNonKompaktFamily = isFamilyComplete || isFamilyBasic || isFamilyFlex || isTitanOpenOrTrendy;
        const familySquareBar = isNonKompaktFamily
            ? resolveFamilySquareBarInfo(widthMm, pcColor, qty, isFamilyComplete ? 40 : 20)
            : null;
        const familyFrontProfile = isNonKompaktFamily
            ? resolveFamilyFrontProfileInfo(widthMm, pcColor, qty, isFamilyComplete ? 80 : 98)
            : null;
        const familyHoodProfile = (isFamilyBasic || isFamilyFlex || isTitanOpenOrTrendy || (isFamilyComplete && String(hoodOption || 'NO').toUpperCase() === 'YES'))
            ? resolveFamilyHoodProfileInfo(widthMm, pcColor, qty)
            : null;
        const familyTrayExplicitCut = (isFamilyComplete && String(trayOption || 'DEFAULT').toUpperCase() === 'DEFAULT') ? 200 : null;
        const familyTrayProfile = isNonKompaktFamily
            ? resolveFamilyTrayProfileInfo(widthMm, pcColor, qty, familyTrayExplicitCut)
            : null;

        const millenniumFrontProfile = isMillennium ? resolveMillenniumFrontProfileInfo(widthMm, pcColor, qty) : null;
        const millenniumTrayProfile = isMillennium ? resolveMillenniumTrayProfileInfo(widthMm, pcColor, qty) : null;
        const millenniumBottomProfile = isMillennium ? resolveMillenniumBottomProfileInfo(widthMm, pcColor, qty) : null;
        const millenniumHoodProfile = isMillennium ? resolveMillenniumHoodProfileInfo(widthMm, pcColor, qty) : null;
        const ledBarProfile = isMaxiLed ? resolveLedBarProfileInfo(widthMm, pcColor, qty) : null;
        const armLengthNum = prodCode === 'FAA' ? (spec.arm_length_mm || job?.arm_length_mm || Math.max(0, projMm - 100)) : projMm;

        // Folding Arm Part Code & Pair Deduction Rule:
        // - TITAN OPEN / TITAN TRENDY:                                  FA-PCH-A1-{LEN2}{COL2} (TITAN ARM)
        // - Family, Family Basic, Family Flex, Kompakt, Millennium:
        //   * Standard (No Arm LED):                                    FA-PCH-A2-{LEN2}{COL2} (FAMILY ARM)
        //   * Arm LED selected:                                         FA-PCH-A3-{LEN2}{COL2} (FAMILY ARM WITH LED)
        // - Managed in PAIRs: 2 arms = 1 pair, 3~4 arms = 2 pairs, 5~6 arms = 3 pairs -> Math.ceil(totalArms / 2)
        const isFamilyArmModel = isFamilyComplete || isFamilyBasic || isFamilyFlex || isKompakt || isMillennium;
        const isFaaHardwareModel = prodCode.toUpperCase() === 'FAA' || isFamilyArmModel || isTitanSeries;

        // Hardware / Bracket Part Code Resolution:
        // - 5-colour stocked parts (MF, WHITE, BLACK, CHARCOAL, WOODLAND GREY):
        //     Front Pole Bar Bracket: FA-BKO-A13-KI{COL}
        //     Roller Tube Bracket:    FA-BKO-A14-EA{COL}
        //     Tray Bracket:           FA-BKO-A16-EA{COL}
        //     Hood Bracket:           FA-BKO-A17-EA{COL}
        //     End Plate for Hood:     FA-PKO-A24-EA{COL} (Millennium: FA-PKO-A25-EAMF)
        //     Wall Bracket:           FA-BKO-A35-EA{COL} (Millennium: FA-BCH-A36-KIMF)
        // - MF-only stocked parts (always MF -> requires powder coating when qty > 0):
        //     Top Mount Bracket:                  FA-BKO-A37-EAMF
        //     22 Degree Rafter Bracket:           FA-BKO-A38-EAMF
        //     10 Degree Rafter Bracket:           FA-BKO-A39-EAMF
        //     Under Eave Mounting Rafter Bracket: FA-BKO-A40-EAMF
        //     Roof Tile Mounting Rafter Bracket:  FA-BKO-A41-EAMF
        const isCustomOthersHwColor = /^others\b/i.test(pcColor);
        let hwCol2 = 'MF';
        let hwFiveColorNeedsPc = true;
        if (!isCustomOthersHwColor) {
            if (/\bwhite\b|흰색|백색/i.test(pcColor) && !/off[\s-]*white|surfmist/i.test(pcColor)) {
                hwCol2 = 'WH';
                hwFiveColorNeedsPc = false;
            } else if (/\bblack\b|검은색|검정|블랙/i.test(pcColor)) {
                hwCol2 = 'BL';
                hwFiveColorNeedsPc = false;
            } else if (/\bcharcoal\b|차콜/i.test(pcColor)) {
                hwCol2 = 'CH';
                hwFiveColorNeedsPc = false;
            } else if (/woodland\s*gr[ea]y|우드랜드/i.test(pcColor)) {
                hwCol2 = 'WO';
                hwFiveColorNeedsPc = false;
            }
        }
        const hardwarePartCodes = isFaaHardwareModel ? {
            col2: hwCol2,
            fiveColorNeedsPc: hwFiveColorNeedsPc,
            frontPoleBar: `FA-BKO-A13-KI${hwCol2}`,
            rollerTube: `FA-BKO-A14-EA${hwCol2}`,
            tray: `FA-BKO-A16-EA${hwCol2}`,
            hood: `FA-BKO-A17-EA${hwCol2}`,
            endPlateHood: isMillennium ? 'FA-PKO-A25-EAMF' : `FA-PKO-A24-EA${hwCol2}`,
            endPlateHoodNeedsPc: isMillennium ? true : hwFiveColorNeedsPc,
            wallBracket: isMillennium ? 'FA-BCH-A36-KIMF' : `FA-BKO-A35-EA${hwCol2}`,
            wallBracketNeedsPc: isMillennium ? true : hwFiveColorNeedsPc,
            topMount: 'FA-BKO-A37-EAMF',
            rafter22: 'FA-BKO-A38-EAMF',
            rafter10: 'FA-BKO-A39-EAMF',
            underEave: 'FA-BKO-A40-EAMF',
            roofTile: 'FA-BKO-A41-EAMF'
        } : null;

        let foldingArmPart = null;
        if (isTitanSeries || isFamilyArmModel) {
            const isArmLedSelected = !isTitanSeries && ledCol1Val === 'YES';
            const armBaseCode = isTitanSeries
                ? 'FA-PCH-A1'
                : (isArmLedSelected ? 'FA-PCH-A3' : 'FA-PCH-A2');
            const rawArmLen = Number(armLengthNum) || 2500;
            let stockArmLenMm = 2500;
            if (rawArmLen <= 1750) stockArmLenMm = 1500;
            else if (rawArmLen <= 2250) stockArmLenMm = 2000;
            else if (rawArmLen <= 2750) stockArmLenMm = 2500;
            else stockArmLenMm = 3000;
            const size2 = String(stockArmLenMm).slice(0, 2);

            const isCustomOthersColor = /^others\b/i.test(pcColor);
            let col2 = 'WH';
            let stockColName = 'WHITE';
            if (!isCustomOthersColor) {
                if (/\bblack\b|검은색|검정|블랙/i.test(pcColor)) { col2 = 'BL'; stockColName = 'BLACK'; }
                else if (/\bcharcoal\b|차콜/i.test(pcColor)) { col2 = 'CH'; stockColName = 'CHARCOAL'; }
                else if (/woodland\s*gr[ea]y|우드랜드/i.test(pcColor)) { col2 = 'WO'; stockColName = 'WOODLAND GREY'; }
                else if (/\bwhite\b|흰색|백색/i.test(pcColor) && !/off[\s-]*white|surfmist/i.test(pcColor)) { col2 = 'WH'; stockColName = 'WHITE'; }
            }
            const totalArmCount = armCount * qty;
            const pairCount = Math.max(1, Math.ceil(totalArmCount / 2));
            foldingArmPart = {
                sku: `${armBaseCode}-${size2}${col2}`,
                baseCode: armBaseCode,
                isArmLed: isArmLedSelected,
                stockArmLenMm,
                stockColName,
                totalArmCount,
                pairCount,
                qtyLabel: `${totalArmCount} ARMS (${pairCount} PAIR)`
            };
        }
        // Millennium Page 5 PARTS count: 15 fixed powder-coated parts (2 arms) + wallBracketQty
        const millenniumPartsPcCount = ((11 + armCount * 2) + wallBracketQty) * qty;
        // Family Basic Page 5 PARTS count: verified against PDF (3990mm -> 2 arms, 3 tray, 3 hood, 4 wall = 26)
        const basicPartsPcCount = (12 + armCount * 2 + basicTrayHoodQty * 2 + wallBracketQty) * qty;
        // Family Flex Page 5 PARTS count: verified against PDF (4430mm -> 2 arms, 3 tray, 3 hood, 4 wall = 22)
        const flexPartsPcCount = (8 + armCount * 2 + flexTrayHoodQty * 2 + wallBracketQty) * qty;
        // Family Complete Page 5 PARTS count: verified against PDF (4000mm -> 2 arms, 4 tray, 4 wall = 24)
        const familyCompletePartsPcCount = (12 + armCount * 2 + familyTrayHoodQty + (hoodOption === 'YES' ? familyTrayHoodQty : 0) + wallBracketQty) * qty;
        // Titan Open Page 5 PARTS count (arm bracket + front profile bracket + roller tube bracket 2 + hood bracket + wall bracket + open end cover 2)
        const titanOpenPartsPcCount = (4 + armCount * 2 + titanHoodBracketQty + wallBracketQty) * qty;
        // Titan Trendy Page 5 PARTS count (Excel H205: D181 + D182*3 + D184 + D187 + N184 + D190 = 4 + armCount*4 + hood + wall -> 5500mm = 21)
        const titanTrendyPartsPcCount = (4 + armCount * 4 + titanHoodBracketQty + wallBracketQty) * qty;

        const customerPoRef = String(
            ov.orderRef !== undefined
                ? ov.orderRef
                : (ord.po_reference ?? spec.po_reference ?? job?.po_reference ?? '')
        ).trim();

        const defaultRemarks = [
            stripPriceInfo(spec.notes || job?.notes || ord.notes || ''),
            qty > 1 ? `Order Qty: ${qty} SETS` : ''
        ].filter(Boolean).join('\n');
        const remarks = stripPriceInfo(ov.remarks !== undefined ? ov.remarks : defaultRemarks);

        // Extract Revision History (from job.revision_history or stage_history entries of type REVISION)
        const rawRevisions = (Array.isArray(job?.revision_history) && job.revision_history.length > 0)
            ? job.revision_history
            : ((Array.isArray(job?.stage_history) ? job.stage_history : [])
                .filter(h => h && h.type === 'REVISION')
                .map((h, i) => ({
                    rev_no: h.rev_no || (i + 1),
                    revised_at: h.timestamp || h.time || '',
                    revised_by: h.worker || h.by || 'Sales Staff',
                    changes: Array.isArray(h.changes) ? h.changes : (h.note ? [h.note] : []),
                    bom_restocked: Array.isArray(h.bom_restocked) ? h.bom_restocked : [],
                    bom_deducted: Array.isArray(h.bom_deducted) ? h.bom_deducted : []
                })));
        const revisionCount = Number(job?.revision_count) || rawRevisions.length || 0;

        // LouvreFlex Full Engineering Calculation (Single / Double / Triple Module)
        const louvreFlex = isLouvreFlex
            ? computeLouvreFlexSpec({
                widthMm,
                projMm,
                rawModel,
                frontHeightMm: spec.height_mm || job?.height_mm || ord.height_mm || 2400,
                excludedPostQty: spec.excluded_post_qty ?? job?.excluded_post_qty ?? ord.excluded_post_qty ?? 0,
                hasGutterLed: ledCol1Val === 'YES',
                hasDimmer: ledCol2Val === 'YES',
                pcApplied,
                ov
            })
            : null;
        if (isLouvreFlex && louvreFlex) {
            titleBanner = `LOUVRE FLEX ${louvreFlex.moduleName} MODULE`;
        }
        // Grand Louvre Full Engineering Calculation (Single Module)
        const grandLouvre = isGrandLouvre
            ? computeGrandLouvreSpec({
                widthMm,
                projMm,
                frontHeightMm: spec.height_mm || job?.height_mm || ord.height_mm || 2400,
                excludedPostQty: spec.excluded_post_qty ?? job?.excluded_post_qty ?? ord.excluded_post_qty ?? 0,
                hasGutterLed: ledCol1Val === 'YES',
                hasDimmer: ledCol2Val === 'YES',
                pcApplied,
                ov
            })
            : null;
        if (isGrandLouvre && grandLouvre) {
            titleBanner = `GRAND LOUVRE SINGLE MODULE`;
        }
        // OZTECH TERA / ARISTO Full Engineering Calculation (Single / Double / Triple Module)
        const oztechTera = isOztechTera
            ? computeOztechTeraSpec({
                widthMm,
                projMm,
                rawModel,
                orderModule: spec.oztech_module || job?.oztech_module || ord.oztech_module || '',
                orderModuleSizeMode: spec.oztech_module_size_mode || job?.oztech_module_size_mode || ord.oztech_module_size_mode || '',
                orderModuleWidths: Array.isArray(spec.oztech_module_widths) && spec.oztech_module_widths.length
                    ? spec.oztech_module_widths
                    : (Array.isArray(job?.oztech_module_widths) && job.oztech_module_widths.length
                        ? job.oztech_module_widths
                        : (Array.isArray(ord.oztech_module_widths) ? ord.oztech_module_widths : [])),
                backHeightMm: spec.back_height_mm || job?.back_height_mm || ord.back_height_mm || 0,
                frontHeightMm: spec.front_height_mm || job?.front_height_mm || ord.front_height_mm || spec.height_mm || job?.height_mm || ord.height_mm || 0,
                overhangLeftMm: spec.overhang_left_mm ?? job?.overhang_left_mm ?? ord.overhang_left_mm ?? 0,
                overhangRightMm: spec.overhang_right_mm ?? job?.overhang_right_mm ?? ord.overhang_right_mm ?? 0,
                excludedPostQty: spec.excluded_post_qty ?? job?.excluded_post_qty ?? ord.excluded_post_qty ?? 0,
                ledRaw,
                sensorsRaw: sensorsStr,
                rawFrameColor,
                pcColor,
                pcApplied,
                opSide,
                motorBrand,
                ov
            })
            : null;
        if (isOztechTera && oztechTera) {
            titleBanner = oztechTera.systemTitle;
        }
        // TruScreen Full Engineering Calculation (TRUSCREEN / Truscreen Deduction / SPRING TABLE)
        const truScreen = isTruScreen
            ? computeTruScreenSpec({
                widthMm,
                dropMm: projMm,
                rawMotorStr,
                opSide,
                rawFrameColor,
                ov
            })
            : null;
        if (isTruScreen && truScreen) {
            titleBanner = `TRUSCREEN WORK DIRECTION`;
        }
        const extraSensorText = stripPriceInfo(
            ov.lfExtraSensor !== undefined
                ? ov.lfExtraSensor
                : (sensorsStr ? sensorsStr.split(',').filter(x => /sensor/i.test(x)).join(', ') : '')
        );
        const remoteControllerText = stripPriceInfo(
            ov.lfRemoteController !== undefined
                ? ov.lfRemoteController
                : (sensorsStr ? sensorsStr.split(',').filter(x => /remote/i.test(x)).join(', ') : '')
        );

        const issueDateRaw = ord.order_date || job?.created_at;
        const defaultDueDateStr = addDaysDdMmYyyy(issueDateRaw, 21);
        const dueDateStr = (ov.dueDate !== undefined && String(ov.dueDate).trim() !== '')
            ? String(ov.dueDate).trim()
            : defaultDueDateStr;

        return {
            jobNo: job?.job_no || '26GSA0001',
            revisionCount,
            revisions: rawRevisions,
            customerName: job?.customer_name || ord.customer_name || '-',
            orderRef: customerPoRef || '-',
            dateStr: formatDdMmYyyy(issueDateRaw),
            dueDateStr,
            titleBanner,
            pcOrderTitle: isLouvreFlex && louvreFlex
                ? `LOUVRE FLEX ${louvreFlex.moduleName} MODULE`
                : (isGrandLouvre && grandLouvre
                    ? 'GRAND LOUVRE SINGLE MODULE'
                    : (isTruScreen && truScreen
                        ? 'TRUSCREEN'
                        : (isOztechTera && oztechTera
                            ? oztechTera.systemTitle
                            : pcOrderTitle))),
            rawModel,
            prodCode,
            isLouvreFlex,
            louvreFlex,
            isGrandLouvre,
            grandLouvre,
            isTruScreen,
            truScreen,
            isOztechTera,
            oztechTera,
            lfExtraSensor: extraSensorText,
            lfRemoteController: remoteControllerText,
            isKit,
            isNoSkin,
            widthMm,
            projMm,
            qty,
            thirdColHeader,
            thirdColVal,
            opSide,
            opType,
            motorBrand,
            motorSubType,
            motorSize,
            rollerTubeDia,
            ledCol1Header,
            ledCol2Header,
            ledCol1Val,
            ledCol2Val,
            pcApplied,
            pcType,
            pcColor,
            pcLocation,
            cleanFabricName: isNoSkin ? (prodCode === 'Louvre' ? 'Aluminium Louvre Blades' : 'KIT Only (No Fabric)') : cleanFabricName,
            fabricRollWidth: isNoSkin ? '-' : `${fabricRollWidth}MM`,
            skinWidthStr: isNoSkin ? '-' : `${skinWidthMm}MM`,
            skinLengthStr: isNoSkin ? '-' : `${skinLengthMm}MM`,
            valanceType,
            valanceSize,
            fullWidthCountStr,
            cutWidthStr,
            cutLengthStr: isNoSkin ? '-' : String(cutLengthMm),
            totalLengthStr,
            stripePlain,
            options5,
            dispatchType,
            dispatchNote,
            tubeLengthMm,
            armBracketPos,
            armSpacing,
            armPosC: armSpacing ? armSpacing.posC : (parseInt(String(armBracketPos).match(/\d+/)?.[0] || '200', 10) || 200),
            armPosD: armSpacing ? armSpacing.posD : 0,
            armPosE: armSpacing ? armSpacing.posE : 0,
            armPrimaryArrangement: armSpacing ? armSpacing.primaryArrangement : 'L-R',
            armSecondaryArrangement: armSpacing ? armSpacing.secondaryArrangement : '',
            armLookupKey: armSpacing ? armSpacing.key : '',
            stdBracketQty,
            basicTrayHoodQty,
            flexTrayHoodQty,
            familyTrayHoodQty,
            titanHoodBracketQty,
            titanHoodSpacingMm,
            titanFabPosA,
            titanFabPosB,
            titanWidthWarning,
            titanOpenPartsPcCount,
            titanTrendyPartsPcCount,
            isTitanOpenOrTrendy,
            wallBracketQty,
            specialBracketYesNo,
            specialBracketQty,
            matchedSpecialBrackets,
            bracketQtyById,
            isKompakt,
            isMillennium,
            isTitanOpen,
            isTitanTrendy,
            isTitanSeries,
            isFamilyBasic,
            isFamilyFlex,
            isFamilyComplete,
            isManual,
            isMaxiLed,
            isFaaDualLed,
            isFaaExtraLightBox,
            crankHandleLen,
            crankHandleQty,
            hoodOption,
            trayOption,
            kompaktSquareBar,
            kompaktFrontProfile,
            kompaktHoodProfile,
            kompaktBottomProfile,
            kompaktTrayProfile,
            familySquareBar,
            familyFrontProfile,
            familyHoodProfile,
            familyTrayProfile,
            millenniumFrontProfile,
            millenniumTrayProfile,
            millenniumBottomProfile,
            millenniumHoodProfile,
            ledBarProfile,
            squareBarMm,
            frontProfileMm,
            hoodProfileMm,
            bottomProfileMm,
            trayProfileMm,
            ledBarMm,
            armCount,
            armLengthNum,
            foldingArmPart,
            hardwarePartCodes,
            millenniumPartsPcCount,
            basicPartsPcCount,
            flexPartsPcCount,
            familyCompletePartsPcCount,
            remarks
        };
    }

    function getSheetStyles() {
        return `
            <style>
                .gswd-wrap { font-family: 'Calibri', 'Segoe UI', 'Pretendard', Arial, sans-serif; color: #000; background: #fff; }
                .gswd-toolbar { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 8px; padding: 8px 12px; background: #f1f5f9; border: 1px solid #cbd5e1; border-radius: 8px; margin-bottom: 12px; }
                .gswd-page-tabs { display: flex; flex-wrap: wrap; gap: 5px; }
                .gswd-tab-btn { padding: 6px 11px; border-radius: 6px; border: 1px solid #cbd5e1; background: #fff; color: #334155; font-size: 12px; font-weight: 800; cursor: pointer; transition: all 0.15s; }
                .gswd-tab-btn:hover { background: #eff6ff; border-color: #93c5fd; }
                .gswd-tab-btn.active { background: #1d4ed8; border-color: #1e40af; color: #fff; }
                .gswd-sheet { border: 2px solid #000; padding: 10px 12px; background: #fff; margin-bottom: 18px; page-break-after: always; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
                .gswd-sheet:last-child { margin-bottom: 0; page-break-after: auto; }
                .gswd-tbl { width: 100%; border-collapse: collapse; table-layout: fixed; }
                .gswd-tbl th, .gswd-tbl td { border: 1.2px solid #000; padding: 4px 6px; text-align: center; vertical-align: middle; font-size: 12px; line-height: 1.25; word-break: break-word; }
                .gswd-hdr { background: #b8cce4 !important; font-weight: 700; font-size: 10.5px; letter-spacing: 0.2px; color: #000; }
                .gswd-sec-pill { display: inline-block; background: #b8cce4 !important; border: 1.5px solid #000; border-bottom: none; padding: 2px 14px 2px 6px; font-weight: 800; font-size: 12.5px; text-decoration: underline; margin-top: 8px; }
                .gswd-green { background: #a9d08e !important; font-weight: 800; font-size: 13px; }
                .gswd-yellow { background: #ffff00 !important; font-weight: 800; }
                .gswd-val-lg { font-weight: 800; font-size: 13.5px; }
                .gswd-edit-inp { width: 100%; border: none; background: transparent; text-align: center; font-family: inherit; font-weight: 800; font-size: 12.5px; color: #000; outline: none; padding: 1px 2px; }
                .gswd-edit-inp:focus { background: rgba(255,255,255,0.65); box-shadow: inset 0 0 0 1.5px #2563eb; border-radius: 2px; }
                .gswd-readonly-txt { display: block; width: 100%; text-align: center; font-family: inherit; font-weight: 800; font-size: 12.5px; color: #000; padding: 1px 2px; line-height: 1.2; word-break: break-word; }
                .gswd-edit-left { text-align: left !important; padding-left: 6px; }
                .gswd-remarks-area { width: 100%; min-height: 86px; border: none; background: transparent; resize: vertical; font-family: inherit; font-size: 13px; font-weight: 700; color: #000; outline: none; padding: 4px 6px; }

                /* === OZTECH High-Readability Factory Production Sheet (.ozwd-*) === */
                .ozwd-sheet { border: 1.8px solid #0f172a; border-radius: 10px; padding: 12px 14px; background: #ffffff; margin-bottom: 18px; page-break-after: always; font-family: 'Pretendard', 'Segoe UI', Arial, sans-serif; color: #0f172a; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
                .ozwd-sheet:last-child { margin-bottom: 0; page-break-after: auto; }
                .ozwd-mono { font-family: 'JetBrains Mono', 'Consolas', 'Courier New', monospace; font-variant-numeric: tabular-nums; }
                .ozwd-banner { display: flex; justify-content: space-between; align-items: center; gap: 12px; background: #0f172a !important; color: #ffffff !important; padding: 10px 16px; border-radius: 8px; }
                .ozwd-banner-title { font-size: 20px; font-weight: 900; letter-spacing: 0.4px; line-height: 1.15; text-transform: uppercase; }
                .ozwd-banner-sub { font-size: 10.5px; font-weight: 700; color: #94a3b8; letter-spacing: 0.5px; text-transform: uppercase; margin-top: 2px; }
                .ozwd-banner-right { display: flex; align-items: center; gap: 12px; flex-shrink: 0; }
                .ozwd-banner-date { display: flex; flex-direction: column; align-items: flex-start; gap: 2px; }
                .ozwd-banner-date-lbl { font-size: 9px; font-weight: 800; color: #94a3b8; letter-spacing: 0.5px; text-transform: uppercase; line-height: 1; }
                .ozwd-banner-date-val { font-size: 13px; font-weight: 900; color: #ffffff; line-height: 1.15; }
                .ozwd-due-pill { display: inline-flex; align-items: center; padding: 3px 10px; border-radius: 6px; border: 1.5px solid #2563eb; background: rgba(30, 58, 138, 0.45) !important; color: #60a5fa !important; font-size: 13px; font-weight: 900; line-height: 1.15; }
                .ozwd-due-inp { width: 96px; border: none; background: transparent !important; color: #60a5fa !important; font-weight: 900; font-size: 13px; text-align: center; outline: none; padding: 0; }
                .ozwd-due-inp:focus { color: #ffffff !important; }
                .ozwd-pill { display: inline-flex; align-items: center; padding: 4px 11px; border-radius: 6px; font-size: 12px; font-weight: 900; letter-spacing: 0.3px; }
                .ozwd-pill-sky { background: #e0f2fe !important; color: #075985 !important; }
                .ozwd-pill-teal { background: #ccfbf1 !important; color: #115e59 !important; }
                .ozwd-pill-indigo { background: #e0e7ff !important; color: #3730a3 !important; }
                .ozwd-pill-amber { background: #fef3c7 !important; color: #92400e !important; border: 1.5px solid #f59e0b; }
                .ozwd-pill-edit { background: #fef08a !important; color: #0f172a !important; border: 1.5px solid #eab308; padding: 2px 8px; border-radius: 6px; }
                .ozwd-meta-strip { display: grid; grid-template-columns: 2.05fr 1.65fr 1.35fr 1.45fr; border: 1.4px solid #cbd5e1; border-radius: 8px; margin-top: 8px; overflow: hidden; background: #ffffff; }
                .ozwd-meta-cell { padding: 7px 12px; border-right: 1.2px solid #cbd5e1; display: flex; flex-direction: column; justify-content: center; min-width: 0; }
                .ozwd-meta-cell:last-child { border-right: none; align-items: center; background: #ffffff; padding: 4px 10px; }
                .ozwd-meta-lbl { font-size: 10px; font-weight: 800; color: #64748b; text-transform: uppercase; letter-spacing: 0.45px; line-height: 1.1; margin-bottom: 3px; }
                .ozwd-meta-val { font-size: 18px; font-weight: 900; color: #0f172a; line-height: 1.15; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
                .ozwd-alert-bar { margin-top: 8px; padding: 6px 12px; border: 1.5px solid #dc2626; border-left: 5px solid #dc2626; border-radius: 6px; background: #fef2f2 !important; color: #991b1b; font-weight: 900; font-size: 12px; display: flex; flex-wrap: wrap; gap: 14px; align-items: center; }

                /* 8-Card Hero KPI Strip */
                .ozwd-kpi-grid { display: grid; grid-template-columns: 1.05fr 1.05fr 1.05fr 1.05fr 1.08fr 1.6fr 1.22fr 1.02fr; gap: 7px; margin-top: 8px; }
                .ozwd-kpi { border: 1.3px solid #cbd5e1; border-top-width: 4px; border-radius: 8px; padding: 7px 9px; background: #ffffff; min-width: 0; display: flex; flex-direction: column; justify-content: space-between; min-height: 68px; }
                .ozwd-kpi-lbl { font-size: 10.5px; font-weight: 900; color: #475569; text-transform: uppercase; letter-spacing: 0.35px; line-height: 1.1; }
                .ozwd-kpi-val { font-size: 18px; font-weight: 900; color: #0f172a; line-height: 1.15; margin-top: 4px; display: flex; align-items: baseline; gap: 4px; min-width: 0; }
                .ozwd-kpi-unit { font-size: 12px; font-weight: 900; flex-shrink: 0; }
                .ozwd-kpi-sub { font-size: 10.5px; font-weight: 800; color: #475569; margin-top: 2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
                .ozwd-kpi-inp { width: 100%; min-width: 0; flex: 1; font-family: 'JetBrains Mono', 'Consolas', monospace; font-weight: 900; font-size: 16.5px; background: #fef08a !important; border: 1.5px solid #d97706; border-radius: 6px; padding: 2px 5px; text-align: center; height: 30px; outline: none; }
                .ozwd-kpi-inp:focus { border-color: #2563eb; background: #ffffff !important; box-shadow: 0 0 0 2px rgba(37,99,235,0.22); }
                .ozwd-kpi-ro { display: inline-flex; align-items: center; justify-content: center; flex: 1; font-family: 'JetBrains Mono', 'Consolas', monospace; font-weight: 900; font-size: 16.5px; background: #fef08a !important; border: 1.5px solid #d97706; border-radius: 6px; padding: 2px 6px; height: 30px; }
                .ozwd-kpi-sel { font-family: 'Pretendard', 'Segoe UI', Arial, sans-serif; font-weight: 900; font-size: 16px; color: #0f172a; background: transparent !important; border: 1px dashed transparent; border-radius: 5px; padding: 1px 2px; cursor: pointer; outline: none; width: 100%; }
                .ozwd-kpi-sel:hover, .ozwd-kpi-sel:focus { background: #ffffff !important; border-color: #9333ea; }

                /* Middle 2-Column Row: Hardware Details (64.5%) + Powder Coat (34.3%) */
                .ozwd-mid-grid { display: grid; grid-template-columns: 64.5% 34.3%; justify-content: space-between; align-items: stretch; margin-top: 9px; }
                .ozwd-card { border: 1.4px solid #94a3b8; border-radius: 8px; overflow: hidden; background: #ffffff; display: flex; flex-direction: column; }
                .ozwd-card-hdr { background: #dbeafe !important; color: #0f172a; padding: 6px 11px; font-size: 12px; font-weight: 900; letter-spacing: 0.45px; text-transform: uppercase; border-bottom: 1.4px solid #93c5fd; display: flex; justify-content: space-between; align-items: center; }
                .ozwd-card-hdr-pink { background: #fce7f3 !important; color: #881337 !important; border-bottom-color: #f472b6 !important; }
                .ozwd-card-body { padding: 7px 10px; display: flex; flex-direction: column; gap: 6px; flex: 1; }

                /* Hardware Details Mini Sub-Cards */
                .ozwd-hw-row { display: flex; flex-wrap: nowrap; gap: 7px; align-items: stretch; }
                .ozwd-hw-box { border: 1.3px solid #cbd5e1; border-top: 3.5px solid #334155; border-radius: 8px; background: #ffffff; padding: 6px 9px 7px; display: flex; align-items: center; gap: 8px; min-width: 0; }
                .ozwd-hw-col { display: flex; flex-direction: column; align-items: center; gap: 4px; min-width: 0; }
                .ozwd-hw-lbl { font-size: 10.5px; font-weight: 900; color: #475569; text-transform: uppercase; letter-spacing: 0.3px; white-space: nowrap; line-height: 1.1; }
                .ozwd-hw-vsep { width: 1.5px; align-self: stretch; background: #cbd5e1; margin: 4px 1px; flex-shrink: 0; }
                .ozwd-hw-slash { font-size: 16px; font-weight: 800; color: #64748b; padding-top: 14px; line-height: 1; }
                .ozwd-hw-big { font-size: 19px; font-weight: 900; color: #0f172a; line-height: 1.15; padding: 3px 6px; }
                .ozwd-hw-inp { font-family: 'JetBrains Mono', 'Consolas', monospace; font-weight: 900; font-size: 15px; color: #0f172a; background: #fef08a !important; border: 1.5px solid #d97706; border-radius: 6px; padding: 2px 6px; text-align: center; height: 30px; outline: none; }
                .ozwd-hw-inp:focus { border-color: #2563eb; background: #ffffff !important; box-shadow: 0 0 0 2px rgba(37,99,235,0.2); }
                .ozwd-hw-sel { font-family: 'Pretendard', 'Segoe UI', Arial, sans-serif; font-weight: 900; font-size: 13.5px; color: #0f172a; background: #fef08a !important; border: 1.5px solid #d97706; border-radius: 6px; padding: 2px 7px; text-align: center; height: 30px; cursor: pointer; outline: none; }
                .ozwd-hw-sel:focus { border-color: #2563eb; background: #ffffff !important; }
                .ozwd-hw-ro { display: inline-flex; align-items: center; justify-content: center; font-family: 'JetBrains Mono', 'Consolas', monospace; font-weight: 900; font-size: 14.5px; color: #0f172a; background: #fef08a !important; border: 1.5px solid #d97706; border-radius: 6px; padding: 2px 8px; height: 30px; white-space: nowrap; }

                /* Powder Coat Prominent Colour Box */
                .ozwd-pc-hero { border: 1.3px solid #cbd5e1; border-top: 3.5px solid #334155; border-radius: 8px; background: #ffffff; padding: 7px 11px; display: flex; justify-content: space-between; align-items: center; gap: 10px; }
                .ozwd-pc-hero-sub { font-size: 12px; font-weight: 800; color: #334155; line-height: 1.25; }
                .ozwd-pc-hero-name { font-size: 21px; font-weight: 900; color: #0f172a; letter-spacing: 0.3px; text-transform: uppercase; text-align: right; line-height: 1.1; }

                /* Secondary 4-Box Strip (Side Rafter, Support, Extra Sensor, Dispatch) */
                .ozwd-sec-strip { display: grid; grid-template-columns: 1fr 1.06fr 1.62fr 0.94fr; gap: 8px; margin-bottom: 9px; }
                .ozwd-sec-box { border: 1.3px solid #cbd5e1; border-radius: 8px; overflow: hidden; background: #ffffff; display: flex; flex-direction: column; }
                .ozwd-sec-hdr { padding: 5px 8px; font-size: 11px; font-weight: 900; color: #ffffff !important; letter-spacing: 0.4px; text-transform: uppercase; text-align: center; }
                .ozwd-sec-body { padding: 7px 8px; display: flex; align-items: center; justify-content: center; gap: 6px; flex: 1; background: #f8fafc; }

                /* Fabric Prominent Green Pill */
                .ozwd-fab-pill { display: inline-flex; align-items: center; justify-content: center; padding: 7px 18px; border-radius: 8px; background: #dcfce7 !important; border: 2px solid #4ade80; box-shadow: 0 2px 6px rgba(22, 163, 74, 0.14); font-size: 20px; font-weight: 900; color: #0f172a; letter-spacing: 0.2px; text-align: center; max-width: 100%; word-break: break-word; }

                /* Key-Value Rows (Larger Typography) */
                .ozwd-kv { display: flex; justify-content: space-between; align-items: center; gap: 8px; min-height: 28px; border-bottom: 1px dashed #e2e8f0; padding-bottom: 4px; }
                .ozwd-kv:last-child { border-bottom: none; padding-bottom: 0; }
                .ozwd-kv-k { font-size: 11.5px; font-weight: 900; color: #475569; white-space: nowrap; flex-shrink: 0; text-transform: uppercase; }
                .ozwd-kv-v { font-size: 14px; font-weight: 900; color: #0f172a; text-align: right; min-width: 0; flex: 1; display: flex; justify-content: flex-end; align-items: center; gap: 5px; }
                .ozwd-inp, .ozwd-sel { font-family: 'Pretendard', 'Segoe UI', Arial, sans-serif; font-weight: 900; font-size: 12.5px; color: #0f172a; background: #fef08a !important; border: 1.4px solid #d97706; border-radius: 5px; padding: 2px 6px; text-align: center; outline: none; max-width: 100%; height: 26px; }
                .ozwd-inp:focus, .ozwd-sel:focus { border-color: #2563eb; box-shadow: 0 0 0 2px rgba(37,99,235,0.2); background: #ffffff !important; }
                .ozwd-sel { cursor: pointer; padding: 0 5px; }
                .ozwd-ro { display: inline-block; padding: 2px 7px; border-radius: 5px; background: #fef08a !important; border: 1.4px solid #d97706; font-weight: 900; font-size: 12.5px; color: #0f172a; line-height: 1.25; }
                .ozwd-ro-plain { font-weight: 900; font-size: 13px; color: #0f172a; }
                .ozwd-badge-ok { background: #dcfce7 !important; color: #166534 !important; border: 1.2px solid #86efac; padding: 2px 8px; border-radius: 5px; font-weight: 900; font-size: 13px; }
                .ozwd-badge-err { background: #fee2e2 !important; color: #b91c1c !important; border: 1.2px solid #fca5a5; padding: 2px 8px; border-radius: 5px; font-weight: 900; font-size: 13px; }
                .ozwd-badge-info { background: #eff6ff !important; color: #1e40af !important; border: 1.2px solid #93c5fd; padding: 2px 9px; border-radius: 5px; font-weight: 900; font-size: 15px; }
                .ozwd-mod-strip { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; margin-top: 6px; padding: 6px 10px; background: #f8fafc; border: 1.2px solid #94a3b8; border-radius: 6px; font-size: 12px; font-weight: 800; }
                .ozwd-bottom-grid { display: grid; grid-template-columns: 64.5% 34.3%; justify-content: space-between; align-items: stretch; margin-top: 9px; }
                .ozwd-tbl { width: 100%; border-collapse: collapse; table-layout: fixed; }
                .ozwd-tbl th { background: #1e293b !important; color: #ffffff !important; border: 1px solid #0f172a; padding: 6px 6px; font-size: 10.5px; font-weight: 800; letter-spacing: 0.35px; text-transform: uppercase; text-align: center; }
                .ozwd-tbl td { border: 1px solid #cbd5e1; border-bottom-color: #94a3b8; padding: 5px 6px; text-align: center; vertical-align: middle; font-size: 12px; line-height: 1.22; word-break: break-word; }
                .ozwd-tbl tr:nth-child(even) td { background: #f8fafc !important; }
                .ozwd-tbl td.ozwd-col-sep, .ozwd-tbl th.ozwd-col-sep { border-left: 2.2px solid #0f172a !important; }
                .ozwd-tbl td.ozwd-len-cell { font-family: 'JetBrains Mono', 'Consolas', monospace; font-size: 14px; font-weight: 900; color: #0f172a; text-align: right; padding-right: 8px; }
                .ozwd-qty-pill { display: inline-block; min-width: 26px; padding: 2px 7px; border-radius: 5px; background: #0f172a !important; color: #ffffff !important; font-family: 'JetBrains Mono', 'Consolas', monospace; font-size: 12.5px; font-weight: 900; }
                .ozwd-kit-pill { display: inline-block; min-width: 30px; padding: 2px 5px; border-radius: 4px; background: #e2e8f0 !important; color: #0f172a !important; font-family: 'JetBrains Mono', 'Consolas', monospace; font-size: 11px; font-weight: 900; border: 1px solid #94a3b8; }
                .ozwd-pc-yes { display: inline-block; background: #dbeafe !important; color: #1e40af !important; border: 1px solid #60a5fa; padding: 2px 6px; border-radius: 4px; font-weight: 900; font-size: 10.5px; }
                .ozwd-chk-box { display: inline-block; width: 13px; height: 13px; border: 1.5px solid #475569; border-radius: 2px; background: #ffffff; vertical-align: middle; }
                .ozwd-muted { color: #94a3b8 !important; background: #f8fafc !important; font-weight: 600 !important; }
                .ozwd-callout-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin: 8px 0; }
                .ozwd-callout { border: 1.3px solid #cbd5e1; border-left: 4.5px solid #1d4ed8; border-radius: 6px; padding: 6px 10px; background: #f8fafc !important; }
                .ozwd-callout-lbl { font-size: 9.5px; font-weight: 800; color: #64748b; text-transform: uppercase; letter-spacing: 0.35px; }
                .ozwd-callout-val { font-size: 14px; font-weight: 900; color: #0f172a; margin-top: 2px; }
                .ozwd-callout-sub { font-size: 10.5px; font-weight: 700; color: #475569; margin-top: 2px; }
            </style>
        `;
    }

    function renderPage1Html(d, canEdit = false) {
        const barcodeSvg = renderCode39BarcodeSvg(d.jobNo, 32);
        const renderField = (field, val, extraCls = '', extraStyle = '', placeholder = '') => {
            if (!canEdit) {
                return `<span class="gswd-readonly-txt ${extraCls}" style="${extraStyle}">${esc(val)}</span>`;
            }
            return `<input type="text" class="gswd-edit-inp ${extraCls}" style="${extraStyle}" data-wd-field="${field}" ${placeholder ? `placeholder="${esc(placeholder)}"` : ''} value="${esc(val)}">`;
        };
        const sbFontSize = String(d.specialBracketYesNo || '').length > 18 ? '11px' : '13px';
        return `
            <div class="gswd-sheet" data-gswd-page="1">
                <!-- Title & Customer / Job Barcode Header -->
                <table class="gswd-tbl">
                    <tr>
                        <td colspan="12" style="padding:7px 8px; font-size:21px; font-weight:900; letter-spacing:0.5px; text-decoration:underline;">
                            ${esc(d.titleBanner)}
                        </td>
                    </tr>
                    <tr>
                        <td colspan="2" class="gswd-hdr" style="height:38px;">CUSTOMER</td>
                        <td colspan="4" style="font-size:17px; font-weight:900;">${esc(d.customerName)}</td>
                        <td colspan="2" class="gswd-hdr">WORK DIRECTION</td>
                        <td colspan="2" style="font-size:16px; font-weight:900; letter-spacing:0.4px;">
                            ${esc(d.jobNo)}${d.revisionCount > 0 ? ` <span style="display:inline-block; background:#fef3c7; color:#b45309; border:1px solid #f59e0b; font-size:11px; font-weight:900; padding:1px 6px; border-radius:4px; vertical-align:middle;">REV ${d.revisionCount}</span>` : ''}
                        </td>
                        <td colspan="2" style="padding:3px 6px;">${barcodeSvg}</td>
                    </tr>
                    <tr>
                        <td colspan="2" class="gswd-hdr" style="height:24px;">ORDER NUMBER</td>
                        <td colspan="4" style="font-weight:800; font-size:12.5px;">${esc(d.orderRef)}</td>
                        <td colspan="2" class="gswd-hdr">DATE</td>
                        <td colspan="4" class="gswd-yellow" style="font-size:13px;">${esc(d.dateStr)}</td>
                    </tr>
                </table>

                <!-- PRODUCT INFO + Right Detached LED Box (or Full-Width Family Complete 11-Col PRODUCT INFO) -->
                ${d.titanWidthWarning ? `
                <div style="margin:6px 0 2px; padding:5px 10px; background:#fef2f2; border:1.5px solid #dc2626; color:#b91c1c; font-weight:900; font-size:12.5px; text-align:center;">
                    ⚠️ ${esc(d.titanWidthWarning)}
                </div>
                ` : ''}
                ${d.isFamilyComplete ? `
                <div style="margin-top:4px;">
                    <div class="gswd-sec-pill">PRODUCT INFO</div>
                    <table class="gswd-tbl">
                        <tr>
                            <td class="gswd-hdr" style="width:9%;">WIDTH</td>
                            <td class="gswd-hdr" style="width:9%;">PROJECTION</td>
                            <td class="gswd-hdr" style="width:8%;">${esc(d.thirdColHeader)}</td>
                            <td class="gswd-hdr" style="width:9%;">OPERATION SIDE</td>
                            <td class="gswd-hdr" style="width:12%;">OPERATION TYPE</td>
                            <td class="gswd-hdr" style="width:9%;">MOTOR</td>
                            <td class="gswd-hdr" style="width:9%;">MOTOR TYPE</td>
                            <td class="gswd-hdr" style="width:8%;">MOTOR SIZE</td>
                            <td class="gswd-hdr" style="width:9%;">ROLLER TUBE</td>
                            <td class="gswd-hdr" style="width:10%;">HOOD OPTION</td>
                            <td class="gswd-hdr" style="width:8%;">LED</td>
                        </tr>
                        <tr style="height:28px;">
                            <td class="gswd-green">${d.widthMm}MM</td>
                            <td class="gswd-green">${d.projMm}MM</td>
                            <td class="gswd-val-lg">${esc(d.thirdColVal)}</td>
                            <td class="gswd-green">${esc(d.opSide)}</td>
                            <td class="gswd-green">${esc(d.opType)}</td>
                            <td class="gswd-yellow">${esc(d.motorBrand)}</td>
                            <td class="gswd-yellow">${renderField('motorSubType', d.motorSubType)}</td>
                            <td class="gswd-val-lg">${renderField('motorSize', d.motorSize)}</td>
                            <td class="gswd-val-lg">${renderField('rollerTubeDia', d.rollerTubeDia)}</td>
                            <td class="gswd-yellow">${renderField('hoodOption', d.hoodOption)}</td>
                            <td class="gswd-yellow">${esc(d.ledCol2Val)}</td>
                        </tr>
                    </table>
                    <table class="gswd-tbl" style="margin-top:-1.2px;">
                        <tr>
                            <td class="gswd-hdr" style="width:13%;">POWDER COAT</td>
                            <td class="gswd-hdr" style="width:14%;">POWDER COAT TYPE</td>
                            <td class="gswd-hdr" style="width:45%;">POWDER COAT COLOR</td>
                            <td class="gswd-hdr" style="width:16%;">POWDER COAT LOCATION</td>
                            <td class="gswd-hdr" style="width:12%;">TRAY OPTION</td>
                        </tr>
                        <tr style="height:30px;">
                            <td class="gswd-yellow">${renderField('pcApplied', d.pcApplied)}</td>
                            <td class="gswd-yellow">${renderField('pcType', d.pcType)}</td>
                            <td class="gswd-yellow" style="font-size:13.5px;">${renderField('pcColor', d.pcColor)}</td>
                            <td class="gswd-yellow">${renderField('pcLocation', d.pcLocation)}</td>
                            <td class="gswd-yellow">${renderField('trayOption', d.trayOption)}</td>
                        </tr>
                    </table>
                    <div style="font-size:11px; color:#334155; text-align:right; padding-top:3px; font-weight:600;">
                        Family ${d.isKit ? 'KIT' : 'Complete'}${d.qty > 1 ? ` (×${d.qty})` : ''}
                    </div>
                </div>
                ` : `
                <div style="display:grid; grid-template-columns: minmax(0, 1fr) 152px; gap:10px; align-items:end; margin-top:4px;">
                    <div>
                        <div class="gswd-sec-pill">PRODUCT INFO</div>
                        <table class="gswd-tbl">
                            <tr>
                                <td class="gswd-hdr">WIDTH</td>
                                <td class="gswd-hdr">PROJECTION</td>
                                <td class="gswd-hdr">${esc(d.thirdColHeader)}</td>
                                <td class="gswd-hdr">OPERATION SIDE</td>
                                <td class="gswd-hdr">OPERATION TYPE</td>
                                <td class="gswd-hdr">MOTOR</td>
                                ${d.isMillennium ? '' : '<td class="gswd-hdr">MOTOR Type</td>'}
                                <td class="gswd-hdr">MOTOR SIZE</td>
                                <td class="gswd-hdr">ROLLER TUBE</td>
                            </tr>
                            <tr style="height:28px;">
                                <td class="gswd-green">${d.widthMm}MM</td>
                                <td class="gswd-green">${d.projMm}MM</td>
                                <td class="gswd-val-lg">${esc(d.thirdColVal)}</td>
                                <td class="gswd-green">${esc(d.opSide)}</td>
                                <td class="gswd-green">${esc(d.opType)}</td>
                                <td class="gswd-yellow">${esc(d.motorBrand)}</td>
                                ${d.isMillennium ? '' : `<td class="gswd-yellow">${renderField('motorSubType', d.motorSubType)}</td>`}
                                <td class="gswd-val-lg">${renderField('motorSize', d.motorSize)}</td>
                                <td class="gswd-val-lg">${renderField('rollerTubeDia', d.rollerTubeDia)}</td>
                            </tr>
                        </table>
                    </div>

                    <!-- Red-Bordered LED Box -->
                    <div style="border:2px solid #ef4444; padding:1px;">
                        <table class="gswd-tbl">
                            <tr>
                                <td class="gswd-hdr">${esc(d.ledCol1Header)}</td>
                                <td class="gswd-hdr">${esc(d.ledCol2Header)}</td>
                            </tr>
                            <tr style="height:28px;">
                                <td class="gswd-yellow">${esc(d.ledCol1Val)}</td>
                                <td class="gswd-yellow">${esc(d.ledCol2Val)}</td>
                            </tr>
                            ${d.isFaaExtraLightBox ? `
                            <tr>
                                <td colspan="2" style="background:#fef2f2 !important; color:#b91c1c; font-size:9.5px; font-weight:900; padding:2px 3px; letter-spacing:0.2px;">+ EXTRA LIGHT BOX</td>
                            </tr>
                            ` : ''}
                        </table>
                    </div>
                </div>

                <!-- Powder Coat Row -->
                <div style="display:grid; grid-template-columns: minmax(0, 1fr) 152px; gap:10px; align-items:start;">
                    <table class="gswd-tbl" style="margin-top:-1.2px;">
                        <tr>
                            <td class="gswd-hdr" style="width:13%;">POWDER COAT</td>
                            <td class="gswd-hdr" style="width:16%;">POWDER COAT TYPE</td>
                            <td class="gswd-hdr" style="width:52%;">POWDER COAT COLOR</td>
                            <td class="gswd-hdr" style="width:19%;">POWDER COAT LOCATION</td>
                        </tr>
                        <tr style="height:30px;">
                            <td class="gswd-yellow">${renderField('pcApplied', d.pcApplied)}</td>
                            <td class="gswd-yellow">${renderField('pcType', d.pcType)}</td>
                            <td class="gswd-yellow" style="font-size:13.5px;">${renderField('pcColor', d.pcColor)}</td>
                            <td class="gswd-yellow">${renderField('pcLocation', d.pcLocation)}</td>
                        </tr>
                    </table>
                    ${(d.isFamilyFlex || d.isTitanOpenOrTrendy) ? `
                    <div>
                        <table class="gswd-tbl" style="margin-top:-1.2px;">
                            <tr>
                                <td colspan="2" class="gswd-hdr" style="font-size:10px; padding:2px 4px;">CRANK HANDLE</td>
                            </tr>
                            <tr>
                                <td class="gswd-hdr" style="font-size:9.5px; padding:1px 3px;">LENGTH</td>
                                <td class="gswd-hdr" style="font-size:9.5px; padding:1px 3px;">QTY</td>
                            </tr>
                            <tr style="height:22px;">
                                <td class="gswd-yellow" style="font-size:11.5px; padding:1px 3px;">${renderField('crankHandleLen', d.crankHandleLen, '', 'font-size:11.5px;')}</td>
                                <td class="gswd-yellow" style="font-size:11.5px; padding:1px 3px;">${renderField('crankHandleQty', d.crankHandleQty, '', 'font-size:11.5px;')}</td>
                            </tr>
                        </table>
                        <div style="font-size:10.5px; color:#334155; text-align:right; padding-top:2px; font-weight:600;">
                            ${d.isTitanTrendy ? 'Titan Trendy' : (d.isTitanOpen ? 'Titan Open' : 'Family Flex')} ${d.isKit ? 'KIT' : 'Complete'}${d.qty > 1 ? ` (×${d.qty})` : ''}
                        </div>
                    </div>
                    ` : `
                    <div style="font-size:11px; color:#334155; text-align:right; padding-top:6px; font-weight:600;">
                        ${esc(d.isFamilyBasic ? `Family Basic ${d.isKit ? 'KIT' : 'Complete'}` : d.rawModel)}${d.qty > 1 ? ` (×${d.qty})` : ''}
                    </div>
                    `}
                </div>
                `}

                <!-- FABRIC INFO -->
                <div class="gswd-sec-pill">FABRIC INFO</div>
                <table class="gswd-tbl">
                    <tr>
                        <td colspan="3" class="gswd-hdr">FABRIC NAME</td>
                        <td colspan="2" class="gswd-hdr">FABRIC WIDTH</td>
                        <td colspan="2" class="gswd-hdr">SKIN WIDTH</td>
                        <td colspan="2" class="gswd-hdr">SKIN LENGTH</td>
                        <td colspan="2" class="gswd-hdr">VALANCE TYPE</td>
                        <td colspan="1" class="gswd-hdr">VALANCE SIZE</td>
                    </tr>
                    <tr style="height:27px;">
                        <td colspan="3" class="gswd-green">${esc(d.cleanFabricName)}</td>
                        <td colspan="2" class="gswd-green">${esc(d.fabricRollWidth)}</td>
                        <td colspan="2" class="gswd-val-lg">${esc(d.skinWidthStr)}</td>
                        <td colspan="2" class="gswd-val-lg">${esc(d.skinLengthStr)}</td>
                        <td colspan="2" class="gswd-green">${renderField('valanceType', d.valanceType)}</td>
                        <td colspan="1" class="gswd-green">${renderField('valanceSize', d.valanceSize)}</td>
                    </tr>
                </table>
                <div style="display:grid; grid-template-columns: 76% 24%; align-items:center;">
                    <table class="gswd-tbl" style="margin-top:-1.2px;">
                        <tr>
                            <td class="gswd-hdr" style="width:16%;"># OF FULL WIDTH</td>
                            <td class="gswd-hdr" style="width:26%;">CUT WIDTH</td>
                            <td class="gswd-hdr" style="width:18%;">CUT LENGTH</td>
                            <td class="gswd-hdr" style="width:18%;">TOTAL LENGTH</td>
                            <td class="gswd-hdr" style="width:22%;">${d.isMillennium ? 'Fabric type<br>STRIPE / PLAIN' : 'STRIPE / PLAIN'}</td>
                        </tr>
                        <tr style="height:27px;">
                            <td class="gswd-val-lg">${esc(d.fullWidthCountStr)}</td>
                            <td class="gswd-val-lg">${esc(d.cutWidthStr)}</td>
                            <td class="gswd-val-lg">${esc(d.cutLengthStr)}</td>
                            <td class="gswd-val-lg">${esc(d.totalLengthStr)}</td>
                            <td class="gswd-yellow">${renderField('stripePlain', d.stripePlain, '', '', 'Plain / Stripe')}</td>
                        </tr>
                    </table>
                    <div style="text-align:center; font-size:11px; color:#334155; font-weight:600;">VER.20260119</div>
                </div>

                <!-- OPTIONS INFO (Left) & Dispatch + ASSEMBLE INFO (Right) -->
                <div style="display:grid; grid-template-columns: 38% 60%; justify-content:space-between; align-items:start; margin-top:6px;">
                    <!-- Left: OPTIONS INFO -->
                    <div>
                        <div class="gswd-sec-pill">OPTIONS INFO</div>
                        ${d.options5.map((optVal, i) => `
                            <div style="margin-bottom:4px;">
                                <div style="display:inline-block; width:48%; background:#b8cce4; border:1.2px solid #000; border-bottom:none; padding:2px 6px; font-size:10.5px; font-weight:700; text-align:left;">
                                    OPTION ${i + 1}
                                </div>
                                <div class="gswd-yellow" style="border:1.2px solid #000; height:24px; display:flex; align-items:center;">
                                    ${renderField(`option${i + 1}`, optVal, 'gswd-edit-left')}
                                </div>
                            </div>
                        `).join('')}
                    </div>

                    <!-- Right: Dispatch Type + ASSEMBLE INFO -->
                    <div style="padding-top:${d.isFamilyComplete ? '2px' : '14px'};">
                        <div style="display:grid; grid-template-columns: 140px 1fr${d.isFamilyComplete ? ' 116px' : ''}; align-items:end; margin-bottom:2px;">
                            <div class="gswd-hdr" style="border:1.2px solid #000; border-bottom:none; padding:3px 8px; text-align:left; font-size:11px;">Dispatch Type</div>
                            <div style="padding-left:14px; font-weight:800; font-size:12.5px; padding-bottom:2px;">
                                ${canEdit ? `
                                    <select data-wd-field="dispatchType" style="border:1px solid #94a3b8; border-radius:4px; padding:1px 8px; font-weight:800; font-size:12px;">
                                        <option value="Pick-up" ${d.dispatchType === 'Pick-up' ? 'selected' : ''}>Pick-up</option>
                                        <option value="Delivery" ${d.dispatchType === 'Delivery' ? 'selected' : ''}>Delivery</option>
                                    </select>
                                ` : `<span>${esc(d.dispatchType)}</span>`}
                            </div>
                            ${d.isFamilyComplete ? `
                            <table class="gswd-tbl">
                                <tr><td class="gswd-hdr" style="font-size:10px; padding:2px 4px;">ARM LED</td></tr>
                                <tr><td class="gswd-yellow" style="font-size:11.5px; padding:2px 4px;">${esc(d.ledCol1Val)}</td></tr>
                                ${d.isFaaExtraLightBox ? `<tr><td style="background:#fef2f2 !important; color:#b91c1c; font-size:9px; font-weight:900; padding:1.5px 3px;">+ EXTRA LIGHT BOX</td></tr>` : ''}
                            </table>
                            ` : ''}
                        </div>
                        <div class="gswd-yellow" style="border:1.5px solid #000; height:25px; display:flex; align-items:center; margin-bottom:12px;">
                            ${renderField('dispatchNote', d.dispatchNote, '', 'color:#dc2626; font-weight:800;', 'Packing / Dispatch note...')}
                        </div>

                        <!-- ASSEMBLE INFO Table -->
                        ${(d.isFamilyBasic || d.isFamilyFlex) ? `
                        <table class="gswd-tbl" style="border:1.8px solid #000;">
                            <tr style="height:28px;">
                                <td colspan="2" style="background:#e2e8f0; font-weight:800; font-size:13px; width:26%;">Tube Length</td>
                                <td style="background:#e2e8f0; font-weight:800; font-size:13px; width:30%;">Arm Bracket Position</td>
                                <td colspan="2" rowspan="2" style="font-weight:900; font-size:14px; width:44%;">ASSEMBLE INFO</td>
                            </tr>
                            <tr style="height:40px;">
                                <td colspan="2" style="font-size:17px; font-weight:900;">${d.tubeLengthMm}MM</td>
                                <td style="font-size:17px; font-weight:900;">
                                    ${renderField('armBracketPos', d.armBracketPos, '', 'font-size:17px; font-weight:900;')}
                                    ${d.armCount > 2 ? `<div style="font-size:9.5px; font-weight:800; color:#1d4ed8; line-height:1.15; margin-top:1px;">${d.armCount} ARMS (${esc(d.armPrimaryArrangement)}) · D:${d.armPosD}MM${d.armCount > 4 ? ` · E:${d.armPosE}MM` : ''}</div>` : ''}
                                </td>
                            </tr>
                            <tr style="height:24px;">
                                <td style="background:#e2e8f0; font-weight:800; font-size:11.5px; width:13%;">TRAY</td>
                                <td style="background:#e2e8f0; font-weight:800; font-size:11.5px; width:13%;">HOOD</td>
                                <td style="background:#e2e8f0; font-weight:800; font-size:11.5px; width:30%;">Wall-Bracket Qty</td>
                                <td colspan="2" style="background:#e2e8f0; font-weight:800; font-size:11.5px; width:44%;">Special Bracket</td>
                            </tr>
                            <tr style="height:36px;">
                                <td style="font-size:15px; font-weight:900;">${d.isFamilyFlex ? d.flexTrayHoodQty : d.basicTrayHoodQty}PCS</td>
                                <td style="font-size:15px; font-weight:900;">${d.isFamilyFlex ? d.flexTrayHoodQty : d.basicTrayHoodQty}PCS</td>
                                <td style="font-size:16px; font-weight:900;">${d.wallBracketQty}PCS</td>
                                <td style="width:33%; font-size:${sbFontSize}; font-weight:800;">
                                    ${renderField('specialBracketYesNo', d.specialBracketYesNo, '', `font-size:${sbFontSize}; font-weight:800;`)}
                                </td>
                                <td style="width:11%; font-size:16px; font-weight:900;">
                                    ${renderField('specialBracketQty', d.specialBracketQty, '', 'font-size:16px; font-weight:900;')}
                                </td>
                            </tr>
                        </table>
                        ` : `
                        <table class="gswd-tbl" style="border:1.8px solid #000;">
                            <tr style="height:28px;">
                                <td style="background:#e2e8f0; font-weight:800; font-size:13px; width:26%;">Tube Length</td>
                                <td style="background:#e2e8f0; font-weight:800; font-size:13px; width:30%;">Arm Bracket Position</td>
                                <td colspan="2" rowspan="2" style="font-weight:900; font-size:14px; width:44%;">ASSEMBLE INFO</td>
                            </tr>
                            <tr style="height:40px;">
                                <td style="font-size:17px; font-weight:900;">${d.tubeLengthMm}MM</td>
                                <td style="font-size:17px; font-weight:900;">
                                    ${renderField('armBracketPos', d.armBracketPos, '', 'font-size:17px; font-weight:900;')}
                                    ${d.armCount > 2 ? `<div style="font-size:9.5px; font-weight:800; color:#1d4ed8; line-height:1.15; margin-top:1px;">${d.armCount} ARMS (${esc(d.armPrimaryArrangement)}) · D:${d.armPosD}MM${d.armCount > 4 ? ` · E:${d.armPosE}MM` : ''}</div>` : ''}
                                </td>
                            </tr>
                            ${d.isMillennium ? `
                            <tr style="height:24px;">
                                <td style="background:#e2e8f0; font-weight:800; font-size:11.5px;">Wall-Bracket Qty</td>
                                <td style="background:#e2e8f0;"></td>
                                <td colspan="2" style="background:#e2e8f0; font-weight:800; font-size:11.5px;">Special Bracket</td>
                            </tr>
                            <tr style="height:36px;">
                                <td style="font-size:16px; font-weight:900;">${d.wallBracketQty}PCS</td>
                                <td></td>
                                <td style="width:33%; font-size:${sbFontSize}; font-weight:800;">
                                    ${renderField('specialBracketYesNo', d.specialBracketYesNo, '', `font-size:${sbFontSize}; font-weight:800;`)}
                                </td>
                                <td style="width:11%; font-size:15px; font-weight:900;">
                                    ${canEdit
                                        ? renderField('specialBracketQty', d.specialBracketQty, '', 'font-size:15px; font-weight:900;')
                                        : `<span class="gswd-readonly-txt" style="font-size:15px; font-weight:900;">${esc(/^\d+$/.test(String(d.specialBracketQty ?? '0').trim()) ? `${String(d.specialBracketQty ?? '0').trim()}PCS` : String(d.specialBracketQty ?? '0'))}</span>`
                                    }
                                </td>
                            </tr>
                            ` : `
                            <tr style="height:24px;">
                                <td style="background:#e2e8f0; font-weight:800; font-size:11.5px;">${d.isTitanOpenOrTrendy ? 'HOOD' : (d.isFamilyComplete ? 'Tray, Hood Bracket Qty' : 'T/B/Hood Bracket Qty')}</td>
                                <td style="background:#e2e8f0; font-weight:800; font-size:11.5px;">Wall-Bracket Qty</td>
                                <td colspan="2" style="background:#e2e8f0; font-weight:800; font-size:11.5px;">Special Bracket</td>
                            </tr>
                            <tr style="height:36px;">
                                <td style="font-size:16px; font-weight:900;">${d.isTitanOpenOrTrendy ? d.titanHoodBracketQty : (d.isFamilyComplete ? d.familyTrayHoodQty : d.stdBracketQty)}PCS</td>
                                <td style="font-size:16px; font-weight:900;">${d.wallBracketQty}PCS</td>
                                <td style="width:33%; font-size:${sbFontSize}; font-weight:800;">
                                    ${renderField('specialBracketYesNo', d.specialBracketYesNo, '', `font-size:${sbFontSize}; font-weight:800;`)}
                                </td>
                                <td style="width:11%; font-size:16px; font-weight:900;">
                                    ${renderField('specialBracketQty', d.specialBracketQty, '', 'font-size:16px; font-weight:900;')}
                                </td>
                            </tr>
                            `}
                        </table>
                        `}
                    </div>
                </div>

                <!-- REMARKS Box -->
                <div style="margin-top:6px;">
                    <div class="gswd-sec-pill">REMARKS</div>
                    <div class="gswd-yellow" style="border:1.8px solid #000; position:relative; min-height:92px; padding:4px 8px;">
                        <span style="position:absolute; top:4px; right:10px; font-size:11.5px; font-weight:900; color:#dc2626; pointer-events:none;">DANNY AREA</span>
                        ${canEdit
                            ? `<textarea class="gswd-remarks-area" data-wd-field="remarks" placeholder="Enter factory / installation remarks...">${esc(d.remarks)}</textarea>`
                            : `<div class="gswd-remarks-area" style="white-space:pre-wrap; text-align:left;">${esc(d.remarks)}</div>`
                        }
                    </div>
                </div>

                ${(Array.isArray(d.revisions) && d.revisions.length > 0) ? `
                    <!-- WORK DIRECTION REVISION LOG (100% English) -->
                    <div style="margin-top:8px;">
                        <div class="gswd-sec-pill" style="background:#fef3c7 !important; color:#92400e;">REVISION HISTORY (MODIFIED AFTER ISSUE)</div>
                        <table class="gswd-tbl">
                            <tr>
                                <td class="gswd-hdr" style="width:9%; background:#fde68a !important;">REV #</td>
                                <td class="gswd-hdr" style="width:18%; background:#fde68a !important;">DATE / BY</td>
                                <td class="gswd-hdr" style="width:45%; background:#fde68a !important;">SPECIFICATION CHANGES</td>
                                <td class="gswd-hdr" style="width:28%; background:#fde68a !important;">INVENTORY ADJUSTMENT</td>
                            </tr>
                            ${d.revisions.map(rv => {
                                const restockTxt = (Array.isArray(rv.bom_restocked) && rv.bom_restocked.length > 0)
                                    ? `Restocked: ${rv.bom_restocked.map(x => `${x.sku} (+${x.qty}${x.unit || 'EA'})`).join(', ')}`
                                    : '';
                                const deductTxt = (Array.isArray(rv.bom_deducted) && rv.bom_deducted.length > 0)
                                    ? `Deducted: ${rv.bom_deducted.map(x => `${x.sku} (-${x.qty}${x.unit || 'EA'})`).join(', ')}`
                                    : '';
                                const invCombined = [restockTxt, deductTxt].filter(Boolean).join(' | ') || 'No Stock Code Change';
                                const cleanActor = String(rv.revised_by || 'Sales Staff').replace(/\s*\([가-힣\s]+\)/g, '').trim() || 'Sales Staff';
                                return `
                                    <tr>
                                        <td style="font-weight:900; color:#b45309; background:#fffbeb;">REV ${esc(rv.rev_no)}</td>
                                        <td style="font-size:11px; font-weight:700;">${esc(rv.revised_at || '-')}<br><span style="color:#475569;">(${esc(cleanActor)})</span></td>
                                        <td style="text-align:left; font-size:11.5px; font-weight:800; padding:4px 8px;">${(rv.changes || []).map(c => esc(stripPriceInfo(c))).join('<br>')}</td>
                                        <td style="text-align:left; font-size:11px; font-weight:700; padding:4px 8px; color:#0f172a;">${esc(invCombined)}</td>
                                    </tr>
                                `;
                            }).join('')}
                        </table>
                    </div>
                ` : ''}
            </div>
        `;
    }

    function renderPage2Html(d) {
        const fabPosA = d.isTitanOpenOrTrendy ? (d.titanFabPosA || '20') : (d.isFamilyComplete ? '29' : (d.isFamilyFlex ? '35' : (d.isFamilyBasic ? '20' : (d.isMillennium ? '54' : '40'))));
        const fabPosB = d.isTitanOpenOrTrendy ? (d.titanFabPosB || '35') : (d.isFamilyComplete ? '60' : (d.isFamilyFlex ? '20' : (d.isFamilyBasic ? '51' : (d.isMillennium ? '39' : '25'))));
        const armPosMatch = String(d.armBracketPos || '').match(/\d+/);
        const armPosNum = armPosMatch ? parseInt(armPosMatch[0], 10) : ((d.isMillennium || d.isKompakt) ? 800 : 200);
        const fabPosC = (d.isFamilyBasic || d.isFamilyFlex || d.isFamilyComplete || d.isTitanOpenOrTrendy)
            ? ''
            : (d.isMillennium ? `${armPosNum + 105}MM` : `${armPosNum + 90}MM`);
        const armCount = Math.max(2, Number(d.armCount) || 2);
        const primaryArr = d.armPrimaryArrangement || (armCount === 5 ? 'L-L-L-R-R' : (armCount === 4 ? 'L-L-R-R' : (armCount === 3 ? 'L-L-R' : 'L-R')));
        const secondaryArr = d.armSecondaryArrangement !== undefined
            ? d.armSecondaryArrangement
            : (armCount === 5 ? 'L-L-R-R-R' : (armCount === 3 ? 'L-R-R' : ''));
        const posDStr = armCount > 2 && d.armPosD ? `${d.armPosD}MM` : '';
        const posEStr = armCount > 4 && d.armPosE ? `${d.armPosE}MM` : '';
        const arrSuffix = secondaryArr ? `${primaryArr} / ${secondaryArr}` : primaryArr;
        const topDiagramTitle = d.isMillennium
            ? `MILLENNIUM CASSETTE &amp; ARM BRACKET POSITION DIAGRAM (TOTAL WIDTH: ${d.widthMm}MM · ${armCount} ARMS · ${esc(arrSuffix)})`
            : `SQUARE BAR &amp; ARM BRACKET POSITION DIAGRAM (TOTAL WIDTH: ${d.widthMm}MM · ${armCount} ARMS · ${esc(arrSuffix)})`;

        // Build dynamic arm bracket positions along the 640px bar (x=40..680)
        // NOTE: C, D, E always measure from the outer bar end to the outer START EDGE of each arm bracket (not center).
        let extraArmSvg = '';
        if (armCount === 3) {
            extraArmSvg = `
                <line x1="40" y1="36" x2="343" y2="36" stroke="#1d4ed8" stroke-width="1" stroke-dasharray="3,2"/>
                <polygon points="40,36 46,33.5 46,38.5" fill="#1d4ed8"/>
                <polygon points="343,36 337,33.5 337,38.5" fill="#1d4ed8"/>
                <line x1="343" y1="26" x2="343" y2="52" stroke="#1d4ed8" stroke-width="1"/>
                <text x="270" y="32" font-size="11" font-weight="900" fill="#1d4ed8" text-anchor="middle">D (${esc(posDStr || '-')})</text>
                <rect x="343" y="52" width="34" height="42" rx="3" fill="#93c5fd" stroke="#1e3a8a" stroke-width="1.2"/>
                <text x="360" y="114" font-size="10.5" font-weight="900" fill="#1e3a8a" text-anchor="middle">MID (L/R)</text>
            `;
        } else if (armCount === 4) {
            extraArmSvg = `
                <line x1="40" y1="36" x2="242" y2="36" stroke="#1d4ed8" stroke-width="1" stroke-dasharray="3,2"/>
                <polygon points="40,36 46,33.5 46,38.5" fill="#1d4ed8"/>
                <polygon points="242,36 236,33.5 236,38.5" fill="#1d4ed8"/>
                <line x1="242" y1="26" x2="242" y2="52" stroke="#1d4ed8" stroke-width="1"/>
                <text x="195" y="32" font-size="10.5" font-weight="900" fill="#1d4ed8" text-anchor="middle">D (${esc(posDStr || '-')})</text>
                <rect x="242" y="52" width="34" height="42" rx="3" fill="#93c5fd" stroke="#1e3a8a" stroke-width="1.2"/>
                <text x="259" y="114" font-size="10.5" font-weight="900" fill="#1e3a8a" text-anchor="middle">LEFT 2</text>

                <line x1="478" y1="36" x2="680" y2="36" stroke="#1d4ed8" stroke-width="1" stroke-dasharray="3,2"/>
                <polygon points="478,36 484,33.5 484,38.5" fill="#1d4ed8"/>
                <polygon points="680,36 674,33.5 674,38.5" fill="#1d4ed8"/>
                <line x1="478" y1="26" x2="478" y2="52" stroke="#1d4ed8" stroke-width="1"/>
                <text x="525" y="32" font-size="10.5" font-weight="900" fill="#1d4ed8" text-anchor="middle">D (${esc(posDStr || '-')})</text>
                <rect x="444" y="52" width="34" height="42" rx="3" fill="#93c5fd" stroke="#1e3a8a" stroke-width="1.2"/>
                <text x="461" y="114" font-size="10.5" font-weight="900" fill="#1e3a8a" text-anchor="middle">RIGHT 2</text>
            `;
        } else if (armCount >= 5) {
            extraArmSvg = `
                <line x1="224" y1="26" x2="224" y2="52" stroke="#1d4ed8" stroke-width="1"/>
                <text x="224" y="22" font-size="10.5" font-weight="900" fill="#1d4ed8" text-anchor="middle">D (${esc(posDStr || '-')})</text>
                <rect x="224" y="52" width="34" height="42" rx="3" fill="#93c5fd" stroke="#1e3a8a" stroke-width="1.2"/>
                <text x="241" y="114" font-size="10" font-weight="900" fill="#1e3a8a" text-anchor="middle">LEFT 2</text>

                <line x1="343" y1="26" x2="343" y2="52" stroke="#b45309" stroke-width="1"/>
                <text x="343" y="22" font-size="10.5" font-weight="900" fill="#b45309" text-anchor="middle">E (${esc(posEStr || '-')})</text>
                <rect x="343" y="52" width="34" height="42" rx="3" fill="#fde68a" stroke="#92400e" stroke-width="1.2"/>
                <text x="360" y="114" font-size="10" font-weight="900" fill="#92400e" text-anchor="middle">CENTER</text>

                <line x1="496" y1="26" x2="496" y2="52" stroke="#1d4ed8" stroke-width="1"/>
                <text x="496" y="22" font-size="10.5" font-weight="900" fill="#1d4ed8" text-anchor="middle">D (${esc(posDStr || '-')})</text>
                <rect x="462" y="52" width="34" height="42" rx="3" fill="#93c5fd" stroke="#1e3a8a" stroke-width="1.2"/>
                <text x="479" y="114" font-size="10" font-weight="900" fill="#1e3a8a" text-anchor="middle">RIGHT 2</text>
            `;
        }

        const renderBracketPosRows = () => `
            <tr><td style="width:38%; font-weight:700;">A</td><td style="font-weight:800;">20MM</td></tr>
            <tr><td style="font-weight:700;">B</td><td style="font-weight:800;">20MM</td></tr>
            <tr><td style="font-weight:700;">C</td><td style="font-weight:800;">${esc(d.armBracketPos)}</td></tr>
            ${posDStr
                ? `<tr><td style="font-weight:700; color:#1d4ed8;">D</td><td style="font-weight:900; color:#1d4ed8;">${esc(posDStr)}</td></tr>`
                : '<tr style="height:22px;"><td></td><td></td></tr>'}
            ${posEStr
                ? `<tr><td style="font-weight:700; color:#b45309;">E</td><td style="font-weight:900; color:#b45309;">${esc(posEStr)}</td></tr>`
                : '<tr style="height:22px;"><td></td><td></td></tr>'}
        `;

        return `
            <div class="gswd-sheet" data-gswd-page="2">
                <div style="display:grid; grid-template-columns: 220px 1fr; gap:14px; align-items:start;">
                    <!-- Left Tables: BRACKET POSITION & FABRIC POSITION -->
                    <div>
                        <div class="gswd-sec-pill" style="margin-top:0;">BRACKET POSITION</div>
                        <table class="gswd-tbl">
                            <tr><td colspan="2" class="gswd-hdr" style="font-size:12px;">${esc(primaryArr)}</td></tr>
                            ${renderBracketPosRows()}
                        </table>
                        ${secondaryArr ? `
                        <table class="gswd-tbl" style="margin-top:8px;">
                            <tr><td colspan="2" class="gswd-hdr" style="font-size:12px;">${esc(secondaryArr)}</td></tr>
                            ${renderBracketPosRows()}
                        </table>
                        ` : ''}

                        <div class="gswd-sec-pill" style="margin-top:${secondaryArr ? '16px' : '26px'};">FABRIC POSITION</div>
                        <table class="gswd-tbl">
                            <tr><td colspan="2" class="gswd-hdr" style="font-size:12px;">${esc(primaryArr)}</td></tr>
                            <tr><td style="width:38%; font-weight:700;">A</td><td style="font-weight:800;">${fabPosA}MM</td></tr>
                            <tr><td style="font-weight:700;">B</td><td style="font-weight:800;">${fabPosB}MM</td></tr>
                            ${(d.isFamilyBasic || d.isFamilyFlex || d.isFamilyComplete || d.isTitanOpenOrTrendy)
                                ? '<tr style="height:22px;"><td></td><td></td></tr>'
                                : `<tr><td style="font-weight:700;">C</td><td style="font-weight:800;">${fabPosC}</td></tr>`
                            }
                            <tr style="height:22px;"><td></td><td></td></tr>
                            <tr style="height:22px;"><td></td><td></td></tr>
                        </table>
                    </div>

                    <!-- Right Technical Assembly Diagrams -->
                    <div style="display:flex; flex-direction:column; gap:14px;">
                        <div style="border:1.2px solid #000; padding:14px 18px; background:#fff;">
                            <div style="font-size:11.5px; font-weight:800; color:#334155; margin-bottom:6px;">${topDiagramTitle}</div>
                            <svg viewBox="0 0 720 145" style="width:100%; height:135px; display:block;">
                                <!-- Dimension C Left & Right (bar outer end to bracket START edge) -->
                                <line x1="40" y1="22" x2="136" y2="22" stroke="#000" stroke-width="1"/>
                                <polygon points="40,22 46,19.5 46,24.5" fill="#000"/>
                                <polygon points="136,22 130,19.5 130,24.5" fill="#000"/>
                                <line x1="40" y1="12" x2="40" y2="56" stroke="#475569" stroke-width="0.9"/>
                                <line x1="136" y1="12" x2="136" y2="52" stroke="#475569" stroke-width="0.9"/>
                                <text x="88" y="16" font-size="12" font-weight="800" text-anchor="middle">C (${esc(d.armBracketPos)})</text>

                                <line x1="584" y1="22" x2="680" y2="22" stroke="#000" stroke-width="1"/>
                                <polygon points="584,22 590,19.5 590,24.5" fill="#000"/>
                                <polygon points="680,22 674,19.5 674,24.5" fill="#000"/>
                                <line x1="584" y1="12" x2="584" y2="52" stroke="#475569" stroke-width="0.9"/>
                                <line x1="680" y1="12" x2="680" y2="56" stroke="#475569" stroke-width="0.9"/>
                                <text x="632" y="16" font-size="12" font-weight="800" text-anchor="middle">C (${esc(d.armBracketPos)})</text>

                                <!-- Cassette / Square Bar -->
                                <rect x="40" y="60" width="640" height="18" fill="#cbd5e1" stroke="#475569" stroke-width="1.2"/>
                                <!-- End brackets A & B -->
                                <rect x="52" y="38" width="10" height="44" fill="#94a3b8" stroke="#334155"/>
                                <rect x="658" y="38" width="10" height="44" fill="#94a3b8" stroke="#334155"/>
                                <!-- A & B end gap witness lines -->
                                <line x1="40" y1="84" x2="40" y2="104" stroke="#475569" stroke-width="0.8"/>
                                <line x1="52" y1="84" x2="52" y2="104" stroke="#475569" stroke-width="0.8"/>
                                <line x1="40" y1="98" x2="52" y2="98" stroke="#000" stroke-width="0.9"/>
                                <line x1="668" y1="84" x2="668" y2="104" stroke="#475569" stroke-width="0.8"/>
                                <line x1="680" y1="84" x2="680" y2="104" stroke="#475569" stroke-width="0.8"/>
                                <line x1="668" y1="98" x2="680" y2="98" stroke="#000" stroke-width="0.9"/>

                                <!-- Outer Left & Right Arm Brackets (start edges at x=136 and x=584) -->
                                <rect x="136" y="52" width="34" height="42" rx="3" fill="#94a3b8" stroke="#1e293b" stroke-width="1.2"/>
                                <rect x="550" y="52" width="34" height="42" rx="3" fill="#94a3b8" stroke="#1e293b" stroke-width="1.2"/>
                                ${extraArmSvg}
                                <text x="153" y="114" font-size="11" font-weight="900" text-anchor="middle">${armCount >= 4 ? 'LEFT 1' : 'LEFT'}</text>
                                <text x="567" y="114" font-size="11" font-weight="900" text-anchor="middle">${armCount >= 4 ? 'RIGHT 1' : 'RIGHT'}</text>
                                <text x="46" y="116" font-size="11" font-weight="900" text-anchor="middle">A (20)</text>
                                <text x="674" y="116" font-size="11" font-weight="900" text-anchor="middle">B (20)</text>
                            </svg>
                        </div>

                        <div style="border:1.2px solid #000; padding:14px 18px; background:#fff;">
                            <div style="font-size:11.5px; font-weight:800; color:#334155; margin-bottom:6px;">ROLLER TUBE (${d.tubeLengthMm}MM) · FABRIC (${esc(d.skinWidthStr)}) · FRONT PROFILE (${d.frontProfileMm}MM)</div>
                            <svg viewBox="0 0 720 145" style="width:100%; height:135px; display:block;">
                                <!-- Tube bar -->
                                <rect x="40" y="18" width="640" height="18" rx="4" fill="#94a3b8" stroke="#334155" stroke-width="1.2"/>
                                <text x="360" y="31" font-size="11" font-weight="900" text-anchor="middle">Tube bar (${d.tubeLengthMm}MM)</text>
                                <text x="26" y="31" font-size="12" font-weight="900">9</text>
                                <text x="690" y="31" font-size="12" font-weight="900">9</text>
                                <!-- Fabric -->
                                <rect x="56" y="36" width="608" height="32" fill="#e2e8f0" stroke="#64748b" stroke-dasharray="3,2"/>
                                <text x="360" y="56" font-size="11.5" font-weight="900" text-anchor="middle">Fabric (${esc(d.skinWidthStr)})</text>
                                <text x="72" y="56" font-size="12" font-weight="900">A (${fabPosA})</text>
                                <text x="646" y="56" font-size="12" font-weight="900" text-anchor="end">B (${fabPosB})</text>
                                <!-- Front Profile -->
                                <rect x="44" y="68" width="632" height="22" rx="4" fill="#cbd5e1" stroke="#334155" stroke-width="1.2"/>
                                <text x="360" y="83" font-size="11" font-weight="900" text-anchor="middle">Front Profile (${d.frontProfileMm}MM)</text>
                                <!-- C markers -->
                                <line x1="44" y1="115" x2="185" y2="115" stroke="#000" stroke-width="1"/>
                                <rect x="185" y="104" width="10" height="22" fill="#475569"/>
                                <text x="115" y="111" font-size="11" font-weight="800" text-anchor="middle">${fabPosC ? `C (${fabPosC})` : 'C'}</text>
                                <rect x="525" y="104" width="10" height="22" fill="#475569"/>
                                <line x1="535" y1="115" x2="676" y2="115" stroke="#000" stroke-width="1"/>
                                <text x="605" y="111" font-size="11" font-weight="800" text-anchor="middle">${fabPosC ? `C (${fabPosC})` : 'C'}</text>
                            </svg>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }

    function renderPage3Html(d) {
        const lb = d.isMaxiLed
            ? (d.ledBarProfile || resolveLedBarProfileInfo(d.widthMm, d.pcColor, d.qty))
            : null;
        const lbQtyLabel = lb ? (d.qty > 1 ? `${lb.requiredQty}EA (1EA×${d.qty})` : '1EA') : '-';
        const lbOffcutBg = lb ? (lb.keepOffcut ? '#ecfdf5' : '#fef2f2') : 'transparent';
        const lbOffcutColor = lb ? (lb.keepOffcut ? '#047857' : '#dc2626') : '#64748b';

        if (d.isFamilyComplete) {
            const sq = d.familySquareBar || resolveFamilySquareBarInfo(d.widthMm, d.pcColor, d.qty, 40);
            const fp = d.familyFrontProfile || resolveFamilyFrontProfileInfo(d.widthMm, d.pcColor, d.qty, 80);
            const hasHood = String(d.hoodOption || 'NO').toUpperCase() === 'YES';
            const hd = hasHood ? (d.familyHoodProfile || resolveFamilyHoodProfileInfo(d.widthMm, d.pcColor, d.qty)) : null;
            const isDefaultTray = String(d.trayOption || 'DEFAULT').toUpperCase() === 'DEFAULT';
            const tr = d.familyTrayProfile || resolveFamilyTrayProfileInfo(d.widthMm, d.pcColor, d.qty, isDefaultTray ? 200 : null);
            const unitQtyLabel = d.qty > 1 ? `${d.qty}EA (1EA×${d.qty})` : '1EA';
            const pcLabel = d.pcApplied === 'YES' ? (d.pcColor || 'White') : '-';
            const trayQtyLabel = isDefaultTray ? (d.qty > 1 ? `${2 * d.qty}EA (2×${d.qty})` : '2EA') : unitQtyLabel;
            const trayLenLabel = isDefaultTray ? '100MM X 2' : `${d.trayProfileMm}MM`;
            const offcutStyle = (prof) => prof
                ? `background:${prof.keepOffcut ? '#ecfdf5' : '#fef2f2'} !important; color:${prof.keepOffcut ? '#047857' : '#dc2626'}; font-weight:900; font-size:13px;`
                : 'color:#64748b;';
            return `
                <div class="gswd-sheet" data-gswd-page="3">
                    <div class="gswd-sec-pill" style="margin-top:0;">PROFILE INFO</div>
                    <table class="gswd-tbl">
                        <tr>
                            <td class="gswd-hdr" style="width:9%;">IMAGE</td>
                            <td class="gswd-hdr" style="width:20%;">PROFILE NAME</td>
                            <td class="gswd-hdr" style="width:8%;">QTY</td>
                            <td class="gswd-hdr" style="width:12%;">LENGTH</td>
                            <td class="gswd-hdr" style="width:16%;">POWDER COATING</td>
                            <td class="gswd-hdr" style="width:18%;">STOCK CODE</td>
                            <td class="gswd-hdr" style="width:17%;">REMAINING LENGTH</td>
                        </tr>
                        <tr style="height:44px;">
                            ${renderProfileThumbTd(sq.sku, false, 'SQUARE BAR')}
                            <td style="font-weight:900;">SQUARE BAR</td>
                            <td style="font-weight:900; font-size:13px;">${esc(unitQtyLabel)}</td>
                            <td class="gswd-val-lg">${d.squareBarMm}MM</td>
                            <td style="font-weight:800;">${esc(pcLabel)}</td>
                            <td class="gswd-yellow" style="font-family:'Consolas',monospace; font-size:13px; font-weight:900; letter-spacing:0.2px;">${esc(sq.sku)}</td>
                            <td style="${offcutStyle(sq)}">${esc(sq.remainLabel)}</td>
                        </tr>
                        <tr style="height:44px;">
                            ${renderProfileThumbTd(fp.sku, false, 'FRONT')}
                            <td style="font-weight:900;">FRONT PROFILE</td>
                            <td style="font-weight:900; font-size:13px;">${esc(unitQtyLabel)}</td>
                            <td class="gswd-val-lg">${d.frontProfileMm}MM</td>
                            <td style="font-weight:800;">${esc(pcLabel)}</td>
                            <td class="gswd-yellow" style="font-family:'Consolas',monospace; font-size:13px; font-weight:900; letter-spacing:0.2px;">${esc(fp.sku)}</td>
                            <td style="${offcutStyle(fp)}">${esc(fp.remainLabel)}</td>
                        </tr>
                        <tr style="height:44px;">
                            ${renderProfileThumbTd(hd ? hd.sku : '', !hasHood, 'HOOD')}
                            <td style="font-weight:${hasHood ? '900' : '800'}; color:${hasHood ? '#000' : '#64748b'};">HOOD PROFILE</td>
                            <td style="font-weight:${hasHood ? '900' : '700'}; color:${hasHood ? '#000' : '#64748b'};">${hasHood ? esc(unitQtyLabel) : '-'}</td>
                            <td class="gswd-val-lg" style="color:${hasHood ? '#000' : '#64748b'};">${hasHood ? `${d.hoodProfileMm}MM` : '-'}</td>
                            <td style="font-weight:800; color:${hasHood ? '#000' : '#64748b'};">${hasHood ? esc(pcLabel) : '-'}</td>
                            ${hd
                                ? `<td class="gswd-yellow" style="font-family:'Consolas',monospace; font-size:13px; font-weight:900; letter-spacing:0.2px;">${esc(hd.sku)}</td>`
                                : `<td style="font-size:11px; color:#64748b; font-weight:700;">N/A (No Hood)</td>`
                            }
                            <td style="${offcutStyle(hd)}">${hd ? esc(hd.remainLabel) : '-'}</td>
                        </tr>
                        <tr style="height:44px;">
                            ${renderProfileThumbTd(lb ? lb.sku : '', !lb, 'LED BAR')}
                            <td style="font-weight:900;">LED BAR</td>
                            <td style="font-weight:${lb ? '900' : '700'}; font-size:${lb ? '13px' : '12px'};">${esc(lbQtyLabel)}</td>
                            <td class="gswd-val-lg">${lb ? `${d.ledBarMm}MM` : '-'}</td>
                            <td style="font-weight:${lb ? '800' : '600'};">${lb ? esc(d.pcColor || 'White') : '-'}</td>
                            ${lb
                                ? `<td class="gswd-yellow" style="font-family:'Consolas',monospace; font-size:13px; font-weight:900; letter-spacing:0.2px;">${esc(lb.sku)}</td>`
                                : `<td style="font-size:11px; color:#475569;">N/A</td>`
                            }
                            <td style="${lb ? `background:${lbOffcutBg} !important; color:${lbOffcutColor}; font-weight:900; font-size:13px;` : 'color:#64748b;'}">
                                ${lb ? esc(lb.remainLabel) : '-'}
                            </td>
                        </tr>
                        <tr style="height:36px;">
                            ${renderProfileThumbTd('', true)}
                            <td style="font-weight:800; color:#64748b;">BOTTOM PROFILE</td>
                            <td style="color:#64748b;">-</td>
                            <td style="color:#64748b;">-</td>
                            <td style="color:#64748b;">-</td>
                            <td style="font-size:11px; color:#64748b;">N/A (Not Used)</td>
                            <td style="color:#64748b;">-</td>
                        </tr>
                        <tr style="height:44px;">
                            ${renderProfileThumbTd(tr.sku, false, 'TRAY')}
                            <td style="font-weight:900;">TRAY PROFILE</td>
                            <td style="font-weight:900; font-size:13px;">${esc(trayQtyLabel)}</td>
                            <td class="gswd-val-lg">${esc(trayLenLabel)}</td>
                            <td style="font-weight:800;">${esc(pcLabel)}</td>
                            <td class="gswd-yellow" style="font-family:'Consolas',monospace; font-size:13px; font-weight:900; letter-spacing:0.2px;">${esc(tr.sku)}</td>
                            <td style="${offcutStyle(tr)}">${esc(tr.remainLabel)}</td>
                        </tr>
                        <tr style="height:44px;">
                            ${renderProfileThumbTd('', false, `ROLLER TUBE ${d.rollerTubeDia}`)}
                            <td style="font-weight:800;">ROLLER TUBE ${esc(d.rollerTubeDia.toUpperCase())}</td>
                            <td style="font-weight:700;">-</td>
                            <td class="gswd-val-lg">${d.tubeLengthMm}MM</td>
                            <td>Galvanised</td>
                            <td style="font-size:11px; color:#475569;">Grooved Tube</td>
                            <td style="color:#64748b;">-</td>
                        </tr>
                    </table>
                </div>
            `;
        }

        if (d.isTitanOpenOrTrendy) {
            const sq = d.familySquareBar || resolveFamilySquareBarInfo(d.widthMm, d.pcColor, d.qty, 20);
            const fp = d.familyFrontProfile || resolveFamilyFrontProfileInfo(d.widthMm, d.pcColor, d.qty, 98);
            const hd = d.familyHoodProfile || resolveFamilyHoodProfileInfo(d.widthMm, d.pcColor, d.qty);
            const tr = d.familyTrayProfile || resolveFamilyTrayProfileInfo(d.widthMm, d.pcColor, d.qty);
            const unitQtyLabel = d.qty > 1 ? `${d.qty}EA (1EA×${d.qty})` : '1EA';
            const pcLabel = (d.pcApplied === 'NO' || /part\s*only/i.test(d.pcType)) ? 'In stock' : (d.pcColor || 'YES');
            const offcutStyle = (prof) => prof
                ? `background:${prof.keepOffcut ? '#ecfdf5' : '#fef2f2'} !important; color:${prof.keepOffcut ? '#047857' : '#dc2626'}; font-weight:900; font-size:13px;`
                : 'color:#64748b;';
            return `
                <div class="gswd-sheet" data-gswd-page="3">
                    <div class="gswd-sec-pill" style="margin-top:0;">BRACKET INFO</div>
                    <table class="gswd-tbl" style="width:65%; margin-bottom:14px;">
                        <tr>
                            <td class="gswd-hdr">TRAY BRACKET</td>
                            <td class="gswd-hdr">HOOD BRACKET</td>
                            <td class="gswd-hdr">BOTTOM BRACKET</td>
                            <td class="gswd-hdr">BRACKET SPACING</td>
                        </tr>
                        <tr style="height:30px;">
                            <td class="gswd-val-lg">${d.titanHoodBracketQty}PCS</td>
                            <td class="gswd-val-lg">${d.titanHoodBracketQty}PCS</td>
                            <td style="color:#64748b; font-weight:700;">-</td>
                            <td class="gswd-val-lg">${d.titanHoodSpacingMm}MM</td>
                        </tr>
                    </table>

                    <div class="gswd-sec-pill" style="margin-top:0;">PROFILE INFO</div>
                    <table class="gswd-tbl">
                        <tr>
                            <td class="gswd-hdr" style="width:9%;">IMAGE</td>
                            <td class="gswd-hdr" style="width:20%;">PROFILE NAME</td>
                            <td class="gswd-hdr" style="width:8%;">QTY</td>
                            <td class="gswd-hdr" style="width:12%;">LENGTH</td>
                            <td class="gswd-hdr" style="width:16%;">POWDER COATING</td>
                            <td class="gswd-hdr" style="width:18%;">STOCK CODE</td>
                            <td class="gswd-hdr" style="width:17%;">REMAINING LENGTH</td>
                        </tr>
                        <tr style="height:44px;">
                            ${renderProfileThumbTd(sq.sku, false, 'SQUARE BAR')}
                            <td style="font-weight:900;">SQUARE BAR</td>
                            <td style="font-weight:900; font-size:13px;">${esc(unitQtyLabel)}</td>
                            <td class="gswd-val-lg">${d.squareBarMm}MM</td>
                            <td style="font-weight:800;">${esc(pcLabel)}</td>
                            <td class="gswd-yellow" style="font-family:'Consolas',monospace; font-size:13px; font-weight:900; letter-spacing:0.2px;">${esc(sq.sku)}</td>
                            <td style="${offcutStyle(sq)}">${esc(sq.remainLabel)}</td>
                        </tr>
                        <tr style="height:44px;">
                            ${renderProfileThumbTd(fp.sku, false, 'FRONT')}
                            <td style="font-weight:900;">FRONT PROFILE</td>
                            <td style="font-weight:900; font-size:13px;">${esc(unitQtyLabel)}</td>
                            <td class="gswd-val-lg">${d.frontProfileMm}MM</td>
                            <td style="font-weight:800;">${esc(pcLabel)}</td>
                            <td class="gswd-yellow" style="font-family:'Consolas',monospace; font-size:13px; font-weight:900; letter-spacing:0.2px;">${esc(fp.sku)}</td>
                            <td style="${offcutStyle(fp)}">${esc(fp.remainLabel)}</td>
                        </tr>
                        <tr style="height:44px;">
                            ${renderProfileThumbTd(hd.sku, false, 'HOOD')}
                            <td style="font-weight:900;">HOOD PROFILE</td>
                            <td style="font-weight:900; font-size:13px;">${esc(unitQtyLabel)}</td>
                            <td class="gswd-val-lg">${d.hoodProfileMm}MM</td>
                            <td style="font-weight:800;">${esc(pcLabel)}</td>
                            <td class="gswd-yellow" style="font-family:'Consolas',monospace; font-size:13px; font-weight:900; letter-spacing:0.2px;">${esc(hd.sku)}</td>
                            <td style="${offcutStyle(hd)}">${esc(hd.remainLabel)}</td>
                        </tr>
                        <tr style="height:44px;">
                            ${renderProfileThumbTd(tr.sku, false, 'TRAY')}
                            <td style="font-weight:900;">TRAY PROFILE</td>
                            <td style="font-weight:900; font-size:13px;">${esc(unitQtyLabel)}</td>
                            <td class="gswd-val-lg">${d.trayProfileMm}MM</td>
                            <td style="font-weight:800;">${esc(pcLabel)}</td>
                            <td class="gswd-yellow" style="font-family:'Consolas',monospace; font-size:13px; font-weight:900; letter-spacing:0.2px;">${esc(tr.sku)}</td>
                            <td style="${offcutStyle(tr)}">${esc(tr.remainLabel)}</td>
                        </tr>
                        <tr style="height:44px;">
                            ${renderProfileThumbTd('', false, `ROLLER TUBE ${d.rollerTubeDia}`)}
                            <td style="font-weight:800;">ROLLER TUBE ${esc(d.rollerTubeDia.toUpperCase())}</td>
                            <td style="font-weight:700;">-</td>
                            <td class="gswd-val-lg">${d.tubeLengthMm}MM</td>
                            <td>Galvanised</td>
                            <td style="font-size:11px; color:#475569;">Grooved Tube (${esc(d.rollerTubeDia.toUpperCase())})</td>
                            <td style="color:#64748b;">-</td>
                        </tr>
                    </table>
                </div>
            `;
        }

        if (d.isFamilyBasic || d.isFamilyFlex) {
            const sq = d.familySquareBar || resolveFamilySquareBarInfo(d.widthMm, d.pcColor, d.qty, 20);
            const fp = d.familyFrontProfile || resolveFamilyFrontProfileInfo(d.widthMm, d.pcColor, d.qty, 98);
            const hd = d.familyHoodProfile || resolveFamilyHoodProfileInfo(d.widthMm, d.pcColor, d.qty);
            const tr = d.familyTrayProfile || resolveFamilyTrayProfileInfo(d.widthMm, d.pcColor, d.qty);
            const unitQtyLabel = d.qty > 1 ? `${d.qty}EA (1EA×${d.qty})` : '1EA';
            const pcLabel = d.pcApplied === 'YES' ? (d.pcColor || 'White') : '-';
            const modelNameShort = d.isFamilyFlex ? 'Family Flex' : 'Family Basic';
            const offcutStyle = (prof) => prof
                ? `background:${prof.keepOffcut ? '#ecfdf5' : '#fef2f2'} !important; color:${prof.keepOffcut ? '#047857' : '#dc2626'}; font-weight:900; font-size:13px;`
                : 'color:#64748b;';
            return `
                <div class="gswd-sheet" data-gswd-page="3">
                    <div class="gswd-sec-pill" style="margin-top:0;">PROFILE INFO</div>
                    <table class="gswd-tbl">
                        <tr>
                            <td class="gswd-hdr" style="width:9%;">IMAGE</td>
                            <td class="gswd-hdr" style="width:20%;">PROFILE NAME</td>
                            <td class="gswd-hdr" style="width:8%;">QTY</td>
                            <td class="gswd-hdr" style="width:12%;">LENGTH</td>
                            <td class="gswd-hdr" style="width:16%;">POWDER COATING</td>
                            <td class="gswd-hdr" style="width:18%;">STOCK CODE</td>
                            <td class="gswd-hdr" style="width:17%;">REMAINING LENGTH</td>
                        </tr>
                        <tr style="height:44px;">
                            ${renderProfileThumbTd(sq.sku, false, 'SQUARE BAR')}
                            <td style="font-weight:900;">SQUARE BAR</td>
                            <td style="font-weight:900; font-size:13px;">${esc(unitQtyLabel)}</td>
                            <td class="gswd-val-lg">${d.squareBarMm}MM</td>
                            <td style="font-weight:800;">${esc(pcLabel)}</td>
                            <td class="gswd-yellow" style="font-family:'Consolas',monospace; font-size:13px; font-weight:900; letter-spacing:0.2px;">${esc(sq.sku)}</td>
                            <td style="${offcutStyle(sq)}">${esc(sq.remainLabel)}</td>
                        </tr>
                        <tr style="height:44px;">
                            ${renderProfileThumbTd(fp.sku, false, 'FRONT')}
                            <td style="font-weight:900;">FRONT PROFILE</td>
                            <td style="font-weight:900; font-size:13px;">${esc(unitQtyLabel)}</td>
                            <td class="gswd-val-lg">${d.frontProfileMm}MM</td>
                            <td style="font-weight:800;">${esc(pcLabel)}</td>
                            <td class="gswd-yellow" style="font-family:'Consolas',monospace; font-size:13px; font-weight:900; letter-spacing:0.2px;">${esc(fp.sku)}</td>
                            <td style="${offcutStyle(fp)}">${esc(fp.remainLabel)}</td>
                        </tr>
                        <tr style="height:44px;">
                            ${renderProfileThumbTd(hd.sku, false, 'HOOD')}
                            <td style="font-weight:900;">HOOD PROFILE</td>
                            <td style="font-weight:900; font-size:13px;">${esc(unitQtyLabel)}</td>
                            <td class="gswd-val-lg">${d.hoodProfileMm}MM</td>
                            <td style="font-weight:800;">${esc(pcLabel)}</td>
                            <td class="gswd-yellow" style="font-family:'Consolas',monospace; font-size:13px; font-weight:900; letter-spacing:0.2px;">${esc(hd.sku)}</td>
                            <td style="${offcutStyle(hd)}">${esc(hd.remainLabel)}</td>
                        </tr>
                        <tr style="height:44px;">
                            ${renderProfileThumbTd(lb ? lb.sku : '', !lb, 'LED BAR')}
                            <td style="font-weight:900;">LED BAR</td>
                            <td style="font-weight:${lb ? '900' : '700'}; font-size:${lb ? '13px' : '12px'};">${esc(lbQtyLabel)}</td>
                            <td class="gswd-val-lg">${lb ? `${d.ledBarMm}MM` : '-'}</td>
                            <td style="font-weight:${lb ? '800' : '600'};">${lb ? esc(d.pcColor || 'White') : '-'}</td>
                            ${lb
                                ? `<td class="gswd-yellow" style="font-family:'Consolas',monospace; font-size:13px; font-weight:900; letter-spacing:0.2px;">${esc(lb.sku)}</td>`
                                : `<td style="font-size:11px; color:#475569;">N/A</td>`
                            }
                            <td style="${lb ? `background:${lbOffcutBg} !important; color:${lbOffcutColor}; font-weight:900; font-size:13px;` : 'color:#64748b;'}">
                                ${lb ? esc(lb.remainLabel) : '-'}
                            </td>
                        </tr>
                        <tr style="height:36px;">
                            ${renderProfileThumbTd('', true)}
                            <td style="font-weight:800; color:#64748b;">BOTTOM PROFILE</td>
                            <td style="color:#64748b;">-</td>
                            <td style="color:#64748b;">-</td>
                            <td style="color:#64748b;">-</td>
                            <td style="font-size:11px; color:#64748b;">N/A (Not Used)</td>
                            <td style="color:#64748b;">-</td>
                        </tr>
                        <tr style="height:44px;">
                            ${renderProfileThumbTd(tr.sku, false, 'TRAY')}
                            <td style="font-weight:900;">TRAY PROFILE</td>
                            <td style="font-weight:900; font-size:13px;">${esc(unitQtyLabel)}</td>
                            <td class="gswd-val-lg">${d.trayProfileMm}MM</td>
                            <td style="font-weight:800;">${esc(pcLabel)}</td>
                            <td class="gswd-yellow" style="font-family:'Consolas',monospace; font-size:13px; font-weight:900; letter-spacing:0.2px;">${esc(tr.sku)}</td>
                            <td style="${offcutStyle(tr)}">${esc(tr.remainLabel)}</td>
                        </tr>
                        <tr style="height:44px;">
                            ${renderProfileThumbTd('', false, `ROLLER TUBE ${d.rollerTubeDia}`)}
                            <td style="font-weight:800;">ROLLER TUBE ${esc(d.rollerTubeDia.toUpperCase())}</td>
                            <td style="font-weight:700;">-</td>
                            <td class="gswd-val-lg">${d.tubeLengthMm}MM</td>
                            <td>Galvanised</td>
                            <td style="font-size:11px; color:#475569;">Grooved Tube</td>
                            <td style="color:#64748b;">-</td>
                        </tr>
                    </table>

                    <!-- Family Basic / Family Flex Trimming Callout Boxes (100% English) -->
                    <div style="display:grid; grid-template-columns: 1fr 1fr; gap:18px; margin-top:14px;">
                        <div>
                            <div style="text-align:center; font-weight:900; font-size:13px; margin-bottom:4px;">BOTTOM PROFILE TRIMMING</div>
                            <div style="border:1.2px solid #000; padding:14px; text-align:center; background:#f8fafc; min-height:110px; display:flex; flex-direction:column; justify-content:center; gap:6px;">
                                <div style="font-weight:800; font-size:13px; color:#64748b;">Not Applicable</div>
                                <div style="font-size:12px; color:#64748b;">(${modelNameShort} — No Bottom Profile)</div>
                            </div>
                        </div>
                        <div>
                            <div style="text-align:center; font-weight:900; font-size:13px; margin-bottom:4px;">TRAY PROFILE TRIMMING</div>
                            <div style="border:1.2px solid #000; padding:14px; text-align:center; background:#f8fafc; min-height:110px; display:flex; flex-direction:column; justify-content:center; gap:6px;">
                                ${d.isFamilyFlex ? `
                                <div style="font-weight:800; font-size:13px; color:#0f172a;">Notch Both Ends <strong>40mm</strong> × Depth <strong>~52mm</strong> to Front Screw Line</div>
                                <div style="font-size:12px; color:#475569;">(Trim 40mm at Both Left/Right Ends · ~52mm Depth to Front Screw Line)</div>
                                ` : `
                                <div style="font-weight:800; font-size:12.5px; color:#0f172a;">Drill <strong>Ø50mm</strong> Hole Saw at <strong>60mm</strong> from End · <strong>29mm</strong> from Edge (Cut 1 Line Behind Screw Hole)</div>
                                <div style="font-size:12px; color:#475569;">Notch Both Ends <strong>40mm</strong> × Depth <strong>~52mm</strong> to Front Screw Line</div>
                                `}
                            </div>
                        </div>
                    </div>
                </div>
            `;
        }

        if (d.isMillennium) {
            const mf = d.millenniumFrontProfile || resolveMillenniumFrontProfileInfo(d.widthMm, d.pcColor, d.qty);
            const mh = d.millenniumHoodProfile || resolveMillenniumHoodProfileInfo(d.widthMm, d.pcColor, d.qty);
            const mb = d.millenniumBottomProfile || resolveMillenniumBottomProfileInfo(d.widthMm, d.pcColor, d.qty);
            const mt = d.millenniumTrayProfile || resolveMillenniumTrayProfileInfo(d.widthMm, d.pcColor, d.qty);
            const mfQtyLabel = d.qty > 1 ? `${mf.requiredQty}EA (1EA×${d.qty})` : '1EA';
            const mhQtyLabel = d.qty > 1 ? `${mh.requiredQty}EA (1EA×${d.qty})` : '1EA';
            const mbQtyLabel = d.qty > 1 ? `${mb.requiredQty}EA (1EA×${d.qty})` : '1EA';
            const mtQtyLabel = d.qty > 1 ? `${mt.requiredQty}EA (1EA×${d.qty})` : '1EA';
            const mfOffcutBg = mf.keepOffcut ? '#ecfdf5' : '#fef2f2';
            const mfOffcutColor = mf.keepOffcut ? '#047857' : '#dc2626';
            const mhOffcutBg = mh.keepOffcut ? '#ecfdf5' : '#fef2f2';
            const mhOffcutColor = mh.keepOffcut ? '#047857' : '#dc2626';
            const mbOffcutBg = mb.keepOffcut ? '#ecfdf5' : '#fef2f2';
            const mbOffcutColor = mb.keepOffcut ? '#047857' : '#dc2626';
            const mtOffcutBg = mt.keepOffcut ? '#ecfdf5' : '#fef2f2';
            const mtOffcutColor = mt.keepOffcut ? '#047857' : '#dc2626';

            return `
                <div class="gswd-sheet" data-gswd-page="3">
                    <div class="gswd-sec-pill" style="margin-top:0;">PROFILE INFO</div>
                    <table class="gswd-tbl">
                        <tr>
                            <td class="gswd-hdr" style="width:9%;">IMAGE</td>
                            <td class="gswd-hdr" style="width:20%;">PROFILE NAME</td>
                            <td class="gswd-hdr" style="width:8%;">QTY</td>
                            <td class="gswd-hdr" style="width:12%;">LENGTH</td>
                            <td class="gswd-hdr" style="width:16%;">POWDER COATING</td>
                            <td class="gswd-hdr" style="width:18%;">STOCK CODE</td>
                            <td class="gswd-hdr" style="width:17%;">REMAINING LENGTH</td>
                        </tr>
                        <tr style="height:44px;">
                            ${renderProfileThumbTd(mf.sku, false, 'MILLENNIUM FRONT')}
                            <td style="font-weight:900;">MILLENNIUM FRONT<div style="font-size:10px; font-weight:700; color:#475569;">(FRONT PROFILE)</div></td>
                            <td style="font-weight:900; font-size:13px;">${esc(mfQtyLabel)}</td>
                            <td class="gswd-val-lg">${d.frontProfileMm}MM</td>
                            <td style="font-weight:800;">${esc(d.pcColor || 'White')}</td>
                            <td class="gswd-yellow" style="font-family:'Consolas',monospace; font-size:13px; font-weight:900; letter-spacing:0.2px;">
                                ${esc(mf.sku)}
                            </td>
                            <td style="background:${mfOffcutBg} !important; color:${mfOffcutColor}; font-weight:900; font-size:13px;">
                                ${esc(mf.remainLabel)}
                            </td>
                        </tr>
                        <tr style="height:44px;">
                            ${renderProfileThumbTd(mh.sku, false, 'MILLENNIUM HOOD')}
                            <td style="font-weight:900;">MILLENNIUM HOOD<div style="font-size:10px; font-weight:700; color:#475569;">(HOOD PROFILE)</div></td>
                            <td style="font-weight:900; font-size:13px;">${esc(mhQtyLabel)}</td>
                            <td class="gswd-val-lg">${d.hoodProfileMm}MM</td>
                            <td style="font-weight:800;">${esc(d.pcColor || 'White')}</td>
                            <td class="gswd-yellow" style="font-family:'Consolas',monospace; font-size:13px; font-weight:900; letter-spacing:0.2px;">
                                ${esc(mh.sku)}
                            </td>
                            <td style="background:${mhOffcutBg} !important; color:${mhOffcutColor}; font-weight:900; font-size:13px;">
                                ${esc(mh.remainLabel)}
                            </td>
                        </tr>
                        <tr style="height:44px;">
                            ${renderProfileThumbTd(lb ? lb.sku : '', !lb, 'LED BAR')}
                            <td style="font-weight:900;">LED BAR</td>
                            <td style="font-weight:${lb ? '900' : '700'}; font-size:${lb ? '13px' : '12px'};">${esc(lbQtyLabel)}</td>
                            <td class="gswd-val-lg">${lb ? `${d.ledBarMm}MM` : '-'}</td>
                            <td style="font-weight:${lb ? '800' : '600'};">${lb ? esc(d.pcColor || 'White') : '-'}</td>
                            ${lb
                                ? `<td class="gswd-yellow" style="font-family:'Consolas',monospace; font-size:13px; font-weight:900; letter-spacing:0.2px;">${esc(lb.sku)}</td>`
                                : `<td style="font-size:11px; color:#475569;">N/A</td>`
                            }
                            <td style="${lb ? `background:${lbOffcutBg} !important; color:${lbOffcutColor}; font-weight:900; font-size:13px;` : 'color:#64748b;'}">
                                ${lb ? esc(lb.remainLabel) : '-'}
                            </td>
                        </tr>
                        <tr style="height:44px;">
                            ${renderProfileThumbTd(mb.sku, false, 'MILLENNIUM BOTTOM')}
                            <td style="font-weight:900;">MILLENNIUM BOTTOM<div style="font-size:10px; font-weight:700; color:#475569;">(BOTTOM PROFILE)</div></td>
                            <td style="font-weight:900; font-size:13px;">${esc(mbQtyLabel)}</td>
                            <td class="gswd-val-lg">${d.bottomProfileMm}MM</td>
                            <td style="font-weight:800;">${esc(d.pcColor || 'White')}</td>
                            <td class="gswd-yellow" style="font-family:'Consolas',monospace; font-size:13px; font-weight:900; letter-spacing:0.2px;">
                                ${esc(mb.sku)}
                            </td>
                            <td style="background:${mbOffcutBg} !important; color:${mbOffcutColor}; font-weight:900; font-size:13px;">
                                ${esc(mb.remainLabel)}
                            </td>
                        </tr>
                        <tr style="height:44px;">
                            ${renderProfileThumbTd(mt.sku, false, 'MILLENNIUM TRAY')}
                            <td style="font-weight:900;">MILLENNIUM TRAY<div style="font-size:10px; font-weight:700; color:#475569;">(TRAY PROFILE)</div></td>
                            <td style="font-weight:900; font-size:13px;">${esc(mtQtyLabel)}</td>
                            <td class="gswd-val-lg">${d.trayProfileMm}MM</td>
                            <td style="font-weight:800;">${esc(d.pcColor || 'White')}</td>
                            <td class="gswd-yellow" style="font-family:'Consolas',monospace; font-size:13px; font-weight:900; letter-spacing:0.2px;">
                                ${esc(mt.sku)}
                            </td>
                            <td style="background:${mtOffcutBg} !important; color:${mtOffcutColor}; font-weight:900; font-size:13px;">
                                ${esc(mt.remainLabel)}
                            </td>
                        </tr>
                        <tr style="height:44px;">
                            ${renderProfileThumbTd('', false, `ROLLER TUBE ${d.rollerTubeDia}`)}
                            <td style="font-weight:800;">ROLLER TUBE ${esc(d.rollerTubeDia.toUpperCase())}</td>
                            <td style="font-weight:700;">-</td>
                            <td class="gswd-val-lg">${d.tubeLengthMm}MM</td>
                            <td>Galvanised</td>
                            <td style="font-size:11px; color:#475569;">Grooved Tube</td>
                            <td style="color:#64748b;">-</td>
                        </tr>
                    </table>

                    <!-- Millennium Trimming Callout Boxes (100% English) -->
                    <div style="display:grid; grid-template-columns: 1fr 1fr; gap:18px; margin-top:16px;">
                        <div>
                            <div style="text-align:center; font-weight:900; font-size:13px; margin-bottom:4px;">BOTTOM PROFILE TRIMMING</div>
                            <div style="border:1.2px solid #000; padding:16px; text-align:center; background:#f8fafc; min-height:110px; display:flex; flex-direction:column; justify-content:center; gap:6px;">
                                <div style="font-weight:800; font-size:13px; color:#0f172a;">Drill Ø14mm Drain / Cable Hole at <strong>55mm</strong> × <strong>60mm</strong> from End</div>
                                <div style="font-size:12px; color:#475569;">(Use Ø14mm Hole Saw · Position 55mm from Side · 60mm from Outer End)</div>
                            </div>
                        </div>
                        <div>
                            <div style="text-align:center; font-weight:900; font-size:13px; margin-bottom:4px;">TRAY PROFILE TRIMMING</div>
                            <div style="border:1.2px solid #000; padding:16px; text-align:center; background:#f8fafc; min-height:110px; display:flex; flex-direction:column; justify-content:center; gap:6px;">
                                <div style="font-weight:800; font-size:13px; color:#0f172a;">No Trimming Required</div>
                                <div style="font-size:12px; color:#475569;">(Millennium Tray Profile — Standard Straight Cut Only)</div>
                            </div>
                        </div>
                    </div>
                </div>
            `;
        }

        if (d.isKompakt && d.kompaktSquareBar) {
            const sq = d.kompaktSquareBar;
            const fp = d.kompaktFrontProfile || resolveKompaktFrontProfileInfo(d.widthMm, d.pcColor, d.qty);
            const hd = d.kompaktHoodProfile || resolveKompaktHoodProfileInfo(d.widthMm, d.pcColor, d.qty);
            const bt = d.kompaktBottomProfile || resolveKompaktBottomProfileInfo(d.widthMm, d.pcColor, d.qty);
            const tr = d.kompaktTrayProfile || resolveKompaktTrayProfileInfo(d.widthMm, d.pcColor, d.qty);
            const sqQtyLabel = d.qty > 1 ? `${sq.requiredQty}EA (1EA×${d.qty})` : '1EA';
            const fpQtyLabel = d.qty > 1 ? `${fp.requiredQty}EA (1EA×${d.qty})` : '1EA';
            const hdQtyLabel = d.qty > 1 ? `${hd.requiredQty}EA (1EA×${d.qty})` : '1EA';
            const btQtyLabel = d.qty > 1 ? `${bt.requiredQty}EA (1EA×${d.qty})` : '1EA';
            const trQtyLabel = d.qty > 1 ? `${tr.requiredQty}EA (1EA×${d.qty})` : '1EA';
            const sqOffcutBg = sq.keepOffcut ? '#ecfdf5' : '#fef2f2';
            const sqOffcutColor = sq.keepOffcut ? '#047857' : '#dc2626';
            const fpOffcutBg = fp.keepOffcut ? '#ecfdf5' : '#fef2f2';
            const fpOffcutColor = fp.keepOffcut ? '#047857' : '#dc2626';
            const hdOffcutBg = hd.keepOffcut ? '#ecfdf5' : '#fef2f2';
            const hdOffcutColor = hd.keepOffcut ? '#047857' : '#dc2626';
            const btOffcutBg = bt.keepOffcut ? '#ecfdf5' : '#fef2f2';
            const btOffcutColor = bt.keepOffcut ? '#047857' : '#dc2626';
            const trOffcutBg = tr.keepOffcut ? '#ecfdf5' : '#fef2f2';
            const trOffcutColor = tr.keepOffcut ? '#047857' : '#dc2626';

            return `
                <div class="gswd-sheet" data-gswd-page="3">
                    <div class="gswd-sec-pill" style="margin-top:0;">PROFILE INFO</div>
                    <table class="gswd-tbl">
                        <tr>
                            <td class="gswd-hdr" style="width:9%;">IMAGE</td>
                            <td class="gswd-hdr" style="width:20%;">PROFILE NAME</td>
                            <td class="gswd-hdr" style="width:8%;">QTY</td>
                            <td class="gswd-hdr" style="width:12%;">LENGTH</td>
                            <td class="gswd-hdr" style="width:16%;">POWDER COATING</td>
                            <td class="gswd-hdr" style="width:18%;">STOCK CODE</td>
                            <td class="gswd-hdr" style="width:17%;">REMAINING LENGTH</td>
                        </tr>
                        <tr style="height:44px;">
                            ${renderProfileThumbTd(sq.sku, false, 'SQUARE BAR')}
                            <td style="font-weight:900;">SQUARE BAR</td>
                            <td style="font-weight:900; font-size:13px;">${esc(sqQtyLabel)}</td>
                            <td class="gswd-val-lg">${d.squareBarMm}MM</td>
                            <td style="font-weight:800;">${esc(d.pcColor || '-')}</td>
                            <td class="gswd-yellow" style="font-family:'Consolas',monospace; font-size:13px; font-weight:900; letter-spacing:0.2px;">
                                ${esc(sq.sku)}
                            </td>
                            <td style="background:${sqOffcutBg} !important; color:${sqOffcutColor}; font-weight:900; font-size:13px;">
                                ${esc(sq.remainLabel)}
                            </td>
                        </tr>
                        <tr style="height:44px;">
                            ${renderProfileThumbTd(fp.sku, false, 'KOMPAKT FRONT')}
                            <td style="font-weight:900;">KOMPAKT FRONT<div style="font-size:10px; font-weight:700; color:#475569;">(FRONT PROFILE)</div></td>
                            <td style="font-weight:900; font-size:13px;">${esc(fpQtyLabel)}</td>
                            <td class="gswd-val-lg">${d.frontProfileMm}MM</td>
                            <td style="font-weight:800;">${esc(d.pcColor || '-')}</td>
                            <td class="gswd-yellow" style="font-family:'Consolas',monospace; font-size:13px; font-weight:900; letter-spacing:0.2px;">
                                ${esc(fp.sku)}
                            </td>
                            <td style="background:${fpOffcutBg} !important; color:${fpOffcutColor}; font-weight:900; font-size:13px;">
                                ${esc(fp.remainLabel)}
                            </td>
                        </tr>
                        <tr style="height:44px;">
                            ${renderProfileThumbTd(hd.sku, false, 'HOOD')}
                            <td style="font-weight:900;">HOOD PROFILE</td>
                            <td style="font-weight:900; font-size:13px;">${esc(hdQtyLabel)}</td>
                            <td class="gswd-val-lg">${d.hoodProfileMm}MM</td>
                            <td style="font-weight:800;">${esc(d.pcColor || '-')}</td>
                            <td class="gswd-yellow" style="font-family:'Consolas',monospace; font-size:13px; font-weight:900; letter-spacing:0.2px;">
                                ${esc(hd.sku)}
                            </td>
                            <td style="background:${hdOffcutBg} !important; color:${hdOffcutColor}; font-weight:900; font-size:13px;">
                                ${esc(hd.remainLabel)}
                            </td>
                        </tr>
                        <tr style="height:44px;">
                            ${renderProfileThumbTd(lb ? lb.sku : '', !lb, 'LED BAR')}
                            <td style="font-weight:900;">LED BAR</td>
                            <td style="font-weight:${lb ? '900' : '700'}; font-size:${lb ? '13px' : '12px'};">${esc(lbQtyLabel)}</td>
                            <td class="gswd-val-lg">${lb ? `${d.ledBarMm}MM` : '-'}</td>
                            <td style="font-weight:${lb ? '800' : '600'};">${lb ? esc(d.pcColor || 'White') : '-'}</td>
                            ${lb
                                ? `<td class="gswd-yellow" style="font-family:'Consolas',monospace; font-size:13px; font-weight:900; letter-spacing:0.2px;">${esc(lb.sku)}</td>`
                                : `<td style="font-size:11px; color:#475569;">N/A</td>`
                            }
                            <td style="${lb ? `background:${lbOffcutBg} !important; color:${lbOffcutColor}; font-weight:900; font-size:13px;` : 'color:#64748b;'}">
                                ${lb ? esc(lb.remainLabel) : '-'}
                            </td>
                        </tr>
                        <tr style="height:44px;">
                            ${renderProfileThumbTd(bt.sku, false, 'BOTTOM')}
                            <td style="font-weight:900;">BOTTOM PROFILE</td>
                            <td style="font-weight:900; font-size:13px;">${esc(btQtyLabel)}</td>
                            <td class="gswd-val-lg">${d.bottomProfileMm}MM</td>
                            <td style="font-weight:800;">${esc(d.pcColor || '-')}</td>
                            <td class="gswd-yellow" style="font-family:'Consolas',monospace; font-size:13px; font-weight:900; letter-spacing:0.2px;">
                                ${esc(bt.sku)}
                            </td>
                            <td style="background:${btOffcutBg} !important; color:${btOffcutColor}; font-weight:900; font-size:13px;">
                                ${esc(bt.remainLabel)}
                            </td>
                        </tr>
                        <tr style="height:44px;">
                            ${renderProfileThumbTd(tr.sku, false, 'TRAY')}
                            <td style="font-weight:900;">TRAY PROFILE</td>
                            <td style="font-weight:900; font-size:13px;">${esc(trQtyLabel)}</td>
                            <td class="gswd-val-lg">${d.trayProfileMm}MM</td>
                            <td style="font-weight:800;">${esc(d.pcColor || '-')}</td>
                            <td class="gswd-yellow" style="font-family:'Consolas',monospace; font-size:13px; font-weight:900; letter-spacing:0.2px;">
                                ${esc(tr.sku)}
                            </td>
                            <td style="background:${trOffcutBg} !important; color:${trOffcutColor}; font-weight:900; font-size:13px;">
                                ${esc(tr.remainLabel)}
                            </td>
                        </tr>
                        <tr style="height:44px;">
                            ${renderProfileThumbTd('', false, `ROLLER TUBE ${d.rollerTubeDia}`)}
                            <td style="font-weight:800;">ROLLER TUBE ${esc(d.rollerTubeDia.toUpperCase())}</td>
                            <td style="font-weight:700;">-</td>
                            <td class="gswd-val-lg">${d.tubeLengthMm}MM</td>
                            <td>Galvanised</td>
                            <td style="font-size:11px; color:#475569;">Grooved Tube</td>
                            <td style="color:#64748b;">-</td>
                        </tr>
                    </table>

                    <!-- Trimming Callout Boxes -->
                    <div style="display:grid; grid-template-columns: 1fr 1fr; gap:18px; margin-top:14px;">
                        <div>
                            <div style="text-align:center; font-weight:900; font-size:13px; margin-bottom:4px;">BOTTOM PROFILE TRIMMING</div>
                            <div style="border:1.2px solid #000; padding:14px; text-align:center; background:#f8fafc; min-height:104px; display:flex; flex-direction:column; justify-content:center; gap:6px;">
                                <div style="font-weight:800; font-size:13px; color:#0f172a;">Drill Ø15mm Drain / Cable Hole at <strong>60mm</strong> from End</div>
                                <div style="font-size:12px; color:#475569;">(Use Ø15mm Hole Saw · Position 60mm from Outer End)</div>
                            </div>
                        </div>
                        <div>
                            <div style="text-align:center; font-weight:900; font-size:13px; margin-bottom:4px;">TRAY PROFILE TRIMMING</div>
                            <div style="border:1.2px solid #000; padding:14px; text-align:center; background:#f8fafc; min-height:104px; display:flex; flex-direction:column; justify-content:center; gap:6px;">
                                <div style="font-weight:800; font-size:13px; color:#0f172a;">Notch Both Ends <strong>40mm</strong> × Depth <strong>~52mm</strong> to Front Screw Line</div>
                                <div style="font-size:12px; color:#475569;">(Trim 40mm at Both Left/Right Ends · ~52mm Depth to Front Screw Line)</div>
                            </div>
                        </div>
                    </div>
                </div>
            `;
        }

        return `
            <div class="gswd-sheet" data-gswd-page="3">
                <div class="gswd-sec-pill" style="margin-top:0;">PROFILE INFO</div>
                <div style="display:grid; grid-template-columns: 1fr 1fr; gap:18px; align-items:start;">
                    <!-- Left Profile Table -->
                    <table class="gswd-tbl">
                        <tr>
                            <td class="gswd-hdr" style="width:14%;">IMG</td>
                            <td class="gswd-hdr" style="width:26%;">PROFILE NAME</td>
                            <td class="gswd-hdr" style="width:20%;">LENGTH</td>
                            <td class="gswd-hdr" style="width:20%;">POWDER COATING</td>
                            <td class="gswd-hdr" style="width:20%;">SPEC</td>
                        </tr>
                        <tr style="height:56px;">
                            ${renderProfileThumbTd('FA-PKO-A105', false, 'SQUARE BAR')}
                            <td style="font-weight:800;">SQUARE BAR</td>
                            <td class="gswd-val-lg">${d.squareBarMm}MM</td>
                            <td>${d.pcApplied === 'YES' ? esc(d.pcColor) : '-'}</td>
                            <td style="font-size:11px; color:#475569;">40×40 Steel/Alu</td>
                        </tr>
                        <tr style="height:56px;">
                            ${renderProfileThumbTd('FA-PKO-A1', false, 'FRONT')}
                            <td style="font-weight:800;">FRONT PROFILE</td>
                            <td class="gswd-val-lg">${d.frontProfileMm}MM</td>
                            <td>${d.pcApplied === 'YES' ? esc(d.pcColor) : '-'}</td>
                            <td style="font-size:11px; color:#475569;">Lead Bar Extrusion</td>
                        </tr>
                        <tr style="height:56px;">
                            ${renderProfileThumbTd('FA-PMA-A2', false, 'HOOD')}
                            <td style="font-weight:800;">HOOD PROFILE</td>
                            <td class="gswd-val-lg">${d.hoodProfileMm}MM</td>
                            <td>${d.pcApplied === 'YES' ? esc(d.pcColor) : '-'}</td>
                            <td style="font-size:11px; color:#475569;">Top Hood Cover</td>
                        </tr>
                        <tr style="height:56px;">
                            ${renderProfileThumbTd(lb ? lb.sku : '', !lb)}
                            <td style="font-weight:800;">LED BAR</td>
                            <td class="gswd-val-lg">${lb ? `${d.ledBarMm}MM` : ''}</td>
                            <td style="font-weight:${lb ? '800' : '400'};">${lb ? esc(d.pcColor || 'White') : ''}</td>
                            <td class="${lb ? 'gswd-yellow' : ''}" style="font-size:11.5px; ${lb ? "font-family:'Consolas',monospace; font-weight:900;" : 'color:#475569;'}">${lb ? `${esc(lb.sku)} (${esc(lbQtyLabel)})` : 'N/A'}</td>
                        </tr>
                    </table>

                    <!-- Right Profile Table -->
                    <table class="gswd-tbl">
                        <tr>
                            <td class="gswd-hdr" style="width:14%;">IMG</td>
                            <td class="gswd-hdr" style="width:26%;">PROFILE NAME</td>
                            <td class="gswd-hdr" style="width:20%;">LENGTH</td>
                            <td class="gswd-hdr" style="width:20%;">POWDER COATING</td>
                            <td class="gswd-hdr" style="width:20%;">SPEC</td>
                        </tr>
                        <tr style="height:56px;">
                            ${renderProfileThumbTd('FA-PMA-A9', false, 'BOTTOM')}
                            <td style="font-weight:800;">BOTTOM<br>PROFILE</td>
                            <td class="gswd-val-lg">${d.bottomProfileMm}MM</td>
                            <td>${d.pcApplied === 'YES' ? esc(d.pcColor) : '-'}</td>
                            <td style="font-size:11px; color:#475569;">Cassette Base</td>
                        </tr>
                        <tr style="height:56px;">
                            ${renderProfileThumbTd('FA-PMA-A3', false, 'TRAY')}
                            <td style="font-weight:800;">TRAY PROFILE</td>
                            <td class="gswd-val-lg">${d.trayProfileMm}MM</td>
                            <td>${d.pcApplied === 'YES' ? esc(d.pcColor) : '-'}</td>
                            <td style="font-size:11px; color:#475569;">Fabric Tray</td>
                        </tr>
                        <tr style="height:56px;">
                            ${renderProfileThumbTd('', false, `ROLLER TUBE ${d.rollerTubeDia}`)}
                            <td style="font-weight:800;">ROLLER TUBE<br>${esc(d.rollerTubeDia.toUpperCase())}</td>
                            <td class="gswd-val-lg">${d.tubeLengthMm}MM</td>
                            <td>Galvanised</td>
                            <td style="font-size:11px; color:#475569;">Grooved Tube</td>
                        </tr>
                        <tr style="height:56px;">
                            <td></td><td></td><td></td><td></td><td></td>
                        </tr>
                    </table>
                </div>

                <!-- Trimming Callout Boxes -->
                <div style="display:grid; grid-template-columns: 1fr 1fr; gap:18px; margin-top:16px;">
                    <div>
                        <div style="text-align:center; font-weight:900; font-size:13px; margin-bottom:4px;">BOTTOM PROFILE TRIMMING</div>
                        <div style="border:1.2px solid #000; padding:16px; text-align:center; background:#f8fafc; min-height:120px; display:flex; flex-direction:column; justify-content:center; gap:6px;">
                            <div style="font-weight:800; font-size:13px; color:#0f172a;">Drill Ø15mm Drain / Cable Hole at <strong>60mm</strong> from End</div>
                            <div style="font-size:12px; color:#475569;">(Use Ø15mm Hole Saw · Position 60mm from Outer End)</div>
                        </div>
                    </div>
                    <div>
                        <div style="text-align:center; font-weight:900; font-size:13px; margin-bottom:4px;">TRAY PROFILE TRIMMING</div>
                        <div style="border:1.2px solid #000; padding:16px; text-align:center; background:#f8fafc; min-height:120px; display:flex; flex-direction:column; justify-content:center; gap:6px;">
                            <div style="font-weight:800; font-size:13px; color:#0f172a;">Notch Both Ends <strong>40mm</strong> × Depth <strong>~52mm</strong> to Front Screw Line</div>
                            <div style="font-size:12px; color:#475569;">(Trim 40mm at Both Left/Right Ends · ~52mm Depth to Front Screw Line)</div>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }

    function renderPage4Html(d) {
        const bMap = d.bracketQtyById || {};
        const hasLed = d.ledCol1Val !== 'NO' || d.ledCol2Val !== 'NO';
        const armRowCode = d.foldingArmPart ? d.foldingArmPart.sku : '';
        const armRowQty = d.foldingArmPart ? d.foldingArmPart.qtyLabel : `${d.armCount} ARMS`;
        const hw = d.hardwarePartCodes || {};
        const fiveColPc = hw.fiveColorNeedsPc !== undefined ? hw.fiveColorNeedsPc : (d.pcApplied === 'YES');
        const renderPartNameCell = (p) => {
            let dispName = p.name;
            let effCode = p.code || '';
            let paired = Array.isArray(p.pairedCodes) ? p.pairedCodes : [];
            if (window.ERPWdMapping && typeof window.ERPWdMapping.findRule === 'function') {
                const variantKey = (d.isMillennium && (p.name === 'WALL BRACKET' || p.name === 'END PLATE FOR HOOD'))
                    ? `${p.name} (MILLENNIUM)`
                    : p.name;
                const rule = window.ERPWdMapping.findRule('FAA', 'PART', variantKey)
                    || window.ERPWdMapping.findRule('FAA', 'PART', p.name);
                if (rule) {
                    dispName = window.ERPWdMapping.applyDisplayNamePreservingSuffix(p.name, rule);
                    if (rule.code) {
                        const col2 = detectOztechColorFamily(d.pcColor) || 'MF';
                        effCode = window.ERPWdMapping.resolveRuleCode(rule, { col2 });
                    }
                    if (Array.isArray(rule.paired_codes) && rule.paired_codes.length > 0) {
                        paired = rule.paired_codes;
                    }
                }
            }
            const pairedHtml = paired.length > 0
                ? ` <span style="color:#0369a1;">(+ ${paired.map(c => esc(c)).join(', ')})</span>`
                : '';
            return effCode
                ? `${esc(dispName)}<div style="font-family:'Consolas',monospace; font-size:10.5px; color:#1d4ed8; font-weight:900; margin-top:1px;">${esc(effCode)}${pairedHtml}</div>`
                : esc(dispName);
        };
        if (d.isTitanOpenOrTrendy) {
            const tubeDiaUpper = String(d.rollerTubeDia || '78mm').toUpperCase();
            const isPartOnly = /part\s*only/i.test(d.pcType);
            const isFullPc = d.pcApplied === 'YES' && !isPartOnly;
            const pcTag = d.pcApplied === 'YES'
                ? (isPartOnly ? 'P/C PART ONLY' : esc(d.pcColor || 'YES'))
                : '';
            const mfPcTag = pcTag || esc(d.pcColor || 'YES');
            const leftParts = [
                { name: 'TRENDY/OPEN FOLDING ARM', code: armRowCode, qty: armRowQty, pc: isFullPc && fiveColPc },
                { name: 'TRENDY/OPEN ARM BRACKET', code: `FA-PCH-A4`, qty: `${d.armCount}PCS`, pc: true },
                { name: 'TRENDY/OPEN FRONT PROFILE BRACKET', code: hw.frontPoleBar, qty: `${d.armCount}PCS`, pc: fiveColPc },
                { name: 'O RING', qty: `${d.armCount}PCS`, pc: false },
                { name: 'ROLLER TUBE BRACKET', code: hw.rollerTube, qty: '2PCS', pc: fiveColPc },
                { name: 'NYLON BUSH', qty: '1PCS', pc: false },
                { name: 'HOOD BRACKET', code: hw.hood, qty: `${d.titanHoodBracketQty}PCS`, pc: fiveColPc },
                { name: `IDLE PLUG ${tubeDiaUpper}`, qty: '1PCS', pc: false },
                { name: `DRIVE END PLUG ${tubeDiaUpper}`, qty: d.isManual ? '1PCS' : '', pc: false },
                d.isTitanTrendy
                    ? { name: 'END PLATE FOR HOOD', code: hw.endPlateHood, qty: '2PCS', pc: hw.endPlateHoodNeedsPc }
                    : { name: 'OPEN END COVER', qty: '1 PAIR', pc: false },
                { name: 'CRANK SHAFT', qty: `${d.crankHandleQty}PCS`, pcOverride: `${d.crankHandleLen}M` }
            ];
            const rightParts = [
                ...(d.isTitanTrendy ? [{ name: 'COVER CAP FOR END PLATE', qty: '2PCS', pc: false }] : []),
                { name: 'GEARBOX', qty: d.isManual ? '1PCS' : '', pc: false },
                { name: 'END PLATE FOR FRONT PROFILE', qty: '2PCS', pc: false },
                { name: 'COVER CAP FOR FRONT PROFILE', qty: '2PCS', pc: false },
                { name: 'WALL BRACKET', code: hw.wallBracket, qty: `${d.wallBracketQty}PCS`, highlight: true, pc: hw.wallBracketNeedsPc },
                { name: 'TOP MOUNT BRACKET', code: hw.topMount, qty: `${bMap.top_mounting_alu || 0}PCS`, highlight: (bMap.top_mounting_alu || 0) > 0, pc: (bMap.top_mounting_alu || 0) > 0, forceMfPc: true },
                { name: '22 DEGREE RAFTER BRACKET', code: hw.rafter22, qty: `${bMap.fascia_rafter_22 || 0}PCS`, highlight: (bMap.fascia_rafter_22 || 0) > 0, pc: (bMap.fascia_rafter_22 || 0) > 0, forceMfPc: true },
                { name: '10 DEGREE RAFTER BRACKET', code: hw.rafter10, qty: `${bMap.fascia_rafter_10 || 0}PCS`, highlight: (bMap.fascia_rafter_10 || 0) > 0, pc: (bMap.fascia_rafter_10 || 0) > 0, forceMfPc: true },
                { name: 'UNDER EAVE MOUNTING RAFTER BRACKET', code: hw.underEave, qty: `${bMap.under_eave_rafter || 0}PCS`, highlight: (bMap.under_eave_rafter || 0) > 0, pc: (bMap.under_eave_rafter || 0) > 0, forceMfPc: true },
                { name: 'ROOF TILE TOP MOUNTING RAFTER BRACKET', code: hw.roofTile, qty: `${bMap.roof_tile_rafter || 0}PCS`, highlight: (bMap.roof_tile_rafter || 0) > 0, pc: (bMap.roof_tile_rafter || 0) > 0, forceMfPc: true },
                ...(d.isFaaExtraLightBox ? [{ name: 'EXTRA LIGHT BOX (ARM + MAXI LED)', qty: '1PCS', highlight: true, pc: false }] : [])
            ];

            return `
                <div class="gswd-sheet" data-gswd-page="4">
                    <div class="gswd-sec-pill" style="margin-top:0;">PARTS INFO</div>
                    <div style="display:grid; grid-template-columns: 1fr 1fr; gap:18px; align-items:start;">
                        <table class="gswd-tbl">
                            <tr>
                                <td class="gswd-hdr" style="width:18%;">IMAGE</td>
                                <td class="gswd-hdr" style="width:44%;">PART NAME</td>
                                <td class="gswd-hdr" style="width:18%;">QUANTITY</td>
                                <td class="gswd-hdr" style="width:20%;">POWDER COATING</td>
                            </tr>
                            ${leftParts.map(p => `
                                <tr style="height:48px;">
                                    ${renderPartThumbTd(p, d)}
                                    <td style="font-weight:800; font-size:11.5px;">${renderPartNameCell(p)}</td>
                                    <td style="font-weight:800;">${esc(p.qty)}</td>
                                    <td style="font-weight:800;">${p.pcOverride ? esc(p.pcOverride) : (p.pc ? (p.forceMfPc ? mfPcTag : pcTag) : '')}</td>
                                </tr>
                            `).join('')}
                        </table>

                        <table class="gswd-tbl">
                            <tr>
                                <td class="gswd-hdr" style="width:18%;">IMAGE</td>
                                <td class="gswd-hdr" style="width:44%;">PART NAME</td>
                                <td class="gswd-hdr" style="width:18%;">QUANTITY</td>
                                <td class="gswd-hdr" style="width:20%;">POWDER COATING</td>
                            </tr>
                            ${rightParts.map(p => `
                                <tr style="height:48px;" class="${p.highlight ? 'gswd-yellow' : ''}">
                                    ${renderPartThumbTd(p, d)}
                                    <td style="font-weight:800; font-size:11px;">${renderPartNameCell(p)}</td>
                                    <td style="font-weight:800;">${esc(p.qty)}</td>
                                    <td style="font-weight:800;">${p.pc ? (p.forceMfPc ? mfPcTag : pcTag) : ''}</td>
                                </tr>
                            `).join('')}
                        </table>
                    </div>
                </div>
            `;
        }

        if (d.isFamilyComplete) {
            const hasHood = String(d.hoodOption || 'NO').toUpperCase() === 'YES';
            const leftParts = [
                { name: 'FOLDING ARM', code: armRowCode, qty: armRowQty, pc: fiveColPc },
                { name: 'ARM BRACKET', qty: `${d.armCount}PCS`, pc: true },
                { name: 'FRONT POLE BAR BRACKET', code: hw.frontPoleBar, qty: `${d.armCount}PCS`, pc: fiveColPc },
                { name: 'O RING', qty: `${d.armCount}PCS`, pc: false },
                { name: 'ROLLER TUBE BRACKET', code: hw.rollerTube, qty: '2PCS', pc: fiveColPc },
                { name: 'NYLON BUSH', qty: '1PCS', pc: false },
                { name: 'IDLE PLUG 78MM', qty: '1PCS', pc: false },
                { name: 'DRIVE END PLUG 78MM', qty: '1PCS', pc: false },
                ...(hasHood ? [{ name: 'HOOD BRACKET', code: hw.hood, qty: `${d.familyTrayHoodQty}PCS`, pc: fiveColPc }, { name: 'END PLATE FOR HOOD', code: hw.endPlateHood, qty: '2PCS', pc: hw.endPlateHoodNeedsPc }] : []),
                { name: 'GUIDE', qty: `${d.armCount}PCS`, pc: true },
                { name: 'TRAY BRACKET', code: hw.tray, qty: `${d.familyTrayHoodQty}PCS`, pc: fiveColPc }
            ];
            const rightParts = [
                { name: 'GEARBOX', qty: d.isManual ? '1PCS' : '', pc: false },
                { name: 'END PLATE FOR FRONT PROFILE', qty: '2PCS', pc: false },
                { name: 'COVER CAP FOR FRONT PROFILE', qty: '2PCS', pc: false },
                { name: 'WALL BRACKET', code: hw.wallBracket, qty: `${d.wallBracketQty}PCS`, highlight: true, pc: hw.wallBracketNeedsPc },
                { name: 'TOP MOUNT BRACKET', code: hw.topMount, qty: `${bMap.top_mounting_alu || 0}PCS`, highlight: (bMap.top_mounting_alu || 0) > 0, pc: (bMap.top_mounting_alu || 0) > 0, forceMfPc: true },
                { name: '22 DEGREE RAFTER BRACKET', code: hw.rafter22, qty: `${bMap.fascia_rafter_22 || 0}PCS`, highlight: (bMap.fascia_rafter_22 || 0) > 0, pc: (bMap.fascia_rafter_22 || 0) > 0, forceMfPc: true },
                { name: '10 DEGREE RAFTER BRACKET', code: hw.rafter10, qty: `${bMap.fascia_rafter_10 || 0}PCS`, highlight: (bMap.fascia_rafter_10 || 0) > 0, pc: (bMap.fascia_rafter_10 || 0) > 0, forceMfPc: true },
                { name: 'UNDER EAVE MOUNTING RAFTER BRACKET', code: hw.underEave, qty: `${bMap.under_eave_rafter || 0}PCS`, highlight: (bMap.under_eave_rafter || 0) > 0, pc: (bMap.under_eave_rafter || 0) > 0, forceMfPc: true },
                { name: 'ROOF TILE TOP MOUNTING RAFTER BRACKET', code: hw.roofTile, qty: `${bMap.roof_tile_rafter || 0}PCS`, highlight: (bMap.roof_tile_rafter || 0) > 0, pc: (bMap.roof_tile_rafter || 0) > 0, forceMfPc: true },
                { name: 'LED END COVER', qty: d.isMaxiLed ? '2PCS' : '0PCS', pc: false },
                ...(d.isFaaExtraLightBox ? [{ name: 'EXTRA LIGHT BOX (ARM + MAXI LED)', qty: '1PCS', highlight: true, pc: false }] : [])
            ];

            return `
                <div class="gswd-sheet" data-gswd-page="4">
                    <div class="gswd-sec-pill" style="margin-top:0;">PARTS INFO</div>
                    <div style="display:grid; grid-template-columns: 1fr 1fr; gap:18px; align-items:start;">
                        <table class="gswd-tbl">
                            <tr>
                                <td class="gswd-hdr" style="width:18%;">IMAGE</td>
                                <td class="gswd-hdr" style="width:44%;">PART NAME</td>
                                <td class="gswd-hdr" style="width:18%;">QUANTITY</td>
                                <td class="gswd-hdr" style="width:20%;">POWDER COATING</td>
                            </tr>
                            ${leftParts.map(p => `
                                <tr style="height:48px;">
                                    ${renderPartThumbTd(p, d)}
                                    <td style="font-weight:800; font-size:11.5px;">${renderPartNameCell(p)}</td>
                                    <td style="font-weight:800;">${esc(p.qty)}</td>
                                    <td style="font-weight:800;">${p.pc && (p.forceMfPc || d.pcApplied === 'YES') ? 'YES' : ''}</td>
                                </tr>
                            `).join('')}
                        </table>

                        <table class="gswd-tbl">
                            <tr>
                                <td class="gswd-hdr" style="width:18%;">IMAGE</td>
                                <td class="gswd-hdr" style="width:44%;">PART NAME</td>
                                <td class="gswd-hdr" style="width:18%;">QUANTITY</td>
                                <td class="gswd-hdr" style="width:20%;">POWDER COATING</td>
                            </tr>
                            ${rightParts.map(p => `
                                <tr style="height:48px;" class="${p.highlight ? 'gswd-yellow' : ''}">
                                    ${renderPartThumbTd(p, d)}
                                    <td style="font-weight:800; font-size:11px;">${renderPartNameCell(p)}</td>
                                    <td style="font-weight:800;">${esc(p.qty)}</td>
                                    <td style="font-weight:800;">${p.pc && (p.forceMfPc || d.pcApplied === 'YES') ? 'YES' : ''}</td>
                                </tr>
                            `).join('')}
                        </table>
                    </div>
                </div>
            `;
        }

        if (d.isFamilyFlex) {
            const leftParts = [
                { name: 'FOLDING ARM', code: armRowCode, qty: armRowQty, pc: fiveColPc },
                { name: 'ARM BRACKET', qty: `${d.armCount}PCS`, pc: true },
                { name: 'FRONT POLE BAR BRACKET', code: hw.frontPoleBar, qty: `${d.armCount}PCS`, pc: fiveColPc },
                { name: 'O RING', qty: `${d.armCount}PCS`, pc: false },
                { name: 'ROLLER TUBE BRACKET', code: hw.rollerTube, qty: '2PCS', pc: fiveColPc },
                { name: 'NYLON BUSH', qty: '1PCS', pc: false },
                { name: 'TRAY BRACKET', code: hw.tray, qty: `${d.flexTrayHoodQty}PCS`, pc: fiveColPc },
                { name: 'HOOD BRACKET', code: hw.hood, qty: `${d.flexTrayHoodQty}PCS`, pc: fiveColPc },
                { name: 'IDLE PLUG 78MM', qty: '1PCS', pc: false },
                { name: 'DRIVE END PLUG 78MM', qty: d.isManual ? '1PCS' : '', pc: false },
                { name: 'END PLATE FOR HOOD', code: hw.endPlateHood, qty: '2PCS', pc: hw.endPlateHoodNeedsPc },
                { name: 'CRANK SHAFT', qty: `${d.crankHandleQty}PCS`, pcOverride: `${d.crankHandleLen}M` }
            ];
            const rightParts = [
                { name: 'COVER CAP FOR END PLATE', qty: '2PCS', pc: false },
                { name: 'GEARBOX', qty: d.isManual ? '1PCS' : '', pc: false },
                { name: 'END PLATE FOR FRONT PROFILE', qty: '2PCS', pc: false },
                { name: 'COVER CAP FOR FRONT PROFILE', qty: '2PCS', pc: false },
                { name: 'WALL BRACKET', code: hw.wallBracket, qty: `${d.wallBracketQty}PCS`, highlight: true, pc: hw.wallBracketNeedsPc },
                { name: 'TOP MOUNT BRACKET', code: hw.topMount, qty: `${bMap.top_mounting_alu || 0}PCS`, highlight: (bMap.top_mounting_alu || 0) > 0, pc: (bMap.top_mounting_alu || 0) > 0, forceMfPc: true },
                { name: '22 DEGREE RAFTER BRACKET', code: hw.rafter22, qty: `${bMap.fascia_rafter_22 || 0}PCS`, highlight: (bMap.fascia_rafter_22 || 0) > 0, pc: (bMap.fascia_rafter_22 || 0) > 0, forceMfPc: true },
                { name: '10 DEGREE RAFTER BRACKET', code: hw.rafter10, qty: `${bMap.fascia_rafter_10 || 0}PCS`, highlight: (bMap.fascia_rafter_10 || 0) > 0, pc: (bMap.fascia_rafter_10 || 0) > 0, forceMfPc: true },
                { name: 'UNDER EAVE MOUNTING RAFTER BRACKET', code: hw.underEave, qty: `${bMap.under_eave_rafter || 0}PCS`, highlight: (bMap.under_eave_rafter || 0) > 0, pc: (bMap.under_eave_rafter || 0) > 0, forceMfPc: true },
                { name: 'ROOF TILE TOP MOUNTING RAFTER BRACKET', code: hw.roofTile, qty: `${bMap.roof_tile_rafter || 0}PCS`, highlight: (bMap.roof_tile_rafter || 0) > 0, pc: (bMap.roof_tile_rafter || 0) > 0, forceMfPc: true },
                { name: 'LED END COVER', qty: d.isMaxiLed ? '2PCS' : '0PCS', pc: false },
                ...(d.isFaaExtraLightBox ? [{ name: 'EXTRA LIGHT BOX (ARM + MAXI LED)', qty: '1PCS', highlight: true, pc: false }] : [])
            ];

            return `
                <div class="gswd-sheet" data-gswd-page="4">
                    <div class="gswd-sec-pill" style="margin-top:0;">PARTS INFO</div>
                    <div style="display:grid; grid-template-columns: 1fr 1fr; gap:18px; align-items:start;">
                        <table class="gswd-tbl">
                            <tr>
                                <td class="gswd-hdr" style="width:18%;">IMAGE</td>
                                <td class="gswd-hdr" style="width:44%;">PART NAME</td>
                                <td class="gswd-hdr" style="width:18%;">QUANTITY</td>
                                <td class="gswd-hdr" style="width:20%;">POWDER COATING</td>
                            </tr>
                            ${leftParts.map(p => `
                                <tr style="height:48px;">
                                    ${renderPartThumbTd(p, d)}
                                    <td style="font-weight:800; font-size:11.5px;">${renderPartNameCell(p)}</td>
                                    <td style="font-weight:800;">${esc(p.qty)}</td>
                                    <td style="font-weight:800;">${p.pcOverride ? esc(p.pcOverride) : (p.pc && (p.forceMfPc || d.pcApplied === 'YES') ? 'YES' : '')}</td>
                                </tr>
                            `).join('')}
                        </table>

                        <table class="gswd-tbl">
                            <tr>
                                <td class="gswd-hdr" style="width:18%;">IMAGE</td>
                                <td class="gswd-hdr" style="width:44%;">PART NAME</td>
                                <td class="gswd-hdr" style="width:18%;">QUANTITY</td>
                                <td class="gswd-hdr" style="width:20%;">POWDER COATING</td>
                            </tr>
                            ${rightParts.map(p => `
                                <tr style="height:48px;" class="${p.highlight ? 'gswd-yellow' : ''}">
                                    ${renderPartThumbTd(p, d)}
                                    <td style="font-weight:800; font-size:11px;">${renderPartNameCell(p)}</td>
                                    <td style="font-weight:800;">${esc(p.qty)}</td>
                                    <td style="font-weight:800;">${p.pc && (p.forceMfPc || d.pcApplied === 'YES') ? 'YES' : ''}</td>
                                </tr>
                            `).join('')}
                        </table>
                    </div>
                </div>
            `;
        }

        if (d.isFamilyBasic) {
            const pcTag = d.pcApplied === 'YES'
                ? (/part\s*only/i.test(d.pcType) ? 'P/C PART ONLY' : esc(d.pcColor || 'YES'))
                : '';
            const mfPcTag = pcTag || esc(d.pcColor || 'YES');
            const isFullPc = d.pcApplied === 'YES' && !/part\s*only/i.test(d.pcType);
            const leftParts = [
                { name: 'FOLDING ARM', code: armRowCode, qty: armRowQty, pc: isFullPc && fiveColPc },
                { name: 'ARM BRACKET', qty: `${d.armCount}PCS`, pc: true },
                { name: 'FRONT POLE BAR BRACKET', code: hw.frontPoleBar, qty: `${d.armCount}PCS`, pc: fiveColPc },
                { name: 'O RING', qty: `${d.armCount}PCS`, pc: false },
                { name: 'ROLLER TUBE BRACKET', code: hw.rollerTube, qty: '2PCS', pc: fiveColPc },
                { name: 'NYLON BUSH', qty: '1PCS', pc: false },
                { name: 'TRAY BRACKET', code: hw.tray, qty: `${d.basicTrayHoodQty}PCS`, pc: fiveColPc },
                { name: 'HOOD BRACKET', code: hw.hood, qty: `${d.basicTrayHoodQty}PCS`, pc: fiveColPc },
                { name: 'IDLE PLUG 78MM', qty: '1PCS', pc: false },
                { name: 'DRIVE END PLUG 78MM', qty: '1PCS', pc: false },
                { name: 'END PLATE FOR HOOD', code: hw.endPlateHood, qty: '2PCS', pc: hw.endPlateHoodNeedsPc },
                { name: 'COVER CAP FOR ARM BRACKET', qty: `${d.armCount}PCS`, pc: false }
            ];
            const rightParts = [
                { name: 'COVER CAP FOR END PLATE', qty: '2PCS', pc: false },
                { name: 'GEARBOX', qty: d.isManual ? '1PCS' : '', pc: false },
                { name: 'END PLATE FOR FRONT PROFILE', qty: '2PCS', pc: false },
                { name: 'COVER CAP FOR FRONT PROFILE', qty: '2PCS', pc: false },
                { name: 'WALL BRACKET', code: hw.wallBracket, qty: `${d.wallBracketQty}PCS`, highlight: true, pc: hw.wallBracketNeedsPc },
                { name: 'TOP MOUNT BRACKET', code: hw.topMount, qty: `${bMap.top_mounting_alu || 0}PCS`, highlight: (bMap.top_mounting_alu || 0) > 0, pc: (bMap.top_mounting_alu || 0) > 0, forceMfPc: true },
                { name: '22 DEGREE RAFTER BRACKET', code: hw.rafter22, qty: `${bMap.fascia_rafter_22 || 0}PCS`, pc: (bMap.fascia_rafter_22 || 0) > 0, forceMfPc: true },
                { name: '10 DEGREE RAFTER BRACKET', code: hw.rafter10, qty: `${bMap.fascia_rafter_10 || 0}PCS`, pc: (bMap.fascia_rafter_10 || 0) > 0, forceMfPc: true },
                { name: 'UNDER EAVE MOUNTING RAFTER BRACKET', code: hw.underEave, qty: `${bMap.under_eave_rafter || 0}PCS`, pc: (bMap.under_eave_rafter || 0) > 0, forceMfPc: true },
                { name: 'ROOF MOUNTING RAFTER BRACKET', code: hw.roofTile, qty: `${bMap.roof_tile_rafter || 0}PCS`, pc: (bMap.roof_tile_rafter || 0) > 0, forceMfPc: true },
                { name: 'GUIDE', qty: `${d.armCount}PCS`, pc: true },
                { name: 'LED END COVER', qty: d.isMaxiLed ? '2PCS' : '0PCS', pc: false },
                ...(d.isFaaExtraLightBox ? [{ name: 'EXTRA LIGHT BOX (ARM + MAXI LED)', qty: '1PCS', highlight: true, pc: false }] : [])
            ];

            return `
                <div class="gswd-sheet" data-gswd-page="4">
                    <div class="gswd-sec-pill" style="margin-top:0;">PARTS INFO</div>
                    <div style="display:grid; grid-template-columns: 1fr 1fr; gap:18px; align-items:start;">
                        <table class="gswd-tbl">
                            <tr>
                                <td class="gswd-hdr" style="width:18%;">IMAGE</td>
                                <td class="gswd-hdr" style="width:44%;">PART NAME</td>
                                <td class="gswd-hdr" style="width:18%;">QUANTITY</td>
                                <td class="gswd-hdr" style="width:20%;">POWDER COATING</td>
                            </tr>
                            ${leftParts.map(p => `
                                <tr style="height:48px;">
                                    ${renderPartThumbTd(p, d)}
                                    <td style="font-weight:800; font-size:11.5px;">${renderPartNameCell(p)}</td>
                                    <td style="font-weight:800;">${esc(p.qty)}</td>
                                    <td style="font-weight:800; font-size:11px;">${p.pc ? (p.forceMfPc ? mfPcTag : pcTag) : ''}</td>
                                </tr>
                            `).join('')}
                        </table>

                        <table class="gswd-tbl">
                            <tr>
                                <td class="gswd-hdr" style="width:18%;">IMAGE</td>
                                <td class="gswd-hdr" style="width:44%;">PART NAME</td>
                                <td class="gswd-hdr" style="width:18%;">QUANTITY</td>
                                <td class="gswd-hdr" style="width:20%;">POWDER COATING</td>
                            </tr>
                            ${rightParts.map(p => `
                                <tr style="height:48px;" class="${p.highlight ? 'gswd-yellow' : ''}">
                                    ${renderPartThumbTd(p, d)}
                                    <td style="font-weight:800; font-size:11px;">${renderPartNameCell(p)}</td>
                                    <td style="font-weight:800;">${esc(p.qty)}</td>
                                    <td style="font-weight:800; font-size:11px;">${p.pc ? (p.forceMfPc ? mfPcTag : pcTag) : ''}</td>
                                </tr>
                            `).join('')}
                        </table>
                    </div>
                </div>
            `;
        }

        if (d.isMillennium) {
            const leftParts = [
                { name: 'FOLDING ARM', code: armRowCode, qty: armRowQty, pc: fiveColPc },
                { name: 'ARM BRACKET SMALL', qty: `${d.armCount}PCS`, pc: true },
                { name: 'FRONT POLE BAR BRACKET', code: hw.frontPoleBar, qty: `${d.armCount}PCS`, pc: fiveColPc },
                { name: 'O RING', qty: '2PCS', pc: false },
                { name: 'ROLLER TUBE BRACKET', code: hw.rollerTube, qty: '2PCS', pc: fiveColPc },
                { name: 'NYLON BUSH', qty: '1PCS', pc: false },
                { name: 'TRAY BRACKET', code: hw.tray, qty: '1PCS', pc: fiveColPc },
                { name: 'IDLE PLUG 78MM', qty: '1PCS', pc: false },
                { name: 'DRIVE END PLUG 78MM', qty: d.opType === 'Motorised' ? '1PCS' : '', pc: false },
                { name: 'END PLATE FOR HOOD', code: hw.endPlateHood, qty: '2PCS', pc: hw.endPlateHoodNeedsPc, forceMfPc: true }
            ];
            const rightParts = [
                { name: 'COVER CAP FOR END PLATE', qty: '2PCS', pc: false },
                { name: 'GEARBOX', qty: d.opType === 'Manual' ? '1PCS' : '', pc: false },
                { name: 'END PLATE FOR FRONT PROFILE', qty: '2PCS', pc: true },
                { name: 'COVER CAP FOR FRONT PROFILE', qty: '2PCS', pc: false },
                { name: 'WALL BRACKET', code: hw.wallBracket, qty: `${d.wallBracketQty}PCS`, highlight: true, pc: hw.wallBracketNeedsPc, forceMfPc: true },
                { name: 'TOP MOUNT BRACKET', code: hw.topMount, qty: `${bMap.top_mounting_alu || 0}PCS`, highlight: (bMap.top_mounting_alu || 0) > 0, pc: (bMap.top_mounting_alu || 0) > 0, forceMfPc: true },
                { name: '22 DEGREE RAFTER BRACKET', code: hw.rafter22, qty: `${bMap.fascia_rafter_22 || 0}PCS`, pc: (bMap.fascia_rafter_22 || 0) > 0, forceMfPc: true },
                { name: '10 DEGREE RAFTER BRACKET', code: hw.rafter10, qty: `${bMap.fascia_rafter_10 || 0}PCS`, pc: (bMap.fascia_rafter_10 || 0) > 0, forceMfPc: true },
                { name: 'UNDER EAVE MOUNTING RAFTER BRACKET', code: hw.underEave, qty: `${bMap.under_eave_rafter || 0}PCS`, pc: (bMap.under_eave_rafter || 0) > 0, forceMfPc: true },
                { name: 'ROOF TILE TOP MOUNTING RAFTER BRACKET', code: hw.roofTile, qty: `${bMap.roof_tile_rafter || 0}PCS`, pc: (bMap.roof_tile_rafter || 0) > 0, forceMfPc: true },
                { name: 'LED END COVER', qty: d.isMaxiLed ? '2PCS' : '0PCS', pc: false },
                ...(d.isFaaExtraLightBox ? [{ name: 'EXTRA LIGHT BOX (ARM + MAXI LED)', qty: '1PCS', highlight: true, pc: false }] : [])
            ];

            return `
                <div class="gswd-sheet" data-gswd-page="4">
                    <div class="gswd-sec-pill" style="margin-top:0;">PARTS INFO</div>
                    <div style="display:grid; grid-template-columns: 1fr 1fr; gap:18px; align-items:start;">
                        <table class="gswd-tbl">
                            <tr>
                                <td class="gswd-hdr" style="width:18%;">IMAGE</td>
                                <td class="gswd-hdr" style="width:44%;">PART NAME</td>
                                <td class="gswd-hdr" style="width:18%;">QUANTITY</td>
                                <td class="gswd-hdr" style="width:20%;">POWDER COATING</td>
                            </tr>
                            ${leftParts.map(p => `
                                <tr style="height:48px;">
                                    ${renderPartThumbTd(p, d)}
                                    <td style="font-weight:800; font-size:11.5px;">${renderPartNameCell(p)}</td>
                                    <td style="font-weight:800;">${esc(p.qty)}</td>
                                    <td style="font-weight:800;">${p.pc && (p.forceMfPc || d.pcApplied === 'YES') ? 'YES' : ''}</td>
                                </tr>
                            `).join('')}
                        </table>

                        <table class="gswd-tbl">
                            <tr>
                                <td class="gswd-hdr" style="width:18%;">IMAGE</td>
                                <td class="gswd-hdr" style="width:44%;">PART NAME</td>
                                <td class="gswd-hdr" style="width:18%;">QUANTITY</td>
                                <td class="gswd-hdr" style="width:20%;">POWDER COATING</td>
                            </tr>
                            ${rightParts.map(p => `
                                <tr style="height:48px;" class="${p.highlight ? 'gswd-yellow' : ''}">
                                    ${renderPartThumbTd(p, d)}
                                    <td style="font-weight:800; font-size:11px;">${renderPartNameCell(p)}</td>
                                    <td style="font-weight:800;">${esc(p.qty)}</td>
                                    <td style="font-weight:800;">${p.pc && (p.forceMfPc || d.pcApplied === 'YES') ? 'YES' : ''}</td>
                                </tr>
                            `).join('')}
                        </table>
                    </div>
                </div>
            `;
        }

        const leftParts = [
            { name: 'FOLDING ARM', code: armRowCode, qty: armRowQty, pc: fiveColPc },
            { name: 'ARM BRACKET', qty: `${d.armCount}PCS`, pc: true },
            { name: 'FRONT POLE BAR BRACKET', code: hw.frontPoleBar, qty: `${d.armCount}PCS`, pc: fiveColPc },
            { name: 'O RING', qty: `${d.armCount}PCS`, pc: false },
            { name: 'ROLLER TUBE BRACKET', code: hw.rollerTube, qty: '2PCS', pc: fiveColPc },
            { name: 'NYLON BUSH', qty: '1PCS', pc: false },
            { name: 'TRAY BRACKET', code: hw.tray, qty: `${d.stdBracketQty}PCS`, pc: fiveColPc },
            { name: 'HOOD BRACKET', code: hw.hood, qty: `${d.stdBracketQty}PCS`, pc: fiveColPc },
            { name: 'BOTTOM BRACKET', qty: `${d.stdBracketQty}PCS`, pc: fiveColPc },
            { name: 'IDLE PLUG 78MM', qty: '1PCS', pc: false },
            { name: 'DRIVE END PLUG 78MM', qty: d.opType === 'Motorised' ? '1PCS' : '', pc: false },
            { name: 'END PLATE FOR HOOD', code: hw.endPlateHood, qty: '2PCS', pc: hw.endPlateHoodNeedsPc }
        ];
        const rightParts = [
            { name: 'COVER CAP FOR END PLATE', qty: '2PCS', pc: false },
            { name: 'GEARBOX', qty: d.opType === 'Manual' ? '1PCS' : '', pc: false },
            { name: 'END PLATE FOR FRONT PROFILE', qty: '2PCS', pc: false },
            { name: 'COVER CAP FOR FRONT PROFILE', qty: '2PCS', pc: false },
            { name: 'WALL BRACKET', code: hw.wallBracket, qty: `${d.wallBracketQty}PCS`, highlight: true, pc: hw.wallBracketNeedsPc },
            { name: 'TOP MOUNT BRACKET', code: hw.topMount, qty: `${bMap.top_mounting_alu || 0}PCS`, highlight: (bMap.top_mounting_alu || 0) > 0, pc: (bMap.top_mounting_alu || 0) > 0, forceMfPc: true },
            { name: '22 DEGREE RAFTER BRACKET', code: hw.rafter22, qty: `${bMap.fascia_rafter_22 || 0}PCS`, highlight: (bMap.fascia_rafter_22 || 0) > 0, pc: (bMap.fascia_rafter_22 || 0) > 0, forceMfPc: true },
            { name: '10 DEGREE RAFTER BRACKET', code: hw.rafter10, qty: `${bMap.fascia_rafter_10 || 0}PCS`, highlight: (bMap.fascia_rafter_10 || 0) > 0, pc: (bMap.fascia_rafter_10 || 0) > 0, forceMfPc: true },
            { name: 'UNDER EAVE MOUNTING RAFTER BRACKET', code: hw.underEave, qty: `${bMap.under_eave_rafter || 0}PCS`, highlight: (bMap.under_eave_rafter || 0) > 0, pc: (bMap.under_eave_rafter || 0) > 0, forceMfPc: true },
            { name: 'ROOF TILE TOP MOUNTING RAFTER BRACKET', code: hw.roofTile, qty: `${bMap.roof_tile_rafter || 0}PCS`, highlight: (bMap.roof_tile_rafter || 0) > 0, pc: (bMap.roof_tile_rafter || 0) > 0, forceMfPc: true },
            { name: 'ARM PLASTIC CAP', qty: `${d.armCount}PCS`, pc: false },
            { name: 'LED END COVER', qty: hasLed ? '2PCS' : '0PCS', pc: false },
            ...(d.isFaaExtraLightBox ? [{ name: 'EXTRA LIGHT BOX (ARM + MAXI LED)', qty: '1PCS', highlight: true, pc: false }] : [])
        ];

        return `
            <div class="gswd-sheet" data-gswd-page="4">
                <div class="gswd-sec-pill" style="margin-top:0;">PARTS INFO</div>
                <div style="display:grid; grid-template-columns: 1fr 1fr; gap:18px; align-items:start;">
                    <table class="gswd-tbl">
                        <tr>
                            <td class="gswd-hdr" style="width:18%;">IMAGE</td>
                            <td class="gswd-hdr" style="width:44%;">PART NAME</td>
                            <td class="gswd-hdr" style="width:18%;">QUANTITY</td>
                            <td class="gswd-hdr" style="width:20%;">POWDER COATING</td>
                        </tr>
                        ${leftParts.map(p => `
                            <tr style="height:48px;">
                                ${renderPartThumbTd(p, d)}
                                <td style="font-weight:800; font-size:11.5px;">${renderPartNameCell(p)}</td>
                                <td style="font-weight:800;">${esc(p.qty)}</td>
                                <td>${p.pc && (p.forceMfPc || d.pcApplied === 'YES') ? esc(d.pcColor) : ''}</td>
                            </tr>
                        `).join('')}
                    </table>

                    <table class="gswd-tbl">
                        <tr>
                            <td class="gswd-hdr" style="width:18%;">IMAGE</td>
                            <td class="gswd-hdr" style="width:44%;">PART NAME</td>
                            <td class="gswd-hdr" style="width:18%;">QUANTITY</td>
                            <td class="gswd-hdr" style="width:20%;">POWDER COATING</td>
                        </tr>
                        ${rightParts.map(p => `
                            <tr style="height:48px;" class="${p.highlight ? 'gswd-yellow' : ''}">
                                ${renderPartThumbTd(p, d)}
                                <td style="font-weight:800; font-size:11px;">${renderPartNameCell(p)}</td>
                                <td style="font-weight:800;">${esc(p.qty)}</td>
                                <td>${p.pc && (p.forceMfPc || d.pcApplied === 'YES') ? esc(d.pcColor) : ''}</td>
                            </tr>
                        `).join('')}
                    </table>
                </div>
            </div>
        `;
    }

    function renderPage5Html(d) {
        let leftRows;
        let rightRows;
        if (d.isFamilyComplete) {
            const qtyMult = Math.max(1, Number(d.qty) || 1);
            const hasHood = String(d.hoodOption || 'NO').toUpperCase() === 'YES';
            const isDefaultTray = String(d.trayOption || 'DEFAULT').toUpperCase() === 'DEFAULT';
            leftRows = [
                { no: 1, item: 'SQUARE BAR', len: `${d.squareBarMm}MM`, qty: String(qtyMult) },
                { no: 2, item: 'FRONT PROFILE', len: `${d.frontProfileMm}MM`, qty: String(qtyMult) },
                { no: 3, item: hasHood ? 'HOOD PROFILE' : '', len: hasHood ? `${d.hoodProfileMm}MM` : '', qty: hasHood ? String(qtyMult) : '' },
                { no: 4, item: isDefaultTray ? 'TRAY 100MM' : 'TRAY PROFILE', len: isDefaultTray ? '100MM X 2' : `${d.trayProfileMm}MM`, qty: isDefaultTray ? String(2 * qtyMult) : String(qtyMult) },
                { no: 5, item: 'FOLDING ARM', len: `${d.armLengthNum}MM`, qty: String(d.armCount * qtyMult) },
                { no: 6, item: 'PARTS', len: '', qty: String(d.familyCompletePartsPcCount || ((12 + d.armCount * 2 + d.familyTrayHoodQty + d.wallBracketQty) * qtyMult)) },
                { no: 7, item: d.isMaxiLed ? 'LED BAR' : '', len: d.isMaxiLed ? `${d.ledBarMm}MM` : '', qty: d.isMaxiLed ? String(qtyMult) : '' }
            ];
            const famSpecialRows = (Array.isArray(d.matchedSpecialBrackets) && d.matchedSpecialBrackets.length > 0)
                ? d.matchedSpecialBrackets.slice(0, 7).map(m => ({ item: m.label, len: '', qty: String(m.qty * qtyMult) }))
                : [];
            rightRows = [8, 9, 10, 11, 12, 13, 14].map((rowNo, idx) => {
                const sp = famSpecialRows[idx];
                return sp ? { no: rowNo, item: sp.item, len: sp.len, qty: sp.qty } : { no: rowNo, item: '', len: '', qty: '' };
            });
        } else if (d.isTitanOpenOrTrendy) {
            const qtyMult = Math.max(1, Number(d.qty) || 1);
            const isPcYes = String(d.pcApplied || '').toUpperCase() === 'YES';
            const pcColUpper = String(d.pcColor || '').trim().toUpperCase();
            const isFourStdColor = !/^OTHERS\b/i.test(pcColUpper) && (
                /\bWHITE\b/i.test(pcColUpper) && !/OFF[\s-]*WHITE|SURFMIST/i.test(pcColUpper)
                || /\bBLACK\b/i.test(pcColUpper)
                || /\bCHARCOAL\b/i.test(pcColUpper)
                || /WOODLAND\s*GR[EA]Y/i.test(pcColUpper)
            );
            const isWhiteColor = !/^OTHERS\b/i.test(pcColUpper) && /\bWHITE\b/i.test(pcColUpper) && !/OFF[\s-]*WHITE|SURFMIST/i.test(pcColUpper);
            const profQtyStr = isPcYes ? (isFourStdColor ? '0' : String(qtyMult)) : 'X';
            const sqQtyStr = isPcYes ? String(qtyMult) : 'X';
            const armPcQtyStr = isWhiteColor ? '0' : String(d.armCount * qtyMult);
            const titanPartsCount = d.isTitanTrendy
                ? (d.titanTrendyPartsPcCount || ((4 + d.armCount * 4 + d.titanHoodBracketQty + d.wallBracketQty) * qtyMult))
                : (d.titanOpenPartsPcCount || ((4 + d.armCount * 2 + d.titanHoodBracketQty + d.wallBracketQty) * qtyMult));
            leftRows = [
                { no: 1, item: 'SQUARE BAR', len: `${d.squareBarMm}MM`, qty: sqQtyStr },
                { no: 2, item: 'FRONT PROFILE', len: `${d.frontProfileMm}MM`, qty: profQtyStr },
                { no: 3, item: 'HOOD PROFILE', len: `${d.hoodProfileMm}MM`, qty: profQtyStr },
                { no: 4, item: '', len: '', qty: '' },
                { no: 5, item: 'TRENDY/OPEN FOLDING ARM', len: `${d.armLengthNum}MM`, qty: armPcQtyStr },
                { no: 6, item: 'PARTS', len: '', qty: String(titanPartsCount) },
                { no: 7, item: '', len: '', qty: '' }
            ];
            const titanSpecialRows = (Array.isArray(d.matchedSpecialBrackets) && d.matchedSpecialBrackets.length > 0)
                ? d.matchedSpecialBrackets.slice(0, 7).map(m => ({ item: m.label, len: '', qty: String(m.qty * qtyMult) }))
                : [{ item: d.specialBracketYesNo || 'No', len: '', qty: String(d.specialBracketQty || 0) }];
            rightRows = [8, 9, 10, 11, 12, 13, 14].map((rowNo, idx) => {
                const sp = titanSpecialRows[idx];
                return sp ? { no: rowNo, item: sp.item, len: sp.len, qty: sp.qty } : { no: rowNo, item: '', len: '', qty: '' };
            });
        } else if (d.isFamilyFlex) {
            const qtyMult = Math.max(1, Number(d.qty) || 1);
            leftRows = [
                { no: 1, item: 'SQUARE BAR', len: `${d.squareBarMm}MM`, qty: String(qtyMult) },
                { no: 2, item: 'FRONT PROFILE', len: `${d.frontProfileMm}MM`, qty: String(qtyMult) },
                { no: 3, item: 'HOOD PROFILE', len: `${d.hoodProfileMm}MM`, qty: String(qtyMult) },
                { no: 4, item: 'TRAY PROFILE', len: `${d.trayProfileMm}MM`, qty: String(qtyMult) },
                { no: 5, item: 'FOLDING ARM', len: `${d.armLengthNum}MM`, qty: String(d.armCount * qtyMult) },
                { no: 6, item: 'PARTS', len: '', qty: String(d.flexPartsPcCount || ((8 + d.armCount * 2 + d.flexTrayHoodQty * 2 + d.wallBracketQty) * qtyMult)) },
                { no: 7, item: d.isMaxiLed ? 'LED BAR' : '', len: d.isMaxiLed ? `${d.ledBarMm}MM` : '', qty: d.isMaxiLed ? String(qtyMult) : '' }
            ];
            const flexSpecialRows = (Array.isArray(d.matchedSpecialBrackets) && d.matchedSpecialBrackets.length > 0)
                ? d.matchedSpecialBrackets.slice(0, 7).map(m => ({ item: m.label, len: '', qty: String(m.qty * qtyMult) }))
                : [{ item: d.specialBracketYesNo || 'No', len: '', qty: String(d.specialBracketQty || 0) }];
            rightRows = [8, 9, 10, 11, 12, 13, 14].map((rowNo, idx) => {
                const sp = flexSpecialRows[idx];
                return sp ? { no: rowNo, item: sp.item, len: sp.len, qty: sp.qty } : { no: rowNo, item: '', len: '', qty: '' };
            });
        } else if (d.isFamilyBasic) {
            const qtyMult = Math.max(1, Number(d.qty) || 1);
            const armPcQty = /part\s*only/i.test(d.pcType) ? '0' : String(d.armCount * qtyMult);
            leftRows = [
                { no: 1, item: 'SQUARE BAR', len: `${d.squareBarMm}MM`, qty: String(qtyMult) },
                { no: 2, item: 'FRONT PROFILE', len: `${d.frontProfileMm}MM`, qty: String(qtyMult) },
                { no: 3, item: 'HOOD PROFILE', len: `${d.hoodProfileMm}MM`, qty: String(qtyMult) },
                { no: 4, item: 'TRAY PROFILE', len: `${d.trayProfileMm}MM`, qty: String(qtyMult) },
                { no: 5, item: 'FOLDING ARM', len: `${d.armLengthNum}MM`, qty: armPcQty },
                { no: 6, item: 'PARTS', len: '', qty: String(d.basicPartsPcCount || ((12 + d.armCount * 2 + d.basicTrayHoodQty * 2 + d.wallBracketQty) * qtyMult)) },
                { no: 7, item: d.isMaxiLed ? 'LED BAR' : '', len: d.isMaxiLed ? `${d.ledBarMm}MM` : '', qty: d.isMaxiLed ? String(qtyMult) : '' }
            ];
            const basicSpecialRows = (Array.isArray(d.matchedSpecialBrackets) && d.matchedSpecialBrackets.length > 0)
                ? d.matchedSpecialBrackets.slice(0, 7).map(m => ({ item: m.label, len: '', qty: String(m.qty * qtyMult) }))
                : [{ item: d.specialBracketYesNo || 'No', len: '', qty: String(d.specialBracketQty || 0) }];
            rightRows = [8, 9, 10, 11, 12, 13, 14].map((rowNo, idx) => {
                const sp = basicSpecialRows[idx];
                return sp ? { no: rowNo, item: sp.item, len: sp.len, qty: sp.qty } : { no: rowNo, item: '', len: '', qty: '' };
            });
        } else if (d.isMillennium) {
            const qtyMult = Math.max(1, Number(d.qty) || 1);
            leftRows = [
                { no: 1, item: 'FRONT PROFILE', len: `${d.frontProfileMm}MM`, qty: String(qtyMult) },
                { no: 2, item: 'HOOD PROFILE', len: `${d.hoodProfileMm}MM`, qty: String(qtyMult) },
                { no: 3, item: 'BOTTOM PROFILE', len: `${d.bottomProfileMm}MM`, qty: String(qtyMult) },
                { no: 4, item: 'TRAY PROFILE', len: `${d.trayProfileMm}MM`, qty: String(qtyMult) },
                { no: 5, item: 'FOLDING ARM', len: `${d.armLengthNum}MM`, qty: String(d.armCount * qtyMult) },
                { no: 6, item: 'PARTS', len: '', qty: String(d.millenniumPartsPcCount || ((15 + d.wallBracketQty) * qtyMult)) },
                { no: 7, item: d.isMaxiLed ? 'LED BAR' : '', len: d.isMaxiLed ? `${d.ledBarMm}MM` : '', qty: d.isMaxiLed ? String(qtyMult) : '' }
            ];
            const millSpecialRows = (Array.isArray(d.matchedSpecialBrackets) && d.matchedSpecialBrackets.length > 0)
                ? d.matchedSpecialBrackets.slice(0, 7).map(m => ({ item: m.label, len: '', qty: String(m.qty * qtyMult) }))
                : [];
            rightRows = [8, 9, 10, 11, 12, 13, 14].map((rowNo, idx) => {
                const sp = millSpecialRows[idx];
                return sp ? { no: rowNo, item: sp.item, len: sp.len, qty: sp.qty } : { no: rowNo, item: '', len: '', qty: '' };
            });
        } else {
            leftRows = [
                { no: 1, item: 'SQUARE BAR', len: `${d.squareBarMm}MM`, qty: 'X' },
                { no: 2, item: 'FRONT PROFILE', len: `${d.frontProfileMm}MM`, qty: 'X' },
                { no: 3, item: 'HOOD PROFILE', len: `${d.hoodProfileMm}MM`, qty: 'X' },
                { no: 4, item: 'TRAY PROFILE', len: `${d.trayProfileMm}MM`, qty: 'X' },
                { no: 5, item: 'BOTTOM PROFILE', len: `${d.bottomProfileMm}MM`, qty: 'X' },
                { no: 6, item: d.isMaxiLed ? 'LED BAR' : '', len: d.isMaxiLed ? `${d.ledBarMm}MM` : '', qty: d.isMaxiLed ? String(d.qty || 1) : '' },
                { no: 7, item: '', len: '', qty: '' }
            ];
            const specialPcRows = (Array.isArray(d.matchedSpecialBrackets) && d.matchedSpecialBrackets.length > 1)
                ? d.matchedSpecialBrackets.slice(0, 5).map(m => ({ item: m.label, len: '', qty: String(m.qty) }))
                : [{ item: d.specialBracketYesNo || 'No', len: '', qty: String(d.specialBracketQty || 0) }];
            rightRows = [
                { no: 8, item: 'FOLDING ARM', len: `${d.armLengthNum}MM`, qty: String(d.armCount) },
                { no: 9, item: 'PART', len: '', qty: '27' },
                ...[10, 11, 12, 13, 14].map((rowNo, idx) => {
                    const sp = specialPcRows[idx];
                    return sp ? { no: rowNo, item: sp.item, len: sp.len, qty: sp.qty } : { no: rowNo, item: '', len: '', qty: '' };
                })
            ];
        }

        return `
            <div class="gswd-sheet" data-gswd-page="5">
                <!-- GS World Header -->
                <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:10px;">
                    <div style="display:flex; align-items:center; gap:8px;">
                        <div style="width:32px; height:32px; border-radius:6px; background:#1d4ed8; color:#fff; font-weight:900; display:flex; align-items:center; justify-content:center;">GS</div>
                        <strong style="font-size:17px; letter-spacing:0.3px;">GS world</strong>
                    </div>
                    <div style="font-size:20px; font-weight:900; text-align:center; flex:1;">
                        ${esc(d.pcOrderTitle)} &nbsp; Powder Coating Order
                    </div>
                    <div style="width:110px;"></div>
                </div>

                <table class="gswd-tbl" style="margin-bottom:12px;">
                    <tr style="height:26px;">
                        <td style="width:10%; font-weight:800;">DATE</td>
                        <td style="width:38%; font-weight:800;">${esc(d.dateStr)}</td>
                        <td style="width:12%; font-weight:800;">JOB NUMBER</td>
                        <td style="width:40%; font-weight:900; font-size:13.5px;">${esc(d.jobNo)}</td>
                    </tr>
                    <tr style="height:26px;">
                        <td style="font-weight:800;">TO</td>
                        <td style="font-weight:800;">${esc(d.pcLocation)}</td>
                        <td style="font-weight:800;">COLOUR</td>
                        <td style="font-weight:900; font-size:13.5px;">${esc(d.pcColor)}</td>
                    </tr>
                </table>

                <table class="gswd-tbl">
                    <tr style="height:32px; background:#ecebe4;">
                        <th style="width:5%;">NO</th>
                        <th style="width:20%;">ITEM</th>
                        <th style="width:11%;">LENGTH</th>
                        <th style="width:6%;">QTY</th>
                        <th style="width:8%;">REMARK</th>
                        <th style="width:5%;">NO</th>
                        <th style="width:20%;">ITEM</th>
                        <th style="width:11%;">LENGTH</th>
                        <th style="width:6%;">QTY</th>
                        <th style="width:8%;">REMARK</th>
                    </tr>
                    ${leftRows.map((lr, idx) => {
                        const rr = rightRows[idx];
                        return `
                            <tr style="height:38px; font-style:italic; font-weight:800;">
                                <td>${lr.no}</td>
                                <td>${esc(lr.item)}</td>
                                <td>${esc(lr.len)}</td>
                                <td>${esc(lr.qty)}</td>
                                <td></td>
                                <td>${rr.no}</td>
                                <td>${esc(rr.item)}</td>
                                <td>${esc(rr.len)}</td>
                                <td>${esc(rr.qty)}</td>
                                <td></td>
                            </tr>
                        `;
                    }).join('')}
                </table>

                <div style="display:flex; flex-direction:column; align-items:flex-end; gap:10px; margin-top:16px; font-weight:800; font-style:italic; font-size:12.5px;">
                    <div>SIGNATURE <span style="display:inline-block; width:200px; border-bottom:1.2px solid #000; margin-left:8px;"></span></div>
                    <div>PICK UP <span style="display:inline-block; width:200px; border-bottom:1.2px solid #000; margin-left:8px;"></span></div>
                </div>

                <div style="text-align:center; margin-top:14px; padding-top:8px;">
                    <div style="font-size:15px; font-weight:900;">GS World Pty Ltd</div>
                    <div style="font-size:11px; color:#334155;">40 Harley Crescent Condell Park NSW 2200, Phone : 9791-1533 Fax : 9791-9433 Email : admin@gsworld.com.au</div>
                </div>
            </div>
        `;
    }

    // =========================================================================
    // LOUVRE FLEX DEDICATED 4-PAGE WORK DIRECTION PACK
    // (Single / Double / Triple Module — PRODUCTION_SHEET_SMART_LOUVRE VER.03042025)
    // =========================================================================
    function renderLouvreFlexPlanSvg(d) {
        const lf = d.louvreFlex;
        if (!lf) return '';
        const W = 560;
        const H = 250;
        const padL = 74;
        const padR = 34;
        const padT = 46;
        const padB = 34;
        const boxW = W - padL - padR;
        const boxH = H - padT - padB;

        const modCount = lf.moduleCount;
        const totalBayW = Math.max(1, (lf.w1 || 0) + (modCount >= 2 ? (lf.w2 || 0) : 0) + (modCount >= 3 ? (lf.w3 || 0) : 0));
        const bays = modCount === 1
            ? [{ label: 'W1', val: lf.w1 }]
            : (modCount === 2
                ? [{ label: 'W1 (L)', val: lf.w1 }, { label: 'W2 (R)', val: lf.w2 }]
                : [{ label: 'W1 (L)', val: lf.w1 }, { label: 'W2 (C)', val: lf.w2 }, { label: 'W3 (R)', val: lf.w3 }]);

        const foldedRatio = lf.projMm > 0 && typeof lf.foldedDimension === 'number'
            ? Math.min(0.46, Math.max(0.16, lf.foldedDimension / lf.projMm))
            : 0.28;
        const foldedH = Math.round(boxH * foldedRatio);

        // Compute rafter x-coordinates across boxW
        const rafterXs = [padL];
        let accW = 0;
        bays.forEach((b, idx) => {
            accW += Number(b.val) || (totalBayW / modCount);
            const x = idx === bays.length - 1 ? (padL + boxW) : Math.round(padL + (accW / totalBayW) * boxW);
            rafterXs.push(x);
        });

        const motorOnLeft = String(d.opSide || '').toUpperCase().startsWith('L');
        const motorCx = motorOnLeft ? (padL + 22) : (padL + boxW - 22);
        const motorCy = padT + Math.max(18, Math.round(foldedH / 2));

        // Blade lines in each bay
        let bladeLinesSvg = '';
        for (let bi = 0; bi < bays.length; bi++) {
            const bx1 = rafterXs[bi] + 6;
            const bx2 = rafterXs[bi + 1] - 6;
            const steps = Math.min(10, Math.max(4, Number(lf.bladeCount) ? Math.round(Number(lf.bladeCount) / 2.2) : 6));
            for (let s = 1; s < steps; s++) {
                const ly = padT + foldedH + Math.round(((boxH - foldedH) * s) / steps);
                bladeLinesSvg += `<line x1="${bx1}" y1="${ly}" x2="${bx2}" y2="${ly}" stroke="#94a3b8" stroke-width="0.9" stroke-dasharray="3,2"/>`;
            }
            const midX = Math.round((bx1 + bx2) / 2);
            const bayCenterY = padT + foldedH + Math.round((boxH - foldedH) / 2);
            bladeLinesSvg += `
                <rect x="${midX - 44}" y="${bayCenterY - 12}" width="88" height="24" rx="3" fill="#ffffff" fill-opacity="0.92" stroke="#1e293b" stroke-width="0.8"/>
                <text x="${midX}" y="${bayCenterY - 1}" text-anchor="middle" font-size="9.5" font-weight="800" fill="#0f172a">${esc(bays[bi].label)}</text>
                <text x="${midX}" y="${bayCenterY + 9}" text-anchor="middle" font-size="9.5" font-weight="900" fill="#1d4ed8">${esc(fmtLfMm(bays[bi].val))}mm</text>
            `;
        }

        // Conveyor rafters + corner/intermediate posts
        let raftersSvg = '';
        rafterXs.forEach((rx, idx) => {
            const isOuter = idx === 0 || idx === rafterXs.length - 1;
            raftersSvg += `<rect x="${rx - (isOuter ? 4 : 3)}" y="${padT}" width="${isOuter ? 8 : 6}" height="${boxH}" fill="${isOuter ? '#334155' : '#475569'}" stroke="#000" stroke-width="0.9"/>`;
            // Back post & Front post squares
            raftersSvg += `<rect x="${rx - 6}" y="${padT - 6}" width="12" height="12" fill="#0f172a" stroke="#fff" stroke-width="1"/>`;
            raftersSvg += `<rect x="${rx - 6}" y="${padT + boxH - 6}" width="12" height="12" fill="#0f172a" stroke="#fff" stroke-width="1"/>`;
        });

        const ledBorderSvg = lf.hasGutterLed
            ? `<rect x="${padL + 4}" y="${padT + 4}" width="${boxW - 8}" height="${boxH - 8}" fill="none" stroke="#f59e0b" stroke-width="2.4" stroke-dasharray="6,3"/>`
            : '';

        const motorBadgeSvg = lf.isDoubleMotor
            ? `
                <rect x="${padL + 8}" y="${motorCy - 10}" width="54" height="20" rx="3" fill="#fef08a" stroke="#000" stroke-width="1"/>
                <text x="${padL + 35}" y="${motorCy + 3}" text-anchor="middle" font-size="9" font-weight="900" fill="#000">M1 (120)</text>
                <rect x="${padL + boxW - 62}" y="${motorCy - 10}" width="54" height="20" rx="3" fill="#fef08a" stroke="#000" stroke-width="1"/>
                <text x="${padL + boxW - 35}" y="${motorCy + 3}" text-anchor="middle" font-size="9" font-weight="900" fill="#000">M2 (120)</text>
            `
            : `
                <rect x="${motorCx - 26}" y="${motorCy - 10}" width="52" height="20" rx="3" fill="#fef08a" stroke="#000" stroke-width="1"/>
                <text x="${motorCx}" y="${motorCy + 3}" text-anchor="middle" font-size="9" font-weight="900" fill="#000">M:${esc(String(lf.motorSize).slice(0, 6))}</text>
            `;

        return `
            <svg viewBox="0 0 ${W} ${H}" style="width:100%; height:auto; max-height:230px; display:block; background:#fff;">
                <!-- Outer Width Dimension Line -->
                <line x1="${padL}" y1="16" x2="${padL + boxW}" y2="16" stroke="#000" stroke-width="1.2"/>
                <line x1="${padL}" y1="10" x2="${padL}" y2="24" stroke="#000" stroke-width="1.2"/>
                <line x1="${padL + boxW}" y1="10" x2="${padL + boxW}" y2="24" stroke="#000" stroke-width="1.2"/>
                <rect x="${padL + boxW / 2 - 72}" y="6" width="144" height="18" fill="#fff"/>
                <text x="${padL + boxW / 2}" y="19" text-anchor="middle" font-size="11.5" font-weight="900" fill="#000">TOTAL WIDTH: ${lf.widthMm} MM</text>

                <!-- Module Width (W - 161) Sub-Dimension -->
                <line x1="${padL + 6}" y1="33" x2="${padL + boxW - 6}" y2="33" stroke="#1d4ed8" stroke-width="1" stroke-dasharray="4,2"/>
                <rect x="${padL + boxW / 2 - 84}" y="25" width="168" height="14" fill="#fff"/>
                <text x="${padL + boxW / 2}" y="35" text-anchor="middle" font-size="9.5" font-weight="800" fill="#1d4ed8">MODULE WIDTH (W-161): ${esc(fmtLfMm(lf.moduleTotalWidth))} MM</text>

                <!-- Outer Projection Dimension Line (Left) -->
                <line x1="22" y1="${padT}" x2="22" y2="${padT + boxH}" stroke="#000" stroke-width="1.2"/>
                <line x1="16" y1="${padT}" x2="30" y2="${padT}" stroke="#000" stroke-width="1.2"/>
                <line x1="16" y1="${padT + boxH}" x2="30" y2="${padT + boxH}" stroke="#000" stroke-width="1.2"/>
                <text x="14" y="${padT + boxH / 2}" text-anchor="middle" font-size="11" font-weight="900" fill="#000" transform="rotate(-90 14 ${padT + boxH / 2})">PROJECTION: ${lf.projMm} MM</text>

                <!-- Main Frame Outer Gutter Box -->
                <rect x="${padL}" y="${padT}" width="${boxW}" height="${boxH}" fill="#f8fafc" stroke="#000" stroke-width="2"/>

                <!-- Folded / Stacked Blade Zone (Back) -->
                <rect x="${padL + 4}" y="${padT + 2}" width="${boxW - 8}" height="${foldedH}" fill="#e2e8f0" stroke="#475569" stroke-width="0.9"/>
                <text x="${padL + boxW / 2}" y="${padT + Math.round(foldedH / 2) + 3}" text-anchor="middle" font-size="10" font-weight="800" fill="#334155">
                    RETRACTED / FOLDED STACK: ${esc(String(lf.foldedDimension))} MM (${esc(String(lf.bladeCount))} BLADES${modCount > 1 ? ' × ' + modCount : ''})
                </text>

                <!-- Blade lines & bay width labels -->
                ${bladeLinesSvg}

                <!-- Gutter LED highlight (if active) -->
                ${ledBorderSvg}

                <!-- Conveyor Rafters & Posts -->
                ${raftersSvg}

                <!-- Motor position badge -->
                ${motorBadgeSvg}

                <!-- Back / Front Stopper callout labels -->
                <text x="${padL + 10}" y="${padT + boxH + 14}" font-size="9.5" font-weight="800" fill="#0f172a">
                    FRONT (STOPPER: ${esc(String(lf.frontStopper))}mm) · CONVEYOR RAFTER: ${esc(fmtLfMm(lf.conveyorRafterLen))}mm × ${lf.rafterCount}
                </text>
                <text x="${padL + boxW - 6}" y="${padT + boxH + 14}" text-anchor="end" font-size="9.5" font-weight="800" fill="#b45309">
                    BACK STOPPER: ${esc(String(lf.backStopper))}mm
                </text>
                <text x="${padL + 10}" y="${padT + boxH + 27}" font-size="9" font-weight="700" fill="#475569">
                    POSTS: ${lf.frontPostQty}EA × ${esc(fmtLfMm(lf.frontPostLen))}mm (${esc(lf.postBaseType)})${lf.hasGutterLed ? ' · GUTTER LED ACTIVE (AMBER)' : ''}
                </text>
            </svg>
        `;
    }

    function renderLouvreFlexPage1Html(d, canEdit = false) {
        const lf = d.louvreFlex;
        const barcodeSvg = renderCode39BarcodeSvg(d.jobNo, 32);
        const renderField = (field, val, extraCls = '', extraStyle = '', placeholder = '') => {
            if (!canEdit) {
                return `<span class="gswd-readonly-txt ${extraCls}" style="${extraStyle}">${esc(val)}</span>`;
            }
            return `<input type="text" class="gswd-edit-inp ${extraCls}" style="${extraStyle}" data-wd-field="${field}" ${placeholder ? `placeholder="${esc(placeholder)}"` : ''} value="${esc(val)}">`;
        };
        const renderSelect = (field, curVal, options, extraStyle = '') => {
            if (!canEdit) {
                return `<span class="gswd-readonly-txt" style="${extraStyle}">${esc(curVal)}</span>`;
            }
            return `<select class="gswd-edit-inp" style="cursor:pointer; ${extraStyle}" data-wd-field="${field}">
                ${options.map(opt => `<option value="${esc(opt)}" ${String(curVal).toUpperCase() === String(opt).toUpperCase() ? 'selected' : ''}>${esc(opt)}</option>`).join('')}
            </select>`;
        };

        const motorWarn = String(lf.motorSize || '').toUpperCase().includes('NOT SUPPORTED') || String(lf.motorSize || '').toUpperCase().includes('CHECK');
        const projWarn = !lf.isValidProj;

        return `
            <div class="gswd-sheet" data-gswd-page="1">
                <!-- Title & Customer / Job Barcode Header -->
                <table class="gswd-tbl">
                    <tr>
                        <td colspan="10" style="padding:6px 8px; font-size:20px; font-weight:900; letter-spacing:0.5px; text-decoration:underline;">
                            ${esc(d.titleBanner)} — WORK DIRECTION
                        </td>
                        <td colspan="2" style="background:#e2e8f0; font-size:11px; font-weight:800; color:#334155;">
                            ${esc(lf.version)}
                        </td>
                    </tr>
                    <tr>
                        <td colspan="2" class="gswd-hdr" style="height:36px;">CUSTOMER</td>
                        <td colspan="4" style="font-size:16px; font-weight:900;">${esc(d.customerName)}</td>
                        <td colspan="2" class="gswd-hdr">WORK DIRECTION</td>
                        <td colspan="2" style="font-size:15.5px; font-weight:900; letter-spacing:0.4px;">
                            ${esc(d.jobNo)}${d.revisionCount > 0 ? ` <span style="display:inline-block; background:#fef3c7; color:#b45309; border:1px solid #f59e0b; font-size:10.5px; font-weight:900; padding:1px 5px; border-radius:4px; vertical-align:middle;">REV ${d.revisionCount}</span>` : ''}
                        </td>
                        <td colspan="2" style="padding:3px 6px;">${barcodeSvg}</td>
                    </tr>
                    <tr>
                        <td colspan="2" class="gswd-hdr" style="height:24px;">ORDER NUMBER</td>
                        <td colspan="3" style="font-weight:800; font-size:12.5px;">${esc(d.orderRef)}</td>
                        <td class="gswd-hdr">QTY</td>
                        <td style="font-weight:900; font-size:13px;">${d.qty} SET${d.qty > 1 ? 'S' : ''}</td>
                        <td class="gswd-hdr">DATE</td>
                        <td colspan="2" class="gswd-yellow" style="font-size:12.5px;">${esc(d.dateStr)}</td>
                        <td class="gswd-hdr">DUE DATE</td>
                        <td style="font-weight:800; font-size:12px;">${esc(d.dueDateStr)}</td>
                    </tr>
                </table>

                <!-- SECTION 1: STRUCTURE & MODULE SPEC -->
                <div class="gswd-sec-pill">STRUCTURE &amp; MODULE SPECIFICATION</div>
                <table class="gswd-tbl">
                    <tr>
                        <td class="gswd-hdr" style="width:11%;">MODULE</td>
                        <td class="gswd-hdr" style="width:11%;">WIDTH</td>
                        <td class="gswd-hdr" style="width:12%;">PROJECTION</td>
                        <td class="gswd-hdr" style="width:12%;">FRONT HEIGHT</td>
                        <td class="gswd-hdr" style="width:11%;">POST LEN<br>REDUCE</td>
                        <td class="gswd-hdr" style="width:11%;">POST QTY<br>REDUCE</td>
                        <td class="gswd-hdr" style="width:12%;">POST BASE<br>TYPE</td>
                        <td class="gswd-hdr" style="width:10%;">100×150<br>ANGLE BAR</td>
                        <td class="gswd-hdr" style="width:10%;">POST QTY<br>(FINAL)</td>
                    </tr>
                    <tr style="height:29px;">
                        <td class="gswd-yellow">${renderSelect('lfModule', lf.moduleName, ['SINGLE', 'DOUBLE', 'TRIPLE'], 'font-size:12.5px; font-weight:900;')}</td>
                        <td class="gswd-green">${lf.widthMm}MM</td>
                        <td class="${projWarn ? '' : 'gswd-green'}" style="${projWarn ? 'background:#fee2e2 !important; color:#b91c1c; font-weight:900;' : ''}">${lf.projMm}MM</td>
                        <td class="gswd-yellow">${renderField('lfFrontHeight', String(lf.frontHeightMm), '', 'font-size:13px;')}</td>
                        <td class="gswd-yellow">${renderField('lfPostLenReduce', String(lf.postLenReduce), '', 'font-size:12.5px;')}</td>
                        <td class="gswd-yellow">${renderField('lfPostQtyReduce', String(lf.postQtyReduce), '', 'font-size:12.5px;')}</td>
                        <td class="gswd-yellow">${renderSelect('lfPostBaseType', lf.postBaseType, ['PLATE', 'BASE BRACKET'])}</td>
                        <td class="gswd-yellow">${renderSelect('lfAngleBar100x150', lf.angleBar100x150, ['NO', 'YES'])}</td>
                        <td class="gswd-val-lg">${lf.frontPostQty} EA<div style="font-size:9.5px; font-weight:700; color:#475569;">${esc(fmtLfMm(lf.frontPostLen))}MM</div></td>
                    </tr>
                </table>

                <!-- SECTION 2: BLADE, STOPPER, MOTOR & LIGHTING -->
                <table class="gswd-tbl" style="margin-top:-1.2px;">
                    <tr>
                        <td class="gswd-hdr" style="width:11%;">BLADE COUNT</td>
                        <td class="gswd-hdr" style="width:14%;">STOPPER POSITION<br>(FRONT / BACK)</td>
                        <td class="gswd-hdr" style="width:11%;">FOLDED<br>DIMENSION</td>
                        <td class="gswd-hdr" style="width:9%;">MOTOR<br>SIDE</td>
                        <td class="gswd-hdr" style="width:10%;">MOTOR<br>BRAND</td>
                        <td class="gswd-hdr" style="width:11%;">MOTOR SIZE</td>
                        <td class="gswd-hdr" style="width:13%;">GUTTER<br>LIGHTING</td>
                        <td class="gswd-hdr" style="width:8%;">DIMMER</td>
                        <td class="gswd-hdr" style="width:13%;">LIGHT BOX<br>DRIVER</td>
                    </tr>
                    <tr style="height:32px;">
                        <td style="${projWarn ? 'background:#fee2e2 !important; color:#b91c1c;' : 'background:#eff6ff !important; color:#1e3a8a;'} font-weight:900; font-size:13.5px;">
                            ${esc(String(lf.bladeCount))}
                            ${lf.bladeInfo ? `<div style="font-size:9.5px; font-weight:700; color:#475569;">${lf.bladeInfo.min}~${lf.bladeInfo.max}</div>` : ''}
                        </td>
                        <td class="gswd-val-lg" style="background:#fef9c3 !important;">
                            ${lf.isValidProj ? `${lf.frontStopper} / ${lf.backStopper} MM` : 'CHECK PROJ'}
                        </td>
                        <td class="gswd-val-lg">${lf.isValidProj ? `${lf.foldedDimension} MM` : 'CHECK'}</td>
                        <td class="gswd-green">${esc(d.opSide)}</td>
                        <td class="gswd-yellow">${esc(d.motorBrand)}</td>
                        <td style="${motorWarn ? 'background:#fee2e2 !important; color:#b91c1c;' : 'background:#fef08a !important;'} font-weight:900;">
                            ${renderField('motorSize', lf.motorSize, '', motorWarn ? 'color:#b91c1c; font-size:11.5px;' : 'font-size:13.5px;')}
                            ${lf.bladeWeightKg ? `<div style="font-size:9.5px; font-weight:700; color:#475569;">${lf.bladeWeightKg} kg</div>` : ''}
                        </td>
                        <td class="gswd-yellow">${renderSelect('lfGutterLighting', lf.gutterLighting, ['NO', 'GUTTER LED ONLY'], 'font-size:11px;')}</td>
                        <td class="gswd-yellow">${renderSelect('lfDimmer', lf.dimmerVal, ['NO', 'YES'])}</td>
                        <td class="gswd-val-lg" style="font-size:12px;">
                            ${esc(lf.lightBoxDriver)}
                            ${lf.lightLoad > 0 ? `<div style="font-size:9.5px; font-weight:700; color:#475569;">Load: ${lf.lightLoad}W</div>` : ''}
                        </td>
                    </tr>
                </table>

                <!-- SECTION 3: POWDER COAT, BAY DISTRIBUTION & DISPATCH -->
                <table class="gswd-tbl" style="margin-top:-1.2px;">
                    <tr>
                        <td class="gswd-hdr" style="width:10%;">POWDER COAT</td>
                        <td class="gswd-hdr" style="width:24%;">POWDER COAT COLOR</td>
                        <td class="gswd-hdr" style="width:14%;">POWDER COAT<br>LOCATION</td>
                        <td class="gswd-hdr" style="width:12%;">DISPATCH TYPE</td>
                        <td class="gswd-hdr" style="width:20%;">DISPATCH / PACKING NOTE</td>
                        <td class="gswd-hdr" style="width:10%;">EXTRA SENSOR</td>
                        <td class="gswd-hdr" style="width:10%;">REMOTE<br>CONTROLLER</td>
                    </tr>
                    <tr style="height:28px;">
                        <td class="gswd-yellow">${renderSelect('pcApplied', d.pcApplied, ['YES', 'NO'])}</td>
                        <td class="gswd-yellow" style="font-size:13px;">${renderField('pcColor', d.pcColor)}</td>
                        <td class="gswd-yellow">${renderField('pcLocation', d.pcLocation)}</td>
                        <td class="gswd-yellow">${renderSelect('dispatchType', d.dispatchType, ['Pick-up', 'Delivery'])}</td>
                        <td class="gswd-yellow">${renderField('dispatchNote', d.dispatchNote, '', 'color:#dc2626; font-size:11.5px;', 'Packing note...')}</td>
                        <td class="gswd-yellow">${renderField('lfExtraSensor', d.lfExtraSensor, '', 'font-size:11px;', 'None')}</td>
                        <td class="gswd-yellow">${renderField('lfRemoteController', d.lfRemoteController, '', 'font-size:11px;', 'None')}</td>
                    </tr>
                </table>

                <!-- MODULE BAY WIDTHS BAR -->
                <table class="gswd-tbl" style="margin-top:5px;">
                    <tr style="height:24px;">
                        <td class="gswd-hdr" style="width:17%;">MODULE WIDTH (W - 161)</td>
                        <td class="gswd-val-lg" style="width:13%; background:#f1f5f9;">${esc(fmtLfMm(lf.moduleTotalWidth))} MM</td>
                        <td class="gswd-hdr" style="width:12%;">DISTRIBUTION</td>
                        <td style="width:13%; font-weight:900; ${lf.unevenAlert ? 'background:#fee2e2 !important; color:#b91c1c;' : 'background:#ecfdf5 !important; color:#047857;'}">
                            ${esc(lf.distributionMode)}${lf.unevenAlert ? ' (CHECK!)' : ''}
                        </td>
                        ${lf.moduleCount === 1 ? `
                            <td class="gswd-hdr" style="width:14%;">BAY WIDTH (W1)</td>
                            <td class="gswd-val-lg" style="width:31%;">${esc(fmtLfMm(lf.w1))} MM</td>
                        ` : (lf.moduleCount === 2 ? `
                            <td class="gswd-hdr" style="width:10%;">W1 (LEFT)</td>
                            <td class="gswd-yellow" style="width:12%;">${renderField('lfW1', lf.w1Override ? String(lf.w1Override) : '', '', 'font-size:12.5px;', fmtLfMm(lf.w1))}</td>
                            <td class="gswd-hdr" style="width:10%;">W2 (RIGHT)</td>
                            <td class="gswd-yellow" style="width:13%;">${renderField('lfW2', lf.w2Override ? String(lf.w2Override) : '', '', 'font-size:12.5px;', fmtLfMm(lf.w2))}</td>
                        ` : `
                            <td class="gswd-hdr" style="width:7%;">W1 (L)</td>
                            <td class="gswd-yellow" style="width:8%;">${renderField('lfW1', lf.w1Override ? String(lf.w1Override) : '', '', 'font-size:12px;', fmtLfMm(lf.w1))}</td>
                            <td class="gswd-hdr" style="width:7%;">W2 (C)</td>
                            <td class="gswd-yellow" style="width:8%;">${renderField('lfW2', lf.w2Override ? String(lf.w2Override) : '', '', 'font-size:12px;', fmtLfMm(lf.w2))}</td>
                            <td class="gswd-hdr" style="width:7%;">W3 (R)</td>
                            <td class="gswd-yellow" style="width:8%;">${renderField('lfW3', lf.w3Override ? String(lf.w3Override) : '', '', 'font-size:12px;', fmtLfMm(lf.w3))}</td>
                        `)}
                    </tr>
                </table>

                <!-- BOTTOM ROW: TOP-VIEW ENGINEERING PLAN DIAGRAM (Left) & REMARKS (Right) -->
                <div style="display:grid; grid-template-columns: 67% 31.5%; justify-content:space-between; align-items:stretch; margin-top:6px;">
                    <div>
                        <div class="gswd-sec-pill" style="margin-top:0;">PLAN VIEW &amp; STOPPER / MODULE LAYOUT</div>
                        <div style="border:1.5px solid #000; padding:4px; background:#fff;">
                            ${renderLouvreFlexPlanSvg(d)}
                        </div>
                    </div>
                    <div style="display:flex; flex-direction:column;">
                        <div class="gswd-sec-pill" style="margin-top:0;">REMARKS</div>
                        <div class="gswd-yellow" style="border:1.5px solid #000; flex:1; position:relative; min-height:175px; padding:4px 8px;">
                            <span style="position:absolute; top:4px; right:8px; font-size:10.5px; font-weight:900; color:#dc2626; pointer-events:none;">DANNY AREA</span>
                            ${canEdit
                                ? `<textarea class="gswd-remarks-area" style="min-height:160px; font-size:12px;" data-wd-field="remarks" placeholder="Enter LouvreFlex factory / site remarks...">${esc(d.remarks)}</textarea>`
                                : `<div class="gswd-remarks-area" style="min-height:160px; white-space:pre-wrap; text-align:left; font-size:12px;">${esc(d.remarks)}</div>`
                            }
                        </div>
                    </div>
                </div>

                ${(Array.isArray(d.revisions) && d.revisions.length > 0) ? `
                    <div style="margin-top:8px;">
                        <div class="gswd-sec-pill" style="background:#fef3c7 !important; color:#92400e;">REVISION HISTORY (MODIFIED AFTER ISSUE)</div>
                        <table class="gswd-tbl">
                            <tr>
                                <td class="gswd-hdr" style="width:8%; background:#fef3c7 !important;">REV</td>
                                <td class="gswd-hdr" style="width:18%; background:#fef3c7 !important;">DATE / TIME</td>
                                <td class="gswd-hdr" style="width:14%; background:#fef3c7 !important;">MODIFIED BY</td>
                                <td class="gswd-hdr" style="width:60%; background:#fef3c7 !important;">CHANGED DETAILS</td>
                            </tr>
                            ${d.revisions.map(rv => `
                                <tr>
                                    <td style="font-weight:900; color:#b45309;">REV ${esc(rv.rev_no)}</td>
                                    <td style="font-size:11px;">${esc(rv.revised_at || '-')}</td>
                                    <td style="font-weight:700;">${esc(rv.revised_by || '-')}</td>
                                    <td style="text-align:left; font-size:11.5px; padding-left:8px;">${esc((rv.changes || []).join(' · ') || '-')}</td>
                                </tr>
                            `).join('')}
                        </table>
                    </div>
                ` : ''}
            </div>
        `;
    }

    function renderLouvreFlexPage2Html(d) {
        const lf = d.louvreFlex;
        const left = lf.profileLeft || [];
        const right = lf.profileRight || [];
        const rowCount = Math.max(left.length, right.length);
        const qtyMult = Math.max(1, Number(d.qty) || 1);

        const renderCellGroup = (it, idxNum) => {
            if (!it) {
                return `<td></td><td></td><td></td><td></td><td></td>`;
            }
            const rawQty = it.qty;
            const isZero = rawQty === 0 || rawQty === '0' || rawQty === '';
            const dispQty = (typeof rawQty === 'number' && !isZero)
                ? (qtyMult > 1 ? `${rawQty * qtyMult} (${rawQty}×${qtyMult})` : String(rawQty))
                : String(rawQty ?? '');
            const dispLen = it.len !== '' && it.len !== null && it.len !== undefined
                ? (typeof it.len === 'number' ? fmtLfMm(it.len) : String(it.len))
                : '';
            const coatBadge = it.coating === 'YES'
                ? `<span style="display:inline-block; background:#dbeafe; color:#1e40af; border:1px solid #93c5fd; padding:1px 5px; border-radius:3px; font-weight:900; font-size:10px;">YES</span>`
                : (it.coating === 'NO'
                    ? `<span style="color:#64748b; font-weight:700; font-size:10.5px;">NO</span>`
                    : '');
            const mutedStyle = isZero ? 'color:#94a3b8; background:#f8fafc;' : '';
            const codeBadgeHtml = it.code
                ? `<div style="font-family:'Consolas',monospace; font-size:9px; font-weight:800; color:#1d4ed8;">${esc(it.code)}${(Array.isArray(it.pairedCodes) && it.pairedCodes.length) ? ` (+ ${it.pairedCodes.map(c => esc(c)).join(', ')})` : ''}</div>`
                : '';
            return `
                <td style="font-weight:700; font-size:10.5px; ${mutedStyle}">${idxNum}</td>
                <td style="text-align:left; padding-left:6px; font-weight:800; font-size:11px; ${mutedStyle}">${esc(it.name)}${codeBadgeHtml}${it.sub ? `<div style="font-size:9px; font-weight:600; color:#475569;">${esc(it.sub)}</div>` : ''}</td>
                <td style="font-weight:900; font-size:12px; ${mutedStyle}">${esc(dispLen)}</td>
                <td style="font-weight:900; font-size:12px; ${mutedStyle}">${esc(dispQty)}</td>
                <td style="${mutedStyle}">${coatBadge}</td>
            `;
        };

        let rowsHtml = '';
        for (let i = 0; i < rowCount; i++) {
            rowsHtml += `
                <tr style="height:28px;">
                    ${renderCellGroup(left[i], i + 1)}
                    ${renderCellGroup(right[i], rowCount + i + 1)}
                </tr>
            `;
        }

        return `
            <div class="gswd-sheet" data-gswd-page="2">
                <!-- Header Strip -->
                <table class="gswd-tbl" style="margin-bottom:8px;">
                    <tr style="height:28px;">
                        <td colspan="5" style="font-size:15px; font-weight:900; text-align:left; padding-left:8px; background:#e2e8f0;">
                            ${esc(d.titleBanner)} — PROFILES (CUTTING LIST)
                        </td>
                        <td class="gswd-hdr" style="width:10%;">JOB NO</td>
                        <td style="width:15%; font-weight:900; font-size:13px;">${esc(d.jobNo)}</td>
                        <td class="gswd-hdr" style="width:10%;">COLOUR</td>
                        <td class="gswd-yellow" style="width:20%; font-weight:900; font-size:12px;">${esc(d.pcColor)}</td>
                    </tr>
                    <tr style="height:24px;">
                        <td class="gswd-hdr" style="width:10%;">CUSTOMER</td>
                        <td colspan="2" style="font-weight:800;">${esc(d.customerName)}</td>
                        <td class="gswd-hdr" style="width:9%;">SIZE</td>
                        <td style="font-weight:900;">${lf.widthMm} × ${lf.projMm} × H${lf.frontHeightMm} MM</td>
                        <td class="gswd-hdr">BLADES</td>
                        <td style="font-weight:900;">${esc(String(lf.bladeCount))}${lf.moduleCount > 1 ? ` × ${lf.moduleCount} BAYS` : ''}</td>
                        <td class="gswd-hdr">QTY / PC</td>
                        <td style="font-weight:800;">${qtyMult} SET${qtyMult > 1 ? 'S' : ''} · COAT: ${esc(d.pcApplied)}</td>
                    </tr>
                </table>

                <div class="gswd-sec-pill" style="margin-top:0;">PROFILES CUTTING &amp; POWDER COATING LIST</div>
                <table class="gswd-tbl">
                    <tr style="height:26px;">
                        <td class="gswd-hdr" style="width:3.5%;">NO</td>
                        <td class="gswd-hdr" style="width:25%;">DESCRIPTION</td>
                        <td class="gswd-hdr" style="width:8.5%;">LENGTH</td>
                        <td class="gswd-hdr" style="width:6.5%;">QTY</td>
                        <td class="gswd-hdr" style="width:6.5%;">COAT</td>
                        <td class="gswd-hdr" style="width:3.5%;">NO</td>
                        <td class="gswd-hdr" style="width:25%;">DESCRIPTION</td>
                        <td class="gswd-hdr" style="width:8.5%;">LENGTH</td>
                        <td class="gswd-hdr" style="width:6.5%;">QTY</td>
                        <td class="gswd-hdr" style="width:6.5%;">COAT</td>
                    </tr>
                    ${rowsHtml}
                </table>

                <div style="display:flex; justify-content:space-between; flex-wrap:wrap; gap:8px; margin-top:8px; padding:6px 10px; border:1.2px solid #000; background:#f8fafc; font-size:11.5px; font-weight:800;">
                    <span>CONVEYOR RAFTER: ${esc(fmtLfMm(lf.conveyorRafterLen))}MM × ${lf.rafterCount * qtyMult}</span>
                    <span>FRONT POST: ${esc(fmtLfMm(lf.frontPostLen))}MM × ${lf.frontPostQty * qtyMult} (${esc(lf.postBaseType)})</span>
                    <span>STOPPER: F ${esc(String(lf.frontStopper))} / B ${esc(String(lf.backStopper))} MM</span>
                    <span>MOTOR: ${esc(lf.motorSize)} (${esc(d.opSide)})</span>
                </div>
            </div>
        `;
    }

    function renderLouvreFlexPage3Html(d) {
        const lf = d.louvreFlex;
        const left = lf.partLeft || [];
        const right = lf.partRight || [];
        const rowCount = Math.max(left.length, right.length);
        const qtyMult = Math.max(1, Number(d.qty) || 1);

        const renderPartGroup = (it, idxNum) => {
            if (!it) {
                return `<td></td><td></td><td></td><td></td><td></td>`;
            }
            const rawQty = it.qty;
            const isZero = rawQty === 0 || rawQty === '0' || rawQty === '';
            const dispQty = (typeof rawQty === 'number' && !isZero)
                ? (qtyMult > 1 ? `${rawQty * qtyMult} (${rawQty}×${qtyMult})` : String(rawQty))
                : String(rawQty ?? '');
            const dispLen = it.len !== '' && it.len !== null && it.len !== undefined
                ? (typeof it.len === 'number' ? fmtLfMm(it.len) : String(it.len))
                : '';
            let boxBadge = '';
            if (it.box === 'PART BOX') {
                boxBadge = `<span style="display:inline-block; background:#fef3c7; color:#92400e; border:1px solid #f59e0b; padding:1px 4px; border-radius:3px; font-weight:900; font-size:9.5px;">PART BOX</span>`;
            } else if (it.box === 'YES') {
                boxBadge = `<span style="display:inline-block; background:#dbeafe; color:#1e40af; border:1px solid #93c5fd; padding:1px 5px; border-radius:3px; font-weight:900; font-size:10px;">COAT</span>`;
            } else if (it.box === 'NO') {
                boxBadge = `<span style="color:#64748b; font-weight:700; font-size:10px;">NO</span>`;
            }
            const mutedStyle = isZero ? 'color:#94a3b8; background:#f8fafc;' : '';
            const codeBadgeHtml = it.code
                ? `<div style="font-family:'Consolas',monospace; font-size:9px; font-weight:800; color:#1d4ed8;">${esc(it.code)}${(Array.isArray(it.pairedCodes) && it.pairedCodes.length) ? ` (+ ${it.pairedCodes.map(c => esc(c)).join(', ')})` : ''}</div>`
                : '';
            return `
                <td style="font-weight:700; font-size:10.5px; ${mutedStyle}">${idxNum}</td>
                <td style="text-align:left; padding-left:6px; font-weight:800; font-size:11px; ${mutedStyle}">${esc(it.name)}${codeBadgeHtml}${it.sub ? `<div style="font-size:9px; font-weight:600; color:#475569;">${esc(it.sub)}</div>` : ''}</td>
                <td style="font-weight:900; font-size:11.5px; ${mutedStyle}">${esc(dispLen)}</td>
                <td style="font-weight:900; font-size:12px; ${mutedStyle}">${esc(dispQty)}</td>
                <td style="${mutedStyle}">${boxBadge}</td>
            `;
        };

        let rowsHtml = '';
        for (let i = 0; i < rowCount; i++) {
            rowsHtml += `
                <tr style="height:29px;">
                    ${renderPartGroup(left[i], i + 1)}
                    ${renderPartGroup(right[i], rowCount + i + 1)}
                </tr>
            `;
        }

        return `
            <div class="gswd-sheet" data-gswd-page="3">
                <!-- Header Strip -->
                <table class="gswd-tbl" style="margin-bottom:8px;">
                    <tr style="height:28px;">
                        <td colspan="5" style="font-size:15px; font-weight:900; text-align:left; padding-left:8px; background:#e2e8f0;">
                            ${esc(d.titleBanner)} — PARTS &amp; PART BOX BOM
                        </td>
                        <td class="gswd-hdr" style="width:10%;">JOB NO</td>
                        <td style="width:15%; font-weight:900; font-size:13px;">${esc(d.jobNo)}</td>
                        <td class="gswd-hdr" style="width:10%;">MOTOR</td>
                        <td class="gswd-yellow" style="width:20%; font-weight:900; font-size:12px;">${esc(d.motorBrand)} ${esc(lf.motorSize)}</td>
                    </tr>
                    <tr style="height:24px;">
                        <td class="gswd-hdr" style="width:10%;">CUSTOMER</td>
                        <td colspan="2" style="font-weight:800;">${esc(d.customerName)}</td>
                        <td class="gswd-hdr" style="width:10%;">DRIVER</td>
                        <td style="font-weight:900;">${esc(lf.lightBoxDriver)}</td>
                        <td class="gswd-hdr">LED / DIM</td>
                        <td style="font-weight:800;">${lf.hasGutterLed ? 'GUTTER LED' : 'NONE'} / ${esc(lf.dimmerVal)}</td>
                        <td class="gswd-hdr">POST BASE</td>
                        <td style="font-weight:800;">${esc(lf.postBaseType)} · QTY: ${qtyMult}</td>
                    </tr>
                </table>

                <div class="gswd-sec-pill" style="margin-top:0;">PARTS, MOTOR, LED &amp; PART BOX CHECKLIST</div>
                <table class="gswd-tbl">
                    <tr style="height:26px;">
                        <td class="gswd-hdr" style="width:3.5%;">NO</td>
                        <td class="gswd-hdr" style="width:24.5%;">DESCRIPTION</td>
                        <td class="gswd-hdr" style="width:9%;">LENGTH / SPEC</td>
                        <td class="gswd-hdr" style="width:5.5%;">QTY</td>
                        <td class="gswd-hdr" style="width:7.5%;">BOX / COAT</td>
                        <td class="gswd-hdr" style="width:3.5%;">NO</td>
                        <td class="gswd-hdr" style="width:24.5%;">DESCRIPTION</td>
                        <td class="gswd-hdr" style="width:9%;">LENGTH / SPEC</td>
                        <td class="gswd-hdr" style="width:5.5%;">QTY</td>
                        <td class="gswd-hdr" style="width:7.5%;">BOX / COAT</td>
                    </tr>
                    ${rowsHtml}
                </table>

                <div style="display:flex; justify-content:space-between; flex-wrap:wrap; gap:8px; margin-top:8px; padding:6px 10px; border:1.2px solid #000; background:#fffbeb; font-size:11.5px; font-weight:800;">
                    <span>EXTRA SENSOR: ${esc(d.lfExtraSensor || 'None')}</span>
                    <span>REMOTE CONTROLLER: ${esc(d.lfRemoteController || 'None')}</span>
                    <span>100×150 ANGLE BAR: ${esc(lf.angleBar100x150)}</span>
                    <span>PACKING CHECK: ☐ PART BOX COMPLETE</span>
                </div>
            </div>
        `;
    }

    function renderLouvreFlexPage4Html(d) {
        const lf = d.louvreFlex;
        const qtyMult = Math.max(1, Number(d.qty) || 1);
        const rawPcItems = (lf && Array.isArray(lf.pcItems)) ? lf.pcItems : [];
        const expanded = rawPcItems.map(it => {
            const numQty = Number(it.qty);
            const finalQty = (!isNaN(numQty) && numQty > 0) ? String(numQty * qtyMult) : String(it.qty || '');
            return { item: it.item, len: it.len || '', qty: finalQty };
        });
        const minRowsPerCol = Math.max(10, Math.ceil(expanded.length / 2));
        const leftRows = [];
        const rightRows = [];
        for (let i = 0; i < minRowsPerCol; i++) {
            const lItem = expanded[i];
            leftRows.push({ no: i + 1, item: lItem ? lItem.item : '', len: lItem ? lItem.len : '', qty: lItem ? lItem.qty : '' });
            const rItem = expanded[minRowsPerCol + i];
            rightRows.push({ no: minRowsPerCol + i + 1, item: rItem ? rItem.item : '', len: rItem ? rItem.len : '', qty: rItem ? rItem.qty : '' });
        }

        return `
            <div class="gswd-sheet" data-gswd-page="4">
                <!-- GS World Header -->
                <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:10px;">
                    <div style="display:flex; align-items:center; gap:8px;">
                        <div style="width:32px; height:32px; border-radius:6px; background:#1d4ed8; color:#fff; font-weight:900; display:flex; align-items:center; justify-content:center;">GS</div>
                        <strong style="font-size:17px; letter-spacing:0.3px;">GS world</strong>
                    </div>
                    <div style="font-size:19px; font-weight:900; text-align:center; flex:1;">
                        ${esc(d.pcOrderTitle)} &nbsp; Powder Coating Order
                    </div>
                    <div style="width:110px;"></div>
                </div>

                <table class="gswd-tbl" style="margin-bottom:10px;">
                    <tr style="height:26px;">
                        <td style="width:10%; font-weight:800;">DATE</td>
                        <td style="width:38%; font-weight:800;">${esc(d.dateStr)}</td>
                        <td style="width:12%; font-weight:800;">JOB NUMBER</td>
                        <td style="width:40%; font-weight:900; font-size:13.5px;">${esc(d.jobNo)}</td>
                    </tr>
                    <tr style="height:26px;">
                        <td style="font-weight:800;">TO</td>
                        <td style="font-weight:800;">${esc(d.pcLocation)}</td>
                        <td style="font-weight:800;">COLOUR</td>
                        <td style="font-weight:900; font-size:13.5px;">${esc(d.pcColor)}</td>
                    </tr>
                </table>

                ${expanded.length === 0 ? `
                    <div style="border:1.5px solid #000; padding:26px; text-align:center; background:#f8fafc; font-weight:900; font-size:14px; color:#475569; margin-bottom:10px;">
                        NO POWDER COATING ITEMS (POWDER COAT = ${esc(d.pcApplied)})
                    </div>
                ` : `
                    <table class="gswd-tbl">
                        <tr style="height:26px; background:#ecebe4;">
                            <th style="width:4%;">NO</th>
                            <th style="width:24%;">ITEM</th>
                            <th style="width:9%;">LENGTH</th>
                            <th style="width:5.5%;">QTY</th>
                            <th style="width:7.5%;">REMARK</th>
                            <th style="width:4%;">NO</th>
                            <th style="width:24%;">ITEM</th>
                            <th style="width:9%;">LENGTH</th>
                            <th style="width:5.5%;">QTY</th>
                            <th style="width:7.5%;">REMARK</th>
                        </tr>
                        ${leftRows.map((lr, idx) => {
                            const rr = rightRows[idx];
                            return `
                                <tr style="height:25px; font-style:italic; font-weight:800; font-size:11px;">
                                    <td>${lr.no}</td>
                                    <td style="text-align:left; padding-left:5px;">${esc(lr.item)}</td>
                                    <td>${esc(lr.len)}</td>
                                    <td>${esc(lr.qty)}</td>
                                    <td></td>
                                    <td>${rr.no}</td>
                                    <td style="text-align:left; padding-left:5px;">${esc(rr.item)}</td>
                                    <td>${esc(rr.len)}</td>
                                    <td>${esc(rr.qty)}</td>
                                    <td></td>
                                </tr>
                            `;
                        }).join('')}
                    </table>
                `}

                <div style="display:flex; flex-direction:column; align-items:flex-end; gap:8px; margin-top:12px; font-weight:800; font-style:italic; font-size:12px;">
                    <div>SIGNATURE <span style="display:inline-block; width:200px; border-bottom:1.2px solid #000; margin-left:8px;"></span></div>
                    <div>PICK UP <span style="display:inline-block; width:200px; border-bottom:1.2px solid #000; margin-left:8px;"></span></div>
                </div>

                <div style="text-align:center; margin-top:10px; padding-top:6px;">
                    <div style="font-size:14.5px; font-weight:900;">GS World Pty Ltd</div>
                    <div style="font-size:11px; color:#334155;">40 Harley Crescent Condell Park NSW 2200, Phone : 9791-1533 Fax : 9791-9433 Email : admin@gsworld.com.au</div>
                </div>
            </div>
        `;
    }

    // =========================================================================
    // GRAND LOUVRE DEDICATED 4-PAGE WORK DIRECTION PACK
    // (Single Module — Actuator Louvre System)
    // =========================================================================
    function renderGrandLouvrePlanSvg(d) {
        const gl = d.grandLouvre;
        if (!gl) return '';
        const W = 560;
        const H = 245;
        const padL = 74;
        const padR = 34;
        const padT = 40;
        const padB = 36;
        const boxW = W - padL - padR;
        const boxH = H - padT - padB;

        const hasMidPosts = gl.middlePlateQty > 0 || gl.frontPostQty >= 6;
        const motorOnLeft = String(d.opSide || '').toUpperCase().startsWith('L');
        const motorX = motorOnLeft ? (padL + 10) : (padL + boxW - 76);

        // Draw evenly spaced tilting blades (193mm pitch)
        const visualBlades = Math.min(14, Math.max(5, Number(gl.bladeCount) ? Math.round(Number(gl.bladeCount) / 2) : 8));
        let bladesSvg = '';
        for (let i = 1; i <= visualBlades; i++) {
            const ly = padT + Math.round((boxH * i) / (visualBlades + 1));
            bladesSvg += `<line x1="${padL + 8}" y1="${ly}" x2="${padL + boxW - 8}" y2="${ly}" stroke="#64748b" stroke-width="1.2"/>`;
        }

        // Corner posts (4) + optional middle posts (2 when proj > 5500mm)
        const postCoords = [
            [padL, padT],
            [padL + boxW, padT],
            [padL, padT + boxH],
            [padL + boxW, padT + boxH]
        ];
        if (hasMidPosts) {
            postCoords.push([padL, padT + Math.round(boxH / 2)]);
            postCoords.push([padL + boxW, padT + Math.round(boxH / 2)]);
        }
        const postsSvg = postCoords.map(([px, py]) =>
            `<rect x="${px - 6}" y="${py - 6}" width="12" height="12" fill="#0f172a" stroke="#fff" stroke-width="1"/>`
        ).join('');

        const ledBorderSvg = gl.hasGutterLed
            ? `<rect x="${padL + 4}" y="${padT + 4}" width="${boxW - 8}" height="${boxH - 8}" fill="none" stroke="#f59e0b" stroke-width="2.4" stroke-dasharray="6,3"/>`
            : '';

        return `
            <svg viewBox="0 0 ${W} ${H}" style="width:100%; height:auto; max-height:225px; display:block; background:#fff;">
                <!-- Outer Width Dimension -->
                <line x1="${padL}" y1="18" x2="${padL + boxW}" y2="18" stroke="#000" stroke-width="1.2"/>
                <line x1="${padL}" y1="11" x2="${padL}" y2="25" stroke="#000" stroke-width="1.2"/>
                <line x1="${padL + boxW}" y1="11" x2="${padL + boxW}" y2="25" stroke="#000" stroke-width="1.2"/>
                <rect x="${padL + boxW / 2 - 78}" y="8" width="156" height="18" fill="#fff"/>
                <text x="${padL + boxW / 2}" y="21" text-anchor="middle" font-size="11.5" font-weight="900" fill="#000">TOTAL WIDTH: ${gl.widthMm} MM</text>

                <!-- Outer Projection Dimension -->
                <line x1="22" y1="${padT}" x2="22" y2="${padT + boxH}" stroke="#000" stroke-width="1.2"/>
                <line x1="16" y1="${padT}" x2="30" y2="${padT}" stroke="#000" stroke-width="1.2"/>
                <line x1="16" y1="${padT + boxH}" x2="30" y2="${padT + boxH}" stroke="#000" stroke-width="1.2"/>
                <text x="14" y="${padT + boxH / 2}" text-anchor="middle" font-size="11" font-weight="900" fill="#000" transform="rotate(-90 14 ${padT + boxH / 2})">PROJECTION: ${gl.projMm} MM</text>

                <!-- Main Frame Outer Gutter & Blade Holding Box -->
                <rect x="${padL}" y="${padT}" width="${boxW}" height="${boxH}" fill="#f8fafc" stroke="#000" stroke-width="2.2"/>

                <!-- Back Bracket Gap Band (Top) -->
                <rect x="${padL + 3}" y="${padT + 2}" width="${boxW - 6}" height="20" fill="#e0f2fe" stroke="#0284c7" stroke-width="0.8"/>
                <text x="${padL + boxW / 2}" y="${padT + 15}" text-anchor="middle" font-size="9.5" font-weight="900" fill="#0369a1">
                    BACK BRACKET GAP: ${gl.isValidProj ? gl.backBracketGap + ' MM' : 'CHECK PROJ'} (Last Bracket: ${gl.isValidProj ? gl.lastBladeBracketPos + 'mm' : '-'})
                </text>

                <!-- Front Bracket Gap Band (Bottom) -->
                <rect x="${padL + 3}" y="${padT + boxH - 22}" width="${boxW - 6}" height="20" fill="#fef3c7" stroke="#d97706" stroke-width="0.8"/>
                <text x="${padL + boxW / 2}" y="${padT + boxH - 9}" text-anchor="middle" font-size="9.5" font-weight="900" fill="#92400e">
                    FRONT BRACKET GAP: ${gl.isValidProj ? gl.frontBracketGap + ' MM' : 'CHECK PROJ'}
                </text>

                <!-- Blade lines -->
                ${bladesSvg}

                <!-- Center Blade Callout Pill -->
                <rect x="${padL + boxW / 2 - 118}" y="${padT + boxH / 2 - 17}" width="236" height="34" rx="4" fill="#ffffff" fill-opacity="0.94" stroke="#0f172a" stroke-width="1"/>
                <text x="${padL + boxW / 2}" y="${padT + boxH / 2 - 3}" text-anchor="middle" font-size="10.5" font-weight="900" fill="#0f172a">
                    BLADE PANEL: ${gl.bladePanelLen} MM × ${esc(String(gl.bladeCount))} PCS
                </text>
                <text x="${padL + boxW / 2}" y="${padT + boxH / 2 + 11}" text-anchor="middle" font-size="9.5" font-weight="800" fill="#1d4ed8">
                    PITCH: 193 MM · ANGLE BAR: ${esc(String(gl.angleBarLenDisp))} MM (${esc(String(gl.angleBarQtyDisp))})
                </text>

                <!-- Gutter LED border (if active) -->
                ${ledBorderSvg}

                <!-- Actuator Motor Badge -->
                <rect x="${motorX}" y="${padT + 26}" width="66" height="22" rx="3" fill="#fef08a" stroke="#000" stroke-width="1"/>
                <text x="${motorX + 33}" y="${padT + 40}" text-anchor="middle" font-size="9" font-weight="900" fill="#000">${esc(gl.motorBrand)} ${esc(String(gl.motorSize))}N</text>

                <!-- Posts -->
                ${postsSvg}

                <!-- Bottom Info Captions -->
                <text x="${padL + 6}" y="${padT + boxH + 15}" font-size="9.5" font-weight="800" fill="#0f172a">
                    POSTS (130×130): ${gl.frontPostQty}EA × ${gl.frontPostLen}MM (${esc(gl.postBaseType)}) · CORNER PLATES: ${gl.cornerPlateQty} · MID PLATES: ${gl.middlePlateQty}
                </text>
                <text x="${padL + 6}" y="${padT + boxH + 29}" font-size="9" font-weight="700" fill="#475569">
                    OPERATION SIDE: ${esc(d.opSide)} · MOTOR DRIVER: 150W${gl.hasGutterLed ? ` · GUTTER LED: ${gl.totalLedWatt}W (${gl.ledDriverSpec})` : ''}
                </text>
            </svg>
        `;
    }

    function renderGrandLouvrePage1Html(d, canEdit = false) {
        const gl = d.grandLouvre;
        const barcodeSvg = renderCode39BarcodeSvg(d.jobNo, 32);
        const renderField = (field, val, extraCls = '', extraStyle = '', placeholder = '') => {
            if (!canEdit) {
                return `<span class="gswd-readonly-txt ${extraCls}" style="${extraStyle}">${esc(val)}</span>`;
            }
            return `<input type="text" class="gswd-edit-inp ${extraCls}" style="${extraStyle}" data-wd-field="${field}" ${placeholder ? `placeholder="${esc(placeholder)}"` : ''} value="${esc(val)}">`;
        };
        const renderSelect = (field, curVal, options, extraStyle = '') => {
            if (!canEdit) {
                return `<span class="gswd-readonly-txt" style="${extraStyle}">${esc(curVal)}</span>`;
            }
            return `<select class="gswd-edit-inp" style="cursor:pointer; ${extraStyle}" data-wd-field="${field}">
                ${options.map(opt => `<option value="${esc(opt)}" ${String(curVal).toUpperCase() === String(opt).toUpperCase() ? 'selected' : ''}>${esc(opt)}</option>`).join('')}
            </select>`;
        };
        const projWarn = !gl.isValidProj;

        return `
            <div class="gswd-sheet" data-gswd-page="1">
                <!-- Title & Customer / Job Barcode Header -->
                <table class="gswd-tbl">
                    <tr>
                        <td colspan="10" style="padding:6px 8px; font-size:20px; font-weight:900; letter-spacing:0.5px; text-decoration:underline;">
                            GRAND LOUVRE SINGLE MODULE — WORK DIRECTION
                        </td>
                        <td colspan="2" style="background:#e2e8f0; font-size:11px; font-weight:800; color:#334155;">
                            SINGLE ONLY
                        </td>
                    </tr>
                    <tr>
                        <td colspan="2" class="gswd-hdr" style="height:36px;">CUSTOMER</td>
                        <td colspan="4" style="font-size:16px; font-weight:900;">${esc(d.customerName)}</td>
                        <td colspan="2" class="gswd-hdr">WORK DIRECTION</td>
                        <td colspan="2" style="font-size:15.5px; font-weight:900; letter-spacing:0.4px;">
                            ${esc(d.jobNo)}${d.revisionCount > 0 ? ` <span style="display:inline-block; background:#fef3c7; color:#b45309; border:1px solid #f59e0b; font-size:10.5px; font-weight:900; padding:1px 5px; border-radius:4px; vertical-align:middle;">REV ${d.revisionCount}</span>` : ''}
                        </td>
                        <td colspan="2" style="padding:3px 6px;">${barcodeSvg}</td>
                    </tr>
                    <tr>
                        <td colspan="2" class="gswd-hdr" style="height:24px;">ORDER NUMBER</td>
                        <td colspan="3" style="font-weight:800; font-size:12.5px;">${esc(d.orderRef)}</td>
                        <td class="gswd-hdr">QTY</td>
                        <td style="font-weight:900; font-size:13px;">${d.qty} SET${d.qty > 1 ? 'S' : ''}</td>
                        <td class="gswd-hdr">DATE</td>
                        <td colspan="2" class="gswd-yellow" style="font-size:12.5px;">${esc(d.dateStr)}</td>
                        <td class="gswd-hdr">DUE DATE</td>
                        <td style="font-weight:800; font-size:12px;">${esc(d.dueDateStr)}</td>
                    </tr>
                </table>

                <!-- SECTION 1: STRUCTURE & POST SPEC -->
                <div class="gswd-sec-pill">STRUCTURE &amp; POST SPECIFICATION</div>
                <table class="gswd-tbl">
                    <tr>
                        <td class="gswd-hdr" style="width:11%;">WIDTH</td>
                        <td class="gswd-hdr" style="width:12%;">PROJECTION</td>
                        <td class="gswd-hdr" style="width:12%;">FRONT HEIGHT</td>
                        <td class="gswd-hdr" style="width:11%;">POST LEN<br>REDUCE</td>
                        <td class="gswd-hdr" style="width:11%;">POST QTY<br>REDUCE</td>
                        <td class="gswd-hdr" style="width:13%;">POST BASE TYPE</td>
                        <td class="gswd-hdr" style="width:10%;">POST FINAL<br>(130×130)</td>
                        <td class="gswd-hdr" style="width:12%;">GUTTER<br>LIGHTING</td>
                        <td class="gswd-hdr" style="width:8%;">DIMMER</td>
                    </tr>
                    <tr style="height:30px;">
                        <td class="gswd-green">${gl.widthMm}MM</td>
                        <td class="${projWarn ? '' : 'gswd-green'}" style="${projWarn ? 'background:#fee2e2 !important; color:#b91c1c; font-weight:900;' : ''}">${gl.projMm}MM</td>
                        <td class="gswd-yellow">${renderField('glFrontHeight', String(gl.frontHeightMm), '', 'font-size:13px;')}</td>
                        <td class="gswd-yellow">${renderField('glPostLenReduce', String(gl.postLenReduce), '', 'font-size:12.5px;')}</td>
                        <td class="gswd-yellow">${renderField('glPostQtyReduce', String(gl.postQtyReduce), '', 'font-size:12.5px;')}</td>
                        <td class="gswd-yellow">${renderSelect('glPostBaseType', gl.postBaseType, ['BASE PLATE', 'POST BASE'])}</td>
                        <td class="gswd-val-lg">${gl.frontPostQty} EA<div style="font-size:9.5px; font-weight:700; color:#475569;">${gl.frontPostLen}MM</div></td>
                        <td class="gswd-yellow">${renderSelect('glGutterLighting', gl.gutterLighting, ['NO', 'GUTTER LED'])}</td>
                        <td class="gswd-yellow">${renderSelect('glDimmer', gl.dimmerVal, ['NO', 'YES'])}</td>
                    </tr>
                </table>

                <!-- SECTION 2: MOTOR, BLADES & BRACKET GAPS -->
                <table class="gswd-tbl" style="margin-top:-1.2px;">
                    <tr>
                        <td class="gswd-hdr" style="width:10%;">MOTOR</td>
                        <td class="gswd-hdr" style="width:11%;">MOTOR BRAND</td>
                        <td class="gswd-hdr" style="width:9%;">OPERATION<br>SIDE</td>
                        <td class="gswd-hdr" style="width:12%;">MOTOR SIZE<br>(ACTUATOR N)</td>
                        <td class="gswd-hdr" style="width:12%;">NR. OF LOUVRE<br>BLADE PANELS</td>
                        <td class="gswd-hdr" style="width:12%;">FRONT<br>BRACKET GAP</td>
                        <td class="gswd-hdr" style="width:12%;">BACK<br>BRACKET GAP</td>
                        <td class="gswd-hdr" style="width:11%;">BLADE PANEL<br>LENGTH</td>
                        <td class="gswd-hdr" style="width:11%;">TOTAL LED<br>WATT</td>
                    </tr>
                    <tr style="height:34px;">
                        <td class="gswd-yellow">${renderSelect('glMotorType', gl.motorType, ['OTHER', 'LINAK'])}</td>
                        <td class="gswd-yellow">${renderField('glMotorBrand', gl.motorBrand)}</td>
                        <td class="gswd-green">${esc(d.opSide)}</td>
                        <td style="${projWarn ? 'background:#fee2e2 !important; color:#b91c1c;' : 'background:#fef08a !important;'} font-weight:900;">
                            ${renderField('motorSize', String(gl.motorSize), '', 'font-size:13.5px;')}
                            ${gl.effectiveForceKg ? `<div style="font-size:9.5px; font-weight:700; color:#475569;">${gl.effectiveForceKg}kgf (${gl.bladeWeightKg}kg)</div>` : ''}
                        </td>
                        <td style="${projWarn ? 'background:#fee2e2 !important; color:#b91c1c;' : 'background:#eff6ff !important; color:#1e3a8a;'} font-weight:900; font-size:14px;">
                            ${esc(String(gl.bladeCount))}
                            ${gl.bladeInfo ? `<div style="font-size:9.5px; font-weight:700; color:#475569;">${gl.bladeInfo.min}~${gl.bladeInfo.max}</div>` : ''}
                        </td>
                        <td class="gswd-val-lg" style="background:#fef9c3 !important; font-size:15px;">
                            ${gl.isValidProj ? `${gl.frontBracketGap} MM` : 'CHECK'}
                        </td>
                        <td class="gswd-val-lg" style="background:#e0f2fe !important; font-size:15px;">
                            ${gl.isValidProj ? `${gl.backBracketGap} MM` : 'CHECK'}
                        </td>
                        <td class="gswd-val-lg">${gl.bladePanelLen} MM</td>
                        <td class="gswd-val-lg" style="font-size:12px;">
                            ${gl.hasGutterLed ? `${gl.totalLedWatt} W` : 'No light'}
                            ${gl.hasGutterLed ? `<div style="font-size:9.5px; font-weight:700; color:#475569;">${esc(gl.ledDriverSpec)}</div>` : ''}
                        </td>
                    </tr>
                </table>

                <!-- SECTION 3: POWDER COAT, DISPATCH & SENSORS -->
                <table class="gswd-tbl" style="margin-top:-1.2px;">
                    <tr>
                        <td class="gswd-hdr" style="width:10%;">POWDER COAT</td>
                        <td class="gswd-hdr" style="width:24%;">POWDER COAT COLOR</td>
                        <td class="gswd-hdr" style="width:14%;">LOCATION</td>
                        <td class="gswd-hdr" style="width:12%;">DISPATCH TYPE</td>
                        <td class="gswd-hdr" style="width:20%;">DISPATCH / PACKING NOTE</td>
                        <td class="gswd-hdr" style="width:10%;">EXTRA SENSOR</td>
                        <td class="gswd-hdr" style="width:10%;">REMOTE<br>CONTROLLER</td>
                    </tr>
                    <tr style="height:28px;">
                        <td class="gswd-yellow">${renderSelect('pcApplied', d.pcApplied, ['YES', 'NO'])}</td>
                        <td class="gswd-yellow" style="font-size:13px;">${renderField('pcColor', d.pcColor)}</td>
                        <td class="gswd-yellow">${renderField('pcLocation', d.pcLocation)}</td>
                        <td class="gswd-yellow">${renderSelect('dispatchType', d.dispatchType, ['Pick-up', 'Delivery'])}</td>
                        <td class="gswd-yellow">${renderField('dispatchNote', d.dispatchNote, '', 'color:#dc2626; font-size:11.5px;', 'Packing note...')}</td>
                        <td class="gswd-yellow">${renderField('lfExtraSensor', d.lfExtraSensor, '', 'font-size:11px;', 'None')}</td>
                        <td class="gswd-yellow">${renderField('lfRemoteController', d.lfRemoteController, '', 'font-size:11px;', 'None')}</td>
                    </tr>
                </table>

                <!-- BOTTOM ROW: TOP-VIEW ENGINEERING PLAN DIAGRAM (Left) & REMARKS (Right) -->
                <div style="display:grid; grid-template-columns: 67% 31.5%; justify-content:space-between; align-items:stretch; margin-top:8px;">
                    <div>
                        <div class="gswd-sec-pill" style="margin-top:0;">PLAN VIEW &amp; BRACKET GAP LAYOUT</div>
                        <div style="border:1.5px solid #000; padding:4px; background:#fff;">
                            ${renderGrandLouvrePlanSvg(d)}
                        </div>
                    </div>
                    <div style="display:flex; flex-direction:column;">
                        <div class="gswd-sec-pill" style="margin-top:0;">REMARKS</div>
                        <div class="gswd-yellow" style="border:1.5px solid #000; flex:1; position:relative; min-height:175px; padding:4px 8px;">
                            <span style="position:absolute; top:4px; right:8px; font-size:10.5px; font-weight:900; color:#dc2626; pointer-events:none;">DANNY AREA</span>
                            ${canEdit
                                ? `<textarea class="gswd-remarks-area" style="min-height:160px; font-size:12px;" data-wd-field="remarks" placeholder="Enter Grand Louvre factory / site remarks...">${esc(d.remarks)}</textarea>`
                                : `<div class="gswd-remarks-area" style="min-height:160px; white-space:pre-wrap; text-align:left; font-size:12px;">${esc(d.remarks)}</div>`
                            }
                        </div>
                    </div>
                </div>

                ${(Array.isArray(d.revisions) && d.revisions.length > 0) ? `
                    <div style="margin-top:8px;">
                        <div class="gswd-sec-pill" style="background:#fef3c7 !important; color:#92400e;">REVISION HISTORY (MODIFIED AFTER ISSUE)</div>
                        <table class="gswd-tbl">
                            <tr>
                                <td class="gswd-hdr" style="width:8%; background:#fef3c7 !important;">REV</td>
                                <td class="gswd-hdr" style="width:18%; background:#fef3c7 !important;">DATE / TIME</td>
                                <td class="gswd-hdr" style="width:14%; background:#fef3c7 !important;">MODIFIED BY</td>
                                <td class="gswd-hdr" style="width:60%; background:#fef3c7 !important;">CHANGED DETAILS</td>
                            </tr>
                            ${d.revisions.map(rv => `
                                <tr>
                                    <td style="font-weight:900; color:#b45309;">REV ${esc(rv.rev_no)}</td>
                                    <td style="font-size:11px;">${esc(rv.revised_at || '-')}</td>
                                    <td style="font-weight:700;">${esc(rv.revised_by || '-')}</td>
                                    <td style="text-align:left; font-size:11.5px; padding-left:8px;">${esc((rv.changes || []).join(' · ') || '-')}</td>
                                </tr>
                            `).join('')}
                        </table>
                    </div>
                ` : ''}
            </div>
        `;
    }

    function renderGrandLouvrePage2Html(d) {
        const gl = d.grandLouvre;
        const left = gl.profileLeft || [];
        const right = gl.profileRight || [];
        const rowCount = Math.max(left.length, right.length);
        const qtyMult = Math.max(1, Number(d.qty) || 1);

        const renderCellGroup = (it, idxNum) => {
            if (!it) return `<td></td><td></td><td></td><td></td><td></td>`;
            const rawQty = it.qty;
            const isZero = rawQty === 0 || rawQty === '0' || rawQty === '';
            const dispQty = (typeof rawQty === 'number' && !isZero)
                ? (qtyMult > 1 ? `${rawQty * qtyMult} (${rawQty}×${qtyMult})` : String(rawQty))
                : (qtyMult > 1 && rawQty === '1+1' ? `1+1 (×${qtyMult})` : String(rawQty ?? ''));
            const dispLen = it.len !== '' && it.len !== null && it.len !== undefined
                ? (typeof it.len === 'number' ? fmtLfMm(it.len) : String(it.len))
                : '';
            const coatBadge = it.coating === 'YES'
                ? `<span style="display:inline-block; background:#dbeafe; color:#1e40af; border:1px solid #93c5fd; padding:1px 5px; border-radius:3px; font-weight:900; font-size:10px;">YES</span>`
                : (it.coating === 'NO'
                    ? `<span style="color:#64748b; font-weight:700; font-size:10.5px;">NO</span>`
                    : '');
            const mutedStyle = isZero ? 'color:#94a3b8; background:#f8fafc;' : '';
            const codeBadgeHtml = it.code
                ? `<div style="font-family:'Consolas',monospace; font-size:9px; font-weight:800; color:#1d4ed8;">${esc(it.code)}${(Array.isArray(it.pairedCodes) && it.pairedCodes.length) ? ` (+ ${it.pairedCodes.map(c => esc(c)).join(', ')})` : ''}</div>`
                : '';
            return `
                <td style="font-weight:700; font-size:10.5px; ${mutedStyle}">${idxNum}</td>
                <td style="text-align:left; padding-left:6px; font-weight:800; font-size:11px; ${mutedStyle}">${esc(it.name)}${codeBadgeHtml}${it.sub ? `<div style="font-size:9px; font-weight:600; color:#475569;">${esc(it.sub)}</div>` : ''}</td>
                <td style="font-weight:900; font-size:12px; ${mutedStyle}">${esc(dispLen)}</td>
                <td style="font-weight:900; font-size:12px; ${mutedStyle}">${esc(dispQty)}</td>
                <td style="${mutedStyle}">${coatBadge}</td>
            `;
        };

        let rowsHtml = '';
        for (let i = 0; i < rowCount; i++) {
            rowsHtml += `
                <tr style="height:34px;">
                    ${renderCellGroup(left[i], i + 1)}
                    ${renderCellGroup(right[i], rowCount + i + 1)}
                </tr>
            `;
        }

        return `
            <div class="gswd-sheet" data-gswd-page="2">
                <table class="gswd-tbl" style="margin-bottom:8px;">
                    <tr style="height:28px;">
                        <td colspan="5" style="font-size:15px; font-weight:900; text-align:left; padding-left:8px; background:#e2e8f0;">
                            GRAND LOUVRE SINGLE MODULE — PROFILES (CUTTING LIST)
                        </td>
                        <td class="gswd-hdr" style="width:10%;">JOB NO</td>
                        <td style="width:15%; font-weight:900; font-size:13px;">${esc(d.jobNo)}</td>
                        <td class="gswd-hdr" style="width:10%;">COLOUR</td>
                        <td class="gswd-yellow" style="width:20%; font-weight:900; font-size:12px;">${esc(d.pcColor)}</td>
                    </tr>
                    <tr style="height:24px;">
                        <td class="gswd-hdr" style="width:10%;">CUSTOMER</td>
                        <td colspan="2" style="font-weight:800;">${esc(d.customerName)}</td>
                        <td class="gswd-hdr" style="width:9%;">SIZE</td>
                        <td style="font-weight:900;">${gl.widthMm} × ${gl.projMm} × H${gl.frontHeightMm} MM</td>
                        <td class="gswd-hdr">BLADES</td>
                        <td style="font-weight:900;">${esc(String(gl.bladeCount))} PCS</td>
                        <td class="gswd-hdr">QTY / PC</td>
                        <td style="font-weight:800;">${qtyMult} SET${qtyMult > 1 ? 'S' : ''} · COAT: ${esc(d.pcApplied)}</td>
                    </tr>
                </table>

                <div class="gswd-sec-pill" style="margin-top:0;">PROFILES CUTTING &amp; POWDER COATING LIST</div>
                <table class="gswd-tbl">
                    <tr style="height:26px;">
                        <td class="gswd-hdr" style="width:3.5%;">NO</td>
                        <td class="gswd-hdr" style="width:25%;">DESCRIPTION</td>
                        <td class="gswd-hdr" style="width:8.5%;">LENGTH</td>
                        <td class="gswd-hdr" style="width:6.5%;">QTY</td>
                        <td class="gswd-hdr" style="width:6.5%;">COAT</td>
                        <td class="gswd-hdr" style="width:3.5%;">NO</td>
                        <td class="gswd-hdr" style="width:25%;">DESCRIPTION</td>
                        <td class="gswd-hdr" style="width:8.5%;">LENGTH</td>
                        <td class="gswd-hdr" style="width:6.5%;">QTY</td>
                        <td class="gswd-hdr" style="width:6.5%;">COAT</td>
                    </tr>
                    ${rowsHtml}
                </table>

                <div style="display:flex; justify-content:space-between; flex-wrap:wrap; gap:8px; margin-top:10px; padding:7px 10px; border:1.2px solid #000; background:#f8fafc; font-size:11.5px; font-weight:800;">
                    <span>BLADE PANEL: ${gl.bladePanelLen}MM × ${gl.isValidProj ? gl.bladeCount * qtyMult : 'CHECK'}</span>
                    <span>FRONT POST (130×130): ${gl.frontPostLen}MM × ${gl.frontPostQty * qtyMult} (${esc(gl.postBaseType)})</span>
                    <span>BRACKET GAP: FRONT ${gl.isValidProj ? gl.frontBracketGap : '-'}MM / BACK ${gl.isValidProj ? gl.backBracketGap : '-'}MM</span>
                    <span>ANGLE BAR: ${esc(String(gl.angleBarLenDisp))}MM${gl.isSplitAngleBar ? ' (SPLIT ≥31 BLADES)' : ''}</span>
                </div>
            </div>
        `;
    }

    function renderGrandLouvrePage3Html(d) {
        const gl = d.grandLouvre;
        const left = gl.partLeft || [];
        const right = gl.partRight || [];
        const rowCount = Math.max(left.length, right.length);
        const qtyMult = Math.max(1, Number(d.qty) || 1);

        const renderPartGroup = (it, idxNum) => {
            if (!it) return `<td></td><td></td><td></td><td></td><td></td>`;
            const rawQty = it.qty;
            const isZero = rawQty === 0 || rawQty === '0' || rawQty === '';
            const dispQty = (typeof rawQty === 'number' && !isZero)
                ? (qtyMult > 1 ? `${rawQty * qtyMult} (${rawQty}×${qtyMult})` : String(rawQty))
                : String(rawQty ?? '');
            const dispLen = it.len !== '' && it.len !== null && it.len !== undefined
                ? (typeof it.len === 'number' ? fmtLfMm(it.len) : String(it.len))
                : '';
            let boxBadge = '';
            if (it.box === 'PART BOX') {
                boxBadge = `<span style="display:inline-block; background:#fef3c7; color:#92400e; border:1px solid #f59e0b; padding:1px 4px; border-radius:3px; font-weight:900; font-size:9.5px;">PART BOX</span>`;
            } else if (it.box === 'YES') {
                boxBadge = `<span style="display:inline-block; background:#dbeafe; color:#1e40af; border:1px solid #93c5fd; padding:1px 5px; border-radius:3px; font-weight:900; font-size:10px;">COAT</span>`;
            } else if (it.box === 'NO') {
                boxBadge = `<span style="color:#64748b; font-weight:700; font-size:10px;">NO</span>`;
            }
            const mutedStyle = isZero ? 'color:#94a3b8; background:#f8fafc;' : '';
            const codeBadgeHtml = it.code
                ? `<div style="font-family:'Consolas',monospace; font-size:9px; font-weight:800; color:#1d4ed8;">${esc(it.code)}${(Array.isArray(it.pairedCodes) && it.pairedCodes.length) ? ` (+ ${it.pairedCodes.map(c => esc(c)).join(', ')})` : ''}</div>`
                : '';
            return `
                <td style="font-weight:700; font-size:10.5px; ${mutedStyle}">${idxNum}</td>
                <td style="text-align:left; padding-left:6px; font-weight:800; font-size:11px; ${mutedStyle}">${esc(it.name)}${codeBadgeHtml}${it.sub ? `<div style="font-size:9px; font-weight:600; color:#475569;">${esc(it.sub)}</div>` : ''}</td>
                <td style="font-weight:900; font-size:11.5px; ${mutedStyle}">${esc(dispLen)}</td>
                <td style="font-weight:900; font-size:12px; ${mutedStyle}">${esc(dispQty)}</td>
                <td style="${mutedStyle}">${boxBadge}</td>
            `;
        };

        let rowsHtml = '';
        for (let i = 0; i < rowCount; i++) {
            rowsHtml += `
                <tr style="height:34px;">
                    ${renderPartGroup(left[i], i + 1)}
                    ${renderPartGroup(right[i], rowCount + i + 1)}
                </tr>
            `;
        }

        return `
            <div class="gswd-sheet" data-gswd-page="3">
                <table class="gswd-tbl" style="margin-bottom:8px;">
                    <tr style="height:28px;">
                        <td colspan="5" style="font-size:15px; font-weight:900; text-align:left; padding-left:8px; background:#e2e8f0;">
                            GRAND LOUVRE SINGLE MODULE — PARTS &amp; HARDWARE BOM
                        </td>
                        <td class="gswd-hdr" style="width:10%;">JOB NO</td>
                        <td style="width:15%; font-weight:900; font-size:13px;">${esc(d.jobNo)}</td>
                        <td class="gswd-hdr" style="width:10%;">ACTUATOR</td>
                        <td class="gswd-yellow" style="width:20%; font-weight:900; font-size:12px;">${esc(gl.motorBrand)} ${esc(String(gl.motorSize))}N</td>
                    </tr>
                    <tr style="height:24px;">
                        <td class="gswd-hdr" style="width:10%;">CUSTOMER</td>
                        <td colspan="2" style="font-weight:800;">${esc(d.customerName)}</td>
                        <td class="gswd-hdr" style="width:10%;">LED WATT</td>
                        <td style="font-weight:900;">${gl.hasGutterLed ? `${gl.totalLedWatt}W (${esc(gl.ledDriverSpec)})` : 'No light'}</td>
                        <td class="gswd-hdr">LED / DIM</td>
                        <td style="font-weight:800;">${gl.hasGutterLed ? 'GUTTER LED' : 'NO'} / ${esc(gl.dimmerVal)}</td>
                        <td class="gswd-hdr">POST BASE</td>
                        <td style="font-weight:800;">${esc(gl.postBaseType)} · QTY: ${qtyMult}</td>
                    </tr>
                </table>

                <div class="gswd-sec-pill" style="margin-top:0;">PARTS, ACTUATOR MOTOR, LED &amp; PART BOX CHECKLIST</div>
                <table class="gswd-tbl">
                    <tr style="height:26px;">
                        <td class="gswd-hdr" style="width:3.5%;">NO</td>
                        <td class="gswd-hdr" style="width:24.5%;">DESCRIPTION</td>
                        <td class="gswd-hdr" style="width:9%;">LENGTH / SPEC</td>
                        <td class="gswd-hdr" style="width:5.5%;">QTY</td>
                        <td class="gswd-hdr" style="width:7.5%;">BOX / COAT</td>
                        <td class="gswd-hdr" style="width:3.5%;">NO</td>
                        <td class="gswd-hdr" style="width:24.5%;">DESCRIPTION</td>
                        <td class="gswd-hdr" style="width:9%;">LENGTH / SPEC</td>
                        <td class="gswd-hdr" style="width:5.5%;">QTY</td>
                        <td class="gswd-hdr" style="width:7.5%;">BOX / COAT</td>
                    </tr>
                    ${rowsHtml}
                </table>

                <div style="display:flex; justify-content:space-between; flex-wrap:wrap; gap:8px; margin-top:10px; padding:7px 10px; border:1.2px solid #000; background:#fffbeb; font-size:11.5px; font-weight:800;">
                    <span>EXTRA SENSOR: ${esc(d.lfExtraSensor || 'None')}</span>
                    <span>REMOTE CONTROLLER: ${esc(d.lfRemoteController || 'None')}</span>
                    <span>SCREWS (30mm): ${gl.bladeHoldingScrewsQty * qtyMult} PCS</span>
                    <span>PACKING CHECK: ☐ PART BOX COMPLETE</span>
                </div>
            </div>
        `;
    }

    function renderGrandLouvrePage4Html(d) {
        const gl = d.grandLouvre;
        const qtyMult = Math.max(1, Number(d.qty) || 1);
        const rawPcItems = (gl && Array.isArray(gl.pcItems)) ? gl.pcItems : [];
        const expanded = rawPcItems.map(it => {
            const numQty = Number(it.qty);
            const finalQty = (!isNaN(numQty) && numQty > 0) ? String(numQty * qtyMult) : String(it.qty || '');
            return { item: it.item, len: it.len || '', qty: finalQty };
        });
        const minRowsPerCol = Math.max(9, Math.ceil(expanded.length / 2));
        const leftRows = [];
        const rightRows = [];
        for (let i = 0; i < minRowsPerCol; i++) {
            const lItem = expanded[i];
            leftRows.push({ no: i + 1, item: lItem ? lItem.item : '', len: lItem ? lItem.len : '', qty: lItem ? lItem.qty : '' });
            const rItem = expanded[minRowsPerCol + i];
            rightRows.push({ no: minRowsPerCol + i + 1, item: rItem ? rItem.item : '', len: rItem ? rItem.len : '', qty: rItem ? rItem.qty : '' });
        }

        return `
            <div class="gswd-sheet" data-gswd-page="4">
                <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:10px;">
                    <div style="display:flex; align-items:center; gap:8px;">
                        <div style="width:32px; height:32px; border-radius:6px; background:#1d4ed8; color:#fff; font-weight:900; display:flex; align-items:center; justify-content:center;">GS</div>
                        <strong style="font-size:17px; letter-spacing:0.3px;">GS world</strong>
                    </div>
                    <div style="font-size:19px; font-weight:900; text-align:center; flex:1;">
                        ${esc(d.pcOrderTitle)} &nbsp; Powder Coating Order
                    </div>
                    <div style="width:110px;"></div>
                </div>

                <table class="gswd-tbl" style="margin-bottom:10px;">
                    <tr style="height:26px;">
                        <td style="width:10%; font-weight:800;">DATE</td>
                        <td style="width:38%; font-weight:800;">${esc(d.dateStr)}</td>
                        <td style="width:12%; font-weight:800;">JOB NUMBER</td>
                        <td style="width:40%; font-weight:900; font-size:13.5px;">${esc(d.jobNo)}</td>
                    </tr>
                    <tr style="height:26px;">
                        <td style="font-weight:800;">TO</td>
                        <td style="font-weight:800;">${esc(d.pcLocation)}</td>
                        <td style="font-weight:800;">COLOUR</td>
                        <td style="font-weight:900; font-size:13.5px;">${esc(d.pcColor)}</td>
                    </tr>
                </table>

                ${expanded.length === 0 ? `
                    <div style="border:1.5px solid #000; padding:26px; text-align:center; background:#f8fafc; font-weight:900; font-size:14px; color:#475569; margin-bottom:10px;">
                        NO POWDER COATING ITEMS (POWDER COAT = ${esc(d.pcApplied)})
                    </div>
                ` : `
                    <table class="gswd-tbl">
                        <tr style="height:26px; background:#ecebe4;">
                            <th style="width:4%;">NO</th>
                            <th style="width:24%;">ITEM</th>
                            <th style="width:9%;">LENGTH</th>
                            <th style="width:5.5%;">QTY</th>
                            <th style="width:7.5%;">REMARK</th>
                            <th style="width:4%;">NO</th>
                            <th style="width:24%;">ITEM</th>
                            <th style="width:9%;">LENGTH</th>
                            <th style="width:5.5%;">QTY</th>
                            <th style="width:7.5%;">REMARK</th>
                        </tr>
                        ${leftRows.map((lr, idx) => {
                            const rr = rightRows[idx];
                            return `
                                <tr style="height:27px; font-style:italic; font-weight:800; font-size:11px;">
                                    <td>${lr.no}</td>
                                    <td style="text-align:left; padding-left:5px;">${esc(lr.item)}</td>
                                    <td>${esc(lr.len)}</td>
                                    <td>${esc(lr.qty)}</td>
                                    <td></td>
                                    <td>${rr.no}</td>
                                    <td style="text-align:left; padding-left:5px;">${esc(rr.item)}</td>
                                    <td>${esc(rr.len)}</td>
                                    <td>${esc(rr.qty)}</td>
                                    <td></td>
                                </tr>
                            `;
                        }).join('')}
                    </table>
                `}

                <div style="display:flex; flex-direction:column; align-items:flex-end; gap:8px; margin-top:14px; font-weight:800; font-style:italic; font-size:12px;">
                    <div>SIGNATURE <span style="display:inline-block; width:200px; border-bottom:1.2px solid #000; margin-left:8px;"></span></div>
                    <div>PICK UP <span style="display:inline-block; width:200px; border-bottom:1.2px solid #000; margin-left:8px;"></span></div>
                </div>

                <div style="text-align:center; margin-top:12px; padding-top:6px;">
                    <div style="font-size:14.5px; font-weight:900;">GS World Pty Ltd</div>
                    <div style="font-size:11px; color:#334155;">40 Harley Crescent Condell Park NSW 2200, Phone : 9791-1533 Fax : 9791-9433 Email : admin@gsworld.com.au</div>
                </div>
            </div>
        `;
    }

    // =========================================================================
    // TRUSCREEN DEDICATED 2-PAGE WORK DIRECTION PACK
    // (Page 1: Work Direction, Fabric, Profile Cutting & Parts Info)
    // (Page 2: Cutting & Powder Coating Order Summary Slip)
    // =========================================================================
    function renderTruScreenPage1Html(d, canEdit = false) {
        const ts = d.truScreen;
        const barcodeSvg = buildCode39Svg(d.jobNo, 34);
        const renderField = (field, val, placeholder = '', extraStyle = '') => {
            if (!canEdit) {
                return `<span class="gswd-readonly-txt" style="${extraStyle}">${esc(val || '-')}</span>`;
            }
            return `<input type="text" class="gswd-edit-inp" style="${extraStyle}" data-wd-field="${field}" value="${esc(val || '')}" placeholder="${esc(placeholder)}">`;
        };
        const renderSelect = (field, curVal, options, extraStyle = '') => {
            if (!canEdit) {
                return `<span class="gswd-readonly-txt" style="${extraStyle}">${esc(curVal)}</span>`;
            }
            return `<select class="gswd-edit-inp" style="cursor:pointer; ${extraStyle}" data-wd-field="${field}">
                ${options.map(opt => `<option value="${esc(opt)}" ${String(curVal).toUpperCase() === String(opt).toUpperCase() ? 'selected' : ''}>${esc(opt)}</option>`).join('')}
            </select>`;
        };

        const springBannerHtml = ts.opType === 'SPRING'
            ? (ts.springLookup.outOfRange
                ? `<span style="display:inline-block; background:#fee2e2; color:#b91c1c; border:1px solid #ef4444; padding:2px 8px; border-radius:4px; font-weight:900; font-size:12px;">OUT OF SPRING RANGE (Max 4500×3000)</span>`
                : `<span style="display:inline-block; background:#fef3c7; color:#92400e; border:1.5px solid #f59e0b; padding:2px 10px; border-radius:4px; font-weight:900; font-size:13.5px;">SPRING FORCE: ${ts.springForce} Force <span style="font-size:10.5px; font-weight:700; color:#78350f;">(${ts.springLookup.totalKg}kg · Table ${ts.springLookup.matchedW}×${ts.springLookup.matchedD})</span></span>`)
            : '';

        const pcBadgeStyle = ts.pcStatus === 'IN STOCK'
            ? 'background:#dcfce7 !important; color:#166534; font-weight:900;'
            : 'background:#fef08a !important; color:#92400e; font-weight:900;';

        const maxPartRows = Math.max(ts.partLeft.length, ts.partRight.length);
        const partRowsHtml = Array.from({ length: maxPartRows }, (_, idx) => {
            const l = ts.partLeft[idx] || { name: '', sub: '', qty: '', coating: '' };
            const r = ts.partRight[idx] || { name: '', sub: '', qty: '', coating: '' };
            return `
                <tr style="height:26px;">
                    <td style="text-align:left; padding:3px 6px; font-weight:800; font-size:11px;">
                        ${esc(l.name)}${l.sub ? `<div style="font-size:9.5px; font-weight:600; color:#475569;">${esc(l.sub)}</div>` : ''}
                    </td>
                    <td style="font-weight:900; font-size:11px; color:${l.qty && l.qty !== '-' ? '#0f172a' : '#94a3b8'};">${esc(l.qty)}</td>
                    <td style="font-weight:800; font-size:10.5px; ${l.coating === 'POWDER COAT' ? 'background:#fef08a; color:#92400e;' : (l.coating === 'IN STOCK' ? 'background:#dcfce7; color:#166534;' : '')}">${esc(l.coating)}</td>
                    <td style="width:8px; border-top:none; border-bottom:none; background:#f8fafc;"></td>
                    <td style="text-align:left; padding:3px 6px; font-weight:800; font-size:11px;">
                        ${esc(r.name)}${r.sub ? `<div style="font-size:9.5px; font-weight:600; color:#475569;">${esc(r.sub)}</div>` : ''}
                    </td>
                    <td style="font-weight:900; font-size:11px; color:${r.qty && r.qty !== '-' && r.qty !== '0 PCS' ? '#1d4ed8' : '#94a3b8'};">${esc(r.qty)}</td>
                    <td style="font-weight:800; font-size:10.5px;">${esc(r.coating)}</td>
                </tr>
            `;
        }).join('');

        return `
            <div class="gswd-sheet" data-gswd-page="1">
                <!-- Title & Customer / Job Barcode Header -->
                <table class="gswd-tbl">
                    <tr>
                        <td colspan="10" style="padding:6px 8px; font-size:20px; font-weight:900; letter-spacing:0.6px; text-decoration:underline;">
                            TRUSCREEN WORK DIRECTION
                        </td>
                        <td colspan="2" style="background:#0f172a; font-size:11px; font-weight:800; color:#f8fafc;">
                            ${esc(ts.opType)}
                        </td>
                    </tr>
                    <tr>
                        <td colspan="2" class="gswd-hdr" style="height:34px;">CUSTOMER</td>
                        <td colspan="4" style="font-size:16px; font-weight:900;">${esc(d.customerName)}</td>
                        <td colspan="2" class="gswd-hdr">WORK DIRECTION</td>
                        <td colspan="2" style="font-size:15px; font-weight:900; letter-spacing:0.4px;">
                            ${esc(d.jobNo)}${d.revisionCount > 0 ? ` <span style="display:inline-block; background:#fef3c7; color:#b45309; border:1px solid #f59e0b; font-size:10.5px; font-weight:900; padding:1px 5px; border-radius:4px; vertical-align:middle;">REV ${d.revisionCount}</span>` : ''}
                        </td>
                        <td colspan="2" style="padding:3px 6px;">${barcodeSvg}</td>
                    </tr>
                    <tr>
                        <td colspan="2" class="gswd-hdr" style="height:24px;">ORDER NUMBER</td>
                        <td colspan="3" style="font-weight:800; font-size:12.5px;">${esc(d.orderRef)}</td>
                        <td class="gswd-hdr">QTY</td>
                        <td style="font-weight:900; font-size:13px;">${d.qty} SET${d.qty > 1 ? 'S' : ''}</td>
                        <td class="gswd-hdr">DATE</td>
                        <td colspan="2" class="gswd-yellow" style="font-size:12px;">${esc(d.dateStr)}</td>
                        <td class="gswd-hdr">DUE DATE</td>
                        <td style="font-weight:800; font-size:12px;">${esc(d.dueDateStr)}</td>
                    </tr>
                </table>

                <!-- PRODUCT INFO -->
                <div class="gswd-sec-pill" style="display:flex; justify-content:space-between; align-items:center;">
                    <span>PRODUCT INFO (TRUSCREEN ZIP TRACK)</span>
                    ${springBannerHtml}
                </div>
                <table class="gswd-tbl">
                    <tr>
                        <td class="gswd-hdr" style="width:10%;">WIDTH</td>
                        <td class="gswd-hdr" style="width:10%;">DROP</td>
                        <td class="gswd-hdr" style="width:10%;">OPERATION<br>SIDE</td>
                        <td class="gswd-hdr" style="width:13%;">OPERATION<br>TYPE</td>
                        <td class="gswd-hdr" style="width:10%;">MOTOR</td>
                        <td class="gswd-hdr" style="width:9%;">MOTOR<br>SIZE</td>
                        <td class="gswd-hdr" style="width:9%;">ROLLER<br>TUBE</td>
                        <td class="gswd-hdr" style="width:10%;">INSTALL<br>TYPE</td>
                        <td class="gswd-hdr" style="width:9%;">EXTRA L BAR<br>(40×40-2T)</td>
                        <td class="gswd-hdr" style="width:10%;">DAMPER<br>TYPE</td>
                    </tr>
                    <tr style="height:30px;">
                        <td class="gswd-green" style="font-size:13.5px; font-weight:900;">${renderField('tsWidth', String(ts.widthMm), '', 'font-size:13.5px; font-weight:900;')}</td>
                        <td class="gswd-green" style="font-size:13.5px; font-weight:900;">${renderField('tsDrop', String(ts.dropMm), '', 'font-size:13.5px; font-weight:900;')}</td>
                        <td class="gswd-yellow">${renderSelect('tsOpSide', ts.opSide, ['RIGHT', 'LEFT'])}</td>
                        <td style="background:#dbeafe !important; font-weight:900;">${renderSelect('tsOpType', ts.opType, ['SPRING', 'SAMPLE SPRING', 'MANUAL', 'MOTORISED'], 'font-weight:900; color:#1e3a8a;')}</td>
                        <td class="gswd-yellow">${ts.isMotorised ? renderSelect('tsMotorBrand', ts.motorBrand, ['ACE', 'ALPHA', 'BECKER', 'SOMFY']) : '<span style="color:#64748b; font-weight:700;">-</span>'}</td>
                        <td style="font-weight:900; font-size:12.5px; color:#1d4ed8;">${ts.isMotorised ? renderField('tsMotorSize', ts.motorSize, ts.autoMotorSize, 'font-weight:900; color:#1d4ed8;') : '-'}</td>
                        <td class="gswd-yellow">${renderSelect('tsTubeDia', ts.rollerTubeDia, ['70', '78'])}</td>
                        <td class="gswd-yellow">${renderSelect('tsInstallType', ts.installType, ['Face Fix', 'Reveal Fix'])}</td>
                        <td class="gswd-yellow">${renderSelect('tsExtraLBar', ts.extraLBar, ['No', 'Yes'])}</td>
                        <td class="gswd-yellow">${renderSelect('tsDamperType', ts.damperType, ['Tension Clip', 'PolyDamper'])}</td>
                    </tr>
                </table>

                <table class="gswd-tbl" style="margin-top:-1.2px;">
                    <tr>
                        <td class="gswd-hdr" style="width:16%;">POWDER COAT</td>
                        <td style="width:18%; ${pcBadgeStyle}">${renderSelect('tsPcStatus', ts.pcStatus, ['IN STOCK', 'POWDER COAT'], 'font-weight:900;')}</td>
                        <td class="gswd-hdr" style="width:18%;">POWDER COAT COLOR</td>
                        <td class="gswd-yellow" style="width:26%; font-size:13.5px; font-weight:900;">${renderField('pcColor', ts.pcColor, '', 'font-size:13.5px; font-weight:900;')}</td>
                        <td class="gswd-hdr" style="width:10%;">DISPATCH</td>
                        <td class="gswd-yellow" style="width:12%;">${renderSelect('dispatchType', d.dispatchType, ['Delivery', 'Pick Up'])}</td>
                    </tr>
                </table>

                <!-- FABRIC INFO -->
                <div class="gswd-sec-pill" style="background:#1e3a8a; color:#ffffff;">FABRIC INFO — ※ Please check the Fabric (type of fabric, welding)</div>
                <table class="gswd-tbl">
                    <tr>
                        <td class="gswd-hdr" style="width:28%; background:#1e3a8a !important; color:#ffffff;">FABRIC NAME</td>
                        <td class="gswd-hdr" style="width:13%; background:#1e3a8a !important; color:#ffffff;">FABRIC WIDTH</td>
                        <td class="gswd-hdr" style="width:14%; background:#1e3a8a !important; color:#ffffff;">SKIN WIDTH<br><span style="font-size:9px; font-weight:600;">(W - ${ts.deductions.fabric})</span></td>
                        <td class="gswd-hdr" style="width:14%; background:#1e3a8a !important; color:#ffffff;">SKIN LENGTH<br><span style="font-size:9px; font-weight:600;">(D + 70)</span></td>
                        <td rowspan="2" style="width:31%; text-align:left; padding:5px 7px; font-size:9.8px; line-height:1.4; background:#f8fafc; color:#0f172a; font-weight:700;">
                            • Mesh의 경우 Rail Loading 은 2 × 2 만 진행<br>
                            • Mesh의 경우 수직접합시만 양쪽끝에 포켓 작업, 그외의 경우는 양쪽끝을 Triad로 열을 주어 완전히 고착시킴<br>
                            • Mesh를 폴딩암어닝에 수평연결시 양쪽 끝은 고주파로 중간은 Triad로
                        </td>
                    </tr>
                    <tr style="height:36px;">
                        <td style="font-size:13px; font-weight:900; color:#0f172a; padding:4px 6px;">${esc(d.cleanFabricName)}</td>
                        <td class="gswd-yellow">${renderField('tsFabricWidth', ts.fabricWidthMm, 'e.g. 3000MM', 'font-weight:800;')}</td>
                        <td style="background:#dbeafe !important; font-size:15.5px; font-weight:900; color:#1e40af;">${ts.skinWidthMm}MM</td>
                        <td style="background:#dbeafe !important; font-size:15.5px; font-weight:900; color:#1e40af;">${ts.skinLengthMm}MM</td>
                    </tr>
                </table>

                <!-- OPTIONS, REMARKS & ASSEMBLE REMARK -->
                <table class="gswd-tbl" style="margin-top:6px;">
                    <tr>
                        <td class="gswd-hdr" style="width:16%;">OPTIONS / SENSORS</td>
                        <td style="text-align:left; padding:4px 8px; font-size:11.5px; font-weight:700; width:34%;">
                            ${esc(d.optionsList.filter(Boolean).join(' · ') || '-')}
                        </td>
                        <td class="gswd-hdr" style="width:14%;">REMARKS</td>
                        <td style="padding:3px 6px; text-align:left; width:36%;">
                            ${canEdit
                                ? `<textarea class="gswd-remarks-area" style="min-height:38px; font-size:11.5px;" data-wd-field="remarks" placeholder="Enter TruScreen remarks...">${esc(d.remarksText)}</textarea>`
                                : `<div style="font-size:11.5px; font-weight:700; white-space:pre-wrap;">${esc(d.remarksText || '-')}</div>`}
                        </td>
                    </tr>
                </table>

                <div style="margin-top:5px; padding:6px 10px; border:1.5px solid #dc2626; background:#fef2f2; border-radius:4px; font-size:10.5px; line-height:1.45; font-weight:800; color:#991b1b;">
                    <div style="font-size:11.5px; font-weight:900; margin-bottom:2px;">!! ASSEMBLE REMARK !!</div>
                    <div>★ 지니어스/트루스크린 원단은 유리처럼 완전 텐션을 잡아주는 것이 절대 아닙니다!! (Fabric is NOT making tension like glass)</div>
                    <div>★ 모터 작동이라면, 모터 타입에 맞는 모터 간격용 브라켓을 사용 하세요!! (If Motorised, use SPECIAL MOTOR CAP PART depending on the motor type)</div>
                </div>

                <!-- PROFILE INFO (CUTTING LIST) -->
                <div class="gswd-sec-pill">PROFILE INFO — CUTTING LENGTHS (${esc(ts.dedKey)})</div>
                <table class="gswd-tbl">
                    <tr>
                        <td class="gswd-hdr" style="width:25%;">PROFILE NAME</td>
                        <td class="gswd-hdr" style="width:11%;">LENGTH</td>
                        <td class="gswd-hdr" style="width:12%;">POWDER COATING</td>
                        <td style="width:8px; border-top:none; border-bottom:none; background:#f8fafc;"></td>
                        <td class="gswd-hdr" style="width:26%;">PROFILE NAME</td>
                        <td class="gswd-hdr" style="width:11%;">LENGTH</td>
                        <td class="gswd-hdr" style="width:12%;">POWDER COATING</td>
                    </tr>
                    ${ts.profileLeft.map((lp, idx) => {
                        const rp = ts.profileRight[idx];
                        const lPcStyle = lp.coating === 'POWDER COAT' ? 'background:#fef08a; color:#92400e;' : (lp.coating === 'IN STOCK' ? 'background:#dcfce7; color:#166534;' : '');
                        const rPcStyle = rp.coating === 'POWDER COAT' ? 'background:#fef08a; color:#92400e;' : (rp.coating === 'IN STOCK' ? 'background:#dcfce7; color:#166534;' : 'color:#64748b;');
                        return `
                            <tr style="height:28px;">
                                <td style="text-align:left; padding:3px 6px; font-weight:800; font-size:11px;">${esc(lp.name)}${lp.code ? `<div style="font-family:'Consolas',monospace; font-size:9px; color:#1d4ed8;">${esc(lp.code)}</div>` : ''}</td>
                                <td style="font-size:13px; font-weight:900; color:#1e40af;">${lp.len}MM</td>
                                <td style="font-size:10.5px; font-weight:800; ${lPcStyle}">${esc(lp.coating)}</td>
                                <td style="width:8px; border-top:none; border-bottom:none; background:#f8fafc;"></td>
                                <td style="text-align:left; padding:3px 6px; font-weight:800; font-size:11px;">${esc(rp.name)}${rp.code ? `<div style="font-family:'Consolas',monospace; font-size:9px; color:#1d4ed8;">${esc(rp.code)}</div>` : ''}</td>
                                <td style="font-size:13px; font-weight:900; color:${rp.len === 'X' ? '#94a3b8' : '#1e40af'};">${rp.len === 'X' ? 'X' : `${rp.len}MM`}</td>
                                <td style="font-size:10.5px; font-weight:800; ${rPcStyle}">${esc(rp.coating)}</td>
                            </tr>
                        `;
                    }).join('')}
                </table>

                <!-- PARTS INFO -->
                <div class="gswd-sec-pill">PARTS INFO</div>
                <table class="gswd-tbl">
                    <tr>
                        <td class="gswd-hdr" style="width:26%;">PART NAME</td>
                        <td class="gswd-hdr" style="width:12%;">QUANTITY</td>
                        <td class="gswd-hdr" style="width:10%;">POWDER COAT</td>
                        <td style="width:8px; border-top:none; border-bottom:none; background:#f8fafc;"></td>
                        <td class="gswd-hdr" style="width:26%;">PART NAME</td>
                        <td class="gswd-hdr" style="width:12%;">QUANTITY</td>
                        <td class="gswd-hdr" style="width:10%;">POWDER COAT</td>
                    </tr>
                    ${partRowsHtml}
                    ${ts.opType === 'SPRING' ? `
                        <tr style="height:28px; background:#e2e8f0;">
                            <td style="text-align:left; padding:4px 6px; font-weight:900; font-size:11.5px;">SPRING SIZE (스프링 표 확인!)</td>
                            <td style="font-size:14px; font-weight:900; color:#b45309; background:#fef3c7;">${ts.springLookup.outOfRange ? 'CHECK' : `${ts.springForce}`}</td>
                            <td style="font-weight:900; font-size:11.5px; background:#fef3c7;">Force</td>
                            <td style="width:8px; border-top:none; border-bottom:none; background:#f8fafc;"></td>
                            <td colspan="3" style="text-align:left; padding:4px 8px; font-size:11px; font-weight:700; color:#334155;">
                                Fabric ${ts.springLookup.fabricKg}kg + Bottom ${ts.springLookup.bottomKg}kg = <strong>${ts.springLookup.totalKg}kg</strong>
                            </td>
                        </tr>
                    ` : ''}
                </table>
            </div>
        `;
    }

    function renderTruScreenPage2Html(d) {
        const ts = d.truScreen;
        const leftRows = ts.cuttingItems;
        const rightRows = Array.from({ length: leftRows.length }, (_, idx) => {
            return ts.cuttingRightItems[idx] || { no: 8 + idx, item: '', len: '', qty: '', pc: '' };
        });
        return `
            <div class="gswd-sheet" data-gswd-page="2">
                <div style="text-align:center; font-size:18px; font-weight:900; letter-spacing:0.6px; margin-bottom:10px; text-decoration:underline;">
                    TRUSCREEN WORK DIRECTION — CUTTING &amp; POWDER COAT ORDER
                </div>
                <table class="gswd-tbl" style="margin-bottom:10px;">
                    <tr style="height:28px;">
                        <td class="gswd-hdr" style="width:14%;">DATE</td>
                        <td style="width:36%; font-weight:800;">${esc(d.dateStr)}</td>
                        <td class="gswd-hdr" style="width:16%;">JOB NUMBER</td>
                        <td style="width:34%; font-size:14px; font-weight:900;">${esc(d.jobNo)}</td>
                    </tr>
                    <tr style="height:28px;">
                        <td class="gswd-hdr">TO / CUSTOMER</td>
                        <td style="font-weight:800;">${esc(d.customerName)}</td>
                        <td class="gswd-hdr">COLOUR</td>
                        <td style="font-weight:900; ${ts.pcStatus === 'POWDER COAT' ? 'background:#fef08a; color:#92400e;' : 'background:#dcfce7; color:#166534;'}">
                            ${esc(ts.pcColor)} (${esc(ts.pcStatus)})
                        </td>
                    </tr>
                </table>

                <table class="gswd-tbl">
                    <tr style="background:#fef9c3;">
                        <td class="gswd-hdr" style="width:5%; background:#fef9c3 !important;">NO</td>
                        <td class="gswd-hdr" style="width:23%; background:#fef9c3 !important;">ITEM</td>
                        <td class="gswd-hdr" style="width:10%; background:#fef9c3 !important;">LENGTH</td>
                        <td class="gswd-hdr" style="width:6%; background:#fef9c3 !important;">QTY</td>
                        <td class="gswd-hdr" style="width:6%; background:#fef9c3 !important;">REMARK</td>
                        <td class="gswd-hdr" style="width:5%; background:#fef9c3 !important;">NO</td>
                        <td class="gswd-hdr" style="width:23%; background:#fef9c3 !important;">ITEM</td>
                        <td class="gswd-hdr" style="width:10%; background:#fef9c3 !important;">LENGTH</td>
                        <td class="gswd-hdr" style="width:6%; background:#fef9c3 !important;">QTY</td>
                        <td class="gswd-hdr" style="width:6%; background:#fef9c3 !important;">REMARK</td>
                    </tr>
                    ${leftRows.map((lr, idx) => {
                        const rr = rightRows[idx];
                        return `
                            <tr style="height:30px; font-weight:800; font-size:11.5px;">
                                <td>${lr.no}</td>
                                <td style="text-align:left; padding-left:6px;">${esc(lr.item)}</td>
                                <td style="color:${lr.len === 'X' ? '#94a3b8' : '#1e40af'};">${esc(lr.len)}</td>
                                <td>${esc(lr.qty)}</td>
                                <td style="font-size:9.5px; color:#64748b;">${lr.pc === 'X' ? 'No PC' : ''}</td>
                                <td>${rr.no}</td>
                                <td style="text-align:left; padding-left:6px;">${esc(rr.item)}</td>
                                <td>${esc(rr.len)}</td>
                                <td>${esc(rr.qty)}</td>
                                <td></td>
                            </tr>
                        `;
                    }).join('')}
                </table>

                <div style="display:flex; flex-direction:column; align-items:flex-end; gap:10px; margin-top:22px; font-weight:800; font-style:italic; font-size:12.5px;">
                    <div>SIGNATURE <span style="display:inline-block; width:220px; border-bottom:1.2px solid #000; margin-left:8px;"></span></div>
                    <div>PICK UP <span style="display:inline-block; width:220px; border-bottom:1.2px solid #000; margin-left:8px;"></span></div>
                </div>

                <div style="text-align:center; margin-top:18px; padding-top:8px; border-top:1px solid #cbd5e1;">
                    <div style="font-size:14.5px; font-weight:900;">GS World Pty Ltd</div>
                    <div style="font-size:11px; color:#334155;">40 Harley Crescent Condell Park NSW 2200, Phone : 9791-1533 Fax : 9791-9433 Email : admin@gsworld.com.au</div>
                </div>
            </div>
        `;
    }

    // =========================================================================
    // OZTECH TERA / ARISTO / iZi / MUSE / HARBOUR / HALO — 4-PAGE WORK DIRECTION
    // =========================================================================
    function renderOztechTeraPlanSvg(d) {
        const ot = d.oztechTera;
        const svgW = 640;
        const svgH = 224;
        const padL = 74;
        const padT = 30;
        const boxW = 492;
        const boxH = 126;
        const modCnt = ot.moduleCount;

        // Overhang & Rafter-to-Rafter Bay Proportions:
        // Rafters & posts move INWARD by overhangLeftMm / overhangRightMm; middle bars & fabric span the full boxW.
        const totalWRef = Math.max(1, Number(ot.widthMm) || 1);
        const ohLVal = ot.overhangYesNo === 'YES' ? Math.max(0, Number(ot.overhangLeftMm) || 0) : 0;
        const ohRVal = ot.overhangYesNo === 'YES' ? Math.max(0, Number(ot.overhangRightMm) || 0) : 0;
        const ohLPx = ohLVal > 0 ? Math.max(24, Math.min(boxW * 0.22, boxW * (ohLVal / totalWRef))) : 0;
        const ohRPx = ohRVal > 0 ? Math.max(24, Math.min(boxW * 0.22, boxW * (ohRVal / totalWRef))) : 0;
        const rafterStartX = padL + ohLPx;
        const rafterBoxW = Math.max(60, boxW - ohLPx - ohRPx);

        const wList = modCnt === 1
            ? [ot.w1Disp]
            : (modCnt === 2 ? [ot.w1Disp, ot.w2Disp] : [ot.w1Disp, ot.w2Disp, ot.w3Disp]);
        const sumW = Math.max(1, wList.reduce((s, v) => s + (Number(v) || 0), 0));
        const bayXs = [rafterStartX];
        wList.forEach(w => {
            bayXs.push(bayXs[bayXs.length - 1] + (rafterBoxW * ((Number(w) || 0) / sumW)));
        });

        // Subtle shaded overhang zones where middle bars & fabric protrude past outer rafters
        let overhangZonesSvg = '';
        if (ohLPx > 0) {
            overhangZonesSvg += `
                <rect x="${padL}" y="${padT}" width="${ohLPx.toFixed(1)}" height="${boxH}" fill="#dbeafe" fill-opacity="0.55"/>
                <text x="${(padL + ohLPx / 2).toFixed(1)}" y="${(padT + boxH / 2 - 4).toFixed(1)}" text-anchor="middle" font-size="7.5" font-weight="900" fill="#1d4ed8">O.H</text>
                <text x="${(padL + ohLPx / 2).toFixed(1)}" y="${(padT + boxH / 2 + 7).toFixed(1)}" text-anchor="middle" font-size="8" font-weight="900" fill="#1e40af">${ohLVal}</text>
            `;
        }
        if (ohRPx > 0) {
            const rxStart = padL + boxW - ohRPx;
            overhangZonesSvg += `
                <rect x="${rxStart.toFixed(1)}" y="${padT}" width="${ohRPx.toFixed(1)}" height="${boxH}" fill="#dbeafe" fill-opacity="0.55"/>
                <text x="${(rxStart + ohRPx / 2).toFixed(1)}" y="${(padT + boxH / 2 - 4).toFixed(1)}" text-anchor="middle" font-size="7.5" font-weight="900" fill="#1d4ed8">O.H</text>
                <text x="${(rxStart + ohRPx / 2).toFixed(1)}" y="${(padT + boxH / 2 + 7).toFixed(1)}" text-anchor="middle" font-size="8" font-weight="900" fill="#1e40af">${ohRVal}</text>
            `;
        }

        // Rafter vertical lines (moduleCount + 1)
        let raftersSvg = '';
        bayXs.forEach((rx, idx) => {
            raftersSvg += `<line x1="${rx.toFixed(1)}" y1="${padT}" x2="${rx.toFixed(1)}" y2="${padT + boxH}" stroke="#0f172a" stroke-width="${idx === 0 || idx === bayXs.length - 1 ? 3 : 2.4}"/>`;
            if (ot.isCantilever) {
                raftersSvg += `<rect x="${(rx - 5).toFixed(1)}" y="${padT - 5}" width="10" height="10" fill="#6d28d9" stroke="#fff" stroke-width="1.2"/>`;
                const rodEndY = padT + boxH * 0.62;
                raftersSvg += `<line x1="${rx.toFixed(1)}" y1="${padT + 5}" x2="${rx.toFixed(1)}" y2="${rodEndY.toFixed(1)}" stroke="#7c3aed" stroke-width="3.2" stroke-dasharray="5 2"/>`;
                raftersSvg += `<circle cx="${rx.toFixed(1)}" cy="${rodEndY.toFixed(1)}" r="4.5" fill="#7c3aed" stroke="#fff" stroke-width="1"/>`;
                if (ot.projMm > 4500) {
                    const rodEndY2 = padT + boxH * 0.84;
                    raftersSvg += `<circle cx="${rx.toFixed(1)}" cy="${rodEndY2.toFixed(1)}" r="4" fill="#a855f7" stroke="#fff" stroke-width="1"/>`;
                }
            } else if (ot.isIzi) {
                if (ot.iziProjectionType === 'WALL BRACKET') {
                    raftersSvg += `<rect x="${(rx - 5).toFixed(1)}" y="${padT - 5}" width="10" height="10" fill="#0369a1" stroke="#fff" stroke-width="1.2"/>`;
                }
                raftersSvg += `<circle cx="${rx.toFixed(1)}" cy="${(padT + boxH).toFixed(1)}" r="3.5" fill="#0284c7" stroke="#fff" stroke-width="1"/>`;
            } else {
                raftersSvg += `<rect x="${(rx - 5.5).toFixed(1)}" y="${padT + boxH - 5.5}" width="11" height="11" fill="#0f172a" stroke="#fff" stroke-width="1.2"/>`;
            }
            if (ot.isFreestanding || ot.isHarbour) {
                raftersSvg += `<rect x="${(rx - 5.5).toFixed(1)}" y="${padT - 5.5}" width="11" height="11" fill="${ot.isHarbour ? '#0f172a' : '#0f766e'}" stroke="#fff" stroke-width="1.2"/>`;
            }
        });
        const fsBackBeamSvg = ot.isHarbour
            ? `<line x1="${padL - 4}" y1="${padT}" x2="${padL + boxW + 4}" y2="${padT}" stroke="${ot.hasGutterLed ? '#f59e0b' : '#0f172a'}" stroke-width="4"/>`
            : (ot.isFreestanding
                ? `<line x1="${padL - 4}" y1="${padT}" x2="${padL + boxW + 4}" y2="${padT}" stroke="#0f766e" stroke-width="4.5"/>`
                : (ot.isCantilever
                    ? `<line x1="${padL - 4}" y1="${padT}" x2="${padL + boxW + 4}" y2="${padT}" stroke="#6d28d9" stroke-width="4"/>`
                    : (ot.isIzi && ot.iziProjectionType === 'WALL BRACKET'
                        ? `<line x1="${padL - 4}" y1="${padT}" x2="${padL + boxW + 4}" y2="${padT}" stroke="#0369a1" stroke-width="4"/>`
                        : '')));

        // Middle support bars (horizontal dashed lines + bold amber LED highlight + bar index numbers on right)
        const ledPosSet = new Set(
            String(ot.ledPosText || '')
                .split(',')
                .map(s => parseInt(s.trim(), 10))
                .filter(n => !isNaN(n))
        );
        const visualBars = Math.min(ot.midBarCount, 18);
        let midBarsSvg = '';
        for (let i = 1; i <= visualBars; i++) {
            const y = padT + (boxH * i) / (visualBars + 1);
            const isLedBar = ot.hasMidLed && ledPosSet.has(i);
            midBarsSvg += `<line x1="${padL + 3}" y1="${y.toFixed(1)}" x2="${padL + boxW - 3}" y2="${y.toFixed(1)}" stroke="${isLedBar ? '#d97706' : '#94a3b8'}" stroke-width="${isLedBar ? 2.4 : 1}" stroke-dasharray="${isLedBar ? 'none' : '5 3'}"/>`;
            if (isLedBar) {
                midBarsSvg += `<circle cx="${padL + boxW + 10}" cy="${y.toFixed(1)}" r="3.2" fill="#f59e0b"/><text x="${padL + boxW + 17}" y="${(y + 3).toFixed(1)}" font-size="7.5" font-weight="800" fill="#b45309">#${i}</text>`;
            }
        }

        // Bay width labels cleanly centered inside each bay
        const clearList = modCnt === 1 ? [ot.mod1Clear] : (modCnt === 2 ? [ot.mod1Clear, ot.mod2Clear] : [ot.mod1Clear, ot.mod2Clear, ot.mod3Clear]);
        const barList = modCnt === 1 ? [ot.barLeft] : (modCnt === 2 ? [ot.barLeft, ot.barRight] : [ot.barLeft, ot.barMid, ot.barRight]);
        let bayLabelsSvg = '';
        for (let b = 0; b < modCnt; b++) {
            const x1 = bayXs[b];
            const x2 = bayXs[b + 1];
            const cx = (x1 + x2) / 2;
            const cy = padT + boxH / 2 - 17;
            const bayTag = modCnt === 1 ? 'SINGLE BAY' : (b === 0 ? 'W1 (LEFT)' : (modCnt === 3 && b === 1 ? 'W2 (MID)' : `W${b + 1} (RIGHT)`));
            bayLabelsSvg += `
                <rect x="${(cx - 64).toFixed(1)}" y="${cy.toFixed(1)}" width="128" height="34" rx="4" fill="#ffffff" fill-opacity="0.95" stroke="#1e293b" stroke-width="1"/>
                <text x="${cx.toFixed(1)}" y="${(cy + 13).toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="900" fill="#0f172a">${bayTag}: ${wList[b]}MM</text>
                <text x="${cx.toFixed(1)}" y="${(cy + 26).toFixed(1)}" text-anchor="middle" font-size="8.5" font-weight="800" fill="#1d4ed8">CLR ${clearList[b]} · BAR ${barList[b]}</text>
            `;
        }

        // Front gutter edge
        const gutterLedSvg = ot.isCantilever
            ? `<line x1="${padL}" y1="${padT + boxH}" x2="${padL + boxW}" y2="${padT + boxH}" stroke="#6d28d9" stroke-width="2" stroke-dasharray="6 4"/>`
            : (ot.isIzi
                ? `<line x1="${padL}" y1="${padT + boxH}" x2="${padL + boxW}" y2="${padT + boxH}" stroke="#0284c7" stroke-width="2" stroke-dasharray="6 4"/>`
                : (ot.hasGutterLed
                    ? `<line x1="${padL}" y1="${padT + boxH}" x2="${padL + boxW}" y2="${padT + boxH}" stroke="#f59e0b" stroke-width="4.5"/>`
                    : `<line x1="${padL}" y1="${padT + boxH}" x2="${padL + boxW}" y2="${padT + boxH}" stroke="#0f172a" stroke-width="3.5"/>`));

        // Motor badge position (top-edge motorbox side inside rafter span)
        const motorX = ot.isDualMotor
            ? rafterStartX + rafterBoxW / 2 - 48
            : (modCnt === 3 ? (rafterStartX + rafterBoxW / 2 - 48) : (ot.opSide === 'RIGHT' ? (rafterStartX + rafterBoxW - 102) : (rafterStartX + 6)));

        const bottomLine1 = ot.isHarbour
            ? `TOP 60 · PULLER ${ot.fabGapTop} · ${ot.harbourSideGapsCount}×${ot.fabGapMid} · [${esc(ot.harbourCenterPattern)}] · ${ot.harbourSideGapsCount}×${ot.fabGapMid} · BOT ${ot.fabGapBottom}+20`
            : `FABRIC WELDING: TOP FLAP 50 · TOP GAP ${ot.fabGapTop} · (${Math.max(0, ot.midBarCount - 1)}) MID GAPS ${ot.fabGapMid} · BOT GAP ${ot.fabGapBottom} · BOT 20`;

        const bottomLine2 = ot.isHalo
            ? `CURVED R=${ot.radiusMm}MM · RAFTER H ${ot.rafterHeightMm}MM · DROP ${ot.rafterDropMm}MM · REC BH ${ot.recommendedBackHeight}MM · POST: ${ot.frontPostQty}×${ot.frontPostLen}MM · GUTTER: ${ot.gutter1Len}${ot.gutter2Qty ? ` + ${ot.gutter2Len}` : ''}MM`
            : (ot.isHarbour
                ? `ARCH R=${ot.radiusMm}MM · RAFTER H ${ot.rafterHeightMm}MM · DROP ${ot.rafterDropMm}MM · TOP H ${ot.topHeightMm}MM · DUAL GUTTER ${ot.gutter1Len}×${ot.gutter1Qty} · POSTS ${ot.frontPostQty}×${ot.frontPostLen}MM`
                : (ot.isIzi
                    ? `MOUNT: ${esc(ot.iziProjectionType)} (${ot.iziProjDeduct}MM) · EFF PROJ ${ot.effProjMm}MM · INSTALL BRK ×${ot.iziInstallBrkQty} · HANG KIT ×${ot.hangKitQty}`
                    : (ot.isCantilever
                        ? `CANTILEVER ROD ${ot.cantileverRodSize}MM × ${ot.cantileverBarQty} · TOP BRK ×${ot.cantileverTopBrkQty} · BOT BRK ×${ot.cantileverBotBrkQty} (NO FRONT POSTS)`
                        : `POST: ${ot.frontPostQty}×${ot.frontPostLen}MM · ${ot.isMuse ? `GUTTER CAP ${ot.gutter1Len}×${ot.gutter1Qty}` : `GUTTER ${ot.gutter1Len}${ot.gutter2Qty ? ` + ${ot.gutter2Len}` : ''}MM`}${ot.isFreestanding ? ` · BACK POST ${ot.backPostQty}×${ot.backPostLen}MM` : ''} · BELT ${esc(ot.beltName)} ${ot.beltSize}MM`)));

        return `
            <svg viewBox="0 0 ${svgW} ${svgH}" width="100%" style="display:block; max-height:218px; background:#ffffff;">
                <!-- Top Overall Width Dimension -->
                <line x1="${padL}" y1="13" x2="${padL + boxW}" y2="13" stroke="#0f172a" stroke-width="1.2"/>
                <line x1="${padL}" y1="8" x2="${padL}" y2="19" stroke="#0f172a" stroke-width="1.2"/>
                <line x1="${padL + boxW}" y1="8" x2="${padL + boxW}" y2="19" stroke="#0f172a" stroke-width="1.2"/>
                <rect x="${padL + boxW / 2 - 160}" y="3" width="320" height="18" rx="3" fill="#ffffff"/>
                <text x="${padL + boxW / 2}" y="15.5" text-anchor="middle" font-size="10.5" font-weight="900" fill="#0f172a">
                    WIDTH W = ${ot.widthMm} MM${ot.overhangYesNo === 'YES' && (ot.overhangLeftMm > 0 || ot.overhangRightMm > 0) ? ` (RAFTER ${ot.sysWidth} · O.H L:${ot.overhangLeftMm} / R:${ot.overhangRightMm})` : ''}
                </text>

                <!-- Left Projection & Rafter Dimension -->
                <line x1="24" y1="${padT}" x2="24" y2="${padT + boxH}" stroke="#0f172a" stroke-width="1.2"/>
                <line x1="19" y1="${padT}" x2="29" y2="${padT}" stroke="#0f172a" stroke-width="1.2"/>
                <line x1="19" y1="${padT + boxH}" x2="29" y2="${padT + boxH}" stroke="#0f172a" stroke-width="1.2"/>
                <text x="16" y="${padT + boxH / 2}" text-anchor="middle" font-size="9.5" font-weight="900" fill="#0f172a" transform="rotate(-90 16 ${padT + boxH / 2})">
                    P ${ot.projMm} · RAFTER ${ot.rafterLen}MM
                </text>

                <!-- Back / Front Orientation Tags -->
                <text x="${padL + boxW + 6}" y="${padT + 9}" font-size="8" font-weight="800" fill="#64748b">REAR</text>
                <text x="${padL + boxW + 6}" y="${padT + boxH - 2}" font-size="8" font-weight="800" fill="#64748b">FRONT</text>

                <!-- Main Plan Box (Full Fabric/Middle-Bar Span; Rafters Inset by Overhang) -->
                <rect x="${padL}" y="${padT}" width="${boxW}" height="${boxH}" fill="#f8fafc" stroke="${(ohLPx > 0 || ohRPx > 0) ? '#3b82f6' : '#0f172a'}" stroke-width="1.5" ${(ohLPx > 0 || ohRPx > 0) ? 'stroke-dasharray="4 3"' : ''}/>
                ${overhangZonesSvg}
                ${midBarsSvg}
                ${fsBackBeamSvg}
                ${raftersSvg}
                ${gutterLedSvg}
                ${bayLabelsSvg}

                <!-- Motor Box Badge -->
                <rect x="${motorX}" y="${padT + 5}" width="96" height="18" rx="3" fill="#fef3c7" stroke="#b45309" stroke-width="1.2"/>
                <text x="${motorX + 48}" y="${padT + 17}" text-anchor="middle" font-size="8.5" font-weight="900" fill="#78350f">
                    ⚡ ${esc(ot.motorBrand)} ${esc(ot.motorSize)}NM
                </text>

                <!-- Dedicated Welding & Structure Footer Strip (No overlap over plan) -->
                <rect x="${padL}" y="${padT + boxH + 10}" width="${boxW}" height="22" rx="3" fill="#eff6ff" stroke="#93c5fd" stroke-width="1"/>
                <text x="${padL + boxW / 2}" y="${padT + boxH + 24.5}" text-anchor="middle" font-size="${ot.isHarbour ? '8.4' : '9.2'}" font-weight="900" fill="#1e3a8a">
                    ${bottomLine1}
                </text>
                <text x="${padL}" y="${padT + boxH + 46}" font-size="8.8" font-weight="800" fill="#334155">
                    ${bottomLine2}
                </text>
                <text x="${padL}" y="${padT + boxH + 60}" font-size="8.5" font-weight="700" fill="${ot.hasAnyLed ? '#b45309' : '#64748b'}">
                    ${ot.hasMidLed ? `★ LED (${esc(ot.ledType)}): ${ot.ledLines} LINES @ BARS [${esc(ot.ledPosText)}] · DRIVER: ${esc(ot.midLedDriverSpec)}` : (ot.hasGutterLed ? `★ GUTTER LED ONLY · DRIVER: ${esc(ot.gutterLedDriverSpec)}` : 'NO LED LIGHTING')}  ·  TOP COVER: ${ot.topCoverSize}MM × ${ot.topCoverQty}
                </text>
            </svg>
        `;
    }

    function splitOztechPcColorDisplay(rawColorStr) {
        const clean = String(rawColorStr || '').trim();
        if (!clean) return { prefix: 'Powder Coat', mainColor: '-' };
        // e.g. "Frame Only / Duralloy (White - Pearl White)" or "Frame Only / Duralloy (Pearl White)"
        const parenMatch = clean.match(/^(.+?)\s*\(([^)]+)\)\s*$/);
        if (parenMatch) {
            const prefix = parenMatch[1].trim();
            const inner = parenMatch[2].trim();
            const dashParts = inner.split(/\s*[-–—:]\s*/).map(s => s.trim()).filter(Boolean);
            const mainColor = (dashParts.length > 1 ? dashParts[dashParts.length - 1] : inner).toUpperCase();
            return { prefix, mainColor };
        }
        // e.g. "Frame Only / Duralloy - Pearl White"
        const dashSplit = clean.split(/\s+[-–—]\s+/).map(s => s.trim()).filter(Boolean);
        if (dashSplit.length >= 2) {
            return {
                prefix: dashSplit.slice(0, -1).join(' / '),
                mainColor: dashSplit[dashSplit.length - 1].toUpperCase()
            };
        }
        // e.g. "Frame Only / Pearl White"
        const slashSplit = clean.split(/\s*\/\s*/).map(s => s.trim()).filter(Boolean);
        if (slashSplit.length >= 2) {
            return {
                prefix: slashSplit.slice(0, -1).join(' / '),
                mainColor: slashSplit[slashSplit.length - 1].toUpperCase()
            };
        }
        return { prefix: 'Standard Finish', mainColor: clean.toUpperCase() };
    }

    function renderOztechTeraPage1Html(d, canEdit = false) {
        const ot = d.oztechTera;
        const barcodeSvg = renderCode39BarcodeSvg(d.jobNo, 38);
        const fmtN = (n) => Number(n || 0).toLocaleString();
        const renderField = (field, val, extraCls = '', extraStyle = '', placeholder = '') => {
            if (!canEdit) {
                return `<span class="ozwd-ro ozwd-mono ${extraCls}" style="${extraStyle}">${esc(val)}</span>`;
            }
            return `<input type="text" class="ozwd-inp ozwd-mono ${extraCls}" style="${extraStyle}" data-wd-field="${field}" ${placeholder ? `placeholder="${esc(placeholder)}"` : ''} value="${esc(val)}">`;
        };
        const renderKpiField = (field, val, extraStyle = '') => {
            if (!canEdit) {
                return `<span class="ozwd-kpi-ro" style="${extraStyle}">${esc(val)}</span>`;
            }
            return `<input type="text" class="ozwd-kpi-inp" style="${extraStyle}" data-wd-field="${field}" value="${esc(val)}">`;
        };
        const renderHwField = (field, val, extraStyle = '', placeholder = '') => {
            if (!canEdit) {
                return `<span class="ozwd-hw-ro" style="${extraStyle}">${esc(val)}</span>`;
            }
            return `<input type="text" class="ozwd-hw-inp" style="${extraStyle}" data-wd-field="${field}" ${placeholder ? `placeholder="${esc(placeholder)}"` : ''} value="${esc(val)}">`;
        };
        const renderSelect = (field, curVal, options, extraStyle = '', extraCls = 'ozwd-sel') => {
            const normOpts = options.map(opt => (typeof opt === 'object' ? opt : { value: opt, label: opt }));
            if (!canEdit) {
                const matched = normOpts.find(o => String(o.value).toUpperCase() === String(curVal).toUpperCase());
                const disp = matched ? matched.label : curVal;
                const roCls = extraCls.includes('ozwd-hw-sel') ? 'ozwd-hw-ro' : (extraCls.includes('ozwd-kpi-sel') ? '' : 'ozwd-ro');
                return `<span class="${roCls}" style="${extraStyle}">${esc(disp)}</span>`;
            }
            return `<select class="${extraCls}" style="${extraStyle}" data-wd-field="${field}">
                ${normOpts.map(opt => `<option value="${esc(opt.value)}" ${String(curVal).toUpperCase() === String(opt.value).toUpperCase() ? 'selected' : ''}>${esc(opt.label)}</option>`).join('')}
            </select>`;
        };

        const alertPills = [];
        if (ot.checkAngleWarn) {
            alertPills.push(ot.isHalo
                ? `⚠ CHECK ANGLE — BACK H (${ot.backHeightMm}MM) < REC. BACK H (${ot.recommendedBackHeight}MM)`
                : '⚠ CHECK ANGLE — ACTUAL SLOPE < RECOMMENDED');
        }
        if (ot.haloProfileWarn) alertPills.push('⚠ PLEASE CHECK THE PROFILE BEFORE CONTINUING (RADIUS > 15634MM)');
        if (ot.harbourAristoWarn) alertPills.push('⚠ ARISTO HARBOUR PROFILE REQUIRED (PROJ ≥ 7500MM)');
        if (ot.museProjWarn) alertPills.push('⚠ MUSE PROJECTION CHECK (MAX 5000MM)');
        if (ot.cantileverReinfWarn) alertPills.push('⚠ REINFORCEMENT CAP MUST BE INSTALLED (PROJ ≥ 7500MM)');
        if (ot.aristoMustWarn) alertPills.push('⚠ ARISTO RAFTERS MUST BE USED (PROJ ≥ 7500MM)');
        if (ot.isIzi && ot.backFlapRemove === 'YES') alertPills.push('⚠ NO WEIGHT BACK FLAT FABRIC (BACK FLAP REMOVED: RAFTER +90MM)');
        if (ot.ledDistanceWarn) alertPills.push('⚠ CHECK LED DISTANCE (OVERHANG / WIDTH ≤ 2000MM)');
        if (ot.moduleSumMismatch) alertPills.push('⚠ MODULE WIDTH SUM ≠ TOTAL WIDTH');
        if (ot.midLedDriverWarn480) alertPills.push('⚠ ≥480W MAXI LED DRIVER: MAKE BOTH LED WIRES IN FABRIC');

        const structBadgeHtml = ot.isHalo
            ? `<span class="ozwd-pill ozwd-pill-sky">CURVED (${esc(ot.haloRafterType)})</span>`
            : (ot.isHarbour
                ? `<span class="ozwd-pill ozwd-pill-teal">ARCHED (${esc(ot.harbourRafterType)})</span>`
                : (ot.isMuse
                    ? `<span class="ozwd-pill ozwd-pill-indigo">MUSE 80×125</span>`
                    : (ot.isIzi
                        ? `<span class="ozwd-pill-edit">${renderSelect('otIziProjType', ot.iziProjectionType, ['WALL BRACKET', 'GENERAL'], 'height:28px; font-size:12.5px; border:none; background:transparent !important;')}</span>`
                        : `<span class="ozwd-pill-edit">${renderSelect('otStructureType', ot.structureType, ['STANDARD', 'FREESTANDING', 'CANTILEVER'], 'height:28px; font-size:12.5px; border:none; background:transparent !important;')}</span>`)));

        const pcHero = splitOztechPcColorDisplay(d.pcColor);
        const ledTypeOptions = (ot.isIzi || ot.isCantilever)
            ? ['None', 'Uni LED', 'Maxi LED']
            : ['None', 'Uni LED', 'Maxi LED', 'Gutter LED Only', 'Uni + Gutter', 'Maxi + Gutter'];
        const extraSensorCombined = [d.lfExtraSensor, d.lfRemoteController].filter(Boolean).join(' · ');

        // Module Split values for Row 2 (Single shows 0 / 0 like mockup; Double shows W1 / W2; Triple shows W1 / W2 / W3)
        const isUnevenMod = ot.moduleCount > 1 && ot.moduleEven === 'NO';
        const modLeftVal = ot.moduleCount === 1 ? '0' : String(ot.w1Disp);
        const modMidVal = ot.moduleCount === 3 ? String(ot.w2Disp) : '';
        const modRightVal = ot.moduleCount === 1 ? '0' : String(ot.moduleCount === 3 ? ot.w3Disp : ot.w2Disp);

        return `
            <div class="ozwd-sheet" data-gswd-page="1">
                <!-- 1. TOP DARK NAVY BANNER -->
                <div class="ozwd-banner">
                    <div class="ozwd-banner-title">${esc(ot.systemTitle)} — WORK DIRECTION</div>
                    <div class="ozwd-banner-right">
                        <div class="ozwd-banner-date">
                            <span class="ozwd-banner-date-lbl">ISSUE DATE</span>
                            <span class="ozwd-banner-date-val ozwd-mono">${esc(d.dateStr)}</span>
                        </div>
                        <div class="ozwd-banner-date">
                            <span class="ozwd-banner-date-lbl">DUE DATE (+3 WKS)</span>
                            <span class="ozwd-due-pill ozwd-mono">
                                ${canEdit
                                    ? `<input type="text" class="ozwd-due-inp ozwd-mono" data-wd-field="dueDate" value="${esc(d.dueDateStr)}">`
                                    : esc(d.dueDateStr)}
                            </span>
                        </div>
                        ${structBadgeHtml}
                        <span class="ozwd-pill-edit">${renderSelect('otModule', ot.moduleLabel, ['SINGLE', 'DOUBLE', 'TRIPLE'], 'height:28px; font-size:12.5px; border:none; background:transparent !important;')}</span>
                    </div>
                </div>

                <!-- 2. CUSTOMER / PO REF / WORK DIRECTION NO / BARCODE STRIP -->
                <div class="ozwd-meta-strip">
                    <div class="ozwd-meta-cell">
                        <div class="ozwd-meta-lbl">CUSTOMER</div>
                        <div class="ozwd-meta-val">${esc(d.customerName)}</div>
                    </div>
                    <div class="ozwd-meta-cell">
                        <div class="ozwd-meta-lbl">ORDER / PO REF</div>
                        <div class="ozwd-meta-val">${esc(d.orderRef)}</div>
                    </div>
                    <div class="ozwd-meta-cell">
                        <div class="ozwd-meta-lbl">WORK DIRECTION NO</div>
                        <div class="ozwd-meta-val ozwd-mono" style="display:flex; align-items:center; gap:7px;">
                            <span>${esc(d.jobNo)}</span>
                            ${d.revisionCount > 0 ? `<span class="ozwd-pill ozwd-pill-amber" style="padding:2px 8px; font-size:11.5px;">REV ${d.revisionCount}</span>` : ''}
                        </div>
                    </div>
                    <div class="ozwd-meta-cell">${barcodeSvg}</div>
                </div>

                ${alertPills.length > 0 ? `
                    <div class="ozwd-alert-bar">
                        ${alertPills.map(a => `<span>${esc(a)}</span>`).join('')}
                    </div>
                ` : ''}

                <!-- 3. 8-CARD HERO KPI STRIP (HIGH-CONTRAST LARGE VALUES) -->
                <div class="ozwd-kpi-grid">
                    <!-- 1. TOTAL WIDTH -->
                    <div class="ozwd-kpi" style="border-top-color:#16a34a; background:#f0fdf4;">
                        <div class="ozwd-kpi-lbl">TOTAL WIDTH</div>
                        <div class="ozwd-kpi-val" style="color:#166534;">
                            ${renderKpiField('otWidth', String(ot.widthMm), 'color:#166534;')}
                            <span class="ozwd-kpi-unit">MM</span>
                        </div>
                    </div>
                    <!-- 2. PROJECTION -->
                    <div class="ozwd-kpi" style="border-top-color:#16a34a; background:#f0fdf4;">
                        <div class="ozwd-kpi-lbl">PROJECTION</div>
                        <div class="ozwd-kpi-val" style="color:#166534;">
                            ${renderKpiField('otProj', String(ot.projMm), 'color:#166534;')}
                            <span class="ozwd-kpi-unit">MM</span>
                        </div>
                    </div>
                    <!-- 3. FRONT HEIGHT -->
                    <div class="ozwd-kpi" style="border-top-color:#2563eb; background:#eff6ff;">
                        <div class="ozwd-kpi-lbl">${ot.isHarbour ? 'POST HEIGHT' : 'FRONT HEIGHT'}</div>
                        <div class="ozwd-kpi-val" style="color:#1e40af;">
                            ${renderKpiField('otFrontHeight', String(ot.frontHeightMm), 'color:#1e40af;')}
                            <span class="ozwd-kpi-unit">MM</span>
                        </div>
                    </div>
                    <!-- 4. BACK HEIGHT -->
                    <div class="ozwd-kpi" style="border-top-color:#2563eb; background:#eff6ff;">
                        <div class="ozwd-kpi-lbl">${ot.isHarbour ? 'TOP HEIGHT' : 'BACK HEIGHT'}</div>
                        <div class="ozwd-kpi-val" style="color:#1e40af;">
                            ${ot.isHarbour ? `<span class="ozwd-kpi-ro" style="color:#1e40af;">${fmtN(ot.topHeightMm)}</span>` : renderKpiField('otBackHeight', String(ot.backHeightMm), 'color:#1e40af;')}
                            <span class="ozwd-kpi-unit">MM</span>
                        </div>
                    </div>
                    <!-- 5. ANGLE -->
                    <div class="ozwd-kpi" style="border-top-color:${ot.checkAngleWarn ? '#dc2626' : '#0284c7'}; background:${ot.checkAngleWarn ? '#fef2f2' : '#f0f9ff'};">
                        <div class="ozwd-kpi-lbl">${ot.isHarbour ? 'ARCH RADIUS' : 'ANGLE'}</div>
                        <div class="ozwd-kpi-val ozwd-mono" style="justify-content:space-between; align-items:baseline;">
                            <span style="font-size:20px; color:${ot.checkAngleWarn ? '#b91c1c' : '#0284c7'};">${ot.isHarbour ? `R${fmtN(ot.radiusMm)}` : `${ot.angleDeg}°`}</span>
                            <span style="font-size:11px; font-weight:800; color:#475569; white-space:nowrap;">${ot.isHarbour ? `H${ot.rafterHeightMm}` : (ot.isHalo ? `REC ${ot.recommendedBackHeight}` : (ot.isIzi ? `${ot.inclPct}%` : `REC ${ot.recommendedAngle}°`))}</span>
                        </div>
                    </div>
                    <!-- 6. MOTOR -->
                    <div class="ozwd-kpi" style="border-top-color:#d97706; background:#fffbeb;">
                        <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
                            <div class="ozwd-kpi-lbl">MOTOR</div>
                            ${canEdit
                                ? renderSelect('otOpSide', ot.opSide, ['LEFT', 'RIGHT'], 'width:auto; font-size:11.5px; color:#0f172a; font-weight:900; background:#fef3c7 !important; border:1px solid #f59e0b; border-radius:4px; padding:1px 5px; height:21px;', 'ozwd-kpi-sel')
                                : `<span style="font-size:11.5px; font-weight:900; color:#0f172a; background:#fef3c7; border:1px solid #f59e0b; border-radius:4px; padding:1px 6px;">${esc(ot.opSide)}</span>`}
                        </div>
                        <div class="ozwd-kpi-val" style="align-items:center; gap:4px; margin-top:4px;">
                            ${canEdit
                                ? `${renderSelect('otMotorBrand', ot.motorBrand, ['SOMFY', 'BECKER', 'ACE', 'OTHER'], 'width:auto; font-size:15.5px; color:#92400e; padding:0 2px;', 'ozwd-kpi-sel')}
                                   <input type="text" class="ozwd-mono" data-wd-field="motorSize" value="${esc(ot.motorSize)}" style="width:52px; font-size:15.5px; font-weight:900; color:#92400e; background:#fef08a; border:1.4px solid #d97706; border-radius:5px; text-align:center; padding:1px 3px; height:28px;">
                                   <span style="font-size:13.5px; font-weight:900; color:#92400e;">NM</span>`
                                : `<span class="ozwd-mono" style="font-size:16.5px; color:#92400e; white-space:nowrap;">${esc(ot.motorBrand)} ${esc(ot.motorSize)}NM</span>`}
                        </div>
                    </div>
                    <!-- 7. LED -->
                    <div class="ozwd-kpi" style="border-top-color:#c026d3; background:#fdf4ff;">
                        <div class="ozwd-kpi-lbl">LED</div>
                        <div class="ozwd-kpi-val" style="font-size:17px;">
                            ${canEdit
                                ? renderSelect('otLedType', ot.ledType, ledTypeOptions.map(v => ({ value: v, label: v.toUpperCase() })), 'font-size:16px; color:#0f172a; font-weight:900;', 'ozwd-kpi-sel')
                                : `<span style="font-size:17px; text-transform:uppercase;">${esc(ot.ledType)}</span>`}
                        </div>
                    </div>
                    <!-- 8. LED CONTROL -->
                    <div class="ozwd-kpi" style="border-top-color:#c026d3; background:#fdf4ff;">
                        <div class="ozwd-kpi-lbl">LED CONTROL</div>
                        <div class="ozwd-kpi-val" style="font-size:17px;">
                            ${canEdit
                                ? renderSelect('otDimmerMode', ot.dimmerMode, ['ON-OFF', 'DIMMER'], 'font-size:16px; color:#0f172a; font-weight:900;', 'ozwd-kpi-sel')
                                : `<span style="font-size:17px;">${esc(ot.hasAnyLed ? ot.dimmerMode : '-')}</span>`}
                        </div>
                    </div>
                </div>

                <!-- 4. MIDDLE 2-COLUMN ROW: HARDWARE DETAILS (Left 64.5%) + POWDER COAT (Right 34.3%) -->
                <div class="ozwd-mid-grid">
                    <!-- LEFT: HARDWARE DETAILS CARD -->
                    <div class="ozwd-card" style="border-color:#f472b6;">
                        <div class="ozwd-card-hdr ozwd-card-hdr-pink">
                            <span>HARDWARE DETAILS</span>
                            <span style="font-size:10.5px; font-weight:800; color:#9d174d;">${ot.isCantilever ? 'CANTILEVER (NO POST)' : (ot.isIzi ? 'iZi INSERT' : (ot.isFreestanding ? 'FREESTANDING' : 'STANDARD FRAME'))}</span>
                        </div>
                        <div class="ozwd-card-body" style="gap:8px; padding:8px 10px;">
                            <!-- HARDWARE ROW 1: OVERHANG | ADD MIDDLE | MID QTY | GUTTER | RAFTER BRACKET -->
                            <div class="ozwd-hw-row">
                                <!-- Overhang Box -->
                                <div class="ozwd-hw-box" style="flex: 1.55;">
                                    <div class="ozwd-hw-col">
                                        <span class="ozwd-hw-lbl">OVER HANG(L/R)</span>
                                        ${renderSelect('otOverhang', ot.overhangYesNo, ['NO', 'YES'], 'width:68px;', 'ozwd-hw-sel')}
                                    </div>
                                    <div class="ozwd-hw-vsep"></div>
                                    <div class="ozwd-hw-col" style="flex:1;">
                                        <span class="ozwd-hw-lbl">LEFT</span>
                                        ${renderHwField('otOverhangLeft', String(ot.overhangLeftMm), 'width:64px;')}
                                    </div>
                                    <span class="ozwd-hw-slash">/</span>
                                    <div class="ozwd-hw-col" style="flex:1;">
                                        <span class="ozwd-hw-lbl">RIGHT</span>
                                        ${renderHwField('otOverhangRight', String(ot.overhangRightMm), 'width:64px;')}
                                    </div>
                                </div>

                                <!-- Add Middle Box -->
                                ${!ot.isHarbour ? `
                                    <div class="ozwd-hw-box" style="flex: 0.62; justify-content:center;">
                                        <div class="ozwd-hw-col">
                                            <span class="ozwd-hw-lbl">ADD MIDDLE</span>
                                            ${renderSelect('otAddMiddleBar', ot.addMiddleBar, ['NO', 'YES'], 'width:66px;', 'ozwd-hw-sel')}
                                        </div>
                                    </div>
                                ` : `
                                    <div class="ozwd-hw-box" style="flex: 0.72; justify-content:center;">
                                        <div class="ozwd-hw-col">
                                            <span class="ozwd-hw-lbl">RADIUS</span>
                                            ${renderSelect('otRadius', String(ot.radiusMm), ['10058', '15634', '35193'], 'width:82px; font-size:12.5px;', 'ozwd-hw-sel')}
                                        </div>
                                    </div>
                                `}

                                <!-- Mid Qty Box -->
                                <div class="ozwd-hw-box" style="flex: 0.44; justify-content:center;">
                                    <div class="ozwd-hw-col">
                                        <span class="ozwd-hw-lbl">MID QTY</span>
                                        <span class="ozwd-hw-big ozwd-mono">${ot.midBarCount}</span>
                                    </div>
                                </div>

                                <!-- Gutter Box (or Model-Specific Equivalent) -->
                                <div class="ozwd-hw-box" style="flex: 0.96; justify-content:center;">
                                    <div class="ozwd-hw-col" style="width:100%;">
                                        ${ot.isIzi ? `
                                            <span class="ozwd-hw-lbl">HANG KIT</span>
                                            ${renderHwField('otHangKitQty', String(ot.hangKitQty), 'width:76px;')}
                                        ` : (ot.isCantilever ? `
                                            <span class="ozwd-hw-lbl">CANTILEVER ROD</span>
                                            ${renderSelect('otCantileverRodSize', String(ot.cantileverRodSize), ['2000', '3000', '4000'], 'width:94px;', 'ozwd-hw-sel')}
                                        ` : (ot.isMuse ? `
                                            <span class="ozwd-hw-lbl">GUTTER CAP</span>
                                            <span class="ozwd-hw-big ozwd-mono" style="font-size:13.5px;">${ot.gutter1Len}×${ot.gutter1Qty}</span>
                                        ` : `
                                            <span class="ozwd-hw-lbl">GUTTER</span>
                                            ${renderSelect('otGutterType', ot.gutterType, ['LED GUTTER', 'K Type'].map(v => ({ value: v, label: v.toUpperCase() })), 'width:100%; min-width:112px;', 'ozwd-hw-sel')}
                                        `))}
                                    </div>
                                </div>

                                <!-- Rafter Bracket Box -->
                                <div class="ozwd-hw-box" style="flex: 1.0; justify-content:center;">
                                    <div class="ozwd-hw-col" style="width:100%;">
                                        ${ot.isIzi ? `
                                            <span class="ozwd-hw-lbl">INSTALL BRK</span>
                                            <span class="ozwd-hw-big ozwd-mono">×${ot.iziInstallBrkQty}</span>
                                        ` : (ot.isCantilever ? `
                                            <span class="ozwd-hw-lbl">RODS / TOP / BOT</span>
                                            <span class="ozwd-hw-big ozwd-mono" style="font-size:14px; color:#5b21b6;">${ot.cantileverBarQty}/${ot.cantileverTopBrkQty}/${ot.cantileverBotBrkQty}</span>
                                        ` : `
                                            <span class="ozwd-hw-lbl">RAFTER BRACKET</span>
                                            ${renderSelect('otBracketType', ot.bracketType, ((ot.isHarbour || ot.isHalo) ? ['U Bracket', 'L Bracket'] : ['U Bracket', 'Special Bracket', 'Large U Bracket', 'L Bracket']).map(v => ({ value: v, label: v.toUpperCase() })), 'width:100%; min-width:116px;', 'ozwd-hw-sel')}
                                        `)}
                                    </div>
                                </div>
                            </div>

                            <!-- HARDWARE ROW 2: MODULE SPLIT (Double/Triple only) | POST BASE (LENGTH / QTY) -->
                            <div class="ozwd-hw-row">
                                ${ot.moduleCount > 1 ? `
                                    <!-- Module Split Box (Double / Triple only) -->
                                    <div class="ozwd-hw-box" style="flex: 1.15;">
                                        <div class="ozwd-hw-col">
                                            <span class="ozwd-hw-lbl">MODULE SPLIT</span>
                                            ${renderSelect('otModuleEven', ot.moduleEven, [{ value: 'YES', label: 'EVEN' }, { value: 'NO', label: 'UNEVEN' }], 'width:94px;', 'ozwd-hw-sel')}
                                        </div>
                                        <div class="ozwd-hw-vsep"></div>
                                        <div class="ozwd-hw-col" style="flex:1;">
                                            <span class="ozwd-hw-lbl">LEFT</span>
                                            ${isUnevenMod
                                                ? renderHwField('otLeftModuleMm', modLeftVal, 'width:76px;')
                                                : `<span class="ozwd-hw-ro" style="width:76px;">${esc(modLeftVal)}</span>`}
                                        </div>
                                        ${ot.moduleCount === 3 ? `
                                            <span class="ozwd-hw-slash">/</span>
                                            <div class="ozwd-hw-col" style="flex:1;">
                                                <span class="ozwd-hw-lbl">MID</span>
                                                ${isUnevenMod
                                                    ? renderHwField('otMidModuleMm', modMidVal, 'width:72px;')
                                                    : `<span class="ozwd-hw-ro" style="width:72px;">${esc(modMidVal)}</span>`}
                                            </div>
                                        ` : ''}
                                        <span class="ozwd-hw-slash">/</span>
                                        <div class="ozwd-hw-col" style="flex:1;">
                                            <span class="ozwd-hw-lbl">RIGHT</span>
                                            ${isUnevenMod
                                                ? renderHwField('otRightModuleMm', modRightVal, 'width:76px;')
                                                : `<span class="ozwd-hw-ro" style="width:76px;">${esc(modRightVal)}</span>`}
                                        </div>
                                    </div>
                                ` : ''}

                                <!-- Post Base Box -->
                                <div class="ozwd-hw-box" style="${ot.moduleCount > 1 ? 'flex: 1.0;' : 'flex: 0 1 48%; min-width: 310px;'}">
                                    ${(ot.isIzi || ot.isCantilever) ? `
                                        <div class="ozwd-hw-col" style="flex:1;">
                                            <span class="ozwd-hw-lbl">FRONT POSTS</span>
                                            <span class="ozwd-hw-big" style="font-size:14px; color:#64748b;">NONE (OVERHEAD)</span>
                                        </div>
                                    ` : `
                                        <div class="ozwd-hw-col">
                                            <span class="ozwd-hw-lbl">POST BASE</span>
                                            ${renderSelect('otPostBaseType', ot.postBaseType, ['CASTING', 'FLAT'], 'width:98px;', 'ozwd-hw-sel')}
                                        </div>
                                        <div class="ozwd-hw-vsep"></div>
                                        <div class="ozwd-hw-col" style="flex:1;">
                                            <span class="ozwd-hw-lbl" title="Post Length Reduce (mm)">LENGTH</span>
                                            ${renderHwField('otPostSizeReduce', String(ot.postSizeReduce), 'width:72px;')}
                                        </div>
                                        <span class="ozwd-hw-slash">/</span>
                                        <div class="ozwd-hw-col" style="flex:1;">
                                            <span class="ozwd-hw-lbl" title="Exclude Post Qty">QTY</span>
                                            ${renderHwField('otPostQtyReduce', String(ot.postQtyReduce), 'width:62px;')}
                                        </div>
                                    `}
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- RIGHT: POWDER COAT CARD -->
                    <div class="ozwd-card" style="border-color:#93c5fd;">
                        <div class="ozwd-card-hdr">
                            <span>POWDER COAT</span>
                            <span style="font-size:10.5px; color:#1e40af;">${esc(d.pcApplied === 'YES' ? ot.pcScope : 'NO PC')}</span>
                        </div>
                        <div class="ozwd-card-body" style="gap:7px; padding:8px 10px;">
                            <!-- Prominent Colour Display Box -->
                            <div class="ozwd-pc-hero">
                                <div style="min-width:0;">
                                    <div style="font-size:9.5px; font-weight:800; color:#64748b; text-transform:uppercase; letter-spacing:0.4px;">COLOUR</div>
                                    <div class="ozwd-pc-hero-sub">${esc(pcHero.prefix)}</div>
                                </div>
                                <div class="ozwd-pc-hero-name">${esc(pcHero.mainColor)}</div>
                            </div>

                            <div class="ozwd-kv">
                                <span class="ozwd-kv-k">POWDER COAT</span>
                                <span class="ozwd-kv-v">
                                    ${renderSelect('pcApplied', d.pcApplied, ['YES', 'NO'], 'width:62px; height:27px; font-size:12.5px;')}
                                    ${renderSelect('otPcScope', ot.pcScope, ['FULL', 'FRAME', 'FABRIC SUPPORT'], 'width:118px; height:27px; font-size:12px;')}
                                </span>
                            </div>
                            <div class="ozwd-kv">
                                <span class="ozwd-kv-k">PC COLOUR</span>
                                <span class="ozwd-kv-v">${renderField('pcColor', d.pcColor, '', 'width:100%; max-width:196px; height:27px; font-size:12px;')}</span>
                            </div>
                            <div class="ozwd-kv">
                                <span class="ozwd-kv-k">PC LOCATION</span>
                                <span class="ozwd-kv-v">${renderField('pcLocation', d.pcLocation, '', 'width:100%; max-width:180px; height:27px; font-size:12.5px;')}</span>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- 5. LOWER 2-COLUMN SECTION: [4-BOX STRIP + PLAN VIEW SVG] (Left 64.5%) + [FABRIC SPEC + REMARKS] (Right 34.3%) -->
                <div class="ozwd-bottom-grid">
                    <!-- LEFT COLUMN -->
                    <div style="display:flex; flex-direction:column;">
                        <!-- 4-BOX SECONDARY HARDWARE & DISPATCH STRIP -->
                        <div class="ozwd-sec-strip">
                            <!-- 1. SIDE RAFTER -->
                            <div class="ozwd-sec-box">
                                <div class="ozwd-sec-hdr" style="background:#1e293b !important;">SIDE RAFTER</div>
                                <div class="ozwd-sec-body">
                                    <div class="ozwd-hw-col">
                                        <span class="ozwd-hw-lbl" style="font-size:9.5px;">LENGTH</span>
                                        ${renderHwField('otSideRafterLen', String(ot.sideRafterLen), 'width:62px; height:28px; font-size:14px;')}
                                    </div>
                                    <span class="ozwd-hw-slash" style="padding-top:12px;">/</span>
                                    <div class="ozwd-hw-col">
                                        <span class="ozwd-hw-lbl" style="font-size:9.5px;">QTY</span>
                                        ${renderHwField('otSideRafterQty', String(ot.sideRafterQty), 'width:46px; height:28px; font-size:14px;')}
                                    </div>
                                </div>
                            </div>

                            <!-- 2. SIDE RAFTER SUPPORT -->
                            <div class="ozwd-sec-box">
                                <div class="ozwd-sec-hdr" style="background:#0f766e !important;">SIDE RAFTER SUPPORT</div>
                                <div class="ozwd-sec-body">
                                    <div class="ozwd-hw-col">
                                        <span class="ozwd-hw-lbl" style="font-size:9.5px;">LENGTH</span>
                                        ${renderHwField('otSideRafterSupportLen', String(ot.sideRafterSupLen), 'width:62px; height:28px; font-size:14px;')}
                                    </div>
                                    <span class="ozwd-hw-slash" style="padding-top:12px;">/</span>
                                    <div class="ozwd-hw-col">
                                        <span class="ozwd-hw-lbl" style="font-size:9.5px;">QTY</span>
                                        ${renderHwField('otSideRafterSupportQty', String(ot.sideRafterSupportQty), 'width:46px; height:28px; font-size:14px;')}
                                    </div>
                                </div>
                            </div>

                            <!-- 3. EXTRA SENSOR -->
                            <div class="ozwd-sec-box">
                                <div class="ozwd-sec-hdr" style="background:#1e3a8a !important;">EXTRA SENSOR</div>
                                <div class="ozwd-sec-body" style="background:#eff6ff; padding:6px 10px;">
                                    ${canEdit
                                        ? `<input type="text" data-wd-field="lfExtraSensor" value="${esc(extraSensorCombined)}" placeholder="-" style="width:100%; border:1px dashed transparent; background:transparent; text-align:center; font-family:inherit; font-size:13.5px; font-weight:900; color:#1e3a8a; outline:none; padding:4px;">`
                                        : `<span style="font-size:13.5px; font-weight:900; color:#1e3a8a; text-align:center;">${esc(extraSensorCombined || '')}</span>`}
                                </div>
                            </div>

                            <!-- 4. DISPATCH -->
                            <div class="ozwd-sec-box">
                                <div class="ozwd-sec-hdr" style="background:#0f766e !important;">DISPATCH</div>
                                <div class="ozwd-sec-body" style="background:#f0fdfa;">
                                    ${renderSelect('dispatchType', d.dispatchType, ['Pick-up', 'Delivery'], 'width:100%; max-width:112px; height:30px; font-size:14px;', 'ozwd-hw-sel')}
                                </div>
                            </div>
                        </div>

                        <!-- PLAN VIEW, MODULE BAYS & FABRIC CUTTING DIAGRAM -->
                        <div class="ozwd-card" style="flex:1; border-color:#93c5fd;">
                            <div class="ozwd-card-hdr">
                                <span>PLAN VIEW, MODULE BAYS &amp; FABRIC CUTTING DIAGRAM</span>
                                <span class="ozwd-mono" style="color:#1d4ed8; font-size:13px;">W ${ot.widthMm} × P ${ot.projMm}</span>
                            </div>
                            <div style="padding:6px 8px; background:#ffffff; flex:1; display:flex; align-items:center;">
                                ${renderOztechTeraPlanSvg(d)}
                            </div>
                        </div>

                        <!-- ALWAYS-VISIBLE EXTRA HARDWARE OPTIONS BAR (Below Plan View) -->
                        <div style="display:flex; flex-wrap:wrap; align-items:center; gap:14px; margin-top:8px; padding:7px 12px; background:#f8fafc; border:1.3px solid #cbd5e1; border-radius:8px; font-size:12px; font-weight:900; color:#334155;">
                            ${ot.isHalo ? `<span style="display:inline-flex; align-items:center; gap:5px;">RADIUS: ${renderSelect('otRadius', String(ot.radiusMm), ['10058', '15634', '35193'], 'width:82px; height:27px; font-size:12.5px;')}</span>` : ''}
                            ${(ot.isHarbour || ot.isHalo) ? `<span style="display:inline-flex; align-items:center; gap:5px;">SIDE RFT BASE: ${renderSelect('otSideRafterBase', ot.harbourSideRafterBase, ['SIDE RAFTER BRACKET', "'U' SIDE RAFTER BRACKET"], 'width:168px; height:27px; font-size:11.5px;')}</span>` : ''}
                            <span style="display:inline-flex; align-items:center; gap:5px;">DBL HANG: ${renderField('otDoubleHangQty', String(ot.doubleHangBracketQty), '', 'width:48px; height:27px; font-size:13px;')}</span>
                            <span style="display:inline-flex; align-items:center; gap:5px;">COUPLING: ${renderSelect('otCouplingProfile', ot.couplingProfile, ['NO', 'YES'], 'width:60px; height:27px; font-size:13px;')}</span>
                            ${!ot.isIzi ? `<span style="display:inline-flex; align-items:center; gap:5px;">EXT TOP SUP: ${renderSelect('otExtraTopSup', String(ot.extraTopSupportLines), ['0', '1', '2'], 'width:50px; height:27px; font-size:13px;')}</span>` : ''}
                            <span style="display:inline-flex; align-items:center; gap:5px;">SPECIAL STOPPER: ${renderSelect('otBackFlapRemove', ot.backFlapRemove, ['NO', 'YES'], 'width:60px; height:27px; font-size:13px;')}</span>
                        </div>
                    </div>

                    <!-- RIGHT COLUMN: FABRIC WELDING & LED SPEC + FACTORY / SITE REMARKS -->
                    <div style="display:flex; flex-direction:column; gap:9px;">
                        <div class="ozwd-card" style="border-color:#93c5fd;">
                            <div class="ozwd-card-hdr">
                                <span>FABRIC WELDING &amp; LED SPEC</span>
                                <span class="ozwd-mono" style="color:#1d4ed8; font-size:12.5px;">${ot.midBarCount} BARS</span>
                            </div>
                            <div class="ozwd-card-body" style="gap:6px; padding:8px 11px;">
                                <!-- Prominent Fabric Green Pill -->
                                <div style="display:flex; flex-direction:column; gap:5px; padding-bottom:7px; border-bottom:1px dashed #cbd5e1;">
                                    <span class="ozwd-kv-k" style="font-size:10.5px;">FABRIC</span>
                                    <div style="display:flex; justify-content:center; padding:2px 0;">
                                        <span class="ozwd-fab-pill">${esc(d.cleanFabricName)}</span>
                                    </div>
                                </div>

                                <div class="ozwd-kv">
                                    <span class="ozwd-kv-k">FABRIC WIDTH</span>
                                    <span class="ozwd-kv-v"><span class="ozwd-badge-info ozwd-mono">${ot.fabricWidth} MM</span></span>
                                </div>
                                <div class="ozwd-kv">
                                    <span class="ozwd-kv-k">FABRIC LENGTH</span>
                                    <span class="ozwd-kv-v"><span class="ozwd-badge-info ozwd-mono">${ot.fabricLength} MM</span></span>
                                </div>
                                <div class="ozwd-kv">
                                    <span class="ozwd-kv-k">${ot.isHarbour ? 'CREST / GAPS' : 'TOP / MID / BOT GAP'}</span>
                                    <span class="ozwd-kv-v ozwd-mono" style="font-size:${ot.isHarbour ? '11px' : '14.5px'};">${ot.isHarbour ? `${ot.fabGapTop} / ${ot.fabGapMid} · [${esc(ot.harbourCenterPattern)}]` : `${ot.fabGapTop} / ${ot.fabGapMid} / ${ot.fabGapBottom} MM`}</span>
                                </div>
                                <div class="ozwd-kv">
                                    <span class="ozwd-kv-k">LED POSITIONS</span>
                                    <span class="ozwd-kv-v ozwd-mono" style="color:#c2410c; font-size:15px;">${esc(ot.ledPosText)}</span>
                                </div>
                            </div>
                        </div>

                        <div class="ozwd-card" style="flex:1; border-color:#f59e0b;">
                            <div class="ozwd-card-hdr" style="background:#fef3c7 !important; border-bottom-color:#f59e0b;">
                                <span>FACTORY / SITE REMARKS</span>
                            </div>
                            <div style="background:#fefce8; flex:1; padding:6px 10px; display:flex;">
                                ${canEdit
                                    ? `<textarea class="gswd-remarks-area" style="min-height:100px; font-size:14px; font-weight:800; color:#0f172a; line-height:1.4;" data-wd-field="remarks" placeholder="Enter factory / installation remarks...">${esc(d.remarks)}</textarea>`
                                    : `<div class="gswd-remarks-area" style="min-height:100px; white-space:pre-wrap; text-align:left; font-size:14px; font-weight:800; color:#0f172a; line-height:1.4;">${esc(d.remarks)}</div>`
                                }
                            </div>
                        </div>
                    </div>
                </div>

                ${(Array.isArray(d.revisions) && d.revisions.length > 0) ? `
                    <div class="ozwd-card" style="margin-top:8px; border-color:#f59e0b;">
                        <div class="ozwd-card-hdr" style="background:#fef3c7 !important; color:#92400e; border-bottom-color:#f59e0b;">
                            <span>REVISION HISTORY (MODIFIED AFTER ISSUE)</span>
                            <span>${d.revisions.length} REVISION${d.revisions.length > 1 ? 'S' : ''}</span>
                        </div>
                        <table class="ozwd-tbl">
                            <tr>
                                <th style="width:9%;">REV</th>
                                <th style="width:18%;">DATE / TIME</th>
                                <th style="width:15%;">MODIFIED BY</th>
                                <th style="width:58%; text-align:left; padding-left:8px;">CHANGED DETAILS</th>
                            </tr>
                            ${d.revisions.map(rv => `
                                <tr>
                                    <td class="ozwd-mono" style="font-weight:900; color:#b45309;">REV ${esc(rv.rev_no)}</td>
                                    <td class="ozwd-mono" style="font-size:11px;">${esc(rv.revised_at || '-')}</td>
                                    <td style="font-weight:800;">${esc(rv.revised_by || '-')}</td>
                                    <td style="text-align:left; font-size:11.5px; padding-left:8px;">${esc((rv.changes || []).join(' · ') || '-')}</td>
                                </tr>
                            `).join('')}
                        </table>
                    </div>
                ` : ''}
            </div>
        `;
    }

    function renderOztechTeraPage2Html(d) {
        const ot = d.oztechTera;
        const left = ot.profileLeft || [];
        const right = ot.profileRight || [];
        const rowCount = Math.max(left.length, right.length);
        const qtyMult = Math.max(1, Number(d.qty) || 1);
        const fmtN = (n) => Number(n || 0).toLocaleString();

        const renderCellGroup = (it, idxNum, isRightCol = false) => {
            const sepCls = isRightCol ? 'ozwd-col-sep' : '';
            if (!it) {
                return `<td class="${sepCls}"></td><td></td><td></td><td></td><td></td><td></td>`;
            }
            const rawQty = it.qty;
            const isZero = rawQty === 0 || rawQty === '0' || rawQty === '';
            const dispQty = (typeof rawQty === 'number' && !isZero)
                ? (qtyMult > 1 ? `${rawQty * qtyMult}` : String(rawQty))
                : (qtyMult > 1 && rawQty && !isZero ? `${rawQty} ×${qtyMult}` : String(rawQty ?? '0'));
            const dispLen = it.len !== '' && it.len !== null && it.len !== undefined && it.len !== 0
                ? (typeof it.len === 'number' ? fmtLfMm(it.len) : String(it.len))
                : (isZero ? '-' : '');
            const coatBadge = (!isZero && it.coating === 'YES')
                ? `<span class="ozwd-pc-yes">PC</span>`
                : `<span style="color:#cbd5e1; font-weight:700; font-size:9.5px;">-</span>`;
            const mutedCls = isZero ? 'ozwd-muted' : '';
            const codeSpanHtml = it.code
                ? (it.codeBase
                    ? `<span class="ozwd-mono" style="color:#475569;" data-wd-oz-code-base="${esc(it.codeBase)}" data-wd-oz-code-len="${esc(String(it.len ?? ''))}" data-wd-oz-code-color="${esc(d.pcColor || '')}">${esc(it.code)}</span>`
                    : `<span class="ozwd-mono" style="color:#475569;">${esc(it.code)}</span>`)
                : '';
            const subLineParts = [
                codeSpanHtml,
                (it.sub && !isZero) ? `<span>${esc(it.sub)}</span>` : ''
            ].filter(Boolean);
            return `
                <td class="${sepCls} ozwd-mono ${mutedCls}" style="font-weight:800; font-size:10px; color:#64748b;">${idxNum}</td>
                ${renderOztechItemThumbTd(it, 'PROFILE', isZero)}
                <td class="${mutedCls}" style="text-align:left; padding-left:6px; font-weight:800; font-size:10.5px;">
                    ${esc(it.name)}${subLineParts.length > 0 ? `<div style="font-size:8.6px; font-weight:700; color:#2563eb; margin-top:1px;">${subLineParts.join(' · ')}</div>` : ''}
                </td>
                <td class="${isZero ? mutedCls : 'ozwd-len-cell'}">${esc(dispLen)}</td>
                <td class="${mutedCls}">
                    ${isZero ? `<span style="color:#cbd5e1; font-size:10px;">0</span>` : `<span class="ozwd-qty-pill">${esc(dispQty)}</span>`}
                </td>
                <td class="${mutedCls}">${coatBadge}</td>
            `;
        };

        let rowsHtml = '';
        for (let i = 0; i < rowCount; i++) {
            rowsHtml += `
                <tr style="height:29px;">
                    ${renderCellGroup(left[i], i + 1, false)}
                    ${renderCellGroup(right[i], rowCount + i + 1, true)}
                </tr>
            `;
        }

        const rafterSeriesLbl = ot.isHalo
            ? `HALO ${ot.haloRafterType} (R=${ot.radiusMm})`
            : (ot.isHarbour
                ? `HARBOUR ${ot.harbourRafterType} (R=${ot.radiusMm})`
                : (ot.isMuse ? 'MUSE 80×125' : (ot.isIzi ? 'iZi' : (ot.isAristoRafter ? 'ARISTO 80×155' : 'TERA 80×125'))));

        const tile2Title = ot.isIzi ? 'MOUNTING / PROJ' : (ot.isCantilever ? 'CANTILEVER RODS' : (ot.isHarbour ? 'DUAL GUTTER' : (ot.isMuse ? 'GUTTER CAP 160×160' : 'FRONT GUTTER')));
        const tile2Val = ot.isIzi
            ? `${esc(ot.iziProjectionType)} (${ot.iziProjDeduct}MM)`
            : (ot.isCantilever
                ? `${fmtN(ot.cantileverRodSize)}MM × ${ot.cantileverBarQty * qtyMult}`
                : `${fmtN(ot.gutter1Len)}MM × ${ot.gutter1Qty * qtyMult}${ot.gutter2Qty ? ` + ${fmtN(ot.gutter2Len)}MM` : ''}`);
        const tile2Sub = ot.isIzi
            ? `INSTALL BRK ×${ot.iziInstallBrkQty * qtyMult} · HANG KIT ×${ot.hangKitQty * qtyMult}`
            : (ot.isCantilever
                ? `TOP BRK ×${ot.cantileverTopBrkQty * qtyMult} · BOT BRK ×${ot.cantileverBotBrkQty * qtyMult}`
                : `${esc(ot.gutterType)} · ${esc(ot.effectiveConnectorBracketLabel)}`);

        const tile3Title = ot.isFreestanding ? 'FRONT & BACK POSTS' : (ot.isHarbour ? 'COLUMNS (FRONT + REAR)' : 'FRONT COLUMNS');
        const tile3Val = (ot.isIzi || ot.isCantilever)
            ? 'NONE (OVERHEAD)'
            : `${fmtN(ot.frontPostLen)}MM × ${ot.frontPostQty * qtyMult}`;
        const tile3Sub = ot.isFreestanding
            ? `BACK 100×100: ${fmtN(ot.backPostLen)}MM × ${ot.backPostQty * qtyMult}`
            : (ot.isHarbour
                ? `${esc(ot.postBaseType)} BASE · TOP H ${fmtN(ot.topHeightMm)}MM`
                : ((ot.isIzi || ot.isCantilever) ? 'NO FRONT FRAME' : `${esc(ot.postBaseType)} BASE · BH ${ot.backHeightMm} / FH ${ot.frontHeightMm}`));

        return `
            <div class="ozwd-sheet" data-gswd-page="2">
                <!-- TOP DARK BANNER -->
                <div class="ozwd-banner">
                    <div>
                        <div class="ozwd-banner-title">${esc(ot.systemTitle)} — PROFILES CUTTING LIST</div>
                        <div class="ozwd-banner-sub">CUSTOMER: ${esc(d.customerName)} · W ${ot.widthMm} × P ${ot.projMm} · ${qtyMult} SET${qtyMult > 1 ? 'S' : ''} · PAGE 2 OF 4</div>
                    </div>
                    <div class="ozwd-banner-right">
                        <span class="ozwd-pill ozwd-pill-sky ozwd-mono">${esc(d.jobNo)}</span>
                        <span class="ozwd-pill ozwd-pill-amber">${esc(d.pcColor)} · PC ${esc(d.pcApplied)} (${esc(ot.pcScope)})</span>
                    </div>
                </div>

                <!-- 4-TILE HERO CUTTING SUMMARY -->
                <div class="ozwd-callout-grid">
                    <div class="ozwd-callout" style="border-left-color:#2563eb;">
                        <div class="ozwd-callout-lbl">CONVEYOR RAFTER</div>
                        <div class="ozwd-callout-val ozwd-mono">${fmtN(ot.rafterLen)}MM × ${ot.rafterQty * qtyMult}</div>
                        <div class="ozwd-callout-sub">${esc(rafterSeriesLbl)}</div>
                    </div>
                    <div class="ozwd-callout" style="border-left-color:#0f766e;">
                        <div class="ozwd-callout-lbl">${tile2Title}</div>
                        <div class="ozwd-callout-val ozwd-mono">${tile2Val}</div>
                        <div class="ozwd-callout-sub">${tile2Sub}</div>
                    </div>
                    <div class="ozwd-callout" style="border-left-color:#4f46e5;">
                        <div class="ozwd-callout-lbl">${tile3Title}</div>
                        <div class="ozwd-callout-val ozwd-mono">${tile3Val}</div>
                        <div class="ozwd-callout-sub">${tile3Sub}</div>
                    </div>
                    <div class="ozwd-callout" style="border-left-color:#d97706;">
                        <div class="ozwd-callout-lbl">WEIGHT BAR &amp; MID BARS</div>
                        <div class="ozwd-callout-val ozwd-mono">WB ${fmtN(ot.weightBarLen)}MM · ${ot.midBarCount} BARS</div>
                        <div class="ozwd-callout-sub">GAP ${ot.midBarGap}MM · LED: ${esc(ot.ledType)}${ot.hasMidLed ? ` (${ot.ledLines}L)` : ''}</div>
                    </div>
                </div>

                <!-- 2-COLUMN CUTTING TABLE WITH PROFILE THUMBNAIL IMAGE -->
                <table class="ozwd-tbl">
                    <tr>
                        <th style="width:2.8%;">NO</th>
                        <th style="width:5.2%;">IMAGE</th>
                        <th style="width:22.5%; text-align:left; padding-left:6px;">PROFILE DESCRIPTION</th>
                        <th style="width:9.5%; text-align:right; padding-right:8px;">CUT (MM)</th>
                        <th style="width:5.5%;">QTY</th>
                        <th style="width:4.5%;">PC</th>
                        <th class="ozwd-col-sep" style="width:2.8%;">NO</th>
                        <th style="width:5.2%;">IMAGE</th>
                        <th style="width:22.5%; text-align:left; padding-left:6px;">PROFILE DESCRIPTION</th>
                        <th style="width:9.5%; text-align:right; padding-right:8px;">CUT (MM)</th>
                        <th style="width:5.5%;">QTY</th>
                        <th style="width:4.5%;">PC</th>
                    </tr>
                    ${rowsHtml}
                </table>

                ${ot.isFreestanding ? `
                    <div style="margin-top:6px; padding:5px 10px; border:1.2px solid #0f766e; border-radius:4px; background:#f0fdfa; font-size:10.5px; font-weight:800; color:#115e59;">
                        FREESTANDING STEEL FRAME (100×100): BACK POSTS ${fmtN(ot.backPostLen)}MM × ${ot.backPostQty * qtyMult} · BACK BEAMS ${(ot.backBeams || []).filter(b => b.qty > 0).map(b => `${fmtN(b.len)}MM`).join(' + ')}
                    </div>
                ` : ''}
            </div>
        `;
    }

    function renderOztechTeraPage3Html(d) {
        const ot = d.oztechTera;
        const left = ot.partLeft || [];
        const right = ot.partRight || [];
        const rowCount = Math.max(left.length, right.length);
        const qtyMult = Math.max(1, Number(d.qty) || 1);
        const fmtN = (n) => Number(n || 0).toLocaleString();

        const renderPartGroup = (it, isRightCol = false) => {
            const sepCls = isRightCol ? 'ozwd-col-sep' : '';
            if (!it) return `<td class="${sepCls}"></td><td></td><td></td><td></td><td></td>`;
            const rawQty = it.qty;
            const isZero = rawQty === 0 || rawQty === '0' || rawQty === '';
            const dispQty = (typeof rawQty === 'number' && !isZero)
                ? (qtyMult > 1 ? `${rawQty * qtyMult}` : String(rawQty))
                : String(rawQty ?? '0');
            const coatBadge = (!isZero && it.coating === 'YES')
                ? `<span class="ozwd-pc-yes">PC</span>`
                : `<span style="color:#cbd5e1; font-weight:700; font-size:9.5px;">-</span>`;
            const mutedCls = isZero ? 'ozwd-muted' : '';
            const pairedStr = (Array.isArray(it.pairedCodes) && it.pairedCodes.length > 0)
                ? ` <span style="color:#0369a1;">(+ ${it.pairedCodes.map(c => esc(c)).join(', ')})</span>`
                : '';
            const codeLineHtml = it.code
                ? `<div class="ozwd-mono" style="font-size:8.6px; font-weight:700; color:#475569; margin-top:1px;">${esc(it.code)}${pairedStr}</div>`
                : '';
            return `
                ${renderOztechItemThumbTd(it, 'PART', isZero, sepCls)}
                <td class="${mutedCls}" style="text-align:left; padding-left:6px; font-weight:800; font-size:11px;">
                    ${esc(it.name)}${codeLineHtml}
                </td>
                <td class="ozwd-mono ${mutedCls}" style="font-weight:800; font-size:10.5px; color:#1e40af;">${esc(it.size || '')}</td>
                <td class="${mutedCls}">
                    ${isZero ? `<span style="color:#cbd5e1; font-size:10.5px;">0</span>` : `<span class="ozwd-qty-pill">${esc(dispQty)}</span>`}
                </td>
                <td class="${mutedCls}">${coatBadge}</td>
            `;
        };

        let rowsHtml = '';
        for (let i = 0; i < rowCount; i++) {
            rowsHtml += `
                <tr style="height:26px;">
                    ${renderPartGroup(left[i], false)}
                    ${renderPartGroup(right[i], true)}
                </tr>
            `;
        }

        return `
            <div class="ozwd-sheet" data-gswd-page="3">
                <!-- TOP DARK BANNER -->
                <div class="ozwd-banner">
                    <div>
                        <div class="ozwd-banner-title">${esc(ot.systemTitle)} — ACCESSORIES, MOTOR &amp; LED BOM</div>
                        <div class="ozwd-banner-sub">CUSTOMER: ${esc(d.customerName)} · ${esc(ot.effectiveConnectorBracketLabel)} · ${qtyMult} SET${qtyMult > 1 ? 'S' : ''} · PAGE 3 OF 4</div>
                    </div>
                    <div class="ozwd-banner-right">
                        <span class="ozwd-pill ozwd-pill-sky ozwd-mono">${esc(d.jobNo)}</span>
                        <span class="ozwd-pill ozwd-pill-amber ozwd-mono">⚡ ${esc(ot.motorBrand)} ${esc(ot.motorSize)}NM (${esc(ot.opSide)})</span>
                    </div>
                </div>

                <!-- 4-TILE CRITICAL HARDWARE & ELECTRICAL CALLOUTS -->
                <div class="ozwd-callout-grid">
                    <div class="ozwd-callout" style="border-left-color:#d97706; background:#fffbeb !important;">
                        <div class="ozwd-callout-lbl">MOTORBOX</div>
                        <div class="ozwd-callout-val ozwd-mono">${esc(ot.motorBrand)} ${esc(ot.motorSize)}NM × ${ot.isDualMotor ? 2 * qtyMult : qtyMult}</div>
                        <div class="ozwd-callout-sub">OP SIDE: ${esc(ot.opSide)} · ${ot.isDualMotor ? 'DUAL MOTOR' : 'SINGLE MOTOR'}</div>
                    </div>
                    <div class="ozwd-callout" style="border-left-color:#2563eb;">
                        <div class="ozwd-callout-lbl">DRIVE BELT</div>
                        <div class="ozwd-callout-val ozwd-mono">${fmtN(ot.beltSize)}MM × ${ot.rafterQty * qtyMult}</div>
                        <div class="ozwd-callout-sub">${esc(ot.beltName)}</div>
                    </div>
                    <div class="ozwd-callout" style="border-left-color:#0f766e;">
                        <div class="ozwd-callout-lbl">TOP COVER &amp; SCREWS</div>
                        <div class="ozwd-callout-val ozwd-mono">${fmtN(ot.topCoverSize)}MM × ${ot.topCoverQty * qtyMult}</div>
                        <div class="ozwd-callout-sub">GASKET SCREWS: ${ot.topCoverScrewsQty * qtyMult} EA</div>
                    </div>
                    <div class="ozwd-callout" style="border-left-color:${ot.midLedDriverWarn480 ? '#dc2626' : (ot.hasAnyLed ? '#f59e0b' : '#94a3b8')}; background:${ot.midLedDriverWarn480 ? '#fef2f2' : '#f8fafc'} !important;">
                        <div class="ozwd-callout-lbl">LED DRIVER &amp; POSITIONS</div>
                        <div class="ozwd-callout-val ozwd-mono" style="color:${ot.midLedDriverWarn480 ? '#b91c1c' : '#0f172a'};">${ot.hasMidLed ? esc(ot.midLedDriverSpec) : (ot.hasGutterLed ? esc(ot.gutterLedDriverSpec) : 'NO LED')}</div>
                        <div class="ozwd-callout-sub">${ot.hasMidLed ? `BARS [${esc(ot.ledPosText)}] · ${esc(ot.dimmerMode)}` : (ot.hasGutterLed ? `GUTTER LED (${ot.gutterLedWatt}W)` : 'NO LIGHTING')}</div>
                    </div>
                </div>

                ${ot.midLedDriverWarn480 ? `
                    <div class="ozwd-alert-bar" style="margin-top:0; margin-bottom:7px;">
                        <span>⚠ OVER 480W MAXI LED DRIVER: FABRIC WORKER MUST MAKE BOTH LED WIRES IN FABRIC</span>
                    </div>
                ` : ''}

                <!-- 2-COLUMN PARTS PACKING TABLE WITH PART THUMBNAIL IMAGE -->
                <table class="ozwd-tbl">
                    <tr>
                        <th style="width:5.5%;">IMAGE</th>
                        <th style="width:24.5%; text-align:left; padding-left:6px;">ACCESSORY / HARDWARE</th>
                        <th style="width:10.5%;">SIZE / SPEC</th>
                        <th style="width:5.5%;">QTY</th>
                        <th style="width:4%;">PC</th>
                        <th class="ozwd-col-sep" style="width:5.5%;">IMAGE</th>
                        <th style="width:24.5%; text-align:left; padding-left:6px;">ACCESSORY / HARDWARE</th>
                        <th style="width:10.5%;">SIZE / SPEC</th>
                        <th style="width:5.5%;">QTY</th>
                        <th style="width:4%;">PC</th>
                    </tr>
                    ${rowsHtml}
                </table>

                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; margin-top:7px; padding:5px 10px; border:1.2px solid #94a3b8; border-radius:4px; background:#f8fafc; font-size:10.5px; font-weight:800; color:#334155;">
                    <span>PACKED BY: ______________________</span>
                    <span>DATE: ____ / ____ / 202__</span>
                    <span><span class="ozwd-chk-box" style="margin-right:4px;"></span> ALL KITS, BELTS, MOTOR &amp; LED DRIVERS VERIFIED</span>
                </div>
            </div>
        `;
    }

    function renderOztechTeraPage4Html(d) {
        const ot = d.oztechTera;
        const qtyMult = Math.max(1, Number(d.qty) || 1);
        const rawPcItems = (ot && Array.isArray(ot.pcItems)) ? ot.pcItems : [];
        const expanded = rawPcItems.map(it => {
            const numQty = Number(it.qty);
            const finalQty = (!isNaN(numQty) && numQty > 0)
                ? String(numQty * qtyMult)
                : (qtyMult > 1 ? `${it.qty} (×${qtyMult})` : String(it.qty || ''));
            return { item: it.item, len: it.len || '', qty: finalQty };
        });
        const minRowsPerCol = Math.max(10, Math.ceil(expanded.length / 2));
        const leftRows = [];
        const rightRows = [];
        for (let i = 0; i < minRowsPerCol; i++) {
            const lItem = expanded[i];
            leftRows.push({ no: i + 1, item: lItem ? lItem.item : '', len: lItem ? lItem.len : '', qty: lItem ? lItem.qty : '' });
            const rItem = expanded[minRowsPerCol + i];
            rightRows.push({ no: minRowsPerCol + i + 1, item: rItem ? rItem.item : '', len: rItem ? rItem.len : '', qty: rItem ? rItem.qty : '' });
        }

        return `
            <div class="ozwd-sheet" data-gswd-page="4">
                <!-- TOP DARK BANNER -->
                <div class="ozwd-banner">
                    <div style="display:flex; align-items:center; gap:10px;">
                        <div style="width:32px; height:32px; border-radius:6px; background:#2563eb; color:#fff; font-weight:900; font-size:14px; display:flex; align-items:center; justify-content:center;">GS</div>
                        <div>
                            <div class="ozwd-banner-title">${esc(d.pcOrderTitle)} — POWDER COATING ORDER</div>
                            <div class="ozwd-banner-sub">GS WORLD PTY LTD · OFFICIAL SUBCONTRACTOR COATING SHEET · PAGE 4 OF 4</div>
                        </div>
                    </div>
                    <div class="ozwd-banner-right">
                        <span class="ozwd-pill ozwd-pill-sky ozwd-mono">${esc(d.jobNo)}</span>
                        <span class="ozwd-pill ozwd-pill-amber">SCOPE: ${esc(ot.pcScope)}</span>
                    </div>
                </div>

                <!-- CLEAN COATING ORDER METADATA STRIP -->
                <div class="ozwd-meta-strip" style="grid-template-columns: 1fr 1.6fr 1.2fr 1.6fr 0.9fr; margin-bottom:8px;">
                    <div class="ozwd-meta-cell">
                        <div class="ozwd-meta-lbl">DATE</div>
                        <div class="ozwd-meta-val ozwd-mono">${esc(d.dateStr)}</div>
                    </div>
                    <div class="ozwd-meta-cell">
                        <div class="ozwd-meta-lbl">TO (COATER / LOCATION)</div>
                        <div class="ozwd-meta-val">${esc(d.pcLocation)}</div>
                    </div>
                    <div class="ozwd-meta-cell">
                        <div class="ozwd-meta-lbl">JOB NUMBER</div>
                        <div class="ozwd-meta-val ozwd-mono" style="color:#1d4ed8; font-size:14px;">${esc(d.jobNo)}</div>
                    </div>
                    <div class="ozwd-meta-cell" style="background:#fefce8;">
                        <div class="ozwd-meta-lbl">POWDER COAT COLOUR</div>
                        <div class="ozwd-meta-val" style="font-size:14px;">${esc(d.pcColor)}</div>
                    </div>
                    <div class="ozwd-meta-cell" style="align-items:center; background:#f8fafc;">
                        <div class="ozwd-meta-lbl">TOTAL LINES</div>
                        <div class="ozwd-meta-val ozwd-mono">${expanded.length} ITEMS</div>
                    </div>
                </div>

                ${expanded.length === 0 ? `
                    <div style="border:1.5px dashed #94a3b8; border-radius:6px; padding:28px; text-align:center; background:#f8fafc; font-weight:900; font-size:14px; color:#475569; margin-bottom:10px;">
                        NO POWDER COATING ITEMS (POWDER COAT = ${esc(d.pcApplied)})
                    </div>
                ` : `
                    <table class="ozwd-tbl">
                        <tr>
                            <th style="width:3.5%;">NO</th>
                            <th style="width:25%; text-align:left; padding-left:6px;">ITEM DESCRIPTION</th>
                            <th style="width:9%; text-align:right; padding-right:8px;">LENGTH</th>
                            <th style="width:5.5%;">QTY</th>
                            <th style="width:7%;">REMARK</th>
                            <th class="ozwd-col-sep" style="width:3.5%;">NO</th>
                            <th style="width:25%; text-align:left; padding-left:6px;">ITEM DESCRIPTION</th>
                            <th style="width:9%; text-align:right; padding-right:8px;">LENGTH</th>
                            <th style="width:5.5%;">QTY</th>
                            <th style="width:7%;">REMARK</th>
                        </tr>
                        ${leftRows.map((lr, idx) => {
                            const rr = rightRows[idx];
                            const hasL = Boolean(lr.item);
                            const hasR = Boolean(rr.item);
                            return `
                                <tr style="height:25px;">
                                    <td class="ozwd-mono" style="color:#64748b; font-size:10px; font-weight:800;">${lr.no}</td>
                                    <td style="text-align:left; padding-left:6px; font-weight:800; font-size:10.5px;">${esc(lr.item)}</td>
                                    <td class="${hasL ? 'ozwd-len-cell' : ''}" style="font-size:11.5px;">${esc(lr.len)}</td>
                                    <td>${hasL ? `<span class="ozwd-qty-pill">${esc(lr.qty)}</span>` : ''}</td>
                                    <td></td>
                                    <td class="ozwd-col-sep ozwd-mono" style="color:#64748b; font-size:10px; font-weight:800;">${rr.no}</td>
                                    <td style="text-align:left; padding-left:6px; font-weight:800; font-size:10.5px;">${esc(rr.item)}</td>
                                    <td class="${hasR ? 'ozwd-len-cell' : ''}" style="font-size:11.5px;">${esc(rr.len)}</td>
                                    <td>${hasR ? `<span class="ozwd-qty-pill">${esc(rr.qty)}</span>` : ''}</td>
                                    <td></td>
                                </tr>
                            `;
                        }).join('')}
                    </table>
                `}

                <div style="display:flex; justify-content:space-between; align-items:flex-end; flex-wrap:wrap; gap:14px; margin-top:12px; padding-top:10px; border-top:1.5px solid #cbd5e1;">
                    <div style="text-align:left;">
                        <div style="font-size:13.5px; font-weight:900; color:#0f172a;">GS World Pty Ltd</div>
                        <div style="font-size:10.5px; color:#475569; margin-top:2px;">40 Harley Crescent Condell Park NSW 2200 · Phone: 9791-1533 · Fax: 9791-9433 · Email: admin@gsworld.com.au</div>
                    </div>
                    <div style="display:flex; gap:20px; font-weight:800; font-size:11.5px; color:#0f172a;">
                        <div>SIGNATURE <span style="display:inline-block; width:165px; border-bottom:1.5px solid #0f172a; margin-left:6px;"></span></div>
                        <div>PICK UP <span style="display:inline-block; width:165px; border-bottom:1.5px solid #0f172a; margin-left:6px;"></span></div>
                    </div>
                </div>
            </div>
        `;
    }

    const WD_HANDOFF_STORAGE_KEY = 'gsworld_wd_handoff_map_v1';

    function writeWorkDirectionHandoff(job, order = null, itemObj = null) {
        if (!job) return '';
        const key = String(job.job_no || job.id || '').trim().toUpperCase();
        if (!key) return '';
        try {
            let map = {};
            try {
                const raw = localStorage.getItem(WD_HANDOFF_STORAGE_KEY);
                if (raw) map = JSON.parse(raw) || {};
            } catch (_) {
                map = {};
            }
            map[key] = {
                job,
                order: order || null,
                itemObj: itemObj || null,
                ts: Date.now()
            };
            // Keep at most 12 recent Work Direction handoffs so localStorage stays compact
            const entries = Object.entries(map).sort((a, b) => (Number(b[1]?.ts) || 0) - (Number(a[1]?.ts) || 0));
            const trimmed = {};
            entries.slice(0, 12).forEach(([k, v]) => { trimmed[k] = v; });
            localStorage.setItem(WD_HANDOFF_STORAGE_KEY, JSON.stringify(trimmed));
        } catch (_) {}
        return key;
    }

    function readWorkDirectionHandoff(jobNoOrId) {
        const key = String(jobNoOrId || '').trim().toUpperCase();
        if (!key) return null;
        try {
            const raw = localStorage.getItem(WD_HANDOFF_STORAGE_KEY);
            if (!raw) return null;
            const map = JSON.parse(raw) || {};
            return map[key] || null;
        } catch (_) {
            return null;
        }
    }

    function persistJobOverrides(job, patch) {
        if (!job || !patch) return;
        if (!canCurrentUserEditWorkDirection()) return;
        if (!job.wd_overrides || typeof job.wd_overrides !== 'object') {
            job.wd_overrides = {};
        }
        const sanitizedPatch = {};
        Object.entries(patch).forEach(([k, v]) => {
            sanitizedPatch[k] = typeof v === 'string' ? stripPriceInfo(v) : v;
        });
        Object.assign(job.wd_overrides, sanitizedPatch);
        job.updated_at = new Date().toISOString();

        // Update all localStorage job collections + ERPState so main ERP and standalone tabs stay in sync
        const matchJob = (j) => j && ((job.id && j.id === job.id) || (job.job_no && j.job_no === job.job_no));
        if (window.ERPState && Array.isArray(window.ERPState.jobs)) {
            const stateIdx = window.ERPState.jobs.findIndex(matchJob);
            if (stateIdx !== -1) {
                window.ERPState.jobs[stateIdx].wd_overrides = job.wd_overrides;
                window.ERPState.jobs[stateIdx].updated_at = job.updated_at;
                try { window.ERPState.saveAll({ source: 'work-direction-override', silentUi: true }); } catch (_) {}
            }
        }
        ['gsworld_erp_jobs_v1', 'gsworld_erp_jobs_v2', 'gsworld_jobs'].forEach(storageKey => {
            try {
                const raw = localStorage.getItem(storageKey);
                if (!raw) {
                    if (storageKey === 'gsworld_erp_jobs_v1') {
                        localStorage.setItem(storageKey, JSON.stringify([job]));
                    }
                    return;
                }
                const list = JSON.parse(raw);
                if (!Array.isArray(list)) return;
                const idx = list.findIndex(matchJob);
                if (idx !== -1) {
                    list[idx].wd_overrides = job.wd_overrides;
                    list[idx].updated_at = job.updated_at;
                    localStorage.setItem(storageKey, JSON.stringify(list));
                } else if (storageKey === 'gsworld_erp_jobs_v1') {
                    list.unshift(job);
                    localStorage.setItem(storageKey, JSON.stringify(list));
                }
            } catch (_) {}
        });

        // Also update handoff snapshot & push snapshot to Supabase asynchronously
        try {
            const existingHandoff = readWorkDirectionHandoff(job.job_no || job.id);
            writeWorkDirectionHandoff(job, existingHandoff?.order || null, existingHandoff?.itemObj || null);
        } catch (_) {}
        try {
            const sb = getWorkDirectionSupabaseClient();
            if (sb) {
                const allJobs = (window.ERPState && typeof window.ERPState.getJobs === 'function')
                    ? window.ERPState.getJobs()
                    : JSON.parse(localStorage.getItem('gsworld_erp_jobs_v1') || '[]');
                if (Array.isArray(allJobs) && allJobs.length > 0) {
                    sb.from('erp_settings').upsert({
                        setting_key: 'jobs_full_snapshot_v1',
                        setting_value: { jobs: allJobs, updated_at: new Date().toISOString() },
                        updated_at: new Date().toISOString()
                    }, { onConflict: 'setting_key' }).then(() => {}).catch(() => {});
                }
            }
        } catch (_) {}
    }

    function openPrintWindow(htmlPagesContent, jobNo) {
        const w = window.open('', '_blank', 'width=1180,height=840');
        if (!w) {
            window.print();
            return;
        }
        w.document.open();
        w.document.write(`<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <title>WORK DIRECTION — ${esc(jobNo)}</title>
    <style>
        @page { size: A4 landscape; margin: 8mm; }
        * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
        body { margin: 0; padding: 0; background: #fff; font-family: 'Calibri', 'Segoe UI', Arial, sans-serif; }
    </style>
    ${getSheetStyles()}
</head>
<body>
    <div class="gswd-wrap">${htmlPagesContent}</div>
    <script>
        window.onload = function() {
            setTimeout(function() { window.focus(); window.print(); }, 180);
        };
    <\/script>
</body>
</html>`);
        w.document.close();
    }

    function renderWorkDirectionPagesHtml(d, activeTab, canEdit) {
        if (d.isLouvreFlex && d.louvreFlex) {
            if (activeTab === '1') return renderLouvreFlexPage1Html(d, canEdit);
            if (activeTab === '2') return renderLouvreFlexPage2Html(d);
            if (activeTab === '3') return renderLouvreFlexPage3Html(d);
            if (activeTab === '4') return renderLouvreFlexPage4Html(d);
            return renderLouvreFlexPage1Html(d, canEdit)
                + renderLouvreFlexPage2Html(d)
                + renderLouvreFlexPage3Html(d)
                + renderLouvreFlexPage4Html(d);
        }
        if (d.isGrandLouvre && d.grandLouvre) {
            if (activeTab === '1') return renderGrandLouvrePage1Html(d, canEdit);
            if (activeTab === '2') return renderGrandLouvrePage2Html(d);
            if (activeTab === '3') return renderGrandLouvrePage3Html(d);
            if (activeTab === '4') return renderGrandLouvrePage4Html(d);
            return renderGrandLouvrePage1Html(d, canEdit)
                + renderGrandLouvrePage2Html(d)
                + renderGrandLouvrePage3Html(d)
                + renderGrandLouvrePage4Html(d);
        }
        if (d.isTruScreen && d.truScreen) {
            if (activeTab === '1') return renderTruScreenPage1Html(d, canEdit);
            if (activeTab === '2') return renderTruScreenPage2Html(d);
            return renderTruScreenPage1Html(d, canEdit)
                + renderTruScreenPage2Html(d);
        }
        if (d.isOztechTera && d.oztechTera) {
            if (activeTab === '1') return renderOztechTeraPage1Html(d, canEdit);
            if (activeTab === '2') return renderOztechTeraPage2Html(d);
            if (activeTab === '3') return renderOztechTeraPage3Html(d);
            if (activeTab === '4') return renderOztechTeraPage4Html(d);
            return renderOztechTeraPage1Html(d, canEdit)
                + renderOztechTeraPage2Html(d)
                + renderOztechTeraPage3Html(d)
                + renderOztechTeraPage4Html(d);
        }
        if (activeTab === '1') return renderPage1Html(d, canEdit);
        if (activeTab === '2') return renderPage2Html(d);
        if (activeTab === '3') return renderPage3Html(d);
        if (activeTab === '4') return renderPage4Html(d);
        if (activeTab === '5') return renderPage5Html(d);
        return renderPage1Html(d, canEdit)
            + renderPage2Html(d)
            + renderPage3Html(d)
            + renderPage4Html(d)
            + renderPage5Html(d);
    }

    function mountWorkDirectionIntoContainer(containerEl, job, order = null, itemObj = null) {
        if (!containerEl || !job) return;
        let activeTab = 'all';

        const RECALC_ON_CHANGE_FIELDS = new Set([
            'dispatchType', 'pcApplied', 'motorSize', 'motorSubType', 'armBracketPos',
            'lfModule', 'lfFrontHeight', 'lfPostLenReduce', 'lfPostQtyReduce',
            'lfPostBaseType', 'lfAngleBar100x150', 'lfGutterLighting', 'lfDimmer',
            'lfW1', 'lfW2', 'lfW3',
            'glFrontHeight', 'glPostLenReduce', 'glPostQtyReduce',
            'glPostBaseType', 'glGutterLighting', 'glDimmer', 'glMotorType', 'glMotorBrand',
            'otWidth', 'otProj', 'otModule', 'otStructureType', 'otRadius', 'otSideRafterBase', 'otIziProjType', 'otHangKitQty', 'otCantileverRodSize', 'otBackHeight', 'otFrontHeight', 'otSideRafterLen', 'otSideRafterQty', 'otSideRafterSupportLen', 'otSideRafterSupportQty',
            'otLedType', 'otDimmerMode', 'otUniLedMode', 'otGutterType', 'otBracketType',
            'otAddMiddleBar', 'otExtraTopSup', 'otBackFlapRemove',
            'otOverhang', 'otOverhangLeft', 'otOverhangRight',
            'otModuleEven', 'otLeftModuleMm', 'otMidModuleMm', 'otRightModuleMm',
            'otPostSizeReduce', 'otPostQtyReduce', 'otDoubleHangQty', 'otCouplingProfile', 'otPostBaseType',
            'otPcScope', 'otOpSide', 'otMotorBrand', 'pcColor',
            'tsWidth', 'tsDrop', 'tsOpSide', 'tsOpType', 'tsMotorBrand', 'tsMotorSize',
            'tsTubeDia', 'tsInstallType', 'tsExtraLBar', 'tsDamperType', 'tsPcStatus', 'tsFabricWidth',
            'trayOption', 'hoodOption'
        ]);

        const renderView = () => {
            const canEdit = canCurrentUserEditWorkDirection();
            const d = deriveWorkDirectionData(job, order, itemObj);
            const isTruScreenPack = Boolean(d.isTruScreen && d.truScreen);
            const isOztechTeraPack = Boolean(d.isOztechTera && d.oztechTera);
            const isFourPageLouvre = Boolean((d.isLouvreFlex && d.louvreFlex) || (d.isGrandLouvre && d.grandLouvre) || isOztechTeraPack);
            const tabs = isTruScreenPack
                ? [
                    { key: 'all', label: 'All 2 Pages' },
                    { key: '1', label: '1. TruScreen Work Direction' },
                    { key: '2', label: '2. Cutting & Powder Coat Order' }
                ]
                : (isOztechTeraPack
                    ? [
                        { key: 'all', label: 'All 4 Pages' },
                        { key: '1', label: '1. Work Direction & Fabric' },
                        { key: '2', label: '2. Profiles (Cutting List)' },
                        { key: '3', label: '3. Accessories & LED / Motor' },
                        { key: '4', label: '4. Powder Coating Order' }
                    ]
                    : (isFourPageLouvre
                        ? [
                            { key: 'all', label: 'All 4 Pages' },
                            { key: '1', label: '1. Work Direction & Plan' },
                            { key: '2', label: '2. Profiles (Cutting List)' },
                            { key: '3', label: '3. Parts & Part Box' },
                            { key: '4', label: '4. Powder Coating Order' }
                        ]
                        : [
                            { key: 'all', label: 'All 5 Pages' },
                            { key: '1', label: '1. Work Direction' },
                            { key: '2', label: '2. Bracket & Fabric Pos' },
                            { key: '3', label: '3. Profile Info' },
                            { key: '4', label: '4. Parts Info (BOM)' },
                            { key: '5', label: '5. Powder Coating Order' }
                        ]));

            const pagesHtml = renderWorkDirectionPagesHtml(d, activeTab, canEdit);

            const activeEditLevel = getCurrentWorkDirectionEmployeeLevel() || 'Level A/B';
            const accessBadgeHtml = canEdit
                ? `<span title="Click any highlighted field or Remarks to edit &amp; auto-save" style="font-size:11.5px; font-weight:800; color:#1d4ed8; background:#eff6ff; border:1px solid #bfdbfe; padding:5px 10px; border-radius:6px;">✏️ ${esc(activeEditLevel)} Edit Mode</span>`
                : `<span style="font-size:11.5px; font-weight:800; color:#475569; background:#e2e8f0; border:1px solid #cbd5e1; padding:5px 10px; border-radius:6px;">🔒 View Only</span>`;

            const revToolbarBadgeHtml = d.revisionCount > 0
                ? `<span style="font-size:11.5px; font-weight:900; color:#b45309; background:#fef3c7; border:1.5px solid #f59e0b; padding:5px 10px; border-radius:6px;">🔄 Revised (REV ${d.revisionCount})</span>`
                : '';

            containerEl.innerHTML = `
                ${getSheetStyles()}
                <div class="gswd-wrap">
                    <div class="gswd-toolbar no-print">
                        <div class="gswd-page-tabs">
                            ${tabs.map(tb => `
                                <button type="button" class="gswd-tab-btn ${activeTab === tb.key ? 'active' : ''}" data-gswd-tab="${tb.key}">
                                    ${esc(tb.label)}
                                </button>
                            `).join('')}
                        </div>
                        <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">
                            ${revToolbarBadgeHtml}
                            ${accessBadgeHtml}
                            <button type="button" class="btn btn-secondary" id="btnGswdPrintCurrent" style="padding:6px 11px; font-size:12px; font-weight:700;">
                                🖨️ Print Current View
                            </button>
                            <button type="button" class="btn btn-primary" id="btnGswdPrintAll5" style="padding:6px 12px; font-size:12px; font-weight:800; background:#1d4ed8;">
                                🖨️ Print Full ${isTruScreenPack ? '2' : (isFourPageLouvre ? '4' : '5')}-Page Pack
                            </button>
                        </div>
                    </div>
                    <div id="gswdPagesViewport">
                        ${pagesHtml}
                    </div>
                </div>
            `;

            containerEl.querySelectorAll('[data-gswd-tab]').forEach(btn => {
                btn.addEventListener('click', () => {
                    activeTab = btn.getAttribute('data-gswd-tab') || 'all';
                    renderView();
                    patchProfileImagesInContainer(containerEl);
                });
            });

            if (canEdit) {
                containerEl.querySelectorAll('[data-wd-field]').forEach(inp => {
                    const saveOnly = () => {
                        const field = inp.getAttribute('data-wd-field');
                        if (!field) return;
                        if (field === 'dispatchType') {
                            const prevNoteOv = job?.wd_overrides?.dispatchNote;
                            const autoNotes = ['', 'Cardboard', 'Cardboard Only', 'Cardboard + Timber base', 'Vinyl only'];
                            if (prevNoteOv === undefined || autoNotes.includes(String(prevNoteOv).trim())) {
                                if (job && job.wd_overrides) delete job.wd_overrides.dispatchNote;
                            }
                            persistJobOverrides(job, { dispatchType: inp.value });
                            renderView();
                            return;
                        }
                        persistJobOverrides(job, { [field]: inp.value });
                    };
                    const saveAndMaybeRerender = () => {
                        const field = inp.getAttribute('data-wd-field');
                        saveOnly();
                        if (field && field !== 'dispatchType' && (isTruScreenPack || isFourPageLouvre || field === 'armBracketPos' || field === 'motorSubType' || field === 'trayOption' || field === 'hoodOption') && RECALC_ON_CHANGE_FIELDS.has(field)) {
                            renderView();
                        }
                    };
                    if (inp.tagName === 'SELECT') {
                        inp.addEventListener('change', saveAndMaybeRerender);
                    } else {
                        inp.addEventListener('input', saveOnly);
                        inp.addEventListener('change', saveAndMaybeRerender);
                    }
                });
            }

            const btnPrintCur = containerEl.querySelector('#btnGswdPrintCurrent');
            if (btnPrintCur) {
                btnPrintCur.addEventListener('click', () => {
                    const fresh = deriveWorkDirectionData(job, order, itemObj);
                    const content = renderWorkDirectionPagesHtml(fresh, activeTab, false);
                    openPrintWindow(content, fresh.jobNo);
                });
            }

            const btnPrintAll = containerEl.querySelector('#btnGswdPrintAll5');
            if (btnPrintAll) {
                btnPrintAll.addEventListener('click', () => {
                    const fresh = deriveWorkDirectionData(job, order, itemObj);
                    const fullHtml = renderWorkDirectionPagesHtml(fresh, 'all', false);
                    openPrintWindow(fullHtml, fresh.jobNo);
                });
            }
        };

        renderView();
        hydrateProfileImagesFromSupabase(() => {
            patchProfileImagesInContainer(containerEl);
        });
    }

    function printFullWorkDirection(job, order = null, itemObj = null) {
        if (!job) return;
        const doPrint = () => {
            const fresh = deriveWorkDirectionData(job, order, itemObj);
            const fullHtml = renderWorkDirectionPagesHtml(fresh, 'all', false);
            openPrintWindow(fullHtml, fresh.jobNo);
        };
        if (wdProfileImgCache.size === 0) {
            hydrateProfileImagesFromSupabase(() => doPrint());
        } else {
            doPrint();
        }
    }

    function openWorkDirectionInNewTab(jobOrNo, order = null, itemObj = null) {
        let job = (jobOrNo && typeof jobOrNo === 'object') ? jobOrNo : null;
        let jobNo = job ? String(job.job_no || '').trim() : String(jobOrNo || '').trim();
        let jobId = job ? String(job.id || '').trim() : '';

        if (!job && jobNo) {
            try {
                const list = (window.ERPState && typeof window.ERPState.getJobs === 'function')
                    ? window.ERPState.getJobs()
                    : JSON.parse(localStorage.getItem('gsworld_erp_jobs_v1') || '[]');
                const keyUp = jobNo.toUpperCase();
                job = (list || []).find(j =>
                    j && (
                        String(j.job_no || '').trim().toUpperCase() === keyUp ||
                        String(j.id || '').trim() === jobNo
                    )
                ) || null;
                if (job) {
                    jobNo = String(job.job_no || jobNo).trim();
                    jobId = String(job.id || '').trim();
                }
            } catch (_) {}
        }

        if (!job && !jobNo) return false;

        const linkedOrder = order || (job ? resolveLinkedOrder(job, null) : null);
        const resolvedItem = itemObj
            || (linkedOrder && Array.isArray(linkedOrder.items) && job && job.item_index !== undefined && job.item_index !== null
                ? linkedOrder.items[Number(job.item_index)] || null
                : null);

        if (job) {
            writeWorkDirectionHandoff(job, linkedOrder, resolvedItem);
        }

        const q = new URLSearchParams();
        if (jobNo) q.set('job', jobNo);
        if (jobId) q.set('jobId', jobId);
        const orderNo = (job && (job.sales_no || job.order_no)) || (linkedOrder && (linkedOrder.sales_no || linkedOrder.order_no)) || '';
        if (orderNo) q.set('order', String(orderNo).replace(/-#\d+$/i, '').trim());
        if (job && job.item_index !== undefined && job.item_index !== null && job.item_index !== '') {
            q.set('item', String(job.item_index));
        }
        q.set('v', '156');

        const targetUrl = `work-direction.html?${q.toString()}`;
        const opened = window.open(targetUrl, '_blank');
        if (opened) {
            try { opened.focus(); } catch (_) {}
            return true;
        }

        // Fallback via synthetic _blank anchor click
        try {
            const a = document.createElement('a');
            a.href = targetUrl;
            a.target = '_blank';
            a.rel = 'opener';
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            return true;
        } catch (_) {
            return false;
        }
    }

    window.ERPWorkDirection = {
        deriveWorkDirectionData,
        computeLouvreFlexSpec,
        computeGrandLouvreSpec,
        computeTruScreenSpec,
        computeOztechTeraSpec,
        computeOztechIziSpec: (p = {}) => computeOztechTeraSpec({ ...p, isIzi: true }),
        computeOztechMuseSpec: (p = {}) => computeOztechTeraSpec({ ...p, isMuse: true }),
        computeOztechHarbourSpec: (p = {}) => computeOztechTeraSpec({ ...p, isHarbour: true }),
        computeOztechHaloSpec: (p = {}) => computeOztechTeraSpec({ ...p, isHalo: true }),
        mountWorkDirectionIntoContainer,
        printFullWorkDirection,
        openWorkDirectionInNewTab,
        writeWorkDirectionHandoff,
        readWorkDirectionHandoff
    };
})();
