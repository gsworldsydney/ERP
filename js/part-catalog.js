// ============================================================
// GSWORLD TOTAL ERP SYSTEM - Spare Parts Master Catalog
// File: js/part-catalog.js
// Manages 418 Spare Part items (Part No. 1 ~ 760)
// Used in Settings > 6. Part Management and Orders > New Order > Parts.
// Persists to localStorage + Supabase erp_settings (part_catalog_v1).
// ============================================================

(function (window) {
    'use strict';

    const STORAGE_KEY_PARTS = 'gsworld_erp_part_catalog_v2';
    const SUPABASE_SETTING_KEY = 'part_catalog_v1';

    const DEFAULT_PART_ITEMS = [
        {"part_no": "1", "name": "Arm brackets, compl. for \"Family & Family Basic Left\"", "whole_price": 30.0, "retail_price": 30.0, "status": "Active", "updated_at": ""},
        {"part_no": "2", "name": "Arm brackets, compl. for \"Family & Family Basic Right\"", "whole_price": 52.0, "retail_price": 112.0, "status": "Active", "updated_at": ""},
        {"part_no": "3", "name": "Arm brackets, compl. for \"Family Kompakt Left\"", "whole_price": 52.0, "retail_price": 112.0, "status": "Active", "updated_at": ""},
        {"part_no": "5", "name": "Arm brackets, compl.for Titan Left", "whole_price": 48.0, "retail_price": 103.0, "status": "Active", "updated_at": ""},
        {"part_no": "6", "name": "Arm brackets, compl.for Titan Right", "whole_price": 48.0, "retail_price": 103.0, "status": "Active", "updated_at": ""},
        {"part_no": "7", "name": "Arm pull bracket Safty pin", "whole_price": 7.0, "retail_price": 13.7, "status": "Active", "updated_at": ""},
        {"part_no": "8", "name": "Cover for Arm pull bracket", "whole_price": 1.6, "retail_price": 2.7, "status": "Active", "updated_at": ""},
        {"part_no": "9", "name": "End cap for arm bracket PVC", "whole_price": 4.32, "retail_price": 9.7, "status": "Active", "updated_at": ""},
        {"part_no": "10", "name": "FAA Front profile  bracket Right", "whole_price": 30.0, "retail_price": 63.7, "status": "Active", "updated_at": ""},
        {"part_no": "11", "name": "Front profile bracket", "whole_price": 30.0, "retail_price": 40.0, "status": "Active", "updated_at": ""},
        {"part_no": "12", "name": "Arm profile large 5860mm", "whole_price": 97.8, "retail_price": 163.0, "status": "Active", "updated_at": ""},
        {"part_no": "13", "name": "Arm profile small 5860mm", "whole_price": 85.4, "retail_price": 142.3, "status": "Active", "updated_at": ""},
        {"part_no": "14", "name": "bracket for arm profile large", "whole_price": 6.4, "retail_price": 10.7, "status": "Active", "updated_at": ""},
        {"part_no": "15", "name": "Elbow bracket for arm profile large Left", "whole_price": 6.8, "retail_price": 11.3, "status": "Active", "updated_at": ""},
        {"part_no": "16", "name": "Elbow bracket for arm profile small Left", "whole_price": 6.4, "retail_price": 10.7, "status": "Active", "updated_at": ""},
        {"part_no": "17", "name": "Elbow bracket for arm profile large Right", "whole_price": 6.8, "retail_price": 11.3, "status": "Active", "updated_at": ""},
        {"part_no": "18", "name": "Elbow bracket for arm profile small Right", "whole_price": 6.4, "retail_price": 10.7, "status": "Active", "updated_at": ""},
        {"part_no": "19", "name": "Spring small", "whole_price": 2.0, "retail_price": 1.0, "status": "Active", "updated_at": ""},
        {"part_no": "20", "name": "Spring STD", "whole_price": 6.0, "retail_price": 9.0, "status": "Active", "updated_at": ""},
        {"part_no": "21", "name": "Spring large", "whole_price": 9.0, "retail_price": 15.0, "status": "Active", "updated_at": ""},
        {"part_no": "22", "name": "Arm wire 1000mm", "whole_price": 0.0, "retail_price": 0.0, "status": "Active", "updated_at": ""},
        {"part_no": "23", "name": "Arm wire 1500mm", "whole_price": 0.0, "retail_price": 0.0, "status": "Active", "updated_at": ""},
        {"part_no": "24", "name": "Arm wire 2000mm", "whole_price": 8.8, "retail_price": 14.7, "status": "Active", "updated_at": ""},
        {"part_no": "25", "name": "Arm wire 2500mm", "whole_price": 10.2, "retail_price": 17.0, "status": "Active", "updated_at": ""},
        {"part_no": "26", "name": "Arm wire 3000mm", "whole_price": 11.8, "retail_price": 19.7, "status": "Active", "updated_at": ""},
        {"part_no": "27", "name": "Arm wire 3500mm", "whole_price": 13.4, "retail_price": 22.3, "status": "Active", "updated_at": ""},
        {"part_no": "28", "name": "10mm S/S pin", "whole_price": 2.0, "retail_price": 3.3, "status": "Active", "updated_at": ""},
        {"part_no": "29", "name": "12mm S/S pin", "whole_price": 2.2, "retail_price": 3.7, "status": "Active", "updated_at": ""},
        {"part_no": "30", "name": "10 mm PVC bearing", "whole_price": 0.2, "retail_price": 0.3, "status": "Active", "updated_at": ""},
        {"part_no": "31", "name": "12 mm PVC bearing", "whole_price": 0.2, "retail_price": 0.3, "status": "Active", "updated_at": ""},
        {"part_no": "32", "name": "S/S pin hold bolt", "whole_price": 0.4, "retail_price": 0.7, "status": "Active", "updated_at": ""},
        {"part_no": "33", "name": "Spring cover PVC", "whole_price": 0.2, "retail_price": 0.3, "status": "Active", "updated_at": ""},
        {"part_no": "34", "name": "Sticker", "whole_price": 0.0, "retail_price": 0.0, "status": "Active", "updated_at": ""},
        {"part_no": "35", "name": "Arm hold PVC", "whole_price": 0.2, "retail_price": 0.3, "status": "Active", "updated_at": ""},
        {"part_no": "36", "name": "FAA Front profile  bracket Left", "whole_price": 30.0, "retail_price": 63.7, "status": "Active", "updated_at": ""},
        {"part_no": "37", "name": "bracket for arm profile small", "whole_price": 5.4, "retail_price": 9.0, "status": "Active", "updated_at": ""},
        {"part_no": "38", "name": "Arm wire 4000mm", "whole_price": 0.0, "retail_price": 0.0, "status": "Active", "updated_at": ""},
        {"part_no": "39", "name": "Bottom profile 5500mm", "whole_price": 83.4, "retail_price": 153.7, "status": "Active", "updated_at": ""},
        {"part_no": "40", "name": "Bottom profile 5800mm", "whole_price": 92.2, "retail_price": 186.0, "status": "Active", "updated_at": ""},
        {"part_no": "41", "name": "Bracket for bottom profile", "whole_price": 6.2, "retail_price": 5.7, "status": "Active", "updated_at": ""},
        {"part_no": "42", "name": "Rafter bracket with 10 Degree", "whole_price": 50.0, "retail_price": 77.7, "status": "Active", "updated_at": ""},
        {"part_no": "43", "name": "Rafter bracket with 22 Degree", "whole_price": 50.0, "retail_price": 77.7, "status": "Active", "updated_at": ""},
        {"part_no": "44", "name": "Under Eave mounting rafter bracket", "whole_price": 75.0, "retail_price": 113.56, "status": "Active", "updated_at": ""},
        {"part_no": "45", "name": "Roof tile top mounting rafter bracket", "whole_price": 100.0, "retail_price": 109.55, "status": "Active", "updated_at": ""},
        {"part_no": "46", "name": "Top mounting bracket Aluminium", "whole_price": 75.0, "retail_price": 89.95, "status": "Active", "updated_at": ""},
        {"part_no": "47", "name": "Wall mounting bracket with screws", "whole_price": 20.0, "retail_price": 25.0, "status": "Active", "updated_at": ""},
        {"part_no": "48", "name": "90mm Wall mounting bracket for Family / New letas & New Letas plus with screws", "whole_price": 16.0, "retail_price": 28.3, "status": "Active", "updated_at": ""},
        {"part_no": "49", "name": "Cover profile \"Back\" 4800mm", "whole_price": 98.0, "retail_price": 163.3, "status": "Active", "updated_at": ""},
        {"part_no": "50", "name": "Cover profile \"Back\" 5800mm", "whole_price": 260.08, "retail_price": 197.3, "status": "Active", "updated_at": ""},
        {"part_no": "51", "name": "Millennium Wall Mount Bracket", "whole_price": 48.0, "retail_price": 62.0, "status": "Active", "updated_at": ""},
        {"part_no": "52", "name": "Millennium Top Fix Bracket", "whole_price": 24.0, "retail_price": 42.0, "status": "Active", "updated_at": ""},
        {"part_no": "53", "name": "Folding arm left for Titan 1100mm", "whole_price": 0.0, "retail_price": 142.0, "status": "Active", "updated_at": ""},
        {"part_no": "54", "name": "Folding arm left for Family 1600mm", "whole_price": 0.0, "retail_price": 350.0, "status": "Active", "updated_at": ""},
        {"part_no": "55", "name": "Folding arm left for Titan 1600mm", "whole_price": 154.0, "retail_price": 273.0, "status": "Active", "updated_at": ""},
        {"part_no": "56", "name": "Folding arm left for Family 2100mm", "whole_price": 183.0, "retail_price": 391.0, "status": "Active", "updated_at": ""},
        {"part_no": "57", "name": "Folding arm left for Titan 2100mm", "whole_price": 176.0, "retail_price": 312.8, "status": "Active", "updated_at": ""},
        {"part_no": "58", "name": "Folding arm left for Family 2600mm", "whole_price": 199.0, "retail_price": 426.7, "status": "Active", "updated_at": ""},
        {"part_no": "59", "name": "Folding arm left for Titan 2600mm", "whole_price": 198.0, "retail_price": 341.36, "status": "Active", "updated_at": ""},
        {"part_no": "60", "name": "Folding arm left for Family 3100mm", "whole_price": 220.0, "retail_price": 470.0, "status": "Active", "updated_at": ""},
        {"part_no": "61", "name": "Folding arm left for Titan 3100mm", "whole_price": 231.0, "retail_price": 376.0, "status": "Active", "updated_at": ""},
        {"part_no": "62", "name": "Folding arm left for Titan 3600mm", "whole_price": 253.0, "retail_price": 414.64, "status": "Active", "updated_at": ""},
        {"part_no": "63", "name": "Folding arm left for Family 4100mm", "whole_price": 267.0, "retail_price": 572.7, "status": "Active", "updated_at": ""},
        {"part_no": "64", "name": "Folding arm left for Titan 4100mm", "whole_price": 300.0, "retail_price": 458.16, "status": "Active", "updated_at": ""},
        {"part_no": "65", "name": "Folding arm right for Letas 1100mm", "whole_price": 0.0, "retail_price": 142.0, "status": "Active", "updated_at": ""},
        {"part_no": "66", "name": "Folding arm right for Family 1600mm", "whole_price": 0.0, "retail_price": 350.0, "status": "Active", "updated_at": ""},
        {"part_no": "67", "name": "Folding arm right for Titan 1600mm", "whole_price": 154.0, "retail_price": 273.0, "status": "Active", "updated_at": ""},
        {"part_no": "68", "name": "Folding arm right for Family 2100mm", "whole_price": 183.0, "retail_price": 391.0, "status": "Active", "updated_at": ""},
        {"part_no": "69", "name": "Folding arm right for Titan 2100mm", "whole_price": 176.0, "retail_price": 312.8, "status": "Active", "updated_at": ""},
        {"part_no": "70", "name": "Folding arm right for Family 2600mm", "whole_price": 199.0, "retail_price": 426.7, "status": "Active", "updated_at": ""},
        {"part_no": "71", "name": "Folding arm right for Family 3100mm", "whole_price": 220.0, "retail_price": 470.0, "status": "Active", "updated_at": ""},
        {"part_no": "72", "name": "Folding arm right for Titan 3100mm", "whole_price": 231.0, "retail_price": 376.0, "status": "Active", "updated_at": ""},
        {"part_no": "73", "name": "Folding arm right for Family 3600mm", "whole_price": 242.0, "retail_price": 518.3, "status": "Active", "updated_at": ""},
        {"part_no": "74", "name": "Folding arm right for Titan 3600mm", "whole_price": 253.0, "retail_price": 414.64, "status": "Active", "updated_at": ""},
        {"part_no": "75", "name": "Folding arm right for Family 4100mm", "whole_price": 267.0, "retail_price": 572.7, "status": "Active", "updated_at": ""},
        {"part_no": "76", "name": "Folding arm right for Titan 4100mm", "whole_price": 300.0, "retail_price": 458.16, "status": "Active", "updated_at": ""},
        {"part_no": "77", "name": "Folding arm left for Family 3600mm", "whole_price": 242.0, "retail_price": 518.3, "status": "Active", "updated_at": ""},
        {"part_no": "78", "name": "Folding arm right for Titan 2600mm", "whole_price": 198.0, "retail_price": 341.36, "status": "Active", "updated_at": ""},
        {"part_no": "79", "name": "Front profile, maxi 4800mm", "whole_price": 160.0, "retail_price": 266.7, "status": "Active", "updated_at": ""},
        {"part_no": "80", "name": "Front profile, maxi 5800mm", "whole_price": 145.17, "retail_price": 322.0, "status": "Active", "updated_at": ""},
        {"part_no": "81", "name": "Front profile, small (with rain gutter grove) 4800mm", "whole_price": 121.6, "retail_price": 202.7, "status": "Active", "updated_at": ""},
        {"part_no": "82", "name": "Front profile, small (with rain gutter grove) 5800mm", "whole_price": 97.0, "retail_price": 246.7, "status": "Active", "updated_at": ""},
        {"part_no": "83", "name": "Cover cap (PVC)for front profile maxi, left/right", "whole_price": 8.04, "retail_price": 9.3, "status": "Active", "updated_at": ""},
        {"part_no": "84", "name": "End cap PVC f.front profile\"small\" left/right", "whole_price": 5.7, "retail_price": 4.3, "status": "Active", "updated_at": ""},
        {"part_no": "85", "name": "Hood profile, short version (top) 4800mm", "whole_price": 109.8, "retail_price": 183.0, "status": "Active", "updated_at": ""},
        {"part_no": "86", "name": "Hood profile, short version (top) 5800mm", "whole_price": 102.07, "retail_price": 206.0, "status": "Active", "updated_at": ""},
        {"part_no": "87", "name": "Hood profile, for Letas 4800mm", "whole_price": 98.2, "retail_price": 163.7, "status": "Active", "updated_at": ""},
        {"part_no": "88", "name": "Hood profile, wide version 4800mm", "whole_price": 102.0, "retail_price": 170.0, "status": "Active", "updated_at": ""},
        {"part_no": "89", "name": "Hood profile, for Letas 5800mm", "whole_price": 102.07, "retail_price": 197.7, "status": "Active", "updated_at": ""},
        {"part_no": "90", "name": "Hood profile, wide version 5800mm", "whole_price": 102.07, "retail_price": 206.0, "status": "Active", "updated_at": ""},
        {"part_no": "91", "name": "Hood profile, New Letas plus 5800mm", "whole_price": 102.07, "retail_price": 153.0, "status": "Active", "updated_at": ""},
        {"part_no": "92", "name": "Universal Mounting Bracket 150mm x 260mm", "whole_price": 45.0, "retail_price": 85.0, "status": "Active", "updated_at": ""},
        {"part_no": "93", "name": "3.2mm Wire Rope (per M)", "whole_price": 2.5, "retail_price": 5.0, "status": "Active", "updated_at": ""},
        {"part_no": "94", "name": "Upgrade to German Gearbox", "whole_price": 50.0, "retail_price": 80.0, "status": "Active", "updated_at": ""},
        {"part_no": "95", "name": "Bracket for Hood pofile", "whole_price": 2.2, "retail_price": 53.7, "status": "Active", "updated_at": ""},
        {"part_no": "96", "name": "Bracket for Letas Hood pofile", "whole_price": 2.2, "retail_price": 10.0, "status": "Active", "updated_at": ""},
        {"part_no": "97", "name": "Cover cap PVC f. cassette end plate Left", "whole_price": 12.0, "retail_price": 10.0, "status": "Active", "updated_at": ""},
        {"part_no": "98", "name": "Cover cap PVC f. cassette end plate Right", "whole_price": 12.0, "retail_price": 20.3, "status": "Active", "updated_at": ""},
        {"part_no": "99", "name": "Cover cap PVC for end plate Left", "whole_price": 12.6, "retail_price": 28.0, "status": "Active", "updated_at": ""},
        {"part_no": "100", "name": "Cover cap PVC for end plate Right", "whole_price": 12.6, "retail_price": 28.0, "status": "Active", "updated_at": ""},
        {"part_no": "101", "name": "End plate for cassette profile \"with\" holes", "whole_price": 11.5, "retail_price": 23.0, "status": "Active", "updated_at": ""},
        {"part_no": "102", "name": "End plate for letas hood \"with\" holes, Alu", "whole_price": 16.0, "retail_price": 33.0, "status": "Active", "updated_at": ""},
        {"part_no": "103", "name": "Bracket for Hood pofile", "whole_price": 3.5, "retail_price": 53.7, "status": "Active", "updated_at": ""},
        {"part_no": "104", "name": "Bracket for Letas Hood pofile", "whole_price": 3.5, "retail_price": 10.0, "status": "Active", "updated_at": ""},
        {"part_no": "105", "name": "joiner for square bar 40x40    60cm", "whole_price": 5.0, "retail_price": 10.0, "status": "Active", "updated_at": ""},
        {"part_no": "106", "name": "Roller tube (70mm) joiner f. split units 60cm", "whole_price": 6.0, "retail_price": 20.3, "status": "Active", "updated_at": ""},
        {"part_no": "107", "name": "Cover cap PVC for end plate Left", "whole_price": 13.95, "retail_price": 28.0, "status": "Active", "updated_at": ""},
        {"part_no": "108", "name": "Cover cap PVC for end plate Right", "whole_price": 13.95, "retail_price": 28.0, "status": "Active", "updated_at": ""},
        {"part_no": "109", "name": "End plate for cassette profile \"with\" holes", "whole_price": 11.5, "retail_price": 23.0, "status": "Active", "updated_at": ""},
        {"part_no": "110", "name": "Stainless Steel Post 2500mm (pair)", "whole_price": 190.0, "retail_price": 316.6, "status": "Active", "updated_at": ""},
        {"part_no": "111", "name": "Center Support", "whole_price": 44.0, "retail_price": 91.3, "status": "Active", "updated_at": ""},
        {"part_no": "112", "name": "Fabric peg including screws", "whole_price": 1.2, "retail_price": 2.0, "status": "Active", "updated_at": ""},
        {"part_no": "113", "name": "Protector for hood profil, PVC (top)", "whole_price": 2.0, "retail_price": 3.3, "status": "Active", "updated_at": ""},
        {"part_no": "114", "name": "PVC glider for fabric tray", "whole_price": 3.8, "retail_price": 6.3, "status": "Active", "updated_at": ""},
        {"part_no": "115", "name": "PVC protector for fabric tray, exterior", "whole_price": 3.8, "retail_price": 6.3, "status": "Active", "updated_at": ""},
        {"part_no": "116", "name": "AWPOL Tube (Stainless Steel Post 25.4mm) 6000mm", "whole_price": 93.86, "retail_price": 156.4, "status": "Active", "updated_at": ""},
        {"part_no": "117", "name": "POLE End Spinnaker 22mm", "whole_price": 18.72, "retail_price": 31.2, "status": "Active", "updated_at": ""},
        {"part_no": "118", "name": "Steel SHS 100 x 100 x 2.5T per meter", "whole_price": 29.75, "retail_price": 50.0, "status": "Active", "updated_at": ""},
        {"part_no": "119", "name": "Steel SHS 40 x 40 x 2T  per meter", "whole_price": 11.25, "retail_price": 15.0, "status": "Active", "updated_at": ""},
        {"part_no": "120", "name": "40mm Square bar, steel, 11 per meter", "whole_price": 11.0, "retail_price": 173.3, "status": "Active", "updated_at": ""},
        {"part_no": "121", "name": "End cap for \"Family\" PVC Left", "whole_price": 16.4, "retail_price": 27.3, "status": "Active", "updated_at": ""},
        {"part_no": "122", "name": "End cap for \"Family\" PVC Right", "whole_price": 16.4, "retail_price": 27.3, "status": "Active", "updated_at": ""},
        {"part_no": "123", "name": "40mm End cap for square bar PVC f.", "whole_price": 0.5, "retail_price": 1.0, "status": "Active", "updated_at": ""},
        {"part_no": "124", "name": "Roller tube holder for Family / New letas & New letas plus", "whole_price": 4.0, "retail_price": 9.3, "status": "Active", "updated_at": ""},
        {"part_no": "125", "name": "Roller tube holder for Letas", "whole_price": 4.0, "retail_price": 12.7, "status": "Active", "updated_at": ""},
        {"part_no": "126", "name": "Roller tube holder with nylon insert for Family / New letas & New letas plus", "whole_price": 4.5, "retail_price": 10.3, "status": "Active", "updated_at": ""},
        {"part_no": "127", "name": "Roller tube holder with nylon insert for Letas", "whole_price": 4.5, "retail_price": 14.0, "status": "Active", "updated_at": ""},
        {"part_no": "128", "name": "Tray for fabric 4800mm", "whole_price": 78.0, "retail_price": 130.0, "status": "Active", "updated_at": ""},
        {"part_no": "129", "name": "Tray for fabric 5800mm", "whole_price": 93.6, "retail_price": 157.0, "status": "Active", "updated_at": ""},
        {"part_no": "130", "name": "bracket for fabric tray", "whole_price": 2.42, "retail_price": 5.7, "status": "Active", "updated_at": ""},
        {"part_no": "131", "name": "Becker Motion sensor", "whole_price": 243.0, "retail_price": 400.0, "status": "Active", "updated_at": ""},
        {"part_no": "132", "name": "Becker sun and Wind sensor", "whole_price": 280.0, "retail_price": 376.0, "status": "Active", "updated_at": ""},
        {"part_no": "133", "name": "Somfy Motion sensor", "whole_price": 280.0, "retail_price": 424.0, "status": "Active", "updated_at": ""},
        {"part_no": "134", "name": "Somfy Wind sensor", "whole_price": 280.0, "retail_price": 457.6, "status": "Active", "updated_at": ""},
        {"part_no": "135", "name": "Becker Sun, wind and rain sesnor", "whole_price": 400.0, "retail_price": 484.0, "status": "Active", "updated_at": ""},
        {"part_no": "136", "name": "Somfy Wind and sun sensor", "whole_price": 344.0, "retail_price": 457.0, "status": "Active", "updated_at": ""},
        {"part_no": "137", "name": "Top fix bracket bolt", "whole_price": 12.0, "retail_price": 24.0, "status": "Active", "updated_at": ""},
        {"part_no": "138", "name": "70mm roller tube 8m", "whole_price": 96.0, "retail_price": 144.0, "status": "Active", "updated_at": ""},
        {"part_no": "139", "name": "63mm Roller Tube 6500mm", "whole_price": 39.59, "retail_price": 66.99, "status": "Active", "updated_at": ""},
        {"part_no": "140", "name": "Flush Pull AISI 316", "whole_price": 8.4, "retail_price": 14.2, "status": "Active", "updated_at": ""},
        {"part_no": "141", "name": "Flush Pull AISI 304", "whole_price": 6.5, "retail_price": 10.95, "status": "Active", "updated_at": ""},
        {"part_no": "142", "name": "CA 100mm Corner Connector", "whole_price": 14.52, "retail_price": 24.57, "status": "Active", "updated_at": ""},
        {"part_no": "143", "name": "CA Wall Hinge 45", "whole_price": 7.54, "retail_price": 12.76, "status": "Active", "updated_at": ""},
        {"part_no": "144", "name": "CA Front Hinge 45", "whole_price": 6.57, "retail_price": 11.11, "status": "Active", "updated_at": ""},
        {"part_no": "145", "name": "CA Middle Hinge 45", "whole_price": 7.88, "retail_price": 13.33, "status": "Active", "updated_at": ""},
        {"part_no": "146", "name": "CA Hinge Pin 45", "whole_price": 0.59, "retail_price": 1.0, "status": "Active", "updated_at": ""},
        {"part_no": "147", "name": "FAA Arm Bolt (T Slot Screw) Dacro M6 x 12", "whole_price": 0.65, "retail_price": 1.1, "status": "Active", "updated_at": ""},
        {"part_no": "148", "name": "Flange Nut,Dacro M6", "whole_price": 0.39, "retail_price": 0.6, "status": "Active", "updated_at": ""},
        {"part_no": "149", "name": "RBA Arm Fitting Adjust,Zinc,Std", "whole_price": 16.9, "retail_price": 28.2, "status": "Active", "updated_at": ""},
        {"part_no": "150", "name": "RBA Arm Bracket with Spring kit,Zinc,Std", "whole_price": 26.65, "retail_price": 44.4, "status": "Active", "updated_at": ""},
        {"part_no": "151", "name": "RBA Arm Profile 6000mm", "whole_price": 85.8, "retail_price": 143.0, "status": "Active", "updated_at": ""},
        {"part_no": "152", "name": "S2000 Front profile Snap-on Bracket", "whole_price": 2.95, "retail_price": 2.82, "status": "Active", "updated_at": ""},
        {"part_no": "153", "name": "S2000 Aluminium Arm Tube 6000mm", "whole_price": 36.06, "retail_price": 61.03, "status": "Active", "updated_at": ""},
        {"part_no": "154", "name": "S2000 Automatic lockarm Arm Head with Stirup", "whole_price": 6.98, "retail_price": 11.81, "status": "Active", "updated_at": ""},
        {"part_no": "155", "name": "S2000 Spring Set", "whole_price": 13.34, "retail_price": 22.57, "status": "Active", "updated_at": ""},
        {"part_no": "156", "name": "S2000 Spring Pivot Arm Hold Set", "whole_price": 12.48, "retail_price": 21.12, "status": "Active", "updated_at": ""},
        {"part_no": "157", "name": "Slide Rail, Alu, Std 6000mm", "whole_price": 214.5, "retail_price": 357.5, "status": "Active", "updated_at": ""},
        {"part_no": "158", "name": "Slide Rail, Set, Std", "whole_price": 26.0, "retail_price": 43.3, "status": "Active", "updated_at": ""},
        {"part_no": "159", "name": "Slide Rail, Handle, Std", "whole_price": 26.0, "retail_price": 43.3, "status": "Active", "updated_at": ""},
        {"part_no": "160", "name": "ACE 1ch Remote", "whole_price": 42.0, "retail_price": 27.1, "status": "Active", "updated_at": ""},
        {"part_no": "161", "name": "Reveal fix arm bracket (Convertible awning only)", "whole_price": 21.45, "retail_price": 36.3, "status": "Active", "updated_at": ""},
        {"part_no": "162", "name": "25 mm Water pipe 6500mm", "whole_price": 65.0, "retail_price": 110.0, "status": "Active", "updated_at": ""},
        {"part_no": "163", "name": "50mm Roller Tube 5600mm", "whole_price": 24.38, "retail_price": 41.25, "status": "Active", "updated_at": ""},
        {"part_no": "164", "name": "Bottom Rail Anodised (Old) 6000mm", "whole_price": 89.18, "retail_price": 148.6, "status": "Active", "updated_at": ""},
        {"part_no": "165", "name": "Bottom Rail Anodised (New) 5800mm", "whole_price": 78.34, "retail_price": 132.55, "status": "Active", "updated_at": ""},
        {"part_no": "166", "name": "End Cap Bottom Rail Master(Old)", "whole_price": 3.51, "retail_price": 5.9, "status": "Active", "updated_at": ""},
        {"part_no": "167", "name": "End Cap Bottom Rail Flat(Old)", "whole_price": 3.77, "retail_price": 6.3, "status": "Active", "updated_at": ""},
        {"part_no": "168", "name": "Bottom Rail Wire Guide(Old)", "whole_price": 3.51, "retail_price": 5.9, "status": "Active", "updated_at": ""},
        {"part_no": "169", "name": "Bottom Rail Tie Down Runner(Old)", "whole_price": 7.54, "retail_price": 12.6, "status": "Active", "updated_at": ""},
        {"part_no": "170", "name": "Bottom Rail Wire Guide End Cap", "whole_price": 15.0, "retail_price": 25.0, "status": "Active", "updated_at": ""},
        {"part_no": "171", "name": "Bottom Rail Wire Guide(New)", "whole_price": 1.56, "retail_price": 2.65, "status": "Active", "updated_at": ""},
        {"part_no": "172", "name": "Lock Down Latch Set", "whole_price": 17.55, "retail_price": 29.7, "status": "Active", "updated_at": ""},
        {"part_no": "173", "name": "End Cap 50mm", "whole_price": 4.95, "retail_price": 7.48, "status": "Active", "updated_at": ""},
        {"part_no": "174", "name": "End Cap With Strap D 50mm", "whole_price": 9.25, "retail_price": 13.86, "status": "Active", "updated_at": ""},
        {"part_no": "175", "name": "Luggage Ds", "whole_price": 2.95, "retail_price": 4.0, "status": "Active", "updated_at": ""},
        {"part_no": "176", "name": "AWNING STRAPS 250mm", "whole_price": 5.75, "retail_price": 8.5, "status": "Active", "updated_at": ""},
        {"part_no": "177", "name": "AWNING STRAPS 450mm", "whole_price": 6.75, "retail_price": 8.9, "status": "Active", "updated_at": ""},
        {"part_no": "178", "name": "AWNING STRAPS 750mm", "whole_price": 7.95, "retail_price": 9.8, "status": "Active", "updated_at": ""},
        {"part_no": "179", "name": "AWNING STRAPS Buckle only", "whole_price": 4.54, "retail_price": 7.68, "status": "Active", "updated_at": ""},
        {"part_no": "180", "name": "AWNING STRAPS Belt", "whole_price": 0.0, "retail_price": 0.0, "status": "Active", "updated_at": ""},
        {"part_no": "181", "name": "Tail Bracket", "whole_price": 18.85, "retail_price": 31.9, "status": "Active", "updated_at": ""},
        {"part_no": "182", "name": "Long Out Bracket", "whole_price": 19.5, "retail_price": 33.0, "status": "Active", "updated_at": ""},
        {"part_no": "183", "name": "Reveal Fix", "whole_price": 19.5, "retail_price": 33.0, "status": "Active", "updated_at": ""},
        {"part_no": "184", "name": "Ceiling Fix", "whole_price": 22.1, "retail_price": 37.4, "status": "Active", "updated_at": ""},
        {"part_no": "185", "name": "Universal Angle Bracket 80 mm Zinc", "whole_price": 10.0, "retail_price": 12.95, "status": "Active", "updated_at": ""},
        {"part_no": "186", "name": "Universal Angle Bracket 80 mm", "whole_price": 27.5, "retail_price": 50.0, "status": "Active", "updated_at": ""},
        {"part_no": "187", "name": "CA Mounting Bracket 45", "whole_price": 8.4, "retail_price": 14.37, "status": "Active", "updated_at": ""},
        {"part_no": "188", "name": "Wire Guide L Bracket S/S", "whole_price": 8.95, "retail_price": 14.95, "status": "Active", "updated_at": ""},
        {"part_no": "189", "name": "S2000 Universal Mounting Bracket - GP", "whole_price": 6.66, "retail_price": 11.26, "status": "Active", "updated_at": ""},
        {"part_no": "190", "name": "System 2000 Wall Mounting Bracket", "whole_price": 5.95, "retail_price": 5.95, "status": "Active", "updated_at": ""},
        {"part_no": "191", "name": "Pivot Pin & Plate M/S", "whole_price": 6.95, "retail_price": 10.0, "status": "Active", "updated_at": ""},
        {"part_no": "192", "name": "Pivot Pin & Plate S/S", "whole_price": 16.95, "retail_price": 30.0, "status": "Active", "updated_at": ""},
        {"part_no": "193", "name": "S2000 Universal Mounting Bracket - GP S/S", "whole_price": 18.94, "retail_price": 32.05, "status": "Active", "updated_at": ""},
        {"part_no": "194", "name": "70mm Idler with hole", "whole_price": 7.5, "retail_price": 15.0, "status": "Active", "updated_at": ""},
        {"part_no": "195", "name": "78mm Idler with hole", "whole_price": 8.95, "retail_price": 16.95, "status": "Active", "updated_at": ""},
        {"part_no": "196", "name": "63mm Idler Ends & Pin", "whole_price": 5.95, "retail_price": 12.0, "status": "Active", "updated_at": ""},
        {"part_no": "197", "name": "S2000 60 Idle End Plug Assy-TSR", "whole_price": 3.95, "retail_price": 3.08, "status": "Active", "updated_at": ""},
        {"part_no": "198", "name": "63mm Drive End", "whole_price": 7.25, "retail_price": 7.7, "status": "Active", "updated_at": ""},
        {"part_no": "199", "name": "63mm Plug (Cast aluminium)", "whole_price": 7.8, "retail_price": 13.2, "status": "Active", "updated_at": ""},
        {"part_no": "200", "name": "Complete Light Box", "whole_price": 750.0, "retail_price": 1250.0, "status": "Active", "updated_at": ""},
        {"part_no": "201", "name": "S2000 Keyway Bottom Rail 5 Side White 6500mm", "whole_price": 63.5, "retail_price": 81.73, "status": "Active", "updated_at": ""},
        {"part_no": "202", "name": "S2000 Keyway Bottom Rail 5 Side Black 6500mm", "whole_price": 63.5, "retail_price": 81.73, "status": "Active", "updated_at": ""},
        {"part_no": "203", "name": "S2000 Keyway Bottom Rail 5 Side Federation Green 6500mm", "whole_price": 63.5, "retail_price": 81.73, "status": "Active", "updated_at": ""},
        {"part_no": "204", "name": "S2000 Keyway Bottom Rail 5 Side Mist Green 6500mm", "whole_price": 63.5, "retail_price": 81.73, "status": "Active", "updated_at": ""},
        {"part_no": "205", "name": "S2000 Keyway Bottom Rail 5 Side Woodstone 6500mm", "whole_price": 63.5, "retail_price": 81.73, "status": "Active", "updated_at": ""},
        {"part_no": "206", "name": "S2000 Keyway Bottom Rail 5 Side Stoney Beige 6500mm", "whole_price": 63.5, "retail_price": 81.73, "status": "Active", "updated_at": ""},
        {"part_no": "207", "name": "S2000 Keyway Bottom Rail 5 Side Primrose 6500mm", "whole_price": 63.5, "retail_price": 81.73, "status": "Active", "updated_at": ""},
        {"part_no": "208", "name": "S2000 Keyway Bottom Rail 5 Side Anvil 6500mm", "whole_price": 63.5, "retail_price": 81.73, "status": "Active", "updated_at": ""},
        {"part_no": "209", "name": "Becker CC51 Home Automation System", "whole_price": 650.0, "retail_price": 900.0, "status": "Active", "updated_at": ""},
        {"part_no": "210", "name": "5 Side Tube 5600mm Off White", "whole_price": 59.95, "retail_price": 69.3, "status": "Active", "updated_at": ""},
        {"part_no": "211", "name": "5 Side Tube 5600mm Smooth Cream", "whole_price": 59.95, "retail_price": 69.3, "status": "Active", "updated_at": ""},
        {"part_no": "212", "name": "95mm reinforced Tube per M price", "whole_price": 20.0, "retail_price": 30.0, "status": "Active", "updated_at": ""},
        {"part_no": "213", "name": "5 Side Tube 5600mm Mist Green", "whole_price": 59.95, "retail_price": 69.3, "status": "Active", "updated_at": ""},
        {"part_no": "214", "name": "5 Side Tube 5600mm Caulfield Green", "whole_price": 59.95, "retail_price": 69.3, "status": "Active", "updated_at": ""},
        {"part_no": "215", "name": "5 Side Tube 5600mm Mountain Blue", "whole_price": 59.95, "retail_price": 69.3, "status": "Active", "updated_at": ""},
        {"part_no": "216", "name": "5 Side Tube 5600mm Ebony", "whole_price": 59.95, "retail_price": 69.3, "status": "Active", "updated_at": ""},
        {"part_no": "217", "name": "5 Side Tube 5600mm Merino", "whole_price": 59.95, "retail_price": 69.3, "status": "Active", "updated_at": ""},
        {"part_no": "218", "name": "CA Profile 45 Extrusion 6000mm", "whole_price": 72.2, "retail_price": 122.19, "status": "Active", "updated_at": ""},
        {"part_no": "219", "name": "5 Side Tube 5600mm Thredbo White", "whole_price": 40.95, "retail_price": 69.3, "status": "Active", "updated_at": ""},
        {"part_no": "220", "name": "25mm Water pipe 6500mm", "whole_price": 65.0, "retail_price": 110.0, "status": "Active", "updated_at": ""},
        {"part_no": "221", "name": "PULL DOWN RING Metal 5 Sided Mill", "whole_price": 2.5, "retail_price": 5.0, "status": "Active", "updated_at": ""},
        {"part_no": "222", "name": "BLIND PULL", "whole_price": 14.96, "retail_price": 25.32, "status": "Active", "updated_at": ""},
        {"part_no": "223", "name": "PULL DOWN RING", "whole_price": 2.5, "retail_price": 5.0, "status": "Active", "updated_at": ""},
        {"part_no": "224", "name": "PVC Cover Strip White", "whole_price": 106.95, "retail_price": 180.99, "status": "Active", "updated_at": ""},
        {"part_no": "225", "name": "PVC Cover Strip Grey", "whole_price": 106.95, "retail_price": 180.99, "status": "Active", "updated_at": ""},
        {"part_no": "226", "name": "PVC Cover Strip Brown", "whole_price": 106.95, "retail_price": 180.99, "status": "Active", "updated_at": ""},
        {"part_no": "227", "name": "PVC Cover Strip Black", "whole_price": 106.95, "retail_price": 180.99, "status": "Active", "updated_at": ""},
        {"part_no": "228", "name": "PVC Cover Strip Blue", "whole_price": 106.95, "retail_price": 180.99, "status": "Active", "updated_at": ""},
        {"part_no": "229", "name": "PVC Cover Strip Burgundy", "whole_price": 106.95, "retail_price": 180.99, "status": "Active", "updated_at": ""},
        {"part_no": "230", "name": "PVC Cover Strip Mid Green", "whole_price": 106.95, "retail_price": 180.99, "status": "Active", "updated_at": ""},
        {"part_no": "231", "name": "PVC Cover Strip Federation Green", "whole_price": 106.95, "retail_price": 180.99, "status": "Active", "updated_at": ""},
        {"part_no": "232", "name": "PVC Profile insert", "whole_price": 120.95, "retail_price": 204.67, "status": "Active", "updated_at": ""},
        {"part_no": "233", "name": "S2000 Bottom Rail End Cap", "whole_price": 2.95, "retail_price": 1.55, "status": "Active", "updated_at": ""},
        {"part_no": "234", "name": "5 Side Uni end cap (Lock arm awning used only)", "whole_price": 2.5, "retail_price": 0.64, "status": "Active", "updated_at": ""},
        {"part_no": "235", "name": "25mm Alu L Support Bar 4000mm", "whole_price": 0.0, "retail_price": 0.0, "status": "Active", "updated_at": ""},
        {"part_no": "236", "name": "PVC Cover Strip Beige", "whole_price": 106.95, "retail_price": 180.99, "status": "Active", "updated_at": ""},
        {"part_no": "237", "name": "RUA Auto Guide Rod 1200mm", "whole_price": 13.5, "retail_price": 20.0, "status": "Active", "updated_at": ""},
        {"part_no": "238", "name": "RUA Auto Guide Rod 1500mm", "whole_price": 15.0, "retail_price": 25.0, "status": "Active", "updated_at": ""},
        {"part_no": "239", "name": "RUA Auto Guide Rod 1800mm", "whole_price": 16.0, "retail_price": 30.0, "status": "Active", "updated_at": ""},
        {"part_no": "240", "name": "RUA Auto Guide Rod 2700mm", "whole_price": 31.95, "retail_price": 50.0, "status": "Active", "updated_at": ""},
        {"part_no": "241", "name": "Guide Rod L Bracket", "whole_price": 2.95, "retail_price": 3.0, "status": "Active", "updated_at": ""},
        {"part_no": "242", "name": "Guide Rod End Cap", "whole_price": 0.5, "retail_price": 0.5, "status": "Active", "updated_at": ""},
        {"part_no": "243", "name": "Guide Rod Slide 1/2", "whole_price": 45.5, "retail_price": 77.0, "status": "Active", "updated_at": ""},
        {"part_no": "244", "name": "Guide Rod Slide 1/2 for End", "whole_price": 9.1, "retail_price": 15.4, "status": "Active", "updated_at": ""},
        {"part_no": "245", "name": "Hooding overroll Thredbo White 5600mm", "whole_price": 80.5, "retail_price": 75.9, "status": "Active", "updated_at": ""},
        {"part_no": "246", "name": "Hooding overroll Off White 5600mm", "whole_price": 80.5, "retail_price": 75.9, "status": "Active", "updated_at": ""},
        {"part_no": "247", "name": "Hooding overroll Gull Grey 5600mm", "whole_price": 80.5, "retail_price": 75.9, "status": "Active", "updated_at": ""},
        {"part_no": "248", "name": "Hooding overroll Slate Grey 5600mm", "whole_price": 80.5, "retail_price": 75.9, "status": "Active", "updated_at": ""},
        {"part_no": "249", "name": "Hooding overroll Smooth Cream 5600mm", "whole_price": 80.5, "retail_price": 75.9, "status": "Active", "updated_at": ""},
        {"part_no": "250", "name": "Hooding overroll Wheat 5600mm", "whole_price": 80.5, "retail_price": 75.9, "status": "Active", "updated_at": ""},
        {"part_no": "251", "name": "Hooding overroll Stone 5600mm", "whole_price": 80.5, "retail_price": 75.9, "status": "Active", "updated_at": ""},
        {"part_no": "252", "name": "09.00918verroll Heritage Red 5600mm", "whole_price": 80.5, "retail_price": 75.9, "status": "Active", "updated_at": ""},
        {"part_no": "253", "name": "Hooding overroll Mist Green 5600mm", "whole_price": 80.5, "retail_price": 75.9, "status": "Active", "updated_at": ""},
        {"part_no": "254", "name": "Hooding overroll Mountain Blue 5600mm", "whole_price": 80.5, "retail_price": 75.9, "status": "Active", "updated_at": ""},
        {"part_no": "255", "name": "Hooding overroll Ebony 5600mm", "whole_price": 80.5, "retail_price": 75.9, "status": "Active", "updated_at": ""},
        {"part_no": "256", "name": "Hooding overroll Merino 5600mm", "whole_price": 80.5, "retail_price": 75.9, "status": "Active", "updated_at": ""},
        {"part_no": "257", "name": "System 2000 Headbox Top & Back Panel White 5410mm", "whole_price": 142.0, "retail_price": 167.99, "status": "Active", "updated_at": ""},
        {"part_no": "258", "name": "System 2000 Headbox Top & Back Panel Federation Green 5410mm", "whole_price": 142.0, "retail_price": 167.99, "status": "Active", "updated_at": ""},
        {"part_no": "259", "name": "System 2000 Headbox Top & Back Panel Woodtone 5410mm", "whole_price": 142.0, "retail_price": 167.99, "status": "Active", "updated_at": ""},
        {"part_no": "260", "name": "System 2000 Headbox Top & Back Panel Red Oxide 5410mm", "whole_price": 142.0, "retail_price": 167.99, "status": "Active", "updated_at": ""},
        {"part_no": "261", "name": "System 2000 Headbox Top & Back Panel Black 5410mm", "whole_price": 142.0, "retail_price": 167.13, "status": "Active", "updated_at": ""},
        {"part_no": "262", "name": "System 2000 Headbox Top & Back Panel Mist Green 5410mm", "whole_price": 142.0, "retail_price": 167.99, "status": "Active", "updated_at": ""},
        {"part_no": "263", "name": "System 2000 Headbox Top & Back Panel Primrose 5410mm", "whole_price": 142.0, "retail_price": 167.99, "status": "Active", "updated_at": ""},
        {"part_no": "264", "name": "System 2000 Headbox Top & Back Panel Anvil 5410mm", "whole_price": 142.0, "retail_price": 167.99, "status": "Active", "updated_at": ""},
        {"part_no": "265", "name": "System 2000 Headbox Top & Back Panel Galaxy 5410mm", "whole_price": 142.0, "retail_price": 167.99, "status": "Active", "updated_at": ""},
        {"part_no": "266", "name": "Hooding overroll \"Caulfield Green\" 5600mm", "whole_price": 80.5, "retail_price": 75.9, "status": "Active", "updated_at": ""},
        {"part_no": "267", "name": "System 2000 Headbox Top & Back Panel Stoney Green 5410mm", "whole_price": 109.25, "retail_price": 167.99, "status": "Active", "updated_at": ""},
        {"part_no": "268", "name": "System 2000 Headbox Endcaps Left & Right White", "whole_price": 18.95, "retail_price": 22.07, "status": "Active", "updated_at": ""},
        {"part_no": "269", "name": "System 2000 Headbox Endcaps Left & Right Federation Green", "whole_price": 18.95, "retail_price": 22.07, "status": "Active", "updated_at": ""},
        {"part_no": "270", "name": "System 2000 Headbox Endcaps Left & Right Woodtone", "whole_price": 18.95, "retail_price": 22.07, "status": "Active", "updated_at": ""},
        {"part_no": "271", "name": "System 2000 Headbox Endcaps Left & Right Red Oxide", "whole_price": 18.95, "retail_price": 22.07, "status": "Active", "updated_at": ""},
        {"part_no": "272", "name": "System 2000 Headbox Endcaps Left & Right Black", "whole_price": 18.95, "retail_price": 21.6, "status": "Active", "updated_at": ""},
        {"part_no": "273", "name": "System 2000 Headbox Endcaps Left & Right Mist Green", "whole_price": 18.95, "retail_price": 22.07, "status": "Active", "updated_at": ""},
        {"part_no": "274", "name": "System 2000 Headbox Endcaps Left & Right Stoney Green", "whole_price": 18.95, "retail_price": 22.07, "status": "Active", "updated_at": ""},
        {"part_no": "275", "name": "System 2000 Headbox Endcaps Left & Right Primrose", "whole_price": 18.95, "retail_price": 22.07, "status": "Active", "updated_at": ""},
        {"part_no": "276", "name": "System 2000 Headbox Endcaps Left & Right Anvil", "whole_price": 18.95, "retail_price": 22.07, "status": "Active", "updated_at": ""},
        {"part_no": "277", "name": "Hooding overroll ends \"Thredbo White\"", "whole_price": 16.5, "retail_price": 19.15, "status": "Active", "updated_at": ""},
        {"part_no": "278", "name": "Hooding overroll ends \"Off White\"", "whole_price": 16.5, "retail_price": 19.15, "status": "Active", "updated_at": ""},
        {"part_no": "279", "name": "Hooding overroll ends \"Gull Grey\"", "whole_price": 16.5, "retail_price": 19.15, "status": "Active", "updated_at": ""},
        {"part_no": "280", "name": "Hooding overroll ends \"Slate Grey\"", "whole_price": 16.5, "retail_price": 19.15, "status": "Active", "updated_at": ""},
        {"part_no": "281", "name": "Hooding overroll ends \"Smooth Cream\"", "whole_price": 16.5, "retail_price": 19.15, "status": "Active", "updated_at": ""},
        {"part_no": "282", "name": "Hooding overroll ends \"Wheat\"", "whole_price": 16.5, "retail_price": 19.15, "status": "Active", "updated_at": ""},
        {"part_no": "283", "name": "Hooding overroll ends \"Stone\"", "whole_price": 16.5, "retail_price": 19.15, "status": "Active", "updated_at": ""},
        {"part_no": "284", "name": "Hooding overroll ends \"Heritage Red\"", "whole_price": 16.5, "retail_price": 19.15, "status": "Active", "updated_at": ""},
        {"part_no": "285", "name": "Hooding overroll ends \"Mist Green\"", "whole_price": 16.5, "retail_price": 19.15, "status": "Active", "updated_at": ""},
        {"part_no": "286", "name": "Hooding overroll ends \"Mountain Blue\"", "whole_price": 16.5, "retail_price": 19.15, "status": "Active", "updated_at": ""},
        {"part_no": "287", "name": "Hooding overroll ends Ebony\"", "whole_price": 16.5, "retail_price": 19.15, "status": "Active", "updated_at": ""},
        {"part_no": "288", "name": "Hooding overroll ends Merino", "whole_price": 16.5, "retail_price": 19.15, "status": "Active", "updated_at": ""},
        {"part_no": "289", "name": "Hooding overroll ends with Hole \"Thredbo White\"", "whole_price": 16.5, "retail_price": 19.8, "status": "Active", "updated_at": ""},
        {"part_no": "290", "name": "Hooding overroll ends with Hole \"Off White\"", "whole_price": 16.5, "retail_price": 19.8, "status": "Active", "updated_at": ""},
        {"part_no": "291", "name": "Hooding overroll ends with Hole \"Gull Grey\"", "whole_price": 16.5, "retail_price": 19.8, "status": "Active", "updated_at": ""},
        {"part_no": "292", "name": "Hooding overroll ends with Hole \"Slate Grey\"", "whole_price": 16.5, "retail_price": 19.8, "status": "Active", "updated_at": ""},
        {"part_no": "293", "name": "Hooding overroll ends with Hole \"Smooth Cream\"", "whole_price": 16.5, "retail_price": 19.8, "status": "Active", "updated_at": ""},
        {"part_no": "294", "name": "Hooding overroll ends with Hole \"Wheat\"", "whole_price": 16.5, "retail_price": 19.8, "status": "Active", "updated_at": ""},
        {"part_no": "295", "name": "Hooding overroll ends with Hole \"Heritage Red\"", "whole_price": 16.5, "retail_price": 19.8, "status": "Active", "updated_at": ""},
        {"part_no": "296", "name": "Hooding overroll ends with Hole \"Mist Green\"", "whole_price": 16.5, "retail_price": 19.8, "status": "Active", "updated_at": ""},
        {"part_no": "297", "name": "Hooding overroll ends with Hole \"Caulfield Green\"", "whole_price": 16.5, "retail_price": 19.8, "status": "Active", "updated_at": ""},
        {"part_no": "298", "name": "Hooding overroll ends with Hole \"Mountain Blue\"", "whole_price": 16.5, "retail_price": 19.8, "status": "Active", "updated_at": ""},
        {"part_no": "299", "name": "Hooding overroll ends with Hole \"Ebony\"", "whole_price": 16.5, "retail_price": 19.8, "status": "Active", "updated_at": ""},
        {"part_no": "300", "name": "Hooding overroll ends with Hole \"Merino\"", "whole_price": 16.5, "retail_price": 19.8, "status": "Active", "updated_at": ""},
        {"part_no": "301", "name": "System 2000 Headbox Endcaps Left & Right Galaxy", "whole_price": 18.95, "retail_price": 22.07, "status": "Active", "updated_at": ""},
        {"part_no": "302", "name": "Hooding overroll ends Caulfield Green", "whole_price": 16.5, "retail_price": 19.15, "status": "Active", "updated_at": ""},
        {"part_no": "303", "name": "Hooding overroll ends with Hole Stone", "whole_price": 16.5, "retail_price": 19.8, "status": "Active", "updated_at": ""},
        {"part_no": "304", "name": "Screw eye", "whole_price": 1.95, "retail_price": 2.1, "status": "Active", "updated_at": ""},
        {"part_no": "305", "name": "5mm Natural Rope 300m", "whole_price": 320.0, "retail_price": 407.0, "status": "Active", "updated_at": ""},
        {"part_no": "306", "name": "Rope Cleats", "whole_price": 4.0, "retail_price": 5.0, "status": "Active", "updated_at": ""},
        {"part_no": "307", "name": "S2000 Tassel Tape", "whole_price": 2.95, "retail_price": 3.1, "status": "Active", "updated_at": ""},
        {"part_no": "308", "name": "S2000 Tape Guide", "whole_price": 0.5, "retail_price": 0.55, "status": "Active", "updated_at": ""},
        {"part_no": "309", "name": "S2000 Tape Guide Bracket", "whole_price": 7.95, "retail_price": 9.61, "status": "Active", "updated_at": ""},
        {"part_no": "310", "name": "S2000 Cassette Swivel Tape plate", "whole_price": 0.95, "retail_price": 1.21, "status": "Active", "updated_at": ""},
        {"part_no": "311", "name": "S2000 Cassette Swivel Tape Guide", "whole_price": 3.0, "retail_price": 3.19, "status": "Active", "updated_at": ""},
        {"part_no": "312", "name": "S2000 Cassette Lift Tape Lock", "whole_price": 4.0, "retail_price": 4.65, "status": "Active", "updated_at": ""},
        {"part_no": "313", "name": "S2000 Lift tape 150m", "whole_price": 140.0, "retail_price": 191.84, "status": "Active", "updated_at": ""},
        {"part_no": "314", "name": "Internal Winch Box", "whole_price": 88.0, "retail_price": 142.0, "status": "Active", "updated_at": ""},
        {"part_no": "315", "name": "S2000 winch box handle", "whole_price": 20.0, "retail_price": 23.8, "status": "Active", "updated_at": ""},
        {"part_no": "316", "name": "S2000 Rope winch box", "whole_price": 80.0, "retail_price": 119.02, "status": "Active", "updated_at": ""},
        {"part_no": "317", "name": "Rope Tassel", "whole_price": 3.5, "retail_price": 3.35, "status": "Active", "updated_at": ""},
        {"part_no": "318", "name": "External Winch Box Cord", "whole_price": 132.0, "retail_price": 200.0, "status": "Active", "updated_at": ""},
        {"part_no": "319", "name": "Cord runner", "whole_price": 6.25, "retail_price": 10.58, "status": "Active", "updated_at": ""},
        {"part_no": "320", "name": "S2000 Cassette plate Tape Lock", "whole_price": 0.5, "retail_price": 0.55, "status": "Active", "updated_at": ""},
        {"part_no": "321", "name": "Spool 63mm", "whole_price": 23.0, "retail_price": 36.0, "status": "Active", "updated_at": ""},
        {"part_no": "322", "name": "spring Assembly single 500mm", "whole_price": 28.0, "retail_price": 50.0, "status": "Active", "updated_at": ""},
        {"part_no": "323", "name": "Spring Assembly single 700mm", "whole_price": 39.0, "retail_price": 50.0, "status": "Active", "updated_at": ""},
        {"part_no": "324", "name": "Spring Assembly dual 700mm", "whole_price": 70.0, "retail_price": 100.0, "status": "Active", "updated_at": ""},
        {"part_no": "325", "name": "S2000 Tape Spool", "whole_price": 12.5, "retail_price": 13.35, "status": "Active", "updated_at": ""},
        {"part_no": "326", "name": "S2000 Rope Spool", "whole_price": 12.5, "retail_price": 13.75, "status": "Active", "updated_at": ""},
        {"part_no": "327", "name": "SINGLE PULLEY WITH ADAPTER & SCREW", "whole_price": 10.5, "retail_price": 9.0, "status": "Active", "updated_at": ""},
        {"part_no": "328", "name": "DOUBLE  PULLEY WITH ADAPTER & SCREW", "whole_price": 12.0, "retail_price": 12.0, "status": "Active", "updated_at": ""},
        {"part_no": "329", "name": "SPLINE", "whole_price": 160.0, "retail_price": 248.2, "status": "Active", "updated_at": ""},
        {"part_no": "330", "name": "Single Sail Track 6000mm", "whole_price": 30.0, "retail_price": 41.16, "status": "Active", "updated_at": ""},
        {"part_no": "331", "name": "35mm x 70mm Timber", "whole_price": 0.0, "retail_price": 0.0, "status": "Active", "updated_at": ""},
        {"part_no": "332", "name": "ACE Sun and Wind Sensor", "whole_price": 100.0, "retail_price": 178.75, "status": "Active", "updated_at": ""},
        {"part_no": "333", "name": "ACE Multi Channel remote", "whole_price": 87.0, "retail_price": 0.0, "status": "Active", "updated_at": ""},
        {"part_no": "334", "name": "Zinc Plated J Bar 600mm to 1350mm", "whole_price": 87.75, "retail_price": 146.2, "status": "Active", "updated_at": ""},
        {"part_no": "335", "name": "50 mm Tube 5600mm", "whole_price": 24.38, "retail_price": 41.25, "status": "Active", "updated_at": ""},
        {"part_no": "336", "name": "50 mm Tube 6500m", "whole_price": 27.7, "retail_price": 36.8, "status": "Active", "updated_at": ""},
        {"part_no": "337", "name": "63 mm Tube 5600m", "whole_price": 34.13, "retail_price": 27.75, "status": "Active", "updated_at": ""},
        {"part_no": "338", "name": "95mm reinforced Tube 25 per meter", "whole_price": 31.0, "retail_price": 40.0, "status": "Active", "updated_at": ""},
        {"part_no": "339", "name": "Automatic lock arm Brass 150mm", "whole_price": 6.5, "retail_price": 7.48, "status": "Active", "updated_at": ""},
        {"part_no": "340", "name": "Automatic lock arm Brass 300mm", "whole_price": 7.5, "retail_price": 8.36, "status": "Active", "updated_at": ""},
        {"part_no": "341", "name": "Automatic lock arm S/S 150mm", "whole_price": 14.95, "retail_price": 16.5, "status": "Active", "updated_at": ""},
        {"part_no": "342", "name": "Automatic lock arm S/S 300mm", "whole_price": 20.95, "retail_price": 21.56, "status": "Active", "updated_at": ""},
        {"part_no": "343", "name": "Standout arms 609mm", "whole_price": 31.98, "retail_price": 54.12, "status": "Active", "updated_at": ""},
        {"part_no": "344", "name": "Standout arms 685mm", "whole_price": 33.8, "retail_price": 57.2, "status": "Active", "updated_at": ""},
        {"part_no": "345", "name": "Standout arms 762mm", "whole_price": 35.1, "retail_price": 59.4, "status": "Active", "updated_at": ""},
        {"part_no": "346", "name": "Becker Remote control 5ch with SW sensor control", "whole_price": 200.0, "retail_price": 250.0, "status": "Active", "updated_at": ""},
        {"part_no": "347", "name": "Alpha Sun and wind Sensor", "whole_price": 203.0, "retail_price": 66.0, "status": "Active", "updated_at": ""},
        {"part_no": "348", "name": "Alpha Motion Sensor", "whole_price": 136.0, "retail_price": 70.4, "status": "Active", "updated_at": ""},
        {"part_no": "349", "name": "Alpha remote 5ch", "whole_price": 90.0, "retail_price": 150.0, "status": "Active", "updated_at": ""},
        {"part_no": "350", "name": "Alpha Remote 1ch", "whole_price": 66.0, "retail_price": 100.0, "status": "Active", "updated_at": ""},
        {"part_no": "351", "name": "Storm poles Set 2.5m", "whole_price": 560.0, "retail_price": 600.0, "status": "Active", "updated_at": ""},
        {"part_no": "352", "name": "Idler holder for 12mm pin", "whole_price": 3.5, "retail_price": 5.0, "status": "Active", "updated_at": ""},
        {"part_no": "353", "name": "SHS100 Steel Base Plate", "whole_price": 74.0, "retail_price": 120.0, "status": "Active", "updated_at": ""},
        {"part_no": "354", "name": "SHS100 Steel Crossbeam Connector", "whole_price": 51.0, "retail_price": 100.0, "status": "Active", "updated_at": ""},
        {"part_no": "355", "name": "Aluminium Back beam 40 x 125 44 per meter", "whole_price": 44.0, "retail_price": 50.0, "status": "Active", "updated_at": ""},
        {"part_no": "356", "name": "Wire Guide Top Bush S/S", "whole_price": 11.95, "retail_price": 17.95, "status": "Active", "updated_at": ""},
        {"part_no": "357", "name": "Wire Guide Bottom Bush S/S", "whole_price": 23.95, "retail_price": 29.95, "status": "Active", "updated_at": ""},
        {"part_no": "358", "name": "Wire Guide L Bracket S/S", "whole_price": 8.95, "retail_price": 14.95, "status": "Active", "updated_at": ""},
        {"part_no": "359", "name": "3.2mm Wire roll", "whole_price": 350.0, "retail_price": 500.0, "status": "Active", "updated_at": ""},
        {"part_no": "360", "name": "Genius Ceiling Brackets", "whole_price": 15.0, "retail_price": 22.95, "status": "Active", "updated_at": ""},
        {"part_no": "361", "name": "Genius Weight Bar (meter)", "whole_price": 9.0, "retail_price": 5.0, "status": "Active", "updated_at": ""},
        {"part_no": "362", "name": "Crank, Handle 1000mm", "whole_price": 16.0, "retail_price": 32.0, "status": "Active", "updated_at": ""},
        {"part_no": "363", "name": "Crank, Handle 1200mm", "whole_price": 18.0, "retail_price": 36.0, "status": "Active", "updated_at": ""},
        {"part_no": "364", "name": "Crank, Handle 1500mm", "whole_price": 20.0, "retail_price": 40.0, "status": "Active", "updated_at": ""},
        {"part_no": "365", "name": "Crank, Handle 1800mm", "whole_price": 22.0, "retail_price": 44.0, "status": "Active", "updated_at": ""},
        {"part_no": "366", "name": "Crank, Handle 2000mm", "whole_price": 24.0, "retail_price": 48.0, "status": "Active", "updated_at": ""},
        {"part_no": "367", "name": "Crank, Handle 2500mm", "whole_price": 27.0, "retail_price": 54.0, "status": "Active", "updated_at": ""},
        {"part_no": "368", "name": "Complete Motor Coupler Box", "whole_price": 900.0, "retail_price": 1500.0, "status": "Active", "updated_at": ""},
        {"part_no": "369", "name": "Drive end 70mm", "whole_price": 8.5, "retail_price": 13.95, "status": "Active", "updated_at": ""},
        {"part_no": "370", "name": "Drive end 78mm", "whole_price": 9.95, "retail_price": 22.7, "status": "Active", "updated_at": ""},
        {"part_no": "371", "name": "Idler with pin 70mm", "whole_price": 9.95, "retail_price": 18.3, "status": "Active", "updated_at": ""},
        {"part_no": "372", "name": "Idler with pin 78mm", "whole_price": 11.95, "retail_price": 20.3, "status": "Active", "updated_at": ""},
        {"part_no": "373", "name": "Front profile, small for letas 4800mm", "whole_price": 80.2, "retail_price": 147.0, "status": "Active", "updated_at": ""},
        {"part_no": "374", "name": "Front profile, small for letas 5800mm", "whole_price": 88.0, "retail_price": 178.0, "status": "Active", "updated_at": ""},
        {"part_no": "375", "name": "End cap PVC for letas front profile left/right", "whole_price": 0.6, "retail_price": 1.0, "status": "Active", "updated_at": ""},
        {"part_no": "376", "name": "Becker CC41 Home automation kit", "whole_price": 360.0, "retail_price": 650.0, "status": "Active", "updated_at": ""},
        {"part_no": "377", "name": "Gearbox Local", "whole_price": 70.0, "retail_price": 100.0, "status": "Active", "updated_at": ""},
        {"part_no": "378", "name": "German Gearbox", "whole_price": 104.5, "retail_price": 150.0, "status": "Active", "updated_at": ""},
        {"part_no": "379", "name": "Becker Motor 30nt", "whole_price": 420.0, "retail_price": 660.0, "status": "Active", "updated_at": ""},
        {"part_no": "380", "name": "Becker Motor 50nt", "whole_price": 500.0, "retail_price": 780.0, "status": "Active", "updated_at": ""},
        {"part_no": "381", "name": "Becker Motor 80nt", "whole_price": 620.0, "retail_price": 950.0, "status": "Active", "updated_at": ""},
        {"part_no": "382", "name": "Becker Motor 100nt", "whole_price": 750.0, "retail_price": 1018.0, "status": "Active", "updated_at": ""},
        {"part_no": "383", "name": "Becker Motor 40nt", "whole_price": 460.0, "retail_price": 634.6, "status": "Active", "updated_at": ""},
        {"part_no": "384", "name": "Somfy Motor 50NT", "whole_price": 650.0, "retail_price": 1463.42, "status": "Active", "updated_at": ""},
        {"part_no": "385", "name": "Somfy Motor 85NT", "whole_price": 900.0, "retail_price": 1655.9, "status": "Active", "updated_at": ""},
        {"part_no": "386", "name": "Becker Remote control 1ch", "whole_price": 72.0, "retail_price": 98.0, "status": "Active", "updated_at": ""},
        {"part_no": "387", "name": "Becker Remote control 1ch wall mount", "whole_price": 72.0, "retail_price": 115.0, "status": "Active", "updated_at": ""},
        {"part_no": "388", "name": "Becker Remote control 1ch with Wind only sensor control", "whole_price": 120.0, "retail_price": 195.0, "status": "Active", "updated_at": ""},
        {"part_no": "389", "name": "Becker Remote control 5ch", "whole_price": 120.0, "retail_price": 180.0, "status": "Active", "updated_at": ""},
        {"part_no": "390", "name": "Becker Remote control 5ch with SWR sensor control", "whole_price": 260.0, "retail_price": 420.0, "status": "Active", "updated_at": ""},
        {"part_no": "391", "name": "Somfy RTS Remote control 1ch", "whole_price": 72.0, "retail_price": 125.0, "status": "Active", "updated_at": ""},
        {"part_no": "392", "name": "Somfy RTS Remote control 5ch", "whole_price": 133.0, "retail_price": 201.5, "status": "Active", "updated_at": ""},
        {"part_no": "393", "name": "Becker Remote control 1ch with W&S sensor control", "whole_price": 180.0, "retail_price": 280.0, "status": "Active", "updated_at": ""},
        {"part_no": "394", "name": "Somfy Remote control 1ch", "whole_price": 72.0, "retail_price": 98.0, "status": "Active", "updated_at": ""},
        {"part_no": "395", "name": "Somfy Remote control 1ch wall mount", "whole_price": 72.0, "retail_price": 104.0, "status": "Active", "updated_at": ""},
        {"part_no": "396", "name": "Somfy Remote control 5ch", "whole_price": 133.0, "retail_price": 210.0, "status": "Active", "updated_at": ""},
        {"part_no": "397", "name": "70mm Roller tube 8.0 per meter", "whole_price": 10.0, "retail_price": 12.8, "status": "Active", "updated_at": ""},
        {"part_no": "398", "name": "78mm Roller tube 8.2 per meter", "whole_price": 8.2, "retail_price": 13.12, "status": "Active", "updated_at": ""},
        {"part_no": "735", "name": "Becker CC41 Home Control hub", "whole_price": 360.0, "retail_price": 350.0, "status": "Active", "updated_at": ""},
        {"part_no": "736", "name": "Becker CC41 Centronic Plus Radio Stick", "whole_price": 150.0, "retail_price": 200.0, "status": "Active", "updated_at": ""},
        {"part_no": "738", "name": "Face Fix J bar 1500mm", "whole_price": 250.0, "retail_price": 499.0, "status": "Active", "updated_at": ""},
        {"part_no": "742", "name": "OCTAGONAL TUBER FOR JAPAN(760mm)", "whole_price": 12.92, "retail_price": 12.92, "status": "Active", "updated_at": ""},
        {"part_no": "743", "name": "OZTECH Motor Shaft for Japan(1040mm)", "whole_price": 30.0, "retail_price": 30.0, "status": "Active", "updated_at": ""},
        {"part_no": "744", "name": "LED driver for Japan(LPF-25D-24)", "whole_price": 64.6, "retail_price": 64.6, "status": "Active", "updated_at": ""},
        {"part_no": "745", "name": "LED driver for Japan(PWM-40-24)", "whole_price": 74.5, "retail_price": 74.5, "status": "Active", "updated_at": ""},
        {"part_no": "746", "name": "LED driver for Japan(NPF-60-24)", "whole_price": 82.5, "retail_price": 82.5, "status": "Active", "updated_at": ""},
        {"part_no": "747", "name": "78mm galvanized steel tube(6,000mm)", "whole_price": 46.8, "retail_price": 46.8, "status": "Active", "updated_at": ""},
        {"part_no": "749", "name": "Retractable arm with LED - 1.5M For Ko", "whole_price": 69.21, "retail_price": 86.51, "status": "Active", "updated_at": ""},
        {"part_no": "750", "name": "Retractable arm with LED - 2.0M For Ko", "whole_price": 73.93, "retail_price": 92.41, "status": "Active", "updated_at": ""},
        {"part_no": "751", "name": "Retractable arm with LED - 2.5M for Ko", "whole_price": 86.52, "retail_price": 108.15, "status": "Active", "updated_at": ""},
        {"part_no": "752", "name": "Retractable arm with LED - 3.0M for Ko", "whole_price": 92.81, "retail_price": 116.01, "status": "Active", "updated_at": ""},
        {"part_no": "753", "name": "Retractable arm with LED - 3.5M for Ko", "whole_price": 128.99, "retail_price": 161.24, "status": "Active", "updated_at": ""},
        {"part_no": "754", "name": "Retractable arm with LED - 4.0M for Ko", "whole_price": 157.3, "retail_price": 196.63, "status": "Active", "updated_at": ""},
        {"part_no": "755", "name": "Retractable arm - 1.5M for Ko", "whole_price": 66.07, "retail_price": 82.59, "status": "Active", "updated_at": ""},
        {"part_no": "756", "name": "Retractable arm - 2.0M for Ko", "whole_price": 70.79, "retail_price": 88.49, "status": "Active", "updated_at": ""},
        {"part_no": "757", "name": "Retractable arm - 2.5M for Ko", "whole_price": 86.37, "retail_price": 104.21, "status": "Active", "updated_at": ""},
        {"part_no": "758", "name": "Retractable arm - 3.0M for Ko", "whole_price": 89.66, "retail_price": 112.08, "status": "Active", "updated_at": ""},
        {"part_no": "759", "name": "Retractable arm - 3.5M for Ko", "whole_price": 125.84, "retail_price": 157.3, "status": "Active", "updated_at": ""},
        {"part_no": "760", "name": "Retractable arm - 4.0M for Ko", "whole_price": 152.58, "retail_price": 190.73, "status": "Active", "updated_at": ""}
    ];

    function formatTodayAu() {
        const d = new Date();
        const dd = String(d.getDate()).padStart(2, '0');
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        const yyyy = d.getFullYear();
        return `${dd}/${mm}/${yyyy}`;
    }

    function normalizePartItem(raw, fallbackIndex = 1) {
        const noRaw = String(raw?.part_no ?? raw?.no ?? fallbackIndex).trim();
        const name = String(raw?.name || raw?.part_name || '').trim();
        const wp = Number(raw?.whole_price ?? raw?.whole ?? 0);
        const rp = Number(raw?.retail_price ?? raw?.retail ?? 0);
        const stRaw = String(raw?.status || 'Active').trim().toLowerCase();
        const status = (stRaw === 'inactive' || stRaw === 'disabled' || stRaw === 'n' || stRaw === 'false') ? 'Inactive' : 'Active';
        const updated_at = String(raw?.updated_at || '').trim();
        return {
            part_no: noRaw,
            name,
            whole_price: Number.isFinite(wp) ? Math.round(wp * 10000) / 10000 : 0,
            retail_price: Number.isFinite(rp) ? Math.round(rp * 10000) / 10000 : 0,
            status,
            updated_at
        };
    }

    function getSupabaseClient() {
        if (window.ERPConfig && typeof window.ERPConfig.getClient === 'function') {
            return window.ERPConfig.getClient();
        }
        return null;
    }

    function getAll() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY_PARTS);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed) && parsed.length > 0) {
                    return parsed.map((it, i) => normalizePartItem(it, i + 1)).filter(it => it.part_no && it.name);
                }
            }
        } catch (_) {}
        const defaults = DEFAULT_PART_ITEMS.map((it, i) => normalizePartItem(it, i + 1));
        try { localStorage.setItem(STORAGE_KEY_PARTS, JSON.stringify(defaults)); } catch (_) {}
        return defaults;
    }

    function getActive() {
        return getAll().filter(it => it.status === 'Active');
    }

    function getByNo(partNo) {
        const key = String(partNo ?? '').trim().toUpperCase();
        return getAll().find(it => String(it.part_no).trim().toUpperCase() === key) || null;
    }

    function generateNextPartNo(list = null) {
        const arr = Array.isArray(list) ? list : getAll();
        let maxNum = 0;
        arr.forEach(it => {
            const m = String(it.part_no || '').match(/(\d+)/);
            if (m) {
                const n = parseInt(m[1], 10);
                if (!isNaN(n) && n > maxNum) maxNum = n;
            }
        });
        return String(maxNum + 1);
    }

    async function pushToSupabase(list) {
        const client = getSupabaseClient();
        if (!client) return false;
        try {
            const { error } = await client.from('erp_settings').upsert({
                setting_key: SUPABASE_SETTING_KEY,
                setting_value: {
                    items: list,
                    updated_at: new Date().toISOString()
                },
                updated_at: new Date().toISOString()
            }, { onConflict: 'setting_key' });
            if (error) throw error;
            return true;
        } catch (err) {
            console.warn('[ERPPartCatalog] Supabase sync warning:', err && err.message ? err.message : err);
            return false;
        }
    }

    async function saveAll(items, options = {}) {
        const normalized = (Array.isArray(items) ? items : [])
            .map((it, i) => normalizePartItem(it, i + 1))
            .filter(it => it.part_no && it.name);
        try {
            localStorage.setItem(STORAGE_KEY_PARTS, JSON.stringify(normalized));
        } catch (_) {}

        if (options.syncCloud !== false) {
            await pushToSupabase(normalized);
        }
        window.dispatchEvent(new CustomEvent('erp-part-catalog-changed', {
            detail: { count: normalized.length, source: options.source || 'part-catalog' }
        }));
        return normalized;
    }

    async function syncFromSupabase() {
        const client = getSupabaseClient();
        if (!client) return getAll();
        try {
            const { data, error } = await client
                .from('erp_settings')
                .select('setting_value, updated_at')
                .eq('setting_key', SUPABASE_SETTING_KEY)
                .maybeSingle();

            if (!error && data && data.setting_value && Array.isArray(data.setting_value.items) && data.setting_value.items.length > 0) {
                const cloudItems = data.setting_value.items.map((it, i) => normalizePartItem(it, i + 1)).filter(it => it.part_no && it.name);
                localStorage.setItem(STORAGE_KEY_PARTS, JSON.stringify(cloudItems));
                window.dispatchEvent(new CustomEvent('erp-part-catalog-changed', {
                    detail: { count: cloudItems.length, source: 'supabase-sync' }
                }));
                return cloudItems;
            }
            const localList = getAll();
            await pushToSupabase(localList);
            return localList;
        } catch (err) {
            console.warn('[ERPPartCatalog] Cloud load fallback:', err && err.message ? err.message : err);
            return getAll();
        }
    }

    async function resetToDefault() {
        const defaults = DEFAULT_PART_ITEMS.map((it, i) => normalizePartItem({ ...it, updated_at: formatTodayAu() }, i + 1));
        return saveAll(defaults, { source: 'reset-default', syncCloud: true });
    }

    window.ERPPartCatalog = {
        STORAGE_KEY: STORAGE_KEY_PARTS,
        DEFAULT_ITEMS: DEFAULT_PART_ITEMS,
        getAll,
        getActive,
        getByNo,
        generateNextPartNo,
        normalizePartItem,
        saveAll,
        syncFromSupabase,
        resetToDefault
    };

    if (typeof window.addEventListener === 'function') {
        window.addEventListener('storage', (e) => {
            if (e && e.key === STORAGE_KEY_PARTS) {
                window.dispatchEvent(new CustomEvent('erp-part-catalog-changed', {
                    detail: { count: getAll().length, source: 'storage-sync' }
                }));
            }
        });
    }

    if (typeof document !== 'undefined') {
        document.addEventListener('DOMContentLoaded', () => {
            setTimeout(() => { syncFromSupabase(); }, 400);
        });
    }
})(window);
