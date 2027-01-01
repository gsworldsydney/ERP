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
    const LEVEL_CLOUD_KEY = (window.ERPLevelConfig && window.ERPLevelConfig.CLOUD_KEY) || 'erp_level_permissions_v1';
    const DEFAULT_GEOFENCE_RADIUS_M = 1000; // 1 km factory radius

    // Work-hour policy:
    // - Standard work window: 08:00 ~ 17:00 (early clock-in counts from 08:00, late clock-out caps at 17:00 unless OT-approved; actual times are always recorded)
    // - Lunch time: 60 min (typically 12:00 ~ 13:00, unpaid / excluded from paid hours)
    // - Break time: 24 min (excluded from paid hours)
    // - Standard workday: 7.6 hours = 7h 36m (456 min) -> e.g. 08:00~17:00 (9h) - 60m Lunch - 24m Break = 7h 36m
    const STANDARD_WORK_DAY_MINUTES = 456; // 7.6 hours = 7h 36m
    const STANDARD_WORK_START_MIN = 8 * 60;   // 08:00
    const STANDARD_WORK_END_MIN = 17 * 60;    // 17:00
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
            if (st === 'approvals' || st === 'approval' || st === 'requests') return 'approvals';
        } catch (_) {}
        return 'attendance';
    }

    const initMonthRange = getPeriodPresetRange('this-month', nowInit);
    const uiState = {
        subTab: resolveInitialHrSubTab(), // 'attendance' (Timesheet) | 'staff' (Employee Details)
        staffInnerTab: 'list',            // 'list' (Employee List) | 'levels' (Access Level Settings A~F)
        selectedLevelKey: 'Level A',
        levelDraft: null,
        levelDirty: false,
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

    function resolveActiveEmployeeLevelName(emp = getActiveEmployee()) {
        if (!emp) return '';
        const lv = String(emp.level || emp.role || '').trim();
        if (VALID_LEVELS.includes(lv)) return lv;
        const low = lv.toLowerCase();
        const hit = VALID_LEVELS.find(k => k.toLowerCase() === low);
        if (hit) return hit;
        if (emp.is_admin || low === 'admin' || low === 'super admin') return 'Level A';
        return '';
    }

    function isHrAdmin(emp = getActiveEmployee()) {
        const lvl = resolveActiveEmployeeLevelName(emp);
        if (lvl && window.ERPLevelConfig && typeof window.ERPLevelConfig.hasFeature === 'function') {
            return window.ERPLevelConfig.hasFeature(lvl, 'can_manage_hr');
        }
        return getEmployeeLevelRank(emp) <= 1;
    }

    // Controlled by Level Settings (`can_edit_timesheet`; default: Level A, Level B, Level C)
    function isHrTimesheetEditor(emp = getActiveEmployee()) {
        const lvl = resolveActiveEmployeeLevelName(emp);
        if (lvl && window.ERPLevelConfig && typeof window.ERPLevelConfig.hasFeature === 'function') {
            return window.ERPLevelConfig.hasFeature(lvl, 'can_edit_timesheet');
        }
        return getEmployeeLevelRank(emp) <= 3;
    }

    function isHrManagerView(emp = getActiveEmployee()) {
        return isHrTimesheetEditor(emp) || isHrAdmin(emp);
    }

    function ensureLevelDraft(forceReload = false) {
        if (!forceReload && uiState.levelDraft) return uiState.levelDraft;
        if (window.ERPLevelConfig && typeof window.ERPLevelConfig.getAll === 'function') {
            uiState.levelDraft = window.ERPLevelConfig.getAll();
        } else if (typeof ERP_EMPLOYEE_LEVELS !== 'undefined') {
            uiState.levelDraft = JSON.parse(JSON.stringify(ERP_EMPLOYEE_LEVELS));
        } else {
            uiState.levelDraft = {};
        }
        uiState.levelDirty = false;
        return uiState.levelDraft;
    }

    async function pushLevelsToCloud(wrapper) {
        const client = getSupabaseClient();
        if (!client || !wrapper) return false;
        try {
            const { error } = await client
                .from('erp_settings')
                .upsert({
                    setting_key: LEVEL_CLOUD_KEY,
                    setting_value: wrapper,
                    updated_at: wrapper.updated_at || new Date().toISOString()
                }, { onConflict: 'setting_key' });
            if (error) {
                console.warn('[HRModule] Level settings cloud upsert warning:', error.message);
                return false;
            }
            return true;
        } catch (err) {
            console.warn('[HRModule] Level settings cloud push error:', err.message || err);
            return false;
        }
    }

    async function saveLevelDraftAndSync() {
        if (!window.ERPLevelConfig) {
            alert(tHr('Level config module not loaded. Please refresh with Ctrl+F5.', '레벨 설정 모듈이 로드되지 않았습니다. Ctrl+F5로 새로고침해 주세요.'));
            return;
        }
        const draft = ensureLevelDraft(false);
        const savedWrap = window.ERPLevelConfig.saveAll(draft);
        uiState.levelDraft = window.ERPLevelConfig.getAll();
        uiState.levelDirty = false;
        const pushed = await pushLevelsToCloud(savedWrap);
        showToast(pushed
            ? tHr('✓ Access Level settings saved & synced to cloud', '✓ 레벨별 권한 설정이 저장 및 클라우드 동기화되었습니다')
            : tHr('✓ Access Level settings saved locally', '✓ 레벨별 권한 설정이 저장되었습니다'));
        renderHrModule();
    }

    async function resetLevelDraftToDefaults() {
        if (!window.ERPLevelConfig) return;
        if (!confirm(tHr(
            'Reset ALL Access Levels (Level A – Level F) back to factory default permissions?',
            '모든 권한 레벨(Level A ~ Level F)을 기본 설정으로 초기화하시겠습니까?'
        ))) return;
        const savedWrap = window.ERPLevelConfig.resetDefaults();
        uiState.levelDraft = window.ERPLevelConfig.getAll();
        uiState.levelDirty = false;
        await pushLevelsToCloud(savedWrap);
        showToast(tHr('✓ All Access Levels reset to defaults', '✓ 모든 레벨 권한이 기본값으로 초기화되었습니다'));
        renderHrModule();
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
            return Promise.resolve({ allowed: true, state: uiState.geoState, reason: 'unconfigured' });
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

        const handleSuccess = (pos, resolve) => {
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
        };

        const handleFinalError = (err, resolve) => {
            let msg = err && err.message ? err.message : '';
            let st = 'unavailable';
            if (err && err.code === 1) {
                st = 'denied';
                msg = !window.isSecureContext
                    ? tHr('GPS requires HTTPS or localhost.', 'GPS 위치 확인은 HTTPS 또는 localhost 환경에서 작동합니다.')
                    : tHr('Location permission denied. Please allow location access in your browser.', '브라우저 위치 권한이 거부되었습니다. 주소창에서 위치 허용으로 변경해 주세요.');
            } else if (err && err.code === 3) {
                msg = tHr('GPS request timed out. Please click Recheck GPS.', '위치 확인 시간이 초과되었습니다. 위치 재확인을 눌러주세요.');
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
        };

        return new Promise((resolve) => {
            navigator.geolocation.getCurrentPosition(
                (pos) => handleSuccess(pos, resolve),
                (err) => {
                    // On desktop PCs without GPS hardware, high-accuracy often times out or fails;
                    // automatically retry once with standard Wi-Fi/network accuracy.
                    if (err && (err.code === 2 || err.code === 3)) {
                        navigator.geolocation.getCurrentPosition(
                            (pos2) => handleSuccess(pos2, resolve),
                            (err2) => handleFinalError(err2, resolve),
                            { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 }
                        );
                        return;
                    }
                    handleFinalError(err, resolve);
                },
                { enableHighAccuracy: true, timeout: 6000, maximumAge: forceFresh ? 0 : 20000 }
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

    function formatMinutesToHm(totalMin) {
        if (totalMin === null || totalMin === undefined || isNaN(totalMin)) return '';
        const clamped = ((Math.round(Number(totalMin)) % (24 * 60)) + (24 * 60)) % (24 * 60);
        const h = Math.floor(clamped / 60);
        const m = clamped % 60;
        return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    }

    function resolveEffectiveWorkTimes(clockIn, clockOut, allowActualOvertime = false) {
        const inM = parseHmToMinutes(clockIn);
        const outM = parseHmToMinutes(clockOut);
        if (allowActualOvertime) {
            return {
                inM,
                outM,
                effInM: inM,
                effOutM: outM,
                effInHm: inM !== null ? formatMinutesToHm(inM) : '',
                effOutHm: outM !== null ? formatMinutesToHm(outM) : '',
                inClamped: false,
                outClamped: false
            };
        }
        const effInM = inM !== null ? Math.max(inM, STANDARD_WORK_START_MIN) : null;
        const effOutM = outM !== null ? Math.min(outM, STANDARD_WORK_END_MIN) : null;
        return {
            inM,
            outM,
            effInM,
            effOutM,
            effInHm: effInM !== null ? formatMinutesToHm(effInM) : '',
            effOutHm: effOutM !== null ? formatMinutesToHm(effOutM) : '',
            inClamped: inM !== null && inM < STANDARD_WORK_START_MIN,
            outClamped: outM !== null && outM > STANDARD_WORK_END_MIN
        };
    }

    function calcStandardLunchOverlapMinutes(clockIn, clockOut, allowActualOvertime = false) {
        const eff = resolveEffectiveWorkTimes(clockIn, clockOut, allowActualOvertime);
        if (eff.effInM === null || eff.effOutM === null) return DEFAULT_LUNCH_MINUTES;
        if (eff.effOutM <= eff.effInM) return 0;
        const overlap = Math.min(eff.effOutM, STANDARD_LUNCH_END_MIN) - Math.max(eff.effInM, STANDARD_LUNCH_START_MIN);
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

    function calcWorkedMinutes(clockIn, clockOut, lunchMin = DEFAULT_LUNCH_MINUTES, breakMin = DEFAULT_BREAK_MINUTES, allowActualOvertime = false) {
        const eff = resolveEffectiveWorkTimes(clockIn, clockOut, allowActualOvertime);
        if (eff.effInM === null || eff.effOutM === null) return null;
        const lunch = Math.max(0, parseInt(lunchMin, 10) || 0);
        const brk = Math.max(0, parseInt(breakMin, 10) || 0);
        if (allowActualOvertime) {
            let diff = eff.effOutM - eff.effInM;
            if (diff < 0) diff += 24 * 60; // overnight shift safety
            return Math.max(0, diff - lunch - brk);
        }
        const diff = eff.effOutM - eff.effInM;
        if (diff <= 0) return 0;
        return Math.max(0, diff - lunch - brk);
    }

    function calcRecordWorkedMinutes(rec) {
        if (!rec || !rec.clock_in || !rec.clock_out) return null;
        return calcWorkedMinutes(
            rec.clock_in,
            rec.clock_out,
            getRecordLunchMinutes(rec),
            getRecordBreakMinutes(rec),
            Boolean(rec.allow_overtime_actual)
        );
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
                .select('setting_key, setting_value, updated_at')
                .in('setting_key', [ATTENDANCE_CLOUD_KEY, GEOFENCE_CLOUD_KEY, LEVEL_CLOUD_KEY]);

            if (!error && Array.isArray(data)) {
                const lvlRow = data.find(d => d && d.setting_key === LEVEL_CLOUD_KEY);
                if (lvlRow && lvlRow.setting_value && window.ERPLevelConfig && typeof window.ERPLevelConfig.applyRemoteSnapshot === 'function') {
                    const applied = window.ERPLevelConfig.applyRemoteSnapshot({
                        ...lvlRow.setting_value,
                        updated_at: lvlRow.setting_value.updated_at || lvlRow.updated_at || ''
                    });
                    if (applied && !uiState.levelDirty) {
                        uiState.levelDraft = window.ERPLevelConfig.getAll();
                    }
                }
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
            if (window.HRApprovalsModule && typeof window.HRApprovalsModule.syncFromCloud === 'function') {
                await window.HRApprovalsModule.syncFromCloud(false);
            }
            if (showFeedback) showToast(tHr('✓ HR & Attendance synced with cloud', '✓ HR 직원정보 · 출퇴근 · 전자결재가 클라우드와 동기화되었습니다'));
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
        if (!cfg.enabled || cfg.lat === null || cfg.lng === null) {
            return { allowed: true, distanceM: null };
        }
        const res = await checkGeofenceLocation({ silent: false, forceFresh: false });
        if (!res.allowed) {
            if (res.state.status === 'outside') {
                alert(tHr(
                    `Clock In blocked: You are ${formatDistanceLabel(res.state.distanceM)} away from ${cfg.name}.\nClock In is only allowed within ${formatDistanceLabel(cfg.radius_m)} of the factory.`,
                    `출근 불가: 현재 위치가 ${cfg.name}에서 ${formatDistanceLabel(res.state.distanceM)} 떨어져 있습니다.\n출근(Clock In)은 공장 반경 ${formatDistanceLabel(cfg.radius_m)} 이내에서만 가능합니다.`
                ));
            } else {
                alert(res.state.errorMsg || tHr(
                    'Unable to verify GPS location for Clock In. Please allow location access and retry.',
                    '출근용 GPS 위치를 확인할 수 없습니다. 브라우저 위치 권한을 허용한 뒤 다시 시도해 주세요.'
                ));
            }
            return { allowed: false, distanceM: res.state.distanceM };
        }
        return { allowed: true, distanceM: res.state.distanceM };
    }

    async function captureOptionalClockOutGeo(timeoutMs = 2500) {
        const cfg = loadGeofenceConfig();
        if (!cfg.enabled || cfg.lat === null || cfg.lng === null) {
            return { distanceM: null, offsite: false };
        }
        const gs = uiState.geoState || {};
        if (gs.distanceM !== null && gs.distanceM !== undefined && (Date.now() - (gs.checkedAt || 0)) < 60000) {
            return { distanceM: gs.distanceM, offsite: gs.distanceM > cfg.radius_m };
        }
        if (!navigator.geolocation) {
            return { distanceM: null, offsite: false };
        }
        return new Promise((resolve) => {
            let settled = false;
            const done = (result) => {
                if (settled) return;
                settled = true;
                resolve(result);
            };
            const timer = setTimeout(() => done({ distanceM: null, offsite: false }), timeoutMs);
            try {
                navigator.geolocation.getCurrentPosition(
                    (pos) => {
                        clearTimeout(timer);
                        const distM = Math.round(calcHaversineMeters(
                            pos.coords.latitude,
                            pos.coords.longitude,
                            cfg.lat,
                            cfg.lng
                        ));
                        done({ distanceM: distM, offsite: distM > cfg.radius_m });
                    },
                    () => {
                        clearTimeout(timer);
                        done({ distanceM: null, offsite: false });
                    },
                    { enableHighAccuracy: false, timeout: timeoutMs, maximumAge: 60000 }
                );
            } catch (_) {
                clearTimeout(timer);
                done({ distanceM: null, offsite: false });
            }
        });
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
            allow_overtime_actual: false,
            clock_in_distance_m: geoCheck.distanceM,
            note,
            source: 'self',
            created_at: now.toISOString(),
            updated_at: now.toISOString()
        };
        const list = loadAttendanceRecords();
        list.unshift(newRec);
        saveAttendanceRecords(list, true);
        const effIn = resolveEffectiveWorkTimes(nowHm, null, false);
        const calcNote = effIn.inClamped ? tHr(' (Calc from 08:00)', ' (근무계산 08:00부터)') : '';
        const distSuffix = geoCheck.distanceM !== null ? ` (📍 ${formatDistanceLabel(geoCheck.distanceM)})` : '';
        showToast(tHr(`✓ Clocked IN at ${nowHm}${calcNote}${distSuffix}`, `✓ ${nowHm} 출근이 기록되었습니다${calcNote}${distSuffix}`));
        renderHrModule();
    }

    async function handleSelfClockOut() {
        const emp = getActiveEmployee();
        const activeShift = getActiveWorkingRecord(emp);
        if (!activeShift) {
            showToast(tHr('No active Clock-In record found for today.', '오늘 진행 중인 출근 기록이 없습니다.'));
            return;
        }
        // Clock Out is ALWAYS allowed anywhere (including field / site visits outside factory radius)
        const optGeo = await captureOptionalClockOutGeo(2500);

        const now = new Date();
        const nowHm = formatLocalHm(now);
        const canEditTimes = isHrTimesheetEditor(emp);
        const allowActual = Boolean(activeShift.allow_overtime_actual);
        const lunchEl = document.getElementById('hrQuickLunchMin');
        const brkEl = document.getElementById('hrQuickBreakMin');
        const noteEl = document.getElementById('hrQuickNote');
        const isManualLunch = canEditTimes && Boolean(uiState.quickLunchCustom || activeShift.lunch_custom);
        const lunchMin = isManualLunch
            ? (lunchEl ? Math.max(0, parseInt(lunchEl.value, 10) || 0) : getRecordLunchMinutes(activeShift))
            : calcStandardLunchOverlapMinutes(activeShift.clock_in, nowHm, allowActual);
        const breakMin = (canEditTimes && brkEl) ? Math.max(0, parseInt(brkEl.value, 10) || 0) : getRecordBreakMinutes(activeShift);
        const note = noteEl ? noteEl.value.trim() : (activeShift.note || '');
        uiState.quickLunchMin = lunchMin;
        uiState.quickLunchCustom = false;
        uiState.quickBreakMin = breakMin;
        uiState.quickNote = note;

        const workedMin = calcWorkedMinutes(activeShift.clock_in, nowHm, lunchMin, breakMin, allowActual);
        const list = loadAttendanceRecords().map(r => {
            if (r.id !== activeShift.id) return r;
            return {
                ...r,
                clock_out: nowHm,
                lunch_minutes: lunchMin,
                break_minutes: breakMin,
                worked_minutes: workedMin,
                clock_out_distance_m: optGeo.distanceM,
                clock_out_offsite: Boolean(optGeo.offsite),
                note,
                updated_at: now.toISOString()
            };
        });
        saveAttendanceRecords(list, true);
        const effOut = resolveEffectiveWorkTimes(activeShift.clock_in, nowHm, allowActual);
        const calcNote = effOut.outClamped ? tHr(' (Calc to 17:00)', ' (퇴근계산 17:00 적용)') : '';
        const distSuffix = optGeo.distanceM !== null
            ? ` · 📍 ${formatDistanceLabel(optGeo.distanceM)}${optGeo.offsite ? tHr(' (Off-site)', ' (외근/현장)') : ''}`
            : '';
        showToast(tHr(
            `✓ Clocked OUT at ${nowHm}${calcNote} · Paid ${formatDurationMinutes(workedMin)} (${formatDecimalHours(workedMin)}h)${distSuffix}`,
            `✓ ${nowHm} 퇴근 기록${calcNote} · 급여시간 ${formatDurationMinutes(workedMin)} (${formatDecimalHours(workedMin)}h)${distSuffix}`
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
            const workedMin = r.clock_out ? calcWorkedMinutes(r.clock_in, r.clock_out, lunchMin, breakMin, Boolean(r.allow_overtime_actual)) : null;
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
                    <label style="display:flex; align-items:center; gap:9px; font-weight:700; font-size:12.5px; cursor:pointer; padding:8px 11px; border-radius:8px; background:rgba(245,158,11,0.08); border:1px solid rgba(245,158,11,0.28); color:var(--text-primary);">
                        <input type="checkbox" id="hrAttAllowActualOvertime" style="width:16px; height:16px; accent-color:#d97706;">
                        <span>${tHr('Approved Overtime / Special Shift (Use actual Clock In/Out — ignore 08:00–17:00 cap)', '특근/잔업 승인 (08:00~17:00 제한 해제 · 실제 출퇴근 시간 기준으로 계산)')}</span>
                    </label>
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
            const allowActual = Boolean(document.getElementById('hrAttAllowActualOvertime')?.checked);
            const lunchEl = document.getElementById('hrAttLunch');
            if (autoSyncLunch && lunchEl && lunchEl.dataset.manualOverride !== '1' && inVal && outVal) {
                lunchEl.value = calcStandardLunchOverlapMinutes(inVal, outVal, allowActual);
            }
            const lunchVal = parseInt(lunchEl?.value, 10) || 0;
            const brkVal = parseInt(document.getElementById('hrAttBreak')?.value, 10) || 0;
            const prevEl = document.getElementById('hrAttCalcPreview');
            if (!prevEl) return;
            if (!inVal) {
                prevEl.textContent = tHr('Enter Clock In time', '출근 시간을 입력하세요');
                return;
            }
            const eff = resolveEffectiveWorkTimes(inVal, outVal, allowActual);
            if (!outVal) {
                const startNote = eff.inClamped ? tHr(` (Calc from 08:00)`, ` (계산 시작 08:00)`) : '';
                prevEl.textContent = tHr(
                    `Status: Working (Actual In ${inVal}${startNote}) · Policy: Lunch ${lunchVal}m + Break ${brkVal}m`,
                    `상태: 근무 중 (실제 출근 ${inVal}${startNote}) · 차감 예정: 점심 ${lunchVal}분 + 휴게 ${brkVal}분`
                );
                return;
            }
            const mins = calcWorkedMinutes(inVal, outVal, lunchVal, brkVal, allowActual);
            const variance = formatSignedVarianceHours(mins);
            const windowLabel = (eff.inClamped || eff.outClamped)
                ? tHr(` · Calc Window: ${eff.effInHm}–${eff.effOutHm}`, ` · 계산적용: ${eff.effInHm}~${eff.effOutHm}`)
                : (allowActual ? tHr(' · OT Actual Mode', ' · 특근 실제시간 계산') : '');
            prevEl.textContent = tHr(
                `Paid Work: ${formatDurationMinutes(mins)} (${formatDecimalHours(mins)}h)${windowLabel} · vs Std 7.60h: ${variance.text} · Unpaid: Lunch ${lunchVal}m + Break ${brkVal}m`,
                `급여 근무시간: ${formatDurationMinutes(mins)} (${formatDecimalHours(mins)}h)${windowLabel} · 기준(7.60h) 대비: ${variance.text} · 제외: 점심 ${lunchVal}분 + 휴게 ${brkVal}분`
            );
        };
        ['hrAttClockIn', 'hrAttClockOut'].forEach(id => {
            modal.querySelector('#' + id)?.addEventListener('input', () => updatePreview(true));
            modal.querySelector('#' + id)?.addEventListener('change', () => updatePreview(true));
        });
        modal.querySelector('#hrAttAllowActualOvertime')?.addEventListener('change', () => updatePreview(true));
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
            const allowActual = Boolean(document.getElementById('hrAttAllowActualOvertime')?.checked);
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
            const workedMin = outVal ? calcWorkedMinutes(inVal, outVal, lunchVal, brkVal, allowActual) : null;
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
                        allow_overtime_actual: allowActual,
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
                    allow_overtime_actual: allowActual,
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
        const allowOtEl = document.getElementById('hrAttAllowActualOvertime');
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
            if (allowOtEl) allowOtEl.checked = Boolean(record.allow_overtime_actual);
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
            if (allowOtEl) allowOtEl.checked = false;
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
                        <span>${tHr('Enforce Factory Radius for Clock In (Clock Out allowed anywhere)', '출근(Clock In) 시 공장 반경 제한 적용 (외근/현장 퇴근은 위치 무관 가능)')}</span>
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
            const onOk = (pos) => {
                if (btn) btn.disabled = false;
                document.getElementById('hrGeoLat').value = Number(pos.coords.latitude.toFixed(6));
                document.getElementById('hrGeoLng').value = Number(pos.coords.longitude.toFixed(6));
                showToast(tHr('✓ Current GPS captured as Factory Center', '✓ 현재 GPS 좌표가 공장 중심으로 입력되었습니다'));
            };
            const onErr = (err) => {
                if (btn) btn.disabled = false;
                alert((err && err.message) || tHr('Unable to get current GPS location. Check browser permission & HTTPS/localhost.', '현재 위치를 가져올 수 없습니다. 브라우저 위치 권한 및 HTTPS/localhost 환경을 확인해 주세요.'));
            };
            navigator.geolocation.getCurrentPosition(
                onOk,
                (err) => {
                    if (err && (err.code === 2 || err.code === 3)) {
                        navigator.geolocation.getCurrentPosition(onOk, onErr, { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 });
                        return;
                    }
                    onErr(err);
                },
                { enableHighAccuracy: true, timeout: 6000, maximumAge: 0 }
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
                                        <option value="Level A">Level A (General Manager)</option>
                                        <option value="Level B">Level B (Operations Manager)</option>
                                        <option value="Level C">Level C (Accountant, Admin)</option>
                                        <option value="Level D">Level D (Factory Managers)</option>
                                        <option value="Level E">Level E (Fulltime Workers)</option>
                                        <option value="Level F">Level F (Casual Workers)</option>
                                    </select>
                                </div>
                            </div>
                            <div class="field-row">
                                <label for="hrEmpPassword">ERP Password</label>
                                <div class="input-with-btn">
                                    <input type="password" id="hrEmpPassword" placeholder="${tHr('ERP Login Password', 'ERP 비밀번호')}">
                                    <button type="button" class="btn-mini" id="btnToggleHrEmpPw">Show Password</button>
                                </div>
                            </div>
                            <div class="field-row" style="margin-bottom:0; margin-top:8px; padding-top:8px; border-top:1px dashed rgba(59,130,246,0.28);">
                                <label for="hrEmpApprovalGrade">${tHr('Approval Grade', '전자결재 등급')}</label>
                                <select id="hrEmpApprovalGrade" style="font-weight:700; color:#6d28d9;">
                                    <option value="A">A — ${tHr('Final Approver (최고 결재권자)', '최고 결재권자 (Final Approver)')}</option>
                                    <option value="B">B — ${tHr('Middle Manager (중간 관리자)', '중간 관리자 (Middle Manager)')}</option>
                                    <option value="C">C — ${tHr('Factory Manager (공장 매니저)', '공장 매니저 (Factory Manager)')}</option>
                                    <option value="D" selected>D — ${tHr('Requester Only (결재 기안만 하는 사람)', '결재 기안만 하는 사람 (Requester Only)')}</option>
                                </select>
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
            const approvalGradeVal = (document.getElementById('hrEmpApprovalGrade')?.value || 'D').trim().toUpperCase();
            const startDateVal = normalizeStartDate(document.getElementById('hrEmpStartDate').value);
            const active = getActiveEmployee();

            if (!editId && uiState.modalLogs.length === 0) {
                uiState.modalLogs.push({
                    log: `Employee ${nameVal} created in HR`,
                    user_id: active.login_id || 'admin',
                    date: formatAuDateTime()
                });
            }

            const discountsObj = {};
            if (startDateVal) discountsObj._emp_start_date = startDateVal;
            discountsObj._approval_grade = approvalGradeVal;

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
                approval_grade: approvalGradeVal,
                discounts: discountsObj,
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
                if (window.HRApprovalsModule && typeof window.HRApprovalsModule.setEmployeeApprovalGrade === 'function') {
                    window.HRApprovalsModule.setEmployeeApprovalGrade(payload, approvalGradeVal, true);
                }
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

        // Refresh Level dropdown labels dynamically from live Level Settings
        const lvlSel = document.getElementById('hrEmpLevel');
        if (lvlSel && window.ERPLevelConfig && typeof window.ERPLevelConfig.getAll === 'function') {
            const liveLvls = window.ERPLevelConfig.getAll();
            lvlSel.innerHTML = VALID_LEVELS.map(lvKey => {
                const info = liveLvls[lvKey];
                const rawLbl = info ? (info.label_en || lvKey) : lvKey;
                const cleanLbl = rawLbl.replace(/^Level\s+[A-F]\s*[—\-:]\s*/i, '').trim();
                const display = cleanLbl ? `${lvKey} (${cleanLbl})` : lvKey;
                return `<option value="${esc(lvKey)}">${esc(display)}</option>`;
            }).join('');
        }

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
            const aprGradeEl = document.getElementById('hrEmpApprovalGrade');
            if (aprGradeEl) {
                const resolvedAprG = (window.HRApprovalsModule && typeof window.HRApprovalsModule.getEmployeeApprovalGrade === 'function')
                    ? window.HRApprovalsModule.getEmployeeApprovalGrade(emp)
                    : (emp.approval_grade || emp.discounts?._approval_grade || 'D');
                aprGradeEl.value = resolvedAprG || 'D';
            }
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
            const aprGradeEl = document.getElementById('hrEmpApprovalGrade');
            if (aprGradeEl) aprGradeEl.value = 'D';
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
        const headers = ['Date', 'Card ID', 'Employee Name', 'Login ID', 'Actual Clock In', 'Actual Clock Out', 'Calc Start', 'Calc End', 'OT Actual Mode', 'Clock Out Off-site', 'Lunch (min)', 'Break (min)', 'Paid Duration', 'Paid Hours (Dec)', 'Std 7.60h Diff (hrs)', 'Status', 'Source', 'Note'];
        const rows = filteredRecords.map(r => {
            const lunchM = getRecordLunchMinutes(r);
            const brkM = getRecordBreakMinutes(r);
            const allowActual = Boolean(r.allow_overtime_actual);
            const eff = resolveEffectiveWorkTimes(r.clock_in, r.clock_out, allowActual);
            const mins = r.clock_out ? calcWorkedMinutes(r.clock_in, r.clock_out, lunchM, brkM, allowActual) : null;
            const diffDec = mins !== null ? ((mins - STANDARD_WORK_DAY_MINUTES) / 60).toFixed(2) : '';
            return [
                r.date,
                r.employee_card_id || '',
                r.employee_name || '',
                r.employee_login_id || '',
                r.clock_in || '',
                r.clock_out || '',
                eff.effInHm || '',
                r.clock_out ? (eff.effOutHm || '') : '',
                allowActual ? 'Yes' : 'No',
                r.clock_out_offsite ? 'Yes' : 'No',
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
            @media (max-width: 680px) {
                .hr-timesheet-page-header {
                    margin-bottom: 10px !important;
                }
                .hr-timesheet-page-header .subtitle {
                    display: none !important;
                }
                .hr-clock-hero {
                    padding: 14px 12px;
                    gap: 12px;
                    border-radius: 14px;
                    margin-bottom: 12px;
                }
                .hr-live-clock-time {
                    font-size: 28px;
                }
                .hr-live-clock-date {
                    font-size: 12px;
                }
                .hr-status-pill {
                    margin-top: 8px;
                    font-size: 11.5px;
                    padding: 5px 10px;
                    max-width: 100%;
                }
                .hr-punch-btn-row {
                    gap: 10px;
                }
                .hr-punch-btn {
                    height: 56px;
                    font-size: 15.5px;
                    border-radius: 14px;
                }
                .hr-quick-meta-row {
                    gap: 6px;
                }
                .hr-quick-meta-row input[type="text"] {
                    min-width: 100%;
                    height: 40px;
                    font-size: 14px;
                }
                .hr-quick-meta-row #btnHrSaveQuickNote {
                    width: 100%;
                    height: 38px;
                }
                .hr-period-bar {
                    padding: 10px;
                    gap: 8px;
                }
                .hr-date-range-inputs {
                    width: 100%;
                }
                .hr-date-range-inputs input[type="date"] {
                    flex: 1;
                    min-width: 128px;
                }
            }
            .hr-mobile-workstatus-cta {
                display: none;
            }
            @media (max-width: 860px) {
                .hr-mobile-workstatus-cta {
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    gap: 10px;
                    width: 100%;
                    padding: 11px 14px;
                    margin-bottom: 12px;
                    border-radius: 12px;
                    border: 1px solid rgba(59, 130, 246, 0.32);
                    background: var(--primary-soft, rgba(37, 99, 235, 0.1));
                    color: var(--primary-light, #2563eb);
                    font-size: 13.5px;
                    font-weight: 800;
                    cursor: pointer;
                }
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
            /* Access Level Settings Tab (HR -> Employee Details -> Level Settings) */
            .hr-level-card-grid {
                display: grid;
                grid-template-columns: repeat(6, minmax(135px, 1fr));
                gap: 10px;
                margin-bottom: 14px;
            }
            @media (max-width: 1180px) {
                .hr-level-card-grid { grid-template-columns: repeat(3, minmax(150px, 1fr)); }
            }
            @media (max-width: 680px) {
                .hr-level-card-grid { grid-template-columns: repeat(2, minmax(140px, 1fr)); }
            }
            .hr-level-card {
                padding: 12px 13px;
                border-radius: 12px;
                border: 1.5px solid var(--border-color);
                background: var(--bg-card);
                cursor: pointer;
                transition: transform 0.14s ease, border-color 0.15s ease, box-shadow 0.15s ease;
                display: flex;
                flex-direction: column;
                gap: 6px;
                text-align: left;
            }
            .hr-level-card:hover {
                border-color: var(--primary);
                transform: translateY(-1px);
            }
            .hr-level-card.is-selected {
                border-color: var(--primary);
                box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.18);
                background: linear-gradient(135deg, rgba(37, 99, 235, 0.06) 0%, var(--bg-card) 100%);
            }
            .hr-perm-table {
                width: 100%;
                border-collapse: collapse;
                font-size: 13px;
            }
            .hr-perm-table th,
            .hr-perm-table td {
                padding: 9px 10px;
                border-bottom: 1px solid var(--border-light);
                vertical-align: middle;
            }
            .hr-perm-table thead th {
                background: rgba(148, 163, 184, 0.08);
                font-size: 12px;
                font-weight: 800;
                color: var(--text-secondary);
                text-align: center;
                white-space: nowrap;
            }
            .hr-perm-table thead th:first-child {
                text-align: left;
                min-width: 240px;
            }
            .hr-perm-table tr.hr-perm-group-row td {
                background: rgba(37, 99, 235, 0.06);
                font-size: 11px;
                font-weight: 900;
                letter-spacing: 0.05em;
                text-transform: uppercase;
                color: var(--primary-light);
                padding: 7px 10px;
            }
            .hr-perm-table td.is-selected-col,
            .hr-perm-table th.is-selected-col {
                background: rgba(37, 99, 235, 0.05);
            }
            .hr-perm-chk-wrap {
                display: inline-flex;
                align-items: center;
                justify-content: center;
                position: relative;
                cursor: pointer;
            }
            .hr-perm-chk-wrap.is-locked,
            .hr-perm-chk-wrap.is-disabled {
                cursor: not-allowed;
                opacity: 0.52;
            }
            .hr-perm-chk {
                width: 18px;
                height: 18px;
                accent-color: #2563eb;
                cursor: inherit;
                margin: 0;
            }
            .hr-level-detail-grid {
                display: grid;
                grid-template-columns: 1.35fr 1fr;
                gap: 14px;
                margin-top: 14px;
            }
            @media (max-width: 960px) {
                .hr-level-detail-grid { grid-template-columns: 1fr; }
            }
            .hr-level-staff-chip {
                display: inline-flex;
                align-items: center;
                gap: 7px;
                padding: 6px 11px;
                border-radius: 10px;
                border: 1px solid var(--border-color);
                background: var(--bg-card);
                color: var(--text-primary);
                font-size: 12.5px;
                font-weight: 700;
                cursor: pointer;
                transition: border-color 0.14s ease, background 0.14s ease;
            }
            .hr-level-staff-chip:hover {
                border-color: var(--primary);
                background: rgba(37, 99, 235, 0.07);
            }
            .hr-staff-singleline-table th,
            .hr-staff-singleline-table td {
                white-space: nowrap;
                vertical-align: middle;
                padding: 9px 10px !important;
                font-size: 12.5px;
            }
            .hr-staff-role-cell {
                max-width: 175px;
                overflow: hidden;
                text-overflow: ellipsis;
                color: var(--text-secondary);
                font-size: 12px;
            }
            .hr-staff-contact-cell {
                max-width: 210px;
                overflow: hidden;
                text-overflow: ellipsis;
                color: var(--text-secondary);
                font-size: 12px;
            }
            .hr-status-toggle-wrap {
                display: inline-flex;
                align-items: center;
                gap: 7px;
                cursor: pointer;
                user-select: none;
            }
            .hr-status-toggle-wrap input {
                position: absolute;
                opacity: 0;
                width: 0;
                height: 0;
                pointer-events: none;
            }
            .hr-status-toggle-track {
                position: relative;
                width: 38px;
                height: 21px;
                border-radius: 999px;
                background: #cbd5e1;
                transition: background 0.18s ease, box-shadow 0.18s ease;
                flex-shrink: 0;
                box-shadow: inset 0 1px 2px rgba(15, 23, 42, 0.18);
            }
            .hr-status-toggle-track::after {
                content: '';
                position: absolute;
                top: 2px;
                left: 2px;
                width: 17px;
                height: 17px;
                border-radius: 50%;
                background: #ffffff;
                box-shadow: 0 1px 3px rgba(15, 23, 42, 0.28);
                transition: transform 0.18s cubic-bezier(0.34, 1.56, 0.64, 1);
            }
            .hr-status-toggle-wrap input:checked + .hr-status-toggle-track {
                background: linear-gradient(135deg, #10b981 0%, #059669 100%);
                box-shadow: 0 0 0 2px rgba(16, 185, 129, 0.18);
            }
            .hr-status-toggle-wrap input:checked + .hr-status-toggle-track::after {
                transform: translateX(17px);
            }
            .hr-status-toggle-text {
                font-size: 11.5px;
                font-weight: 800;
                min-width: 48px;
                text-align: left;
            }
            .hr-status-toggle-text.is-active { color: #059669; }
            .hr-status-toggle-text.is-inactive { color: #64748b; }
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
            const allowActual = Boolean(workingRec.allow_overtime_actual);
            const effNow = resolveEffectiveWorkTimes(workingRec.clock_in, nowHm, allowActual);
            const lunchPassed = calcStandardLunchOverlapMinutes(workingRec.clock_in, nowHm, allowActual);
            const elapsedExclLunch = calcWorkedMinutes(workingRec.clock_in, nowHm, lunchPassed, 0, allowActual);
            const calcHint = effNow.inClamped
                ? tHr(' · Calc from 08:00', ' · 08:00부터 계산')
                : (effNow.outClamped ? tHr(' · Capped 17:00', ' · 17:00 마감') : '');
            statusText = tHr(
                `🟢 Working since ${workingRec.clock_in}${calcHint} · Elapsed ${formatDurationMinutes(elapsedExclLunch)} (12–13 Lunch excl.)`,
                `🟢 근무 중 · 출근 ${workingRec.clock_in}${calcHint} · 경과 ${formatDurationMinutes(elapsedExclLunch)} (점심 12~13시 제외)`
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
        // Only enforce GPS lock once Factory coordinates are actually configured
        const geoAllowsPunch = (!geoEnforced || !geoConfigured) || gs.status === 'ok';

        let geoBarCls = 'is-muted';
        let geoBarText = '';
        if (!geoEnforced) {
            geoBarCls = 'is-muted';
            geoBarText = `📍 ${tHr('Factory GPS restriction is OFF', '공장 위치(GPS) 제한 꺼짐')}`;
        } else if (!geoConfigured) {
            geoBarCls = 'is-warn';
            geoBarText = `⚠️ ${tHr('Factory GPS not set yet (Configure in Settings → 10. HR Location)', '공장 GPS 미설정 상태 (Settings → 10. HR Location에서 설정)')}`;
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
                `Outside Factory Zone · ${formatDistanceLabel(gs.distanceM)} away — Clock In blocked (Limit: ${formatDistanceLabel(geoCfg.radius_m)}) · Clock Out allowed anywhere`,
                `공장 반경 이탈 · ${formatDistanceLabel(gs.distanceM)} 거리 — 출근(Clock In) 불가 (반경 ${formatDistanceLabel(geoCfg.radius_m)} 이내) · 외근/현장 퇴근(Clock Out) 가능`
            )}`;
        } else {
            geoBarCls = 'is-denied';
            geoBarText = `⚠️ ${esc(gs.errorMsg || tHr('GPS location unavailable (Clock In requires GPS · Clock Out allowed anywhere)', 'GPS 위치 확인 불가 (출근 시 GPS 필요 · 외근/현장 퇴근은 가능)'))}`;
        }

        const isLevelF = String(activeEmp?.level || activeEmp?.role || '').trim().toLowerCase() === 'level f';
        const levelFMobileQuickBtnHtml = isLevelF ? `
            <button type="button" class="hr-mobile-workstatus-cta" id="btnHrMobileGoWorkstatus">
                <span>📋 ${tHr('Open Job Status & Work Directions', '작업현황 / 작업지시서 보러가기')}</span>
                <span>→</span>
            </button>
        ` : '';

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
                    <div class="hr-punch-btn-row">
                        <button type="button" class="hr-punch-btn btn-clock-in" id="btnHrClockIn" ${(workingRec || !geoAllowsPunch) ? 'disabled' : ''}>
                            <i data-lucide="log-in" style="width:20px; height:20px;"></i>
                            <span>${latestDone && !workingRec ? tHr('Clock In (New Shift)', '재출근 기록') : tHr('Clock In', '출근 기록')}</span>
                        </button>
                        <button type="button" class="hr-punch-btn btn-clock-out" id="btnHrClockOut" ${!workingRec ? 'disabled' : ''}>
                            <i data-lucide="log-out" style="width:20px; height:20px;"></i>
                            <span>${tHr('Clock Out', '퇴근 기록')}</span>
                        </button>
                    </div>
                    <div class="hr-geo-bar ${geoBarCls}">
                        <span>${geoBarText}</span>
                        <div style="display:flex; align-items:center; gap:6px;">
                            ${geoEnforced && geoConfigured ? `
                                <button type="button" class="btn-mini" id="btnHrRecheckGeo" style="font-weight:700;">
                                    🔄 ${tHr('Recheck GPS', '위치 재확인')}
                                </button>
                            ` : ''}
                        </div>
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
                            'Standard Window: 08:00–17:00 (Early in → 08:00, Late out → 17:00; Actual times recorded) · Std Day: 7.60h (Lunch 60m + Break 24m) · Clock Out allowed off-site',
                            '근무시간 계산기준: 08:00~17:00 (조기출근→08:00, 초과퇴근→17:00 계산 · 실제 출퇴근 시간은 기록) · 1일 7.60h (점심 60분 + 휴게 24분) · 외근/현장 퇴근 가능'
                        )}
                    </div>
                </div>
            </section>
            ${levelFMobileQuickBtnHtml}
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
        const geoCfgRow = loadGeofenceConfig();
        const rowsHtml = filtered.length === 0
            ? `<tr><td colspan="11" style="text-align:center; padding:28px; color:var(--text-muted);">${tHr('No attendance records found for this period. Click "Clock In" above to start recording.', '해당 기간의 출퇴근 기록이 없습니다. 상단 "출근 기록" 버튼을 눌러 기록을 시작하세요.')}</td></tr>`
            : filtered.map(r => {
                const isWorking = Boolean(r.clock_in && !r.clock_out);
                const lunchM = getRecordLunchMinutes(r);
                const brkM = getRecordBreakMinutes(r);
                const allowActual = Boolean(r.allow_overtime_actual);
                const eff = resolveEffectiveWorkTimes(r.clock_in, r.clock_out, allowActual);
                const mins = r.clock_out ? calcWorkedMinutes(r.clock_in, r.clock_out, lunchM, brkM, allowActual) : null;
                const variance = mins !== null ? formatSignedVarianceHours(mins) : null;
                const canEdit = canEditTimes;
                const canDelete = adminMode;
                const isOutOffsite = Boolean(r.clock_out_offsite) || (
                    r.clock_out_distance_m !== null && r.clock_out_distance_m !== undefined &&
                    geoCfgRow.enabled && r.clock_out_distance_m > geoCfgRow.radius_m
                );
                const inCalcBadge = eff.inClamped
                    ? `<small style="display:block; font-size:10px; color:#2563eb; font-weight:700;" title="Calculated start time">Calc: 08:00</small>` : '';
                const outCalcBadge = (r.clock_out && eff.outClamped)
                    ? `<small style="display:block; font-size:10px; color:#2563eb; font-weight:700;" title="Calculated end time">Calc: 17:00</small>` : '';
                const inDistBadge = (r.clock_in_distance_m !== null && r.clock_in_distance_m !== undefined)
                    ? `<small style="display:block; font-size:10px; color:var(--text-muted); font-weight:600;">📍${formatDistanceLabel(r.clock_in_distance_m)}</small>` : '';
                const outDistBadge = (r.clock_out_distance_m !== null && r.clock_out_distance_m !== undefined)
                    ? `<small style="display:block; font-size:10px; color:${isOutOffsite ? '#d97706' : 'var(--text-muted)'}; font-weight:${isOutOffsite ? '800' : '600'};">📍${formatDistanceLabel(r.clock_out_distance_m)}${isOutOffsite ? ' · Off-site' : ''}</small>`
                    : (isOutOffsite ? `<small style="display:block; font-size:10px; color:#d97706; font-weight:800;">📍Off-site</small>` : '');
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
                            ${allowActual ? `<span class="badge badge-warning" style="margin-left:3px;" title="Calculated using actual Clock In/Out (OT approved)">OT Actual</span>` : ''}
                        </td>
                        <td class="text-center mono" style="font-weight:800; color:#059669;">${esc(r.clock_in || '-')}${inCalcBadge}${inDistBadge}</td>
                        <td class="text-center mono" style="font-weight:800; color:${r.clock_out ? '#e11d48' : 'var(--text-muted)'};">${esc(r.clock_out || '-')}${outCalcBadge}${outDistBadge}</td>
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

    function buildLevelSettingsTabHtml(employees) {
        const draft = ensureLevelDraft(false);
        const modDefs = (window.ERPLevelConfig && window.ERPLevelConfig.ALL_MODULE_DEFS) || [];
        const invSubDefs = (window.ERPLevelConfig && window.ERPLevelConfig.INVENTORY_SUBTAB_DEFS) || [];
        const featDefs = (window.ERPLevelConfig && window.ERPLevelConfig.FEATURE_PERM_DEFS) || [];
        const selectedKey = VALID_LEVELS.includes(uiState.selectedLevelKey) ? uiState.selectedLevelKey : 'Level A';
        const selCfg = draft[selectedKey] || {};
        const selStyle = getLevelStyle(selectedKey);

        const staffByLevel = {};
        VALID_LEVELS.forEach(k => { staffByLevel[k] = []; });
        (employees || []).forEach(e => {
            if (!e) return;
            const lv = resolveEmployeeLevel(e);
            if (staffByLevel[lv]) staffByLevel[lv].push(e);
        });

        const updatedAtRaw = (window.ERPLevelConfig && typeof window.ERPLevelConfig.getUpdatedAt === 'function')
            ? window.ERPLevelConfig.getUpdatedAt()
            : '';
        let updatedLabel = '';
        if (updatedAtRaw) {
            try {
                const dt = new Date(updatedAtRaw);
                if (!isNaN(dt.getTime())) {
                    updatedLabel = dt.toLocaleString('en-AU', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
                }
            } catch (_) {}
        }

        const levelCardsHtml = VALID_LEVELS.map(lvKey => {
            const cfg = draft[lvKey] || {};
            const st = getLevelStyle(lvKey);
            const assigned = staffByLevel[lvKey] || [];
            const activeAssigned = assigned.filter(e => (e.status || 'Active') !== 'Inactive');
            const modCount = Array.isArray(cfg.allowed_views) ? cfg.allowed_views.length : 0;
            const shortTitle = String(cfg.label_en || lvKey).replace(/^Level\s+[A-F]\s*[—\-:]\s*/i, '').trim() || lvKey;
            const isSel = lvKey === selectedKey;
            return `
                <button type="button" class="hr-level-card ${isSel ? 'is-selected' : ''}" data-select-level="${esc(lvKey)}">
                    <div style="display:flex; align-items:center; justify-content:space-between; gap:6px; width:100%;">
                        <span class="badge" style="background:${st.bg}; color:${st.fg}; border:1px solid ${st.fg}33; font-weight:800;">${esc(lvKey)}</span>
                        ${lvKey === 'Level A' ? `<span style="font-size:10px; font-weight:900; color:#1d4ed8; letter-spacing:0.04em;">ADMIN</span>` : `<span style="font-size:11px; font-weight:700; color:var(--text-muted);">${activeAssigned.length} ${tHr('Staff', '명')}</span>`}
                    </div>
                    <div style="font-size:12.5px; font-weight:800; color:var(--text-primary); line-height:1.3; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; min-height:32px;">
                        ${esc(shortTitle)}
                    </div>
                    <div style="display:flex; align-items:center; justify-content:space-between; gap:6px; font-size:11px; color:var(--text-muted); font-weight:700; margin-top:auto;">
                        <span>${modCount}/${modDefs.length} ${tHr('Modules', '모듈')}</span>
                        ${lvKey === 'Level A' ? `<span>${activeAssigned.length} ${tHr('Staff', '명')}</span>` : ''}
                    </div>
                </button>
            `;
        }).join('');

        const moduleRowsHtml = modDefs.map(m => `
            <tr>
                <td>
                    <strong style="color:var(--text-primary);">${esc(tHr(m.label_en, m.label_ko))}</strong>
                </td>
                ${VALID_LEVELS.map(lvKey => {
                    const cfg = draft[lvKey] || {};
                    const checked = Array.isArray(cfg.allowed_views) && cfg.allowed_views.includes(m.key);
                    const isLocked = lvKey === 'Level A' && ['dashboard', 'schedule', 'settings'].includes(m.key);
                    return `
                        <td class="text-center ${lvKey === selectedKey ? 'is-selected-col' : ''}">
                            <label class="hr-perm-chk-wrap ${isLocked ? 'is-locked' : ''}" title="${isLocked ? tHr('Required for Level A Admin safety', 'Level A 관리자 보호를 위해 필수 유지됩니다') : `${lvKey} — ${m.label_en}`}">
                                <input type="checkbox" class="hr-perm-chk hr-lvl-mod-chk" data-lvl="${esc(lvKey)}" data-mod="${esc(m.key)}" ${checked ? 'checked' : ''} ${isLocked ? 'disabled' : ''}>
                            </label>
                        </td>
                    `;
                }).join('')}
            </tr>
        `).join('');

        const invSubRowsHtml = invSubDefs.map(sub => `
            <tr>
                <td>
                    <strong style="color:var(--text-primary);">${esc(tHr(sub.label_en, sub.label_ko))}</strong>
                    <small style="display:block; font-size:11px; color:var(--text-muted);">${tHr('Applies when Inventory / BOM module is enabled (Inventory Status & 3D Map stay accessible)', 'Inventory 모듈 활성화 시 적용 (해제하면 Inventory Status & 3D MAP만 접근 가능)')}</small>
                </td>
                ${VALID_LEVELS.map(lvKey => {
                    const cfg = draft[lvKey] || {};
                    const hasInvMod = Array.isArray(cfg.allowed_views) && cfg.allowed_views.includes('inventory');
                    const isRestricted = Array.isArray(cfg.restricted_inv_tabs) && cfg.restricted_inv_tabs.includes(sub.key);
                    const allowed = hasInvMod && !isRestricted;
                    return `
                        <td class="text-center ${lvKey === selectedKey ? 'is-selected-col' : ''}">
                            <label class="hr-perm-chk-wrap ${!hasInvMod ? 'is-disabled' : ''}" title="${!hasInvMod ? tHr('Enable Inventory / BOM module first', '먼저 Inventory / BOM 모듈을 허용하세요') : `${lvKey} — ${sub.label_en}`}">
                                <input type="checkbox" class="hr-perm-chk hr-lvl-invsub-chk" data-lvl="${esc(lvKey)}" data-invsub="${esc(sub.key)}" ${allowed ? 'checked' : ''} ${!hasInvMod ? 'disabled' : ''}>
                            </label>
                        </td>
                    `;
                }).join('')}
            </tr>
        `).join('');

        const featureRowsHtml = featDefs.map(ft => `
            <tr>
                <td>
                    <strong style="color:var(--text-primary);">${esc(tHr(ft.label_en, ft.label_ko))}</strong>
                    <small style="display:block; font-size:11px; color:var(--text-muted);">${esc(tHr(ft.hint_en, ft.hint_ko))}</small>
                </td>
                ${VALID_LEVELS.map(lvKey => {
                    const cfg = draft[lvKey] || {};
                    const checked = Boolean(cfg[ft.key]);
                    const isLocked = lvKey === 'Level A' && ft.key === 'can_manage_hr';
                    return `
                        <td class="text-center ${lvKey === selectedKey ? 'is-selected-col' : ''}">
                            <label class="hr-perm-chk-wrap ${isLocked ? 'is-locked' : ''}" title="${isLocked ? tHr('Level A always retains HR Admin & Level Settings access', 'Level A는 항상 HR 및 레벨 설정 관리 권한을 유지합니다') : `${lvKey} — ${ft.label_en}`}">
                                <input type="checkbox" class="hr-perm-chk hr-lvl-feat-chk" data-lvl="${esc(lvKey)}" data-feat="${esc(ft.key)}" ${checked ? 'checked' : ''} ${isLocked ? 'disabled' : ''}>
                            </label>
                        </td>
                    `;
                }).join('')}
            </tr>
        `).join('');

        const selAllowedMods = Array.isArray(selCfg.allowed_views) && selCfg.allowed_views.length > 0
            ? selCfg.allowed_views
            : ['dashboard'];
        const selAssignedEmps = staffByLevel[selectedKey] || [];

        return `
            <div style="display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap; margin-bottom:12px; padding:12px 14px; border-radius:12px; background:var(--bg-card); border:1px solid var(--border-color);">
                <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
                    <strong style="font-size:14px; color:var(--text-primary);">🛡️ ${tHr('ERP Access Level Configuration (Level A – Level F)', 'ERP 레벨별 접근 권한 설정 (Level A ~ Level F)')}</strong>
                    ${uiState.levelDirty
                        ? `<span class="badge" style="background:rgba(245,158,11,0.16); color:#b45309; border:1px solid rgba(245,158,11,0.4); font-weight:800;">● ${tHr('Unsaved Changes', '저장되지 않은 변경사항')}</span>`
                        : `<span class="badge badge-success" style="font-weight:800;">✓ ${tHr('Saved', '저장됨')}${updatedLabel ? ` · ${esc(updatedLabel)}` : ''}</span>`}
                </div>
                <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                    <button type="button" class="btn btn-secondary" id="btnHrResetLevels">
                        <i data-lucide="rotate-ccw"></i> ${tHr('Reset Defaults', '기본값 복원')}
                    </button>
                    <button type="button" class="btn btn-primary" id="btnHrSaveLevels" style="${uiState.levelDirty ? 'box-shadow:0 4px 14px rgba(37,99,235,0.38);' : ''}">
                        <i data-lucide="save"></i> ${tHr('Save & Sync Levels', '레벨 설정 저장 및 적용')}
                    </button>
                </div>
            </div>

            <div class="hr-level-card-grid">
                ${levelCardsHtml}
            </div>

            <section class="panel-card" style="padding:14px 16px;">
                <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap; margin-bottom:10px;">
                    <div>
                        <h3 class="card-title" style="margin:0; font-size:14.5px;">📋 ${tHr('Permission Matrix by Level', '레벨별 메뉴 및 기능 권한 매트릭스')}</h3>
                        <small style="color:var(--text-muted);">${tHr('Check or uncheck modules and feature permissions for each level, then click "Save & Sync Levels" to apply immediately across the ERP.', '각 레벨의 메뉴 접근 및 기능 권한을 체크한 뒤 [레벨 설정 저장 및 적용]을 누르면 ERP 전체에 즉시 반영됩니다.')}</small>
                    </div>
                </div>
                <div class="table-container" style="overflow-x:auto;">
                    <table class="hr-perm-table">
                        <thead>
                            <tr>
                                <th>${tHr('Module / Permission', '메뉴 / 세부 권한')}</th>
                                ${VALID_LEVELS.map(lvKey => {
                                    const st = getLevelStyle(lvKey);
                                    return `
                                        <th class="${lvKey === selectedKey ? 'is-selected-col' : ''}" style="cursor:pointer;" data-select-level="${esc(lvKey)}">
                                            <span class="badge" style="background:${st.bg}; color:${st.fg}; border:1px solid ${st.fg}33; font-weight:800;">${esc(lvKey)}</span>
                                        </th>
                                    `;
                                }).join('')}
                            </tr>
                        </thead>
                        <tbody>
                            <tr class="hr-perm-group-row"><td colspan="7">1. ${tHr('MAIN ERP MODULES (SIDEBAR ACCESS)', '메인 메뉴 접근 권한 (사이드바 모듈)')}</td></tr>
                            ${moduleRowsHtml}
                            <tr class="hr-perm-group-row"><td colspan="7">2. ${tHr('INVENTORY SUB-TABS (DB ACCESS)', '인벤토리 하위 DB 접근 권한')}</td></tr>
                            ${invSubRowsHtml}
                            <tr class="hr-perm-group-row"><td colspan="7">3. ${tHr('FEATURE & ACTION PERMISSIONS', '세부 기능 및 편집 권한')}</td></tr>
                            ${featureRowsHtml}
                        </tbody>
                    </table>
                </div>
            </section>

            <div class="hr-level-detail-grid">
                <section class="panel-card" style="padding:14px 16px;">
                    <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:12px;">
                        <div style="display:flex; align-items:center; gap:8px;">
                            <span class="badge" style="background:${selStyle.bg}; color:${selStyle.fg}; border:1px solid ${selStyle.fg}33; font-weight:800; font-size:12.5px;">${esc(selectedKey)}</span>
                            <h3 class="card-title" style="margin:0; font-size:14px;">${tHr('Level Profile & Start Page', '선택 레벨 이름 · 기본 시작 페이지')}</h3>
                        </div>
                        <button type="button" class="btn-mini" id="btnHrResetSingleLevel" data-lvl="${esc(selectedKey)}" title="${tHr('Reset only this level to default', '이 레벨만 기본값으로 복원')}">
                            ↺ ${tHr('Reset', '초기화')} ${esc(selectedKey)}
                        </button>
                    </div>
                    <div style="display:flex; flex-direction:column; gap:10px;">
                        <div class="form-group" style="margin:0;">
                            <label for="hrLvlLabelInput" style="font-size:12px; font-weight:700; color:var(--text-secondary);">${tHr('Level Display Title', '레벨 표시 명칭')}</label>
                            <input type="text" id="hrLvlLabelInput" value="${esc(selCfg.label_en || '')}" placeholder="e.g. Level D — Sales Coordinator" style="width:100%; height:36px; padding:0 11px; border-radius:9px; border:1px solid var(--border-color); background:var(--bg-card); color:var(--text-primary); font-weight:700;">
                        </div>
                        <div class="form-group" style="margin:0;">
                            <label for="hrLvlDefaultViewSelect" style="font-size:12px; font-weight:700; color:var(--text-secondary);">${tHr('Default Start Page on Login', '로그인 시 기본 시작 페이지')}</label>
                            <select id="hrLvlDefaultViewSelect" style="width:100%; height:36px; padding:0 10px; border-radius:9px; border:1px solid var(--border-color); background:var(--bg-card); color:var(--text-primary); font-weight:700;">
                                ${modDefs.filter(m => selAllowedMods.includes(m.key)).map(m => `
                                    <option value="${esc(m.key)}" ${selCfg.default_view === m.key ? 'selected' : ''}>${esc(tHr(m.label_en, m.label_ko))}</option>
                                `).join('')}
                            </select>
                        </div>
                        <div class="form-group" style="margin:0;">
                            <label for="hrLvlDescInput" style="font-size:12px; font-weight:700; color:var(--text-secondary);">${tHr('Description / Policy Note', '권한 설명 / 메모')}</label>
                            <textarea id="hrLvlDescInput" rows="2" placeholder="${tHr('Describe what this access level covers...', '이 권한 레벨의 역할 및 접근 범위를 입력하세요...')}" style="width:100%; padding:8px 11px; border-radius:9px; border:1px solid var(--border-color); background:var(--bg-card); color:var(--text-primary); font-size:12.5px; resize:vertical;">${esc(selCfg.description || '')}</textarea>
                        </div>
                    </div>
                </section>

                <section class="panel-card" style="padding:14px 16px;">
                    <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:10px;">
                        <h3 class="card-title" style="margin:0; font-size:14px;">👥 ${tHr(`Assigned Employees (${selAssignedEmps.length})`, `이 레벨에 배정된 직원 (${selAssignedEmps.length}명)`)}</h3>
                        <small style="color:var(--text-muted);">${tHr('Click to edit card', '클릭하여 직원 수정')}</small>
                    </div>
                    ${selAssignedEmps.length === 0
                        ? `<div style="padding:20px 12px; text-align:center; border-radius:10px; border:1px dashed var(--border-color); color:var(--text-muted); font-size:12.5px;">${tHr(`No employees are currently assigned to ${selectedKey}.`, `현재 ${selectedKey}에 배정된 직원이 없습니다.`)}</div>`
                        : `<div style="display:flex; flex-wrap:wrap; gap:8px;">
                            ${selAssignedEmps.map(emp => `
                                <button type="button" class="hr-level-staff-chip btn-hr-edit-emp" data-emp-id="${esc(emp.id)}" title="${esc(emp.name)} (${esc(emp.card_id || '')})">
                                    <span>${esc(emp.name)}</span>
                                    <span class="mono" style="font-size:11px; color:var(--text-muted);">${esc(emp.login_id || emp.card_id || '')}</span>
                                    ${(emp.status || 'Active') === 'Inactive' ? `<span class="badge badge-danger" style="font-size:10px; padding:1px 6px;">Inactive</span>` : ''}
                                </button>
                            `).join('')}
                        </div>`}
                </section>
            </div>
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
                            <small style="color:var(--text-muted);">${tHr('Full staff directory, ERP password & access level management is restricted to HR Admins.', '전체 직원 인사정보, ERP 비밀번호 및 레벨 설정 관리는 HR 관리자만 가능합니다.')}</small>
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

        const innerTab = uiState.staffInnerTab === 'levels' ? 'levels' : 'list';
        const innerTabsHtml = `
            <div class="hr-subtabs" role="tablist" aria-label="Employee Details Sub-Tabs">
                <button type="button" class="hr-subtab-btn hr-staff-inner-tab-btn ${innerTab === 'list' ? 'is-active' : ''}" data-staff-inner-tab="list">
                    <i data-lucide="users" style="width:15px; height:15px;"></i>
                    <span>${tHr(`Employee List (${employees.length})`, `직원 목록 (${employees.length})`)}</span>
                </button>
                <button type="button" class="hr-subtab-btn hr-staff-inner-tab-btn ${innerTab === 'levels' ? 'is-active' : ''}" data-staff-inner-tab="levels">
                    <i data-lucide="shield-check" style="width:15px; height:15px;"></i>
                    <span>${tHr('Level Settings (Level A–F)', '레벨 권한 설정 (Level A~F)')}</span>
                    ${uiState.levelDirty ? `<span style="display:inline-block; width:7px; height:7px; border-radius:50%; background:#fbbf24;"></span>` : ''}
                </button>
            </div>
        `;

        if (innerTab === 'levels') {
            return `${innerTabsHtml}${buildLevelSettingsTabHtml(employees)}`;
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
            ? `<tr><td colspan="11" style="text-align:center; padding:28px; color:var(--text-muted);">${tHr('No employees match the current filter.', '조건에 맞는 직원이 없습니다.')}</td></tr>`
            : filtered.map(e => {
                const lv = resolveEmployeeLevel(e);
                const lvStyle = getLevelStyle(lv);
                const aprBadgeHtml = (window.HRApprovalsModule && typeof window.HRApprovalsModule.getEmployeeApprovalGrade === 'function' && typeof window.HRApprovalsModule.buildApprovalGradeBadgeHtml === 'function')
                    ? window.HRApprovalsModule.buildApprovalGradeBadgeHtml(window.HRApprovalsModule.getEmployeeApprovalGrade(e), true)
                    : '<span class="badge badge-others">-</span>';
                const sd = getEmployeeStartDate(e);
                const tenure = formatEmploymentTenure(sd);
                const isInactive = (e.status || 'Active') === 'Inactive';
                const emailText = String(e.email || '').trim() || '-';
                return `
                    <tr data-emp-id="${esc(e.id)}" style="${isInactive ? 'opacity:0.62;' : ''} cursor:pointer;">
                        <td class="mono" style="font-weight:700; color:var(--primary-light);">${esc(e.card_id || '-')}</td>
                        <td><strong style="color:var(--text-primary);">${esc(e.name || '-')}</strong></td>
                        <td class="hr-staff-role-cell" title="${esc(e.card_type || '-')}">${esc(e.card_type || '-')}</td>
                        <td class="text-center">
                            <span class="badge" style="background:${lvStyle.bg}; color:${lvStyle.fg}; border:1px solid ${lvStyle.fg}33; font-weight:800;">${esc(lv)}</span>
                        </td>
                        <td class="text-center">${aprBadgeHtml}</td>
                        <td class="mono" style="font-weight:700; color:var(--text-primary);">${esc(e.login_id || '-')}</td>
                        <td class="hr-staff-contact-cell" title="${esc(emailText)}">${esc(emailText)}</td>
                        <td class="text-center mono" style="font-weight:600;">${esc(sd || '-')}</td>
                        <td class="text-center">
                            <span class="badge" style="${sd ? 'background:#ecfdf5; color:#047857; border:1px solid #a7f3d0;' : 'background:#f1f5f9; color:#64748b; border:1px solid #e2e8f0;'} font-weight:700;">
                                ${esc(tenure)}
                            </span>
                        </td>
                        <td class="text-center">
                            <label class="hr-status-toggle-wrap" title="${tHr('Toggle Active / Inactive', '재직(Active) / 비활성(Inactive) 전환')}">
                                <input type="checkbox" class="hr-emp-status-toggle" data-emp-id="${esc(e.id)}" ${isInactive ? '' : 'checked'}>
                                <span class="hr-status-toggle-track"></span>
                                <span class="hr-status-toggle-text ${isInactive ? 'is-inactive' : 'is-active'}">${isInactive ? 'Inactive' : 'Active'}</span>
                            </label>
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
            ${innerTabsHtml}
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

                <div class="table-container" style="overflow-x:auto;">
                    <table class="data-table hr-staff-singleline-table">
                        <thead>
                            <tr>
                                <th style="width:98px;">Card ID</th>
                                <th style="width:140px;">${tHr('Name', '성명')}</th>
                                <th style="width:165px;">${tHr('Role', '부서 / 직무')}</th>
                                <th class="text-center" style="width:82px;">${tHr('ERP Level', 'ERP 등급')}</th>
                                <th class="text-center" style="width:130px;">${tHr('Approval', '결재 등급')}</th>
                                <th style="width:90px;">${tHr('Login ID', '로그인 ID')}</th>
                                <th>${tHr('E-Mail', '이메일')}</th>
                                <th class="text-center" style="width:96px;">${tHr('Start Date', '근무시작일')}</th>
                                <th class="text-center" style="width:88px;">${tHr('Period', '근무년월')}</th>
                                <th class="text-center" style="width:108px;">${tHr('Status', '상태')}</th>
                                <th class="text-right" style="width:76px;">${tHr('Action', '관리')}</th>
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
        if (clean === 'staff' || clean === 'employees' || clean === 'employee-details') {
            uiState.subTab = 'staff';
        } else if (clean === 'approvals' || clean === 'approval' || clean === 'requests') {
            uiState.subTab = 'approvals';
        } else {
            uiState.subTab = 'attendance';
        }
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
        const isStaffView = uiState.subTab === 'staff';
        const isApprovalsView = uiState.subTab === 'approvals';
        const isTimesheetView = !isStaffView && !isApprovalsView;

        const pageTitle = isStaffView
            ? tHr('HR — Employee Details', 'HR — Employee Details (직원 신상 · ERP 계정)')
            : (isApprovalsView
                ? tHr('Approvals', '전자결재 (휴가 · 자재구매/발주)')
                : tHr('HR — Timesheet', 'HR — Timesheet (출/퇴근 기록 관리)'));

        const bodyHtml = isStaffView
            ? buildStaffTabHtml(activeEmp, employees)
            : (isApprovalsView
                ? (window.HRApprovalsModule && typeof window.HRApprovalsModule.buildHtml === 'function'
                    ? window.HRApprovalsModule.buildHtml(activeEmp, employees)
                    : `<div class="panel-card" style="padding:24px; text-align:center;">Approvals module loading...</div>`)
                : buildAttendanceTabHtml(activeEmp, allRecords, employees));

        container.innerHTML = `
            <header class="page-header ${isTimesheetView ? 'hr-timesheet-page-header' : ''}" style="margin-bottom:14px;">
                <div>
                    <h2>${pageTitle}</h2>
                </div>
                ${!isStaffView ? `
                <div class="header-actions" style="display:flex; gap:8px; flex-wrap:wrap;">
                    <button type="button" class="btn btn-secondary" id="btnHrHeaderSync">
                        <i data-lucide="refresh-cw"></i> ${tHr('Sync Cloud', '클라우드 동기화')}
                    </button>
                </div>` : ''}
            </header>

            ${isTimesheetView ? buildClockHeroHtml(activeEmp, allRecords, employees) : ''}

            <div id="hrSubTabBody">
                ${bodyHtml}
            </div>
        `;

        bindHrEvents(container, activeEmp, allRecords, employees);
        if (isApprovalsView && window.HRApprovalsModule && typeof window.HRApprovalsModule.bindEvents === 'function') {
            window.HRApprovalsModule.bindEvents(container);
        }
        if (isTimesheetView) {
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
                const allowActual = Boolean(activeShift.allow_overtime_actual);
                const effNow = resolveEffectiveWorkTimes(activeShift.clock_in, nowHm, allowActual);
                const lunchPassed = calcStandardLunchOverlapMinutes(activeShift.clock_in, nowHm, allowActual);
                const elapsedExclLunch = calcWorkedMinutes(activeShift.clock_in, nowHm, lunchPassed, 0, allowActual);
                const calcHint = effNow.inClamped
                    ? tHr(' · Calc from 08:00', ' · 08:00부터 계산')
                    : (effNow.outClamped ? tHr(' · Capped 17:00', ' · 17:00 마감') : '');
                pillEl.textContent = tHr(
                    `🟢 Working since ${activeShift.clock_in}${calcHint} · Elapsed ${formatDurationMinutes(elapsedExclLunch)} (12–13 Lunch excl.)`,
                    `🟢 근무 중 · 출근 ${activeShift.clock_in}${calcHint} · 경과 ${formatDurationMinutes(elapsedExclLunch)} (점심 12~13시 제외)`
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
        container.querySelector('#btnHrMobileGoWorkstatus')?.addEventListener('click', () => {
            if (window.ERPApp && typeof window.ERPApp.navigateShell === 'function') {
                window.ERPApp.navigateShell('workstatus', { tab: 'board' });
            } else {
                window.location.href = 'workstatus.html';
            }
        });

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

        container.querySelectorAll('.hr-subtab-btn[data-hr-subtab]').forEach(btn => {
            btn.addEventListener('click', () => {
                const targetSub = btn.dataset.hrSubtab;
                if (!targetSub) return;
                uiState.subTab = targetSub;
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

        // Staff Directory & Level Settings inner tabs
        container.querySelectorAll('.hr-staff-inner-tab-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const nextTab = btn.dataset.staffInnerTab === 'levels' ? 'levels' : 'list';
                if (uiState.staffInnerTab === nextTab) return;
                uiState.staffInnerTab = nextTab;
                if (nextTab === 'levels') ensureLevelDraft(false);
                renderHrModule(container);
            });
        });

        // Level Settings tab controls
        container.querySelectorAll('[data-select-level]').forEach(el => {
            el.addEventListener('click', () => {
                const lv = el.dataset.selectLevel;
                if (lv && VALID_LEVELS.includes(lv) && uiState.selectedLevelKey !== lv) {
                    uiState.selectedLevelKey = lv;
                    renderHrModule(container);
                }
            });
        });

        container.querySelectorAll('.hr-lvl-mod-chk').forEach(chk => {
            chk.addEventListener('change', () => {
                const lv = chk.dataset.lvl;
                const mod = chk.dataset.mod;
                const draft = ensureLevelDraft(false);
                if (!draft[lv]) return;
                const cur = Array.isArray(draft[lv].allowed_views) ? [...draft[lv].allowed_views] : [];
                if (chk.checked) {
                    if (!cur.includes(mod)) cur.push(mod);
                } else {
                    const idx = cur.indexOf(mod);
                    if (idx !== -1) cur.splice(idx, 1);
                }
                if (cur.length === 0) {
                    cur.push(mod);
                    chk.checked = true;
                    showToast(tHr('Each level must have at least 1 module enabled.', '각 레벨은 최소 1개 이상의 메뉴가 허용되어야 합니다.'));
                    return;
                }
                draft[lv].allowed_views = cur;
                if (!cur.includes(draft[lv].default_view)) {
                    draft[lv].default_view = cur[0];
                }
                uiState.selectedLevelKey = lv;
                uiState.levelDirty = true;
                renderHrModule(container);
            });
        });

        container.querySelectorAll('.hr-lvl-invsub-chk').forEach(chk => {
            chk.addEventListener('change', () => {
                const lv = chk.dataset.lvl;
                const subKey = chk.dataset.invsub;
                const draft = ensureLevelDraft(false);
                if (!draft[lv]) return;
                const restricted = Array.isArray(draft[lv].restricted_inv_tabs) ? [...draft[lv].restricted_inv_tabs] : [];
                if (chk.checked) {
                    draft[lv].restricted_inv_tabs = restricted.filter(k => k !== subKey);
                } else if (!restricted.includes(subKey)) {
                    restricted.push(subKey);
                    draft[lv].restricted_inv_tabs = restricted;
                }
                uiState.selectedLevelKey = lv;
                uiState.levelDirty = true;
                renderHrModule(container);
            });
        });

        container.querySelectorAll('.hr-lvl-feat-chk').forEach(chk => {
            chk.addEventListener('change', () => {
                const lv = chk.dataset.lvl;
                const feat = chk.dataset.feat;
                const draft = ensureLevelDraft(false);
                if (!draft[lv]) return;
                draft[lv][feat] = Boolean(chk.checked);
                uiState.selectedLevelKey = lv;
                uiState.levelDirty = true;
                renderHrModule(container);
            });
        });

        container.querySelector('#hrLvlLabelInput')?.addEventListener('input', (e) => {
            const draft = ensureLevelDraft(false);
            const lv = uiState.selectedLevelKey;
            if (!draft[lv]) return;
            draft[lv].label_en = e.target.value;
            draft[lv].label_ko = e.target.value;
            uiState.levelDirty = true;
        });

        container.querySelector('#hrLvlDefaultViewSelect')?.addEventListener('change', (e) => {
            const draft = ensureLevelDraft(false);
            const lv = uiState.selectedLevelKey;
            if (!draft[lv]) return;
            draft[lv].default_view = e.target.value;
            uiState.levelDirty = true;
            renderHrModule(container);
        });

        container.querySelector('#hrLvlDescInput')?.addEventListener('input', (e) => {
            const draft = ensureLevelDraft(false);
            const lv = uiState.selectedLevelKey;
            if (!draft[lv]) return;
            draft[lv].description = e.target.value;
            draft[lv].description_ko = e.target.value;
            uiState.levelDirty = true;
        });

        container.querySelector('#btnHrSaveLevels')?.addEventListener('click', saveLevelDraftAndSync);
        container.querySelector('#btnHrResetLevels')?.addEventListener('click', resetLevelDraftToDefaults);
        container.querySelector('#btnHrResetSingleLevel')?.addEventListener('click', (e) => {
            const lv = e.currentTarget.dataset.lvl || uiState.selectedLevelKey;
            if (!window.ERPLevelConfig) return;
            const defaults = window.ERPLevelConfig.getDefaults();
            if (!defaults[lv]) return;
            const draft = ensureLevelDraft(false);
            draft[lv] = defaults[lv];
            uiState.levelDirty = true;
            renderHrModule(container);
            showToast(tHr(`↺ ${lv} reset to defaults (Click "Save & Sync Levels" to apply)`, `↺ ${lv} 기본값으로 복원됨 ([레벨 설정 저장 및 적용]을 눌러 반영하세요)`));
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
        container.querySelectorAll('.hr-emp-status-toggle').forEach(chk => {
            chk.addEventListener('click', (e) => e.stopPropagation());
            chk.addEventListener('change', async (e) => {
                e.stopPropagation();
                const emp = employees.find(x => String(x.id) === String(chk.dataset.empId));
                if (!emp) return;
                const nextStatus = chk.checked ? 'Active' : 'Inactive';
                try {
                    await saveEmployeeCard({ ...emp, status: nextStatus }, emp.id);
                    showToast(tHr(
                        `✓ ${emp.name}: Status set to ${nextStatus}`,
                        `✓ ${emp.name}: 상태가 ${nextStatus === 'Active' ? '재직(Active)' : '비활성(Inactive)'}(으)로 변경되었습니다`
                    ));
                    renderHrModule(container);
                } catch (err) {
                    chk.checked = !chk.checked;
                    alert(tHr('Failed to update status: ', '상태 변경 실패: ') + (err?.message || err));
                }
            });
        });

        const staffTbody = container.querySelector('#hrStaffTableBody');
        if (staffTbody) {
            staffTbody.addEventListener('click', (e) => {
                if (e.target.closest('button, label.hr-status-toggle-wrap, input.hr-emp-status-toggle')) return;
                const row = e.target.closest('tr[data-emp-id]');
                if (!row) return;
                const emp = employees.find(x => String(x.id) === String(row.dataset.empId));
                if (emp) openEmployeeModal(emp);
            });
        }
    }

    window.addEventListener('storage', (e) => {
        if (e.key === GEOFENCE_STORAGE_KEY) {
            uiState.geoState = { status: 'idle', distanceM: null, accuracyM: null, lat: null, lng: null, checkedAt: 0, errorMsg: '' };
            if (document.getElementById('hrModuleRoot')) renderHrModule();
            return;
        }
        if (e.key === ATTENDANCE_STORAGE_KEY || e.key === CONTACTS_STORAGE_KEY || (window.ERPLevelConfig && e.key === window.ERPLevelConfig.STORAGE_KEY)) {
            if (window.ERPLevelConfig && e.key === window.ERPLevelConfig.STORAGE_KEY && !uiState.levelDirty) {
                window.ERPLevelConfig.reloadFromStorage();
                uiState.levelDraft = window.ERPLevelConfig.getAll();
            }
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
