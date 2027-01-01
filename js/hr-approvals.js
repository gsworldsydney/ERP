// ============================================================
// GSWORLD TOTAL ERP SYSTEM - HR Electronic Approval Module (전자결재 요청)
// File: js/hr-approvals.js (Mounted inside HR -> Approvals subtab)
// Features:
//   1. Leave Requests (휴가 신청서: 날짜 단위 1일=7.6h 기준 / 시간 단위 신청 지원),
//      Material Purchase / Order (자재 구매·발주), General Requests (기타 품의)
//   2. Dedicated Approval Grades (직원 ERP 레벨과 별도의 결재 전용 등급):
//      - Grade A: 최고 결재권자 (Final Approver)
//      - Grade B: 중간 관리자 (Middle Manager)
//      - Grade C: 공장 매니저 (Factory Manager)
//      - Grade D: 결재 기안만 하는 사람 (Requester Only)
//   3. 2-Stage Approval Workflow:
//      Requester (기안자) -> Middle Approver (Grade B/C) -> Final Approver (Grade A)
//   4. Middle & Final Approvers can Approve (승인) or Reject (반려 with reason)
//   5. Requester can Cancel (요청 취소) anytime BEFORE Middle Approval is completed
//   6. Cloud-synced via Supabase `erp_settings` (`erp_hr_approvals_v1`, `erp_hr_approval_config_v1`)
// ============================================================

