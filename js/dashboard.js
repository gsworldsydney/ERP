// ============================================================
// GSWORLD TOTAL ERP SYSTEM - Visual Role-Aware Dashboard Module
// File: js/dashboard.js (Renders into #view-dashboard)
// Features:
//   - Role-Aware KPI Cards & 6-Stage Factory Pipeline
//   - This Week's Factory Schedule (Mon~Sun: W/D ETDs + Custom Work Tasks)
//   - Low Stock Alerts, Job Issues & Pending Portal Orders
//   (Full Monthly Schedule Calendar & Staff Team Chat live in schedule.html / js/schedule.js)
// ============================================================

(function () {
    'use strict';

    let dashCloudHydrated = false;

    function tDash(en, ko) {
        return window.L ? window.L(en, ko) : en;
    }

    function escapeDashHtml(str) {
        return String(str ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }

    function getActiveDashboardEmployee() {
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

    function isDashboardJobDispatched(j) {
        if (!j) return false;
        if (j.is_dispatched || j.current_stage === 'Dispatch' || j.stage === 'Dispatch' || j.current_stage === 'Dispatched' || j.current_stage === 'Completed') {
            return true;
        }
        return Array.isArray(j.active_stages) && j.active_stages.length === 1 && j.active_stages[0] === 'Dispatch';
    }

    function getDashboardData() {
        if (window.ERPState && typeof window.ERPState.getDashboardMetrics === 'function') {
            const metrics = window.ERPState.getDashboardMetrics();
            return {
                ...metrics,
                allJobs: window.ERPState.getJobs ? window.ERPState.getJobs() : [],
                allOrders: window.ERPState.getOrders ? window.ERPState.getOrders() : []
            };
        }

        const orders = window.OrdersModule ? window.OrdersModule.getOrders() : (() => {
            try { return JSON.parse(localStorage.getItem('gsworld_erp_orders_v1') || '[]'); } catch (_) { return []; }
        })();
        const jobs = window.OrdersModule ? window.OrdersModule.getJobs() : (() => {
            try { return JSON.parse(localStorage.getItem('gsworld_erp_jobs_v1') || '[]'); } catch (_) { return []; }
        })();
        let inv = [];
        try {
            inv = JSON.parse(localStorage.getItem('gsworld_erp_inventory_v1') || '[]');
        } catch {
            inv = [];
        }

        const lowStockItems = inv.filter(i => Number(i.stock_qty) <= Number(i.min_qty));
        const stageCounts = {};
        ['Fabric', 'Cutting', 'Coating', 'Assemble', 'Packing', 'Dispatch'].forEach(st => {
            stageCounts[st] = jobs.filter(j => {
                if (Array.isArray(j.active_stages) && j.active_stages.length > 0) {
                    return j.active_stages.includes(st);
                }
                if (st === 'Cutting' && j.current_stage === 'Fabric' && (!Array.isArray(j.stage_history) || j.stage_history.length <= 1)) {
                    return true;
                }
                return j.current_stage === st;
            }).length;
        });
        const pendingPortalOrders = orders.filter(o => o.source === 'Portal' && o.portal_status === 'Pending Approval');
        const ordersWithoutJobs = orders.filter(o => String(o.doc_type || 'QUOTE').trim().toUpperCase() === 'ORDER' && !o.job_no);
        const activeIssues = jobs.filter(j => j.has_issue);
        const totalRevenue = orders.reduce((s, o) => s + (Number(o.total_amount) || 0), 0);
        const activeNonDispatchedJobs = jobs.filter(j => !isDashboardJobDispatched(j));

        return {
            lowStockItems,
            lowStockCount: lowStockItems.length,
            stageCounts,
            totalActiveJobs: activeNonDispatchedJobs.length,
            pendingPortalOrders,
            pendingPortalCount: pendingPortalOrders.length,
            ordersWithoutJobs,
            overdueUnissuedWdOrders: [],
            overdueUnissuedWdCount: 0,
            overdueUnissuedWdItemCount: 0,
            activeIssues,
            issueCount: activeIssues.length,
            totalRevenue,
            totalArBalance: 0,
            allJobs: jobs,
            allOrders: orders
        };
    }

    function openWorkDirectionByJobNo(jobNo) {
        if (!jobNo) return;
        if (window.ScheduleModule && typeof window.ScheduleModule.openWorkDirectionByJobNo === 'function') {
            window.ScheduleModule.openWorkDirectionByJobNo(jobNo);
            return;
        }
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
    // Main Dashboard Renderer
    // ============================================================
    function renderDashboardModule() {
        if (document.documentElement.classList.contains('erp-shell-host')) return;
        const container = document.getElementById('view-dashboard');
        if (!container) return;

        const metrics = getDashboardData();
        const activeEmp = getActiveDashboardEmployee();
        const allowedViews = Array.isArray(activeEmp?.allowed_views)
            ? activeEmp.allowed_views
            : ((typeof ERP_EMPLOYEE_LEVELS !== 'undefined' && ERP_EMPLOYEE_LEVELS[activeEmp?.level || activeEmp?.role]?.allowed_views) || ['dashboard', 'workstatus', 'inventory', 'schedule']);
        const canOrders = Boolean(activeEmp?.is_admin) || allowedViews.includes('orders');
        const visibleKpiCols = 3 + (canOrders ? 2 : 0);
        const overdueWdCount = Number(metrics.overdueUnissuedWdCount) || 0;
        const overdueWdItemCount = Number(metrics.overdueUnissuedWdItemCount) || 0;

        const setBadge = (id, val) => {
            const el = document.getElementById(id);
            if (el) el.textContent = val;
        };
        const totalAlerts = metrics.lowStockCount + metrics.issueCount + metrics.pendingPortalCount;
        setBadge('navBadgeDashboard', totalAlerts > 0 ? `${totalAlerts}` : '0');
        setBadge('navBadgeJobs', metrics.totalActiveJobs);
        setBadge('navBadgeInventory', metrics.lowStockCount > 0 ? `${metrics.lowStockCount} Low` : '0');

        const stageColors = {
            Fabric: '#3b82f6',
            Cutting: '#0ea5e9',
            Coating: '#8b5cf6',
            Assemble: '#f59e0b',
            Packing: '#10b981',
            Dispatch: '#059669'
        };
        const stageIcons = {
            Fabric: 'scissors',
            Cutting: 'ruler',
            Coating: 'paint-bucket',
            Assemble: 'wrench',
            Packing: 'package-check',
            Dispatch: 'truck'
        };
        const stageLabels = {
            Fabric: tDash('1. Fabric', '1. Fabric (원단재단)'),
            Cutting: tDash('2. Cutting', '2. Cutting (절단)'),
            Coating: tDash('3. Coating', '3. Coating (파우더코팅)'),
            Assemble: tDash('4. Assemble', '4. Assemble (모터/조립)'),
            Packing: tDash('5. Packing', '5. Packing (검수/포장)'),
            Dispatch: tDash('6. Dispatch', '6. Dispatch (출고완료)')
        };

        const pipelineBoxesHtml = ['Fabric', 'Cutting', 'Coating', 'Assemble', 'Packing', 'Dispatch'].map(st => {
            const count = metrics.stageCounts[st] || 0;
            const color = stageColors[st];
            const icon = stageIcons[st];
            return `
                <div class="pipeline-stage-box dash-jump-stage" data-stage="${st}" style="cursor:pointer; border-top:3px solid ${color}; text-align:center; display:flex; flex-direction:column; align-items:center; justify-content:center; padding:12px 8px;">
                    <div style="width:34px; height:34px; border-radius:10px; background:${color}18; color:${color}; display:flex; align-items:center; justify-content:center; margin-bottom:7px;">
                        <i data-lucide="${icon}" style="width:18px; height:18px;"></i>
                    </div>
                    <div style="font-size:11.5px; font-weight:700; color:var(--text-secondary);">${stageLabels[st]}</div>
                    <div class="mono" style="font-size:22px; font-weight:800; color:${color}; margin:5px 0 0;">${count}<span style="font-size:11.5px; color:var(--text-muted); font-weight:600;"> ${tDash('Jobs', '건')}</span></div>
                </div>
            `;
        }).join('');

        const lowStockHtml = metrics.lowStockItems.slice(0, 6).map(item => {
            const isCritical = Number(item.stock_qty) <= Number(item.min_qty) * 0.5;
            return `
                <div class="dash-alert-row ${isCritical ? 'is-danger' : 'is-warning'}">
                    <div>
                        <div style="display:flex; align-items:center; gap:7px; flex-wrap:wrap;">
                            <span class="badge ${isCritical ? 'badge-shortage' : 'badge-low'}">
                                ${isCritical ? tDash('CRITICAL', '긴급부족') : tDash('LOW STOCK', '안전재고 미달')}
                            </span>
                            <code style="font-weight:700; color:var(--primary-light);">${escapeDashHtml(item.sku)}</code>
                            <strong style="font-size:12.5px; color:var(--text);">${escapeDashHtml(item.name)}</strong>
                        </div>
                        <small style="color:var(--text-muted); display:block; margin-top:4px;">
                            ${tDash('Category:', '카테고리:')} ${escapeDashHtml(item.category)} · ${tDash('Stock:', '현재고:')} <strong style="color:var(--rose);">${item.stock_qty} ${escapeDashHtml(item.unit)}</strong> (${tDash('Min:', '최소:')} ${item.min_qty} ${escapeDashHtml(item.unit)})
                        </small>
                    </div>
                    <div style="display:flex; gap:6px; align-items:center; flex-shrink:0;">
                        <button type="button" class="btn-mini btn-dash-restock" data-sku="${escapeDashHtml(item.sku)}">
                            ${tDash('+20 Quick Restock', '+20 긴급입고')}
                        </button>
                    </div>
                </div>
            `;
        }).join('');

        const issuesHtml = metrics.activeIssues.map(job => `
            <div class="dash-alert-row is-danger">
                <div>
                    <div style="display:flex; align-items:center; gap:7px; flex-wrap:wrap;">
                        <span class="badge badge-issue">${tDash('ISSUE HOLD', '공정 이슈')}</span>
                        <strong class="mono" style="color:var(--rose); font-size:13px;">${escapeDashHtml(job.job_no)}</strong>
                        <span style="font-size:12px; font-weight:700; color:var(--primary-light);">[${escapeDashHtml(job.product_code)} ${job.width_mm}×${job.drop_mm}mm]</span>
                        <span class="badge badge-info">${tDash('Stage:', '현 공정:')} ${escapeDashHtml(job.current_stage)}</span>
                    </div>
                    <div style="font-size:12.5px; color:var(--text-secondary); font-weight:600; margin-top:4px;">
                        ${tDash('Issue:', '사유:')} ${escapeDashHtml(job.issue_description || tDash('Production hold flagged', '자재/치수 확인 요청'))} · ${tDash('Customer:', '고객:')} ${escapeDashHtml(job.customer_name)}
                    </div>
                </div>
                <div style="display:flex; gap:6px; flex-shrink:0;">
                    <button type="button" class="btn-mini btn-dash-view-job" data-job-no="${escapeDashHtml(job.job_no)}">${tDash('Job Sheet', '작업지시서')}</button>
                    <button type="button" class="btn-mini btn-success btn-dash-resolve-issue" data-job-id="${escapeDashHtml(job.id)}">${tDash('Resolve', '이슈해결')}</button>
                </div>
            </div>
        `).join('');

        const pendingCombined = [
            ...metrics.pendingPortalOrders.map(o => ({ type: 'PORTAL', order: o })),
            ...metrics.ordersWithoutJobs.map(o => ({ type: 'READY_FOR_JOB', order: o }))
        ];

        const pendingHtml = pendingCombined.slice(0, 6).map(entry => {
            const o = entry.order;
            const isPortal = entry.type === 'PORTAL';
            const ovInfo = (!isPortal && window.ERPState && typeof window.ERPState.evaluateOrderOverdueWd === 'function')
                ? window.ERPState.evaluateOrderOverdueWd(o, metrics.allJobs)
                : null;
            const isOverdueWd = Boolean(ovInfo && ovInfo.isOverdue);
            return `
                <div class="dash-alert-row ${isPortal ? 'is-info' : 'is-warning'}" style="${isOverdueWd ? 'background:rgba(249,115,22,0.14); border-left:3.5px solid #f97316;' : ''}">
                    <div>
                        <div style="display:flex; align-items:center; gap:7px; flex-wrap:wrap;">
                            <span class="badge ${isPortal ? 'badge-info' : 'badge-warning'}" style="${isOverdueWd ? 'background:#ffedd5; color:#c2410c; border:1px solid #fb923c;' : ''}">
                                ${isPortal
                                    ? tDash('Portal Order (Pending)', '포탈 신규접수 (승인대기)')
                                    : (isOverdueWd
                                        ? tDash(`W/D Unissued (+${ovInfo.daysElapsed}d)`, `작업지시서 미생성 (+${ovInfo.daysElapsed}일)`)
                                        : tDash('Job Sheet Pending', '작업지시서 미발행'))}
                            </span>
                            <strong class="mono" style="color:var(--text);">${escapeDashHtml(o.order_no)}</strong>
                            <span style="font-size:12.5px; font-weight:700; color:var(--primary-light);">${escapeDashHtml(o.product_code)} (${o.width_mm}×${o.drop_mm}mm)</span>
                        </div>
                        <small style="color:var(--text-muted); display:block; margin-top:4px;">
                            ${tDash('Customer:', '고객사:')} <strong style="color:var(--text-secondary);">${escapeDashHtml(o.customer_name)}</strong> (${escapeDashHtml(o.customer_card_id)}) · ${tDash('Discount:', '할인율:')} ${Number(o.discount_percent || 0)}% · ${tDash('Total:', '합계:')} <strong class="mono" style="color:var(--text);">$${Number(o.total_amount || 0).toFixed(2)}</strong>
                        </small>
                    </div>
                    <button type="button" class="btn btn-primary btn-dash-approve-gen" data-order-id="${escapeDashHtml(o.id)}" style="padding:7px 13px; font-size:12px; white-space:nowrap;">
                        <i data-lucide="file-check-2"></i>
                        <span>${isPortal ? tDash('Approve & Gen Job Sheet', '승인 + 작업지시서 생성') : tDash('+ Generate Job Sheet', '+ 작업지시서 생성')}</span>
                    </button>
                </div>
            `;
        }).join('');

        const empDisplayName = tDash(activeEmp.name, activeEmp.name_ko || activeEmp.name);
        const totalJobsAll = Math.max(1, (metrics.allJobs || []).length);
        const dispatchedCount = metrics.stageCounts.Dispatch || 0;
        const activePct = Math.min(100, Math.round((metrics.totalActiveJobs / totalJobsAll) * 100));
        const ringCircumference = 138.2;
        const ringOffset = ringCircumference * (1 - activePct / 100);
        const pendingTotal = metrics.pendingPortalCount + metrics.ordersWithoutJobs.length;

        const weeklyScheduleHtml = (window.ScheduleModule && typeof window.ScheduleModule.buildWeeklyScheduleWidgetHtml === 'function')
            ? window.ScheduleModule.buildWeeklyScheduleWidgetHtml(metrics.allJobs, metrics.allOrders)
            : '';

        container.innerHTML = `
            <header class="top-header">
                <div class="header-left">
                    <h2>${tDash('GSWORLD Real-Time Factory & Office Dashboard', 'GSWORLD 실시간 공장 및 오피스 통합 상황판')}</h2>
                </div>
                <div class="header-actions">
                    <button type="button" class="btn btn-secondary" id="btnDashGoSchedule">
                        <i data-lucide="calendar-days"></i>
                        <span>${tDash('Schedule & Chat board', 'Schedule & Chat board')}</span>
                    </button>
                    <button type="button" class="btn btn-secondary" id="btnDashGoWorkStatus">
                        <i data-lucide="clipboard-list"></i>
                        <span>${tDash('Open Job Status', 'Job Status 보드 열기')}</span>
                    </button>
                    ${canOrders ? `
                    <button type="button" class="btn btn-primary" id="btnDashGoNewOrder">
                        <i data-lucide="plus"></i>
                        <span>${tDash('+ New Order / Job Sheet', '+ 신규 오더 / 작업지시서 생성')}</span>
                    </button>
                    ` : ''}
                </div>
            </header>

            <!-- Top Role-Aware Glass KPI Cards -->
            <section class="kpi-grid category-cards" style="grid-template-columns: repeat(${visibleKpiCols}, 1fr); margin-bottom:18px;">
                <div class="cat-card kpi-card" data-goto="inventory" style="border-top:2px solid var(--rose-solid);">
                    <div class="cat-card-top">
                        <span class="cat-label">${tDash('Low Stock Alerts', '부족 재고 현황')}</span>
                        <div class="cat-icon danger"><i data-lucide="alert-triangle"></i></div>
                    </div>
                    <div class="cat-count" style="color:${metrics.lowStockCount > 0 ? 'var(--rose)' : 'var(--emerald)'};">
                        <span data-count-target="${metrics.lowStockCount}">${metrics.lowStockCount}</span> <span style="font-size:12.5px; color:var(--text-muted); font-weight:600;">Codes</span>
                    </div>
                    <div class="cat-desc">${tDash('Parts below minimum safety stock', '안전재고 미달 파트 즉시 발주 필요')}</div>
                </div>

                <div class="cat-card kpi-card" data-goto="workstatus" style="border-top:2px solid var(--primary-bright);">
                    <div class="cat-card-top">
                        <span class="cat-label">${tDash('Factory Pipeline', '공장 가동 작업')}</span>
                        <div class="kpi-ring-wrap" title="${activePct}% Active (${dispatchedCount} Dispatched)">
                            <svg class="kpi-ring-svg" viewBox="0 0 56 56">
                                <circle class="kpi-ring-bg" cx="28" cy="28" r="22"></circle>
                                <circle class="kpi-ring-progress" cx="28" cy="28" r="22" stroke-dasharray="${ringCircumference}" stroke-dashoffset="${ringOffset.toFixed(1)}"></circle>
                            </svg>
                            <span class="kpi-ring-text">${activePct}%</span>
                        </div>
                    </div>
                    <div class="cat-count" style="color:var(--primary-light);">
                        <span data-count-target="${metrics.totalActiveJobs}">${metrics.totalActiveJobs}</span> <span style="font-size:12.5px; color:var(--text-muted); font-weight:600;">Jobs</span>
                    </div>
                    <div class="cat-desc">${tDash('Active across 6 stages (Fabric~Dispatch)', '6단계 공정(Fabric~Dispatch) 진행중')}</div>
                </div>

                ${canOrders ? `
                <div class="cat-card kpi-card" data-goto="orders-portal" style="border-top:2px solid var(--amber);">
                    <div class="cat-card-top">
                        <span class="cat-label">${tDash('Pending & Portal', '대기 및 포탈 오더')}</span>
                        <div class="cat-icon supplier"><i data-lucide="globe"></i></div>
                    </div>
                    <div class="cat-count" style="color:var(--amber);">
                        <span data-count-target="${pendingTotal}">${pendingTotal}</span> <span style="font-size:12.5px; color:var(--text-muted); font-weight:600;">${tDash('Orders', '건')}</span>
                    </div>
                    <div class="cat-desc">${tDash(`Portal: ${metrics.pendingPortalCount} · Unissued: ${metrics.ordersWithoutJobs.length}`, `포탈 미승인 ${metrics.pendingPortalCount}건 · 미발행 ${metrics.ordersWithoutJobs.length}건`)}</div>
                </div>
                ` : ''}

                <div class="cat-card kpi-card" data-goto="workstatus" style="border-top:2px solid var(--rose-solid);">
                    <div class="cat-card-top">
                        <span class="cat-label">${tDash('Job Issues / Holds', '작업 이슈 및 보류')}</span>
                        <div class="cat-icon danger"><i data-lucide="flame"></i></div>
                    </div>
                    <div class="cat-count" style="color:${metrics.issueCount > 0 ? 'var(--rose)' : 'var(--text)'};">
                        <span data-count-target="${metrics.issueCount}">${metrics.issueCount}</span> <span style="font-size:12.5px; color:var(--text-muted); font-weight:600;">${tDash('Issues', '건')}</span>
                    </div>
                    <div class="cat-desc">${tDash('Urgent factory floor attention required', '공장 라인 긴급 확인 및 조치 대상')}</div>
                </div>

                ${canOrders ? `
                <div class="cat-card kpi-card" data-goto="orders-overdue-wd" style="border-top:2px solid #f97316; ${overdueWdCount > 0 ? 'background:linear-gradient(135deg, rgba(249,115,22,0.12) 0%, var(--bg-card) 100%);' : ''}">
                    <div class="cat-card-top">
                        <span class="cat-label">${tDash('W/D Unissued (+2 Days)', '작업지시서 미생성 (+2일)')}</span>
                        <div class="cat-icon" style="background:rgba(249,115,22,0.16); color:#ea580c;"><i data-lucide="file-warning"></i></div>
                    </div>
                    <div class="cat-count" style="color:${overdueWdCount > 0 ? '#ea580c' : 'var(--emerald)'};">
                        <span data-count-target="${overdueWdCount}">${overdueWdCount}</span> <span style="font-size:12.5px; color:var(--text-muted); font-weight:600;">${tDash('Orders', '건')}</span>
                    </div>
                    <div class="cat-desc">
                        ${overdueWdCount > 0
                            ? tDash(
                                `${overdueWdItemCount > overdueWdCount ? `${overdueWdItemCount} items · ` : ''}Ordered 2+ days ago without W/D`,
                                `${overdueWdItemCount > overdueWdCount ? `총 ${overdueWdItemCount}개 품목 · ` : ''}오더 전환 +2일 경과 미생성`
                            )
                            : tDash('All 2+ day orders have W/D issued', '2일 이상 경과된 미생성 오더 없음')}
                    </div>
                </div>
                ` : ''}
            </section>

            <!-- This Week's Factory Schedule (Mon ~ Sun: Work Direction ETDs + General Work Tasks) -->
            ${weeklyScheduleHtml}

            <!-- Section 1: 6-Stage Factory Work Production Status -->
            <section class="panel-card" style="margin-bottom:18px;">
                <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:14px; gap:10px; flex-wrap:wrap;">
                    <div>
                        <h3 class="card-title">${tDash('1. Work Production Status (6-Stage Factory Pipeline)', '1. Work Production Status (공장 6단계 공정별 실시간 진행 현황)')}</h3>
                        <small style="color:var(--text-muted);">${tDash('Click any stage card to jump directly to that stage on the Work Status board.', '각 공정을 클릭하면 해당 공정 작업 보드(Work Status)로 이동합니다.')}</small>
                    </div>
                    <button type="button" class="btn-mini" id="btnDashOpenKanban">${tDash('Open Full Kanban Board →', '전체 공정 칸반보드 보기 →')}</button>
                </div>

                <div class="pipeline-stages" style="display:grid; grid-template-columns: repeat(6, 1fr); gap:10px;">
                    ${pipelineBoxesHtml}
                </div>
            </section>

            <!-- Section 2: 2-Column Alerts Grid -->
            <div class="dashboard-grid" style="display:grid; grid-template-columns: 1fr 1fr; gap:18px;">
                <!-- Left: Low Stock Alerts -->
                <section class="panel-card">
                    <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:12px;">
                        <h3 class="card-title" style="display:flex; align-items:center; gap:7px;">
                            <i data-lucide="package-minus" style="width:17px; height:17px; color:var(--rose);"></i>
                            <span>${tDash(`2. Low Stock Alerts (${metrics.lowStockCount})`, `2. 부족 재고 현황 알림 (${metrics.lowStockCount}건)`)}</span>
                        </h3>
                        <button type="button" class="btn-mini" id="btnDashGoInventory">${tDash('Manage Inventory →', '재고/파트 관리 →')}</button>
                    </div>
                    <div class="alert-list">
                        ${lowStockHtml || `<div style="padding:20px; text-align:center; color:var(--emerald); font-weight:600;">${tDash('✓ No low-stock alerts. All registered inventory parts are at healthy levels.', '✓ 부족 재고 알림이 없습니다.')}</div>`}
                    </div>
                </section>

                <!-- Right: Job Issues + Pending Jobs & Unapproved Portal Orders -->
                <div style="display:flex; flex-direction:column; gap:18px;">
                    <!-- Job Issues / Hold Alerts -->
                    <section class="panel-card">
                        <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:12px;">
                            <h3 class="card-title" style="color:var(--rose); display:flex; align-items:center; gap:7px;">
                                <i data-lucide="siren" style="width:17px; height:17px; color:var(--rose);"></i>
                                <span>${tDash(`3. Job Issues & Urgent Holds (${metrics.issueCount})`, `3. 작업별 발생 이슈 및 긴급 알림 (${metrics.issueCount}건)`)}</span>
                            </h3>
                            <button type="button" class="btn-mini" id="btnDashGoIssues">${tDash('Manage Issues →', '공정 이슈 관리 →')}</button>
                        </div>
                        <div class="alert-list">
                            ${issuesHtml || `<div style="padding:14px; text-align:center; color:var(--emerald); font-weight:600;">${tDash('✓ Zero active production issues or holds.', '✓ 현재 공정 보류 중인 작업이 없습니다.')}</div>`}
                        </div>
                    </section>

                    ${canOrders ? `
                    <!-- Pending Portal Orders & Unissued Jobs -->
                    <section class="panel-card">
                        <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:12px;">
                            <h3 class="card-title" style="display:flex; align-items:center; gap:7px;">
                                <i data-lucide="clock" style="width:17px; height:17px; color:var(--primary-light);"></i>
                                <span>${tDash(`4. Pending Jobs & Portal Orders (${pendingCombined.length})`, `4. 대기 중인 작업 및 포탈 신규 접수 (${pendingCombined.length}건)`)}</span>
                            </h3>
                            <button type="button" class="btn-mini" id="btnDashGoPortalOrders">${tDash('View Portal Orders →', '포탈 오더 전체보기 →')}</button>
                        </div>
                        <div class="alert-list">
                            ${pendingHtml || `<div style="padding:14px; text-align:center; color:var(--text-muted);">${tDash('No pending portal orders or unissued job sheets.', '대기 중인 포탈 주문 또는 미발행 작업지시서가 없습니다.')}</div>`}
                        </div>
                    </section>
                    ` : ''}
                </div>
            </div>
        `;

        bindDashboardEvents(container);
        if (window.lucide) lucide.createIcons();
        if (window.GSThemeMotion && typeof window.GSThemeMotion.runInitialKpiCountUps === 'function') {
            window.GSThemeMotion.runInitialKpiCountUps();
        }

        if (!dashCloudHydrated && window.ScheduleModule && typeof window.ScheduleModule.syncScheduleFromCloud === 'function') {
            dashCloudHydrated = true;
            window.ScheduleModule.syncScheduleFromCloud(false, renderDashboardModule);
        }
    }

    function bindDashboardEvents(container) {
        if (!container) return;

        const goModule = (mod, params = {}) => {
            if (window.ERPApp && typeof window.ERPApp.switchModule === 'function') {
                window.ERPApp.switchModule(mod, params);
            }
        };

        if (window.ScheduleModule && typeof window.ScheduleModule.bindWeeklyScheduleWidgetEvents === 'function') {
            window.ScheduleModule.bindWeeklyScheduleWidgetEvents(container, renderDashboardModule);
        }

        container.querySelectorAll('.kpi-card').forEach(card => {
            card.addEventListener('click', () => {
                const target = card.dataset.goto;
                if (target === 'orders-portal') {
                    goModule('orders', { tab: 'portal-orders' });
                } else if (target === 'orders-overdue-wd') {
                    goModule('orders', { tab: 'order-list' });
                } else if (target) {
                    goModule(target);
                }
            });
        });

        container.querySelectorAll('.dash-jump-stage').forEach(box => {
            box.addEventListener('click', () => {
                const st = box.dataset.stage;
                goModule('workstatus', { tab: st });
            });
        });

        document.getElementById('btnDashGoSchedule')?.addEventListener('click', () => goModule('schedule'));
        document.getElementById('btnDashGoWorkStatus')?.addEventListener('click', () => goModule('workstatus', { tab: 'board' }));
        document.getElementById('btnDashOpenKanban')?.addEventListener('click', () => goModule('workstatus', { tab: 'board' }));
        document.getElementById('btnDashGoIssues')?.addEventListener('click', () => goModule('workstatus', { tab: 'board' }));
        document.getElementById('btnDashGoInventory')?.addEventListener('click', () => goModule('inventory', { tab: 'full-inventory' }));
        document.getElementById('btnDashGoNewOrder')?.addEventListener('click', () => goModule('orders', { tab: 'new-order' }));
        document.getElementById('btnDashGoPortalOrders')?.addEventListener('click', () => goModule('orders', { tab: 'portal-orders' }));

        container.querySelectorAll('.btn-dash-restock').forEach(btn => {
            btn.addEventListener('click', () => {
                const sku = btn.dataset.sku;
                if (window.ERPState && typeof window.ERPState.adjustStock === 'function') {
                    window.ERPState.adjustStock(sku, 20, 'IN', {
                        notes: 'Dashboard Quick Restock (+20)'
                    });
                }
                renderDashboardModule();
            });
        });

        container.querySelectorAll('.btn-dash-view-job').forEach(btn => {
            btn.addEventListener('click', () => openWorkDirectionByJobNo(btn.dataset.jobNo));
        });

        container.querySelectorAll('.btn-dash-resolve-issue').forEach(btn => {
            btn.addEventListener('click', () => {
                const jobId = btn.dataset.jobId;
                if (window.ERPState && typeof window.ERPState.setJobIssue === 'function') {
                    window.ERPState.setJobIssue(jobId, false, '');
                }
                renderDashboardModule();
            });
        });

        container.querySelectorAll('.btn-dash-approve-gen').forEach(btn => {
            btn.addEventListener('click', () => {
                const orderId = btn.dataset.orderId;
                if (window.OrdersModule && typeof window.OrdersModule.generateJobSheetForOrder === 'function') {
                    window.OrdersModule.generateJobSheetForOrder(orderId, true);
                } else if (window.ERPState && typeof window.ERPState.generateJobFromOrder === 'function') {
                    window.ERPState.generateJobFromOrder(orderId);
                }
                renderDashboardModule();
            });
        });
    }

    window.addEventListener('erp-data-changed', () => {
        if (document.getElementById('view-dashboard')) renderDashboardModule();
    });

    window.addEventListener('erp-language-changed', () => {
        if (document.getElementById('view-dashboard')) renderDashboardModule();
    });

    window.addEventListener('storage', (e) => {
        if (e.key === 'gsworld_erp_schedule_events_v1' || e.key === 'gsworld_erp_jobs_v1') {
            if (document.getElementById('view-dashboard')) renderDashboardModule();
        }
    });

    window.DashboardModule = {
        init: renderDashboardModule,
        render: renderDashboardModule
    };
})();
