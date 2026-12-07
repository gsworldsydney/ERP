// ============================================================
// GSWORLD TOTAL ERP SYSTEM - Accounting & Sales Report Module
// Bilingual (EN default / KO toggle via window.L) & Clean Empty State Ready
// ============================================================

(function () {
    'use strict';

    function t(en, ko) {
        return typeof window.L === 'function' ? window.L(en, ko) : en;
    }

    const PRODUCTS = ['FAA', 'WA', 'OZTECH', 'Genius', 'TruScreen', 'Louvre'];
    const CUSTOMER_TYPES = [
        'Whole Sale Customer',
        'Contractor',
        'Retailer',
        'Individual / Direct Customer'
    ];
    const PAYMENT_METHODS = [
        'Bank Transfer (EFT)',
        'Credit Card',
        'Cash',
        'Credit Note',
        'Partial / Custom Payment'
    ];

    let activeSubTab = 'payment'; // 'payment' | 'report'
    let selectedCustomerCardId = '';
    let selectedOrderNo = '';
    let dateFrom = '';
    let dateTo = '';
    let statusBanner = '';

    // ------------------------------------------------------------
    // Data Helpers (Syncing window.ERPState & LocalStorage)
    // ------------------------------------------------------------
    function getContacts() {
        if (window.ERPState) {
            if (typeof window.ERPState.getContacts === 'function') return window.ERPState.getContacts() || [];
            if (Array.isArray(window.ERPState.contacts)) return window.ERPState.contacts;
            if (window.ERPState.state && Array.isArray(window.ERPState.state.contacts)) return window.ERPState.state.contacts;
        }
        const raw = localStorage.getItem('gsworld_erp_contacts_v2');
        if (raw !== null) {
            try {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed)) return parsed;
            } catch (e) {}
        }
        return [];
    }

    function saveContacts(contacts) {
        localStorage.setItem('gsworld_erp_contacts_v2', JSON.stringify(contacts));
        if (window.ERPState) {
            if (typeof window.ERPState.saveContacts === 'function') window.ERPState.saveContacts(contacts);
            else if (Array.isArray(window.ERPState.contacts)) window.ERPState.contacts = contacts;
            else if (window.ERPState.state && Array.isArray(window.ERPState.state.contacts)) window.ERPState.state.contacts = contacts;
            if (typeof window.ERPState.save === 'function') window.ERPState.save();
        }
    }

    function normalizeOrder(o) {
        const total = Number(o.total_amount ?? o.total ?? 0);
        const subtotal = Number(o.subtotal ?? (total / 1.1));
        const gst = Number(o.gst ?? (total - subtotal));
        const paid = Number(o.paid_amount ?? (o.payment_status === 'Paid' ? total : 0));
        const balance = Math.max(0, Number((total - paid).toFixed(2)));
        let payStatus = o.payment_status || 'Unpaid';
        if (paid >= total && total > 0) payStatus = 'Paid';
        else if (paid > 0 && paid < total) payStatus = 'Partial';
        else if (paid <= 0) payStatus = 'Unpaid';

        return {
            ...o,
            id: o.id || o.order_no || ('ord-' + Date.now()),
            order_no: o.order_no || o.orderNo || o.id || 'ORD-NEW',
            customer_card_id: o.customer_card_id || o.card_id || '',
            customer_name: o.customer_name || o.customerName || 'Customer',
            customer_type: o.customer_type || '',
            product_code: o.product_code || o.product || 'FAA',
            qty: Number(o.qty || o.quantity || 1),
            subtotal: Number(subtotal.toFixed(2)),
            gst: Number(gst.toFixed(2)),
            total_amount: Number(total.toFixed(2)),
            paid_amount: Number(paid.toFixed(2)),
            balance_due: balance,
            payment_status: payStatus,
            created_at: o.created_at || new Date().toISOString()
        };
    }

    function getOrders() {
        if (window.ERPState) {
            if (typeof window.ERPState.getOrders === 'function') {
                const list = window.ERPState.getOrders();
                if (Array.isArray(list)) return list.map(normalizeOrder);
            }
            if (Array.isArray(window.ERPState.orders)) {
                return window.ERPState.orders.map(normalizeOrder);
            }
            if (window.ERPState.state && Array.isArray(window.ERPState.state.orders)) {
                return window.ERPState.state.orders.map(normalizeOrder);
            }
        }
        const keys = ['gsworld_erp_orders_v1', 'gsworld_erp_orders', 'erp_orders'];
        for (const k of keys) {
            const raw = localStorage.getItem(k);
            if (raw !== null) {
                try {
                    const parsed = JSON.parse(raw);
                    if (Array.isArray(parsed)) return parsed.map(normalizeOrder);
                } catch (e) {}
            }
        }
        return [];
    }

    function saveOrders(orders) {
        const normalized = orders.map(normalizeOrder);
        localStorage.setItem('gsworld_erp_orders', JSON.stringify(normalized));
        localStorage.setItem('gsworld_erp_orders_v1', JSON.stringify(normalized));
        if (window.ERPState) {
            if (typeof window.ERPState.saveOrders === 'function') window.ERPState.saveOrders(normalized);
            else if (Array.isArray(window.ERPState.orders)) window.ERPState.orders = normalized;
            else if (window.ERPState.state && Array.isArray(window.ERPState.state.orders)) window.ERPState.state.orders = normalized;
            if (typeof window.ERPState.save === 'function') window.ERPState.save();
        }
    }

    function getPayments() {
        if (window.ERPState) {
            if (typeof window.ERPState.getPayments === 'function') {
                const list = window.ERPState.getPayments();
                if (Array.isArray(list)) return list;
            }
            if (Array.isArray(window.ERPState.payments)) {
                return window.ERPState.payments;
            }
            if (window.ERPState.state && Array.isArray(window.ERPState.state.payments)) {
                return window.ERPState.state.payments;
            }
        }
        const keys = ['gsworld_erp_payments_v1', 'gsworld_erp_payments', 'erp_payments'];
        for (const k of keys) {
            const raw = localStorage.getItem(k);
            if (raw !== null) {
                try {
                    const parsed = JSON.parse(raw);
                    if (Array.isArray(parsed)) return parsed;
                } catch (e) {}
            }
        }
        return [];
    }

    function savePayments(payments) {
        localStorage.setItem('gsworld_erp_payments', JSON.stringify(payments));
        localStorage.setItem('gsworld_erp_payments_v1', JSON.stringify(payments));
        if (window.ERPState) {
            if (typeof window.ERPState.savePayments === 'function') window.ERPState.savePayments(payments);
            else if (Array.isArray(window.ERPState.payments)) window.ERPState.payments = payments;
            else if (window.ERPState.state && Array.isArray(window.ERPState.state.payments)) window.ERPState.state.payments = payments;
            if (typeof window.ERPState.save === 'function') window.ERPState.save();
        }
    }

    // ------------------------------------------------------------
    // Record Custom Payment & Sync Customer A/R + Order Status
    // ------------------------------------------------------------
    function recordPayment({ customerCardId, orderNo, amount, method, note, receivedBy }) {
        const payAmt = Number(parseFloat(amount).toFixed(2));
        if (!customerCardId || isNaN(payAmt) || payAmt <= 0) {
            return false;
        }

        const contacts = getContacts();
        const custIdx = contacts.findIndex(c => c.card_id === customerCardId || c.id === customerCardId);
        const custName = custIdx >= 0 ? contacts[custIdx].name : customerCardId;

        if (window.ERPState && typeof window.ERPState.recordPayment === 'function') {
            const cleanOrderNo = (orderNo && orderNo !== 'GENERAL_AR') ? orderNo : '';
            const createdPay = window.ERPState.recordPayment({
                customer_card_id: customerCardId,
                customer_name: custName,
                order_no: cleanOrderNo,
                amount: payAmt,
                payment_method: method || 'Bank Transfer (EFT)',
                reference_note: note || 'Customer payment recorded',
                received_by: receivedBy || 'seoyeon (Accounting)'
            });

            if (!cleanOrderNo && Array.isArray(window.ERPState.orders)) {
                let rem = payAmt;
                window.ERPState.orders
                    .filter(o => (o.customer_card_id === customerCardId || o.customer_name === custName) && o.payment_status !== 'Paid')
                    .forEach(ord => {
                        if (rem <= 0) return;
                        const due = Math.max(0, Number((Number(ord.total_amount || 0) - Number(ord.paid_amount || 0)).toFixed(2)));
                        const applyNow = Math.min(due, rem);
                        if (applyNow > 0) {
                            ord.paid_amount = Number(((Number(ord.paid_amount || 0)) + applyNow).toFixed(2));
                            ord.payment_status = ord.paid_amount >= Number(ord.total_amount || 0) - 0.01 ? 'Paid' : 'Partial';
                            rem = Number((rem - applyNow).toFixed(2));
                        }
                    });
                if (typeof window.ERPState.saveAll === 'function') {
                    window.ERPState.saveAll({ source: 'accounting', payment: createdPay });
                }
            }

            statusBanner = t(
                `Payment Recorded (${createdPay ? createdPay.payment_no : 'PAY'}): $${payAmt.toFixed(2)} AUD (${method}) received from ${custName} and deducted from A/R Balance.`,
                `결제 완료 (${createdPay ? createdPay.payment_no : 'PAY'}): ${custName}님으로부터 $${payAmt.toFixed(2)} AUD (${method}) 수납 처리 및 미수금(A/R Balance) 차감이 완료되었습니다.`
            );
            render();
            return true;
        }

        const orders = getOrders();
        const payments = getPayments();

        let remainingToApply = payAmt;
        if (orderNo && orderNo !== 'GENERAL_AR') {
            const ord = orders.find(o => o.order_no === orderNo || o.id === orderNo);
            if (ord) {
                ord.paid_amount = Number((Number(ord.paid_amount || 0) + payAmt).toFixed(2));
                if (ord.paid_amount >= ord.total_amount) {
                    ord.payment_status = 'Paid';
                } else if (ord.paid_amount > 0) {
                    ord.payment_status = 'Partial';
                }
            }
        } else {
            orders
                .filter(o => (o.customer_card_id === customerCardId || o.customer_name === custName) && o.payment_status !== 'Paid')
                .forEach(ord => {
                    if (remainingToApply <= 0) return;
                    const due = Math.max(0, Number((ord.total_amount - (ord.paid_amount || 0)).toFixed(2)));
                    const applyNow = Math.min(due, remainingToApply);
                    if (applyNow > 0) {
                        ord.paid_amount = Number(((ord.paid_amount || 0) + applyNow).toFixed(2));
                        ord.payment_status = ord.paid_amount >= ord.total_amount ? 'Paid' : 'Partial';
                        remainingToApply = Number((remainingToApply - applyNow).toFixed(2));
                    }
                });
        }
        saveOrders(orders);

        if (custIdx >= 0) {
            const currentAr = Number(contacts[custIdx].ar_balance || 0);
            const newAr = Math.max(0, Number((currentAr - payAmt).toFixed(4)));
            contacts[custIdx].ar_balance = newAr;
            contacts[custIdx].logs = Array.isArray(contacts[custIdx].logs) ? contacts[custIdx].logs : [];
            contacts[custIdx].logs.unshift({
                log: `Payment Received: $${payAmt.toFixed(2)} (${method}) ${orderNo ? '[' + orderNo + ']' : ''} - New A/R: $${newAr.toFixed(2)}`,
                user_id: receivedBy || 'accounting',
                date: new Date().toLocaleString('en-AU')
            });
            saveContacts(contacts);
        }

        const newPayment = {
            id: 'pay-' + Date.now(),
            payment_no: 'PAY-' + new Date().getFullYear() + '-' + String(payments.length + 1).padStart(3, '0'),
            customer_card_id: customerCardId,
            customer_name: custName,
            order_no: orderNo || 'Account Balance',
            amount: payAmt,
            payment_method: method || 'Bank Transfer (EFT)',
            reference_note: note || 'Customer payment recorded',
            received_by: receivedBy || 'seoyeon (Accounting)',
            paid_at: new Date().toISOString()
        };

        payments.unshift(newPayment);
        savePayments(payments);

        statusBanner = t(
            `Payment Recorded (${newPayment.payment_no}): $${payAmt.toFixed(2)} AUD (${method}) received from ${custName} and deducted from A/R Balance.`,
            `결제 완료 (${newPayment.payment_no}): ${custName}님으로부터 $${payAmt.toFixed(2)} AUD (${method}) 수납 처리 및 미수금(A/R Balance) 차감이 완료되었습니다.`
        );
        render();

        window.dispatchEvent(new CustomEvent('erp-data-changed', {
            detail: { source: 'accounting', payment: newPayment }
        }));
        return true;
    }

    // ------------------------------------------------------------
    // Render Accounting Module into #view-accounting
    // ------------------------------------------------------------
    function render() {
        const container = document.getElementById('view-accounting');
        if (!container) return;

        const contacts = getContacts();
        const customers = contacts.filter(c => c.category === 'Customer');
        const orders = getOrders();
        const payments = getPayments();

        if ((!selectedCustomerCardId || !customers.some(c => c.card_id === selectedCustomerCardId)) && customers.length > 0) {
            selectedCustomerCardId = customers[0].card_id;
        } else if (customers.length === 0) {
            selectedCustomerCardId = '';
        }

        container.innerHTML = `
            <div class="module-header" style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:14px;gap:12px;flex-wrap:wrap;">
                <div>
                    <h2 style="font-size:20px;font-weight:800;color:#0f172a;">${t('6. Accounting & Financial Analytics', '6. 회계/결제 및 매출 리포트 (Accounting & Financial Analytics)')}</h2>
                    <p style="font-size:12.5px;color:#64748b;margin-top:2px;">
                        ${t('a. Custom Payment (Customer A/R Balance & Invoice Settlement) · b. Sales Report (Product Line, Customer Type & 10% GST Analytics)', 'a. Custom Payment (고객별 미수금 A/R Balance 연동 수납 관리) · b. Sales Report (품목별/고객유형별 매출 및 호주 GST 10% 분석)')}
                    </p>
                </div>
                <div class="sub-tabs" style="display:flex;gap:6px;background:#fff;padding:5px;border-radius:8px;border:1px solid #cbd5e1;">
                    <button type="button" class="sub-tab-btn ${activeSubTab === 'payment' ? 'active' : ''}" data-acc-tab="payment"
                        style="padding:7px 14px;border-radius:6px;border:none;font-size:13px;font-weight:700;cursor:pointer;background:${activeSubTab === 'payment' ? '#2563eb' : 'transparent'};color:${activeSubTab === 'payment' ? '#fff' : '#334155'};">
                        💳 ${t('a. Custom Payment (A/R & Settlements)', 'a. Custom Payment (고객 결제 및 미수금 관리)')}
                    </button>
                    <button type="button" class="sub-tab-btn ${activeSubTab === 'report' ? 'active' : ''}" data-acc-tab="report"
                        style="padding:7px 14px;border-radius:6px;border:none;font-size:13px;font-weight:700;cursor:pointer;background:${activeSubTab === 'report' ? '#2563eb' : 'transparent'};color:${activeSubTab === 'payment' ? '#334155' : '#fff'};">
                        📊 ${t('b. Sales Report (Revenue & GST Analytics)', 'b. Sales Report (매출 리포트 및 통계)')}
                    </button>
                </div>
            </div>

            ${statusBanner ? `
                <div style="background:#ecfdf5;border:1px solid #6ee7b7;color:#065f46;padding:10px 14px;border-radius:8px;margin-bottom:14px;font-size:13px;font-weight:700;display:flex;justify-content:space-between;align-items:center;">
                    <span>✅ ${escapeHtml(statusBanner)}</span>
                    <button type="button" class="btn-mini" id="accCloseBanner" style="background:#fff;">${t('Dismiss', '닫기')}</button>
                </div>
            ` : ''}

            ${activeSubTab === 'payment'
                ? renderCustomPaymentTab(customers, orders, payments)
                : renderSalesReportTab(customers, orders, payments)
            }
        `;

        bindAccountingEvents(container, customers, orders);
    }

    // ------------------------------------------------------------
    // Sub-Tab A: Custom Payment
    // ------------------------------------------------------------
    function renderCustomPaymentTab(customers, orders, payments) {
        const selectedCustomer = customers.find(c => c.card_id === selectedCustomerCardId) || customers[0] || null;

        const customerOrders = selectedCustomer
            ? orders.filter(o => o.customer_card_id === selectedCustomer.card_id || o.customer_name === selectedCustomer.name)
            : [];
        const unpaidOrders = customerOrders.filter(o => o.payment_status !== 'Paid');
        const totalUnpaidOrdersVal = unpaidOrders.reduce((acc, o) => acc + Math.max(0, o.total_amount - o.paid_amount), 0);

        const arBalance = selectedCustomer ? Number(selectedCustomer.ar_balance || 0) : 0;
        const creditLimit = selectedCustomer ? Number(selectedCustomer.credit_limit || 0) : 0;
        const creditTerm = selectedCustomer ? Number(selectedCustomer.credit_term || 0) : 0;
        const availableCredit = Math.max(0, creditLimit - arBalance);

        const targetOrder = unpaidOrders.find(o => o.order_no === selectedOrderNo) || unpaidOrders[0] || null;
        const suggestedAmount = targetOrder
            ? Math.max(0, Number((targetOrder.total_amount - targetOrder.paid_amount).toFixed(2)))
            : (arBalance > 0 ? Number(arBalance.toFixed(2)) : 0);

        return `
            <div style="display:grid;grid-template-columns:1.05fr 1.25fr;gap:16px;margin-bottom:16px;">
                <!-- LEFT: Payment Entry Form & Customer Credit Profile -->
                <div class="table-container" style="padding:16px;">
                    <div class="panel-header">${t('1. RECORD CUSTOM PAYMENT', '1. RECORD CUSTOM PAYMENT (신규 수납/결제 등록)')}</div>

                    <form id="accPaymentForm" style="display:flex;flex-direction:column;gap:10px;">
                        <div class="field-row">
                            <label for="accCustomerSelect">Select Customer <span class="req">*</span></label>
                            <select id="accCustomerSelect" class="form-select" required>
                                ${customers.length === 0 ? `
                                    <option value="">${t('-- No Customer Cards Registered (Add in Contacts) --', '-- 등록된 고객 카드 없음 (Contacts에서 추가) --')}</option>
                                ` : customers.map(c => `
                                    <option value="${escapeHtml(c.card_id)}" ${selectedCustomer && c.card_id === selectedCustomer.card_id ? 'selected' : ''}>
                                        [${escapeHtml(c.card_id)}] ${escapeHtml(c.name)} (A/R: $${Number(c.ar_balance || 0).toFixed(2)})
                                    </option>
                                `).join('')}
                            </select>
                        </div>

                        <!-- Customer A/R & Credit Limit Summary Box -->
                        <div style="display:grid;grid-template-columns:repeat(3, 1fr);gap:8px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:6px;padding:10px;margin:2px 0 6px;">
                            <div>
                                <div style="font-size:11px;color:#64748b;font-weight:700;">CURRENT A/R BALANCE</div>
                                <div style="font-size:16px;font-weight:800;font-family:'Consolas',monospace;color:${arBalance > 0 ? '#dc2626' : '#059669'};" id="accCurrentArDisplay">
                                    $${arBalance.toLocaleString('en-AU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </div>
                            </div>
                            <div>
                                <div style="font-size:11px;color:#64748b;font-weight:700;">${t('CREDIT LIMIT', 'CREDIT LIMIT (한도)')}</div>
                                <div style="font-size:15px;font-weight:800;font-family:'Consolas',monospace;color:#0f172a;">
                                    $${creditLimit.toLocaleString('en-AU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </div>
                            </div>
                            <div>
                                <div style="font-size:11px;color:#64748b;font-weight:700;">CREDIT TERM / AVAIL.</div>
                                <div style="font-size:13px;font-weight:700;color:#2563eb;">
                                    ${creditTerm} Days ($${availableCredit.toFixed(0)} Avail)
                                </div>
                            </div>
                        </div>

                        <div class="field-row">
                            <label for="accOrderSelect">Target Invoice / Order</label>
                            <select id="accOrderSelect" class="form-select">
                                <option value="GENERAL_AR">${t('-- Apply to General A/R Balance --', '-- 미수금 잔액 차감 (Apply to General A/R Balance) --')}</option>
                                ${customerOrders.map(o => {
                                    const bal = Math.max(0, o.total_amount - o.paid_amount);
                                    return `
                                        <option value="${escapeHtml(o.order_no)}" ${(targetOrder && targetOrder.order_no === o.order_no) ? 'selected' : ''}>
                                            ${escapeHtml(o.order_no)} | ${escapeHtml(o.product_code)} | Total $${o.total_amount.toFixed(2)} (${t('Due:', '미수잔액:')} $${bal.toFixed(2)}) [${o.payment_status}]
                                        </option>
                                    `;
                                }).join('')}
                            </select>
                        </div>

                        <div class="field-row">
                            <label for="accPaymentAmount">Payment Amount ($) <span class="req">*</span></label>
                            <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
                                <input type="number" step="0.01" min="0.01" id="accPaymentAmount" value="${suggestedAmount > 0 ? suggestedAmount : 100}" required style="flex:1;font-weight:800;font-family:'Consolas',monospace;font-size:14px;">
                                <button type="button" class="btn-mini" id="accBtnFullAr" data-amt="${arBalance > 0 ? arBalance.toFixed(2) : (totalUnpaidOrdersVal > 0 ? totalUnpaidOrdersVal.toFixed(2) : 100)}">${t('Full A/R', 'A/R 전액')}</button>
                                <button type="button" class="btn-mini" id="accBtnHalfAmt">${t('50% Split', '50% 분할')}</button>
                            </div>
                        </div>

                        <div class="field-row">
                            <label for="accPaymentMethod">Payment Method</label>
                            <select id="accPaymentMethod" class="form-select">
                                ${PAYMENT_METHODS.map(m => `<option value="${escapeHtml(m)}">${escapeHtml(m)}</option>`).join('')}
                            </select>
                        </div>

                        <div class="field-row">
                            <label for="accReceivedBy">${t('Received By', 'Received By (담당자)')}</label>
                            <input type="text" id="accReceivedBy" value="seoyeon (Accounting)">
                        </div>

                        <div class="field-row">
                            <label for="accPaymentNote">Remittance Note</label>
                            <input type="text" id="accPaymentNote" placeholder="${t('EFT reference, card approval code, or payment note...', '은행 입금자명, 카드 승인번호, 부분결제 메모 등')}">
                        </div>

                        <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:6px;">
                            <button type="submit" class="btn btn-primary" id="accSubmitPaymentBtn" style="width:100%;justify-content:center;padding:10px;" ${customers.length === 0 ? 'disabled' : ''}>
                                💳 ${t('Record Payment & Update Customer A/R Balance', '결제 등록 및 미수금(A/R Balance) 즉시 반영 (Record Payment)')}
                            </button>
                        </div>
                    </form>
                </div>

                <!-- RIGHT: Customer Unpaid Invoices & All Customer A/R Aging Table -->
                <div class="table-container" style="padding:16px;display:flex;flex-direction:column;gap:14px;">
                    <div>
                        <div class="panel-header">${t('2. SELECTED CUSTOMER INVOICES', '2. SELECTED CUSTOMER INVOICES (선택 거래처 인보이스)')} ${selectedCustomer ? `(${escapeHtml(selectedCustomer.name)})` : ''}</div>
                        <table class="erp-table">
                            <thead>
                                <tr>
                                    <th>Order No</th>
                                    <th>Product</th>
                                    <th class="text-right">Total (inc GST)</th>
                                    <th class="text-right">Paid</th>
                                    <th class="text-right">Balance Due</th>
                                    <th class="text-center">Status</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${customerOrders.length === 0 ? `
                                    <tr><td colspan="6" class="text-center" style="color:#64748b;">${t('No orders or invoices found for this customer.', '등록된 주문/인보이스 내역이 없습니다.')}</td></tr>
                                ` : customerOrders.map(o => {
                                    const bal = Math.max(0, o.total_amount - o.paid_amount);
                                    const badgeStyle = o.payment_status === 'Paid'
                                        ? 'background:#d1fae5;color:#065f46;'
                                        : (o.payment_status === 'Partial' ? 'background:#fef3c7;color:#92400e;' : 'background:#fee2e2;color:#991b1b;');
                                    return `
                                        <tr data-select-order="${escapeHtml(o.order_no)}" data-due="${bal.toFixed(2)}" title="${t('Click to select this invoice for payment', '클릭하여 이 인보이스 결제 선택')}">
                                            <td><span class="card-id-code">${escapeHtml(o.order_no)}</span></td>
                                            <td><strong>${escapeHtml(o.product_code)}</strong> (${o.qty}EA)</td>
                                            <td class="text-right money-val">$${o.total_amount.toFixed(2)}</td>
                                            <td class="text-right money-val" style="color:#059669;">$${o.paid_amount.toFixed(2)}</td>
                                            <td class="text-right money-val" style="color:${bal > 0 ? '#dc2626' : '#64748b'};">$${bal.toFixed(2)}</td>
                                            <td class="text-center"><span class="badge" style="${badgeStyle}">${escapeHtml(o.payment_status)}</span></td>
                                        </tr>
                                    `;
                                }).join('')}
                            </tbody>
                        </table>
                    </div>

                    <div>
                        <div class="panel-header">${t('3. ALL CUSTOMERS A/R BALANCE OVERVIEW', '3. ALL CUSTOMERS A/R BALANCE OVERVIEW (전체 거래처 미수금 현황)')}</div>
                        <table class="erp-table">
                            <thead>
                                <tr>
                                    <th>Card ID</th>
                                    <th>Customer Name</th>
                                    <th>Card Type</th>
                                    <th class="text-right">A/R Balance</th>
                                    <th class="text-right">Credit Limit</th>
                                    <th class="text-center">Term</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${customers.length === 0 ? `
                                    <tr><td colspan="6" class="text-center" style="color:#64748b;">${t('No customer accounts registered yet.', '등록된 고객 카드가 없습니다.')}</td></tr>
                                ` : customers.map(c => {
                                    const ar = Number(c.ar_balance || 0);
                                    return `
                                        <tr data-select-customer="${escapeHtml(c.card_id)}" style="${selectedCustomer && c.card_id === selectedCustomer.card_id ? 'background:#eff6ff;' : ''}">
                                            <td><span class="card-id-code">${escapeHtml(c.card_id)}</span></td>
                                            <td><strong>${escapeHtml(c.name)}</strong></td>
                                            <td><span class="badge badge-customer">${escapeHtml(c.card_type)}</span></td>
                                            <td class="text-right money-val" style="color:${ar > 0 ? '#dc2626' : '#059669'};">$${ar.toFixed(2)}</td>
                                            <td class="text-right money-val">$${Number(c.credit_limit || 0).toFixed(2)}</td>
                                            <td class="text-center">${c.credit_term || 0}d</td>
                                        </tr>
                                    `;
                                }).join('')}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            <!-- Payment History Table -->
            <div class="table-container">
                <div style="padding:10px 14px;background:#f8fafc;border-bottom:1px solid #e2e8f0;display:flex;justify-content:space-between;align-items:center;">
                    <strong style="font-size:13px;color:#0f172a;">${t('PAYMENT TRANSACTION LOG', 'PAYMENT TRANSACTION LOG (최근 수납/결제 처리 이력)')} (${payments.length})</strong>
                    <span style="font-size:12px;color:#64748b;">${t('Synchronized in real time with Contacts A/R Balance & Logs', 'Contacts 의 A/R Balance 및 로그에 실시간 동기화됨')}</span>
                </div>
                <table class="erp-table">
                    <thead>
                        <tr>
                            <th>Payment No</th>
                            <th>Date / Time</th>
                            <th>Customer (Card ID)</th>
                            <th>Order / Invoice Ref</th>
                            <th>Method</th>
                            <th>Remittance Note</th>
                            <th>Received By</th>
                            <th class="text-right">Amount ($ AUD)</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${payments.length === 0 ? `
                            <tr><td colspan="8" class="text-center" style="color:#64748b;">${t('No payment transactions recorded yet.', '등록된 수납/결제 내역이 없습니다.')}</td></tr>
                        ` : payments.map(p => `
                            <tr>
                                <td><span class="card-id-code">${escapeHtml(p.payment_no || p.id)}</span></td>
                                <td style="font-size:12px;color:#64748b;">${escapeHtml(formatDateStr(p.paid_at))}</td>
                                <td>
                                    <strong>${escapeHtml(p.customer_name)}</strong>
                                    <span style="font-size:11.5px;color:#64748b;">(${escapeHtml(p.customer_card_id)})</span>
                                </td>
                                <td><span class="badge" style="background:#f1f5f9;color:#334155;">${escapeHtml(p.order_no || '-')}</span></td>
                                <td><span class="badge" style="background:#eff6ff;color:#1d4ed8;">${escapeHtml(p.payment_method)}</span></td>
                                <td style="color:#475569;font-size:12px;">${escapeHtml(p.reference_note || '')}</td>
                                <td style="font-size:12px;">${escapeHtml(p.received_by || 'Accounting')}</td>
                                <td class="text-right money-val" style="color:#059669;font-size:13.5px;">+$${Number(p.amount || 0).toFixed(2)}</td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        `;
    }

    // ------------------------------------------------------------
    // Sub-Tab B: Sales Report
    // ------------------------------------------------------------
    function renderSalesReportTab(customers, orders, payments) {
        const filteredOrders = orders.filter(o => {
            if (!dateFrom && !dateTo) return true;
            const d = (o.created_at || '').slice(0, 10);
            if (dateFrom && d < dateFrom) return false;
            if (dateTo && d > dateTo) return false;
            return true;
        });

        const totalRevenue = filteredOrders.reduce((s, o) => s + Number(o.total_amount || 0), 0);
        const totalSubtotal = filteredOrders.reduce((s, o) => s + Number(o.subtotal || 0), 0);
        const totalGst = filteredOrders.reduce((s, o) => s + Number(o.gst || 0), 0);
        const totalCollected = filteredOrders.reduce((s, o) => s + Number(o.paid_amount || 0), 0);
        const totalContactsAr = customers.reduce((s, c) => s + Number(c.ar_balance || 0), 0);
        const totalOrdersUnpaid = filteredOrders.reduce((s, o) => s + Math.max(0, o.total_amount - o.paid_amount), 0);
        const outstandingAr = Math.max(totalContactsAr, totalOrdersUnpaid);

        const byProduct = PRODUCTS.map(prod => {
            const pOrders = filteredOrders.filter(o => o.product_code === prod);
            const rev = pOrders.reduce((s, o) => s + o.total_amount, 0);
            const sub = pOrders.reduce((s, o) => s + o.subtotal, 0);
            const gst = pOrders.reduce((s, o) => s + o.gst, 0);
            const qty = pOrders.reduce((s, o) => s + Number(o.qty || 1), 0);
            const share = totalRevenue > 0 ? (rev / totalRevenue) * 100 : 0;
            return { product: prod, count: pOrders.length, qty, sub, gst, rev, share };
        });

        const custTypeMap = {};
        customers.forEach(c => {
            custTypeMap[c.card_id] = c.card_type || 'Whole Sale Customer';
            custTypeMap[c.name] = c.card_type || 'Whole Sale Customer';
        });

        const byCustType = CUSTOMER_TYPES.map(ct => {
            const cOrders = filteredOrders.filter(o => {
                const resolvedType = o.customer_type || custTypeMap[o.customer_card_id] || custTypeMap[o.customer_name] || 'Whole Sale Customer';
                return resolvedType === ct;
            });
            const rev = cOrders.reduce((s, o) => s + o.total_amount, 0);
            const paid = cOrders.reduce((s, o) => s + o.paid_amount, 0);
            const due = Math.max(0, rev - paid);
            const share = totalRevenue > 0 ? (rev / totalRevenue) * 100 : 0;
            return { cardType: ct, count: cOrders.length, rev, paid, due, share };
        });

        return `
            <!-- Filter & CSV Export Bar -->
            <div class="toolbar" style="margin-bottom:14px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
                <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
                    <strong style="font-size:13px;color:#334155;">📅 ${t('Date Range Filter:', '조회 기간 필터 (Date Range):')}</strong>
                    <input type="date" id="accDateFrom" value="${escapeHtml(dateFrom)}" class="form-select">
                    <span>~</span>
                    <input type="date" id="accDateTo" value="${escapeHtml(dateTo)}" class="form-select">
                    <button type="button" class="btn-mini" id="accBtnResetDates">${t('All Dates', '전체 기간 (All Dates)')}</button>
                </div>
                <button type="button" class="btn btn-secondary" id="accBtnExportReportCsv">
                    📥 ${t('Export Sales CSV', '매출 리포트 CSV 내보내기 (Export Sales CSV)')}
                </button>
            </div>

            <!-- 4 KPI Summary Cards -->
            <div class="kpi-grid" style="display:grid;grid-template-columns:repeat(4, 1fr);gap:12px;margin-bottom:16px;">
                <div class="cat-card" style="cursor:default;border-left:4px solid #2563eb;">
                    <div class="cat-label">${t('TOTAL REVENUE (Inc. GST)', 'TOTAL REVENUE (총 매출액 inc. GST)')}</div>
                    <div class="cat-count" style="color:#1e40af;margin-top:4px;">$${totalRevenue.toLocaleString('en-AU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                    <div class="cat-desc">${t(`Ex-GST: $${totalSubtotal.toLocaleString('en-AU', { minimumFractionDigits: 2 })} · ${filteredOrders.length} Order(s)`, `공급가액(Ex GST): $${totalSubtotal.toLocaleString('en-AU', { minimumFractionDigits: 2 })} · 총 ${filteredOrders.length}건`)}</div>
                </div>
                <div class="cat-card" style="cursor:default;border-left:4px solid #10b981;">
                    <div class="cat-label">${t('COLLECTED PAYMENTS', 'COLLECTED (수금 완료액)')}</div>
                    <div class="cat-count" style="color:#059669;margin-top:4px;">$${totalCollected.toLocaleString('en-AU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                    <div class="cat-desc">${t('Collection Rate:', '수금률:')} ${totalRevenue > 0 ? ((totalCollected / totalRevenue) * 100).toFixed(1) : '100.0'}%</div>
                </div>
                <div class="cat-card" style="cursor:default;border-left:4px solid #ef4444;">
                    <div class="cat-label">${t('OUTSTANDING A/R', 'OUTSTANDING A/R (미수금 총액)')}</div>
                    <div class="cat-count" style="color:#dc2626;margin-top:4px;">$${outstandingAr.toLocaleString('en-AU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                    <div class="cat-desc">${t('Linked with Customer A/R Balances', '거래처 카드 A/R Balance 연동 기준')}</div>
                </div>
                <div class="cat-card" style="cursor:default;border-left:4px solid #f59e0b;">
                    <div class="cat-label">${t('AUSTRALIAN GST (10%)', 'AUSTRALIAN GST (10% 부가세)')}</div>
                    <div class="cat-count" style="color:#d97706;margin-top:4px;">$${totalGst.toLocaleString('en-AU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                    <div class="cat-desc">${t('10% GST Total for BAS Reporting', 'BAS 신고 대상 호주 10% GST 합계')}</div>
                </div>
            </div>

            <!-- 2-Column Breakdown: By Product Line & By Customer Type -->
            <div style="display:grid;grid-template-columns:1.1fr 0.9fr;gap:16px;">
                <div class="table-container" style="padding:16px;">
                    <div class="panel-header">${t('1. REVENUE BREAKDOWN BY PRODUCT LINE', '1. REVENUE BREAKDOWN BY PRODUCT LINE (6대 주력 품목별 매출 통계)')}</div>
                    <table class="erp-table">
                        <thead>
                            <tr>
                                <th>Product Line</th>
                                <th class="text-center">Orders / Qty</th>
                                <th class="text-right">Ex-GST ($)</th>
                                <th class="text-right">GST 10% ($)</th>
                                <th class="text-right">Total Revenue ($)</th>
                                <th style="width:130px;">Share (%)</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${byProduct.map(row => `
                                <tr>
                                    <td><span class="badge" style="background:#dbeafe;color:#1e40af;font-weight:800;">${escapeHtml(row.product)}</span></td>
                                    <td class="text-center">${row.count} (${row.qty}EA)</td>
                                    <td class="text-right money-val">$${row.sub.toFixed(2)}</td>
                                    <td class="text-right money-val">$${row.gst.toFixed(2)}</td>
                                    <td class="text-right money-val" style="color:#0f172a;font-weight:800;">$${row.rev.toFixed(2)}</td>
                                    <td>
                                        <div style="display:flex;align-items:center;gap:6px;">
                                            <div style="flex:1;height:8px;background:#e2e8f0;border-radius:99px;overflow:hidden;">
                                                <div style="width:${Math.min(100, row.share).toFixed(1)}%;height:100%;background:#2563eb;"></div>
                                            </div>
                                            <span style="font-size:11.5px;font-weight:700;min-width:38px;text-align:right;">${row.share.toFixed(1)}%</span>
                                        </div>
                                    </td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>

                <div class="table-container" style="padding:16px;">
                    <div class="panel-header">${t('2. REVENUE BY CUSTOMER TYPE', '2. REVENUE BY CUSTOMER TYPE (거래처 유형별 매출/미수 분석)')}</div>
                    <table class="erp-table">
                        <thead>
                            <tr>
                                <th>Customer Card Type</th>
                                <th class="text-center">Orders</th>
                                <th class="text-right">Revenue ($)</th>
                                <th class="text-right">Collected ($)</th>
                                <th class="text-right">Unpaid ($)</th>
                                <th>Share</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${byCustType.map(row => `
                                <tr>
                                    <td><strong>${escapeHtml(row.cardType)}</strong></td>
                                    <td class="text-center">${row.count}</td>
                                    <td class="text-right money-val">$${row.rev.toFixed(2)}</td>
                                    <td class="text-right money-val" style="color:#059669;">$${row.paid.toFixed(2)}</td>
                                    <td class="text-right money-val" style="color:${row.due > 0 ? '#dc2626' : '#64748b'};">$${row.due.toFixed(2)}</td>
                                    <td><strong style="color:#2563eb;">${row.share.toFixed(1)}%</strong></td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
            </div>
        `;
    }

    // ------------------------------------------------------------
    // Event Binding & CSV Export
    // ------------------------------------------------------------
    function bindAccountingEvents(container, customers, orders) {
        container.querySelectorAll('[data-acc-tab]').forEach(btn => {
            btn.addEventListener('click', () => {
                activeSubTab = btn.getAttribute('data-acc-tab');
                render();
            });
        });

        const closeBanner = container.querySelector('#accCloseBanner');
        if (closeBanner) {
            closeBanner.addEventListener('click', () => {
                statusBanner = '';
                render();
            });
        }

        const custSel = container.querySelector('#accCustomerSelect');
        if (custSel) {
            custSel.addEventListener('change', (e) => {
                selectedCustomerCardId = e.target.value;
                selectedOrderNo = '';
                render();
            });
        }

        const ordSel = container.querySelector('#accOrderSelect');
        if (ordSel) {
            ordSel.addEventListener('change', (e) => {
                selectedOrderNo = e.target.value;
                const found = orders.find(o => o.order_no === selectedOrderNo);
                const amtInput = container.querySelector('#accPaymentAmount');
                if (found && amtInput) {
                    const due = Math.max(0, found.total_amount - found.paid_amount);
                    if (due > 0) amtInput.value = due.toFixed(2);
                }
            });
        }

        const btnFullAr = container.querySelector('#accBtnFullAr');
        if (btnFullAr) {
            btnFullAr.addEventListener('click', () => {
                const amtInput = container.querySelector('#accPaymentAmount');
                if (amtInput) amtInput.value = btnFullAr.getAttribute('data-amt');
            });
        }

        const btnHalf = container.querySelector('#accBtnHalfAmt');
        if (btnHalf) {
            btnHalf.addEventListener('click', () => {
                const amtInput = container.querySelector('#accPaymentAmount');
                if (amtInput) {
                    const cur = parseFloat(amtInput.value) || 0;
                    if (cur > 0) amtInput.value = (cur / 2).toFixed(2);
                }
            });
        }

        container.querySelectorAll('[data-select-customer]').forEach(tr => {
            tr.addEventListener('click', () => {
                selectedCustomerCardId = tr.getAttribute('data-select-customer');
                selectedOrderNo = '';
                render();
            });
        });

        container.querySelectorAll('[data-select-order]').forEach(tr => {
            tr.addEventListener('click', () => {
                selectedOrderNo = tr.getAttribute('data-select-order');
                render();
            });
        });

        const payForm = container.querySelector('#accPaymentForm');
        if (payForm) {
            payForm.addEventListener('submit', (e) => {
                e.preventDefault();
                const customerCardId = (container.querySelector('#accCustomerSelect') || {}).value;
                const orderNo = (container.querySelector('#accOrderSelect') || {}).value;
                const amount = (container.querySelector('#accPaymentAmount') || {}).value;
                const method = (container.querySelector('#accPaymentMethod') || {}).value;
                const receivedBy = (container.querySelector('#accReceivedBy') || {}).value;
                const note = (container.querySelector('#accPaymentNote') || {}).value;
                recordPayment({ customerCardId, orderNo, amount, method, note, receivedBy });
            });
        }

        const fromEl = container.querySelector('#accDateFrom');
        const toEl = container.querySelector('#accDateTo');
        const resetDatesBtn = container.querySelector('#accBtnResetDates');
        if (fromEl) fromEl.addEventListener('change', (e) => { dateFrom = e.target.value; render(); });
        if (toEl) toEl.addEventListener('change', (e) => { dateTo = e.target.value; render(); });
        if (resetDatesBtn) {
            resetDatesBtn.addEventListener('click', () => {
                dateFrom = '';
                dateTo = '';
                render();
            });
        }

        const exportBtn = container.querySelector('#accBtnExportReportCsv');
        if (exportBtn) {
            exportBtn.addEventListener('click', () => exportSalesCsv(orders));
        }
    }

    function exportSalesCsv(orders) {
        const headers = [
            'Order No', 'Created Date', 'Customer Card ID', 'Customer Name',
            'Product Code', 'Qty', 'Subtotal (Ex GST)', 'GST (10%)',
            'Total Amount (Inc GST)', 'Paid Amount', 'Balance Due', 'Payment Status'
        ];
        const rows = orders.map(o => [
            o.order_no,
            (o.created_at || '').slice(0, 10),
            o.customer_card_id,
            o.customer_name,
            o.product_code,
            o.qty,
            o.subtotal.toFixed(2),
            o.gst.toFixed(2),
            o.total_amount.toFixed(2),
            o.paid_amount.toFixed(2),
            Math.max(0, o.total_amount - o.paid_amount).toFixed(2),
            o.payment_status
        ]);
        const csvContent = '\uFEFF' + [headers, ...rows]
            .map(row => row.map(val => `"${String(val ?? '').replace(/"/g, '""')}"`).join(','))
            .join('\n');

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `GSWORLD_Sales_Report_${new Date().toISOString().slice(0, 10)}.csv`;
        a.click();
        URL.revokeObjectURL(url);
    }

    function formatDateStr(iso) {
        if (!iso) return '-';
        try {
            return new Date(iso).toLocaleString('en-AU', {
                day: '2-digit', month: '2-digit', year: 'numeric',
                hour: '2-digit', minute: '2-digit'
            });
        } catch (e) {
            return iso;
        }
    }

    function escapeHtml(str) {
        return String(str ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function setSubTab(tab) {
        activeSubTab = tab || 'payment';
        render();
    }

    function init() {
        render();
    }

    window.AccountingModule = {
        init,
        render,
        setSubTab,
        switchSubTab: setSubTab,
        recordPayment,
        getPayments
    };

    document.addEventListener('DOMContentLoaded', () => {
        render();
    });

    window.addEventListener('erp-data-changed', (e) => {
        if (e && e.detail && e.detail.source === 'accounting') return;
        render();
    });

    window.addEventListener('erp-language-changed', () => {
        render();
    });
})();
