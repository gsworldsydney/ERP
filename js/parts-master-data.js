// ============================================================================
// GSWORLD TOTAL ERP SYSTEM — Master Part List Data & Part Code Rule Engine
// File: js/parts-master-data.js
// Canonical 166-row Part Master List (FAA Parts / Brackets / Idlers)
// Code Suffix Rule: last 4 chars = SIZE(first 2 chars) + COLOUR(first 2 chars)
//   e.g. SIZE="1500", Colour="WHITE"        -> -15WH  (FA-PCH-A1-15WH)
//        SIZE="LEFT", Colour="MF"           -> -LEMF  (FA-PCH-A4-LEMF)
//        SIZE="COMMON", Colour="CHARCOAL"   -> -COCH  (FA-PKO-A5-COCH)
//        SIZE="KIT", Colour="WOODLAND GREY" -> -KIWO  (FA-BKO-A13-KIWO)
//        SIZE="EA", Colour="NO"             -> -EANO  (FA-IKO-A19-EANO)
//        SIZE="PAIR", Colour="BLACK"        -> -PABL  (FA-PKO-A26-PABL)
// ============================================================================

(function (window) {
    'use strict';

    const PART_MASTER_VERSION = '2026-12-07-v2';

    function extractPartSizeCode2(sizeRaw) {
        const clean = String(sizeRaw ?? '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
        if (!clean) return '';
        return clean.slice(0, 2);
    }

    function extractPartColourCode2(colourRaw) {
        const trimmed = String(colourRaw ?? '').trim().toUpperCase();
        if (!trimmed) return '';
        const koMap = {
            '블랙': 'BL', '검정': 'BL',
            '화이트': 'WH', '백색': 'WH', '흰색': 'WH',
            '차콜': 'CH',
            '우드': 'WO', '우드랜드': 'WO',
            '실버': 'SL', '은색': 'SL',
            '밀피니시': 'MF', '무도장': 'MF',
            '브론즈': 'BR',
            '그레이': 'GR', '회색': 'GR',
            '없음': 'NO'
        };
        for (const [k, v] of Object.entries(koMap)) {
            if (trimmed.includes(k)) return v;
        }
        return trimmed.replace(/[^A-Z0-9]/g, '').slice(0, 2);
    }

    function extractCountryCode2(madeInRaw) {
        const trimmed = String(madeInRaw ?? '').trim().toUpperCase();
        if (!trimmed) return '';
        const koMap = {
            '한국': 'KO', '대한민국': 'KO',
            '중국': 'CH',
            '독일': 'GE',
            '말레이시아': 'MA',
            '호주': 'AU',
            '베트남': 'VI',
            '대만': 'TA',
            '일본': 'JP',
            '미국': 'US',
            '이탈리아': 'IT'
        };
        for (const [k, v] of Object.entries(koMap)) {
            if (trimmed.includes(k)) return v;
        }
        return trimmed.replace(/[^A-Z0-9]/g, '').slice(0, 2);
    }

    function buildPartCode({ product, partType, madeIn, active, no, size, colour }) {
        const prod2 = String(product || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 2);
        const type1 = String(partType || 'PART').trim().toUpperCase().charAt(0) || 'P';
        const country2 = extractCountryCode2(madeIn);
        const active1 = String(active || 'YES').trim().toUpperCase() === 'NO' ? 'N' : 'A';
        const noNum = parseInt(no, 10);
        const noStr = (!isNaN(noNum) && noNum > 0) ? String(noNum) : '';
        if (!prod2 || prod2.length < 2 || !country2 || country2.length < 2 || !noStr) return '';
        const base = `${prod2}-${type1}${country2}-${active1}${noStr}`;
        const size2 = extractPartSizeCode2(size);
        const col2 = extractPartColourCode2(colour);
        const suffix = `${size2}${col2}`;
        return suffix ? `${base}-${suffix}` : base;
    }

    function applySizeColourSuffixToPartCode(existingCode, size, colour) {
        const cleanCode = String(existingCode || '').trim().toUpperCase();
        const size2 = extractPartSizeCode2(size);
        const col2 = extractPartColourCode2(colour);
        const suffix = `${size2}${col2}`;
        if (!cleanCode) return '';
        if (!suffix) return cleanCode;
        // Replace trailing -XXXX (4-char size2+col2) segment if present on a 4-segment part code
        const parts = cleanCode.split('-');
        if (parts.length >= 4) {
            parts[parts.length - 1] = suffix;
            return parts.join('-');
        }
        return `${cleanCode}-${suffix}`;
    }

    function inferUnitFromPartSize(sizeRaw, codeRaw = '', nameRaw = '') {
        const c = String(codeRaw || '').trim().toUpperCase();
        const n = String(nameRaw || '').trim().toUpperCase();
        // Folding Arm parts (FA-PCH-A1, FA-PCH-A2, FA-PCH-A3) are always managed in PAIRs (2 arms = 1 pair)
        if (/^FA-PCH-A[123]-/.test(c) || (/\bARM\b/.test(n) && !/BRACKET|CAP|PLASTIC/.test(n))) {
            return 'PAIR';
        }
        const s = String(sizeRaw || '').trim().toUpperCase();
        if (s === 'PAIR') return 'PAIR';
        if (s === 'KIT') return 'KIT';
        return 'EA';
    }

    // Compact row tuples: [no, code, product, partType, madeIn, active, manufacture, partNameEng, oztechName, colour, size]
    const RAW_PART_TUPLES = [
        [1, 'FA-PCH-A1-15WH', 'FAA', 'PART', 'CHINA', 'YES', 'DUOCAI', 'TITAN ARM', '타이탄용 암', 'WHITE', '1500'],
        [1, 'FA-PCH-A1-15BL', 'FAA', 'PART', 'CHINA', 'YES', 'DUOCAI', 'TITAN ARM', '타이탄용 암', 'BLACK', '1500'],
        [1, 'FA-PCH-A1-15CH', 'FAA', 'PART', 'CHINA', 'YES', 'DUOCAI', 'TITAN ARM', '타이탄용 암', 'CHARCOAL', '1500'],
        [1, 'FA-PCH-A1-15WO', 'FAA', 'PART', 'CHINA', 'YES', 'DUOCAI', 'TITAN ARM', '타이탄용 암', 'WOODLAND GREY', '1500'],
        [1, 'FA-PCH-A1-20WH', 'FAA', 'PART', 'CHINA', 'YES', 'DUOCAI', 'TITAN ARM', '타이탄용 암', 'WHITE', '2000'],
        [1, 'FA-PCH-A1-20BL', 'FAA', 'PART', 'CHINA', 'YES', 'DUOCAI', 'TITAN ARM', '타이탄용 암', 'BLACK', '2000'],
        [1, 'FA-PCH-A1-20CH', 'FAA', 'PART', 'CHINA', 'YES', 'DUOCAI', 'TITAN ARM', '타이탄용 암', 'CHARCOAL', '2000'],
        [1, 'FA-PCH-A1-20WO', 'FAA', 'PART', 'CHINA', 'YES', 'DUOCAI', 'TITAN ARM', '타이탄용 암', 'WOODLAND GREY', '2000'],
        [1, 'FA-PCH-A1-25WH', 'FAA', 'PART', 'CHINA', 'YES', 'DUOCAI', 'TITAN ARM', '타이탄용 암', 'WHITE', '2500'],
        [1, 'FA-PCH-A1-25BL', 'FAA', 'PART', 'CHINA', 'YES', 'DUOCAI', 'TITAN ARM', '타이탄용 암', 'BLACK', '2500'],
        [1, 'FA-PCH-A1-25CH', 'FAA', 'PART', 'CHINA', 'YES', 'DUOCAI', 'TITAN ARM', '타이탄용 암', 'CHARCOAL', '2500'],
        [1, 'FA-PCH-A1-25WO', 'FAA', 'PART', 'CHINA', 'YES', 'DUOCAI', 'TITAN ARM', '타이탄용 암', 'WOODLAND GREY', '2500'],
        [1, 'FA-PCH-A1-30WH', 'FAA', 'PART', 'CHINA', 'YES', 'DUOCAI', 'TITAN ARM', '타이탄용 암', 'WHITE', '3000'],
        [1, 'FA-PCH-A1-30BL', 'FAA', 'PART', 'CHINA', 'YES', 'DUOCAI', 'TITAN ARM', '타이탄용 암', 'BLACK', '3000'],
        [1, 'FA-PCH-A1-30CH', 'FAA', 'PART', 'CHINA', 'YES', 'DUOCAI', 'TITAN ARM', '타이탄용 암', 'CHARCOAL', '3000'],
        [1, 'FA-PCH-A1-30WO', 'FAA', 'PART', 'CHINA', 'YES', 'DUOCAI', 'TITAN ARM', '타이탄용 암', 'WOODLAND GREY', '3000'],

        [2, 'FA-PCH-A2-15WH', 'FAA', 'PART', 'CHINA', 'YES', 'DUOCAI', 'FAMILY ARM', '패밀리용 암', 'WHITE', '1500'],
        [2, 'FA-PCH-A2-15BL', 'FAA', 'PART', 'CHINA', 'YES', 'DUOCAI', 'FAMILY ARM', '패밀리용 암', 'BLACK', '1500'],
        [2, 'FA-PCH-A2-15CH', 'FAA', 'PART', 'CHINA', 'YES', 'DUOCAI', 'FAMILY ARM', '패밀리용 암', 'CHARCOAL', '1500'],
        [2, 'FA-PCH-A2-15WO', 'FAA', 'PART', 'CHINA', 'YES', 'DUOCAI', 'FAMILY ARM', '패밀리용 암', 'WOODLAND GREY', '1500'],
        [2, 'FA-PCH-A2-20WH', 'FAA', 'PART', 'CHINA', 'YES', 'DUOCAI', 'FAMILY ARM', '패밀리용 암', 'WHITE', '2000'],
        [2, 'FA-PCH-A2-20BL', 'FAA', 'PART', 'CHINA', 'YES', 'DUOCAI', 'FAMILY ARM', '패밀리용 암', 'BLACK', '2000'],
        [2, 'FA-PCH-A2-20CH', 'FAA', 'PART', 'CHINA', 'YES', 'DUOCAI', 'FAMILY ARM', '패밀리용 암', 'CHARCOAL', '2000'],
        [2, 'FA-PCH-A2-20WO', 'FAA', 'PART', 'CHINA', 'YES', 'DUOCAI', 'FAMILY ARM', '패밀리용 암', 'WOODLAND GREY', '2000'],
        [2, 'FA-PCH-A2-25WH', 'FAA', 'PART', 'CHINA', 'YES', 'DUOCAI', 'FAMILY ARM', '패밀리용 암', 'WHITE', '2500'],
        [2, 'FA-PCH-A2-25BL', 'FAA', 'PART', 'CHINA', 'YES', 'DUOCAI', 'FAMILY ARM', '패밀리용 암', 'BLACK', '2500'],
        [2, 'FA-PCH-A2-25CH', 'FAA', 'PART', 'CHINA', 'YES', 'DUOCAI', 'FAMILY ARM', '패밀리용 암', 'CHARCOAL', '2500'],
        [2, 'FA-PCH-A2-25WO', 'FAA', 'PART', 'CHINA', 'YES', 'DUOCAI', 'FAMILY ARM', '패밀리용 암', 'WOODLAND GREY', '2500'],
        [2, 'FA-PCH-A2-30WH', 'FAA', 'PART', 'CHINA', 'YES', 'DUOCAI', 'FAMILY ARM', '패밀리용 암', 'WHITE', '3000'],
        [2, 'FA-PCH-A2-30BL', 'FAA', 'PART', 'CHINA', 'YES', 'DUOCAI', 'FAMILY ARM', '패밀리용 암', 'BLACK', '3000'],
        [2, 'FA-PCH-A2-30CH', 'FAA', 'PART', 'CHINA', 'YES', 'DUOCAI', 'FAMILY ARM', '패밀리용 암', 'CHARCOAL', '3000'],
        [2, 'FA-PCH-A2-30WO', 'FAA', 'PART', 'CHINA', 'YES', 'DUOCAI', 'FAMILY ARM', '패밀리용 암', 'WOODLAND GREY', '3000'],

        [3, 'FA-PCH-A3-15WH', 'FAA', 'PART', 'CHINA', 'YES', 'DUOCAI', 'FAMILY ARM WITH LED', '패밀리용 암', 'WHITE', '1500'],
        [3, 'FA-PCH-A3-15BL', 'FAA', 'PART', 'CHINA', 'YES', 'DUOCAI', 'FAMILY ARM WITH LED', '패밀리용 암', 'BLACK', '1500'],
        [3, 'FA-PCH-A3-15CH', 'FAA', 'PART', 'CHINA', 'YES', 'DUOCAI', 'FAMILY ARM WITH LED', '패밀리용 암', 'CHARCOAL', '1500'],
        [3, 'FA-PCH-A3-15WO', 'FAA', 'PART', 'CHINA', 'YES', 'DUOCAI', 'FAMILY ARM WITH LED', '패밀리용 암', 'WOODLAND GREY', '1500'],
        [3, 'FA-PCH-A3-20WH', 'FAA', 'PART', 'CHINA', 'YES', 'DUOCAI', 'FAMILY ARM WITH LED', '패밀리용 암', 'WHITE', '2000'],
        [3, 'FA-PCH-A3-20BL', 'FAA', 'PART', 'CHINA', 'YES', 'DUOCAI', 'FAMILY ARM WITH LED', '패밀리용 암', 'BLACK', '2000'],
        [3, 'FA-PCH-A3-20CH', 'FAA', 'PART', 'CHINA', 'YES', 'DUOCAI', 'FAMILY ARM WITH LED', '패밀리용 암', 'CHARCOAL', '2000'],
        [3, 'FA-PCH-A3-20WO', 'FAA', 'PART', 'CHINA', 'YES', 'DUOCAI', 'FAMILY ARM WITH LED', '패밀리용 암', 'WOODLAND GREY', '2000'],
        [3, 'FA-PCH-A3-25WH', 'FAA', 'PART', 'CHINA', 'YES', 'DUOCAI', 'FAMILY ARM WITH LED', '패밀리용 암', 'WHITE', '2500'],
        [3, 'FA-PCH-A3-25BL', 'FAA', 'PART', 'CHINA', 'YES', 'DUOCAI', 'FAMILY ARM WITH LED', '패밀리용 암', 'BLACK', '2500'],
        [3, 'FA-PCH-A3-25CH', 'FAA', 'PART', 'CHINA', 'YES', 'DUOCAI', 'FAMILY ARM WITH LED', '패밀리용 암', 'CHARCOAL', '2500'],
        [3, 'FA-PCH-A3-25WO', 'FAA', 'PART', 'CHINA', 'YES', 'DUOCAI', 'FAMILY ARM WITH LED', '패밀리용 암', 'WOODLAND GREY', '2500'],
        [3, 'FA-PCH-A3-30WH', 'FAA', 'PART', 'CHINA', 'YES', 'DUOCAI', 'FAMILY ARM WITH LED', '패밀리용 암', 'WHITE', '3000'],
        [3, 'FA-PCH-A3-30BL', 'FAA', 'PART', 'CHINA', 'YES', 'DUOCAI', 'FAMILY ARM WITH LED', '패밀리용 암', 'BLACK', '3000'],
        [3, 'FA-PCH-A3-30CH', 'FAA', 'PART', 'CHINA', 'YES', 'DUOCAI', 'FAMILY ARM WITH LED', '패밀리용 암', 'CHARCOAL', '3000'],
        [3, 'FA-PCH-A3-30WO', 'FAA', 'PART', 'CHINA', 'YES', 'DUOCAI', 'FAMILY ARM WITH LED', '패밀리용 암', 'WOODLAND GREY', '3000'],

        [4, 'FA-PCH-A4-LEMF', 'FAA', 'PART', 'CHINA', 'YES', 'DUOCAI', 'TITAN ARM BRACKET', '타이탄 암브라켓', 'MF', 'LEFT'],
        [4, 'FA-PCH-A4-LEWH', 'FAA', 'PART', 'CHINA', 'YES', 'DUOCAI', 'TITAN ARM BRACKET', '타이탄 암브라켓', 'WHITE', 'LEFT'],
        [4, 'FA-PCH-A4-LEBL', 'FAA', 'PART', 'CHINA', 'YES', 'DUOCAI', 'TITAN ARM BRACKET', '타이탄 암브라켓', 'BLACK', 'LEFT'],
        [4, 'FA-PCH-A4-LECH', 'FAA', 'PART', 'CHINA', 'YES', 'DUOCAI', 'TITAN ARM BRACKET', '타이탄 암브라켓', 'CHARCOAL', 'LEFT'],
        [4, 'FA-PCH-A4-LEWO', 'FAA', 'PART', 'CHINA', 'YES', 'DUOCAI', 'TITAN ARM BRACKET', '타이탄 암브라켓', 'WOODLAND GREY', 'LEFT'],
        [4, 'FA-PCH-A4-RIMF', 'FAA', 'PART', 'CHINA', 'YES', 'DUOCAI', 'TITAN ARM BRACKET', '타이탄 암브라켓', 'MF', 'RIGHT'],
        [4, 'FA-PCH-A4-RIWH', 'FAA', 'PART', 'CHINA', 'YES', 'DUOCAI', 'TITAN ARM BRACKET', '타이탄 암브라켓', 'WHITE', 'RIGHT'],
        [4, 'FA-PCH-A4-RIBL', 'FAA', 'PART', 'CHINA', 'YES', 'DUOCAI', 'TITAN ARM BRACKET', '타이탄 암브라켓', 'BLACK', 'RIGHT'],
        [4, 'FA-PCH-A4-RICH', 'FAA', 'PART', 'CHINA', 'YES', 'DUOCAI', 'TITAN ARM BRACKET', '타이탄 암브라켓', 'CHARCOAL', 'RIGHT'],
        [4, 'FA-PCH-A4-RIWO', 'FAA', 'PART', 'CHINA', 'YES', 'DUOCAI', 'TITAN ARM BRACKET', '타이탄 암브라켓', 'WOODLAND GREY', 'RIGHT'],

        [5, 'FA-PKO-A5-COMF', 'FAA', 'PART', 'KOREA', 'YES', 'OZTECH', 'FAMAIL FLEX ARM BRACKET BODY', '패밀리 플렉스 암브라켓', 'MF', 'COMMON'],
        [5, 'FA-PKO-A5-COWH', 'FAA', 'PART', 'KOREA', 'YES', 'OZTECH', 'FAMAIL FLEX ARM BRACKET BODY', '패밀리 플렉스 암브라켓', 'WHITE', 'COMMON'],
        [5, 'FA-PKO-A5-COBL', 'FAA', 'PART', 'KOREA', 'YES', 'OZTECH', 'FAMAIL FLEX ARM BRACKET BODY', '패밀리 플렉스 암브라켓', 'BLACK', 'COMMON'],
        [5, 'FA-PKO-A5-COCH', 'FAA', 'PART', 'KOREA', 'YES', 'OZTECH', 'FAMAIL FLEX ARM BRACKET BODY', '패밀리 플렉스 암브라켓', 'CHARCOAL', 'COMMON'],
        [5, 'FA-PKO-A5-COWO', 'FAA', 'PART', 'KOREA', 'YES', 'OZTECH', 'FAMAIL FLEX ARM BRACKET BODY', '패밀리 플렉스 암브라켓', 'WOODLAND GREY', 'COMMON'],

        [8, 'FA-PKO-A8-LEMF', 'FAA', 'PART', 'KOREA', 'YES', 'OZTECH', 'FAMAIL FLEX ARM BRACKET HEAD', '패밀리 플렉스 암브라켓', 'MF', 'LEFT'],
        [8, 'FA-PKO-A8-LEWH', 'FAA', 'PART', 'KOREA', 'YES', 'OZTECH', 'FAMAIL FLEX ARM BRACKET HEAD', '패밀리 플렉스 암브라켓', 'WHITE', 'LEFT'],
        [8, 'FA-PKO-A8-LEBL', 'FAA', 'PART', 'KOREA', 'YES', 'OZTECH', 'FAMAIL FLEX ARM BRACKET HEAD', '패밀리 플렉스 암브라켓', 'BLACK', 'LEFT'],
        [8, 'FA-PKO-A8-LECH', 'FAA', 'PART', 'KOREA', 'YES', 'OZTECH', 'FAMAIL FLEX ARM BRACKET HEAD', '패밀리 플렉스 암브라켓', 'CHARCOAL', 'LEFT'],
        [8, 'FA-PKO-A8-LEWO', 'FAA', 'PART', 'KOREA', 'YES', 'OZTECH', 'FAMAIL FLEX ARM BRACKET HEAD', '패밀리 플렉스 암브라켓', 'WOODLAND GREY', 'LEFT'],
        [8, 'FA-PKO-A8-RIMF', 'FAA', 'PART', 'KOREA', 'YES', 'OZTECH', 'FAMAIL FLEX ARM BRACKET HEAD', '패밀리 플렉스 암브라켓', 'MF', 'RIGHT'],
        [8, 'FA-PKO-A8-RIWH', 'FAA', 'PART', 'KOREA', 'YES', 'OZTECH', 'FAMAIL FLEX ARM BRACKET HEAD', '패밀리 플렉스 암브라켓', 'WHITE', 'RIGHT'],
        [8, 'FA-PKO-A8-RIBL', 'FAA', 'PART', 'KOREA', 'YES', 'OZTECH', 'FAMAIL FLEX ARM BRACKET HEAD', '패밀리 플렉스 암브라켓', 'BLACK', 'RIGHT'],
        [8, 'FA-PKO-A8-RICH', 'FAA', 'PART', 'KOREA', 'YES', 'OZTECH', 'FAMAIL FLEX ARM BRACKET HEAD', '패밀리 플렉스 암브라켓', 'CHARCOAL', 'RIGHT'],
        [8, 'FA-PKO-A8-RIWO', 'FAA', 'PART', 'KOREA', 'YES', 'OZTECH', 'FAMAIL FLEX ARM BRACKET HEAD', '패밀리 플렉스 암브라켓', 'WOODLAND GREY', 'RIGHT'],

        [9, 'FA-PKO-A9-LEMF', 'FAA', 'PART', 'KOREA', 'YES', 'OZTECH', 'KOMPAKT ARM BRACKET BODY', '패밀리 암브라켓', 'MF', 'LEFT'],
        [9, 'FA-PKO-A9-LEWH', 'FAA', 'PART', 'KOREA', 'YES', 'OZTECH', 'KOMPAKT ARM BRACKET BODY', '패밀리 암브라켓', 'WHITE', 'LEFT'],
        [9, 'FA-PKO-A9-LEBL', 'FAA', 'PART', 'KOREA', 'YES', 'OZTECH', 'KOMPAKT ARM BRACKET BODY', '패밀리 암브라켓', 'BLACK', 'LEFT'],
        [9, 'FA-PKO-A9-LECH', 'FAA', 'PART', 'KOREA', 'YES', 'OZTECH', 'KOMPAKT ARM BRACKET BODY', '패밀리 암브라켓', 'CHARCOAL', 'LEFT'],
        [9, 'FA-PKO-A9-LEWO', 'FAA', 'PART', 'KOREA', 'YES', 'OZTECH', 'KOMPAKT ARM BRACKET BODY', '패밀리 암브라켓', 'WOODLAND GREY', 'LEFT'],
        [9, 'FA-PKO-A9-RIMF', 'FAA', 'PART', 'KOREA', 'YES', 'OZTECH', 'KOMPAKT ARM BRACKET BODY', '패밀리 암브라켓', 'MF', 'RIGHT'],
        [9, 'FA-PKO-A9-RIWH', 'FAA', 'PART', 'KOREA', 'YES', 'OZTECH', 'KOMPAKT ARM BRACKET BODY', '패밀리 암브라켓', 'WHITE', 'RIGHT'],
        [9, 'FA-PKO-A9-RIBL', 'FAA', 'PART', 'KOREA', 'YES', 'OZTECH', 'KOMPAKT ARM BRACKET BODY', '패밀리 암브라켓', 'BLACK', 'RIGHT'],
        [9, 'FA-PKO-A9-RICH', 'FAA', 'PART', 'KOREA', 'YES', 'OZTECH', 'KOMPAKT ARM BRACKET BODY', '패밀리 암브라켓', 'CHARCOAL', 'RIGHT'],
        [9, 'FA-PKO-A9-RIWO', 'FAA', 'PART', 'KOREA', 'YES', 'OZTECH', 'KOMPAKT ARM BRACKET BODY', '패밀리 암브라켓', 'WOODLAND GREY', 'RIGHT'],

        [10, 'FA-PKO-A10-LEMF', 'FAA', 'PART', 'KOREA', 'YES', 'OZTECH', 'KOMPAKT ARM BRACKET HEAD', '패밀리 암브라켓', 'MF', 'LEFT'],
        [10, 'FA-PKO-A10-LEWH', 'FAA', 'PART', 'KOREA', 'YES', 'OZTECH', 'KOMPAKT ARM BRACKET HEAD', '패밀리 암브라켓', 'WHITE', 'LEFT'],
        [10, 'FA-PKO-A10-LEBL', 'FAA', 'PART', 'KOREA', 'YES', 'OZTECH', 'KOMPAKT ARM BRACKET HEAD', '패밀리 암브라켓', 'BLACK', 'LEFT'],
        [10, 'FA-PKO-A10-LECH', 'FAA', 'PART', 'KOREA', 'YES', 'OZTECH', 'KOMPAKT ARM BRACKET HEAD', '패밀리 암브라켓', 'CHARCOAL', 'LEFT'],
        [10, 'FA-PKO-A10-LEWO', 'FAA', 'PART', 'KOREA', 'YES', 'OZTECH', 'KOMPAKT ARM BRACKET HEAD', '패밀리 암브라켓', 'WOODLAND GREY', 'LEFT'],
        [10, 'FA-PKO-A10-RIMF', 'FAA', 'PART', 'KOREA', 'YES', 'OZTECH', 'KOMPAKT ARM BRACKET HEAD', '패밀리 암브라켓', 'MF', 'RIGHT'],
        [10, 'FA-PKO-A10-RIWH', 'FAA', 'PART', 'KOREA', 'YES', 'OZTECH', 'KOMPAKT ARM BRACKET HEAD', '패밀리 암브라켓', 'WHITE', 'RIGHT'],
        [10, 'FA-PKO-A10-RIBL', 'FAA', 'PART', 'KOREA', 'YES', 'OZTECH', 'KOMPAKT ARM BRACKET HEAD', '패밀리 암브라켓', 'BLACK', 'RIGHT'],
        [10, 'FA-PKO-A10-RICH', 'FAA', 'PART', 'KOREA', 'YES', 'OZTECH', 'KOMPAKT ARM BRACKET HEAD', '패밀리 암브라켓', 'CHARCOAL', 'RIGHT'],
        [10, 'FA-PKO-A10-RIWO', 'FAA', 'PART', 'KOREA', 'YES', 'OZTECH', 'KOMPAKT ARM BRACKET HEAD', '패밀리 암브라켓', 'WOODLAND GREY', 'RIGHT'],

        [11, 'FA-PCH-A11-LEMF', 'FAA', 'PART', 'CHINA', 'YES', 'ULK', 'MILLENIUM ARM BRACKET BODY SMALL', '밀레니엄 암브라켓', 'MF', 'LEFT'],
        [11, 'FA-PCH-A11-RIMF', 'FAA', 'PART', 'CHINA', 'YES', 'ULK', 'MILLENIUM ARM BRACKET BODY SMALL', '밀레니엄 암브라켓', 'MF', 'RIGHT'],

        [12, 'FA-PCH-A12-LEMF', 'FAA', 'PART', 'CHINA', 'YES', 'ULK', 'MILLENIUM ARM BRACKET BODY LARGE', '밀레니엄 암브라켓', 'MF', 'LEFT'],
        [12, 'FA-PCH-A12-RIMF', 'FAA', 'PART', 'CHINA', 'YES', 'ULK', 'MILLENIUM ARM BRACKET BODY LARGE', '밀레니엄 암브라켓', 'MF', 'RIGHT'],

        [13, 'FA-BKO-A13-KIMF', 'FAA', 'BRACKET', 'KOREA', 'YES', 'OZTECH', 'FRONT POLE BAR', '폴바 지지대', 'MF', 'KIT'],
        [13, 'FA-BKO-A13-KIWH', 'FAA', 'BRACKET', 'KOREA', 'YES', 'OZTECH', 'FRONT POLE BAR', '폴바 지지대', 'WHITE', 'KIT'],
        [13, 'FA-BKO-A13-KIBL', 'FAA', 'BRACKET', 'KOREA', 'YES', 'OZTECH', 'FRONT POLE BAR', '폴바 지지대', 'BLACK', 'KIT'],
        [13, 'FA-BKO-A13-KICH', 'FAA', 'BRACKET', 'KOREA', 'YES', 'OZTECH', 'FRONT POLE BAR', '폴바 지지대', 'CHARCOAL', 'KIT'],
        [13, 'FA-BKO-A13-KIWO', 'FAA', 'BRACKET', 'KOREA', 'YES', 'OZTECH', 'FRONT POLE BAR', '폴바 지지대', 'WOODLAND GREY', 'KIT'],

        [14, 'FA-BKO-A14-EAMF', 'FAA', 'BRACKET', 'KOREA', 'YES', 'OZTECH', 'ROLLER TUBE', '롤러 튜브 브라켓', 'MF', 'EA'],
        [14, 'FA-BKO-A14-EAWH', 'FAA', 'BRACKET', 'KOREA', 'YES', 'OZTECH', 'ROLLER TUBE', '롤러 튜브 브라켓', 'WHITE', 'EA'],
        [14, 'FA-BKO-A14-EABL', 'FAA', 'BRACKET', 'KOREA', 'YES', 'OZTECH', 'ROLLER TUBE', '롤러 튜브 브라켓', 'BLACK', 'EA'],
        [14, 'FA-BKO-A14-EACH', 'FAA', 'BRACKET', 'KOREA', 'YES', 'OZTECH', 'ROLLER TUBE', '롤러 튜브 브라켓', 'CHARCOAL', 'EA'],
        [14, 'FA-BKO-A14-EAWO', 'FAA', 'BRACKET', 'KOREA', 'YES', 'OZTECH', 'ROLLER TUBE', '롤러 튜브 브라켓', 'WOODLAND GREY', 'EA'],

        [15, 'FA-BKO-A15-EAWH', 'FAA', 'BRACKET', 'KOREA', 'YES', 'OZTECH', 'NYLON BUSH', '나이론 부쉬', 'WHITE', 'EA'],

        [16, 'FA-BKO-A16-EAMF', 'FAA', 'BRACKET', 'KOREA', 'YES', 'OZTECH', 'TRAY', '트레이브라켓', 'MF', 'EA'],
        [16, 'FA-BKO-A16-EAWH', 'FAA', 'BRACKET', 'KOREA', 'YES', 'OZTECH', 'TRAY', '트레이브라켓', 'WHITE', 'EA'],
        [16, 'FA-BKO-A16-EABL', 'FAA', 'BRACKET', 'KOREA', 'YES', 'OZTECH', 'TRAY', '트레이브라켓', 'BLACK', 'EA'],
        [16, 'FA-BKO-A16-EACH', 'FAA', 'BRACKET', 'KOREA', 'YES', 'OZTECH', 'TRAY', '트레이브라켓', 'CHARCOAL', 'EA'],
        [16, 'FA-BKO-A16-EAWO', 'FAA', 'BRACKET', 'KOREA', 'YES', 'OZTECH', 'TRAY', '트레이브라켓', 'WOODLAND GREY', 'EA'],

        [17, 'FA-BKO-A17-EAMF', 'FAA', 'BRACKET', 'KOREA', 'YES', 'OZTECH', 'HOOD', '후드 브라켓', 'MF', 'EA'],
        [17, 'FA-BKO-A17-EAWH', 'FAA', 'BRACKET', 'KOREA', 'YES', 'OZTECH', 'HOOD', '후드 브라켓', 'WHITE', 'EA'],
        [17, 'FA-BKO-A17-EABL', 'FAA', 'BRACKET', 'KOREA', 'YES', 'OZTECH', 'HOOD', '후드 브라켓', 'BLACK', 'EA'],
        [17, 'FA-BKO-A17-EACH', 'FAA', 'BRACKET', 'KOREA', 'YES', 'OZTECH', 'HOOD', '후드 브라켓', 'CHARCOAL', 'EA'],
        [17, 'FA-BKO-A17-EAWO', 'FAA', 'BRACKET', 'KOREA', 'YES', 'OZTECH', 'HOOD', '후드 브라켓', 'WOODLAND GREY', 'EA'],

        [18, 'FA-BKO-A18-EAMF', 'FAA', 'BRACKET', 'KOREA', 'YES', 'OZTECH', 'BOTTOM', '버틈 브라켓', 'MF', 'EA'],
        [18, 'FA-BKO-A18-EAWH', 'FAA', 'BRACKET', 'KOREA', 'YES', 'OZTECH', 'BOTTOM', '버틈 브라켓', 'WHITE', 'EA'],
        [18, 'FA-BKO-A18-EABL', 'FAA', 'BRACKET', 'KOREA', 'YES', 'OZTECH', 'BOTTOM', '버틈 브라켓', 'BLACK', 'EA'],
        [18, 'FA-BKO-A18-EACH', 'FAA', 'BRACKET', 'KOREA', 'YES', 'OZTECH', 'BOTTOM', '버틈 브라켓', 'CHARCOAL', 'EA'],
        [18, 'FA-BKO-A18-EAWO', 'FAA', 'BRACKET', 'KOREA', 'YES', 'OZTECH', 'BOTTOM', '버틈 브라켓', 'WOODLAND GREY', 'EA'],

        [19, 'FA-IKO-A19-EANO', 'FAA', 'IDLER', 'KOREA', 'YES', 'OZTECH', '78MM IDLER WITH PIN', '78MM 아이들 원형핀', 'NO', 'EA'],
        [20, 'FA-IKO-A20-EANO', 'FAA', 'IDLER', 'KOREA', 'YES', 'OZTECH', '70MM IDLER WITH PIN', '70MM 아이들 원형핀', 'NO', 'EA'],
        [21, 'FA-ICH-A21-EANO', 'FAA', 'IDLER', 'CHINA', 'YES', 'SEO', '70MM CONE IDLER WITH PIN', '70MM 콘 아이들 원형핀', 'NO', 'EA'],
        [22, 'FA-IKO-A22-EANO', 'FAA', 'IDLER', 'KOREA', 'YES', 'OZTECH', '78MM IDLER WITH DRIVE', '78MM 아이들 사각핀', 'NO', 'EA'],
        [23, 'FA-IKO-A23-EANO', 'FAA', 'IDLER', 'KOREA', 'YES', 'OZTECH', '70MM IDLER WITH DRIVE', '70MM 아이들 사각핀', 'NO', 'EA'],

        [24, 'FA-PKO-A24-EAMF', 'FAA', 'PART', 'KOREA', 'YES', 'OZTECH', 'FAMILY END PLATE', '타이탄 엔드 플레이트', 'MF', 'EA'],
        [24, 'FA-PKO-A24-EAWH', 'FAA', 'PART', 'KOREA', 'YES', 'OZTECH', 'FAMILY END PLATE', '타이탄 엔드 플레이트', 'WHITE', 'EA'],
        [24, 'FA-PKO-A24-EABL', 'FAA', 'PART', 'KOREA', 'YES', 'OZTECH', 'FAMILY END PLATE', '타이탄 엔드 플레이트', 'BLACK', 'EA'],
        [24, 'FA-PKO-A24-EACH', 'FAA', 'PART', 'KOREA', 'YES', 'OZTECH', 'FAMILY END PLATE', '타이탄 엔드 플레이트', 'CHARCOAL', 'EA'],
        [24, 'FA-PKO-A24-EAWO', 'FAA', 'PART', 'KOREA', 'YES', 'OZTECH', 'FAMILY END PLATE', '타이탄 엔드 플레이트', 'WOODLAND GREY', 'EA'],

        [25, 'FA-PKO-A25-EAMF', 'FAA', 'PART', 'KOREA', 'YES', 'OZTECH', 'MILLENIUM END PLATE', '밀레니엄 플레이트', 'MF', 'EA'],

        [26, 'FA-PKO-A26-PAWH', 'FAA', 'PART', 'KOREA', 'YES', 'OZTECH', 'FAMILY END COVER', '패밀리 엔드커버', 'WHITE', 'PAIR'],
        [26, 'FA-PKO-A26-PABL', 'FAA', 'PART', 'KOREA', 'YES', 'OZTECH', 'FAMILY END COVER', '패밀리 엔드커버', 'BLACK', 'PAIR'],
        [26, 'FA-PKO-A26-PACH', 'FAA', 'PART', 'KOREA', 'YES', 'OZTECH', 'FAMILY END COVER', '패밀리 엔드커버', 'CHARCOAL', 'PAIR'],
        [26, 'FA-PKO-A26-PAWO', 'FAA', 'PART', 'KOREA', 'YES', 'OZTECH', 'FAMILY END COVER', '패밀리 엔드커버', 'WOODLAND GREY', 'PAIR'],

        [27, 'FA-PCH-A27-PAWH', 'FAA', 'PART', 'CHINA', 'YES', 'ULK', 'FAMILY FRONT END COVER', '패밀리 프론트 엔드 커버', 'WHITE', 'PAIR'],
        [27, 'FA-PCH-A27-PABL', 'FAA', 'PART', 'CHINA', 'YES', 'ULK', 'FAMILY FRONT END COVER', '패밀리 프론트 엔드 커버', 'BLACK', 'PAIR'],
        [27, 'FA-PCH-A27-PACH', 'FAA', 'PART', 'CHINA', 'YES', 'ULK', 'FAMILY FRONT END COVER', '패밀리 프론트 엔드 커버', 'CHARCOAL', 'PAIR'],
        [27, 'FA-PCH-A27-PAWO', 'FAA', 'PART', 'CHINA', 'YES', 'ULK', 'FAMILY FRONT END COVER', '패밀리 프론트 엔드 커버', 'WOODLAND GREY', 'PAIR'],

        [28, 'FA-PKO-A28-PAMF', 'FAA', 'PART', 'KOREA', 'YES', 'OZTECH', 'KOMPAKT FRONT END PLATE', '컴팩 프론트 엔드 플레이트', 'MF', 'PAIR'],
        [28, 'FA-PKO-A28-PAWH', 'FAA', 'PART', 'KOREA', 'YES', 'OZTECH', 'KOMPAKT FRONT END PLATE', '컴팩 프론트 엔드 플레이트', 'WHITE', 'PAIR'],
        [28, 'FA-PKO-A28-PABL', 'FAA', 'PART', 'KOREA', 'YES', 'OZTECH', 'KOMPAKT FRONT END PLATE', '컴팩 프론트 엔드 플레이트', 'BLACK', 'PAIR'],
        [28, 'FA-PKO-A28-PACH', 'FAA', 'PART', 'KOREA', 'YES', 'OZTECH', 'KOMPAKT FRONT END PLATE', '컴팩 프론트 엔드 플레이트', 'CHARCOAL', 'PAIR'],
        [28, 'FA-PKO-A28-PAWO', 'FAA', 'PART', 'KOREA', 'YES', 'OZTECH', 'KOMPAKT FRONT END PLATE', '컴팩 프론트 엔드 플레이트', 'WOODLAND GREY', 'PAIR'],

        [29, 'FA-PCH-A29-PAWH', 'FAA', 'PART', 'CHINA', 'YES', 'ULK', 'KOMPAKT FRONT END COVER', '컴팩 프론트 엔드 커버', 'WHITE', 'PAIR'],
        [29, 'FA-PCH-A29-PABL', 'FAA', 'PART', 'CHINA', 'YES', 'ULK', 'KOMPAKT FRONT END COVER', '컴팩 프론트 엔드 커버', 'BLACK', 'PAIR'],
        [29, 'FA-PCH-A29-PACH', 'FAA', 'PART', 'CHINA', 'YES', 'ULK', 'KOMPAKT FRONT END COVER', '컴팩 프론트 엔드 커버', 'CHARCOAL', 'PAIR'],
        [29, 'FA-PCH-A29-PAWO', 'FAA', 'PART', 'CHINA', 'YES', 'ULK', 'KOMPAKT FRONT END COVER', '컴팩 프론트 엔드 커버', 'WOODLAND GREY', 'PAIR'],

        [30, 'FA-PKO-A30-PAMF', 'FAA', 'PART', 'KOREA', 'YES', 'OZTECH', 'MILLENIUM FRONT END PLATE', '밀레니엄 프론트 엔드 플레이트', 'MF', 'PAIR'],

        [31, 'FA-PCH-A31-PAWH', 'FAA', 'PART', 'CHINA', 'YES', 'ULK', 'MILLENIUM FRONT END COVER', '밀레니엄 프론트 엔드 커버', 'WHITE', 'PAIR'],
        [31, 'FA-PCH-A31-PABL', 'FAA', 'PART', 'CHINA', 'YES', 'ULK', 'MILLENIUM FRONT END COVER', '밀레니엄 프론트 엔드 커버', 'BLACK', 'PAIR'],
        [31, 'FA-PCH-A31-PACH', 'FAA', 'PART', 'CHINA', 'YES', 'ULK', 'MILLENIUM FRONT END COVER', '밀레니엄 프론트 엔드 커버', 'CHARCOAL', 'PAIR'],
        [31, 'FA-PCH-A31-PAWO', 'FAA', 'PART', 'CHINA', 'YES', 'ULK', 'MILLENIUM FRONT END COVER', '밀레니엄 프론트 엔드 커버', 'WOODLAND GREY', 'PAIR'],

        [32, 'FA-PCH-A32-EAWH', 'FAA', 'PART', 'CHINA', 'YES', 'DUOCAI', 'GEAR BOX 11:1', '기어박스', 'WHITE', 'EA'],
        [33, 'FA-PGE-A33-EAWH', 'FAA', 'PART', 'GERMANY', 'YES', 'GAIGER', 'GEAR BOX 8:1', '기어박스(가이거)', 'WHITE', 'EA'],
        [34, 'FA-PGE-A34-EAWH', 'FAA', 'PART', 'GERMANY', 'YES', 'LEWEN', 'GEAR BOX 4:1', '기어박스(르웬)', 'WHITE', 'EA'],

        [35, 'FA-BKO-A35-EAMF', 'FAA', 'BRACKET', 'KOREA', 'YES', 'OZTECH', 'WALL BRACKET', '벽 브라켓', 'MF', 'EA'],
        [35, 'FA-BKO-A35-EAWH', 'FAA', 'BRACKET', 'KOREA', 'YES', 'OZTECH', 'WALL BRACKET', '벽 브라켓', 'WHITE', 'EA'],
        [35, 'FA-BKO-A35-EABL', 'FAA', 'BRACKET', 'KOREA', 'YES', 'OZTECH', 'WALL BRACKET', '벽 브라켓', 'BLACK', 'EA'],
        [35, 'FA-BKO-A35-EACH', 'FAA', 'BRACKET', 'KOREA', 'YES', 'OZTECH', 'WALL BRACKET', '벽 브라켓', 'CHARCOAL', 'EA'],
        [35, 'FA-BKO-A35-EAWO', 'FAA', 'BRACKET', 'KOREA', 'YES', 'OZTECH', 'WALL BRACKET', '벽 브라켓', 'WOODLAND GREY', 'EA'],

        [36, 'FA-BCH-A36-KIMF', 'FAA', 'BRACKET', 'CHINA', 'YES', 'ULK', 'MILLENIUM WALL BRACKET', '밀레니엄 벽 브라켓', 'MF', 'KIT'],
        [37, 'FA-BKO-A37-EAMF', 'FAA', 'BRACKET', 'KOREA', 'YES', 'OZTECH', 'TOP MOUNT BRACKET', '탑 마운트', 'MF', 'EA'],
        [38, 'FA-BKO-A38-EAMF', 'FAA', 'BRACKET', 'KOREA', 'YES', 'OZTECH', '22D RAFTER BRACKET', '22도 라프터 브라켓', 'MF', 'EA'],
        [39, 'FA-BKO-A39-EAMF', 'FAA', 'BRACKET', 'KOREA', 'YES', 'OZTECH', '10D RAFTER BRACKET', '10도 라프터 브라켓', 'MF', 'EA'],
        [40, 'FA-BKO-A40-EAMF', 'FAA', 'BRACKET', 'KOREA', 'YES', 'OZTECH', 'UNDER EAVE MOUNT BRACKET', '지붕 아래 마운트', 'MF', 'EA'],
        [41, 'FA-BKO-A41-EAMF', 'FAA', 'BRACKET', 'KOREA', 'YES', 'OZTECH', 'ROOF TILE MOUNT BRACKET', '지붕 브라켓', 'MF', 'EA']
    ];

    const GSWORLD_PART_MASTER_LIST = RAW_PART_TUPLES.map(r => ({
        no: r[0],
        item_no: r[0],
        code: r[1],
        product: r[2],
        type: 'PART',
        part_type: r[3],
        partType: r[3],
        category: 'Hardware & Brackets',
        made_in: r[4],
        madeIn: r[4],
        active: r[5],
        manufacture: r[6],
        part_name_eng: r[7],
        partNameEng: r[7],
        oztech_name: r[8],
        oztechName: r[8],
        colour: r[9],
        size: r[10],
        unit: inferUnitFromPartSize(r[10], r[1], r[7]),
        stock_qty: 0,
        min_qty: 0,
        unit_cost: 15.00,
        location: 'Parts Shelf',
        img: ''
    }));

    window.GSWORLD_PART_MASTER_VERSION = PART_MASTER_VERSION;
    window.GSWORLD_PART_MASTER_LIST = GSWORLD_PART_MASTER_LIST;
    window.GSWORLD_PART_CODE_UTILS = {
        extractPartSizeCode2,
        extractPartColourCode2,
        extractCountryCode2,
        buildPartCode,
        applySizeColourSuffixToPartCode,
        inferUnitFromPartSize
    };
})(window);
