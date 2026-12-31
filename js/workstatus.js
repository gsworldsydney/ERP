// ============================================================
// GSWORLD TOTAL ERP SYSTEM - Work Status 6-Stage Factory Module
// Bilingual (EN default / KO toggle via window.L) & Clean Empty State Ready
// ============================================================

(function () {
    'use strict';

    function t(en, ko) {
        return typeof window.L === 'function' ? window.L(en, ko) : en;
    }

    const STAGES = [
        { key: 'Fabric', label: '1. Fabric', enSub: 'Fabric Cut & Prep', koSub: '원단 재단/준비', icon: 'scissors', color: '#3b82f6', bg: '#eff6ff' },
        { key: 'Cutting', label: '2. Cutting', enSub: 'Aluminium Extrusion Cut', koSub: '알루미늄 절단', icon: 'ruler', color: '#8b5cf6', bg: '#f5f3ff' },
        { key: 'Coating', label: '3. Coating', enSub: 'Powder Coating', koSub: '파우더 코팅/도장', icon: 'paint-bucket', color: '#d97706', bg: '#fffbeb' },
        { key: 'Assemble', label: '4. Assemble', enSub: 'Motor & Frame Assembly', koSub: '모터/프레임 조립', icon: 'wrench', color: '#0284c7', bg: '#f0f9ff' },
        { key: 'Packing', label: '5. Packing', enSub: 'QA Check & Packing', koSub: '검수 및 포장', icon: 'package-check', color: '#059669', bg: '#ecfdf5' },
        { key: 'Dispatch', label: '6. Dispatch', enSub: 'Ready / Dispatched', koSub: '출고/픽업 완료', icon: 'truck', color: '#10b981', bg: '#d1fae5' }
    ];

    const STAGE_KEYS = STAGES.map(s => s.key);

    const DEFAULT_WORKERS = [
        'Minsoo Kim',
        'Jack Wilson',
        'David Lee',
        'Steve Borg (Coating)',
        'Kevin Park',
        'Unassigned'
    ];

    function getIssuePresets() {
        return [
            t('Fabric defect / re-cut required (Fabric Defect)', '원단 미세 오염/불량 재재단 (Fabric Defect)'),
            t('Powder coating external supplier delay (Coating Delay)', '파우더코팅 외주 입고 지연 (Coating Delay)'),
            t('Aluminium extrusion dimension verification required (Dimension Check)', '알루미늄 프로파일 치수 재확인 (Dimension Check)'),
            t('Awaiting Somfy/Alpha motor restock (Motor Hold)', 'Somfy/Alpha 모터 일시 재고 대기 (Motor Hold)'),
            t('On hold for customer specification change (Customer Change Hold)', '고객 요청에 의한 규격 변경 대기 (Customer Change Hold)')
        ];
    }

    let activeSubTab = 'board';
    let searchQuery = '';
    let productFilter = 'ALL';
    let issueOnlyFilter = false;
    let sortByProduct = false;
    let stageSubView = 'active'; // 'active' | 'completed' | 'pending' (never active & completed simultaneously)
    let fabricStepFilter = 'all'; // 'all' | 'not_yet' | 'ordered' (filter inside active 1. Fabric queue)
    let assemblePendingFilter = 'all'; // 'all' | 'fabric_incomplete' | 'coating_incomplete'
    let activeJobSheetId = null;
    let activeIssueJobId = null;
    let lastStageChangeSnapshot = null;

    // ------------------------------------------------------------
    // Data Access & Sync Helpers (Compatible with window.ERPState & LocalStorage)
    // ------------------------------------------------------------
    function cleanWorkerName(name) {
        if (!name) return 'Minsoo Kim';
        if (!window.ERPI18n || window.ERPI18n.getLang() !== 'ko') {
            return String(name).replace(/\s*\([가-힣\s]+\)/g, '').trim() || 'Minsoo Kim';
        }
        return name;
    }

    function resolveJobActiveStages(j) {
        if (!j) return ['Fabric', 'Cutting'];
        if (Array.isArray(j.active_stages) && j.active_stages.length > 0) {
            return j.active_stages.filter(s => STAGE_KEYS.includes(s));
        }
        const hist = Array.isArray(j.stage_history) ? j.stage_history : [];
        const lastEntry = hist.length > 0 ? hist[hist.length - 1] : null;
        if (lastEntry && Array.isArray(lastEntry.active_stages) && lastEntry.active_stages.length > 0) {
            return lastEntry.active_stages.filter(s => STAGE_KEYS.includes(s));
        }
        if (j.current_stage === 'Fabric & Cutting' || j.stage === 'Fabric & Cutting') {
            return ['Fabric', 'Cutting'];
        }
        const rawStage = STAGE_KEYS.includes(j.current_stage)
            ? j.current_stage
            : (STAGE_KEYS.includes(j.stage) ? j.stage : 'Fabric');
        if (rawStage === 'Fabric' && hist.length <= 1) {
            return ['Fabric', 'Cutting'];
        }
        return [rawStage];
    }

    function resolveFabricStepStatus(job) {
        if (!job) return 'not_yet';
        const activeStages = resolveJobActiveStages(job);
        if (job.fabric_completed === true || (job.product_code !== 'Louvre' && !activeStages.includes('Fabric'))) {
            return 'completed';
        }
        const raw = String(job.fabric_status || '').trim().toLowerCase();
        if (raw === 'ordered' || job.fabric_ordered === true) {
            return 'ordered';
        }
        return 'not_yet';
    }

    function isJobDispatched(j) {
        if (!j) return false;
        if (j.is_dispatched || j.current_stage === 'Dispatch' || j.stage === 'Dispatch' || j.current_stage === 'Dispatched' || j.current_stage === 'Completed') {
            return true;
        }
        const activeStages = resolveJobActiveStages(j);
        return activeStages.length === 1 && activeStages[0] === 'Dispatch';
    }

    function normalizeJob(j) {
        if (!j) return null;
        const activeStages = resolveJobActiveStages(j);
        const stage = activeStages[0] || (STAGE_KEYS.includes(j.current_stage)
            ? j.current_stage
            : (STAGE_KEYS.includes(j.stage) ? j.stage : 'Fabric'));
        const hasIssue = Boolean(j.has_issue || j.issue || (j.issue_description && j.issue_description.trim() !== ''));
        const issueDesc = j.issue_description || j.issue_note || j.issue || '';
        const normFabricStatus = (j.fabric_completed === true || (j.product_code !== 'Louvre' && !activeStages.includes('Fabric')))
            ? 'completed'
            : ((String(j.fabric_status || '').trim().toLowerCase() === 'ordered' || j.fabric_ordered === true) ? 'ordered' : 'not_yet');
        return {
            ...j,
            id: j.id || j.job_no || ('job-' + Date.now()),
            job_no: j.job_no || j.jobNo || j.id || '26GSA0001',
            order_id: j.order_id || j.orderId || '',
            order_no: j.order_no || j.orderNo || '-',
            customer_card_id: j.customer_card_id || j.card_id || '',
            customer_name: j.customer_name || j.customerName || 'Customer',
            product_code: j.product_code || j.product || 'FAA',
            width_mm: Number(j.width_mm || j.width || 3000),
            drop_mm: Number(j.drop_mm || j.drop || j.projection_mm || 2500),
            frame_color: j.frame_color || j.color || 'Monument',
            fabric_spec: j.fabric_spec || j.fabric || 'Ferrari 502',
            motor_type: j.motor_type || j.motor || 'Somfy RTS',
            control_side: j.control_side || j.control || 'Right',
            qty: Number(j.qty || j.quantity || 1),
            current_stage: stage,
            stage: stage,
            active_stages: activeStages,
            fabric_status: normFabricStatus,
            fabric_ordered: normFabricStatus === 'ordered' || normFabricStatus === 'completed',
            fabric_ordered_at: j.fabric_ordered_at || null,
            assigned_worker: cleanWorkerName(j.assigned_worker || j.worker || 'Minsoo Kim'),
            has_issue: hasIssue,
            issue_description: issueDesc,
            bom_deducted: j.bom_deducted !== undefined ? j.bom_deducted : true,
            due_date: j.due_date || new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
            stage_history: Array.isArray(j.stage_history) ? j.stage_history : []
        };
    }

    function isJobLinkedToExistingOrder(j, ordersList) {
        if (!j) return false;
        const cleanOrdBase = String(j.order_no || '').replace(/-#\d+$/i, '').trim();
        const salesNo = String(j.sales_no || '').trim();
        // If a legacy sample job had neither order_id nor a valid order_no, keep unless orders exist
        if (!j.order_id && (!cleanOrdBase || cleanOrdBase === '-') && !salesNo) return true;
        return (ordersList || []).some(o => {
            if (!o) return false;
            if (j.order_id !== undefined && j.order_id !== '' && o.id !== undefined && String(o.id) === String(j.order_id)) return true;
            if (cleanOrdBase && cleanOrdBase !== '-' && (String(o.order_no || '').trim() === cleanOrdBase || String(o.sales_no || '').trim() === cleanOrdBase)) return true;
            if (salesNo && (String(o.sales_no || '').trim() === salesNo || String(o.order_no || '').trim() === salesNo)) return true;
            if (j.job_no && o.job_no && String(o.job_no).split(',').map(s => s.trim()).includes(j.job_no)) return true;
            if (j.job_no && Array.isArray(o.items) && o.items.some(it => it && it.job_no === j.job_no)) return true;
            return false;
        });
    }

    function getJobs() {
        let rawList = null;
        if (window.ERPState) {
            if (typeof window.ERPState.getJobs === 'function') {
                rawList = window.ERPState.getJobs() || [];
            } else if (Array.isArray(window.ERPState.jobs)) {
                rawList = window.ERPState.jobs;
            } else if (window.ERPState.state && Array.isArray(window.ERPState.state.jobs)) {
                rawList = window.ERPState.state.jobs;
            }
        }
        if (!Array.isArray(rawList)) {
            const keys = ['gsworld_erp_jobs_v1', 'gsworld_erp_jobs', 'gsworld_erp_jobs_v2', 'erp_jobs'];
            for (const k of keys) {
                const raw = localStorage.getItem(k);
                if (raw !== null) {
                    try {
                        const parsed = JSON.parse(raw);
                        if (Array.isArray(parsed)) {
                            rawList = parsed;
                            break;
                        }
                    } catch (e) { /* ignore */ }
                }
            }
        }
        if (!Array.isArray(rawList)) return [];

        // Auto-prune jobs whose parent Sales Resister order was deleted (only when orders are actually loaded)
        const existingOrders = (window.ERPState && typeof window.ERPState.getOrders === 'function')
            ? (window.ERPState.getOrders() || [])
            : (() => {
                try { return JSON.parse(localStorage.getItem('gsworld_erp_orders_v1') || '[]'); } catch (_) { return []; }
            })();
        if (Array.isArray(existingOrders) && existingOrders.length > 0) {
            const filtered = rawList.filter(j => isJobLinkedToExistingOrder(j, existingOrders));
            if (filtered.length !== rawList.length) {
                rawList = filtered;
                const normalizedPruned = filtered.map(normalizeJob);
                try { localStorage.setItem('gsworld_erp_jobs_v1', JSON.stringify(normalizedPruned)); } catch (_) {}
                try { localStorage.setItem('gsworld_erp_jobs', JSON.stringify(normalizedPruned)); } catch (_) {}
                if (window.ERPState && Array.isArray(window.ERPState.jobs)) {
                    window.ERPState.jobs = normalizedPruned;
                }
            }
        }

        return rawList.map(normalizeJob);
    }

    function getWorkStatusSupabaseClient() {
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

    async function syncJobsToSupabaseCloud(jobsList) {
        const client = getWorkStatusSupabaseClient();
        if (!client || !Array.isArray(jobsList)) return;
        try {
            await client.from('erp_settings').upsert({
                setting_key: 'jobs_full_snapshot_v1',
                setting_value: { jobs: jobsList },
                updated_at: new Date().toISOString()
            }, { onConflict: 'setting_key' });
        } catch (err) {
            console.warn('[WorkStatus] Cloud jobs snapshot sync warning:', err);
        }
    }

    async function loadJobsFromSupabaseCloud() {
        const client = getWorkStatusSupabaseClient();
        if (!client) return;
        try {
            const [ordersSnapRes, jobsSnapRes, workOrdersRes] = await Promise.all([
                client.from('erp_settings').select('setting_value').eq('setting_key', 'orders_full_snapshot_v1').maybeSingle(),
                client.from('erp_settings').select('setting_value').eq('setting_key', 'jobs_full_snapshot_v1').maybeSingle(),
                client.from('work_orders').select('*').order('created_at', { ascending: false })
            ]);

            // 1. Hydrate orders first so linked order specs / invoice flags / pruning checks stay accurate
            const cloudOrders = (ordersSnapRes && !ordersSnapRes.error && ordersSnapRes.data?.setting_value?.orders)
                ? ordersSnapRes.data.setting_value.orders
                : [];
            if (Array.isArray(cloudOrders) && cloudOrders.length > 0 && window.ERPState) {
                const localOrders = typeof window.ERPState.getOrders === 'function' ? (window.ERPState.getOrders() || []) : [];
                const ordMap = new Map();
                localOrders.forEach(o => {
                    const k = String(o?.order_no || o?.sales_no || '').trim().toUpperCase();
                    if (k) ordMap.set(k, o);
                });
                let ordChanged = false;
                cloudOrders.forEach(co => {
                    const k = String(co?.order_no || co?.sales_no || '').trim().toUpperCase();
                    if (!k) return;
                    if (!ordMap.has(k)) {
                        ordMap.set(k, co);
                        ordChanged = true;
                    }
                });
                if (ordChanged) {
                    const mergedOrds = Array.from(ordMap.values());
                    window.ERPState.orders = mergedOrds;
                    try { localStorage.setItem('gsworld_erp_orders_v1', JSON.stringify(mergedOrds)); } catch (_) {}
                }
            }

            // 2. Merge jobs from local + jobs_full_snapshot_v1 + work_orders table
            const localJobs = getJobs();
            const jobMap = new Map();
            localJobs.forEach(j => {
                const k = String(j?.job_no || '').trim().toUpperCase();
                if (k) jobMap.set(k, j);
            });

            const snapJobs = (jobsSnapRes && !jobsSnapRes.error && jobsSnapRes.data?.setting_value?.jobs)
                ? jobsSnapRes.data.setting_value.jobs
                : [];
            let changed = false;
            (Array.isArray(snapJobs) ? snapJobs : []).forEach(sj => {
                const k = String(sj?.job_no || '').trim().toUpperCase();
                if (!k) return;
                const existing = jobMap.get(k);
                if (!existing) {
                    jobMap.set(k, normalizeJob(sj));
                    changed = true;
                } else {
                    const cloudTs = Date.parse(sj.updated_at || sj.created_at || '') || 0;
                    const localTs = Date.parse(existing.updated_at || existing.created_at || '') || 0;
                    const cloudHist = Array.isArray(sj.stage_history) ? sj.stage_history.length : 0;
                    const localHist = Array.isArray(existing.stage_history) ? existing.stage_history.length : 0;
                    if (cloudTs > localTs + 1000 || cloudHist > localHist) {
                        jobMap.set(k, normalizeJob(sj));
                        changed = true;
                    }
                }
            });

            const tableJobs = (workOrdersRes && !workOrdersRes.error && Array.isArray(workOrdersRes.data))
                ? workOrdersRes.data
                : [];
            tableJobs.forEach(tj => {
                const k = String(tj?.job_no || '').trim().toUpperCase();
                if (!k || jobMap.has(k)) return;
                jobMap.set(k, normalizeJob(tj));
                changed = true;
            });

            if (changed) {
                const mergedJobs = Array.from(jobMap.values());
                if (window.ERPState) {
                    window.ERPState.jobs = mergedJobs;
                }
                try { localStorage.setItem('gsworld_erp_jobs_v1', JSON.stringify(mergedJobs)); } catch (_) {}
                try { localStorage.setItem('gsworld_erp_jobs', JSON.stringify(mergedJobs)); } catch (_) {}
                render();
                if (window.ERPApp && typeof window.ERPApp.updateNavBadges === 'function') {
                    window.ERPApp.updateNavBadges();
                }
            }
        } catch (err) {
            console.warn('[WorkStatus] Cloud jobs load fallback:', err);
        }
    }

    function saveJobs(jobsList) {
        const normalized = jobsList.map(normalizeJob);
        const serialized = JSON.stringify(normalized);
        try { localStorage.setItem('gsworld_erp_jobs_v1', serialized); } catch (_) {
            ['gsworld_erp_inventory', 'gsworld_erp_profiles_db_v1', 'smart_factory_master_catalog_v1', 'gsworld_erp_jobs_v2', 'gsworld_jobs'].forEach(k => {
                try { localStorage.removeItem(k); } catch (__) {}
            });
            try { localStorage.setItem('gsworld_erp_jobs_v1', serialized); } catch (__) {}
        }
        try { localStorage.setItem('gsworld_erp_jobs', serialized); } catch (_) {}

        if (window.ERPState) {
            if (Array.isArray(window.ERPState.jobs)) window.ERPState.jobs = normalized;
            if (typeof window.ERPState.saveAll === 'function') {
                window.ERPState.saveAll({ source: 'workstatus' });
            } else if (typeof window.ERPState.save === 'function') {
                window.ERPState.save();
            }
        }
        syncJobsToSupabaseCloud(normalized);
    }

    function syncLinkedOrderStage(job) {
        if (!job) return;
        const activeStages = resolveJobActiveStages(job);
        let stageDisplay = activeStages.length > 1
            ? activeStages.join(' & ')
            : (activeStages[0] || job.current_stage);
        if (activeStages.length === 1 && activeStages[0] === 'Fabric' && job.coating_completed) {
            stageDisplay = 'Fabric (Coating Done)';
        }

        if (window.ERPState) {
            const ordersArr = window.ERPState.orders || (window.ERPState.state && window.ERPState.state.orders) || (typeof window.ERPState.getOrders === 'function' ? window.ERPState.getOrders() : null);
            if (Array.isArray(ordersArr)) {
                ordersArr.forEach(o => {
                    if ((job.order_id && o.id === job.order_id) || (job.order_no && (o.order_no === job.order_no || o.orderNo === job.order_no))) {
                        o.production_stage = job.current_stage;
                        o.stage = stageDisplay;
                        o.current_stage = job.current_stage;
                        if (Array.isArray(o.items)) {
                            o.items.forEach(it => {
                                if (it.job_no === job.job_no) {
                                    it.production_stage = stageDisplay;
                                    it.active_stages = [...activeStages];
                                    it.fabric_status = resolveFabricStepStatus(job);
                                    it.fabric_ordered = Boolean(job.fabric_ordered);
                                    it.fabric_completed = Boolean(job.fabric_completed);
                                    it.cutting_completed = Boolean(job.cutting_completed);
                                    it.coating_completed = Boolean(job.coating_completed);
                                    it.assemble_completed = Boolean(job.assemble_completed);
                                }
                            });
                        }
                        if (job.current_stage === 'Dispatch') {
                            o.status = 'Dispatched';
                        } else {
                            o.status = 'In Production (' + stageDisplay + ')';
                        }
                    }
                });
                if (typeof window.ERPState.saveAll === 'function') {
                    window.ERPState.saveAll({ source: 'workstatus' });
                }
            }
        }

        const orderKeys = ['gsworld_erp_orders_v1', 'gsworld_erp_orders', 'erp_orders'];
        orderKeys.forEach(k => {
            const raw = localStorage.getItem(k);
            if (!raw) return;
            try {
                const list = JSON.parse(raw);
                if (!Array.isArray(list)) return;
                let changed = false;
                list.forEach(o => {
                    if ((job.order_id && o.id === job.order_id) || (job.order_no && (o.order_no === job.order_no || o.orderNo === job.order_no))) {
                        o.production_stage = job.current_stage;
                        o.stage = stageDisplay;
                        o.current_stage = job.current_stage;
                        if (Array.isArray(o.items)) {
                            o.items.forEach(it => {
                                if (it.job_no === job.job_no) {
                                    it.production_stage = stageDisplay;
                                    it.active_stages = [...activeStages];
                                    it.fabric_status = resolveFabricStepStatus(job);
                                    it.fabric_ordered = Boolean(job.fabric_ordered);
                                    it.fabric_completed = Boolean(job.fabric_completed);
                                    it.cutting_completed = Boolean(job.cutting_completed);
                                    it.coating_completed = Boolean(job.coating_completed);
                                    it.assemble_completed = Boolean(job.assemble_completed);
                                }
                            });
                        }
                        o.has_issue = job.has_issue;
                        o.issue_description = job.issue_description;
                        changed = true;
                    }
                });
                if (changed) {
                    localStorage.setItem(k, JSON.stringify(list));
                }
            } catch (e) {}
        });
    }

    function getWorkerOptions() {
        const workers = new Set(DEFAULT_WORKERS);
        try {
            const rawContacts = localStorage.getItem('gsworld_erp_contacts_v2');
            if (rawContacts) {
                const contacts = JSON.parse(rawContacts);
                if (Array.isArray(contacts)) {
                    contacts.filter(c => c.category === 'Employee').forEach(emp => {
                        if (emp.name) workers.add(cleanWorkerName(emp.name));
                    });
                }
            }
        } catch (e) {}
        return Array.from(workers);
    }

    function notifyDataChanged(detail = {}) {
        window.dispatchEvent(new CustomEvent('erp-data-changed', {
            detail: { source: 'workstatus', ...detail }
        }));
    }

    // ------------------------------------------------------------
    // Core Actions: Move Stage, Assign Worker, Flag/Resolve Issue
    // ------------------------------------------------------------
    function moveStage(jobId, targetStage = null, fromStage = null) {
        const jobs = getJobs();
        const idx = jobs.findIndex(j => j.id === jobId || j.job_no === jobId);
        if (idx === -1) return;

        const job = jobs[idx];
        const activeStages = resolveJobActiveStages(job);
        const nowStr = new Date().toLocaleString('en-AU');
        const prevStageLabel = activeStages.length > 1
            ? activeStages.join(' & ')
            : (activeStages[0] || job.current_stage);
        const snapshotBase = {
            jobId: job.id,
            jobNo: job.job_no,
            prevCurrentStage: job.current_stage,
            prevActiveStages: [...activeStages],
            prevFabricStatus: resolveFabricStepStatus(job),
            prevFabricOrdered: Boolean(job.fabric_ordered),
            prevFabricOrderedAt: job.fabric_ordered_at || null,
            prevFabricCompleted: job.fabric_completed,
            prevFabricCompletedAt: job.fabric_completed_at || null,
            prevCuttingCompleted: job.cutting_completed,
            prevCuttingCompletedAt: job.cutting_completed_at || null,
            prevCoatingCompleted: job.coating_completed,
            prevCoatingCompletedAt: job.coating_completed_at || null,
            prevIsDispatched: Boolean(job.is_dispatched),
            prevHistory: JSON.parse(JSON.stringify(job.stage_history || [])),
            prevStageLabel
        };

        // Guard manual jump to Assemble if 1. Fabric is not completed yet
        if ((targetStage === 'Assemble' || targetStage === 'Packing' || targetStage === 'Dispatch') && activeStages.includes('Fabric')) {
            alert(t(
                '1. Fabric must also be completed before this job can enter 4. Assemble.',
                '1. Fabric(원단) 공정도 함께 완료되어야 4. Assemble 공정으로 이동할 수 있습니다.'
            ));
            return;
        }

        if (targetStage === 'Fabric & Cutting') {
            job.active_stages = ['Fabric', 'Cutting'];
            job.current_stage = 'Fabric';
            job.stage = 'Fabric';
            job.is_dispatched = false;
            job.fabric_status = 'not_yet';
            job.fabric_ordered = false;
            job.fabric_ordered_at = null;
            job.fabric_completed = false;
            job.fabric_completed_at = null;
            job.cutting_completed = false;
            job.cutting_completed_at = null;
            job.coating_completed = false;
            job.coating_completed_at = null;
            job.stage_history = job.stage_history || [];
            job.stage_history.push({
                stage: 'Fabric & Cutting',
                active_stages: ['Fabric', 'Cutting'],
                worker: job.assigned_worker || 'Factory Staff',
                time: nowStr,
                timestamp: nowStr,
                note: 'Restored / Assigned simultaneously to 1. Fabric & 2. Cutting'
            });
            lastStageChangeSnapshot = { ...snapshotBase, newStageLabel: '1. Fabric & 2. Cutting' };
            saveJobs(jobs);
            syncLinkedOrderStage(job);
            render();
            notifyDataChanged({ action: 'stage-move', jobId: job.id, stage: 'Fabric & Cutting' });
            return;
        }

        // Manual restore to Coating (preserving Fabric state if Fabric is still active)
        if (targetStage === 'Coating') {
            const nextSt = activeStages.includes('Fabric') ? ['Fabric', 'Coating'] : ['Coating'];
            job.active_stages = nextSt;
            job.current_stage = 'Coating';
            job.stage = 'Coating';
            job.is_dispatched = false;
            job.cutting_completed = true;
            job.coating_completed = false;
            job.coating_completed_at = null;
            job.stage_history = job.stage_history || [];
            job.stage_history.push({
                stage: nextSt.join(' & '),
                active_stages: [...nextSt],
                worker: job.assigned_worker || 'Factory Staff',
                time: nowStr,
                timestamp: nowStr,
                note: 'Moved / Restored to 3. Coating'
            });
            lastStageChangeSnapshot = { ...snapshotBase, newStageLabel: nextSt.join(' & ') };
            saveJobs(jobs);
            syncLinkedOrderStage(job);
            render();
            notifyDataChanged({ action: 'stage-move', jobId: job.id, stage: 'Coating' });
            return;
        }

        // Manual restore to Cutting (preserving Fabric state if Fabric is still active)
        if (targetStage === 'Cutting') {
            const nextSt = activeStages.includes('Fabric') ? ['Fabric', 'Cutting'] : ['Cutting'];
            job.active_stages = nextSt;
            job.current_stage = 'Cutting';
            job.stage = 'Cutting';
            job.is_dispatched = false;
            job.cutting_completed = false;
            job.cutting_completed_at = null;
            job.coating_completed = false;
            job.coating_completed_at = null;
            job.stage_history = job.stage_history || [];
            job.stage_history.push({
                stage: nextSt.join(' & '),
                active_stages: [...nextSt],
                worker: job.assigned_worker || 'Factory Staff',
                time: nowStr,
                timestamp: nowStr,
                note: 'Moved / Restored to 2. Cutting'
            });
            lastStageChangeSnapshot = { ...snapshotBase, newStageLabel: nextSt.join(' & ') };
            saveJobs(jobs);
            syncLinkedOrderStage(job);
            render();
            notifyDataChanged({ action: 'stage-move', jobId: job.id, stage: 'Cutting' });
            return;
        }

        // 1) Completing 2. Cutting -> ALWAYS advances Frame track to 3. Coating (keeping Fabric in parallel if still active)
        if (!targetStage && (fromStage === 'Cutting' || (!fromStage && activeStages.length === 1 && activeStages[0] === 'Cutting'))) {
            const keepFabric = activeStages.includes('Fabric');
            const nextStages = keepFabric ? ['Fabric', 'Coating'] : ['Coating'];
            job.cutting_completed = true;
            job.cutting_completed_at = nowStr;
            job.coating_completed = false;
            job.coating_completed_at = null;
            job.active_stages = nextStages;
            job.current_stage = 'Coating';
            job.stage = 'Coating';
            job.stage_history = job.stage_history || [];
            job.stage_history.push({
                stage: keepFabric ? 'Cutting → Coating (Fabric Active)' : 'Coating',
                active_stages: [...nextStages],
                worker: job.assigned_worker || 'Factory Staff',
                time: nowStr,
                timestamp: nowStr,
                note: keepFabric
                    ? '2. Cutting completed → Moved to 3. Coating (1. Fabric in progress)'
                    : '2. Cutting completed → Moved to 3. Coating'
            });
            lastStageChangeSnapshot = {
                ...snapshotBase,
                newStageLabel: keepFabric ? '1. Fabric & 3. Coating' : '3. Coating'
            };
            saveJobs(jobs);
            syncLinkedOrderStage(job);
            render();
            notifyDataChanged({ action: 'stage-move', jobId: job.id, stage: 'Coating' });
            return;
        }

        // 2) Completing 3. Coating -> Moves to 4. Assemble ONLY if 1. Fabric is ALSO completed!
        if (!targetStage && (fromStage === 'Coating' || (!fromStage && activeStages.length === 1 && activeStages[0] === 'Coating'))) {
            const fabricStillActive = activeStages.includes('Fabric');
            job.coating_completed = true;
            job.coating_completed_at = nowStr;

            if (fabricStillActive) {
                job.active_stages = ['Fabric'];
                job.current_stage = 'Fabric';
                job.stage = 'Fabric';
                job.stage_history = job.stage_history || [];
                job.stage_history.push({
                    stage: 'Coating Completed (Awaiting Fabric)',
                    active_stages: ['Fabric'],
                    worker: job.assigned_worker || 'Factory Staff',
                    time: nowStr,
                    timestamp: nowStr,
                    note: '3. Coating completed — awaiting 1. Fabric completion before entering 4. Assemble'
                });
                lastStageChangeSnapshot = {
                    ...snapshotBase,
                    newStageLabel: 'Coating Completed (Awaiting 1. Fabric)'
                };
                saveJobs(jobs);
                syncLinkedOrderStage(job);
                render();
                notifyDataChanged({ action: 'stage-move', jobId: job.id, stage: 'Fabric' });
                return;
            }

            // Both 1. Fabric and 3. Coating are completed -> Enter 4. Assemble!
            job.assemble_completed = false;
            job.assemble_completed_at = null;
            job.active_stages = ['Assemble'];
            job.current_stage = 'Assemble';
            job.stage = 'Assemble';
            job.stage_history = job.stage_history || [];
            job.stage_history.push({
                stage: 'Assemble',
                active_stages: ['Assemble'],
                worker: job.assigned_worker || 'Factory Staff',
                time: nowStr,
                timestamp: nowStr,
                note: '3. Coating & 1. Fabric both completed → Moved to 4. Assemble'
            });
            lastStageChangeSnapshot = { ...snapshotBase, newStageLabel: '4. Assemble' };
            saveJobs(jobs);
            syncLinkedOrderStage(job);
            render();
            notifyDataChanged({ action: 'stage-move', jobId: job.id, stage: 'Assemble' });
            return;
        }

        // 3) Completing 1. Fabric -> Moves to 4. Assemble ONLY if 3. Coating is ALSO completed!
        if (!targetStage && (fromStage === 'Fabric' || (!fromStage && activeStages.length === 1 && activeStages[0] === 'Fabric'))) {
            job.fabric_status = 'completed';
            job.fabric_ordered = true;
            if (!job.fabric_ordered_at) job.fabric_ordered_at = nowStr;
            job.fabric_completed = true;
            job.fabric_completed_at = nowStr;
            job.updated_at = new Date().toISOString();

            if (activeStages.includes('Cutting')) {
                job.active_stages = ['Cutting'];
                job.current_stage = 'Cutting';
                job.stage = 'Cutting';
                job.stage_history = job.stage_history || [];
                job.stage_history.push({
                    stage: 'Fabric Completed (Cutting Active)',
                    active_stages: ['Cutting'],
                    worker: job.assigned_worker || 'Factory Staff',
                    time: nowStr,
                    timestamp: nowStr,
                    note: '1. Fabric completed (2. Cutting in progress)'
                });
                lastStageChangeSnapshot = { ...snapshotBase, newStageLabel: 'Fabric Completed (2. Cutting Active)' };
                saveJobs(jobs);
                syncLinkedOrderStage(job);
                render();
                notifyDataChanged({ action: 'stage-move', jobId: job.id, stage: 'Cutting' });
                return;
            }

            if (activeStages.includes('Coating')) {
                job.active_stages = ['Coating'];
                job.current_stage = 'Coating';
                job.stage = 'Coating';
                job.stage_history = job.stage_history || [];
                job.stage_history.push({
                    stage: 'Fabric Completed (Coating Active)',
                    active_stages: ['Coating'],
                    worker: job.assigned_worker || 'Factory Staff',
                    time: nowStr,
                    timestamp: nowStr,
                    note: '1. Fabric completed (3. Coating in progress)'
                });
                lastStageChangeSnapshot = { ...snapshotBase, newStageLabel: 'Fabric Completed (3. Coating Active)' };
                saveJobs(jobs);
                syncLinkedOrderStage(job);
                render();
                notifyDataChanged({ action: 'stage-move', jobId: job.id, stage: 'Coating' });
                return;
            }

            // Coating was already completed -> Both Fabric & Coating are done -> Move to 4. Assemble!
            job.coating_completed = true;
            job.assemble_completed = false;
            job.assemble_completed_at = null;
            job.active_stages = ['Assemble'];
            job.current_stage = 'Assemble';
            job.stage = 'Assemble';
            job.stage_history = job.stage_history || [];
            job.stage_history.push({
                stage: 'Assemble',
                active_stages: ['Assemble'],
                worker: job.assigned_worker || 'Factory Staff',
                time: nowStr,
                timestamp: nowStr,
                note: '1. Fabric & 3. Coating both completed → Moved to 4. Assemble'
            });
            lastStageChangeSnapshot = { ...snapshotBase, newStageLabel: '4. Assemble' };
            saveJobs(jobs);
            syncLinkedOrderStage(job);
            render();
            notifyDataChanged({ action: 'stage-move', jobId: job.id, stage: 'Assemble' });
            return;
        }

        // 4) Completing 6. Dispatch -> Marks Dispatch as completed (moves to Completed Dispatch History)
        if (!targetStage && fromStage === 'Dispatch') {
            job.is_dispatched = true;
            job.dispatch_completed = true;
            job.dispatch_completed_at = nowStr;
            job.current_stage = 'Dispatch';
            job.stage = 'Dispatch';
            job.active_stages = ['Dispatch'];
            job.stage_history = job.stage_history || [];
            job.stage_history.push({
                stage: 'Dispatch Completed',
                active_stages: ['Dispatch'],
                worker: job.assigned_worker || 'Factory Staff',
                time: nowStr,
                timestamp: nowStr,
                note: '6. Dispatch completed → Moved to Completed Dispatch History'
            });
            lastStageChangeSnapshot = { ...snapshotBase, newStageLabel: 'Dispatch Completed' };
            saveJobs(jobs);
            syncLinkedOrderStage(job);
            render();
            notifyDataChanged({ action: 'stage-move', jobId: job.id, stage: 'Dispatch' });
            return;
        }

        const effectiveCurrent = (fromStage && STAGE_KEYS.includes(fromStage))
            ? fromStage
            : (activeStages[0] || job.current_stage);
        const curIdx = STAGE_KEYS.indexOf(effectiveCurrent);
        let nextStage = targetStage;

        if (!nextStage) {
            if (curIdx < STAGE_KEYS.length - 1) {
                nextStage = STAGE_KEYS[curIdx + 1];
            } else {
                nextStage = 'Dispatch';
            }
        }

        if (!STAGE_KEYS.includes(nextStage)) return;

        if (effectiveCurrent === 'Assemble' && nextStage === 'Packing') {
            job.assemble_completed = true;
            job.assemble_completed_at = nowStr;
            job.packing_completed = false;
            job.packing_completed_at = null;
            job.is_dispatched = false;
        }

        if (nextStage === 'Fabric') {
            job.fabric_completed = false;
            job.fabric_completed_at = null;
            job.is_dispatched = false;
        } else if (nextStage === 'Dispatch') {
            job.packing_completed = true;
            job.packing_completed_at = nowStr;
            job.is_dispatched = true;
            job.dispatch_completed = false;
            job.dispatch_completed_at = null;
        }

        job.current_stage = nextStage;
        job.stage = nextStage;
        job.active_stages = [nextStage];
        job.stage_history = job.stage_history || [];
        job.stage_history.push({
            stage: nextStage,
            active_stages: [nextStage],
            worker: job.assigned_worker || 'Factory Staff',
            time: nowStr,
            timestamp: nowStr,
            note: `Moved to ${nextStage}`
        });

        lastStageChangeSnapshot = { ...snapshotBase, newStageLabel: nextStage };
        saveJobs(jobs);
        syncLinkedOrderStage(job);
        render();
        notifyDataChanged({ action: 'stage-move', jobId: job.id, stage: nextStage });
    }

    function setFabricOrderedState(jobId, isOrdered = true) {
        const jobs = getJobs();
        const idx = jobs.findIndex(j => j.id === jobId || j.job_no === jobId);
        if (idx === -1) return;
        const job = jobs[idx];
        const activeStages = resolveJobActiveStages(job);
        const nowStr = new Date().toLocaleString('en-AU');

        job.fabric_status = isOrdered ? 'ordered' : 'not_yet';
        job.fabric_ordered = Boolean(isOrdered);
        job.fabric_ordered_at = isOrdered ? nowStr : null;
        job.fabric_completed = false;
        job.fabric_completed_at = null;
        job.updated_at = new Date().toISOString();
        job.stage_history = job.stage_history || [];
        job.stage_history.push({
            stage: isOrdered ? 'Fabric (Ordered)' : 'Fabric (Not yet)',
            active_stages: [...activeStages],
            worker: job.assigned_worker || 'Factory Staff',
            time: nowStr,
            timestamp: nowStr,
            note: isOrdered
                ? '1. Fabric status updated: Not yet → Ordered'
                : '1. Fabric status reverted: Ordered → Not yet'
        });

        saveJobs(jobs);
        syncLinkedOrderStage(job);
        render();
        notifyDataChanged({ action: isOrdered ? 'fabric-ordered' : 'fabric-not-yet', jobId: job.id, stage: 'Fabric' });
    }

    function restoreJobToFabric(jobId) {
        const jobs = getJobs();
        const idx = jobs.findIndex(j => j.id === jobId || j.job_no === jobId);
        if (idx === -1) return;
        const job = jobs[idx];
        const activeStages = resolveJobActiveStages(job);
        const nowStr = new Date().toLocaleString('en-AU');

        let restoredStages = ['Fabric'];
        if (activeStages.includes('Cutting')) {
            restoredStages = ['Fabric', 'Cutting'];
        } else if (activeStages.includes('Coating')) {
            restoredStages = ['Fabric', 'Coating'];
        } else if (activeStages.includes('Assemble') || activeStages.includes('Packing') || isJobDispatched(job) || job.coating_completed) {
            // Coating was already finished; pulling Fabric back removes the job from Assemble/Packing/Dispatch until Fabric completes again
            job.coating_completed = true;
            restoredStages = ['Fabric'];
        }

        job.active_stages = restoredStages;
        job.current_stage = restoredStages.includes('Coating') ? 'Coating' : 'Fabric';
        job.stage = job.current_stage;
        job.is_dispatched = false;
        job.dispatch_completed = false;
        job.dispatch_completed_at = null;
        job.packing_completed = false;
        job.packing_completed_at = null;
        job.assemble_completed = false;
        job.assemble_completed_at = null;
        job.fabric_status = 'ordered';
        job.fabric_ordered = true;
        job.fabric_completed = false;
        job.fabric_completed_at = null;
        job.updated_at = new Date().toISOString();
        job.stage_history = job.stage_history || [];
        job.stage_history.push({
            stage: restoredStages.join(' & '),
            active_stages: [...restoredStages],
            worker: job.assigned_worker || 'Factory Staff',
            time: nowStr,
            timestamp: nowStr,
            note: '[RESTORED TO FABRIC] Returned from Completed Fabric list to active 1. Fabric'
        });

        saveJobs(jobs);
        syncLinkedOrderStage(job);
        render();
        notifyDataChanged({ action: 'restore-fabric', jobId: job.id, stage: 'Fabric' });
    }

    function restoreCompletedJobToStage(jobId, stageKey) {
        if (!stageKey || stageKey === 'Fabric') {
            restoreJobToFabric(jobId);
            return;
        }
        const jobs = getJobs();
        const idx = jobs.findIndex(j => j.id === jobId || j.job_no === jobId);
        if (idx === -1) return;
        const job = jobs[idx];
        const activeStages = resolveJobActiveStages(job);
        const nowStr = new Date().toLocaleString('en-AU');

        if (stageKey === 'Cutting') {
            const nextSt = activeStages.includes('Fabric') ? ['Fabric', 'Cutting'] : ['Cutting'];
            job.cutting_completed = false;
            job.cutting_completed_at = null;
            job.coating_completed = false;
            job.coating_completed_at = null;
            job.assemble_completed = false;
            job.assemble_completed_at = null;
            job.packing_completed = false;
            job.packing_completed_at = null;
            job.dispatch_completed = false;
            job.dispatch_completed_at = null;
            job.is_dispatched = false;
            job.active_stages = nextSt;
            job.current_stage = 'Cutting';
            job.stage = 'Cutting';
            job.stage_history = job.stage_history || [];
            job.stage_history.push({
                stage: nextSt.join(' & '),
                active_stages: [...nextSt],
                worker: job.assigned_worker || 'Factory Staff',
                time: nowStr,
                timestamp: nowStr,
                note: '[RESTORED TO CUTTING] Returned from Completed Cutting list to active 2. Cutting'
            });
        } else if (stageKey === 'Coating') {
            const nextSt = activeStages.includes('Fabric') ? ['Fabric', 'Coating'] : ['Coating'];
            job.cutting_completed = true;
            job.coating_completed = false;
            job.coating_completed_at = null;
            job.assemble_completed = false;
            job.assemble_completed_at = null;
            job.packing_completed = false;
            job.packing_completed_at = null;
            job.dispatch_completed = false;
            job.dispatch_completed_at = null;
            job.is_dispatched = false;
            job.active_stages = nextSt;
            job.current_stage = 'Coating';
            job.stage = 'Coating';
            job.stage_history = job.stage_history || [];
            job.stage_history.push({
                stage: nextSt.join(' & '),
                active_stages: [...nextSt],
                worker: job.assigned_worker || 'Factory Staff',
                time: nowStr,
                timestamp: nowStr,
                note: '[RESTORED TO COATING] Returned from Completed Coating list to active 3. Coating'
            });
        } else if (stageKey === 'Assemble') {
            if (job.product_code !== 'Louvre') {
                job.fabric_completed = true;
            }
            job.cutting_completed = true;
            job.coating_completed = true;
            job.assemble_completed = false;
            job.assemble_completed_at = null;
            job.packing_completed = false;
            job.packing_completed_at = null;
            job.dispatch_completed = false;
            job.dispatch_completed_at = null;
            job.is_dispatched = false;
            job.active_stages = ['Assemble'];
            job.current_stage = 'Assemble';
            job.stage = 'Assemble';
            job.stage_history = job.stage_history || [];
            job.stage_history.push({
                stage: 'Assemble',
                active_stages: ['Assemble'],
                worker: job.assigned_worker || 'Factory Staff',
                time: nowStr,
                timestamp: nowStr,
                note: '[RESTORED TO ASSEMBLE] Returned from Completed Assemble list to active 4. Assemble'
            });
        } else if (stageKey === 'Packing') {
            if (job.product_code !== 'Louvre') {
                job.fabric_completed = true;
            }
            job.cutting_completed = true;
            job.coating_completed = true;
            job.assemble_completed = true;
            job.packing_completed = false;
            job.packing_completed_at = null;
            job.dispatch_completed = false;
            job.dispatch_completed_at = null;
            job.is_dispatched = false;
            job.active_stages = ['Packing'];
            job.current_stage = 'Packing';
            job.stage = 'Packing';
            job.stage_history = job.stage_history || [];
            job.stage_history.push({
                stage: 'Packing',
                active_stages: ['Packing'],
                worker: job.assigned_worker || 'Factory Staff',
                time: nowStr,
                timestamp: nowStr,
                note: '[RESTORED TO PACKING] Returned from Completed Packing list to active 5. Packing'
            });
        } else if (stageKey === 'Dispatch') {
            job.is_dispatched = true;
            job.dispatch_completed = false;
            job.dispatch_completed_at = null;
            job.active_stages = ['Dispatch'];
            job.current_stage = 'Dispatch';
            job.stage = 'Dispatch';
            job.stage_history = job.stage_history || [];
            job.stage_history.push({
                stage: 'Dispatch',
                active_stages: ['Dispatch'],
                worker: job.assigned_worker || 'Factory Staff',
                time: nowStr,
                timestamp: nowStr,
                note: '[RESTORED TO DISPATCH] Returned from Completed Dispatch list to active 6. Dispatch'
            });
        }

        saveJobs(jobs);
        syncLinkedOrderStage(job);
        render();
        notifyDataChanged({ action: 'restore-stage', jobId: job.id, stage: stageKey });
    }

    function prevStage(jobId, fromStage = null) {
        const jobs = getJobs();
        const idx = jobs.findIndex(j => j.id === jobId || j.job_no === jobId);
        if (idx === -1) return;
        const job = jobs[idx];
        const activeStages = resolveJobActiveStages(job);
        const stageCtx = fromStage || (activeSubTab !== 'board' ? activeSubTab : job.current_stage);

        // Reverting from 3. Coating -> returns Frame track back to 2. Cutting (preserving 1. Fabric state)
        if (stageCtx === 'Coating' || activeStages.includes('Coating')) {
            moveStage(jobId, 'Cutting');
            return;
        }
        // Reverting from 4. Assemble -> returns Frame track back to 3. Coating (keeping 1. Fabric completed)
        if (stageCtx === 'Assemble' || activeStages.includes('Assemble')) {
            moveStage(jobId, 'Coating');
            return;
        }
        // Reverting from 5. Packing -> returns to 4. Assemble
        if (stageCtx === 'Packing' || activeStages.includes('Packing')) {
            job.is_dispatched = false;
            moveStage(jobId, 'Assemble');
            return;
        }
        // Reverting from 6. Dispatch -> returns to 5. Packing
        if (stageCtx === 'Dispatch' || isJobDispatched(job)) {
            job.is_dispatched = false;
            saveJobs(jobs);
            moveStage(jobId, 'Packing');
            return;
        }
        if (job.current_stage === 'Cutting') {
            moveStage(jobId, 'Fabric & Cutting');
            return;
        }
    }

    function undoLastStageChange() {
        if (!lastStageChangeSnapshot) return;
        const snap = lastStageChangeSnapshot;
        const jobs = getJobs();
        const idx = jobs.findIndex(j => j.id === snap.jobId || j.job_no === snap.jobNo);
        if (idx === -1) {
            lastStageChangeSnapshot = null;
            render();
            return;
        }
        const job = jobs[idx];
        job.current_stage = snap.prevCurrentStage;
        job.stage = snap.prevCurrentStage;
        job.active_stages = [...snap.prevActiveStages];
        job.fabric_status = snap.prevFabricStatus || (snap.prevFabricCompleted ? 'completed' : (snap.prevFabricOrdered ? 'ordered' : 'not_yet'));
        job.fabric_ordered = Boolean(snap.prevFabricOrdered);
        job.fabric_ordered_at = snap.prevFabricOrderedAt || null;
        job.fabric_completed = snap.prevFabricCompleted;
        job.fabric_completed_at = snap.prevFabricCompletedAt;
        job.cutting_completed = snap.prevCuttingCompleted;
        job.cutting_completed_at = snap.prevCuttingCompletedAt;
        job.coating_completed = snap.prevCoatingCompleted;
        job.coating_completed_at = snap.prevCoatingCompletedAt;
        job.is_dispatched = Boolean(snap.prevIsDispatched);
        job.stage_history = Array.isArray(snap.prevHistory) ? [...snap.prevHistory] : [];
        job.stage_history.push({
            stage: snap.prevStageLabel,
            active_stages: [...snap.prevActiveStages],
            worker: job.assigned_worker || 'Factory Staff',
            time: new Date().toLocaleString('en-AU'),
            timestamp: new Date().toLocaleString('en-AU'),
            note: `[UNDO / RECOVERED] Restored to ${snap.prevStageLabel}`
        });

        lastStageChangeSnapshot = null;
        saveJobs(jobs);
        syncLinkedOrderStage(job);
        render();
        notifyDataChanged({ action: 'stage-undo', jobId: job.id, stage: job.current_stage });
    }

    function assignWorker(jobId, workerName) {
        const jobs = getJobs();
        const idx = jobs.findIndex(j => j.id === jobId || j.job_no === jobId);
        if (idx === -1) return;
        jobs[idx].assigned_worker = workerName;
        saveJobs(jobs);
        syncLinkedOrderStage(jobs[idx]);
        render();
        notifyDataChanged({ action: 'assign-worker', jobId, worker: workerName });
    }

    function saveIssue(jobId, issueText) {
        const jobs = getJobs();
        const idx = jobs.findIndex(j => j.id === jobId || j.job_no === jobId);
        if (idx === -1) return;

        const clean = (issueText || '').trim();
        jobs[idx].has_issue = clean.length > 0;
        jobs[idx].issue_description = clean;
        if (clean.length > 0) {
            jobs[idx].stage_history = jobs[idx].stage_history || [];
            jobs[idx].stage_history.push({
                stage: jobs[idx].current_stage,
                worker: jobs[idx].assigned_worker || 'Factory Staff',
                time: new Date().toLocaleString('en-AU'),
                timestamp: new Date().toLocaleString('en-AU'),
                note: `[ISSUE FLAGGED] ${clean}`
            });
        }
        saveJobs(jobs);
        syncLinkedOrderStage(jobs[idx]);
        activeIssueJobId = null;
        render();
        notifyDataChanged({ action: 'issue-updated', jobId });
    }

    function resolveIssue(jobId) {
        const jobs = getJobs();
        const idx = jobs.findIndex(j => j.id === jobId || j.job_no === jobId);
        if (idx === -1) return;

        jobs[idx].has_issue = false;
        jobs[idx].issue_description = '';
        jobs[idx].stage_history = jobs[idx].stage_history || [];
        jobs[idx].stage_history.push({
            stage: jobs[idx].current_stage,
            worker: jobs[idx].assigned_worker || 'Factory Staff',
            time: new Date().toLocaleString('en-AU'),
            timestamp: new Date().toLocaleString('en-AU'),
            note: `[ISSUE RESOLVED] Production resumed`
        });

        saveJobs(jobs);
        syncLinkedOrderStage(jobs[idx]);
        activeIssueJobId = null;
        render();
        notifyDataChanged({ action: 'issue-resolved', jobId });
    }

    // ------------------------------------------------------------
    // Cutting & BOM Spec Calculator for Job Sheet
    // ------------------------------------------------------------
    function calculateCuttingSpecs(job) {
        const w = Number(job.width_mm || 3000);
        const d = Number(job.drop_mm || 2500);
        const q = Number(job.qty || 1);
        const p = job.product_code || 'FAA';

        if (p === 'Louvre') {
            const bladeCount = Math.ceil(d / 190);
            return [
                { part: 'Outer Frame Beam (Width)', formula: 'Width - 10mm', cutMm: `${w - 10} mm`, qty: `${2 * q} pcs` },
                { part: 'Side Gutter Post (Drop)', formula: 'Drop - 10mm', cutMm: `${d - 10} mm`, qty: `${2 * q} pcs` },
                { part: 'Aero Louvre Blade 200mm', formula: 'Width - 64mm', cutMm: `${w - 64} mm`, qty: `${bladeCount * q} blades` },
                { part: 'Link Bar & Motor Mount', formula: 'Drop - 120mm', cutMm: `${d - 120} mm`, qty: `${1 * q} set` }
            ];
        }
        if (p === 'TruScreen' || p === 'Genius') {
            return [
                { part: 'Cassette Headbox 125mm', formula: 'Width - 4mm', cutMm: `${w - 4} mm`, qty: `${1 * q} pcs` },
                { part: '78mm Galv Roller Tube', formula: 'Width - 68mm', cutMm: `${w - 68} mm`, qty: `${1 * q} pcs` },
                { part: 'Heavy Duty Bottom Rail', formula: 'Width - 52mm', cutMm: `${w - 52} mm`, qty: `${1 * q} pcs` },
                { part: 'Side Retention Channel', formula: 'Drop - 125mm', cutMm: `${d - 125} mm`, qty: `${2 * q} pcs` },
                { part: 'Fabric Skin Cut Size', formula: '(Width - 82) x (Drop + 250)', cutMm: `${w - 82} x ${d + 250} mm`, qty: `${1 * q} roll` }
            ];
        }
        return [
            { part: 'Extruded Cassette / Hood', formula: 'Width - 15mm', cutMm: `${w - 15} mm`, qty: `${1 * q} pcs` },
            { part: '85mm Roller Tube', formula: 'Width - 75mm', cutMm: `${w - 75} mm`, qty: `${1 * q} pcs` },
            { part: 'Front Lead Bar Profile', formula: 'Width - 30mm', cutMm: `${w - 30} mm`, qty: `${1 * q} pcs` },
            { part: 'Folding Arm / Guide Track', formula: 'Projection Spec', cutMm: `${d} mm`, qty: `${2 * q} arms` },
            { part: 'Acrylic / PVC Fabric Cut', formula: '(Width - 95) x (Drop + 300)', cutMm: `${w - 95} x ${d + 300} mm`, qty: `${1 * q} pc` }
        ];
    }

    const BASE_PRODUCTS = ['FAA', 'WA', 'OZTECH', 'Genius', 'TruScreen', 'Louvre'];

    // ------------------------------------------------------------
    // Render UI into #view-workstatus
    // ------------------------------------------------------------
    function render() {
        const container = document.getElementById('view-workstatus');
        if (!container) return;

        const allJobs = getJobs();
        const activeBoardJobs = allJobs.filter(j => !isJobDispatched(j));
        const dispatchedJobs = allJobs.filter(j => isJobDispatched(j));
        const workerOptions = getWorkerOptions();

        const stageCounts = {};
        STAGE_KEYS.forEach(k => { stageCounts[k] = 0; });
        stageCounts.Dispatch = dispatchedJobs.filter(j => !j.dispatch_completed).length;

        let totalIssues = 0;
        activeBoardJobs.forEach(j => {
            const activeStages = resolveJobActiveStages(j);
            activeStages.forEach(stKey => {
                if (stKey === 'Dispatch') return;
                if (stKey === 'Fabric' && j.product_code === 'Louvre') return;
                if (stKey === 'Assemble' && ((j.product_code !== 'Louvre' && activeStages.includes('Fabric')) || activeStages.includes('Cutting') || activeStages.includes('Coating') || (j.product_code !== 'Louvre' && j.fabric_completed === false))) {
                    return;
                }
                if (stageCounts[stKey] !== undefined) {
                    stageCounts[stKey]++;
                }
            });
            if (j.has_issue) totalIssues++;
        });

        // Product-by-product registered counts (strictly excluding Dispatched jobs)
        const productList = [...BASE_PRODUCTS];
        activeBoardJobs.forEach(j => {
            const code = j.product_code || 'FAA';
            if (!productList.includes(code)) productList.push(code);
        });
        const productStats = {};
        productList.forEach(p => {
            productStats[p] = { jobs: 0, units: 0 };
        });
        let totalActiveUnits = 0;
        activeBoardJobs.forEach(j => {
            const code = j.product_code || 'FAA';
            const units = Math.max(1, Number(j.qty) || 1);
            if (!productStats[code]) productStats[code] = { jobs: 0, units: 0 };
            productStats[code].jobs += 1;
            productStats[code].units += units;
            totalActiveUnits += units;
        });

        const filteredJobs = allJobs.filter(j => {
            if (activeSubTab === 'board') {
                // Exclude Dispatched jobs from Work Board
                if (isJobDispatched(j)) return false;
            } else if (activeSubTab === 'Dispatch') {
                if (!isJobDispatched(j) || j.dispatch_completed) return false;
            } else {
                if (isJobDispatched(j)) return false;
                const activeStages = resolveJobActiveStages(j);
                if (!activeStages.includes(activeSubTab)) return false;
                if (activeSubTab === 'Assemble' && ((j.product_code !== 'Louvre' && activeStages.includes('Fabric')) || activeStages.includes('Cutting') || activeStages.includes('Coating') || (j.product_code !== 'Louvre' && j.fabric_completed === false))) {
                    return false;
                }
            }
            if (productFilter !== 'ALL' && j.product_code !== productFilter) return false;
            if (issueOnlyFilter && !j.has_issue) return false;
            if (searchQuery) {
                const q = searchQuery.toLowerCase();
                const hay = `${j.job_no} ${j.order_no} ${j.customer_name} ${j.product_code} ${j.frame_color} ${j.fabric_spec} ${j.assigned_worker}`.toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });

        // Sync left sidebar sub-menu active state and badge counts (Work Board & Job Status exclude Dispatched)
        document.querySelectorAll('#navSubmenuWorkstatus .nav-subitem[data-ws-tab]').forEach(el => {
            el.classList.toggle('active', el.getAttribute('data-ws-tab') === activeSubTab);
        });
        const navJobs = document.getElementById('navBadgeJobs');
        if (navJobs) navJobs.textContent = String(activeBoardJobs.length);
        const navWsBoard = document.getElementById('navBadgeWsBoard');
        if (navWsBoard) navWsBoard.textContent = String(activeBoardJobs.length);
        STAGES.forEach(st => {
            const badgeEl = document.getElementById(`navBadgeWs${st.key}`);
            if (badgeEl) badgeEl.textContent = String(stageCounts[st.key] || 0);
        });

        const currentStageMeta = STAGES.find(s => s.key === activeSubTab);
        const activeTabLabel = activeSubTab === 'board'
            ? t('Work Board', 'Work Board (전체 공정 보드)')
            : (currentStageMeta ? `${currentStageMeta.label} (${t(currentStageMeta.enSub, currentStageMeta.koSub)})` : activeSubTab);

        container.innerHTML = `
            <div class="module-header" style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;gap:12px;flex-wrap:wrap;">
                <div>
                    <h2>
                        <span>${t('Job Status', 'Job Status (공장 작업 현황)')} — ${activeTabLabel}</span>
                        ${totalIssues > 0 ? `<span class="ws-title-issue-badge">⚠️ ${totalIssues} ${t('Issue(s) Active', '이슈 발생')}</span>` : ''}
                    </h2>
                </div>
                <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
                    <button type="button" class="btn ${issueOnlyFilter ? 'btn-primary' : 'btn-secondary'}" id="wsBtnToggleIssues" style="${issueOnlyFilter ? 'background:#dc2626;border-color:#dc2626;' : ''}">
                        <span>⚠️ ${t('Issues Only', '작업 이슈 건만 보기')} (${totalIssues})</span>
                    </button>
                </div>
            </div>

            ${activeSubTab === 'board'
                ? renderWorkBoardSummaryAndTable(filteredJobs, activeBoardJobs, stageCounts, productList, productStats, totalActiveUnits, workerOptions)
                : `
                    <!-- Filter & Search Bar -->
                    <div class="toolbar" style="margin-bottom:14px;padding:8px 12px;display:flex;gap:10px;align-items:center;justify-content:space-between;flex-wrap:wrap;">
                        <div class="search-box" style="flex:1;min-width:220px;">
                            <input type="text" id="wsSearchInput" value="${escapeHtml(searchQuery)}" placeholder="${t('Search Job No (JOB-...), Order No, Customer, Color, Worker...', 'Job No (JOB-...), Order No, 고객사명, 컬러, 담당 작업자 검색...')}" style="width:100%;padding:6px 8px;border:1px solid #cbd5e1;border-radius:6px;font-size:13px;">
                        </div>
                        <div class="filter-group" style="display:flex;gap:8px;align-items:center;">
                            <button type="button" class="btn btn-secondary" data-ws-tab="board" style="padding:6px 12px;font-size:12.5px;font-weight:700;">
                                ← ${t('Back to Work Board', 'Work Board로 돌아가기')}
                            </button>
                        </div>
                    </div>
                    ${renderSingleStageView(activeSubTab, filteredJobs, workerOptions)}
                `
            }

            ${activeJobSheetId ? renderJobSheetModal(allJobs.find(j => j.id === activeJobSheetId || j.job_no === activeJobSheetId)) : ''}
            ${activeIssueJobId ? renderIssueModal(allJobs.find(j => j.id === activeIssueJobId || j.job_no === activeIssueJobId)) : ''}
        `;

        bindWorkStatusEvents(container);
        if (window.lucide && typeof window.lucide.createIcons === 'function') {
            try { window.lucide.createIcons(); } catch (e) {}
        }
    }

    function renderWorkBoardSummaryAndTable(jobs, activeBoardJobs, stageCounts, productList, productStats, totalActiveUnits, workerOptions) {
        return `
            <!-- 1. Top Stage Count Summary Cards ONLY (Click stage or count -> Go to stage detail page) -->
            <div style="background:#ffffff;border:1px solid #e2e8f0;border-radius:10px;padding:12px 14px;margin-bottom:12px;box-shadow:0 1px 2px rgba(15,23,42,0.04);">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;flex-wrap:wrap;gap:8px;">
                    <div style="font-size:13px;font-weight:800;color:#0f172a;display:flex;align-items:center;gap:6px;">
                        <span>🏭 ${t('Stage Job Counts (Click Stage or Number to Open Detail)', '공정별 진행 수량 현황 (숫자 또는 공정 클릭 시 상세페이지 이동)')}</span>
                    </div>
                    <span style="font-size:12px;font-weight:700;color:#2563eb;background:#eff6ff;border:1px solid #bfdbfe;padding:2px 10px;border-radius:99px;">
                        ${t(`Active in Production: ${activeBoardJobs.length} Job(s)`, `현재 공정 진행 중: 총 ${activeBoardJobs.length}건 (Dispatched 제외)`)}
                    </span>
                </div>
                <div class="ws-stage-count-grid" style="display:grid;grid-template-columns:repeat(6, minmax(145px, 1fr));gap:10px;overflow-x:auto;">
                    ${STAGES.map(st => {
                        const isDispatchStage = st.key === 'Dispatch';
                        const countVal = isDispatchStage ? null : (stageCounts[st.key] || 0);
                        return `
                            <button
                                type="button"
                                data-ws-tab="${st.key}"
                                title="${t(`Open ${st.label} detail page`, `${st.label} 상세페이지로 이동`)}"
                                style="cursor:pointer;text-align:left;background:${isDispatchStage ? '#f8fafc' : '#ffffff'};border:1px solid #cbd5e1;border-top:4px solid ${st.color};border-radius:8px;padding:12px 14px;display:flex;justify-content:space-between;align-items:center;gap:10px;transition:all 0.15s ease;box-shadow:0 1px 2px rgba(15,23,42,0.04);"
                                onmouseover="this.style.background='${st.bg}';this.style.borderColor='${st.color}';this.style.transform='translateY(-1px)';"
                                onmouseout="this.style.background='${isDispatchStage ? '#f8fafc' : '#ffffff'}';this.style.borderColor='#cbd5e1';this.style.borderTopColor='${st.color}';this.style.transform='none';"
                            >
                                <div style="min-width:0;">
                                    <div style="font-size:13px;font-weight:800;color:#0f172a;white-space:nowrap;">${st.label}</div>
                                    <div style="font-size:11px;color:#64748b;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
                                        ${isDispatchStage ? t('Excluded · Open History →', '수량 제외 · 내역 이동 →') : t(st.enSub, st.koSub)}
                                    </div>
                                </div>
                                ${isDispatchStage ? `
                                    <span style="background:${st.bg};color:${st.color};font-weight:800;font-size:12px;padding:5px 10px;border-radius:99px;white-space:nowrap;flex-shrink:0;">
                                        ${t('Open →', '이동 →')}
                                    </span>
                                ` : `
                                    <span style="background:${st.bg};color:${st.color};font-weight:900;font-size:22px;line-height:1;padding:6px 13px;border-radius:99px;min-width:42px;text-align:center;flex-shrink:0;border:1px solid ${st.color}33;">
                                        ${countVal}
                                    </span>
                                `}
                            </button>
                        `;
                    }).join('')}
                </div>
            </div>

            <!-- 2. Registered Counts by Product (Excluding Dispatched) -->
            <div style="background:#ffffff;border:1px solid #e2e8f0;border-radius:10px;padding:12px 14px;margin-bottom:14px;box-shadow:0 1px 2px rgba(15,23,42,0.04);">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:9px;flex-wrap:wrap;gap:8px;">
                    <div style="font-size:13px;font-weight:800;color:#0f172a;">
                        📦 ${t('Registered Products on Work Board (Excludes Dispatched)', '제품별 등록 수량 현황 (Dispatched 제외 · 클릭 시 제품 필터링)')}
                    </div>
                    <div style="font-size:12px;color:#475569;font-weight:700;">
                        ${t(`Total Registered: ${activeBoardJobs.length} Work Order(s) / ${totalActiveUnits} EA`, `총 등록: ${activeBoardJobs.length}건 (${totalActiveUnits} EA)`)}
                    </div>
                </div>
                <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(125px, 1fr));gap:8px;">
                    <button
                        type="button"
                        data-ws-product="ALL"
                        style="cursor:pointer;display:flex;justify-content:space-between;align-items:center;padding:8px 12px;border-radius:8px;border:1.5px solid ${productFilter === 'ALL' ? '#1d4ed8' : '#cbd5e1'};background:${productFilter === 'ALL' ? '#eff6ff' : '#f8fafc'};transition:all 0.12s ease;"
                    >
                        <div style="text-align:left;">
                            <div style="font-size:12px;font-weight:800;color:${productFilter === 'ALL' ? '#1d4ed8' : '#0f172a'};">${t('ALL PRODUCTS', '전체 제품')}</div>
                            <div style="font-size:10.5px;color:#64748b;">${totalActiveUnits} EA</div>
                        </div>
                        <span style="font-size:18px;font-weight:900;color:${productFilter === 'ALL' ? '#1d4ed8' : '#0f172a'};">${activeBoardJobs.length}</span>
                    </button>
                    ${productList.map(prod => {
                        const stat = productStats[prod] || { jobs: 0, units: 0 };
                        const isSelected = productFilter === prod;
                        const hasItems = stat.jobs > 0;
                        return `
                            <button
                                type="button"
                                data-ws-product="${escapeHtml(prod)}"
                                style="cursor:pointer;display:flex;justify-content:space-between;align-items:center;padding:8px 12px;border-radius:8px;border:1.5px solid ${isSelected ? '#2563eb' : (hasItems ? '#93c5fd' : '#e2e8f0')};background:${isSelected ? '#dbeafe' : (hasItems ? '#ffffff' : '#f8fafc')};transition:all 0.12s ease;"
                            >
                                <div style="text-align:left;">
                                    <div style="font-size:12.5px;font-weight:800;color:${isSelected ? '#1e40af' : (hasItems ? '#0f172a' : '#64748b')};">${escapeHtml(prod)}</div>
                                    <div style="font-size:10.5px;color:${hasItems ? '#2563eb' : '#94a3b8'};font-weight:600;">${stat.units} EA</div>
                                </div>
                                <span style="font-size:18px;font-weight:900;padding:2px 9px;border-radius:99px;background:${hasItems ? '#eff6ff' : '#f1f5f9'};color:${hasItems ? '#1d4ed8' : '#94a3b8'};">
                                    ${stat.jobs}
                                </span>
                            </button>
                        `;
                    }).join('')}
                </div>
            </div>

            <!-- Filter & Search Bar -->
            <div class="toolbar" style="margin-bottom:14px;padding:8px 12px;display:flex;gap:10px;align-items:center;justify-content:space-between;flex-wrap:wrap;">
                <div class="search-box" style="flex:1;min-width:220px;">
                    <input type="text" id="wsSearchInput" value="${escapeHtml(searchQuery)}" placeholder="${t('Search Job No (26GSA...), Order No, Customer, Color, Worker...', 'Job No (26GSA...), Order No, 고객사명, 컬러, 담당 작업자 검색...')}" style="width:100%;padding:6px 8px;border:1px solid #cbd5e1;border-radius:6px;font-size:13px;">
                </div>
                <div class="filter-group" style="display:flex;gap:8px;align-items:center;">
                    <button type="button" class="ws-btn-sort-product" style="cursor:pointer; padding:7px 14px; border-radius:7px; font-size:13.5px; font-weight:800; border:1.5px solid ${sortByProduct ? '#1d4ed8' : '#94a3b8'}; background:${sortByProduct ? '#1d4ed8' : '#ffffff'}; color:${sortByProduct ? '#ffffff' : '#0f172a'}; white-space:nowrap;">
                        🔀 ${sortByProduct ? t('Sorted by Product ✓', '제품별 정렬 중 ✓') : t('Sort by Product', '제품별 정렬')}
                    </button>
                    <select id="wsProductFilter" class="form-select">
                        <option value="ALL" ${productFilter === 'ALL' ? 'selected' : ''}>${t('All Products', 'All Products (전 품목)')} (${activeBoardJobs.length})</option>
                        ${productList.map(p =>
                            `<option value="${escapeHtml(p)}" ${productFilter === p ? 'selected' : ''}>${escapeHtml(p)} (${(productStats[p] && productStats[p].jobs) || 0})</option>`
                        ).join('')}
                    </select>
                </div>
            </div>

            <!-- Master Active Work Order List Table -->
            <div class="table-container">
                <div style="padding:10px 14px;background:#f8fafc;border-bottom:1px solid #e2e8f0;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
                    <strong style="font-size:13px;color:#1e293b;">${t('Active Factory Work Orders (Excluding Dispatched)', '진행 중 작업지시서 목록 (Dispatched 제외)')} (${jobs.length})</strong>
                    ${renderStageLegendHtml()}
                </div>
                ${renderJobsTable(sortByProduct ? sortJobsListByProduct(jobs, (window.ERPState && typeof window.ERPState.getOrders === 'function') ? window.ERPState.getOrders() : []) : jobs, workerOptions)}
            </div>
        `;
    }

    function renderKanbanCard(job, stageIdx) {
        const colStageKey = STAGE_KEYS[stageIdx];
        const activeStages = resolveJobActiveStages(job);
        const isParallelFC = activeStages.includes('Fabric') && activeStages.includes('Cutting');
        const nextStage = isParallelFC
            ? (colStageKey === 'Fabric' ? t('Complete Fabric', 'Fabric 완료') : t('Complete Cutting', 'Cutting 완료'))
            : (colStageKey === 'Fabric' ? 'Coating' : (stageIdx < STAGE_KEYS.length - 1 ? STAGE_KEYS[stageIdx + 1] : null));

        // Recovery button on card if a stage was accidentally completed/advanced
        let recoveryBtnHtml = '';
        if (!isParallelFC && colStageKey === 'Cutting') {
            recoveryBtnHtml = `
                <button type="button" class="btn-mini" data-ws-action="restore-fc" data-job-id="${job.id}" style="width:100%;font-size:10.5px;padding:3px 6px;background:#fffbeb;color:#b45309;border-color:#fcd34d;font-weight:700;margin-top:2px;" title="${t('Restore 1. Fabric if completed by mistake', '실수로 완료한 1. Fabric 공정을 다시 활성화합니다')}">
                    ↩ ${t('Restore 1. Fabric (Fabric 복구)', '1. Fabric 다시 활성화 (복구)')}
                </button>
            `;
        } else if (!isParallelFC && colStageKey === 'Fabric') {
            recoveryBtnHtml = `
                <button type="button" class="btn-mini" data-ws-action="restore-fc" data-job-id="${job.id}" style="width:100%;font-size:10.5px;padding:3px 6px;background:#fffbeb;color:#b45309;border-color:#fcd34d;font-weight:700;margin-top:2px;" title="${t('Restore 2. Cutting if completed by mistake', '실수로 완료한 2. Cutting 공정을 다시 활성화합니다')}">
                    ↩ ${t('Restore 2. Cutting (Cutting 복구)', '2. Cutting 다시 활성화 (복구)')}
                </button>
            `;
        } else if (stageIdx >= 2) {
            const prevLabel = stageIdx === 2 ? t('1. Fabric & 2. Cutting', 'Fabric+Cutting') : STAGE_KEYS[stageIdx - 1];
            recoveryBtnHtml = `
                <button type="button" class="btn-mini" data-ws-action="prev" data-job-id="${job.id}" style="width:100%;font-size:10.5px;padding:3px 6px;background:#fffbeb;color:#b45309;border-color:#fcd34d;font-weight:700;margin-top:2px;" title="${t('Revert to previous stage', '이전 공정으로 되돌리기')}">
                    ↩ ${t(`Revert to ${prevLabel}`, `이전 공정(${prevLabel}) 복구`)}
                </button>
            `;
        }

        return `
            <div class="ws-job-card" style="background:#fff;border:1px solid ${job.has_issue ? '#ef4444' : '#cbd5e1'};border-radius:7px;padding:9px;box-shadow:0 1px 2px rgba(15,23,42,0.05);display:flex;flex-direction:column;gap:5px;">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:4px;flex-wrap:wrap;">
                    <span style="display:inline-flex;align-items:center;gap:4px;">
                        <span class="card-id-code" style="font-size:11px;padding:1px 5px;cursor:pointer;" data-ws-action="sheet" data-job-id="${job.id}" title="${t('Open Job Sheet', '작업지시서 열기')}">${escapeHtml(job.job_no)}</span>
                        ${getJobRevisionMeta(job).count > 0 ? `<span style="background:#fef3c7;color:#b45309;border:1px solid #f59e0b;font-size:10px;font-weight:900;padding:1px 5px;border-radius:4px;" title="${escapeHtml(getJobRevisionMeta(job).tooltip)}">REV ${getJobRevisionMeta(job).count}</span>` : ''}
                    </span>
                    <span class="badge" style="background:#eff6ff;color:#1d4ed8;font-size:10.5px;font-weight:800;">${escapeHtml(job.product_code)}</span>
                </div>

                ${isParallelFC ? `
                    <div style="background:#eff6ff;border:1px solid #bfdbfe;color:#1d4ed8;padding:2px 6px;border-radius:4px;font-size:10px;font-weight:800;">
                        ⚡ ${t('Simultaneous: Fabric + Cutting', '동시 배정: Fabric + Cutting')}
                    </div>
                ` : ''}

                <div style="font-size:12px;font-weight:700;color:#0f172a;line-height:1.25;">${escapeHtml(job.customer_name)}</div>
                <div style="font-size:11px;color:#475569;font-family:'Consolas',monospace;">
                    <strong>${job.width_mm} x ${job.drop_mm} mm</strong> (${job.qty}EA)
                </div>
                <div style="font-size:11px;color:#64748b;">
                    🎨 ${escapeHtml(job.frame_color)} · ⚙️ ${escapeHtml(job.motor_type)}
                </div>
                <div style="font-size:11px;color:#334155;">
                    👷 ${escapeHtml(job.assigned_worker)}
                </div>

                <!-- Quick Stage Recovery / Direct Jump Selector on Card -->
                <div style="margin-top:2px;">
                    <select class="form-select ws-stage-select" data-job-id="${job.id}" title="${t('Change or recover stage directly', '공정 직접 변경 및 복구')}" style="width:100%;font-size:10.5px;font-weight:700;padding:3px 6px;border-color:#cbd5e1;background:#f8fafc;">
                        <option value="Fabric & Cutting" ${isParallelFC ? 'selected' : ''}>⚡ 1. Fabric & 2. Cutting (${t('Both', '동시')})</option>
                        ${STAGES.map(s => `<option value="${s.key}" ${(!isParallelFC && s.key === job.current_stage) ? 'selected' : ''}>${s.label} (${t(s.enSub, s.koSub)})</option>`).join('')}
                    </select>
                </div>

                ${job.has_issue ? `
                    <div style="background:#fef2f2;border:1px solid #fecaca;color:#b91c1c;padding:4px 6px;border-radius:4px;font-size:10.5px;font-weight:600;">
                        ⚠️ ${escapeHtml(job.issue_description)}
                    </div>
                ` : ''}

                <div style="display:flex;gap:4px;margin-top:4px;flex-wrap:wrap;">
                    <button type="button" class="btn-mini" data-ws-action="sheet" data-job-id="${job.id}" style="font-size:10.5px;padding:3px 6px;flex:1;">
                        📄 ${t('Job Sheet', '작업지시서')}
                    </button>
                    <button type="button" class="btn-mini" data-ws-action="issue" data-job-id="${job.id}" style="font-size:10.5px;padding:3px 6px;color:${job.has_issue ? '#dc2626' : '#475569'};">
                        ${job.has_issue ? t('Resolve', '이슈해결') : t('⚠️ Issue', '⚠️이슈')}
                    </button>
                </div>
                ${nextStage ? `
                    <button type="button" class="btn btn-primary" data-ws-action="next" data-job-id="${job.id}" data-from-stage="${colStageKey}" style="width:100%;justify-content:center;padding:4px 8px;font-size:11px;margin-top:2px;">
                        ${isParallelFC ? `✓ ${nextStage} →` : `Next: ${nextStage} →`}
                    </button>
                ` : `
                    <div style="text-align:center;font-size:11px;font-weight:700;color:#059669;background:#ecfdf5;padding:3px;border-radius:4px;">
                        ✅ ${t('Dispatched / Ready', '출고/픽업 대기 완료')}
                    </div>
                `}
                ${recoveryBtnHtml}
            </div>
        `;
    }

    function sortJobsListByProduct(list, allOrders) {
        const rankOf = (code) => {
            const idx = BASE_PRODUCTS.indexOf(code);
            return idx === -1 ? 999 : idx;
        };
        return [...(list || [])].sort((a, b) => {
            const rDiff = rankOf(a.product_code) - rankOf(b.product_code);
            if (rDiff !== 0) return rDiff;
            const pCmp = String(a.product_code || '').localeCompare(String(b.product_code || ''));
            if (pCmp !== 0) return pCmp;
            const sysA = resolveJobSystemAndSpec(a, allOrders).sysName;
            const sysB = resolveJobSystemAndSpec(b, allOrders).sysName;
            const sCmp = sysA.localeCompare(sysB);
            if (sCmp !== 0) return sCmp;
            return String(a.job_no || '').localeCompare(String(b.job_no || ''));
        });
    }

    function resolveStageCompletedMeta(job, stageKey) {
        const keyMap = {
            Fabric: 'fabric_completed_at',
            Cutting: 'cutting_completed_at',
            Coating: 'coating_completed_at',
            Assemble: 'assemble_completed_at',
            Packing: 'packing_completed_at',
            Dispatch: 'dispatch_completed_at'
        };
        const prop = keyMap[stageKey];
        if (prop && job[prop]) return job[prop];

        const hist = Array.isArray(job.stage_history) ? job.stage_history : [];
        for (let i = hist.length - 1; i >= 0; i--) {
            const h = hist[i];
            const st = String(h?.stage || '');
            const note = String(h?.note || '');
            if (stageKey === 'Fabric' && (st.includes('Fabric Completed') || note.includes('1. Fabric completed') || note.includes('Fabric & 3. Coating'))) {
                return h.time || h.timestamp || '';
            }
            if (stageKey === 'Cutting' && (st.includes('Cutting → Coating') || note.includes('2. Cutting completed') || st === 'Coating')) {
                return h.time || h.timestamp || '';
            }
            if (stageKey === 'Coating' && (st.includes('Coating Completed') || note.includes('3. Coating') || st === 'Assemble')) {
                return h.time || h.timestamp || '';
            }
            if (stageKey === 'Assemble' && (st === 'Packing' || note.includes('Moved to Packing'))) {
                return h.time || h.timestamp || '';
            }
            if (stageKey === 'Packing' && (st === 'Dispatch' || note.includes('Moved to Dispatch'))) {
                return h.time || h.timestamp || '';
            }
            if (stageKey === 'Dispatch' && (st.includes('Dispatch Completed') || note.includes('6. Dispatch completed'))) {
                return h.time || h.timestamp || '';
            }
        }
        return '';
    }

    function getJobRevisionMeta(job) {
        if (!job) return { count: 0, tooltip: '' };
        const revArr = (Array.isArray(job.revision_history) && job.revision_history.length > 0)
            ? job.revision_history
            : ((Array.isArray(job.stage_history) ? job.stage_history : []).filter(h => h && h.type === 'REVISION'));
        const count = Number(job.revision_count) || revArr.length || 0;
        if (count <= 0) return { count: 0, tooltip: '' };
        const latest = revArr[revArr.length - 1] || {};
        const changeText = Array.isArray(latest.changes) ? latest.changes.join(' | ') : (latest.note || 'Work Direction Revised');
        const atText = latest.revised_at || latest.timestamp || latest.time || job.last_revised_at || '';
        return {
            count,
            tooltip: `REV ${count}${atText ? ` (${atText})` : ''}: ${changeText}`
        };
    }

    function renderJobNoBadgeHtml(job) {
        const revMeta = getJobRevisionMeta(job);
        const revPillHtml = revMeta.count > 0
            ? `<span style="display:inline-block; margin-left:6px; padding:3px 7px; border-radius:5px; font-size:11.5px; font-weight:900; background:#fef3c7; color:#b45309; border:1.5px solid #f59e0b; vertical-align:middle;" title="${escapeHtml(revMeta.tooltip)}">🔄 REV ${revMeta.count}</span>`
            : '';

        if (job.has_issue) {
            return `<span class="card-id-code" style="cursor:pointer; font-size:14.5px; font-weight:900; padding:5px 11px; background:#dc2626; color:#ffffff; border:1.5px solid #991b1b; box-shadow:0 2px 6px rgba(153,27,27,0.38);" data-ws-action="sheet" data-job-id="${job.id}" title="${t('Issue Active — Click Issue button to view reason, or click here for Work Direction', '이슈 발생 작업 — 우측 Issue 버튼으로 사유 확인 / 클릭 시 작업지시서 열기')}">⚠️ ${escapeHtml(job.job_no)}</span>${revPillHtml}`;
        }
        return `<span class="card-id-code" style="cursor:pointer; font-size:14.5px; font-weight:800; padding:4px 10px;" data-ws-action="sheet" data-job-id="${job.id}">${escapeHtml(job.job_no)}</span>${revPillHtml}`;
    }

    function renderCompletedStageTable(stageKey, completedJobs, allOrders) {
        const stObj = STAGES.find(s => s.key === stageKey) || STAGES[0];
        if (!completedJobs || completedJobs.length === 0) {
            return `
                <div style="padding:22px 16px; text-align:center; color:#64748b; font-size:13.5px; background:#ffffff;">
                    ${t(
                        `No completed [${stObj.label}] works yet. Jobs completed in ${stObj.label} will appear here for review or restoration.`,
                        `아직 완료 처리된 [${stObj.label}] 작업이 없습니다. 완료(Complete)한 작업이 이곳에 보관되며 실수로 완료한 경우에도 언제든 [작업으로 복귀]할 수 있습니다.`
                    )}
                </div>
            `;
        }
        return `
            <table class="erp-table" style="font-size:14px;">
                <thead>
                    <tr style="font-size:13.5px; background:#f0fdf4;">
                        <th style="padding:10px 14px;">${t('Job No', '작업번호 (Job No)')}</th>
                        <th style="padding:10px 14px;">${t('Customer', '고객사 (Customer)')}</th>
                        <th style="padding:10px 14px;">${t('System / Model', '시스템 종류 (System)')}</th>
                        <th style="padding:10px 14px;">${t('Size (W × Drop)', '사이즈 (W × Drop)')}</th>
                        <th style="padding:10px 14px;">${t('Color', '컬러 (Color)')}</th>
                        <th style="padding:10px 14px;">${t('Fabric', '원단 (Fabric)')}</th>
                        <th style="padding:10px 14px;">${t('Completed / Stage', '완료일시 / 현재공정')}</th>
                        <th class="text-right" style="padding:10px 14px;">${t('Restore / Issue', '작업 복귀 / 이슈')}</th>
                    </tr>
                </thead>
                <tbody>
                    ${completedJobs.map(job => {
                        const { sysName, extraSizeLines } = resolveJobSystemAndSpec(job, allOrders);
                        const cleanColor = formatWorkBoardColor(job.frame_color);
                        const cleanFabric = formatWorkBoardFabric(job.fabric_spec);
                        const compTime = resolveStageCompletedMeta(job, stageKey);
                        const curStagesLabel = isJobDispatched(job)
                            ? (job.dispatch_completed ? t('6. Dispatch (Completed)', '6. Dispatch (출고완료)') : '6. Dispatch')
                            : resolveJobActiveStages(job).join(' & ');
                        return `
                            <tr class="ws-job-row" data-job-id="${job.id}" title="${t('Click row to view past Work Direction', '클릭하면 완료된 작업지시서(Work Direction)를 확인할 수 있습니다')}" style="cursor:pointer; ${job.has_issue ? 'background:#fef2f2;' : 'background:#ffffff;'}">
                                <td style="padding:11px 14px; white-space:nowrap;">
                                    ${renderJobNoBadgeHtml(job)}
                                </td>
                                <td style="padding:11px 14px; white-space:nowrap;">
                                    <strong style="font-size:14.5px; color:#0f172a; display:block;">${escapeHtml(job.customer_name)}</strong>
                                    <span style="font-size:12.5px; color:#64748b;">Due: ${escapeHtml(job.due_date || '-')}</span>
                                </td>
                                <td style="padding:11px 14px;">
                                    <div style="display:flex; align-items:center; gap:7px; flex-wrap:wrap;">
                                        <span class="badge" style="background:#dbeafe; color:#1e40af; font-weight:800; font-size:12px; padding:3px 8px;">${escapeHtml(job.product_code)}</span>
                                        <strong style="font-size:14px; font-weight:800; color:#0f172a;">${escapeHtml(sysName)}</strong>
                                    </div>
                                </td>
                                <td style="padding:11px 14px; white-space:nowrap;">
                                    <div style="font-family:'Consolas',monospace; font-weight:800; font-size:14.5px; color:#0f172a;">
                                        ${job.width_mm} × ${job.drop_mm} mm
                                    </div>
                                    ${extraSizeLines.map(ln => `<div style="font-size:12px; font-weight:700; color:#0369a1; margin-top:2px;">${escapeHtml(ln)}</div>`).join('')}
                                </td>
                                <td style="padding:11px 14px; font-size:13.5px; font-weight:700; color:#1e293b;">
                                    ${escapeHtml(cleanColor)}
                                </td>
                                <td style="padding:11px 14px; font-size:13.5px; font-weight:700; color:#334155;">
                                    ${escapeHtml(cleanFabric)}
                                </td>
                                <td style="padding:11px 14px; white-space:nowrap;">
                                    <span class="badge" style="background:#dcfce7; color:#166534; border:1px solid #86efac; font-weight:800; font-size:12px;">✓ ${t('Current:', '현재:')} ${escapeHtml(curStagesLabel)}</span>
                                    ${compTime ? `<div style="font-size:11.5px; color:#64748b; margin-top:3px;">${escapeHtml(compTime)}</div>` : ''}
                                </td>
                                <td class="text-right" style="padding:11px 14px; white-space:nowrap;">
                                    <div style="display:inline-flex; gap:6px; align-items:center; justify-content:flex-end;">
                                        <button type="button" class="btn-mini" data-ws-action="restore-completed-stage" data-target-stage="${escapeHtml(stageKey)}" data-job-id="${job.id}" style="background:#eff6ff; color:#1d4ed8; border-color:#60a5fa; font-weight:800; font-size:13px; padding:6px 11px;">
                                            ↩ ${t(`Restore to ${stageKey}`, '작업으로 복귀')}
                                        </button>
                                        <button type="button" class="btn-mini" data-ws-action="issue" data-job-id="${job.id}" style="font-size:13px; padding:6px 11px; font-weight:800; ${job.has_issue ? 'background:#dc2626; color:#ffffff; border-color:#991b1b;' : ''}">
                                            ${job.has_issue ? '⚠️ ' : ''}${t('Issue', 'Issue')}
                                        </button>
                                    </div>
                                </td>
                            </tr>
                        `;
                    }).join('')}
                </tbody>
            </table>
        `;
    }

    function renderStageProductBarHtml(stageKey, stageUnfilteredJobs, allJobs, bottomSlotHtml = '') {
        const excludeLouvre = stageKey === 'Fabric';
        const productList = excludeLouvre
            ? BASE_PRODUCTS.filter(p => p !== 'Louvre')
            : [...BASE_PRODUCTS];
        (allJobs || []).forEach(j => {
            const c = j.product_code || 'FAA';
            if (excludeLouvre && c === 'Louvre') return;
            if (!productList.includes(c)) productList.push(c);
        });
        const prodCounts = {};
        productList.forEach(p => { prodCounts[p] = 0; });
        (stageUnfilteredJobs || []).forEach(j => {
            const c = j.product_code || 'FAA';
            if (excludeLouvre && c === 'Louvre') return;
            prodCounts[c] = (prodCounts[c] || 0) + 1;
        });

        return `
            <div style="background:#ffffff; border:1px solid #cbd5e1; border-radius:10px; padding:14px 16px; margin-bottom:14px; box-shadow:0 1px 2px rgba(15,23,42,0.04); display:flex; flex-direction:column; gap:12px;">
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
                    <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
                        <button type="button" data-ws-product="ALL" style="cursor:pointer; padding:10px 20px; border-radius:8px; font-size:15px; font-weight:800; border:1.5px solid ${productFilter === 'ALL' ? '#1d4ed8' : '#cbd5e1'}; background:${productFilter === 'ALL' ? '#1d4ed8' : '#f8fafc'}; color:${productFilter === 'ALL' ? '#ffffff' : '#1e293b'};">
                            ${t('ALL', '전체')} (${(stageUnfilteredJobs || []).length})
                        </button>
                        ${productList.map(prod => {
                            const cnt = prodCounts[prod] || 0;
                            const isSel = productFilter === prod;
                            return `
                                <button type="button" data-ws-product="${escapeHtml(prod)}" style="cursor:pointer; padding:10px 20px; border-radius:8px; font-size:15px; font-weight:800; border:1.5px solid ${isSel ? '#2563eb' : (cnt > 0 ? '#93c5fd' : '#e2e8f0')}; background:${isSel ? '#2563eb' : (cnt > 0 ? '#eff6ff' : '#ffffff')}; color:${isSel ? '#ffffff' : (cnt > 0 ? '#1e40af' : '#64748b')};">
                                    ${escapeHtml(prod)} (${cnt})
                                </button>
                            `;
                        }).join('')}
                    </div>
                    <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
                        <button type="button" class="ws-btn-sort-product" style="cursor:pointer; padding:10px 20px; border-radius:8px; font-size:15px; font-weight:800; border:1.5px solid ${sortByProduct ? '#1d4ed8' : '#94a3b8'}; background:${sortByProduct ? '#1d4ed8' : '#ffffff'}; color:${sortByProduct ? '#ffffff' : '#0f172a'}; box-shadow:0 1px 2px rgba(15,23,42,0.06);">
                            🔀 ${sortByProduct ? t('Sorted by Product ✓', '제품별 정렬 중 ✓') : t('Sort by Product', '제품별 정렬')}
                        </button>
                    </div>
                </div>
                ${bottomSlotHtml}
            </div>
        `;
    }

    function evaluatePreAssembleReadiness(job) {
        const activeStages = resolveJobActiveStages(job);
        const isLouvre = job.product_code === 'Louvre';
        const fabricDone = isLouvre ? true : (!activeStages.includes('Fabric') && job.fabric_completed !== false);
        const coatingDone = Boolean(job.coating_completed) && !activeStages.includes('Cutting') && !activeStages.includes('Coating');
        const frameStage = coatingDone
            ? 'Done'
            : (activeStages.includes('Cutting') ? 'Cutting' : 'Coating');
        return { isLouvre, fabricDone, coatingDone, frameStage, activeStages };
    }

    function renderAssemblePendingReadinessTable(pendingJobs, allOrders) {
        if (!pendingJobs || pendingJobs.length === 0) {
            return `
                <div style="padding:24px 16px; text-align:center; color:#64748b; font-size:14px; background:#ffffff;">
                    ${t('No jobs awaiting Fabric or Coating under the current filter.', '현재 조건에서 Fabric 또는 Coating 미완료로 조립 대기 중인 작업이 없습니다.')}
                </div>
            `;
        }
        return `
            <table class="erp-table" style="font-size:14px;">
                <thead>
                    <tr style="font-size:13.5px; background:#fffbeb;">
                        <th style="padding:11px 14px;">${t('Job No', '작업번호 (Job No)')}</th>
                        <th style="padding:11px 14px;">${t('Customer', '고객사 (Customer)')}</th>
                        <th style="padding:11px 14px;">${t('System / Model', '시스템 종류 (System)')}</th>
                        <th style="padding:11px 14px;">${t('Size (W × Drop)', '사이즈 (W × Drop)')}</th>
                        <th style="padding:11px 14px;">${t('1. Fabric Status', '1. Fabric 완료 여부')}</th>
                        <th style="padding:11px 14px;">${t('3. Coating Status', '3. Coating 완료 여부')}</th>
                        <th style="padding:11px 14px;">${t('Why Not in Assemble', '미진입 사유 요약')}</th>
                        <th class="text-right" style="padding:11px 14px;">${t('Go to Stage / Issue', '해당 공정 이동 / 이슈')}</th>
                    </tr>
                </thead>
                <tbody>
                    ${pendingJobs.map(job => {
                        const { sysName, extraSizeLines } = resolveJobSystemAndSpec(job, allOrders);
                        const st = evaluatePreAssembleReadiness(job);

                        const fabricStep = resolveFabricStepStatus(job);
                        const fabricBadgeHtml = st.isLouvre
                            ? `<span style="background:#f1f5f9; color:#475569; border:1px solid #cbd5e1; padding:4px 10px; border-radius:99px; font-size:12.5px; font-weight:800; white-space:nowrap;">— ${t('N/A (Louvre)', '원단 없음')}</span>`
                            : (st.fabricDone
                                ? `<span style="background:#dcfce7; color:#166534; border:1px solid #86efac; padding:4px 10px; border-radius:99px; font-size:13px; font-weight:800; white-space:nowrap;">✓ ${t('Fabric Completed', 'Fabric 완료')}</span>`
                                : (fabricStep === 'ordered'
                                    ? `<span style="background:#fef3c7; color:#b45309; border:1.5px solid #fbbf24; padding:4px 10px; border-radius:99px; font-size:13px; font-weight:800; white-space:nowrap;">📦 ${t('Fabric Ordered', 'Fabric 발주완료')}</span>`
                                    : `<span style="background:#fee2e2; color:#b91c1c; border:1.5px solid #f87171; padding:4px 10px; border-radius:99px; font-size:13px; font-weight:800; white-space:nowrap;">✕ ${t('Fabric Not yet', 'Fabric 미진행')}</span>`));

                        const coatingBadgeHtml = st.coatingDone
                            ? `<span style="background:#dcfce7; color:#166534; border:1px solid #86efac; padding:4px 10px; border-radius:99px; font-size:13px; font-weight:800; white-space:nowrap;">✓ ${t('Coating Done', 'Coating 완료')}</span>`
                            : (st.frameStage === 'Cutting'
                                ? `<span style="background:#fee2e2; color:#b91c1c; border:1.5px solid #f87171; padding:4px 10px; border-radius:99px; font-size:13px; font-weight:800; white-space:nowrap;">✕ ${t('In 2. Cutting (Coating Pending)', 'Coating 미완료 (2. Cutting 중)')}</span>`
                                : `<span style="background:#fef3c7; color:#b45309; border:1.5px solid #fbbf24; padding:4px 10px; border-radius:99px; font-size:13px; font-weight:800; white-space:nowrap;">✕ ${t('In 3. Coating (Incomplete)', 'Coating 미완료 (도장 중)')}</span>`);

                        let summaryReasonHtml = '';
                        if (!st.fabricDone && st.coatingDone) {
                            summaryReasonHtml = `<span style="color:#dc2626; font-weight:900;">⚠️ ${t('Fabric Not Completed', 'Fabric 미완료')}</span> <span style="color:#166534; font-size:12.5px; font-weight:700;">(${t('Coating Done', 'Coating 완료됨')})</span>`;
                        } else if (st.fabricDone && !st.coatingDone) {
                            summaryReasonHtml = `<span style="color:#b45309; font-weight:900;">⚠️ ${t('Coating Not Completed', 'Coating 미완료')}</span> <span style="color:#166534; font-size:12.5px; font-weight:700;">(${st.isLouvre ? 'Louvre' : t('Fabric Done', 'Fabric 완료됨')})</span>`;
                        } else {
                            summaryReasonHtml = `<span style="color:#dc2626; font-weight:900;">⚠️ ${t('Both Fabric & Coating Incomplete', 'Fabric · Coating 모두 미완료')}</span>`;
                        }

                        return `
                            <tr class="ws-job-row" data-job-id="${job.id}" title="${t('Click row to open Work Direction', '클릭하면 작업지시서(Work Direction)가 열립니다')}" style="cursor:pointer; ${job.has_issue ? 'background:#fef2f2;' : 'background:#ffffff;'}">
                                <td style="padding:11px 14px; white-space:nowrap;">
                                    ${renderJobNoBadgeHtml(job)}
                                </td>
                                <td style="padding:11px 14px; white-space:nowrap;">
                                    <strong style="font-size:14.5px; color:#0f172a; display:block;">${escapeHtml(job.customer_name)}</strong>
                                    <span style="font-size:12.5px; color:#64748b;">Due: ${escapeHtml(job.due_date || '-')}</span>
                                </td>
                                <td style="padding:11px 14px;">
                                    <div style="display:flex; align-items:center; gap:7px; flex-wrap:wrap;">
                                        <span class="badge" style="background:#dbeafe; color:#1e40af; font-weight:800; font-size:12px; padding:3px 8px;">${escapeHtml(job.product_code)}</span>
                                        <strong style="font-size:14px; font-weight:800; color:#0f172a;">${escapeHtml(sysName)}</strong>
                                    </div>
                                </td>
                                <td style="padding:11px 14px; white-space:nowrap;">
                                    <div style="font-family:'Consolas',monospace; font-weight:800; font-size:14.5px; color:#0f172a;">
                                        ${job.width_mm} × ${job.drop_mm} mm
                                    </div>
                                    ${extraSizeLines.map(ln => `<div style="font-size:12px; font-weight:700; color:#0369a1; margin-top:2px;">${escapeHtml(ln)}</div>`).join('')}
                                </td>
                                <td style="padding:11px 14px; white-space:nowrap;">${fabricBadgeHtml}</td>
                                <td style="padding:11px 14px; white-space:nowrap;">${coatingBadgeHtml}</td>
                                <td style="padding:11px 14px;">${summaryReasonHtml}</td>
                                <td class="text-right" style="padding:11px 14px; white-space:nowrap;">
                                    <div style="display:inline-flex; gap:6px; align-items:center; justify-content:flex-end; flex-wrap:wrap;">
                                        ${!st.fabricDone ? `
                                            <button type="button" class="btn-mini" data-ws-tab="Fabric" style="background:#eff6ff; color:#1d4ed8; border-color:#93c5fd; font-weight:800; font-size:12.5px; padding:5px 10px;">
                                                → 1. Fabric
                                            </button>
                                        ` : ''}
                                        ${!st.coatingDone ? `
                                            <button type="button" class="btn-mini" data-ws-tab="${st.frameStage}" style="background:#fffbeb; color:#b45309; border-color:#fcd34d; font-weight:800; font-size:12.5px; padding:5px 10px;">
                                                → ${st.frameStage === 'Cutting' ? '2. Cutting' : '3. Coating'}
                                            </button>
                                        ` : ''}
                                        <button type="button" class="btn-mini" data-ws-action="issue" data-job-id="${job.id}" style="font-size:12.5px; padding:5px 10px; font-weight:800; ${job.has_issue ? 'background:#dc2626; color:#ffffff; border-color:#991b1b;' : ''}">
                                            ${job.has_issue ? '⚠️ ' : ''}${t('Issue', 'Issue')}
                                        </button>
                                    </div>
                                </td>
                            </tr>
                        `;
                    }).join('')}
                </tbody>
            </table>
        `;
    }

    function getStageActiveAndCompletedUnfiltered(stageKey, allJobs) {
        const activeUnfiltered = [];
        const completedUnfiltered = [];

        (allJobs || []).forEach(j => {
            const aSt = resolveJobActiveStages(j);
            const dispatched = isJobDispatched(j);

            if (stageKey === 'Fabric') {
                if (j.product_code === 'Louvre') return;
                if (!dispatched && aSt.includes('Fabric')) {
                    activeUnfiltered.push(j);
                } else if (!aSt.includes('Fabric')) {
                    completedUnfiltered.push(j);
                }
            } else if (stageKey === 'Cutting') {
                if (!dispatched && aSt.includes('Cutting')) {
                    activeUnfiltered.push(j);
                } else if (dispatched || !aSt.includes('Cutting')) {
                    completedUnfiltered.push(j);
                }
            } else if (stageKey === 'Coating') {
                if (!dispatched && aSt.includes('Coating')) {
                    activeUnfiltered.push(j);
                } else if (dispatched || aSt.includes('Assemble') || aSt.includes('Packing') || (Boolean(j.coating_completed) && !aSt.includes('Cutting') && !aSt.includes('Coating'))) {
                    completedUnfiltered.push(j);
                }
            } else if (stageKey === 'Assemble') {
                const readyForAssemble = !dispatched
                    && aSt.includes('Assemble')
                    && !(j.product_code !== 'Louvre' && aSt.includes('Fabric'))
                    && !aSt.includes('Cutting')
                    && !aSt.includes('Coating')
                    && !(j.product_code !== 'Louvre' && j.fabric_completed === false);
                if (readyForAssemble) {
                    activeUnfiltered.push(j);
                } else if (dispatched || aSt.includes('Packing') || (Boolean(j.assemble_completed) && !aSt.includes('Assemble') && !aSt.includes('Cutting') && !aSt.includes('Coating') && !aSt.includes('Fabric'))) {
                    completedUnfiltered.push(j);
                }
            } else if (stageKey === 'Packing') {
                if (!dispatched && aSt.includes('Packing')) {
                    activeUnfiltered.push(j);
                } else if (dispatched) {
                    completedUnfiltered.push(j);
                }
            } else if (stageKey === 'Dispatch') {
                if (dispatched && !j.dispatch_completed) {
                    activeUnfiltered.push(j);
                } else if (dispatched && Boolean(j.dispatch_completed)) {
                    completedUnfiltered.push(j);
                }
            }
        });

        return { activeUnfiltered, completedUnfiltered };
    }

    function applyStageCommonFilters(list) {
        return (list || []).filter(j => {
            if (productFilter !== 'ALL' && j.product_code !== productFilter) return false;
            if (issueOnlyFilter && !j.has_issue) return false;
            if (searchQuery) {
                const q = searchQuery.toLowerCase();
                const hay = `${j.job_no} ${j.order_no} ${j.customer_name} ${j.product_code} ${j.frame_color} ${j.fabric_spec} ${j.assigned_worker}`.toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });
    }

    function renderSingleStageView(stageKey, jobs, workerOptions) {
        const stObj = STAGES.find(s => s.key === stageKey) || STAGES[0];
        const sIdx = STAGE_KEYS.indexOf(stageKey);
        const nextStage = sIdx < STAGE_KEYS.length - 1 ? STAGE_KEYS[sIdx + 1] : null;
        const allJobs = getJobs();
        const allOrders = (window.ERPState && typeof window.ERPState.getOrders === 'function')
            ? window.ERPState.getOrders()
            : [];

        if (stageKey === 'Fabric' && productFilter === 'Louvre') {
            productFilter = 'ALL';
        }
        if (stageKey !== 'Assemble' && stageSubView === 'pending') {
            stageSubView = 'active';
        }

        const { activeUnfiltered, completedUnfiltered } = getStageActiveAndCompletedUnfiltered(stageKey, allJobs);

        const activeFiltered = applyStageCommonFilters(activeUnfiltered);
        const completedFiltered = applyStageCommonFilters(completedUnfiltered);

        const activeToRender = sortByProduct
            ? sortJobsListByProduct(activeFiltered, allOrders)
            : activeFiltered;
        const completedToRender = sortByProduct
            ? sortJobsListByProduct(completedFiltered, allOrders)
            : completedFiltered;

        // Special 4. Assemble Station: Active Queue + Completed History + Pre-Assemble Readiness Check
        if (stageKey === 'Assemble') {
            const preAssembleUnfiltered = allJobs.filter(j => {
                if (isJobDispatched(j)) return false;
                const aSt = resolveJobActiveStages(j);
                return !aSt.includes('Assemble') && !aSt.includes('Packing');
            });

            const preAssembleBaseFiltered = applyStageCommonFilters(preAssembleUnfiltered);
            const missingFabricList = preAssembleBaseFiltered.filter(j => !evaluatePreAssembleReadiness(j).fabricDone);
            const missingCoatingList = preAssembleBaseFiltered.filter(j => !evaluatePreAssembleReadiness(j).coatingDone);

            let pendingToRender = preAssembleBaseFiltered;
            if (assemblePendingFilter === 'fabric_incomplete') {
                pendingToRender = missingFabricList;
            } else if (assemblePendingFilter === 'coating_incomplete') {
                pendingToRender = missingCoatingList;
            }
            if (sortByProduct) {
                pendingToRender = sortJobsListByProduct(pendingToRender, allOrders);
            }

            const isCompletedView = stageSubView === 'completed';
            const isPendingView = stageSubView === 'pending';
            const isActiveView = !isCompletedView && !isPendingView;

            const barBasisList = isCompletedView
                ? completedUnfiltered
                : (isPendingView ? preAssembleUnfiltered : activeUnfiltered);

            const assembleBottomToggleHtml = `
                <div style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:10px; padding-top:10px; border-top:1px solid #e2e8f0;">
                    <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
                        <button type="button" data-ws-stage-view="active" style="cursor:pointer; padding:9px 18px; border-radius:8px; font-size:14px; font-weight:800; border:1.5px solid ${isActiveView ? '#0284c7' : '#cbd5e1'}; background:${isActiveView ? '#0284c7' : '#f8fafc'}; color:${isActiveView ? '#ffffff' : '#0369a1'};">
                            🔧 ${t('Active Assemble Queue', '현재 작업 리스트')} (${activeToRender.length})
                        </button>
                        <button type="button" data-ws-stage-view="completed" style="cursor:pointer; padding:9px 18px; border-radius:8px; font-size:14px; font-weight:800; border:1.5px solid ${isCompletedView ? '#059669' : '#cbd5e1'}; background:${isCompletedView ? '#059669' : '#f8fafc'}; color:${isCompletedView ? '#ffffff' : '#047857'};">
                            ✅ ${t('Completed Assemble History', '완료된 작업 공간')} (${completedToRender.length})
                        </button>
                        <button type="button" data-ws-stage-view="pending" style="cursor:pointer; padding:9px 18px; border-radius:8px; font-size:14px; font-weight:800; border:1.5px solid ${isPendingView ? '#d97706' : '#fcd34d'}; background:${isPendingView ? '#d97706' : '#fffbeb'}; color:${isPendingView ? '#ffffff' : '#b45309'};">
                            🔍 ${t('Check Fabric / Coating Incomplete', 'Fabric · Coating 미완료 현황 확인')} (${preAssembleBaseFiltered.length})
                        </button>
                    </div>
                    <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap; font-size:12.5px; font-weight:700;">
                        <span style="background:#fee2e2; color:#b91c1c; border:1px solid #fca5a5; padding:3px 10px; border-radius:99px;">
                            ${t('Fabric Incomplete:', 'Fabric 미완료:')} ${missingFabricList.length}
                        </span>
                        <span style="background:#fef3c7; color:#b45309; border:1px solid #fcd34d; padding:3px 10px; border-radius:99px;">
                            ${t('Coating Incomplete:', 'Coating 미완료:')} ${missingCoatingList.length}
                        </span>
                    </div>
                </div>
            `;

            return `
                ${renderStageProductBarHtml('Assemble', barBasisList, allJobs, assembleBottomToggleHtml)}

                ${isActiveView ? `
                    <div style="background:${stObj.bg};border:1px solid ${stObj.color};border-radius:8px;padding:12px 16px;margin-bottom:12px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
                        <div>
                            <h3 style="font-size:16px;font-weight:800;color:#0f172a;">🔧 ${stObj.label} — ${t('Ready to Assemble (Fabric & Coating Both Completed)', '현재 작업 리스트 (Fabric · Coating 모두 완료)')} (${activeToRender.length})</h3>
                            <p style="font-size:12.5px;color:#334155;margin-top:2px;">
                                ${t('Only jobs with both 1. Fabric and 3. Coating completed are listed here. Completed works move to [Completed Assemble History].', '1. Fabric(원단)과 3. Coating(도장)이 모두 완료된 작업만 표시됩니다 · 실수로 완료한 작업은 [완료된 작업 공간]에서 복귀할 수 있습니다.')}
                            </p>
                        </div>
                        <div style="font-size:12.5px;font-weight:800;color:${stObj.color};">
                            ${t('Next Stage:', '다음 이동 공정:')} ${nextStage}
                        </div>
                    </div>
                    <div class="table-container" style="margin-bottom:16px;">
                        ${renderJobsTable(activeToRender, workerOptions)}
                    </div>
                ` : (isCompletedView ? `
                    <div style="border:1.5px solid #86efac; border-radius:10px; overflow:hidden; background:#ffffff; box-shadow:0 1px 3px rgba(15,23,42,0.05);">
                        <div style="background:#ecfdf5; border-bottom:1px solid #86efac; padding:12px 16px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
                            <div>
                                <strong style="font-size:15px; font-weight:800; color:#065f46;">✅ ${t(`Completed ${stObj.label} Works (Past History & Restore)`, `완료된 ${stObj.label} 작업 공간 (지난 작업 확인 및 작업 복귀)`)} (${completedToRender.length})</strong>
                                <div style="font-size:12px; color:#047857; margin-top:2px;">
                                    ${t(`Click any completed job to review its Work Direction, or click [↩ Restore to ${stageKey}] to return it to active work.`, '지난 완료 작업의 행을 클릭해 작업지시서를 확인하거나, 실수로 완료한 경우 [↩ 작업으로 복귀] 버튼으로 진행 중 목록으로 되돌릴 수 있습니다.')}
                                </div>
                            </div>
                        </div>
                        ${renderCompletedStageTable('Assemble', completedToRender, allOrders)}
                    </div>
                ` : `
                    <div style="border:1.5px solid #fbbf24; border-radius:10px; overflow:hidden; background:#ffffff; box-shadow:0 1px 3px rgba(15,23,42,0.05);">
                        <div style="background:#fffbeb; border-bottom:1px solid #fcd34d; padding:12px 16px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
                            <div>
                                <strong style="font-size:15px; font-weight:800; color:#92400e;">🔍 ${t('Pre-Assemble Readiness Check (Fabric vs Coating Status)', '4. Assemble 대기 작업 상태 확인 (Fabric 미완료 / Coating 미완료 판별)')} (${pendingToRender.length})</strong>
                                <div style="font-size:12px; color:#b45309; margin-top:2px;">
                                    ${t('Check at a glance whether each pending job is waiting on 1. Fabric or 3. Coating.', '각 작업이 조립 공정에 올라오지 않은 이유(Fabric 미완료인지, Coating 미완료인지)를 바로 확인하고 해당 공정으로 이동할 수 있습니다.')}
                                </div>
                            </div>
                            <div style="display:flex; gap:6px; flex-wrap:wrap;">
                                <button type="button" data-ws-assemble-filter="all" style="cursor:pointer; padding:6px 13px; border-radius:7px; font-size:12.5px; font-weight:800; border:1.5px solid ${assemblePendingFilter === 'all' ? '#0f172a' : '#cbd5e1'}; background:${assemblePendingFilter === 'all' ? '#0f172a' : '#ffffff'}; color:${assemblePendingFilter === 'all' ? '#ffffff' : '#334155'};">
                                    ${t('All Pending', '전체 대기')} (${preAssembleBaseFiltered.length})
                                </button>
                                <button type="button" data-ws-assemble-filter="fabric_incomplete" style="cursor:pointer; padding:6px 13px; border-radius:7px; font-size:12.5px; font-weight:800; border:1.5px solid ${assemblePendingFilter === 'fabric_incomplete' ? '#dc2626' : '#fca5a5'}; background:${assemblePendingFilter === 'fabric_incomplete' ? '#dc2626' : '#fef2f2'}; color:${assemblePendingFilter === 'fabric_incomplete' ? '#ffffff' : '#b91c1c'};">
                                    🧵 ${t('Fabric Incomplete', 'Fabric 미완료')} (${missingFabricList.length})
                                </button>
                                <button type="button" data-ws-assemble-filter="coating_incomplete" style="cursor:pointer; padding:6px 13px; border-radius:7px; font-size:12.5px; font-weight:800; border:1.5px solid ${assemblePendingFilter === 'coating_incomplete' ? '#d97706' : '#fcd34d'}; background:${assemblePendingFilter === 'coating_incomplete' ? '#d97706' : '#fffbeb'}; color:${assemblePendingFilter === 'coating_incomplete' ? '#ffffff' : '#b45309'};">
                                    🎨 ${t('Coating Incomplete', 'Coating 미완료')} (${missingCoatingList.length})
                                </button>
                            </div>
                        </div>
                        ${renderAssemblePendingReadinessTable(pendingToRender, allOrders)}
                    </div>
                `)}
            `;
        }

        // Unified Active Queue <-> Completed History View for 1. Fabric, 2. Cutting, 3. Coating, 5. Packing, 6. Dispatch
        const showCompletedOnly = stageSubView === 'completed';
        const isFabricStage = stageKey === 'Fabric';
        const fabricNotYetCount = isFabricStage ? activeToRender.filter(j => resolveFabricStepStatus(j) === 'not_yet').length : 0;
        const fabricOrderedCount = isFabricStage ? activeToRender.filter(j => resolveFabricStepStatus(j) === 'ordered').length : 0;
        const activeDisplayedJobs = (isFabricStage && !showCompletedOnly && fabricStepFilter !== 'all')
            ? activeToRender.filter(j => resolveFabricStepStatus(j) === fabricStepFilter)
            : activeToRender;
        const stageIconMap = {
            Fabric: '✂️',
            Cutting: '📏',
            Coating: '🎨',
            Packing: '📦',
            Dispatch: '🚚'
        };
        const stIcon = stageIconMap[stageKey] || '📋';

        const stageBottomToggleHtml = `
            <div style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:10px; padding-top:10px; border-top:1px solid #e2e8f0;">
                <div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">
                    ${isFabricStage ? `
                        <button type="button" data-ws-fabric-step="all" style="cursor:pointer; padding:9px 16px; border-radius:8px; font-size:14px; font-weight:800; border:1.5px solid ${(!showCompletedOnly && fabricStepFilter === 'all') ? '#2563eb' : '#cbd5e1'}; background:${(!showCompletedOnly && fabricStepFilter === 'all') ? '#2563eb' : '#f8fafc'}; color:${(!showCompletedOnly && fabricStepFilter === 'all') ? '#ffffff' : '#1e40af'};">
                            ✂️ ${t('All Active Fabric', '전체 진행 중')} (${activeToRender.length})
                        </button>
                        <button type="button" data-ws-fabric-step="not_yet" style="cursor:pointer; padding:9px 15px; border-radius:8px; font-size:13.5px; font-weight:800; border:1.5px solid ${(!showCompletedOnly && fabricStepFilter === 'not_yet') ? '#475569' : '#cbd5e1'}; background:${(!showCompletedOnly && fabricStepFilter === 'not_yet') ? '#475569' : '#f8fafc'}; color:${(!showCompletedOnly && fabricStepFilter === 'not_yet') ? '#ffffff' : '#334155'};">
                            1. Not yet (${fabricNotYetCount})
                        </button>
                        <span style="color:#94a3b8; font-weight:900; font-size:13px;">→</span>
                        <button type="button" data-ws-fabric-step="ordered" style="cursor:pointer; padding:9px 15px; border-radius:8px; font-size:13.5px; font-weight:800; border:1.5px solid ${(!showCompletedOnly && fabricStepFilter === 'ordered') ? '#d97706' : '#fcd34d'}; background:${(!showCompletedOnly && fabricStepFilter === 'ordered') ? '#d97706' : '#fffbeb'}; color:${(!showCompletedOnly && fabricStepFilter === 'ordered') ? '#ffffff' : '#b45309'};">
                            2. 📦 Ordered (${fabricOrderedCount})
                        </button>
                        <span style="color:#94a3b8; font-weight:900; font-size:13px;">→</span>
                        <button type="button" data-ws-stage-view="completed" style="cursor:pointer; padding:9px 15px; border-radius:8px; font-size:13.5px; font-weight:800; border:1.5px solid ${showCompletedOnly ? '#059669' : '#86efac'}; background:${showCompletedOnly ? '#059669' : '#ecfdf5'}; color:${showCompletedOnly ? '#ffffff' : '#047857'};">
                            3. ✅ Completed (${completedToRender.length})
                        </button>
                    ` : `
                        <button type="button" data-ws-stage-view="active" style="cursor:pointer; padding:9px 18px; border-radius:8px; font-size:14px; font-weight:800; border:1.5px solid ${!showCompletedOnly ? '#2563eb' : '#cbd5e1'}; background:${!showCompletedOnly ? '#2563eb' : '#f8fafc'}; color:${!showCompletedOnly ? '#ffffff' : '#1e40af'};">
                            ${stIcon} ${t(`Active ${stageKey} Queue`, '현재 작업 리스트')} (${activeToRender.length})
                        </button>
                        <button type="button" data-ws-stage-view="completed" style="cursor:pointer; padding:9px 18px; border-radius:8px; font-size:14px; font-weight:800; border:1.5px solid ${showCompletedOnly ? '#059669' : '#cbd5e1'}; background:${showCompletedOnly ? '#059669' : '#f8fafc'}; color:${showCompletedOnly ? '#ffffff' : '#047857'};">
                            ✅ ${t(`Completed ${stageKey} History`, '완료된 작업 공간')} (${completedToRender.length})
                        </button>
                    `}
                </div>
                <span style="font-size:12.5px; color:#64748b;">
                    ${isFabricStage
                        ? (!showCompletedOnly
                            ? t('3-Step Fabric Process: Not yet → Ordered → Completed', '원단 3단계 공정: Not yet → Ordered → Completed 순서로 진행됩니다.')
                            : t('Showing Completed Fabric works only · Click [↩ Restore to Fabric] to return a job to Ordered.', '완료된 Fabric 작업만 표시 중 · [↩ 작업으로 복귀] 클릭 시 Ordered 상태로 되돌아갑니다.'))
                        : (!showCompletedOnly
                            ? t(`Showing active ${stObj.label} queue only · Switch to [Completed ${stageKey} History] to review or restore completed works.`, '현재 작업해야 할 리스트만 표시 중 · 실수로 완료했거나 지난 작업을 확인하려면 [완료된 작업 공간]을 클릭하세요.')
                            : t(`Showing completed ${stObj.label} works only · Click [↩ Restore to ${stageKey}] to return a job to active work.`, '완료된 작업만 표시 중 · 행 클릭 시 작업지시서 열람, [↩ 작업으로 복귀] 클릭 시 현재 작업 리스트로 복구됩니다.'))}
                </span>
            </div>
        `;

        const stageSubNoteHtml = stageKey === 'Fabric'
            ? t(
                `3-Step Workflow: [Not yet] → click [📦 Ordered] → click [✓ Complete Fabric] to finish and move to Completed.`,
                `3단계 공정: [Not yet] → [📦 Ordered] 클릭 → 원단 완료 시 [✓ Complete Fabric] 클릭하여 Completed로 이동합니다.`
            )
            : (stageKey === 'Cutting'
                ? t(
                    `Showing ${activeToRender.length} work order(s) in 2. Cutting. Clicking [Complete Cutting] moves the job directly to 3. Coating.`,
                    `현재 2. Cutting 배정 ${activeToRender.length}건 · [Complete Cutting] 클릭 시 3. Coating 공정으로 이동하며 [완료된 작업 공간]에서 언제든 복구할 수 있습니다.`
                )
                : (stageKey === 'Coating'
                    ? t(
                        `Showing ${activeToRender.length} work order(s) in 3. Coating. Moves to 4. Assemble once both Coating and 1. Fabric are completed.`,
                        `현재 3. Coating 배정 ${activeToRender.length}건 · 도장 완료 시 1. Fabric(원단)도 함께 완료된 작업만 4. Assemble로 진입합니다.`
                    )
                    : t(
                        `Showing ${activeToRender.length} active work order(s) in ${stObj.label}. Completed works can be restored from [Completed ${stageKey} History].`,
                        `현재 이 공정에 배정된 작업지시서 ${activeToRender.length}건 · 실수로 완료한 작업은 [완료된 작업 공간]에서 즉시 복귀시킬 수 있습니다.`
                    )));

        return `
            ${renderStageProductBarHtml(stageKey, showCompletedOnly ? completedUnfiltered : activeUnfiltered, allJobs, stageBottomToggleHtml)}

            ${!showCompletedOnly ? `
                <div style="background:${stObj.bg};border:1px solid ${stObj.color};border-radius:8px;padding:12px 16px;margin-bottom:12px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
                    <div>
                        <h3 style="font-size:16px;font-weight:800;color:#0f172a;">${stIcon} ${stObj.label} — ${isFabricStage ? (fabricStepFilter === 'not_yet' ? 'Not yet' : (fabricStepFilter === 'ordered' ? 'Ordered' : t('Active Work Queue (Not yet / Ordered)', '현재 작업 리스트 (Not yet / Ordered)'))) : t('Active Work Queue', '현재 작업 리스트')} (${activeDisplayedJobs.length})</h3>
                        <p style="font-size:12.5px;color:#334155;margin-top:2px;">${stageSubNoteHtml}</p>
                    </div>
                    <div style="font-size:12.5px;font-weight:800;color:${stObj.color};display:flex;flex-direction:column;align-items:flex-end;gap:4px;">
                        <span>${nextStage ? `${t('Next Stage:', '다음 이동 공정:')} ${nextStage}${stageKey === 'Coating' ? t(' (Requires Fabric Done)', ' (원단 완료 필수)') : ''}` : t('Final Dispatch Stage', '최종 출고(Dispatch) 단계')}</span>
                    </div>
                </div>
                <div class="table-container" style="margin-bottom:16px;">
                    ${renderJobsTable(activeDisplayedJobs, workerOptions)}
                </div>
            ` : `
                <div style="border:1.5px solid #86efac; border-radius:10px; overflow:hidden; background:#ffffff; box-shadow:0 1px 3px rgba(15,23,42,0.05);">
                    <div style="background:#ecfdf5; border-bottom:1px solid #86efac; padding:12px 16px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
                        <div>
                            <strong style="font-size:15px; font-weight:800; color:#065f46;">✅ ${t(`Completed ${stObj.label} Works (Past History & Restore)`, `완료된 ${stObj.label} 작업 공간 (지난 작업 확인 및 작업 복귀)`)} (${completedToRender.length})</strong>
                            <div style="font-size:12px; color:#047857; margin-top:2px;">
                                ${t(`Click any completed job to review its Work Direction, or click [↩ Restore to ${stageKey}] to return it to active work.`, '지난 완료 작업의 행을 클릭해 작업지시서를 다시 확인하거나, 실수로 완료한 경우 [↩ 작업으로 복귀] 버튼으로 진행 중 목록으로 되돌릴 수 있습니다.')}
                            </div>
                        </div>
                    </div>
                    ${renderCompletedStageTable(stageKey, completedToRender, allOrders)}
                </div>
            `}
        `;
    }

    function resolveJobSystemAndSpec(job, allOrders) {
        const cleanOrderBase = String(job.order_no || '').replace(/-#\d+$/, '');
        const matchedOrd = (allOrders || []).find(o =>
            (job.order_id && o.id === job.order_id) ||
            (job.sales_no && (o.sales_no === job.sales_no || o.order_no === job.sales_no)) ||
            (cleanOrderBase && (o.order_no === cleanOrderBase || o.sales_no === cleanOrderBase))
        ) || null;
        const matchedItem = (matchedOrd && Array.isArray(matchedOrd.items) && matchedOrd.items.length > 0)
            ? (matchedOrd.items[job.item_index ?? 0] || matchedOrd.items[0])
            : null;

        let sysName = String(job.product_model || matchedItem?.product_model || matchedOrd?.product_model || '').trim();
        if (!sysName) {
            const fallbackMap = {
                FAA: 'TITAN - OPEN',
                OZTECH: 'OZTECH SYSTEM',
                TruScreen: 'TRUSCREEN',
                Genius: 'GENIUS',
                WA: 'WINDOW AWNING',
                Louvre: 'GRAND LOUVRE'
            };
            sysName = fallbackMap[job.product_code] || String(job.product_code || 'SYSTEM');
        }
        // Clean redundant "+N more" from multi-item parent order fallback if present
        sysName = sysName.replace(/\s*\(\+\d+\s*more\)/i, '').trim();

        const extraSizeLines = [
            job.overhang_summary || matchedItem?.overhang_summary || '',
            job.height_summary || matchedItem?.height_summary || ''
        ].filter(Boolean);

        return { sysName, extraSizeLines };
    }

    function formatWorkBoardColor(rawColor) {
        return String(rawColor || '-')
            .replace(/^Frame\s*:\s*/i, '')
            .replace(/\bFrame\s+Only\s*\/?\s*/gi, '')
            .replace(/\bFrame\b\s*/gi, '')
            .replace(/\s*\(\s*[+\-]?\s*[\d.]+\s*%\s*\)/g, '')
            .replace(/\s*\(\s*Included\s*\)/gi, '')
            .replace(/\s{2,}/g, ' ')
            .replace(/^\s*\/\s*/, '')
            .trim() || '-';
    }

    function formatWorkBoardFabric(rawFabric) {
        const cleaned = String(rawFabric || '-')
            .replace(/^\[[^\]]+\]\s*/g, '')
            .replace(/\s*\(\s*[+\-]?\s*\$[\d,.]+[^)]*\)/gi, '')
            .replace(/\s*\(\s*Included\s*\)/gi, '')
            .replace(/\s*[+\-]?\$\s*[\d,.]+(?:\s*\/\s*[a-zA-Z0-9²]+)?/g, '')
            .replace(/\s{2,}/g, ' ')
            .trim();
        if (!cleaned || /^no fabric/i.test(cleaned) || /louvre blades/i.test(cleaned)) {
            return '-';
        }
        return cleaned;
    }

    function formatWorkBoardOperating(rawMotor) {
        const s = String(rawMotor || '').toLowerCase();
        if (s.includes('spring')) return 'Spring';
        if (s.includes('manual') || s.includes('crank') || s.includes('gear')) return 'Manual';
        return 'Motorised';
    }

    const STAGE_PROGRESS_STEPS = [
        { key: 'fabric',   label: 'Fabric',   color: '#126d7c' },
        { key: 'cutting',  label: 'Cutting',  color: '#124f82' },
        { key: 'coating',  label: 'Coating',  color: '#a842c8' },
        { key: 'assemble', label: 'Assemble', color: '#8ac926' },
        { key: 'invoice',  label: 'Invoice',  color: '#4a76a8' }
    ];

    function findLinkedOrderForJob(job, allOrders) {
        if (!job || !Array.isArray(allOrders)) return null;
        const cleanOrderBase = String(job.order_no || '').replace(/-#\d+$/, '');
        return allOrders.find(o =>
            (job.order_id && o.id === job.order_id) ||
            (job.sales_no && (o.sales_no === job.sales_no || o.order_no === job.sales_no)) ||
            (cleanOrderBase && (o.order_no === cleanOrderBase || o.sales_no === cleanOrderBase))
        ) || null;
    }

    function resolveJobStageCompletionFlags(job, linkedOrder) {
        const activeStages = resolveJobActiveStages(job);
        const cur = String(job.current_stage || job.stage || '');
        const isDispatched = isJobDispatched(job) || cur === 'Completed';
        const isPostCoating = ['Assemble', 'Packing', 'Dispatch', 'Completed'].includes(cur) || isDispatched;
        const isPostAssemble = ['Packing', 'Dispatch', 'Completed'].includes(cur) || isDispatched;
        const isLouvre = String(job.product_code || '') === 'Louvre';

        const fabricDone = job.fabric_completed === true
            || (!isLouvre && job.fabric_completed !== false && !activeStages.includes('Fabric') && isPostCoating);
        const cuttingDone = job.cutting_completed === true
            || (job.cutting_completed !== false && !activeStages.includes('Cutting') && (activeStages.includes('Coating') || job.coating_completed === true || cur === 'Coating' || isPostCoating));
        const coatingDone = job.coating_completed === true
            || (job.coating_completed !== false && !activeStages.includes('Cutting') && !activeStages.includes('Coating') && isPostCoating);
        const assembleDone = job.assemble_completed === true
            || (job.assemble_completed !== false && !activeStages.includes('Assemble') && isPostAssemble);

        const docUpper = String(linkedOrder?.doc_type || '').trim().toUpperCase();
        const invoiceDone = docUpper === 'INVOICE'
            || (Boolean(linkedOrder?.invoice_date) && String(linkedOrder.invoice_date).trim() !== '' && String(linkedOrder.invoice_date).trim() !== '-');

        return {
            fabric: fabricDone,
            fabricOrdered: !fabricDone && resolveFabricStepStatus(job) === 'ordered',
            cutting: cuttingDone,
            coating: coatingDone,
            assemble: assembleDone,
            invoice: invoiceDone
        };
    }

    function renderStageProgressBoxesHtml(job, linkedOrder) {
        const flags = resolveJobStageCompletionFlags(job, linkedOrder);
        const boxesHtml = STAGE_PROGRESS_STEPS.map((step, idx) => {
            const isDone = Boolean(flags[step.key]);
            const isFabricOrdered = step.key === 'fabric' && !isDone && Boolean(flags.fabricOrdered);
            const fillBg = isDone
                ? step.color
                : (isFabricOrdered ? `linear-gradient(135deg, #f59e0b 50%, #fef3c7 50%)` : 'transparent');
            const tipText = isFabricOrdered
                ? 'Fabric: Ordered (In Progress)'
                : `${step.label}: ${isDone ? 'Completed' : (step.key === 'fabric' ? 'Not yet' : 'Pending')}`;
            return `<span title="${escapeHtml(tipText)}" style="display:inline-flex; align-items:center; justify-content:center; width:19px; height:19px; box-sizing:border-box; border:1px solid ${isFabricOrdered ? '#d97706' : '#94a3b8'}; background:#ffffff; padding:1.5px; ${idx > 0 ? 'margin-left:-1px;' : ''}"><span style="display:block; width:100%; height:100%; background:${fillBg};"></span></span>`;
        }).join('');
        return `<div class="erp-stage-progress-bar" style="display:inline-flex; align-items:center; vertical-align:middle;">${boxesHtml}</div>`;
    }

    function renderStageLegendHtml() {
        return `
            <div style="display:inline-flex; align-items:center; gap:14px; flex-wrap:wrap; font-size:12px; font-weight:700; color:#334155;">
                ${STAGE_PROGRESS_STEPS.map(step => `
                    <span style="display:inline-flex; align-items:center; gap:5px; white-space:nowrap;">
                        <span style="display:inline-block; width:14px; height:14px; background:${step.color}; border-radius:2px; box-shadow:inset 0 0 0 1px rgba(15,23,42,0.12);"></span>
                        <span>${step.label}</span>
                    </span>
                `).join('')}
            </div>
        `;
    }

    function renderJobsTable(jobs) {
        if (!jobs || jobs.length === 0) {
            return `<div class="empty-state"><p style="font-size:14px;">${t('No work orders found.', '해당 공정 조건에 맞는 작업지시서가 없습니다.')}</p></div>`;
        }
        const allOrders = (window.ERPState && typeof window.ERPState.getOrders === 'function')
            ? window.ERPState.getOrders()
            : [];
        const isBoardOverview = activeSubTab === 'board';
        const isFabricTab = activeSubTab === 'Fabric';

        return `
            <table class="erp-table" style="font-size:14px;">
                <thead>
                    <tr style="font-size:13.5px;">
                        <th style="padding:11px 14px;">${t('Job No', '작업번호 (Job No)')}</th>
                        <th style="padding:11px 14px;">${t('Customer', '고객사 (Customer)')}</th>
                        <th style="padding:11px 14px;">${t('System / Model', '시스템 종류 (System)')}</th>
                        <th style="padding:11px 14px;">${t('Size (W × Drop)', '사이즈 (W × Drop)')}</th>
                        <th style="padding:11px 14px;">${t('Color', '컬러 (Color)')}</th>
                        <th style="padding:11px 14px;">${t('Fabric', '원단 (Fabric)')}</th>
                        ${!isFabricTab ? `<th style="padding:11px 14px;">${t('Operating', '구동방식 (Operating)')}</th>` : ''}
                        ${isFabricTab ? `<th style="padding:11px 14px;">${t('Fabric Status', '원단 진행상태')}</th>` : ''}
                        ${isBoardOverview ? `<th style="padding:11px 14px;">${t('Stage', 'Stage')}</th>` : ''}
                        <th style="padding:11px 14px; text-align:center;">${t('Issue Status', '이슈 상태')}</th>
                        ${!isBoardOverview ? `<th class="text-right" style="padding:11px 14px;">${t('Stage Control', '공정 제어')}</th>` : ''}
                    </tr>
                </thead>
                <tbody>
                    ${jobs.map(job => {
                        const activeStages = resolveJobActiveStages(job);
                        const fabricStep = isFabricTab ? resolveFabricStepStatus(job) : 'not_yet';
                        let nextActionLabel = null;
                        let fromStageAttr = '';

                        if (!isBoardOverview) {
                            if (activeSubTab === 'Fabric') {
                                fromStageAttr = 'Fabric';
                                const willEnterAssemble = Boolean(job.coating_completed) && !activeStages.includes('Cutting') && !activeStages.includes('Coating');
                                nextActionLabel = willEnterAssemble
                                    ? t('Complete Fabric → Assemble', 'Fabric 완료 → Assemble')
                                    : t('Complete Fabric', 'Fabric 완료');
                            } else if (activeSubTab === 'Cutting') {
                                fromStageAttr = 'Cutting';
                                nextActionLabel = t('Complete Cutting → Coating', 'Complete Cutting → Coating');
                            } else if (activeSubTab === 'Coating') {
                                fromStageAttr = 'Coating';
                                nextActionLabel = activeStages.includes('Fabric')
                                    ? t('Complete Coating (Await Fabric)', 'Coating 완료 (원단 대기)')
                                    : t('Complete Coating → Assemble', 'Coating 완료 → Assemble');
                            } else if (activeSubTab === 'Assemble') {
                                fromStageAttr = 'Assemble';
                                nextActionLabel = t('Complete Assemble → Packing', 'Assemble 완료 → Packing');
                            } else if (activeSubTab === 'Packing') {
                                fromStageAttr = 'Packing';
                                nextActionLabel = t('Complete Packing → Dispatch', 'Packing 완료 → Dispatch');
                            } else if (activeSubTab === 'Dispatch') {
                                fromStageAttr = 'Dispatch';
                                nextActionLabel = t('Complete Dispatch', 'Dispatch 완료');
                            }
                        }

                        const { sysName, extraSizeLines } = resolveJobSystemAndSpec(job, allOrders);
                        const linkedOrder = isBoardOverview ? findLinkedOrderForJob(job, allOrders) : null;
                        const cleanColor = formatWorkBoardColor(job.frame_color);
                        const cleanFabric = formatWorkBoardFabric(job.fabric_spec);
                        const cleanOperating = formatWorkBoardOperating(job.motor_type);
                        const rowBgStyle = job.has_issue
                            ? 'background:#fef2f2;'
                            : (isFabricTab && fabricStep === 'ordered' ? 'background:#fffbeb;' : '');

                        const fabricStatusCellHtml = isFabricTab ? `
                            <td style="padding:12px 14px; white-space:nowrap;">
                                ${fabricStep === 'ordered' ? `
                                    <span title="${job.fabric_ordered_at ? escapeHtml('Ordered: ' + job.fabric_ordered_at) : 'Ordered'}" style="display:inline-flex; align-items:center; gap:5px; background:#fef3c7; color:#b45309; border:1.5px solid #f59e0b; padding:4px 10px; border-radius:99px; font-size:12.5px; font-weight:800;">
                                        📦 Ordered
                                    </span>
                                ` : `
                                    <span style="display:inline-flex; align-items:center; gap:5px; background:#f1f5f9; color:#475569; border:1px solid #cbd5e1; padding:4px 10px; border-radius:99px; font-size:12.5px; font-weight:800;">
                                        ● Not yet
                                    </span>
                                `}
                            </td>
                        ` : '';

                        const stageControlButtonsHtml = (() => {
                            if (isBoardOverview) return '';
                            if (isFabricTab) {
                                if (fabricStep === 'not_yet') {
                                    return `
                                        <button type="button" class="btn" data-ws-action="fabric-order" data-job-id="${job.id}" style="padding:6px 12px; font-size:13px; font-weight:800; white-space:nowrap; background:#d97706 !important; border:1px solid #b45309 !important; color:#ffffff !important; border-radius:99px; cursor:pointer; box-shadow:0 1px 3px rgba(180,83,9,0.25);">
                                            📦 ${t('Mark Ordered', 'Ordered 처리')}
                                        </button>
                                    `;
                                }
                                return `
                                    <button type="button" class="btn-mini" data-ws-action="fabric-unorder" data-job-id="${job.id}" title="${t('Revert status back to Not yet', 'Not yet 상태로 되돌리기')}" aria-label="Revert to Not yet" style="width:32px; height:32px; padding:0; display:inline-flex; align-items:center; justify-content:center; border-radius:99px; font-size:15px; font-weight:800; line-height:1; background:#f8fafc; color:#475569; border:1px solid #cbd5e1; cursor:pointer;">
                                        ↩
                                    </button>
                                    <button type="button" class="btn" data-ws-action="next" data-job-id="${job.id}" data-from-stage="Fabric" style="padding:6px 12px; font-size:13px; font-weight:800; white-space:nowrap; background:#059669 !important; border:1px solid #047857 !important; color:#ffffff !important; border-radius:99px; cursor:pointer; box-shadow:0 1px 3px rgba(4,120,87,0.25);">
                                        ✓ ${nextActionLabel}
                                    </button>
                                `;
                            }
                            if (nextActionLabel) {
                                return `
                                    <button type="button" class="btn btn-primary" data-ws-action="next" data-job-id="${job.id}" data-from-stage="${fromStageAttr}" style="padding:6px 12px; font-size:13px; font-weight:800; white-space:nowrap;">
                                        ✓ ${nextActionLabel}
                                    </button>
                                `;
                            }
                            return '';
                        })();

                        return `
                            <tr class="ws-job-row" data-job-id="${job.id}" title="${t('Click to open Work Direction', '클릭하면 작업지시서(Work Direction)가 열립니다')}" style="cursor:pointer; ${rowBgStyle}">
                                <td style="padding:12px 14px; white-space:nowrap;">
                                    ${renderJobNoBadgeHtml(job)}
                                </td>
                                <td class="primary-cell" style="padding:12px 14px; white-space:nowrap;">
                                    <strong style="font-size:15px; color:#0f172a; display:block;">${escapeHtml(job.customer_name)}</strong>
                                    <span style="font-size:13px; color:#64748b;">Due: ${escapeHtml(job.due_date || '-')}</span>
                                </td>
                                <td style="padding:12px 14px;">
                                    <div style="display:flex; align-items:center; gap:7px; flex-wrap:wrap;">
                                        <span class="badge" style="background:#dbeafe; color:#1e40af; font-weight:800; font-size:12px; padding:3px 8px;">${escapeHtml(job.product_code)}</span>
                                        <strong style="font-size:14.5px; font-weight:800; color:#0f172a;">${escapeHtml(sysName)}</strong>
                                    </div>
                                </td>
                                <td style="padding:12px 14px; white-space:nowrap;">
                                    <div style="font-family:'Consolas',monospace; font-weight:800; font-size:15px; color:#0f172a;">
                                        ${job.width_mm} × ${job.drop_mm} mm
                                    </div>
                                    ${extraSizeLines.map(ln => `<div style="font-size:12.5px; font-weight:700; color:#0369a1; margin-top:2px;">${escapeHtml(ln)}</div>`).join('')}
                                </td>
                                <td style="padding:12px 14px;">
                                    <div style="font-size:14px; font-weight:700; color:#1e293b;">${escapeHtml(cleanColor)}</div>
                                </td>
                                <td style="padding:12px 14px;">
                                    <div style="font-size:14px; font-weight:700; color:#334155;">${escapeHtml(cleanFabric)}</div>
                                </td>
                                ${!isFabricTab ? `
                                <td style="padding:12px 14px; white-space:nowrap;">
                                    <span style="font-size:13.5px; font-weight:800; color:#0284c7;">${escapeHtml(cleanOperating)}</span>
                                </td>
                                ` : ''}
                                ${fabricStatusCellHtml}
                                ${isBoardOverview ? `
                                <td style="padding:12px 14px; white-space:nowrap;">
                                    ${renderStageProgressBoxesHtml(job, linkedOrder)}
                                </td>
                                ` : ''}
                                <td style="padding:12px 14px; white-space:nowrap; text-align:center;">
                                    <button type="button" data-ws-action="issue" data-job-id="${job.id}" title="${job.has_issue ? t('Issue active — Click to view reason or resolve', '이슈 발생 — 클릭하여 이슈 사유 확인 및 해결') : t('Normal — Click to register an issue', '정상 진행 — 클릭하여 작업 이슈 등록')}" aria-label="${job.has_issue ? 'Issue active' : 'Normal - Register issue'}" style="display:inline-flex; align-items:center; justify-content:center; width:30px; height:30px; padding:0; border-radius:99px; cursor:pointer; transition:transform 0.15s ease, box-shadow 0.15s ease; ${job.has_issue ? 'background:#fee2e2; border:1.5px solid #dc2626; color:#dc2626; box-shadow:0 0 0 3px rgba(220,38,38,0.14); font-size:14px;' : 'background:#ecfdf5; border:1.5px solid #a7f3d0;'}">
                                        ${job.has_issue
                                            ? '⚠️'
                                            : '<span style="display:inline-block; width:12px; height:12px; border-radius:50%; background:#10b981; box-shadow:0 0 0 2px rgba(16,185,129,0.2);"></span>'}
                                    </button>
                                </td>
                                ${!isBoardOverview ? `
                                <td class="text-right" style="padding:12px 14px; white-space:nowrap;">
                                    <div style="display:inline-flex; gap:6px; align-items:center; justify-content:flex-end; flex-wrap:nowrap;">
                                        ${stageControlButtonsHtml}
                                    </div>
                                </td>
                                ` : ''}
                            </tr>
                        `;
                    }).join('')}
                </tbody>
            </table>
        `;
    }

    // ------------------------------------------------------------
    // Printable Job Sheet Modal (Official 5-Page GSWORLD Work Direction)
    // ------------------------------------------------------------
    function renderJobSheetModal(job) {
        if (!job) return '';
        const cleanEngWorker = String(job.assigned_worker || '-').replace(/\s*\([가-힣\s]+\)/g, '').trim() || '-';
        return `
            <div class="modal-backdrop" id="wsJobSheetModal" style="z-index:1100;">
                <div class="modal modal-xl" style="max-width:1120px;max-height:92vh;overflow-y:auto;">
                    <div class="modal-header" style="background:#0f172a;color:#fff;">
                        <div class="modal-title-wrap">
                            <h3 style="color:#fff;">WORK DIRECTION / FACTORY JOB SHEET</h3>
                            <span class="card-id-pill" style="background:#3b82f6;color:#fff;">${escapeHtml(job.job_no)}</span>
                        </div>
                        <button type="button" class="btn-close" id="wsCloseJobSheet" style="color:#fff;font-size:18px;font-weight:800;">✕</button>
                    </div>
                    <div class="modal-body" id="wsWorkDirectionMount" style="padding:14px 18px;overflow-y:auto;">
                        <!-- Mounted dynamically by window.ERPWorkDirection -->
                    </div>
                    <div class="modal-footer-full" style="padding:10px 18px;border-top:1px solid #e2e8f0;display:flex;justify-content:space-between;align-items:center;">
                        <span style="font-size:12px;color:#059669;font-weight:700;">✓ Current Stage: ${escapeHtml(resolveJobActiveStages(job).join(' & '))} · Worker: ${escapeHtml(cleanEngWorker)}</span>
                        <div style="display:flex;gap:8px;">
                            <button type="button" class="btn btn-secondary" id="wsPrintJobSheet">🖨️ Print All 5 Pages</button>
                            <button type="button" class="btn btn-primary" id="wsCloseJobSheetBtn">Close</button>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }

    // ------------------------------------------------------------
    // Issue Registration Modal
    // ------------------------------------------------------------
    function renderIssueModal(job) {
        if (!job) return '';
        const presets = getIssuePresets();
        const hist = Array.isArray(job.stage_history) ? job.stage_history : [];
        let lastIssueMeta = '';
        for (let i = hist.length - 1; i >= 0; i--) {
            if (String(hist[i]?.note || '').includes('[ISSUE FLAGGED]')) {
                lastIssueMeta = `${hist[i].time || hist[i].timestamp || ''}${hist[i].worker ? ` · ${hist[i].worker}` : ''}`;
                break;
            }
        }
        return `
            <div class="modal-backdrop" id="wsIssueModal" style="z-index:1100;">
                <div class="modal" style="max-width:540px;">
                    <div class="modal-header" style="background:${job.has_issue ? '#dc2626' : '#fef2f2'};border-bottom:1px solid ${job.has_issue ? '#991b1b' : '#fecaca'};">
                        <h3 style="color:${job.has_issue ? '#ffffff' : '#991b1b'};">⚠️ ${t('Issue Details & Management', '작업 이슈 사유 확인 / 관리')} (${escapeHtml(job.job_no)})</h3>
                        <button type="button" class="btn-close" id="wsCloseIssueModal" style="${job.has_issue ? 'color:#ffffff;' : ''}">✕</button>
                    </div>
                    <div class="modal-body" style="display:flex;flex-direction:column;gap:12px;">
                        <div style="font-size:13px;color:#334155;">
                            <strong>${escapeHtml(job.customer_name)}</strong> · ${escapeHtml(job.product_code)} (${job.width_mm} × ${job.drop_mm} mm)
                            <br><span style="color:#64748b;font-size:12px;">${t('Registered issues appear immediately on the Dashboard urgent alert panel.', '등록된 이슈는 대시보드(Dashboard) 긴급 알림 패널에 즉시 표시됩니다.')}</span>
                        </div>
                        ${job.has_issue && job.issue_description ? `
                            <div style="background:#fef2f2; border:1.5px solid #ef4444; border-radius:8px; padding:12px 14px;">
                                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:6px;">
                                    <strong style="font-size:13px; color:#b91c1c;">🚨 ${t('Current Issue Reason', '현재 등록된 이슈 사유')}</strong>
                                    ${lastIssueMeta ? `<span style="font-size:11.5px; color:#7f1d1d;">${escapeHtml(lastIssueMeta)}</span>` : ''}
                                </div>
                                <div style="font-size:14.5px; font-weight:800; color:#7f1d1d; white-space:pre-wrap; line-height:1.45;">${escapeHtml(job.issue_description)}</div>
                            </div>
                        ` : ''}
                        <div>
                            <label style="font-size:12px;font-weight:700;color:#475569;display:block;margin-bottom:6px;">${t('Quick Issue Presets', '빠른 이슈 유형 선택 (Quick Presets)')}</label>
                            <div style="display:flex;flex-direction:column;gap:5px;">
                                ${presets.map(preset => `
                                    <button type="button" class="btn-mini ws-issue-preset" data-preset="${escapeHtml(preset)}" style="text-align:left;padding:6px 10px;">
                                        + ${escapeHtml(preset)}
                                    </button>
                                `).join('')}
                            </div>
                        </div>
                        <div>
                            <label style="font-size:12px;font-weight:700;color:#475569;display:block;margin-bottom:4px;">${job.has_issue ? t('Edit Issue Reason', '이슈 사유 수정') : t('Issue Reason', '이슈 사유 입력')}</label>
                            <textarea id="wsIssueTextarea" rows="3" style="width:100%;padding:8px;border:1px solid #cbd5e1;border-radius:6px;font-size:13.5px;" placeholder="${t('Describe production delay or defect details...', '발생한 작업 지연 사유 또는 불량 내용을 입력하세요...')}">${escapeHtml(job.issue_description || '')}</textarea>
                        </div>
                        <div style="display:flex;justify-content:space-between;gap:8px;margin-top:6px;">
                            ${job.has_issue ? `
                                <button type="button" class="btn btn-secondary" id="wsBtnResolveIssueModal" data-job-id="${job.id}" style="background:#dcfce7;color:#166534;border-color:#86efac;font-weight:800;">
                                    ✓ ${t('Resolve Issue', '이슈 해결 완료 (Resolve)')}
                                </button>
                            ` : '<span></span>'}
                            <div style="display:flex;gap:8px;">
                                <button type="button" class="btn btn-secondary" id="wsCancelIssueModal">${t('Cancel', '취소')}</button>
                                <button type="button" class="btn btn-primary" id="wsSaveIssueModal" data-job-id="${job.id}" style="background:#dc2626;font-weight:800;">
                                    ${t('Save Issue', '이슈 저장')}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }

    // ------------------------------------------------------------
    // Event Binding
    // ------------------------------------------------------------
    function bindWorkStatusEvents(container) {
        container.querySelectorAll('[data-ws-tab]').forEach(btn => {
            btn.addEventListener('click', () => {
                const nextTab = btn.getAttribute('data-ws-tab');
                if (nextTab) setSubTab(nextTab);
            });
        });

        container.querySelectorAll('[data-ws-product]').forEach(btn => {
            btn.addEventListener('click', () => {
                const chosenProd = btn.getAttribute('data-ws-product') || 'ALL';
                productFilter = (chosenProd !== 'ALL' && productFilter === chosenProd) ? 'ALL' : chosenProd;
                render();
            });
        });

        container.querySelectorAll('.ws-btn-sort-product').forEach(btn => {
            btn.addEventListener('click', () => {
                sortByProduct = !sortByProduct;
                render();
            });
        });

        container.querySelectorAll('[data-ws-stage-view]').forEach(btn => {
            btn.addEventListener('click', () => {
                const nextView = btn.getAttribute('data-ws-stage-view');
                stageSubView = (nextView === 'completed' || nextView === 'pending') ? nextView : 'active';
                render();
            });
        });

        container.querySelectorAll('[data-ws-fabric-step]').forEach(btn => {
            btn.addEventListener('click', () => {
                const step = btn.getAttribute('data-ws-fabric-step') || 'all';
                stageSubView = 'active';
                fabricStepFilter = ['all', 'not_yet', 'ordered'].includes(step) ? step : 'all';
                render();
            });
        });

        container.querySelectorAll('[data-ws-assemble-filter]').forEach(btn => {
            btn.addEventListener('click', () => {
                assemblePendingFilter = btn.getAttribute('data-ws-assemble-filter') || 'all';
                render();
            });
        });

        const searchEl = container.querySelector('#wsSearchInput');
        if (searchEl) {
            searchEl.addEventListener('input', (e) => {
                searchQuery = e.target.value;
                render();
                const newInput = container.querySelector('#wsSearchInput');
                if (newInput) {
                    newInput.focus();
                    newInput.setSelectionRange(searchQuery.length, searchQuery.length);
                }
            });
        }

        const prodEl = container.querySelector('#wsProductFilter');
        if (prodEl) {
            prodEl.addEventListener('change', (e) => {
                productFilter = e.target.value;
                render();
            });
        }

        const btnIssues = container.querySelector('#wsBtnToggleIssues');
        if (btnIssues) {
            btnIssues.addEventListener('click', () => {
                issueOnlyFilter = !issueOnlyFilter;
                render();
            });
        }

        container.querySelectorAll('.ws-stage-select').forEach(sel => {
            sel.addEventListener('change', (e) => {
                const jobId = sel.getAttribute('data-job-id');
                moveStage(jobId, e.target.value);
            });
        });

        container.querySelectorAll('.ws-worker-select').forEach(sel => {
            sel.addEventListener('change', (e) => {
                const jobId = sel.getAttribute('data-job-id');
                assignWorker(jobId, e.target.value);
            });
        });

        const btnUndoLast = container.querySelector('#wsBtnUndoLastStage');
        if (btnUndoLast) {
            btnUndoLast.addEventListener('click', () => {
                undoLastStageChange();
            });
        }

        const btnDismissUndo = container.querySelector('#wsBtnDismissUndo');
        if (btnDismissUndo) {
            btnDismissUndo.addEventListener('click', () => {
                lastStageChangeSnapshot = null;
                render();
            });
        }

        container.querySelectorAll('.ws-job-row').forEach(row => {
            row.addEventListener('click', (e) => {
                if (e.target.closest('button, select, input, a, [data-ws-action]')) return;
                const jobId = row.getAttribute('data-job-id');
                if (jobId) {
                    openJobSheet(jobId);
                }
            });
        });

        container.querySelectorAll('[data-ws-action]').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                const action = btn.getAttribute('data-ws-action');
                const jobId = btn.getAttribute('data-job-id');
                const fromStage = btn.getAttribute('data-from-stage') || null;
                const targetStage = btn.getAttribute('data-target-stage') || null;
                if (action === 'next') moveStage(jobId, null, fromStage);
                else if (action === 'fabric-order') setFabricOrderedState(jobId, true);
                else if (action === 'fabric-unorder') setFabricOrderedState(jobId, false);
                else if (action === 'prev') prevStage(jobId, fromStage);
                else if (action === 'restore-completed-stage') restoreCompletedJobToStage(jobId, targetStage || activeSubTab);
                else if (action === 'restore-fabric') restoreJobToFabric(jobId);
                else if (action === 'restore-fc') moveStage(jobId, 'Fabric & Cutting');
                else if (action === 'restore-stage' && targetStage) moveStage(jobId, targetStage);
                else if (action === 'sheet') {
                    openJobSheet(jobId);
                } else if (action === 'issue') {
                    activeIssueJobId = jobId;
                    render();
                } else if (action === 'resolve') {
                    resolveIssue(jobId);
                }
            });
        });

        const closeSheet = container.querySelector('#wsCloseJobSheet');
        const closeSheetBtn = container.querySelector('#wsCloseJobSheetBtn');
        const printSheetBtn = container.querySelector('#wsPrintJobSheet');
        const wsMountEl = container.querySelector('#wsWorkDirectionMount');
        if (wsMountEl && activeJobSheetId && window.ERPWorkDirection) {
            const sheetJob = getJobs().find(j => j.id === activeJobSheetId || j.job_no === activeJobSheetId);
            const allOrders = (window.ERPState && typeof window.ERPState.getOrders === 'function') ? window.ERPState.getOrders() : [];
            const matchedOrder = sheetJob
                ? (allOrders.find(o => o.id === sheetJob.order_id || o.order_no === sheetJob.order_no || o.sales_no === sheetJob.sales_no) || null)
                : null;
            if (sheetJob) {
                window.ERPWorkDirection.mountWorkDirectionIntoContainer(wsMountEl, sheetJob, matchedOrder);
            }
            if (printSheetBtn && sheetJob) {
                printSheetBtn.addEventListener('click', () => {
                    window.ERPWorkDirection.printFullWorkDirection(sheetJob, matchedOrder);
                });
            }
        } else if (printSheetBtn) {
            printSheetBtn.addEventListener('click', () => { window.print(); });
        }
        if (closeSheet) closeSheet.addEventListener('click', () => { activeJobSheetId = null; render(); });
        if (closeSheetBtn) closeSheetBtn.addEventListener('click', () => { activeJobSheetId = null; render(); });

        const closeIssue = container.querySelector('#wsCloseIssueModal');
        const cancelIssue = container.querySelector('#wsCancelIssueModal');
        const saveIssueBtn = container.querySelector('#wsSaveIssueModal');
        const resolveIssueBtn = container.querySelector('#wsBtnResolveIssueModal');
        if (closeIssue) closeIssue.addEventListener('click', () => { activeIssueJobId = null; render(); });
        if (cancelIssue) cancelIssue.addEventListener('click', () => { activeIssueJobId = null; render(); });
        if (saveIssueBtn) {
            saveIssueBtn.addEventListener('click', () => {
                const jobId = saveIssueBtn.getAttribute('data-job-id');
                const txt = (container.querySelector('#wsIssueTextarea') || {}).value || '';
                saveIssue(jobId, txt);
            });
        }
        if (resolveIssueBtn) {
            resolveIssueBtn.addEventListener('click', () => {
                const jobId = resolveIssueBtn.getAttribute('data-job-id');
                resolveIssue(jobId);
            });
        }
        container.querySelectorAll('.ws-issue-preset').forEach(pBtn => {
            pBtn.addEventListener('click', () => {
                const ta = container.querySelector('#wsIssueTextarea');
                if (ta) ta.value = pBtn.getAttribute('data-preset');
            });
        });
    }

    function escapeHtml(str) {
        return String(str ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function openJobSheet(jobId) {
        if (!jobId) return;
        const sheetJob = getJobs().find(j => j.id === jobId || j.job_no === jobId);
        if (sheetJob && window.ERPWorkDirection && typeof window.ERPWorkDirection.openWorkDirectionInNewTab === 'function') {
            const allOrders = (window.ERPState && typeof window.ERPState.getOrders === 'function') ? window.ERPState.getOrders() : [];
            const matchedOrder = allOrders.find(o => o.id === sheetJob.order_id || o.order_no === sheetJob.order_no || o.sales_no === sheetJob.sales_no) || null;
            if (window.ERPWorkDirection.openWorkDirectionInNewTab(sheetJob, matchedOrder)) {
                return;
            }
        }
        activeJobSheetId = jobId;
        render();
    }

    function setSubTab(tabKey) {
        activeSubTab = tabKey || 'board';
        stageSubView = 'active';
        fabricStepFilter = 'all';
        try {
            window.history.replaceState(null, '', `workstatus.html?tab=${activeSubTab}`);
        } catch (_) {}
        render();
    }

    function init() {
        render();
    }

    window.WorkStatusModule = {
        init,
        render,
        setSubTab,
        switchSubTab: setSubTab,
        filterByStage: setSubTab,
        moveStage,
        prevStage,
        openJobSheet,
        saveIssue,
        resolveIssue,
        assignWorker,
        getJobs,
        STAGES
    };

    document.addEventListener('DOMContentLoaded', () => {
        try {
            const params = new URLSearchParams(window.location.search);
            const tabParam = params.get('tab');
            if (tabParam && ['board', ...STAGE_KEYS].includes(tabParam)) {
                activeSubTab = tabParam;
            }
        } catch (_) {}

        document.querySelectorAll('#navSubmenuWorkstatus .nav-subitem[data-ws-tab]').forEach(subLink => {
            subLink.addEventListener('click', (e) => {
                const targetTab = subLink.getAttribute('data-ws-tab');
                if (!targetTab) return;
                const wsContainer = document.getElementById('view-workstatus');
                if (wsContainer) {
                    e.preventDefault();
                    setSubTab(targetTab);
                }
            });
        });

        render();
        setTimeout(() => loadJobsFromSupabaseCloud(), 200);
    });

    window.addEventListener('erp-data-changed', (e) => {
        if (e && e.detail && e.detail.source === 'workstatus') return;
        render();
    });

    window.addEventListener('erp-language-changed', () => {
        render();
    });
})();
