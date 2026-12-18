// ============================================================
// GSWORLD TOTAL ERP SYSTEM - Upgrade / Others Master Catalog
// File: js/upgrade-data.js
// Manages UG001 ~ UG133 Upgrade items (used in Settings > Upgrade Management
// and Orders > New Order > Others). Persists to localStorage + Supabase erp_settings.
// ============================================================

(function (window) {
    'use strict';

    const STORAGE_KEY_UPGRADES = 'gsworld_erp_upgrades_v1';
    const SUPABASE_SETTING_KEY = 'upgrade_catalog_v1';

    const DEFAULT_UPGRADE_ITEMS = [
        { upgrade_no: 'UG001', name: 'Others', whole_price: 0.0000, retail_price: 0.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG002', name: 'Upgrade to Becker 5 Channel Remote Controller', whole_price: 61.0000, retail_price: 80.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG003', name: 'Upgrade to Somfy 5 Channel Remote Controller', whole_price: 61.0000, retail_price: 80.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG004', name: 'Printing in valance Single colour upto 6m', whole_price: 275.0000, retail_price: 240.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG005', name: 'Printing in valance (UV Stablized) 2 Colour', whole_price: 365.0000, retail_price: 267.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG006', name: 'Printing in valance (UV Stablized) 3 Colour', whole_price: 455.0000, retail_price: 350.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG007', name: 'Printing in valance (UV Stablized) 4 Colour', whole_price: 530.0000, retail_price: 433.3000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG008', name: 'Somfy Tahoma', whole_price: 280.0000, retail_price: 360.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG009', name: 'Promotional Discount', whole_price: 0.0000, retail_price: 0.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG010', name: 'Valance 400mm', whole_price: 100.0000, retail_price: 80.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG011', name: 'Add Valance to None Valance Product', whole_price: 100.0000, retail_price: 166.7000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG012', name: 'Using Somfy Motor', whole_price: 110.0000, retail_price: 334.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG013', name: 'Manual Overide', whole_price: 200.0000, retail_price: 300.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG014', name: 'Cardboard Packing up to 5m', whole_price: 30.0000, retail_price: 46.5000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG015', name: 'Somfy Wireless Wind Sensor', whole_price: 280.0000, retail_price: 459.2500, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG016', name: 'Becker Wireless Wind Sensor', whole_price: 280.0000, retail_price: 330.6700, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG017', name: 'Becker Wireless W AND S Sensor Solar Powered', whole_price: 400.0000, retail_price: 587.8400, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG018', name: 'Becker Wireless W AND S Sensor', whole_price: 400.0000, retail_price: 404.1400, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG019', name: 'Rain AND Wind Sensor', whole_price: 370.0000, retail_price: 1432.8600, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG020', name: 'Becker Motion Sensor', whole_price: 243.0000, retail_price: 367.4000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG021', name: 'Line Memo', whole_price: 0.0000, retail_price: 0.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG022', name: 'Upgraded to Becker Motor', whole_price: 390.0000, retail_price: 400.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG023', name: 'Somfy Motion Sensor', whole_price: 280.0000, retail_price: 422.5100, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG024', name: 'Cardboard Packing up to 7.5m', whole_price: 40.0000, retail_price: 56.5000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG025', name: 'Cardboard Packing up to 10.5m', whole_price: 50.0000, retail_price: 66.5000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG026', name: 'Timberbase Packing up to 6m', whole_price: 95.0000, retail_price: 111.5000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG027', name: 'Timberbase Packing up to 10m', whole_price: 135.0000, retail_price: 151.5000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG028', name: 'Oztech Side Rafter (per meter)', whole_price: 78.0000, retail_price: 105.2100, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG029', name: 'Oztech Side Rafter Wall & Post Kit (Set)', whole_price: 60.0000, retail_price: 125.2500, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG030', name: 'Oztech Side rafter support bar', whole_price: 78.0000, retail_price: 96.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG031', name: 'Oztech Gutter Profile (per meter)', whole_price: 128.0000, retail_price: 187.0400, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG032', name: 'Oztech Gutter Endplates (pair)', whole_price: 60.0000, retail_price: 91.8500, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG033', name: 'Oztech Hangkit (set)', whole_price: 70.0000, retail_price: 116.9000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG034', name: 'Oztech Extra Posts (per meter)', whole_price: 78.0000, retail_price: 102.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG035', name: 'Oztech Coupling Wall Bracket Kit (set)', whole_price: 140.0000, retail_price: 394.1200, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG036', name: 'Oztech Single Wall Bracket Kit (set)', whole_price: 70.0000, retail_price: 242.1500, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG037', name: 'Oztech Coupling Storm Channel (per meter)', whole_price: 48.0000, retail_price: 70.1400, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG038', name: 'Somfy Wireless Sun & Wind Sensor', whole_price: 344.0000, retail_price: 551.1000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG039', name: 'Extra Becker Single Channel Remote', whole_price: 72.0000, retail_price: 108.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG040', name: 'Extra Somfy Single Channel Remote', whole_price: 72.0000, retail_price: 115.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG041', name: 'Somfy Wired Switch with Wired Sun & Wind Sensor', whole_price: 404.0000, retail_price: 642.9500, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG042', name: 'do not use', whole_price: 1000.0000, retail_price: 1666.6000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG043', name: 'Fabric Support Roller (per meter)', whole_price: 24.0000, retail_price: 40.8000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG044', name: 'Fabric Support Roller (per meter)', whole_price: 24.0000, retail_price: 40.8000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG045', name: 'Fabric Support Roller (per meter)', whole_price: 24.0000, retail_price: 40.8000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG046', name: 'Upgrade to German Gearbox', whole_price: 70.0000, retail_price: 140.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG047', name: 'Cross-Arm Operation (for Lewens)', whole_price: 1000.0000, retail_price: 1635.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG048', name: 'Wall Profile for Millennium (per meter)', whole_price: 28.0000, retail_price: 46.6000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG049', name: 'Light Dimming System (Becker)', whole_price: 350.0000, retail_price: 200.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG050', name: 'No Remote', whole_price: -50.0000, retail_price: -50.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG051', name: 'Somfy Motion Sensor', whole_price: 280.0000, retail_price: 422.5100, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG052', name: 'LightBox - Complete', whole_price: 450.0000, retail_price: 750.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG053', name: 'Delivery', whole_price: 0.0000, retail_price: 0.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG054', name: 'Oztech Side Rafter (per meter)', whole_price: 78.0000, retail_price: 105.2100, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG055', name: 'Oztech Overhanging Rafter (per meter per rafter)', whole_price: 140.0000, retail_price: 293.9200, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG056', name: 'Oztech Gutter Profile (per meter)', whole_price: 128.0000, retail_price: 187.0400, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG057', name: 'Oztech Coupling Storm Channel (per meter)', whole_price: 48.0000, retail_price: 70.1400, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG058', name: 'Oztech Front Flush bracket Set', whole_price: 70.0000, retail_price: 83.5000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG059', name: 'Front flush System cover per meter', whole_price: 45.0000, retail_price: 38.4100, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG060', name: 'Becker Dimming Kit', whole_price: 350.0000, retail_price: 450.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG061', name: 'Storm Pole AND Saddle (2.5m Pair)', whole_price: 560.0000, retail_price: 722.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG062', name: 'Pick UP', whole_price: 0.0000, retail_price: 0.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG063', name: 'Genius Top Fixed', whole_price: 20.0000, retail_price: 38.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG064', name: 'Wall Fixed (Price included)', whole_price: 0.0000, retail_price: 0.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG065', name: 'Becker Remote control 1ch wall mount', whole_price: 72.0000, retail_price: 100.9500, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG066', name: 'Somfy Remote control 1ch wall mount', whole_price: 72.0000, retail_price: 108.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG067', name: 'Rain Hood', whole_price: 0.0000, retail_price: 0.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG068', name: 'Flush Mount Gutter brackets', whole_price: 115.0000, retail_price: 167.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG069', name: 'Upgraded to Somfy Motor', whole_price: 500.0000, retail_price: 40.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG070', name: 'Becker Motorbox', whole_price: 1250.0000, retail_price: 1419.5000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG071', name: 'Somfy Motorbox', whole_price: 1450.0000, retail_price: 1753.5000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG072', name: 'Muse Post Kit', whole_price: 70.0000, retail_price: 202.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG073', name: 'Flush Mount Gutter Kit', whole_price: 115.0000, retail_price: 165.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG074', name: 'Post Top Cap', whole_price: 48.0000, retail_price: 70.1500, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG075', name: 'Post Base', whole_price: 35.0000, retail_price: 91.8500, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG076', name: 'Promotional Discount', whole_price: 0.0000, retail_price: 0.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG077', name: 'Becker Dimming Kit', whole_price: 350.0000, retail_price: 200.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG078', name: 'Dimming Kit (Becker)', whole_price: 350.0000, retail_price: 450.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG079', name: 'Gutter - Rafter U bracket Kit', whole_price: 50.0000, retail_price: 50.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG080', name: 'Somfy Switch', whole_price: 231.0000, retail_price: 440.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG081', name: 'EXTRA SPRING TENSION ARM(MAX.1.2m)', whole_price: 80.0000, retail_price: 160.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG082', name: 'GENIUS EASY FACE FIXED', whole_price: 10.0000, retail_price: 20.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG083', name: 'GENIUS SIDE FIXED', whole_price: 38.0000, retail_price: 72.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG084', name: 'Using ACE Motor', whole_price: 226.0000, retail_price: 334.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG085', name: 'Using Becker Motor', whole_price: 390.0000, retail_price: 334.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG086', name: 'CUSTOMIZED COLOUR SPRING TENSION ARM(PAIR)', whole_price: 80.0000, retail_price: 160.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG087', name: 'Uni Lighting', whole_price: 0.0000, retail_price: 0.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG088', name: 'Maxi Lighting', whole_price: 0.0000, retail_price: 0.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG089', name: 'Gutter Lighting', whole_price: 0.0000, retail_price: 0.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG090', name: 'Uni + Gutter Lighting', whole_price: 0.0000, retail_price: 0.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG091', name: 'Maxi + Gutter Lighting', whole_price: 0.0000, retail_price: 0.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG092', name: 'Internal Tape or Cord Winch box(inc. Handle)', whole_price: 100.0000, retail_price: 200.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG093', name: 'External Cord Winch Operation', whole_price: 132.0000, retail_price: 264.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG094', name: 'S2000 MANUAL GEAR AND HANDLE(2.0M) KIT', whole_price: 126.0000, retail_price: 186.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG095', name: 'Pull Down Stick over 1.5M', whole_price: 30.0000, retail_price: 60.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG096', name: 'Automatic lockarm hood bracket', whole_price: 44.0000, retail_price: 109.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG097', name: 'Automatic lockarm guide rod bracket', whole_price: 39.0000, retail_price: 90.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG098', name: 'automatic lockarm S/S arms and guides Up to 2.1m', whole_price: 126.0000, retail_price: 206.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG099', name: 'automatic lockarm S/S arms and guides Up to 3.0m', whole_price: 139.0000, retail_price: 230.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG100', name: 'Adjustable arm slides up to 1.4m(pair)', whole_price: 100.0000, retail_price: 200.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG101', name: 'Frame Colour - Full System', whole_price: 0.0000, retail_price: 0.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG102', name: 'System2000 Tape lock', whole_price: 50.0000, retail_price: 20.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG103', name: 'No Rain Hood', whole_price: 0.0000, retail_price: 0.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG104', name: 'IOT Receiver (Sompy) - KOR', whole_price: 200.0000, retail_price: 200.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG105', name: 'IOT Receiver (Ace) - KOR', whole_price: 200.0000, retail_price: 200.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG106', name: 'Lighting Receiver (Light Dimming System)', whole_price: 0.0000, retail_price: 0.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG107', name: 'Discount', whole_price: 0.0000, retail_price: 0.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG108', name: 'OZTECH SKIN LIGHT', whole_price: 0.0000, retail_price: 0.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG109', name: 'Oztech Back Flap', whole_price: 0.0000, retail_price: 0.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG110', name: 'Change to Rafter L-Bracket (Single)', whole_price: 40.0000, retail_price: 40.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG111', name: 'Change to Rafter L-Bracket (Double)', whole_price: 60.0000, retail_price: 60.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG112', name: 'Change to Rafter L-Bracket (Triple)', whole_price: 80.0000, retail_price: 80.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG113', name: 'Harbour Change to Rafter L-Bracket (Single)', whole_price: 90.0000, retail_price: 90.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG114', name: 'Harbour Change to Rafter L-Bracket (Double)', whole_price: 135.0000, retail_price: 135.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG115', name: 'Harbour Change to Rafter L-Bracket (Triple)', whole_price: 180.0000, retail_price: 180.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG116', name: 'Using Alpha Motor', whole_price: 110.0000, retail_price: 0.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG117', name: 'Maxi LED', whole_price: 0.0000, retail_price: 0.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG118', name: 'Arm LED', whole_price: 0.0000, retail_price: 0.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG119', name: 'Alpha Additional Single Channel Remote', whole_price: 66.0000, retail_price: 56.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG120', name: 'Alpha Change Single Channel to 5 Channel Remote', whole_price: 25.0000, retail_price: 20.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG121', name: 'Alpha Motion Sensor', whole_price: 136.0000, retail_price: 130.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG122', name: 'Alpha Sun and Wind Sensor', whole_price: 203.0000, retail_price: 193.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG123', name: 'Using Somfy Motor (WA)', whole_price: 650.0000, retail_price: 530.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG124', name: 'Delivery(Tas)', whole_price: 0.0000, retail_price: 0.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG125', name: '78MM TUBE:6M', whole_price: 49.2000, retail_price: 0.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG126', name: 'Neo Link', whole_price: 340.0000, retail_price: 500.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG127', name: 'ACE MULTI REMOTE', whole_price: 87.0000, retail_price: 65.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG128', name: 'Top', whole_price: 0.0000, retail_price: 0.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG129', name: 'Back', whole_price: 0.0000, retail_price: 0.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG130', name: 'None', whole_price: 0.0000, retail_price: 0.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG131', name: 'Using Somfy Motor(GE)', whole_price: 500.0000, retail_price: 530.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG132', name: 'Using Becker Motor(GE)', whole_price: 390.0000, retail_price: 330.0000, status: 'Active', updated_at: '' },
        { upgrade_no: 'UG133', name: 'Standard Frame Colour (FAA)', whole_price: 0.0000, retail_price: 0.0000, status: 'Active', updated_at: '' }
    ];

    function normalizeUpgradeItem(raw, fallbackIdx = 1) {
        const upgNo = String(raw?.upgrade_no || raw?.code || `UG${String(fallbackIdx).padStart(3, '0')}`).trim().toUpperCase();
        const name = String(raw?.name || raw?.upgrade_name || '').trim();
        const wp = Number(String(raw?.whole_price ?? raw?.wholesale_price ?? 0).replace(/[$,\s]/g, ''));
        const rp = Number(String(raw?.retail_price ?? 0).replace(/[$,\s]/g, ''));
        const statusRaw = String(raw?.status || 'Active').trim().toLowerCase();
        const status = (statusRaw === 'inactive' || statusRaw === 'disabled' || statusRaw === 'no') ? 'Inactive' : 'Active';
        const updated_at = String(raw?.updated_at || raw?.update_date || '').trim();
        return {
            upgrade_no: upgNo,
            name,
            whole_price: Number.isFinite(wp) ? Number(wp.toFixed(4)) : 0,
            retail_price: Number.isFinite(rp) ? Number(rp.toFixed(4)) : 0,
            status,
            updated_at
        };
    }

    function getSupabaseClient() {
        if (window.erpSupabaseClient) return window.erpSupabaseClient;
        try {
            let cfg = null;
            const raw = localStorage.getItem('gsworld_erp_supabase_config');
            if (raw) cfg = JSON.parse(raw);
            if ((!cfg || !cfg.url || !cfg.key) && typeof DEFAULT_SUPABASE_CONFIG !== 'undefined') {
                cfg = DEFAULT_SUPABASE_CONFIG;
            }
            if (cfg && cfg.url && cfg.key && window.supabase && typeof window.supabase.createClient === 'function') {
                const cleanUrl = String(cfg.url).trim().replace(/\/rest\/v1\/?$/i, '').replace(/\/+$/, '');
                window.erpSupabaseClient = window.supabase.createClient(cleanUrl, String(cfg.key).trim());
                return window.erpSupabaseClient;
            }
        } catch (_) {}
        return null;
    }

    function getAll() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY_UPGRADES);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed) && parsed.length > 0) {
                    return parsed.map((it, i) => normalizeUpgradeItem(it, i + 1));
                }
            }
        } catch (_) {}
        const defaults = DEFAULT_UPGRADE_ITEMS.map((it, i) => normalizeUpgradeItem(it, i + 1));
        try {
            localStorage.setItem(STORAGE_KEY_UPGRADES, JSON.stringify(defaults));
        } catch (_) {}
        return defaults;
    }

    function getActive() {
        return getAll().filter(it => it.status === 'Active');
    }

    function getByNo(upgradeNo) {
        const key = String(upgradeNo || '').trim().toUpperCase();
        if (!key) return null;
        return getAll().find(it => it.upgrade_no.toUpperCase() === key) || null;
    }

    function generateNextUpgradeNo(list = null) {
        const arr = Array.isArray(list) ? list : getAll();
        let maxNum = 0;
        arr.forEach(it => {
            const m = String(it.upgrade_no || '').match(/(\d+)/);
            if (m) {
                const n = parseInt(m[1], 10);
                if (!isNaN(n) && n > maxNum) maxNum = n;
            }
        });
        return `UG${String(maxNum + 1).padStart(3, '0')}`;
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
            console.warn('[ERPUpgradeCatalog] Supabase sync warning:', err && err.message ? err.message : err);
            return false;
        }
    }

    async function saveAll(items, options = {}) {
        const normalized = (Array.isArray(items) ? items : [])
            .map((it, i) => normalizeUpgradeItem(it, i + 1))
            .filter(it => it.upgrade_no && it.name);
        try {
            localStorage.setItem(STORAGE_KEY_UPGRADES, JSON.stringify(normalized));
        } catch (_) {}

        if (options.syncCloud !== false) {
            await pushToSupabase(normalized);
        }
        window.dispatchEvent(new CustomEvent('erp-upgrades-changed', {
            detail: { count: normalized.length, source: options.source || 'upgrade-catalog' }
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
                const cloudItems = data.setting_value.items.map((it, i) => normalizeUpgradeItem(it, i + 1));
                localStorage.setItem(STORAGE_KEY_UPGRADES, JSON.stringify(cloudItems));
                window.dispatchEvent(new CustomEvent('erp-upgrades-changed', {
                    detail: { count: cloudItems.length, source: 'supabase-sync' }
                }));
                return cloudItems;
            }
            // Cloud has no upgrade catalog yet -> seed current local/default 133 items up to Supabase
            const localList = getAll();
            await pushToSupabase(localList);
            return localList;
        } catch (err) {
            console.warn('[ERPUpgradeCatalog] Cloud load fallback:', err && err.message ? err.message : err);
            return getAll();
        }
    }

    async function resetToDefault() {
        const defaults = DEFAULT_UPGRADE_ITEMS.map((it, i) => normalizeUpgradeItem(it, i + 1));
        return saveAll(defaults, { source: 'reset-default', syncCloud: true });
    }

    window.ERPUpgradeCatalog = {
        STORAGE_KEY: STORAGE_KEY_UPGRADES,
        DEFAULT_ITEMS: DEFAULT_UPGRADE_ITEMS,
        getAll,
        getActive,
        getByNo,
        generateNextUpgradeNo,
        normalizeUpgradeItem,
        saveAll,
        syncFromSupabase,
        resetToDefault
    };

    // Hydrate / seed from Supabase once DOM is ready
    if (typeof document !== 'undefined') {
        document.addEventListener('DOMContentLoaded', () => {
            setTimeout(() => { syncFromSupabase(); }, 350);
        });
    }
})(window);
