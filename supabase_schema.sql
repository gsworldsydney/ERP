-- ==========================================================================================
-- GSWORLD TOTAL ERP SYSTEM - Comprehensive Supabase PostgreSQL Schema & Analytics Architecture
-- Supabase Instance: https://lrpmdelrvebjzuqaskni.supabase.co
-- Instructions: Paste into Supabase Dashboard -> SQL Editor and click "Run".
-- Note: Business data tables start completely clean (empty) with only master ERP settings.
-- ==========================================================================================

-- Enable UUID generation extension if not already active
create extension if not exists "pgcrypto";

-- ==========================================================================================
-- 0. CLEANUP (Drop existing views and tables safely in dependency order)
-- ==========================================================================================
drop view if exists public.v_low_stock_alerts cascade;
drop view if exists public.v_sales_summary_by_product cascade;
drop view if exists public.v_factory_stage_counts cascade;
drop view if exists public.v_customer_ar_aging cascade;

drop table if exists public.payments cascade;
drop table if exists public.work_orders cascade;
drop table if exists public.orders cascade;
drop table if exists public.inventory_transactions cascade;
drop table if exists public.inventory_items cascade;
drop table if exists public.erp_settings cascade;
drop table if exists public.contacts cascade;

-- ==========================================================================================
-- 1. TABLE: public.contacts
-- Customer, Supplier, Employee, Others master cards with 6-item discounts, credit & RBAC role
-- ==========================================================================================
create table public.contacts (
    id uuid primary key default gen_random_uuid(),
    
    -- 1. PERSONAL FORM & AUTH / RBAC
    card_id text not null unique, -- e.g. CF1900296, SP2000101, EM3000001
    category text not null check (category in ('Customer', 'Supplier', 'Employee', 'Others')),
    card_type text not null, -- e.g. Whole Sale Customer, Contractor, Retailer, Motor Supplier
    name text not null,
    phone text,
    fax text,
    login_id text,
    login_password text,
    is_admin boolean not null default false,
    role text default 'Customer', -- e.g. Admin, Sales/Office, Accounting, Factory Worker, Customer, Supplier

    -- Product-specific Discounts (FAA, WA, OZTECH, Genius, TruScreen, Louvre)
    discounts jsonb not null default '{"FAA": 0, "WA": 0, "OZTECH": 0, "Genius": 0, "TruScreen": 0, "Louvre": 0}'::jsonb,
    discount_rate numeric(10, 2) default 0,
    discount_note text,

    -- 2. ADDRESS & REMARK
    address_type text default 'Office',
    street text,
    suburb text,
    state text default 'NSW',
    postcode text,
    remark text,

    -- 3. ACCOUNTING / CREDIT
    ar_balance numeric(14, 4) not null default 0.0000,
    credit_term integer not null default 0,
    credit_limit numeric(14, 4) not null default 0.0000,
    credit numeric(14, 4) not null default 0.0000,

    -- 4. DETAIL FORM
    abn text,
    contact_name text,
    contact_phone text,
    email text,
    web text,

    -- 5. STATUS & LOG FORM
    status text not null default 'Active' check (status in ('Active', 'Inactive')),
    logs jsonb not null default '[]'::jsonb,

    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create index idx_contacts_card_id on public.contacts(card_id);
create index idx_contacts_category on public.contacts(category);
create index idx_contacts_name on public.contacts(name);
create index idx_contacts_suburb on public.contacts(suburb);
create index idx_contacts_login_id on public.contacts(login_id);
create index idx_contacts_role on public.contacts(role);

-- ==========================================================================================
-- 2. TABLE: public.inventory_items
-- Factory stock items: Extrusions, Motors, Fabrics, Hardware, Powder Coat & Consumables
-- ==========================================================================================
create table public.inventory_items (
    id uuid primary key default gen_random_uuid(),
    sku text not null unique, -- e.g. EXT-LOUVRE-BLADE, MOT-SOMFY-RTS, FAB-FERRARI-502
    name text not null,
    category text not null, -- e.g. Extrusions / Aluminium Profiles, Motors & Electronics, Fabrics & Mesh, Hardware & Brackets, Powder Coat & Consumables
    unit text not null default 'ea', -- e.g. m, sqm, ea, roll, box, kg
    stock_qty numeric(12, 2) not null default 0.00,
    min_qty numeric(12, 2) not null default 5.00,
    unit_cost numeric(12, 2) not null default 0.00,
    supplier_card_id text references public.contacts(card_id) on update cascade on delete set null,
    location text default 'Main Warehouse', -- e.g. Rack A-01, Motor Cage, Fabric Bay
    status text not null default 'Active' check (status in ('Active', 'Low Stock', 'Out of Stock', 'Discontinued')),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create index idx_inventory_items_sku on public.inventory_items(sku);
create index idx_inventory_items_category on public.inventory_items(category);
create index idx_inventory_items_supplier on public.inventory_items(supplier_card_id);
create index idx_inventory_items_status on public.inventory_items(status);

-- ==========================================================================================
-- 3. TABLE: public.inventory_transactions
-- Stock movement ledger & automatic BOM deduction history per Job Sheet / Order
-- ==========================================================================================
create table public.inventory_transactions (
    id uuid primary key default gen_random_uuid(),
    item_id uuid references public.inventory_items(id) on delete set null,
    sku text not null,
    tx_type text not null check (tx_type in ('IN', 'OUT', 'JOB_DEDUCT', 'ADJUST')),
    qty_change numeric(12, 2) not null, -- negative for OUT / JOB_DEDUCT, positive for IN
    after_qty numeric(12, 2) not null,
    ref_job_no text, -- e.g. JOB-2025-001
    ref_order_no text, -- e.g. ORD-2025-001
    performed_by text default 'system',
    notes text,
    created_at timestamptz not null default now()
);

create index idx_inv_tx_item_id on public.inventory_transactions(item_id);
create index idx_inv_tx_sku on public.inventory_transactions(sku);
create index idx_inv_tx_type on public.inventory_transactions(tx_type);
create index idx_inv_tx_job_no on public.inventory_transactions(ref_job_no);
create index idx_inv_tx_order_no on public.inventory_transactions(ref_order_no);
create index idx_inv_tx_created_at on public.inventory_transactions(created_at desc);

-- ==========================================================================================
-- 4. TABLE: public.orders & CONCURRENCY-SAFE SALES NUMBER GENERATOR (S + YY + 000001)
-- Internal & Online Customer Portal orders with auto-calculated pricing & item discounts
-- ==========================================================================================
drop table if exists public.sales_number_counters cascade;

create table public.sales_number_counters (
    year_yy text primary key, -- e.g. '26' for 2026
    last_seq integer not null default 0,
    updated_at timestamptz not null default now()
);

alter table public.sales_number_counters enable row level security;

create policy "Allow public read and write for internal ERP on sales_number_counters"
    on public.sales_number_counters for all using (true) with check (true);

-- Atomic RPC Function: Guarantees non-duplicating Sales Number (e.g. S26000001) across concurrent users
create or replace function public.allocate_next_sales_number(p_year_yy text default null)
returns text
language plpgsql
security definer
as $$
declare
    v_yy text;
    v_next_seq integer;
    v_existing_max integer;
    v_candidate text;
begin
    v_yy := coalesce(nullif(trim(p_year_yy), ''), to_char(now(), 'YY'));

    -- Check existing highest S{YY}xxxxxx in orders table as baseline floor
    select coalesce(max(nullif(regexp_replace(substring(order_no from 4), '\D', '', 'g'), '')::integer), 0)
      into v_existing_max
      from public.orders
     where order_no ~ ('^S' || v_yy || '[0-9]{6}$');

    -- Atomic row-level lock & increment per year_yy
    insert into public.sales_number_counters (year_yy, last_seq, updated_at)
    values (v_yy, greatest(1, v_existing_max + 1), now())
    on conflict (year_yy) do update
       set last_seq = greatest(public.sales_number_counters.last_seq + 1, v_existing_max + 1),
           updated_at = now()
    returning last_seq into v_next_seq;

    v_candidate := 'S' || v_yy || lpad(v_next_seq::text, 6, '0');
    return v_candidate;
end;
$$;

create table public.orders (
    id uuid primary key default gen_random_uuid(),
    order_no text not null unique, -- e.g. S26000001
    sales_no text, -- e.g. S26000001
    doc_type text default 'QUOTE', -- QUOTE | ORDER | INVOICE
    source text not null default 'Internal' check (source in ('Internal', 'Portal')),
    portal_status text not null default 'Approved' check (portal_status in ('Pending Approval', 'Approved', 'Rejected')),
    customer_card_id text references public.contacts(card_id) on update cascade on delete set null,
    customer_name text not null,
    address_type text default 'Office',
    ship_to text default '',
    order_date text default '',
    customer_email text default '',
    order_by text default '',
    invoice_date text default '',
    product_code text not null,
    width_mm integer not null default 3000,
    drop_mm integer not null default 2500,
    frame_color text default 'Monument',
    fabric_spec text default 'Ferrari 502',
    motor_type text default 'Somfy RTS',
    control_side text default 'Right' check (control_side in ('Left', 'Right', 'N/A')),
    qty integer not null default 1 check (qty > 0),
    unit_price numeric(12, 2) not null default 0.00,
    discount_percent numeric(6, 2) not null default 0.00,
    subtotal numeric(12, 2) not null default 0.00,
    gst numeric(12, 2) not null default 0.00,
    total_amount numeric(12, 2) not null default 0.00,
    payment_status text not null default 'Unpaid' check (payment_status in ('Unpaid', 'Partial', 'Paid')),
    paid_amount numeric(12, 2) not null default 0.00,
    production_stage text not null default 'Pending',
    po_reference text,
    notes text,
    created_by text default 'admin',
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create index idx_orders_order_no on public.orders(order_no);
create index idx_orders_source_status on public.orders(source, portal_status);
create index idx_orders_customer_card_id on public.orders(customer_card_id);
create index idx_orders_product_code on public.orders(product_code);
create index idx_orders_production_stage on public.orders(production_stage);
create index idx_orders_payment_status on public.orders(payment_status);
create index idx_orders_created_at on public.orders(created_at desc);

-- ==========================================================================================
-- 5. TABLE: public.work_orders
-- Factory Job Sheets tracking 6-stage manufacturing pipeline & production issues
-- ==========================================================================================
create table public.work_orders (
    id uuid primary key default gen_random_uuid(),
    job_no text not null unique, -- e.g. JOB-2025-001
    order_id uuid references public.orders(id) on delete cascade,
    order_no text not null,
    customer_name text not null,
    product_code text not null,
    width_mm integer not null,
    drop_mm integer not null,
    frame_color text,
    fabric_spec text,
    motor_type text,
    control_side text,
    qty integer not null default 1,
    current_stage text not null default 'Fabric' check (current_stage in ('Pending', 'Fabric', 'Cutting', 'Coating', 'Assemble', 'Packing', 'Dispatch', 'Completed')),
    assigned_worker text default 'Unassigned',
    has_issue boolean not null default false,
    issue_description text,
    bom_deducted boolean not null default false,
    stage_history jsonb not null default '[]'::jsonb,
    due_date date,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create index idx_work_orders_job_no on public.work_orders(job_no);
create index idx_work_orders_order_id on public.work_orders(order_id);
create index idx_work_orders_order_no on public.work_orders(order_no);
create index idx_work_orders_current_stage on public.work_orders(current_stage);
create index idx_work_orders_has_issue on public.work_orders(has_issue);
create index idx_work_orders_due_date on public.work_orders(due_date);

-- ==========================================================================================
-- 6. TABLE: public.payments
-- Accounting customer receipts, custom/partial payments & A/R reconciliation
-- ==========================================================================================
create table public.payments (
    id uuid primary key default gen_random_uuid(),
    payment_no text not null unique, -- e.g. PAY-2025-001
    customer_card_id text references public.contacts(card_id) on update cascade on delete set null,
    customer_name text not null,
    order_no text, -- Optional link to specific order_no or general account payment
    amount numeric(12, 2) not null check (amount > 0),
    payment_method text not null default 'Bank Transfer' check (payment_method in ('Bank Transfer', 'Credit Card', 'Cash', 'Credit Note', 'Cheque', 'Other')),
    reference_note text,
    received_by text default 'accounting',
    paid_at timestamptz not null default now()
);

create index idx_payments_payment_no on public.payments(payment_no);
create index idx_payments_customer_card_id on public.payments(customer_card_id);
create index idx_payments_order_no on public.payments(order_no);
create index idx_payments_paid_at on public.payments(paid_at desc);

-- ==========================================================================================
-- 7. TABLE: public.erp_settings
-- Master configuration store: Base pricing, Colors, Motors, Fabrics, BOM deduction formulas
-- ==========================================================================================
create table public.erp_settings (
    id uuid primary key default gen_random_uuid(),
    setting_key text not null unique, -- e.g. 'product_pricing', 'frame_colors', 'motor_options', 'fabric_ranges', 'bom_rules'
    setting_value jsonb not null default '{}'::jsonb,
    updated_at timestamptz not null default now()
);

create index idx_erp_settings_key on public.erp_settings(setting_key);

-- ==========================================================================================
-- 8. ROW LEVEL SECURITY (RLS) POLICIES
-- Configured for seamless internal ERP & Customer Portal operations using Supabase anon/service key
-- ==========================================================================================
alter table public.contacts enable row level security;
alter table public.inventory_items enable row level security;
alter table public.inventory_transactions enable row level security;
alter table public.orders enable row level security;
alter table public.work_orders enable row level security;
alter table public.payments enable row level security;
alter table public.erp_settings enable row level security;

create policy "Allow public read and write for internal ERP on contacts"
    on public.contacts for all using (true) with check (true);

create policy "Allow public read and write for internal ERP on inventory_items"
    on public.inventory_items for all using (true) with check (true);

create policy "Allow public read and write for internal ERP on inventory_transactions"
    on public.inventory_transactions for all using (true) with check (true);

create policy "Allow public read and write for internal ERP on orders"
    on public.orders for all using (true) with check (true);

create policy "Allow public read and write for internal ERP on work_orders"
    on public.work_orders for all using (true) with check (true);

create policy "Allow public read and write for internal ERP on payments"
    on public.payments for all using (true) with check (true);

create policy "Allow public read and write for internal ERP on erp_settings"
    on public.erp_settings for all using (true) with check (true);

-- ==========================================================================================
-- 9. ANALYTICAL & EXTRACTION SQL VIEWS
-- ==========================================================================================

-- 9.1 View: Low Stock & Reorder Alerts
create or replace view public.v_low_stock_alerts as
select
    i.id,
    i.sku,
    i.name,
    i.category,
    i.unit,
    i.stock_qty,
    i.min_qty,
    (i.min_qty - i.stock_qty) as shortage_qty,
    i.unit_cost,
    round(greatest(i.min_qty * 2 - i.stock_qty, i.min_qty) * i.unit_cost, 2) as est_reorder_cost,
    i.supplier_card_id,
    c.name as supplier_name,
    c.phone as supplier_phone,
    c.email as supplier_email,
    i.location,
    case
        when i.stock_qty <= 0 then 'CRITICAL_OUT'
        when i.stock_qty < i.min_qty then 'BELOW_MIN'
        else 'NEAR_MIN'
    end as alert_level
from public.inventory_items i
left join public.contacts c on c.card_id = i.supplier_card_id
where i.stock_qty <= (i.min_qty * 1.2)
order by (i.stock_qty - i.min_qty) asc;

-- 9.2 View: Sales Summary by Product Line
create or replace view public.v_sales_summary_by_product as
select
    o.product_code,
    count(o.id) as total_orders_count,
    sum(o.qty) as total_units_sold,
    round(avg(o.discount_percent), 2) as avg_discount_percent,
    round(sum(o.subtotal), 2) as total_subtotal_ex_gst,
    round(sum(o.gst), 2) as total_gst_amount,
    round(sum(o.total_amount), 2) as total_revenue_inc_gst,
    round(sum(o.paid_amount), 2) as total_collected_amount,
    round(sum(o.total_amount - o.paid_amount), 2) as total_outstanding_amount,
    count(*) filter (where o.source = 'Portal') as portal_orders_count,
    count(*) filter (where o.source = 'Internal') as internal_orders_count
from public.orders o
where o.portal_status != 'Rejected'
group by o.product_code
order by total_revenue_inc_gst desc;

-- 9.3 View: Factory 6-Stage Pipeline Counts & Bottleneck Monitor
create or replace view public.v_factory_stage_counts as
select
    w.current_stage,
    case w.current_stage
        when 'Pending'   then 0
        when 'Fabric'    then 1
        when 'Cutting'   then 2
        when 'Coating'   then 3
        when 'Assemble'  then 4
        when 'Packing'   then 5
        when 'Dispatch'  then 6
        when 'Completed' then 7
        else 99
    end as stage_sequence,
    count(w.id) as active_jobs_count,
    sum(w.qty) as total_units_in_stage,
    count(*) filter (where w.has_issue = true) as issue_jobs_count,
    count(*) filter (where w.due_date is not null and w.due_date < current_date and w.current_stage not in ('Dispatch', 'Completed')) as overdue_jobs_count
from public.work_orders w
group by w.current_stage
order by stage_sequence asc;

-- 9.4 View: Customer A/R Aging & Credit Limit Health
create or replace view public.v_customer_ar_aging as
select
    c.card_id as customer_card_id,
    c.name as customer_name,
    c.card_type,
    c.suburb,
    c.state,
    c.phone,
    c.email,
    c.credit_term,
    round(c.credit_limit, 2) as credit_limit,
    round(c.ar_balance, 2) as current_ar_balance,
    round(c.credit_limit - c.ar_balance, 2) as available_credit,
    case
        when c.credit_limit > 0 and c.ar_balance > c.credit_limit then 'OVER_LIMIT'
        when c.credit_limit > 0 and c.ar_balance >= (c.credit_limit * 0.8) then 'NEAR_LIMIT'
        else 'HEALTHY'
    end as credit_status,
    count(o.id) as total_orders,
    coalesce(round(sum(o.total_amount) filter (where o.payment_status != 'Paid'), 2), 0.00) as unpaid_orders_total,
    coalesce(round(sum(o.total_amount - o.paid_amount) filter (where o.payment_status != 'Paid' and o.created_at >= now() - interval '30 days'), 2), 0.00) as aging_0_30_days,
    coalesce(round(sum(o.total_amount - o.paid_amount) filter (where o.payment_status != 'Paid' and o.created_at < now() - interval '30 days' and o.created_at >= now() - interval '60 days'), 2), 0.00) as aging_31_60_days,
    coalesce(round(sum(o.total_amount - o.paid_amount) filter (where o.payment_status != 'Paid' and o.created_at < now() - interval '60 days'), 2), 0.00) as aging_60_plus_days
from public.contacts c
left join public.orders o on o.customer_card_id = c.card_id and o.portal_status = 'Approved'
where c.category = 'Customer'
group by c.id, c.card_id, c.name, c.card_type, c.suburb, c.state, c.phone, c.email, c.credit_term, c.credit_limit, c.ar_balance
order by c.ar_balance desc;

-- ==========================================================================================
-- 10. MASTER ERP SETTINGS PRESETS ONLY (Business tables remain clean and empty)
-- ==========================================================================================
insert into public.erp_settings (setting_key, setting_value) values
('product_pricing', '{"FAA": {"name": "Folding Arm Awning (FAA)", "base_price": 1850, "per_sqm": 220}, "WA": {"name": "Window Awning (WA)", "base_price": 980, "per_sqm": 160}, "OZTECH": {"name": "OZTECH Retractable Pergola", "base_price": 3400, "per_sqm": 310}, "Genius": {"name": "Genius Roller System", "base_price": 1250, "per_sqm": 180}, "TruScreen": {"name": "TruScreen Zip Outdoor Blind", "base_price": 1150, "per_sqm": 175}, "Louvre": {"name": "Motorized Louvre Roof", "base_price": 3800, "per_sqm": 360}}'::jsonb),
('frame_colors', '["Monument", "Dulux Black", "Woodland Grey", "Surfmist", "Pearl White", "Jasper", "Anodised Silver"]'::jsonb),
('motor_options', '[{"name": "Somfy RTS", "surcharge": 450}, {"name": "Somfy WT Wired", "surcharge": 380}, {"name": "Alpha Tubular RTS", "surcharge": 280}, {"name": "Manual Crank Gearbox", "surcharge": 0}]'::jsonb),
('fabric_ranges', '["Ferrari 502", "Outlook 95% Charcoal", "Dickson Orchestra Acrylic", "TruScreen Zip Mesh 99%", "Aerofoil 200mm Aluminium"]'::jsonb)
on conflict (setting_key) do update set setting_value = excluded.setting_value, updated_at = now();
