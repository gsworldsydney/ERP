-- ==========================================================================================
-- GSWORLD TOTAL ERP SYSTEM — Separate Profile & Part Inventory Database Migration
-- Splits unified `public.catalog_items` into two independent master tables:
--   1. `public.profile_catalog` (+ `public.profiles` & `public.rack_inventory` for 3D Racks)
--   2. `public.part_catalog`    (Dedicated Parts Master + Stock Qty / Min Safety / Bin Location)
--
-- Instructions:
--   Paste into Supabase Dashboard -> SQL Editor (https://lrpmdelrvebjzuqaskni.supabase.co)
--   and click "Run". Existing data from `catalog_items` & `rack_inventory` is migrated safely.
-- ==========================================================================================

-- ------------------------------------------------------------------------------------------
-- 1. TABLE: public.profile_catalog (Dedicated Aluminium Profiles Master List)
-- ------------------------------------------------------------------------------------------
create table if not exists public.profile_catalog (
    code text primary key,
    item_no integer not null default 1,
    product text not null default '',
    made_in text not null default '',
    active text not null default 'YES' check (active in ('YES', 'NO')),
    manufacture text not null default '',
    part_name_eng text not null default '',
    oztech_name text not null default '',
    colour text not null default '',
    length text not null default '',
    mold_no text not null default '',
    weight text not null default '',
    unit_cost numeric(12, 2) not null default 38.00,
    img text not null default '',
    updated_at timestamptz not null default now()
);

create index if not exists idx_profile_catalog_item_no on public.profile_catalog(item_no);
create index if not exists idx_profile_catalog_product on public.profile_catalog(product);
create index if not exists idx_profile_catalog_active on public.profile_catalog(active);

-- ------------------------------------------------------------------------------------------
-- 2. TABLE: public.part_catalog (Dedicated Parts Master List & Stock Ledger)
-- ------------------------------------------------------------------------------------------
create table if not exists public.part_catalog (
    code text primary key,
    item_no integer not null default 1,
    product text not null default '',
    category text not null default 'Hardware & Brackets',
    made_in text not null default '',
    active text not null default 'YES' check (active in ('YES', 'NO')),
    manufacture text not null default '',
    part_name_eng text not null default '',
    oztech_name text not null default '',
    colour text not null default '',
    length text not null default '',
    mold_no text not null default '',
    weight text not null default '',
    unit text not null default 'EA',
    stock_qty numeric(12, 2) not null default 0 check (stock_qty >= 0),
    min_qty numeric(12, 2) not null default 0 check (min_qty >= 0),
    unit_cost numeric(12, 2) not null default 15.00,
    location text not null default 'Parts Shelf',
    supplier_card_id text not null default '',
    img text not null default '',
    updated_at timestamptz not null default now()
);

create index if not exists idx_part_catalog_item_no on public.part_catalog(item_no);
create index if not exists idx_part_catalog_product on public.part_catalog(product);
create index if not exists idx_part_catalog_category on public.part_catalog(category);
create index if not exists idx_part_catalog_active on public.part_catalog(active);

-- ------------------------------------------------------------------------------------------
-- 3. DATA MIGRATION FROM LEGACY public.catalog_items (Idempotent / Safe to Re-Run)
-- ------------------------------------------------------------------------------------------
do $$
begin
    if exists (
        select 1 from information_schema.tables
        where table_schema = 'public' and table_name = 'catalog_items'
    ) then
        -- 3A. Copy all PROFILE rows into public.profile_catalog
        insert into public.profile_catalog (
            code, item_no, product, made_in, active, manufacture,
            part_name_eng, oztech_name, colour, length, mold_no, weight, img, updated_at
        )
        select
            c.code,
            coalesce(c.item_no, 1),
            coalesce(c.product, ''),
            coalesce(c.made_in, ''),
            case when upper(coalesce(c.active, 'YES')) = 'NO' then 'NO' else 'YES' end,
            coalesce(c.manufacture, ''),
            coalesce(c.part_name_eng, ''),
            coalesce(c.oztech_name, ''),
            coalesce(c.colour, ''),
            coalesce(c.length, ''),
            coalesce(c.mold_no, ''),
            coalesce(c.weight, ''),
            coalesce(c.img, ''),
            coalesce(c.updated_at, now())
        from public.catalog_items c
        where upper(coalesce(c.item_type, 'PROFILE')) = 'PROFILE'
        on conflict (code) do update set
            item_no       = excluded.item_no,
            product       = excluded.product,
            made_in       = excluded.made_in,
            active        = excluded.active,
            manufacture   = excluded.manufacture,
            part_name_eng = excluded.part_name_eng,
            oztech_name   = excluded.oztech_name,
            colour        = excluded.colour,
            length        = excluded.length,
            mold_no       = excluded.mold_no,
            weight        = excluded.weight,
            img           = excluded.img,
            updated_at    = excluded.updated_at;

        -- 3B. Copy all PART rows into public.part_catalog (merging any existing rack_inventory stock_qty)
        insert into public.part_catalog (
            code, item_no, product, category, made_in, active, manufacture,
            part_name_eng, oztech_name, colour, length, mold_no, weight,
            unit, stock_qty, min_qty, location, img, updated_at
        )
        select
            c.code,
            coalesce(c.item_no, 1),
            coalesce(c.product, ''),
            case
                when upper(coalesce(c.part_name_eng, '') || ' ' || c.code) ~ '(MOTOR|SOMFY|ALPHA|LINAK|REMOTE|SENSOR|LED|TUBE)' then 'Motors & Electronics'
                when upper(coalesce(c.part_name_eng, '') || ' ' || c.code) ~ '(FABRIC|MESH|FERRARI|DICKSON|ACRYLIC|PVC|SKIN)' then 'Fabrics & Mesh'
                when upper(coalesce(c.part_name_eng, '') || ' ' || c.code) ~ '(POWDER|COAT|DULUX|SPRAY)' then 'Powder Coat & Consumables'
                else 'Hardware & Brackets'
            end,
            coalesce(c.made_in, ''),
            case when upper(coalesce(c.active, 'YES')) = 'NO' then 'NO' else 'YES' end,
            coalesce(c.manufacture, ''),
            coalesce(c.part_name_eng, ''),
            coalesce(c.oztech_name, ''),
            coalesce(c.colour, ''),
            coalesce(c.length, ''),
            coalesce(c.mold_no, ''),
            coalesce(c.weight, ''),
            'EA',
            coalesce(rk.total_qty, 0),
            coalesce(rk.max_min_qty, 0),
            coalesce(nullif(rk.rack_loc, ''), 'Parts Shelf'),
            coalesce(c.img, ''),
            coalesce(c.updated_at, now())
        from public.catalog_items c
        left join lateral (
            select
                sum(ri.qty)::numeric(12,2) as total_qty,
                max(ri.min_qty)::numeric(12,2) as max_min_qty,
                string_agg(ri.rack_id || '·' || coalesce(ri.layer_label, 'L' || ri.tier::text), ', ') as rack_loc
            from public.rack_inventory ri
            where upper(ri.profile_code) = upper(c.code)
        ) rk on true
        where upper(coalesce(c.item_type, 'PROFILE')) = 'PART'
        on conflict (code) do update set
            item_no       = excluded.item_no,
            product       = excluded.product,
            made_in       = excluded.made_in,
            active        = excluded.active,
            manufacture   = excluded.manufacture,
            part_name_eng = excluded.part_name_eng,
            oztech_name   = excluded.oztech_name,
            colour        = excluded.colour,
            length        = excluded.length,
            mold_no       = excluded.mold_no,
            weight        = excluded.weight,
            img           = excluded.img,
            updated_at    = excluded.updated_at;
    end if;
end $$;

-- ------------------------------------------------------------------------------------------
-- 4. ROW LEVEL SECURITY & REALTIME PUBLICATION
-- ------------------------------------------------------------------------------------------
alter table public.profile_catalog enable row level security;
alter table public.part_catalog enable row level security;

drop policy if exists "profile_catalog_public_all" on public.profile_catalog;
create policy "profile_catalog_public_all"
    on public.profile_catalog for all using (true) with check (true);

drop policy if exists "part_catalog_public_all" on public.part_catalog;
create policy "part_catalog_public_all"
    on public.part_catalog for all using (true) with check (true);

do $$ begin
    begin alter publication supabase_realtime add table public.profile_catalog; exception when duplicate_object then null; end;
    begin alter publication supabase_realtime add table public.part_catalog; exception when duplicate_object then null; end;
end $$;
