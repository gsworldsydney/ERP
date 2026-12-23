// ============================================================================
// GSWORLD TOTAL ERP SYSTEM - Work Direction Profile & Part Mapping Registry
// Central editable mapping between Work Direction items (Profiles & Parts),
// Inventory DB Codes (Profile DB / Part DB), Match Modes, and Paired Auto-BOM
// Deductions. Persists to localStorage + Supabase (erp_settings: erp_wd_mappings).
// ============================================================================
(function (window) {
    'use strict';

    const STORAGE_KEY = 'gsworld_erp_wd_mappings_v1';
    const SUPABASE_SETTING_KEY = 'erp_wd_mappings';

    const DEFAULT_WD_MAPPINGS = [
        // ── OZTECH PROFILES ──────────────────────────────────────────────────
        { id: 'oz_prof_rafter', product: 'OZTECH', item_type: 'PROFILE', wd_key: 'TERA RAFTER', display_name: 'TERA RAFTER', code: 'OZ-PMA-A60', match_mode: 'BASE_CODE', paired_codes: [], auto_deduct: false, notes: 'TERA 80×125 Conveyor Rafter Bar', active: true },
        { id: 'oz_prof_gutter', product: 'OZTECH', item_type: 'PROFILE', wd_key: 'GUTTER', display_name: 'GUTTER', code: 'OZ-PMA-A63', match_mode: 'BASE_CODE', paired_codes: [], auto_deduct: false, notes: 'Front Rafter / Gutter Profile', active: true },
        { id: 'oz_prof_front_post', product: 'OZTECH', item_type: 'PROFILE', wd_key: 'FRONT POST', display_name: 'FRONT POST', code: 'OZ-PMA-A54', match_mode: 'BASE_CODE', paired_codes: [], auto_deduct: false, notes: 'Front Column / Post Profile', active: true },
        { id: 'oz_prof_top_hood_sup', product: 'OZTECH', item_type: 'PROFILE', wd_key: 'TOP HOOD SUPPORT BAR', display_name: 'TOP HOOD SUPPORT BAR', code: 'OZ-PKO-A82', match_mode: 'BASE_CODE', paired_codes: [], auto_deduct: false, notes: 'Top Hood Support Bar (No Powder Coating)', active: true },
        { id: 'oz_prof_motor_box_sup', product: 'OZTECH', item_type: 'PROFILE', wd_key: 'MOTOR BOX SUPPORT BAR', display_name: 'MOTOR BOX SUPPORT BAR', code: '', match_mode: 'BASE_CODE', paired_codes: [], auto_deduct: false, notes: 'Motor Box Support Bar (No Powder Coating)', active: true },
        { id: 'oz_prof_middle_bar', product: 'OZTECH', item_type: 'PROFILE', wd_key: 'MIDDLE BAR', display_name: 'MIDDLE BAR', code: 'OZ-PMA-A59', match_mode: 'COLOR_LENGTH', paired_codes: [], auto_deduct: false, notes: 'Standard Middle Support Bar (Colour & Length auto-matched)', active: true },
        { id: 'oz_prof_led_mid_bar', product: 'OZTECH', item_type: 'PROFILE', wd_key: 'LED MIDDLE BAR', display_name: 'LED MIDDLE BAR', code: 'OZ-PMA-A57', match_mode: 'COLOR_LENGTH', paired_codes: [], auto_deduct: false, notes: 'LED Middle Support Bar (Colour & Length auto-matched)', active: true },
        { id: 'oz_prof_led_mid_cover', product: 'OZTECH', item_type: 'PROFILE', wd_key: 'LED MIDDLE BAR COVER', display_name: 'LED MIDDLE BAR COVER', code: 'OZ-PMA-A58', match_mode: 'COLOR_LENGTH', paired_codes: [], auto_deduct: false, notes: 'LED Middle Bar Cover END/MID/DISTANCE (Colour & Length auto-matched)', active: true },
        { id: 'oz_prof_puller_bar', product: 'OZTECH', item_type: 'PROFILE', wd_key: 'PULLER BAR', display_name: 'PULLER BAR', code: '', match_mode: 'COLOR_LENGTH', paired_codes: [], auto_deduct: false, notes: 'Front Puller Bar', active: true },
        { id: 'oz_prof_weight_bar', product: 'OZTECH', item_type: 'PROFILE', wd_key: 'WEIGHT BAR', display_name: 'WEIGHT BAR', code: '', match_mode: 'BASE_CODE', paired_codes: [], auto_deduct: false, notes: 'Weight Bar', active: true },
        { id: 'oz_prof_gutter_led_cover', product: 'OZTECH', item_type: 'PROFILE', wd_key: 'GUTTER LED COVER', display_name: 'GUTTER LED COVER', code: '', match_mode: 'BASE_CODE', paired_codes: [], auto_deduct: false, notes: 'Gutter LED Diffuser Cover', active: true },
        { id: 'oz_prof_side_rafter', product: 'OZTECH', item_type: 'PROFILE', wd_key: 'SIDE RAFTER BAR', display_name: 'SIDE RAFTER BAR', code: '', match_mode: 'BASE_CODE', paired_codes: [], auto_deduct: false, notes: 'Side Rafter Profile', active: true },
        { id: 'oz_prof_coupling', product: 'OZTECH', item_type: 'PROFILE', wd_key: 'COUPLING PROFILE', display_name: 'COUPLING PROFILE', code: '', match_mode: 'BASE_CODE', paired_codes: [], auto_deduct: false, notes: 'Coupling Profile', active: true },
        { id: 'oz_prof_transmission', product: 'OZTECH', item_type: 'PROFILE', wd_key: 'TRANSMISSION BAR', display_name: 'TRANSMISSION BAR', code: '', match_mode: 'BASE_CODE', paired_codes: [], auto_deduct: false, notes: 'Motor Transmission Shaft', active: true },

        // ── OZTECH PARTS (ACCESSORIES / HARDWARE — ALL WORK DIRECTION ITEMS) ─
        { id: 'oz_part_slider_small', product: 'OZTECH', item_type: 'PART', wd_key: 'SLIDER SMALL', display_name: 'SLIDER SMALL', code: 'OZ-PCH-H42-EAPA', match_mode: 'EXACT', paired_codes: [], auto_deduct: true, notes: 'Kit 1 · Small Runner / Slider', active: true },
        { id: 'oz_part_slider_big', product: 'OZTECH', item_type: 'PART', wd_key: 'SLIDER BIG', display_name: 'SLIDER BIG', code: 'OZ-PCH-H43-EAPA', match_mode: 'EXACT', paired_codes: [], auto_deduct: true, notes: 'Kit 1 · Big Runner / Slider', active: true },
        { id: 'oz_part_slider_lock', product: 'OZTECH', item_type: 'PART', wd_key: 'SLIDER LOCKING KIT', display_name: 'SLIDER LOCKING KIT', code: 'OZ-PCH-H44-EAMF', match_mode: 'EXACT', paired_codes: [], auto_deduct: true, notes: 'Kit 2 · Slider Locking Kit', active: true },
        { id: 'oz_part_slider_fix', product: 'OZTECH', item_type: 'PART', wd_key: 'SLIDER FIXING PLATE', display_name: 'SLIDER FIXING PLATE', code: 'OZ-PCH-H74-EAPA', match_mode: 'EXACT', paired_codes: [], auto_deduct: true, notes: 'Kit 3 · Slider Fixing Plate', active: true },
        { id: 'oz_part_led_mid_plug', product: 'OZTECH', item_type: 'PART', wd_key: 'LED MIDDLE END PLUG', display_name: 'LED MIDDLE END PLUG', code: 'OZ-PCH-H45-EAPA', match_mode: 'EXACT', paired_codes: ['OZ-PCH-H47-EAPA'], auto_deduct: true, notes: 'Kit 4-1 · Deducted as paired set with OZ-PCH-H47-EAPA', active: true },
        { id: 'oz_part_std_mid_plug', product: 'OZTECH', item_type: 'PART', wd_key: 'NORMAL MIDDLE END PLUG', display_name: 'NORMAL MIDDLE END PLUG', code: 'OZ-PCH-H46-EAPA', match_mode: 'EXACT', paired_codes: ['OZ-PCH-H47-EAPA'], auto_deduct: true, notes: 'Kit 4 · Deducted as paired set with OZ-PCH-H47-EAPA', active: true },
        { id: 'oz_part_puller_plug', product: 'OZTECH', item_type: 'PART', wd_key: 'PULLER BAR END PLUG', display_name: 'PULLER BAR END PLUG', code: 'OZ-PCH-H48-EAPA', match_mode: 'EXACT', paired_codes: ['OZ-PCH-H49-EAPA'], auto_deduct: true, notes: 'Kit 5 · Deducted as paired set with OZ-PCH-H49-EAPA', active: true },
        { id: 'oz_part_belt_fixing', product: 'OZTECH', item_type: 'PART', wd_key: 'BELT FIXING KIT', display_name: 'BELT FIXING KIT', code: '', match_mode: 'EXACT', paired_codes: [], auto_deduct: false, notes: 'Kit 6 · Timing Belt Fixing Kit', active: true },
        { id: 'oz_part_narrow_tera_belt', product: 'OZTECH', item_type: 'PART', wd_key: 'NARROW TERA BELT', display_name: 'NARROW TERA BELT', code: '', match_mode: 'EXACT', paired_codes: [], auto_deduct: false, notes: 'Kit 7 · Timing Belt (TERA Standard ≤7000mm)', active: true },
        { id: 'oz_part_wide_tera_belt', product: 'OZTECH', item_type: 'PART', wd_key: 'WIDE TERA BELT', display_name: 'WIDE TERA BELT', code: '', match_mode: 'EXACT', paired_codes: [], auto_deduct: false, notes: 'Kit 7 · Timing Belt (ARISTO / Proj > 7000mm)', active: true },
        { id: 'oz_part_sq_pin_165', product: 'OZTECH', item_type: 'PART', wd_key: 'SQUARE PIN 165 MM', display_name: 'SQUARE PIN 165 mm', code: '', match_mode: 'EXACT', paired_codes: [], auto_deduct: false, notes: 'Kit 12 · Transmission Square Pin 165mm', active: true },
        { id: 'oz_part_sq_pin_245', product: 'OZTECH', item_type: 'PART', wd_key: 'SQUARE PIN 245 MM', display_name: 'SQUARE PIN 245 mm', code: '', match_mode: 'EXACT', paired_codes: [], auto_deduct: false, notes: 'Kit 27 · Transmission Square Pin 245mm', active: true },
        { id: 'oz_part_install_brk_tera', product: 'OZTECH', item_type: 'PART', wd_key: 'INSTALLATION BRACKET TERA', display_name: 'INSTALLATION BRACKET TERA', code: '', match_mode: 'EXACT', paired_codes: [], auto_deduct: false, notes: 'Kit 13 · Rear Wall Installation Bracket (PC)', active: true },
        { id: 'oz_part_hang_brk_tera', product: 'OZTECH', item_type: 'PART', wd_key: 'HANG BRACKET KIT TERA (KEYWAY, BOLTS SET)', display_name: 'HANG BRACKET KIT TERA (KEYWAY, BOLTS SET)', code: '', match_mode: 'EXACT', paired_codes: [], auto_deduct: false, notes: 'Kit 14 · Hang Bracket Kit with Keyway & Bolts (PC)', active: true },
        { id: 'oz_part_double_hang_brk_tera', product: 'OZTECH', item_type: 'PART', wd_key: 'DOUBLE HANG BRACKET KIT TERA', display_name: 'DOUBLE HANG BRACKET KIT TERA', code: '', match_mode: 'EXACT', paired_codes: [], auto_deduct: false, notes: 'Kit 14D · Double Hang Bracket Kit (PC)', active: true },
        { id: 'oz_part_guide_front_cap_tera', product: 'OZTECH', item_type: 'PART', wd_key: 'GUIDE FRONT CAP KIT TERA', display_name: 'GUIDE FRONT CAP KIT TERA', code: '', match_mode: 'EXACT', paired_codes: [], auto_deduct: false, notes: 'Kit 16 · Rafter Guide Front Cap Kit (PC)', active: true },
        { id: 'oz_part_guide_rear_cap_tera', product: 'OZTECH', item_type: 'PART', wd_key: 'GUIDE REAR CAP KIT TERA', display_name: 'GUIDE REAR CAP KIT TERA', code: '', match_mode: 'EXACT', paired_codes: [], auto_deduct: false, notes: 'Kit 15 · Rafter Guide Rear Cap Kit (PC)', active: true },
        { id: 'oz_part_front_rafter_end_cap', product: 'OZTECH', item_type: 'PART', wd_key: 'FRONT RAFTER END CAP (L-R)', display_name: 'FRONT RAFTER END CAP (L-R)', code: '', match_mode: 'EXACT', paired_codes: [], auto_deduct: false, notes: 'Kit 17 · Gutter / Front Rafter End Cap Pair L-R (PC)', active: true },
        { id: 'oz_part_front_rafter_conn_u', product: 'OZTECH', item_type: 'PART', wd_key: 'FRONT RAFTER CONNECTOR TERA (U BRACKET)', display_name: 'FRONT RAFTER CONNECTOR TERA (U Bracket)', code: '', match_mode: 'EXACT', paired_codes: [], auto_deduct: false, notes: 'Kit 18 · Front Rafter Connector U Bracket (PC)', active: true },
        { id: 'oz_part_front_rafter_conn_l', product: 'OZTECH', item_type: 'PART', wd_key: 'FRONT RAFTER CONNECTOR TERA (L BRACKET)', display_name: 'FRONT RAFTER CONNECTOR TERA (L Bracket)', code: '', match_mode: 'EXACT', paired_codes: [], auto_deduct: false, notes: 'Kit 18 · Front Rafter Connector L Bracket (PC)', active: true },
        { id: 'oz_part_front_rafter_conn_ru', product: 'OZTECH', item_type: 'PART', wd_key: 'FRONT RAFTER CONNECTOR TERA (REINFORCED U BRACKET)', display_name: 'FRONT RAFTER CONNECTOR TERA (Reinforced U Bracket)', code: '', match_mode: 'EXACT', paired_codes: [], auto_deduct: false, notes: 'Kit 18 · Reinforced U Bracket for Proj ≥7500mm (PC)', active: true },
        { id: 'oz_part_casting_col_conn', product: 'OZTECH', item_type: 'PART', wd_key: 'CASTING COLUMN CONNECTOR', display_name: 'CASTING COLUMN CONNECTOR', code: '', match_mode: 'EXACT', paired_codes: [], auto_deduct: false, notes: 'Kit 19 · Casting Post-to-Gutter Column Connector (PC)', active: true },
        { id: 'oz_part_flat_col_conn', product: 'OZTECH', item_type: 'PART', wd_key: 'FLAT COLUMN CONNECTOR', display_name: 'FLAT COLUMN CONNECTOR', code: '', match_mode: 'EXACT', paired_codes: [], auto_deduct: false, notes: 'Kit 19 · Flat Post-to-Gutter Column Connector (PC)', active: true },
        { id: 'oz_part_casting_floor_base', product: 'OZTECH', item_type: 'PART', wd_key: 'CASTING FLOOR INSTALLATION BASE', display_name: 'CASTING FLOOR INSTALLATION BASE', code: '', match_mode: 'EXACT', paired_codes: [], auto_deduct: false, notes: 'Kit 20B · Casting Post Floor Installation Base (PC)', active: true },
        { id: 'oz_part_flat_floor_base', product: 'OZTECH', item_type: 'PART', wd_key: 'FLAT FLOOR INSTALLATION BASE', display_name: 'FLAT FLOOR INSTALLATION BASE', code: '', match_mode: 'EXACT', paired_codes: [], auto_deduct: false, notes: 'Kit 20B · Flat Post Floor Installation Base (PC)', active: true },
        { id: 'oz_part_top_cov_mbox_conn', product: 'OZTECH', item_type: 'PART', wd_key: 'TOP COV & MBOX SUPPORT CONNECTOR TERA', display_name: 'TOP COV & MBOX SUPPORT CONNECTOR TERA', code: '', match_mode: 'EXACT', paired_codes: [], auto_deduct: false, notes: 'Kit 21 · Top Cover & Motorbox Support Connector (PC)', active: true },
        { id: 'oz_part_gutter_ring', product: 'OZTECH', item_type: 'PART', wd_key: 'GUTTER RING', display_name: 'GUTTER RING', code: '', match_mode: 'EXACT', paired_codes: [], auto_deduct: false, notes: 'Kit 22 · Gutter Drain Ring', active: true },
        { id: 'oz_part_joint_mid_led', product: 'OZTECH', item_type: 'PART', wd_key: 'JOINT KIT MIDDLE SUPPORT BAR (NEW LED)', display_name: 'JOINT KIT MIDDLE SUPPORT BAR (NEW LED)', code: '', match_mode: 'EXACT', paired_codes: [], auto_deduct: false, notes: 'Kit 23-1 · LED Middle Joint Kit', active: true },
        { id: 'oz_part_joint_mid_std', product: 'OZTECH', item_type: 'PART', wd_key: 'JOINT KIT MIDDLE SUPPORT BAR', display_name: 'JOINT KIT MIDDLE SUPPORT BAR', code: '', match_mode: 'EXACT', paired_codes: [], auto_deduct: false, notes: 'Kit 23 · Standard Middle Joint Kit', active: true },
        { id: 'oz_part_joint_puller', product: 'OZTECH', item_type: 'PART', wd_key: 'JOINT KIT PULLER BAR', display_name: 'JOINT KIT PULLER BAR', code: '', match_mode: 'EXACT', paired_codes: [], auto_deduct: false, notes: 'Kit 24 · Puller Joint Kit', active: true },
        { id: 'oz_part_joint_plate_front_rafter', product: 'OZTECH', item_type: 'PART', wd_key: 'JOINT PLATE KIT OF FRONT RAFTER BAR', display_name: 'JOINT PLATE KIT OF FRONT RAFTER BAR', code: '', match_mode: 'EXACT', paired_codes: [], auto_deduct: false, notes: 'Kit 26 · Split Gutter Joint Plate Kit (>10m)', active: true },
        { id: 'oz_part_motorbox', product: 'OZTECH', item_type: 'PART', wd_key: 'MOTORBOX', display_name: 'MOTORBOX', code: '', match_mode: 'EXACT', paired_codes: [], auto_deduct: false, notes: 'Kit 28 · Motorbox Assembly (Somfy 60/80/120NM)', active: true },
        { id: 'oz_part_top_cover', product: 'OZTECH', item_type: 'PART', wd_key: 'TOP COVER', display_name: 'TOP COVER', code: '', match_mode: 'EXACT', paired_codes: [], auto_deduct: false, notes: 'Kit 37 · Top Hood Cover Sheet (PC)', active: true },
        { id: 'oz_part_screw_gasket_top_cov', product: 'OZTECH', item_type: 'PART', wd_key: 'SCREW WITH GASKET FOR TOP COVER', display_name: 'SCREW WITH GASKET FOR TOP COVER', code: '', match_mode: 'EXACT', paired_codes: [], auto_deduct: false, notes: 'Kit 38 · Top Cover Screws with Gasket', active: true },
        { id: 'oz_part_side_rafter_conn', product: 'OZTECH', item_type: 'PART', wd_key: 'SIDE RAFTER CONNECTOR', display_name: 'SIDE RAFTER CONNECTOR', code: '', match_mode: 'EXACT', paired_codes: [], auto_deduct: false, notes: 'Kit 44 · Side Rafter Connector (PC)', active: true },
        { id: 'oz_part_stopper_brk', product: 'OZTECH', item_type: 'PART', wd_key: 'STOPPER BRACKET', display_name: 'STOPPER BRACKET', code: '', match_mode: 'EXACT', paired_codes: [], auto_deduct: false, notes: 'Special Stopper Bracket (PC)', active: true },
        { id: 'oz_part_led_mod_cov_uni_left', product: 'OZTECH', item_type: 'PART', wd_key: 'LED MODULE COVER - LEFT (UNI LED TYPE)', display_name: 'LED MODULE COVER - LEFT (UNI LED TYPE)', code: '', match_mode: 'EXACT', paired_codes: [], auto_deduct: false, notes: 'LED · UniLED Module Cover Left (264mm)', active: true },
        { id: 'oz_part_led_mod_cov_uni_right', product: 'OZTECH', item_type: 'PART', wd_key: 'LED MODULE COVER - RIGHT (UNI LED TYPE)', display_name: 'LED MODULE COVER - RIGHT (UNI LED TYPE)', code: '', match_mode: 'EXACT', paired_codes: [], auto_deduct: false, notes: 'LED · UniLED Module Cover Right (264mm)', active: true },
        { id: 'oz_part_led_mod_cov_uni', product: 'OZTECH', item_type: 'PART', wd_key: 'LED MODULE COVER (UNI LED TYPE)', display_name: 'LED MODULE COVER (UNI LED TYPE)', code: '', match_mode: 'EXACT', paired_codes: [], auto_deduct: false, notes: 'LED · UniLED Module Cover (Single / Mid)', active: true },
        { id: 'oz_part_led_mod_cov_whole', product: 'OZTECH', item_type: 'PART', wd_key: 'LED MODULE COVER (WHOLE STRIP TYPE)', display_name: 'LED MODULE COVER (WHOLE STRIP TYPE)', code: '', match_mode: 'EXACT', paired_codes: [], auto_deduct: false, notes: 'LED · Maxi LED Whole Strip Diffuser Cover', active: true },
        { id: 'oz_part_uni_led_reflector', product: 'OZTECH', item_type: 'PART', wd_key: 'NEW LED REFLECTOR FOR UNI LED', display_name: 'NEW LED REFLECTOR FOR UNI LED', code: '', match_mode: 'EXACT', paired_codes: [], auto_deduct: false, notes: 'LED · New LED Reflector for UniLED', active: true },
        { id: 'oz_part_light_box', product: 'OZTECH', item_type: 'PART', wd_key: 'LIGHT BOX', display_name: 'LIGHT BOX', code: '', match_mode: 'EXACT', paired_codes: [], auto_deduct: false, notes: 'LED · Light Control Box', active: true },
        { id: 'oz_part_driver_mid_onoff', product: 'OZTECH', item_type: 'PART', wd_key: 'ON-OFF LIGHT DRIVER FOR MIDDLE LED', display_name: 'ON-OFF LIGHT DRIVER FOR MIDDLE LED', code: '', match_mode: 'EXACT', paired_codes: [], auto_deduct: false, notes: 'LED · On-Off Driver for Middle LED', active: true },
        { id: 'oz_part_driver_mid_dimmer', product: 'OZTECH', item_type: 'PART', wd_key: 'DIMMER LIGHT DRIVER FOR MIDDLE LED', display_name: 'DIMMER LIGHT DRIVER FOR MIDDLE LED', code: '', match_mode: 'EXACT', paired_codes: [], auto_deduct: false, notes: 'LED · Dimmer Driver for Middle LED', active: true },
        { id: 'oz_part_driver_gutter_onoff', product: 'OZTECH', item_type: 'PART', wd_key: 'ON-OFF LIGHT DRIVER FOR GUTTER LED', display_name: 'ON-OFF LIGHT DRIVER FOR GUTTER LED', code: '', match_mode: 'EXACT', paired_codes: [], auto_deduct: false, notes: 'LED · On-Off Driver for Gutter LED', active: true },
        { id: 'oz_part_driver_gutter_dimmer', product: 'OZTECH', item_type: 'PART', wd_key: 'DIMMER LIGHT DRIVER FOR GUTTER LED', display_name: 'DIMMER LIGHT DRIVER FOR GUTTER LED', code: '', match_mode: 'EXACT', paired_codes: [], auto_deduct: false, notes: 'LED · Dimmer Driver for Gutter LED', active: true },

        // ── FAA PROFILES ─────────────────────────────────────────────────────
        { id: 'faa_prof_sq_bar', product: 'FAA', item_type: 'PROFILE', wd_key: 'SQUARE BAR', display_name: 'SQUARE BAR', code: 'FA-PKO-A105', match_mode: 'COLOR_LENGTH', paired_codes: [], auto_deduct: true, notes: 'Family / Basic / Flex / Kompakt Square Bar', active: true },
        { id: 'faa_prof_fam_front', product: 'FAA', item_type: 'PROFILE', wd_key: 'FRONT PROFILE (FAMILY)', display_name: 'FRONT PROFILE', code: 'FA-PKO-A1', match_mode: 'COLOR_LENGTH', paired_codes: [], auto_deduct: true, notes: 'Family / Basic / Flex Front Bar', active: true },
        { id: 'faa_prof_komp_front', product: 'FAA', item_type: 'PROFILE', wd_key: 'FRONT PROFILE (KOMPAKT)', display_name: 'FRONT PROFILE', code: 'FA-PMA-A6', match_mode: 'COLOR_LENGTH', paired_codes: [], auto_deduct: true, notes: 'Kompakt Front Bar', active: true },
        { id: 'faa_prof_hood', product: 'FAA', item_type: 'PROFILE', wd_key: 'HOOD PROFILE', display_name: 'HOOD PROFILE', code: 'FA-PKO-A2', match_mode: 'COLOR_LENGTH', paired_codes: [], auto_deduct: true, notes: 'Family / Basic / Flex / Kompakt Hood', active: true },
        { id: 'faa_prof_tray', product: 'FAA', item_type: 'PROFILE', wd_key: 'TRAY PROFILE', display_name: 'TRAY PROFILE', code: 'FA-PKO-A3', match_mode: 'COLOR_LENGTH', paired_codes: [], auto_deduct: true, notes: 'Family / Basic / Flex / Kompakt Tray', active: true },
        { id: 'faa_prof_komp_bottom', product: 'FAA', item_type: 'PROFILE', wd_key: 'BOTTOM PROFILE (KOMPAKT)', display_name: 'BOTTOM PROFILE', code: 'FA-PMA-A9', match_mode: 'COLOR_LENGTH', paired_codes: [], auto_deduct: true, notes: 'Kompakt Bottom Profile', active: true },
        { id: 'faa_prof_mill_front', product: 'FAA', item_type: 'PROFILE', wd_key: 'MILLENNIUM FRONT', display_name: 'MILLENNIUM FRONT', code: 'FA-PKO-A10-5.8MF', match_mode: 'EXACT', paired_codes: [], auto_deduct: true, notes: 'Millennium Front (5.8M MF)', active: true },
        { id: 'faa_prof_mill_tray', product: 'FAA', item_type: 'PROFILE', wd_key: 'MILLENNIUM TRAY', display_name: 'MILLENNIUM TRAY', code: 'FA-PKO-A11-5.8MF', match_mode: 'EXACT', paired_codes: [], auto_deduct: true, notes: 'Millennium Tray (5.8M MF)', active: true },
        { id: 'faa_prof_mill_bottom', product: 'FAA', item_type: 'PROFILE', wd_key: 'MILLENNIUM BOTTOM', display_name: 'MILLENNIUM BOTTOM', code: 'FA-PKO-A12-5.8MF', match_mode: 'EXACT', paired_codes: [], auto_deduct: true, notes: 'Millennium Bottom (5.8M MF)', active: true },
        { id: 'faa_prof_mill_hood', product: 'FAA', item_type: 'PROFILE', wd_key: 'MILLENNIUM HOOD', display_name: 'MILLENNIUM HOOD', code: 'FA-PKO-A13-5.8MF', match_mode: 'EXACT', paired_codes: [], auto_deduct: true, notes: 'Millennium Hood (5.8M MF)', active: true },
        { id: 'faa_prof_led_bar', product: 'FAA', item_type: 'PROFILE', wd_key: 'LED BAR', display_name: 'LED BAR', code: 'FA-PKO-A17-8MF', match_mode: 'EXACT', paired_codes: [], auto_deduct: true, notes: 'MAXI LED Bar (8M MF)', active: true },

        // ── FAA PARTS ────────────────────────────────────────────────────────
        { id: 'faa_part_front_pole_brk', product: 'FAA', item_type: 'PART', wd_key: 'FRONT POLE BAR BRACKET', display_name: 'FRONT POLE BAR BRACKET', code: 'FA-BKO-A13-KI', match_mode: 'COLOR_ONLY', paired_codes: [], auto_deduct: true, notes: '5-Colour Stocked KIT (+ WH/BL/CH/WO/MF)', active: true },
        { id: 'faa_part_roller_tube_brk', product: 'FAA', item_type: 'PART', wd_key: 'ROLLER TUBE BRACKET', display_name: 'ROLLER TUBE BRACKET', code: 'FA-BKO-A14-EA', match_mode: 'COLOR_ONLY', paired_codes: [], auto_deduct: true, notes: '5-Colour Stocked EA (+ WH/BL/CH/WO/MF)', active: true },
        { id: 'faa_part_nylon_bush', product: 'FAA', item_type: 'PART', wd_key: 'NYLON BUSH', display_name: 'NYLON BUSH', code: 'FA-BKO-A15', match_mode: 'BASE_CODE', paired_codes: [], auto_deduct: false, notes: 'Roller Tube Nylon Bush', active: true },
        { id: 'faa_part_tray_brk', product: 'FAA', item_type: 'PART', wd_key: 'TRAY BRACKET', display_name: 'TRAY BRACKET', code: 'FA-BKO-A16-EA', match_mode: 'COLOR_ONLY', paired_codes: [], auto_deduct: true, notes: '5-Colour Stocked EA (+ WH/BL/CH/WO/MF)', active: true },
        { id: 'faa_part_hood_brk', product: 'FAA', item_type: 'PART', wd_key: 'HOOD BRACKET', display_name: 'HOOD BRACKET', code: 'FA-BKO-A17-EA', match_mode: 'COLOR_ONLY', paired_codes: [], auto_deduct: true, notes: '5-Colour Stocked EA (+ WH/BL/CH/WO/MF)', active: true },
        { id: 'faa_part_bottom_brk', product: 'FAA', item_type: 'PART', wd_key: 'BOTTOM BRACKET', display_name: 'BOTTOM BRACKET', code: 'FA-BKO-A18', match_mode: 'BASE_CODE', paired_codes: [], auto_deduct: false, notes: 'Kompakt Bottom Bracket', active: true },
        { id: 'faa_part_idle_plug_78', product: 'FAA', item_type: 'PART', wd_key: 'IDLE PLUG 78MM', display_name: 'IDLE PLUG 78MM', code: 'FA-IKO-A19', match_mode: 'BASE_CODE', paired_codes: [], auto_deduct: false, notes: '78mm Idle Plug', active: true },
        { id: 'faa_part_drive_plug_78', product: 'FAA', item_type: 'PART', wd_key: 'DRIVE END PLUG 78MM', display_name: 'DRIVE END PLUG 78MM', code: 'FA-IKO-A22', match_mode: 'BASE_CODE', paired_codes: [], auto_deduct: false, notes: '78mm Drive End Plug', active: true },
        { id: 'faa_part_end_plate_hood', product: 'FAA', item_type: 'PART', wd_key: 'END PLATE FOR HOOD', display_name: 'END PLATE FOR HOOD', code: 'FA-PKO-A24-EA', match_mode: 'COLOR_ONLY', paired_codes: [], auto_deduct: true, notes: 'Family / Kompakt Hood End Plate (+ WH/BL/CH/WO/MF)', active: true },
        { id: 'faa_part_end_plate_hood_mill', product: 'FAA', item_type: 'PART', wd_key: 'END PLATE FOR HOOD (MILLENNIUM)', display_name: 'END PLATE FOR HOOD', code: 'FA-PKO-A25-EAMF', match_mode: 'EXACT', paired_codes: [], auto_deduct: true, notes: 'Millennium Hood End Plate (MF)', active: true },
        { id: 'faa_part_wall_brk', product: 'FAA', item_type: 'PART', wd_key: 'WALL BRACKET', display_name: 'WALL BRACKET', code: 'FA-BKO-A35-EA', match_mode: 'COLOR_ONLY', paired_codes: [], auto_deduct: true, notes: 'Family / Kompakt / Titan Wall Bracket (+ WH/BL/CH/WO/MF)', active: true },
        { id: 'faa_part_wall_brk_mill', product: 'FAA', item_type: 'PART', wd_key: 'WALL BRACKET (MILLENNIUM)', display_name: 'WALL BRACKET', code: 'FA-BCH-A36-KIMF', match_mode: 'EXACT', paired_codes: [], auto_deduct: true, notes: 'Millennium Wall Bracket Kit (MF)', active: true },
        { id: 'faa_part_top_mount', product: 'FAA', item_type: 'PART', wd_key: 'TOP MOUNT BRACKET', display_name: 'TOP MOUNT BRACKET', code: 'FA-BKO-A37-EAMF', match_mode: 'EXACT', paired_codes: [], auto_deduct: true, notes: 'Top Mount Bracket (MF)', active: true },
        { id: 'faa_part_rafter_22', product: 'FAA', item_type: 'PART', wd_key: '22 DEGREE RAFTER BRACKET', display_name: '22 DEGREE RAFTER BRACKET', code: 'FA-BKO-A38-EAMF', match_mode: 'EXACT', paired_codes: [], auto_deduct: true, notes: '22° Fascia Rafter Bracket (MF)', active: true },
        { id: 'faa_part_rafter_10', product: 'FAA', item_type: 'PART', wd_key: '10 DEGREE RAFTER BRACKET', display_name: '10 DEGREE RAFTER BRACKET', code: 'FA-BKO-A39-EAMF', match_mode: 'EXACT', paired_codes: [], auto_deduct: true, notes: '10° Fascia Rafter Bracket (MF)', active: true },
        { id: 'faa_part_under_eave', product: 'FAA', item_type: 'PART', wd_key: 'UNDER EAVE MOUNTING RAFTER BRACKET', display_name: 'UNDER EAVE MOUNTING RAFTER BRACKET', code: 'FA-BKO-A40-EAMF', match_mode: 'EXACT', paired_codes: [], auto_deduct: true, notes: 'Under Eave Mount Bracket (MF)', active: true },
        { id: 'faa_part_roof_tile', product: 'FAA', item_type: 'PART', wd_key: 'ROOF TILE TOP MOUNTING RAFTER BRACKET', display_name: 'ROOF TILE TOP MOUNTING RAFTER BRACKET', code: 'FA-BKO-A41-EAMF', match_mode: 'EXACT', paired_codes: [], auto_deduct: true, notes: 'Roof Tile Mount Bracket (MF)', active: true },

        // ── LOUVRE PROFILES & PARTS ──────────────────────────────────────────
        { id: 'louvre_prof_gutter', product: 'LOUVRE', item_type: 'PROFILE', wd_key: 'LED GUTTER', display_name: 'LED GUTTER', code: '', match_mode: 'BASE_CODE', paired_codes: [], auto_deduct: false, notes: 'Grand Louvre / LouvreFlex Gutter', active: true },
        { id: 'louvre_prof_blade_hold', product: 'LOUVRE', item_type: 'PROFILE', wd_key: 'BLADE HOLDING PROFILE', display_name: 'BLADE HOLDING PROFILE', code: '', match_mode: 'BASE_CODE', paired_codes: [], auto_deduct: false, notes: 'Blade Holding Frame Profile', active: true },
        { id: 'louvre_prof_front_post', product: 'LOUVRE', item_type: 'PROFILE', wd_key: 'FRONT POST FOR LOUVRE', display_name: 'FRONT POST FOR LOUVRE', code: '', match_mode: 'BASE_CODE', paired_codes: [], auto_deduct: false, notes: '130×130 Louvre Column Post', active: true },
        { id: 'louvre_prof_blade_panel', product: 'LOUVRE', item_type: 'PROFILE', wd_key: 'GRAND LOUVRE BLADE PANEL', display_name: 'GRAND LOUVRE BLADE PANEL', code: '', match_mode: 'BASE_CODE', paired_codes: [], auto_deduct: false, notes: 'Extruded Aluminium Louvre Blade', active: true },
        { id: 'louvre_part_blade_brk', product: 'LOUVRE', item_type: 'PART', wd_key: 'BLADE HOLDING BRACKET KIT', display_name: 'BLADE HOLDING BRACKET KIT', code: '', match_mode: 'EXACT', paired_codes: [], auto_deduct: false, notes: '2 Plastic parts + 2 screws', active: true },
        { id: 'louvre_part_blade_end', product: 'LOUVRE', item_type: 'PART', wd_key: 'BLADE END BRACKET SET', display_name: 'BLADE END BRACKET SET (LEFT, RIGHT)', code: '', match_mode: 'EXACT', paired_codes: [], auto_deduct: false, notes: 'Left + Right Blade End Bracket', active: true },

        // ── TRUSCREEN PROFILES & PARTS ───────────────────────────────────────
        { id: 'tru_prof_hood_front', product: 'TRUSCREEN', item_type: 'PROFILE', wd_key: 'TRUSCREEN HOOD FRONT', display_name: 'TRUSCREEN HOOD FRONT', code: '', match_mode: 'BASE_CODE', paired_codes: [], auto_deduct: false, notes: 'TruScreen Front Hood Profile', active: true },
        { id: 'tru_prof_hood_back', product: 'TRUSCREEN', item_type: 'PROFILE', wd_key: 'TRUSCREEN HOOD BACK', display_name: 'TRUSCREEN HOOD BACK', code: '', match_mode: 'BASE_CODE', paired_codes: [], auto_deduct: false, notes: 'TruScreen Back Hood Profile', active: true },
        { id: 'tru_prof_bottom_bar', product: 'TRUSCREEN', item_type: 'PROFILE', wd_key: 'TRUSCREEN BOTTOM', display_name: 'TRUSCREEN BOTTOM', code: '', match_mode: 'BASE_CODE', paired_codes: [], auto_deduct: false, notes: 'TruScreen Weighted Bottom Bar', active: true },
        { id: 'tru_prof_side_in', product: 'TRUSCREEN', item_type: 'PROFILE', wd_key: 'TRUSCREEN SIDE CHANNEL INSIDE', display_name: 'TRUSCREEN SIDE CHANNEL Inside', code: '', match_mode: 'BASE_CODE', paired_codes: [], auto_deduct: false, notes: 'TruScreen Inner Zip Channel', active: true },
        { id: 'tru_prof_side_out', product: 'TRUSCREEN', item_type: 'PROFILE', wd_key: 'TRUSCREEN SIDE CHANNEL OUTSIDE', display_name: 'TRUSCREEN SIDE CHANNEL Outside', code: '', match_mode: 'BASE_CODE', paired_codes: [], auto_deduct: false, notes: 'TruScreen Outer Side Channel', active: true }
    ];

    function clone(val) {
        return JSON.parse(JSON.stringify(val));
    }

    function normalizePairedCodes(raw) {
        if (Array.isArray(raw)) {
            return Array.from(new Set(raw.map(s => String(s || '').trim().toUpperCase()).filter(Boolean)));
        }
        return Array.from(new Set(
            String(raw || '')
                .split(/[,;+\s]+/)
                .map(s => s.trim().toUpperCase())
                .filter(Boolean)
        ));
    }

    function normalizeItem(raw = {}, fallbackIdx = 1) {
        const prod = String(raw.product || 'OZTECH').trim().toUpperCase();
        const itemType = String(raw.item_type || 'PART').trim().toUpperCase() === 'PROFILE' ? 'PROFILE' : 'PART';
        const wdKey = String(raw.wd_key || raw.display_name || '').trim().toUpperCase();
        const displayName = String(raw.display_name || raw.wd_key || '').trim();
        const code = String(raw.code || '').trim().toUpperCase();
        const rawMode = String(raw.match_mode || '').trim().toUpperCase();
        const validModes = ['EXACT', 'COLOR_LENGTH', 'COLOR_ONLY', 'BASE_CODE'];
        const matchMode = validModes.includes(rawMode)
            ? rawMode
            : (itemType === 'PROFILE' ? 'BASE_CODE' : 'EXACT');
        const id = String(raw.id || '').trim()
            || `${prod.toLowerCase()}_${itemType.toLowerCase()}_${wdKey.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || ('item_' + fallbackIdx)}`;

        return {
            id,
            product: prod || 'OZTECH',
            item_type: itemType,
            wd_key: wdKey,
            display_name: displayName || wdKey,
            code,
            match_mode: matchMode,
            paired_codes: normalizePairedCodes(raw.paired_codes),
            auto_deduct: raw.auto_deduct === true || String(raw.auto_deduct).toUpperCase() === 'YES' || String(raw.auto_deduct).toUpperCase() === 'TRUE',
            notes: String(raw.notes || '').trim(),
            active: raw.active !== false && String(raw.active ?? 'YES').toUpperCase() !== 'NO' && String(raw.active ?? 'true').toLowerCase() !== 'false'
        };
    }

    function mergeWithDefaults(storedList) {
        if (!Array.isArray(storedList) || storedList.length === 0) {
            return clone(DEFAULT_WD_MAPPINGS);
        }
        const normalized = storedList.map((r, i) => normalizeItem(r, i + 1)).filter(r => r.wd_key);
        const byId = new Map();
        normalized.forEach(item => byId.set(item.id, item));
        // Keep user edits & custom rows; insert newly introduced factory defaults cleanly within their (product, item_type) group
        const out = [...normalized];
        DEFAULT_WD_MAPPINGS.forEach(def => {
            if (!byId.has(def.id)) {
                const sameKey = out.find(x =>
                    x.product === def.product &&
                    x.item_type === def.item_type &&
                    x.wd_key === def.wd_key
                );
                if (!sameKey) {
                    let insertIdx = -1;
                    for (let i = out.length - 1; i >= 0; i--) {
                        if (out[i].product === def.product && out[i].item_type === def.item_type) {
                            insertIdx = i + 1;
                            break;
                        }
                    }
                    if (insertIdx >= 0) {
                        out.splice(insertIdx, 0, clone(def));
                    } else {
                        out.push(clone(def));
                    }
                }
            }
        });
        return out;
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
            if ((!cfg || !cfg.url || !cfg.key) && typeof window.DEFAULT_SUPABASE_CONFIG !== 'undefined') {
                cfg = window.DEFAULT_SUPABASE_CONFIG;
            }
            if (cfg && cfg.url && cfg.key && window.supabase && typeof window.supabase.createClient === 'function') {
                const cleanUrl = String(cfg.url).trim().replace(/\/rest\/v1\/?$/i, '').replace(/\/+$/, '');
                window.erpSupabaseClient = window.supabase.createClient(cleanUrl, String(cfg.key).trim());
                return window.erpSupabaseClient;
            }
        } catch (_) {}
        return null;
    }

    let cachedList = null;
    let isCloudSynced = false;
    let lastSyncedAt = null;
    let cloudSyncPromise = null;

    function getAll() {
        if (Array.isArray(cachedList)) return cachedList;
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed) && parsed.length > 0) {
                    cachedList = mergeWithDefaults(parsed);
                    return cachedList;
                }
            }
        } catch (_) {}
        cachedList = clone(DEFAULT_WD_MAPPINGS);
        return cachedList;
    }

    function reloadFromStorage() {
        cachedList = null;
        return getAll();
    }

    async function saveAll(list, options = {}) {
        const cleaned = (Array.isArray(list) ? list : [])
            .map((r, i) => normalizeItem(r, i + 1))
            .filter(r => r.wd_key);
        cachedList = cleaned;
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(cleaned));
        } catch (err) {
            console.warn('[ERPWdMapping] localStorage write failed:', err);
        }

        let cloudOk = false;
        if (options.syncCloud !== false) {
            try {
                const sb = getSupabaseClient();
                if (sb) {
                    const { error } = await sb.from('erp_settings').upsert({
                        setting_key: SUPABASE_SETTING_KEY,
                        setting_value: cleaned,
                        updated_at: new Date().toISOString()
                    }, { onConflict: 'setting_key' });
                    if (!error) {
                        cloudOk = true;
                        isCloudSynced = true;
                        lastSyncedAt = new Date().toISOString();
                    } else {
                        console.warn('[ERPWdMapping] Supabase upsert warning:', error);
                    }
                }
            } catch (err) {
                console.warn('[ERPWdMapping] Supabase sync failed:', err);
            }
        }

        window.dispatchEvent(new CustomEvent('erp-wd-mappings-changed', {
            detail: { source: options.source || 'wd-mapping', count: cleaned.length, cloudOk }
        }));
        return { ok: true, cloudOk, count: cleaned.length };
    }

    async function syncFromSupabase(force = false) {
        if (cloudSyncPromise && !force) return cloudSyncPromise;
        cloudSyncPromise = (async () => {
            try {
                const sb = getSupabaseClient();
                if (!sb) return { ok: false, list: getAll() };
                const { data, error } = await sb
                    .from('erp_settings')
                    .select('setting_value, updated_at')
                    .eq('setting_key', SUPABASE_SETTING_KEY)
                    .maybeSingle();
                if (!error && data && Array.isArray(data.setting_value) && data.setting_value.length > 0) {
                    const merged = mergeWithDefaults(data.setting_value);
                    cachedList = merged;
                    isCloudSynced = true;
                    lastSyncedAt = data.updated_at || new Date().toISOString();
                    try {
                        localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
                    } catch (_) {}
                    window.dispatchEvent(new CustomEvent('erp-wd-mappings-changed', {
                        detail: { source: 'supabase-sync', count: merged.length, cloudOk: true }
                    }));
                    return { ok: true, list: merged };
                }
                return { ok: false, list: getAll() };
            } catch (err) {
                console.warn('[ERPWdMapping] Supabase fetch warning:', err);
                return { ok: false, list: getAll() };
            } finally {
                cloudSyncPromise = null;
            }
        })();
        return cloudSyncPromise;
    }

    async function resetToDefault() {
        const def = clone(DEFAULT_WD_MAPPINGS);
        return saveAll(def, { source: 'wd-mapping-reset', syncCloud: true });
    }

    // Lookup by stable id (e.g. 'oz_part_led_mid_plug')
    function getById(id) {
        if (!id) return null;
        return getAll().find(m => m && m.id === id && m.active !== false) || null;
    }

    // Lookup by product + item_type + wd_key (exact match first, then prefix/base name match)
    function findRule(product, itemType, rawName) {
        const prodUp = String(product || '').trim().toUpperCase();
        const typeUp = String(itemType || '').trim().toUpperCase();
        const nameUp = String(rawName || '').trim().toUpperCase();
        if (!nameUp) return null;

        const list = getAll().filter(m =>
            m && m.active !== false &&
            (!prodUp || m.product === prodUp) &&
            (!typeUp || m.item_type === typeUp)
        );
        if (list.length === 0) return null;

        // 1. Exact wd_key or display_name match
        const exact = list.find(m => m.wd_key === nameUp || String(m.display_name || '').trim().toUpperCase() === nameUp);
        if (exact) return exact;

        // 2. Strip directional / bay suffix e.g. "MIDDLE BAR (LEFT)" -> "MIDDLE BAR", "LED MODULE COVER - MID (UNI LED TYPE)" -> "LED MODULE COVER (UNI LED TYPE)"
        const stripped = nameUp
            .replace(/\s*-\s*(?:LEFT|RIGHT|MID|MIDDLE)\s+(?=\()/i, ' ')
            .replace(/\s*\((?:LEFT|RIGHT|MID|MIDDLE|END|DISTANCE|-MID\s*JOINT|L-R|W|P)\)\s*$/i, '')
            .replace(/\s+2(?:\s+\d+\s*X\s*\d+)?$/i, '')
            .replace(/\s+\d+\s*X\s*\d+$/i, '')
            .replace(/\s+/g, ' ')
            .trim();
        if (stripped && stripped !== nameUp) {
            const byStripped = list.find(m => m.wd_key === stripped || String(m.display_name || '').trim().toUpperCase() === stripped);
            if (byStripped) return byStripped;
        }

        return null;
    }

    // Apply a mapping rule onto a Work Direction item name while preserving bay/variant suffix like "(LEFT)" or "(END)"
    function applyDisplayNamePreservingSuffix(originalName, rule) {
        if (!rule || !rule.display_name) return originalName;
        const orig = String(originalName || '').trim();
        const origUp = orig.toUpperCase();
        const keyUp = String(rule.wd_key || '').trim().toUpperCase();
        const nextDisp = String(rule.display_name || '').trim();
        if (!keyUp || !nextDisp) return orig;

        if (origUp === keyUp) return nextDisp;
        // Preserve trailing parenthetical e.g. "MIDDLE BAR (LEFT)" -> "<NEW_NAME> (LEFT)"
        if (origUp.startsWith(keyUp + ' ')) {
            const rest = orig.slice(keyUp.length);
            return `${nextDisp}${rest}`;
        }
        return nextDisp;
    }

    // Resolve an item's effective code given colour (2-letter suffix) or colour+length resolver callback
    function resolveRuleCode(rule, opts = {}) {
        if (!rule || !rule.code) return '';
        const mode = rule.match_mode || 'EXACT';
        const base = String(rule.code || '').trim().toUpperCase();
        if (!base) return '';

        if (mode === 'COLOR_LENGTH' && typeof opts.resolveColorLength === 'function') {
            return opts.resolveColorLength(base, opts.cutLengthRaw, opts.pcColor) || base;
        }
        if (mode === 'COLOR_ONLY') {
            const col2 = String(opts.col2 || 'MF').trim().toUpperCase();
            if (base.includes('{COL}')) return base.replace(/\{COL\}/g, col2);
            if (/(?:WH|BL|CH|WO|MF|PA|SI|GR|MO|SM|CR|PB)$/.test(base) && base.split('-').length >= 4) {
                return base;
            }
            if (/(?:-EA|-KI|-PR)$/.test(base)) {
                return `${base}${col2}`;
            }
            return `${base}-EA${col2}`;
        }
        return base;
    }

    // Sync cross-tab changes
    window.addEventListener('storage', (e) => {
        if (e && e.key === STORAGE_KEY) {
            cachedList = null;
            window.dispatchEvent(new CustomEvent('erp-wd-mappings-changed', {
                detail: { source: 'cross-tab-storage' }
            }));
        }
    });

    // Background hydrate from Supabase shortly after script load
    setTimeout(() => {
        syncFromSupabase(false);
    }, 300);

    window.ERPWdMapping = {
        STORAGE_KEY,
        SUPABASE_SETTING_KEY,
        DEFAULT_WD_MAPPINGS,
        getAll,
        reloadFromStorage,
        saveAll,
        syncFromSupabase,
        resetToDefault,
        normalizeItem,
        normalizePairedCodes,
        getById,
        findRule,
        applyDisplayNamePreservingSuffix,
        resolveRuleCode,
        get isCloudSynced() { return isCloudSynced; },
        get lastSyncedAt() { return lastSyncedAt; }
    };
})(window);
