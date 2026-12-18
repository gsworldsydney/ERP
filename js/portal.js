// ============================================================================
// GSWORLD TOTAL ERP SYSTEM - Online Customer Order & Live Factory Tracker Portal
// File: js/portal.js (Owned by @portal)
// Supports Bilingual Toggle (EN default / KR) & Clean Empty State Initialization
// ============================================================================

(function () {
    'use strict';

    // Storage Keys (Shared with Internal ERP System & window.ERPState)
    const STORAGE_KEY_CONTACTS_V2 = 'gsworld_erp_contacts_v2';
    const STORAGE_KEY_CONTACTS_V1 = 'gsworld_erp_contacts';
    const STORAGE_KEY_ORDERS_V1 = 'gsworld_erp_orders_v1';
    const STORAGE_KEY_ORDERS = 'gsworld_erp_orders';
    const STORAGE_KEY_JOBS_V1 = 'gsworld_erp_jobs_v1';
    const STORAGE_KEY_JOBS = 'gsworld_erp_jobs';
    const STORAGE_KEY_WORK_ORDERS = 'gsworld_erp_work_orders';
    const STORAGE_KEY_UNIFIED_STATE = 'gsworld_erp_state';
    const STORAGE_KEY_SUPABASE = 'gsworld_erp_supabase_config';
    const STORAGE_KEY_PORTAL_CUSTOMER = 'gsworld_erp_portal_session_v1';

    function tr(enText, koText) {
        if (typeof window.L === 'function') {
            return window.L(enText, koText);
        }
        return enText;
    }

    // 8-Step Visual Progress Pipeline required by Portal Spec
    const PORTAL_TRACKING_STAGES = [
        { key: 'Order Submitted', en: 'Order Submitted', ko: '주문 접수' },
        { key: 'Confirmed by Office', en: 'Confirmed by Office', ko: '본사 승인 완료' },
        { key: 'Fabric', en: 'Fabric', ko: '원단 재단 (Fabric)' },
        { key: 'Cutting', en: 'Cutting', ko: '절단 (Cutting)' },
        { key: 'Coating', en: 'Coating', ko: '도장 (Coating)' },
        { key: 'Assemble', en: 'Assemble', ko: '조립 (Assemble)' },
        { key: 'Packing', en: 'Packing', ko: '포장 (Packing)' },
        { key: 'Dispatch / Ready', en: 'Dispatch / Ready', ko: '출고 / 픽업 준비' }
    ];

    // 6 Core Products & Default Australian Trade Base Pricing
    const PRODUCT_CATALOG = {
        FAA: {
            code: 'FAA',
            nameEn: 'Folding Arm Awning',
            nameKo: '폴딩 암 어닝 (FAA)',
            basePrice: 1850,
            perSqm: 220,
            defaultFabric: 'Dickson Orchestra Acrylic Canvas (France)',
            defaultMotor: 'Somfy RTS 50Nm + Situo 1 Remote'
        },
        WA: {
            code: 'WA',
            nameEn: 'Window Drop Awning',
            nameKo: '윈도우 드롭 어닝 (WA)',
            basePrice: 980,
            perSqm: 160,
            defaultFabric: 'Outlook Mode 95% Charcoal Mesh',
            defaultMotor: 'Alpha Tubular 35Nm RTS + 1ch Remote'
        },
        OZTECH: {
            code: 'OZTECH',
            nameEn: 'OZTECH Pergola System',
            nameKo: '오즈텍 전동 파고라 (OZTECH)',
            basePrice: 3400,
            perSqm: 310,
            defaultFabric: 'Ferrari Precontraint 502 Waterproof PVC',
            defaultMotor: 'Somfy IO 85Nm Heavy Duty + Wind Sensor'
        },
        Genius: {
            code: 'Genius',
            nameEn: 'Genius Architectural',
            nameKo: '지니어스 카세트 롤러 (Genius)',
            basePrice: 1250,
            perSqm: 180,
            defaultFabric: 'Ferrari Soltis 86 Micro-Perforated',
            defaultMotor: 'Somfy RTS 50Nm + Situo 1 Remote'
        },
        TruScreen: {
            code: 'TruScreen',
            nameEn: 'TruScreen Zip Blind',
            nameKo: '트루스크린 집 트랙 블라인드',
            basePrice: 1150,
            perSqm: 175,
            defaultFabric: 'Visiontex Plus 94% UV Outdoor Mesh',
            defaultMotor: 'Alpha Tubular 35Nm RTS + 1ch Remote'
        },
        Louvre: {
            code: 'Louvre',
            nameEn: 'Motorized Louvre Roof',
            nameKo: '전동 알루미늄 루버 시스템',
            basePrice: 3800,
            perSqm: 360,
            defaultFabric: '200mm Heavy Extruded Aluminium Louvre Blade',
            defaultMotor: 'Linak 24V Waterproof Louvre Actuator'
        }
    };

    const PRODUCT_CODES = ['FAA', 'WA', 'OZTECH', 'Genius', 'TruScreen', 'Louvre'];

    // Default Guest / Direct Portal Customer when Contacts table is empty ([])
    function createDefaultPortalGuest() {
        return {
            id: 'portal-guest',
            card_id: 'CF-PORTAL',
            category: 'Customer',
            card_type: tr('Direct Portal Customer', '온라인 포탈 직거래 고객'),
            name: tr('Direct Portal Customer', '온라인 포탈 고객'),
            phone: '-',
            login_id: 'guest',
            discounts: { FAA: 0, WA: 0, OZTECH: 0, Genius: 0, TruScreen: 0, Louvre: 0 },
            discount_rate: 0,
            ar_balance: 0,
            credit_term: 0,
            credit_limit: 0,
            contact_name: '-'
        };
    }

    // Portal Runtime State
    let supabaseClient = null;
    let customerContacts = [];
    let activeCustomer = null;
    let isPortalAuthenticated = false;
    let currentTrackFilter = 'ALL';
    let showAllCustomerOrders = false;
    let currentPortalViewMode = 'split';

    // ========================================================================
    // 1. Initialization
    // ========================================================================
    document.addEventListener('DOMContentLoaded', async () => {
        if (window.lucide && typeof window.lucide.createIcons === 'function') {
            window.lucide.createIcons();
        }

        syncLangButtonLabel();
        initSupabase();
        loadCustomerContacts();
        bindPortalEvents();
        updatePortalAuthGateUI();

        await syncFromSupabaseIfAvailable();
    });

    function syncLangButtonLabel() {
        const btn = document.getElementById('btnPortalToggleLang');
        if (!btn) return;
        const lang = (window.ERPI18n && typeof window.ERPI18n.getLang === 'function')
            ? window.ERPI18n.getLang()
            : 'en';
        btn.textContent = lang === 'ko' ? 'KR / EN' : 'EN / KR';
    }

    function initSupabase() {
        try {
            let cfg = null;
            const raw = localStorage.getItem(STORAGE_KEY_SUPABASE);
            if (raw) cfg = JSON.parse(raw);
            if ((!cfg || !cfg.url || !cfg.key) && typeof DEFAULT_SUPABASE_CONFIG !== 'undefined') {
                cfg = DEFAULT_SUPABASE_CONFIG;
            }
            if (cfg && cfg.url && cfg.key && window.supabase) {
                const cleanUrl = cfg.url.trim().replace(/\/rest\/v1\/?$/i, '').replace(/\/+$/, '');
                supabaseClient = window.supabase.createClient(cleanUrl, cfg.key.trim());
            }
        } catch (err) {
            console.warn('Portal Supabase init skipped:', err);
        }
    }

    async function syncFromSupabaseIfAvailable() {
        if (!supabaseClient) return;
        try {
            const { data: cloudContacts, error: cErr } = await supabaseClient
                .from('contacts')
                .select('*');
            if (!cErr && Array.isArray(cloudContacts) && cloudContacts.length > 0) {
                mergeCloudCustomers(cloudContacts);
            }
        } catch (_) {
            // Silent fallback to localStorage
        }
    }

    let allLoadedContactsCache = [];

    function isPortalCustomerContact(c) {
        if (!c || !c.card_id) return false;
        const cat = String(c.category || '').trim().toLowerCase();
        const cardIdUpper = String(c.card_id || '').trim().toUpperCase();
        // Strictly block internal Employee / Supplier / Others accounts from Customer Online Order Portal
        if (cat === 'employee' || cat === 'supplier' || cat === 'others' || cardIdUpper.startsWith('EM')) {
            return false;
        }
        return cat === 'customer' || (!cat && cardIdUpper.startsWith('CF'));
    }

    function isInternalEmployeeContact(c) {
        if (!c) return false;
        const cat = String(c.category || '').trim().toLowerCase();
        const cardIdUpper = String(c.card_id || '').trim().toUpperCase();
        return cat === 'employee' || (!cat && cardIdUpper.startsWith('EM'));
    }

    function mergeCloudCustomers(cloudCustomers) {
        const allMap = new Map();
        (allLoadedContactsCache || []).forEach(c => { if (c && c.card_id) allMap.set(c.card_id, c); });
        cloudCustomers.forEach(c => { if (c && c.card_id) allMap.set(c.card_id, c); });
        allLoadedContactsCache = Array.from(allMap.values());

        const map = new Map();
        customerContacts.forEach(c => {
            if (isPortalCustomerContact(c)) map.set(c.card_id, c);
        });
        cloudCustomers.forEach(c => {
            if (isPortalCustomerContact(c)) {
                map.set(c.card_id, normalizeCustomerDiscounts(c));
            }
        });
        customerContacts = Array.from(map.values());
        populateQuickCustomerSelector();
        if (activeCustomer && isPortalAuthenticated) {
            const updated = customerContacts.find(c => c.card_id === activeCustomer.card_id);
            if (updated) {
                activeCustomer = updated;
                renderCustomerProfileAndDiscounts();
                renderProductOptionCards();
                updateLivePriceEstimate();
            }
        }
    }

    // ========================================================================
    // 2. Contacts & Customer Login Management (Strict Contact Card ID / PW)
    // ========================================================================
    function normalizeCustomerDiscounts(contact) {
        const baseDiscounts = { FAA: 0, WA: 0, OZTECH: 0, Genius: 0, TruScreen: 0, Louvre: 0 };
        if (contact && contact.discounts && typeof contact.discounts === 'object') {
            PRODUCT_CODES.forEach(code => {
                const val = Number(contact.discounts[code]);
                if (!Number.isNaN(val)) baseDiscounts[code] = val;
            });
        }
        return {
            ...contact,
            discounts: baseDiscounts
        };
    }

    function loadCustomerContacts() {
        let allContacts = [];

        if (window.ERPState) {
            if (typeof window.ERPState.reloadFromStorage === 'function') {
                window.ERPState.reloadFromStorage();
            }
            if (typeof window.ERPState.getContacts === 'function') {
                allContacts = window.ERPState.getContacts('ALL') || [];
            } else if (Array.isArray(window.ERPState.contacts)) {
                allContacts = window.ERPState.contacts;
            }
        }

        const rawV2 = localStorage.getItem(STORAGE_KEY_CONTACTS_V2) || localStorage.getItem(STORAGE_KEY_CONTACTS_V1);
        if (rawV2) {
            try {
                const parsed = JSON.parse(rawV2);
                if (Array.isArray(parsed) && parsed.length > 0) {
                    const mergedMap = new Map();
                    (allContacts || []).forEach(c => { if (c && c.card_id) mergedMap.set(c.card_id, c); });
                    parsed.forEach(c => { if (c && c.card_id) mergedMap.set(c.card_id, { ...(mergedMap.get(c.card_id) || {}), ...c }); });
                    allContacts = Array.from(mergedMap.values());
                }
            } catch (_) {}
        }

        allLoadedContactsCache = Array.isArray(allContacts) ? allContacts : [];

        // Strictly Customer contacts ONLY — Employee ERP credentials are never permitted on Customer Portal
        customerContacts = allLoadedContactsCache
            .filter(isPortalCustomerContact)
            .map(normalizeCustomerDiscounts);

        populateQuickCustomerSelector();
    }

    function populateQuickCustomerSelector() {
        const selectEl = document.getElementById('portalQuickCustomerSelect');
        if (!selectEl) return;

        if (customerContacts.length === 0) {
            selectEl.innerHTML = `<option value="">${escapeHtml(tr('No Contacts Registered', '등록된 거래처 없음'))}</option>`;
            return;
        }

        selectEl.innerHTML = customerContacts.map(c => {
            const loginTag = c.login_id ? ` [ID: ${c.login_id}]` : '';
            return `<option value="${escapeHtml(c.card_id)}">${escapeHtml(c.card_id)} - ${escapeHtml(c.name)}${escapeHtml(loginTag)}</option>`;
        }).join('');

        if (activeCustomer && customerContacts.some(c => c.card_id === activeCustomer.card_id)) {
            selectEl.value = activeCustomer.card_id;
        }
    }

    function updatePortalAuthGateUI() {
        const mainContainer = document.getElementById('portalMainContainer');
        const loginModal = document.getElementById('portalLoginModal');
        const closeBtn = document.getElementById('btnClosePortalLoginModal');
        const cancelBtn = document.getElementById('btnCancelPortalLogin');
        const topStatusBox = document.getElementById('portalTopAuthStatusBox');
        const topUserText = document.getElementById('portalTopAuthUserText');
        const logoutBtn = document.getElementById('btnPortalLogout');
        const loginBtnText = document.getElementById('btnOpenPortalLoginText');
        const showAllWrap = document.getElementById('portalShowAllOrdersWrap');
        const chkAll = document.getElementById('chkShowAllCustomerOrders');

        if (isPortalAuthenticated && activeCustomer) {
            if (mainContainer) mainContainer.style.display = '';
            if (loginModal) loginModal.classList.add('hidden');
            if (closeBtn) closeBtn.classList.remove('hidden');
            if (cancelBtn) cancelBtn.classList.remove('hidden');
            if (topStatusBox) topStatusBox.style.display = 'flex';
            if (topUserText) {
                topUserText.textContent = `${activeCustomer.name} (ID: ${activeCustomer.login_id || activeCustomer.card_id})`;
            }
            if (logoutBtn) logoutBtn.style.display = 'inline-flex';
            if (loginBtnText) loginBtnText.textContent = tr('Switch ID', '계정 전환');
            if (showAllWrap) {
                showAllWrap.style.display = activeCustomer.is_admin ? 'flex' : 'none';
            }
            if (chkAll && !activeCustomer.is_admin) {
                chkAll.checked = false;
                showAllCustomerOrders = false;
            }
        } else {
            if (mainContainer) mainContainer.style.display = 'none';
            if (loginModal) loginModal.classList.remove('hidden');
            if (closeBtn) closeBtn.classList.add('hidden');
            if (cancelBtn) cancelBtn.classList.add('hidden');
            if (topStatusBox) topStatusBox.style.display = 'none';
            if (logoutBtn) logoutBtn.style.display = 'none';
            if (loginBtnText) loginBtnText.textContent = tr('ID Login', '포탈 로그인');
            const idInp = document.getElementById('portalLoginIdInput');
            if (idInp) setTimeout(() => idInp.focus(), 50);
        }
    }

    function initActiveCustomer() {
        updatePortalAuthGateUI();
    }

    function setActiveCustomer(customerObj, showNotification = true) {
        if (!customerObj) return;
        activeCustomer = normalizeCustomerDiscounts(customerObj);
        isPortalAuthenticated = true;
        localStorage.setItem(STORAGE_KEY_PORTAL_CUSTOMER, activeCustomer.card_id);

        showAllCustomerOrders = Boolean(activeCustomer.is_admin);
        const chkAll = document.getElementById('chkShowAllCustomerOrders');
        if (chkAll) chkAll.checked = showAllCustomerOrders;

        const selectEl = document.getElementById('portalQuickCustomerSelect');
        if (selectEl && customerContacts.some(c => c.card_id === activeCustomer.card_id)) {
            selectEl.value = activeCustomer.card_id;
        }

        updatePortalAuthGateUI();
        renderCustomerProfileAndDiscounts();
        renderProductOptionCards();
        updateLivePriceEstimate();
        renderLiveOrderTracker();

        if (showNotification) {
            showPortalToast(
                tr(
                    `Signed in as ${activeCustomer.name} (ID: ${activeCustomer.login_id || activeCustomer.card_id})`,
                    `${activeCustomer.name} (ID: ${activeCustomer.login_id || activeCustomer.card_id}) 계정으로 포탈에 로그인되었습니다.`
                )
            );
        }
    }

    async function authenticatePortalCustomer(loginIdRaw, passwordRaw) {
        const cleanId = String(loginIdRaw || '').trim();
        const inputPw = String(passwordRaw ?? '');

        if (!cleanId || !inputPw) {
            return {
                ok: false,
                errorEn: 'Please enter both your Contact Card ID and Password.',
                errorKo: 'Contact Card에 등록된 ID와 Password를 모두 입력해주세요.'
            };
        }

        loadCustomerContacts();
        if (supabaseClient) {
            await syncFromSupabaseIfAvailable();
        }

        const lowerId = cleanId.toLowerCase();
        const matchedContact = customerContacts.find(c => {
            const cLoginId = String(c.login_id || '').trim().toLowerCase();
            const cCardId = String(c.card_id || '').trim().toLowerCase();
            return (cLoginId && cLoginId === lowerId) || (!cLoginId && cCardId === lowerId);
        });

        if (!matchedContact) {
            const matchedEmployee = (allLoadedContactsCache || []).find(c => {
                if (!isInternalEmployeeContact(c)) return false;
                const cLoginId = String(c.login_id || '').trim().toLowerCase();
                const cCardId = String(c.card_id || '').trim().toLowerCase();
                const cEmail = String(c.email || '').trim().toLowerCase();
                return (cLoginId && cLoginId === lowerId) || (cCardId && cCardId === lowerId) || (cEmail && cEmail === lowerId);
            });
            if (matchedEmployee) {
                return {
                    ok: false,
                    errorEn: `ID "${cleanId}" is an internal Staff ERP account. Please use a Customer Online Order Portal account.`,
                    errorKo: `입력하신 ID("${cleanId}")는 내부 직원용 ERP 계정입니다. 고객사(Customer) 온라인 오더 포탈 계정으로 로그인해주세요.`
                };
            }
            return {
                ok: false,
                errorEn: `Customer Portal ID "${cleanId}" was not found. Please check the Customer Contact Card ID.`,
                errorKo: `입력하신 ID("${cleanId}")로 등록된 고객사(Customer) 계정을 찾을 수 없습니다. [1. Contacts > Customer]의 Portal ID를 확인해주세요.`
            };
        }

        const savedPw = String(matchedContact.login_password ?? matchedContact.password_plain ?? matchedContact.password ?? '');
        if (!savedPw) {
            return {
                ok: false,
                errorEn: `Contact Card "${matchedContact.name}" does not have a Password set yet. Please set a Password in 1. Contacts first.`,
                errorKo: `"${matchedContact.name}" Contact Card에 비밀번호(Password)가 설정되어 있지 않습니다. [1. Contacts]에서 비밀번호를 먼저 저장해주세요.`
            };
        }

        if (inputPw !== savedPw) {
            return {
                ok: false,
                errorEn: 'Incorrect Password. Please check the Password registered in your Contact Card.',
                errorKo: '비밀번호(Password)가 일치하지 않습니다. Contact Card에 등록된 비밀번호를 확인해주세요.'
            };
        }

        return {
            ok: true,
            customer: matchedContact
        };
    }

    function findCustomerByLoginOrCardId(identifier) {
        const clean = String(identifier || '').trim().toLowerCase();
        if (!clean) return null;
        loadCustomerContacts();
        return customerContacts.find(c =>
            String(c.login_id || '').toLowerCase() === clean ||
            String(c.card_id || '').toLowerCase() === clean
        ) || null;
    }

    // ========================================================================
    // 3. Render Customer Profile & Personalized 6-Product Discounts
    // ========================================================================
    function renderCustomerProfileAndDiscounts() {
        if (!activeCustomer) {
            activeCustomer = createDefaultPortalGuest();
        }

        const initials = String(activeCustomer.name || 'GS')
            .split(/\s+/)
            .slice(0, 2)
            .map(w => w.charAt(0).toUpperCase())
            .join('');

        setText('portalCustomerAvatar', initials || 'GS');
        setText('portalCustomerName', activeCustomer.name || tr('Direct Portal Customer', '온라인 포탈 고객'));
        setText('portalCustomerCardId', activeCustomer.card_id || 'CF-PORTAL');
        setText('portalCustomerType', activeCustomer.card_type || tr('Trade Customer', '일반 고객'));
        setText('portalCustomerLoginId', activeCustomer.login_id || activeCustomer.card_id);
        setText('portalCustomerContact', `${activeCustomer.contact_name || activeCustomer.name} (${activeCustomer.phone || '-'})`);
        setText('portalCreditTerm', `${Number(activeCustomer.credit_term || 0)} ${tr('Days', '일')}`);
        setText('portalCreditLimit', formatCurrency(activeCustomer.credit_limit || 0));
        setText('portalArBalance', formatCurrency(activeCustomer.ar_balance || 0));

        const selectedProduct = getSelectedProductCode();
        const stripEl = document.getElementById('portalDiscountStrip');
        if (stripEl) {
            stripEl.innerHTML = PRODUCT_CODES.map(code => {
                const rate = Number(activeCustomer.discounts?.[code] ?? 0);
                const hasVal = rate > 0 ? 'has-value' : '';
                const isSelected = code === selectedProduct ? 'selected-product' : '';
                return `
                    <div class="portal-disc-box disc-item ${hasVal} ${isSelected}" data-select-product="${code}" title="${escapeHtml(tr(`Click to configure ${code} (${rate}% Trade Discount)`, `${code} 품목 선택 (${rate}% 할인 적용)`))}">
                        <span class="p-name">${code}</span>
                        <span class="p-rate">${rate}% OFF</span>
                    </div>
                `;
            }).join('');

            stripEl.querySelectorAll('[data-select-product]').forEach(box => {
                box.addEventListener('click', () => {
                    const code = box.getAttribute('data-select-product');
                    selectProductInConfigurator(code);
                });
            });
        }
    }

    // ========================================================================
    // 4. Product Configurator & Live Price Estimator
    // ========================================================================
    function getSelectedProductCode() {
        const sel = document.getElementById('portalProduct');
        return (sel && sel.value) ? sel.value : 'Louvre';
    }

    function selectProductInConfigurator(productCode) {
        if (!PRODUCT_CATALOG[productCode]) return;
        const sel = document.getElementById('portalProduct');
        if (sel) sel.value = productCode;

        const spec = PRODUCT_CATALOG[productCode];
        const fabricSel = document.getElementById('portalFabricSpec');
        const motorSel = document.getElementById('portalMotorType');
        if (fabricSel && spec.defaultFabric) {
            const exists = Array.from(fabricSel.options).some(o => o.value === spec.defaultFabric);
            if (exists) fabricSel.value = spec.defaultFabric;
        }
        if (motorSel && spec.defaultMotor) {
            const exists = Array.from(motorSel.options).some(o => o.value === spec.defaultMotor);
            if (exists) motorSel.value = spec.defaultMotor;
        }

        renderCustomerProfileAndDiscounts();
        renderProductOptionCards();
        updateLivePriceEstimate();
    }

    function renderProductOptionCards() {
        const container = document.getElementById('portalProductCards');
        if (!container) return;

        const selectedCode = getSelectedProductCode();
        container.innerHTML = PRODUCT_CODES.map(code => {
            const item = PRODUCT_CATALOG[code];
            const disc = Number(activeCustomer?.discounts?.[code] ?? 0);
            const activeClass = code === selectedCode ? 'active' : '';
            const label = tr(item.nameEn, item.nameKo);
            return `
                <div class="prod-Option-card ${activeClass}" data-card-product="${code}">
                    <div class="prod-Option-top">
                        <span class="prod-Option-code">${code}</span>
                        <span class="prod-Option-disc-tag">${disc}% OFF</span>
                    </div>
                    <div class="prod-Option-desc">${escapeHtml(label)}</div>
                </div>
            `;
        }).join('');

        container.querySelectorAll('[data-card-product]').forEach(card => {
            card.addEventListener('click', () => {
                const code = card.getAttribute('data-card-product');
                selectProductInConfigurator(code);
            });
        });
    }

    function calculateCurrentOrderPricing() {
        const productCode = getSelectedProductCode();
        const catalogItem = PRODUCT_CATALOG[productCode] || PRODUCT_CATALOG.Louvre;

        const widthMm = Math.max(500, Number(document.getElementById('portalWidth')?.value || 3600));
        const dropMm = Math.max(500, Number(document.getElementById('portalDrop')?.value || 2500));
        const qty = Math.max(1, parseInt(document.getElementById('portalQty')?.value || '1', 10));
        const motorType = document.getElementById('portalMotorType')?.value || '';
        const frameColor = document.getElementById('portalFrameColor')?.value || '';
        const bracketType = document.getElementById('portalBracket')?.value || '';
        const discountPercent = Number(activeCustomer?.discounts?.[productCode] ?? 0);

        if (window.ERPState && typeof window.ERPState.calculateOrderPrice === 'function') {
            try {
                const erpCalc = window.ERPState.calculateOrderPrice({
                    product_code: productCode,
                    width_mm: widthMm,
                    drop_mm: dropMm,
                    motor_type: motorType,
                    frame_color: frameColor,
                    qty: qty,
                    customer_card_id: activeCustomer?.card_id,
                    discount_percent: discountPercent
                });
                const grossSubtotal = Math.round(erpCalc.unit_price * qty * 100) / 100;
                return {
                    productCode,
                    widthMm,
                    dropMm,
                    qty,
                    areaSqm: erpCalc.area_sqm || ((widthMm / 1000) * (dropMm / 1000)),
                    unitPrice: erpCalc.unit_price,
                    grossSubtotal,
                    discountPercent: erpCalc.discount_percent,
                    discountAmount: erpCalc.discount_amount,
                    netSubtotal: erpCalc.subtotal,
                    gstAmount: erpCalc.gst,
                    totalPayable: erpCalc.total_amount
                };
            } catch (_) {}
        }

        const basePrice = catalogItem.basePrice;
        const perSqm = catalogItem.perSqm;
        const areaSqm = (widthMm / 1000) * (dropMm / 1000);

        let motorSurcharge = 350;
        if (motorType.includes('Manual')) motorSurcharge = 0;
        else if (motorType.includes('IO') || motorType.includes('Wind Sensor')) motorSurcharge = 620;
        else if (motorType.includes('Linak')) motorSurcharge = 540;
        else if (motorType.includes('Somfy RTS')) motorSurcharge = 390;
        else if (motorType.includes('Alpha')) motorSurcharge = 245;

        let bracketSurcharge = 0;
        if (bracketType.includes('Freestanding Post')) bracketSurcharge = 450;
        else if (bracketType.includes('Fascia')) bracketSurcharge = 140;
        else if (bracketType.includes('Recess')) bracketSurcharge = 180;

        const rawUnitPrice = basePrice + (areaSqm * perSqm) + motorSurcharge + bracketSurcharge;
        const unitPrice = Math.round(rawUnitPrice * 100) / 100;
        const grossSubtotal = Math.round(unitPrice * qty * 100) / 100;
        const discountAmount = Math.round(grossSubtotal * (discountPercent / 100) * 100) / 100;
        const netSubtotal = Math.round((grossSubtotal - discountAmount) * 100) / 100;
        const gstAmount = Math.round(netSubtotal * 0.10 * 100) / 100;
        const totalPayable = Math.round((netSubtotal + gstAmount) * 100) / 100;

        return {
            productCode,
            widthMm,
            dropMm,
            qty,
            areaSqm,
            unitPrice,
            grossSubtotal,
            discountPercent,
            discountAmount,
            netSubtotal,
            gstAmount,
            totalPayable
        };
    }

    function updateLivePriceEstimate() {
        const p = calculateCurrentOrderPricing();

        setText(
            'estDiscountBadge',
            tr(`${p.productCode}: ${p.discountPercent}% OFF Applied`, `${p.productCode}: ${p.discountPercent}% 할인 적용`)
        );
        setText(
            'estBaseFormulaText',
            tr(
                `Unit Base Price (${p.widthMm} × ${p.dropMm}mm · ${p.areaSqm.toFixed(2)}m²):`,
                `단품 기준 단가 (${p.widthMm} × ${p.dropMm}mm · ${p.areaSqm.toFixed(2)}m²):`
            )
        );
        setText('estUnitPrice', formatCurrency(p.unitPrice));
        setText(
            'estGrossText',
            tr(
                `Gross Retail Subtotal (× ${p.qty} ${p.qty > 1 ? 'units' : 'unit'}):`,
                `할인 전 기본 합계 (× ${p.qty}개):`
            )
        );
        setText('estGrossSubtotal', formatCurrency(p.grossSubtotal));
        setText(
            'estDiscountLabel',
            tr(
                `Customer Trade Discount (${p.productCode} ${p.discountPercent}%):`,
                `고객사 품목 할인 (${p.productCode} ${p.discountPercent}%):`
            )
        );
        setText('estDiscountAmount', `-${formatCurrency(p.discountAmount)}`);
        setText('estNetSubtotal', formatCurrency(p.netSubtotal));
        setText('estGstAmount', formatCurrency(p.gstAmount));
        setText('estTotalPayable', `${formatCurrency(p.totalPayable)} AUD`);
    }

    // ========================================================================
    // 5. Shared Orders & Factory Jobs Data Bridge (Clean Empty State Compatible)
    // ========================================================================
    function getAllErpOrders() {
        let orders = [];

        if (window.ERPState) {
            if (typeof window.ERPState.reloadFromStorage === 'function') {
                window.ERPState.reloadFromStorage();
            }
            if (typeof window.ERPState.getOrders === 'function') {
                orders = window.ERPState.getOrders() || [];
            } else if (Array.isArray(window.ERPState.orders)) {
                orders = window.ERPState.orders;
            }
        }

        [STORAGE_KEY_ORDERS_V1, STORAGE_KEY_ORDERS].forEach(key => {
            const localRaw = localStorage.getItem(key);
            if (localRaw) {
                try {
                    const parsed = JSON.parse(localRaw);
                    if (Array.isArray(parsed)) {
                        orders = mergeOrderArrays(orders, parsed);
                    }
                } catch (_) {}
            }
        });

        return Array.isArray(orders) ? orders : [];
    }

    function mergeOrderArrays(arrA, arrB) {
        const map = new Map();
        (arrA || []).forEach(o => {
            const key = o.order_no || o.orderNo || o.id;
            if (key) map.set(key, o);
        });
        (arrB || []).forEach(o => {
            const key = o.order_no || o.orderNo || o.id;
            if (key) {
                const existing = map.get(key) || {};
                map.set(key, { ...existing, ...o });
            }
        });
        return Array.from(map.values());
    }

    function getAllErpJobs() {
        let jobs = [];

        if (window.ERPState) {
            if (typeof window.ERPState.reloadFromStorage === 'function') {
                window.ERPState.reloadFromStorage();
            }
            if (typeof window.ERPState.getJobs === 'function') {
                jobs = window.ERPState.getJobs() || [];
            } else if (Array.isArray(window.ERPState.jobs)) {
                jobs = window.ERPState.jobs;
            }
        }

        [STORAGE_KEY_JOBS_V1, STORAGE_KEY_JOBS, STORAGE_KEY_WORK_ORDERS].forEach(k => {
            const raw = localStorage.getItem(k);
            if (raw) {
                try {
                    const parsed = JSON.parse(raw);
                    if (Array.isArray(parsed) && parsed.length > 0) {
                        const map = new Map();
                        jobs.forEach(j => map.set(j.job_no || j.jobNo || j.id, j));
                        parsed.forEach(j => map.set(j.job_no || j.jobNo || j.id, { ...(map.get(j.job_no || j.jobNo || j.id) || {}), ...j }));
                        jobs = Array.from(map.values());
                    }
                } catch (_) {}
            }
        });

        return Array.isArray(jobs) ? jobs : [];
    }

    async function saveNewPortalOrder(newOrder) {
        if (window.ERPState && typeof window.ERPState.addOrder === 'function') {
            window.ERPState.addOrder(newOrder);
        } else {
            const currentOrders = getAllErpOrders();
            const updatedOrders = [newOrder, ...currentOrders.filter(o => (o.order_no || o.orderNo) !== newOrder.order_no)];
            localStorage.setItem(STORAGE_KEY_ORDERS_V1, JSON.stringify(updatedOrders));
            localStorage.setItem(STORAGE_KEY_ORDERS, JSON.stringify(updatedOrders));
        }

        if (supabaseClient) {
            try {
                await supabaseClient.from('orders').insert([{
                    order_no: newOrder.order_no,
                    source: 'Portal',
                    portal_status: 'Pending Approval',
                    customer_card_id: newOrder.customer_card_id,
                    customer_name: newOrder.customer_name,
                    product_code: newOrder.product_code,
                    width_mm: newOrder.width_mm,
                    drop_mm: newOrder.drop_mm,
                    frame_color: newOrder.frame_color,
                    fabric_spec: newOrder.fabric_spec,
                    motor_type: newOrder.motor_type,
                    control_side: newOrder.control_side,
                    qty: newOrder.qty,
                    unit_price: newOrder.unit_price,
                    discount_percent: newOrder.discount_percent,
                    subtotal: newOrder.subtotal,
                    gst: newOrder.gst,
                    total_amount: newOrder.total_amount,
                    payment_status: 'Unpaid',
                    paid_amount: 0,
                    production_stage: 'Pending',
                    po_reference: newOrder.po_reference,
                    notes: newOrder.notes,
                    created_by: newOrder.created_by
                }]);
            } catch (_) {}
        }

        window.dispatchEvent(new CustomEvent('erp-data-changed', {
            detail: { source: 'portal', action: 'create-order', order: newOrder }
        }));
    }

    // ========================================================================
    // 6. Real-Time 8-Stage Order & Factory Production Status Tracker
    // ========================================================================
    function resolveOrderStageIndex(order, linkedJob) {
        const rawStage = String(
            linkedJob?.current_stage ||
            linkedJob?.stage ||
            order?.production_stage ||
            order?.stage ||
            ''
        ).trim().toLowerCase();

        if (rawStage === 'dispatch' || rawStage === 'completed' || rawStage === 'dispatched' || rawStage === 'ready' || rawStage === 'dispatch / ready') {
            return 7;
        }
        if (rawStage === 'packing') return 6;
        if (rawStage === 'assemble' || rawStage === 'assembly') return 5;
        if (rawStage === 'coating' || rawStage === 'powder coating') return 4;
        if (rawStage === 'cutting') return 3;
        if (rawStage === 'fabric') return 2;

        const portalStatus = String(order?.portal_status || order?.status || '').trim().toLowerCase();
        if (linkedJob || portalStatus === 'approved' || portalStatus === 'confirmed' || String(order?.source).toLowerCase() === 'internal') {
            return 1;
        }

        return 0;
    }

    function renderLiveOrderTracker() {
        const container = document.getElementById('portalOrdersTrackerList');
        if (!container) return;

        const allOrders = getAllErpOrders();
        const allJobs = getAllErpJobs();

        let customerOrders = allOrders.filter(o => {
            if (!isPortalAuthenticated || !activeCustomer) return false;
            if (showAllCustomerOrders && activeCustomer.is_admin) return true;
            const cId = o.customer_card_id || o.card_id || o.customerId || '';
            const cName = String(o.customer_name || o.customerName || '').toLowerCase();
            return (
                cId === activeCustomer.card_id ||
                cName === String(activeCustomer.name || '').toLowerCase()
            );
        });

        setText('portalOrderCountBadge', String(customerOrders.length));

        if (currentTrackFilter !== 'ALL') {
            customerOrders = customerOrders.filter(order => {
                const orderNo = order.order_no || order.orderNo;
                const linkedJob = allJobs.find(j => (j.order_no || j.orderNo) === orderNo || j.order_id === order.id);
                const stageIdx = resolveOrderStageIndex(order, linkedJob);

                if (currentTrackFilter === 'Pending Approval') return stageIdx === 0;
                if (currentTrackFilter === 'In Production') return stageIdx >= 1 && stageIdx <= 6;
                if (currentTrackFilter === 'Dispatch') return stageIdx === 7;
                return true;
            });
        }

        if (customerOrders.length === 0) {
            container.innerHTML = `
                <div style="text-align:center;padding:32px 16px;color:#64748b;background:#f8fafc;border:1px dashed #cbd5e1;border-radius:8px;">
                    <p style="font-weight:700;font-size:13.5px;color:#334155;margin-bottom:4px;">${escapeHtml(tr('No orders registered yet', '등록된 주문 내역이 없습니다'))}</p>
                    <p style="font-size:12px;">${escapeHtml(tr('Use the New Online Product Order Configurator on the left to submit an order.', '좌측 온라인 제품 주문 설정기에서 신규 주문을 접수해 보세요.'))}</p>
                </div>
            `;
            return;
        }

        container.innerHTML = customerOrders.map(order => {
            const orderNo = order.order_no || order.orderNo || 'ORD-NEW';
            const linkedJob = allJobs.find(j => (j.order_no || j.orderNo) === orderNo || (j.order_id && j.order_id === order.id));
            const stageIdx = resolveOrderStageIndex(order, linkedJob);
            const currentStageObj = PORTAL_TRACKING_STAGES[stageIdx] || PORTAL_TRACKING_STAGES[0];
            const currentStageLabel = tr(currentStageObj.en, currentStageObj.ko);

            const prodCode = order.product_code || order.product || 'Louvre';
            const widthMm = order.width_mm || order.width || 3600;
            const dropMm = order.drop_mm || order.drop || 2500;
            const qty = order.qty || 1;
            const discountPct = Number(order.discount_percent ?? order.discount_rate ?? 0);
            const totalAmt = Number(order.total_amount ?? order.total ?? 0);
            const poRef = order.po_reference || order.po_ref || 'N/A';

            let statusTagClass = 'approved';
            let statusTagLabel = `${tr('Stage', '단계')} ${stageIdx + 1}/8: ${currentStageLabel}`;
            if (stageIdx === 0) {
                statusTagClass = 'pending';
                statusTagLabel = tr('Pending Office Approval', '본사 승인 대기');
            } else if (stageIdx === 7) {
                statusTagClass = 'dispatched';
                statusTagLabel = tr('Dispatch / Ready for Pickup', '출고 / 픽업 준비 완료');
            }

            const jobBadgeHtml = linkedJob
                ? `<span class="job-no-badge active-job" title="Factory Work Order Assigned">${escapeHtml(tr('Job:', '작업지시서:'))} ${escapeHtml(linkedJob.job_no || linkedJob.jobNo)}</span>`
                : `<span class="job-no-badge">${escapeHtml(tr('Awaiting Job Sheet', '작업지시서 생성 대기'))}</span>`;

            const stepsHtml = PORTAL_TRACKING_STAGES.map((st, idx) => {
                let stateClass = '';
                let dotContent = String(idx + 1);
                if (idx < stageIdx) {
                    stateClass = 'done';
                    dotContent = '✓';
                } else if (idx === stageIdx) {
                    stateClass = 'current';
                    dotContent = String(idx + 1);
                }
                const stepLabel = tr(st.en, st.ko);
                return `
                    <div class="stage-step-item ${stateClass}" data-stage-name="${escapeHtml(st.key)}">
                        <div class="stage-dot">${dotContent}</div>
                        <div class="stage-label">${escapeHtml(stepLabel)}</div>
                    </div>
                `;
            }).join('');

            const hasIssue = Boolean(linkedJob?.has_issue || order?.has_issue);
            const issueDesc = linkedJob?.issue_description || order?.issue_description || tr('Factory quality check in progress', '공장 품질 확인 중');
            const issueHtml = hasIssue ? `
                <div class="issue-alert-strip">
                    <span>⚠️ <strong>${escapeHtml(tr('Factory Hold / Notice:', '공장 공정 이슈 알림:'))}</strong> ${escapeHtml(issueDesc)}</span>
                </div>
            ` : '';

            return `
                <article class="order-track-card" data-order-no="${escapeHtml(orderNo)}" data-current-stage="${escapeHtml(currentStageObj.key)}">
                    <div class="order-track-top">
                        <div>
                            <div class="order-id-group">
                                <span class="order-no-badge">${escapeHtml(orderNo)}</span>
                                ${jobBadgeHtml}
                                <span class="portal-status-tag ${statusTagClass}">${escapeHtml(statusTagLabel)}</span>
                                <span style="font-size:11px;color:#64748b;font-weight:600;">PO: ${escapeHtml(poRef)}</span>
                            </div>
                            <div style="font-size:11.5px;color:#475569;margin-top:3px;">
                                ${escapeHtml(tr('Customer:', '고객사:'))} <strong>${escapeHtml(order.customer_name || order.customerName || '')}</strong>
                                (${escapeHtml(order.customer_card_id || order.card_id || '')})
                                · ${escapeHtml(tr('Source:', '접수 경로:'))} <strong>${escapeHtml(order.source || 'Portal')}</strong>
                            </div>
                        </div>

                        <div class="order-price-summary">
                            <div class="total-aud">${formatCurrency(totalAmt)} <span style="font-size:10.5px;font-weight:600;color:#64748b;">AUD (Incl. GST)</span></div>
                            <div class="disc-meta">${escapeHtml(prodCode)} ${escapeHtml(tr('Discount:', '할인:'))} ${discountPct}% OFF · ${escapeHtml(tr('Qty:', '수량:'))} ${qty}</div>
                        </div>
                    </div>

                    <div class="order-specs-bar">
                        <span class="spec-chip">${escapeHtml(tr('Product:', '품목:'))} <strong>${escapeHtml(prodCode)}</strong></span>
                        <span>|</span>
                        <span class="spec-chip">${escapeHtml(tr('Size:', '치수:'))} <strong>${escapeHtml(String(widthMm))} × ${escapeHtml(String(dropMm))} mm</strong></span>
                        <span>|</span>
                        <span class="spec-chip">${escapeHtml(tr('Color:', '색상:'))} <strong>${escapeHtml(order.frame_color || 'Monument')}</strong></span>
                        <span>|</span>
                        <span class="spec-chip">${escapeHtml(tr('Spec:', '사양:'))} <strong>${escapeHtml(order.fabric_spec || order.fabric || 'Standard')}</strong></span>
                        <span>|</span>
                        <span class="spec-chip">${escapeHtml(tr('Motor:', '모터:'))} <strong>${escapeHtml(order.motor_type || order.motor || 'Somfy RTS')} (${escapeHtml(order.control_side || 'Right')})</strong></span>
                    </div>

                    <div class="stage-stepper-wrap">
                        <div class="stage-stepper-header">
                            <span>${escapeHtml(tr('LIVE FACTORY PRODUCTION PIPELINE (8 STAGES)', '실시간 공장 생산 공정 파이프라인 (8단계)'))}</span>
                            <span>${escapeHtml(tr('Current Stage:', '현재 진행 단계:'))} <strong>${escapeHtml(currentStageLabel)}</strong> ${linkedJob?.assigned_worker ? `· ${escapeHtml(tr('Tech:', '담당:'))} ${escapeHtml(linkedJob.assigned_worker)}` : ''}</span>
                        </div>
                        <div class="stage-stepper-grid">
                            ${stepsHtml}
                        </div>
                    </div>
                    ${issueHtml}
                </article>
            `;
        }).join('');
    }

    // ========================================================================
    // 7. Event Bindings
    // ========================================================================
    function bindPortalEvents() {
        // Language Toggle Button (#btnPortalToggleLang)
        const langBtn = document.getElementById('btnPortalToggleLang');
        if (langBtn) {
            langBtn.addEventListener('click', () => {
                if (window.ERPI18n && typeof window.ERPI18n.toggleLang === 'function') {
                    window.ERPI18n.toggleLang();
                }
                syncLangButtonLabel();
            });
        }

        // Listen for language changes
        window.addEventListener('erp-language-changed', () => {
            syncLangButtonLabel();
            populateQuickCustomerSelector();
            renderCustomerProfileAndDiscounts();
            renderProductOptionCards();
            updateLivePriceEstimate();
            renderLiveOrderTracker();
        });

        // Open / Close Customer ID & Password Login Modal
        const loginModal = document.getElementById('portalLoginModal');
        const btnOpenLogin = document.getElementById('btnOpenPortalLoginModal');
        const btnCloseLogin = document.getElementById('btnClosePortalLoginModal');
        const btnCancelLogin = document.getElementById('btnCancelPortalLogin');
        const btnLogout = document.getElementById('btnPortalLogout');
        const btnToggleLoginPw = document.getElementById('btnTogglePortalLoginPw');

        if (btnOpenLogin && loginModal) {
            btnOpenLogin.addEventListener('click', () => {
                const errEl = document.getElementById('portalLoginError');
                if (errEl) errEl.classList.add('hidden');
                loginModal.classList.remove('hidden');
                const inp = document.getElementById('portalLoginIdInput');
                if (inp) inp.focus();
            });
        }

        [btnCloseLogin, btnCancelLogin].forEach(btn => {
            if (btn && loginModal) {
                btn.addEventListener('click', () => {
                    if (isPortalAuthenticated && activeCustomer) {
                        loginModal.classList.add('hidden');
                    }
                });
            }
        });

        if (btnLogout) {
            btnLogout.addEventListener('click', () => {
                isPortalAuthenticated = false;
                activeCustomer = null;
                const idInp = document.getElementById('portalLoginIdInput');
                const pwInp = document.getElementById('portalLoginPasswordInput');
                const errEl = document.getElementById('portalLoginError');
                if (idInp) idInp.value = '';
                if (pwInp) {
                    pwInp.value = '';
                    pwInp.type = 'password';
                }
                if (btnToggleLoginPw) btnToggleLoginPw.textContent = tr('Show', '표시');
                if (errEl) errEl.classList.add('hidden');
                updatePortalAuthGateUI();
            });
        }

        if (btnToggleLoginPw) {
            btnToggleLoginPw.addEventListener('click', () => {
                const pwInp = document.getElementById('portalLoginPasswordInput');
                if (!pwInp) return;
                if (pwInp.type === 'password') {
                    pwInp.type = 'text';
                    btnToggleLoginPw.textContent = tr('Hide', '숨기기');
                } else {
                    pwInp.type = 'password';
                    btnToggleLoginPw.textContent = tr('Show', '표시');
                }
            });
        }

        // Customer Login Form Submit (Strict Contact Card ID + Password)
        const loginForm = document.getElementById('portalLoginForm');
        if (loginForm) {
            loginForm.addEventListener('submit', async e => {
                e.preventDefault();
                const idVal = document.getElementById('portalLoginIdInput')?.value || '';
                const pwVal = document.getElementById('portalLoginPasswordInput')?.value ?? '';
                const errEl = document.getElementById('portalLoginError');

                const authResult = await authenticatePortalCustomer(idVal, pwVal);
                if (!authResult.ok || !authResult.customer) {
                    if (errEl) {
                        errEl.textContent = tr(authResult.errorEn, authResult.errorKo);
                        errEl.classList.remove('hidden');
                    }
                    return;
                }

                if (errEl) errEl.classList.add('hidden');
                const pwInp = document.getElementById('portalLoginPasswordInput');
                if (pwInp) {
                    pwInp.value = '';
                    pwInp.type = 'password';
                }
                if (btnToggleLoginPw) btnToggleLoginPw.textContent = tr('Show', '표시');
                setActiveCustomer(authResult.customer, true);
                if (loginModal) loginModal.classList.add('hidden');
            });
        }

        // Live Configurator inputs -> recalculate price in real time
        const configInputs = [
            'portalProduct',
            'portalQty',
            'portalWidth',
            'portalDrop',
            'portalFrameColor',
            'portalFabricSpec',
            'portalMotorType',
            'portalControlSide',
            'portalBracket'
        ];
        configInputs.forEach(id => {
            const el = document.getElementById(id);
            if (el) {
                const handler = () => {
                    if (id === 'portalProduct') {
                        renderCustomerProfileAndDiscounts();
                        renderProductOptionCards();
                    }
                    updateLivePriceEstimate();
                };
                el.addEventListener('input', handler);
                el.addEventListener('change', handler);
            }
        });

        // Order Form Submission
        const orderForm = document.getElementById('portalOrderForm');
        if (orderForm) {
            orderForm.addEventListener('submit', async e => {
                e.preventDefault();
                await handlePortalOrderSubmit();
            });
        }

        // Tracker Filter Pills
        const filterContainer = document.getElementById('portalTrackerFilters');
        if (filterContainer) {
            filterContainer.querySelectorAll('[data-track-filter]').forEach(btn => {
                btn.addEventListener('click', () => {
                    filterContainer.querySelectorAll('[data-track-filter]').forEach(b => b.classList.remove('active'));
                    btn.classList.add('active');
                    currentTrackFilter = btn.getAttribute('data-track-filter') || 'ALL';
                    renderLiveOrderTracker();
                });
            });
        }

        // Show All Customer Orders Checkbox
        const chkAll = document.getElementById('chkShowAllCustomerOrders');
        if (chkAll) {
            chkAll.addEventListener('change', () => {
                showAllCustomerOrders = chkAll.checked;
                renderLiveOrderTracker();
            });
        }

        // View Mode Tabs (Split / Configurator / Tracker)
        document.querySelectorAll('[data-portal-view]').forEach(tabBtn => {
            tabBtn.addEventListener('click', () => {
                document.querySelectorAll('[data-portal-view]').forEach(b => b.classList.remove('active'));
                tabBtn.classList.add('active');
                currentPortalViewMode = tabBtn.getAttribute('data-portal-view') || 'split';
                updateWorkspaceViewMode();
            });
        });

        // Manual Live Sync Button
        const btnRefresh = document.getElementById('btnRefreshPortalTracker');
        if (btnRefresh) {
            btnRefresh.addEventListener('click', () => {
                loadCustomerContacts();
                if (activeCustomer) {
                    const refreshed = customerContacts.find(c => c.card_id === activeCustomer.card_id);
                    if (refreshed) activeCustomer = refreshed;
                }
                renderCustomerProfileAndDiscounts();
                updateLivePriceEstimate();
                renderLiveOrderTracker();
                showPortalToast(tr('Synced latest Order & Factory Stage status from GSWORLD ERP!', 'GSWORLD ERP 최신 주문 및 공장 생산 현황과 동기화되었습니다!'));
            });
        }

        // Cross-tab & same-tab real-time listeners
        window.addEventListener('storage', () => {
            loadCustomerContacts();
            if (activeCustomer) {
                const refreshed = customerContacts.find(c => c.card_id === activeCustomer.card_id);
                if (refreshed) activeCustomer = refreshed;
            }
            renderCustomerProfileAndDiscounts();
            updateLivePriceEstimate();
            renderLiveOrderTracker();
        });

        window.addEventListener('erp-data-changed', () => {
            loadCustomerContacts();
            renderCustomerProfileAndDiscounts();
            updateLivePriceEstimate();
            renderLiveOrderTracker();
        });
    }

    function updateWorkspaceViewMode() {
        const grid = document.getElementById('portalWorkspaceGrid');
        const configSec = document.getElementById('portalConfiguratorSection');
        const trackerSec = document.getElementById('portalTrackerSection');
        if (!grid || !configSec || !trackerSec) return;

        grid.classList.remove('mode-configurator', 'mode-tracker');
        configSec.style.display = '';
        trackerSec.style.display = '';

        if (currentPortalViewMode === 'configurator') {
            grid.classList.add('mode-configurator');
            trackerSec.style.display = 'none';
        } else if (currentPortalViewMode === 'tracker') {
            grid.classList.add('mode-tracker');
            configSec.style.display = 'none';
        }
    }

    async function handlePortalOrderSubmit() {
        if (!isPortalAuthenticated || !activeCustomer) {
            updatePortalAuthGateUI();
            return;
        }

        const pricing = calculateCurrentOrderPricing();
        const frameColor = document.getElementById('portalFrameColor')?.value || 'Dulux Monument Matt';
        const fabricSpec = document.getElementById('portalFabricSpec')?.value || '200mm Heavy Extruded Aluminium Louvre Blade';
        const motorType = document.getElementById('portalMotorType')?.value || 'Somfy RTS 50Nm + Situo 1 Remote';
        const controlSide = document.getElementById('portalControlSide')?.value || 'Right';
        const bracketType = document.getElementById('portalBracket')?.value || 'Wall Face Mount (Standard)';
        const poRefInput = document.getElementById('portalPoRef');
        const notesInput = document.getElementById('portalNotes');

        const poReference = (poRefInput?.value || '').trim() || `PO-${activeCustomer.card_id}-${Date.now().toString().slice(-4)}`;
        const deliveryNotes = (notesInput?.value || '').trim();
        const combinedNotes = bracketType
            ? `[Bracket: ${bracketType}] ${deliveryNotes}`.trim()
            : deliveryNotes;

        const existingOrders = getAllErpOrders();
        const nextSeq = existingOrders.length + 101;
        const orderNo = `PRT-2026-${String(nextSeq).padStart(3, '0')}`;

        const newOrder = {
            id: `ord-portal-${Date.now()}`,
            order_no: orderNo,
            orderNo: orderNo,
            source: 'Portal',
            order_source: 'Portal',
            portal_status: 'Pending Approval',
            status: 'Pending Approval',
            customer_id: activeCustomer.id || activeCustomer.card_id,
            customer_card_id: activeCustomer.card_id,
            card_id: activeCustomer.card_id,
            customer_name: activeCustomer.name,
            customerName: activeCustomer.name,
            product_code: pricing.productCode,
            product: pricing.productCode,
            width_mm: pricing.widthMm,
            width: pricing.widthMm,
            drop_mm: pricing.dropMm,
            drop: pricing.dropMm,
            projection_mm: pricing.dropMm,
            frame_color: frameColor,
            fabric_spec: fabricSpec,
            fabric: fabricSpec,
            motor_type: motorType,
            motor: motorType,
            control_side: controlSide,
            bracket_type: bracketType,
            hood_bracket: bracketType,
            qty: pricing.qty,
            unit_price: pricing.unitPrice,
            discount_percent: pricing.discountPercent,
            discount_rate: pricing.discountPercent,
            discount_amount: pricing.discountAmount,
            subtotal: pricing.netSubtotal,
            gst: pricing.gstAmount,
            total_amount: pricing.totalPayable,
            total: pricing.totalPayable,
            payment_status: 'Unpaid',
            paid_amount: 0,
            production_stage: 'Pending',
            stage: 'Order Submitted',
            po_reference: poReference,
            notes: combinedNotes,
            created_by: activeCustomer.login_id || activeCustomer.card_id,
            created_at: new Date().toISOString(),
            order_date: new Date().toISOString().slice(0, 10)
        };

        await saveNewPortalOrder(newOrder);

        currentTrackFilter = 'ALL';
        const filterContainer = document.getElementById('portalTrackerFilters');
        if (filterContainer) {
            filterContainer.querySelectorAll('[data-track-filter]').forEach(b => {
                b.classList.toggle('active', b.getAttribute('data-track-filter') === 'ALL');
            });
        }

        renderLiveOrderTracker();

        if (poRefInput) {
            const match = poReference.match(/^(.*?)(\d+)$/);
            if (match) {
                const nextNum = parseInt(match[2], 10) + 1;
                poRefInput.value = `${match[1]}${String(nextNum).padStart(match[2].length, '0')}`;
            }
        }

        showPortalToast(
            tr(
                `Order ${orderNo} (${pricing.productCode} · ${formatCurrency(pricing.totalPayable)} incl. GST) submitted to GSWORLD ERP!`,
                `주문 ${orderNo} (${pricing.productCode} · ${formatCurrency(pricing.totalPayable)} GST 포함) 건이 GSWORLD ERP로 접수되었습니다!`
            )
        );
    }

    // ========================================================================
    // 8. Utilities
    // ========================================================================
    function setText(id, text) {
        const el = document.getElementById(id);
        if (el) el.textContent = text;
    }

    function formatCurrency(val) {
        const num = Number(val) || 0;
        return '$' + num.toLocaleString('en-AU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }

    function escapeHtml(str) {
        return String(str ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }

    let toastTimer = null;
    function showPortalToast(message) {
        const toast = document.getElementById('portalToast');
        const text = document.getElementById('portalToastText');
        if (!toast || !text) return;
        text.textContent = message;
        toast.classList.remove('hidden');
        if (toastTimer) clearTimeout(toastTimer);
        toastTimer = setTimeout(() => {
            toast.classList.add('hidden');
        }, 4000);
    }

    // Expose public Portal API for integration & E2E verification
    window.PortalApp = {
        loginAsCustomer: (idOrCard) => {
            const found = findCustomerByLoginOrCardId(idOrCard);
            if (found) setActiveCustomer(found, true);
            return found;
        },
        getActiveCustomer: () => activeCustomer,
        calculatePricing: calculateCurrentOrderPricing,
        refreshTracker: renderLiveOrderTracker,
        getOrders: getAllErpOrders
    };
})();
