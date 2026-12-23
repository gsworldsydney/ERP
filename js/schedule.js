// ============================================================
// GSWORLD TOTAL ERP SYSTEM - Factory Schedule Calendar & Staff Team Board
// File: js/schedule.js (Renders standalone #view-schedule & provides
//       This-Week Schedule Widget for #view-dashboard)
// Features:
//   - Production ETD Calendar (Color-Coded by Product + Drag-and-Drop Reschedule)
//   - Custom Work Tasks / General Schedule Events (Create, Edit, Drag-Drop, Complete, Delete)
//   - Staff Team Chat & Work-Sharing Board (Categories, Pinning, Replies, Job # Links, Cloud Sync)
//   - Reusable This-Week Schedule (Mon-Sun) Strip for Dashboard
// ============================================================

(function () {
    'use strict';

    const TEAM_BOARD_STORAGE_KEY = 'gsworld_erp_team_board_v1';
    const TEAM_BOARD_DELETED_KEY = 'gsworld_erp_team_board_deleted_v1';
    const TEAM_BOARD_CLOUD_KEY = 'staff_team_board_v1';

    const EVENTS_STORAGE_KEY = 'gsworld_erp_schedule_events_v1';
    const EVENTS_DELETED_KEY = 'gsworld_erp_schedule_events_deleted_v1';
    const EVENTS_CLOUD_KEY = 'factory_schedule_events_v1';

    const ETD_PRODUCT_STYLES = [
        { key: 'OZTECH',    label: 'OZTECH',    cls: 'etd-prod-oztech',    dot: '#2563eb' },
        { key: 'FAA',       label: 'FAA',       cls: 'etd-prod-faa',       dot: '#059669' },
        { key: 'Louvre',    label: 'LOUVRE',    cls: 'etd-prod-louvre',    dot: '#7c3aed' },
        { key: 'WA',        label: 'WA',        cls: 'etd-prod-wa',        dot: '#d97706' },
        { key: 'TruScreen', label: 'TRUSCREEN', cls: 'etd-prod-truscreen', dot: '#0891b2' },
        { key: 'Genius',    label: 'GENIUS',    cls: 'etd-prod-genius',    dot: '#e11d48' },
        { key: 'OTHER',     label: 'OTHER',     cls: 'etd-prod-other',     dot: '#64748b' }
    ];

    const SCHEDULE_EVENT_CATEGORIES = [
        { key: 'Task',        label: 'General Task',        labelKo: '일반 업무',   short: 'TASK',  icon: '📋', cls: 'etd-evt-task',        dot: '#0d9488' },
        { key: 'Delivery',    label: 'Delivery / Pickup',   labelKo: '배송·납품',   short: 'DELIV', icon: '🚚', cls: 'etd-evt-delivery',    dot: '#ea580c' },
        { key: 'Measure',     label: 'Site Measure / Inst', labelKo: '실측·설치',   short: 'SITE',  icon: '📐', cls: 'etd-evt-measure',     dot: '#4f46e5' },
        { key: 'Meeting',     label: 'Meeting / Client',    labelKo: '미팅·상담',   short: 'MEET',  icon: '🤝', cls: 'etd-evt-meeting',     dot: '#db2777' },
        { key: 'Maintenance', label: 'Factory Maintenance', labelKo: '설비·점검',   short: 'MAINT', icon: '🔧', cls: 'etd-evt-maintenance', dot: '#ca8a04' },
        { key: 'Urgent',      label: 'Urgent / Deadline',   labelKo: '긴급 일정',   short: 'URG',   icon: '🚨', cls: 'etd-evt-urgent',      dot: '#dc2626' }
    ];

    const TEAM_CATEGORIES = [
        { key: 'General',    label: 'General',    labelKo: '일반공유', icon: '💬', tagCls: '' },
        { key: 'Production', label: 'Production', labelKo: '공장제작', icon: '🏭', tagCls: 'tag-production' },
        { key: 'Dispatch',   label: 'Dispatch',   labelKo: '출고/배달', icon: '📦', tagCls: 'tag-dispatch' },
        { key: 'Urgent',     label: 'Urgent',     labelKo: '긴급이슈', icon: '⚠️', tagCls: 'tag-urgent' },
        { key: 'Notice',     label: 'Notice',     labelKo: '공지사항', icon: '📌', tagCls: 'tag-notice' }
    ];

    const nowInit = new Date();
    function resolveInitialScheduleTab() {
        try {
            const q = new URLSearchParams(window.location.search || '');
            const t = String(q.get('tab') || '').trim().toLowerCase();
            if (t === 'hr') return 'hr';
        } catch (_) {}
        return 'schedule';
    }

    const uiState = {
        activeTab: resolveInitialScheduleTab(), // 'schedule' | 'hr'
        calYear: nowInit.getFullYear(),
        calMonth: nowInit.getMonth(),
        calFilter: 'ALL', // ALL | CUSTOM | OZTECH | FAA | Louvre | WA | TruScreen | Genius | OTHER
        calShowDispatched: true,
        teamFilter: 'ALL', // ALL | PINNED | Urgent | Production | Dispatch
        openReplyPostId: null,
        draftCategory: 'General',
        draftJobNo: '',
        draftText: '',
        lastDraggedAt: 0,
        cloudHydrated: false,
        cloudSyncing: false,
        pollTimerId: null,
        activeModalCallback: null
    };

    function tSch(en, ko) {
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

    function getActiveEmployee() {
        if (window.ERPApp && typeof window.ERPApp.getActiveEmployee === 'function') {
            const emp = window.ERPApp.getActiveEmployee();
            if (emp) return emp;
        }
        try {
            const raw = sessionStorage.getItem('gsworld_erp_employee_auth_v1')
                || localStorage.getItem('gsworld_erp_active_auth_mirror_v1');
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && (parsed.name || parsed.login_id)) return parsed;
            }
        } catch (_) {}
        return {
            login_id: 'jun',
            name: 'Jun Park (System Admin)',
            role: 'Admin',
            level: 'Level A',
            role_label: 'System Admin / Management',
            is_admin: true,
            allowed_views: ['dashboard', 'contacts', 'orders', 'workstatus', 'inventory', 'analysis', 'accounting', 'settings', 'schedule']
        };
    }

    function getSupabaseClient() {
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
            if (cfg && cfg.url && cfg.key && window.supabase) {
                const cleanUrl = String(cfg.url).trim().replace(/\/rest\/v1\/?$/i, '').replace(/\/+$/, '');
                window.erpSupabaseClient = window.supabase.createClient(cleanUrl, String(cfg.key).trim());
                return window.erpSupabaseClient;
            }
        } catch (_) {}
        return null;
    }

    function showToast(message) {
        try {
            const old = document.getElementById('dashFloatingToast');
            if (old) old.remove();
            const el = document.createElement('div');
            el.id = 'dashFloatingToast';
            el.className = 'dash-toast';
            el.textContent = message;
            document.body.appendChild(el);
            setTimeout(() => {
                if (el && el.parentNode) el.remove();
            }, 3400);
        } catch (_) {}
    }

    function getAllJobsAndOrders() {
        const jobs = (window.ERPState && typeof window.ERPState.getJobs === 'function')
            ? (window.ERPState.getJobs() || [])
            : (() => {
                try { return JSON.parse(localStorage.getItem('gsworld_erp_jobs_v1') || '[]'); } catch (_) { return []; }
            })();
        const orders = (window.ERPState && typeof window.ERPState.getOrders === 'function')
            ? (window.ERPState.getOrders() || [])
            : (() => {
                try { return JSON.parse(localStorage.getItem('gsworld_erp_orders_v1') || '[]'); } catch (_) { return []; }
            })();
        return { jobs: Array.isArray(jobs) ? jobs : [], orders: Array.isArray(orders) ? orders : [] };
    }

    // ============================================================
    // Date & ETD Helpers
    // ============================================================
    function formatLocalYmd(dt) {
        const d = dt instanceof Date && !isNaN(dt.getTime()) ? dt : new Date();
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    }

    function ymdToDmy(ymd) {
        const m = String(ymd || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
        if (!m) return String(ymd || '');
        return `${m[3]}-${m[2]}-${m[1]}`;
    }

    function parseFlexibleToYmd(rawDate) {
        if (!rawDate) return '';
        const s = String(rawDate).trim();
        const ymd = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
        if (ymd) return `${ymd[1]}-${ymd[2]}-${ymd[3]}`;
        const dmy = s.match(/^(\d{2})[\/\-](\d{2})[\/\-](\d{4})$/);
        if (dmy) return `${dmy[3]}-${dmy[2]}-${dmy[1]}`;
        const dt = new Date(s);
        if (!isNaN(dt.getTime())) return formatLocalYmd(dt);
        return '';
    }

    function getMondayOfWeek(refDate = new Date()) {
        const d = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate());
        const dowMon = (d.getDay() + 6) % 7; // Mon=0 .. Sun=6
        d.setDate(d.getDate() - dowMon);
        return d;
    }

    function getThisWeekDays(refDate = new Date()) {
        const mon = getMondayOfWeek(refDate);
        const dayNamesEn = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
        const dayNamesKo = ['월', '화', '수', '목', '금', '토', '일'];
        const monthShort = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        const todayYmd = formatLocalYmd(new Date());
        const days = [];
        for (let i = 0; i < 7; i++) {
            const dt = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + i);
            const ymd = formatLocalYmd(dt);
            days.push({
                dateObj: dt,
                ymd,
                dayNum: dt.getDate(),
                monthLabel: monthShort[dt.getMonth()],
                dayEn: dayNamesEn[i],
                dayKo: dayNamesKo[i],
                isToday: ymd === todayYmd,
                isWeekend: i >= 5
            });
        }
        return days;
    }

    function resolveJobEtdYmd(job, ordersList = []) {
        if (!job) return formatLocalYmd(new Date());
        const ovDue = job.wd_overrides && job.wd_overrides.dueDate;
        const parsedOv = parseFlexibleToYmd(ovDue);
        if (parsedOv) return parsedOv;

        const parsedDue = parseFlexibleToYmd(job.due_date);
        if (parsedDue) return parsedDue;

        const baseOrdNo = String(job.order_no || '').replace(/-#\d+$/i, '').trim();
        const linkedOrd = (ordersList || []).find(o =>
            o && ((job.order_id && String(o.id) === String(job.order_id))
                || (baseOrdNo && (o.order_no === baseOrdNo || o.sales_no === baseOrdNo)))
        );
        const baseRaw = (linkedOrd && linkedOrd.order_date) || job.created_at || '';
        const baseYmd = parseFlexibleToYmd(baseRaw);
        const baseDt = baseYmd ? new Date(baseYmd + 'T00:00:00') : new Date();
        baseDt.setDate(baseDt.getDate() + 21);
        return formatLocalYmd(baseDt);
    }

    function getEtdProductMeta(job) {
        const code = String(job?.product_code || '').trim();
        const model = String(job?.product_model || '').trim();
        const combined = `${code} ${model}`.toUpperCase();
        if (code.toUpperCase() === 'OZTECH' || /\b(OZTECH|TERA|ARISTO|HARBOUR|HALO|MUSE|IZI)\b/.test(combined)) {
            return ETD_PRODUCT_STYLES[0];
        }
        if (code.toUpperCase() === 'FAA' || /\b(KOMPAKT|MILLENNIUM|FAMILY|TITAN)\b/.test(combined)) {
            return ETD_PRODUCT_STYLES[1];
        }
        if (code.toUpperCase() === 'LOUVRE' || /LOUVRE/.test(combined)) {
            return ETD_PRODUCT_STYLES[2];
        }
        if (code.toUpperCase() === 'WA' || /WINDOW\s*AWNING/.test(combined)) {
            return ETD_PRODUCT_STYLES[3];
        }
        if (code.toUpperCase() === 'TRUSCREEN' || /TRUSCREEN/.test(combined)) {
            return ETD_PRODUCT_STYLES[4];
        }
        if (code.toUpperCase() === 'GENIUS' || /GENIUS/.test(combined)) {
            return ETD_PRODUCT_STYLES[5];
        }
        return {
            key: 'OTHER',
            label: (code || 'OTHER').slice(0, 8).toUpperCase(),
            cls: 'etd-prod-other',
            dot: '#64748b'
        };
    }

    function getEventCategoryMeta(categoryKey) {
        return SCHEDULE_EVENT_CATEGORIES.find(c => c.key === categoryKey) || SCHEDULE_EVENT_CATEGORIES[0];
    }

    function isJobDispatched(j) {
        if (!j) return false;
        if (j.is_dispatched || j.current_stage === 'Dispatch' || j.stage === 'Dispatch' || j.current_stage === 'Dispatched' || j.current_stage === 'Completed') {
            return true;
        }
        return Array.isArray(j.active_stages) && j.active_stages.length === 1 && j.active_stages[0] === 'Dispatch';
    }

    function notifyScheduleChanged(detail = {}) {
        try {
            window.dispatchEvent(new CustomEvent('erp-data-changed', { detail: { source: 'schedule-module', ...detail } }));
        } catch (_) {}
        try {
            if (window.parent && window.parent !== window) {
                window.parent.postMessage({ type: 'ERP_CHILD_SYNC', event: 'data' }, '*');
            }
        } catch (_) {}
    }

    // ============================================================
    // Work Direction ETD Rescheduling
    // ============================================================
    function rescheduleJobEtd(jobKey, newYmd) {
        if (!jobKey || !/^\d{4}-\d{2}-\d{2}$/.test(newYmd)) return false;
        const emp = getActiveEmployee();
        const actorName = emp?.name || emp?.login_id || 'Staff';
        const newDmy = ymdToDmy(newYmd);
        const nowIso = new Date().toISOString();
        const nowLocal = new Date().toLocaleString('en-AU');

        let oldYmd = '';
        let movedJobNo = '';
        let updatedJobsSnapshot = null;

        const matchJob = (j) => j && (
            (j.id && String(j.id) === String(jobKey)) ||
            (j.job_no && String(j.job_no).toUpperCase() === String(jobKey).toUpperCase())
        );

        const applyPatch = (j) => {
            if (!oldYmd) oldYmd = resolveJobEtdYmd(j);
            if (!movedJobNo) movedJobNo = j.job_no || j.id;
            if (oldYmd === newYmd) return false;
            j.due_date = newYmd;
            if (!j.wd_overrides || typeof j.wd_overrides !== 'object') j.wd_overrides = {};
            j.wd_overrides.dueDate = newDmy;
            j.updated_at = nowIso;
            if (!Array.isArray(j.stage_history)) j.stage_history = [];
            j.stage_history.push({
                stage: j.current_stage || 'Schedule',
                worker: actorName,
                by: actorName,
                timestamp: nowLocal,
                at: nowLocal,
                note: `ETD rescheduled via Factory Schedule Calendar: ${oldYmd} → ${newYmd}`
            });
            return true;
        };

        let didChange = false;
        if (window.ERPState && Array.isArray(window.ERPState.jobs)) {
            const idx = window.ERPState.jobs.findIndex(matchJob);
            if (idx !== -1 && applyPatch(window.ERPState.jobs[idx])) {
                didChange = true;
                updatedJobsSnapshot = window.ERPState.jobs;
                try { window.ERPState.saveAll({ source: 'schedule-etd-reschedule', silentUi: true }); } catch (_) {}
            }
        }

        ['gsworld_erp_jobs_v1', 'gsworld_erp_jobs', 'gsworld_erp_jobs_v2'].forEach(storageKey => {
            try {
                const raw = localStorage.getItem(storageKey);
                if (!raw) return;
                const list = JSON.parse(raw);
                if (!Array.isArray(list)) return;
                const idx = list.findIndex(matchJob);
                if (idx !== -1) {
                    const patched = applyPatch(list[idx]);
                    if (patched || didChange) {
                        list[idx].due_date = newYmd;
                        list[idx].wd_overrides = { ...(list[idx].wd_overrides || {}), dueDate: newDmy };
                        list[idx].updated_at = nowIso;
                        localStorage.setItem(storageKey, JSON.stringify(list));
                        if (!updatedJobsSnapshot && storageKey === 'gsworld_erp_jobs_v1') {
                            updatedJobsSnapshot = list;
                        }
                        didChange = true;
                    }
                }
            } catch (_) {}
        });

        if (didChange && movedJobNo) {
            try {
                const hKey = 'gsworld_wd_handoff_map_v1';
                const rawH = localStorage.getItem(hKey);
                if (rawH) {
                    const map = JSON.parse(rawH) || {};
                    const kUp = String(movedJobNo).trim().toUpperCase();
                    if (map[kUp] && map[kUp].job) {
                        map[kUp].job.due_date = newYmd;
                        map[kUp].job.wd_overrides = { ...(map[kUp].job.wd_overrides || {}), dueDate: newDmy };
                        map[kUp].ts = Date.now();
                        localStorage.setItem(hKey, JSON.stringify(map));
                    }
                }
            } catch (_) {}

            if (Array.isArray(updatedJobsSnapshot)) {
                const sb = getSupabaseClient();
                if (sb) {
                    sb.from('erp_settings').upsert({
                        setting_key: 'jobs_full_snapshot_v1',
                        setting_value: { jobs: updatedJobsSnapshot, updated_at: nowIso },
                        updated_at: nowIso
                    }, { onConflict: 'setting_key' }).then(() => {}).catch(() => {});
                }
            }

            showToast(`📅 ${movedJobNo} ETD: ${ymdToDmy(oldYmd)} → ${newDmy}`);
            renderScheduleModule();
            notifyScheduleChanged({ action: 'etd-reschedule', jobNo: movedJobNo, dueDate: newYmd });
        }
        return didChange;
    }

    // ============================================================
    // Custom Non-W/D Schedule Events CRUD + Cloud Sync
    // ============================================================
    function getDeletedEventIds() {
        try {
            const raw = localStorage.getItem(EVENTS_DELETED_KEY);
            const arr = raw ? JSON.parse(raw) : [];
            return Array.isArray(arr) ? arr : [];
        } catch (_) { return []; }
    }

    function saveDeletedEventIds(ids) {
        try {
            localStorage.setItem(EVENTS_DELETED_KEY, JSON.stringify(Array.from(new Set(ids)).slice(-200)));
        } catch (_) {}
    }

    function loadScheduleEvents() {
        try {
            const raw = localStorage.getItem(EVENTS_STORAGE_KEY);
            const arr = raw ? JSON.parse(raw) : [];
            return Array.isArray(arr) ? arr : [];
        } catch (_) { return []; }
    }

    function saveScheduleEventsLocal(events) {
        try {
            localStorage.setItem(EVENTS_STORAGE_KEY, JSON.stringify((Array.isArray(events) ? events : []).slice(0, 300)));
        } catch (_) {}
    }

    function mergeScheduleEvents(localEvents, cloudEvents, deletedIds = []) {
        const delSet = new Set(deletedIds || []);
        const map = new Map();
        const ingest = (list) => {
            (Array.isArray(list) ? list : []).forEach(ev => {
                if (!ev || !ev.id || delSet.has(ev.id)) return;
                const prev = map.get(ev.id);
                if (!prev) {
                    map.set(ev.id, { ...ev });
                } else {
                    const prevTs = Date.parse(prev.updated_at || prev.created_at || 0) || 0;
                    const nextTs = Date.parse(ev.updated_at || ev.created_at || 0) || 0;
                    map.set(ev.id, nextTs >= prevTs ? { ...ev } : prev);
                }
            });
        };
        ingest(cloudEvents);
        ingest(localEvents);
        return Array.from(map.values()).sort((a, b) => {
            const dCmp = String(a.date || '').localeCompare(String(b.date || ''));
            if (dCmp !== 0) return dCmp;
            return String(a.time || '99:99').localeCompare(String(b.time || '99:99'));
        });
    }

    async function pushScheduleEventsToCloud(events, deletedIds) {
        const sb = getSupabaseClient();
        if (!sb) return;
        try {
            const nowIso = new Date().toISOString();
            await sb.from('erp_settings').upsert({
                setting_key: EVENTS_CLOUD_KEY,
                setting_value: {
                    events: (events || []).slice(0, 300),
                    deleted_ids: (deletedIds || []).slice(-200),
                    updated_at: nowIso
                },
                updated_at: nowIso
            }, { onConflict: 'setting_key' });
        } catch (err) {
            console.warn('[Schedule] Custom events cloud sync warning:', err);
        }
    }

    function addScheduleEvent({ title, date, time = '', category = 'Task', assignee = '', jobNo = '', notes = '' }) {
        const cleanTitle = String(title || '').trim();
        const cleanDate = parseFlexibleToYmd(date);
        if (!cleanTitle || !cleanDate) return null;
        const emp = getActiveEmployee();
        const nowIso = new Date().toISOString();
        const ev = {
            id: 'evt-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
            title: cleanTitle,
            date: cleanDate,
            time: String(time || '').trim(),
            category: SCHEDULE_EVENT_CATEGORIES.some(c => c.key === category) ? category : 'Task',
            assignee: String(assignee || '').trim(),
            job_no: String(jobNo || '').trim().toUpperCase(),
            notes: String(notes || '').trim(),
            completed: false,
            created_by: emp?.name || emp?.login_id || 'Staff',
            created_by_id: emp?.login_id || emp?.card_id || 'staff',
            created_at: nowIso,
            updated_at: nowIso
        };
        const merged = mergeScheduleEvents([ev, ...loadScheduleEvents()], [], getDeletedEventIds());
        saveScheduleEventsLocal(merged);
        pushScheduleEventsToCloud(merged, getDeletedEventIds());
        notifyScheduleChanged({ action: 'event-add', eventId: ev.id });
        return ev;
    }

    function updateScheduleEvent(eventId, patch = {}) {
        if (!eventId) return false;
        const list = loadScheduleEvents();
        const target = list.find(e => e && e.id === eventId);
        if (!target) return false;
        if (patch.title !== undefined) {
            const cleanTitle = String(patch.title).trim();
            if (!cleanTitle) return false;
            target.title = cleanTitle;
        }
        if (patch.date !== undefined) {
            const cleanDate = parseFlexibleToYmd(patch.date);
            if (!cleanDate) return false;
            target.date = cleanDate;
        }
        if (patch.time !== undefined) target.time = String(patch.time || '').trim();
        if (patch.category !== undefined && SCHEDULE_EVENT_CATEGORIES.some(c => c.key === patch.category)) {
            target.category = patch.category;
        }
        if (patch.assignee !== undefined) target.assignee = String(patch.assignee || '').trim();
        if (patch.job_no !== undefined) target.job_no = String(patch.job_no || '').trim().toUpperCase();
        if (patch.jobNo !== undefined) target.job_no = String(patch.jobNo || '').trim().toUpperCase();
        if (patch.notes !== undefined) target.notes = String(patch.notes || '').trim();
        if (patch.completed !== undefined) target.completed = Boolean(patch.completed);
        target.updated_at = new Date().toISOString();

        const sorted = mergeScheduleEvents(list, [], getDeletedEventIds());
        saveScheduleEventsLocal(sorted);
        pushScheduleEventsToCloud(sorted, getDeletedEventIds());
        notifyScheduleChanged({ action: 'event-update', eventId });
        return true;
    }

    function rescheduleScheduleEvent(eventId, newYmd) {
        if (!eventId || !/^\d{4}-\d{2}-\d{2}$/.test(newYmd)) return false;
        const list = loadScheduleEvents();
        const target = list.find(e => e && e.id === eventId);
        if (!target || target.date === newYmd) return false;
        const oldYmd = target.date;
        target.date = newYmd;
        target.updated_at = new Date().toISOString();
        const sorted = mergeScheduleEvents(list, [], getDeletedEventIds());
        saveScheduleEventsLocal(sorted);
        pushScheduleEventsToCloud(sorted, getDeletedEventIds());
        showToast(`📋 "${target.title}": ${ymdToDmy(oldYmd)} → ${ymdToDmy(newYmd)}`);
        renderScheduleModule();
        notifyScheduleChanged({ action: 'event-reschedule', eventId, date: newYmd });
        return true;
    }

    function toggleScheduleEventDone(eventId) {
        const list = loadScheduleEvents();
        const target = list.find(e => e && e.id === eventId);
        if (!target) return false;
        return updateScheduleEvent(eventId, { completed: !target.completed });
    }

    function deleteScheduleEvent(eventId) {
        if (!eventId) return false;
        const nextList = loadScheduleEvents().filter(e => e && e.id !== eventId);
        const delIds = [...getDeletedEventIds(), eventId];
        saveDeletedEventIds(delIds);
        saveScheduleEventsLocal(nextList);
        pushScheduleEventsToCloud(nextList, delIds);
        notifyScheduleChanged({ action: 'event-delete', eventId });
        return true;
    }

    // ============================================================
    // Staff Team Chat & Work-Sharing Board Persistence + Cloud Sync
    // ============================================================
    function getDeletedTeamPostIds() {
        try {
            const raw = localStorage.getItem(TEAM_BOARD_DELETED_KEY);
            const arr = raw ? JSON.parse(raw) : [];
            return Array.isArray(arr) ? arr : [];
        } catch (_) { return []; }
    }

    function saveDeletedTeamPostIds(ids) {
        try {
            localStorage.setItem(TEAM_BOARD_DELETED_KEY, JSON.stringify(Array.from(new Set(ids)).slice(-120)));
        } catch (_) {}
    }

    function loadTeamBoardPosts() {
        try {
            const raw = localStorage.getItem(TEAM_BOARD_STORAGE_KEY);
            const arr = raw ? JSON.parse(raw) : [];
            return Array.isArray(arr) ? arr : [];
        } catch (_) { return []; }
    }

    function saveTeamBoardPostsLocal(posts) {
        try {
            localStorage.setItem(TEAM_BOARD_STORAGE_KEY, JSON.stringify((Array.isArray(posts) ? posts : []).slice(0, 120)));
        } catch (_) {}
    }

    function mergeTeamPosts(localPosts, cloudPosts, deletedIds = []) {
        const delSet = new Set(deletedIds || []);
        const map = new Map();
        const ingest = (list) => {
            (Array.isArray(list) ? list : []).forEach(p => {
                if (!p || !p.id || delSet.has(p.id)) return;
                const prev = map.get(p.id);
                if (!prev) {
                    map.set(p.id, {
                        ...p,
                        checked_by: Array.isArray(p.checked_by) ? [...p.checked_by] : [],
                        replies: Array.isArray(p.replies) ? [...p.replies] : []
                    });
                } else {
                    const prevTs = Date.parse(prev.updated_at || prev.created_at || 0) || 0;
                    const nextTs = Date.parse(p.updated_at || p.created_at || 0) || 0;
                    const mergedRepliesMap = new Map();
                    (prev.replies || []).forEach(r => r && r.id && mergedRepliesMap.set(r.id, r));
                    (p.replies || []).forEach(r => r && r.id && mergedRepliesMap.set(r.id, r));
                    const mergedReplies = Array.from(mergedRepliesMap.values())
                        .sort((a, b) => (Date.parse(a.created_at || 0) || 0) - (Date.parse(b.created_at || 0) || 0));
                    const winner = nextTs >= prevTs ? p : prev;
                    const checkedSet = new Set([...(prev.checked_by || []), ...(p.checked_by || [])]);
                    map.set(p.id, {
                        ...winner,
                        checked_by: winner === p ? (Array.isArray(p.checked_by) ? [...p.checked_by] : Array.from(checkedSet)) : (Array.isArray(prev.checked_by) ? [...prev.checked_by] : Array.from(checkedSet)),
                        replies: mergedReplies
                    });
                }
            });
        };
        ingest(cloudPosts);
        ingest(localPosts);
        return Array.from(map.values()).sort((a, b) => {
            if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
            return (Date.parse(b.created_at || 0) || 0) - (Date.parse(a.created_at || 0) || 0);
        });
    }

    async function pushTeamBoardToCloud(posts, deletedIds) {
        const sb = getSupabaseClient();
        if (!sb) return;
        try {
            const nowIso = new Date().toISOString();
            await sb.from('erp_settings').upsert({
                setting_key: TEAM_BOARD_CLOUD_KEY,
                setting_value: {
                    posts: (posts || []).slice(0, 120),
                    deleted_ids: (deletedIds || []).slice(-120),
                    updated_at: nowIso
                },
                updated_at: nowIso
            }, { onConflict: 'setting_key' });
        } catch (err) {
            console.warn('[Schedule] Team board cloud sync warning:', err);
        }
    }

    function addTeamPost({ category, jobNo, text }) {
        const cleanText = String(text || '').trim();
        if (!cleanText) return null;
        const emp = getActiveEmployee();
        const nowIso = new Date().toISOString();
        const post = {
            id: 'post-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
            author_name: emp?.name || emp?.login_id || 'Staff',
            author_id: emp?.login_id || emp?.card_id || 'staff',
            author_level: emp?.level || emp?.role || 'Staff',
            category: category || 'General',
            job_no: String(jobNo || '').trim().toUpperCase(),
            text: cleanText,
            pinned: category === 'Notice',
            checked_by: [],
            replies: [],
            created_at: nowIso,
            updated_at: nowIso
        };
        const sorted = mergeTeamPosts([post, ...loadTeamBoardPosts()], [], getDeletedTeamPostIds());
        saveTeamBoardPostsLocal(sorted);
        pushTeamBoardToCloud(sorted, getDeletedTeamPostIds());
        uiState.draftText = '';
        uiState.draftJobNo = '';
        return post;
    }

    function addTeamReply(postId, text) {
        const cleanText = String(text || '').trim();
        if (!postId || !cleanText) return false;
        const emp = getActiveEmployee();
        const posts = loadTeamBoardPosts();
        const target = posts.find(p => p.id === postId);
        if (!target) return false;
        if (!Array.isArray(target.replies)) target.replies = [];
        target.replies.push({
            id: 'rep-' + Date.now() + '-' + Math.random().toString(36).slice(2, 5),
            author_name: emp?.name || emp?.login_id || 'Staff',
            author_level: emp?.level || emp?.role || 'Staff',
            text: cleanText,
            created_at: new Date().toISOString()
        });
        target.updated_at = new Date().toISOString();
        saveTeamBoardPostsLocal(posts);
        pushTeamBoardToCloud(posts, getDeletedTeamPostIds());
        return true;
    }

    function toggleTeamPostCheck(postId) {
        const emp = getActiveEmployee();
        const who = emp?.name || emp?.login_id || 'Staff';
        const posts = loadTeamBoardPosts();
        const target = posts.find(p => p.id === postId);
        if (!target) return false;
        if (!Array.isArray(target.checked_by)) target.checked_by = [];
        const idx = target.checked_by.indexOf(who);
        if (idx === -1) target.checked_by.push(who);
        else target.checked_by.splice(idx, 1);
        target.updated_at = new Date().toISOString();
        saveTeamBoardPostsLocal(posts);
        pushTeamBoardToCloud(posts, getDeletedTeamPostIds());
        return true;
    }

    function toggleTeamPostPin(postId) {
        const posts = loadTeamBoardPosts();
        const target = posts.find(p => p.id === postId);
        if (!target) return false;
        target.pinned = !target.pinned;
        target.updated_at = new Date().toISOString();
        const sorted = mergeTeamPosts(posts, [], getDeletedTeamPostIds());
        saveTeamBoardPostsLocal(sorted);
        pushTeamBoardToCloud(sorted, getDeletedTeamPostIds());
        return true;
    }

    function deleteTeamPost(postId) {
        if (!postId) return false;
        const posts = loadTeamBoardPosts().filter(p => p.id !== postId);
        const delIds = [...getDeletedTeamPostIds(), postId];
        saveDeletedTeamPostIds(delIds);
        saveTeamBoardPostsLocal(posts);
        pushTeamBoardToCloud(posts, delIds);
        return true;
    }

    async function syncScheduleFromCloud(isManual = false, onChangedCallback = null) {
        if (uiState.cloudSyncing) return;
        const sb = getSupabaseClient();
        if (!sb) return;
        uiState.cloudSyncing = true;
        try {
            const [teamRes, evtRes, jobsRes] = await Promise.all([
                sb.from('erp_settings').select('setting_value').eq('setting_key', TEAM_BOARD_CLOUD_KEY).maybeSingle(),
                sb.from('erp_settings').select('setting_value').eq('setting_key', EVENTS_CLOUD_KEY).maybeSingle(),
                sb.from('erp_settings').select('setting_value').eq('setting_key', 'jobs_full_snapshot_v1').maybeSingle()
            ]);

            let shouldRerender = false;

            if (teamRes && !teamRes.error && teamRes.data && teamRes.data.setting_value) {
                const cloudVal = teamRes.data.setting_value;
                const mergedDel = Array.from(new Set([...getDeletedTeamPostIds(), ...(Array.isArray(cloudVal.deleted_ids) ? cloudVal.deleted_ids : [])]));
                saveDeletedTeamPostIds(mergedDel);
                const localPosts = loadTeamBoardPosts();
                const mergedPosts = mergeTeamPosts(localPosts, Array.isArray(cloudVal.posts) ? cloudVal.posts : [], mergedDel);
                if (JSON.stringify(mergedPosts) !== JSON.stringify(localPosts)) {
                    saveTeamBoardPostsLocal(mergedPosts);
                    shouldRerender = true;
                }
            }

            if (evtRes && !evtRes.error && evtRes.data && evtRes.data.setting_value) {
                const cloudVal = evtRes.data.setting_value;
                const mergedDel = Array.from(new Set([...getDeletedEventIds(), ...(Array.isArray(cloudVal.deleted_ids) ? cloudVal.deleted_ids : [])]));
                saveDeletedEventIds(mergedDel);
                const localEvts = loadScheduleEvents();
                const mergedEvts = mergeScheduleEvents(localEvts, Array.isArray(cloudVal.events) ? cloudVal.events : [], mergedDel);
                if (JSON.stringify(mergedEvts) !== JSON.stringify(localEvts)) {
                    saveScheduleEventsLocal(mergedEvts);
                    shouldRerender = true;
                }
            }

            if (jobsRes && !jobsRes.error && jobsRes.data && Array.isArray(jobsRes.data.setting_value?.jobs)) {
                const cloudJobs = jobsRes.data.setting_value.jobs;
                const { jobs: localJobs } = getAllJobsAndOrders();
                const jobMap = new Map();
                localJobs.forEach(j => {
                    const k = String(j?.job_no || j?.id || '').trim().toUpperCase();
                    if (k) jobMap.set(k, j);
                });
                let jobsChanged = false;
                cloudJobs.forEach(cj => {
                    const k = String(cj?.job_no || cj?.id || '').trim().toUpperCase();
                    if (!k) return;
                    const existing = jobMap.get(k);
                    if (!existing) {
                        jobMap.set(k, cj);
                        jobsChanged = true;
                    } else {
                        const cTs = Date.parse(cj.updated_at || cj.created_at || 0) || 0;
                        const lTs = Date.parse(existing.updated_at || existing.created_at || 0) || 0;
                        if (cTs > lTs) {
                            jobMap.set(k, cj);
                            jobsChanged = true;
                        }
                    }
                });
                if (jobsChanged) {
                    const mergedJobs = Array.from(jobMap.values());
                    if (window.ERPState) window.ERPState.jobs = mergedJobs;
                    try {
                        localStorage.setItem('gsworld_erp_jobs_v1', JSON.stringify(mergedJobs));
                        localStorage.setItem('gsworld_erp_jobs', JSON.stringify(mergedJobs));
                    } catch (_) {}
                    shouldRerender = true;
                }
            }

            if (shouldRerender) {
                const activeEl = document.activeElement;
                const isTypingInBoard = activeEl && (activeEl.id === 'teamComposerText' || activeEl.classList.contains('team-reply-input'));
                const isModalOpen = Boolean(document.getElementById('schedCustomEventModal') && !document.getElementById('schedCustomEventModal').classList.contains('hidden'));
                if (!isTypingInBoard && !isModalOpen) {
                    if (document.getElementById('view-schedule')) renderScheduleModule();
                    if (typeof onChangedCallback === 'function') onChangedCallback();
                } else if (isTypingInBoard) {
                    const feedEl = document.getElementById('dashTeamFeedList');
                    if (feedEl) {
                        feedEl.innerHTML = buildTeamFeedHtml(loadTeamBoardPosts(), getActiveEmployee());
                        bindTeamFeedActionEvents();
                    }
                }
            } else if (isManual) {
                showToast(tSch('✓ Synced latest schedule, tasks & team posts', '✓ 최신 공장 일정·업무·팀 채팅 동기화 완료'));
            }
        } catch (err) {
            console.warn('[Schedule] Cloud sync warning:', err);
        } finally {
            uiState.cloudSyncing = false;
            uiState.cloudHydrated = true;
        }
    }

    function formatRelativeTime(isoStr) {
        const ts = Date.parse(isoStr || '');
        if (isNaN(ts)) return '';
        const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
        if (diffSec < 60) return tSch('Just now', '방금 전');
        if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m`;
        if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h`;
        const d = new Date(ts);
        return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    }

    function getAvatarColor(name) {
        const palette = ['#2563eb', '#059669', '#7c3aed', '#d97706', '#0891b2', '#e11d48', '#4f46e5'];
        const s = String(name || 'GS');
        let hash = 0;
        for (let i = 0; i < s.length; i++) hash = ((hash << 5) - hash) + s.charCodeAt(i);
        return palette[Math.abs(hash) % palette.length];
    }

    function getAvatarInitials(name) {
        const clean = String(name || 'GS').replace(/\([^)]*\)/g, '').trim();
        const parts = clean.split(/\s+/).filter(Boolean);
        if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
        return clean.slice(0, 2).toUpperCase() || 'GS';
    }

    function openWorkDirectionByJobNo(jobNo) {
        if (!jobNo) return;
        if (window.ERPWorkDirection && typeof window.ERPWorkDirection.openWorkDirectionInNewTab === 'function') {
            if (window.ERPWorkDirection.openWorkDirectionInNewTab(jobNo)) return;
        }
        const opened = window.open(`work-direction.html?job=${encodeURIComponent(jobNo)}`, '_blank');
        if (opened) {
            try { opened.focus(); } catch (_) {}
            return;
        }
        if (window.ERPApp && typeof window.ERPApp.switchModule === 'function') {
            window.ERPApp.switchModule('orders', { tab: 'order-list', jobNo });
        }
    }

    // ============================================================
    // Pill Renderers (Shared by Full Monthly Calendar & Weekly Strip)
    // ============================================================
    function buildJobPillHtml({ job, prodMeta, dispatched }, cellYmd, todayYmd) {
        const jobNo = job.job_no || job.id;
        const isOverdue = !dispatched && cellYmd < todayYmd;
        const custShort = String(job.customer_name || '').trim();
        const modelShort = String(job.product_model || job.product_code || '').trim();
        const sizeText = (job.width_mm && job.drop_mm) ? `${job.width_mm}×${job.drop_mm}mm` : '';
        const tooltip = `${jobNo} | ${modelShort}${sizeText ? ` (${sizeText})` : ''} | ${custShort} | Stage: ${job.current_stage || 'Fabric'} | ETD: ${ymdToDmy(cellYmd)} (Drag to reschedule · Click to open W/D)`;
        return `
            <div class="etd-job-pill ${prodMeta.cls} ${dispatched ? 'is-dispatched' : ''}"
                 draggable="true"
                 data-drag-type="job"
                 data-job-id="${esc(job.id || jobNo)}"
                 data-job-no="${esc(jobNo)}"
                 data-etd-date="${cellYmd}"
                 title="${esc(tooltip)}">
                <div class="etd-job-pill-top">
                    <span class="etd-job-no">${isOverdue ? '<span class="etd-overdue-dot" title="Overdue ETD"></span>' : ''}${dispatched ? '✓ ' : ''}${esc(jobNo)}</span>
                    <span class="etd-job-prod">${esc(prodMeta.label)}</span>
                </div>
                ${custShort ? `<div class="etd-job-sub">${esc(custShort)}</div>` : ''}
            </div>
        `;
    }

    function buildCustomEventPillHtml(ev) {
        const cat = getEventCategoryMeta(ev.category);
        const timePart = ev.time ? `${ev.time} ` : '';
        const subParts = [ev.assignee, ev.job_no ? `W/D ${ev.job_no}` : '', ev.notes].filter(Boolean);
        const subText = subParts.join(' · ');
        const tooltip = `${cat.icon} [${cat.label}] ${timePart}${ev.title}${subText ? ' | ' + subText : ''} (Drag to move date · Click to edit/complete)`;
        return `
            <div class="etd-job-pill etd-evt-pill ${cat.cls} ${ev.completed ? 'is-completed' : ''}"
                 draggable="true"
                 data-drag-type="event"
                 data-event-id="${esc(ev.id)}"
                 data-etd-date="${esc(ev.date)}"
                 title="${esc(tooltip)}">
                <div class="etd-job-pill-top">
                    <span class="etd-job-no">${ev.completed ? '✓ ' : cat.icon + ' '}${esc(timePart + ev.title)}</span>
                    <span class="etd-job-prod">${esc(cat.short)}</span>
                </div>
                ${subText ? `<div class="etd-job-sub">${esc(subText)}</div>` : ''}
            </div>
        `;
    }

    // ============================================================
    // Custom Event Add / Edit Modal (Reusable on Schedule & Dashboard)
    // ============================================================
    function ensureCustomEventModal() {
        let modal = document.getElementById('schedCustomEventModal');
        if (modal) return modal;
        modal = document.createElement('div');
        modal.id = 'schedCustomEventModal';
        modal.className = 'sched-modal-backdrop hidden';
        modal.innerHTML = `
            <div class="sched-modal-card" role="dialog" aria-modal="true">
                <div class="sched-modal-head">
                    <h3 id="schedEventModalTitle">📋 Add Work Task / Event</h3>
                    <button type="button" class="btn-close" id="btnCloseSchedEventModal" style="background:transparent; border:none; color:var(--text-secondary); cursor:pointer; font-size:18px; line-height:1;">✕</button>
                </div>
                <form id="schedCustomEventForm">
                    <input type="hidden" id="schedEvtId" value="">
                    <div class="sched-modal-body">
                        <div class="sched-field">
                            <label for="schedEvtTitle">${tSch('Task / Event Title *', '업무 / 일정 제목 *')}</label>
                            <input type="text" id="schedEvtTitle" required placeholder="${tSch('e.g., Powder coater pickup, Site measure, Container unloading...', '예: 파우더코팅 픽업, 현장 실측, 컨테이너 하차, 거래처 미팅...')}">
                        </div>
                        <div class="sched-modal-row2">
                            <div class="sched-field">
                                <label for="schedEvtDate">${tSch('Date *', '날짜 *')}</label>
                                <input type="date" id="schedEvtDate" required>
                            </div>
                            <div class="sched-field">
                                <label for="schedEvtTime">${tSch('Time (Optional)', '시간 (선택)')}</label>
                                <input type="time" id="schedEvtTime">
                            </div>
                        </div>
                        <div class="sched-modal-row2">
                            <div class="sched-field">
                                <label for="schedEvtCategory">${tSch('Category', '업무 분류')}</label>
                                <select id="schedEvtCategory">
                                    ${SCHEDULE_EVENT_CATEGORIES.map(c => `<option value="${c.key}">${c.icon} ${tSch(c.label, c.labelKo)}</option>`).join('')}
                                </select>
                            </div>
                            <div class="sched-field">
                                <label for="schedEvtAssignee">${tSch('Assignee / Staff', '담당자 (선택)')}</label>
                                <input type="text" id="schedEvtAssignee" placeholder="${tSch('e.g., Jake, Factory Team', '예: Jake, 공장팀')}">
                            </div>
                        </div>
                        <div class="sched-field">
                            <label for="schedEvtJobNo">${tSch('Related Work Direction (Optional)', '연관 작업지시서 번호 (선택)')}</label>
                            <select id="schedEvtJobNo">
                                <option value="">${tSch('None (General Task)', '없음 (일반 업무)')}</option>
                            </select>
                        </div>
                        <div class="sched-field">
                            <label for="schedEvtNotes">${tSch('Notes / Details', '상세 메모')}</label>
                            <textarea id="schedEvtNotes" rows="3" placeholder="${tSch('Address, contact, parts needed, special instructions...', '현장 주소, 연락처, 준비물, 전달사항 등...')}"></textarea>
                        </div>
                        <div id="schedEvtDoneRow" class="hidden" style="display:flex; align-items:center; gap:8px; padding-top:2px;">
                            <label style="display:inline-flex; align-items:center; gap:7px; font-size:12.5px; font-weight:700; color:var(--emerald); cursor:pointer;">
                                <input type="checkbox" id="schedEvtCompleted" style="width:16px; height:16px; cursor:pointer;">
                                <span>${tSch('Mark this task as Completed', '이 업무를 완료 처리')}</span>
                            </label>
                        </div>
                    </div>
                    <div class="sched-modal-foot">
                        <div>
                            <button type="button" class="btn-mini hidden" id="btnDeleteSchedEvent" style="color:var(--rose); border-color:rgba(244,63,94,0.35);">
                                🗑 ${tSch('Delete', '삭제')}
                            </button>
                        </div>
                        <div style="display:flex; gap:8px;">
                            <button type="button" class="etd-cal-nav-btn" id="btnCancelSchedEvent">${tSch('Cancel', '취소')}</button>
                            <button type="submit" class="btn btn-primary" style="height:32px; padding:0 16px; font-size:12.5px; font-weight:800;">
                                ${tSch('Save Schedule', '일정 저장')}
                            </button>
                        </div>
                    </div>
                </form>
            </div>
        `;
        document.body.appendChild(modal);

        const closeModal = () => {
            modal.classList.add('hidden');
            uiState.activeModalCallback = null;
        };

        modal.addEventListener('click', (e) => {
            if (e.target === modal) closeModal();
        });
        document.getElementById('btnCloseSchedEventModal')?.addEventListener('click', closeModal);
        document.getElementById('btnCancelSchedEvent')?.addEventListener('click', closeModal);

        document.getElementById('btnDeleteSchedEvent')?.addEventListener('click', () => {
            const id = document.getElementById('schedEvtId')?.value || '';
            if (!id) return;
            if (deleteScheduleEvent(id)) {
                showToast(tSch('🗑 Schedule task deleted', '🗑 일정 업무가 삭제되었습니다'));
                const cb = uiState.activeModalCallback;
                closeModal();
                if (document.getElementById('view-schedule')) renderScheduleModule();
                if (typeof cb === 'function') cb();
            }
        });

        document.getElementById('schedCustomEventForm')?.addEventListener('submit', (e) => {
            e.preventDefault();
            const id = document.getElementById('schedEvtId')?.value || '';
            const payload = {
                title: document.getElementById('schedEvtTitle')?.value || '',
                date: document.getElementById('schedEvtDate')?.value || '',
                time: document.getElementById('schedEvtTime')?.value || '',
                category: document.getElementById('schedEvtCategory')?.value || 'Task',
                assignee: document.getElementById('schedEvtAssignee')?.value || '',
                jobNo: document.getElementById('schedEvtJobNo')?.value || '',
                notes: document.getElementById('schedEvtNotes')?.value || '',
                completed: Boolean(document.getElementById('schedEvtCompleted')?.checked)
            };
            let ok = false;
            if (id) {
                ok = updateScheduleEvent(id, payload);
                if (ok) showToast(tSch('✓ Task updated on schedule', '✓ 일정이 수정되었습니다'));
            } else {
                const created = addScheduleEvent(payload);
                ok = Boolean(created);
                if (ok) showToast(tSch('✓ New work task added to calendar', '✓ 새 업무 일정이 캘린더에 추가되었습니다'));
            }
            if (ok) {
                const cb = uiState.activeModalCallback;
                closeModal();
                if (document.getElementById('view-schedule')) renderScheduleModule();
                if (typeof cb === 'function') cb();
            }
        });

        return modal;
    }

    function openEventModal({ eventId = '', date = '', onSaved = null } = {}) {
        const modal = ensureCustomEventModal();
        const existing = eventId ? loadScheduleEvents().find(e => e && e.id === eventId) : null;
        uiState.activeModalCallback = onSaved;

        const { jobs } = getAllJobsAndOrders();
        const jobSelect = document.getElementById('schedEvtJobNo');
        if (jobSelect) {
            const jobNos = Array.from(new Set(jobs.map(j => String(j?.job_no || '').trim()).filter(Boolean))).slice(0, 60);
            jobSelect.innerHTML = `<option value="">${tSch('None (General Task)', '없음 (일반 업무)')}</option>` +
                jobNos.map(jn => `<option value="${esc(jn)}">${esc(jn)}</option>`).join('');
        }

        const titleHdr = document.getElementById('schedEventModalTitle');
        const idEl = document.getElementById('schedEvtId');
        const titleEl = document.getElementById('schedEvtTitle');
        const dateEl = document.getElementById('schedEvtDate');
        const timeEl = document.getElementById('schedEvtTime');
        const catEl = document.getElementById('schedEvtCategory');
        const assEl = document.getElementById('schedEvtAssignee');
        const notesEl = document.getElementById('schedEvtNotes');
        const doneRow = document.getElementById('schedEvtDoneRow');
        const doneChk = document.getElementById('schedEvtCompleted');
        const delBtn = document.getElementById('btnDeleteSchedEvent');

        if (existing) {
            if (titleHdr) titleHdr.textContent = tSch('✏️ Edit Work Task / Event', '✏️ 업무 일정 수정 / 완료');
            if (idEl) idEl.value = existing.id;
            if (titleEl) titleEl.value = existing.title || '';
            if (dateEl) dateEl.value = existing.date || formatLocalYmd(new Date());
            if (timeEl) timeEl.value = existing.time || '';
            if (catEl) catEl.value = existing.category || 'Task';
            if (assEl) assEl.value = existing.assignee || '';
            if (jobSelect) jobSelect.value = existing.job_no || '';
            if (notesEl) notesEl.value = existing.notes || '';
            if (doneChk) doneChk.checked = Boolean(existing.completed);
            if (doneRow) doneRow.classList.remove('hidden');
            if (delBtn) delBtn.classList.remove('hidden');
        } else {
            if (titleHdr) titleHdr.textContent = tSch('📋 Add Work Task / Event', '📋 새 업무 일정 추가');
            if (idEl) idEl.value = '';
            if (titleEl) titleEl.value = '';
            if (dateEl) dateEl.value = parseFlexibleToYmd(date) || formatLocalYmd(new Date());
            if (timeEl) timeEl.value = '';
            if (catEl) catEl.value = 'Task';
            if (assEl) assEl.value = '';
            if (jobSelect) jobSelect.value = '';
            if (notesEl) notesEl.value = '';
            if (doneChk) doneChk.checked = false;
            if (doneRow) doneRow.classList.add('hidden');
            if (delBtn) delBtn.classList.add('hidden');
        }

        modal.classList.remove('hidden');
        setTimeout(() => titleEl && titleEl.focus(), 40);
    }

    // ============================================================
    // Shared Drag-and-Drop + Click Binder for Calendar & Weekly Strip
    // ============================================================
    function bindCalendarInteractions(rootEl, onUpdatedCallback = null) {
        if (!rootEl) return;
        let draggedType = '';
        let draggedKey = '';

        rootEl.querySelectorAll('.etd-job-pill').forEach(pill => {
            pill.addEventListener('dragstart', (e) => {
                draggedType = pill.dataset.dragType || 'job';
                draggedKey = draggedType === 'event'
                    ? (pill.dataset.eventId || '')
                    : (pill.dataset.jobId || pill.dataset.jobNo || '');
                pill.classList.add('is-dragging');
                try {
                    e.dataTransfer.effectAllowed = 'move';
                    e.dataTransfer.setData('text/plain', `${draggedType}:${draggedKey}`);
                } catch (_) {}
            });
            pill.addEventListener('dragend', () => {
                pill.classList.remove('is-dragging');
                uiState.lastDraggedAt = Date.now();
                rootEl.querySelectorAll('.is-drag-over').forEach(c => c.classList.remove('is-drag-over'));
            });
            pill.addEventListener('click', (e) => {
                e.stopPropagation();
                if (Date.now() - uiState.lastDraggedAt < 280) return;
                if (pill.dataset.dragType === 'event') {
                    openEventModal({ eventId: pill.dataset.eventId, onSaved: onUpdatedCallback });
                } else {
                    openWorkDirectionByJobNo(pill.dataset.jobNo);
                }
            });
        });

        rootEl.querySelectorAll('[data-cal-date]').forEach(cell => {
            cell.addEventListener('dragover', (e) => {
                e.preventDefault();
                try { e.dataTransfer.dropEffect = 'move'; } catch (_) {}
                if (!cell.classList.contains('is-drag-over')) {
                    cell.classList.add('is-drag-over');
                }
            });
            cell.addEventListener('dragleave', (e) => {
                if (!cell.contains(e.relatedTarget)) {
                    cell.classList.remove('is-drag-over');
                }
            });
            cell.addEventListener('drop', (e) => {
                e.preventDefault();
                cell.classList.remove('is-drag-over');
                const targetYmd = cell.dataset.calDate;
                let type = draggedType;
                let key = draggedKey;
                try {
                    const raw = e.dataTransfer.getData('text/plain');
                    if (raw && raw.includes(':')) {
                        const sep = raw.indexOf(':');
                        type = raw.slice(0, sep);
                        key = raw.slice(sep + 1);
                    }
                } catch (_) {}
                uiState.lastDraggedAt = Date.now();
                draggedType = '';
                draggedKey = '';
                if (!key || !targetYmd) return;

                let changed = false;
                if (type === 'event') {
                    changed = rescheduleScheduleEvent(key, targetYmd);
                } else {
                    changed = rescheduleJobEtd(key, targetYmd);
                }
                if (changed && typeof onUpdatedCallback === 'function') {
                    onUpdatedCallback();
                }
            });
        });

        rootEl.querySelectorAll('.btn-add-day-event').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                openEventModal({ date: btn.dataset.date || '', onSaved: onUpdatedCallback });
            });
        });
    }

    // ============================================================
    // Dashboard Reusable Widget: THIS WEEK'S SCHEDULE (Mon ~ Sun)
    // ============================================================
    function getThisWeekSummary(allJobs = null, allOrders = null) {
        const src = (allJobs && allOrders) ? { jobs: allJobs, orders: allOrders } : getAllJobsAndOrders();
        const weekDays = getThisWeekDays();
        const startYmd = weekDays[0].ymd;
        const endYmd = weekDays[6].ymd;
        const events = loadScheduleEvents();

        let wdCount = 0;
        let eventCount = 0;
        (src.jobs || []).forEach(j => {
            if (!j || !(j.job_no || j.id)) return;
            const ymd = resolveJobEtdYmd(j, src.orders);
            if (ymd >= startYmd && ymd <= endYmd) wdCount++;
        });
        (events || []).forEach(ev => {
            if (!ev || !ev.date) return;
            if (ev.date >= startYmd && ev.date <= endYmd && !ev.completed) eventCount++;
        });
        return { wdCount, eventCount, total: wdCount + eventCount, startYmd, endYmd };
    }

    function buildWeeklyScheduleWidgetHtml(allJobs, allOrders) {
        const weekDays = getThisWeekDays();
        const startYmd = weekDays[0].ymd;
        const endYmd = weekDays[6].ymd;
        const todayYmd = formatLocalYmd(new Date());
        const customEvents = loadScheduleEvents();

        const rangeLabel = `${weekDays[0].dayEn} ${weekDays[0].dayNum} ${weekDays[0].monthLabel} – ${weekDays[6].dayEn} ${weekDays[6].dayNum} ${weekDays[6].monthLabel}, ${weekDays[6].dateObj.getFullYear()}`;

        const jobsByDate = new Map();
        const evtsByDate = new Map();
        let weekJobTotal = 0;
        let weekEvtTotal = 0;

        (allJobs || []).forEach(j => {
            if (!j || !(j.job_no || j.id)) return;
            const etdYmd = resolveJobEtdYmd(j, allOrders);
            if (etdYmd < startYmd || etdYmd > endYmd) return;
            weekJobTotal++;
            if (!jobsByDate.has(etdYmd)) jobsByDate.set(etdYmd, []);
            jobsByDate.get(etdYmd).push({
                job: j,
                prodMeta: getEtdProductMeta(j),
                dispatched: isJobDispatched(j)
            });
        });

        (customEvents || []).forEach(ev => {
            if (!ev || !ev.date || ev.date < startYmd || ev.date > endYmd) return;
            weekEvtTotal++;
            if (!evtsByDate.has(ev.date)) evtsByDate.set(ev.date, []);
            evtsByDate.get(ev.date).push(ev);
        });

        const colsHtml = weekDays.map(day => {
            const dayJobs = (jobsByDate.get(day.ymd) || []).sort((a, b) => String(a.job.job_no || '').localeCompare(String(b.job.job_no || '')));
            const dayEvts = (evtsByDate.get(day.ymd) || []).sort((a, b) => String(a.time || '99:99').localeCompare(String(b.time || '99:99')));
            const totalDayCount = dayJobs.length + dayEvts.length;

            const itemsHtml = [
                ...dayJobs.map(item => buildJobPillHtml(item, day.ymd, todayYmd)),
                ...dayEvts.map(ev => buildCustomEventPillHtml(ev))
            ].join('');

            return `
                <div class="dash-week-col ${day.isToday ? 'is-today' : ''} ${day.isWeekend ? 'is-weekend' : ''}" data-cal-date="${day.ymd}">
                    <div class="dash-week-col-head">
                        <div class="dash-week-day-meta">
                            <span class="dash-week-day-tag">${tSch(day.dayEn, day.dayKo)}</span>
                            <span class="dash-week-date-num">${day.dayNum}</span>
                        </div>
                        <div class="etd-cell-head-right">
                            ${totalDayCount > 0 ? `<span class="etd-day-count">${totalDayCount}</span>` : ''}
                            <button type="button" class="etd-cell-add-btn btn-add-day-event" data-date="${day.ymd}" title="${tSch('Add task on this date', '이 날짜에 업무 추가')}">+</button>
                        </div>
                    </div>
                    <div class="dash-week-items">
                        ${itemsHtml || `<div class="dash-week-empty">${tSch('No schedule', '일정 없음')}</div>`}
                    </div>
                </div>
            `;
        }).join('');

        return `
            <section class="panel-card dash-week-panel" id="dashWeeklyScheduleSection">
                <div class="etd-cal-topbar" style="margin-bottom:12px;">
                    <div>
                        <h3 class="card-title" style="display:flex; align-items:center; gap:7px; margin:0;">
                            <i data-lucide="calendar-range" style="width:18px; height:18px; color:var(--primary-light);"></i>
                            <span>${tSch("This Week's Factory Schedule", '금주 공장 일정 (월~일)')}</span>
                            <span class="etd-day-count" style="font-size:11px; padding:2px 8px;">${rangeLabel}</span>
                        </h3>
                        <small style="color:var(--text-muted);">
                            ${tSch(`W/D ETD: ${weekJobTotal} · Work Tasks: ${weekEvtTotal} · Drag badges across days to reschedule`, `작업지시서 ETD ${weekJobTotal}건 · 일반 업무 ${weekEvtTotal}건 · 드래그로 날짜 이동 가능`)}
                        </small>
                    </div>
                    <div style="display:flex; align-items:center; gap:7px; flex-wrap:wrap;">
                        <button type="button" class="etd-cal-nav-btn" id="btnDashWeekAddEvent">
                            <span>+ ${tSch('Add Task', '일정 추가')}</span>
                        </button>
                        <button type="button" class="btn-mini" id="btnDashOpenFullSchedule">
                            ${tSch('Schedule & Chat board →', '공장일정 & 업무공유 →')}
                        </button>
                    </div>
                </div>

                <div class="dash-week-grid">
                    ${colsHtml}
                </div>
            </section>
        `;
    }

    function bindWeeklyScheduleWidgetEvents(container, onUpdatedCallback) {
        const sec = container ? container.querySelector('#dashWeeklyScheduleSection') : document.getElementById('dashWeeklyScheduleSection');
        if (!sec) return;

        bindCalendarInteractions(sec, onUpdatedCallback);

        const btnAdd = sec.querySelector('#btnDashWeekAddEvent');
        if (btnAdd) {
            btnAdd.addEventListener('click', () => {
                openEventModal({ date: formatLocalYmd(new Date()), onSaved: onUpdatedCallback });
            });
        }

        const btnFull = sec.querySelector('#btnDashOpenFullSchedule');
        if (btnFull) {
            btnFull.addEventListener('click', () => {
                if (window.ERPApp && typeof window.ERPApp.switchModule === 'function') {
                    window.ERPApp.switchModule('schedule');
                } else {
                    window.location.href = 'schedule.html';
                }
            });
        }
    }

    // ============================================================
    // Full Standalone Schedule Page Builders (#view-schedule)
    // ============================================================
    function buildFullCalendarSectionHtml(allJobs, allOrders, allEvents) {
        const year = uiState.calYear;
        const month = uiState.calMonth;
        const todayYmd = formatLocalYmd(new Date());
        const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
        const monthTitle = `${monthNames[month]} ${year}`;
        const monthPrefix = `${year}-${String(month + 1).padStart(2, '0')}-`;

        const enrichedJobs = (allJobs || [])
            .filter(j => j && (j.job_no || j.id))
            .map(j => ({
                job: j,
                etdYmd: resolveJobEtdYmd(j, allOrders),
                prodMeta: getEtdProductMeta(j),
                dispatched: isJobDispatched(j)
            }))
            .filter(item => uiState.calShowDispatched || !item.dispatched);

        const monthCounts = { ALL: 0, CUSTOM: 0 };
        ETD_PRODUCT_STYLES.forEach(ps => { monthCounts[ps.key] = 0; });

        enrichedJobs.forEach(item => {
            if (item.etdYmd.startsWith(monthPrefix)) {
                monthCounts.ALL += 1;
                monthCounts[item.prodMeta.key] = (monthCounts[item.prodMeta.key] || 0) + 1;
            }
        });
        (allEvents || []).forEach(ev => {
            if (ev && ev.date && ev.date.startsWith(monthPrefix)) {
                monthCounts.ALL += 1;
                monthCounts.CUSTOM += 1;
            }
        });

        const showJobs = uiState.calFilter !== 'CUSTOM';
        const showCustom = uiState.calFilter === 'ALL' || uiState.calFilter === 'CUSTOM';

        const visibleJobs = !showJobs
            ? []
            : (uiState.calFilter === 'ALL'
                ? enrichedJobs
                : enrichedJobs.filter(item => item.prodMeta.key === uiState.calFilter));

        const visibleEvents = showCustom ? (allEvents || []) : [];

        const jobsByDate = new Map();
        visibleJobs.forEach(item => {
            if (!jobsByDate.has(item.etdYmd)) jobsByDate.set(item.etdYmd, []);
            jobsByDate.get(item.etdYmd).push(item);
        });
        jobsByDate.forEach(arr => arr.sort((a, b) => String(a.job.job_no || '').localeCompare(String(b.job.job_no || ''))));

        const evtsByDate = new Map();
        visibleEvents.forEach(ev => {
            if (!ev || !ev.date) return;
            if (!evtsByDate.has(ev.date)) evtsByDate.set(ev.date, []);
            evtsByDate.get(ev.date).push(ev);
        });
        evtsByDate.forEach(arr => arr.sort((a, b) => String(a.time || '99:99').localeCompare(String(b.time || '99:99'))));

        const firstOfMonth = new Date(year, month, 1);
        const startDowMon = (firstOfMonth.getDay() + 6) % 7;
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        const totalCells = Math.ceil((startDowMon + daysInMonth) / 7) * 7;
        const gridStart = new Date(year, month, 1 - startDowMon);

        let cellsHtml = '';
        for (let i = 0; i < totalCells; i++) {
            const cellDate = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i);
            const cellYmd = formatLocalYmd(cellDate);
            const isOtherMonth = cellDate.getMonth() !== month;
            const isToday = cellYmd === todayYmd;
            const dow = cellDate.getDay();
            const isWeekend = dow === 0 || dow === 6;

            const dayJobs = jobsByDate.get(cellYmd) || [];
            const dayEvts = evtsByDate.get(cellYmd) || [];
            const totalDayItems = dayJobs.length + dayEvts.length;

            const pillsHtml = [
                ...dayJobs.map(item => buildJobPillHtml(item, cellYmd, todayYmd)),
                ...dayEvts.map(ev => buildCustomEventPillHtml(ev))
            ].join('');

            cellsHtml += `
                <div class="etd-cal-cell ${isOtherMonth ? 'is-other-month' : ''} ${isToday ? 'is-today' : ''} ${isWeekend ? 'is-weekend' : ''}"
                     data-cal-date="${cellYmd}">
                    <div class="etd-cell-head">
                        <span class="etd-day-num">${cellDate.getDate()}</span>
                        <div class="etd-cell-head-right">
                            ${totalDayItems > 0 ? `<span class="etd-day-count">${totalDayItems}</span>` : ''}
                            <button type="button" class="etd-cell-add-btn btn-add-day-event" data-date="${cellYmd}" title="${tSch('Add work task on ' + ymdToDmy(cellYmd), ymdToDmy(cellYmd) + '에 일반 업무 추가')}">+</button>
                        </div>
                    </div>
                    <div class="etd-cell-jobs">${pillsHtml}</div>
                </div>
            `;
        }

        const legendChipsHtml = [
            `<button type="button" class="etd-filter-chip ${uiState.calFilter === 'ALL' ? 'is-active' : ''}" data-etd-filter="ALL">
                <span>${tSch('All', '전체')}</span>
                <span class="etd-chip-cnt">${monthCounts.ALL}</span>
            </button>`,
            ...ETD_PRODUCT_STYLES.map(ps => `
                <button type="button" class="etd-filter-chip ${uiState.calFilter === ps.key ? 'is-active' : ''}" data-etd-filter="${ps.key}">
                    <span class="etd-chip-dot" style="background:${ps.dot};"></span>
                    <span>${ps.label}</span>
                    <span class="etd-chip-cnt">${monthCounts[ps.key] || 0}</span>
                </button>
            `),
            `<button type="button" class="etd-filter-chip ${uiState.calFilter === 'CUSTOM' ? 'is-active' : ''}" data-etd-filter="CUSTOM">
                <span class="etd-chip-dot" style="background:#0d9488;"></span>
                <span>📋 ${tSch('Other Tasks', '기타 업무')}</span>
                <span class="etd-chip-cnt">${monthCounts.CUSTOM || 0}</span>
            </button>`
        ].join('');

        return `
            <section class="panel-card etd-cal-panel" id="schedFullCalendarPanel">
                <div class="etd-cal-topbar">
                    <div>
                        <h3 class="card-title" style="display:flex; align-items:center; gap:7px; margin:0;">
                            <i data-lucide="calendar-clock" style="width:18px; height:18px; color:var(--primary-light);"></i>
                            <span>${tSch('Production ETD & Work Schedule Calendar', '공장 출고예정일(ETD) 및 전체 업무 캘린더')}</span>
                        </h3>
                        <small style="color:var(--text-muted);">${tSch('Drag W/D or Task pills to reschedule · Click + on any date to add non-W/D work tasks', '작업지시서·일반업무 모두 드래그로 날짜 이동 · 날짜 칸의 + 버튼으로 기타 업무 추가')}</small>
                    </div>
                    <div class="etd-cal-nav">
                        <label style="display:inline-flex; align-items:center; gap:5px; font-size:11.5px; font-weight:700; color:var(--text-secondary); cursor:pointer; margin-right:6px;">
                            <input type="checkbox" id="chkEtdShowDispatched" ${uiState.calShowDispatched ? 'checked' : ''} style="cursor:pointer;">
                            <span>${tSch('Show Dispatched', '출고완료 포함')}</span>
                        </label>
                        <button type="button" class="etd-cal-nav-btn" id="btnEtdPrevMonth" title="Previous Month">‹</button>
                        <span class="etd-cal-month-label">${monthTitle}</span>
                        <button type="button" class="etd-cal-nav-btn" id="btnEtdNextMonth" title="Next Month">›</button>
                        <button type="button" class="etd-cal-nav-btn" id="btnEtdToday">${tSch('Today', '오늘')}</button>
                        <button type="button" class="btn btn-primary" id="btnSchedAddTaskInline" style="height:30px; padding:0 11px; font-size:12px; font-weight:800; border-radius:7px;">
                            + ${tSch('Add Task', '업무 추가')}
                        </button>
                    </div>
                </div>

                <div class="etd-cal-legend">
                    ${legendChipsHtml}
                </div>

                <div class="etd-cal-weekdays">
                    <div class="etd-cal-weekday">Mon</div>
                    <div class="etd-cal-weekday">Tue</div>
                    <div class="etd-cal-weekday">Wed</div>
                    <div class="etd-cal-weekday">Thu</div>
                    <div class="etd-cal-weekday">Fri</div>
                    <div class="etd-cal-weekday is-wknd">Sat</div>
                    <div class="etd-cal-weekday is-wknd">Sun</div>
                </div>

                <div class="etd-cal-grid" id="dashEtdCalendarGrid">
                    ${cellsHtml}
                </div>

                <div class="etd-cal-hint">
                    <span><span class="etd-overdue-dot"></span>${tSch('Red dot = Overdue ETD · Dashed border = Custom Work Task', '빨간 점 = ETD 경과 · 점선 테두리 = 일반 업무 일정')}</span>
                    <span>${tSch('Synced live with Work Direction DUE DATE & Dashboard Weekly Schedule', '작업지시서 DUE DATE 및 대시보드 금주 일정과 실시간 연동')}</span>
                </div>
            </section>
        `;
    }

    function buildTeamFeedHtml(posts, activeEmp) {
        const curName = activeEmp?.name || activeEmp?.login_id || 'Staff';
        const curId = activeEmp?.login_id || '';
        const isAdmin = Boolean(activeEmp?.is_admin) || String(activeEmp?.level || activeEmp?.role || '').toUpperCase().includes('LEVEL A') || String(activeEmp?.role || '').toUpperCase() === 'ADMIN';

        const filtered = (posts || []).filter(p => {
            if (!p) return false;
            if (uiState.teamFilter === 'PINNED') return Boolean(p.pinned);
            if (uiState.teamFilter !== 'ALL') return String(p.category || 'General') === uiState.teamFilter;
            return true;
        });

        if (filtered.length === 0) {
            return `
                <div style="padding:32px 14px; text-align:center; color:var(--text-muted); font-size:12.5px;">
                    <div style="font-size:22px; margin-bottom:6px;">💬</div>
                    <div style="font-weight:700; color:var(--text-secondary); margin-bottom:3px;">${tSch('No team updates yet', '등록된 업무 공유 메시지가 없습니다')}</div>
                    <div>${tSch('Share production notes, ETD changes, or urgent handovers with the team below.', '아래 입력창에서 작업 전달사항, 출고 일정, 긴급 이슈를 직원들과 공유해보세요.')}</div>
                </div>
            `;
        }

        return filtered.map(p => {
            const catMeta = TEAM_CATEGORIES.find(c => c.key === p.category) || TEAM_CATEGORIES[0];
            const checkedArr = Array.isArray(p.checked_by) ? p.checked_by : [];
            const iChecked = checkedArr.includes(curName);
            const replies = Array.isArray(p.replies) ? p.replies : [];
            const canDelete = isAdmin || (p.author_id && curId && p.author_id === curId) || p.author_name === curName;
            const showReplyForm = uiState.openReplyPostId === p.id;
            const avatarBg = getAvatarColor(p.author_name);
            const initials = getAvatarInitials(p.author_name);

            const repliesHtml = (replies.length > 0 || showReplyForm) ? `
                <div class="team-replies-wrap">
                    ${replies.map(r => `
                        <div class="team-reply-item">
                            <div style="display:flex; justify-content:space-between; gap:6px; margin-bottom:2px;">
                                <strong style="color:var(--text); font-size:11px;">${esc(r.author_name)}</strong>
                                <span style="color:var(--text-muted); font-size:9.5px;">${esc(formatRelativeTime(r.created_at))}</span>
                            </div>
                            <div style="color:var(--text-secondary); white-space:pre-wrap;">${esc(r.text)}</div>
                        </div>
                    `).join('')}
                    ${showReplyForm ? `
                        <form class="team-reply-form" data-reply-post-id="${esc(p.id)}">
                            <input type="text" class="team-reply-input" placeholder="${tSch('Write a reply and press Enter...', '댓글 입력 후 Enter...')}" autocomplete="off">
                            <button type="submit" class="btn-mini" style="height:28px; padding:0 9px;">${tSch('Send', '전송')}</button>
                        </form>
                    ` : ''}
                </div>
            ` : '';

            return `
                <article class="team-post-card ${p.pinned ? 'is-pinned' : ''} ${p.category === 'Urgent' ? 'is-urgent' : ''}" data-post-id="${esc(p.id)}">
                    <div class="team-post-head">
                        <div class="team-post-author">
                            <span class="team-avatar" style="background:${avatarBg};">${esc(initials)}</span>
                            <div style="min-width:0;">
                                <div class="team-author-name">${esc(p.author_name)}</div>
                                <div class="team-author-time">${esc(p.author_level || '')} · ${esc(formatRelativeTime(p.created_at))}</div>
                            </div>
                        </div>
                        <div class="team-post-tags">
                            ${p.pinned ? `<span class="team-tag-pill tag-notice">📌 ${tSch('Pinned', '고정')}</span>` : ''}
                            <span class="team-tag-pill ${catMeta.tagCls}">${catMeta.icon} ${tSch(catMeta.label, catMeta.labelKo)}</span>
                            ${p.job_no ? `<button type="button" class="team-job-link btn-team-open-job" data-job-no="${esc(p.job_no)}" title="Open Work Direction">${esc(p.job_no)}</button>` : ''}
                        </div>
                    </div>
                    <div class="team-post-body">${esc(p.text)}</div>
                    <div class="team-post-actions">
                        <button type="button" class="team-act-btn btn-team-check ${iChecked ? 'is-checked' : ''}" data-post-id="${esc(p.id)}" title="${esc(checkedArr.length ? `Checked by: ${checkedArr.join(', ')}` : 'Acknowledge / Check')}">
                            👍 ${tSch('Check', '확인')}${checkedArr.length > 0 ? ` (${checkedArr.length})` : ''}
                        </button>
                        <button type="button" class="team-act-btn btn-team-toggle-reply" data-post-id="${esc(p.id)}">
                            💬 ${tSch('Reply', '댓글')}${replies.length > 0 ? ` (${replies.length})` : ''}
                        </button>
                        <button type="button" class="team-act-btn btn-team-pin ${p.pinned ? 'is-pinned-btn' : ''}" data-post-id="${esc(p.id)}">
                            📌 ${p.pinned ? tSch('Unpin', '고정해제') : tSch('Pin', '상단고정')}
                        </button>
                        ${canDelete ? `
                            <button type="button" class="team-act-btn btn-team-delete" data-post-id="${esc(p.id)}" style="margin-left:auto; color:var(--rose);">
                                🗑
                            </button>
                        ` : ''}
                    </div>
                    ${repliesHtml}
                </article>
            `;
        }).join('');
    }

    function buildTeamBoardSectionHtml(allJobs, activeEmp) {
        const posts = loadTeamBoardPosts();
        const pinnedCount = posts.filter(p => p.pinned).length;
        const urgentCount = posts.filter(p => p.category === 'Urgent').length;
        const recentJobNos = Array.from(new Set(
            (allJobs || []).map(j => String(j?.job_no || '').trim()).filter(Boolean)
        )).slice(0, 40);

        const filterTabs = [
            { key: 'ALL',        label: `${tSch('All', '전체')} (${posts.length})` },
            { key: 'PINNED',     label: `📌 ${tSch('Pinned', '고정')}${pinnedCount ? ` (${pinnedCount})` : ''}` },
            { key: 'Urgent',     label: `⚠️ ${tSch('Urgent', '긴급')}${urgentCount ? ` (${urgentCount})` : ''}` },
            { key: 'Production', label: `🏭 ${tSch('Production', '공장')}` },
            { key: 'Dispatch',   label: `📦 ${tSch('Dispatch', '출고')}` }
        ];

        return `
            <section class="panel-card team-board-panel">
                <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:10px;">
                    <div>
                        <h3 class="card-title" style="display:flex; align-items:center; gap:7px; margin:0;">
                            <i data-lucide="messages-square" style="width:18px; height:18px; color:var(--emerald);"></i>
                            <span>${tSch('Team Chat & Work Board', '직원 업무 공유 채팅 / 포스팅')}</span>
                        </h3>
                        <small style="color:var(--text-muted);">${tSch('Share updates, tag Job #s & coordinate across factory & office', '공장·오피스 직원 간 실시간 업무 공유 및 작업지시서 태그')}</small>
                    </div>
                    <button type="button" class="etd-cal-nav-btn" id="btnTeamBoardSync" title="Sync latest posts & schedule">
                        <i data-lucide="refresh-cw" style="width:13px; height:13px;"></i>
                        <span>${tSch('Sync', '동기화')}</span>
                    </button>
                </div>

                <div class="team-board-tabs">
                    ${filterTabs.map(tb => `
                        <button type="button" class="team-tab-btn ${uiState.teamFilter === tb.key ? 'is-active' : ''}" data-team-filter="${tb.key}">
                            ${tb.label}
                        </button>
                    `).join('')}
                </div>

                <div class="team-feed-list" id="dashTeamFeedList">
                    ${buildTeamFeedHtml(posts, activeEmp)}
                </div>

                <form class="team-composer" id="dashTeamComposerForm">
                    <div class="team-composer-meta">
                        <select id="teamComposerCategory" class="team-composer-select" title="Post Category">
                            ${TEAM_CATEGORIES.map(c => `
                                <option value="${c.key}" ${uiState.draftCategory === c.key ? 'selected' : ''}>${c.icon} ${tSch(c.label, c.labelKo)}</option>
                            `).join('')}
                        </select>
                        <select id="teamComposerJobNo" class="team-composer-select" title="Optional: Tag Work Direction">
                            <option value="">${tSch('Tag Job # (optional)', '작업지시서 태그 (선택)')}</option>
                            ${recentJobNos.map(jn => `
                                <option value="${esc(jn)}" ${uiState.draftJobNo === jn ? 'selected' : ''}>${esc(jn)}</option>
                            `).join('')}
                        </select>
                    </div>
                    <div class="team-composer-row">
                        <textarea id="teamComposerText" class="team-composer-textarea" placeholder="${tSch('Write a work update, handover note, or urgent message... (Enter to post, Shift+Enter for newline)', '업무 공유, 작업 전달사항, 긴급 공지를 입력하세요... (Enter 전송, Shift+Enter 줄바꿈)')}">${esc(uiState.draftText)}</textarea>
                        <button type="submit" class="btn btn-primary" style="height:40px; padding:0 14px; font-size:12.5px; font-weight:800; flex-shrink:0;">
                            ${tSch('Post', '등록')}
                        </button>
                    </div>
                </form>
            </section>
        `;
    }

    function bindTeamFeedActionEvents() {
        const feedEl = document.getElementById('dashTeamFeedList');
        if (!feedEl) return;

        feedEl.querySelectorAll('.btn-team-open-job').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                openWorkDirectionByJobNo(btn.dataset.jobNo);
            });
        });

        feedEl.querySelectorAll('.btn-team-check').forEach(btn => {
            btn.addEventListener('click', () => {
                if (toggleTeamPostCheck(btn.dataset.postId)) renderScheduleModule();
            });
        });

        feedEl.querySelectorAll('.btn-team-pin').forEach(btn => {
            btn.addEventListener('click', () => {
                if (toggleTeamPostPin(btn.dataset.postId)) renderScheduleModule();
            });
        });

        feedEl.querySelectorAll('.btn-team-delete').forEach(btn => {
            btn.addEventListener('click', () => {
                if (deleteTeamPost(btn.dataset.postId)) {
                    showToast(tSch('Post deleted', '게시글이 삭제되었습니다'));
                    renderScheduleModule();
                }
            });
        });

        feedEl.querySelectorAll('.btn-team-toggle-reply').forEach(btn => {
            btn.addEventListener('click', () => {
                const pid = btn.dataset.postId;
                uiState.openReplyPostId = (uiState.openReplyPostId === pid) ? null : pid;
                renderScheduleModule();
                if (uiState.openReplyPostId) {
                    const inp = document.querySelector(`.team-reply-form[data-reply-post-id="${pid}"] .team-reply-input`);
                    if (inp) inp.focus();
                }
            });
        });

        feedEl.querySelectorAll('.team-reply-form').forEach(form => {
            form.addEventListener('submit', (e) => {
                e.preventDefault();
                const pid = form.dataset.replyPostId;
                const inp = form.querySelector('.team-reply-input');
                const txt = inp ? inp.value.trim() : '';
                if (!txt) return;
                if (addTeamReply(pid, txt)) {
                    uiState.openReplyPostId = pid;
                    renderScheduleModule();
                }
            });
        });
    }

    function setActiveTab(tabName, syncUrl = true, subTabName = '') {
        const next = String(tabName || 'schedule').trim().toLowerCase() === 'hr' ? 'hr' : 'schedule';
        uiState.activeTab = next;
        if (next === 'hr' && subTabName && window.HRModule && typeof window.HRModule.setSubTab === 'function') {
            window.HRModule.setSubTab(subTabName, false);
        }
        if (syncUrl) {
            try {
                const u = new URL(window.location.href);
                u.searchParams.set('tab', next);
                if (next === 'hr') {
                    const st = subTabName || (window.HRModule && typeof window.HRModule.getSubTab === 'function' ? window.HRModule.getSubTab() : 'attendance');
                    u.searchParams.set('subtab', st);
                } else {
                    u.searchParams.delete('subtab');
                }
                window.history.replaceState({ tab: next, subtab: subTabName || '' }, '', `${u.pathname}${u.search}`);
            } catch (_) {}
        }
        renderScheduleModule();
    }

    function renderScheduleModule() {
        const container = document.getElementById('view-schedule');
        if (!container) return;
        if (document.documentElement.classList.contains('erp-shell-host')) return;

        const activeEmp = getActiveEmployee();

        if (uiState.activeTab === 'hr') {
            container.innerHTML = `<div id="hrModuleRoot"></div>`;
            if (window.HRModule && typeof window.HRModule.render === 'function') {
                window.HRModule.render(document.getElementById('hrModuleRoot'));
            }
            if (window.lucide) lucide.createIcons();
            return;
        }

        const { jobs, orders } = getAllJobsAndOrders();
        const events = loadScheduleEvents();
        const posts = loadTeamBoardPosts();
        const weekSummary = getThisWeekSummary(jobs, orders);
        const todayYmd = formatLocalYmd(new Date());
        const overdueCount = jobs.filter(j => j && !isJobDispatched(j) && resolveJobEtdYmd(j, orders) < todayYmd).length;
        const openTasksCount = events.filter(ev => ev && !ev.completed).length;

        container.innerHTML = `
            <header class="page-header" style="margin-bottom:14px;">
                <div>
                    <h2>${tSch('Schedule & Chat board', 'Schedule & Chat board (공장 일정 & 직원 업무공유)')}</h2>
                    <p class="subtitle">
                        ${tSch('Manage production ETD schedules, general work tasks & real-time staff updates', '제품별 출고예정일(ETD), 일반 업무 일정 관리 및 직원 간 실시간 업무 공유')}
                    </p>
                </div>
                <div class="header-actions" style="display:flex; gap:8px; flex-wrap:wrap;">
                    <button type="button" class="btn btn-primary" id="btnSchedHeaderAddTask">
                        <i data-lucide="calendar-plus"></i> ${tSch('Add Work Task / Event', '일반 업무 일정 추가')}
                    </button>
                    <button type="button" class="btn btn-secondary" id="btnSchedHeaderSync">
                        <i data-lucide="refresh-cw"></i> ${tSch('Sync Cloud', '클라우드 동기화')}
                    </button>
                </div>
            </header>

            <div class="sched-kpi-strip">
                <div class="sched-kpi-pill">
                    <span>📅 ${tSch('This Week W/D ETD', '금주 작업지시서 ETD')}</span>
                    <strong style="color:var(--primary-light);">${weekSummary.wdCount}</strong>
                </div>
                <div class="sched-kpi-pill">
                    <span>📋 ${tSch('Open Work Tasks', '진행 중 일반 업무')}</span>
                    <strong style="color:#14b8a6;">${openTasksCount}</strong>
                </div>
                <div class="sched-kpi-pill">
                    <span>🚨 ${tSch('Overdue ETD', 'ETD 경과(미출고)')}</span>
                    <strong style="color:${overdueCount > 0 ? 'var(--rose)' : 'var(--emerald)'};">${overdueCount}</strong>
                </div>
                <div class="sched-kpi-pill">
                    <span>💬 ${tSch('Team Posts', '업무공유 글')}</span>
                    <strong>${posts.length}</strong>
                </div>
            </div>

            <div class="sched-page-grid">
                ${buildFullCalendarSectionHtml(jobs, orders, events)}
                ${buildTeamBoardSectionHtml(jobs, activeEmp)}
            </div>
        `;

        bindSchedulePageEvents(container);
        if (window.lucide) lucide.createIcons();

        if (!uiState.cloudHydrated) {
            syncScheduleFromCloud(false);
        }
        if (!uiState.pollTimerId) {
            uiState.pollTimerId = setInterval(() => {
                if (!document.hidden && document.getElementById('view-schedule') && uiState.activeTab === 'schedule') {
                    syncScheduleFromCloud(false);
                }
            }, 25000);
        }
    }

    function bindSchedulePageEvents(container) {
        if (!container) return;

        document.getElementById('btnSchedHeaderAddTask')?.addEventListener('click', () => {
            openEventModal({ date: formatLocalYmd(new Date()) });
        });
        document.getElementById('btnSchedAddTaskInline')?.addEventListener('click', () => {
            openEventModal({ date: formatLocalYmd(new Date()) });
        });
        document.getElementById('btnSchedHeaderSync')?.addEventListener('click', () => {
            syncScheduleFromCloud(true);
        });

        document.getElementById('btnEtdPrevMonth')?.addEventListener('click', () => {
            uiState.calMonth -= 1;
            if (uiState.calMonth < 0) { uiState.calMonth = 11; uiState.calYear -= 1; }
            renderScheduleModule();
        });
        document.getElementById('btnEtdNextMonth')?.addEventListener('click', () => {
            uiState.calMonth += 1;
            if (uiState.calMonth > 11) { uiState.calMonth = 0; uiState.calYear += 1; }
            renderScheduleModule();
        });
        document.getElementById('btnEtdToday')?.addEventListener('click', () => {
            const now = new Date();
            uiState.calYear = now.getFullYear();
            uiState.calMonth = now.getMonth();
            renderScheduleModule();
        });
        const chkDisp = document.getElementById('chkEtdShowDispatched');
        if (chkDisp) {
            chkDisp.addEventListener('change', () => {
                uiState.calShowDispatched = Boolean(chkDisp.checked);
                renderScheduleModule();
            });
        }

        container.querySelectorAll('.etd-filter-chip').forEach(chip => {
            chip.addEventListener('click', () => {
                uiState.calFilter = chip.dataset.etdFilter || 'ALL';
                renderScheduleModule();
            });
        });

        const calPanel = document.getElementById('schedFullCalendarPanel');
        bindCalendarInteractions(calPanel);

        // Team Board events
        container.querySelectorAll('.team-tab-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                uiState.teamFilter = btn.dataset.teamFilter || 'ALL';
                renderScheduleModule();
            });
        });

        document.getElementById('btnTeamBoardSync')?.addEventListener('click', () => syncScheduleFromCloud(true));

        const composerForm = document.getElementById('dashTeamComposerForm');
        const composerText = document.getElementById('teamComposerText');
        const composerCat = document.getElementById('teamComposerCategory');
        const composerJob = document.getElementById('teamComposerJobNo');

        if (composerCat) composerCat.addEventListener('change', () => { uiState.draftCategory = composerCat.value; });
        if (composerJob) composerJob.addEventListener('change', () => { uiState.draftJobNo = composerJob.value; });
        if (composerText) {
            composerText.addEventListener('input', () => { uiState.draftText = composerText.value; });
            composerText.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
                    e.preventDefault();
                    if (composerForm) composerForm.requestSubmit();
                }
            });
        }
        if (composerForm) {
            composerForm.addEventListener('submit', (e) => {
                e.preventDefault();
                const txt = composerText ? composerText.value.trim() : '';
                if (!txt) return;
                const cat = composerCat ? composerCat.value : 'General';
                const jno = composerJob ? composerJob.value : '';
                if (addTeamPost({ category: cat, jobNo: jno, text: txt })) {
                    showToast(tSch('✓ Posted to Team Work Board', '✓ 팀 업무 공유 보드에 등록되었습니다'));
                    renderScheduleModule();
                }
            });
        }

        bindTeamFeedActionEvents();
    }

    window.addEventListener('erp-data-changed', () => {
        if (document.getElementById('view-schedule')) renderScheduleModule();
    });
    window.addEventListener('erp-language-changed', () => {
        if (document.getElementById('view-schedule')) renderScheduleModule();
    });
    window.addEventListener('storage', (e) => {
        if (e.key === TEAM_BOARD_STORAGE_KEY || e.key === EVENTS_STORAGE_KEY || e.key === 'gsworld_erp_jobs_v1') {
            if (document.getElementById('view-schedule')) renderScheduleModule();
        }
    });

    window.ScheduleModule = {
        init: renderScheduleModule,
        render: renderScheduleModule,
        setActiveTab,
        getActiveTab: () => uiState.activeTab,
        // ETD & Calendar helpers
        resolveJobEtdYmd,
        getEtdProductMeta,
        rescheduleJobEtd,
        getThisWeekDays,
        getThisWeekSummary,
        // Custom work task / event CRUD
        loadScheduleEvents,
        addScheduleEvent,
        updateScheduleEvent,
        rescheduleScheduleEvent,
        toggleScheduleEventDone,
        deleteScheduleEvent,
        openEventModal,
        // Team chat board CRUD
        loadTeamBoardPosts,
        addTeamPost,
        addTeamReply,
        toggleTeamPostCheck,
        toggleTeamPostPin,
        deleteTeamPost,
        // Dashboard weekly schedule widget
        buildWeeklyScheduleWidgetHtml,
        bindWeeklyScheduleWidgetEvents,
        // Navigation & Sync
        openWorkDirectionByJobNo,
        syncScheduleFromCloud
    };
})();
