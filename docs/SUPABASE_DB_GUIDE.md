# GSWORLD TOTAL ERP SYSTEM - Supabase Database & Data Architecture Guide

**Supabase Instance URL**: `https://lrpmdelrvebjzuqaskni.supabase.co`  
**Schema File**: [`supabase_schema.sql`](file:///g:/Anti/GSWORLD%20TOTAL%20ERP%20SYSTEM/supabase_schema.sql)

---

## 1. Entity-Relationship (ER) Diagram

The GSWORLD TOTAL ERP SYSTEM database is normalized around **7 core operational tables** and **4 real-time analytical SQL views**, connecting Customer/Supplier/Employee contacts, Online Portal & Internal Orders, 6-Stage Factory Work Orders (Job Sheets), Automatic BOM Inventory Transactions, and Accounting Payments.

```mermaid
erDiagram
    CONTACTS ||--o{ ORDERS : "places (customer_card_id)"
    CONTACTS ||--o{ INVENTORY_ITEMS : "supplies (supplier_card_id)"
    CONTACTS ||--o{ PAYMENTS : "pays (customer_card_id)"
    ORDERS ||--o{ WORK_ORDERS : "generates (order_id / order_no)"
    ORDERS ||--o{ PAYMENTS : "settled_by (order_no)"
    WORK_ORDERS ||--o{ INVENTORY_TRANSACTIONS : "auto_deducts_bom (ref_job_no)"
    INVENTORY_ITEMS ||--o{ INVENTORY_TRANSACTIONS : "tracks_stock (item_id / sku)"

    CONTACTS {
        uuid id PK
        text card_id UK "CF / SP / EM / OT prefix"
        text category "Customer | Supplier | Employee | Others"
        text card_type "Whole Sale, Contractor, Motor Supplier, etc."
        text name
        text login_id "Portal & ERP Auth ID"
        text login_password
        boolean is_admin
        text role "Admin | Sales/Office | Accounting | Factory Worker | Customer"
        jsonb discounts "FAA, WA, OZTECH, Genius, TruScreen, Louvre %"
        numeric ar_balance "Current Accounts Receivable ($ AUD)"
        integer credit_term "Days (0, 14, 30)"
        numeric credit_limit "Max credit ($ AUD)"
        numeric credit "Available credit note"
        jsonb logs "Audit trail history"
    }

    INVENTORY_ITEMS {
        uuid id PK
        text sku UK "e.g. EXT-LOUVRE-200, MOT-SOMFY-RTS"
        text name
        text category "Extrusions | Motors | Fabrics | Hardware | Powder"
        text unit "ea | m | sqm | roll | box"
        numeric stock_qty "Current on-hand stock"
        numeric min_qty "Safety threshold for low-stock alert"
        numeric unit_cost "Unit cost ($ AUD)"
        text supplier_card_id FK "Links to CONTACTS.card_id"
        text location "Warehouse rack/bay"
        text status "Active | Low Stock | Out of Stock"
    }

    INVENTORY_TRANSACTIONS {
        uuid id PK
        uuid item_id FK "Links to INVENTORY_ITEMS.id"
        text sku
        text tx_type "IN | OUT | JOB_DEDUCT | ADJUST"
        numeric qty_change "Signed delta (- for deduction, + for restock)"
        numeric after_qty "Stock balance after transaction"
        text ref_job_no "Linked Factory Job No (JOB-xxxx)"
        text ref_order_no "Linked Order No (ORD-xxxx)"
        text performed_by
        timestamptz created_at
    }

    ORDERS {
        uuid id PK
        text order_no UK "ORD-xxxx or PRT-xxxx"
        text source "Internal | Portal"
        text portal_status "Pending Approval | Approved | Rejected"
        text customer_card_id FK "Links to CONTACTS.card_id"
        text customer_name
        text product_code "FAA | WA | OZTECH | Genius | TruScreen | Louvre"
        integer width_mm
        integer drop_mm
        text frame_color
        text fabric_spec
        text motor_type
        text control_side "Left | Right | N/A"
        integer qty
        numeric unit_price
        numeric discount_percent "Auto-applied from CONTACTS.discounts"
        numeric subtotal
        numeric gst "10% Australian GST"
        numeric total_amount
        text payment_status "Unpaid | Partial | Paid"
        numeric paid_amount
        text production_stage "Pending | Fabric | Cutting | Coating | Assemble | Packing | Dispatch | Completed"
    }

    WORK_ORDERS {
        uuid id PK
        text job_no UK "JOB-xxxx"
        uuid order_id FK "Links to ORDERS.id"
        text order_no
        text customer_name
        text product_code "FAA | WA | OZTECH | Genius | TruScreen | Louvre"
        integer width_mm
        integer drop_mm
        text current_stage "Pending | Fabric | Cutting | Coating | Assemble | Packing | Dispatch | Completed"
        text assigned_worker
        boolean has_issue "Flags urgent banner on Dashboard"
        text issue_description
        boolean bom_deducted "True once BOM stock is deducted"
        jsonb stage_history "Timestamped log of stage transitions"
        date due_date
    }

    PAYMENTS {
        uuid id PK
        text payment_no UK "PAY-xxxx"
        text customer_card_id FK "Links to CONTACTS.card_id"
        text customer_name
        text order_no "Linked order_no"
        numeric amount
        text payment_method "Bank Transfer | Credit Card | Cash | Credit Note"
        text reference_note
        text received_by
        timestamptz paid_at
    }

    ERP_SETTINGS {
        uuid id PK
        text setting_key UK "product_pricing | frame_colors | motor_options | bom_rules"
        jsonb setting_value
        timestamptz updated_at
    }
```

---

## 2. End-to-End Data Lifecycle Flow

### Step 1: Contacts & Personalized Product Discounts (`public.contacts`)
- Every Customer card (`category = 'Customer'`, e.g., `CF1900297 - Sydney Louvre & Blinds Pty Ltd`) stores a structured `discounts` JSONB object for the 6 core factory product lines:
  ```json
  { "FAA": 10, "WA": 10, "OZTECH": 15, "Genius": 5, "TruScreen": 10, "Louvre": 20 }
  ```
- Employee cards (`category = 'Employee'`) include `login_id`, `is_admin`, and `role` (`Admin`, `Sales/Office`, `Accounting`, `Factory Worker`) to drive Role-Based Access Control (RBAC) in the internal ERP shell.

### Step 2: Portal Order Submission & Internal Approval (`public.orders`)
1. **Online Customer Portal (`portal.html`)**:
   - Customer logs in via `login_id` / `card_id`.
   - Configures product (`FAA`, `WA`, `OZTECH`, `Genius`, `TruScreen`, or `Louvre`) with exact `width_mm`, `drop_mm`, `frame_color`, `fabric_spec`, `motor_type`, and `control_side`.
   - The system reads `contacts.discounts->>product_code`, applies the customer's discount `%`, adds 10% GST, and inserts a row into `public.orders` with:
     - `source = 'Portal'`
     - `portal_status = 'Pending Approval'`
     - `production_stage = 'Pending'`
2. **Internal ERP Approval (`index.html -> Orders -> Portal Orders`)**:
   - Sales/Office staff review the pending portal order and click **Approve & Register**.
   - `orders.portal_status` updates to `'Approved'`, and the customer's `contacts.ar_balance` increases by `orders.total_amount`.

### Step 3: Work Order (Job Sheet) Generation & Auto-BOM Stock Deduction (`public.work_orders` & `public.inventory_transactions`)
1. When staff click **Generate Job Sheet** on an approved order:
   - A new record is created in `public.work_orders` (`job_no = 'JOB-2025-xxx'`, `current_stage = 'Fabric'`, `bom_deducted = true`).
   - `orders.production_stage` is synchronized to `'Fabric'`.
2. **Automatic BOM Inventory Deduction**:
   - Based on the product code (`FAA`, `WA`, `OZTECH`, `Genius`, `TruScreen`, `Louvre`) and dimensions (`width_mm x drop_mm x qty`), required aluminium extrusions, motor units, fabric square meters, hardware brackets, and powder coat consumables are calculated.
   - `public.inventory_items.stock_qty` is decremented for each required SKU.
   - An immutable audit record is inserted into `public.inventory_transactions` with `tx_type = 'JOB_DEDUCT'`, negative `qty_change`, resulting `after_qty`, `ref_job_no`, and `ref_order_no`.
   - Any item where `stock_qty <= min_qty` automatically appears in `public.v_low_stock_alerts` and on the Dashboard Low Stock widget.

### Step 4: 6-Stage Factory Pipeline Progression (`public.work_orders`)
- Factory workers advance each Job Sheet through the 6 production stages:
  `Fabric` $\rightarrow$ `Cutting` $\rightarrow$ `Coating` $\rightarrow$ `Assemble` $\rightarrow$ `Packing` $\rightarrow$ `Dispatch` ($\rightarrow$ `Completed`).
- Every stage change appends a timestamped entry to `work_orders.stage_history` JSONB and updates `orders.production_stage` so the customer sees live step-by-step progress on `portal.html`.
- If a worker flags an issue (`has_issue = true`, `issue_description = '...'`), it immediately highlights on the Factory Dashboard and Work Board.

### Step 5: Accounting Custom Payment & A/R Reconciliation (`public.payments`)
- When Accounting records a full or partial payment in `public.payments`:
  - `orders.paid_amount` increases by `payments.amount`.
  - `orders.payment_status` automatically updates to `'Partial'` or `'Paid'`.
  - `contacts.ar_balance` decreases by `payments.amount`, immediately updating `public.v_customer_ar_aging`.

---

## 3. Pre-Built Analytical Views in `supabase_schema.sql`

| View Name | Purpose | Key Columns |
| :--- | :--- | :--- |
| `public.v_low_stock_alerts` | Real-time low-stock & reorder calculator with supplier contact details | `sku`, `name`, `stock_qty`, `min_qty`, `shortage_qty`, `est_reorder_cost`, `supplier_name`, `alert_level` |
| `public.v_sales_summary_by_product` | Revenue, GST, discount average, and collection breakdown across the 6 product lines | `product_code`, `total_orders_count`, `total_units_sold`, `total_revenue_inc_gst`, `total_collected_amount`, `total_outstanding_amount` |
| `public.v_factory_stage_counts` | Active job count, unit volume, issue count, and overdue jobs per factory stage | `current_stage`, `stage_sequence`, `active_jobs_count`, `total_units_in_stage`, `issue_jobs_count`, `overdue_jobs_count` |
| `public.v_customer_ar_aging` | Customer credit limit health and 0-30 / 31-60 / 60+ day receivables aging | `customer_card_id`, `customer_name`, `credit_limit`, `current_ar_balance`, `available_credit`, `credit_status`, `aging_0_30_days`, `aging_60_plus_days` |

---

## 4. Management Extraction SQL Queries

Managers can run these ready-to-use queries directly in the **Supabase SQL Editor** or connect them to BI/Excel reporting tools.

### 4.1 Extract All Urgent Low-Stock Items with Supplier Reorder Info
```sql
SELECT
    sku,
    name,
    category,
    stock_qty,
    min_qty,
    shortage_qty,
    unit,
    est_reorder_cost AS est_reorder_aud,
    supplier_name,
    supplier_phone,
    supplier_email,
    alert_level
FROM public.v_low_stock_alerts
ORDER BY alert_level ASC, shortage_qty DESC;
```

### 4.2 Monthly Revenue & Margin Breakdown by Product (`FAA`, `WA`, `OZTECH`, `Genius`, `TruScreen`, `Louvre`)
```sql
SELECT
    to_char(date_trunc('month', created_at), 'YYYY-MM') AS sales_month,
    product_code,
    COUNT(id) AS order_count,
    SUM(qty) AS total_units,
    ROUND(AVG(discount_percent), 1) AS avg_disc_pct,
    SUM(subtotal) AS revenue_ex_gst,
    SUM(gst) AS total_gst,
    SUM(total_amount) AS revenue_inc_gst,
    SUM(paid_amount) AS collected_aud,
    SUM(total_amount - paid_amount) AS unpaid_aud
FROM public.orders
WHERE portal_status = 'Approved'
GROUP BY 1, 2
ORDER BY sales_month DESC, revenue_inc_gst DESC;
```

### 4.3 Factory Bottleneck & Production Issue Report
```sql
SELECT
    job_no,
    order_no,
    customer_name,
    product_code,
    width_mm || ' x ' || drop_mm || ' mm' AS dimensions,
    frame_color,
    motor_type,
    current_stage,
    assigned_worker,
    has_issue,
    issue_description,
    due_date
FROM public.work_orders
WHERE current_stage NOT IN ('Dispatch', 'Completed')
ORDER BY has_issue DESC, due_date ASC;
```

### 4.4 BOM Stock Consumption History by Job Sheet & Order
```sql
SELECT
    t.created_at::date AS tx_date,
    t.ref_job_no,
    t.ref_order_no,
    t.sku,
    i.name AS part_name,
    i.category,
    ABS(t.qty_change) AS qty_consumed,
    i.unit,
    ROUND(ABS(t.qty_change) * i.unit_cost, 2) AS material_cost_aud,
    t.after_qty AS remaining_stock
FROM public.inventory_transactions t
LEFT JOIN public.inventory_items i ON i.sku = t.sku
WHERE t.tx_type = 'JOB_DEDUCT'
ORDER BY t.created_at DESC;
```

### 4.5 Customer A/R Aging & Credit Limit Alert Extraction
```sql
SELECT
    customer_card_id,
    customer_name,
    card_type,
    phone,
    credit_term,
    credit_limit,
    current_ar_balance,
    available_credit,
    credit_status,
    aging_0_30_days,
    aging_31_60_days,
    aging_60_plus_days
FROM public.v_customer_ar_aging
WHERE current_ar_balance > 0
ORDER BY current_ar_balance DESC;
```