(function () {
    'use strict';

    const APPROVALS_STORAGE_KEY = 'gsworld_erp_hr_approvals_v1';
    const APPROVALS_DELETED_KEY = 'gsworld_erp_hr_approvals_deleted_v1';
    const APPROVALS_CLOUD_KEY = 'erp_hr_approvals_v1';
    const CONFIG_STORAGE_KEY = 'gsworld_erp_hr_approval_config_v1';
    const CONFIG_CLOUD_KEY = 'erp_hr_approval_config_v1';
    const CONTACTS_STORAGE_KEY = 'gsworld_erp_contacts_v2';

    const STANDARD_LEAVE_HOURS_PER_DAY = 7.6; // 1 day = 7.6H (7h 36m)
    const LUNCH_START_MIN = 12 * 60;          // 12:00
    const LUNCH_END_MIN = 13 * 60;            // 13:00

    const APPROVAL_GRADES = {
        A: {
            code: 'A',
            en: 'Final Approver',
            ko: '최고 결재권자',
            descEn: 'Final Approval & Approval Line Admin',
            descKo: '최종 결재 승인/반려 및 결재선 관리',
            bg: '#dbeafe',
            fg: '#1d4ed8',
            border: '#93c5fd'
        },
        B: {
            code: 'B',
            en: 'Middle Manager',
            ko: '중간 관리자',
            descEn: 'Middle Approval (Step 1) & Team Review',
            descKo: '중간 결재 승인/반려 및 결재선 관리',
            bg: '#ede9fe',
            fg: '#6d28d9',
            border: '#c4b5fd'
        },
        C: {
            code: 'C',
            en: 'Factory Manager',
            ko: '공장 매니저',
            descEn: 'Middle Approval (Step 1 · Factory)',
            descKo: '공장 중간 결재 승인/반려',
            bg: '#fef3c7',
            fg: '#b45309',
            border: '#fcd34d'
        },
        D: {
            code: 'D',
            en: 'Requester Only',
            ko: '결재 기안만 하는 사람',
            descEn: 'Submit & Cancel Own Requests Only',
            descKo: '결재 요청서 작성 및 중간결재 전 취소만 가능',
            bg: '#f1f5f9',
            fg: '#475569',
            border: '#cbd5e1'
        }
    };

    const VALID_APPROVAL_GRADES = ['A', 'B', 'C', 'D'];

    const DOC_TYPES = {
        leave: {
            key: 'leave',
            icon: '🏖️',
            en: 'Leave Request',
            ko: '휴가 신청서',
            bg: '#dbeafe',
            fg: '#1d4ed8'
        },
        material: {
            key: 'material',
            icon: '📦',
            en: 'Material Purchase / Order',
            ko: '자재 구매 / 발주 요청',
            bg: '#fef3c7',
            fg: '#b45309'
        },
        general: {
            key: 'general',
            icon: '📝',
            en: 'General / Expense Request',
            ko: '기타 품의 / 일반 결재',
            bg: '#ede9fe',
            fg: '#6d28d9'
        }
    };

    const LEAVE_TYPES = [
        { key: 'Annual Leave',          en: 'Annual Leave',          ko: '연차 휴가 (Annual Leave)',        half: false },
        { key: 'Sick / Personal',       en: 'Sick / Personal',       ko: '병가 / 개인휴가 (Sick/Personal)', half: false },
        { key: 'Half-Day (AM)',         en: 'Half-Day (AM)',         ko: '오전 반차 (Half-Day AM · 3.8h)',  half: true },
        { key: 'Half-Day (PM)',         en: 'Half-Day (PM)',         ko: '오후 반차 (Half-Day PM · 3.8h)',  half: true },
        { key: 'Unpaid Leave',          en: 'Unpaid Leave',          ko: '무급 휴가 (Unpaid Leave)',        half: false },
        { key: 'Compassionate / Other', en: 'Compassionate / Other', ko: '경조사 / 기타 휴가',             half: false }
    ];

    const GENERAL_CATEGORIES = [
        { key: 'Equipment / Repair', en: 'Equipment / Repair',  ko: '장비 구매 / 수리 요청' },
        { key: 'Expense Claim',      en: 'Expense Claim',       ko: '경비 지출 결의' },
        { key: 'Overtime Request',   en: 'Overtime Request',    ko: '잔업 / 특근 사전 신청' },
        { key: 'General',            en: 'General Approval',    ko: '일반 업무 품의' }
    ];

    const STATUS_META = {
        PENDING_MIDDLE: {
            en: 'Pending Middle Approval',
            ko: '중간 결재 대기',
            shortEn: 'Pending Middle',
            shortKo: '중간결재 대기',
            bg: '#fef3c7',
            fg: '#b45309',
            border: '#fcd34d'
        },
        PENDING_FINAL: {
            en: 'Pending Final Approval',
            ko: '최종 결재 대기',
            shortEn: 'Pending Final',
            shortKo: '최종결재 대기',
            bg: '#dbeafe',
            fg: '#1d4ed8',
            border: '#93c5fd'
        },
        APPROVED: {
            en: 'Approved',
            ko: '최종 승인 완료',
            shortEn: 'Approved',
            shortKo: '승인 완료',
            bg: '#dcfce7',
            fg: '#15803d',
            border: '#86efac'
        },
        REJECTED_MIDDLE: {
            en: 'Rejected (Middle)',
            ko: '반려 (중간 결재)',
            shortEn: 'Rejected (Mid)',
            shortKo: '중간 반려',
            bg: '#fee2e2',
            fg: '#b91c1c',
            border: '#fca5a5'
        },
        REJECTED_FINAL: {
            en: 'Rejected (Final)',
            ko: '반려 (최종 결재)',
            shortEn: 'Rejected (Final)',
            shortKo: '최종 반려',
            bg: '#fee2e2',
            fg: '#b91c1c',
            border: '#fca5a5'
        },
        CANCELLED: {
            en: 'Cancelled',
            ko: '요청 취소됨',
            shortEn: 'Cancelled',
            shortKo: '취소됨',
            bg: '#f1f5f9',
            fg: '#475569',
            border: '#cbd5e1'
        }
    };

    const uiState = {
        viewTab: 'inbox',        // 'inbox' (Needs My Action) | 'mine' (My Requests) | 'all' (All Requests)
        docTypeFilter: 'ALL',    // 'ALL' | 'leave' | 'material' | 'general'
        statusFilter: 'ALL',     // 'ALL' | 'PENDING_MIDDLE' | 'PENDING_FINAL' | 'APPROVED' | 'REJECTED' | 'CANCELLED'
        search: '',
        cloudHydrated: false,
        cloudSyncing: false,
        defaultTabInitialized: false,
        materialDraftRows: []
    };

    function tAp(en, ko) {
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

    function formatLocalYmd(dt = new Date()) {
        const d = dt instanceof Date && !isNaN(dt.getTime()) ? dt : new Date();
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    }

    function formatDateTimeShort(isoOrStr) {
        if (!isoOrStr) return '-';
        const d = new Date(isoOrStr);
        if (isNaN(d.getTime())) return String(isoOrStr);
        const dd = String(d.getDate()).padStart(2, '0');
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        const yy = d.getFullYear();
        const hh = String(d.getHours()).padStart(2, '0');
        const mi = String(d.getMinutes()).padStart(2, '0');
        return `${dd}/${mm}/${yy} ${hh}:${mi}`;
    }

    function formatMoney(n) {
        const val = Number(n);
        if (!Number.isFinite(val)) return '0.00';
        return val.toLocaleString('en-AU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }

    function formatHoursClean(hours) {
        const n = Math.round((Number(hours) || 0) * 100) / 100;
        return Number.isInteger(n) ? String(n) : String(Number(n.toFixed(2)));
    }

    function parseHmToMin(hm) {
        const m = String(hm || '').trim().match(/^(\d{1,2}):(\d{2})$/);
        if (!m) return null;
        const h = parseInt(m[1], 10);
        const mi = parseInt(m[2], 10);
        if (h < 0 || h > 23 || mi < 0 || mi > 59) return null;
        return h * 60 + mi;
    }

    function calcHoursBetweenTimes(fromHm, toHm) {
        const s = parseHmToMin(fromHm);
        const e = parseHmToMin(toHm);
        if (s === null || e === null || e <= s) return 0;
        const lunchOverlap = Math.max(0, Math.min(e, LUNCH_END_MIN) - Math.max(s, LUNCH_START_MIN));
        const netMin = Math.max(0, (e - s) - lunchOverlap);
        return Math.round((netMin / 60) * 100) / 100;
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
            name: 'Jun Park',
            role: 'Level A',
            level: 'Level A',
            is_admin: true
        };
    }

    function getEmployeesList() {
        if (window.HRModule && typeof window.HRModule.getEmployees === 'function') {
            const list = window.HRModule.getEmployees();
            if (Array.isArray(list) && list.length > 0) return list;
        }
        try {
            const raw = JSON.parse(localStorage.getItem(CONTACTS_STORAGE_KEY) || '[]');
            if (Array.isArray(raw)) {
                return raw.filter(c => c && (String(c.category || '').toLowerCase() === 'employee' || String(c.card_id || '').toUpperCase().startsWith('EM')));
            }
        } catch (_) {}
        return [];
    }

    function resolveEmpLevel(emp) {
        if (!emp) return 'Level F';
        const raw = String(emp.level || emp.role || emp.discount_note || '').trim();
        const m = raw.match(/Level\s*[A-F]/i);
        if (m) return 'Level ' + m[0].slice(-1).toUpperCase();
        if (emp.is_admin || raw.toLowerCase() === 'admin') return 'Level A';
        return 'Level E';
    }

    function getEmpKey(emp) {
        if (!emp) return '';
        return String(emp.card_id || emp.login_id || emp.name || '').trim();
    }

    function getAllLookupKeysForEmp(emp) {
        if (!emp) return [];
        return [emp.card_id, emp.login_id, emp.name]
            .map(v => String(v || '').trim().toLowerCase())
            .filter(Boolean);
    }

    function isSamePerson(targetRef, emp) {
        if (!targetRef || !emp) return false;
        const clean = (v) => String(v || '').trim().toLowerCase();
        const tCard = clean(targetRef.card_id);
        const tLogin = clean(targetRef.login_id);
        const tName = clean(targetRef.name);
        const eCard = clean(emp.card_id);
        const eLogin = clean(emp.login_id);
        const eName = clean(emp.name);
        if (tCard && eCard && tCard === eCard) return true;
        if (tLogin && eLogin && tLogin === eLogin) return true;
        if (tCard && eLogin && tCard === eLogin) return true;
        if (tLogin && eCard && tLogin === eCard) return true;
        if (tName && eName && tName === eName) return true;
        return false;
    }

    // ============================================================
    // 1. Approval Grades (결재 전용 등급: A / B / C / D)
    //    Completely separate from ERP Access Level (Level A ~ F)
    // ============================================================
    function normalizeApprovalGrade(raw) {
        const clean = String(raw || '').trim().toUpperCase();
        if (VALID_APPROVAL_GRADES.includes(clean)) return clean;
        return '';
    }

    function matchNameHint(emp, hint) {
        if (!emp || !hint) return false;
        const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9가-힣]+/g, ' ').trim();
        const hay = `${norm(emp.name)} ${norm(emp.login_id)}`.trim();
        const target = norm(hint);
        if (!hay || !target) return false;
        if (hay === target || hay.includes(target)) return true;
        const tokens = target.split(' ').filter(Boolean);
        return tokens.length > 0 && tokens.every(tk => hay.includes(tk));
    }

    function findEmployeeByNameHint(list, hint) {
        return (list || []).find(e => matchNameHint(e, hint)) || null;
    }

    function getFallbackApprovalGrade(emp) {
        if (matchNameHint(emp, 'jake kang')) return 'C';    // 공장 매니저
        if (matchNameHint(emp, 'yongmi cho')) return 'B';   // 중간 관리자
        if (matchNameHint(emp, 'patrick choi')) return 'A'; // 최고 결재권자
        const erpLvl = resolveEmpLevel(emp);
        if (erpLvl === 'Level A') return 'A';
        if (erpLvl === 'Level B') return 'B';
        if (erpLvl === 'Level D') return 'C'; // Factory Managers default to C
        return 'D'; // Requester Only by default
    }

    function getEmployeeApprovalGrade(emp, cfgOverride = null) {
        if (!emp) return 'D';
        const cfg = cfgOverride || loadApprovalConfig();
        const gradesMap = (cfg && cfg.grades && typeof cfg.grades === 'object') ? cfg.grades : {};
        const keys = getAllLookupKeysForEmp(emp);
        for (const k of keys) {
            const direct = normalizeApprovalGrade(gradesMap[k]);
            if (direct) return direct;
        }
        // Also check contact card's discounts._approval_grade if saved via Employee HR Card
        const cardGrade = normalizeApprovalGrade(emp.approval_grade || (emp.discounts && emp.discounts._approval_grade));
        if (cardGrade) return cardGrade;

        // Try matching employee card from storage if `emp` is a slim session object
        const empCard = getEmployeesList().find(c => isSamePerson(c, emp));
        if (empCard) {
            const cardKeys = getAllLookupKeysForEmp(empCard);
            for (const k of cardKeys) {
                const hit = normalizeApprovalGrade(gradesMap[k]);
                if (hit) return hit;
            }
            const cGrade = normalizeApprovalGrade(empCard.approval_grade || (empCard.discounts && empCard.discounts._approval_grade));
            if (cGrade) return cGrade;
        }
        return getFallbackApprovalGrade(emp);
    }

    function setEmployeeApprovalGrade(emp, gradeCode, pushCloud = true) {
        const cleanGrade = normalizeApprovalGrade(gradeCode) || 'D';
        const cfg = loadApprovalConfig();
        const nextGrades = { ...(cfg.grades || {}) };
        const keys = getAllLookupKeysForEmp(emp);
        keys.forEach(k => { nextGrades[k] = cleanGrade; });
        return saveApprovalConfig({ ...cfg, grades: nextGrades }, pushCloud);
    }

    function getApprovalGradeMeta(gradeCode) {
        const code = normalizeApprovalGrade(gradeCode) || 'D';
        return APPROVAL_GRADES[code] || APPROVAL_GRADES.D;
    }

    function buildApprovalGradeBadgeHtml(gradeCode, compact = false) {
        const g = getApprovalGradeMeta(gradeCode);
        const text = compact ? `${g.code} · ${tAp(g.en, g.ko)}` : `${tAp('Grade', '결재')} ${g.code} · ${tAp(g.en, g.ko)}`;
        return `<span class="badge" style="background:${g.bg}; color:${g.fg}; border:1px solid ${g.border}; font-weight:800; font-size:11px; white-space:nowrap;">${esc(text)}</span>`;
    }

    function buildPersonRef(emp) {
        if (!emp) return { card_id: '', login_id: '', name: '', level: '', approval_grade: 'D' };
        return {
            card_id: String(emp.card_id || '').trim(),
            login_id: String(emp.login_id || '').trim(),
            name: String(emp.name || emp.login_id || 'Staff').trim(),
            level: resolveEmpLevel(emp),
            approval_grade: getEmployeeApprovalGrade(emp)
        };
    }

    function canManageApprovalConfig(emp = getActiveEmployee()) {
        const g = getEmployeeApprovalGrade(emp);
        return g === 'A' || g === 'B' || resolveEmpLevel(emp) === 'Level A';
    }

    function canViewAllApprovals(emp = getActiveEmployee()) {
        const g = getEmployeeApprovalGrade(emp);
        return g === 'A' || g === 'B' || g === 'C' || resolveEmpLevel(emp) === 'Level A';
    }

    function isFinalApproverCandidate(emp, cfgOverride = null) {
        return getEmployeeApprovalGrade(emp, cfgOverride) === 'A';
    }

    function isMiddleApproverCandidate(emp, cfgOverride = null) {
        const g = getEmployeeApprovalGrade(emp, cfgOverride);
        return g === 'B' || g === 'C';
    }

    // ============================================================
    // 2. Storage & Cloud Sync
    // ============================================================
    function loadDeletedIds() {
        try {
            const arr = JSON.parse(localStorage.getItem(APPROVALS_DELETED_KEY) || '[]');
            return Array.isArray(arr) ? arr : [];
        } catch (_) {
            return [];
        }
    }

    function saveDeletedIds(ids) {
        try {
            localStorage.setItem(APPROVALS_DELETED_KEY, JSON.stringify((ids || []).slice(-300)));
        } catch (_) {}
    }

    function loadApprovalRecords() {
        try {
            const raw = JSON.parse(localStorage.getItem(APPROVALS_STORAGE_KEY) || '[]');
            if (!Array.isArray(raw)) return [];
            const delSet = new Set(loadDeletedIds());
            return raw
                .filter(r => r && r.id && !delSet.has(r.id))
                .sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime());
        } catch (_) {
            return [];
        }
    }

    function saveApprovalRecords(records, pushCloud = true) {
        const clean = (Array.isArray(records) ? records : []).slice(0, 1500);
        try {
            localStorage.setItem(APPROVALS_STORAGE_KEY, JSON.stringify(clean));
        } catch (_) {}
        if (pushCloud) {
            pushApprovalsToCloud(clean, loadDeletedIds());
        }
        window.dispatchEvent(new CustomEvent('erp-data-changed', { detail: { source: 'hr-approvals' } }));
    }

    function loadApprovalConfig() {
        try {
            const raw = JSON.parse(localStorage.getItem(CONFIG_STORAGE_KEY) || 'null');
            if (raw && typeof raw === 'object') {
                return {
                    middle_approver: raw.middle_approver || null,
                    final_approver: raw.final_approver || null,
                    lines: (raw.lines && typeof raw.lines === 'object') ? raw.lines : {},
                    grades: (raw.grades && typeof raw.grades === 'object') ? raw.grades : {},
                    updated_at: raw.updated_at || ''
                };
            }
        } catch (_) {}
        return { middle_approver: null, final_approver: null, lines: {}, grades: {}, updated_at: '' };
    }

    function saveApprovalConfig(cfg, pushCloud = true) {
        const clean = {
            middle_approver: cfg.middle_approver || null,
            final_approver: cfg.final_approver || null,
            lines: (cfg.lines && typeof cfg.lines === 'object') ? cfg.lines : {},
            grades: (cfg.grades && typeof cfg.grades === 'object') ? cfg.grades : {},
            updated_at: new Date().toISOString()
        };
        try {
            localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(clean));
        } catch (_) {}
        if (pushCloud) {
            pushConfigToCloud(clean);
        }
        window.dispatchEvent(new CustomEvent('erp-data-changed', { detail: { source: 'hr-approval-config' } }));
        return clean;
    }

    function getApproverCandidateLists(employees = getEmployeesList()) {
        const activeEmps = (employees || []).filter(e => e && (e.status || 'Active') !== 'Inactive');
        const cfg = loadApprovalConfig();
        const gradeA = activeEmps.filter(e => getEmployeeApprovalGrade(e, cfg) === 'A');
        const gradeB = activeEmps.filter(e => getEmployeeApprovalGrade(e, cfg) === 'B');
        const gradeBC = activeEmps.filter(e => {
            const g = getEmployeeApprovalGrade(e, cfg);
            return g === 'B' || g === 'C';
        });
        const gradeAB = activeEmps.filter(e => {
            const g = getEmployeeApprovalGrade(e, cfg);
            return g === 'A' || g === 'B';
        });
        // Middle candidates: Grade B (중간 관리자) & Grade C (공장 매니저); fallback to Grade A only if no B/C exist
        const middleCandidates = gradeBC.length > 0 ? gradeBC : gradeA;
        // Final candidates: Grade A (최고 결재권자) & Grade B (중간 관리자 — e.g. Leave final approver Yongmi Cho)
        const finalCandidates = gradeAB.length > 0 ? gradeAB : middleCandidates;
        return { activeEmps, middleCandidates, finalCandidates, gradeA, gradeB, gradeBC, gradeAB };
    }

    function resolveDefaultApproversForDocType(docType = 'leave', employees = getEmployeesList()) {
        const { activeEmps, middleCandidates, finalCandidates, gradeA } = getApproverCandidateLists(employees);
        const cfg = loadApprovalConfig();
        const typeKey = (docType === 'material' || docType === 'general') ? docType : 'leave';
        const savedLine = (cfg.lines && cfg.lines[typeKey]) ? cfg.lines[typeKey] : null;
        const findIn = (list, ref) => (ref ? list.find(e => isSamePerson(ref, e)) || null : null);

        if (typeKey === 'leave') {
            // Default Leave Line: Jake Kang (Grade C) -> Yongmi Cho (Grade B)
            const midEmp = findIn(activeEmps, savedLine?.middle)
                || findEmployeeByNameHint(activeEmps, 'jake kang')
                || findIn(middleCandidates, cfg.middle_approver)
                || middleCandidates[0]
                || null;
            const finEmp = findIn(activeEmps, savedLine?.final)
                || findEmployeeByNameHint(activeEmps, 'yongmi cho')
                || finalCandidates.find(e => !midEmp || !isSamePerson(buildPersonRef(midEmp), e))
                || finalCandidates[0]
                || null;
            return {
                middle: midEmp ? buildPersonRef(midEmp) : (savedLine?.middle || { card_id: '', login_id: '', name: 'Jake Kang', approval_grade: 'C' }),
                final: finEmp ? buildPersonRef(finEmp) : (savedLine?.final || { card_id: '', login_id: '', name: 'Yongmi Cho', approval_grade: 'B' })
            };
        }

        // Default Material Purchase / General Line: Jake Kang (Grade C) -> Patrick Choi (Grade A)
        const midEmp = findIn(activeEmps, savedLine?.middle)
            || findEmployeeByNameHint(activeEmps, 'jake kang')
            || findIn(middleCandidates, cfg.middle_approver)
            || middleCandidates[0]
            || null;
        const finEmp = findIn(activeEmps, savedLine?.final)
            || findEmployeeByNameHint(activeEmps, 'patrick choi')
            || findIn(finalCandidates, cfg.final_approver)
            || gradeA[0]
            || finalCandidates[0]
            || null;
        return {
            middle: midEmp ? buildPersonRef(midEmp) : (savedLine?.middle || { card_id: '', login_id: '', name: 'Jake Kang', approval_grade: 'C' }),
            final: finEmp ? buildPersonRef(finEmp) : (savedLine?.final || { card_id: '', login_id: '', name: 'Patrick Choi', approval_grade: 'A' })
        };
    }

    function resolveDefaultApprovers(employees = getEmployeesList()) {
        return resolveDefaultApproversForDocType('leave', employees);
    }

    async function pushApprovalsToCloud(records, deletedIds) {
        const client = getSupabaseClient();
        if (!client) return false;
        try {
            const nowIso = new Date().toISOString();
            const { error } = await client
                .from('erp_settings')
                .upsert({
                    setting_key: APPROVALS_CLOUD_KEY,
                    setting_value: {
                        records: records || [],
                        deleted_ids: (deletedIds || []).slice(-300),
                        updated_at: nowIso
                    },
                    updated_at: nowIso
                }, { onConflict: 'setting_key' });
            return !error;
        } catch (err) {
            console.warn('[HRApprovals] Cloud push error:', err.message || err);
            return false;
        }
    }

    async function pushConfigToCloud(cfg) {
        const client = getSupabaseClient();
        if (!client) return false;
        try {
            const { error } = await client
                .from('erp_settings')
                .upsert({
                    setting_key: CONFIG_CLOUD_KEY,
                    setting_value: cfg,
                    updated_at: cfg.updated_at || new Date().toISOString()
                }, { onConflict: 'setting_key' });
            return !error;
        } catch (_) {
            return false;
        }
    }

    function mergeApprovalLists(localList, remoteList, delSet) {
        const byId = new Map();
        const ingest = (arr) => {
            (arr || []).forEach(rec => {
                if (!rec || !rec.id || delSet.has(rec.id)) return;
                const prev = byId.get(rec.id);
                if (!prev) {
                    byId.set(rec.id, rec);
                } else {
                    const tA = new Date(prev.updated_at || prev.created_at || 0).getTime();
                    const tB = new Date(rec.updated_at || rec.created_at || 0).getTime();
                    byId.set(rec.id, tB >= tA ? rec : prev);
                }
            });
        };
        ingest(remoteList);
        ingest(localList);
        return Array.from(byId.values()).sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime());
    }

    async function syncApprovalsFromCloud(showFeedback = false) {
        if (uiState.cloudSyncing) return;
        const client = getSupabaseClient();
        if (!client) {
            if (showFeedback) showToast(tAp('Local mode active', '로컬 모드로 실행 중입니다'));
            return;
        }
        uiState.cloudSyncing = true;
        try {
            const { data, error } = await client
                .from('erp_settings')
                .select('setting_key, setting_value, updated_at')
                .in('setting_key', [APPROVALS_CLOUD_KEY, CONFIG_CLOUD_KEY]);

            if (!error && Array.isArray(data)) {
                const appRow = data.find(d => d && d.setting_key === APPROVALS_CLOUD_KEY);
                if (appRow && appRow.setting_value) {
                    const val = appRow.setting_value;
                    const remRecs = Array.isArray(val.records) ? val.records : [];
                    const remDel = Array.isArray(val.deleted_ids) ? val.deleted_ids : [];
                    const mergedDel = Array.from(new Set([...loadDeletedIds(), ...remDel]));
                    const mergedRecs = mergeApprovalLists(loadApprovalRecords(), remRecs, new Set(mergedDel));
                    saveDeletedIds(mergedDel);
                    saveApprovalRecords(mergedRecs, false);
                    if (mergedRecs.length > remRecs.length || mergedDel.length > remDel.length) {
                        pushApprovalsToCloud(mergedRecs, mergedDel);
                    }
                }
                const cfgRow = data.find(d => d && d.setting_key === CONFIG_CLOUD_KEY);
                if (cfgRow && cfgRow.setting_value && typeof cfgRow.setting_value === 'object') {
                    const localCfg = loadApprovalConfig();
                    const remCfg = cfgRow.setting_value;
                    const tLoc = new Date(localCfg.updated_at || 0).getTime();
                    const tRem = new Date(remCfg.updated_at || 0).getTime();
                    if (tRem >= tLoc) {
                        saveApprovalConfig(remCfg, false);
                    }
                }
            }
            uiState.cloudHydrated = true;
            if (showFeedback) showToast(tAp('✓ Electronic Approvals synced with cloud', '✓ 전자결재 내역이 클라우드와 동기화되었습니다'));
            if (window.HRModule && typeof window.HRModule.render === 'function' && window.HRModule.getSubTab() === 'approvals') {
                window.HRModule.render();
            }
        } catch (err) {
            console.warn('[HRApprovals] Cloud sync error:', err.message || err);
        } finally {
            uiState.cloudSyncing = false;
        }
    }

    // ============================================================
    // 3. Workflow Permissions & Action Engine
    // ============================================================
    function canUserApproveMiddle(rec, emp = getActiveEmployee()) {
        if (!rec || rec.status !== 'PENDING_MIDDLE') return false;
        if (getEmployeeApprovalGrade(emp) === 'D') return false; // Grade D can never approve
        return isSamePerson(rec.middle_approver, emp);
    }

    function canUserApproveFinal(rec, emp = getActiveEmployee()) {
        if (!rec || rec.status !== 'PENDING_FINAL') return false;
        if (getEmployeeApprovalGrade(emp) === 'D') return false; // Grade D can never approve
        return isSamePerson(rec.final_approver, emp);
    }

    function canUserActOnRequest(rec, emp = getActiveEmployee()) {
        return canUserApproveMiddle(rec, emp) || canUserApproveFinal(rec, emp);
    }

    // Worker can cancel anytime BEFORE middle approval is completed (`PENDING_MIDDLE`)
    function canRequesterCancel(rec, emp = getActiveEmployee()) {
        if (!rec || rec.status !== 'PENDING_MIDDLE') return false;
        return isSamePerson(rec.requester, emp);
    }

    function countPendingApprovalsForUser(emp = getActiveEmployee()) {
        const list = loadApprovalRecords();
        return list.filter(r => canUserActOnRequest(r, emp)).length;
    }

    function generateNextRequestNo(existingList) {
        const now = new Date();
        const ym = `${String(now.getFullYear()).slice(-2)}${String(now.getMonth() + 1).padStart(2, '0')}`;
        const prefix = `APR-${ym}-`;
        let maxSeq = 0;
        (existingList || []).forEach(r => {
            const no = String(r.request_no || '');
            if (no.startsWith(prefix)) {
                const num = parseInt(no.slice(prefix.length), 10);
                if (!isNaN(num) && num > maxSeq) maxSeq = num;
            }
        });
        return `${prefix}${String(maxSeq + 1).padStart(3, '0')}`;
    }

    function calcLeaveDays(fromYmd, toYmd, leaveTypeKey) {
        const lt = LEAVE_TYPES.find(x => x.key === leaveTypeKey);
        if (lt && lt.half) return 0.5;
        if (!fromYmd) return 0;
        const start = new Date(`${fromYmd}T00:00:00`);
        const end = new Date(`${(toYmd || fromYmd)}T00:00:00`);
        if (isNaN(start.getTime()) || isNaN(end.getTime()) || end < start) return 0;
        let days = 0;
        const cur = new Date(start);
        while (cur <= end && days < 365) {
            const dow = cur.getDay();
            if (dow !== 0 && dow !== 6) days += 1; // count Mon-Fri business days
            cur.setDate(cur.getDate() + 1);
        }
        if (days === 0) {
            days = Math.round((end - start) / 86400000) + 1;
        }
        return days;
    }

    function getLeaveHoursAndDays(details) {
        if (!details) return { mode: 'days', days: 0, hours: 0 };
        const mode = details.leave_unit === 'hours' ? 'hours' : 'days';
        if (mode === 'hours') {
            const hours = Math.max(0, Number(details.leave_hours) || 0);
            const days = Math.round((hours / STANDARD_LEAVE_HOURS_PER_DAY) * 100) / 100;
            return { mode, days, hours: Math.round(hours * 100) / 100 };
        }
        const days = Math.max(0, Number(details.days) || 0);
        const hours = (details.leave_hours !== undefined && details.leave_hours !== null && details.leave_hours !== '')
            ? Math.round((Number(details.leave_hours) || 0) * 100) / 100
            : Math.round(days * STANDARD_LEAVE_HOURS_PER_DAY * 100) / 100;
        return { mode, days, hours };
    }

    function submitApprovalDecision(recordId, decision, commentRaw = '') {
        const emp = getActiveEmployee();
        const comment = String(commentRaw || '').trim();
        const list = loadApprovalRecords();
        const target = list.find(r => r.id === recordId);
        if (!target) return false;

        const isMid = canUserApproveMiddle(target, emp);
        const isFin = canUserApproveFinal(target, emp);
        if (!isMid && !isFin) {
            alert(tAp('You are not the active approver for this request.', '현재 단계의 결재 권한이 없습니다.'));
            return false;
        }
        if (decision === 'reject' && !comment) {
            alert(tAp('Please enter a rejection reason.', '반려 시에는 반려 사유를 반드시 입력해 주세요.'));
            return false;
        }

        const nowIso = new Date().toISOString();
        const actorName = emp.name || emp.login_id || 'Approver';
        const nextList = list.map(r => {
            if (r.id !== recordId) return r;
            const history = Array.isArray(r.history) ? [...r.history] : [];
            if (isMid) {
                const nextStatus = decision === 'approve' ? 'PENDING_FINAL' : 'REJECTED_MIDDLE';
                history.push({
                    stage: 'middle',
                    action: decision === 'approve' ? 'approved' : 'rejected',
                    actor: actorName,
                    comment,
                    at: nowIso
                });
                return {
                    ...r,
                    status: nextStatus,
                    middle_action: {
                        decision: decision === 'approve' ? 'approved' : 'rejected',
                        by: actorName,
                        comment,
                        at: nowIso
                    },
                    history,
                    updated_at: nowIso
                };
            } else {
                const nextStatus = decision === 'approve' ? 'APPROVED' : 'REJECTED_FINAL';
                history.push({
                    stage: 'final',
                    action: decision === 'approve' ? 'approved' : 'rejected',
                    actor: actorName,
                    comment,
                    at: nowIso
                });
                return {
                    ...r,
                    status: nextStatus,
                    final_action: {
                        decision: decision === 'approve' ? 'approved' : 'rejected',
                        by: actorName,
                        comment,
                        at: nowIso
                    },
                    history,
                    updated_at: nowIso
                };
            }
        });

        saveApprovalRecords(nextList, true);
        if (isMid) {
            showToast(decision === 'approve'
                ? tAp(`✓ Middle Approved (${target.request_no}) — Forwarded to Final Approver`, `✓ 중간 결재 승인 (${target.request_no}) — 최종 결재자에게 전달되었습니다`)
                : tAp(`✕ Request Rejected at Middle Stage (${target.request_no})`, `✕ 중간 결재에서 반려되었습니다 (${target.request_no})`));
        } else {
            showToast(decision === 'approve'
                ? tAp(`✓ Final Approved (${target.request_no})`, `✓ 최종 결재 승인 완료 (${target.request_no})`)
                : tAp(`✕ Request Rejected at Final Stage (${target.request_no})`, `✕ 최종 결재에서 반려되었습니다 (${target.request_no})`));
        }
        return true;
    }

    function cancelOwnRequest(recordId) {
        const emp = getActiveEmployee();
        const list = loadApprovalRecords();
        const target = list.find(r => r.id === recordId);
        if (!target) return false;
        if (target.status !== 'PENDING_MIDDLE') {
            alert(tAp(
                'Cannot cancel: Middle approval has already been processed.',
                '중간 결재가 이미 진행되었으므로 취소할 수 없습니다.'
            ));
            return false;
        }
        if (!isSamePerson(target.requester, emp)) {
            alert(tAp('Only the requester can cancel this request.', '작성자 본인만 요청을 취소할 수 있습니다.'));
            return false;
        }
        if (!confirm(tAp(
            `Cancel request ${target.request_no} ("${target.title}")?`,
            `요청서 ${target.request_no} ("${target.title}")을(를) 취소하시겠습니까?`
        ))) return false;

        const nowIso = new Date().toISOString();
        const nextList = list.map(r => {
            if (r.id !== recordId) return r;
            const history = Array.isArray(r.history) ? [...r.history] : [];
            history.push({
                stage: 'requester',
                action: 'cancelled',
                actor: emp.name || emp.login_id || 'Requester',
                comment: 'Cancelled by requester before middle approval',
                at: nowIso
            });
            return {
                ...r,
                status: 'CANCELLED',
                cancelled_at: nowIso,
                history,
                updated_at: nowIso
            };
        });
        saveApprovalRecords(nextList, true);
        showToast(tAp(`✓ Request ${target.request_no} cancelled`, `✓ 요청서 ${target.request_no}이(가) 취소되었습니다`));
        return true;
    }

    function deleteApprovalRecord(recordId) {
        const emp = getActiveEmployee();
        if (getEmployeeApprovalGrade(emp) !== 'A' && resolveEmpLevel(emp) !== 'Level A') return false;
        if (!confirm(tAp('Permanently delete this approval record?', '이 전자결재 기록을 영구 삭제하시겠습니까?'))) return false;
        const delIds = Array.from(new Set([...loadDeletedIds(), recordId]));
        saveDeletedIds(delIds);
        const next = loadApprovalRecords().filter(r => r.id !== recordId);
        saveApprovalRecords(next, true);
        showToast(tAp('Approval record deleted', '결재 기록이 삭제되었습니다'));
        return true;
    }

    // ============================================================
    // 4. Modals: New Request Modal, Detail & Decision Modal, Grade & Line Config Modal
    // ============================================================
    function renderMaterialDraftRowsHtml() {
        if (!Array.isArray(uiState.materialDraftRows) || uiState.materialDraftRows.length === 0) {
            uiState.materialDraftRows = [{ item_name: '', spec_code: '', qty: 1, unit: 'EA', est_unit_price: '' }];
        }
        return uiState.materialDraftRows.map((row, idx) => `
            <tr data-mat-idx="${idx}">
                <td><input type="text" class="apr-mat-input" data-field="item_name" data-idx="${idx}" value="${esc(row.item_name || '')}" placeholder="${tAp('e.g. Somfy Altus 50 Motor', '예: 프로파일 / 모터 / 볼트 등')}" required></td>
                <td><input type="text" class="apr-mat-input" data-field="spec_code" data-idx="${idx}" value="${esc(row.spec_code || '')}" placeholder="${tAp('SKU / Colour / Size', '코드 / 규격 / 색상')}"></td>
                <td style="width:74px;"><input type="number" class="apr-mat-input" data-field="qty" data-idx="${idx}" min="0.1" step="any" value="${esc(row.qty ?? 1)}" style="text-align:center;"></td>
                <td style="width:78px;"><input type="text" class="apr-mat-input" data-field="unit" data-idx="${idx}" value="${esc(row.unit || 'EA')}" placeholder="EA" style="text-align:center;"></td>
                <td style="width:105px;"><input type="number" class="apr-mat-input" data-field="est_unit_price" data-idx="${idx}" min="0" step="0.01" value="${esc(row.est_unit_price ?? '')}" placeholder="0.00" style="text-align:right;"></td>
                <td style="width:36px; text-align:center;">
                    ${uiState.materialDraftRows.length > 1
                        ? `<button type="button" class="btn-mini apr-mat-del-row" data-idx="${idx}" style="color:#dc2626; padding:2px 6px;">✕</button>`
                        : ''}
                </td>
            </tr>
        `).join('');
    }

    function updateMaterialTotalDisplay() {
        const total = (uiState.materialDraftRows || []).reduce((sum, r) => {
            const q = Number(r.qty) || 0;
            const p = Number(r.est_unit_price) || 0;
            return sum + (q * p);
        }, 0);
        const el = document.getElementById('aprMatTotalDisplay');
        if (el) el.textContent = `$${formatMoney(total)}`;
    }

    function openNewRequestModal(initialDocType = 'leave') {
        const old = document.getElementById('hrApprovalCreateModal');
        if (old) old.remove();

        const activeEmp = getActiveEmployee();
        const employees = getEmployeesList();
        const { activeEmps, middleCandidates, finalCandidates } = getApproverCandidateLists(employees);
        const defaults = resolveDefaultApproversForDocType(initialDocType, employees);
        const todayYmd = formatLocalYmd(new Date());
        uiState.materialDraftRows = [{ item_name: '', spec_code: '', qty: 1, unit: 'EA', est_unit_price: '' }];

        const buildApproverOptions = (candidateList, selectedRef, emptyMsg) => {
            const listToUse = candidateList.length > 0 ? [...candidateList] : [...activeEmps];
            if (selectedRef && !listToUse.some(e => isSamePerson(selectedRef, e))) {
                const matchedFromAll = activeEmps.find(e => isSamePerson(selectedRef, e));
                if (matchedFromAll) listToUse.unshift(matchedFromAll);
            }
            if (listToUse.length === 0) {
                return `<option value="">${emptyMsg}</option>`;
            }
            return listToUse.map(e => {
                const key = getEmpKey(e);
                const g = getApprovalGradeMeta(getEmployeeApprovalGrade(e));
                const isSel = selectedRef && isSamePerson(selectedRef, e);
                return `<option value="${esc(key)}" ${isSel ? 'selected' : ''}>${esc(e.name)} [${g.code} · ${tAp(g.en, g.ko)}]</option>`;
            }).join('');
        };

        const modal = document.createElement('div');
        modal.id = 'hrApprovalCreateModal';
        modal.className = 'modal-backdrop';
        modal.innerHTML = `
            <div class="modal" style="max-width:750px; width:96vw; max-height:92dvh; overflow-y:auto;">
                <div class="modal-header">
                    <h3>✍️ ${tAp('New Electronic Approval Request', '새 전자결재 요청서 작성')}</h3>
                    <button type="button" class="btn-close" id="btnCloseAprCreateModal"><i data-lucide="x"></i></button>
                </div>
                <form id="hrAprCreateForm" class="modal-body" style="display:flex; flex-direction:column; gap:14px;">
                    <!-- Step 1: Document Type Selector -->
                    <div>
                        <label style="display:block; font-size:12px; font-weight:800; color:var(--text-secondary); margin-bottom:6px;">
                            1. ${tAp('Request Type', '결재 문서 종류 선택')} *
                        </label>
                        <div class="apr-type-selector-grid">
                            ${Object.values(DOC_TYPES).map(dt => `
                                <button type="button" class="apr-type-btn ${initialDocType === dt.key ? 'is-active' : ''}" data-apr-doctype="${dt.key}">
                                    <span style="font-size:18px;">${dt.icon}</span>
                                    <span>${tAp(dt.en, dt.ko)}</span>
                                </button>
                            `).join('')}
                        </div>
                        <input type="hidden" id="aprDocTypeInput" value="${esc(initialDocType)}">
                    </div>

                    <!-- Step 2: 2-Stage Approval Line -->
                    <div class="apr-line-preview-box">
                        <div style="font-size:12px; font-weight:800; color:var(--text-secondary); margin-bottom:8px;">
                            2. ${tAp('Approval Line (Auto-set by Request Type · Requester → Middle → Final)', '결재선 확인 (문서 종류별 기본 결재선 자동 적용 · 기안자 → 중간 → 최종)')}
                        </div>
                        <div class="apr-line-grid">
                            <div class="apr-line-node">
                                <small>${tAp('Requester', '기안자 (작성자)')}</small>
                                <strong>${esc(activeEmp.name || activeEmp.login_id)}</strong>
                                ${buildApprovalGradeBadgeHtml(getEmployeeApprovalGrade(activeEmp), true)}
                            </div>
                            <div class="apr-line-arrow">→</div>
                            <div class="apr-line-node">
                                <label for="aprMiddleApproverSel" style="font-size:11px; font-weight:800; color:#b45309; display:block; margin-bottom:4px;">
                                    ① ${tAp('Middle Approver (Grade B / C)', '① 중간 결재자 (등급 B · C)')} *
                                </label>
                                <select id="aprMiddleApproverSel" required style="width:100%; height:34px; font-size:12px; font-weight:700;">
                                    ${buildApproverOptions(middleCandidates, defaults.middle, tAp('No Grade B/C approver', 'B/C 등급 결재자 없음'))}
                                </select>
                            </div>
                            <div class="apr-line-arrow">→</div>
                            <div class="apr-line-node">
                                <label for="aprFinalApproverSel" style="font-size:11px; font-weight:800; color:#1d4ed8; display:block; margin-bottom:4px;">
                                    ② ${tAp('Final Approver (Grade A / B)', '② 최종 결재자 (등급 A · B)')} *
                                </label>
                                <select id="aprFinalApproverSel" required style="width:100%; height:34px; font-size:12px; font-weight:700;">
                                    ${buildApproverOptions(finalCandidates, defaults.final, tAp('No Grade A/B approver', 'A/B 등급 결재자 없음'))}
                                </select>
                            </div>
                        </div>
                    </div>

                    <!-- Step 3: Title & Urgency -->
                    <div style="display:grid; grid-template-columns: 1fr 150px; gap:10px;">
                        <div class="form-group">
                            <label for="aprTitleInput">${tAp('Title / Subject', '요청 제목')} *</label>
                            <input type="text" id="aprTitleInput" required placeholder="${tAp('e.g. Annual Leave (Jan 5–7) / 2h Early Leave / Somfy Motor Purchase', '예: 연차 휴가 신청 (1/5~1/7) / 2시간 조퇴 / 자재 긴급 발주 요청')}">
                        </div>
                        <div class="form-group">
                            <label for="aprUrgencySel">${tAp('Priority', '긴급도')}</label>
                            <select id="aprUrgencySel">
                                <option value="Normal">${tAp('Normal', '일반')}</option>
                                <option value="Urgent">🚨 ${tAp('Urgent', '긴급')}</option>
                            </select>
                        </div>
                    </div>

                    <!-- Dynamic Section A: Leave Request (By Days 7.6h/day OR By Hours) -->
                    <div id="aprFieldsLeave" class="apr-dynamic-section ${initialDocType === 'leave' ? '' : 'hidden'}">
                        <div style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:10px; margin-bottom:10px;">
                            <div class="form-group" style="flex:1; min-width:210px; margin:0;">
                                <label for="aprLeaveTypeSel">${tAp('Leave Type', '휴가 종류')} *</label>
                                <select id="aprLeaveTypeSel">
                                    ${LEAVE_TYPES.map(lt => `<option value="${esc(lt.key)}">${tAp(lt.en, lt.ko)}</option>`).join('')}
                                </select>
                            </div>
                            <div style="display:flex; flex-direction:column; gap:4px;">
                                <span style="font-size:11.5px; font-weight:800; color:var(--text-secondary);">${tAp('Application Unit', '신청 단위 선택')}</span>
                                <div class="apr-unit-toggle-group">
                                    <button type="button" class="apr-unit-btn is-active" data-leave-unit="days">
                                        📅 ${tAp('By Days (7.6h / day)', '날짜 단위 (1일 = 7.6h)')}
                                    </button>
                                    <button type="button" class="apr-unit-btn" data-leave-unit="hours">
                                        ⏰ ${tAp('By Hours', '시간 단위 신청')}
                                    </button>
                                </div>
                                <input type="hidden" id="aprLeaveUnitInput" value="days">
                            </div>
                        </div>

                        <!-- Mode 1: By Days (1 day = 7.6h) -->
                        <div id="aprLeaveByDaysBox" style="display:grid; grid-template-columns: 1fr 1fr 95px 125px; gap:10px; align-items:end;">
                            <div class="form-group" style="margin:0;">
                                <label for="aprLeaveFrom">${tAp('Start Date', '시작일')} *</label>
                                <input type="date" id="aprLeaveFrom" value="${todayYmd}">
                            </div>
                            <div class="form-group" style="margin:0;">
                                <label for="aprLeaveTo">${tAp('End Date', '종료일')} *</label>
                                <input type="date" id="aprLeaveTo" value="${todayYmd}">
                            </div>
                            <div class="form-group" style="margin:0;">
                                <label for="aprLeaveDays">${tAp('Days', '신청 일수')}</label>
                                <input type="number" id="aprLeaveDays" step="0.5" min="0.5" value="1" class="mono" style="text-align:center; font-weight:800;">
                            </div>
                            <div class="form-group" style="margin:0;">
                                <label>${tAp('Deducted Hours', '소요 시간 (7.6h/일)')}</label>
                                <div id="aprLeaveDaysHoursPill" class="apr-calc-hours-pill mono">7.6h</div>
                            </div>
                        </div>

                        <!-- Mode 2: By Hours -->
                        <div id="aprLeaveByHoursBox" class="hidden" style="display:grid; grid-template-columns: 1.1fr 0.9fr 0.9fr 110px; gap:10px; align-items:end;">
                            <div class="form-group" style="margin:0;">
                                <label for="aprLeaveHourDate">${tAp('Leave Date', '사용 날짜')} *</label>
                                <input type="date" id="aprLeaveHourDate" value="${todayYmd}">
                            </div>
                            <div class="form-group" style="margin:0;">
                                <label for="aprLeaveStartTime">${tAp('From Time', '시작 시간')}</label>
                                <input type="time" id="aprLeaveStartTime" value="08:00">
                            </div>
                            <div class="form-group" style="margin:0;">
                                <label for="aprLeaveEndTime">${tAp('To Time', '종료 시간')}</label>
                                <input type="time" id="aprLeaveEndTime" value="10:00">
                            </div>
                            <div class="form-group" style="margin:0;">
                                <label for="aprLeaveHoursInput">${tAp('Hours (h)', '신청 시간(H)')} *</label>
                                <input type="number" id="aprLeaveHoursInput" step="0.1" min="0.5" max="7.6" value="2" class="mono" style="text-align:center; font-weight:800; color:#1d4ed8;">
                            </div>
                        </div>
                        <div id="aprLeaveHoursHelper" class="hidden" style="margin-top:6px; font-size:11.5px; color:#1d4ed8; font-weight:700;">
                            ⏱️ ${tAp('2h = 0.26 day (12:00–13:00 lunch auto-excluded · 7.6h = 1 full day)', '2시간 = 0.26일 환산 (점심 12:00~13:00 자동 제외 · 7.6h = 1일 기준)')}
                        </div>

                        <div class="form-group" style="margin-top:10px;">
                            <label for="aprLeaveHandover">${tAp('Emergency Contact / Work Handover (Optional)', '비상연락처 / 업무 인수인계 사항 (선택)')}</label>
                            <input type="text" id="aprLeaveHandover" placeholder="${tAp('e.g. Handover cutting jobs to Alex', '예: 부재 중 커팅 작업 Alex 담당')}">
                        </div>
                    </div>

                    <!-- Dynamic Section B: Material Purchase / Order -->
                    <div id="aprFieldsMaterial" class="apr-dynamic-section ${initialDocType === 'material' ? '' : 'hidden'}">
                        <div style="display:grid; grid-template-columns: 1.3fr 1fr 1fr; gap:10px; margin-bottom:10px;">
                            <div class="form-group">
                                <label for="aprMatSupplier">${tAp('Supplier / Vendor', '공급업체 / 거래처')}</label>
                                <input type="text" id="aprMatSupplier" placeholder="${tAp('e.g. Somfy Australia, Capral, Bunnings...', '예: Somfy, Capral, 거래처명...')}">
                            </div>
                            <div class="form-group">
                                <label for="aprMatRequiredDate">${tAp('Required By Date', '희망 납기일')}</label>
                                <input type="date" id="aprMatRequiredDate" value="${todayYmd}">
                            </div>
                            <div class="form-group">
                                <label for="aprMatJobNo">${tAp('Related Job# / Sales#', '관련 작업번호 / Sales#')}</label>
                                <input type="text" id="aprMatJobNo" placeholder="e.g. 26GSA0045 / Stock">
                            </div>
                        </div>
                        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
                            <label style="font-size:12px; font-weight:800; color:var(--text-secondary);">
                                ${tAp('Purchase / Order Items', '구매 / 발주 품목 목록')} *
                            </label>
                            <button type="button" class="btn-mini" id="btnAprAddMatRow" style="background:#eff6ff; color:#1d4ed8; border-color:#93c5fd; font-weight:800;">
                                + ${tAp('Add Item Row', '품목 행 추가')}
                            </button>
                        </div>
                        <div style="overflow-x:auto; border:1px solid var(--border-color); border-radius:8px;">
                            <table class="data-table apr-mat-table" style="margin:0; font-size:12px;">
                                <thead>
                                    <tr>
                                        <th>${tAp('Item Name', '품목명')} *</th>
                                        <th>${tAp('Code / Spec', '코드 / 규격')}</th>
                                        <th class="text-center">${tAp('Qty', '수량')}</th>
                                        <th class="text-center">${tAp('Unit', '단위')}</th>
                                        <th class="text-right">${tAp('Est. Price ($)', '예상 단가($)')}</th>
                                        <th></th>
                                    </tr>
                                </thead>
                                <tbody id="aprMatTableBody">
                                    ${renderMaterialDraftRowsHtml()}
                                </tbody>
                            </table>
                        </div>
                        <div style="display:flex; justify-content:flex-end; align-items:center; gap:8px; margin-top:6px; font-size:13px;">
                            <span style="color:var(--text-muted); font-weight:700;">${tAp('Estimated Total (Ex-GST):', '예상 합계 금액:')}</span>
                            <strong id="aprMatTotalDisplay" class="mono" style="font-size:15px; color:#1d4ed8;">$0.00</strong>
                        </div>
                    </div>

                    <!-- Dynamic Section C: General / Expense -->
                    <div id="aprFieldsGeneral" class="apr-dynamic-section ${initialDocType === 'general' ? '' : 'hidden'}">
                        <div style="display:grid; grid-template-columns: 1.3fr 1fr; gap:10px;">
                            <div class="form-group">
                                <label for="aprGenCategory">${tAp('Category', '품의 구분')}</label>
                                <select id="aprGenCategory">
                                    ${GENERAL_CATEGORIES.map(gc => `<option value="${esc(gc.key)}">${tAp(gc.en, gc.ko)}</option>`).join('')}
                                </select>
                            </div>
                            <div class="form-group">
                                <label for="aprGenAmount">${tAp('Estimated Amount ($AUD, Optional)', '예상 금액 ($AUD, 선택)')}</label>
                                <input type="number" id="aprGenAmount" min="0" step="0.01" placeholder="0.00" class="mono">
                            </div>
                        </div>
                    </div>

                    <!-- Step 4: Details / Reason -->
                    <div class="form-group">
                        <label for="aprReasonInput">${tAp('Reason / Details', '상세 사유 및 요청 내용')} *</label>
                        <textarea id="aprReasonInput" rows="3" required placeholder="${tAp('Provide clear details for the middle and final approvers...', '중간 결재자 및 최종 결재자가 확인할 수 있도록 상세 사유를 입력해 주세요...')}"></textarea>
                    </div>

                    <div style="font-size:11.5px; color:var(--text-muted); background:rgba(37,99,235,0.06); padding:8px 11px; border-radius:8px; border:1px solid rgba(59,130,246,0.18);">
                        ℹ️ ${tAp(
                            'You can cancel this request anytime BEFORE the Middle Approver confirms it. Once Middle Approved, it automatically moves to the Final Approver.',
                            '중간 결재자가 확인하기 전까지는 언제든 요청을 취소할 수 있습니다. 중간 결재 승인 시 자동으로 최종 결재자에게 전달됩니다.'
                        )}
                    </div>

                    <div class="modal-footer" style="margin-top:4px;">
                        <button type="button" class="btn btn-secondary" id="btnCancelAprCreateModal">${tAp('Cancel', '닫기')}</button>
                        <button type="submit" class="btn btn-primary" style="font-weight:800;">
                            <i data-lucide="send"></i> ${tAp('Submit for Approval', '전자결재 상신 (요청 접수)')}
                        </button>
                    </div>
                </form>
            </div>
        `;
        document.body.appendChild(modal);

        const close = () => modal.remove();
        modal.querySelector('#btnCloseAprCreateModal')?.addEventListener('click', close);
        modal.querySelector('#btnCancelAprCreateModal')?.addEventListener('click', close);
        modal.addEventListener('click', (e) => { if (e.target === modal) close(); });

        const syncDocTypeUi = (nextType, applyDefaultLine = false) => {
            modal.querySelector('#aprDocTypeInput').value = nextType;
            modal.querySelectorAll('.apr-type-btn').forEach(b => b.classList.toggle('is-active', b.dataset.aprDoctype === nextType));
            modal.querySelector('#aprFieldsLeave')?.classList.toggle('hidden', nextType !== 'leave');
            modal.querySelector('#aprFieldsMaterial')?.classList.toggle('hidden', nextType !== 'material');
            modal.querySelector('#aprFieldsGeneral')?.classList.toggle('hidden', nextType !== 'general');
            modal.querySelectorAll('#aprMatTableBody input[data-field="item_name"]').forEach(inp => {
                inp.required = (nextType === 'material');
            });
            if (applyDefaultLine) {
                const nextDef = resolveDefaultApproversForDocType(nextType, employees);
                const midSel = modal.querySelector('#aprMiddleApproverSel');
                const finSel = modal.querySelector('#aprFinalApproverSel');
                if (midSel) midSel.innerHTML = buildApproverOptions(middleCandidates, nextDef.middle, tAp('No Grade B/C approver', 'B/C 등급 결재자 없음'));
                if (finSel) finSel.innerHTML = buildApproverOptions(finalCandidates, nextDef.final, tAp('No Grade A/B approver', 'A/B 등급 결재자 없음'));
            }
        };

        modal.querySelectorAll('.apr-type-btn').forEach(btn => {
            btn.addEventListener('click', () => syncDocTypeUi(btn.dataset.aprDoctype, true));
        });

        // Leave Unit Toggle (By Days 7.6h/day vs By Hours)
        const syncLeaveUnitUi = (unitKey) => {
            const mode = unitKey === 'hours' ? 'hours' : 'days';
            modal.querySelector('#aprLeaveUnitInput').value = mode;
            modal.querySelectorAll('.apr-unit-btn').forEach(b => b.classList.toggle('is-active', b.dataset.leaveUnit === mode));
            const daysBox = modal.querySelector('#aprLeaveByDaysBox');
            const hoursBox = modal.querySelector('#aprLeaveByHoursBox');
            const helper = modal.querySelector('#aprLeaveHoursHelper');
            if (daysBox) daysBox.classList.toggle('hidden', mode !== 'days');
            if (hoursBox) hoursBox.classList.toggle('hidden', mode !== 'hours');
            if (helper) helper.classList.toggle('hidden', mode !== 'hours');
        };
        modal.querySelectorAll('.apr-unit-btn').forEach(btn => {
            btn.addEventListener('click', () => syncLeaveUnitUi(btn.dataset.leaveUnit));
        });

        // Auto-calc leave days & 7.6h/day hours
        const updateDaysHoursPill = () => {
            const days = Math.max(0, parseFloat(modal.querySelector('#aprLeaveDays')?.value) || 0);
            const hrs = Math.round(days * STANDARD_LEAVE_HOURS_PER_DAY * 100) / 100;
            const pill = modal.querySelector('#aprLeaveDaysHoursPill');
            if (pill) pill.textContent = `${formatHoursClean(hrs)}h`;
        };
        const recalcLeaveDaysFromDates = () => {
            const lt = modal.querySelector('#aprLeaveTypeSel')?.value || 'Annual Leave';
            const fromV = modal.querySelector('#aprLeaveFrom')?.value || '';
            const toEl = modal.querySelector('#aprLeaveTo');
            const isHalf = LEAVE_TYPES.some(x => x.key === lt && x.half);
            if (isHalf && toEl && fromV) {
                toEl.value = fromV;
            } else if (toEl && fromV && toEl.value && toEl.value < fromV) {
                toEl.value = fromV;
            }
            const days = calcLeaveDays(fromV, toEl?.value || fromV, lt);
            const daysEl = modal.querySelector('#aprLeaveDays');
            if (daysEl && days > 0) daysEl.value = String(days);
            updateDaysHoursPill();
        };
        ['#aprLeaveTypeSel', '#aprLeaveFrom', '#aprLeaveTo'].forEach(sel => {
            modal.querySelector(sel)?.addEventListener('change', recalcLeaveDaysFromDates);
        });
        modal.querySelector('#aprLeaveDays')?.addEventListener('input', updateDaysHoursPill);

        // Auto-calc hourly leave from time range & show equivalent days
        const updateHourlyHelper = () => {
            const hrs = Math.max(0, parseFloat(modal.querySelector('#aprLeaveHoursInput')?.value) || 0);
            const eqDays = (hrs / STANDARD_LEAVE_HOURS_PER_DAY).toFixed(2);
            const helper = modal.querySelector('#aprLeaveHoursHelper');
            if (helper) {
                helper.textContent = tAp(
                    `⏱️ ${formatHoursClean(hrs)}h = ${eqDays} day (12:00–13:00 lunch auto-excluded · 7.6h = 1 full day)`,
                    `⏱️ ${formatHoursClean(hrs)}시간 = ${eqDays}일 환산 (점심 12:00~13:00 자동 제외 · 7.6h = 1일 기준)`
                );
            }
        };
        const recalcHoursFromTimeRange = () => {
            const sTime = modal.querySelector('#aprLeaveStartTime')?.value || '';
            const eTime = modal.querySelector('#aprLeaveEndTime')?.value || '';
            const calcH = calcHoursBetweenTimes(sTime, eTime);
            const hrsEl = modal.querySelector('#aprLeaveHoursInput');
            if (hrsEl && calcH > 0) {
                hrsEl.value = String(Math.min(STANDARD_LEAVE_HOURS_PER_DAY, calcH));
            }
            updateHourlyHelper();
        };
        ['#aprLeaveStartTime', '#aprLeaveEndTime'].forEach(sel => {
            modal.querySelector(sel)?.addEventListener('change', recalcHoursFromTimeRange);
        });
        modal.querySelector('#aprLeaveHoursInput')?.addEventListener('input', updateHourlyHelper);
        updateDaysHoursPill();
        updateHourlyHelper();

        const bindMatRowEvents = () => {
            const tbody = modal.querySelector('#aprMatTableBody');
            if (!tbody) return;
            tbody.querySelectorAll('.apr-mat-input').forEach(inp => {
                inp.addEventListener('input', () => {
                    const idx = parseInt(inp.dataset.idx, 10);
                    const field = inp.dataset.field;
                    if (!isNaN(idx) && uiState.materialDraftRows[idx]) {
                        uiState.materialDraftRows[idx][field] = inp.value;
                        if (field === 'qty' || field === 'est_unit_price') updateMaterialTotalDisplay();
                    }
                });
            });
            tbody.querySelectorAll('.apr-mat-del-row').forEach(btn => {
                btn.addEventListener('click', () => {
                    const idx = parseInt(btn.dataset.idx, 10);
                    if (!isNaN(idx) && uiState.materialDraftRows.length > 1) {
                        uiState.materialDraftRows.splice(idx, 1);
                        tbody.innerHTML = renderMaterialDraftRowsHtml();
                        bindMatRowEvents();
                        updateMaterialTotalDisplay();
                        syncDocTypeUi(modal.querySelector('#aprDocTypeInput').value);
                    }
                });
            });
        };

        modal.querySelector('#btnAprAddMatRow')?.addEventListener('click', () => {
            uiState.materialDraftRows.push({ item_name: '', spec_code: '', qty: 1, unit: 'EA', est_unit_price: '' });
            const tbody = modal.querySelector('#aprMatTableBody');
            if (tbody) {
                tbody.innerHTML = renderMaterialDraftRowsHtml();
                bindMatRowEvents();
                updateMaterialTotalDisplay();
                syncDocTypeUi(modal.querySelector('#aprDocTypeInput').value);
            }
        });

        bindMatRowEvents();
        syncDocTypeUi(initialDocType);

        modal.querySelector('#hrAprCreateForm')?.addEventListener('submit', (e) => {
            e.preventDefault();
            const docType = modal.querySelector('#aprDocTypeInput').value || 'leave';
            const title = (modal.querySelector('#aprTitleInput')?.value || '').trim();
            const priority = modal.querySelector('#aprUrgencySel')?.value || 'Normal';
            const reason = (modal.querySelector('#aprReasonInput')?.value || '').trim();
            const midKey = modal.querySelector('#aprMiddleApproverSel')?.value || '';
            const finKey = modal.querySelector('#aprFinalApproverSel')?.value || '';

            const midEmp = activeEmps.find(emp => getEmpKey(emp) === midKey);
            const finEmp = activeEmps.find(emp => getEmpKey(emp) === finKey);

            if (!title || !reason) {
                alert(tAp('Please enter both Title and Details.', '제목과 상세 사유를 입력해주세요.'));
                return;
            }
            if (!midEmp || !finEmp) {
                alert(tAp('Please select both Middle Approver and Final Approver.', '중간 결재자와 최종 결재자를 모두 선택해주세요.'));
                return;
            }

            let details = {};
            let totalAmount = 0;

            if (docType === 'leave') {
                const leaveType = modal.querySelector('#aprLeaveTypeSel')?.value || 'Annual Leave';
                const leaveUnit = modal.querySelector('#aprLeaveUnitInput')?.value === 'hours' ? 'hours' : 'days';
                const handover = (modal.querySelector('#aprLeaveHandover')?.value || '').trim();

                if (leaveUnit === 'hours') {
                    const hDate = modal.querySelector('#aprLeaveHourDate')?.value || '';
                    const sTime = modal.querySelector('#aprLeaveStartTime')?.value || '';
                    const eTime = modal.querySelector('#aprLeaveEndTime')?.value || '';
                    const leaveHours = Math.max(0.1, Math.round((parseFloat(modal.querySelector('#aprLeaveHoursInput')?.value) || 0) * 100) / 100);
                    if (!hDate || leaveHours <= 0) {
                        alert(tAp('Please enter the leave date and valid hours.', '사용 날짜와 신청 시간(H)을 입력해주세요.'));
                        return;
                    }
                    const eqDays = Math.round((leaveHours / STANDARD_LEAVE_HOURS_PER_DAY) * 100) / 100;
                    details = {
                        leave_type: leaveType,
                        leave_unit: 'hours',
                        from_date: hDate,
                        to_date: hDate,
                        from_time: sTime,
                        to_time: eTime,
                        leave_hours: leaveHours,
                        days: eqDays,
                        hours_per_day_basis: STANDARD_LEAVE_HOURS_PER_DAY,
                        handover
                    };
                } else {
                    const fromDate = modal.querySelector('#aprLeaveFrom')?.value || '';
                    const toDate = modal.querySelector('#aprLeaveTo')?.value || fromDate;
                    const days = Math.max(0.5, parseFloat(modal.querySelector('#aprLeaveDays')?.value) || 1);
                    if (!fromDate) {
                        alert(tAp('Please select a leave start date.', '휴가 시작일을 선택해주세요.'));
                        return;
                    }
                    const leaveHours = Math.round(days * STANDARD_LEAVE_HOURS_PER_DAY * 100) / 100;
                    details = {
                        leave_type: leaveType,
                        leave_unit: 'days',
                        from_date: fromDate,
                        to_date: toDate,
                        days,
                        leave_hours: leaveHours,
                        hours_per_day_basis: STANDARD_LEAVE_HOURS_PER_DAY,
                        handover
                    };
                }
            } else if (docType === 'material') {
                const cleanItems = (uiState.materialDraftRows || [])
                    .map(r => ({
                        item_name: String(r.item_name || '').trim(),
                        spec_code: String(r.spec_code || '').trim(),
                        qty: Math.max(0.1, Number(r.qty) || 1),
                        unit: String(r.unit || 'EA').trim() || 'EA',
                        est_unit_price: Math.max(0, Number(r.est_unit_price) || 0)
                    }))
                    .filter(r => r.item_name);
                if (cleanItems.length === 0) {
                    alert(tAp('Please enter at least one material item.', '구매/발주할 자재 품목을 1건 이상 입력해주세요.'));
                    return;
                }
                totalAmount = cleanItems.reduce((s, it) => s + (it.qty * it.est_unit_price), 0);
                details = {
                    supplier: (modal.querySelector('#aprMatSupplier')?.value || '').trim(),
                    required_date: modal.querySelector('#aprMatRequiredDate')?.value || '',
                    related_job_no: (modal.querySelector('#aprMatJobNo')?.value || '').trim(),
                    items: cleanItems,
                    estimated_total: Number(totalAmount.toFixed(2))
                };
            } else {
                totalAmount = Math.max(0, Number(modal.querySelector('#aprGenAmount')?.value) || 0);
                details = {
                    category: modal.querySelector('#aprGenCategory')?.value || 'General',
                    estimated_total: Number(totalAmount.toFixed(2))
                };
            }

            const existing = loadApprovalRecords();
            const nowIso = new Date().toISOString();
            const reqNo = generateNextRequestNo(existing);
            const requesterRef = buildPersonRef(activeEmp);
            const midRef = buildPersonRef(midEmp);
            const finRef = buildPersonRef(finEmp);

            const newRec = {
                id: `APR-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                request_no: reqNo,
                doc_type: docType,
                title,
                priority,
                reason,
                details,
                estimated_total: Number(totalAmount.toFixed(2)),
                requester: requesterRef,
                middle_approver: midRef,
                final_approver: finRef,
                status: 'PENDING_MIDDLE',
                middle_action: null,
                final_action: null,
                cancelled_at: null,
                history: [
                    {
                        stage: 'requester',
                        action: 'submitted',
                        actor: requesterRef.name,
                        comment: `${tAp('Submitted to Middle Approver:', '중간 결재자에게 접수됨:')} ${midRef.name}`,
                        at: nowIso
                    }
                ],
                created_at: nowIso,
                updated_at: nowIso
            };

            existing.unshift(newRec);
            saveApprovalRecords(existing, true);
            uiState.viewTab = 'mine';
            close();
            showToast(tAp(
                `✓ Request ${reqNo} submitted — Sent to Middle Approver (${midRef.name})`,
                `✓ 결재 요청서(${reqNo})가 접수되었습니다 — 중간 결재자(${midRef.name})에게 전달됨`
            ));
            if (window.HRModule && typeof window.HRModule.render === 'function') {
                window.HRModule.render();
            }
        });

        if (window.lucide) lucide.createIcons();
    }

    function openApprovalConfigModal() {
        const activeEmp = getActiveEmployee();
        if (!canManageApprovalConfig(activeEmp)) {
            alert(tAp('Only Approval Grade A / B or Level A Admin can configure approval grades & default line.', '결재 등급 및 기본 결재선 설정은 결재 등급 A/B 또는 최고관리자(Level A)만 변경할 수 있습니다.'));
            return;
        }
        const old = document.getElementById('hrApprovalConfigModal');
        if (old) old.remove();

        const activeEmps = getEmployeesList().filter(e => e && (e.status || 'Active') !== 'Inactive');
        const cfg = loadApprovalConfig();
        const draftGrades = {};
        activeEmps.forEach(e => {
            draftGrades[getEmpKey(e)] = getEmployeeApprovalGrade(e, cfg);
        });

        const buildDropdownHtml = (roleType, currentSelectedKey) => {
            const list = activeEmps.filter(e => {
                const g = draftGrades[getEmpKey(e)] || 'D';
                return roleType === 'final' ? (g === 'A' || g === 'B') : (g === 'B' || g === 'C');
            });
            const fallbackList = list.length > 0 ? list : activeEmps;
            const finalPool = [...fallbackList];
            if (currentSelectedKey && !finalPool.some(e => getEmpKey(e) === currentSelectedKey)) {
                const extra = activeEmps.find(e => getEmpKey(e) === currentSelectedKey);
                if (extra) finalPool.unshift(extra);
            }
            return finalPool.map(e => {
                const k = getEmpKey(e);
                const g = getApprovalGradeMeta(draftGrades[k]);
                const isSel = k === currentSelectedKey;
                return `<option value="${esc(k)}" ${isSel ? 'selected' : ''}>${esc(e.name)} [${g.code} · ${tAp(g.en, g.ko)}]</option>`;
            }).join('');
        };

        const resolveEmpKeyFromRef = (ref) => {
            if (!ref) return '';
            const hit = activeEmps.find(e => isSamePerson(ref, e));
            return hit ? getEmpKey(hit) : '';
        };
        const leaveDef = resolveDefaultApproversForDocType('leave', activeEmps);
        const matDef = resolveDefaultApproversForDocType('material', activeEmps);
        const initLeaveMidKey = resolveEmpKeyFromRef(leaveDef.middle);
        const initLeaveFinKey = resolveEmpKeyFromRef(leaveDef.final);
        const initMatMidKey = resolveEmpKeyFromRef(matDef.middle);
        const initMatFinKey = resolveEmpKeyFromRef(matDef.final);

        const modal = document.createElement('div');
        modal.id = 'hrApprovalConfigModal';
        modal.className = 'modal-backdrop';
        modal.innerHTML = `
            <div class="modal" style="max-width:740px; width:96vw; max-height:92dvh; overflow-y:auto;">
                <div class="modal-header">
                    <h3>⚙️ ${tAp('Approval Grades (A/B/C/D) & Default Approval Line', '결재 전용 등급 (A/B/C/D) 및 기본 결재선 설정')}</h3>
                    <button type="button" class="btn-close" id="btnCloseAprCfgModal"><i data-lucide="x"></i></button>
                </div>
                <form id="hrAprCfgForm" class="modal-body" style="display:flex; flex-direction:column; gap:14px;">
                    <!-- Grade Legend Cards -->
                    <div style="display:grid; grid-template-columns:repeat(4, 1fr); gap:8px;" class="apr-grade-legend-grid">
                        ${VALID_APPROVAL_GRADES.map(code => {
                            const g = APPROVAL_GRADES[code];
                            return `
                                <div style="padding:8px 10px; border-radius:9px; background:${g.bg}; border:1px solid ${g.border};">
                                    <div style="font-size:12.5px; font-weight:900; color:${g.fg};">${g.code} — ${tAp(g.en, g.ko)}</div>
                                    <div style="font-size:10.5px; color:${g.fg}; opacity:0.88; margin-top:2px; line-height:1.35;">${tAp(g.descEn, g.descKo)}</div>
                                </div>
                            `;
                        }).join('')}
                    </div>

                    <!-- Section 1: Assign Approval Grade per Employee -->
                    <div>
                        <div style="font-size:12.5px; font-weight:800; color:var(--text-primary); margin-bottom:6px;">
                            1. ${tAp('Employee Approval Grade Assignment (Independent of ERP Access Level)', '직원별 전자결재 등급 지정 (직원 ERP 권한 등급과 별도 관리)')}
                        </div>
                        <div style="max-height:270px; overflow-y:auto; border:1px solid var(--border-color); border-radius:9px;">
                            <table class="data-table" style="margin:0; font-size:12.5px;">
                                <thead style="position:sticky; top:0; z-index:2; background:var(--bg-card);">
                                    <tr>
                                        <th>${tAp('Employee', '직원 성명')}</th>
                                        <th style="width:110px;" class="text-center">${tAp('ERP Level', 'ERP 등급')}</th>
                                        <th style="width:270px;">${tAp('Approval Grade (A / B / C / D)', '결재 전용 등급 (A / B / C / D)')}</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    ${activeEmps.map(e => {
                                        const k = getEmpKey(e);
                                        const curG = draftGrades[k] || 'D';
                                        return `
                                            <tr>
                                                <td>
                                                    <strong>${esc(e.name)}</strong>
                                                    <small style="display:block; color:var(--text-muted); font-size:11px;">${esc(e.card_type || e.card_id || '')}</small>
                                                </td>
                                                <td class="text-center"><span class="badge badge-others" style="font-size:11px;">${esc(resolveEmpLevel(e))}</span></td>
                                                <td>
                                                    <select class="apr-cfg-emp-grade-sel" data-emp-key="${esc(k)}" style="width:100%; height:32px; font-size:12px; font-weight:700;">
                                                        ${VALID_APPROVAL_GRADES.map(code => {
                                                            const g = APPROVAL_GRADES[code];
                                                            return `<option value="${code}" ${curG === code ? 'selected' : ''}>${code} — ${tAp(g.en, g.ko)}</option>`;
                                                        }).join('')}
                                                    </select>
                                                </td>
                                            </tr>
                                        `;
                                    }).join('')}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    <!-- Section 2: Per-Document-Type Default 2-Stage Approval Lines -->
                    <div style="padding:12px 14px; border-radius:10px; background:var(--surface-alt, rgba(148,163,184,0.08)); border:1px solid var(--border-color); display:flex; flex-direction:column; gap:12px;">
                        <div style="font-size:12.5px; font-weight:800; color:var(--text-primary);">
                            2. ${tAp('Default 2-Stage Approval Lines by Document Type', '문서 종류별 기본 2단계 결재선 지정')}
                        </div>
                        <div style="padding:10px 12px; border-radius:8px; background:var(--bg-card); border:1px solid var(--border-color);">
                            <div style="font-size:12px; font-weight:800; color:#1d4ed8; margin-bottom:7px;">🏖️ ${tAp('Leave Request Default Line', '휴가 신청서 기본 결재선')}</div>
                            <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
                                <div class="form-group" style="margin:0;">
                                    <label for="aprCfgLeaveMidSel">① ${tAp('Middle Approver (Grade B / C)', '① 중간 결재자 (등급 B · C)')} *</label>
                                    <select id="aprCfgLeaveMidSel" required>${buildDropdownHtml('middle', initLeaveMidKey)}</select>
                                </div>
                                <div class="form-group" style="margin:0;">
                                    <label for="aprCfgLeaveFinSel">② ${tAp('Final Approver (Grade A / B)', '② 최종 결재자 (등급 A · B)')} *</label>
                                    <select id="aprCfgLeaveFinSel" required>${buildDropdownHtml('final', initLeaveFinKey)}</select>
                                </div>
                            </div>
                        </div>
                        <div style="padding:10px 12px; border-radius:8px; background:var(--bg-card); border:1px solid var(--border-color);">
                            <div style="font-size:12px; font-weight:800; color:#b45309; margin-bottom:7px;">📦 ${tAp('Material Purchase / Order & General Default Line', '자재 구매 / 발주 · 기타 품의 기본 결재선')}</div>
                            <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
                                <div class="form-group" style="margin:0;">
                                    <label for="aprCfgMatMidSel">① ${tAp('Middle Approver (Grade B / C)', '① 중간 결재자 (등급 B · C)')} *</label>
                                    <select id="aprCfgMatMidSel" required>${buildDropdownHtml('middle', initMatMidKey)}</select>
                                </div>
                                <div class="form-group" style="margin:0;">
                                    <label for="aprCfgMatFinSel">② ${tAp('Final Approver (Grade A / B)', '② 최종 결재자 (등급 A · B)')} *</label>
                                    <select id="aprCfgMatFinSel" required>${buildDropdownHtml('final', initMatFinKey)}</select>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div class="modal-footer">
                        <button type="button" class="btn btn-secondary" id="btnCancelAprCfgModal">${tAp('Cancel', '취소')}</button>
                        <button type="submit" class="btn btn-primary" style="font-weight:800;">
                            💾 ${tAp('Save Grades & Approval Line', '결재 등급 및 결재선 저장')}
                        </button>
                    </div>
                </form>
            </div>
        `;
        document.body.appendChild(modal);

        const close = () => modal.remove();
        modal.querySelector('#btnCloseAprCfgModal')?.addEventListener('click', close);
        modal.querySelector('#btnCancelAprCfgModal')?.addEventListener('click', close);
        modal.addEventListener('click', (e) => { if (e.target === modal) close(); });

        // Live refresh Middle / Final dropdown pools whenever any employee's Approval Grade changes
        modal.querySelectorAll('.apr-cfg-emp-grade-sel').forEach(sel => {
            sel.addEventListener('change', () => {
                const k = sel.dataset.empKey;
                draftGrades[k] = normalizeApprovalGrade(sel.value) || 'D';
                const lMid = modal.querySelector('#aprCfgLeaveMidSel');
                const lFin = modal.querySelector('#aprCfgLeaveFinSel');
                const mMid = modal.querySelector('#aprCfgMatMidSel');
                const mFin = modal.querySelector('#aprCfgMatFinSel');
                if (lMid) lMid.innerHTML = buildDropdownHtml('middle', lMid.value);
                if (lFin) lFin.innerHTML = buildDropdownHtml('final', lFin.value);
                if (mMid) mMid.innerHTML = buildDropdownHtml('middle', mMid.value);
                if (mFin) mFin.innerHTML = buildDropdownHtml('final', mFin.value);
            });
        });

        modal.querySelector('#hrAprCfgForm')?.addEventListener('submit', (e) => {
            e.preventDefault();
            const nextGradesMap = { ...(cfg.grades || {}) };
            activeEmps.forEach(emp => {
                const k = getEmpKey(emp);
                const g = draftGrades[k] || 'D';
                getAllLookupKeysForEmp(emp).forEach(lk => { nextGradesMap[lk] = g; });
            });
            const makeRef = (key) => {
                const emp = activeEmps.find(x => getEmpKey(x) === key);
                return emp ? { ...buildPersonRef(emp), approval_grade: draftGrades[key] || 'D' } : null;
            };
            const lMidRef = makeRef(modal.querySelector('#aprCfgLeaveMidSel')?.value);
            const lFinRef = makeRef(modal.querySelector('#aprCfgLeaveFinSel')?.value);
            const mMidRef = makeRef(modal.querySelector('#aprCfgMatMidSel')?.value);
            const mFinRef = makeRef(modal.querySelector('#aprCfgMatFinSel')?.value);
            saveApprovalConfig({
                middle_approver: mMidRef || lMidRef,
                final_approver: mFinRef || lFinRef,
                lines: {
                    leave: { middle: lMidRef, final: lFinRef },
                    material: { middle: mMidRef, final: mFinRef },
                    general: { middle: mMidRef, final: mFinRef }
                },
                grades: nextGradesMap
            }, true);
            close();
            showToast(tAp(
                `✓ Approval grades & lines saved (Leave: ${lMidRef?.name || '-'}→${lFinRef?.name || '-'} · Purchase: ${mMidRef?.name || '-'}→${mFinRef?.name || '-'})`,
                `✓ 결재 등급 및 기본 결재선 저장 완료 (휴가: ${lMidRef?.name || '-'}→${lFinRef?.name || '-'} · 구매: ${mMidRef?.name || '-'}→${mFinRef?.name || '-'})`
            ));
            if (window.HRModule && typeof window.HRModule.render === 'function') {
                window.HRModule.render();
            }
        });
        if (window.lucide) lucide.createIcons();
    }

    function buildStampBoxHtml(rec) {
        const isCancelled = rec.status === 'CANCELLED';
        const midAct = rec.middle_action;
        const finAct = rec.final_action;

        let midStamp = `<span class="apr-stamp is-wait">${isCancelled ? tAp('Cancelled', '취소됨') : tAp('Pending', '대기')}</span>`;
        if (midAct && midAct.decision === 'approved') {
            midStamp = `<span class="apr-stamp is-ok">✓ ${tAp('Approved', '승인')}</span>`;
        } else if (midAct && midAct.decision === 'rejected') {
            midStamp = `<span class="apr-stamp is-rej">✕ ${tAp('Rejected', '반려')}</span>`;
        }

        let finStamp = `<span class="apr-stamp is-wait">${(isCancelled || rec.status === 'REJECTED_MIDDLE') ? '—' : tAp('Waiting', '대기')}</span>`;
        if (finAct && finAct.decision === 'approved') {
            finStamp = `<span class="apr-stamp is-ok">✓ ${tAp('Approved', '최종승인')}</span>`;
        } else if (finAct && finAct.decision === 'rejected') {
            finStamp = `<span class="apr-stamp is-rej">✕ ${tAp('Rejected', '반려')}</span>`;
        }

        const reqGrade = rec.requester?.approval_grade || getEmployeeApprovalGrade(rec.requester);
        const midGrade = rec.middle_approver?.approval_grade || getEmployeeApprovalGrade(rec.middle_approver);
        const finGrade = rec.final_approver?.approval_grade || getEmployeeApprovalGrade(rec.final_approver);

        return `
            <div class="apr-stamp-strip">
                <div class="apr-stamp-cell">
                    <div class="apr-stamp-head">${tAp('1. Requester', '기안 (요청자)')}</div>
                    <div class="apr-stamp-body">
                        <span class="apr-stamp is-sub">${isCancelled ? tAp('Cancelled', '취소됨') : tAp('Submitted', '상신')}</span>
                        <strong>${esc(rec.requester?.name || '-')}</strong>
                        ${buildApprovalGradeBadgeHtml(reqGrade, true)}
                        <small>${formatDateTimeShort(rec.created_at)}</small>
                    </div>
                </div>
                <div class="apr-stamp-cell ${rec.status === 'PENDING_MIDDLE' ? 'is-current-stage' : ''}">
                    <div class="apr-stamp-head">${tAp('2. Middle Approval', '중간 결재')}</div>
                    <div class="apr-stamp-body">
                        ${midStamp}
                        <strong>${esc(rec.middle_approver?.name || '-')}</strong>
                        ${buildApprovalGradeBadgeHtml(midGrade, true)}
                        <small>${midAct ? formatDateTimeShort(midAct.at) : (rec.status === 'PENDING_MIDDLE' ? tAp('Awaiting review', '결재 대기 중') : '-')}</small>
                    </div>
                </div>
                <div class="apr-stamp-cell ${rec.status === 'PENDING_FINAL' ? 'is-current-stage' : ''}">
                    <div class="apr-stamp-head">${tAp('3. Final Approval', '최종 결재')}</div>
                    <div class="apr-stamp-body">
                        ${finStamp}
                        <strong>${esc(rec.final_approver?.name || '-')}</strong>
                        ${buildApprovalGradeBadgeHtml(finGrade, true)}
                        <small>${finAct ? formatDateTimeShort(finAct.at) : (rec.status === 'PENDING_FINAL' ? tAp('Awaiting final sign-off', '최종 결재 대기 중') : '-')}</small>
                    </div>
                </div>
            </div>
        `;
    }

    function printApprovalDocument(rec) {
        const dt = DOC_TYPES[rec.doc_type] || DOC_TYPES.general;
        const st = STATUS_META[rec.status] || STATUS_META.PENDING_MIDDLE;
        let detailRows = '';
        if (rec.doc_type === 'leave' && rec.details) {
            const lh = getLeaveHoursAndDays(rec.details);
            const periodStr = lh.mode === 'hours'
                ? `${rec.details.from_date || '-'}${rec.details.from_time ? ` (${rec.details.from_time} ~ ${rec.details.to_time || ''})` : ''}`
                : `${rec.details.from_date || '-'} ~ ${rec.details.to_date || '-'}`;
            const durStr = lh.mode === 'hours'
                ? `${formatHoursClean(lh.hours)}h (${lh.days.toFixed(2)} day · Hourly)`
                : `${lh.days} day(s) = ${formatHoursClean(lh.hours)}h (7.6h/day)`;
            detailRows = `
                <tr><th>Leave Type</th><td>${esc(rec.details.leave_type || '-')}</td><th>Duration / Hours</th><td><strong>${esc(durStr)}</strong></td></tr>
                <tr><th>Period / Time</th><td colspan="3"><strong>${esc(periodStr)}</strong></td></tr>
                ${rec.details.handover ? `<tr><th>Handover</th><td colspan="3">${esc(rec.details.handover)}</td></tr>` : ''}
            `;
        } else if (rec.doc_type === 'material' && rec.details) {
            const itemsHtml = (rec.details.items || []).map((it, idx) => `
                <tr>
                    <td style="text-align:center;">${idx + 1}</td>
                    <td><strong>${esc(it.item_name)}</strong></td>
                    <td>${esc(it.spec_code || '-')}</td>
                    <td style="text-align:center;">${esc(it.qty)} ${esc(it.unit || 'EA')}</td>
                    <td style="text-align:right;">$${formatMoney(it.est_unit_price)}</td>
                    <td style="text-align:right;"><strong>$${formatMoney((Number(it.qty) || 0) * (Number(it.est_unit_price) || 0))}</strong></td>
                </tr>
            `).join('');
            detailRows = `
                <tr><th>Supplier</th><td>${esc(rec.details.supplier || '-')}</td><th>Required By</th><td>${esc(rec.details.required_date || '-')}</td></tr>
                <tr><th>Related Job#</th><td>${esc(rec.details.related_job_no || '-')}</td><th>Est. Total</th><td><strong>$${formatMoney(rec.estimated_total)}</strong></td></tr>
                <tr><td colspan="4" style="padding:0;">
                    <table style="width:100%; border-collapse:collapse; margin-top:6px;">
                        <thead><tr style="background:#f1f5f9;"><th>#</th><th>Item</th><th>Code/Spec</th><th>Qty</th><th>Unit Price</th><th>Subtotal</th></tr></thead>
                        <tbody>${itemsHtml}</tbody>
                    </table>
                </td></tr>
            `;
        } else if (rec.details) {
            detailRows = `
                <tr><th>Category</th><td>${esc(rec.details.category || 'General')}</td><th>Amount</th><td><strong>${rec.estimated_total ? '$' + formatMoney(rec.estimated_total) : '-'}</strong></td></tr>
            `;
        }

        const win = window.open('', '_blank', 'width=860,height=780');
        if (!win) return;
        win.document.write(`
            <!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(rec.request_no)} - ${esc(rec.title)}</title>
            <style>
                body { font-family: Arial, 'Malgun Gothic', sans-serif; padding: 28px; color: #0f172a; }
                .top { display:flex; justify-content:space-between; align-items:flex-start; border-bottom:2px solid #0f172a; padding-bottom:14px; margin-bottom:18px; }
                h1 { margin:0; font-size:22px; }
                .stamps { display:flex; border:1px solid #334155; }
                .stamp-col { width:125px; text-align:center; border-left:1px solid #334155; }
                .stamp-col:first-child { border-left:none; }
                .stamp-hd { background:#f1f5f9; font-size:11px; font-weight:700; padding:4px; border-bottom:1px solid #334155; }
                .stamp-bd { padding:10px 6px; font-size:12px; }
                table { width:100%; border-collapse:collapse; margin-bottom:16px; font-size:13px; }
                th, td { border:1px solid #cbd5e1; padding:8px 10px; text-align:left; }
                th { background:#f8fafc; width:140px; }
            </style></head><body>
            <div class="top">
                <div>
                    <div style="font-size:11px; font-weight:700; color:#2563eb;">GSWORLD TOTAL ERP — ELECTRONIC APPROVAL</div>
                    <h1>${dt.icon} ${esc(dt.ko)} (${esc(dt.en)})</h1>
                    <div style="font-size:12px; color:#475569; margin-top:4px;">Doc No: <strong>${esc(rec.request_no)}</strong> · Status: <strong>${esc(st.ko)}</strong></div>
                </div>
                <div class="stamps">
                    <div class="stamp-col"><div class="stamp-hd">기안</div><div class="stamp-bd"><strong>${esc(rec.requester?.name || '-')}</strong><br><small>${formatDateTimeShort(rec.created_at)}</small></div></div>
                    <div class="stamp-col"><div class="stamp-hd">중간 결재</div><div class="stamp-bd"><strong>${rec.middle_action ? (rec.middle_action.decision === 'approved' ? '✓ 승인' : '✕ 반려') : '대기'}</strong><br>${esc(rec.middle_approver?.name || '-')}<br><small>${rec.middle_action ? formatDateTimeShort(rec.middle_action.at) : ''}</small></div></div>
                    <div class="stamp-col"><div class="stamp-hd">최종 결재</div><div class="stamp-bd"><strong>${rec.final_action ? (rec.final_action.decision === 'approved' ? '✓ 최종승인' : '✕ 반려') : '대기'}</strong><br>${esc(rec.final_approver?.name || '-')}<br><small>${rec.final_action ? formatDateTimeShort(rec.final_action.at) : ''}</small></div></div>
                </div>
            </div>
            <table>
                <tr><th>Title</th><td colspan="3"><strong>${esc(rec.title)}</strong></td></tr>
                <tr><th>Requester</th><td>${esc(rec.requester?.name || '-')}</td><th>Date</th><td>${formatDateTimeShort(rec.created_at)}</td></tr>
                ${detailRows}
                <tr><th>Reason / Details</th><td colspan="3" style="white-space:pre-wrap;">${esc(rec.reason || '-')}</td></tr>
                ${rec.middle_action?.comment ? `<tr><th>Middle Remark</th><td colspan="3">${esc(rec.middle_action.comment)}</td></tr>` : ''}
                ${rec.final_action?.comment ? `<tr><th>Final Remark</th><td colspan="3">${esc(rec.final_action.comment)}</td></tr>` : ''}
            </table>
            <script>window.onload = function(){ window.print(); };</script>
            </body></html>
        `);
        win.document.close();
    }

    function openApprovalDetailModal(recordId) {
        const list = loadApprovalRecords();
        const rec = list.find(r => r.id === recordId);
        if (!rec) return;

        const old = document.getElementById('hrApprovalDetailModal');
        if (old) old.remove();

        const activeEmp = getActiveEmployee();
        const dt = DOC_TYPES[rec.doc_type] || DOC_TYPES.general;
        const st = STATUS_META[rec.status] || STATUS_META.PENDING_MIDDLE;
        const isMidApproverNow = canUserApproveMiddle(rec, activeEmp);
        const isFinApproverNow = canUserApproveFinal(rec, activeEmp);
        const canCancelNow = canRequesterCancel(rec, activeEmp);
        const isRequester = isSamePerson(rec.requester, activeEmp);
        const isAdmin = getEmployeeApprovalGrade(activeEmp) === 'A' || resolveEmpLevel(activeEmp) === 'Level A';

        let detailsHtml = '';
        if (rec.doc_type === 'leave' && rec.details) {
            const lh = getLeaveHoursAndDays(rec.details);
            const periodLabel = lh.mode === 'hours'
                ? `${rec.details.from_date || '-'}${rec.details.from_time ? ` · ${rec.details.from_time} ~ ${rec.details.to_time || ''}` : ''}`
                : `${rec.details.from_date || '-'} ~ ${rec.details.to_date || '-'}`;
            const unitBadge = lh.mode === 'hours'
                ? `<span class="badge" style="background:#ede9fe; color:#6d28d9; margin-left:6px; font-size:10.5px;">⏰ ${tAp('Hourly', '시간 단위')}</span>`
                : `<span class="badge" style="background:#dbeafe; color:#1d4ed8; margin-left:6px; font-size:10.5px;">📅 ${tAp('By Days (7.6h/d)', '날짜 단위 (7.6h/일)')}</span>`;
            const durationText = lh.mode === 'hours'
                ? `${formatHoursClean(lh.hours)}h (${lh.days.toFixed(2)} ${tAp('day', '일')})`
                : `${lh.days} ${tAp('day(s)', '일')} = ${formatHoursClean(lh.hours)}h`;

            detailsHtml = `
                <div class="apr-detail-grid">
                    <div><small>${tAp('Leave Type', '휴가 종류')}</small><strong>${esc(rec.details.leave_type || '-')}${unitBadge}</strong></div>
                    <div><small>${tAp('Total Leave Hours (7.6h/day)', '총 소요 시간 (1일=7.6h 기준)')}</small><strong class="mono" style="color:#1d4ed8;">${esc(durationText)}</strong></div>
                    <div><small>${lh.mode === 'hours' ? tAp('Date & Time', '사용 날짜 / 시간') : tAp('Period', '휴가 기간')}</small><strong class="mono">${esc(periodLabel)}</strong></div>
                    <div><small>${tAp('Handover / Contact', '인수인계 / 비상연락')}</small><strong>${esc(rec.details.handover || '-')}</strong></div>
                </div>
            `;
        } else if (rec.doc_type === 'material' && rec.details) {
            const items = Array.isArray(rec.details.items) ? rec.details.items : [];
            detailsHtml = `
                <div class="apr-detail-grid" style="margin-bottom:10px;">
                    <div><small>${tAp('Supplier / Vendor', '공급업체')}</small><strong>${esc(rec.details.supplier || '-')}</strong></div>
                    <div><small>${tAp('Required By Date', '희망 납기일')}</small><strong class="mono">${esc(rec.details.required_date || '-')}</strong></div>
                    <div><small>${tAp('Related Job#', '관련 작업번호')}</small><strong class="mono">${esc(rec.details.related_job_no || '-')}</strong></div>
                    <div><small>${tAp('Estimated Total', '예상 합계 금액')}</small><strong class="mono" style="color:#1d4ed8;">$${formatMoney(rec.estimated_total)}</strong></div>
                </div>
                <div style="overflow-x:auto; border:1px solid var(--border-color); border-radius:8px;">
                    <table class="data-table" style="margin:0; font-size:12px;">
                        <thead>
                            <tr>
                                <th style="width:36px;">#</th>
                                <th>${tAp('Item Name', '품목명')}</th>
                                <th>${tAp('Code / Spec', '코드 / 규격')}</th>
                                <th class="text-center">${tAp('Qty', '수량')}</th>
                                <th class="text-right">${tAp('Est. Unit ($)', '예상 단가')}</th>
                                <th class="text-right">${tAp('Subtotal ($)', '소계')}</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${items.map((it, idx) => `
                                <tr>
                                    <td class="text-center mono">${idx + 1}</td>
                                    <td><strong>${esc(it.item_name)}</strong></td>
                                    <td class="mono">${esc(it.spec_code || '-')}</td>
                                    <td class="text-center mono">${esc(it.qty)} ${esc(it.unit || 'EA')}</td>
                                    <td class="text-right mono">$${formatMoney(it.est_unit_price)}</td>
                                    <td class="text-right mono" style="font-weight:800;">$${formatMoney((Number(it.qty) || 0) * (Number(it.est_unit_price) || 0))}</td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
            `;
        } else {
            detailsHtml = `
                <div class="apr-detail-grid">
                    <div><small>${tAp('Category', '품의 구분')}</small><strong>${esc(rec.details?.category || 'General')}</strong></div>
                    <div><small>${tAp('Estimated Amount', '예상 금액')}</small><strong class="mono" style="color:#1d4ed8;">${rec.estimated_total ? '$' + formatMoney(rec.estimated_total) : '-'}</strong></div>
                </div>
            `;
        }

        const decisionBoxHtml = (isMidApproverNow || isFinApproverNow) ? `
            <div class="apr-decision-box">
                <div style="font-size:13px; font-weight:800; color:#0f172a; margin-bottom:8px;">
                    ⚡ ${isMidApproverNow
                        ? tAp('Step 1: Middle Approver Decision (Approve → Send to Final Approver / Reject)', '① 중간 결재 확인 (승인 시 최종 결재자에게 전달 / 반려)')
                        : tAp('Step 2: Final Approver Decision (Final Approve / Reject)', '② 최종 결재 확인 (최종 승인 / 반려)')}
                </div>
                <textarea id="aprDecisionComment" rows="2" placeholder="${tAp('Enter approval remark or rejection reason (Required for Reject)...', '결재 의견 또는 반려 사유를 입력하세요 (반려 시 필수 입력)...')}" style="width:100%; margin-bottom:10px;"></textarea>
                <div style="display:flex; gap:10px; justify-content:flex-end; flex-wrap:wrap;">
                    <button type="button" class="btn" id="btnAprRejectAction" style="background:#dc2626; color:#fff; border:none; font-weight:800; padding:9px 18px;">
                        ✕ ${tAp('Reject (반려)', '반려 (Reject)')}
                    </button>
                    <button type="button" class="btn" id="btnAprApproveAction" style="background:#059669; color:#fff; border:none; font-weight:800; padding:9px 20px;">
                        ✓ ${isMidApproverNow ? tAp('Approve & Forward to Final', '중간 결재 승인 (최종 결재로 전달)') : tAp('Final Approve', '최종 승인 완료')}
                    </button>
                </div>
            </div>
        ` : '';

        const cancelNoticeHtml = (isRequester && rec.status === 'PENDING_FINAL') ? `
            <div style="font-size:12px; color:#64748b; background:var(--surface-alt, rgba(148,163,184,0.1)); padding:8px 12px; border-radius:8px; border:1px solid var(--border-color);">
                🔒 ${tAp('Middle approval has been completed. This request can no longer be cancelled by the requester.', '중간 결재가 완료되어 더 이상 요청을 취소할 수 없습니다. (최종 결재 대기 중)')}
            </div>
        ` : '';

        const historyItems = Array.isArray(rec.history) ? rec.history : [];

        const modal = document.createElement('div');
        modal.id = 'hrApprovalDetailModal';
        modal.className = 'modal-backdrop';
        modal.innerHTML = `
            <div class="modal" style="max-width:740px; width:96vw; max-height:92dvh; overflow-y:auto;">
                <div class="modal-header">
                    <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                        <span class="badge" style="background:${dt.bg}; color:${dt.fg}; font-weight:800;">${dt.icon} ${tAp(dt.en, dt.ko)}</span>
                        <span class="mono" style="font-weight:800; color:var(--text-secondary);">${esc(rec.request_no)}</span>
                        <span class="badge" style="background:${st.bg}; color:${st.fg}; border:1px solid ${st.border}; font-weight:800;">${tAp(st.en, st.ko)}</span>
                        ${rec.priority === 'Urgent' ? `<span class="badge badge-danger">🚨 ${tAp('Urgent', '긴급')}</span>` : ''}
                    </div>
                    <button type="button" class="btn-close" id="btnCloseAprDetailModal"><i data-lucide="x"></i></button>
                </div>
                <div class="modal-body" style="display:flex; flex-direction:column; gap:14px;">
                    <h3 style="margin:0; font-size:17px; font-weight:800; color:var(--text-primary);">${esc(rec.title)}</h3>

                    ${buildStampBoxHtml(rec)}

                    ${detailsHtml}

                    <div style="padding:12px 14px; border-radius:10px; background:var(--surface-alt, rgba(148,163,184,0.08)); border:1px solid var(--border-color);">
                        <div style="font-size:11.5px; font-weight:800; color:var(--text-muted); margin-bottom:4px;">${tAp('REASON / DETAILS', '상세 사유 및 요청 내용')}</div>
                        <div style="font-size:13.5px; color:var(--text-primary); white-space:pre-wrap; line-height:1.55;">${esc(rec.reason || '-')}</div>
                    </div>

                    ${decisionBoxHtml}
                    ${cancelNoticeHtml}

                    <div>
                        <div style="font-size:12px; font-weight:800; color:var(--text-secondary); margin-bottom:6px;">
                            🕒 ${tAp('Approval Timeline', '결재 진행 이력')}
                        </div>
                        <div style="display:flex; flex-direction:column; gap:6px;">
                            ${historyItems.map(h => {
                                const actLabel = h.action === 'submitted' ? tAp('Submitted', '요청 접수')
                                    : (h.action === 'approved' ? (h.stage === 'middle' ? tAp('Middle Approved', '중간 결재 승인') : tAp('Final Approved', '최종 결재 승인'))
                                        : (h.action === 'rejected' ? (h.stage === 'middle' ? tAp('Middle Rejected', '중간 결재 반려') : tAp('Final Rejected', '최종 결재 반려'))
                                            : tAp('Cancelled', '요청 취소')));
                                const dotColor = h.action === 'approved' ? '#10b981' : (h.action === 'rejected' ? '#ef4444' : (h.action === 'cancelled' ? '#64748b' : '#2563eb'));
                                return `
                                    <div style="display:flex; align-items:flex-start; gap:8px; font-size:12.5px; padding:7px 10px; border-radius:8px; background:var(--bg-card); border:1px solid var(--border-color);">
                                        <span style="width:9px; height:9px; border-radius:50%; background:${dotColor}; margin-top:5px; flex-shrink:0;"></span>
                                        <div style="flex:1;">
                                            <div style="display:flex; justify-content:space-between; gap:8px; flex-wrap:wrap;">
                                                <strong>${esc(actLabel)} — ${esc(h.actor || '-')}</strong>
                                                <span class="mono" style="font-size:11px; color:var(--text-muted);">${formatDateTimeShort(h.at)}</span>
                                            </div>
                                            ${h.comment ? `<div style="font-size:12px; color:var(--text-secondary); margin-top:2px;">${esc(h.comment)}</div>` : ''}
                                        </div>
                                    </div>
                                `;
                            }).join('')}
                        </div>
                    </div>

                    <div class="modal-footer" style="justify-content:space-between; margin-top:4px;">
                        <div style="display:flex; gap:8px; flex-wrap:wrap;">
                            <button type="button" class="btn btn-secondary" id="btnAprPrintDoc">
                                <i data-lucide="printer"></i> ${tAp('Print / PDF', '인쇄 / PDF')}
                            </button>
                            ${canCancelNow ? `
                                <button type="button" class="btn" id="btnAprCancelOwnReq" style="background:#fff1f2; color:#be123c; border:1px solid #fda4af; font-weight:800;">
                                    ↩ ${tAp('Cancel Request', '요청 취소')}
                                </button>
                            ` : ''}
                            ${isAdmin ? `
                                <button type="button" class="btn btn-secondary" id="btnAprAdminDelete" style="color:#dc2626;">
                                    <i data-lucide="trash-2"></i> ${tAp('Delete', '삭제')}
                                </button>
                            ` : ''}
                        </div>
                        <button type="button" class="btn btn-secondary" id="btnDoneAprDetailModal">${tAp('Close', '닫기')}</button>
                    </div>
                </div>
            </div>
        `;
        document.body.appendChild(modal);

        const close = () => modal.remove();
        modal.querySelector('#btnCloseAprDetailModal')?.addEventListener('click', close);
        modal.querySelector('#btnDoneAprDetailModal')?.addEventListener('click', close);
        modal.addEventListener('click', (e) => { if (e.target === modal) close(); });

        modal.querySelector('#btnAprPrintDoc')?.addEventListener('click', () => printApprovalDocument(rec));

        modal.querySelector('#btnAprApproveAction')?.addEventListener('click', () => {
            const cmt = modal.querySelector('#aprDecisionComment')?.value || '';
            if (submitApprovalDecision(rec.id, 'approve', cmt)) {
                close();
                if (window.HRModule && typeof window.HRModule.render === 'function') window.HRModule.render();
            }
        });

        modal.querySelector('#btnAprRejectAction')?.addEventListener('click', () => {
            const cmt = modal.querySelector('#aprDecisionComment')?.value || '';
            if (submitApprovalDecision(rec.id, 'reject', cmt)) {
                close();
                if (window.HRModule && typeof window.HRModule.render === 'function') window.HRModule.render();
            }
        });

        modal.querySelector('#btnAprCancelOwnReq')?.addEventListener('click', () => {
            if (cancelOwnRequest(rec.id)) {
                close();
                if (window.HRModule && typeof window.HRModule.render === 'function') window.HRModule.render();
            }
        });

        modal.querySelector('#btnAprAdminDelete')?.addEventListener('click', () => {
            if (deleteApprovalRecord(rec.id)) {
                close();
                if (window.HRModule && typeof window.HRModule.render === 'function') window.HRModule.render();
            }
        });

        if (window.lucide) lucide.createIcons();
    }

    // ============================================================
    // 5. CSS Injection
    // ============================================================
    function ensureApprovalStyles() {
        if (document.getElementById('hrApprovalsDynamicStyles')) return;
        const style = document.createElement('style');
        style.id = 'hrApprovalsDynamicStyles';
        style.textContent = `
            .apr-action-banner {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 12px;
                flex-wrap: wrap;
                padding: 13px 16px;
                border-radius: 14px;
                margin-bottom: 14px;
                background: linear-gradient(135deg, rgba(245, 158, 11, 0.14) 0%, rgba(37, 99, 235, 0.10) 100%);
                border: 1.5px solid rgba(245, 158, 11, 0.45);
            }
            .apr-type-selector-grid {
                display: grid;
                grid-template-columns: repeat(3, 1fr);
                gap: 8px;
            }
            @media (max-width: 640px) {
                .apr-type-selector-grid { grid-template-columns: 1fr; }
                .apr-grade-legend-grid { grid-template-columns: repeat(2, 1fr) !important; }
            }
            .apr-type-btn {
                display: flex;
                align-items: center;
                justify-content: center;
                gap: 8px;
                padding: 11px 12px;
                border-radius: 10px;
                border: 1.5px solid var(--border-color);
                background: var(--bg-card);
                color: var(--text-primary);
                font-size: 13px;
                font-weight: 700;
                cursor: pointer;
                transition: all 0.15s ease;
            }
            .apr-type-btn.is-active {
                border-color: #2563eb;
                background: rgba(37, 99, 235, 0.10);
                color: #1d4ed8;
                box-shadow: 0 2px 8px rgba(37, 99, 235, 0.18);
            }
            .apr-unit-toggle-group {
                display: inline-flex;
                gap: 6px;
            }
            .apr-unit-btn {
                height: 36px;
                padding: 0 12px;
                border-radius: 8px;
                border: 1.5px solid var(--border-color);
                background: var(--bg-card);
                color: var(--text-secondary);
                font-size: 12px;
                font-weight: 700;
                cursor: pointer;
                white-space: nowrap;
                transition: all 0.14s ease;
            }
            .apr-unit-btn.is-active {
                border-color: #2563eb;
                background: #2563eb;
                color: #ffffff;
                box-shadow: 0 2px 8px rgba(37, 99, 235, 0.25);
            }
            .apr-calc-hours-pill {
                height: 38px;
                display: flex;
                align-items: center;
                justify-content: center;
                border-radius: 8px;
                background: #eff6ff;
                border: 1.5px solid #93c5fd;
                color: #1d4ed8;
                font-size: 14px;
                font-weight: 900;
            }
            .apr-line-preview-box {
                padding: 12px 14px;
                border-radius: 10px;
                background: var(--surface-alt, rgba(148, 163, 184, 0.08));
                border: 1px solid var(--border-color);
            }
            .apr-line-grid {
                display: grid;
                grid-template-columns: minmax(110px, 0.85fr) auto minmax(170px, 1.15fr) auto minmax(170px, 1.15fr);
                gap: 8px;
                align-items: center;
            }
            @media (max-width: 680px) {
                .apr-line-grid { grid-template-columns: 1fr; }
                .apr-line-arrow { display: none; }
            }
            .apr-line-node {
                padding: 8px 10px;
                border-radius: 8px;
                background: var(--bg-card);
                border: 1px solid var(--border-color);
                display: flex;
                flex-direction: column;
                gap: 3px;
            }
            .apr-line-node small { font-size: 10.5px; color: var(--text-muted); font-weight: 700; }
            .apr-line-arrow { font-size: 18px; font-weight: 900; color: var(--text-muted); text-align: center; }
            .apr-dynamic-section {
                padding: 12px 14px;
                border-radius: 10px;
                border: 1px solid var(--border-color);
                background: var(--bg-card);
            }
            .apr-mat-table input {
                width: 100%;
                padding: 5px 7px;
                border: 1px solid var(--border-color);
                border-radius: 5px;
                font-size: 12px;
                background: var(--bg-card);
                color: var(--text-primary);
            }
            .apr-stamp-strip {
                display: grid;
                grid-template-columns: repeat(3, 1fr);
                gap: 10px;
            }
            @media (max-width: 580px) {
                .apr-stamp-strip { grid-template-columns: 1fr; }
            }
            .apr-stamp-cell {
                border: 1.5px solid var(--border-color);
                border-radius: 10px;
                overflow: hidden;
                background: var(--bg-card);
            }
            .apr-stamp-cell.is-current-stage {
                border-color: #2563eb;
                box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.12);
            }
            .apr-stamp-head {
                padding: 6px 10px;
                font-size: 11px;
                font-weight: 800;
                text-align: center;
                background: var(--surface-alt, rgba(148, 163, 184, 0.12));
                color: var(--text-secondary);
                border-bottom: 1px solid var(--border-color);
            }
            .apr-stamp-body {
                padding: 10px 8px;
                display: flex;
                flex-direction: column;
                align-items: center;
                gap: 4px;
                text-align: center;
            }
            .apr-stamp-body strong { font-size: 13px; color: var(--text-primary); }
            .apr-stamp-body small { font-size: 10.5px; color: var(--text-muted); }
            .apr-stamp {
                display: inline-flex;
                align-items: center;
                justify-content: center;
                padding: 3px 10px;
                border-radius: 999px;
                font-size: 11px;
                font-weight: 900;
                letter-spacing: 0.02em;
            }
            .apr-stamp.is-sub { background: #eff6ff; color: #1d4ed8; border: 1.5px solid #93c5fd; }
            .apr-stamp.is-ok  { background: #dcfce7; color: #15803d; border: 1.5px solid #4ade80; }
            .apr-stamp.is-rej { background: #fee2e2; color: #b91c1c; border: 1.5px solid #f87171; }
            .apr-stamp.is-wait { background: #f1f5f9; color: #64748b; border: 1px dashed #cbd5e1; }
            .apr-detail-grid {
                display: grid;
                grid-template-columns: repeat(2, 1fr);
                gap: 10px;
                padding: 12px 14px;
                border-radius: 10px;
                background: var(--bg-card);
                border: 1px solid var(--border-color);
            }
            .apr-detail-grid small { display: block; font-size: 11px; color: var(--text-muted); font-weight: 700; margin-bottom: 2px; }
            .apr-detail-grid strong { font-size: 13.5px; color: var(--text-primary); }
            .apr-decision-box {
                padding: 14px 16px;
                border-radius: 12px;
                background: linear-gradient(135deg, rgba(16, 185, 129, 0.08) 0%, rgba(37, 99, 235, 0.08) 100%);
                border: 1.5px solid rgba(37, 99, 235, 0.35);
            }
            .apr-step-dots {
                display: inline-flex;
                align-items: center;
                gap: 4px;
                font-size: 11px;
                font-weight: 700;
            }
            .apr-step-pill {
                padding: 2px 7px;
                border-radius: 6px;
                border: 1px solid var(--border-color);
                background: var(--bg-card);
                color: var(--text-muted);
                white-space: nowrap;
            }
            .apr-step-pill.is-done { background: #dcfce7; color: #15803d; border-color: #86efac; }
            .apr-step-pill.is-active { background: #fef3c7; color: #b45309; border-color: #fcd34d; font-weight: 800; }
            .apr-step-pill.is-rej { background: #fee2e2; color: #b91c1c; border-color: #fca5a5; font-weight: 800; }
            .apr-quick-cards {
                display: grid;
                grid-template-columns: repeat(3, minmax(0, 1fr));
                gap: 10px;
                margin-bottom: 14px;
            }
            @media (max-width: 720px) {
                .apr-quick-cards { grid-template-columns: 1fr; }
            }
            .apr-quick-card {
                display: flex;
                align-items: center;
                gap: 12px;
                padding: 13px 15px;
                border-radius: 13px;
                border: 1px solid var(--border-color);
                background: var(--bg-card);
                cursor: pointer;
                text-align: left;
                transition: transform 0.14s ease, border-color 0.14s ease, box-shadow 0.14s ease;
            }
            .apr-quick-card:hover {
                transform: translateY(-2px);
                border-color: #3b82f6;
                box-shadow: 0 6px 16px rgba(37, 99, 235, 0.12);
            }
            .apr-quick-icon {
                width: 40px;
                height: 40px;
                border-radius: 11px;
                display: flex;
                align-items: center;
                justify-content: center;
                font-size: 20px;
                flex-shrink: 0;
            }
        `;
        document.head.appendChild(style);
    }

    // ============================================================
    // 6. Main View Renderer & Event Binding
    // ============================================================
    function buildSummaryLine(rec) {
        if (rec.doc_type === 'leave' && rec.details) {
            const lh = getLeaveHoursAndDays(rec.details);
            if (lh.mode === 'hours') {
                const timeSpan = rec.details.from_time ? ` ${rec.details.from_time}~${rec.details.to_time || ''}` : '';
                return `${rec.details.leave_type || 'Leave'} · ${rec.details.from_date || ''}${timeSpan} · ${formatHoursClean(lh.hours)}h (${lh.days.toFixed(2)}d)`;
            }
            return `${rec.details.leave_type || 'Leave'} · ${rec.details.from_date || ''} ~ ${rec.details.to_date || ''} · ${lh.days}d (${formatHoursClean(lh.hours)}h)`;
        }
        if (rec.doc_type === 'material' && rec.details) {
            const cnt = Array.isArray(rec.details.items) ? rec.details.items.length : 0;
            const firstItem = cnt > 0 ? rec.details.items[0].item_name : '';
            const extra = cnt > 1 ? ` +${cnt - 1}` : '';
            const amt = rec.estimated_total > 0 ? ` · $${formatMoney(rec.estimated_total)}` : '';
            return `${firstItem}${extra}${rec.details.supplier ? ` (${rec.details.supplier})` : ''}${amt}`;
        }
        const amt = rec.estimated_total > 0 ? ` · $${formatMoney(rec.estimated_total)}` : '';
        return `${rec.details?.category || 'General'}${amt}`;
    }

    function buildApprovalsTabHtml(activeEmp, employees) {
        ensureApprovalStyles();
        if (!uiState.cloudHydrated) {
            syncApprovalsFromCloud(false);
        }

        const myGrade = getEmployeeApprovalGrade(activeEmp);
        const isRequesterOnly = myGrade === 'D';
        const allRecords = loadApprovalRecords();
        const myInboxList = isRequesterOnly ? [] : allRecords.filter(r => canUserActOnRequest(r, activeEmp));
        const myReqList = allRecords.filter(r => isSamePerson(r.requester, activeEmp));
        const canSeeAll = canViewAllApprovals(activeEmp);
        const visibleAllList = canSeeAll
            ? allRecords
            : myReqList;

        if (!uiState.defaultTabInitialized) {
            uiState.defaultTabInitialized = true;
            uiState.viewTab = (!isRequesterOnly && myInboxList.length > 0) ? 'inbox' : 'mine';
        }
        if (isRequesterOnly && uiState.viewTab !== 'mine') {
            uiState.viewTab = 'mine';
        }
        if (uiState.viewTab === 'all' && !canSeeAll) {
            uiState.viewTab = 'mine';
        }

        const pendingMidCount = visibleAllList.filter(r => r.status === 'PENDING_MIDDLE').length;
        const pendingFinCount = visibleAllList.filter(r => r.status === 'PENDING_FINAL').length;
        const approvedCount = visibleAllList.filter(r => r.status === 'APPROVED').length;
        const leaveDefaults = resolveDefaultApproversForDocType('leave', employees);
        const matDefaults = resolveDefaultApproversForDocType('material', employees);

        const baseList = uiState.viewTab === 'inbox'
            ? myInboxList
            : (uiState.viewTab === 'mine' ? myReqList : visibleAllList);

        const q = (uiState.search || '').trim().toLowerCase();
        const filtered = baseList.filter(r => {
            if (uiState.docTypeFilter !== 'ALL' && r.doc_type !== uiState.docTypeFilter) return false;
            if (uiState.statusFilter === 'REJECTED') {
                if (r.status !== 'REJECTED_MIDDLE' && r.status !== 'REJECTED_FINAL') return false;
            } else if (uiState.statusFilter !== 'ALL' && r.status !== uiState.statusFilter) {
                return false;
            }
            if (q) {
                const hay = [
                    r.request_no,
                    r.title,
                    r.reason,
                    r.requester?.name,
                    r.middle_approver?.name,
                    r.final_approver?.name,
                    r.details?.supplier,
                    r.details?.related_job_no
                ].filter(Boolean).join(' ').toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });

        const inboxBannerHtml = myInboxList.length > 0 ? `
            <div class="apr-action-banner">
                <div style="display:flex; align-items:center; gap:10px;">
                    <span style="font-size:22px;">🔔</span>
                    <div>
                        <strong style="font-size:14px; color:var(--text-primary); display:block;">
                            ${tAp(
                                `You have ${myInboxList.length} pending approval request(s) waiting for your decision!`,
                                `결재 확인이 필요한 요청서가 ${myInboxList.length}건 있습니다!`
                            )}
                        </strong>
                        <small style="color:var(--text-secondary);">
                            ${tAp('Review and Approve or Reject directly from the list below.', '아래 목록에서 내용을 확인하고 바로 승인 또는 반려 처리해 주세요.')}
                        </small>
                    </div>
                </div>
                ${uiState.viewTab !== 'inbox' ? `
                    <button type="button" class="btn btn-primary" id="btnAprJumpInbox" style="font-weight:800;">
                        ⚡ ${tAp(`Review Pending (${myInboxList.length})`, `내 결재 대기 보기 (${myInboxList.length})`)}
                    </button>
                ` : ''}
            </div>
        ` : '';

        const rowsHtml = filtered.length === 0
            ? `<tr><td colspan="7" style="text-align:center; padding:32px; color:var(--text-muted);">${
                uiState.viewTab === 'inbox'
                    ? tAp('No approval requests currently waiting for your action.', '현재 결재 대기 중인 요청서가 없습니다.')
                    : tAp('No requests found. Click a quick request card above to submit a new request.', '등록된 결재 요청서가 없습니다. 상단 요청서 버튼을 눌러 새 요청을 접수해 보세요.')
            }</td></tr>`
            : filtered.map(r => {
                const dt = DOC_TYPES[r.doc_type] || DOC_TYPES.general;
                const st = STATUS_META[r.status] || STATUS_META.PENDING_MIDDLE;
                const isMidNow = canUserApproveMiddle(r, activeEmp);
                const isFinNow = canUserApproveFinal(r, activeEmp);
                const canCancel = canRequesterCancel(r, activeEmp);
                const reqG = r.requester?.approval_grade || getEmployeeApprovalGrade(r.requester);

                const midCls = r.middle_action?.decision === 'approved' ? 'is-done'
                    : (r.middle_action?.decision === 'rejected' ? 'is-rej'
                        : (r.status === 'PENDING_MIDDLE' ? 'is-active' : ''));
                const finCls = r.final_action?.decision === 'approved' ? 'is-done'
                    : (r.final_action?.decision === 'rejected' ? 'is-rej'
                        : (r.status === 'PENDING_FINAL' ? 'is-active' : ''));

                return `
                    <tr class="apr-row-clickable" data-apr-id="${esc(r.id)}" style="cursor:pointer;">
                        <td>
                            <strong class="mono" style="color:var(--primary-light); font-size:12.5px;">${esc(r.request_no)}</strong>
                            <small style="display:block; color:var(--text-muted); font-size:11px;">${formatDateTimeShort(r.created_at)}</small>
                        </td>
                        <td>
                            <span class="badge" style="background:${dt.bg}; color:${dt.fg}; font-weight:800;">${dt.icon} ${tAp(dt.en, dt.ko)}</span>
                            ${r.priority === 'Urgent' ? `<span class="badge badge-danger" style="margin-left:3px; font-size:10px;">🚨 ${tAp('Urgent', '긴급')}</span>` : ''}
                        </td>
                        <td>
                            <strong style="color:var(--text-primary); display:block;">${esc(r.title)}</strong>
                            <small style="color:var(--text-secondary); font-size:11.5px;">${esc(buildSummaryLine(r))}</small>
                        </td>
                        <td>
                            <strong style="color:var(--text-primary); font-size:12.5px; display:block;">${esc(r.requester?.name || '-')}</strong>
                            ${buildApprovalGradeBadgeHtml(reqG, true)}
                        </td>
                        <td>
                            <div class="apr-step-dots">
                                <span class="apr-step-pill ${midCls}" title="${tAp('Middle Approver', '중간 결재자')}: ${esc(r.middle_approver?.name || '-')}">
                                    ① ${esc(r.middle_approver?.name || '-')}
                                </span>
                                <span style="color:var(--text-muted);">→</span>
                                <span class="apr-step-pill ${finCls}" title="${tAp('Final Approver', '최종 결재자')}: ${esc(r.final_approver?.name || '-')}">
                                    ② ${esc(r.final_approver?.name || '-')}
                                </span>
                            </div>
                        </td>
                        <td class="text-center">
                            <span class="badge" style="background:${st.bg}; color:${st.fg}; border:1px solid ${st.border}; font-weight:800;">
                                ${tAp(st.shortEn, st.shortKo)}
                            </span>
                        </td>
                        <td class="text-right" style="white-space:nowrap;">
                            <div style="display:inline-flex; gap:5px; align-items:center;">
                                ${(isMidNow || isFinNow) ? `
                                    <button type="button" class="btn-mini btn-apr-quick-approve" data-apr-id="${esc(r.id)}" style="background:#059669; color:#fff; border-color:#059669; font-weight:800; padding:4px 9px;" title="${isMidNow ? tAp('Middle Approve', '중간 결재 승인') : tAp('Final Approve', '최종 결재 승인')}">
                                        ✓ ${tAp('Approve', '승인')}
                                    </button>
                                    <button type="button" class="btn-mini btn-apr-quick-reject" data-apr-id="${esc(r.id)}" style="background:#fff1f2; color:#dc2626; border-color:#fca5a5; font-weight:800; padding:4px 9px;" title="${tAp('Reject', '반려')}">
                                        ✕ ${tAp('Reject', '반려')}
                                    </button>
                                ` : ''}
                                ${canCancel ? `
                                    <button type="button" class="btn-mini btn-apr-quick-cancel" data-apr-id="${esc(r.id)}" style="background:#fff1f2; color:#be123c; border-color:#fda4af; font-weight:800; padding:4px 9px;" title="${tAp('Cancel before middle approval', '중간 결재 전 요청 취소')}">
                                        ↩ ${tAp('Cancel', '요청 취소')}
                                    </button>
                                ` : ''}
                                <button type="button" class="btn-mini btn-apr-open-detail" data-apr-id="${esc(r.id)}" style="font-weight:700; padding:4px 9px;">
                                    ${tAp('View', '상세')}
                                </button>
                            </div>
                        </td>
                    </tr>
                `;
            }).join('');

        return `
            ${inboxBannerHtml}

            <!-- Quick Create Cards -->
            <div class="apr-quick-cards">
                <button type="button" class="apr-quick-card btn-apr-new-doc" data-doctype="leave">
                    <div class="apr-quick-icon" style="background:#dbeafe; color:#1d4ed8;">🏖️</div>
                    <div>
                        <strong style="display:block; font-size:13.5px; color:var(--text-primary);">${tAp('+ Leave Request', '+ 휴가 신청서 작성')}</strong>
                        <small style="font-size:11.5px; color:var(--text-muted);">${tAp('By Days (7.6h/day) or By Hours', '날짜 단위 (1일=7.6h) · 시간 단위 신청')}</small>
                    </div>
                </button>
                <button type="button" class="apr-quick-card btn-apr-new-doc" data-doctype="material">
                    <div class="apr-quick-icon" style="background:#fef3c7; color:#b45309;">📦</div>
                    <div>
                        <strong style="display:block; font-size:13.5px; color:var(--text-primary);">${tAp('+ Material Purchase / Order', '+ 자재 구매 / 발주 요청')}</strong>
                        <small style="font-size:11.5px; color:var(--text-muted);">${tAp('Profiles, Motors, Hardware, Consumables', '프로파일 · 모터 · 부자재 · 소모품 발주')}</small>
                    </div>
                </button>
                <button type="button" class="apr-quick-card btn-apr-new-doc" data-doctype="general">
                    <div class="apr-quick-icon" style="background:#ede9fe; color:#6d28d9;">📝</div>
                    <div>
                        <strong style="display:block; font-size:13.5px; color:var(--text-primary);">${tAp('+ General / Expense Request', '+ 기타 품의 / 일반 요청')}</strong>
                        <small style="font-size:11.5px; color:var(--text-muted);">${tAp('Equipment repair, Expense claim, Overtime', '장비 수리 · 경비 지출 · 특근 신청 등')}</small>
                    </div>
                </button>
            </div>

            <!-- KPI Summary Strip -->
            <div class="sched-kpi-strip" style="margin-bottom:14px;">
                ${!isRequesterOnly ? `
                <div class="sched-kpi-pill">
                    <span>⚡ ${tAp('Needs My Action', '내 결재 대기')}</span>
                    <strong style="color:${myInboxList.length > 0 ? '#dc2626' : 'var(--text-muted)'};">${myInboxList.length}</strong>
                </div>` : ''}
                <div class="sched-kpi-pill">
                    <span>⏳ ${tAp('Pending Middle', '중간결재 대기')}</span>
                    <strong style="color:#d97706;">${pendingMidCount}</strong>
                </div>
                <div class="sched-kpi-pill">
                    <span>📌 ${tAp('Pending Final', '최종결재 대기')}</span>
                    <strong style="color:#2563eb;">${pendingFinCount}</strong>
                </div>
                <div class="sched-kpi-pill">
                    <span>✅ ${tAp('Approved', '최종 승인 완료')}</span>
                    <strong style="color:#10b981;">${approvedCount}</strong>
                </div>
            </div>

            <!-- Sub-Tabs + My Approval Grade & Default Line -->
            <div style="display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap; margin-bottom:12px;">
                <div class="hr-subtabs" style="margin-bottom:0;">
                    ${!isRequesterOnly ? `
                        <button type="button" class="hr-subtab-btn apr-view-tab-btn ${uiState.viewTab === 'inbox' ? 'is-active' : ''}" data-apr-tab="inbox">
                            <span>⚡ ${tAp('Needs My Action', '내 결재 대기')}</span>
                            <span class="badge ${myInboxList.length > 0 ? 'badge-danger' : 'badge-others'}" style="margin-left:2px;">${myInboxList.length}</span>
                        </button>
                    ` : ''}
                    <button type="button" class="hr-subtab-btn apr-view-tab-btn ${uiState.viewTab === 'mine' ? 'is-active' : ''}" data-apr-tab="mine">
                        <span>📄 ${tAp('My Requests', '내 요청 내역')}</span>
                        <span class="badge badge-others" style="margin-left:2px;">${myReqList.length}</span>
                    </button>
                    ${canSeeAll ? `
                        <button type="button" class="hr-subtab-btn apr-view-tab-btn ${uiState.viewTab === 'all' ? 'is-active' : ''}" data-apr-tab="all">
                            <span>📋 ${tAp('All Requests', '전체 결재 현황')}</span>
                            <span class="badge badge-others" style="margin-left:2px;">${visibleAllList.length}</span>
                        </button>
                    ` : ''}
                </div>

                <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap; font-size:12px;">
                    <span style="display:inline-flex; align-items:center; gap:6px; padding:4px 10px; border-radius:8px; background:var(--bg-card); border:1px solid var(--border-color); color:var(--text-secondary); font-weight:700;">
                        <span>${tAp('My Grade:', '내 결재 등급:')}</span>
                        ${buildApprovalGradeBadgeHtml(myGrade, true)}
                    </span>
                    <span style="padding:5px 10px; border-radius:8px; background:var(--bg-card); border:1px solid var(--border-color); color:var(--text-secondary); font-weight:700;">
                        🏖️ ${tAp('Leave:', '휴가:')}
                        <strong style="color:#b45309;">${esc(leaveDefaults.middle?.name || '-')}</strong> → <strong style="color:#6d28d9;">${esc(leaveDefaults.final?.name || '-')}</strong>
                        <span style="opacity:0.4; margin:0 5px;">|</span>
                        📦 ${tAp('Purchase:', '구매:')}
                        <strong style="color:#b45309;">${esc(matDefaults.middle?.name || '-')}</strong> → <strong style="color:#1d4ed8;">${esc(matDefaults.final?.name || '-')}</strong>
                    </span>
                    ${canManageApprovalConfig(activeEmp) ? `
                        <button type="button" class="btn btn-secondary" id="btnAprOpenConfig" style="height:34px; padding:0 11px; font-size:12px; font-weight:800;">
                            ⚙️ ${tAp('Grades & Line', '결재등급 · 결재선 설정')}
                        </button>
                    ` : ''}
                </div>
            </div>

            <!-- Filter Bar + Table -->
            <section class="panel-card">
                <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap; margin-bottom:12px;">
                    <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                        <select id="aprDocTypeFilter" style="height:36px; padding:0 10px; border-radius:9px; border:1px solid var(--border-color); background:var(--bg-card); color:var(--text-primary); font-weight:600;">
                            <option value="ALL" ${uiState.docTypeFilter === 'ALL' ? 'selected' : ''}>${tAp('All Document Types', '전체 문서 종류')}</option>
                            <option value="leave" ${uiState.docTypeFilter === 'leave' ? 'selected' : ''}>🏖️ ${tAp('Leave Request', '휴가 신청서')}</option>
                            <option value="material" ${uiState.docTypeFilter === 'material' ? 'selected' : ''}>📦 ${tAp('Material Purchase / Order', '자재 구매 / 발주')}</option>
                            <option value="general" ${uiState.docTypeFilter === 'general' ? 'selected' : ''}>📝 ${tAp('General / Expense', '기타 품의')}</option>
                        </select>
                        <select id="aprStatusFilter" style="height:36px; padding:0 10px; border-radius:9px; border:1px solid var(--border-color); background:var(--bg-card); color:var(--text-primary); font-weight:600;">
                            <option value="ALL" ${uiState.statusFilter === 'ALL' ? 'selected' : ''}>${tAp('All Statuses', '전체 상태')}</option>
                            <option value="PENDING_MIDDLE" ${uiState.statusFilter === 'PENDING_MIDDLE' ? 'selected' : ''}>${tAp('Pending Middle Approval', '중간 결재 대기')}</option>
                            <option value="PENDING_FINAL" ${uiState.statusFilter === 'PENDING_FINAL' ? 'selected' : ''}>${tAp('Pending Final Approval', '최종 결재 대기')}</option>
                            <option value="APPROVED" ${uiState.statusFilter === 'APPROVED' ? 'selected' : ''}>${tAp('Approved', '최종 승인 완료')}</option>
                            <option value="REJECTED" ${uiState.statusFilter === 'REJECTED' ? 'selected' : ''}>${tAp('Rejected', '반려')}</option>
                            <option value="CANCELLED" ${uiState.statusFilter === 'CANCELLED' ? 'selected' : ''}>${tAp('Cancelled', '요청 취소')}</option>
                        </select>
                        <input type="text" id="aprSearchInput" value="${esc(uiState.search)}" placeholder="${tAp('Search doc#, title, requester, supplier...', '문서번호, 제목, 요청자, 거래처 검색...')}" style="height:36px; min-width:210px; padding:0 12px; border-radius:9px; border:1px solid var(--border-color); background:var(--bg-card); color:var(--text-primary);">
                    </div>
                    <button type="button" class="btn btn-primary btn-apr-new-doc" data-doctype="leave" style="height:36px; font-weight:800;">
                        <i data-lucide="plus"></i> ${tAp('New Request', '새 결재 요청')}
                    </button>
                </div>

                <div class="table-container">
                    <table class="data-table">
                        <thead>
                            <tr>
                                <th style="width:130px;">${tAp('Doc No / Date', '문서번호 / 일시')}</th>
                                <th style="width:175px;">${tAp('Type', '문서 종류')}</th>
                                <th>${tAp('Title & Summary', '요청 제목 및 요약')}</th>
                                <th style="width:140px;">${tAp('Requester', '요청자')}</th>
                                <th style="width:210px;">${tAp('Approval Progress', '결재선 진행')}</th>
                                <th class="text-center" style="width:125px;">${tAp('Status', '상태')}</th>
                                <th class="text-right" style="width:175px;">${tAp('Action', '처리')}</th>
                            </tr>
                        </thead>
                        <tbody>${rowsHtml}</tbody>
                    </table>
                </div>
            </section>
        `;
    }

    function bindApprovalsTabEvents(container) {
        if (!container) return;

        container.querySelectorAll('.btn-apr-new-doc').forEach(btn => {
            btn.addEventListener('click', () => openNewRequestModal(btn.dataset.doctype || 'leave'));
        });

        container.querySelector('#btnAprOpenConfig')?.addEventListener('click', openApprovalConfigModal);

        container.querySelector('#btnAprJumpInbox')?.addEventListener('click', () => {
            uiState.viewTab = 'inbox';
            if (window.HRModule && typeof window.HRModule.render === 'function') window.HRModule.render();
        });

        container.querySelectorAll('.apr-view-tab-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                uiState.viewTab = btn.dataset.aprTab || 'inbox';
                if (window.HRModule && typeof window.HRModule.render === 'function') window.HRModule.render();
            });
        });

        container.querySelector('#aprDocTypeFilter')?.addEventListener('change', (e) => {
            uiState.docTypeFilter = e.target.value;
            if (window.HRModule && typeof window.HRModule.render === 'function') window.HRModule.render();
        });

        container.querySelector('#aprStatusFilter')?.addEventListener('change', (e) => {
            uiState.statusFilter = e.target.value;
            if (window.HRModule && typeof window.HRModule.render === 'function') window.HRModule.render();
        });

        container.querySelector('#aprSearchInput')?.addEventListener('input', (e) => {
            uiState.search = e.target.value;
            if (window.HRModule && typeof window.HRModule.render === 'function') window.HRModule.render();
            const inp = document.getElementById('aprSearchInput');
            if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
        });

        container.querySelectorAll('.btn-apr-open-detail').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                openApprovalDetailModal(btn.dataset.aprId);
            });
        });

        container.querySelectorAll('.apr-row-clickable').forEach(tr => {
            tr.addEventListener('click', (e) => {
                if (e.target.closest('button')) return;
                openApprovalDetailModal(tr.dataset.aprId);
            });
        });

        container.querySelectorAll('.btn-apr-quick-approve').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const id = btn.dataset.aprId;
                const rec = loadApprovalRecords().find(r => r.id === id);
                if (!rec) return;
                const stageLabel = rec.status === 'PENDING_MIDDLE'
                    ? tAp('Middle Approval (will forward to Final Approver)', '중간 결재 승인 (최종 결재자에게 전달)')
                    : tAp('Final Approval', '최종 결재 승인');
                const note = prompt(tAp(
                    `Confirm ${stageLabel} for ${rec.request_no} ("${rec.title}")?\nOptional remark:`,
                    `${rec.request_no} ("${rec.title}") — ${stageLabel} 처리하시겠습니까?\n결재 의견 (선택 입력):`
                ), '');
                if (note === null) return;
                if (submitApprovalDecision(id, 'approve', note)) {
                    if (window.HRModule && typeof window.HRModule.render === 'function') window.HRModule.render();
                }
            });
        });

        container.querySelectorAll('.btn-apr-quick-reject').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const id = btn.dataset.aprId;
                const rec = loadApprovalRecords().find(r => r.id === id);
                if (!rec) return;
                const reason = prompt(tAp(
                    `Reject ${rec.request_no} ("${rec.title}")?\nPlease enter the rejection reason (Required):`,
                    `${rec.request_no} ("${rec.title}")을(를) 반려하시겠습니까?\n반려 사유를 입력해주세요 (필수):`
                ), '');
                if (reason === null) return;
                if (submitApprovalDecision(id, 'reject', reason)) {
                    if (window.HRModule && typeof window.HRModule.render === 'function') window.HRModule.render();
                }
            });
        });

        container.querySelectorAll('.btn-apr-quick-cancel').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                if (cancelOwnRequest(btn.dataset.aprId)) {
                    if (window.HRModule && typeof window.HRModule.render === 'function') window.HRModule.render();
                }
            });
        });
    }

    window.addEventListener('storage', (e) => {
        if (e.key === APPROVALS_STORAGE_KEY || e.key === CONFIG_STORAGE_KEY) {
            if (window.HRModule && typeof window.HRModule.render === 'function' && window.HRModule.getSubTab() === 'approvals') {
                window.HRModule.render();
            }
        }
    });

    window.HRApprovalsModule = {
        STORAGE_KEY: APPROVALS_STORAGE_KEY,
        CONFIG_STORAGE_KEY,
        APPROVAL_GRADES,
        STANDARD_LEAVE_HOURS_PER_DAY,
        buildHtml: buildApprovalsTabHtml,
        bindEvents: bindApprovalsTabEvents,
        syncFromCloud: syncApprovalsFromCloud,
        loadApprovalRecords,
        countPendingForUser: countPendingApprovalsForUser,
        getEmployeeApprovalGrade,
        setEmployeeApprovalGrade,
        getApprovalGradeMeta,
        buildApprovalGradeBadgeHtml,
        openNewRequestModal,
        openApprovalDetailModal,
        openApprovalConfigModal
    };
})();
