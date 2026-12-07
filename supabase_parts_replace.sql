-- ==========================================================================================
-- GSWORLD TOTAL ERP SYSTEM — Replace Part List (public.part_catalog) with 166 Official Parts
-- 1. Adds dedicated `size` and `part_type` (PART / BRACKET / IDLER) columns to `part_catalog`
-- 2. Clears all previous part records from `part_catalog` (and legacy `catalog_items` PART rows)
-- 3. Inserts all 166 updated parts with Colour & SIZE (Code suffix = SIZE[0..2] + COLOUR[0..2])
--
-- Instructions:
--   Paste into Supabase Dashboard -> SQL Editor (https://lrpmdelrvebjzuqaskni.supabase.co)
--   and click "Run".
-- ==========================================================================================

-- 1. Ensure Part-specific columns exist on public.part_catalog
alter table public.part_catalog add column if not exists size text not null default '';
alter table public.part_catalog add column if not exists part_type text not null default 'PART';

create index if not exists idx_part_catalog_size on public.part_catalog(size);
create index if not exists idx_part_catalog_part_type on public.part_catalog(part_type);

-- 2. Remove all previously entered parts (keeps profile_catalog untouched)
delete from public.part_catalog;

do $$
begin
    if exists (
        select 1 from information_schema.tables
        where table_schema = 'public' and table_name = 'catalog_items'
    ) then
        delete from public.catalog_items where upper(coalesce(item_type, '')) = 'PART';
    end if;
end $$;

-- 3. Insert all 166 updated parts (Colour + SIZE schema)
insert into public.part_catalog (
    code, item_no, product, part_type, category, made_in, active, manufacture,
    part_name_eng, oztech_name, colour, size, length, unit, stock_qty, min_qty, unit_cost, location, img
) values
    ('FA-PCH-A1-15WH', 1, 'FAA', 'PART', 'Hardware & Brackets', 'CHINA', 'YES', 'DUOCAI', 'TITAN ARM', '타이탄용 암', 'WHITE', '1500', '1500', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PCH-A1-15BL', 1, 'FAA', 'PART', 'Hardware & Brackets', 'CHINA', 'YES', 'DUOCAI', 'TITAN ARM', '타이탄용 암', 'BLACK', '1500', '1500', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PCH-A1-15CH', 1, 'FAA', 'PART', 'Hardware & Brackets', 'CHINA', 'YES', 'DUOCAI', 'TITAN ARM', '타이탄용 암', 'CHARCOAL', '1500', '1500', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PCH-A1-15WO', 1, 'FAA', 'PART', 'Hardware & Brackets', 'CHINA', 'YES', 'DUOCAI', 'TITAN ARM', '타이탄용 암', 'WOODLAND GREY', '1500', '1500', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PCH-A1-20WH', 1, 'FAA', 'PART', 'Hardware & Brackets', 'CHINA', 'YES', 'DUOCAI', 'TITAN ARM', '타이탄용 암', 'WHITE', '2000', '2000', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PCH-A1-20BL', 1, 'FAA', 'PART', 'Hardware & Brackets', 'CHINA', 'YES', 'DUOCAI', 'TITAN ARM', '타이탄용 암', 'BLACK', '2000', '2000', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PCH-A1-20CH', 1, 'FAA', 'PART', 'Hardware & Brackets', 'CHINA', 'YES', 'DUOCAI', 'TITAN ARM', '타이탄용 암', 'CHARCOAL', '2000', '2000', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PCH-A1-20WO', 1, 'FAA', 'PART', 'Hardware & Brackets', 'CHINA', 'YES', 'DUOCAI', 'TITAN ARM', '타이탄용 암', 'WOODLAND GREY', '2000', '2000', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PCH-A1-25WH', 1, 'FAA', 'PART', 'Hardware & Brackets', 'CHINA', 'YES', 'DUOCAI', 'TITAN ARM', '타이탄용 암', 'WHITE', '2500', '2500', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PCH-A1-25BL', 1, 'FAA', 'PART', 'Hardware & Brackets', 'CHINA', 'YES', 'DUOCAI', 'TITAN ARM', '타이탄용 암', 'BLACK', '2500', '2500', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PCH-A1-25CH', 1, 'FAA', 'PART', 'Hardware & Brackets', 'CHINA', 'YES', 'DUOCAI', 'TITAN ARM', '타이탄용 암', 'CHARCOAL', '2500', '2500', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PCH-A1-25WO', 1, 'FAA', 'PART', 'Hardware & Brackets', 'CHINA', 'YES', 'DUOCAI', 'TITAN ARM', '타이탄용 암', 'WOODLAND GREY', '2500', '2500', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PCH-A1-30WH', 1, 'FAA', 'PART', 'Hardware & Brackets', 'CHINA', 'YES', 'DUOCAI', 'TITAN ARM', '타이탄용 암', 'WHITE', '3000', '3000', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PCH-A1-30BL', 1, 'FAA', 'PART', 'Hardware & Brackets', 'CHINA', 'YES', 'DUOCAI', 'TITAN ARM', '타이탄용 암', 'BLACK', '3000', '3000', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PCH-A1-30CH', 1, 'FAA', 'PART', 'Hardware & Brackets', 'CHINA', 'YES', 'DUOCAI', 'TITAN ARM', '타이탄용 암', 'CHARCOAL', '3000', '3000', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PCH-A1-30WO', 1, 'FAA', 'PART', 'Hardware & Brackets', 'CHINA', 'YES', 'DUOCAI', 'TITAN ARM', '타이탄용 암', 'WOODLAND GREY', '3000', '3000', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),

    ('FA-PCH-A2-15WH', 2, 'FAA', 'PART', 'Hardware & Brackets', 'CHINA', 'YES', 'DUOCAI', 'FAMILY ARM', '패밀리용 암', 'WHITE', '1500', '1500', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PCH-A2-15BL', 2, 'FAA', 'PART', 'Hardware & Brackets', 'CHINA', 'YES', 'DUOCAI', 'FAMILY ARM', '패밀리용 암', 'BLACK', '1500', '1500', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PCH-A2-15CH', 2, 'FAA', 'PART', 'Hardware & Brackets', 'CHINA', 'YES', 'DUOCAI', 'FAMILY ARM', '패밀리용 암', 'CHARCOAL', '1500', '1500', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PCH-A2-15WO', 2, 'FAA', 'PART', 'Hardware & Brackets', 'CHINA', 'YES', 'DUOCAI', 'FAMILY ARM', '패밀리용 암', 'WOODLAND GREY', '1500', '1500', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PCH-A2-20WH', 2, 'FAA', 'PART', 'Hardware & Brackets', 'CHINA', 'YES', 'DUOCAI', 'FAMILY ARM', '패밀리용 암', 'WHITE', '2000', '2000', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PCH-A2-20BL', 2, 'FAA', 'PART', 'Hardware & Brackets', 'CHINA', 'YES', 'DUOCAI', 'FAMILY ARM', '패밀리용 암', 'BLACK', '2000', '2000', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PCH-A2-20CH', 2, 'FAA', 'PART', 'Hardware & Brackets', 'CHINA', 'YES', 'DUOCAI', 'FAMILY ARM', '패밀리용 암', 'CHARCOAL', '2000', '2000', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PCH-A2-20WO', 2, 'FAA', 'PART', 'Hardware & Brackets', 'CHINA', 'YES', 'DUOCAI', 'FAMILY ARM', '패밀리용 암', 'WOODLAND GREY', '2000', '2000', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PCH-A2-25WH', 2, 'FAA', 'PART', 'Hardware & Brackets', 'CHINA', 'YES', 'DUOCAI', 'FAMILY ARM', '패밀리용 암', 'WHITE', '2500', '2500', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PCH-A2-25BL', 2, 'FAA', 'PART', 'Hardware & Brackets', 'CHINA', 'YES', 'DUOCAI', 'FAMILY ARM', '패밀리용 암', 'BLACK', '2500', '2500', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PCH-A2-25CH', 2, 'FAA', 'PART', 'Hardware & Brackets', 'CHINA', 'YES', 'DUOCAI', 'FAMILY ARM', '패밀리용 암', 'CHARCOAL', '2500', '2500', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PCH-A2-25WO', 2, 'FAA', 'PART', 'Hardware & Brackets', 'CHINA', 'YES', 'DUOCAI', 'FAMILY ARM', '패밀리용 암', 'WOODLAND GREY', '2500', '2500', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PCH-A2-30WH', 2, 'FAA', 'PART', 'Hardware & Brackets', 'CHINA', 'YES', 'DUOCAI', 'FAMILY ARM', '패밀리용 암', 'WHITE', '3000', '3000', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PCH-A2-30BL', 2, 'FAA', 'PART', 'Hardware & Brackets', 'CHINA', 'YES', 'DUOCAI', 'FAMILY ARM', '패밀리용 암', 'BLACK', '3000', '3000', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PCH-A2-30CH', 2, 'FAA', 'PART', 'Hardware & Brackets', 'CHINA', 'YES', 'DUOCAI', 'FAMILY ARM', '패밀리용 암', 'CHARCOAL', '3000', '3000', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PCH-A2-30WO', 2, 'FAA', 'PART', 'Hardware & Brackets', 'CHINA', 'YES', 'DUOCAI', 'FAMILY ARM', '패밀리용 암', 'WOODLAND GREY', '3000', '3000', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),

    ('FA-PCH-A3-15WH', 3, 'FAA', 'PART', 'Hardware & Brackets', 'CHINA', 'YES', 'DUOCAI', 'FAMILY ARM WITH LED', '패밀리용 암', 'WHITE', '1500', '1500', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PCH-A3-15BL', 3, 'FAA', 'PART', 'Hardware & Brackets', 'CHINA', 'YES', 'DUOCAI', 'FAMILY ARM WITH LED', '패밀리용 암', 'BLACK', '1500', '1500', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PCH-A3-15CH', 3, 'FAA', 'PART', 'Hardware & Brackets', 'CHINA', 'YES', 'DUOCAI', 'FAMILY ARM WITH LED', '패밀리용 암', 'CHARCOAL', '1500', '1500', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PCH-A3-15WO', 3, 'FAA', 'PART', 'Hardware & Brackets', 'CHINA', 'YES', 'DUOCAI', 'FAMILY ARM WITH LED', '패밀리용 암', 'WOODLAND GREY', '1500', '1500', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PCH-A3-20WH', 3, 'FAA', 'PART', 'Hardware & Brackets', 'CHINA', 'YES', 'DUOCAI', 'FAMILY ARM WITH LED', '패밀리용 암', 'WHITE', '2000', '2000', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PCH-A3-20BL', 3, 'FAA', 'PART', 'Hardware & Brackets', 'CHINA', 'YES', 'DUOCAI', 'FAMILY ARM WITH LED', '패밀리용 암', 'BLACK', '2000', '2000', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PCH-A3-20CH', 3, 'FAA', 'PART', 'Hardware & Brackets', 'CHINA', 'YES', 'DUOCAI', 'FAMILY ARM WITH LED', '패밀리용 암', 'CHARCOAL', '2000', '2000', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PCH-A3-20WO', 3, 'FAA', 'PART', 'Hardware & Brackets', 'CHINA', 'YES', 'DUOCAI', 'FAMILY ARM WITH LED', '패밀리용 암', 'WOODLAND GREY', '2000', '2000', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PCH-A3-25WH', 3, 'FAA', 'PART', 'Hardware & Brackets', 'CHINA', 'YES', 'DUOCAI', 'FAMILY ARM WITH LED', '패밀리용 암', 'WHITE', '2500', '2500', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PCH-A3-25BL', 3, 'FAA', 'PART', 'Hardware & Brackets', 'CHINA', 'YES', 'DUOCAI', 'FAMILY ARM WITH LED', '패밀리용 암', 'BLACK', '2500', '2500', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PCH-A3-25CH', 3, 'FAA', 'PART', 'Hardware & Brackets', 'CHINA', 'YES', 'DUOCAI', 'FAMILY ARM WITH LED', '패밀리용 암', 'CHARCOAL', '2500', '2500', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PCH-A3-25WO', 3, 'FAA', 'PART', 'Hardware & Brackets', 'CHINA', 'YES', 'DUOCAI', 'FAMILY ARM WITH LED', '패밀리용 암', 'WOODLAND GREY', '2500', '2500', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PCH-A3-30WH', 3, 'FAA', 'PART', 'Hardware & Brackets', 'CHINA', 'YES', 'DUOCAI', 'FAMILY ARM WITH LED', '패밀리용 암', 'WHITE', '3000', '3000', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PCH-A3-30BL', 3, 'FAA', 'PART', 'Hardware & Brackets', 'CHINA', 'YES', 'DUOCAI', 'FAMILY ARM WITH LED', '패밀리용 암', 'BLACK', '3000', '3000', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PCH-A3-30CH', 3, 'FAA', 'PART', 'Hardware & Brackets', 'CHINA', 'YES', 'DUOCAI', 'FAMILY ARM WITH LED', '패밀리용 암', 'CHARCOAL', '3000', '3000', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PCH-A3-30WO', 3, 'FAA', 'PART', 'Hardware & Brackets', 'CHINA', 'YES', 'DUOCAI', 'FAMILY ARM WITH LED', '패밀리용 암', 'WOODLAND GREY', '3000', '3000', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),

    ('FA-PCH-A4-LEMF', 4, 'FAA', 'PART', 'Hardware & Brackets', 'CHINA', 'YES', 'DUOCAI', 'TITAN ARM BRACKET', '타이탄 암브라켓', 'MF', 'LEFT', 'LEFT', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PCH-A4-LEWH', 4, 'FAA', 'PART', 'Hardware & Brackets', 'CHINA', 'YES', 'DUOCAI', 'TITAN ARM BRACKET', '타이탄 암브라켓', 'WHITE', 'LEFT', 'LEFT', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PCH-A4-LEBL', 4, 'FAA', 'PART', 'Hardware & Brackets', 'CHINA', 'YES', 'DUOCAI', 'TITAN ARM BRACKET', '타이탄 암브라켓', 'BLACK', 'LEFT', 'LEFT', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PCH-A4-LECH', 4, 'FAA', 'PART', 'Hardware & Brackets', 'CHINA', 'YES', 'DUOCAI', 'TITAN ARM BRACKET', '타이탄 암브라켓', 'CHARCOAL', 'LEFT', 'LEFT', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PCH-A4-LEWO', 4, 'FAA', 'PART', 'Hardware & Brackets', 'CHINA', 'YES', 'DUOCAI', 'TITAN ARM BRACKET', '타이탄 암브라켓', 'WOODLAND GREY', 'LEFT', 'LEFT', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PCH-A4-RIMF', 4, 'FAA', 'PART', 'Hardware & Brackets', 'CHINA', 'YES', 'DUOCAI', 'TITAN ARM BRACKET', '타이탄 암브라켓', 'MF', 'RIGHT', 'RIGHT', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PCH-A4-RIWH', 4, 'FAA', 'PART', 'Hardware & Brackets', 'CHINA', 'YES', 'DUOCAI', 'TITAN ARM BRACKET', '타이탄 암브라켓', 'WHITE', 'RIGHT', 'RIGHT', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PCH-A4-RIBL', 4, 'FAA', 'PART', 'Hardware & Brackets', 'CHINA', 'YES', 'DUOCAI', 'TITAN ARM BRACKET', '타이탄 암브라켓', 'BLACK', 'RIGHT', 'RIGHT', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PCH-A4-RICH', 4, 'FAA', 'PART', 'Hardware & Brackets', 'CHINA', 'YES', 'DUOCAI', 'TITAN ARM BRACKET', '타이탄 암브라켓', 'CHARCOAL', 'RIGHT', 'RIGHT', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PCH-A4-RIWO', 4, 'FAA', 'PART', 'Hardware & Brackets', 'CHINA', 'YES', 'DUOCAI', 'TITAN ARM BRACKET', '타이탄 암브라켓', 'WOODLAND GREY', 'RIGHT', 'RIGHT', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),

    ('FA-PKO-A5-COMF', 5, 'FAA', 'PART', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'FAMAIL FLEX ARM BRACKET BODY', '패밀리 플렉스 암브라켓', 'MF', 'COMMON', 'COMMON', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PKO-A5-COWH', 5, 'FAA', 'PART', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'FAMAIL FLEX ARM BRACKET BODY', '패밀리 플렉스 암브라켓', 'WHITE', 'COMMON', 'COMMON', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PKO-A5-COBL', 5, 'FAA', 'PART', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'FAMAIL FLEX ARM BRACKET BODY', '패밀리 플렉스 암브라켓', 'BLACK', 'COMMON', 'COMMON', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PKO-A5-COCH', 5, 'FAA', 'PART', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'FAMAIL FLEX ARM BRACKET BODY', '패밀리 플렉스 암브라켓', 'CHARCOAL', 'COMMON', 'COMMON', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PKO-A5-COWO', 5, 'FAA', 'PART', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'FAMAIL FLEX ARM BRACKET BODY', '패밀리 플렉스 암브라켓', 'WOODLAND GREY', 'COMMON', 'COMMON', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),

    ('FA-PKO-A8-LEMF', 8, 'FAA', 'PART', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'FAMAIL FLEX ARM BRACKET HEAD', '패밀리 플렉스 암브라켓', 'MF', 'LEFT', 'LEFT', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PKO-A8-LEWH', 8, 'FAA', 'PART', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'FAMAIL FLEX ARM BRACKET HEAD', '패밀리 플렉스 암브라켓', 'WHITE', 'LEFT', 'LEFT', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PKO-A8-LEBL', 8, 'FAA', 'PART', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'FAMAIL FLEX ARM BRACKET HEAD', '패밀리 플렉스 암브라켓', 'BLACK', 'LEFT', 'LEFT', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PKO-A8-LECH', 8, 'FAA', 'PART', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'FAMAIL FLEX ARM BRACKET HEAD', '패밀리 플렉스 암브라켓', 'CHARCOAL', 'LEFT', 'LEFT', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PKO-A8-LEWO', 8, 'FAA', 'PART', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'FAMAIL FLEX ARM BRACKET HEAD', '패밀리 플렉스 암브라켓', 'WOODLAND GREY', 'LEFT', 'LEFT', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PKO-A8-RIMF', 8, 'FAA', 'PART', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'FAMAIL FLEX ARM BRACKET HEAD', '패밀리 플렉스 암브라켓', 'MF', 'RIGHT', 'RIGHT', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PKO-A8-RIWH', 8, 'FAA', 'PART', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'FAMAIL FLEX ARM BRACKET HEAD', '패밀리 플렉스 암브라켓', 'WHITE', 'RIGHT', 'RIGHT', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PKO-A8-RIBL', 8, 'FAA', 'PART', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'FAMAIL FLEX ARM BRACKET HEAD', '패밀리 플렉스 암브라켓', 'BLACK', 'RIGHT', 'RIGHT', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PKO-A8-RICH', 8, 'FAA', 'PART', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'FAMAIL FLEX ARM BRACKET HEAD', '패밀리 플렉스 암브라켓', 'CHARCOAL', 'RIGHT', 'RIGHT', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PKO-A8-RIWO', 8, 'FAA', 'PART', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'FAMAIL FLEX ARM BRACKET HEAD', '패밀리 플렉스 암브라켓', 'WOODLAND GREY', 'RIGHT', 'RIGHT', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),

    ('FA-PKO-A9-LEMF', 9, 'FAA', 'PART', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'KOMPAKT ARM BRACKET BODY', '패밀리 암브라켓', 'MF', 'LEFT', 'LEFT', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PKO-A9-LEWH', 9, 'FAA', 'PART', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'KOMPAKT ARM BRACKET BODY', '패밀리 암브라켓', 'WHITE', 'LEFT', 'LEFT', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PKO-A9-LEBL', 9, 'FAA', 'PART', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'KOMPAKT ARM BRACKET BODY', '패밀리 암브라켓', 'BLACK', 'LEFT', 'LEFT', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PKO-A9-LECH', 9, 'FAA', 'PART', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'KOMPAKT ARM BRACKET BODY', '패밀리 암브라켓', 'CHARCOAL', 'LEFT', 'LEFT', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PKO-A9-LEWO', 9, 'FAA', 'PART', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'KOMPAKT ARM BRACKET BODY', '패밀리 암브라켓', 'WOODLAND GREY', 'LEFT', 'LEFT', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PKO-A9-RIMF', 9, 'FAA', 'PART', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'KOMPAKT ARM BRACKET BODY', '패밀리 암브라켓', 'MF', 'RIGHT', 'RIGHT', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PKO-A9-RIWH', 9, 'FAA', 'PART', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'KOMPAKT ARM BRACKET BODY', '패밀리 암브라켓', 'WHITE', 'RIGHT', 'RIGHT', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PKO-A9-RIBL', 9, 'FAA', 'PART', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'KOMPAKT ARM BRACKET BODY', '패밀리 암브라켓', 'BLACK', 'RIGHT', 'RIGHT', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PKO-A9-RICH', 9, 'FAA', 'PART', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'KOMPAKT ARM BRACKET BODY', '패밀리 암브라켓', 'CHARCOAL', 'RIGHT', 'RIGHT', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PKO-A9-RIWO', 9, 'FAA', 'PART', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'KOMPAKT ARM BRACKET BODY', '패밀리 암브라켓', 'WOODLAND GREY', 'RIGHT', 'RIGHT', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),

    ('FA-PKO-A10-LEMF', 10, 'FAA', 'PART', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'KOMPAKT ARM BRACKET HEAD', '패밀리 암브라켓', 'MF', 'LEFT', 'LEFT', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PKO-A10-LEWH', 10, 'FAA', 'PART', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'KOMPAKT ARM BRACKET HEAD', '패밀리 암브라켓', 'WHITE', 'LEFT', 'LEFT', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PKO-A10-LEBL', 10, 'FAA', 'PART', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'KOMPAKT ARM BRACKET HEAD', '패밀리 암브라켓', 'BLACK', 'LEFT', 'LEFT', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PKO-A10-LECH', 10, 'FAA', 'PART', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'KOMPAKT ARM BRACKET HEAD', '패밀리 암브라켓', 'CHARCOAL', 'LEFT', 'LEFT', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PKO-A10-LEWO', 10, 'FAA', 'PART', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'KOMPAKT ARM BRACKET HEAD', '패밀리 암브라켓', 'WOODLAND GREY', 'LEFT', 'LEFT', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PKO-A10-RIMF', 10, 'FAA', 'PART', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'KOMPAKT ARM BRACKET HEAD', '패밀리 암브라켓', 'MF', 'RIGHT', 'RIGHT', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PKO-A10-RIWH', 10, 'FAA', 'PART', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'KOMPAKT ARM BRACKET HEAD', '패밀리 암브라켓', 'WHITE', 'RIGHT', 'RIGHT', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PKO-A10-RIBL', 10, 'FAA', 'PART', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'KOMPAKT ARM BRACKET HEAD', '패밀리 암브라켓', 'BLACK', 'RIGHT', 'RIGHT', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PKO-A10-RICH', 10, 'FAA', 'PART', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'KOMPAKT ARM BRACKET HEAD', '패밀리 암브라켓', 'CHARCOAL', 'RIGHT', 'RIGHT', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PKO-A10-RIWO', 10, 'FAA', 'PART', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'KOMPAKT ARM BRACKET HEAD', '패밀리 암브라켓', 'WOODLAND GREY', 'RIGHT', 'RIGHT', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),

    ('FA-PCH-A11-LEMF', 11, 'FAA', 'PART', 'Hardware & Brackets', 'CHINA', 'YES', 'ULK', 'MILLENIUM ARM BRACKET BODY SMALL', '밀레니엄 암브라켓', 'MF', 'LEFT', 'LEFT', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PCH-A11-RIMF', 11, 'FAA', 'PART', 'Hardware & Brackets', 'CHINA', 'YES', 'ULK', 'MILLENIUM ARM BRACKET BODY SMALL', '밀레니엄 암브라켓', 'MF', 'RIGHT', 'RIGHT', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),

    ('FA-PCH-A12-LEMF', 12, 'FAA', 'PART', 'Hardware & Brackets', 'CHINA', 'YES', 'ULK', 'MILLENIUM ARM BRACKET BODY LARGE', '밀레니엄 암브라켓', 'MF', 'LEFT', 'LEFT', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PCH-A12-RIMF', 12, 'FAA', 'PART', 'Hardware & Brackets', 'CHINA', 'YES', 'ULK', 'MILLENIUM ARM BRACKET BODY LARGE', '밀레니엄 암브라켓', 'MF', 'RIGHT', 'RIGHT', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),

    ('FA-BKO-A13-KIMF', 13, 'FAA', 'BRACKET', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'FRONT POLE BAR', '폴바 지지대', 'MF', 'KIT', 'KIT', 'KIT', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-BKO-A13-KIWH', 13, 'FAA', 'BRACKET', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'FRONT POLE BAR', '폴바 지지대', 'WHITE', 'KIT', 'KIT', 'KIT', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-BKO-A13-KIBL', 13, 'FAA', 'BRACKET', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'FRONT POLE BAR', '폴바 지지대', 'BLACK', 'KIT', 'KIT', 'KIT', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-BKO-A13-KICH', 13, 'FAA', 'BRACKET', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'FRONT POLE BAR', '폴바 지지대', 'CHARCOAL', 'KIT', 'KIT', 'KIT', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-BKO-A13-KIWO', 13, 'FAA', 'BRACKET', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'FRONT POLE BAR', '폴바 지지대', 'WOODLAND GREY', 'KIT', 'KIT', 'KIT', 0, 0, 15.00, 'Parts Shelf', ''),

    ('FA-BKO-A14-EAMF', 14, 'FAA', 'BRACKET', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'ROLLER TUBE', '롤러 튜브 브라켓', 'MF', 'EA', 'EA', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-BKO-A14-EAWH', 14, 'FAA', 'BRACKET', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'ROLLER TUBE', '롤러 튜브 브라켓', 'WHITE', 'EA', 'EA', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-BKO-A14-EABL', 14, 'FAA', 'BRACKET', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'ROLLER TUBE', '롤러 튜브 브라켓', 'BLACK', 'EA', 'EA', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-BKO-A14-EACH', 14, 'FAA', 'BRACKET', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'ROLLER TUBE', '롤러 튜브 브라켓', 'CHARCOAL', 'EA', 'EA', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-BKO-A14-EAWO', 14, 'FAA', 'BRACKET', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'ROLLER TUBE', '롤러 튜브 브라켓', 'WOODLAND GREY', 'EA', 'EA', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),

    ('FA-BKO-A15-EAWH', 15, 'FAA', 'BRACKET', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'NYLON BUSH', '나이론 부쉬', 'WHITE', 'EA', 'EA', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),

    ('FA-BKO-A16-EAMF', 16, 'FAA', 'BRACKET', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'TRAY', '트레이브라켓', 'MF', 'EA', 'EA', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-BKO-A16-EAWH', 16, 'FAA', 'BRACKET', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'TRAY', '트레이브라켓', 'WHITE', 'EA', 'EA', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-BKO-A16-EABL', 16, 'FAA', 'BRACKET', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'TRAY', '트레이브라켓', 'BLACK', 'EA', 'EA', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-BKO-A16-EACH', 16, 'FAA', 'BRACKET', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'TRAY', '트레이브라켓', 'CHARCOAL', 'EA', 'EA', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-BKO-A16-EAWO', 16, 'FAA', 'BRACKET', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'TRAY', '트레이브라켓', 'WOODLAND GREY', 'EA', 'EA', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),

    ('FA-BKO-A17-EAMF', 17, 'FAA', 'BRACKET', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'HOOD', '후드 브라켓', 'MF', 'EA', 'EA', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-BKO-A17-EAWH', 17, 'FAA', 'BRACKET', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'HOOD', '후드 브라켓', 'WHITE', 'EA', 'EA', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-BKO-A17-EABL', 17, 'FAA', 'BRACKET', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'HOOD', '후드 브라켓', 'BLACK', 'EA', 'EA', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-BKO-A17-EACH', 17, 'FAA', 'BRACKET', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'HOOD', '후드 브라켓', 'CHARCOAL', 'EA', 'EA', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-BKO-A17-EAWO', 17, 'FAA', 'BRACKET', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'HOOD', '후드 브라켓', 'WOODLAND GREY', 'EA', 'EA', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),

    ('FA-BKO-A18-EAMF', 18, 'FAA', 'BRACKET', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'BOTTOM', '버틈 브라켓', 'MF', 'EA', 'EA', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-BKO-A18-EAWH', 18, 'FAA', 'BRACKET', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'BOTTOM', '버틈 브라켓', 'WHITE', 'EA', 'EA', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-BKO-A18-EABL', 18, 'FAA', 'BRACKET', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'BOTTOM', '버틈 브라켓', 'BLACK', 'EA', 'EA', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-BKO-A18-EACH', 18, 'FAA', 'BRACKET', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'BOTTOM', '버틈 브라켓', 'CHARCOAL', 'EA', 'EA', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-BKO-A18-EAWO', 18, 'FAA', 'BRACKET', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'BOTTOM', '버틈 브라켓', 'WOODLAND GREY', 'EA', 'EA', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),

    ('FA-IKO-A19-EANO', 19, 'FAA', 'IDLER', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', '78MM IDLER WITH PIN', '78MM 아이들 원형핀', 'NO', 'EA', 'EA', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-IKO-A20-EANO', 20, 'FAA', 'IDLER', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', '70MM IDLER WITH PIN', '70MM 아이들 원형핀', 'NO', 'EA', 'EA', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-ICH-A21-EANO', 21, 'FAA', 'IDLER', 'Hardware & Brackets', 'CHINA', 'YES', 'SEO', '70MM CONE IDLER WITH PIN', '70MM 콘 아이들 원형핀', 'NO', 'EA', 'EA', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-IKO-A22-EANO', 22, 'FAA', 'IDLER', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', '78MM IDLER WITH DRIVE', '78MM 아이들 사각핀', 'NO', 'EA', 'EA', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-IKO-A23-EANO', 23, 'FAA', 'IDLER', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', '70MM IDLER WITH DRIVE', '70MM 아이들 사각핀', 'NO', 'EA', 'EA', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),

    ('FA-PKO-A24-EAMF', 24, 'FAA', 'PART', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'FAMILY END PLATE', '타이탄 엔드 플레이트', 'MF', 'EA', 'EA', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PKO-A24-EAWH', 24, 'FAA', 'PART', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'FAMILY END PLATE', '타이탄 엔드 플레이트', 'WHITE', 'EA', 'EA', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PKO-A24-EABL', 24, 'FAA', 'PART', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'FAMILY END PLATE', '타이탄 엔드 플레이트', 'BLACK', 'EA', 'EA', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PKO-A24-EACH', 24, 'FAA', 'PART', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'FAMILY END PLATE', '타이탄 엔드 플레이트', 'CHARCOAL', 'EA', 'EA', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PKO-A24-EAWO', 24, 'FAA', 'PART', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'FAMILY END PLATE', '타이탄 엔드 플레이트', 'WOODLAND GREY', 'EA', 'EA', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),

    ('FA-PKO-A25-EAMF', 25, 'FAA', 'PART', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'MILLENIUM END PLATE', '밀레니엄 플레이트', 'MF', 'EA', 'EA', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),

    ('FA-PKO-A26-PAWH', 26, 'FAA', 'PART', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'FAMILY END COVER', '패밀리 엔드커버', 'WHITE', 'PAIR', 'PAIR', 'PAIR', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PKO-A26-PABL', 26, 'FAA', 'PART', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'FAMILY END COVER', '패밀리 엔드커버', 'BLACK', 'PAIR', 'PAIR', 'PAIR', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PKO-A26-PACH', 26, 'FAA', 'PART', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'FAMILY END COVER', '패밀리 엔드커버', 'CHARCOAL', 'PAIR', 'PAIR', 'PAIR', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PKO-A26-PAWO', 26, 'FAA', 'PART', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'FAMILY END COVER', '패밀리 엔드커버', 'WOODLAND GREY', 'PAIR', 'PAIR', 'PAIR', 0, 0, 15.00, 'Parts Shelf', ''),

    ('FA-PCH-A27-PAWH', 27, 'FAA', 'PART', 'Hardware & Brackets', 'CHINA', 'YES', 'ULK', 'FAMILY FRONT END COVER', '패밀리 프론트 엔드 커버', 'WHITE', 'PAIR', 'PAIR', 'PAIR', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PCH-A27-PABL', 27, 'FAA', 'PART', 'Hardware & Brackets', 'CHINA', 'YES', 'ULK', 'FAMILY FRONT END COVER', '패밀리 프론트 엔드 커버', 'BLACK', 'PAIR', 'PAIR', 'PAIR', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PCH-A27-PACH', 27, 'FAA', 'PART', 'Hardware & Brackets', 'CHINA', 'YES', 'ULK', 'FAMILY FRONT END COVER', '패밀리 프론트 엔드 커버', 'CHARCOAL', 'PAIR', 'PAIR', 'PAIR', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PCH-A27-PAWO', 27, 'FAA', 'PART', 'Hardware & Brackets', 'CHINA', 'YES', 'ULK', 'FAMILY FRONT END COVER', '패밀리 프론트 엔드 커버', 'WOODLAND GREY', 'PAIR', 'PAIR', 'PAIR', 0, 0, 15.00, 'Parts Shelf', ''),

    ('FA-PKO-A28-PAMF', 28, 'FAA', 'PART', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'KOMPAKT FRONT END PLATE', '컴팩 프론트 엔드 플레이트', 'MF', 'PAIR', 'PAIR', 'PAIR', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PKO-A28-PAWH', 28, 'FAA', 'PART', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'KOMPAKT FRONT END PLATE', '컴팩 프론트 엔드 플레이트', 'WHITE', 'PAIR', 'PAIR', 'PAIR', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PKO-A28-PABL', 28, 'FAA', 'PART', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'KOMPAKT FRONT END PLATE', '컴팩 프론트 엔드 플레이트', 'BLACK', 'PAIR', 'PAIR', 'PAIR', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PKO-A28-PACH', 28, 'FAA', 'PART', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'KOMPAKT FRONT END PLATE', '컴팩 프론트 엔드 플레이트', 'CHARCOAL', 'PAIR', 'PAIR', 'PAIR', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PKO-A28-PAWO', 28, 'FAA', 'PART', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'KOMPAKT FRONT END PLATE', '컴팩 프론트 엔드 플레이트', 'WOODLAND GREY', 'PAIR', 'PAIR', 'PAIR', 0, 0, 15.00, 'Parts Shelf', ''),

    ('FA-PCH-A29-PAWH', 29, 'FAA', 'PART', 'Hardware & Brackets', 'CHINA', 'YES', 'ULK', 'KOMPAKT FRONT END COVER', '컴팩 프론트 엔드 커버', 'WHITE', 'PAIR', 'PAIR', 'PAIR', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PCH-A29-PABL', 29, 'FAA', 'PART', 'Hardware & Brackets', 'CHINA', 'YES', 'ULK', 'KOMPAKT FRONT END COVER', '컴팩 프론트 엔드 커버', 'BLACK', 'PAIR', 'PAIR', 'PAIR', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PCH-A29-PACH', 29, 'FAA', 'PART', 'Hardware & Brackets', 'CHINA', 'YES', 'ULK', 'KOMPAKT FRONT END COVER', '컴팩 프론트 엔드 커버', 'CHARCOAL', 'PAIR', 'PAIR', 'PAIR', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PCH-A29-PAWO', 29, 'FAA', 'PART', 'Hardware & Brackets', 'CHINA', 'YES', 'ULK', 'KOMPAKT FRONT END COVER', '컴팩 프론트 엔드 커버', 'WOODLAND GREY', 'PAIR', 'PAIR', 'PAIR', 0, 0, 15.00, 'Parts Shelf', ''),

    ('FA-PKO-A30-PAMF', 30, 'FAA', 'PART', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'MILLENIUM FRONT END PLATE', '밀레니엄 프론트 엔드 플레이트', 'MF', 'PAIR', 'PAIR', 'PAIR', 0, 0, 15.00, 'Parts Shelf', ''),

    ('FA-PCH-A31-PAWH', 31, 'FAA', 'PART', 'Hardware & Brackets', 'CHINA', 'YES', 'ULK', 'MILLENIUM FRONT END COVER', '밀레니엄 프론트 엔드 커버', 'WHITE', 'PAIR', 'PAIR', 'PAIR', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PCH-A31-PABL', 31, 'FAA', 'PART', 'Hardware & Brackets', 'CHINA', 'YES', 'ULK', 'MILLENIUM FRONT END COVER', '밀레니엄 프론트 엔드 커버', 'BLACK', 'PAIR', 'PAIR', 'PAIR', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PCH-A31-PACH', 31, 'FAA', 'PART', 'Hardware & Brackets', 'CHINA', 'YES', 'ULK', 'MILLENIUM FRONT END COVER', '밀레니엄 프론트 엔드 커버', 'CHARCOAL', 'PAIR', 'PAIR', 'PAIR', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PCH-A31-PAWO', 31, 'FAA', 'PART', 'Hardware & Brackets', 'CHINA', 'YES', 'ULK', 'MILLENIUM FRONT END COVER', '밀레니엄 프론트 엔드 커버', 'WOODLAND GREY', 'PAIR', 'PAIR', 'PAIR', 0, 0, 15.00, 'Parts Shelf', ''),

    ('FA-PCH-A32-EAWH', 32, 'FAA', 'PART', 'Hardware & Brackets', 'CHINA', 'YES', 'DUOCAI', 'GEAR BOX 11:1', '기어박스', 'WHITE', 'EA', 'EA', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PGE-A33-EAWH', 33, 'FAA', 'PART', 'Hardware & Brackets', 'GERMANY', 'YES', 'GAIGER', 'GEAR BOX 8:1', '기어박스(가이거)', 'WHITE', 'EA', 'EA', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-PGE-A34-EAWH', 34, 'FAA', 'PART', 'Hardware & Brackets', 'GERMANY', 'YES', 'LEWEN', 'GEAR BOX 4:1', '기어박스(르웬)', 'WHITE', 'EA', 'EA', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),

    ('FA-BKO-A35-EAMF', 35, 'FAA', 'BRACKET', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'WALL BRACKET', '벽 브라켓', 'MF', 'EA', 'EA', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-BKO-A35-EAWH', 35, 'FAA', 'BRACKET', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'WALL BRACKET', '벽 브라켓', 'WHITE', 'EA', 'EA', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-BKO-A35-EABL', 35, 'FAA', 'BRACKET', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'WALL BRACKET', '벽 브라켓', 'BLACK', 'EA', 'EA', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-BKO-A35-EACH', 35, 'FAA', 'BRACKET', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'WALL BRACKET', '벽 브라켓', 'CHARCOAL', 'EA', 'EA', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-BKO-A35-EAWO', 35, 'FAA', 'BRACKET', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'WALL BRACKET', '벽 브라켓', 'WOODLAND GREY', 'EA', 'EA', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),

    ('FA-BCH-A36-KIMF', 36, 'FAA', 'BRACKET', 'Hardware & Brackets', 'CHINA', 'YES', 'ULK', 'MILLENIUM WALL BRACKET', '밀레니엄 벽 브라켓', 'MF', 'KIT', 'KIT', 'KIT', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-BKO-A37-EAMF', 37, 'FAA', 'BRACKET', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'TOP MOUNT BRACKET', '탑 마운트', 'MF', 'EA', 'EA', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-BKO-A38-EAMF', 38, 'FAA', 'BRACKET', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', '22D RAFTER BRACKET', '22도 라프터 브라켓', 'MF', 'EA', 'EA', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-BKO-A39-EAMF', 39, 'FAA', 'BRACKET', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', '10D RAFTER BRACKET', '10도 라프터 브라켓', 'MF', 'EA', 'EA', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-BKO-A40-EAMF', 40, 'FAA', 'BRACKET', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'UNDER EAVE MOUNT BRACKET', '지붕 아래 마운트', 'MF', 'EA', 'EA', 'EA', 0, 0, 15.00, 'Parts Shelf', ''),
    ('FA-BKO-A41-EAMF', 41, 'FAA', 'BRACKET', 'Hardware & Brackets', 'KOREA', 'YES', 'OZTECH', 'ROOF TILE MOUNT BRACKET', '지붕 브라켓', 'MF', 'EA', 'EA', 'EA', 0, 0, 15.00, 'Parts Shelf', '')
on conflict (code) do update set
    item_no       = excluded.item_no,
    product       = excluded.product,
    part_type     = excluded.part_type,
    category      = excluded.category,
    made_in       = excluded.made_in,
    active        = excluded.active,
    manufacture   = excluded.manufacture,
    part_name_eng = excluded.part_name_eng,
    oztech_name   = excluded.oztech_name,
    colour        = excluded.colour,
    size          = excluded.size,
    length        = excluded.length,
    unit          = excluded.unit,
    updated_at    = now();
