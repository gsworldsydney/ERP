// ============================================================
// GSWORLD TOTAL ERP SYSTEM - HR Module (Staff Directory & Self Attendance)
// File: js/hr.js (Renders inside #view-schedule when active tab === 'hr')
// Features:
//   1. Self Clock-In / Clock-Out Attendance (출/퇴근 자가 기록 & 근무시간 자동계산)
//   2. Attendance Log, Monthly Summary & CSV Export (Cloud-synced via erp_settings)
//   3. Staff Directory & ERP Access Management (Moved from Contacts -> HR;
//      backed by the same `contacts` table where category === 'Employee'
//      so Login & RBAC Levels A~F stay 100% synchronized!)
// ============================================================

(function () {
    'use strict';

    const CONTACTS_STORAGE_KEY = 'gsworld_erp_contacts_v2';
    const ATTENDANCE_STORAGE_KEY = 'gsworld_erp_hr_attendance_v1';
    const ATTENDANCE_DELETED_KEY = 'gsworld_erp_hr_attendance_deleted_v1';
    const ATTENDANCE_CLOUD_KEY = 'erp_hr_attendance_v1';
    const GEOFENCE_STORAGE_KEY = 'gsworld_erp_hr_geofence_v1';
    const GEOFENCE_CLOUD_KEY = 'erp_hr_geofence_v1';
    const DEFAULT_GEOFENCE_RADIUS_M = 1000; // 1 km factory radius

    // Work-hour policy:
    // - Lunch time: 60 min (typically 12:00 ~ 13:00, unpaid / excluded from paid hours)
    // - Break time: 24 min (excluded from paid hours)
    // - Standard workday: 7.6 hours = 7h 36m (456 min) -> e.g. 08:00~17:00 (9h) - 60m Lunch - 24m Break = 7h 36m
    const STANDARD_WORK_DAY_MINUTES = 456; // 7.6 hours = 7h 36m
    const STANDARD_LUNCH_START_MIN = 12 * 60; // 12:00
    const STANDARD_LUNCH_END_MIN = 13 * 60;   // 13:00
    const DEFAULT_LUNCH_MINUTES = 60;
    const DEFAULT_BREAK_MINUTES = 24;

    const HR_CARD_TYPES = (typeof ERP_CARD_TYPES !== 'undefined' && Array.isArray(ERP_CARD_TYPES.Employee))
        ? ERP_CARD_TYPES.Employee
        : [
            'Factory Worker (Production)',
            'Sales / Office Staff',
            'Accounting Staff',
            'System Admin / Management'
        ];

    const VALID_LEVELS = ['Level A', 'Level B', 'Level C', 'Level D', 'Level E', 'Level F'];

    const nowInit = new Date();
    function formatYmdStatic(d) {
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    }

    function getPeriodPresetRange(presetKey, refDate = new Date()) {
        const base = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate());
        if (presetKey === 'today') {
            const ymd = formatYmdStatic(base);
            return { from: ymd, to: ymd };
        }
        if (presetKey === 'this-week') {
            const dowMon = (base.getDay() + 6) % 7;
            const mon = new Date(base.getFullYear(), base.getMonth(), base.getDate() - dowMon);
            const sun = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + 6);
            return { from: formatYmdStatic(mon), to: formatYmdStatic(sun) };
        }
        if (presetKey === 'last-week') {
            const dowMon = (base.getDay() + 6) % 7;
            const mon = new Date(base.getFullYear(), base.getMonth(), base.getDate() - dowMon - 7);
            const sun = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + 6);
            return { from: formatYmdStatic(mon), to: formatYmdStatic(sun) };
        }
        if (presetKey === 'fortnight') {
            const dowMon = (base.getDay() + 6) % 7;
            const monLast = new Date(base.getFullYear(), base.getMonth(), base.getDate() - dowMon - 7);
            const sunThis = new Date(monLast.getFullYear(), monLast.getMonth(), monLast.getDate() + 13);
            return { from: formatYmdStatic(monLast), to: formatYmdStatic(sunThis) };
        }
        if (presetKey === 'last-month') {
            const first = new Date(base.getFullYear(), base.getMonth() - 1, 1);
            const last = new Date(base.getFullYear(), base.getMonth(), 0);
            return { from: formatYmdStatic(first), to: formatYmdStatic(last) };
        }
        if (presetKey === 'all') {
            return { from: '', to: '' };
        }
        // Default: 'this-month'
        const first = new Date(base.getFullYear(), base.getMonth(), 1);
        const last = new Date(base.getFullYear(), base.getMonth() + 1, 0);
        return { from: formatYmdStatic(first), to: formatYmdStatic(last) };
    }

    function resolveInitialHrSubTab() {
        try {
            const q = new URLSearchParams(window.location.search || '');
            const st = String(q.get('subtab') || '').trim().toLowerCase();
            if (st === 'staff' || st === 'employees' || st === 'employee-details') return 'staff';
        } catch (_) {}
        return 'attendance';
    }

    const initMonthRange = getPeriodPresetRange('this-month', nowInit);
    const uiState = {
        subTab: resolveInitialHrSubTab(), // 'attendance' (Timesheet) | 'staff' (Employee Details)
        attPeriodPreset: 'this-month', // 'today' | 'this-week' | 'last-week' | 'fortnight' | 'this-month' | 'last-month' | 'all' | 'custom'
        attFromDate: initMonthRange.from,
        attToDate: initMonthRange.to,
        attEmpFilter: 'ALL',
        attStatusFilter: 'ALL',
        attSearch: '',
        staffSearch: '',
        staffDeptFilter: 'ALL',
        staffLevelFilter: 'ALL',
        staffStatusFilter: 'ALL',
        quickLunchMin: DEFAULT_LUNCH_MINUTES,
        quickLunchCustom: false,
        quickBreakMin: DEFAULT_BREAK_MINUTES,
        quickNote: '',
        clockTimerId: null,
        cloudHydrated: false,
        cloudSyncing: false,
        modalLogs: [],
        geoState: {
            status: 'idle', // 'idle' | 'checking' | 'ok' | 'outside' | 'denied' | 'unavailable' | 'unconfigured'
            distanceM: null,
            accuracyM: null,
            lat: null,
            lng: null,
            checkedAt: 0,
            errorMsg: ''
        }
    };

    function getActivePeriodLabel() {
        if (uiState.attFromDate && uiState.attToDate) {
            return uiState.attFromDate === uiState.attToDate
                ? uiState.attFromDate
                : `${uiState.attFromDate} ~ ${uiState.attToDate}`;
        }
        if (uiState.attFromDate) return `${uiState.attFromDate} ~`;
        if (uiState.attToDate) return `~ ${uiState.attToDate}`;
        return tHr('All Dates', '전체 기간');
    }

    function tHr(en, ko) {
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
            card_id: 'EM3000000',
            name: 'Jun Park (System Admin)',
            role: 'Level A',
            level: 'Level A',
            role_label: 'System Admin / Management',
            is_admin: true
        };
    }

    function getEmployeeLevelRank(emp = getActiveEmployee()) {
        if (!emp) return 99;
        if (emp.is_admin) return 1;
        const lv = String(emp.level || emp.role || '').trim().toLowerCase();
        if (lv === 'level a' || lv === 'admin') return 1;
        if (lv === 'level b') return 2;
        if (lv === 'level c') return 3;
        if (lv === 'level d') return 4;
        if (lv === 'level e') return 5;
        if (lv === 'level f') return 6;
        return 99;
    }

    function isHrAdmin(emp = getActiveEmployee()) {
        return getEmployeeLevelRank(emp) <= 1;
    }

    // Level C and above (Level A, Level B, Level C) can edit Timesheet hours & manage factory geofence
    function isHrTimesheetEditor(emp = getActiveEmployee()) {
        return getEmployeeLevelRank(emp) <= 3;
    }

    function isHrManagerView(emp = getActiveEmployee()) {
        return isHrTimesheetEditor(emp);
    }

    // ============================================================
    // 0. Factory GPS Geofence (Default 1,000m / 1km Radius)
    // ============================================================
    function loadGeofenceConfig() {
        const defaults = {
            enabled: true,
            name: 'GSWORLD Factory',
            address: '',
            lat: null,
            lng: null,
            radius_m: DEFAULT_GEOFENCE_RADIUS_M,
            updated_at: ''
        };
        try {
            const raw = localStorage.getItem(GEOFENCE_STORAGE_KEY);
            if (!raw) return defaults;
            const parsed = JSON.parse(raw);
            if (!parsed || typeof parsed !== 'object') return defaults;
            const lat = (parsed.lat !== null && parsed.lat !== '' && !isNaN(Number(parsed.lat))) ? Number(parsed.lat) : null;
            const lng = (parsed.lng !== null && parsed.lng !== '' && !isNaN(Number(parsed.lng))) ? Number(parsed.lng) : null;
            const rad = Math.max(50, Math.min(50000, parseInt(parsed.radius_m, 10) || DEFAULT_GEOFENCE_RADIUS_M));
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

    function saveGeofenceConfig(cfg, pushCloud = true) {
        const clean = {
            enabled: cfg.enabled !== false,
            name: String(cfg.name || 'GSWORLD Factory').trim() || 'GSWORLD Factory',
            address: String(cfg.address || '').trim(),
            lat: (cfg.lat !== null && cfg.lat !== '' && !isNaN(Number(cfg.lat))) ? Number(Number(cfg.lat).toFixed(6)) : null,
            lng: (cfg.lng !== null && cfg.lng !== '' && !isNaN(Number(cfg.lng))) ? Number(Number(cfg.lng).toFixed(6)) : null,
            radius_m: Math.max(50, Math.min(50000, parseInt(cfg.radius_m, 10) || DEFAULT_GEOFENCE_RADIUS_M)),
            updated_at: new Date().toISOString()
        };
        try {
            localStorage.setItem(GEOFENCE_STORAGE_KEY, JSON.stringify(clean));
        } catch (_) {}
        if (pushCloud) {
            pushGeofenceToCloud(clean);
        }
        return clean;
    }

    async function pushGeofenceToCloud(cfg) {
        const client = getSupabaseClient();
        if (!client) return false;
        try {
            const { error } = await client
                .from('erp_settings')
                .upsert({
                    setting_key: GEOFENCE_CLOUD_KEY,
                    setting_value: cfg,
                    updated_at: new Date().toISOString()
                }, { onConflict: 'setting_key' });
            if (error) {
                console.warn('[HRModule] Geofence cloud upsert warning:', error.message);
                return false;
            }
            return true;
        } catch (err) {
            console.warn('[HRModule] Geofence cloud push error:', err.message || err);
            return false;
        }
    }

    function calcDistanceMeters(lat1, lng1, lat2, lng2) {
        const R = 6371000;
        const toRad = (deg) => (deg * Math.PI) / 180;
        const dLat = toRad(lat2 - lat1);
        const dLng = toRad(lng2 - lng1);
        const a = Math.sin(dLat / 2) * Math.sin(dLat / 2)
            + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2))
            * Math.sin(dLng / 2) * Math.sin(dLng / 2);
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        return Math.round(R * c);
    }

    function formatDistanceLabel(meters) {
        if (meters === null || meters === undefined || isNaN(meters)) return '-';
        const m = Math.round(Number(meters));
        if (m < 1000) return `${m}m`;
        return `${(m / 1000).toFixed(2)}km`;
    }

    function parseCoordinatesInput(rawText) {
        const s = String(rawText || '').trim();
        if (!s) return null;
        // Match Google Maps URLs like @-33.8330,151.0450 or q=-33.8330,151.0450 or plain "-33.8330, 151.0450"
        const m = s.match(/(-?\d{1,2}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)/);
        if (!m) return null;
        const lat = parseFloat(m[1]);
        const lng = parseFloat(m[2]);
        if (isNaN(lat) || isNaN(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
        return { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) };
    }

    function isGeofenceEnforcedAndConfigured(cfg = loadGeofenceConfig()) {
        return Boolean(cfg && cfg.enabled && cfg.lat !== null && cfg.lng !== null);
    }

    function checkGeofenceLocation({ silent = false, forceFresh = false } = {}) {
        const cfg = loadGeofenceConfig();
        if (!cfg.enabled) {
            uiState.geoState = { status: 'disabled', distanceM: null, accuracyM: null, lat: null, lng: null, checkedAt: Date.now(), errorMsg: '' };
            return Promise.resolve({ allowed: true, state: uiState.geoState });
        }
        if (cfg.lat === null || cfg.lng === null) {
            uiState.geoState = { status: 'unconfigured', distanceM: null, accuracyM: null, lat: null, lng: null, checkedAt: Date.now(), errorMsg: '' };
            return Promise.resolve({ allowed: false, state: uiState.geoState, reason: 'unconfigured' });
        }
        if (!navigator.geolocation) {
            uiState.geoState = {
                status: 'unavailable',
                distanceM: null,
                accuracyM: null,
                lat: null,
                lng: null,
                checkedAt: Date.now(),
                errorMsg: tHr('Browser does not support GPS geolocation.', '이 브라우저에서는 위치(GPS) 기능을 지원하지 않습니다.')
            };
            if (!silent) renderHrModule();
            return Promise.resolve({ allowed: false, state: uiState.geoState, reason: 'unavailable' });
        }

        // Reuse recent check within 45s unless forceFresh
        if (!forceFresh && uiState.geoState.checkedAt && (Date.now() - uiState.geoState.checkedAt) < 45000 &&
            (uiState.geoState.status === 'ok' || uiState.geoState.status === 'outside')) {
            return Promise.resolve({ allowed: uiState.geoState.status === 'ok', state: uiState.geoState });
        }

        uiState.geoState = { ...uiState.geoState, status: 'checking', errorMsg: '' };
        if (!silent) renderHrModule();

        return new Promise((resolve) => {
            navigator.geolocation.getCurrentPosition(
                (pos) => {
                    const lat = pos.coords.latitude;
                    const lng = pos.coords.longitude;
                    const acc = Math.round(pos.coords.accuracy || 0);
                    const distM = calcDistanceMeters(lat, lng, cfg.lat, cfg.lng);
                    const within = distM <= cfg.radius_m;
                    uiState.geoState = {
                        status: within ? 'ok' : 'outside',
                        distanceM: distM,
                        accuracyM: acc,
                        lat,
                        lng,
                        checkedAt: Date.now(),
                        errorMsg: ''
                    };
                    if (!silent && document.getElementById('hrModuleRoot')) renderHrModule();
                    resolve({ allowed: within, state: uiState.geoState });
                },
                (err) => {
                    let msg = err && err.message ? err.message : '';
                    let st = 'unavailable';
                    if (err && err.code === 1) {
                        st = 'denied';
                        msg = !window.isSecureContext
                            ? tHr('GPS requires HTTPS or localhost.', 'GPS 위치 확인은 HTTPS 또는 localhost 환경에서 작동합니다.')
                            : tHr('Location permission denied. Please allow location access in your browser.', '브라우저 위치 권한이 거부되었습니다. 주소창에서 위치 허용으로 변경해 주세요.');
                    } else if (err && err.code === 3) {
                        msg = tHr('GPS request timed out. Please retry.', '위치 확인 시간이 초과되었습니다. 다시 시도해 주세요.');
                    } else if (!msg) {
                        msg = tHr('Unable to retrieve GPS location.', '현재 위치를 확인할 수 없습니다.');
                    }
                    uiState.geoState = {
                        status: st,
                        distanceM: null,
                        accuracyM: null,
                        lat: null,
                        lng: null,
                        checkedAt: Date.now(),
                        errorMsg: msg
                    };
                    if (!silent && document.getElementById('hrModuleRoot')) renderHrModule();
                    resolve({ allowed: false, state: uiState.geoState, reason: st });
                },
                { enableHighAccuracy: true, timeout: 10000, maximumAge: forceFresh ? 0 : 20000 }
            );
        });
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

    function formatLocalYmd(d = new Date()) {
        const dt = d instanceof Date ? d : new Date(d);
        return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
    }

    function formatLocalHm(d = new Date()) {
        const dt = d instanceof Date ? d : new Date(d);
        return `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
    }

    function formatLocalHms(d = new Date()) {
        const dt = d instanceof Date ? d : new Date(d);
        return `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}:${String(dt.getSeconds()).padStart(2, '0')}`;
    }

    function formatAuDateTime(date = new Date()) {
        return date.toLocaleString('en-AU', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: 'numeric',
            minute: '2-digit',
            second: '2-digit',
            hour12: true
        }).toUpperCase();
    }

    function parseHmToMinutes(hm) {
        const m = String(hm || '').trim().match(/^(\d{1,2}):(\d{2})$/);
        if (!m) return null;
        const h = parseInt(m[1], 10);
        const min = parseInt(m[2], 10);
        if (h < 0 || h > 23 || min < 0 || min > 59) return null;
        return h * 60 + min;
    }

    function calcStandardLunchOverlapMinutes(clockIn, clockOut) {
        const inM = parseHmToMinutes(clockIn);
        const outM = parseHmToMinutes(clockOut);
        if (inM === null || outM === null) return DEFAULT_LUNCH_MINUTES;
        if (outM <= inM) return DEFAULT_LUNCH_MINUTES;
        const overlap = Math.min(outM, STANDARD_LUNCH_END_MIN) - Math.max(inM, STANDARD_LUNCH_START_MIN);
        return Math.max(0, overlap);
    }

    function getRecordLunchMinutes(rec) {
        if (!rec) return DEFAULT_LUNCH_MINUTES;
        if (rec.lunch_minutes !== undefined && rec.lunch_minutes !== null && rec.lunch_minutes !== '') {
            return Math.max(0, parseInt(rec.lunch_minutes, 10) || 0);
        }
        return 0; // backward compatibility for legacy records without lunch_minutes
    }

    function getRecordBreakMinutes(rec) {
        if (!rec) return DEFAULT_BREAK_MINUTES;
        if (rec.break_minutes !== undefined && rec.break_minutes !== null && rec.break_minutes !== '') {
            return Math.max(0, parseInt(rec.break_minutes, 10) || 0);
        }
        return DEFAULT_BREAK_MINUTES;
    }

    function calcWorkedMinutes(clockIn, clockOut, lunchMin = DEFAULT_LUNCH_MINUTES, breakMin = DEFAULT_BREAK_MINUTES) {
        const inM = parseHmToMinutes(clockIn);
        const outM = parseHmToMinutes(clockOut);
        if (inM === null || outM === null) return null;
        let diff = outM - inM;
        if (diff < 0) diff += 24 * 60; // overnight shift safety
        const lunch = Math.max(0, parseInt(lunchMin, 10) || 0);
        const brk = Math.max(0, parseInt(breakMin, 10) || 0);
        return Math.max(0, diff - lunch - brk);
    }

    function calcRecordWorkedMinutes(rec) {
        if (!rec || !rec.clock_in || !rec.clock_out) return null;
        return calcWorkedMinutes(rec.clock_in, rec.clock_out, getRecordLunchMinutes(rec), getRecordBreakMinutes(rec));
    }

    function formatSignedVarianceHours(netMin) {
        if (netMin === null || netMin === undefined || isNaN(netMin)) return { text: '-', cls: 'badge-others' };
        const diff = Math.round(Number(netMin)) - STANDARD_WORK_DAY_MINUTES;
        if (diff === 0) return { text: '✓ 7.60h', cls: 'badge-success' };
        const sign = diff > 0 ? '+' : '-';
        const absMin = Math.abs(diff);
        const dec = (absMin / 60).toFixed(2);
        return {
            text: `${sign}${dec}h${diff > 0 ? ' OT' : ''}`,
            cls: diff > 0 ? 'badge-warning' : 'badge-others'
        };
    }

    function formatDurationMinutes(totalMin) {
        if (totalMin === null || totalMin === undefined || isNaN(totalMin)) return '-';
        const m = Math.max(0, Math.round(Number(totalMin)));
        const h = Math.floor(m / 60);
        const rem = m % 60;
        if (h === 0) return `${rem}m`;
        return `${h}h ${String(rem).padStart(2, '0')}m`;
    }

    function formatDecimalHours(totalMin) {
        if (totalMin === null || totalMin === undefined || isNaN(totalMin)) return '0.00';
        return (Math.max(0, Number(totalMin)) / 60).toFixed(2);
    }

    // ============================================================
    // 1. Employee Master Data (Shared with `contacts` table / localStorage)
    // ============================================================
    function loadAllContactsRaw() {
        try {
            const raw = localStorage.getItem(CONTACTS_STORAGE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed)) return parsed;
            }
        } catch (_) {}
        if (window.ERPState && typeof window.ERPState.getContacts === 'function') {
            return window.ERPState.getContacts('ALL') || [];
        }
        return [];
    }

    function saveAllContactsRaw(list) {
        const safe = Array.isArray(list) ? list : [];
        localStorage.setItem(CONTACTS_STORAGE_KEY, JSON.stringify(safe));
        if (window.ERPState) {
            if (Array.isArray(window.ERPState.contacts)) window.ERPState.contacts = safe;
            if (window.ERPState.state && Array.isArray(window.ERPState.state.contacts)) {
                window.ERPState.state.contacts = safe;
            }
        }
        window.dispatchEvent(new CustomEvent('erp-data-changed', { detail: { source: 'hr-employees' } }));
        try {
            if (window.parent && window.parent !== window) {
                window.parent.postMessage({ type: 'ERP_CHILD_SYNC', event: 'data' }, '*');
            }
        } catch (_) {}
    }

    function getEmployees() {
        return loadAllContactsRaw().filter(c => {
            if (!c) return false;
            const cat = String(c.category || '').trim().toLowerCase();
            if (cat === 'customer' || cat === 'supplier' || cat === 'others') return false;
            return cat === 'employee' || (!cat && String(c.card_id || '').toUpperCase().startsWith('EM'));
        });
    }

    function resolveEmployeeLevel(item) {
        if (!item) return 'Level C';
        const candidates = [item.role, item.discount_note, item.employee_level, item.level];
        for (const c of candidates) {
            const clean = String(c || '').trim();
            if (VALID_LEVELS.includes(clean)) return clean;
        }
        const ct = String(item.card_type || '').toLowerCase();
        if (Boolean(item.is_admin) || ct.includes('admin') || ct.includes('management')) return 'Level A';
        if (ct.includes('accounting')) return 'Level B';
        if (ct.includes('sales') || ct.includes('office')) return 'Level C';
        if (ct.includes('factory')) return 'Level F';
        return 'Level C';
    }

    function getLevelStyle(level) {
        if (typeof ERP_EMPLOYEE_LEVELS !== 'undefined' && ERP_EMPLOYEE_LEVELS[level]) {
            return {
                bg: ERP_EMPLOYEE_LEVELS[level].bg || '#eff6ff',
                fg: ERP_EMPLOYEE_LEVELS[level].fg || '#1d4ed8'
            };
        }
        return { bg: '#eff6ff', fg: '#1d4ed8' };
    }

    function normalizeStartDate(raw) {
        const text = String(raw || '').trim();
        if (!text) return '';
        const isoMatch = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
        if (isoMatch) {
            const y = parseInt(isoMatch[1], 10);
            const m = parseInt(isoMatch[2], 10);
            const d = parseInt(isoMatch[3], 10);
            if (y >= 1950 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
                return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
            }
        }
        const auMatch = text.match(/^(\d{1,2})[\/.](\d{1,2})[\/.](\d{4})$/);
        if (auMatch) {
            const d = parseInt(auMatch[1], 10);
            const m = parseInt(auMatch[2], 10);
            const y = parseInt(auMatch[3], 10);
            if (y >= 1950 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
                return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
            }
        }
        return '';
    }

    function getEmployeeStartDate(item) {
        if (!item || typeof item !== 'object') return '';
        const direct = normalizeStartDate(item.start_date);
        if (direct) return direct;
        if (item.discounts && typeof item.discounts === 'object') {
            const stored = normalizeStartDate(item.discounts._emp_start_date);
            if (stored) return stored;
        }
        return '';
    }

    function formatEmploymentTenure(startDateStr) {
        const clean = normalizeStartDate(startDateStr);
        if (!clean) return '-';
        const [sy, sm, sd] = clean.split('-').map(Number);
        const ref = new Date();
        let years = ref.getFullYear() - sy;
        let months = ref.getMonth() - (sm - 1);
        if (ref.getDate() < sd) months -= 1;
        if (months < 0) {
            years -= 1;
            months += 12;
        }
        if (years < 0) return tHr('Starts soon', '입사 예정');
        if (years === 0 && months === 0) return tHr('Under 1 mo', '1개월 미만');
        const enParts = [];
        if (years > 0) enParts.push(`${years} ${years === 1 ? 'yr' : 'yrs'}`);
        if (months > 0) enParts.push(`${months} ${months === 1 ? 'mo' : 'mos'}`);
        const koParts = [];
        if (years > 0) koParts.push(`${years}년`);
        if (months > 0) koParts.push(`${months}개월`);
        return tHr(enParts.join(' '), koParts.join(' '));
    }

    function generateNextEmployeeCardId() {
        const all = loadAllContactsRaw();
        const existingNums = all
            .filter(c => String(c?.card_id || '').toUpperCase().startsWith('EM'))
            .map(c => parseInt(String(c.card_id).replace(/\D/g, ''), 10))
            .filter(n => !isNaN(n));
        const nextNum = existingNums.length > 0 ? Math.max(...existingNums) + 1 : 3000010;
        return `EM${nextNum}`;
    }

    function getEmployeeMatchKey(emp) {
        if (!emp) return '';
        return String(emp.card_id || emp.login_id || emp.name || '').trim().toLowerCase();
    }

    function isSameEmployeeRecord(attRec, emp) {
        if (!attRec || !emp) return false;
        const rCard = String(attRec.employee_card_id || '').trim().toLowerCase();
        const rLogin = String(attRec.employee_login_id || '').trim().toLowerCase();
        const rName = String(attRec.employee_name || '').trim().toLowerCase();
        const eCard = String(emp.card_id || '').trim().toLowerCase();
        const eLogin = String(emp.login_id || '').trim().toLowerCase();
        const eName = String(emp.name || '').trim().toLowerCase();
        if (rCard && eCard && rCard === eCard) return true;
        if (rLogin && eLogin && rLogin === eLogin) return true;
        if (rName && eName && rName === eName) return true;
        return false;
    }

    async function syncEmployeesFromSupabase() {
        const client = getSupabaseClient();
        if (!client) return false;
        try {
            const PAGE_SIZE = 1000;
            const allRows = [];
            const seen = new Set();
            let from = 0;
            while (true) {
                const { data, error } = await client
                    .from('contacts')
                    .select('*')
                    .order('created_at', { ascending: false })
                    .order('id', { ascending: true })
                    .range(from, from + PAGE_SIZE - 1);
                if (error) return false;
                if (!Array.isArray(data) || data.length === 0) break;
                data.forEach(row => {
                    const key = row && (row.id !== undefined && row.id !== null
                        ? `id:${row.id}`
                        : `cid:${String(row.card_id || '').trim().toLowerCase()}`);
                    if (key && seen.has(key)) return;
                    if (key) seen.add(key);
                    allRows.push(row);
                });
                if (data.length < PAGE_SIZE) break;
                from += PAGE_SIZE;
            }
            if (allRows.length > 0) {
                const prevLocal = loadAllContactsRaw();
                const localById = new Map();
                prevLocal.forEach(c => {
                    if (c && c.card_id) localById.set(String(c.card_id).trim().toLowerCase(), c);
                });
                const merged = allRows.map(c => {
                    const loc = c && c.card_id ? localById.get(String(c.card_id).trim().toLowerCase()) : null;
                    return (loc && loc.start_date && !c.start_date) ? { ...c, start_date: loc.start_date } : c;
                });
                saveAllContactsRaw(merged);
                return true;
            }
        } catch (err) {
            console.warn('[HRModule] Employee cloud sync warning:', err.message || err);
        }
        return false;
    }

    async function saveEmployeeCard(empData, editId) {
        const cleanCloud = { ...empData };
        delete cleanCloud.start_date;

        const client = getSupabaseClient();
        let savedRowFromCloud = null;
        if (client) {
            try {
                if (editId && !String(editId).startsWith('sample-') && !String(editId).startsWith('local-')) {
                    const { data, error } = await client
                        .from('contacts')
                        .update({ ...cleanCloud, updated_at: new Date().toISOString() })
                        .eq('id', editId)
                        .select()
                        .maybeSingle();
                    if (error) throw error;
                    savedRowFromCloud = data;
                } else {
                    const { data, error } = await client
                        .from('contacts')
                        .insert([cleanCloud])
                        .select()
                        .maybeSingle();
                    if (error) throw error;
                    savedRowFromCloud = data;
                }
            } catch (cloudErr) {
                console.warn('[HRModule] Supabase employee save fallback to local:', cloudErr.message || cloudErr);
            }
        }

        const all = loadAllContactsRaw();
        let nextList;
        if (editId) {
            let matched = false;
            nextList = all.map(item => {
                if (String(item.id) === String(editId) || (item.card_id && item.card_id === empData.card_id)) {
                    matched = true;
                    return { ...item, ...empData, ...(savedRowFromCloud || {}) };
                }
                return item;
            });
            if (!matched) {
                nextList.unshift({
                    id: savedRowFromCloud?.id || editId,
                    ...empData,
                    ...(savedRowFromCloud || {}),
                    created_at: new Date().toISOString()
                });
            }
        } else {
            const newEmp = {
                id: savedRowFromCloud?.id || ('local-' + Date.now()),
                ...empData,
                ...(savedRowFromCloud || {}),
                created_at: savedRowFromCloud?.created_at || new Date().toISOString()
            };
            nextList = [newEmp, ...all];
        }
        saveAllContactsRaw(nextList);
    }

    async function deleteEmployeeCardById(id) {
        const emp = getEmployees().find(e => String(e.id) === String(id));
        if (!emp) return;
        const active = getActiveEmployee();
        if (isSameEmployeeRecord({
            employee_card_id: emp.card_id,
            employee_login_id: emp.login_id,
            employee_name: emp.name
        }, active)) {
            alert(tHr('You cannot delete the currently signed-in employee account.', '현재 로그인된 본인의 직원 계정은 삭제할 수 없습니다.'));
            return;
        }
        if (!confirm(tHr(
            `Delete employee [${emp.name}] (${emp.card_id})?\nTheir ERP login access will be removed immediately.`,
            `직원 [${emp.name}] (${emp.card_id}) 카드를 삭제하시겠습니까?\n삭제 시 해당 직원의 ERP 접속 계정이 즉시 제거됩니다.`
        ))) return;

        const client = getSupabaseClient();
        if (client && !String(id).startsWith('sample-') && !String(id).startsWith('local-')) {
            try {
                await client.from('contacts').delete().eq('id', id);
            } catch (err) {
                console.warn('[HRModule] Supabase employee delete fallback:', err.message || err);
            }
        }
        const all = loadAllContactsRaw().filter(c => String(c.id) !== String(id));
        saveAllContactsRaw(all);
        showToast(tHr('Employee record deleted', '직원 정보가 삭제되었습니다'));
        renderHrModule();
    }

    // ============================================================
    // 2. Attendance Storage & Cloud Sync (Supabase `erp_settings`)
    // ============================================================
    function loadDeletedAttendanceIds() {
        try {
            const raw = localStorage.getItem(ATTENDANCE_DELETED_KEY);
            const arr = raw ? JSON.parse(raw) : [];
            return Array.isArray(arr) ? arr : [];
        } catch (_) {
            return [];
        }
    }

    function saveDeletedAttendanceIds(ids) {
        try {
            localStorage.setItem(ATTENDANCE_DELETED_KEY, JSON.stringify((ids || []).slice(-300)));
        } catch (_) {}
    }

    function loadAttendanceRecords() {
        try {
            const raw = localStorage.getItem(ATTENDANCE_STORAGE_KEY);
            const arr = raw ? JSON.parse(raw) : [];
            if (!Array.isArray(arr)) return [];
            const deletedSet = new Set(loadDeletedAttendanceIds());
            return arr
                .filter(r => r && r.id && !deletedSet.has(r.id))
                .sort((a, b) => {
                    const dCmp = String(b.date || '').localeCompare(String(a.date || ''));
                    if (dCmp !== 0) return dCmp;
                    return String(b.clock_in || '').localeCompare(String(a.clock_in || ''));
                });
        } catch (_) {
            return [];
        }
    }

    function saveAttendanceRecords(records, pushCloud = true) {
        const clean = (Array.isArray(records) ? records : []).slice(0, 2000);
        try {
            localStorage.setItem(ATTENDANCE_STORAGE_KEY, JSON.stringify(clean));
        } catch (_) {}
        if (pushCloud) {
            pushAttendanceToCloud(clean, loadDeletedAttendanceIds());
        }
        window.dispatchEvent(new CustomEvent('erp-data-changed', { detail: { source: 'hr-attendance' } }));
    }

    async function pushAttendanceToCloud(records, deletedIds) {
        const client = getSupabaseClient();
        if (!client) return false;
        try {
            const { error } = await client
                .from('erp_settings')
                .upsert({
                    setting_key: ATTENDANCE_CLOUD_KEY,
                    setting_value: {
                        records: records || [],
                        deleted_ids: (deletedIds || []).slice(-300),
                        updated_at: new Date().toISOString()
                    },
                    updated_at: new Date().toISOString()
                }, { onConflict: 'setting_key' });
            if (error) {
                console.warn('[HRModule] Attendance cloud upsert warning:', error.message);
                return false;
            }
            return true;
        } catch (err) {
            console.warn('[HRModule] Attendance cloud push error:', err.message || err);
            return false;
        }
    }

    function mergeAttendanceLists(localList, remoteList, mergedDeletedSet) {
        const byId = new Map();
        const ingest = (list) => {
            (list || []).forEach(rec => {
                if (!rec || !rec.id || mergedDeletedSet.has(rec.id)) return;
                const existing = byId.get(rec.id);
                if (!existing) {
                    byId.set(rec.id, rec);
                } else {
                    const tA = new Date(existing.updated_at || existing.created_at || 0).getTime();
                    const tB = new Date(rec.updated_at || rec.created_at || 0).getTime();
                    byId.set(rec.id, tB >= tA ? rec : existing);
                }
            });
        };
        ingest(remoteList);
        ingest(localList);
        return Array.from(byId.values()).sort((a, b) => {
            const dCmp = String(b.date || '').localeCompare(String(a.date || ''));
            if (dCmp !== 0) return dCmp;
            return String(b.clock_in || '').localeCompare(String(a.clock_in || ''));
        });
    }

    async function syncHrFromCloud(showFeedback = false) {
        if (uiState.cloudSyncing) return;
        const client = getSupabaseClient();
        if (!client) {
            if (showFeedback) showToast(tHr('Local mode active (No cloud client)', '로컬 모드로 실행 중입니다'));
            return;
        }
        uiState.cloudSyncing = true;
        try {
            await syncEmployeesFromSupabase();
            const { data, error } = await client
                .from('erp_settings')
                .select('setting_key, setting_value')
                .in('setting_key', [ATTENDANCE_CLOUD_KEY, GEOFENCE_CLOUD_KEY]);

            if (!error && Array.isArray(data)) {
                const attRow = data.find(d => d && d.setting_key === ATTENDANCE_CLOUD_KEY);
                if (attRow && attRow.setting_value) {
                    const val = attRow.setting_value;
                    const remoteRecs = Array.isArray(val.records) ? val.records : [];
                    const remoteDel = Array.isArray(val.deleted_ids) ? val.deleted_ids : [];
                    const mergedDel = Array.from(new Set([...loadDeletedAttendanceIds(), ...remoteDel]));
                    const mergedDelSet = new Set(mergedDel);
                    const mergedRecs = mergeAttendanceLists(loadAttendanceRecords(), remoteRecs, mergedDelSet);
                    saveDeletedAttendanceIds(mergedDel);
                    saveAttendanceRecords(mergedRecs, false);
                    if (mergedRecs.length > remoteRecs.length || mergedDel.length > remoteDel.length) {
                        pushAttendanceToCloud(mergedRecs, mergedDel);
                    }
                }
                const geoRow = data.find(d => d && d.setting_key === GEOFENCE_CLOUD_KEY);
                if (geoRow && geoRow.setting_value && typeof geoRow.setting_value === 'object') {
                    const localGeo = loadGeofenceConfig();
                    const remoteGeo = geoRow.setting_value;
                    const tLoc = new Date(localGeo.updated_at || 0).getTime();
                    const tRem = new Date(remoteGeo.updated_at || 0).getTime();
                    if (tRem >= tLoc && (remoteGeo.lat !== null && remoteGeo.lng !== null || !localGeo.lat)) {
                        saveGeofenceConfig(remoteGeo, false);
                        uiState.geoState.status = 'idle';
                        uiState.geoState.checkedAt = 0;
                    }
                }
            }
            uiState.cloudHydrated = true;
            if (showFeedback) showToast(tHr('✓ HR & Attendance synced with cloud', '✓ HR 직원정보 및 출퇴근 기록이 클라우드와 동기화되었습니다'));
            renderHrModule();
        } catch (err) {
            console.warn('[HRModule] Cloud sync error:', err.message || err);
        } finally {
            uiState.cloudSyncing = false;
        }
    }

    function getMyTodayRecords(activeEmp = getActiveEmployee()) {
        const today = formatLocalYmd(new Date());
        return loadAttendanceRecords().filter(r => r.date === today && isSameEmployeeRecord(r, activeEmp));
    }

    function getActiveWorkingRecord(activeEmp = getActiveEmployee()) {
        const todayRecs = getMyTodayRecords(activeEmp);
        return todayRecs.find(r => r.clock_in && !r.clock_out) || null;
    }

    async function verifyGeofenceBeforePunch() {
        const cfg = loadGeofenceConfig();
        if (!cfg.enabled) {
            return { allowed: true, distanceM: null };
        }
        if (cfg.lat === null || cfg.lng === null) {
            alert(tHr(
                'Factory GPS location is not configured yet.\nA Level C+ manager must set the Factory Location in "Factory GPS (1km)" before Clock In / Out can be used.',
                '공장 GPS 위치가 아직 설정되지 않았습니다.\nLevel C 이상 관리자가 "공장 위치 설정(1km)"에서 공장 좌표를 먼저 지정해야 출/퇴근 버튼을 사용할 수 있습니다.'
            ));
            return { allowed: false, distanceM: null };
        }
        const res = await checkGeofenceLocation({ silent: false, forceFresh: false });
        if (!res.allowed) {
            if (res.state.status === 'outside') {
                alert(tHr(
                    `Clock In/Out blocked: You are ${formatDistanceLabel(res.state.distanceM)} away from ${cfg.name}.\nMust be within ${formatDistanceLabel(cfg.radius_m)} of the factory.`,
                    `출/퇴근 불가: 현재 위치가 ${cfg.name}에서 ${formatDistanceLabel(res.state.distanceM)} 떨어져 있습니다.\n공장 반경 ${formatDistanceLabel(cfg.radius_m)} 이내에서만 출/퇴근이 가능합니다.`
                ));
            } else {
                alert(res.state.errorMsg || tHr(
                    'Unable to verify GPS location. Please allow location access and retry.',
                    'GPS 위치를 확인할 수 없습니다. 브라우저 위치 권한을 허용한 뒤 다시 시도해 주세요.'
                ));
            }
            return { allowed: false, distanceM: res.state.distanceM };
        }
        return { allowed: true, distanceM: res.state.distanceM };
    }

    async function handleSelfClockIn() {
        const emp = getActiveEmployee();
        const activeShift = getActiveWorkingRecord(emp);
        if (activeShift) {
            showToast(tHr(`Already clocked in at ${activeShift.clock_in}`, `이미 ${activeShift.clock_in}에 출근 기록이 되어 있습니다`));
            return;
        }
        const geoCheck = await verifyGeofenceBeforePunch();
        if (!geoCheck.allowed) return;

        const now = new Date();
        const today = formatLocalYmd(now);
        const nowHm = formatLocalHm(now);
        const canEditTimes = isHrTimesheetEditor(emp);
        const lunchEl = document.getElementById('hrQuickLunchMin');
        const brkEl = document.getElementById('hrQuickBreakMin');
        const noteEl = document.getElementById('hrQuickNote');
        const lunchMin = (canEditTimes && lunchEl) ? Math.max(0, parseInt(lunchEl.value, 10) || 0) : DEFAULT_LUNCH_MINUTES;
        const breakMin = (canEditTimes && brkEl) ? Math.max(0, parseInt(brkEl.value, 10) || 0) : DEFAULT_BREAK_MINUTES;
        const note = noteEl ? noteEl.value.trim() : uiState.quickNote.trim();
        uiState.quickLunchMin = lunchMin;
        uiState.quickBreakMin = breakMin;
        uiState.quickNote = note;

        const newRec = {
            id: `ATT-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            date: today,
            employee_card_id: emp.card_id || '',
            employee_login_id: emp.login_id || '',
            employee_name: emp.name || emp.login_id || 'Staff',
            clock_in: nowHm,
            clock_out: '',
            lunch_minutes: lunchMin,
            lunch_custom: canEditTimes ? Boolean(uiState.quickLunchCustom) : false,
            break_minutes: breakMin,
            worked_minutes: null,
            clock_in_distance_m: geoCheck.distanceM,
            note,
            source: 'self',
            created_at: now.toISOString(),
            updated_at: now.toISOString()
        };
        const list = loadAttendanceRecords();
        list.unshift(newRec);
        saveAttendanceRecords(list, true);
        const distSuffix = geoCheck.distanceM !== null ? ` (📍 ${formatDistanceLabel(geoCheck.distanceM)})` : '';
        showToast(tHr(`✓ Clocked IN at ${nowHm}${distSuffix}`, `✓ ${nowHm} 출근이 기록되었습니다${distSuffix}`));
        renderHrModule();
    }

    async function handleSelfClockOut() {
        const emp = getActiveEmployee();
        const activeShift = getActiveWorkingRecord(emp);
        if (!activeShift) {
            showToast(tHr('No active Clock-In record found for today.', '오늘 진행 중인 출근 기록이 없습니다.'));
            return;
        }
        const geoCheck = await verifyGeofenceBeforePunch();
        if (!geoCheck.allowed) return;

        const now = new Date();
        const nowHm = formatLocalHm(now);
        const canEditTimes = isHrTimesheetEditor(emp);
        const lunchEl = document.getElementById('hrQuickLunchMin');
        const brkEl = document.getElementById('hrQuickBreakMin');
        const noteEl = document.getElementById('hrQuickNote');
        const isManualLunch = canEditTimes && Boolean(uiState.quickLunchCustom || activeShift.lunch_custom);
        const lunchMin = isManualLunch
            ? (lunchEl ? Math.max(0, parseInt(lunchEl.value, 10) || 0) : getRecordLunchMinutes(activeShift))
            : calcStandardLunchOverlapMinutes(activeShift.clock_in, nowHm);
        const breakMin = (canEditTimes && brkEl) ? Math.max(0, parseInt(brkEl.value, 10) || 0) : getRecordBreakMinutes(activeShift);
        const note = noteEl ? noteEl.value.trim() : (activeShift.note || '');
        uiState.quickLunchMin = lunchMin;
        uiState.quickLunchCustom = false;
        uiState.quickBreakMin = breakMin;
        uiState.quickNote = note;

        const workedMin = calcWorkedMinutes(activeShift.clock_in, nowHm, lunchMin, breakMin);
        const list = loadAttendanceRecords().map(r => {
            if (r.id !== activeShift.id) return r;
            return {
                ...r,
                clock_out: nowHm,
                lunch_minutes: lunchMin,
                break_minutes: breakMin,
                worked_minutes: workedMin,
                clock_out_distance_m: geoCheck.distanceM,
                note,
                updated_at: now.toISOString()
            };
        });
        saveAttendanceRecords(list, true);
        const distSuffix = geoCheck.distanceM !== null ? ` · 📍 ${formatDistanceLabel(geoCheck.distanceM)}` : '';
        showToast(tHr(
            `✓ Clocked OUT at ${nowHm} · Paid ${formatDurationMinutes(workedMin)} (${formatDecimalHours(workedMin)}h)${distSuffix}`,
            `✓ ${nowHm} 퇴근 기록 · 급여시간 ${formatDurationMinutes(workedMin)} (${formatDecimalHours(workedMin)}h)${distSuffix}`
        ));
        renderHrModule();
    }

    function saveQuickNoteOnTodayRecord() {
        const emp = getActiveEmployee();
        const canEditTimes = isHrTimesheetEditor(emp);
        const todayRecs = getMyTodayRecords(emp);
        const target = todayRecs.find(r => !r.clock_out) || todayRecs[0];
        const lunchEl = document.getElementById('hrQuickLunchMin');
        const brkEl = document.getElementById('hrQuickBreakMin');
        const noteEl = document.getElementById('hrQuickNote');
        const note = noteEl ? noteEl.value.trim() : '';
        uiState.quickNote = note;
        if (!target) {
            showToast(tHr('Clock in first to save a note on today’s record.', '출근 기록 후 메모를 저장할 수 있습니다.'));
            return;
        }
        const lunchMin = (canEditTimes && lunchEl) ? Math.max(0, parseInt(lunchEl.value, 10) || 0) : getRecordLunchMinutes(target);
        const breakMin = (canEditTimes && brkEl) ? Math.max(0, parseInt(brkEl.value, 10) || 0) : getRecordBreakMinutes(target);
        if (canEditTimes) {
            uiState.quickLunchMin = lunchMin;
            uiState.quickBreakMin = breakMin;
        }
        const list = loadAttendanceRecords().map(r => {
            if (r.id !== target.id) return r;
            const workedMin = r.clock_out ? calcWorkedMinutes(r.clock_in, r.clock_out, lunchMin, breakMin) : null;
            return {
                ...r,
                lunch_minutes: lunchMin,
                lunch_custom: canEditTimes ? true : Boolean(r.lunch_custom),
                break_minutes: breakMin,
                worked_minutes: workedMin,
                note,
                updated_at: new Date().toISOString()
            };
        });
        saveAttendanceRecords(list, true);
        showToast(canEditTimes
            ? tHr('✓ Today’s lunch, break & note saved', '✓ 오늘 점심/휴게시간 및 메모가 저장되었습니다')
            : tHr('✓ Today’s work note saved', '✓ 오늘 근무 메모가 저장되었습니다'));
        renderHrModule();
    }

    function deleteAttendanceRecord(recordId) {
        if (!confirm(tHr('Delete this attendance record?', '이 출퇴근 기록을 삭제하시겠습니까?'))) return;
        const delIds = Array.from(new Set([...loadDeletedAttendanceIds(), recordId]));
        saveDeletedAttendanceIds(delIds);
        const next = loadAttendanceRecords().filter(r => r.id !== recordId);
        saveAttendanceRecords(next, true);
        showToast(tHr('Attendance record deleted', '출퇴근 기록이 삭제되었습니다'));
        renderHrModule();
    }

    // ============================================================
    // 3. Modals: Attendance Edit/Add Modal & Employee Card Modal
    // ============================================================
    function ensureAttendanceModal() {
        let modal = document.getElementById('hrAttendanceModal');
        if (modal) return modal;

        modal = document.createElement('div');
        modal.id = 'hrAttendanceModal';
        modal.className = 'modal-backdrop hidden';
        modal.innerHTML = `
            <div class="modal" style="max-width:520px; width:94vw;">
                <div class="modal-header">
                    <h3 id="hrAttModalTitle">⏱️ Attendance Record</h3>
                    <button type="button" class="btn-close" id="btnCloseHrAttModal"><i data-lucide="x"></i></button>
                </div>
                <form id="hrAttModalForm" class="modal-body" style="display:flex; flex-direction:column; gap:12px;">
                    <input type="hidden" id="hrAttRecId">
                    <div class="form-group">
                        <label for="hrAttEmpSelect">${tHr('Employee', '직원 선택')} *</label>
                        <select id="hrAttEmpSelect" required></select>
                    </div>
                    <div class="form-group">
                        <label for="hrAttDate">${tHr('Work Date', '근무 날짜')} *</label>
                        <input type="date" id="hrAttDate" required>
                    </div>
                    <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
                        <div class="form-group">
                            <label for="hrAttClockIn">${tHr('Clock In (HH:MM)', '출근 시간')} *</label>
                            <input type="time" id="hrAttClockIn" required>
                        </div>
                        <div class="form-group">
                            <label for="hrAttClockOut">${tHr('Clock Out (HH:MM)', '퇴근 시간')}</label>
                            <input type="time" id="hrAttClockOut">
                        </div>
                    </div>
                    <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
                        <div class="form-group">
                            <label for="hrAttLunch">${tHr('Lunch (min · 12:00–13:00 Unpaid)', '점심시간 (분 · 12:00~13:00 급여제외)')}</label>
                            <input type="number" id="hrAttLunch" min="0" max="240" step="5" value="${DEFAULT_LUNCH_MINUTES}">
                        </div>
                        <div class="form-group">
                            <label for="hrAttBreak">${tHr('Break (min · Default 24m)', '휴게시간 (분 · 기본 24분)')}</label>
                            <input type="number" id="hrAttBreak" min="0" max="240" step="1" value="${DEFAULT_BREAK_MINUTES}">
                        </div>
                    </div>
                    <div id="hrAttCalcPreview" style="padding:9px 12px; border-radius:8px; background:rgba(37,99,235,0.08); border:1px solid rgba(37,99,235,0.2); font-size:12.5px; font-weight:700; color:var(--primary-light); line-height:1.45;">
                        Paid Work Hours: -
                    </div>
                    <div class="form-group">
                        <label for="hrAttNote">${tHr('Work Memo / Reason', '업무 메모 / 사유')}</label>
                        <textarea id="hrAttNote" rows="2" placeholder="${tHr('Optional work note, overtime reason, site visit...', '업무 내용, 잔업 사유, 외근 메모 등...')}"></textarea>
                    </div>
                    <div class="modal-footer" style="margin-top:4px;">
                        <button type="button" class="btn btn-secondary" id="btnCancelHrAttModal">${tHr('Cancel', '취소')}</button>
                        <button type="submit" class="btn btn-primary">${tHr('Save Attendance', '출퇴근 저장')}</button>
                    </div>
                </form>
            </div>
        `;
        document.body.appendChild(modal);

        const close = () => modal.classList.add('hidden');
        modal.querySelector('#btnCloseHrAttModal')?.addEventListener('click', close);
        modal.querySelector('#btnCancelHrAttModal')?.addEventListener('click', close);
        modal.addEventListener('click', (e) => { if (e.target === modal) close(); });

        const updatePreview = (autoSyncLunch = false) => {
            const inVal = document.getElementById('hrAttClockIn')?.value || '';
            const outVal = document.getElementById('hrAttClockOut')?.value || '';
            const lunchEl = document.getElementById('hrAttLunch');
            if (autoSyncLunch && lunchEl && lunchEl.dataset.manualOverride !== '1' && inVal && outVal) {
                lunchEl.value = calcStandardLunchOverlapMinutes(inVal, outVal);
            }
            const lunchVal = parseInt(lunchEl?.value, 10) || 0;
            const brkVal = parseInt(document.getElementById('hrAttBreak')?.value, 10) || 0;
            const prevEl = document.getElementById('hrAttCalcPreview');
            if (!prevEl) return;
            if (!inVal) {
                prevEl.textContent = tHr('Enter Clock In time', '출근 시간을 입력하세요');
                return;
            }
            if (!outVal) {
                prevEl.textContent = tHr(
                    `Status: Working (Clocked In at ${inVal}) · Policy: Lunch ${lunchVal}m + Break ${brkVal}m`,
                    `상태: 근무 중 (출근 ${inVal}) · 차감 예정: 점심 ${lunchVal}분 + 휴게 ${brkVal}분`
                );
                return;
            }
            const mins = calcWorkedMinutes(inVal, outVal, lunchVal, brkVal);
            const variance = formatSignedVarianceHours(mins);
            prevEl.textContent = tHr(
                `Paid Work: ${formatDurationMinutes(mins)} (${formatDecimalHours(mins)}h) · vs Std 7.60h: ${variance.text} · Unpaid: Lunch ${lunchVal}m + Break ${brkVal}m`,
                `급여 근무시간: ${formatDurationMinutes(mins)} (${formatDecimalHours(mins)}h) · 기준(7.60h) 대비: ${variance.text} · 제외: 점심 ${lunchVal}분 + 휴게 ${brkVal}분`
            );
        };
        ['hrAttClockIn', 'hrAttClockOut'].forEach(id => {
            modal.querySelector('#' + id)?.addEventListener('input', () => updatePreview(true));
            modal.querySelector('#' + id)?.addEventListener('change', () => updatePreview(true));
        });
        modal.querySelector('#hrAttLunch')?.addEventListener('input', (e) => {
            e.target.dataset.manualOverride = '1';
            updatePreview(false);
        });
        modal.querySelector('#hrAttBreak')?.addEventListener('input', () => updatePreview(false));

        modal.querySelector('#hrAttModalForm')?.addEventListener('submit', (e) => {
            e.preventDefault();
            const recId = document.getElementById('hrAttRecId').value.trim();
            const empSel = document.getElementById('hrAttEmpSelect');
            const selectedOpt = empSel && empSel.selectedOptions[0];
            const dateVal = document.getElementById('hrAttDate').value;
            const inVal = document.getElementById('hrAttClockIn').value;
            const outVal = document.getElementById('hrAttClockOut').value;
            const lunchVal = Math.max(0, parseInt(document.getElementById('hrAttLunch').value, 10) || 0);
            const brkVal = Math.max(0, parseInt(document.getElementById('hrAttBreak').value, 10) || 0);
            const noteVal = document.getElementById('hrAttNote').value.trim();

            if (!dateVal || !inVal) {
                alert(tHr('Date and Clock In time are required.', '날짜와 출근 시간을 입력해주세요.'));
                return;
            }

            const empCardId = selectedOpt?.dataset.cardId || '';
            const empLoginId = selectedOpt?.dataset.loginId || '';
            const empName = selectedOpt?.dataset.empName || selectedOpt?.textContent || 'Staff';
            const workedMin = outVal ? calcWorkedMinutes(inVal, outVal, lunchVal, brkVal) : null;
            const nowIso = new Date().toISOString();

            const list = loadAttendanceRecords();
            if (recId) {
                const updated = list.map(r => {
                    if (r.id !== recId) return r;
                    return {
                        ...r,
                        date: dateVal,
                        employee_card_id: empCardId || r.employee_card_id,
                        employee_login_id: empLoginId || r.employee_login_id,
                        employee_name: empName || r.employee_name,
                        clock_in: inVal,
                        clock_out: outVal || '',
                        lunch_minutes: lunchVal,
                        lunch_custom: true,
                        break_minutes: brkVal,
                        worked_minutes: workedMin,
                        note: noteVal,
                        updated_at: nowIso
                    };
                });
                saveAttendanceRecords(updated, true);
                showToast(tHr('✓ Attendance record updated', '✓ 출퇴근 기록이 수정되었습니다'));
            } else {
                list.unshift({
                    id: `ATT-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                    date: dateVal,
                    employee_card_id: empCardId,
                    employee_login_id: empLoginId,
                    employee_name: empName,
                    clock_in: inVal,
                    clock_out: outVal || '',
                    lunch_minutes: lunchVal,
                    lunch_custom: true,
                    break_minutes: brkVal,
                    worked_minutes: workedMin,
                    note: noteVal,
                    source: 'manual',
                    created_at: nowIso,
                    updated_at: nowIso
                });
                saveAttendanceRecords(list, true);
                showToast(tHr('✓ Manual attendance record added', '✓ 출퇴근 기록이 수동 추가되었습니다'));
            }
            close();
            renderHrModule();
        });

        if (window.lucide) lucide.createIcons();
        return modal;
    }

    function openAttendanceModal(record = null) {
        const activeEmp = getActiveEmployee();
        if (!isHrTimesheetEditor(activeEmp)) {
            alert(tHr(
                'Timesheet editing is restricted to Level C or higher managers (Level A / B / C).',
                '출퇴근 시간 편집은 Level C 이상 관리자(Level A / B / C)만 가능합니다.'
            ));
            return;
        }
        const modal = ensureAttendanceModal();
        const editorMode = isHrTimesheetEditor(activeEmp);
        const employees = getEmployees();

        const empSel = document.getElementById('hrAttEmpSelect');
        if (empSel) {
            const listToUse = editorMode ? employees : [activeEmp];
            const seen = new Set();
            const opts = [];
            listToUse.forEach(e => {
                if (!e) return;
                const k = getEmployeeMatchKey(e);
                if (!k || seen.has(k)) return;
                seen.add(k);
                opts.push(e);
            });
            if (opts.length === 0) opts.push(activeEmp);
            empSel.innerHTML = opts.map(e => {
                const label = `${e.name || e.login_id}${e.card_id ? ` (${e.card_id})` : ''}`;
                return `<option value="${esc(getEmployeeMatchKey(e))}" data-card-id="${esc(e.card_id || '')}" data-login-id="${esc(e.login_id || '')}" data-emp-name="${esc(e.name || e.login_id || '')}">${esc(label)}</option>`;
            }).join('');
            empSel.disabled = !editorMode;
        }

        const titleEl = document.getElementById('hrAttModalTitle');
        const idEl = document.getElementById('hrAttRecId');
        const dateEl = document.getElementById('hrAttDate');
        const inEl = document.getElementById('hrAttClockIn');
        const outEl = document.getElementById('hrAttClockOut');
        const lunchEl = document.getElementById('hrAttLunch');
        const brkEl = document.getElementById('hrAttBreak');
        const noteEl = document.getElementById('hrAttNote');

        if (record) {
            if (titleEl) titleEl.textContent = tHr('✏️ Edit Attendance Record', '✏️ 출퇴근 기록 수정');
            idEl.value = record.id;
            dateEl.value = record.date || formatLocalYmd(new Date());
            inEl.value = record.clock_in || '';
            outEl.value = record.clock_out || '';
            if (lunchEl) {
                lunchEl.value = getRecordLunchMinutes(record);
                lunchEl.dataset.manualOverride = '1';
            }
            brkEl.value = getRecordBreakMinutes(record);
            noteEl.value = record.note || '';
            if (empSel) {
                const matchOpt = Array.from(empSel.options).find(opt =>
                    (record.employee_card_id && opt.dataset.cardId === record.employee_card_id) ||
                    (record.employee_login_id && opt.dataset.loginId === record.employee_login_id) ||
                    (record.employee_name && opt.dataset.empName === record.employee_name)
                );
                if (matchOpt) empSel.value = matchOpt.value;
            }
        } else {
            if (titleEl) titleEl.textContent = tHr('⏱️ Add Manual Attendance Record', '⏱️ 수동 출퇴근 기록 추가');
            idEl.value = '';
            dateEl.value = formatLocalYmd(new Date());
            inEl.value = '08:00';
            outEl.value = '17:00';
            if (lunchEl) {
                lunchEl.value = DEFAULT_LUNCH_MINUTES;
                lunchEl.dataset.manualOverride = '0';
            }
            brkEl.value = DEFAULT_BREAK_MINUTES;
            noteEl.value = '';
            if (empSel) {
                const matchSelf = Array.from(empSel.options).find(opt =>
                    (activeEmp.card_id && opt.dataset.cardId === activeEmp.card_id) ||
                    (activeEmp.login_id && opt.dataset.loginId === activeEmp.login_id)
                );
                if (matchSelf) empSel.value = matchSelf.value;
            }
        }

        inEl.dispatchEvent(new Event('input'));
        modal.classList.remove('hidden');
    }

    function ensureGeofenceModal() {
        let modal = document.getElementById('hrGeofenceModal');
        if (modal) return modal;

        modal = document.createElement('div');
        modal.id = 'hrGeofenceModal';
        modal.className = 'modal-backdrop hidden';
        modal.innerHTML = `
            <div class="modal" style="max-width:540px; width:94vw;">
                <div class="modal-header">
                    <h3>📍 ${tHr('Factory GPS Geofence Settings', '공장 위치 기반(GPS) 출퇴근 반경 설정')}</h3>
                    <button type="button" class="btn-close" id="btnCloseHrGeoModal"><i data-lucide="x"></i></button>
                </div>
                <form id="hrGeofenceForm" class="modal-body" style="display:flex; flex-direction:column; gap:12px;">
                    <label style="display:flex; align-items:center; gap:9px; font-weight:800; font-size:13.5px; cursor:pointer; padding:10px 12px; border-radius:10px; background:rgba(37,99,235,0.07); border:1px solid rgba(59,130,246,0.24);">
                        <input type="checkbox" id="hrGeoEnabled" style="width:18px; height:18px;">
                        <span>${tHr('Enforce Factory Radius for Clock In / Clock Out', '공장 반경 이내에서만 Clock In / Out 허용')}</span>
                    </label>

                    <div style="display:grid; grid-template-columns:1.5fr 1fr; gap:10px;">
                        <div class="form-group">
                            <label for="hrGeoName">${tHr('Factory Name', '공장 명칭')}</label>
                            <input type="text" id="hrGeoName" placeholder="GSWORLD Factory">
                        </div>
                        <div class="form-group">
                            <label for="hrGeoRadius">${tHr('Allowed Radius (m)', '허용 반경 (미터)')}</label>
                            <input type="number" id="hrGeoRadius" min="50" max="50000" step="50" value="1000">
                        </div>
                    </div>

                    <div class="form-group">
                        <label for="hrGeoPasteCoords">${tHr('Quick Paste: Google Maps Link or "Lat, Lng"', '구글 지도 URL 또는 위도,경도 붙여넣기')}</label>
                        <div class="input-with-btn">
                            <input type="text" id="hrGeoPasteCoords" placeholder="e.g. -33.833000, 151.045000 or Google Maps URL">
                            <button type="button" class="btn-mini" id="btnParseHrGeoCoords">${tHr('Apply', '적용')}</button>
                        </div>
                    </div>

                    <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
                        <div class="form-group">
                            <label for="hrGeoLat">${tHr('Factory Latitude (위도)', '공장 위도 (Latitude)')}</label>
                            <input type="number" id="hrGeoLat" step="0.000001" placeholder="-33.833000">
                        </div>
                        <div class="form-group">
                            <label for="hrGeoLng">${tHr('Factory Longitude (경도)', '공장 경도 (Longitude)')}</label>
                            <input type="number" id="hrGeoLng" step="0.000001" placeholder="151.045000">
                        </div>
                    </div>

                    <button type="button" class="btn btn-secondary" id="btnHrGeoUseCurrent" style="justify-content:center; font-weight:800;">
                        <i data-lucide="crosshair"></i> ${tHr('Set My Current GPS Location as Factory Center', '현재 내 GPS 위치를 공장 중심으로 자동 입력')}
                    </button>

                    <div style="font-size:11.5px; color:var(--text-muted); line-height:1.5;">
                        ℹ️ ${tHr(
                            'Default radius is 1,000m (1km). Settings sync to Supabase cloud for all employees. Note: Browser GPS requires HTTPS or localhost.',
                            '기본 반경은 1,000m(1km)이며, 저장 시 Supabase 클라우드로 전 직원에게 즉시 적용됩니다. (브라우저 GPS는 HTTPS 또는 localhost 환경에서 동작합니다)'
                        )}
                    </div>

                    <div class="modal-footer" style="margin-top:4px;">
                        <button type="button" class="btn btn-secondary" id="btnCancelHrGeoModal">${tHr('Cancel', '취소')}</button>
                        <button type="submit" class="btn btn-primary">${tHr('Save Factory Location', '공장 위치 저장')}</button>
                    </div>
                </form>
            </div>
        `;
        document.body.appendChild(modal);

        const close = () => modal.classList.add('hidden');
        modal.querySelector('#btnCloseHrGeoModal')?.addEventListener('click', close);
        modal.querySelector('#btnCancelHrGeoModal')?.addEventListener('click', close);
        modal.addEventListener('click', (e) => { if (e.target === modal) close(); });

        modal.querySelector('#btnParseHrGeoCoords')?.addEventListener('click', () => {
            const parsed = parseCoordinatesInput(document.getElementById('hrGeoPasteCoords')?.value);
            if (!parsed) {
                alert(tHr('Could not detect valid coordinates. Example: -33.8330, 151.0450', '유효한 좌표를 인식하지 못했습니다. 예: -33.8330, 151.0450'));
                return;
            }
            document.getElementById('hrGeoLat').value = parsed.lat;
            document.getElementById('hrGeoLng').value = parsed.lng;
            showToast(tHr(`✓ Coordinates applied (${parsed.lat}, ${parsed.lng})`, `✓ 좌표가 입력되었습니다 (${parsed.lat}, ${parsed.lng})`));
        });

        modal.querySelector('#btnHrGeoUseCurrent')?.addEventListener('click', () => {
            if (!navigator.geolocation) {
                alert(tHr('Geolocation is not supported by this browser.', '이 브라우저에서 위치 기능을 지원하지 않습니다.'));
                return;
            }
            const btn = modal.querySelector('#btnHrGeoUseCurrent');
            if (btn) btn.disabled = true;
            navigator.geolocation.getCurrentPosition(
                (pos) => {
                    if (btn) btn.disabled = false;
                    document.getElementById('hrGeoLat').value = Number(pos.coords.latitude.toFixed(6));
                    document.getElementById('hrGeoLng').value = Number(pos.coords.longitude.toFixed(6));
                    showToast(tHr('✓ Current GPS captured as Factory Center', '✓ 현재 GPS 좌표가 공장 중심으로 입력되었습니다'));
                },
                (err) => {
                    if (btn) btn.disabled = false;
                    alert((err && err.message) || tHr('Unable to get current GPS location. Check browser permission & HTTPS/localhost.', '현재 위치를 가져올 수 없습니다. 브라우저 위치 권한 및 HTTPS/localhost 환경을 확인해 주세요.'));
                },
                { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
            );
        });

        modal.querySelector('#hrGeofenceForm')?.addEventListener('submit', (e) => {
            e.preventDefault();
            const enabled = Boolean(document.getElementById('hrGeoEnabled')?.checked);
            const name = document.getElementById('hrGeoName')?.value.trim() || 'GSWORLD Factory';
            const radiusM = Math.max(50, Math.min(50000, parseInt(document.getElementById('hrGeoRadius')?.value, 10) || DEFAULT_GEOFENCE_RADIUS_M));
            const rawLat = document.getElementById('hrGeoLat')?.value.trim();
            const rawLng = document.getElementById('hrGeoLng')?.value.trim();
            const lat = rawLat !== '' ? parseFloat(rawLat) : null;
            const lng = rawLng !== '' ? parseFloat(rawLng) : null;

            if (enabled && (lat === null || lng === null || isNaN(lat) || isNaN(lng))) {
                alert(tHr('Please enter Factory Latitude & Longitude (or click "Set My Current GPS Location").', '공장 위도/경도를 입력하거나 "현재 내 GPS 위치를 공장 중심으로 자동 입력"을 눌러주세요.'));
                return;
            }

            saveGeofenceConfig({ enabled, name, lat, lng, radius_m: radiusM }, true);
            uiState.geoState.checkedAt = 0;
            close();
            showToast(enabled
                ? tHr(`✓ Factory geofence saved (${formatDistanceLabel(radiusM)} radius)`, `✓ 공장 반경(${formatDistanceLabel(radiusM)}) 제한이 저장되었습니다`)
                : tHr('✓ Factory geofence disabled', '✓ 위치 제한이 해제되었습니다'));
            renderHrModule();
            if (enabled && lat !== null && lng !== null) {
                checkGeofenceLocation({ silent: false, forceFresh: true });
            }
        });

        if (window.lucide) lucide.createIcons();
        return modal;
    }

    function openGeofenceModal() {
        if (!isHrTimesheetEditor(getActiveEmployee())) {
            alert(tHr('Only Level C or higher managers can configure Factory GPS settings.', '공장 위치 설정은 Level C 이상 관리자만 변경할 수 있습니다.'));
            return;
        }
        const modal = ensureGeofenceModal();
        const cfg = loadGeofenceConfig();
        document.getElementById('hrGeoEnabled').checked = Boolean(cfg.enabled);
        document.getElementById('hrGeoName').value = cfg.name || 'GSWORLD Factory';
        document.getElementById('hrGeoRadius').value = cfg.radius_m || DEFAULT_GEOFENCE_RADIUS_M;
        document.getElementById('hrGeoLat').value = cfg.lat !== null ? cfg.lat : '';
        document.getElementById('hrGeoLng').value = cfg.lng !== null ? cfg.lng : '';
        document.getElementById('hrGeoPasteCoords').value = '';
        modal.classList.remove('hidden');
        if (window.lucide) lucide.createIcons();
    }

    function ensureEmployeeModal() {
        let modal = document.getElementById('hrEmployeeModal');
        if (modal) return modal;

        modal = document.createElement('div');
        modal.id = 'hrEmployeeModal';
        modal.className = 'modal-backdrop hidden';
        modal.innerHTML = `
            <div class="modal modal-card-form" style="max-width:980px; width:96vw;">
                <div class="modal-header">
                    <div class="modal-title-group">
                        <h3 id="hrEmpModalTitle">EMPLOYEE HR CARD</h3>
                        <span class="card-id-pill" id="hrEmpCardIdBadge">NEW</span>
                    </div>
                    <button type="button" class="btn-close" id="btnCloseHrEmpModal"><i data-lucide="x"></i></button>
                </div>

                <form id="hrEmployeeForm" class="modal-body-grid">
                    <input type="hidden" id="hrEmpId">

                    <!-- LEFT COLUMN: PERSONAL & ERP ACCESS & EMPLOYMENT -->
                    <div class="form-panel">
                        <div class="panel-header">${tHr('EMPLOYEE PROFILE & ERP ACCESS', '직원 기본 신상 및 ERP 접속 정보')}</div>

                        <div class="field-row">
                            <label for="hrEmpCardId">Card ID <span class="req">*</span></label>
                            <div class="input-with-btn">
                                <input type="text" id="hrEmpCardId" required placeholder="e.g. EM3000010">
                                <button type="button" class="btn-mini" id="btnGenHrEmpCardId">Auto ID</button>
                            </div>
                        </div>

                        <div class="field-row">
                            <label for="hrEmpCardType">${tHr('Department / Role', '부서 / 직무')} <span class="req">*</span></label>
                            <select id="hrEmpCardType" required>
                                ${HR_CARD_TYPES.map(ct => `<option value="${esc(ct)}">${esc(ct)}</option>`).join('')}
                            </select>
                        </div>

                        <div class="field-row">
                            <label for="hrEmpName">${tHr('Full Name', '성명')} <span class="req">*</span></label>
                            <input type="text" id="hrEmpName" required placeholder="${tHr('Employee Full Name', '직원 성명')}">
                        </div>

                        <div class="field-row">
                            <label for="hrEmpPhone">${tHr('Mobile / Phone', '연락처')}</label>
                            <input type="text" id="hrEmpPhone" placeholder="e.g. 0412 345 678">
                        </div>

                        <div class="field-row">
                            <label for="hrEmpEmail">E-Mail</label>
                            <input type="email" id="hrEmpEmail" placeholder="e.g. staff@gsworld.com.au">
                        </div>

                        <!-- ERP Login Box -->
                        <div style="margin:10px 0 8px 0; padding:10px 12px; border-radius:10px; background:rgba(37,99,235,0.06); border:1px solid rgba(59,130,246,0.28);">
                            <div style="font-size:11.5px; font-weight:800; color:#1d4ed8; margin-bottom:8px;">
                                🔐 ${tHr('ERP Login Only — Internal Staff System Access', '내부 ERP 접속 전용 — 직원 ERP 로그인 계정')}
                            </div>
                            <div class="field-row">
                                <label for="hrEmpLoginId">ERP ID</label>
                                <div style="display:flex; align-items:center; gap:6px; width:100%;">
                                    <input type="text" id="hrEmpLoginId" placeholder="${tHr('ERP Login ID (e.g. jun)', 'ERP 로그인 ID')}" style="flex:1;">
                                    <select id="hrEmpLevel" style="width:auto; min-width:170px; font-weight:700; color:#1d4ed8;">
                                        <option value="Level A">Level A (Full System Access)</option>
                                        <option value="Level B">Level B (Accounting Access)</option>
                                        <option value="Level C">Level C (Job &amp; Inventory Status)</option>
                                        <option value="Level D">Level D (Custom Role)</option>
                                        <option value="Level E">Level E (Custom Role)</option>
                                        <option value="Level F">Level F (Work Direction Only)</option>
                                    </select>
                                </div>
                            </div>
                            <div class="field-row" style="margin-bottom:0;">
                                <label for="hrEmpPassword">ERP Password</label>
                                <div class="input-with-btn">
                                    <input type="password" id="hrEmpPassword" placeholder="${tHr('ERP Login Password', 'ERP 비밀번호')}">
                                    <button type="button" class="btn-mini" id="btnToggleHrEmpPw">Show Password</button>
                                </div>
                            </div>
                        </div>

                        <!-- Employment Period Box -->
                        <div style="margin:8px 0; padding:10px 12px; border-radius:10px; background:rgba(16,185,129,0.07); border:1px solid rgba(16,185,129,0.28);">
                            <div style="font-size:11.5px; font-weight:800; color:#047857; margin-bottom:8px;">
                                📅 ${tHr('EMPLOYMENT PERIOD', '근무 기간 정보')}
                            </div>
                            <div class="field-row">
                                <label for="hrEmpStartDate">${tHr('Start Date', '근무시작일')}</label>
                                <input type="date" id="hrEmpStartDate">
                            </div>
                            <div class="field-row" style="margin-bottom:0;">
                                <label for="hrEmpTenureDisplay">${tHr('Service Period', '근무년월')}</label>
                                <input type="text" id="hrEmpTenureDisplay" readonly placeholder="${tHr('Auto-calculated from Start Date', '근무시작일 기준 자동 계산')}" style="font-weight:800; color:#047857;">
                            </div>
                        </div>

                        <div class="field-row">
                            <label for="hrEmpStatus">${tHr('Employment Status', '재직 상태')}</label>
                            <select id="hrEmpStatus">
                                <option value="Active">${tHr('Active (Employed)', 'Active (재직 중)')}</option>
                                <option value="Inactive">${tHr('Inactive (Resigned / Disabled)', 'Inactive (퇴사 / 비활성)')}</option>
                            </select>
                        </div>
                    </div>

                    <!-- RIGHT COLUMN: ADDRESS, EMERGENCY CONTACT & LOGS -->
                    <div class="form-panel">
                        <div class="panel-header">${tHr('ADDRESS & EMERGENCY CONTACT', '주소 · 비상연락처 · 인사 메모')}</div>

                        <div class="field-row">
                            <label for="hrEmpAddressType">${tHr('Address Type', '주소 유형')}</label>
                            <select id="hrEmpAddressType">
                                <option value="Home">Home</option>
                                <option value="Office">Office</option>
                                <option value="Postal">Postal</option>
                            </select>
                        </div>

                        <div class="field-row">
                            <label for="hrEmpStreet">Street</label>
                            <input type="text" id="hrEmpStreet" placeholder="Street Address">
                        </div>

                        <div class="field-row">
                            <label for="hrEmpSuburb">Suburb</label>
                            <input type="text" id="hrEmpSuburb" placeholder="e.g. SILVERWATER">
                        </div>

                        <div class="field-row">
                            <label for="hrEmpState">State / Post Code</label>
                            <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; width:100%;">
                                <input type="text" id="hrEmpState" value="NSW" placeholder="NSW">
                                <input type="text" id="hrEmpPostcode" placeholder="e.g. 2128">
                            </div>
                        </div>

                        <div class="field-row">
                            <label for="hrEmpContactName">${tHr('Emergency Contact', '비상연락인')}</label>
                            <input type="text" id="hrEmpContactName" placeholder="${tHr('Name / Relationship', '비상연락인 성명 / 관계')}">
                        </div>

                        <div class="field-row">
                            <label for="hrEmpContactPhone">${tHr('Emergency Phone', '비상연락처')}</label>
                            <input type="text" id="hrEmpContactPhone" placeholder="e.g. 0400 000 000">
                        </div>

                        <div class="field-row">
                            <label for="hrEmpRemark">${tHr('HR Notes / Remark', '인사 비고 / 메모')}</label>
                            <textarea id="hrEmpRemark" rows="3" placeholder="${tHr('TFN/Visa notes, license, shift schedule, remarks...', '비자/자격증, 근무 조건, 기타 인사 메모...')}"></textarea>
                        </div>

                        <div class="panel-header mt-24">${tHr('HR LOG HISTORY', '인사 변경 이력 (LOG)')}</div>
                        <div class="log-table-wrapper" style="max-height:140px;">
                            <table class="log-table">
                                <thead>
                                    <tr>
                                        <th>Log</th>
                                        <th style="width:85px;">ID</th>
                                        <th style="width:140px;">Date</th>
                                    </tr>
                                </thead>
                                <tbody id="hrEmpLogTableBody"></tbody>
                            </table>
                        </div>
                        <div class="log-add-bar">
                            <input type="text" id="hrEmpNewLogText" class="log-text-input" placeholder="${tHr('Add HR memo log...', '인사 이력 메모 추가...')}">
                            <button type="button" class="btn-mini" id="btnAddHrEmpLog">${tHr('Add Log', '추가')}</button>
                        </div>
                    </div>

                    <div class="modal-footer-full">
                        <button type="button" class="btn btn-secondary" id="btnCancelHrEmpModal">${tHr('Cancel', '취소')}</button>
                        <button type="submit" class="btn btn-primary">${tHr('Save Employee Card', '직원 정보 저장')}</button>
                    </div>
                </form>
            </div>
        `;
        document.body.appendChild(modal);

        const close = () => modal.classList.add('hidden');
        modal.querySelector('#btnCloseHrEmpModal')?.addEventListener('click', close);
        modal.querySelector('#btnCancelHrEmpModal')?.addEventListener('click', close);
        modal.addEventListener('click', (e) => { if (e.target === modal) close(); });

        modal.querySelector('#btnGenHrEmpCardId')?.addEventListener('click', () => {
            const newId = generateNextEmployeeCardId();
            document.getElementById('hrEmpCardId').value = newId;
            document.getElementById('hrEmpCardIdBadge').textContent = newId;
        });

        modal.querySelector('#btnToggleHrEmpPw')?.addEventListener('click', (e) => {
            const inp = document.getElementById('hrEmpPassword');
            if (!inp) return;
            if (inp.type === 'password') {
                inp.type = 'text';
                e.target.textContent = 'Hide Password';
            } else {
                inp.type = 'password';
                e.target.textContent = 'Show Password';
            }
        });

        const updateTenure = () => {
            const sd = document.getElementById('hrEmpStartDate')?.value || '';
            const out = document.getElementById('hrEmpTenureDisplay');
            if (out) out.value = sd ? formatEmploymentTenure(sd) : '';
        };
        modal.querySelector('#hrEmpStartDate')?.addEventListener('input', updateTenure);
        modal.querySelector('#hrEmpStartDate')?.addEventListener('change', updateTenure);

        modal.querySelector('#btnAddHrEmpLog')?.addEventListener('click', () => {
            const inp = document.getElementById('hrEmpNewLogText');
            const msg = inp ? inp.value.trim() : '';
            if (!msg) return;
            const active = getActiveEmployee();
            uiState.modalLogs.push({
                log: msg,
                user_id: active.login_id || 'admin',
                date: formatAuDateTime()
            });
            inp.value = '';
            renderEmployeeModalLogs();
        });

        modal.querySelector('#hrEmployeeForm')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            const editId = document.getElementById('hrEmpId').value.trim();
            const nameVal = document.getElementById('hrEmpName').value.trim();
            if (!nameVal) {
                alert(tHr('Please enter employee name.', '직원 성명을 입력해주세요.'));
                return;
            }
            const levelVal = document.getElementById('hrEmpLevel').value || 'Level C';
            const startDateVal = normalizeStartDate(document.getElementById('hrEmpStartDate').value);
            const active = getActiveEmployee();

            if (!editId && uiState.modalLogs.length === 0) {
                uiState.modalLogs.push({
                    log: `Employee ${nameVal} created in HR`,
                    user_id: active.login_id || 'admin',
                    date: formatAuDateTime()
                });
            }

            const payload = {
                card_id: document.getElementById('hrEmpCardId').value.trim() || generateNextEmployeeCardId(),
                category: 'Employee',
                card_type: document.getElementById('hrEmpCardType').value || HR_CARD_TYPES[0],
                name: nameVal,
                phone: document.getElementById('hrEmpPhone').value.trim(),
                fax: '',
                login_id: document.getElementById('hrEmpLoginId').value.trim(),
                login_password: document.getElementById('hrEmpPassword').value,
                is_admin: levelVal === 'Level A',
                role: levelVal,
                discounts: startDateVal ? { _emp_start_date: startDateVal } : {},
                discount_rate: 0,
                discount_note: levelVal,
                start_date: startDateVal,
                address_type: document.getElementById('hrEmpAddressType').value || 'Home',
                street: document.getElementById('hrEmpStreet').value.trim(),
                suburb: document.getElementById('hrEmpSuburb').value.trim().toUpperCase(),
                state: document.getElementById('hrEmpState').value.trim().toUpperCase() || 'NSW',
                postcode: document.getElementById('hrEmpPostcode').value.trim(),
                remark: document.getElementById('hrEmpRemark').value.trim(),
                ar_balance: 0,
                credit_term: 0,
                credit_limit: 0,
                credit: 0,
                abn: '',
                contact_name: document.getElementById('hrEmpContactName').value.trim(),
                contact_phone: document.getElementById('hrEmpContactPhone').value.trim(),
                email: document.getElementById('hrEmpEmail').value.trim(),
                web: '',
                status: document.getElementById('hrEmpStatus').value || 'Active',
                logs: uiState.modalLogs
            };

            try {
                await saveEmployeeCard(payload, editId || null);
                close();
                showToast(editId
                    ? tHr('✓ Employee HR card updated', '✓ 직원 정보가 수정되었습니다')
                    : tHr('✓ New employee registered', '✓ 신규 직원이 등록되었습니다'));
                renderHrModule();
            } catch (err) {
                alert(tHr('Failed to save employee: ', '직원 저장 실패: ') + (err.message || err));
            }
        });

        if (window.lucide) lucide.createIcons();
        return modal;
    }

    function renderEmployeeModalLogs() {
        const tbody = document.getElementById('hrEmpLogTableBody');
        if (!tbody) return;
        if (!uiState.modalLogs || uiState.modalLogs.length === 0) {
            tbody.innerHTML = `<tr><td colspan="3" style="text-align:center; color:var(--text-muted);">${tHr('No logs recorded yet.', '등록된 이력이 없습니다.')}</td></tr>`;
            return;
        }
        tbody.innerHTML = uiState.modalLogs.map(entry => `
            <tr>
                <td>${esc(entry.log)}</td>
                <td>${esc(entry.user_id)}</td>
                <td>${esc(entry.date)}</td>
            </tr>
        `).join('');
    }

    function openEmployeeModal(emp = null) {
        const modal = ensureEmployeeModal();
        const form = document.getElementById('hrEmployeeForm');
        if (form) form.reset();

        const pwInp = document.getElementById('hrEmpPassword');
        const pwBtn = document.getElementById('btnToggleHrEmpPw');
        if (pwInp) pwInp.type = 'password';
        if (pwBtn) pwBtn.textContent = 'Show Password';

        if (emp) {
            document.getElementById('hrEmpModalTitle').textContent = tHr('EDIT EMPLOYEE HR CARD', '직원 인사 카드 수정');
            document.getElementById('hrEmpCardIdBadge').textContent = emp.card_id || 'EM';
            document.getElementById('hrEmpId').value = emp.id || '';
            document.getElementById('hrEmpCardId').value = emp.card_id || '';
            const ctEl = document.getElementById('hrEmpCardType');
            if (ctEl) {
                if (emp.card_type && !Array.from(ctEl.options).some(o => o.value === emp.card_type)) {
                    const opt = document.createElement('option');
                    opt.value = emp.card_type;
                    opt.textContent = emp.card_type;
                    ctEl.appendChild(opt);
                }
                ctEl.value = emp.card_type || HR_CARD_TYPES[0];
            }
            document.getElementById('hrEmpName').value = emp.name || '';
            document.getElementById('hrEmpPhone').value = emp.phone || '';
            document.getElementById('hrEmpEmail').value = emp.email || '';
            document.getElementById('hrEmpLoginId').value = emp.login_id || '';
            document.getElementById('hrEmpPassword').value = emp.login_password || '';
            document.getElementById('hrEmpLevel').value = resolveEmployeeLevel(emp);
            const sd = getEmployeeStartDate(emp);
            document.getElementById('hrEmpStartDate').value = sd;
            document.getElementById('hrEmpTenureDisplay').value = sd ? formatEmploymentTenure(sd) : '';
            document.getElementById('hrEmpStatus').value = emp.status || 'Active';
            document.getElementById('hrEmpAddressType').value = emp.address_type || 'Home';
            document.getElementById('hrEmpStreet').value = emp.street || '';
            document.getElementById('hrEmpSuburb').value = emp.suburb || '';
            document.getElementById('hrEmpState').value = emp.state || 'NSW';
            document.getElementById('hrEmpPostcode').value = emp.postcode || '';
            document.getElementById('hrEmpContactName').value = emp.contact_name || '';
            document.getElementById('hrEmpContactPhone').value = emp.contact_phone || '';
            document.getElementById('hrEmpRemark').value = emp.remark || '';
            uiState.modalLogs = Array.isArray(emp.logs) ? [...emp.logs] : [];
        } else {
            const nextId = generateNextEmployeeCardId();
            document.getElementById('hrEmpModalTitle').textContent = tHr('NEW EMPLOYEE HR CARD', '신규 직원 등록');
            document.getElementById('hrEmpCardIdBadge').textContent = nextId;
            document.getElementById('hrEmpId').value = '';
            document.getElementById('hrEmpCardId').value = nextId;
            document.getElementById('hrEmpCardType').value = HR_CARD_TYPES[0];
            document.getElementById('hrEmpLevel').value = 'Level C';
            document.getElementById('hrEmpState').value = 'NSW';
            document.getElementById('hrEmpStatus').value = 'Active';
            document.getElementById('hrEmpStartDate').value = formatLocalYmd(new Date());
            document.getElementById('hrEmpTenureDisplay').value = formatEmploymentTenure(formatLocalYmd(new Date()));
            uiState.modalLogs = [];
        }

        renderEmployeeModalLogs();
        modal.classList.remove('hidden');
    }

    // ============================================================
    // 4. CSV Exports
    // ============================================================
    function exportAttendanceCsv(filteredRecords) {
        if (!filteredRecords || filteredRecords.length === 0) {
            alert(tHr('No attendance records to export.', '내보낼 출퇴근 기록이 없습니다.'));
            return;
        }
        const headers = ['Date', 'Card ID', 'Employee Name', 'Login ID', 'Clock In', 'Clock Out', 'Lunch (min)', 'Break (min)', 'Paid Duration', 'Paid Hours (Dec)', 'Std 7.60h Diff (hrs)', 'Status', 'Source', 'Note'];
        const rows = filteredRecords.map(r => {
            const lunchM = getRecordLunchMinutes(r);
            const brkM = getRecordBreakMinutes(r);
            const mins = r.clock_out ? calcWorkedMinutes(r.clock_in, r.clock_out, lunchM, brkM) : null;
            const diffDec = mins !== null ? ((mins - STANDARD_WORK_DAY_MINUTES) / 60).toFixed(2) : '';
            return [
                r.date,
                r.employee_card_id || '',
                r.employee_name || '',
                r.employee_login_id || '',
                r.clock_in || '',
                r.clock_out || '',
                lunchM,
                brkM,
                mins !== null ? formatDurationMinutes(mins) : '',
                mins !== null ? formatDecimalHours(mins) : '',
                diffDec,
                r.clock_out ? 'Completed' : 'Working',
                r.source || 'self',
                r.note || ''
            ];
        });
        const csv = '\uFEFF' + [headers, ...rows]
            .map(row => row.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))
            .join('\n');
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        const rangeSlug = (uiState.attFromDate || uiState.attToDate)
            ? `${uiState.attFromDate || 'start'}_to_${uiState.attToDate || 'end'}`
            : 'ALL';
        a.download = `GSWORLD_HR_Timesheet_${rangeSlug}.csv`;
        a.click();
        URL.revokeObjectURL(url);
    }

    function exportEmployeesCsv(employees) {
        if (!employees || employees.length === 0) {
            alert(tHr('No employee records to export.', '내보낼 직원 정보가 없습니다.'));
            return;
        }
        const headers = ['Card ID', 'Name', 'Department / Role', 'Permission Level', 'ERP Login ID', 'Start Date', 'Service Period', 'Phone', 'Email', 'Address', 'Emergency Contact', 'Emergency Phone', 'Status', 'Remark'];
        const rows = employees.map(e => {
            const sd = getEmployeeStartDate(e);
            const addr = [e.street, e.suburb, e.state, e.postcode].filter(Boolean).join(' ');
            return [
                e.card_id, e.name, e.card_type, resolveEmployeeLevel(e), e.login_id || '',
                sd, formatEmploymentTenure(sd), e.phone || '', e.email || '', addr,
                e.contact_name || '', e.contact_phone || '', e.status || 'Active', e.remark || ''
            ];
        });
        const csv = '\uFEFF' + [headers, ...rows]
            .map(row => row.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))
            .join('\n');
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `GSWORLD_HR_Employees_${formatLocalYmd(new Date())}.csv`;
        a.click();
        URL.revokeObjectURL(url);
    }

    // ============================================================
    // 5. CSS Styles Injection (Theme-Aware Light & Dark Glass)
    // ============================================================
    function ensureHrStyles() {
        if (document.getElementById('hrModuleDynamicStyles')) return;
        const style = document.createElement('style');
        style.id = 'hrModuleDynamicStyles';
        style.textContent = `
            .hr-clock-hero {
                display: grid;
                grid-template-columns: minmax(260px, 1.15fr) minmax(320px, 1.35fr);
                gap: 16px;
                padding: 18px 20px;
                border-radius: 16px;
                margin-bottom: 16px;
                background: linear-gradient(135deg, rgba(37, 99, 235, 0.08) 0%, rgba(16, 185, 129, 0.07) 100%);
                border: 1px solid rgba(59, 130, 246, 0.24);
                box-shadow: var(--shadow-sm);
            }
            [data-theme="dark-glass"] .hr-clock-hero {
                background: linear-gradient(135deg, rgba(37, 99, 235, 0.16) 0%, rgba(16, 185, 129, 0.12) 100%);
                border-color: rgba(96, 165, 250, 0.28);
            }
            @media (max-width: 960px) {
                .hr-clock-hero { grid-template-columns: 1fr; }
            }
            .hr-live-clock-time {
                font-family: 'JetBrains Mono', 'Consolas', monospace;
                font-size: 34px;
                font-weight: 800;
                letter-spacing: -0.02em;
                color: var(--text-primary);
                line-height: 1.08;
            }
            .hr-live-clock-date {
                font-size: 13px;
                font-weight: 700;
                color: var(--text-secondary);
                margin-top: 4px;
            }
            .hr-status-pill {
                display: inline-flex;
                align-items: center;
                gap: 6px;
                padding: 5px 12px;
                border-radius: 999px;
                font-size: 12px;
                font-weight: 800;
                margin-top: 10px;
            }
            .hr-status-pill.is-working {
                background: rgba(16, 185, 129, 0.16);
                color: #047857;
                border: 1px solid rgba(16, 185, 129, 0.42);
            }
            [data-theme="dark-glass"] .hr-status-pill.is-working { color: #34d399; }
            .hr-status-pill.is-done {
                background: rgba(37, 99, 235, 0.14);
                color: #1d4ed8;
                border: 1px solid rgba(59, 130, 246, 0.35);
            }
            [data-theme="dark-glass"] .hr-status-pill.is-done { color: #60a5fa; }
            .hr-status-pill.is-idle {
                background: rgba(148, 163, 184, 0.16);
                color: var(--text-secondary);
                border: 1px solid rgba(148, 163, 184, 0.35);
            }
            .hr-clock-controls {
                display: flex;
                flex-direction: column;
                justify-content: center;
                gap: 10px;
            }
            .hr-punch-btn-row {
                display: grid;
                grid-template-columns: 1fr 1fr;
                gap: 10px;
            }
            .hr-punch-btn {
                height: 48px;
                border-radius: 12px;
                border: none;
                font-size: 14px;
                font-weight: 800;
                cursor: pointer;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                gap: 8px;
                transition: transform 0.14s ease, box-shadow 0.15s ease, opacity 0.15s ease;
            }
            .hr-punch-btn:hover:not(:disabled) {
                transform: translateY(-1px);
            }
            .hr-punch-btn:disabled {
                opacity: 0.46;
                cursor: not-allowed;
            }
            .hr-punch-btn.btn-clock-in {
                background: linear-gradient(135deg, #10b981 0%, #059669 100%);
                color: #ffffff;
                box-shadow: 0 6px 16px rgba(5, 150, 105, 0.28);
            }
            .hr-punch-btn.btn-clock-out {
                background: linear-gradient(135deg, #f43f5e 0%, #e11d48 100%);
                color: #ffffff;
                box-shadow: 0 6px 16px rgba(225, 29, 72, 0.26);
            }
            .hr-quick-meta-row {
                display: flex;
                align-items: center;
                gap: 8px;
                flex-wrap: wrap;
            }
            .hr-quick-meta-row input[type="number"] {
                width: 82px;
                height: 36px;
                padding: 0 10px;
                border-radius: 9px;
                border: 1px solid var(--border-color);
                background: var(--bg-card);
                color: var(--text-primary);
                font-weight: 700;
                font-size: 12.5px;
            }
            .hr-quick-meta-row input[type="text"] {
                flex: 1;
                min-width: 160px;
                height: 36px;
                padding: 0 12px;
                border-radius: 9px;
                border: 1px solid var(--border-color);
                background: var(--bg-card);
                color: var(--text-primary);
                font-size: 12.5px;
            }
            .hr-subtabs {
                display: inline-flex;
                gap: 6px;
                padding: 4px;
                border-radius: 12px;
                background: rgba(148, 163, 184, 0.14);
                border: 1px solid var(--border-light);
                margin-bottom: 14px;
            }
            .hr-subtab-btn {
                border: none;
                background: transparent;
                color: var(--text-secondary);
                padding: 8px 16px;
                border-radius: 9px;
                font-size: 13px;
                font-weight: 800;
                cursor: pointer;
                display: inline-flex;
                align-items: center;
                gap: 7px;
                transition: all 0.15s ease;
            }
            .hr-subtab-btn.is-active {
                background: var(--primary);
                color: #ffffff;
                box-shadow: 0 3px 10px rgba(37, 99, 235, 0.26);
            }
            .hr-today-board {
                display: flex;
                flex-wrap: wrap;
                gap: 8px;
                margin-bottom: 14px;
            }
            .hr-today-chip {
                display: inline-flex;
                align-items: center;
                gap: 7px;
                padding: 6px 11px;
                border-radius: 10px;
                background: var(--bg-card);
                border: 1px solid var(--border-light);
                font-size: 12px;
                font-weight: 700;
                color: var(--text-primary);
            }
            .hr-today-dot {
                width: 8px;
                height: 8px;
                border-radius: 50%;
                flex-shrink: 0;
            }
            .hr-today-dot.working { background: #10b981; box-shadow: 0 0 0 3px rgba(16,185,129,0.22); }
            .hr-today-dot.done { background: #3b82f6; }
            .hr-today-dot.idle { background: #94a3b8; }
            .hr-summary-grid {
                display: grid;
                grid-template-columns: repeat(auto-fill, minmax(210px, 1fr));
                gap: 10px;
                margin-bottom: 14px;
            }
            .hr-emp-sum-card {
                padding: 11px 13px;
                border-radius: 11px;
                background: var(--bg-card);
                border: 1px solid var(--border-light);
                display: flex;
                flex-direction: column;
                gap: 4px;
            }
            .hr-period-bar {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 10px;
                flex-wrap: wrap;
                padding: 10px 12px;
                border-radius: 12px;
                background: rgba(148, 163, 184, 0.08);
                border: 1px solid var(--border-light);
                margin-bottom: 12px;
            }
            .hr-period-presets {
                display: inline-flex;
                align-items: center;
                gap: 5px;
                flex-wrap: wrap;
            }
            .hr-preset-btn {
                border: 1px solid var(--border-color);
                background: var(--bg-card);
                color: var(--text-secondary);
                padding: 6px 11px;
                border-radius: 8px;
                font-size: 12px;
                font-weight: 700;
                cursor: pointer;
                transition: all 0.14s ease;
                white-space: nowrap;
            }
            .hr-preset-btn:hover:not(.is-active) {
                border-color: var(--primary);
                color: var(--primary-light);
            }
            .hr-preset-btn.is-active {
                background: var(--primary);
                border-color: var(--primary);
                color: #ffffff;
                box-shadow: 0 2px 8px rgba(37, 99, 235, 0.25);
            }
            .hr-date-range-inputs {
                display: inline-flex;
                align-items: center;
                gap: 6px;
                flex-wrap: wrap;
            }
            .hr-date-range-inputs input[type="date"] {
                height: 34px;
                padding: 0 9px;
                border-radius: 8px;
                border: 1px solid var(--border-color);
                background: var(--bg-card);
                color: var(--text-primary);
                font-weight: 700;
                font-size: 12.5px;
            }
            .hr-geo-bar {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 8px;
                flex-wrap: wrap;
                padding: 8px 12px;
                border-radius: 10px;
                font-size: 12px;
                font-weight: 700;
            }
            .hr-geo-bar.is-ok {
                background: rgba(16, 185, 129, 0.13);
                border: 1px solid rgba(16, 185, 129, 0.35);
                color: #047857;
            }
            [data-theme="dark-glass"] .hr-geo-bar.is-ok { color: #34d399; }
            .hr-geo-bar.is-outside, .hr-geo-bar.is-denied {
                background: rgba(244, 63, 94, 0.12);
                border: 1px solid rgba(244, 63, 94, 0.35);
                color: #be123c;
            }
            [data-theme="dark-glass"] .hr-geo-bar.is-outside,
            [data-theme="dark-glass"] .hr-geo-bar.is-denied { color: #fda4af; }
            .hr-geo-bar.is-warn {
                background: rgba(245, 158, 11, 0.13);
                border: 1px solid rgba(245, 158, 11, 0.38);
                color: #b45309;
            }
            [data-theme="dark-glass"] .hr-geo-bar.is-warn { color: #fcd34d; }
            .hr-geo-bar.is-muted {
                background: rgba(148, 163, 184, 0.12);
                border: 1px solid rgba(148, 163, 184, 0.3);
                color: var(--text-secondary);
            }
        `;
        document.head.appendChild(style);
    }

    // ============================================================
    // 6. Main HR Tab Renderer
    // ============================================================
    function buildClockHeroHtml(activeEmp, allRecords, employees) {
        const now = new Date();
        const todayStr = now.toLocaleDateString('en-AU', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
            year: 'numeric'
        });
        const todayRecs = getMyTodayRecords(activeEmp);
        const workingRec = todayRecs.find(r => r.clock_in && !r.clock_out) || null;
        const latestDone = todayRecs.find(r => r.clock_in && r.clock_out) || null;

        let statusClass = 'is-idle';
        let statusText = tHr('Not Clocked In Today', '오늘 출근 전');
        if (workingRec) {
            statusClass = 'is-working';
            const nowHm = formatLocalHm(now);
            const lunchPassed = calcStandardLunchOverlapMinutes(workingRec.clock_in, nowHm);
            const elapsedExclLunch = calcWorkedMinutes(workingRec.clock_in, nowHm, lunchPassed, 0);
            statusText = tHr(
                `🟢 Working since ${workingRec.clock_in} · Elapsed ${formatDurationMinutes(elapsedExclLunch)} (12–13 Lunch excl.)`,
                `🟢 근무 중 · 출근 ${workingRec.clock_in} · 경과 ${formatDurationMinutes(elapsedExclLunch)} (점심 12~13시 제외)`
            );
        } else if (latestDone) {
            statusClass = 'is-done';
            const netMin = calcRecordWorkedMinutes(latestDone);
            statusText = tHr(
                `✅ Clocked Out · ${latestDone.clock_in} – ${latestDone.clock_out} · Paid ${formatDurationMinutes(netMin)} (${formatDecimalHours(netMin)}h)`,
                `✅ 퇴근 완료 · ${latestDone.clock_in} ~ ${latestDone.clock_out} · 급여시간 ${formatDurationMinutes(netMin)} (${formatDecimalHours(netMin)}h)`
            );
        }

        const currentLunch = workingRec ? getRecordLunchMinutes(workingRec) : (latestDone ? getRecordLunchMinutes(latestDone) : uiState.quickLunchMin);
        const currentBreak = workingRec ? getRecordBreakMinutes(workingRec) : (latestDone ? getRecordBreakMinutes(latestDone) : uiState.quickBreakMin);
        const currentNote = workingRec ? (workingRec.note || '') : (latestDone ? (latestDone.note || '') : uiState.quickNote);

        // Today's live staff status board for Managers/Admin
        let todayBoardHtml = '';
        if (isHrManagerView(activeEmp) && employees.length > 0) {
            const todayYmd = formatLocalYmd(now);
            const activeStaff = employees.filter(e => (e.status || 'Active') !== 'Inactive');
            const chips = activeStaff.map(e => {
                const recs = allRecords.filter(r => r.date === todayYmd && isSameEmployeeRecord(r, e));
                const openR = recs.find(r => r.clock_in && !r.clock_out);
                const doneR = recs.find(r => r.clock_in && r.clock_out);
                let dotCls = 'idle';
                let meta = tHr('Not In', '미출근');
                if (openR) {
                    dotCls = 'working';
                    meta = `${openR.clock_in} ~`;
                } else if (doneR) {
                    dotCls = 'done';
                    meta = `${doneR.clock_in}–${doneR.clock_out}`;
                }
                return `
                    <div class="hr-today-chip" title="${esc(e.name)} (${esc(e.card_type || '')})">
                        <span class="hr-today-dot ${dotCls}"></span>
                        <span>${esc(e.name)}</span>
                        <span class="mono" style="font-size:11px; color:var(--text-muted);">${esc(meta)}</span>
                    </div>
                `;
            }).join('');
            todayBoardHtml = `
                <div style="margin-bottom:14px;">
                    <div style="font-size:11.5px; font-weight:800; color:var(--text-muted); margin-bottom:6px; text-transform:uppercase; letter-spacing:0.04em;">
                        ${tHr("Today's Team Attendance Live Status", '오늘 직원 출퇴근 실시간 현황')}
                    </div>
                    <div class="hr-today-board">${chips}</div>
                </div>
            `;
        }

        const canEditTimes = isHrTimesheetEditor(activeEmp);
        const geoCfg = loadGeofenceConfig();
        const gs = uiState.geoState || {};
        const geoEnforced = Boolean(geoCfg.enabled);
        const geoConfigured = geoCfg.lat !== null && geoCfg.lng !== null;
        const geoAllowsPunch = !geoEnforced || (geoConfigured && gs.status === 'ok');

        let geoBarCls = 'is-muted';
        let geoBarText = '';
        if (!geoEnforced) {
            geoBarCls = 'is-muted';
            geoBarText = `📍 ${tHr('Factory GPS restriction is OFF', '공장 위치(GPS) 제한 꺼짐')}`;
        } else if (!geoConfigured) {
            geoBarCls = 'is-warn';
            geoBarText = `⚠️ ${tHr('Factory GPS not set — Set Factory Location to enable 1km Clock In/Out', '공장 GPS 미설정 — 관리자가 공장 위치를 설정해야 1km 반경 출/퇴근이 활성화됩니다')}`;
        } else if (gs.status === 'checking' || gs.status === 'idle') {
            geoBarCls = 'is-warn';
            geoBarText = `⏳ ${tHr(`Verifying GPS location (${geoCfg.name} · ${formatDistanceLabel(geoCfg.radius_m)} radius)...`, `현재 GPS 위치 확인 중 (${geoCfg.name} · 반경 ${formatDistanceLabel(geoCfg.radius_m)})...`)}`;
        } else if (gs.status === 'ok') {
            geoBarCls = 'is-ok';
            geoBarText = `📍 ${tHr(
                `Within Factory Zone · ${formatDistanceLabel(gs.distanceM)} from ${geoCfg.name} (Limit: ${formatDistanceLabel(geoCfg.radius_m)})`,
                `공장 반경 이내 확인 · ${geoCfg.name}에서 ${formatDistanceLabel(gs.distanceM)} (허용: ${formatDistanceLabel(geoCfg.radius_m)})`
            )}`;
        } else if (gs.status === 'outside') {
            geoBarCls = 'is-outside';
            geoBarText = `🚫 ${tHr(
                `Outside Factory Zone · ${formatDistanceLabel(gs.distanceM)} away (Must be within ${formatDistanceLabel(geoCfg.radius_m)})`,
                `공장 반경 이탈 · ${formatDistanceLabel(gs.distanceM)} 거리 (반경 ${formatDistanceLabel(geoCfg.radius_m)} 이내만 가능)`
            )}`;
        } else {
            geoBarCls = 'is-denied';
            geoBarText = `⚠️ ${esc(gs.errorMsg || tHr('GPS location unavailable', 'GPS 위치를 확인할 수 없습니다'))}`;
        }

        return `
            <section class="hr-clock-hero">
                <div>
                    <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:6px;">
                        <span class="badge badge-primary" style="font-weight:800;">${esc(activeEmp.level || activeEmp.role || 'Staff')}</span>
                        <strong style="font-size:14.5px; color:var(--text-primary);">${esc(activeEmp.name || activeEmp.login_id)}</strong>
                        ${activeEmp.card_id ? `<span class="mono" style="font-size:12px; color:var(--text-muted);">(${esc(activeEmp.card_id)})</span>` : ''}
                    </div>
                    <div class="hr-live-clock-time" id="hrLiveClockDisplay">${formatLocalHms(now)}</div>
                    <div class="hr-live-clock-date">${esc(todayStr)}</div>
                    <div class="hr-status-pill ${statusClass}" id="hrLiveStatusPill">${statusText}</div>
                </div>

                <div class="hr-clock-controls">
                    <div class="hr-geo-bar ${geoBarCls}">
                        <span>${geoBarText}</span>
                        <div style="display:flex; align-items:center; gap:6px;">
                            ${geoEnforced && geoConfigured ? `
                                <button type="button" class="btn-mini" id="btnHrRecheckGeo" style="font-weight:700;">
                                    🔄 ${tHr('Recheck GPS', '위치 재확인')}
                                </button>
                            ` : ''}
                            ${canEditTimes ? `
                                <button type="button" class="btn-mini" id="btnHrOpenGeoSettings" style="font-weight:700;">
                                    ⚙️ ${tHr('Factory GPS', '공장 위치 설정')}
                                </button>
                            ` : ''}
                        </div>
                    </div>
                    <div class="hr-punch-btn-row">
                        <button type="button" class="hr-punch-btn btn-clock-in" id="btnHrClockIn" ${(workingRec || !geoAllowsPunch) ? 'disabled' : ''}>
                            <i data-lucide="log-in" style="width:18px; height:18px;"></i>
                            <span>${latestDone && !workingRec ? tHr('Clock In (New Shift)', '재출근 기록') : tHr('Clock In', '출근 기록')}</span>
                        </button>
                        <button type="button" class="hr-punch-btn btn-clock-out" id="btnHrClockOut" ${(!workingRec || !geoAllowsPunch) ? 'disabled' : ''}>
                            <i data-lucide="log-out" style="width:18px; height:18px;"></i>
                            <span>${tHr('Clock Out', '퇴근 기록')}</span>
                        </button>
                    </div>
                    <div class="hr-quick-meta-row">
                        <label for="hrQuickLunchMin" style="font-size:12px; font-weight:700; color:var(--text-secondary); white-space:nowrap;" title="Unpaid Lunch (12:00~13:00 = 60m)">
                            ${tHr('Lunch (m):', '점심(분):')}
                        </label>
                        <input type="number" id="hrQuickLunchMin" min="0" max="240" step="5" value="${esc(currentLunch)}" style="width:68px;" ${canEditTimes ? '' : 'disabled'} title="${canEditTimes ? 'Unpaid lunch time (default 60m, 12:00–13:00)' : 'Editable by Level C+ managers only'}">
                        <label for="hrQuickBreakMin" style="font-size:12px; font-weight:700; color:var(--text-secondary); white-space:nowrap;" title="Daily Break (default 24m)">
                            ${tHr('Break (m):', '휴게(분):')}
                        </label>
                        <input type="number" id="hrQuickBreakMin" min="0" max="240" step="1" value="${esc(currentBreak)}" style="width:68px;" ${canEditTimes ? '' : 'disabled'} title="${canEditTimes ? 'Break time (default 24m)' : 'Editable by Level C+ managers only'}">
                        <input type="text" id="hrQuickNote" value="${esc(currentNote)}" placeholder="${tHr("Today's work note (optional)...", '오늘 근무 메모 (선택)...')}">
                        <button type="button" class="btn btn-secondary" id="btnHrSaveQuickNote" style="height:36px; padding:0 12px; font-size:12px; white-space:nowrap;">
                            ${tHr('Save Note', '메모 저장')}
                        </button>
                    </div>
                    <div style="font-size:11.5px; color:var(--text-muted); font-weight:600;">
                        ℹ️ ${tHr(
                            'Standard Workday: 7h 36m (7.60h) · Unpaid Lunch: 60m (12:00–13:00) · Break: 24m · Time editing: Level C+ only',
                            '기본 근무기준: 1일 7시간 36분 (7.60h) · 점심 60분(12:00~13:00, 급여제외) · 휴게 24분 · 시간 편집: Level C 이상 관리자'
                        )}
                    </div>
                </div>
            </section>
            ${todayBoardHtml}
        `;
    }

    function getFilteredAttendanceRecords(allRecords, activeEmp) {
        const managerView = isHrManagerView(activeEmp);
        const q = (uiState.attSearch || '').trim().toLowerCase();
        const fromYmd = String(uiState.attFromDate || '').trim();
        const toYmd = String(uiState.attToDate || '').trim();
        return (allRecords || []).filter(r => {
            if (!r) return false;
            if (!managerView && !isSameEmployeeRecord(r, activeEmp)) return false;
            const recDate = String(r.date || '').trim();
            if (fromYmd && (!recDate || recDate < fromYmd)) return false;
            if (toYmd && (!recDate || recDate > toYmd)) return false;
            if (managerView && uiState.attEmpFilter !== 'ALL') {
                const matchKey = String(r.employee_card_id || r.employee_login_id || r.employee_name || '').trim().toLowerCase();
                if (matchKey !== uiState.attEmpFilter) return false;
            }
            if (uiState.attStatusFilter === 'working' && r.clock_out) return false;
            if (uiState.attStatusFilter === 'completed' && !r.clock_out) return false;
            if (q) {
                const hay = [r.date, r.employee_name, r.employee_card_id, r.employee_login_id, r.note].filter(Boolean).join(' ').toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });
    }

    function buildAttendanceTabHtml(activeEmp, allRecords, employees) {
        const adminMode = isHrAdmin(activeEmp);
        const managerView = isHrManagerView(activeEmp);
        const filtered = getFilteredAttendanceRecords(allRecords, activeEmp);

        const uniqueDays = new Set(filtered.map(r => r.date).filter(Boolean)).size;
        let totalWorkedMin = 0;
        let completedShifts = 0;
        filtered.forEach(r => {
            if (r.clock_in && r.clock_out) {
                const m = calcRecordWorkedMinutes(r);
                if (m !== null) {
                    totalWorkedMin += m;
                    completedShifts += 1;
                }
            }
        });
        const avgMinPerShift = completedShifts > 0 ? Math.round(totalWorkedMin / completedShifts) : 0;

        const todayYmd = formatLocalYmd(new Date());
        const workingNowCount = allRecords.filter(r => r.date === todayYmd && r.clock_in && !r.clock_out).length;

        // Per-employee monthly summary for Managers when viewing ALL staff
        let empSummaryHtml = '';
        if (managerView && uiState.attEmpFilter === 'ALL' && filtered.length > 0) {
            const byEmp = new Map();
            filtered.forEach(r => {
                const key = String(r.employee_card_id || r.employee_login_id || r.employee_name || 'unknown').trim().toLowerCase();
                if (!byEmp.has(key)) {
                    byEmp.set(key, {
                        name: r.employee_name || r.employee_login_id || 'Staff',
                        cardId: r.employee_card_id || '',
                        days: new Set(),
                        totalMin: 0,
                        openCount: 0
                    });
                }
                const entry = byEmp.get(key);
                if (r.date) entry.days.add(r.date);
                if (r.clock_in && r.clock_out) {
                    const m = calcRecordWorkedMinutes(r);
                    if (m !== null) entry.totalMin += m;
                } else if (r.clock_in) {
                    entry.openCount += 1;
                }
            });

            const periodLabel = getActivePeriodLabel();
            empSummaryHtml = `
                <div style="margin-bottom:14px;">
                    <div style="font-size:12px; font-weight:800; color:var(--text-secondary); margin-bottom:7px;">
                        📊 ${tHr(`Period Paid Hours Summary (${periodLabel} · Std 7.60h/day)`, `기간별 직원 급여 근무시간 집계 (${periodLabel} · 1일 7.60h 기준)`)}
                    </div>
                    <div class="hr-summary-grid">
                        ${Array.from(byEmp.values()).map(s => `
                            <div class="hr-emp-sum-card">
                                <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
                                    <strong style="font-size:13px; color:var(--text-primary);">${esc(s.name)}</strong>
                                    ${s.openCount > 0 ? `<span class="badge badge-success">Working</span>` : ''}
                                </div>
                                <div style="display:flex; justify-content:space-between; align-items:baseline; margin-top:2px;">
                                    <span style="font-size:12px; color:var(--text-muted);">${s.days.size} ${tHr('days', '일')} (Std ${(s.days.size * 7.6).toFixed(1)}h)</span>
                                    <strong class="mono" style="font-size:14.5px; color:var(--primary-light);">${formatDurationMinutes(s.totalMin)} <small style="font-size:11px; opacity:0.8;">(${formatDecimalHours(s.totalMin)}h)</small></strong>
                                </div>
                            </div>
                        `).join('')}
                    </div>
                </div>
            `;
        }

        // Employee filter options (Manager/Admin)
        const empFilterOptions = (() => {
            const seen = new Set();
            const list = [];
            employees.forEach(e => {
                const k = getEmployeeMatchKey(e);
                if (k && !seen.has(k)) {
                    seen.add(k);
                    list.push({ key: k, label: `${e.name}${e.card_id ? ` (${e.card_id})` : ''}` });
                }
            });
            allRecords.forEach(r => {
                const k = String(r.employee_card_id || r.employee_login_id || r.employee_name || '').trim().toLowerCase();
                if (k && !seen.has(k)) {
                    seen.add(k);
                    list.push({ key: k, label: r.employee_name || r.employee_login_id || k });
                }
            });
            return list;
        })();

        const canEditTimes = isHrTimesheetEditor(activeEmp);
        const rowsHtml = filtered.length === 0
            ? `<tr><td colspan="11" style="text-align:center; padding:28px; color:var(--text-muted);">${tHr('No attendance records found for this period. Click "Clock In" above to start recording.', '해당 기간의 출퇴근 기록이 없습니다. 상단 "출근 기록" 버튼을 눌러 기록을 시작하세요.')}</td></tr>`
            : filtered.map(r => {
                const isWorking = Boolean(r.clock_in && !r.clock_out);
                const lunchM = getRecordLunchMinutes(r);
                const brkM = getRecordBreakMinutes(r);
                const mins = r.clock_out ? calcWorkedMinutes(r.clock_in, r.clock_out, lunchM, brkM) : null;
                const variance = mins !== null ? formatSignedVarianceHours(mins) : null;
                const canEdit = canEditTimes;
                const canDelete = adminMode;
                const inDistBadge = (r.clock_in_distance_m !== null && r.clock_in_distance_m !== undefined)
                    ? `<small style="display:block; font-size:10px; color:var(--text-muted); font-weight:600;">📍${formatDistanceLabel(r.clock_in_distance_m)}</small>` : '';
                const outDistBadge = (r.clock_out_distance_m !== null && r.clock_out_distance_m !== undefined)
                    ? `<small style="display:block; font-size:10px; color:var(--text-muted); font-weight:600;">📍${formatDistanceLabel(r.clock_out_distance_m)}</small>` : '';
                return `
                    <tr>
                        <td class="mono" style="font-weight:700;">${esc(r.date)}</td>
                        <td>
                            <strong style="color:var(--text-primary);">${esc(r.employee_name || '-')}</strong>
                            ${r.employee_card_id ? `<small style="color:var(--text-muted); display:block;">${esc(r.employee_card_id)}</small>` : ''}
                        </td>
                        <td class="text-center">
                            ${isWorking
                                ? `<span class="badge badge-success">● ${tHr('Working', '근무 중')}</span>`
                                : `<span class="badge badge-primary">${tHr('Completed', '퇴근 완료')}</span>`}
                            ${r.source === 'manual' ? `<span class="badge badge-others" style="margin-left:3px;">Manual</span>` : ''}
                        </td>
                        <td class="text-center mono" style="font-weight:800; color:#059669;">${esc(r.clock_in || '-')}${inDistBadge}</td>
                        <td class="text-center mono" style="font-weight:800; color:${r.clock_out ? '#e11d48' : 'var(--text-muted)'};">${esc(r.clock_out || '-')}${outDistBadge}</td>
                        <td class="text-center mono" style="color:var(--text-secondary);">${lunchM}m</td>
                        <td class="text-center mono" style="color:var(--text-secondary);">${brkM}m</td>
                        <td class="text-center mono" style="font-weight:800; color:var(--primary-light);">
                            ${mins !== null ? `${formatDurationMinutes(mins)}<small style="display:block; font-size:10.5px; color:var(--text-muted);">(${formatDecimalHours(mins)}h)</small>` : '-'}
                        </td>
                        <td class="text-center">
                            ${variance ? `<span class="badge ${variance.cls} mono">${esc(variance.text)}</span>` : '-'}
                        </td>
                        <td style="max-width:200px; font-size:12px; color:var(--text-secondary);">${esc(r.note || '-')}</td>
                        <td class="text-right">
                            <div class="row-actions">
                                ${canEdit ? `
                                    <button type="button" class="btn-row edit btn-hr-edit-att" data-att-id="${esc(r.id)}" title="${tHr('Edit Record', '기록 수정')}">
                                        <i data-lucide="pencil"></i>
                                    </button>
                                ` : ''}
                                ${canDelete ? `
                                    <button type="button" class="btn-row delete btn-hr-del-att" data-att-id="${esc(r.id)}" title="${tHr('Delete Record', '기록 삭제')}">
                                        <i data-lucide="trash-2"></i>
                                    </button>
                                ` : ''}
                            </div>
                        </td>
                    </tr>
                `;
            }).join('');

        return `
            <div class="sched-kpi-strip" style="margin-bottom:14px;">
                <div class="sched-kpi-pill">
                    <span>📅 ${tHr('Days Worked', '근무 일수')}</span>
                    <strong style="color:var(--primary-light);">${uniqueDays} ${tHr('days', '일')}</strong>
                </div>
                <div class="sched-kpi-pill">
                    <span>⏱️ ${tHr('Total Paid Hours', '총 급여 근무시간')}</span>
                    <strong style="color:var(--emerald);">${formatDurationMinutes(totalWorkedMin)} <small style="font-size:11px; opacity:0.8;">(${formatDecimalHours(totalWorkedMin)}h)</small></strong>
                </div>
                <div class="sched-kpi-pill">
                    <span>📈 ${tHr('Avg / Shift (Std 7.60h)', '평균 근무 (기준 7.60h)')}</span>
                    <strong>${formatDurationMinutes(avgMinPerShift)} <small style="font-size:11px; opacity:0.8;">(${formatDecimalHours(avgMinPerShift)}h)</small></strong>
                </div>
                <div class="sched-kpi-pill">
                    <span>🟢 ${tHr('Working Now (Today)', '현재 근무 중 (오늘)')}</span>
                    <strong style="color:#10b981;">${workingNowCount}</strong>
                </div>
            </div>

            ${empSummaryHtml}

            <section class="panel-card">
                <div class="hr-period-bar">
                    <div class="hr-period-presets">
                        ${[
                            { key: 'today',      label: tHr('Today', '오늘') },
                            { key: 'this-week',  label: tHr('This Week', '이번 주') },
                            { key: 'last-week',  label: tHr('Last Week', '지난 주') },
                            { key: 'fortnight',  label: tHr('Fortnight (2W)', '2주 (격주)') },
                            { key: 'this-month', label: tHr('This Month', '이번 달') },
                            { key: 'last-month', label: tHr('Last Month', '지난 달') },
                            { key: 'all',        label: tHr('All Dates', '전체 기간') }
                        ].map(p => `
                            <button type="button" class="hr-preset-btn ${uiState.attPeriodPreset === p.key ? 'is-active' : ''}" data-hr-period="${p.key}">
                                ${p.label}
                            </button>
                        `).join('')}
                    </div>
                    <div class="hr-date-range-inputs">
                        <span style="font-size:12px; font-weight:700; color:var(--text-muted);">${tHr('Period:', '기간:')}</span>
                        <input type="date" id="hrAttFromDate" value="${esc(uiState.attFromDate)}" title="${tHr('Start Date', '조회 시작일')}">
                        <span style="font-weight:800; color:var(--text-muted);">~</span>
                        <input type="date" id="hrAttToDate" value="${esc(uiState.attToDate)}" title="${tHr('End Date', '조회 종료일')}">
                    </div>
                </div>

                <div style="display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap; margin-bottom:12px;">
                    <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                        ${managerView ? `
                            <select id="hrAttEmpFilter" style="height:36px; padding:0 10px; border-radius:9px; border:1px solid var(--border-color); background:var(--bg-card); color:var(--text-primary); font-weight:600;">
                                <option value="ALL">${tHr('All Employees', '전체 직원')}</option>
                                ${empFilterOptions.map(o => `<option value="${esc(o.key)}" ${uiState.attEmpFilter === o.key ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}
                            </select>
                        ` : ''}
                        <select id="hrAttStatusFilter" style="height:36px; padding:0 10px; border-radius:9px; border:1px solid var(--border-color); background:var(--bg-card); color:var(--text-primary); font-weight:600;">
                            <option value="ALL" ${uiState.attStatusFilter === 'ALL' ? 'selected' : ''}>${tHr('All Status', '전체 상태')}</option>
                            <option value="working" ${uiState.attStatusFilter === 'working' ? 'selected' : ''}>${tHr('Working', '근무 중')}</option>
                            <option value="completed" ${uiState.attStatusFilter === 'completed' ? 'selected' : ''}>${tHr('Completed', '퇴근 완료')}</option>
                        </select>
                        <input type="text" id="hrAttSearchInput" value="${esc(uiState.attSearch)}" placeholder="${tHr('Search name, note...', '이름, 메모 검색...')}" style="height:36px; min-width:190px; padding:0 12px; border-radius:9px; border:1px solid var(--border-color); background:var(--bg-card); color:var(--text-primary);">
                    </div>
                    <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                        <button type="button" class="btn btn-secondary" id="btnHrExportAttCsv">
                            <i data-lucide="download"></i> ${tHr('Export CSV', 'CSV 내보내기')}
                        </button>
                        ${canEditTimes ? `
                            <button type="button" class="btn btn-primary" id="btnHrAddManualAtt">
                                <i data-lucide="plus"></i> ${tHr('+ Manual Record', '+ 수동 기록 추가')}
                            </button>
                        ` : ''}
                    </div>
                </div>

                <div class="table-container">
                    <table class="data-table">
                        <thead>
                            <tr>
                                <th style="width:105px;">${tHr('Date', '날짜')}</th>
                                <th style="width:170px;">${tHr('Employee', '직원')}</th>
                                <th class="text-center" style="width:120px;">${tHr('Status', '상태')}</th>
                                <th class="text-center" style="width:85px;">${tHr('Clock In', '출근')}</th>
                                <th class="text-center" style="width:85px;">${tHr('Clock Out', '퇴근')}</th>
                                <th class="text-center" style="width:72px;" title="Unpaid Lunch (12:00~13:00)">${tHr('Lunch', '점심')}</th>
                                <th class="text-center" style="width:72px;" title="Break Time (Default 24m)">${tHr('Break', '휴게')}</th>
                                <th class="text-center" style="width:100px;">${tHr('Paid Hours', '급여시간')}</th>
                                <th class="text-center" style="width:92px;" title="Standard Daily Target: 7.60h (7h 36m)">${tHr('vs 7.6h', '기준대비')}</th>
                                <th>${tHr('Work Note', '근무 메모')}</th>
                                <th class="text-right" style="width:82px;">${tHr('Action', '관리')}</th>
                            </tr>
                        </thead>
                        <tbody>${rowsHtml}</tbody>
                    </table>
                </div>
            </section>
        `;
    }

    function buildStaffTabHtml(activeEmp, employees) {
        const adminMode = isHrAdmin(activeEmp);

        // Non-admin view: Clean personal staff profile card (no exposure of other employees' passwords)
        if (!adminMode) {
            const myCard = employees.find(e => isSameEmployeeRecord({
                employee_card_id: e.card_id,
                employee_login_id: e.login_id,
                employee_name: e.name
            }, activeEmp)) || null;
            const sd = myCard ? getEmployeeStartDate(myCard) : '';
            const addr = myCard ? [myCard.street, myCard.suburb, myCard.state, myCard.postcode].filter(Boolean).join(' ') : '-';
            return `
                <section class="panel-card" style="max-width:760px;">
                    <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:14px;">
                        <div>
                            <h3 class="card-title" style="margin:0;">👤 ${tHr('My Staff Profile & ERP Account', '내 직원 정보 및 ERP 계정')}</h3>
                            <small style="color:var(--text-muted);">${tHr('Full staff directory & ERP password management is restricted to Level A (Admin).', '전체 직원 인사정보 및 ERP 비밀번호 관리는 관리자(Level A)만 가능합니다.')}</small>
                        </div>
                        <span class="badge badge-primary" style="font-weight:800;">${esc(activeEmp.level || activeEmp.role || 'Staff')}</span>
                    </div>
                    <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px; font-size:13px;">
                        <div><small style="color:var(--text-muted); display:block;">${tHr('Full Name', '성명')}</small><strong>${esc(myCard?.name || activeEmp.name || '-')}</strong></div>
                        <div><small style="color:var(--text-muted); display:block;">Card ID</small><strong class="mono">${esc(myCard?.card_id || activeEmp.card_id || '-')}</strong></div>
                        <div><small style="color:var(--text-muted); display:block;">${tHr('Department / Role', '부서 / 직무')}</small><strong>${esc(myCard?.card_type || activeEmp.role_label || '-')}</strong></div>
                        <div><small style="color:var(--text-muted); display:block;">ERP Login ID</small><strong class="mono">${esc(myCard?.login_id || activeEmp.login_id || '-')}</strong></div>
                        <div><small style="color:var(--text-muted); display:block;">${tHr('Start Date', '근무시작일')}</small><strong>${esc(sd || '-')}</strong></div>
                        <div><small style="color:var(--text-muted); display:block;">${tHr('Service Period', '근무년월')}</small><strong>${esc(formatEmploymentTenure(sd))}</strong></div>
                        <div><small style="color:var(--text-muted); display:block;">${tHr('Phone', '연락처')}</small><strong>${esc(myCard?.phone || '-')}</strong></div>
                        <div><small style="color:var(--text-muted); display:block;">E-Mail</small><strong>${esc(myCard?.email || '-')}</strong></div>
                        <div style="grid-column:1 / -1;"><small style="color:var(--text-muted); display:block;">${tHr('Address', '주소')}</small><strong>${esc(addr || '-')}</strong></div>
                    </div>
                </section>
            `;
        }

        const q = (uiState.staffSearch || '').trim().toLowerCase();
        const filtered = employees.filter(e => {
            if (!e) return false;
            if (uiState.staffDeptFilter !== 'ALL' && e.card_type !== uiState.staffDeptFilter) return false;
            if (uiState.staffLevelFilter !== 'ALL' && resolveEmployeeLevel(e) !== uiState.staffLevelFilter) return false;
            if (uiState.staffStatusFilter !== 'ALL' && (e.status || 'Active') !== uiState.staffStatusFilter) return false;
            if (q) {
                const hay = [e.card_id, e.name, e.login_id, e.card_type, e.phone, e.email, e.suburb, e.remark].filter(Boolean).join(' ').toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });

        const activeCount = employees.filter(e => (e.status || 'Active') !== 'Inactive').length;
        const inactiveCount = employees.length - activeCount;
        const adminCount = employees.filter(e => resolveEmployeeLevel(e) === 'Level A').length;

        const rowsHtml = filtered.length === 0
            ? `<tr><td colspan="9" style="text-align:center; padding:28px; color:var(--text-muted);">${tHr('No employees match the current filter.', '조건에 맞는 직원이 없습니다.')}</td></tr>`
            : filtered.map(e => {
                const lv = resolveEmployeeLevel(e);
                const lvStyle = getLevelStyle(lv);
                const sd = getEmployeeStartDate(e);
                const tenure = formatEmploymentTenure(sd);
                const isInactive = (e.status || 'Active') === 'Inactive';
                return `
                    <tr data-emp-id="${esc(e.id)}" style="${isInactive ? 'opacity:0.65;' : ''} cursor:pointer;">
                        <td class="mono" style="font-weight:700; color:var(--primary-light);">${esc(e.card_id || '-')}</td>
                        <td>
                            <strong style="color:var(--text-primary);">${esc(e.name || '-')}</strong>
                            <small style="color:var(--text-muted); display:block;">${esc(e.card_type || '-')}</small>
                        </td>
                        <td class="text-center">
                            <span class="badge" style="background:${lvStyle.bg}; color:${lvStyle.fg}; border:1px solid ${lvStyle.fg}33; font-weight:800;">${esc(lv)}</span>
                        </td>
                        <td class="mono" style="font-weight:700;">
                            ${esc(e.login_id || '-')}
                            ${e.login_password ? `<small style="color:#059669; display:block; font-weight:600;">✓ PW Set</small>` : `<small style="color:#d97706; display:block;">No PW</small>`}
                        </td>
                        <td>
                            <div>${esc(e.phone || e.contact_phone || '-')}</div>
                            <small style="color:var(--text-muted);">${esc(e.email || '-')}</small>
                        </td>
                        <td class="text-center mono" style="font-weight:600;">${esc(sd || '-')}</td>
                        <td class="text-center">
                            <span class="badge" style="${sd ? 'background:#ecfdf5; color:#047857; border:1px solid #a7f3d0;' : 'background:#f1f5f9; color:#64748b; border:1px solid #e2e8f0;'} font-weight:700;">
                                ${esc(tenure)}
                            </span>
                        </td>
                        <td class="text-center">
                            <span class="badge ${isInactive ? 'badge-danger' : 'badge-success'}">${esc(e.status || 'Active')}</span>
                        </td>
                        <td class="text-right">
                            <div class="row-actions">
                                <button type="button" class="btn-row edit btn-hr-edit-emp" data-emp-id="${esc(e.id)}" title="${tHr('Edit Employee', '직원 수정')}">
                                    <i data-lucide="pencil"></i>
                                </button>
                                <button type="button" class="btn-row delete btn-hr-del-emp" data-emp-id="${esc(e.id)}" title="${tHr('Delete Employee', '직원 삭제')}">
                                    <i data-lucide="trash-2"></i>
                                </button>
                            </div>
                        </td>
                    </tr>
                `;
            }).join('');

        return `
            <div class="sched-kpi-strip" style="margin-bottom:14px;">
                <div class="sched-kpi-pill">
                    <span>👥 ${tHr('Total Staff', '전체 직원')}</span>
                    <strong style="color:var(--primary-light);">${employees.length}</strong>
                </div>
                <div class="sched-kpi-pill">
                    <span>✅ ${tHr('Active', '재직 중')}</span>
                    <strong style="color:var(--emerald);">${activeCount}</strong>
                </div>
                <div class="sched-kpi-pill">
                    <span>🛡️ ${tHr('Level A (Admin)', '최고관리자 (Level A)')}</span>
                    <strong style="color:#2563eb;">${adminCount}</strong>
                </div>
                <div class="sched-kpi-pill">
                    <span>⏸️ ${tHr('Inactive', '퇴사 / 비활성')}</span>
                    <strong style="color:var(--text-muted);">${inactiveCount}</strong>
                </div>
            </div>

            <section class="panel-card">
                <div style="display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap; margin-bottom:12px;">
                    <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                        <input type="text" id="hrStaffSearchInput" value="${esc(uiState.staffSearch)}" placeholder="${tHr('Search name, Card ID, ERP ID, phone...', '이름, 카드번호, ERP ID, 연락처 검색...')}" style="height:36px; min-width:220px; padding:0 12px; border-radius:9px; border:1px solid var(--border-color); background:var(--bg-card); color:var(--text-primary);">
                        <select id="hrStaffDeptFilter" style="height:36px; padding:0 10px; border-radius:9px; border:1px solid var(--border-color); background:var(--bg-card); color:var(--text-primary); font-weight:600;">
                            <option value="ALL">${tHr('All Departments', '전체 부서/직무')}</option>
                            ${HR_CARD_TYPES.map(ct => `<option value="${esc(ct)}" ${uiState.staffDeptFilter === ct ? 'selected' : ''}>${esc(ct)}</option>`).join('')}
                        </select>
                        <select id="hrStaffLevelFilter" style="height:36px; padding:0 10px; border-radius:9px; border:1px solid var(--border-color); background:var(--bg-card); color:var(--text-primary); font-weight:600;">
                            <option value="ALL">${tHr('All Levels', '전체 권한 등급')}</option>
                            ${VALID_LEVELS.map(lv => `<option value="${lv}" ${uiState.staffLevelFilter === lv ? 'selected' : ''}>${lv}</option>`).join('')}
                        </select>
                        <select id="hrStaffStatusFilter" style="height:36px; padding:0 10px; border-radius:9px; border:1px solid var(--border-color); background:var(--bg-card); color:var(--text-primary); font-weight:600;">
                            <option value="ALL" ${uiState.staffStatusFilter === 'ALL' ? 'selected' : ''}>${tHr('All Status', '전체 상태')}</option>
                            <option value="Active" ${uiState.staffStatusFilter === 'Active' ? 'selected' : ''}>Active</option>
                            <option value="Inactive" ${uiState.staffStatusFilter === 'Inactive' ? 'selected' : ''}>Inactive</option>
                        </select>
                    </div>
                    <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                        <button type="button" class="btn btn-secondary" id="btnHrExportStaffCsv">
                            <i data-lucide="download"></i> ${tHr('Export CSV', 'CSV 내보내기')}
                        </button>
                        <button type="button" class="btn btn-primary" id="btnHrAddEmployee">
                            <i data-lucide="user-plus"></i> ${tHr('+ Add Employee', '+ 신규 직원 등록')}
                        </button>
                    </div>
                </div>

                <div class="table-container">
                    <table class="data-table">
                        <thead>
                            <tr>
                                <th style="width:110px;">Card ID</th>
                                <th style="width:210px;">${tHr('Name / Role', '성명 / 직무')}</th>
                                <th class="text-center" style="width:105px;">${tHr('ERP Level', '권한등급')}</th>
                                <th style="width:140px;">${tHr('ERP Login ID', 'ERP 계정 ID')}</th>
                                <th>${tHr('Phone / E-Mail', '연락처 / 이메일')}</th>
                                <th class="text-center" style="width:110px;">${tHr('Start Date', '근무시작일')}</th>
                                <th class="text-center" style="width:115px;">${tHr('Service Period', '근무년월')}</th>
                                <th class="text-center" style="width:90px;">${tHr('Status', '상태')}</th>
                                <th class="text-right" style="width:86px;">${tHr('Action', '관리')}</th>
                            </tr>
                        </thead>
                        <tbody id="hrStaffTableBody">${rowsHtml}</tbody>
                    </table>
                </div>
            </section>
        `;
    }

    function setSubTab(subTabName, syncUrl = true) {
        const clean = String(subTabName || 'attendance').trim().toLowerCase();
        uiState.subTab = (clean === 'staff' || clean === 'employees' || clean === 'employee-details') ? 'staff' : 'attendance';
        if (syncUrl) {
            try {
                const u = new URL(window.location.href);
                u.searchParams.set('tab', 'hr');
                u.searchParams.set('subtab', uiState.subTab);
                window.history.replaceState({ tab: 'hr', subtab: uiState.subTab }, '', `${u.pathname}${u.search}`);
            } catch (_) {}
        }
        renderHrModule();
    }

    function renderHrModule(targetEl = null) {
        ensureHrStyles();
        const container = targetEl || document.getElementById('hrModuleRoot');
        if (!container) return;

        const activeEmp = getActiveEmployee();
        const employees = getEmployees();
        const allRecords = loadAttendanceRecords();
        const adminMode = isHrAdmin(activeEmp);
        const isStaffView = uiState.subTab === 'staff';

        container.innerHTML = `
            <header class="page-header" style="margin-bottom:14px;">
                <div>
                    <h2>${isStaffView
                        ? tHr('HR — Employee Details', 'HR — Employee Details (직원 신상 · ERP 계정)')
                        : tHr('HR — Timesheet', 'HR — Timesheet (출/퇴근 기록 관리)')}</h2>
                    <p class="subtitle">
                        ${isStaffView
                            ? tHr('Manage employee personal details, service period & internal ERP access control', '직원 기본 신상내역, 근무년월 및 내부 ERP 접속 권한 관리')
                            : tHr('Self clock-in/clock-out attendance tracking (Standard 7.60h · Lunch 60m · Break 24m)', '직원 자가 출/퇴근 기록 및 급여 근무시간 관리 (기본 7시간 36분 · 점심 60분 · 휴게 24분)')}
                    </p>
                </div>
                <div class="header-actions" style="display:flex; gap:8px; flex-wrap:wrap;">
                    ${isStaffView && adminMode ? `
                        <button type="button" class="btn btn-primary" id="btnHrHeaderAddEmp">
                            <i data-lucide="user-plus"></i> ${tHr('Add Employee', '신규 직원 등록')}
                        </button>
                    ` : ''}
                    <button type="button" class="btn btn-secondary" id="btnHrHeaderSync">
                        <i data-lucide="refresh-cw"></i> ${tHr('Sync Cloud', '클라우드 동기화')}
                    </button>
                </div>
            </header>

            ${!isStaffView ? buildClockHeroHtml(activeEmp, allRecords, employees) : ''}

            <div id="hrSubTabBody">
                ${isStaffView
                    ? buildStaffTabHtml(activeEmp, employees)
                    : buildAttendanceTabHtml(activeEmp, allRecords, employees)}
            </div>
        `;

        bindHrEvents(container, activeEmp, allRecords, employees);
        if (!isStaffView) {
            startLiveClockTicker();
            const geoCfg = loadGeofenceConfig();
            if (geoCfg.enabled && geoCfg.lat !== null && geoCfg.lng !== null && uiState.geoState.status === 'idle') {
                checkGeofenceLocation({ silent: false, forceFresh: false });
            }
        } else if (uiState.clockTimerId) {
            clearInterval(uiState.clockTimerId);
            uiState.clockTimerId = null;
        }
        if (window.lucide) lucide.createIcons();

        if (!uiState.cloudHydrated) {
            syncHrFromCloud(false);
        }
    }

    function startLiveClockTicker() {
        if (uiState.clockTimerId) clearInterval(uiState.clockTimerId);
        uiState.clockTimerId = setInterval(() => {
            const clockEl = document.getElementById('hrLiveClockDisplay');
            if (!clockEl) {
                clearInterval(uiState.clockTimerId);
                uiState.clockTimerId = null;
                return;
            }
            const now = new Date();
            clockEl.textContent = formatLocalHms(now);
            const activeShift = getActiveWorkingRecord(getActiveEmployee());
            const pillEl = document.getElementById('hrLiveStatusPill');
            if (activeShift && pillEl) {
                const nowHm = formatLocalHm(now);
                const lunchPassed = calcStandardLunchOverlapMinutes(activeShift.clock_in, nowHm);
                const elapsedExclLunch = calcWorkedMinutes(activeShift.clock_in, nowHm, lunchPassed, 0);
                pillEl.textContent = tHr(
                    `🟢 Working since ${activeShift.clock_in} · Elapsed ${formatDurationMinutes(elapsedExclLunch)} (12–13 Lunch excl.)`,
                    `🟢 근무 중 · 출근 ${activeShift.clock_in} · 경과 ${formatDurationMinutes(elapsedExclLunch)} (점심 12~13시 제외)`
                );
            }
        }, 1000);
    }

    function bindHrEvents(container, activeEmp, allRecords, employees) {
        if (!container) return;

        container.querySelector('#btnHrHeaderSync')?.addEventListener('click', () => syncHrFromCloud(true));
        container.querySelector('#btnHrHeaderAddEmp')?.addEventListener('click', () => openEmployeeModal(null));

        container.querySelector('#btnHrClockIn')?.addEventListener('click', handleSelfClockIn);
        container.querySelector('#btnHrClockOut')?.addEventListener('click', handleSelfClockOut);
        container.querySelector('#btnHrSaveQuickNote')?.addEventListener('click', saveQuickNoteOnTodayRecord);
        container.querySelector('#btnHrRecheckGeo')?.addEventListener('click', () => checkGeofenceLocation({ silent: false, forceFresh: true }));
        container.querySelector('#btnHrOpenGeoSettings')?.addEventListener('click', openGeofenceModal);

        const qLunch = container.querySelector('#hrQuickLunchMin');
        const qBrk = container.querySelector('#hrQuickBreakMin');
        const qNote = container.querySelector('#hrQuickNote');
        if (qLunch) {
            qLunch.addEventListener('input', () => {
                uiState.quickLunchMin = Math.max(0, parseInt(qLunch.value, 10) || 0);
                uiState.quickLunchCustom = true;
            });
        }
        if (qBrk) qBrk.addEventListener('input', () => { uiState.quickBreakMin = Math.max(0, parseInt(qBrk.value, 10) || 0); });
        if (qNote) qNote.addEventListener('input', () => { uiState.quickNote = qNote.value; });

        container.querySelectorAll('.hr-subtab-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                uiState.subTab = btn.dataset.hrSubtab || 'attendance';
                renderHrModule(container);
            });
        });

        // Attendance tab controls — Period presets + Start/End date range
        container.querySelectorAll('.hr-preset-btn[data-hr-period]').forEach(btn => {
            btn.addEventListener('click', () => {
                const key = btn.dataset.hrPeriod || 'this-month';
                const range = getPeriodPresetRange(key, new Date());
                uiState.attPeriodPreset = key;
                uiState.attFromDate = range.from;
                uiState.attToDate = range.to;
                renderHrModule(container);
            });
        });
        container.querySelector('#hrAttFromDate')?.addEventListener('change', (e) => {
            uiState.attFromDate = e.target.value || '';
            if (uiState.attFromDate && uiState.attToDate && uiState.attFromDate > uiState.attToDate) {
                uiState.attToDate = uiState.attFromDate;
            }
            uiState.attPeriodPreset = (!uiState.attFromDate && !uiState.attToDate) ? 'all' : 'custom';
            renderHrModule(container);
        });
        container.querySelector('#hrAttToDate')?.addEventListener('change', (e) => {
            uiState.attToDate = e.target.value || '';
            if (uiState.attFromDate && uiState.attToDate && uiState.attToDate < uiState.attFromDate) {
                uiState.attFromDate = uiState.attToDate;
            }
            uiState.attPeriodPreset = (!uiState.attFromDate && !uiState.attToDate) ? 'all' : 'custom';
            renderHrModule(container);
        });
        container.querySelector('#hrAttEmpFilter')?.addEventListener('change', (e) => {
            uiState.attEmpFilter = e.target.value;
            renderHrModule(container);
        });
        container.querySelector('#hrAttStatusFilter')?.addEventListener('change', (e) => {
            uiState.attStatusFilter = e.target.value;
            renderHrModule(container);
        });
        container.querySelector('#hrAttSearchInput')?.addEventListener('input', (e) => {
            uiState.attSearch = e.target.value;
            renderHrModule(container);
            const inp = document.getElementById('hrAttSearchInput');
            if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
        });
        container.querySelector('#btnHrAddManualAtt')?.addEventListener('click', () => openAttendanceModal(null));
        container.querySelector('#btnHrExportAttCsv')?.addEventListener('click', () => {
            exportAttendanceCsv(getFilteredAttendanceRecords(allRecords, activeEmp));
        });

        container.querySelectorAll('.btn-hr-edit-att').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const rec = allRecords.find(r => r.id === btn.dataset.attId);
                if (rec) openAttendanceModal(rec);
            });
        });
        container.querySelectorAll('.btn-hr-del-att').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                deleteAttendanceRecord(btn.dataset.attId);
            });
        });

        // Staff Directory tab controls
        container.querySelector('#hrStaffSearchInput')?.addEventListener('input', (e) => {
            uiState.staffSearch = e.target.value;
            renderHrModule(container);
            const inp = document.getElementById('hrStaffSearchInput');
            if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
        });
        container.querySelector('#hrStaffDeptFilter')?.addEventListener('change', (e) => {
            uiState.staffDeptFilter = e.target.value;
            renderHrModule(container);
        });
        container.querySelector('#hrStaffLevelFilter')?.addEventListener('change', (e) => {
            uiState.staffLevelFilter = e.target.value;
            renderHrModule(container);
        });
        container.querySelector('#hrStaffStatusFilter')?.addEventListener('change', (e) => {
            uiState.staffStatusFilter = e.target.value;
            renderHrModule(container);
        });
        container.querySelector('#btnHrAddEmployee')?.addEventListener('click', () => openEmployeeModal(null));
        container.querySelector('#btnHrExportStaffCsv')?.addEventListener('click', () => exportEmployeesCsv(employees));

        container.querySelectorAll('.btn-hr-edit-emp').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const emp = employees.find(x => String(x.id) === String(btn.dataset.empId));
                if (emp) openEmployeeModal(emp);
            });
        });
        container.querySelectorAll('.btn-hr-del-emp').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                deleteEmployeeCardById(btn.dataset.empId);
            });
        });
        const staffTbody = container.querySelector('#hrStaffTableBody');
        if (staffTbody) {
            staffTbody.addEventListener('click', (e) => {
                if (e.target.closest('button')) return;
                const row = e.target.closest('tr[data-emp-id]');
                if (!row) return;
                const emp = employees.find(x => String(x.id) === String(row.dataset.empId));
                if (emp) openEmployeeModal(emp);
            });
        }
    }

    window.addEventListener('storage', (e) => {
        if (e.key === ATTENDANCE_STORAGE_KEY || e.key === CONTACTS_STORAGE_KEY) {
            if (document.getElementById('hrModuleRoot')) renderHrModule();
        }
    });

    window.HRModule = {
        render: renderHrModule,
        setSubTab,
        getSubTab: () => uiState.subTab,
        syncFromCloud: syncHrFromCloud,
        getEmployees,
        loadAttendanceRecords,
        getActiveWorkingRecord,
        openEmployeeModal,
        openAttendanceModal
    };
})();
