// ============================================================================
// GSWORLD TOTAL ERP SYSTEM - Online Customer Order & Live Progress Portal
// File: js/portal.js
// Features:
//   1. Exact Internal ERP Sales Order Configurator (embedded via OrdersModule
//      Portal Mode — Full Set / Kit Only / Skin Only / Parts / Others, STEP 1~5,
//      multi-item orders, brackets, sensors, LED, valance, dispatch method)
//   2. Private Customer Drafts (Visible & editable ONLY to the logged-in company;
//      invisible to Head Office until submitted as a QUOTE to ERP Online Orders)
//   3. 4-Stage Active Order Progress Tracker:
//      - Awaiting           : Submitted as QUOTE, awaiting conversion to ORDER
//      - Order Confirmation : Converted to ORDER, awaiting Work Direction
//      - Processing         : Work Direction issued, in production (before Assemble done)
//      - Ready to Dispatch  : Assemble completed, ready for dispatch/pickup
//   4. Completed Order Archive:
//      - Archive            : Dispatch completed order history with search
// ============================================================================

(function () {
    'use strict';

    const STORAGE_KEY_CONTACTS_V2 = 'gsworld_erp_contacts_v2';
    const STORAGE_KEY_CONTACTS_V1 = 'gsworld_erp_contacts';
    const STORAGE_KEY_ORDERS_V1 = 'gsworld_erp_orders_v1';
    const STORAGE_KEY_ORDERS = 'gsworld_erp_orders';
    const STORAGE_KEY_JOBS_V1 = 'gsworld_erp_jobs_v1';
    const STORAGE_KEY_JOBS = 'gsworld_erp_jobs';
    const STORAGE_KEY_WORK_ORDERS = 'gsworld_erp_work_orders';
    const STORAGE_KEY_SUPABASE = 'gsworld_erp_supabase_config';
    const STORAGE_KEY_PORTAL_CUSTOMER = 'gsworld_erp_portal_session_v1';
    // Strictly private Customer Drafts store — never read by Internal ERP
    const STORAGE_KEY_PORTAL_DRAFTS = 'gsworld_erp_portal_private_drafts_v1';

    const PRODUCT_CODES = ['FAA', 'WA', 'OZTECH', 'Genius', 'TruScreen', 'Louvre'];

    const CUSTOMER_TRACKING_STAGES = [
        { key: 'Awaiting',           label: 'Awaiting',           sub: 'Quote Received' },
        { key: 'Order Confirmation', label: 'Order Confirmation', sub: 'Order Confirmed' },
        { key: 'Processing',         label: 'Processing',         sub: 'In Production' },
        { key: 'Ready to Dispatch',  label: 'Ready to Dispatch',  sub: 'Assemble Done' }
    ];

    function createDefaultPortalGuest() {
        return {
            id: 'portal-guest',
            card_id: 'CF-PORTAL',
            category: 'Customer',
            card_type: 'Direct Portal Customer',
            name: 'Direct Portal Customer',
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
    let allLoadedContactsCache = [];
    let activeCustomer = null;
    let isPortalAuthenticated = false;
    let currentPortalTab = 'new-order';   // 'new-order' | 'drafts' | 'active' | 'archive'
    let currentTrackFilter = 'ALL';       // 'ALL' | 'Awaiting' | 'Order Confirmation' | 'Processing' | 'Ready to Dispatch'
    let archiveSearchQuery = '';
    let editingDraftId = null;
    let selectedShortcutProduct = 'FAA';

    // ========================================================================
    // 1. Initialization & Cloud Sync
    // ========================================================================
    document.addEventListener('DOMContentLoaded', async () => {
        if (window.lucide && typeof window.lucide.createIcons === 'function') {
            window.lucide.createIcons();
        }

        initSupabase();
        loadCustomerContacts();
        bindPortalEvents();
        updatePortalAuthGateUI();

        await syncFromSupabaseIfAvailable();
    });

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
                if (!window.erpSupabaseClient) {
                    window.erpSupabaseClient = supabaseClient;
                }
            }
        } catch (err) {
            console.warn('Portal Supabase init skipped:', err);
        }
    }

    function getDraftCloudKey(cardId) {
        const clean = String(cardId || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '_');
        return clean ? `portal_customer_drafts_${clean}` : '';
    }

    async function syncFromSupabaseIfAvailable() {
        if (!supabaseClient) return;
        try {
            // Hydrate live Settings catalogs (Price DB, Upgrades, Parts) so Portal matches ERP 1:1
            try {
                if (window.ERPPriceDB && typeof window.ERPPriceDB.syncFromSupabase === 'function') {
                    await window.ERPPriceDB.syncFromSupabase();
                }
                if (window.ERPUpgradeCatalog && typeof window.ERPUpgradeCatalog.syncFromSupabase === 'function') {
                    await window.ERPUpgradeCatalog.syncFromSupabase();
                }
                if (window.ERPPartCatalog && typeof window.ERPPartCatalog.syncFromSupabase === 'function') {
                    await window.ERPPartCatalog.syncFromSupabase();
                }
            } catch (_) {}

            // 1) Contacts
            const { data: cloudContacts, error: cErr } = await supabaseClient
                .from('contacts')
                .select('*');
            if (!cErr && Array.isArray(cloudContacts) && cloudContacts.length > 0) {
                mergeCloudCustomers(cloudContacts);
            }

            // 2) Live Orders & Jobs snapshots + tables
            const settingsKeys = ['orders_full_snapshot_v1', 'jobs_full_snapshot_v1'];
            const draftKey = (activeCustomer && activeCustomer.card_id) ? getDraftCloudKey(activeCustomer.card_id) : '';
            if (draftKey) settingsKeys.push(draftKey);

            const [snapRes, ordRes, jobRes] = await Promise.all([
                supabaseClient.from('erp_settings').select('setting_key, setting_value, updated_at').in('setting_key', settingsKeys),
                supabaseClient.from('orders').select('*').order('created_at', { ascending: false }).limit(1000),
                supabaseClient.from('work_orders').select('*').order('created_at', { ascending: false }).limit(1000)
            ]);

            // Merge Orders
            const localOrders = getAllErpOrders();
            let mergedOrders = [...localOrders];
            const ordSnapRow = (!snapRes.error && Array.isArray(snapRes.data))
                ? snapRes.data.find(r => r && r.setting_key === 'orders_full_snapshot_v1')
                : null;
            if (ordSnapRow && ordSnapRow.setting_value && Array.isArray(ordSnapRow.setting_value.orders)) {
                mergedOrders = mergeOrderArrays(mergedOrders, ordSnapRow.setting_value.orders);
            }
            if (!ordRes.error && Array.isArray(ordRes.data) && ordRes.data.length > 0) {
                mergedOrders = mergeOrderArrays(mergedOrders, ordRes.data);
            }
            if (mergedOrders.length > 0) {
                try {
                    localStorage.setItem(STORAGE_KEY_ORDERS_V1, JSON.stringify(mergedOrders));
                    localStorage.setItem(STORAGE_KEY_ORDERS, JSON.stringify(mergedOrders));
                    if (window.ERPState) window.ERPState.orders = mergedOrders;
                } catch (_) {}
            }

            // Merge Jobs
            const localJobs = getAllErpJobs();
            let mergedJobs = [...localJobs];
            const jobSnapRow = (!snapRes.error && Array.isArray(snapRes.data))
                ? snapRes.data.find(r => r && r.setting_key === 'jobs_full_snapshot_v1')
                : null;
            if (jobSnapRow && jobSnapRow.setting_value && Array.isArray(jobSnapRow.setting_value.jobs)) {
                mergedJobs = mergeJobArrays(mergedJobs, jobSnapRow.setting_value.jobs);
            }
            if (!jobRes.error && Array.isArray(jobRes.data) && jobRes.data.length > 0) {
                mergedJobs = mergeJobArrays(mergedJobs, jobRes.data);
            }
            if (mergedJobs.length > 0) {
                try {
                    localStorage.setItem(STORAGE_KEY_JOBS_V1, JSON.stringify(mergedJobs));
                    localStorage.setItem(STORAGE_KEY_JOBS, JSON.stringify(mergedJobs));
                    if (window.ERPState) window.ERPState.jobs = mergedJobs;
                } catch (_) {}
            }

            // Merge Customer's Own Private Drafts
            if (draftKey && !snapRes.error && Array.isArray(snapRes.data)) {
                const draftRow = snapRes.data.find(r => r && r.setting_key === draftKey);
                if (draftRow && draftRow.setting_value && Array.isArray(draftRow.setting_value.drafts)) {
                    mergeCloudPrivateDrafts(activeCustomer.card_id, draftRow.setting_value.drafts, draftRow.setting_value.deleted_ids || []);
                }
            }

            if (isPortalAuthenticated && activeCustomer) {
                renderPortalCountsAndViews();
            }
        } catch (err) {
            console.warn('Portal Supabase sync warning:', err);
        }
    }

    function isPortalCustomerContact(c) {
        if (!c || !c.card_id) return false;
        const cat = String(c.category || '').trim().toLowerCase();
        const cardIdUpper = String(c.card_id || '').trim().toUpperCase();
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
        if (activeCustomer && isPortalAuthenticated) {
            const updated = customerContacts.find(c => c.card_id === activeCustomer.card_id);
            if (updated) {
                activeCustomer = updated;
                renderCustomerProfileAndDiscounts();
            }
        }
    }

    // ========================================================================
    // 2. Contacts & Customer Login Management (Strict Customer ID / PW)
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

        if (!Array.isArray(allContacts) || allContacts.length === 0) {
            const rawV2 = localStorage.getItem(STORAGE_KEY_CONTACTS_V2);
            const rawV1 = localStorage.getItem(STORAGE_KEY_CONTACTS_V1);
            try {
                if (rawV2) allContacts = JSON.parse(rawV2);
                else if (rawV1) allContacts = JSON.parse(rawV1);
            } catch (_) {
                allContacts = [];
            }
        }

        if (!Array.isArray(allContacts) || allContacts.length === 0) {
            allContacts = (typeof INITIAL_SAMPLE_CONTACTS !== 'undefined' && Array.isArray(INITIAL_SAMPLE_CONTACTS))
                ? INITIAL_SAMPLE_CONTACTS
                : [];
        }

        const allMap = new Map();
        (allLoadedContactsCache || []).forEach(c => { if (c && c.card_id) allMap.set(c.card_id, c); });
        allContacts.forEach(c => { if (c && c.card_id) allMap.set(c.card_id, c); });
        allLoadedContactsCache = Array.from(allMap.values());

        const map = new Map();
        allLoadedContactsCache.forEach(c => {
            if (isPortalCustomerContact(c)) {
                map.set(c.card_id, normalizeCustomerDiscounts(c));
            }
        });
        customerContacts = Array.from(map.values());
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

        if (isPortalAuthenticated && activeCustomer) {
            if (mainContainer) mainContainer.style.display = 'flex';
            if (loginModal) loginModal.classList.add('hidden');
            if (closeBtn) closeBtn.classList.remove('hidden');
            if (cancelBtn) cancelBtn.classList.remove('hidden');
            if (topStatusBox) topStatusBox.style.display = 'flex';
            if (topUserText) {
                topUserText.textContent = `${activeCustomer.name} (ID: ${activeCustomer.login_id || activeCustomer.card_id})`;
            }
            if (logoutBtn) logoutBtn.style.display = 'inline-flex';
            if (loginBtnText) loginBtnText.textContent = 'Switch ID';
        } else {
            if (mainContainer) mainContainer.style.display = 'none';
            if (loginModal) loginModal.classList.remove('hidden');
            if (closeBtn) closeBtn.classList.add('hidden');
            if (cancelBtn) cancelBtn.classList.add('hidden');
            if (topStatusBox) topStatusBox.style.display = 'none';
            if (logoutBtn) logoutBtn.style.display = 'none';
            if (loginBtnText) loginBtnText.textContent = 'Sign In';
            const idInp = document.getElementById('portalLoginIdInput');
            if (idInp) setTimeout(() => idInp.focus(), 50);
        }
    }

    function mountErpOrderBuilderForCustomer() {
        if (!window.OrdersModule || typeof window.OrdersModule.initPortalBuilder !== 'function') return;
        window.OrdersModule.initPortalBuilder({
            customer: activeCustomer,
            onSaveDraft: handleSavePrivateDraftFromErp,
            onSubmitQuote: handleSubmitQuoteFromErp,
            onCancelDraftEdit: () => {
                editingDraftId = null;
                renderPortalCountsAndViews();
                showPortalToast('Draft edit cancelled.');
            }
        });
    }

    function setActiveCustomer(customerObj, showNotification = true) {
        if (!customerObj) return;
        activeCustomer = normalizeCustomerDiscounts(customerObj);
        isPortalAuthenticated = true;
        editingDraftId = null;
        localStorage.setItem(STORAGE_KEY_PORTAL_CUSTOMER, activeCustomer.card_id);

        updatePortalAuthGateUI();
        renderCustomerProfileAndDiscounts();
        mountErpOrderBuilderForCustomer();
        setPortalTab('new-order');
        renderPortalCountsAndViews();

        // Pull fresh orders, jobs, catalogs & private drafts for this customer from Supabase
        syncFromSupabaseIfAvailable();

        if (showNotification) {
            showPortalToast(`Signed in as ${activeCustomer.name} (ID: ${activeCustomer.login_id || activeCustomer.card_id})`);
        }
    }

    async function authenticatePortalCustomer(loginIdRaw, passwordRaw) {
        const cleanId = String(loginIdRaw || '').trim();
        const inputPw = String(passwordRaw ?? '');

        if (!cleanId || !inputPw) {
            return {
                ok: false,
                errorEn: 'Please enter both your Customer Portal ID and Password.'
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
                    errorEn: `ID "${cleanId}" is an internal Staff account. Please sign in with a Customer Online Portal account.`
                };
            }
            return {
                ok: false,
                errorEn: `Customer Portal ID "${cleanId}" was not found.`
            };
        }

        const savedPw = String(matchedContact.login_password ?? matchedContact.password_plain ?? matchedContact.password ?? '');
        if (!savedPw) {
            return {
                ok: false,
                errorEn: `Account "${matchedContact.name}" does not have a Portal Password configured yet.`
            };
        }

        if (inputPw !== savedPw) {
            return {
                ok: false,
                errorEn: 'Incorrect Password. Please check your Portal Password and try again.'
            };
        }

        return { ok: true, customer: matchedContact };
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
    // 3. Private Customer Drafts Store (Visible ONLY to Owning Customer)
    // ========================================================================
    function loadAllPrivateDraftsMap() {
        try {
            const raw = JSON.parse(localStorage.getItem(STORAGE_KEY_PORTAL_DRAFTS) || '{}');
            return (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw : {};
        } catch (_) {
            return {};
        }
    }

    function saveAllPrivateDraftsMap(mapObj) {
        try {
            localStorage.setItem(STORAGE_KEY_PORTAL_DRAFTS, JSON.stringify(mapObj || {}));
        } catch (_) {}
    }

    function getCustomerDraftBucket(cardId) {
        const key = String(cardId || '').trim().toUpperCase();
        if (!key) return { drafts: [], deleted_ids: [] };
        const allMap = loadAllPrivateDraftsMap();
        const entry = allMap[key];
        if (!entry || typeof entry !== 'object') return { drafts: [], deleted_ids: [] };
        const delSet = new Set(Array.isArray(entry.deleted_ids) ? entry.deleted_ids : []);
        const drafts = (Array.isArray(entry.drafts) ? entry.drafts : [])
            .filter(d => d && d.id && !delSet.has(d.id))
            .sort((a, b) => new Date(b.updated_at || b.created_at || 0).getTime() - new Date(a.updated_at || a.created_at || 0).getTime());
        return { drafts, deleted_ids: Array.from(delSet) };
    }

    function saveCustomerDraftBucket(cardId, drafts, deletedIds = [], pushCloud = true) {
        const key = String(cardId || '').trim().toUpperCase();
        if (!key) return;
        const allMap = loadAllPrivateDraftsMap();
        allMap[key] = {
            drafts: Array.isArray(drafts) ? drafts : [],
            deleted_ids: Array.isArray(deletedIds) ? deletedIds.slice(-200) : [],
            updated_at: new Date().toISOString()
        };
        saveAllPrivateDraftsMap(allMap);
        if (pushCloud) {
            pushCustomerPrivateDraftsToSupabase(key, allMap[key].drafts, allMap[key].deleted_ids);
        }
    }

    async function pushCustomerPrivateDraftsToSupabase(cardId, drafts, deletedIds) {
        if (!supabaseClient || !cardId) return;
        const cloudKey = getDraftCloudKey(cardId);
        if (!cloudKey) return;
        try {
            const nowIso = new Date().toISOString();
            await supabaseClient
                .from('erp_settings')
                .upsert({
                    setting_key: cloudKey,
                    setting_value: {
                        customer_card_id: cardId,
                        private_only: true,
                        drafts: drafts || [],
                        deleted_ids: (deletedIds || []).slice(-200),
                        updated_at: nowIso
                    },
                    updated_at: nowIso
                }, { onConflict: 'setting_key' });
        } catch (_) {}
    }

    function mergeCloudPrivateDrafts(cardId, remoteDrafts, remoteDeletedIds) {
        const localBucket = getCustomerDraftBucket(cardId);
        const mergedDel = Array.from(new Set([...localBucket.deleted_ids, ...(remoteDeletedIds || [])]));
        const delSet = new Set(mergedDel);
        const byId = new Map();
        const ingest = (arr) => {
            (arr || []).forEach(d => {
                if (!d || !d.id || delSet.has(d.id)) return;
                const prev = byId.get(d.id);
                if (!prev) {
                    byId.set(d.id, d);
                } else {
                    const tA = new Date(prev.updated_at || prev.created_at || 0).getTime();
                    const tB = new Date(d.updated_at || d.created_at || 0).getTime();
                    byId.set(d.id, tB >= tA ? d : prev);
                }
            });
        };
        ingest(remoteDrafts);
        ingest(localBucket.drafts);
        const merged = Array.from(byId.values()).sort((a, b) => new Date(b.updated_at || b.created_at || 0).getTime() - new Date(a.updated_at || a.created_at || 0).getTime());
        saveCustomerDraftBucket(cardId, merged, mergedDel, false);
    }

    function getMyPrivateDrafts() {
        if (!isPortalAuthenticated || !activeCustomer) return [];
        return getCustomerDraftBucket(activeCustomer.card_id).drafts;
    }

    async function handleSavePrivateDraftFromErp(payload) {
        if (!isPortalAuthenticated || !activeCustomer || !payload) {
            updatePortalAuthGateUI();
            return;
        }
        const bucket = getCustomerDraftBucket(activeCustomer.card_id);
        const nowIso = new Date().toISOString();
        const targetEditId = payload.editingDraftId || editingDraftId;

        if (targetEditId) {
            const nextDrafts = bucket.drafts.map(d => {
                if (d.id !== targetEditId) return d;
                return {
                    ...d,
                    ...payload,
                    id: d.id,
                    draft_no: d.draft_no,
                    created_at: d.created_at || nowIso,
                    updated_at: nowIso
                };
            });
            saveCustomerDraftBucket(activeCustomer.card_id, nextDrafts, bucket.deleted_ids, true);
            const edited = nextDrafts.find(d => d.id === targetEditId);
            editingDraftId = null;
            if (window.OrdersModule && typeof window.OrdersModule.resetPortalBuilder === 'function') {
                window.OrdersModule.resetPortalBuilder();
            }
            setPortalTab('drafts');
            showPortalToast(`✓ Private draft ${edited?.draft_no || ''} updated (visible only to ${activeCustomer.name}).`);
            return;
        }

        const seq = bucket.drafts.length + 1;
        const draftNo = `DRF-${new Date().getFullYear()}-${String(seq).padStart(3, '0')}`;
        const newDraft = {
            ...payload,
            id: `draft-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            draft_no: draftNo,
            customer_card_id: activeCustomer.card_id,
            customer_name: activeCustomer.name,
            created_at: nowIso,
            updated_at: nowIso
        };

        saveCustomerDraftBucket(activeCustomer.card_id, [newDraft, ...bucket.drafts], bucket.deleted_ids, true);
        if (window.OrdersModule && typeof window.OrdersModule.resetPortalBuilder === 'function') {
            window.OrdersModule.resetPortalBuilder();
        }
        setPortalTab('drafts');
        showPortalToast(`💾 Saved private draft ${draftNo} (Only visible to ${activeCustomer.name}).`);
    }

    async function handleSubmitQuoteFromErp(payload) {
        if (!isPortalAuthenticated || !activeCustomer || !payload) {
            updatePortalAuthGateUI();
            return;
        }

        const submittedOrder = await createAndSubmitQuoteOrder(payload);

        // If submitted while editing a private draft, remove that draft automatically
        const targetEditId = payload.editingDraftId || editingDraftId;
        if (targetEditId) {
            const bucket = getCustomerDraftBucket(activeCustomer.card_id);
            const nextDrafts = bucket.drafts.filter(d => d.id !== targetEditId);
            const nextDel = Array.from(new Set([...bucket.deleted_ids, targetEditId]));
            saveCustomerDraftBucket(activeCustomer.card_id, nextDrafts, nextDel, true);
            editingDraftId = null;
        }

        if (window.OrdersModule && typeof window.OrdersModule.resetPortalBuilder === 'function') {
            window.OrdersModule.resetPortalBuilder();
        }

        currentTrackFilter = 'Awaiting';
        syncTrackFilterPillsUi();
        setPortalTab('active');
        showPortalToast(
            `✓ Order ${submittedOrder.order_no} (${submittedOrder.product_model || submittedOrder.product_code} · ${formatCurrency(submittedOrder.total_amount)} incl. GST) submitted as QUOTE — Status: Awaiting!`
        );
    }

    function loadDraftIntoConfigurator(draftId) {
        const draft = getMyPrivateDrafts().find(d => d.id === draftId);
        if (!draft) return;
        editingDraftId = draft.id;
        setPortalTab('new-order');
        if (window.OrdersModule && typeof window.OrdersModule.loadPortalDraftForEdit === 'function') {
            window.OrdersModule.loadPortalDraftForEdit(draft);
        }
        window.scrollTo({ top: 0, behavior: 'smooth' });
        showPortalToast(`Loaded private draft ${draft.draft_no} into New Order editor.`);
    }

    function deletePrivateDraft(draftId) {
        if (!activeCustomer) return;
        const bucket = getCustomerDraftBucket(activeCustomer.card_id);
        const target = bucket.drafts.find(d => d.id === draftId);
        if (!target) return;
        if (!confirm(`Delete private draft ${target.draft_no} (${target.product_model || target.product_code})?`)) return;
        const nextDrafts = bucket.drafts.filter(d => d.id !== draftId);
        const nextDel = Array.from(new Set([...bucket.deleted_ids, draftId]));
        saveCustomerDraftBucket(activeCustomer.card_id, nextDrafts, nextDel, true);
        if (editingDraftId === draftId) {
            editingDraftId = null;
            if (window.OrdersModule && typeof window.OrdersModule.resetPortalBuilder === 'function') {
                window.OrdersModule.resetPortalBuilder();
            }
        }
        renderPortalCountsAndViews();
        showPortalToast(`Draft ${target.draft_no} deleted.`);
    }

    async function submitPrivateDraftAsQuote(draftId) {
        if (!isPortalAuthenticated || !activeCustomer) return;
        const bucket = getCustomerDraftBucket(activeCustomer.card_id);
        const draft = bucket.drafts.find(d => d.id === draftId);
        if (!draft) return;
        if (!draft.dispatch_type || !['Delivery', 'Pick Up'].includes(draft.dispatch_type)) {
            if (confirm(`Draft ${draft.draft_no} does not have a Dispatch Method (Delivery / Pick Up) selected yet.\nOpen it in the editor to select Delivery or Pick Up?`)) {
                loadDraftIntoConfigurator(draftId);
            }
            return;
        }
        if (!confirm(`Submit draft ${draft.draft_no} (${draft.product_model || draft.product_code} · ${formatCurrency(draft.total_amount)}) to GSWORLD Online Orders as a QUOTE?`)) return;

        const submittedOrder = await createAndSubmitQuoteOrder(draft);

        const nextDrafts = bucket.drafts.filter(d => d.id !== draftId);
        const nextDel = Array.from(new Set([...bucket.deleted_ids, draftId]));
        saveCustomerDraftBucket(activeCustomer.card_id, nextDrafts, nextDel, true);
        if (editingDraftId === draftId) {
            editingDraftId = null;
            if (window.OrdersModule && typeof window.OrdersModule.resetPortalBuilder === 'function') {
                window.OrdersModule.resetPortalBuilder();
            }
        }

        currentTrackFilter = 'Awaiting';
        syncTrackFilterPillsUi();
        setPortalTab('active');
        showPortalToast(`✓ Submitted ${submittedOrder.order_no} as QUOTE — Now in [Awaiting] status!`);
    }

    // ========================================================================
    // 4. Customer Profile & Trade Discounts Strip (No "% OFF" text)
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
        setText('portalCustomerName', activeCustomer.name || 'Direct Portal Customer');
        setText('portalCustomerCardId', activeCustomer.card_id || 'CF-PORTAL');
        setText('portalCustomerType', activeCustomer.card_type || 'Trade Customer');
        setText('portalCustomerLoginId', activeCustomer.login_id || activeCustomer.card_id);
        setText('portalCustomerContact', `${activeCustomer.contact_name || activeCustomer.name} (${activeCustomer.phone || '-'})`);
        setText('portalCreditTerm', `${Number(activeCustomer.credit_term || 0)} Days`);
        setText('portalCreditLimit', formatCurrency(activeCustomer.credit_limit || 0));
        setText('portalArBalance', formatCurrency(activeCustomer.ar_balance || 0));

        const stripEl = document.getElementById('portalDiscountStrip');
        if (stripEl) {
            stripEl.innerHTML = PRODUCT_CODES.map(code => {
                const rate = Number(activeCustomer.discounts?.[code] ?? 0);
                const hasVal = rate > 0 ? 'has-value' : '';
                const isSelected = code === selectedShortcutProduct ? 'selected-product' : '';
                return `
                    <div class="portal-disc-box disc-item ${hasVal} ${isSelected}" data-select-product="${code}" title="Click to configure ${code} (Discount: ${rate})">
                        <span class="p-name">${code}</span>
                        <span class="p-rate">${rate}</span>
                    </div>
                `;
            }).join('');

            stripEl.querySelectorAll('[data-select-product]').forEach(box => {
                box.addEventListener('click', () => {
                    const code = box.getAttribute('data-select-product');
                    selectedShortcutProduct = code;
                    renderCustomerProfileAndDiscounts();
                    setPortalTab('new-order');
                    if (window.OrdersModule && typeof window.OrdersModule.selectPortalProductShortcut === 'function') {
                        window.OrdersModule.selectPortalProductShortcut(code);
                    }
                });
            });
        }
    }

    // ========================================================================
    // 5. Shared Orders & Factory Jobs Data Bridge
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
        const ingest = (arr) => {
            (arr || []).forEach(o => {
                if (!o) return;
                const key = String(o.order_no || o.sales_no || o.orderNo || o.id || '').trim().toUpperCase();
                if (!key) return;
                const existing = map.get(key);
                if (!existing) {
                    map.set(key, o);
                } else {
                    const tA = Date.parse(existing.updated_at || existing.created_at || '') || 0;
                    const tB = Date.parse(o.updated_at || o.created_at || '') || 0;
                    map.set(key, tB >= tA ? { ...existing, ...o } : { ...o, ...existing });
                }
            });
        };
        ingest(arrA);
        ingest(arrB);
        return Array.from(map.values()).sort((a, b) => (Date.parse(b.created_at || '') || 0) - (Date.parse(a.created_at || '') || 0));
    }

    function mergeJobArrays(arrA, arrB) {
        const map = new Map();
        const ingest = (arr) => {
            (arr || []).forEach(j => {
                if (!j) return;
                const key = String(j.job_no || j.jobNo || j.id || '').trim().toUpperCase();
                if (!key) return;
                const existing = map.get(key);
                if (!existing) {
                    map.set(key, j);
                } else {
                    const tA = Date.parse(existing.updated_at || existing.created_at || '') || 0;
                    const tB = Date.parse(j.updated_at || j.created_at || '') || 0;
                    map.set(key, tB >= tA ? { ...existing, ...j } : { ...j, ...existing });
                }
            });
        };
        ingest(arrA);
        ingest(arrB);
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
                        jobs = mergeJobArrays(jobs, parsed);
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
                const rawCtrl = String(newOrder.control_side || 'Right');
                const dbCtrl = (rawCtrl === 'Left' || rawCtrl === 'Right' || rawCtrl === 'N/A') ? rawCtrl : 'Right';
                await supabaseClient.from('orders').upsert([{
                    order_no: newOrder.order_no,
                    sales_no: newOrder.sales_no || newOrder.order_no,
                    doc_type: 'QUOTE',
                    source: 'Portal',
                    portal_status: 'Pending Approval',
                    customer_card_id: newOrder.customer_card_id,
                    customer_name: newOrder.customer_name,
                    address_type: newOrder.address_type || 'Office',
                    ship_to: newOrder.ship_to || '',
                    order_date: newOrder.order_date || '',
                    customer_email: newOrder.customer_email || '',
                    order_by: newOrder.order_by || '',
                    product_code: newOrder.product_code,
                    width_mm: Math.round(Number(newOrder.width_mm) || 0),
                    drop_mm: Math.round(Number(newOrder.drop_mm) || 0),
                    frame_color: newOrder.frame_color || '-',
                    fabric_spec: newOrder.fabric_spec || '-',
                    motor_type: newOrder.motor_type || '-',
                    control_side: dbCtrl,
                    qty: Math.max(1, parseInt(newOrder.qty, 10) || 1),
                    unit_price: Number(newOrder.unit_price || 0),
                    discount_percent: Number(newOrder.discount_percent || 0),
                    subtotal: Number(newOrder.subtotal || 0),
                    gst: Number(newOrder.gst || 0),
                    total_amount: Number(newOrder.total_amount || 0),
                    payment_status: 'Unpaid',
                    paid_amount: 0,
                    production_stage: 'Pending',
                    po_reference: newOrder.po_reference || '',
                    notes: newOrder.notes || '',
                    created_by: newOrder.created_by || 'portal',
                    updated_at: new Date().toISOString()
                }], { onConflict: 'order_no' });

                // Safely merge full multi-item order into orders_full_snapshot_v1 so Head Office Online Orders sees all specs immediately
                const { data: snapRow } = await supabaseClient
                    .from('erp_settings')
                    .select('setting_value')
                    .eq('setting_key', 'orders_full_snapshot_v1')
                    .maybeSingle();
                const cloudOrders = Array.isArray(snapRow?.setting_value?.orders)
                    ? snapRow.setting_value.orders
                    : [];
                const mergedOrders = mergeOrderArrays(cloudOrders, [newOrder]);
                await supabaseClient.from('erp_settings').upsert({
                    setting_key: 'orders_full_snapshot_v1',
                    setting_value: { orders: mergedOrders },
                    updated_at: new Date().toISOString()
                }, { onConflict: 'setting_key' });
            } catch (_) {}
        }

        window.dispatchEvent(new CustomEvent('erp-data-changed', {
            detail: { source: 'portal', action: 'create-order', order: newOrder }
        }));
    }

    async function createAndSubmitQuoteOrder(spec) {
        const existingOrders = getAllErpOrders();
        const existingNos = new Set(existingOrders.map(o => String(o.order_no || o.sales_no || '').trim().toUpperCase()));
        let seq = existingOrders.length + 101;
        const yr = new Date().getFullYear();
        let orderNo = `PRT-${yr}-${String(seq).padStart(3, '0')}`;
        while (existingNos.has(orderNo.toUpperCase())) {
            seq += 1;
            orderNo = `PRT-${yr}-${String(seq).padStart(3, '0')}`;
        }

        const nowIso = new Date().toISOString();
        const itemsArr = (Array.isArray(spec.items) && spec.items.length > 0)
            ? spec.items.map((it, idx) => ({
                ...it,
                item_no: idx + 1,
                sales_no: orderNo,
                order_no: orderNo,
                doc_type: 'QUOTE',
                job_no: '',
                production_stage: 'Pending'
            }))
            : [{
                ...spec,
                item_no: 1,
                sales_no: orderNo,
                order_no: orderNo,
                doc_type: 'QUOTE',
                job_no: '',
                production_stage: 'Pending'
            }];

        const firstItem = itemsArr[0];
        const newOrder = {
            ...spec,
            id: `ord-portal-${Date.now()}`,
            order_no: orderNo,
            sales_no: orderNo,
            orderNo: orderNo,
            doc_type: 'QUOTE',
            source: 'Portal',
            order_source: 'Portal',
            portal_status: 'Pending Approval',
            status: 'Pending Approval',
            customer_id: activeCustomer.id || activeCustomer.card_id,
            customer_card_id: activeCustomer.card_id,
            card_id: activeCustomer.card_id,
            customer_name: activeCustomer.name,
            customerName: activeCustomer.name,
            customer_email: activeCustomer.email || spec.customer_email || '',
            address_type: activeCustomer.address_type || spec.address_type || 'Office',
            ship_to: spec.ship_to || '',
            order_by: spec.order_by || activeCustomer.contact_name || '',
            order_date: spec.order_date || new Date().toLocaleDateString('en-AU'),
            product_code: firstItem.product_code || spec.product_code || 'FAA',
            product_model: itemsArr.length > 1
                ? `${firstItem.product_model || firstItem.product_code} (+${itemsArr.length - 1} more)`
                : (firstItem.product_model || firstItem.product_code || ''),
            width_mm: Number(firstItem.width_mm ?? spec.width_mm ?? 0),
            drop_mm: Number(firstItem.drop_mm ?? spec.drop_mm ?? 0),
            frame_color: firstItem.frame_color || spec.frame_color || '-',
            fabric_spec: firstItem.fabric_spec || spec.fabric_spec || '-',
            motor_type: firstItem.motor_type || spec.motor_type || '-',
            control_side: firstItem.control_side || spec.control_side || 'Right',
            dispatch_type: spec.dispatch_type || firstItem.dispatch_type || '',
            qty: Number(spec.qty || itemsArr.reduce((s, it) => s + (Number(it.qty) || 1), 0)),
            unit_price: Number(firstItem.unit_price ?? spec.unit_price ?? 0),
            discount_percent: Number(firstItem.discount_percent ?? spec.discount_percent ?? 0),
            subtotal: Number(spec.subtotal || 0),
            gst: Number(spec.gst || 0),
            total_amount: Number(spec.total_amount || 0),
            payment_status: 'Unpaid',
            paid_amount: 0,
            production_stage: 'Pending',
            stage: 'Pending',
            job_no: '',
            has_issue: false,
            issue_description: '',
            po_reference: spec.po_reference || '',
            notes: spec.notes || firstItem.notes || '',
            items: itemsArr,
            created_by: activeCustomer.login_id || activeCustomer.card_id,
            created_at: nowIso,
            updated_at: nowIso
        };

        delete newOrder.draft_no;
        delete newOrder.editingDraftId;
        delete newOrder.editingDraftNo;

        await saveNewPortalOrder(newOrder);
        return newOrder;
    }

    // ========================================================================
    // 6. 4-Stage Active Lifecycle + Archive Classification
    // ========================================================================
    function findLinkedJobsForOrder(order, allJobs) {
        if (!order || !Array.isArray(allJobs) || allJobs.length === 0) return [];
        const ordNoUpper = String(order.order_no || order.sales_no || order.orderNo || '').trim().toUpperCase();
        const ordIdStr = (order.id !== undefined && order.id !== null) ? String(order.id) : '';
        const explicitJobNos = new Set();
        if (order.job_no) {
            String(order.job_no).split(',').map(s => s.trim().toUpperCase()).filter(Boolean).forEach(j => explicitJobNos.add(j));
        }
        if (Array.isArray(order.items)) {
            order.items.forEach(it => {
                if (it && it.job_no) explicitJobNos.add(String(it.job_no).trim().toUpperCase());
            });
        }

        return allJobs.filter(j => {
            if (!j) return false;
            const jNo = String(j.job_no || j.jobNo || '').trim().toUpperCase();
            if (jNo && explicitJobNos.has(jNo)) return true;
            if (ordIdStr && j.order_id !== undefined && String(j.order_id) === ordIdStr) return true;
            const jOrd = String(j.order_no || j.orderNo || '').trim().toUpperCase();
            const jSales = String(j.sales_no || '').trim().toUpperCase();
            const jBase = jOrd.replace(/-#\d+$/i, '').trim();
            return Boolean(ordNoUpper && (jOrd === ordNoUpper || jBase === ordNoUpper || jSales === ordNoUpper));
        });
    }

    function isJobDispatchDone(j) {
        if (!j) return false;
        if (j.dispatch_completed === true) return true;
        const st = String(j.current_stage || j.stage || '').trim().toLowerCase();
        if (st === 'dispatched' || st === 'completed' || st === 'dispatch completed') return true;
        if (Array.isArray(j.stage_history)) {
            const last = j.stage_history[j.stage_history.length - 1];
            if (last && String(last.stage || '').toLowerCase().includes('dispatch completed')) return true;
        }
        return false;
    }

    function isJobAssembleDone(j) {
        if (!j) return false;
        if (j.assemble_completed === true || j.packing_completed === true || j.dispatch_completed === true || j.is_dispatched === true) {
            return true;
        }
        const st = String(j.current_stage || j.stage || '').trim().toLowerCase();
        return ['packing', 'dispatch', 'dispatched', 'completed', 'ready', 'dispatch / ready', 'dispatch completed'].includes(st);
    }

    function resolveCustomerOrderLifecycle(order, allJobs) {
        const linkedJobs = findLinkedJobsForOrder(order, allJobs);
        const rawOrderStage = String(order?.production_stage || order?.stage || '').trim().toLowerCase();
        const docType = String(order?.doc_type || '').trim().toUpperCase();
        const portalSt = String(order?.portal_status || order?.status || '').trim().toLowerCase();
        const hasJobRef = linkedJobs.length > 0 || Boolean(String(order?.job_no || '').trim());

        // 1) ARCHIVE: Dispatch Done
        const allJobsDispatched = linkedJobs.length > 0 && linkedJobs.every(j => isJobDispatchDone(j));
        const orderMarkedDispatched = Boolean(order?.dispatch_completed)
            || ['dispatched', 'completed', 'dispatch completed'].includes(rawOrderStage);
        if (allJobsDispatched || (!linkedJobs.length && orderMarkedDispatched)) {
            const dispAt = linkedJobs.map(j => j.dispatch_completed_at).filter(Boolean)[0]
                || order.dispatch_completed_at
                || order.updated_at
                || '';
            return {
                bucket: 'archive',
                stageKey: 'Archive',
                stageIdx: 4,
                label: 'Dispatched · Completed',
                badgeCls: 'archived',
                linkedJobs,
                completedAt: dispAt
            };
        }

        // 2) READY TO DISPATCH: Assemble Done (before Dispatch Done)
        const allJobsAssembleDone = linkedJobs.length > 0 && linkedJobs.every(j => isJobAssembleDone(j));
        const orderMarkedReady = ['packing', 'dispatch', 'ready', 'dispatch / ready'].includes(rawOrderStage);
        if (allJobsAssembleDone || (!linkedJobs.length && orderMarkedReady)) {
            return {
                bucket: 'active',
                stageKey: 'Ready to Dispatch',
                stageIdx: 3,
                label: 'Ready to Dispatch',
                badgeCls: 'ready',
                linkedJobs
            };
        }

        // 3) PROCESSING: Work Direction generated & before Assemble Done
        const orderMarkedProcessing = ['fabric', 'cutting', 'coating', 'assemble', 'assembly', 'fabric & cutting'].includes(rawOrderStage);
        if (hasJobRef || orderMarkedProcessing) {
            return {
                bucket: 'active',
                stageKey: 'Processing',
                stageIdx: 2,
                label: 'Processing',
                badgeCls: 'processing',
                linkedJobs
            };
        }

        // 4) ORDER CONFIRMATION: Converted from QUOTE -> ORDER (or INVOICE), Work Direction not yet issued
        const isConfirmedOrder = docType === 'ORDER'
            || docType === 'INVOICE'
            || (docType !== 'QUOTE' && docType !== 'PENDING' && (portalSt === 'approved' || portalSt === 'confirmed' || String(order?.source || '').toLowerCase() === 'internal'));
        if (isConfirmedOrder) {
            return {
                bucket: 'active',
                stageKey: 'Order Confirmation',
                stageIdx: 1,
                label: 'Order Confirmation',
                badgeCls: 'confirmed',
                linkedJobs
            };
        }

        // 5) AWAITING: Submitted as QUOTE, awaiting Head Office conversion to ORDER
        return {
            bucket: 'active',
            stageKey: 'Awaiting',
            stageIdx: 0,
            label: 'Awaiting',
            badgeCls: 'awaiting',
            linkedJobs
        };
    }

    function getMyCompanyOrders() {
        if (!isPortalAuthenticated || !activeCustomer) return [];
        const allOrders = getAllErpOrders();
        const myCard = String(activeCustomer.card_id || '').trim().toLowerCase();
        const myName = String(activeCustomer.name || '').trim().toLowerCase();
        return allOrders.filter(o => {
            if (!o) return false;
            const cId = String(o.customer_card_id || o.card_id || o.customerId || '').trim().toLowerCase();
            const cName = String(o.customer_name || o.customerName || '').trim().toLowerCase();
            return (myCard && cId === myCard) || (myName && cName === myName);
        });
    }

    // ========================================================================
    // 7. Tab Switching & Rich Multi-Item Card Rendering
    // ========================================================================
    function setPortalTab(tabKey) {
        currentPortalTab = ['new-order', 'drafts', 'active', 'archive'].includes(tabKey) ? tabKey : 'new-order';

        document.querySelectorAll('#portalMainNavTabs [data-portal-tab]').forEach(btn => {
            btn.classList.toggle('active', btn.getAttribute('data-portal-tab') === currentPortalTab);
        });

        const newOrderPane = document.getElementById('portalNewOrderPane');
        const trackerSec = document.getElementById('portalTrackerSection');
        if (newOrderPane) newOrderPane.classList.toggle('hidden', currentPortalTab !== 'new-order');
        if (trackerSec) trackerSec.classList.toggle('hidden', currentPortalTab === 'new-order');

        document.getElementById('portalActiveToolbar')?.classList.toggle('hidden', currentPortalTab !== 'active');
        document.getElementById('portalDraftsToolbar')?.classList.toggle('hidden', currentPortalTab !== 'drafts');
        document.getElementById('portalArchiveToolbar')?.classList.toggle('hidden', currentPortalTab !== 'archive');

        const titleMap = {
            drafts: '📝 My Private Drafts (Only Visible to Your Company)',
            active: '📡 Active Orders · 4-Stage Live Progress Tracker',
            archive: '🗄️ Archive · Completed & Dispatched Orders'
        };
        if (titleMap[currentPortalTab]) {
            setText('portalTrackerSectionTitleText', titleMap[currentPortalTab]);
        }

        renderPortalCountsAndViews();
    }

    function syncStatusDashboardActiveState() {
        document.querySelectorAll('#portalStatusDashboard [data-kpi-target]').forEach(tile => {
            const target = tile.getAttribute('data-kpi-target');
            const isAct = (target === 'drafts' && currentPortalTab === 'drafts')
                || (target !== 'drafts' && currentPortalTab === 'active' && currentTrackFilter === target);
            tile.classList.toggle('is-active', isAct);
        });
    }

    function syncTrackFilterPillsUi() {
        const filterContainer = document.getElementById('portalTrackerFilters');
        if (!filterContainer) return;
        filterContainer.querySelectorAll('[data-track-filter]').forEach(btn => {
            btn.classList.toggle('active', btn.getAttribute('data-track-filter') === currentTrackFilter);
        });
        syncStatusDashboardActiveState();
    }

    function buildItemsSpecHtml(record) {
        const items = (Array.isArray(record.items) && record.items.length > 0) ? record.items : [record];
        return items.map((it, idx) => {
            const pCode = it.product_code || record.product_code || '-';
            const model = it.product_model || pCode;
            const w = Number(it.width_mm || 0);
            const d = Number(it.drop_mm || 0);
            const q = it.qty || 1;
            const extras = [
                it.oztech_module ? `Module: ${it.oztech_module}` : '',
                it.oztech_module_widths_summary ? `Split: ${it.oztech_module_widths_summary}` : '',
                it.height_summary || '',
                it.arm_length_summary || '',
                it.wa_spec_summary || '',
                it.skin_spec_summary || '',
                it.valance_summary || '',
                it.fabric_tray_summary || '',
                (it.led_summary && it.led_summary !== 'No LED') ? `LED: ${it.led_summary}` : '',
                it.brackets_summary ? `Brackets: ${it.brackets_summary}` : '',
                it.sensors_summary ? `Sensors: ${it.sensors_summary}` : '',
                it.dispatch_type ? `Dispatch: ${it.dispatch_type}` : ''
            ].filter(Boolean);

            return `
                <div class="order-specs-bar" style="margin-bottom:${idx < items.length - 1 ? '6px' : '0'};">
                    ${items.length > 1 ? `<span class="spec-chip" style="color:#1d4ed8;"><strong>#${idx + 1}</strong></span><span>|</span>` : ''}
                    <span class="spec-chip">Product: <strong>${escapeHtml(model)}</strong></span>
                    ${w > 0 && d > 0 ? `<span>|</span><span class="spec-chip">Size: <strong>${w} × ${d} mm</strong></span>` : ''}
                    <span>|</span><span class="spec-chip">Qty: <strong>${escapeHtml(String(q))}</strong></span>
                    ${it.frame_color && it.frame_color !== '-' ? `<span>|</span><span class="spec-chip">Colour: <strong>${escapeHtml(it.frame_color)}</strong></span>` : ''}
                    ${it.fabric_spec && it.fabric_spec !== '-' ? `<span>|</span><span class="spec-chip">Fabric: <strong>${escapeHtml(it.fabric_spec)}</strong></span>` : ''}
                    ${it.motor_type && it.motor_type !== '-' ? `<span>|</span><span class="spec-chip">Operation: <strong>${escapeHtml(it.motor_type)}${it.control_side && it.control_side !== 'N/A' ? ` (${escapeHtml(it.control_side)})` : ''}</strong></span>` : ''}
                    ${extras.map(ex => `<span>|</span><span class="spec-chip">${escapeHtml(ex)}</span>`).join('')}
                </div>
            `;
        }).join('');
    }

    function renderPortalCountsAndViews() {
        const drafts = getMyPrivateDrafts();
        const myOrders = getMyCompanyOrders();
        const allJobs = getAllErpJobs();

        const classified = myOrders.map(order => ({
            order,
            life: resolveCustomerOrderLifecycle(order, allJobs)
        }));

        const activeItems = classified.filter(x => x.life.bucket === 'active');
        const archivedItems = classified.filter(x => x.life.bucket === 'archive');

        setText('portalDraftCountBadge', String(drafts.length));
        setText('portalActiveCountBadge', String(activeItems.length));
        setText('portalArchiveCountBadge', String(archivedItems.length));

        const countStage = (key) => activeItems.filter(x => x.life.stageKey === key).length;
        const cntAwaiting = countStage('Awaiting');
        const cntConfirmed = countStage('Order Confirmation');
        const cntProcessing = countStage('Processing');
        const cntReady = countStage('Ready to Dispatch');

        setText('cntTrackAll', String(activeItems.length));
        setText('cntTrackAwaiting', String(cntAwaiting));
        setText('cntTrackConfirmed', String(cntConfirmed));
        setText('cntTrackProcessing', String(cntProcessing));
        setText('cntTrackReady', String(cntReady));

        // Update 5-column Status Dashboard KPIs (Last 12 months)
        const cutoffTs = Date.now() - (365 * 24 * 60 * 60 * 1000);
        const isWithinLast12Months = (rec) => {
            if (!rec) return true;
            const raw = rec.updated_at || rec.created_at || '';
            const ts = Date.parse(raw);
            if (!ts || Number.isNaN(ts)) return true;
            return ts >= cutoffTs;
        };
        const kpiDraftsCnt = drafts.filter(isWithinLast12Months).length;
        const kpiAwaitingCnt = activeItems.filter(x => x.life.stageKey === 'Awaiting' && isWithinLast12Months(x.order)).length;
        const kpiConfirmedCnt = activeItems.filter(x => x.life.stageKey === 'Order Confirmation' && isWithinLast12Months(x.order)).length;
        const kpiProcessingCnt = activeItems.filter(x => x.life.stageKey === 'Processing' && isWithinLast12Months(x.order)).length;
        const kpiReadyCnt = activeItems.filter(x => x.life.stageKey === 'Ready to Dispatch' && isWithinLast12Months(x.order)).length;

        setText('kpiCountQuotation', String(kpiDraftsCnt));
        setText('kpiCountAwaiting', String(kpiAwaitingCnt));
        setText('kpiCountConfirmed', String(kpiConfirmedCnt));
        setText('kpiCountProcessing', String(kpiProcessingCnt));
        setText('kpiCountReady', String(kpiReadyCnt));

        syncStatusDashboardActiveState();

        const container = document.getElementById('portalOrdersTrackerList');
        if (!container || currentPortalTab === 'new-order') return;

        if (currentPortalTab === 'drafts') {
            renderDraftsList(container, drafts);
            return;
        }
        if (currentPortalTab === 'archive') {
            renderArchiveList(container, archivedItems);
            return;
        }
        renderActiveOrdersList(container, activeItems);
    }

    function renderDraftsList(container, drafts) {
        if (!drafts || drafts.length === 0) {
            container.innerHTML = `
                <div style="text-align:center;padding:34px 16px;color:#64748b;background:#f8fafc;border:1px dashed #cbd5e1;border-radius:8px;">
                    <p style="font-weight:700;font-size:13.5px;color:#334155;margin-bottom:5px;">No private drafts saved yet</p>
                    <p style="font-size:12px;">Open <strong>[1. New Order]</strong>, configure your products &amp; options, and click <strong>[💾 Save as Draft]</strong> to save privately before submitting.</p>
                </div>
            `;
            return;
        }

        container.innerHTML = drafts.map(d => {
            const isEditingThis = editingDraftId === d.id;
            const updatedLabel = d.updated_at ? new Date(d.updated_at).toLocaleString('en-AU') : '-';
            const itemCount = Array.isArray(d.items) && d.items.length > 0 ? d.items.length : 1;
            return `
                <article class="order-track-card" style="${isEditingThis ? 'border-color:#7c3aed; box-shadow:0 0 0 2px rgba(124,58,237,0.18);' : ''}">
                    <div class="order-track-top">
                        <div>
                            <div class="order-id-group">
                                <span class="order-no-badge">${escapeHtml(d.draft_no || 'DRAFT')}</span>
                                <span class="portal-status-tag draft">🔒 Private Draft (Not Sent)</span>
                                ${itemCount > 1 ? `<span class="portal-status-tag confirmed">${itemCount} Items</span>` : ''}
                                ${isEditingThis ? `<span class="portal-status-tag processing">✏️ Editing Now</span>` : ''}
                                <span style="font-size:11px;color:#64748b;font-weight:600;">PO: ${escapeHtml(d.po_reference || '-')}</span>
                            </div>
                            <div style="font-size:11px;color:#64748b;margin-top:3px;">
                                Last saved: <strong>${escapeHtml(updatedLabel)}</strong> · Only visible to <strong>${escapeHtml(activeCustomer?.name || '')}</strong>
                                ${d.dispatch_type ? ` · Dispatch: <strong>${escapeHtml(d.dispatch_type)}</strong>` : ''}
                            </div>
                        </div>
                        <div class="order-price-summary">
                            <div class="total-aud">${formatCurrency(d.total_amount)} <span style="font-size:10.5px;font-weight:600;color:#64748b;">AUD (Incl. GST)</span></div>
                            <div class="disc-meta">Ex-GST: ${formatCurrency(d.subtotal)} · Qty: ${d.qty || 1}</div>
                        </div>
                    </div>

                    ${buildItemsSpecHtml(d)}
                    ${d.notes ? `<div style="font-size:11.5px; color:#475569; margin-top:7px;">Note: ${escapeHtml(d.notes)}</div>` : ''}

                    <div class="draft-card-actions">
                        <button type="button" class="btn-draft-act btn-edit-draft" data-draft-id="${escapeHtml(d.id)}">✏️ Edit</button>
                        <button type="button" class="btn-draft-act danger btn-del-draft" data-draft-id="${escapeHtml(d.id)}">🗑️ Delete</button>
                        <button type="button" class="btn-draft-act primary btn-submit-draft" data-draft-id="${escapeHtml(d.id)}">📤 Submit Order (Quote)</button>
                    </div>
                </article>
            `;
        }).join('');

        container.querySelectorAll('.btn-edit-draft').forEach(btn => {
            btn.addEventListener('click', () => loadDraftIntoConfigurator(btn.getAttribute('data-draft-id')));
        });
        container.querySelectorAll('.btn-del-draft').forEach(btn => {
            btn.addEventListener('click', () => deletePrivateDraft(btn.getAttribute('data-draft-id')));
        });
        container.querySelectorAll('.btn-submit-draft').forEach(btn => {
            btn.addEventListener('click', () => submitPrivateDraftAsQuote(btn.getAttribute('data-draft-id')));
        });
    }

    function renderActiveOrdersList(container, activeItems) {
        const filtered = currentTrackFilter === 'ALL'
            ? activeItems
            : activeItems.filter(x => x.life.stageKey === currentTrackFilter);

        if (filtered.length === 0) {
            container.innerHTML = `
                <div style="text-align:center;padding:34px 16px;color:#64748b;background:#f8fafc;border:1px dashed #cbd5e1;border-radius:8px;">
                    <p style="font-weight:700;font-size:13.5px;color:#334155;margin-bottom:4px;">${
                        currentTrackFilter === 'ALL'
                            ? 'No active orders in progress'
                            : `No orders currently in [${currentTrackFilter}]`
                    }</p>
                    <p style="font-size:12px;">Create an order in <strong>[1. New Order]</strong> and submit as Quote, or check your Saved Drafts / Archive tabs.</p>
                </div>
            `;
            return;
        }

        container.innerHTML = filtered.map(({ order, life }) => {
            const orderNo = order.sales_no || order.order_no || order.orderNo || 'ORD-NEW';
            const jobNos = life.linkedJobs.map(j => j.job_no || j.jobNo).filter(Boolean);
            const jobBadgeHtml = jobNos.length > 0
                ? `<span class="job-no-badge active-job">W/D: ${escapeHtml(jobNos.join(', '))}</span>`
                : (order.job_no
                    ? `<span class="job-no-badge active-job">W/D: ${escapeHtml(order.job_no)}</span>`
                    : `<span class="job-no-badge">${life.stageIdx === 0 ? 'Quote Submitted' : 'Awaiting W/D'}</span>`);

            const qty = order.qty || 1;
            const totalAmt = Number(order.total_amount ?? order.total ?? 0);
            const poRef = order.po_reference || order.po_ref || 'N/A';

            const stepsHtml = CUSTOMER_TRACKING_STAGES.map((st, idx) => {
                let stateClass = '';
                let dotContent = String(idx + 1);
                if (idx < life.stageIdx) {
                    stateClass = 'done';
                    dotContent = '✓';
                } else if (idx === life.stageIdx) {
                    stateClass = 'current';
                    dotContent = life.stageIdx === 3 ? '✓' : String(idx + 1);
                }
                return `
                    <div class="stage-step-item ${stateClass}" data-stage-name="${escapeHtml(st.key)}">
                        <div class="stage-dot">${dotContent}</div>
                        <div class="stage-label">${escapeHtml(st.label)}</div>
                        <div style="font-size:9.5px; color:#94a3b8; margin-top:2px;">${escapeHtml(st.sub)}</div>
                    </div>
                `;
            }).join('');

            const issueJob = life.linkedJobs.find(j => j && j.has_issue);
            const issueHtml = (issueJob || order.has_issue) ? `
                <div class="issue-alert-strip">
                    <span>⚠️ <strong>Production Notice:</strong> ${escapeHtml(issueJob?.issue_description || order.issue_description || 'Quality check in progress')}</span>
                </div>
            ` : '';

            return `
                <article class="order-track-card" data-order-no="${escapeHtml(orderNo)}" data-current-stage="${escapeHtml(life.stageKey)}">
                    <div class="order-track-top">
                        <div>
                            <div class="order-id-group">
                                <span class="order-no-badge">${escapeHtml(orderNo)}</span>
                                ${jobBadgeHtml}
                                <span class="portal-status-tag ${life.badgeCls}">${escapeHtml(life.label)}</span>
                                <span style="font-size:11px;color:#64748b;font-weight:600;">PO: ${escapeHtml(poRef)}</span>
                            </div>
                            <div style="font-size:11.5px;color:#475569;margin-top:3px;">
                                Order Date: <strong>${escapeHtml(order.order_date || (order.created_at ? String(order.created_at).slice(0, 10) : '-'))}</strong>
                                · Type: <strong>${escapeHtml(String(order.doc_type || 'QUOTE').toUpperCase())}</strong>
                                ${order.dispatch_type ? ` · Dispatch: <strong>${escapeHtml(order.dispatch_type)}</strong>` : ''}
                            </div>
                        </div>

                        <div class="order-price-summary">
                            <div class="total-aud">${formatCurrency(totalAmt)} <span style="font-size:10.5px;font-weight:600;color:#64748b;">AUD (Incl. GST)</span></div>
                            <div class="disc-meta">Ex-GST: ${formatCurrency(order.subtotal || 0)} · Qty: ${qty}</div>
                        </div>
                    </div>

                    ${buildItemsSpecHtml(order)}

                    <div class="stage-stepper-wrap" style="margin-top:10px;">
                        <div class="stage-stepper-header">
                            <span>ORDER PROGRESS (4 STAGES)</span>
                            <span>Current Status: <strong>${escapeHtml(life.label)}</strong></span>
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

    function renderArchiveList(container, archivedItems) {
        const q = String(archiveSearchQuery || '').trim().toLowerCase();
        const filtered = archivedItems.filter(({ order, life }) => {
            if (!q) return true;
            const hay = [
                order.sales_no,
                order.order_no,
                order.job_no,
                life.linkedJobs.map(j => j.job_no).join(' '),
                order.po_reference,
                order.product_code,
                order.product_model,
                order.frame_color,
                order.fabric_spec,
                order.notes,
                Array.isArray(order.items) ? order.items.map(it => `${it.product_code || ''} ${it.product_model || ''}`).join(' ') : ''
            ].filter(Boolean).join(' ').toLowerCase();
            return hay.includes(q);
        });

        setText('portalArchiveSummaryText', `Showing ${filtered.length} of ${archivedItems.length} Completed & Dispatched Order(s)`);

        if (filtered.length === 0) {
            container.innerHTML = `
                <div style="text-align:center;padding:34px 16px;color:#64748b;background:#f8fafc;border:1px dashed #cbd5e1;border-radius:8px;">
                    <p style="font-weight:700;font-size:13.5px;color:#334155;margin-bottom:4px;">No archived (dispatched) orders found</p>
                    <p style="font-size:12px;">Once an order completes Dispatch at GSWORLD Factory, its full record is permanently archived here.</p>
                </div>
            `;
            return;
        }

        container.innerHTML = filtered.map(({ order, life }) => {
            const orderNo = order.sales_no || order.order_no || order.orderNo || '-';
            const jobNos = life.linkedJobs.map(j => j.job_no || j.jobNo).filter(Boolean);
            const jobLabel = jobNos.length > 0 ? jobNos.join(', ') : (order.job_no || '-');
            const qty = order.qty || 1;
            const totalAmt = Number(order.total_amount ?? order.total ?? 0);
            const poRef = order.po_reference || order.po_ref || 'N/A';
            const dispDate = life.completedAt || order.order_date || '-';

            return `
                <article class="order-track-card" style="background:#fcfcfd; border-color:#cbd5e1;">
                    <div class="order-track-top">
                        <div>
                            <div class="order-id-group">
                                <span class="order-no-badge">${escapeHtml(orderNo)}</span>
                                <span class="job-no-badge active-job">W/D: ${escapeHtml(jobLabel)}</span>
                                <span class="portal-status-tag archived">✓ Dispatched · Archived</span>
                                <span style="font-size:11px;color:#64748b;font-weight:600;">PO: ${escapeHtml(poRef)}</span>
                            </div>
                            <div style="font-size:11.5px;color:#475569;margin-top:3px;">
                                Ordered: <strong>${escapeHtml(order.order_date || (order.created_at ? String(order.created_at).slice(0, 10) : '-'))}</strong>
                                · Dispatched: <strong style="color:#059669;">${escapeHtml(dispDate)}</strong>
                            </div>
                        </div>
                        <div class="order-price-summary">
                            <div class="total-aud">${formatCurrency(totalAmt)} <span style="font-size:10.5px;font-weight:600;color:#64748b;">AUD (Incl. GST)</span></div>
                            <div class="disc-meta">Ex-GST: ${formatCurrency(order.subtotal || 0)} · Qty: ${qty}</div>
                        </div>
                    </div>

                    ${buildItemsSpecHtml(order)}
                </article>
            `;
        }).join('');
    }

    // ========================================================================
    // 8. Event Bindings
    // ========================================================================
    function bindPortalEvents() {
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
                document.getElementById('portalLoginIdInput')?.focus();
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
                editingDraftId = null;
                const idInp = document.getElementById('portalLoginIdInput');
                const pwInp = document.getElementById('portalLoginPasswordInput');
                const errEl = document.getElementById('portalLoginError');
                if (idInp) idInp.value = '';
                if (pwInp) { pwInp.value = ''; pwInp.type = 'password'; }
                if (btnToggleLoginPw) btnToggleLoginPw.textContent = 'Show';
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
                    btnToggleLoginPw.textContent = 'Hide';
                } else {
                    pwInp.type = 'password';
                    btnToggleLoginPw.textContent = 'Show';
                }
            });
        }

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
                        errEl.textContent = authResult.errorEn;
                        errEl.classList.remove('hidden');
                    }
                    return;
                }

                if (errEl) errEl.classList.add('hidden');
                const pwInp = document.getElementById('portalLoginPasswordInput');
                if (pwInp) { pwInp.value = ''; pwInp.type = 'password'; }
                if (btnToggleLoginPw) btnToggleLoginPw.textContent = 'Show';
                setActiveCustomer(authResult.customer, true);
                if (loginModal) loginModal.classList.add('hidden');
            });
        }

        // 5-Column Status Overview Dashboard KPI Clicks
        document.querySelectorAll('#portalStatusDashboard [data-kpi-target]').forEach(tile => {
            tile.addEventListener('click', () => {
                const target = tile.getAttribute('data-kpi-target');
                if (target === 'drafts') {
                    setPortalTab('drafts');
                } else {
                    currentTrackFilter = target || 'ALL';
                    syncTrackFilterPillsUi();
                    setPortalTab('active');
                }
            });
        });

        // Main 4 Portal Tabs (1. New Order / 2. My Drafts / 3. Active Orders / 4. Archive)
        document.querySelectorAll('#portalMainNavTabs [data-portal-tab]').forEach(btn => {
            btn.addEventListener('click', () => {
                setPortalTab(btn.getAttribute('data-portal-tab') || 'new-order');
            });
        });

        document.getElementById('btnPortalJumpToNewOrder')?.addEventListener('click', () => {
            setPortalTab('new-order');
        });

        // 4-Stage Active Filter Pills
        const filterContainer = document.getElementById('portalTrackerFilters');
        if (filterContainer) {
            filterContainer.querySelectorAll('[data-track-filter]').forEach(btn => {
                btn.addEventListener('click', () => {
                    currentTrackFilter = btn.getAttribute('data-track-filter') || 'ALL';
                    syncTrackFilterPillsUi();
                    renderPortalCountsAndViews();
                });
            });
        }

        // Archive Search
        document.getElementById('portalArchiveSearch')?.addEventListener('input', e => {
            archiveSearchQuery = e.target.value || '';
            renderPortalCountsAndViews();
        });

        // Live Sync Button
        document.getElementById('btnRefreshPortalTracker')?.addEventListener('click', async () => {
            loadCustomerContacts();
            await syncFromSupabaseIfAvailable();
            if (activeCustomer) {
                const refreshed = customerContacts.find(c => c.card_id === activeCustomer.card_id);
                if (refreshed) activeCustomer = refreshed;
            }
            renderCustomerProfileAndDiscounts();
            renderPortalCountsAndViews();
            showPortalToast('Synced latest Order Progress, Drafts & Archive from GSWORLD!');
        });

        // Cross-tab & same-tab real-time listeners
        window.addEventListener('storage', () => {
            loadCustomerContacts();
            if (activeCustomer) {
                const refreshed = customerContacts.find(c => c.card_id === activeCustomer.card_id);
                if (refreshed) activeCustomer = refreshed;
            }
            renderCustomerProfileAndDiscounts();
            renderPortalCountsAndViews();
        });

        window.addEventListener('erp-data-changed', () => {
            loadCustomerContacts();
            renderCustomerProfileAndDiscounts();
            renderPortalCountsAndViews();
        });
    }

    // ========================================================================
    // 9. Utilities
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

    window.PortalApp = {
        loginAsCustomer: (idOrCard) => {
            const found = findCustomerByLoginOrCardId(idOrCard);
            if (found) setActiveCustomer(found, true);
            return found;
        },
        getActiveCustomer: () => activeCustomer,
        refreshTracker: renderPortalCountsAndViews,
        getOrders: getAllErpOrders,
        getPrivateDrafts: getMyPrivateDrafts
    };
})();
