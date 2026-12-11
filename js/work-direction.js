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
    let wdProfileImgHydrationPromise = null;
    let wdProfileImgHydratedAt = 0;

    function extractBaseProfileCode(rawCode) {
        const clean = String(rawCode || '').trim().toUpperCase();
        if (!clean) return '';
        const segs = clean.split('-');
        if (segs.length >= 4 && /^[0-9A-Z.]{2,8}$/.test(segs[segs.length - 1])) {
            return segs.slice(0, 3).join('-');
        }
        return clean.replace(/(?:-(?:\d+(?:\.\d+)?(?:MM|M)?(?:WH|BL|CH|WO|WG|MF|SI|GR|BK|SV)|\d+(?:\.\d+)?M|\d{4,5}(?:MM)?|WH|BL|CH|WO|WG|MF|SI|GR|BK|SV))+$/i, '');
    }

    // Origin-agnostic key: FA-PKO-A2-4.7WH & FA-PMA-A2-6.7WO -> both map to "FA-P-A2"
    function extractOriginAgnosticCodeKey(rawCode) {
        const base = extractBaseProfileCode(rawCode);
        if (!base) return '';
        const m = base.match(/^([A-Z0-9]{2})-([A-Z])[A-Z]{2}-([AN]\d+)$/);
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
                if (it && it.img) registerProfileImgEntry(it.sku || it.code, it.img, it.name || it.part_name_eng || '', it.item_type || '');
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
                    if (it && it.img) registerProfileImgEntry(it.code || it.sku, it.img, it.part_name_eng || it.name || '', it.item_type || it.type || kind);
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
            const tokens = String(fallbackKeyword).trim().toUpperCase().split(/\s+/).filter(Boolean);
            if (tokens.length > 0) {
                const expKind = String(expectedKind || '').trim().toUpperCase();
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

    function renderProfileImgInnerHtml(sku, fallbackKeyword = '', compact = false, expectedKind = '') {
        const imgUrl = resolveProfileImageUrl(sku, fallbackKeyword, expectedKind);
        if (!imgUrl) {
            return `<span style="color:#94a3b8; font-size:9.5px; font-weight:700;">-</span>`;
        }
        const sizeStyle = compact
            ? 'width:38px; height:26px;'
            : 'width:46px; height:36px;';
        return `<img src="${esc(imgUrl)}" alt="${esc(sku || fallbackKeyword || 'Item')}" style="${sizeStyle} object-fit:contain; display:block; margin:0 auto; background:#fff;">`;
    }

    function renderProfileThumbTd(sku, isNa = false, fallbackKeyword = '') {
        if (isNa) {
            return `<td style="padding:3px; color:#94a3b8; font-size:10px;">-</td>`;
        }
        return `<td style="padding:3px; background:#fff;" data-wd-profile-img-sku="${esc(sku || '')}" data-wd-profile-img-kw="${esc(fallbackKeyword || '')}" data-wd-img-kind="PROFILE">${renderProfileImgInnerHtml(sku, fallbackKeyword, false, 'PROFILE')}</td>`;
    }

    function resolvePartDefaultImgSku(partName, d) {
        const nm = String(partName || '').trim().toUpperCase();
        if (!nm) return '';
        if (nm === 'ARM BRACKET' || nm === 'ARM BRACKET SMALL') {
            if (d?.isTitanSeries) return 'FA-PCH-A4';
            if (d?.isMillennium) return 'FA-PCH-A11';
            if (d?.isFamilyFlex) return 'FA-PKO-A5';
            return 'FA-PKO-A9';
        }
        if (nm === 'FRONT PROFILE BRACKET' || nm === 'FRONT POLE BAR BRACKET') return 'FA-BKO-A13';
        if (nm === 'ROLLER TUBE BRACKET') return 'FA-BKO-A14';
        if (nm === 'NYLON BUSH') return 'FA-BKO-A15';
        if (nm === 'TRAY BRACKET') return 'FA-BKO-A16';
        if (nm === 'HOOD BRACKET') return 'FA-BKO-A17';
        if (nm === 'BOTTOM BRACKET') return 'FA-BKO-A18';
        if (nm.includes('IDLE PLUG 78MM')) return 'FA-IKO-A19';
        if (nm.includes('DRIVE END PLUG 78MM')) return 'FA-IKO-A22';
        if (nm === 'END PLATE FOR HOOD') return d?.isMillennium ? 'FA-PKO-A25' : 'FA-PKO-A24';
        if (nm === 'COVER CAP FOR END PLATE') return 'FA-PKO-A26';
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

    function renderPartThumbTd(p, d) {
        const sku = (p && (p.code || p.imgSku)) || resolvePartDefaultImgSku(p?.name, d);
        const kw = (p && (p.imgKw || p.name)) || '';
        return `<td style="padding:2px 3px; background:#fff;" data-wd-profile-img-sku="${esc(sku || '')}" data-wd-profile-img-kw="${esc(kw)}" data-wd-img-compact="1" data-wd-img-kind="PART">${renderProfileImgInnerHtml(sku, kw, true, 'PART')}</td>`;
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
                        sb.from('profile_catalog').select('code, img, part_name_eng').neq('img', '').range(0, 4999),
                        sb.from('part_catalog').select('code, img, part_name_eng').neq('img', '').range(0, 4999),
                        sb.from('catalog_items').select('code, img, part_name_eng, item_type').neq('img', '').range(0, 4999)
                    ]);
                    let rows = [];
                    if (profRes && !profRes.error && Array.isArray(profRes.data)) {
                        rows = rows.concat(profRes.data.map(r => ({ ...r, _kind: 'PROFILE' })));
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
        containerEl.querySelectorAll('[data-wd-profile-img-sku]').forEach(td => {
            const sku = td.getAttribute('data-wd-profile-img-sku') || '';
            const kw = td.getAttribute('data-wd-profile-img-kw') || '';
            const compact = td.getAttribute('data-wd-img-compact') === '1';
            const kind = td.getAttribute('data-wd-img-kind') || '';
            const imgUrl = resolveProfileImageUrl(sku, kw, kind);
            if (imgUrl) {
                const existingImg = td.querySelector('img');
                if (!existingImg || existingImg.getAttribute('src') !== imgUrl) {
                    td.innerHTML = renderProfileImgInnerHtml(sku, kw, compact, kind);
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
        } else if (isMillennium) {
            titleBanner = `MILLENNIUM ${isKit ? 'KIT' : 'COMPLETE'} WORK DIRECTION`;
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

        const motorSubType = ov.motorSubType ?? (motorBrand.includes('SOMFY') ? 'RTS' : 'Normal');
        const defaultMotorSize = isManual
            ? (isFamilyBasic ? '0NM' : (isFamilyComplete ? '' : 'N/A'))
            : ((isMillennium || isFamilyFlex || isFamilyComplete)
                ? (projMm <= 2100 ? '30NM' : (projMm >= 3600 || widthMm > 5400 ? '50NM' : '40NM'))
                : (widthMm > 5400 ? '50NM' : '40NM'));
        const motorSize = ov.motorSize ?? defaultMotorSize;
        const rollerTubeDia = ov.rollerTubeDia ?? (prodCode === 'OZTECH' ? '85mm' : (prodCode === 'Louvre' ? 'N/A' : '78mm'));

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
        const trayOption = ov.trayOption ?? (/fabric\s*tray|full\s*tray/i.test(combinedOptText) ? 'FULL' : 'DEFAULT');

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
        const tubeLengthMm = (isFamilyBasic || isFamilyComplete)
            ? Math.max(100, widthMm - 149)
            : (isMillennium
                ? Math.max(100, widthMm - 148)
                : (prodCode === 'FAA'
                    ? Math.max(100, widthMm - 133)
                    : (prodCode === 'TruScreen' || prodCode === 'Genius' || prodCode === 'WA'
                        ? Math.max(100, widthMm - 68)
                        : Math.max(100, widthMm - 40))));

        const skinWidthMm = isNoSkin
            ? 0
            : (isFamilyBasic
                ? Math.max(100, widthMm - 169)
                : (isMillennium
                    ? Math.max(100, widthMm - 168)
                    : (isFamilyComplete
                        ? Math.max(100, widthMm - 160)
                        : (prodCode === 'FAA' ? Math.max(100, widthMm - 153) : Math.max(100, widthMm - 82)))));
        const skinLengthMm = isNoSkin ? 0 : (projMm + 200);
        const valNumMm = parseInt(String(valanceSize || '').replace(/\D/g, ''), 10) || 180;
        const valanceCutAdd = hasValance
            ? (isFamilyComplete ? (valNumMm >= 200 ? valNumMm + 50 : 200) : ((isFamilyBasic || isFamilyFlex) ? 200 : 0))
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
            ? (widthMm >= 6000 ? 'Cardboard + Timber base' : ((isMillennium || isFamilyBasic || isFamilyFlex || isFamilyComplete) ? 'Cardboard Only' : 'Cardboard'))
            : (isFamilyComplete && dispatchType === 'Pick-up' ? 'Vinyl only' : '');
        const dispatchNote = stripPriceInfo(ov.dispatchNote ?? defaultDispatchNote);
        const armBracketPos = ov.armBracketPos ?? (isFamilyComplete ? '700MM' : ((isMillennium || isFamilyFlex) ? '800MM' : '200MM'));

        const stdBracketQty = Math.max(2, Math.ceil(widthMm / 1200));
        const basicTrayHoodQty = Math.max(2, Math.floor(widthMm / 1000));
        const flexTrayHoodQty = Math.max(2, Math.floor(widthMm / 1125));
        const familyTrayHoodQty = Math.max(2, Math.floor(widthMm / 1000));
        const millenniumDefaultWallBracketQty = Math.max(2, Math.ceil(widthMm / 1500));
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

        const wallBracketQty = isMillennium
            ? ((bracketQtyById.millennium_wall_bracket || bracketQtyById.wall_mount_bracket) || millenniumDefaultWallBracketQty)
            : ((bracketQtyById.wall_mount_bracket || bracketQtyById.millennium_wall_bracket) || stdBracketQty);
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
            : ((isFamilyBasic || isFamilyFlex)
                ? Math.max(100, widthMm - 98)
                : (isMillennium ? Math.max(100, widthMm - 75) : Math.max(100, widthMm - 88)));
        const hoodProfileMm = isMillennium ? Math.max(100, widthMm - 35) : Math.max(100, widthMm - 40);
        const bottomProfileMm = (isFamilyBasic || isFamilyFlex || isFamilyComplete) ? 0 : (isMillennium ? Math.max(100, widthMm - 35) : Math.max(100, widthMm - 40));
        const trayProfileMm = isMillennium ? Math.max(100, widthMm - 35) : Math.max(100, widthMm - 40);
        const ledBarMm = Math.max(100, widthMm - 28);
        const kompaktSquareBar = isKompakt ? resolveKompaktSquareBarInfo(widthMm, pcColor, qty) : null;
        const kompaktFrontProfile = isKompakt ? resolveKompaktFrontProfileInfo(widthMm, pcColor, qty) : null;
        const kompaktHoodProfile = isKompakt ? resolveKompaktHoodProfileInfo(widthMm, pcColor, qty) : null;
        const kompaktBottomProfile = isKompakt ? resolveKompaktBottomProfileInfo(widthMm, pcColor, qty) : null;
        const kompaktTrayProfile = isKompakt ? resolveKompaktTrayProfileInfo(widthMm, pcColor, qty) : null;

        // Family, Family-Basic & Family-Flex cutting profile matching:
        // Square Bar: FA-PKO-A105 | Front Bar: FA-PKO-A1 | Hood: FA-PKO-A2 | Tray: FA-PKO-A3
        const isNonKompaktFamily = isFamilyComplete || isFamilyBasic || isFamilyFlex;
        const familySquareBar = isNonKompaktFamily
            ? resolveFamilySquareBarInfo(widthMm, pcColor, qty, isFamilyComplete ? 40 : 20)
            : null;
        const familyFrontProfile = isNonKompaktFamily
            ? resolveFamilyFrontProfileInfo(widthMm, pcColor, qty, isFamilyComplete ? 80 : 98)
            : null;
        const familyHoodProfile = (isFamilyBasic || isFamilyFlex || (isFamilyComplete && String(hoodOption || 'NO').toUpperCase() === 'YES'))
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
        const armCount = widthMm > 6000 ? 3 : 2;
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

        return {
            jobNo: job?.job_no || '26GSA0001',
            revisionCount,
            revisions: rawRevisions,
            customerName: job?.customer_name || ord.customer_name || '-',
            orderRef: customerPoRef || '-',
            dateStr: formatDdMmYyyy(ord.order_date || job?.created_at),
            dueDateStr: formatDdMmYyyy(job?.due_date),
            titleBanner,
            pcOrderTitle: isLouvreFlex && louvreFlex
                ? `LOUVRE FLEX ${louvreFlex.moduleName} MODULE`
                : (isGrandLouvre && grandLouvre ? 'GRAND LOUVRE SINGLE MODULE' : pcOrderTitle),
            rawModel,
            prodCode,
            isLouvreFlex,
            louvreFlex,
            isGrandLouvre,
            grandLouvre,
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
            stdBracketQty,
            basicTrayHoodQty,
            flexTrayHoodQty,
            familyTrayHoodQty,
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
                    ${d.isFamilyFlex ? `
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
                            Family Flex ${d.isKit ? 'KIT' : 'Complete'}${d.qty > 1 ? ` (×${d.qty})` : ''}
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
                                <td style="background:#e2e8f0; font-weight:800; font-size:11.5px;">${d.isFamilyComplete ? 'Tray, Hood Bracket Qty' : 'T/B/Hood Bracket Qty'}</td>
                                <td style="background:#e2e8f0; font-weight:800; font-size:11.5px;">Wall-Bracket Qty</td>
                                <td colspan="2" style="background:#e2e8f0; font-weight:800; font-size:11.5px;">Special Bracket</td>
                            </tr>
                            <tr style="height:36px;">
                                <td style="font-size:16px; font-weight:900;">${d.isFamilyComplete ? d.familyTrayHoodQty : d.stdBracketQty}PCS</td>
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
        const fabPosA = d.isFamilyComplete ? '29' : (d.isFamilyFlex ? '35' : (d.isFamilyBasic ? '20' : (d.isMillennium ? '54' : '40')));
        const fabPosB = d.isFamilyComplete ? '60' : (d.isFamilyFlex ? '20' : (d.isFamilyBasic ? '51' : (d.isMillennium ? '39' : '25')));
        const fabPosC = (d.isFamilyBasic || d.isFamilyFlex || d.isFamilyComplete) ? '' : (d.isMillennium ? '905MM' : '290MM');
        const topDiagramTitle = d.isMillennium
            ? `MILLENNIUM CASSETTE &amp; ARM BRACKET POSITION DIAGRAM (TOTAL WIDTH: ${d.widthMm}MM)`
            : `SQUARE BAR &amp; ARM BRACKET POSITION DIAGRAM (TOTAL WIDTH: ${d.widthMm}MM)`;
        return `
            <div class="gswd-sheet" data-gswd-page="2">
                <div style="display:grid; grid-template-columns: 220px 1fr; gap:14px; align-items:start;">
                    <!-- Left Tables: BRACKET POSITION & FABRIC POSITION -->
                    <div>
                        <div class="gswd-sec-pill" style="margin-top:0;">BRACKET POSITION</div>
                        <table class="gswd-tbl">
                            <tr><td colspan="2" class="gswd-hdr" style="font-size:12px;">L-R</td></tr>
                            <tr><td style="width:38%; font-weight:700;">A</td><td style="font-weight:800;">20MM</td></tr>
                            <tr><td style="font-weight:700;">B</td><td style="font-weight:800;">20MM</td></tr>
                            <tr><td style="font-weight:700;">C</td><td style="font-weight:800;">${esc(d.armBracketPos)}</td></tr>
                            <tr style="height:22px;"><td></td><td></td></tr>
                            <tr style="height:22px;"><td></td><td></td></tr>
                        </table>

                        <div class="gswd-sec-pill" style="margin-top:26px;">FABRIC POSITION</div>
                        <table class="gswd-tbl">
                            <tr><td colspan="2" class="gswd-hdr" style="font-size:12px;">L-R</td></tr>
                            <tr><td style="width:38%; font-weight:700;">A</td><td style="font-weight:800;">${fabPosA}MM</td></tr>
                            <tr><td style="font-weight:700;">B</td><td style="font-weight:800;">${fabPosB}MM</td></tr>
                            ${(d.isFamilyBasic || d.isFamilyFlex || d.isFamilyComplete)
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
                                <!-- Dimension C Left & Right -->
                                <line x1="40" y1="22" x2="135" y2="22" stroke="#000" stroke-width="1"/>
                                <line x1="40" y1="12" x2="40" y2="55" stroke="#64748b" stroke-width="0.8"/>
                                <line x1="135" y1="12" x2="135" y2="55" stroke="#64748b" stroke-width="0.8"/>
                                <text x="87" y="17" font-size="12" font-weight="800" text-anchor="middle">C (${esc(d.armBracketPos)})</text>

                                <line x1="585" y1="22" x2="680" y2="22" stroke="#000" stroke-width="1"/>
                                <line x1="585" y1="12" x2="585" y2="55" stroke="#64748b" stroke-width="0.8"/>
                                <line x1="680" y1="12" x2="680" y2="55" stroke="#64748b" stroke-width="0.8"/>
                                <text x="632" y="17" font-size="12" font-weight="800" text-anchor="middle">C (${esc(d.armBracketPos)})</text>

                                <!-- Cassette / Square Bar -->
                                <rect x="40" y="60" width="640" height="18" fill="#cbd5e1" stroke="#475569" stroke-width="1.2"/>
                                <!-- End brackets A & B -->
                                <rect x="48" y="38" width="10" height="44" fill="#94a3b8" stroke="#334155"/>
                                <rect x="662" y="38" width="10" height="44" fill="#94a3b8" stroke="#334155"/>
                                <!-- Left & Right Arm Brackets -->
                                <rect x="120" y="52" width="34" height="42" rx="3" fill="#94a3b8" stroke="#1e293b" stroke-width="1.2"/>
                                <rect x="566" y="52" width="34" height="42" rx="3" fill="#94a3b8" stroke="#1e293b" stroke-width="1.2"/>
                                <text x="137" y="114" font-size="11" font-weight="900" text-anchor="middle">LEFT</text>
                                <text x="583" y="114" font-size="11" font-weight="900" text-anchor="middle">RIGHT</text>
                                <text x="46" y="114" font-size="11" font-weight="900" text-anchor="middle">A (20)</text>
                                <text x="674" y="114" font-size="11" font-weight="900" text-anchor="middle">B (20)</text>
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
        const renderPartNameCell = (p) => p.code
            ? `${esc(p.name)}<div style="font-family:'Consolas',monospace; font-size:10.5px; color:#1d4ed8; font-weight:900; margin-top:1px;">${esc(p.code)}</div>`
            : esc(p.name);
        if (d.isFamilyComplete) {
            const hasHood = String(d.hoodOption || 'NO').toUpperCase() === 'YES';
            const leftParts = [
                { name: 'FOLDING ARM', code: armRowCode, qty: armRowQty, pc: fiveColPc },
                { name: 'ARM BRACKET', qty: `${d.armCount}PCS`, pc: true },
                { name: 'FRONT POLE BAR BRACKET', code: hw.frontPoleBar, qty: `${d.armCount}PCS`, pc: fiveColPc },
                { name: 'O RING', qty: '2PCS', pc: false },
                { name: 'ROLLER TUBE BRACKET', code: hw.rollerTube, qty: '2PCS', pc: fiveColPc },
                { name: 'NYLON BUSH', qty: '1PCS', pc: false },
                { name: 'IDLE PLUG 78MM', qty: '1PCS', pc: false },
                { name: 'DRIVE END PLUG 78MM', qty: '1PCS', pc: false },
                ...(hasHood ? [{ name: 'HOOD BRACKET', code: hw.hood, qty: `${d.familyTrayHoodQty}PCS`, pc: fiveColPc }, { name: 'END PLATE FOR HOOD', code: hw.endPlateHood, qty: '2PCS', pc: hw.endPlateHoodNeedsPc }] : []),
                { name: 'GUIDE', qty: '2PCS', pc: true },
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
                { name: 'LED END COVER', qty: d.isMaxiLed ? '2PCS' : '0PCS', pc: false }
            ];

            return `
                <div class="gswd-sheet" data-gswd-page="4">
                    <div class="gswd-sec-pill" style="margin-top:0;">PARTS INFO</div>
                    <div style="display:grid; grid-template-columns: 1fr 1fr; gap:18px; align-items:start;">
                        <table class="gswd-tbl">
                            <tr>
                                <td class="gswd-hdr" style="width:14%;">IMAGE</td>
                                <td class="gswd-hdr" style="width:48%;">PART NAME</td>
                                <td class="gswd-hdr" style="width:18%;">QUANTITY</td>
                                <td class="gswd-hdr" style="width:20%;">POWDER COATING</td>
                            </tr>
                            ${leftParts.map(p => `
                                <tr style="height:33px;">
                                    ${renderPartThumbTd(p, d)}
                                    <td style="font-weight:800; font-size:11.5px;">${renderPartNameCell(p)}</td>
                                    <td style="font-weight:800;">${esc(p.qty)}</td>
                                    <td style="font-weight:800;">${p.pc && (p.forceMfPc || d.pcApplied === 'YES') ? 'YES' : ''}</td>
                                </tr>
                            `).join('')}
                        </table>

                        <table class="gswd-tbl">
                            <tr>
                                <td class="gswd-hdr" style="width:14%;">IMAGE</td>
                                <td class="gswd-hdr" style="width:48%;">PART NAME</td>
                                <td class="gswd-hdr" style="width:18%;">QUANTITY</td>
                                <td class="gswd-hdr" style="width:20%;">POWDER COATING</td>
                            </tr>
                            ${rightParts.map(p => `
                                <tr style="height:31px;" class="${p.highlight ? 'gswd-yellow' : ''}">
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
                { name: 'O RING', qty: '2PCS', pc: false },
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
                { name: 'LED END COVER', qty: d.isMaxiLed ? '2PCS' : '0PCS', pc: false }
            ];

            return `
                <div class="gswd-sheet" data-gswd-page="4">
                    <div class="gswd-sec-pill" style="margin-top:0;">PARTS INFO</div>
                    <div style="display:grid; grid-template-columns: 1fr 1fr; gap:18px; align-items:start;">
                        <table class="gswd-tbl">
                            <tr>
                                <td class="gswd-hdr" style="width:14%;">IMAGE</td>
                                <td class="gswd-hdr" style="width:48%;">PART NAME</td>
                                <td class="gswd-hdr" style="width:18%;">QUANTITY</td>
                                <td class="gswd-hdr" style="width:20%;">POWDER COATING</td>
                            </tr>
                            ${leftParts.map(p => `
                                <tr style="height:31px;">
                                    ${renderPartThumbTd(p, d)}
                                    <td style="font-weight:800; font-size:11.5px;">${renderPartNameCell(p)}</td>
                                    <td style="font-weight:800;">${esc(p.qty)}</td>
                                    <td style="font-weight:800;">${p.pcOverride ? esc(p.pcOverride) : (p.pc && (p.forceMfPc || d.pcApplied === 'YES') ? 'YES' : '')}</td>
                                </tr>
                            `).join('')}
                        </table>

                        <table class="gswd-tbl">
                            <tr>
                                <td class="gswd-hdr" style="width:14%;">IMAGE</td>
                                <td class="gswd-hdr" style="width:48%;">PART NAME</td>
                                <td class="gswd-hdr" style="width:18%;">QUANTITY</td>
                                <td class="gswd-hdr" style="width:20%;">POWDER COATING</td>
                            </tr>
                            ${rightParts.map(p => `
                                <tr style="height:31px;" class="${p.highlight ? 'gswd-yellow' : ''}">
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
                { name: 'O RING', qty: '2PCS', pc: false },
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
                { name: 'GUIDE', qty: '2PCS', pc: true },
                { name: 'LED END COVER', qty: d.isMaxiLed ? '2PCS' : '0PCS', pc: false }
            ];

            return `
                <div class="gswd-sheet" data-gswd-page="4">
                    <div class="gswd-sec-pill" style="margin-top:0;">PARTS INFO</div>
                    <div style="display:grid; grid-template-columns: 1fr 1fr; gap:18px; align-items:start;">
                        <table class="gswd-tbl">
                            <tr>
                                <td class="gswd-hdr" style="width:14%;">IMAGE</td>
                                <td class="gswd-hdr" style="width:48%;">PART NAME</td>
                                <td class="gswd-hdr" style="width:18%;">QUANTITY</td>
                                <td class="gswd-hdr" style="width:20%;">POWDER COATING</td>
                            </tr>
                            ${leftParts.map(p => `
                                <tr style="height:31px;">
                                    ${renderPartThumbTd(p, d)}
                                    <td style="font-weight:800; font-size:11.5px;">${renderPartNameCell(p)}</td>
                                    <td style="font-weight:800;">${esc(p.qty)}</td>
                                    <td style="font-weight:800; font-size:11px;">${p.pc ? (p.forceMfPc ? mfPcTag : pcTag) : ''}</td>
                                </tr>
                            `).join('')}
                        </table>

                        <table class="gswd-tbl">
                            <tr>
                                <td class="gswd-hdr" style="width:14%;">IMAGE</td>
                                <td class="gswd-hdr" style="width:48%;">PART NAME</td>
                                <td class="gswd-hdr" style="width:18%;">QUANTITY</td>
                                <td class="gswd-hdr" style="width:20%;">POWDER COATING</td>
                            </tr>
                            ${rightParts.map(p => `
                                <tr style="height:29px;" class="${p.highlight ? 'gswd-yellow' : ''}">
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
                { name: 'LED END COVER', qty: d.isMaxiLed ? '2PCS' : '0PCS', pc: false }
            ];

            return `
                <div class="gswd-sheet" data-gswd-page="4">
                    <div class="gswd-sec-pill" style="margin-top:0;">PARTS INFO</div>
                    <div style="display:grid; grid-template-columns: 1fr 1fr; gap:18px; align-items:start;">
                        <table class="gswd-tbl">
                            <tr>
                                <td class="gswd-hdr" style="width:14%;">IMAGE</td>
                                <td class="gswd-hdr" style="width:48%;">PART NAME</td>
                                <td class="gswd-hdr" style="width:18%;">QUANTITY</td>
                                <td class="gswd-hdr" style="width:20%;">POWDER COATING</td>
                            </tr>
                            ${leftParts.map(p => `
                                <tr style="height:33px;">
                                    ${renderPartThumbTd(p, d)}
                                    <td style="font-weight:800; font-size:11.5px;">${renderPartNameCell(p)}</td>
                                    <td style="font-weight:800;">${esc(p.qty)}</td>
                                    <td style="font-weight:800;">${p.pc && (p.forceMfPc || d.pcApplied === 'YES') ? 'YES' : ''}</td>
                                </tr>
                            `).join('')}
                        </table>

                        <table class="gswd-tbl">
                            <tr>
                                <td class="gswd-hdr" style="width:14%;">IMAGE</td>
                                <td class="gswd-hdr" style="width:48%;">PART NAME</td>
                                <td class="gswd-hdr" style="width:18%;">QUANTITY</td>
                                <td class="gswd-hdr" style="width:20%;">POWDER COATING</td>
                            </tr>
                            ${rightParts.map(p => `
                                <tr style="height:31px;" class="${p.highlight ? 'gswd-yellow' : ''}">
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
            { name: 'O RING', qty: '2PCS', pc: false },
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
            { name: 'LED END COVER', qty: hasLed ? '2PCS' : '0PCS', pc: false }
        ];

        return `
            <div class="gswd-sheet" data-gswd-page="4">
                <div class="gswd-sec-pill" style="margin-top:0;">PARTS INFO</div>
                <div style="display:grid; grid-template-columns: 1fr 1fr; gap:18px; align-items:start;">
                    <table class="gswd-tbl">
                        <tr>
                            <td class="gswd-hdr" style="width:14%;">IMAGE</td>
                            <td class="gswd-hdr" style="width:48%;">PART NAME</td>
                            <td class="gswd-hdr" style="width:18%;">QUANTITY</td>
                            <td class="gswd-hdr" style="width:20%;">POWDER COATING</td>
                        </tr>
                        ${leftParts.map(p => `
                            <tr style="height:31px;">
                                ${renderPartThumbTd(p, d)}
                                <td style="font-weight:800; font-size:11.5px;">${renderPartNameCell(p)}</td>
                                <td style="font-weight:800;">${esc(p.qty)}</td>
                                <td>${p.pc && (p.forceMfPc || d.pcApplied === 'YES') ? esc(d.pcColor) : ''}</td>
                            </tr>
                        `).join('')}
                    </table>

                    <table class="gswd-tbl">
                        <tr>
                            <td class="gswd-hdr" style="width:14%;">IMAGE</td>
                            <td class="gswd-hdr" style="width:48%;">PART NAME</td>
                            <td class="gswd-hdr" style="width:18%;">QUANTITY</td>
                            <td class="gswd-hdr" style="width:20%;">POWDER COATING</td>
                        </tr>
                        ${rightParts.map(p => `
                            <tr style="height:29px;" class="${p.highlight ? 'gswd-yellow' : ''}">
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
            return `
                <td style="font-weight:700; font-size:10.5px; ${mutedStyle}">${idxNum}</td>
                <td style="text-align:left; padding-left:6px; font-weight:800; font-size:11px; ${mutedStyle}">${esc(it.name)}${it.sub ? `<div style="font-size:9px; font-weight:600; color:#475569;">${esc(it.sub)}</div>` : ''}</td>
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
            return `
                <td style="font-weight:700; font-size:10.5px; ${mutedStyle}">${idxNum}</td>
                <td style="text-align:left; padding-left:6px; font-weight:800; font-size:11px; ${mutedStyle}">${esc(it.name)}${it.sub ? `<div style="font-size:9px; font-weight:600; color:#475569;">${esc(it.sub)}</div>` : ''}</td>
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
            return `
                <td style="font-weight:700; font-size:10.5px; ${mutedStyle}">${idxNum}</td>
                <td style="text-align:left; padding-left:6px; font-weight:800; font-size:11px; ${mutedStyle}">${esc(it.name)}${it.sub ? `<div style="font-size:9px; font-weight:600; color:#475569;">${esc(it.sub)}</div>` : ''}</td>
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
            return `
                <td style="font-weight:700; font-size:10.5px; ${mutedStyle}">${idxNum}</td>
                <td style="text-align:left; padding-left:6px; font-weight:800; font-size:11px; ${mutedStyle}">${esc(it.name)}${it.sub ? `<div style="font-size:9px; font-weight:600; color:#475569;">${esc(it.sub)}</div>` : ''}</td>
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
            'dispatchType', 'pcApplied', 'motorSize',
            'lfModule', 'lfFrontHeight', 'lfPostLenReduce', 'lfPostQtyReduce',
            'lfPostBaseType', 'lfAngleBar100x150', 'lfGutterLighting', 'lfDimmer',
            'lfW1', 'lfW2', 'lfW3',
            'glFrontHeight', 'glPostLenReduce', 'glPostQtyReduce',
            'glPostBaseType', 'glGutterLighting', 'glDimmer', 'glMotorType', 'glMotorBrand'
        ]);

        const renderView = () => {
            const canEdit = canCurrentUserEditWorkDirection();
            const d = deriveWorkDirectionData(job, order, itemObj);
            const isFourPageLouvre = Boolean((d.isLouvreFlex && d.louvreFlex) || (d.isGrandLouvre && d.grandLouvre));
            const tabs = isFourPageLouvre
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
                ];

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
                                🖨️ Print Full ${isFourPageLouvre ? '4' : '5'}-Page Pack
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
                        if (field && field !== 'dispatchType' && isFourPageLouvre && RECALC_ON_CHANGE_FIELDS.has(field)) {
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
        mountWorkDirectionIntoContainer,
        printFullWorkDirection,
        openWorkDirectionInNewTab,
        writeWorkDirectionHandoff,
        readWorkDirectionHandoff
    };
})();
