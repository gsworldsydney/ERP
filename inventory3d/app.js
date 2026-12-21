/**
 * 0. Supabase 실시간 공유 DB 설정
 * 모든 컴퓨터에서 별도 설정 없이 바로 동기화하려면 아래 url, anonKey를 입력한 뒤 GitHub에 배포하세요.
 * 또는 웹 화면 상단 [DB 설정] 버튼에서 직접 입력해 연결/테스트할 수 있습니다.
 */
const SUPABASE_CONFIG_STORAGE_KEY = 'smart_factory_supabase_config_v1';
const DEFAULT_SUPABASE_CONFIG = {
    url: 'https://lrpmdelrvebjzuqaskni.supabase.co',
    anonKey: 'sb_publishable_CsNJc1ZebGGAABq7YUL_jA_T3rm6_8K',
    autoSync: true,
    legacyTable: 'factory_inventory_state',
    legacyRowId: 'main'
};

/**
 * 관리자 전용 모드 설정 (Layout Edit / Live Sync / Save data.json / Save for Share 잠금)
 * 필요 시 ADMIN_PASSCODE 값을 원하는 관리자 비밀번호로 변경해 배포하세요.
 */
const ADMIN_SESSION_KEY = 'smart_factory_admin_v1';
const ADMIN_PASSCODE = 'admin1234';
const _urlParams3D = new URLSearchParams(window.location.search);
try { sessionStorage.removeItem(ADMIN_SESSION_KEY); } catch (_) {}
let isAdminMode = false;

/**
 * 1. 실제 공장 도면(Fac C, Fac A, Fac B / Ground(1F) & Mezzanine(2F)) 기반 데이터 모델
 * 명명 규칙: [팩토리구역]-[층수(1F/2F)]-[랙번호] (예: C-1F-A1)
 * tiers 속성이 있는 랙은 3D 상에서 실제 층수(예: 5단)대로 입체 분리되어 렌더링됩니다.
 * localStorage + Supabase 연동을 통해 새로고침 및 다른 컴퓨터에서도 배치/재고 변경사항이 동기화됩니다.
 */
const STORAGE_KEY = 'smart_factory_3d_inventory_v1';
/* __BAKED_DATA_START__ */
const DEFAULT_DATA_REVISION = 1;
const DEFAULT_FACTORY_BLOCKS_DATA = [
    // ================= [FAC C - 1F (좌측 동 1층)] =================
    {
        id: "C-1F-A1",
        fac: "Fac C",
        floor: "GROUND",
        codeLabel: "C-1F-A1",
        name: "C-1F-A1 (메인 5단 프로파일 랙)",
        desc: "Fac C 구역 • 1F 층 • A1 랙 (총 5단 분리 적재 구조)",
        pos: { x: -24.5, y: 0, z: 4 },
        size: { w: 1.8, h: 3.5, d: 12 },
        status: "normal",
        defaultHighlight: true,
        tiers: 5, // 5단 분리 랙
        profiles: [
            // 1단 (하단 중량 프로파일)
            { tier: 1, code: "A-EXT-WA-00-01", name: "고강도 메인 프레임 프로파일 (특수)", spec: "50x100mm / L=6000mm / 슬롯 10mm", qty: 180, minQty: 50, layer: "1단 (하단)", material: "A6063-T6" },
            { tier: 1, code: "AL-8080-BASE", name: "베이스 전용 중량 프로파일 80x80", spec: "80x80mm / L=6000mm / 두께 3.2T", qty: 95, minQty: 30, layer: "1단 (하단)", material: "A6063-T6" },
            // 2단
            { tier: 2, code: "AL-4080-H", name: "고강도 직사각 프로파일 40x80", spec: "40x80mm / L=6000mm / 슬롯 8mm", qty: 210, minQty: 60, layer: "2단", material: "A6063-T6" },
            { tier: 2, code: "AL-4040-H", name: "고강도 표준 프로파일 40x40", spec: "40x40mm / L=6000mm / 두께 2.5T", qty: 320, minQty: 100, layer: "2단", material: "A6063-T6" },
            // 3단
            { tier: 3, code: "AL-4040-EXT", name: "외장 마감용 알루미늄 프로파일 40x40", spec: "40x40mm / L=6000mm / 아노다이징", qty: 240, minQty: 80, layer: "3단 (중단)", material: "A6063-T5" },
            { tier: 3, code: "AL-4545-S", name: "표준 프로파일 45x45 (슬롯 10mm)", spec: "45x45mm / L=6000mm", qty: 150, minQty: 50, layer: "3단 (중단)", material: "A6063-T5" },
            // 4단
            { tier: 4, code: "AL-3060-S", name: "중형 직사각 프로파일 30x60", spec: "30x60mm / L=4000mm / 슬롯 8mm", qty: 190, minQty: 60, layer: "4단", material: "A6063-T5" },
            // 5단 (상단 경량 프로파일)
            { tier: 5, code: "AL-3030-L", name: "경량 슬림 프로파일 30x30", spec: "30x30mm / L=4000mm / 두께 1.8T", qty: 410, minQty: 120, layer: "5단 (상단)", material: "A6063-T5" },
            { tier: 5, code: "AL-2040-L", name: "경량 커버용 프로파일 20x40", spec: "20x40mm / L=3000mm / 슬롯 6mm", qty: 280, minQty: 80, layer: "5단 (상단)", material: "A6063-T5" }
        ]
    },
    {
        id: "C-1F-B1",
        fac: "Fac C",
        floor: "GROUND",
        codeLabel: "C-1F-B1",
        name: "C-1F-B1 (표준 4단 프로파일 랙)",
        desc: "Fac C 구역 • 1F 층 • B1 랙 (총 4단 분리 적재)",
        pos: { x: -21.5, y: 0, z: 2.5 },
        size: { w: 1.6, h: 2.8, d: 9 },
        status: "normal",
        tiers: 4,
        profiles: [
            { tier: 1, code: "AL-3030-S", name: "표준 알루미늄 프로파일 30x30", spec: "30x30mm / L=4000mm / 슬롯 8mm", qty: 310, minQty: 100, layer: "1단", material: "A6063-T5" },
            { tier: 2, code: "AL-3030-B", name: "블랙 아노다이징 30x30", spec: "30x30mm / L=4000mm", qty: 185, minQty: 50, layer: "2단", material: "A6063-T5" },
            { tier: 3, code: "AL-3060-L", name: "경량 프로파일 30x60", spec: "30x60mm / L=4000mm", qty: 140, minQty: 40, layer: "3단", material: "A6063-T5" },
            { tier: 4, code: "AL-2020-H", name: "소형 보강 프로파일 20x20", spec: "20x20mm / L=3000mm", qty: 390, minQty: 100, layer: "4단", material: "A6063-T5" }
        ]
    },
    {
        id: "C-1F-C1",
        fac: "Fac C",
        floor: "GROUND",
        codeLabel: "C-1F-C1",
        name: "C-1F-C1 (중형 4단 프로파일 랙)",
        desc: "Fac C 구역 • 1F 층 • C1 랙 (총 4단 분리 적재)",
        pos: { x: -18.8, y: 0, z: 2.5 },
        size: { w: 1.6, h: 2.8, d: 9 },
        status: "warning",
        tiers: 4,
        profiles: [
            { tier: 1, code: "AL-3060-S", name: "직사각 프로파일 30x60", spec: "30x60mm / L=4000mm / 슬롯 8mm", qty: 24, minQty: 50, layer: "1단", material: "A6063-T5" },
            { tier: 2, code: "AL-4040-S", name: "표준 프로파일 40x40", spec: "40x40mm / L=4000mm", qty: 120, minQty: 40, layer: "2단", material: "A6063-T5" },
            { tier: 3, code: "AL-4040-R", name: "라운드 엣지 프로파일 40x40R", spec: "40x40mm / R40 곡면", qty: 65, minQty: 20, layer: "3단", material: "A6063-T5" },
            { tier: 4, code: "AL-2040-S", name: "소형 직사각 프로파일 20x40", spec: "20x40mm / L=3000mm", qty: 210, minQty: 60, layer: "4단", material: "A6063-T5" }
        ]
    },
    {
        id: "C-1F-D1",
        fac: "Fac C",
        floor: "GROUND",
        codeLabel: "C-1F-D1",
        name: "C-1F-D1 (경량 3단 프로파일 랙)",
        desc: "Fac C 구역 • 1F 층 • D1 랙 (총 3단 분리 적재)",
        pos: { x: -16.3, y: 0, z: 3.5 },
        size: { w: 1.4, h: 2.1, d: 7 },
        status: "normal",
        tiers: 3,
        profiles: [
            { tier: 1, code: "AL-2020-S", name: "경량 프로파일 20x20", spec: "20x20mm / L=3000mm / 슬롯 6mm", qty: 420, minQty: 120, layer: "1단", material: "A6063-T5" },
            { tier: 2, code: "AL-1515-S", name: "초경량 프로파일 15x15", spec: "15x15mm / L=2000mm", qty: 350, minQty: 100, layer: "2단", material: "A6063-T5" },
            { tier: 3, code: "AL-COVER-20", name: "20시리즈 마감 바", spec: "20mm 전용 / L=3000mm", qty: 500, minQty: 150, layer: "3단", material: "A6063-T5" }
        ]
    },
    // Fac C 전면 야드(Yard) 구역 W, X, Y
    {
        id: "C-1F-W1",
        fac: "Fac C",
        floor: "GROUND",
        codeLabel: "C-1F-W1",
        name: "C-1F-W1 (전면 야드 W 구역)",
        desc: "Fac C 구역 • 1F 층 • W1 야드 적재대",
        pos: { x: -25.8, y: 0, z: 14.5 },
        size: { w: 1.8, h: 1.5, d: 7.5 },
        status: "normal",
        profiles: [
            { code: "AL-6060-RAW", name: "압출 원소재 프로파일 60x60 (미가공)", spec: "60x60mm / L=6500mm", qty: 95, minQty: 30, layer: "야드 팔레트", material: "A6063-T5" }
        ]
    },
    {
        id: "C-1F-X1",
        fac: "Fac C",
        floor: "GROUND",
        codeLabel: "C-1F-X1",
        name: "C-1F-X1 (전면 야드 X 구역)",
        desc: "Fac C 구역 • 1F 층 • X1 대형 출하 대기 블록",
        pos: { x: -18.5, y: 0, z: 13.5 },
        size: { w: 9.5, h: 1.6, d: 3.2 },
        status: "normal",
        profiles: [
            { code: "PKG-4040-SET", name: "출하 포장 번들 (40x40 20본입)", spec: "40x40mm / L=6000mm / 번들단위", qty: 48, minQty: 15, layer: "지상 적재", material: "A6063-T5" }
        ]
    },
    {
        id: "C-1F-Y1",
        fac: "Fac C",
        floor: "GROUND",
        codeLabel: "C-1F-Y1",
        name: "C-1F-Y1 (전면 야드 Y 구역)",
        desc: "Fac C 구역 • 1F 층 • Y1 통로 인접 적재 블록",
        pos: { x: -11.5, y: 0, z: 14.5 },
        size: { w: 1.8, h: 1.5, d: 7.5 },
        status: "normal",
        profiles: [
            { code: "AL-4080-S", name: "중량 프레임 프로파일 40x80", spec: "40x80mm / L=6000mm", qty: 76, minQty: 25, layer: "야드 랙", material: "A6063-T6" }
        ]
    },

    // ================= [FAC A - 1F (중앙 동 1층)] =================
    {
        id: "A-1F-A1",
        fac: "Fac A",
        floor: "GROUND",
        codeLabel: "A-1F-A1",
        name: "A-1F-A1 (좌측실 4단 복합 랙)",
        desc: "Fac A 구역 • 1F 층 • A1 랙 (총 4단 분리 적재)",
        pos: { x: -4.5, y: 0, z: 4 },
        size: { w: 5.5, h: 2.8, d: 10 },
        status: "normal",
        tiers: 4,
        profiles: [
            { tier: 1, code: "AL-4040-H", name: "고강도 프로파일 40x40 (중량형)", spec: "40x40mm / L=6000mm / 두께 2.5T", qty: 510, minQty: 150, layer: "1단", material: "A6063-T6" },
            { tier: 2, code: "AL-4545-S", name: "표준 프로파일 45x45", spec: "45x45mm / L=6000mm / 슬롯 10mm", qty: 290, minQty: 100, layer: "2단", material: "A6063-T5" },
            { tier: 3, code: "AL-4590-H", name: "직사각 고강도 프로파일 45x90", spec: "45x90mm / L=6000mm", qty: 130, minQty: 40, layer: "3단", material: "A6063-T6" },
            { tier: 4, code: "AL-4040-L", name: "경량 프로파일 40x40", spec: "40x40mm / L=6000mm / 두께 1.8T", qty: 440, minQty: 120, layer: "4단", material: "A6063-T5" }
        ]
    },
    {
        id: "A-1F-A2",
        fac: "Fac A",
        floor: "GROUND",
        codeLabel: "A-1F-A2",
        name: "A-1F-A2 (우측실 4단 장척 랙)",
        desc: "Fac A 구역 • 1F 층 • A2 랙 (6m 장척 전용 4단 랙)",
        pos: { x: 3.5, y: 0, z: 3.5 },
        size: { w: 4.5, h: 2.8, d: 10 },
        status: "warning",
        tiers: 4,
        profiles: [
            { tier: 1, code: "AL-8080-H", name: "초고강도 메인 프로파일 80x80", spec: "80x80mm / L=6000mm / 두께 3.5T", qty: 19, minQty: 35, layer: "1단", material: "A6061-T6" },
            { tier: 2, code: "AL-40120-H", name: "고하중 빔 프로파일 40x120", spec: "40x120mm / L=6000mm", qty: 42, minQty: 20, layer: "2단", material: "A6061-T6" },
            { tier: 3, code: "AL-6060-H", name: "중량 컬럼 프로파일 60x60", spec: "60x60mm / L=6000mm", qty: 85, minQty: 30, layer: "3단", material: "A6063-T6" },
            { tier: 4, code: "AL-4080-L", name: "경량 빔 프로파일 40x80", spec: "40x80mm / L=6000mm", qty: 110, minQty: 30, layer: "4단", material: "A6063-T5" }
        ]
    },
    // Fac A 전면 야드 W, X, Y
    {
        id: "A-1F-W1",
        fac: "Fac A",
        floor: "GROUND",
        codeLabel: "A-1F-W1",
        name: "A-1F-W1 (전면 야드 W 구역)",
        desc: "Fac A 구역 • 1F 층 • W1 진입로 적재대",
        pos: { x: -8.8, y: 0, z: 14.5 },
        size: { w: 1.8, h: 1.5, d: 7.5 },
        status: "normal",
        profiles: [
            { code: "AL-3030-B", name: "블랙 아노다이징 프로파일 30x30", spec: "30x30mm / L=4000mm", qty: 130, minQty: 40, layer: "야드 W", material: "A6063-T5" }
        ]
    },
    {
        id: "A-1F-X1",
        fac: "Fac A",
        floor: "GROUND",
        codeLabel: "A-1F-X1",
        name: "A-1F-X1 (중앙 메인 적재대 X)",
        desc: "Fac A 구역 • 1F 층 • X1 대용량 출고 블록",
        pos: { x: -1.0, y: 0, z: 13.5 },
        size: { w: 9.5, h: 1.7, d: 3.5 },
        status: "normal",
        profiles: [
            { code: "AL-4040-S", name: "표준 알루미늄 프로파일 40x40", spec: "40x40mm / L=6000mm / 슬롯 8mm", qty: 680, minQty: 200, layer: "중앙 X 블록", material: "A6063-T5" }
        ]
    },
    {
        id: "A-1F-Y1",
        fac: "Fac A",
        floor: "GROUND",
        codeLabel: "A-1F-Y1",
        name: "A-1F-Y1 (전면 하단 적재대 Y)",
        desc: "Fac A 구역 • 1F 층 • Y1 절단 가공품 보관대",
        pos: { x: -1.5, y: 0, z: 17.2 },
        size: { w: 8.8, h: 1.3, d: 1.8 },
        status: "normal",
        profiles: [
            { code: "CUT-4040-1500", name: "정밀 절단품 40x40 (L=1500mm)", spec: "40x40mm / 양단 탭가공 완료", qty: 215, minQty: 50, layer: "Y 라인", material: "A6063-T5" }
        ]
    },

    // ================= [FAC B - 1F (우측 동 1층)] =================
    {
        id: "B-1F-B1",
        fac: "Fac B",
        floor: "GROUND",
        codeLabel: "B-1F-B1",
        name: "B-1F-B1 (초대형 겐트리 3단 랙)",
        desc: "Fac B 구역 • 1F 층 • B1 랙 (총 3단 고하중 랙)",
        pos: { x: 18.5, y: 0, z: 3.5 },
        size: { w: 8.5, h: 2.7, d: 10 },
        status: "normal",
        tiers: 3,
        profiles: [
            { tier: 1, code: "AL-100100-H", name: "초중량 컬럼 프로파일 100x100", spec: "100x100mm / L=6000mm", qty: 32, minQty: 10, layer: "1단 (초중량)", material: "A6061-T6" },
            { tier: 2, code: "AL-80160-H", name: "겐트리 메인 빔 프로파일 80x160", spec: "80x160mm / L=6000mm / 두께 4.0T", qty: 54, minQty: 20, layer: "2단 (중단)", material: "A6061-T6" },
            { tier: 3, code: "AL-8080-L", name: "표준 구조용 프로파일 80x80", spec: "80x80mm / L=6000mm", qty: 75, minQty: 25, layer: "3단 (상단)", material: "A6063-T6" }
        ]
    },
    // Fac B 전면 야드 W, S/X, Y, Z
    {
        id: "B-1F-W1",
        fac: "Fac B",
        floor: "GROUND",
        codeLabel: "B-1F-W1",
        name: "B-1F-W1 (전면 상단 적재대 W)",
        desc: "Fac B 구역 • 1F 층 • W1 상하차 대기 블록",
        pos: { x: 16.5, y: 0, z: 13.0 },
        size: { w: 9.0, h: 1.6, d: 3.0 },
        status: "normal",
        profiles: [
            { code: "AL-60120-H", name: "중량 프레임 프로파일 60x120", spec: "60x120mm / L=6000mm", qty: 88, minQty: 30, layer: "W 블록", material: "A6063-T6" }
        ]
    },
    {
        id: "B-1F-X1",
        fac: "Fac B",
        floor: "GROUND",
        codeLabel: "B-1F-X1",
        name: "B-1F-X1 (전면 중단 적재대 S & X)",
        desc: "Fac B 구역 • 1F 층 • X1 특수/표준 번들 라인",
        pos: { x: 17.5, y: 0, z: 15.8 },
        size: { w: 8.8, h: 1.3, d: 1.6 },
        status: "warning",
        profiles: [
            { code: "AL-CONV-80", name: "컨베이어 가이드 특수 프로파일", spec: "80x30mm / L=4000mm / 내마모", qty: 14, minQty: 30, layer: "S/X 라인", material: "A6063-T5" }
        ]
    },
    {
        id: "B-1F-Y1",
        fac: "Fac B",
        floor: "GROUND",
        codeLabel: "B-1F-Y1",
        name: "B-1F-Y1 (전면 하단 적재대 Y & Z)",
        desc: "Fac B 구역 • 1F 층 • Y1 수출/체결키트 적재대",
        pos: { x: 18.2, y: 0, z: 17.8 },
        size: { w: 10.2, h: 1.4, d: 1.8 },
        status: "normal",
        profiles: [
            { code: "AL-4040-EXPORT", name: "수출용 포장 프로파일 40x40", spec: "40x40mm / L=6000mm / 방습포장", qty: 340, minQty: 100, layer: "Y 구역", material: "A6063-T5" },
            { code: "ACC-JOINT-KIT", name: "대형 프로파일 전용 체결 키트", spec: "80/100시리즈 브라켓+볼트 세트", qty: 620, minQty: 200, layer: "Z 박스", material: "S45C" }
        ]
    },

    // ================= [MEZZANINE - 2F (2층 중층 구조 전체)] =================
    {
        id: "C-2F-A1",
        fac: "Fac C",
        floor: "MEZZANINE",
        codeLabel: "C-2F-A1",
        name: "C-2F-A1 (2층 경량 4단 프로파일실)",
        desc: "Fac C 구역 • 2F(중층) • A1 랙 (총 4단 분리 적재)",
        pos: { x: -20.5, y: 6.5, z: 3.5 },
        size: { w: 5.5, h: 2.4, d: 10 },
        status: "normal",
        tiers: 4,
        profiles: [
            { tier: 1, code: "AL-2020-B", name: "블랙 미니 프로파일 20x20", spec: "20x20mm / L=3000mm", qty: 320, minQty: 100, layer: "1단", material: "A6063-T5" },
            { tier: 2, code: "AL-2020-S", name: "실버 미니 프로파일 20x20", spec: "20x20mm / L=3000mm", qty: 450, minQty: 120, layer: "2단", material: "A6063-T5" },
            { tier: 3, code: "AL-1515-S", name: "초경량 미니 프로파일 15x15", spec: "15x15mm / L=2000mm / 슬롯 5mm", qty: 540, minQty: 150, layer: "3단", material: "A6063-T5" },
            { tier: 4, code: "AL-1530-S", name: "초경량 직사각 프로파일 15x30", spec: "15x30mm / L=2000mm", qty: 260, minQty: 80, layer: "4단", material: "A6063-T5" }
        ]
    },
    {
        id: "A-2F-A1",
        fac: "Fac A",
        floor: "MEZZANINE",
        codeLabel: "A-2F-A1",
        name: "A-2F-A1 (2층 부자재/브라켓실)",
        desc: "Fac A 구역 • 2F(중층) • A1 체결 부품 보관 랙",
        pos: { x: -1.5, y: 6.5, z: 3.5 },
        size: { w: 12.0, h: 1.5, d: 10 },
        status: "normal",
        profiles: [
            { code: "ACC-BRK-40", name: "다이캐스팅 코너 브라켓 4040", spec: "알루미늄 주조 / 40시리즈 전용", qty: 2450, minQty: 800, layer: "2층 A존", material: "ADC12" },
            { code: "ACC-TNUT-M8", name: "스프링 T-너트 M8 (슬롯 8mm)", spec: "스틸 니켈도금 / 100개입 박스", qty: 4800, minQty: 1500, layer: "2층 B존", material: "S45C" }
        ]
    },
    {
        id: "B-2F-A1",
        fac: "Fac B",
        floor: "MEZZANINE",
        codeLabel: "B-2F-A1",
        name: "B-2F-A1 (2층 클린룸 특수 3단 랙)",
        desc: "Fac B 구역 • 2F(중층) • A1 랙 (총 3단 분리 적재)",
        pos: { x: 18.5, y: 6.5, z: 3.5 },
        size: { w: 8.5, h: 2.2, d: 10 },
        status: "warning",
        tiers: 3,
        profiles: [
            { tier: 1, code: "AL-4040-FLAT", name: "클린룸 밀폐형 프로파일 40x40", spec: "40x40mm / L=4000mm / 무슬롯", qty: 18, minQty: 40, layer: "1단", material: "A6063-T5" },
            { tier: 2, code: "AL-4080-FLAT", name: "클린룸 밀폐형 프로파일 40x80", spec: "40x80mm / L=4000mm / 무슬롯", qty: 45, minQty: 20, layer: "2단", material: "A6063-T5" },
            { tier: 3, code: "AL-COVER-PVC", name: "슬롯 마감용 PVC 커버 (그레이)", spec: "슬롯 8mm 전용 / L=2000mm", qty: 850, minQty: 300, layer: "3단", material: "PVC" }
        ]
    }
];
const DEFAULT_MASTER_CATALOG_DATA = [
    { no: 1, code: "FA-PMA-A1", product: "FAA", type: "PROFILE", madeIn: "MALAYSIA", active: "YES", manufacture: "LB", partNameEng: "FRONT POLE BAR FOR BASIC, TITAN", oztechName: "타이탄 프론트바", colour: "", length: "", moldNo: "", weight: "", img: "" },
    { no: 2, code: "FA-PMA-A2", product: "FAA", type: "PROFILE", madeIn: "MALAYSIA", active: "YES", manufacture: "LB", partNameEng: "FAA HOOD", oztechName: "폴딩암 후드", colour: "", length: "", moldNo: "", weight: "", img: "" },
    { no: 3, code: "FA-PMA-A3", product: "FAA", type: "PROFILE", madeIn: "MALAYSIA", active: "YES", manufacture: "LB", partNameEng: "FAA TRAY", oztechName: "폴딩암 트레이", colour: "", length: "", moldNo: "", weight: "", img: "" },
    { no: 4, code: "FA-PKO-A4", product: "FAA", type: "PROFILE", madeIn: "KOREA", active: "YES", manufacture: "한성알미늄", partNameEng: "FRONT POLE BAR FOR BASIC TITAN", oztechName: "타이탄 프론트바", colour: "", length: "", moldNo: "HY-807", weight: "1.750", img: "" }
];
/* __BAKED_DATA_END__ */

const CATALOG_STORAGE_KEY = 'smart_factory_master_catalog_v1';

function extractCatalogWeightNumber(raw) {
    const match = String(raw ?? '').trim().match(/(\d+(?:\.\d+)?)/);
    return match ? match[1] : '';
}

function extractCatalogLengthNumber(raw) {
    const cleaned = String(raw ?? '').replace(/,/g, '').trim();
    const match = cleaned.match(/(\d+)/);
    return match ? match[1] : '';
}

function inferCatalogPartSubtype(raw, code = '') {
    const cand = String((raw && (raw.partType || raw.part_type || raw.type)) || '').trim().toUpperCase();
    if (cand === 'BRACKET' || cand === 'IDLER' || cand === 'PART') return cand;
    const m = String(code || '').trim().toUpperCase().match(/^[A-Z0-9]{2}-([A-Z])[A-Z0-9]{2}-/);
    if (m) {
        if (m[1] === 'B') return 'BRACKET';
        if (m[1] === 'I') return 'IDLER';
    }
    return 'PART';
}

function normalizeCatalogItem(raw, fallbackNo = 1) {
    const code = String((raw && raw.code) || '').trim();
    const rawType = String((raw && (raw.type || raw.item_type)) || 'PROFILE').trim().toUpperCase();
    const isPart = rawType === 'PART' || rawType === 'BRACKET' || rawType === 'IDLER';
    const rawActive = String((raw && raw.active) || 'YES').trim().toUpperCase();
    const rawColour = String((raw && (raw.colour ?? raw.color)) || '').trim();
    const rawSize = String((raw && (raw.size ?? raw.part_size)) ?? '').trim();
    const rawLenRaw = String((raw && (raw.length ?? raw.length_m ?? raw.lengthMm)) ?? '').trim();
    const resolvedPartSize = isPart ? (rawSize || (rawLenRaw !== '-' ? rawLenRaw : '')) : '';
    const rawLength = isPart ? resolvedPartSize : extractCatalogLengthNumber(rawLenRaw);
    const resolvedUnit = isPart
        ? (/^FA-PCH-A[123]-/i.test(code) ? 'PAIR' : (String((raw && raw.unit) || 'EA').trim().toUpperCase() || 'EA'))
        : 'EA';
    const rawStock = raw && (raw.stockQty ?? raw.stock_qty);
    const rawMin = raw && (raw.minQty ?? raw.min_qty);
    const rawCost = raw && (raw.unitCost ?? raw.unit_cost);
    return {
        no: Math.max(1, parseInt(raw && (raw.no ?? raw.item_no)) || fallbackNo),
        code,
        product: String((raw && (raw.product ?? raw.product_group)) || '').trim().toUpperCase(),
        type: isPart ? 'PART' : 'PROFILE',
        partType: isPart ? inferCatalogPartSubtype(raw, code) : 'PROFILE',
        category: String((raw && raw.category) || '').trim(),
        madeIn: String((raw && (raw.madeIn ?? raw.made_in)) || '').trim(),
        active: rawActive === 'NO' ? 'NO' : 'YES',
        manufacture: String((raw && raw.manufacture) || '').trim(),
        partNameEng: String((raw && (raw.partNameEng ?? raw.part_name_eng ?? raw.name)) || '').trim(),
        oztechName: String((raw && (raw.oztechName ?? raw.oztech_name)) || '').trim(),
        colour: rawColour,
        size: resolvedPartSize,
        length: rawLength,
        moldNo: isPart ? '' : String((raw && (raw.moldNo ?? raw.mold_no)) || '').trim(),
        weight: isPart ? '' : extractCatalogWeightNumber(raw && raw.weight),
        unit: resolvedUnit,
        stockQty: rawStock !== undefined && rawStock !== null && rawStock !== '' ? Math.max(0, Number(rawStock) || 0) : 0,
        minQty: rawMin !== undefined && rawMin !== null && rawMin !== '' ? Math.max(0, Number(rawMin) || 0) : 0,
        unitCost: rawCost !== undefined && rawCost !== null && rawCost !== '' ? Math.max(0, Number(rawCost) || 0) : 15,
        location: String((raw && raw.location) || (isPart ? 'Parts Shelf' : '')).trim(),
        img: String((raw && raw.img) || '').trim()
    };
}

function normalizeCatalogArray(arr) {
    const seen = new Set();
    const result = [];
    (arr || []).forEach((item, idx) => {
        const norm = normalizeCatalogItem(item, idx + 1);
        if (!norm.code) return;
        const key = norm.code.toUpperCase();
        if (seen.has(key)) return;
        seen.add(key);
        result.push(norm);
    });
    return result.sort((a, b) => (a.no - b.no) || a.code.localeCompare(b.code));
}

function loadMasterCatalog() {
    try {
        const raw = localStorage.getItem(CATALOG_STORAGE_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) {
                return normalizeCatalogArray(parsed);
            }
            if (parsed && Array.isArray(parsed.items)) {
                const storedRev = Number(parsed.revision) || 1;
                if (storedRev >= DEFAULT_DATA_REVISION) {
                    return normalizeCatalogArray(parsed.items);
                }
            }
        }
    } catch (e) {
        console.warn('Failed to load master catalog, using defaults:', e);
    }
    return normalizeCatalogArray(JSON.parse(JSON.stringify(DEFAULT_MASTER_CATALOG_DATA)));
}

let masterCatalogData = loadMasterCatalog();

function saveMasterCatalog(isUserEdit = true) {
    masterCatalogData = normalizeCatalogArray(masterCatalogData);
    try {
        localStorage.setItem(CATALOG_STORAGE_KEY, JSON.stringify({
            revision: DEFAULT_DATA_REVISION,
            dirty: isUserEdit,
            items: masterCatalogData
        }));
    } catch (e) {
        console.error('Failed to save master catalog:', e);
    }
    if (isUserEdit && typeof scheduleCloudPush === 'function') {
        scheduleCloudPush();
    }
}

function getCatalogItemByCode(code) {
    const key = String(code || '').trim().toUpperCase();
    if (!key) return null;
    return masterCatalogData.find(item => item.code.toUpperCase() === key) || null;
}

function getActiveCatalogItems(typeFilter = 'ALL') {
    return masterCatalogData.filter(item => {
        if (item.active !== 'YES') return false;
        if (typeFilter !== 'ALL' && item.type !== typeFilter) return false;
        return true;
    });
}

function normalizeBlocksArray(arr) {
    arr.forEach(b => {
        if (!b.tiers) b.tiers = 1;
        if (!Array.isArray(b.profiles)) b.profiles = [];
        recalculateBlockStatus(b);
    });
    return arr;
}

function canonicalizeBlocksForHash(arr) {
    return (arr || []).map(b => ({
        id: String(b.id || ''),
        fac: String(b.fac || ''),
        floor: String(b.floor || 'GROUND'),
        codeLabel: String(b.codeLabel || b.id || ''),
        name: String(b.name || ''),
        desc: String(b.desc || ''),
        pos: {
            x: Number(b.pos && b.pos.x) || 0,
            y: Number(b.pos && b.pos.y) || 0,
            z: Number(b.pos && b.pos.z) || 0
        },
        size: {
            w: Number(b.size && b.size.w) || 2,
            h: Number(b.size && b.size.h) || 2.5,
            d: Number(b.size && b.size.d) || 8
        },
        tiers: Number(b.tiers) || 1,
        profiles: (Array.isArray(b.profiles) ? b.profiles : []).map(p => ({
            tier: Number(p.tier) || 1,
            code: String(p.code || '').trim(),
            name: String(p.name || '').trim(),
            length: String((p.length !== undefined ? p.length : getProfileLength(p)) || '-'),
            color: String((p.color !== undefined ? p.color : getProfileColor(p)) || '-'),
            qty: Number(p.qty) || 0,
            minQty: Number(p.minQty) || 0,
            layer: String(p.layer || ''),
            material: String(p.material || 'A6063-T5')
        })).sort((a, c) => (a.tier - c.tier) || a.code.localeCompare(c.code))
    }));
}

function fnv1aHash(str) {
    let hash = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
        hash ^= str.charCodeAt(i);
        hash = (hash + ((hash << 1) + (hash << 4) + (hash << 7) + (hash << 8) + (hash << 24))) >>> 0;
    }
    return hash.toString(16);
}

function computeDataHash(obj) {
    return fnv1aHash(JSON.stringify(canonicalizeBlocksForHash(obj)));
}

let currentSourceHash = null;

// localStorage에서 저장된 데이터 불러오기 (공유 파일의 최신 리비전이면 파일 내장 데이터 우선 적용)
function loadFactoryData() {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed) && parsed.length > 0) {
                if (DEFAULT_DATA_REVISION <= 1) {
                    return normalizeBlocksArray(parsed);
                }
            } else if (parsed && Array.isArray(parsed.blocks) && parsed.blocks.length > 0) {
                const storedRev = Number(parsed.revision) || 1;
                currentSourceHash = parsed.sourceHash || null;
                if (storedRev >= DEFAULT_DATA_REVISION) {
                    return normalizeBlocksArray(parsed.blocks);
                }
            }
        }
    } catch (e) {
        console.warn("저장된 레이아웃 데이터를 불러오지 못해 초기 데이터를 사용합니다.", e);
    }
    const cloned = JSON.parse(JSON.stringify(DEFAULT_FACTORY_BLOCKS_DATA));
    return normalizeBlocksArray(cloned);
}

// 배포 환경(HTTP/HTTPS)에서 ./data.json 을 읽어와 변경 감지 및 자동 로드
async function loadInitialDataFromJsonOrStorage() {
    try {
        const res = await fetch(`./data.json?t=${Date.now()}`, { cache: 'no-store' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        const remoteBlocks = Array.isArray(json) ? json : (Array.isArray(json.blocks) ? json.blocks : null);
        if (!remoteBlocks || remoteBlocks.length === 0) return;

        normalizeBlocksArray(remoteBlocks);
        const remoteHash = computeDataHash(remoteBlocks);
        const remoteRev = Number(json.revision) || 1;

        let stored = null;
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (raw) stored = JSON.parse(raw);
        } catch (_) {}

        const storedSourceHash = stored && !Array.isArray(stored) ? stored.sourceHash : null;
        const storedRev = stored && !Array.isArray(stored) ? (Number(stored.revision) || 1) : 1;
        const isDirty = stored && !Array.isArray(stored) ? Boolean(stored.dirty) : false;

        // data.json이 새로 변경되었거나 로컬 편집 이력이 없으면 data.json을 우선 반영
        if (!stored || !storedSourceHash || remoteHash !== storedSourceHash || remoteRev > storedRev || !isDirty) {
            factoryBlocksData = remoteBlocks;
            currentSourceHash = remoteHash;
            localStorage.setItem(STORAGE_KEY, JSON.stringify({
                revision: Math.max(DEFAULT_DATA_REVISION, remoteRev),
                sourceHash: remoteHash,
                dirty: false,
                blocks: factoryBlocksData
            }));
        }
        if (Array.isArray(json.catalog)) {
            let catStored = null;
            try {
                const rawCat = localStorage.getItem(CATALOG_STORAGE_KEY);
                if (rawCat) catStored = JSON.parse(rawCat);
            } catch (_) {}
            const catDirty = catStored && !Array.isArray(catStored) ? Boolean(catStored.dirty) : false;
            if (!catStored || !catDirty || remoteRev > storedRev) {
                masterCatalogData = normalizeCatalogArray(json.catalog);
                saveMasterCatalog(false);
            }
        }
    } catch (err) {
        // file:// 로컬 열기 등 fetch 불가 환경에서는 기존 loadFactoryData() 결과 유지
        console.info("data.json 자동 로드 생략(로컬 파일 또는 오프라인 모드):", err.message);
    }
}

// localStorage에 현재 데이터 즉시 저장 (+ Supabase 자동 동기화 예약)
function saveFactoryData(isUserEdit = true) {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({
            revision: DEFAULT_DATA_REVISION,
            sourceHash: currentSourceHash,
            dirty: isUserEdit,
            blocks: factoryBlocksData
        }));
    } catch (e) {
        console.error("데이터 저장 실패:", e);
    }
    if (typeof updateInventoryNavBadge === 'function') {
        updateInventoryNavBadge();
    }
    if (isUserEdit && !(typeof transformControl !== 'undefined' && transformControl && transformControl.dragging) && typeof scheduleCloudPush === 'function') {
        scheduleCloudPush();
    }
}

// 품목 수량과 안전재고 기준을 비교해 랙 상태(normal / warning) 자동 갱신
function recalculateBlockStatus(blockData) {
    if (!blockData || !Array.isArray(blockData.profiles)) return;
    const hasLowStock = blockData.profiles.some(p => Number(p.qty) <= Number(p.minQty));
    blockData.status = hasLowStock ? "warning" : "normal";
}

let factoryBlocksData = loadFactoryData();

/**
 * 2. Three.js 3D 씬 초기화 및 렌더링 설정
 */
let scene, camera, renderer, controls, transformControl, raycaster, mouse;
let interactiveMeshes = []; // 클릭 가능한 3D 블록/단(Tier) 저장
let blockGroupsMap = {};    // blockId -> THREE.Group 매핑
let floorGroups = { GROUND: null, MEZZANINE: null }; // 층별 그룹 관리
let selectedBlockId = null;
let selectedTier = null; // 선택된 특정 단수 (null이면 전체 단 표시)
let selectedProfileIndex = null; // 선택된 품목 카드 인덱스 (편집/삭제 버튼 표시용)
let isEditMode = false;
let isFloorPlanView = false;
let targetCameraPos = null;
let targetControlsLookAt = null;

// 모달 및 페이지/언어 상태 관리용 변수 (ERP 시스템 언어와 자동 동기화, 기본: 영어)
const ERP_LANG_STORAGE_KEY = 'gsworld_erp_lang_v1';
const LANG_STORAGE_KEY = 'smart_factory_lang_v2';
let currentLang = (localStorage.getItem(ERP_LANG_STORAGE_KEY) || localStorage.getItem(LANG_STORAGE_KEY)) === 'ko' ? 'ko' : 'en';
let currentPage = 'map'; // 'map' | 'inventory'
let invItemTypeTab = 'PROFILE'; // 'PROFILE' | 'PART'
let invQuickFilter = 'all'; // 'all' | 'multi' | 'low' | 'warning' | 'danger'
let invSortKey = 'name'; // 'code' | 'name' | 'length' | 'color' | 'totalQty'
let invSortDir = 'asc'; // 'asc' | 'desc'
let previewedProfileKey = null;
let previewFocusLocation = null; // { blockId, tier }
let expandedInventoryCodes = new Set();
let rackModalMode = 'add';
let profileModalMode = 'add';
let editingProfileIndex = null;
let modalTargetBlockId = null;
let modalOriginalBlockId = null;
let moveSource = null;
let confirmCallback = null;

const I18N = {
    ko: {
        nav_map: '3D 공장 지도',
        nav_inv: 'Inventory Status',
        btn_add_rack: '랙 추가',
        btn_profile_list: 'Profile List',
        btn_part_list: 'Part List',
        btn_full_view: '전체 뷰',
        btn_floor_plan: '평면도',
        btn_3d_map: '3D Map',
        search_placeholder: '프로파일 코드 검색 (예: AL-4040)',
        edit_on: '배치 편집 ON',
        edit_off: '배치 편집 OFF',
        sub_map: '3D 구역(Rack)을 클릭하여 적재된 프로파일 재고 현황을 확인하세요.',
        sub_inv: '테이블에서 전체 프로파일 재고 현황과 보관 위치를 확인하고 관리할 수 있습니다.',
        zone_all: '전체 공장',
        zone_c: 'Fac C (좌측동)',
        zone_a: 'Fac A (중앙동)',
        zone_b: 'Fac B (우측동)',
        floor_all: '전체 층',
        floor_1f: 'Ground (1층)',
        floor_2f: 'Mezzanine (2층)',
        floor_short_all: '전체',
        legend_normal: '일반 구역',
        legend_warning: '부족 주의',
        legend_selected: '선택된 구역',
        guide_click: '클릭/터치: 구역 선택',
        guide_pan: '드래그: 지도 이동',
        guide_zoom: '휠/핀치: 확대/축소',
        editor_title: '랙 위치/크기/단수 조율',
        editor_x: 'X 좌표 (좌/우)',
        editor_z: 'Z 좌표 (앞/뒤)',
        editor_w: '너비 W',
        editor_d: '깊이 D',
        editor_h: '높이 H',
        editor_tiers: '랙 단수(Level)',
        btn_tier_minus: '- 단',
        btn_tier_plus: '+ 단',
        editor_snap: '0.5m 격자 스냅',
        editor_autosave: '자동 저장됨',
        btn_new_rack: '새 랙 추가',
        btn_del_rack: '선택 랙 삭제',
        btn_copy_json: '좌표 코드 복사',
        btn_edit_rack: '랙 수정',
        panel_select_title: '구역을 선택해주세요',
        panel_select_sub: '3D 지도에서 창고 랙(Rack)을 클릭하면 상세 프로파일 목록이 표시됩니다.',
        tier_manage_title: '랙 단수(층) 관리 및 조회',
        btn_del_tier: '단 삭제',
        btn_add_tier: '단 추가',
        tier_add_item_hint: '선택된 랙/단에 새 프로파일 적재',
        btn_add_item: '품목 추가',
        empty_title: '3D 공장 지도에서 랙(Rack) 선택',
        empty_desc: '원하는 창고 구역을 클릭하면 해당 위치에 보관된<br>알루미늄 프로파일 규격과 재고 수량을 확인할 수 있습니다.',
        summary_items: '총 적재 품목: ',
        summary_qty: '총 재고 수량: ',
        status_normal: '정상 재고',
        status_warning: '재고 부족 주의',
        kpi_types: '총 프로파일 품종',
        kpi_multi: '다중 위치 보관 (2곳+)',
        kpi_qty: '공장 전체 재고 합계',
        kpi_low: '총재고 알림 (경고/위험)',
        inv_search_ph: '코드, 품목명, 길이, 색상, 구역 검색...',
        opt_all_fac: '전체 동',
        opt_all_floor: '전체 층',
        chip_all: '전체',
        chip_multi: '다중보관',
        chip_low: '전체알림',
        chip_warning: '경고',
        chip_danger: '위험',
        btn_expand_all: '모두 펼치기',
        btn_collapse_all: '모두 접기',
        btn_inv_add: '품목 입고',
        tab_inv_profile: '프로파일 (Profile)',
        tab_inv_part: '파트 (Part)',
        th_code: '코드',
        th_name: '프로파일 명',
        th_length: '길이',
        th_color: '색상',
        th_locations: '보관 위치 (클릭 시 3D 맵 이동)',
        th_total: '총 수량',
        th_safety: '안전재고',
        th_actions: '관리',
        badge_danger: '위험',
        badge_warning: '경고',
        badge_normal: '정상',
        preview_title: '3D 보관 위치',
        preview_hint: '테이블 행이나 보관 위치를 클릭하면 3D 지도에서 바로 표시됩니다.',
        btn_open_full_map: '크게',
        modal_rack_fac: '소속 동 (Facility)',
        modal_rack_floor: '층수 (Floor)',
        modal_rack_code: '랙 코드 (ID / 라벨)',
        modal_rack_tiers: '단수 (Levels: 1~10)',
        modal_rack_name: '랙 명칭',
        modal_rack_desc: '상세 설명',
        modal_rack_w: '가로 W (m)',
        modal_rack_d: '깊이 D (m)',
        modal_rack_h: '높이 H (m)',
        modal_rack_x: 'X 좌표',
        modal_rack_z: 'Z 좌표',
        modal_prof_rack: '보관 랙 (Rack)',
        modal_prof_tier: '적재 단수 (Level)',
        modal_prof_layer: '위치 라벨 (Layer)',
        modal_prof_code: '품목 코드 (자동 부여)',
        modal_prof_material: '재질 (Material)',
        modal_prof_name: '등록 품목명 (Profile / Part) *',
        modal_prof_name_ph: 'Profile / Part List에서 이름 또는 코드 검색/선택...',
        modal_prof_select_hint: '위 검색창에서 등록된 Profile 또는 Part를 선택하세요.',
        modal_cat_title: '마스터 물품 리스트 (Profile / Part List)',
        modal_cat_rule_hint: 'Profile/Part List에 등록되고 ACTIVE가 YES인 품목만 랙에 입력할 수 있습니다.',
        modal_prof_length: '길이 (mm)',
        modal_prof_color: '색상 (Color)',
        modal_prof_qty: '현재 재고 수량 (EA)',
        modal_prof_minqty: '안전재고 기준 (EA)',
        modal_prof_minqty_hint: '안전재고는 Inventory Status에서 통합 관리됩니다',
        modal_move_title: '보관 위치 이동 / 분할 적재',
        modal_move_rack: '이동할 랙 (Target Rack)',
        modal_move_tier: '이동할 단수 (Level)',
        modal_move_qty: '이동 수량 (EA) — 전체 이동 또는 일부 분할 이동',
        btn_move_all: '전량',
        btn_move_exec: '이동 실행',
        btn_cancel: '취소',
        btn_save: '저장하기',
        btn_confirm: '확인',
        lbl_length: '길이',
        lbl_color: '색상',
        btn_edit: '편집',
        btn_delete: '삭제',
        btn_move: '이동',
        btn_stock_in: '입고',
        unit_types: '종',
        unit_cases: '건',
        unit_locs: '곳',
        single_tier_hint: '단일 층(1단) 적재 구역입니다. 우측 [+ 단 추가]로 다단 랙으로 전환할 수 있습니다.',
        all_locations_btn: '전체 위치 보기',
        btn_excel_export: '내보내기',
        btn_excel_import: '가져오기',
        modal_excel_title: '엑셀 파일 가져오기 (Import)',
        modal_excel_file: '선택된 파일:',
        modal_excel_summary: '파싱 결과:',
        modal_excel_desc: '가져온 엑셀 데이터를 현재 3D 인벤토리에 어떻게 반영할까요?',
        btn_excel_replace: '전체 덮어쓰기 (기존 데이터 대체)',
        btn_excel_merge: '기존 데이터와 병합 / 업데이트',
        btn_save_html: '공유용 저장',
        btn_save_json: 'data.json 저장',
        btn_json_import: 'JSON 불러오기',
        btn_sync_json: 'JSON 동기화',
        cloud_disconnected: 'DB 설정',
        cloud_connected: '실시간 동기화',
        cloud_syncing: '저장 중...',
        cloud_error: 'DB 오류',
        btn_cloud_save: '서버 저장',
        modal_sb_title: 'Supabase 실시간 클라우드 동기화',
        modal_sb_url: 'Supabase Project URL *',
        modal_sb_key: 'Supabase Anon / Publishable Key *',
        modal_sb_schema_label: '정규화 테이블 구조 (3NF)',
        modal_sb_autosync: '수정 즉시 자동 서버 저장 및 실시간 수신 (Auto-Sync)',
        modal_sb_sql_title: '1회 초기 테이블 생성 SQL (Supabase SQL Editor)',
        btn_copy_sql: 'SQL 복사',
        modal_sb_hint: '모든 컴퓨터에서 별도 입력 없이 바로 연동되게 하려면, app.js 상단의 DEFAULT_SUPABASE_CONFIG에 URL과 Anon Key를 입력해 GitHub에 배포하세요.',
        btn_cloud_pull: '서버 데이터 불러오기',
        btn_cloud_push: '현재 데이터 서버 저장',
        btn_sb_disconnect: '설정 초기화',
        btn_sb_connect: '연결 저장 & 동기화',
        admin_locked: '관리자',
        admin_unlocked: '관리자 ON',
        admin_required_msg: '관리자 인증이 필요한 기능입니다.',
        modal_admin_title: '관리자 권한 인증',
        modal_admin_desc: 'Layout Edit, Live Sync, Save data.json, Save for Share 기능을 사용하려면 관리자 비밀번호를 입력하세요.',
        modal_admin_ph: '관리자 비밀번호 입력...',
        modal_admin_btn: '잠금 해제',
        admin_wrong_pw: '관리자 비밀번호가 올바르지 않습니다.'
    },
    en: {
        nav_map: '3D Factory Map',
        nav_inv: 'Inventory Status',
        btn_add_rack: 'Add Rack',
        btn_profile_list: 'Profile List',
        btn_part_list: 'Part List',
        btn_full_view: 'Full View',
        btn_floor_plan: 'Floor Plan',
        btn_3d_map: '3D Map',
        search_placeholder: 'Search profile code (e.g. AL-4040)',
        edit_on: 'Layout Edit ON',
        edit_off: 'Layout Edit OFF',
        sub_map: 'Click any 3D Rack to inspect stored aluminum profiles and stock.',
        sub_inv: 'Inspect and manage all aluminum profile stock quantities and rack locations.',
        zone_all: 'All Facilities',
        zone_c: 'Fac C (Left)',
        zone_a: 'Fac A (Center)',
        zone_b: 'Fac B (Right)',
        floor_all: 'All Floors',
        floor_1f: 'Ground (1F)',
        floor_2f: 'Mezzanine (2F)',
        floor_short_all: 'All',
        legend_normal: 'Normal',
        legend_warning: 'Low Stock',
        legend_selected: 'Selected',
        guide_click: 'Click/Tap: Select Rack',
        guide_pan: 'Drag: Pan Map',
        guide_zoom: 'Wheel/Pinch: Zoom',
        editor_title: 'Rack Layout & Levels',
        editor_x: 'X Pos (Left/Right)',
        editor_z: 'Z Pos (Front/Back)',
        editor_w: 'Width W',
        editor_d: 'Depth D',
        editor_h: 'Height H',
        editor_tiers: 'Rack Levels',
        btn_tier_minus: '- Level',
        btn_tier_plus: '+ Level',
        editor_snap: '0.5m Grid Snap',
        editor_autosave: 'Auto-saved',
        btn_new_rack: 'New Rack',
        btn_del_rack: 'Delete Rack',
        btn_copy_json: 'Copy Layout JSON',
        btn_edit_rack: 'Edit Rack',
        panel_select_title: 'Select a Rack',
        panel_select_sub: 'Click a warehouse rack on the 3D map to view its profile inventory.',
        tier_manage_title: 'Rack Levels & Filter',
        btn_del_tier: 'Del Level',
        btn_add_tier: 'Add Level',
        tier_add_item_hint: 'Add a profile to the selected rack/level',
        btn_add_item: 'Add Item',
        empty_title: 'Select a Rack on the 3D Map',
        empty_desc: 'Click any storage zone to view stored aluminum<br>profile specifications and live quantities.',
        summary_items: 'Total Items: ',
        summary_qty: 'Total Stock: ',
        status_normal: 'In Stock',
        status_warning: 'Low Stock Alert',
        kpi_types: 'Profile Types',
        kpi_multi: 'Multi-Location (2+)',
        kpi_qty: 'Total Factory Stock',
        kpi_low: 'Stock Alerts (Warn / Danger)',
        inv_search_ph: 'Search code, name, length, color, rack...',
        opt_all_fac: 'All Facs',
        opt_all_floor: 'All Floors',
        chip_all: 'All',
        chip_multi: 'Multi-Loc',
        chip_low: 'Alerts',
        chip_warning: 'Warning',
        chip_danger: 'Danger',
        btn_expand_all: 'Expand All',
        btn_collapse_all: 'Collapse All',
        btn_inv_add: 'Stock In',
        tab_inv_profile: 'Profile',
        tab_inv_part: 'Part',
        th_code: 'Code',
        th_name: 'Profile Name',
        th_length: 'Length',
        th_color: 'Color',
        th_locations: 'Locations (Click for 3D Map)',
        th_total: 'Total',
        th_safety: 'Safety Stock',
        th_actions: 'Actions',
        badge_danger: 'DANGER',
        badge_warning: 'WARN',
        badge_normal: 'OK',
        preview_title: '3D Location',
        preview_hint: 'Click a row or location chip to highlight it on the 3D map.',
        btn_open_full_map: 'Expand',
        modal_rack_fac: 'Facility',
        modal_rack_floor: 'Floor',
        modal_rack_code: 'Rack Code (ID / Label)',
        modal_rack_tiers: 'Levels (1~10)',
        modal_rack_name: 'Rack Name',
        modal_rack_desc: 'Description',
        modal_rack_w: 'Width W (m)',
        modal_rack_d: 'Depth D (m)',
        modal_rack_h: 'Height H (m)',
        modal_rack_x: 'X Coord',
        modal_rack_z: 'Z Coord',
        modal_prof_rack: 'Storage Rack',
        modal_prof_tier: 'Level',
        modal_prof_layer: 'Layer Label',
        modal_prof_code: 'Profile Code (Auto-Assigned)',
        modal_prof_material: 'Material',
        modal_prof_name: 'Profile / Part Name *',
        modal_prof_name_ph: 'Search or select from Profile / Part List...',
        modal_prof_select_hint: 'Select a registered Profile or Part above.',
        modal_cat_title: 'Master Item List (Profile / Part List)',
        modal_cat_rule_hint: 'Only registered items (ACTIVE: YES) can be added to warehouse racks.',
        modal_prof_length: 'Length (mm)',
        modal_prof_color: 'Color',
        modal_prof_qty: 'Current Quantity (EA)',
        modal_prof_minqty: 'Safety Stock (EA)',
        modal_prof_minqty_hint: 'Safety stock is managed in Inventory Status',
        modal_move_title: 'Move / Split Stock Location',
        modal_move_rack: 'Target Rack',
        modal_move_tier: 'Target Level',
        modal_move_qty: 'Move Qty (EA) — Full or Partial',
        btn_move_all: 'Max',
        btn_move_exec: 'Move Stock',
        btn_cancel: 'Cancel',
        btn_save: 'Save',
        btn_confirm: 'Confirm',
        lbl_length: 'Length',
        lbl_color: 'Color',
        btn_edit: 'Edit',
        btn_delete: 'Delete',
        btn_move: 'Move',
        btn_stock_in: 'Add Loc',
        unit_types: 'types',
        unit_cases: 'items',
        unit_locs: 'locs',
        single_tier_hint: 'Single-level zone. Click [+ Add Level] on the right to convert to multi-level.',
        all_locations_btn: 'All Locations',
        btn_excel_export: 'Export',
        btn_excel_import: 'Import',
        modal_excel_title: 'Import Excel File',
        modal_excel_file: 'Selected File:',
        modal_excel_summary: 'Parsed Rows:',
        modal_excel_desc: 'How would you like to apply the imported Excel data?',
        btn_excel_replace: 'Replace All (Overwrite current inventory)',
        btn_excel_merge: 'Merge / Update existing inventory',
        btn_save_html: 'Save for Share',
        btn_save_json: 'Save data.json',
        btn_json_import: 'Import JSON',
        btn_sync_json: 'Sync JSON',
        cloud_disconnected: 'DB Setup',
        cloud_connected: 'Live Sync',
        cloud_syncing: 'Saving...',
        cloud_error: 'DB Error',
        btn_cloud_save: 'Save Cloud',
        modal_sb_title: 'Supabase Real-Time Cloud Sync',
        modal_sb_url: 'Supabase Project URL *',
        modal_sb_key: 'Supabase Anon / Publishable Key *',
        modal_sb_schema_label: 'Normalized Database Tables (3NF)',
        modal_sb_autosync: 'Auto-save edits & receive real-time updates (Auto-Sync)',
        modal_sb_sql_title: 'One-Time Table Setup SQL (Supabase SQL Editor)',
        btn_copy_sql: 'Copy SQL',
        modal_sb_hint: 'To auto-connect every computer without typing credentials, enter URL & Anon Key into DEFAULT_SUPABASE_CONFIG in app.js and deploy to GitHub.',
        btn_cloud_pull: 'Pull from Cloud',
        btn_cloud_push: 'Save to Cloud Now',
        btn_sb_disconnect: 'Reset Config',
        btn_sb_connect: 'Save & Sync',
        admin_locked: 'Admin',
        admin_unlocked: 'Admin ON',
        admin_required_msg: 'Administrator access is required for this control.',
        modal_admin_title: 'Admin Access',
        modal_admin_desc: 'Enter the administrator passcode to access Layout Edit, Live Sync, and Export controls.',
        modal_admin_ph: 'Enter admin passcode...',
        modal_admin_btn: 'Unlock',
        admin_wrong_pw: 'Incorrect administrator passcode.'
    }
};

function t(key) {
    return (I18N[currentLang] && I18N[currentLang][key]) || I18N.ko[key] || key;
}

function formatTier(n) {
    return currentLang === 'en' ? `L${n}` : `${n}단`;
}

function toggleLanguage() {
    currentLang = currentLang === 'ko' ? 'en' : 'ko';
    localStorage.setItem(LANG_STORAGE_KEY, currentLang);
    applyLanguage();
    showToast(currentLang === 'en' ? 'Language switched to English.' : '언어가 한국어로 변경되었습니다.');
}

function applyLanguage() {
    document.documentElement.lang = currentLang;
    document.title = currentLang === 'en' ? 'Smart Factory 3D Inventory Kiosk' : '스마트 팩토리 3D 인벤토리 키오스크';
    const langLabel = document.getElementById('lang-label');
    if (langLabel) langLabel.textContent = currentLang === 'en' ? '한글' : 'EN';

    document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.getAttribute('data-i18n');
        const val = t(key);
        if (val.includes('<br>')) {
            el.innerHTML = val;
        } else {
            el.textContent = val;
        }
    });

    document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
        const key = el.getAttribute('data-i18n-placeholder');
        el.placeholder = t(key);
    });

    const editModeText = document.getElementById('edit-mode-text');
    if (editModeText) editModeText.textContent = isEditMode ? t('edit_on') : t('edit_off');

    const subtitle = document.getElementById('header-subtitle');
    if (subtitle) subtitle.textContent = currentPage === 'inventory' ? t('sub_inv') : t('sub_map');

    const activeBlock = factoryBlocksData.find(b => b.id === selectedBlockId);
    if (activeBlock) {
        populateEditorInputs(activeBlock);
        renderSidePanel(activeBlock, selectedTier);
    }
    if (currentPage === 'inventory') {
        renderInventoryPage();
        if (previewedProfileKey) {
            previewProfileOn3D(previewedProfileKey, previewFocusLocation?.blockId || null, previewFocusLocation?.tier ?? null);
        }
    } else {
        updateInventoryNavBadge();
    }
    if (typeof updateCloudStatusBadge === 'function') {
        updateCloudStatusBadge();
    }
    if (typeof applyAdminVisibility === 'function') {
        applyAdminVisibility();
    }
    if (typeof updateFloorPlanButtonUI === 'function') {
        updateFloorPlanButtonUI();
    }
}

// ERP 시스템 테마 연동 (light-glass 기본 / dark-glass 토글)
const ERP_THEME_STORAGE_KEY = 'gsworld_erp_theme_v2';
let sceneAmbientLight = null;
let sceneDirLight = null;
let archSceneObjects = [];
let archFloorObjects = [];

function getCurrentErpTheme() {
    try {
        const attr = document.documentElement.getAttribute('data-theme');
        if (attr === 'dark-glass' || attr === 'light-glass') return attr;
        const saved = localStorage.getItem(ERP_THEME_STORAGE_KEY);
        if (saved === 'dark-glass' || saved === 'light-glass') return saved;
    } catch (_) {}
    return 'light-glass';
}

function isLightGlassTheme() {
    return getCurrentErpTheme() !== 'dark-glass';
}

// 색상 상수 (ERP Light Glass / Dark Glass 테마 연동)
const COLORS = {
    normal: 0x64748b,      // 기본 슬레이트 그레이 (도면 블록 톤)
    normalEven: 0x475569,  // 다단 짝수 단 음영
    warning: 0xf59e0b,     // 앰버 (부족 주의)
    selected: 0xef4444,    // 선택된 구역 레드 하이라이트
    wall: 0x94a3b8,        // 건물 외벽 및 격벽
    floorPlate: 0xf8fafc   // 건물 바닥판
};

function syncThemeColorTokens() {
    if (isLightGlassTheme()) {
        COLORS.normal = 0x64748b;
        COLORS.normalEven = 0x475569;
        COLORS.wall = 0x94a3b8;
        COLORS.floorPlate = 0xf8fafc;
    } else {
        COLORS.normal = 0x94a3b8;
        COLORS.normalEven = 0x7c8ea6;
        COLORS.wall = 0x334155;
        COLORS.floorPlate = 0x1e293b;
    }
}
syncThemeColorTokens();

function dispose3dObjectList(list) {
    (list || []).forEach(obj => {
        if (!obj) return;
        if (obj.parent) obj.parent.remove(obj);
        if (typeof obj.traverse === 'function') {
            obj.traverse(child => {
                if (child.geometry) child.geometry.dispose();
                if (child.material) {
                    if (Array.isArray(child.material)) {
                        child.material.forEach(m => { if (m.map) m.map.dispose(); m.dispose(); });
                    } else {
                        if (child.material.map) child.material.map.dispose();
                        child.material.dispose();
                    }
                }
            });
        }
    });
}

function apply3dTheme(theme) {
    const valid = theme === 'dark-glass' ? 'dark-glass' : 'light-glass';
    document.documentElement.setAttribute('data-theme', valid);
    syncThemeColorTokens();

    if (typeof scene === 'undefined' || !scene) return;
    const isLight = valid !== 'dark-glass';
    const bgHex = isLight ? 0xeef2f7 : 0x0e1014;
    scene.background = new THREE.Color(bgHex);
    scene.fog = new THREE.FogExp2(bgHex, isLight ? 0.0052 : 0.0082);

    if (sceneAmbientLight) sceneAmbientLight.intensity = isLight ? 0.88 : 0.65;
    if (sceneDirLight) sceneDirLight.intensity = isLight ? 0.72 : 0.85;

    // 건축 구조물 & 3D 라벨을 새 테마에 맞춰 즉시 재생성
    dispose3dObjectList(archSceneObjects);
    dispose3dObjectList(archFloorObjects);
    archSceneObjects = [];
    archFloorObjects = [];
    createFactoryArchitecture();

    // 랙 블록 색상 및 라벨 스프라이트 갱신
    rebuildAllBlocks3D();
    if (selectedBlockId) {
        applySelectionHighlight(selectedBlockId, selectedTier);
    }
}

// 2층 Mezzanine을 1층 Ground 뒤쪽(-Z)으로 이동해 1층 랙 클릭 간섭 방지
const MEZZANINE_Z_OFFSET = -10.5;

function getBlockWorldPos(b) {
    return {
        x: b.pos.x,
        y: b.pos.y,
        z: b.pos.z + (b.floor === 'MEZZANINE' ? MEZZANINE_Z_OFFSET : 0)
    };
}

function init3D() {
    const container = document.getElementById('canvas-container');
    const width = container.clientWidth;
    const height = container.clientHeight;

    const isLight = isLightGlassTheme();
    syncThemeColorTokens();
    const bgHex = isLight ? 0xeef2f7 : 0x0e1014;

    scene = new THREE.Scene();
    scene.background = new THREE.Color(bgHex);
    scene.fog = new THREE.FogExp2(bgHex, isLight ? 0.0052 : 0.0082);

    // 카메라 (도면과 유사한 전체 조감도 시점으로 시작)
    camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 1000);
    camera.position.set(0, 38, 44);

    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    controls = new THREE.OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.enableRotate = false; // 회전 비활성화 (이동과 줌만 사용)
    controls.enablePan = true;
    controls.screenSpacePanning = false; // 바닥 평면(X, Z) 기준으로 이동
    controls.mouseButtons = {
        LEFT: THREE.MOUSE.PAN,
        MIDDLE: THREE.MOUSE.DOLLY,
        RIGHT: THREE.MOUSE.PAN
    };
    controls.touches = {
        ONE: THREE.TOUCH.PAN,
        TWO: THREE.TOUCH.DOLLY_PAN
    };
    controls.maxPolarAngle = Math.PI / 2 - 0.05;
    controls.minDistance = 10;
    controls.maxDistance = 95;

    // 3D 기즈모(TransformControls) 초기화 - 랙 드래그 이동용
    transformControl = new THREE.TransformControls(camera, renderer.domElement);
    transformControl.setMode('translate');
    transformControl.showY = false; // 바닥 평면(X, Z)에서만 이동하도록 제한
    transformControl.setTranslationSnap(0.5); // 기본 0.5 단위 스냅
    scene.add(transformControl);

    // 기즈모 드래그 시 카메라 회전 일시 중지 및 드래그 종료 시 자동 저장
    transformControl.addEventListener('dragging-changed', (event) => {
        controls.enabled = !event.value;
        if (!event.value) {
            if (typeof pendingRemoteBlocks !== 'undefined' && pendingRemoteBlocks) {
                const queued = pendingRemoteBlocks;
                pendingRemoteBlocks = null;
                applyRemoteBlocksFromCloud(queued, null, true);
            } else {
                saveFactoryData();
            }
        }
    });
    transformControl.addEventListener('objectChange', () => {
        syncInputsFromGizmo();
    });

    // 조명 설정
    sceneAmbientLight = new THREE.AmbientLight(0xffffff, isLight ? 0.88 : 0.65);
    scene.add(sceneAmbientLight);

    sceneDirLight = new THREE.DirectionalLight(0xffffff, isLight ? 0.72 : 0.85);
    sceneDirLight.position.set(20, 50, 30);
    sceneDirLight.castShadow = true;
    sceneDirLight.shadow.mapSize.width = 2048;
    sceneDirLight.shadow.mapSize.height = 2048;
    const d = 40;
    sceneDirLight.shadow.camera.left = -d;
    sceneDirLight.shadow.camera.right = d;
    sceneDirLight.shadow.camera.top = d;
    sceneDirLight.shadow.camera.bottom = -d;
    scene.add(sceneDirLight);

    // 층별 그룹 생성
    floorGroups.GROUND = new THREE.Group();
    floorGroups.MEZZANINE = new THREE.Group();
    floorGroups.MEZZANINE.position.z = MEZZANINE_Z_OFFSET;
    scene.add(floorGroups.GROUND);
    scene.add(floorGroups.MEZZANINE);

    // 공장 건축 구조물 (Fac C, Fac A, Fac B 외벽 및 중층 바닥) 생성
    createFactoryArchitecture();

    // 도면의 각 랙 및 야드 블록 생성
    createInventoryBlocks();

    raycaster = new THREE.Raycaster();
    mouse = new THREE.Vector2();

    window.addEventListener('resize', onWindowResize);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    container.addEventListener('dragover', onCanvasDragOver);
    container.addEventListener('dragleave', onCanvasDragLeave);
    container.addEventListener('drop', onCanvasDrop);

    // 초기 진입 시 첫 번째 구역(또는 C-1F-A1) 하이라이트
    setTimeout(() => {
        if (factoryBlocksData.length > 0) {
            const defaultBlock = factoryBlocksData.find(b => b.id === "C-1F-A1") || factoryBlocksData[0];
            selectBlock(defaultBlock.id, false, null);
        }
    }, 300);

    animate();
}

/**
 * 도면의 3개 동(Fac C, Fac A, Fac B) 건축 구조와 Mezzanine(2층) 구조 생성
 */
function createFactoryArchitecture() {
    const isLight = isLightGlassTheme();

    // 전체 대지 바닥 (뒤쪽 Mezzanine 영역 포함 확장)
    const baseGround = new THREE.Mesh(
        new THREE.PlaneGeometry(72, 56),
        new THREE.MeshStandardMaterial({ color: isLight ? 0xe4eaf3 : 0x151921, roughness: 0.92 })
    );
    baseGround.rotation.x = -Math.PI / 2;
    baseGround.position.set(0, -0.05, 1);
    baseGround.receiveShadow = true;
    scene.add(baseGround);
    archSceneObjects.push(baseGround);

    const gridColor = isLight ? 0xcbd5e1 : 0x222938;
    const grid = new THREE.GridHelper(72, 36, gridColor, gridColor);
    grid.position.set(0, -0.02, 1);
    scene.add(grid);
    archSceneObjects.push(grid);

    // 3개 동 정의 (좌: Fac C, 중: Fac A, 우: Fac B)
    const facilities = [
        { name: "Fac C", x: -18.5, w: 15, d: 13 },
        { name: "Fac A", x: -1.5,  w: 15, d: 13 },
        { name: "Fac B", x: 17.5,  w: 16, d: 13 }
    ];

    facilities.forEach(fac => {
        // 1. Ground (1층) 건물 바닥 & 낮은 외벽 프레임
        buildFacilityShell(floorGroups.GROUND, fac.x, 0, 3.5, fac.w, fac.d, 2.6, false);

        // 건물 전면 앞쪽 3D 간판 (Fac C, Fac A, Fac B)
        const titleSprite = createTextSprite(fac.name.toUpperCase(), isLight ? "#0f172a" : "#f4f6fa", 46);
        titleSprite.position.set(fac.x, 1.2, 21.5);
        scene.add(titleSprite);
        archSceneObjects.push(titleSprite);

        // 2. Mezzanine (2층 중층) 반투명 슬래브 및 외벽 프레임
        buildFacilityShell(floorGroups.MEZZANINE, fac.x, 6.5, 3.5, fac.w, fac.d, 2.2, true);
    });

    // 좌측 층수 표기 라벨 (GROUND / MEZZANINE)
    const gLabel = createTextSprite("GROUND (1F)", isLight ? "#0284c7" : "#38bdf8", 32);
    gLabel.position.set(-30, 1.5, 3.5);
    floorGroups.GROUND.add(gLabel);
    archFloorObjects.push(gLabel);

    const mLabel = createTextSprite("MEZZANINE (2F)", isLight ? "#4f46e5" : "#818cf8", 32);
    mLabel.position.set(-30, 7.5, 3.5);
    floorGroups.MEZZANINE.add(mLabel);
    archFloorObjects.push(mLabel);
}

/**
 * 각 공장 동(Fac)의 바닥판, 중앙 격벽, 테두리 외벽을 도면처럼 생성
 */
function buildFacilityShell(parentGroup, cx, cy, cz, w, d, wallH, isMezzanine) {
    const isLight = isLightGlassTheme();
    const slabGeo = new THREE.BoxGeometry(w, 0.2, d);
    const slabMat = new THREE.MeshStandardMaterial({
        color: isLight ? (isMezzanine ? 0xe0e7ff : 0xf8fafc) : 0x1e293b,
        transparent: isMezzanine,
        opacity: isMezzanine ? (isLight ? 0.5 : 0.55) : 0.96,
        roughness: 0.85
    });
    const slab = new THREE.Mesh(slabGeo, slabMat);
    slab.position.set(cx, cy, cz);
    slab.receiveShadow = true;
    parentGroup.add(slab);
    archFloorObjects.push(slab);

    const edges = new THREE.EdgesGeometry(slabGeo);
    const line = new THREE.LineSegments(edges, new THREE.LineBasicMaterial({
        color: isMezzanine ? 0x6366f1 : (isLight ? 0x94a3b8 : 0x475569)
    }));
    line.position.copy(slab.position);
    parentGroup.add(line);
    archFloorObjects.push(line);

    const wallMat = new THREE.MeshStandardMaterial({
        color: isMezzanine ? (isLight ? 0x818cf8 : 0x4338ca) : (isLight ? 0x94a3b8 : 0x334155),
        transparent: true,
        opacity: isMezzanine ? (isLight ? 0.22 : 0.25) : (isLight ? 0.28 : 0.45),
        side: THREE.DoubleSide
    });

    const backWall = new THREE.Mesh(new THREE.BoxGeometry(w, wallH, 0.15), wallMat);
    backWall.position.set(cx, cy + wallH / 2, cz - d / 2);
    parentGroup.add(backWall);
    archFloorObjects.push(backWall);

    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.15, wallH, d), wallMat);
    leftWall.position.set(cx - w / 2, cy + wallH / 2, cz);
    parentGroup.add(leftWall);
    archFloorObjects.push(leftWall);

    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.15, wallH, d), wallMat);
    rightWall.position.set(cx + w / 2, cy + wallH / 2, cz);
    parentGroup.add(rightWall);
    archFloorObjects.push(rightWall);

    const midWall = new THREE.Mesh(new THREE.BoxGeometry(0.15, wallH * 0.85, d), wallMat);
    midWall.position.set(cx - 0.5, cy + (wallH * 0.85) / 2, cz);
    parentGroup.add(midWall);
    archFloorObjects.push(midWall);
}

/**
 * 단일 랙 블록 3D 그룹 생성 및 등록
 */
function buildSingleBlockGroup(data) {
    const targetGroup = data.floor === "GROUND" ? floorGroups.GROUND : floorGroups.MEZZANINE;
    const blockGroup = new THREE.Group();
    data.pos.y = data.floor === "MEZZANINE" ? 6.5 : 0;
    blockGroup.position.set(data.pos.x, data.pos.y, data.pos.z);

    recalculateBlockStatus(data);
    const initColor = data.status === 'warning' ? COLORS.warning : COLORS.normal;
    const tierCount = Math.max(1, parseInt(data.tiers) || 1);
    data.tiers = tierCount;

    const gap = tierCount > 1 ? 0.08 : 0;
    const singleTierH = Math.max(0.15, (data.size.h - gap * (tierCount - 1)) / tierCount);

    for (let t = 1; t <= tierCount; t++) {
        const boxGeo = new THREE.BoxGeometry(data.size.w, singleTierH, data.size.d);
        const tierColor = (tierCount > 1 && t % 2 === 0 && data.status !== 'warning') ? COLORS.normalEven : initColor;

        const boxMat = new THREE.MeshStandardMaterial({
            color: tierColor,
            emissive: 0x000000,
            emissiveIntensity: 0,
            roughness: 0.4,
            metalness: 0.2
        });

        const mesh = new THREE.Mesh(boxGeo, boxMat);
        const yOffset = 0.1 + (t - 1) * (singleTierH + gap) + singleTierH / 2;
        mesh.position.y = yOffset;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.userData = {
            blockData: data,
            parentGroup: blockGroup,
            tier: tierCount > 1 ? t : 1
        };
        blockGroup.add(mesh);
        interactiveMeshes.push(mesh);

        const edges = new THREE.EdgesGeometry(boxGeo);
        const edgeLine = new THREE.LineSegments(edges, new THREE.LineBasicMaterial({ color: 0x0f172a, linewidth: 2 }));
        edgeLine.position.copy(mesh.position);
        edgeLine.name = `edgeLine_${t}`;
        blockGroup.add(edgeLine);
    }

    const labelSprite = createTextSprite(data.codeLabel, isLightGlassTheme() ? "#0f172a" : "#ffffff", 26);
    labelSprite.position.set(0, data.size.h + 0.9, 0);
    labelSprite.name = "labelSprite";
    blockGroup.add(labelSprite);

    targetGroup.add(blockGroup);
    blockGroupsMap[data.id] = blockGroup;
    return blockGroup;
}

/**
 * 전체 인벤토리 랙 3D 생성
 */
function createInventoryBlocks() {
    factoryBlocksData.forEach(data => {
        buildSingleBlockGroup(data);
    });
}

/**
 * 특정 랙(blockId)의 3D 메쉬를 제거하고 최신 데이터로 재생성 (단수 추가/삭제, 크기/층 변경 시 사용)
 */
function rebuildSingleBlock3D(blockId) {
    const oldGroup = blockGroupsMap[blockId];
    if (oldGroup) {
        if (transformControl.object === oldGroup) {
            transformControl.detach();
        }
        if (oldGroup.parent) {
            oldGroup.parent.remove(oldGroup);
        }
        oldGroup.traverse(obj => {
            if (obj.geometry) obj.geometry.dispose();
            if (obj.material) {
                if (obj.material.map) obj.material.map.dispose();
                obj.material.dispose();
            }
        });
        delete blockGroupsMap[blockId];
    }
    interactiveMeshes = interactiveMeshes.filter(m => m.userData.blockData.id !== blockId);

    const data = factoryBlocksData.find(b => b.id === blockId);
    if (data) {
        const newGroup = buildSingleBlockGroup(data);
        applySelectionHighlight(selectedBlockId, selectedTier);
        if (isEditMode && selectedBlockId === blockId) {
            transformControl.attach(newGroup);
        }
    }
}

/**
 * 모든 랙 3D 메쉬 초기화 후 재생성
 */
function rebuildAllBlocks3D() {
    transformControl.detach();
    Object.keys(blockGroupsMap).forEach(id => {
        const grp = blockGroupsMap[id];
        if (grp && grp.parent) grp.parent.remove(grp);
        if (grp) {
            grp.traverse(obj => {
                if (obj.geometry) obj.geometry.dispose();
                if (obj.material) {
                    if (obj.material.map) obj.material.map.dispose();
                    obj.material.dispose();
                }
            });
        }
    });
    blockGroupsMap = {};
    interactiveMeshes = [];
    createInventoryBlocks();
}

function createTextSprite(text, color = "#ffffff", fontSize = 26) {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    canvas.width = 512;
    canvas.height = 128;

    const isLight = isLightGlassTheme();
    ctx.font = `bold ${fontSize}px 'Pretendard', 'Inter', 'Noto Sans KR', sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (isLight) {
        ctx.lineWidth = 6;
        ctx.strokeStyle = "rgba(255, 255, 255, 0.92)";
        ctx.strokeText(text, canvas.width / 2, canvas.height / 2);
        ctx.shadowColor = "rgba(15, 23, 42, 0.16)";
        ctx.shadowBlur = 4;
    } else {
        ctx.shadowColor = "rgba(0, 0, 0, 0.85)";
        ctx.shadowBlur = 8;
    }
    ctx.fillStyle = color;
    ctx.fillText(text, canvas.width / 2, canvas.height / 2);

    const texture = new THREE.CanvasTexture(canvas);
    const spriteMat = new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false });
    const sprite = new THREE.Sprite(spriteMat);
    sprite.scale.set(9, 2.25, 1);
    return sprite;
}

/**
 * 3. 마우스 및 터치 인터랙션
 */
function updateMouseCoords(event) {
    const rect = renderer.domElement.getBoundingClientRect();
    mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
}

function onPointerMove(event) {
    updateMouseCoords(event);
    raycaster.setFromCamera(mouse, camera);

    const visibleMeshes = interactiveMeshes.filter(m => m.parent && m.parent.parent && m.parent.parent.visible);
    const intersects = raycaster.intersectObjects(visibleMeshes);
    const tooltip = document.getElementById('hover-tooltip');

    if (intersects.length > 0) {
        const hit = intersects[0].object.userData;
        const data = hit.blockData;
        document.body.style.cursor = 'pointer';

        const isMultiTier = (data.tiers || 1) > 1;
        const tierText = (isMultiTier && hit.tier) ? ` • ${formatTier(hit.tier)}` : '';
        const matchingProfiles = (isMultiTier && hit.tier)
            ? data.profiles.filter(p => (p.tier || 1) === hit.tier)
            : data.profiles;

        document.getElementById('tooltip-title').textContent = `${data.codeLabel}${tierText}`;
        document.getElementById('tooltip-desc').textContent = currentLang === 'en'
            ? `${data.name} (${matchingProfiles.length} profiles stored)`
            : `${data.name} (${matchingProfiles.length}종 프로파일 적재)`;
        tooltip.style.left = `${event.clientX + 15}px`;
        tooltip.style.top = `${event.clientY + 15}px`;
        tooltip.classList.remove('hidden');
    } else {
        document.body.style.cursor = 'default';
        tooltip.classList.add('hidden');
    }
}

let pointerDownPos = { x: 0, y: 0 };
let draggedProfileTransfer = null; // { blockId, profileIdx }
let dragDropHoverTarget = null;    // { blockId, tier }

function findRackHitFromClientPos(clientX, clientY) {
    if (!renderer || !camera || !raycaster) return null;
    const rect = renderer.domElement.getBoundingClientRect();
    if (clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom) {
        return null;
    }
    mouse.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    mouse.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(mouse, camera);
    const visibleMeshes = interactiveMeshes.filter(m => m.parent && m.parent.parent && m.parent.parent.visible);
    const intersects = raycaster.intersectObjects(visibleMeshes);
    return intersects.length > 0 ? intersects[0].object.userData : null;
}
function clearCanvasDragDropState() {
    if (dragDropHoverTarget) {
        dragDropHoverTarget = null;
        applySelectionHighlight(selectedBlockId, selectedTier);
    }
    const tooltip = document.getElementById('hover-tooltip');
    if (tooltip) tooltip.classList.add('hidden');
}

function applyDragDropTargetHighlight(targetBlockId, targetTier) {
    applySelectionHighlight(selectedBlockId, selectedTier);
    interactiveMeshes.forEach(mesh => {
        const bData = mesh.userData.blockData;
        if (bData.id !== targetBlockId) return;
        const mTier = mesh.userData.tier;
        if ((bData.tiers || 1) > 1 && targetTier && mTier !== null) {
            if (mTier === targetTier) {
                mesh.material.color.setHex(0x10b981);
                mesh.material.emissive.setHex(0x10b981);
                mesh.material.emissiveIntensity = 0.65;
            } else {
                mesh.material.color.setHex(0x6ee7b7);
                mesh.material.emissive.setHex(0x10b981);
                mesh.material.emissiveIntensity = 0.22;
            }
        } else {
            mesh.material.color.setHex(0x10b981);
            mesh.material.emissive.setHex(0x10b981);
            mesh.material.emissiveIntensity = 0.55;
        }
    });
}

function onCanvasDragOver(event) {
    if (currentPage !== 'map' || !draggedProfileTransfer) return;
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';

    const hit = findRackHitFromClientPos(event.clientX, event.clientY);
    const tooltip = document.getElementById('hover-tooltip');
    if (!hit) {
        clearCanvasDragDropState();
        return;
    }

    const targetData = hit.blockData;
    const targetTier = ((targetData.tiers || 1) > 1 && hit.tier) ? hit.tier : 1;
    if (!dragDropHoverTarget || dragDropHoverTarget.blockId !== targetData.id || dragDropHoverTarget.tier !== targetTier) {
        dragDropHoverTarget = { blockId: targetData.id, tier: targetTier };
        applyDragDropTargetHighlight(targetData.id, targetTier);
    }

    const srcBlock = factoryBlocksData.find(b => b.id === draggedProfileTransfer.blockId);
    const srcItem = srcBlock && srcBlock.profiles[draggedProfileTransfer.profileIdx];
    const srcCat = srcItem ? getCatalogItemByCode(srcItem.code) : null;
    const srcLabel = srcItem ? ((srcCat ? formatProfileEnglishName(srcCat) : srcItem.name) || srcItem.code) : '';
    const tierSuffix = (targetData.tiers || 1) > 1 ? ` · ${formatTier(targetTier)}` : '';

    if (tooltip) {
        document.getElementById('tooltip-title').textContent = `${currentLang === 'en' ? 'Move to' : '이동 대상'}: ${targetData.codeLabel}${tierSuffix}`;
        document.getElementById('tooltip-desc').textContent = srcItem
            ? `${srcLabel} (${Number(srcItem.qty || 0).toLocaleString()} EA)`
            : targetData.name;
        tooltip.style.left = `${event.clientX + 16}px`;
        tooltip.style.top = `${event.clientY + 16}px`;
        tooltip.classList.remove('hidden');
    }
}

function onCanvasDragLeave(event) {
    if (!draggedProfileTransfer) return;
    const container = document.getElementById('canvas-container');
    if (container && event.relatedTarget && container.contains(event.relatedTarget)) return;
    clearCanvasDragDropState();
}

function onCanvasDrop(event) {
    if (currentPage !== 'map') return;
    let payload = draggedProfileTransfer;
    if (!payload && event.dataTransfer) {
        try {
            const raw = event.dataTransfer.getData('text/plain');
            if (raw) payload = JSON.parse(raw);
        } catch (_) {}
    }
    if (!payload || !payload.blockId || payload.profileIdx === undefined) {
        clearCanvasDragDropState();
        return;
    }

    event.preventDefault();
    const hit = findRackHitFromClientPos(event.clientX, event.clientY);
    clearCanvasDragDropState();
    draggedProfileTransfer = null;
    if (!hit) return;

    const targetData = hit.blockData;
    const targetTier = ((targetData.tiers || 1) > 1 && hit.tier) ? hit.tier : 1;
    const srcBlock = factoryBlocksData.find(b => b.id === payload.blockId);
    const srcItem = srcBlock && srcBlock.profiles[payload.profileIdx];
    if (!srcBlock || !srcItem) return;

    if (srcBlock.id === targetData.id && (srcItem.tier || 1) === targetTier) {
        showToast(currentLang === 'en'
            ? 'Same rack and level as current location. Drop onto another rack or level.'
            : '현재 적재된 랙/단과 동일한 위치입니다. 다른 랙이나 단에 놓아주세요.');
        return;
    }

    openMoveProfileModal(payload.blockId, payload.profileIdx, targetData.id, targetTier);
}
function onPointerDown(event) {
    pointerDownPos = { x: event.clientX, y: event.clientY };
    
    const onPointerUp = (upEvent) => {
        const dist = Math.hypot(upEvent.clientX - pointerDownPos.x, upEvent.clientY - pointerDownPos.y);
        if (dist < 6) {
            updateMouseCoords(upEvent);
            raycaster.setFromCamera(mouse, camera);
            const visibleMeshes = interactiveMeshes.filter(m => m.parent && m.parent.parent && m.parent.parent.visible);
            const intersects = raycaster.intersectObjects(visibleMeshes);
            if (intersects.length > 0) {
                const hit = intersects[0].object.userData;
                const isMultiTier = (hit.blockData.tiers || 1) > 1;

                if (currentPage === 'inventory') {
                    const hitTier = isMultiTier ? hit.tier : null;
                    previewSingleRackInInventory(hit.blockData.id, hitTier);
                    return;
                }

                let targetTier = null;
                // 이미 선택된 다단 랙을 다시 클릭한 경우에만 특정 단(Tier) 선택/해제 토글
                if (hit.blockData.id === selectedBlockId && isMultiTier) {
                    targetTier = (selectedTier === hit.tier) ? null : hit.tier;
                }
                selectBlock(hit.blockData.id, true, targetTier);
            }
        }
        window.removeEventListener('pointerup', onPointerUp);
    };
    window.addEventListener('pointerup', onPointerUp);
}

/**
 * 4. 블록 및 특정 단(Tier) 선택 시 하이라이트 + 카메라 포커싱 + 우측 패널 업데이트
 */
function applySelectionHighlight(blockId, tier = null) {
    let selectedGroup = null;
    interactiveMeshes.forEach(mesh => {
        const bData = mesh.userData.blockData;
        const mTier = mesh.userData.tier;

        if (bData.id === blockId) {
            selectedGroup = mesh.userData.parentGroup;
            if (tier !== null && (bData.tiers || 1) > 1 && mTier !== null) {
                if (mTier === tier) {
                    mesh.material.color.setHex(COLORS.selected);
                    mesh.material.emissive.setHex(COLORS.selected);
                    mesh.material.emissiveIntensity = 0.55;
                } else {
                    mesh.material.color.setHex(0xfca5a5);
                    mesh.material.emissive.setHex(COLORS.selected);
                    mesh.material.emissiveIntensity = 0.12;
                }
            } else {
                mesh.material.color.setHex(COLORS.selected);
                mesh.material.emissive.setHex(COLORS.selected);
                mesh.material.emissiveIntensity = 0.45;
            }
        } else {
            const isEvenTier = (bData.tiers || 1) > 1 && mTier % 2 === 0;
            const origColor = bData.status === 'warning' ? COLORS.warning : (isEvenTier ? COLORS.normalEven : COLORS.normal);
            mesh.material.color.setHex(origColor);
            mesh.material.emissive.setHex(0x000000);
            mesh.material.emissiveIntensity = 0;
        }
    });
    return selectedGroup;
}

function syncFloorButtonActiveState(floorMode) {
    const buttons = document.querySelectorAll('.floor-btn');
    const modeIndexMap = { ALL: 0, GROUND: 1, MEZZANINE: 2 };
    const activeIdx = modeIndexMap[floorMode];
    buttons.forEach((btn, idx) => {
        if (idx === activeIdx) {
            btn.classList.add('bg-indigo-500', 'text-white', 'font-bold');
            btn.classList.remove('text-slate-300', 'font-medium');
        } else {
            btn.classList.remove('bg-indigo-500', 'text-white', 'font-bold');
            btn.classList.add('text-slate-300', 'font-medium');
        }
    });
}

function selectBlock(blockId, moveCamera = true, tier = null) {
    selectedBlockId = blockId;
    selectedTier = tier;
    selectedProfileIndex = null;
    const data = factoryBlocksData.find(b => b.id === blockId);
    if (!data) return;

    if (data.floor === "GROUND") {
        // 1층 선택 시에도 뒤쪽 Mezzanine(2층)은 가리지 않고 유지
        if (!floorGroups.GROUND.visible) {
            floorGroups.GROUND.visible = true;
            syncFloorButtonActiveState(floorGroups.MEZZANINE.visible ? 'ALL' : 'GROUND');
        }
    } else if (data.floor === "MEZZANINE") {
        // 2층 선택 시 아래 Ground(1층)도 유지
        floorGroups.GROUND.visible = true;
        floorGroups.MEZZANINE.visible = true;
        syncFloorButtonActiveState('ALL');
    }

    const selectedGroup = applySelectionHighlight(blockId, tier);

    if (isEditMode && selectedGroup) {
        transformControl.attach(selectedGroup);
        populateEditorInputs(data);
    } else if (selectedBlockId) {
        populateEditorInputs(data);
    }

    if (moveCamera && !isEditMode) {
        const wPos = getBlockWorldPos(data);
        if (isFloorPlanView) {
            targetCameraPos = new THREE.Vector3(wPos.x, 78, wPos.z + 0.15);
            targetControlsLookAt = new THREE.Vector3(wPos.x, 0, wPos.z);
        } else {
            targetCameraPos = new THREE.Vector3(wPos.x, wPos.y + 18, wPos.z + 20);
            targetControlsLookAt = new THREE.Vector3(wPos.x, wPos.y + 1, wPos.z);
        }
    }

    renderSidePanel(data, tier);
}

/**
 * 5. 배치 편집 모드(Layout Editor) & 좌표/크기/스냅/초기화 제어 함수들
 */
function toggleEditMode() {
    if (!isEditMode && !requireAdminAccess()) return;
    isEditMode = !isEditMode;
    const btn = document.getElementById('btn-edit-mode');
    const btnText = document.getElementById('edit-mode-text');
    const panel = document.getElementById('layout-editor-panel');

    if (isEditMode) {
        btn.classList.replace('bg-slate-800', 'bg-amber-500/20');
        btn.classList.replace('border-slate-700', 'border-amber-400');
        btnText.textContent = t('edit_on');
        btnText.classList.add('text-amber-300', 'font-bold');
        panel.classList.remove('hidden');

        if (selectedBlockId) {
            const group = blockGroupsMap[selectedBlockId];
            const data = factoryBlocksData.find(b => b.id === selectedBlockId);
            if (group && data) {
                transformControl.attach(group);
                populateEditorInputs(data);
            }
        }
        showToast(currentLang === 'en' ? "Layout Edit Mode ON: Changes auto-save." : "배치 편집 모드 활성화: 랙 이동/크기/단수 조율 내용이 자동 저장됩니다.");
    } else {
        btn.classList.replace('bg-amber-500/20', 'bg-slate-800');
        btn.classList.replace('border-amber-400', 'border-slate-700');
        btnText.textContent = t('edit_off');
        btnText.classList.remove('text-amber-300', 'font-bold');
        panel.classList.add('hidden');
        transformControl.detach();
        saveFactoryData();
        showToast(currentLang === 'en' ? "Layout saved to browser storage." : "배치 편집 완료: 변경된 위치와 크기가 브라우저에 저장되었습니다.");
    }
}

function populateEditorInputs(data) {
    if (!data) return;
    document.getElementById('editor-target-id').textContent = `${data.id}`;
    document.getElementById('edit-pos-x').value = Number(data.pos.x.toFixed(2));
    document.getElementById('edit-pos-z').value = Number(data.pos.z.toFixed(2));
    document.getElementById('edit-size-w').value = Number(data.size.w.toFixed(2));
    document.getElementById('edit-size-d').value = Number(data.size.d.toFixed(2));
    document.getElementById('edit-size-h').value = Number(data.size.h.toFixed(2));
    document.getElementById('edit-tier-count').textContent = formatTier(data.tiers || 1);
}

function syncInputsFromGizmo() {
    if (!transformControl.object || !selectedBlockId) return;
    const data = factoryBlocksData.find(b => b.id === selectedBlockId);
    if (!data) return;

    data.pos.x = Number(transformControl.object.position.x.toFixed(2));
    data.pos.z = Number(transformControl.object.position.z.toFixed(2));
    populateEditorInputs(data);
    saveFactoryData();
}

function updateBlockFromInputs() {
    if (!selectedBlockId) return;
    const data = factoryBlocksData.find(b => b.id === selectedBlockId);
    const blockMeshes = interactiveMeshes.filter(m => m.userData.blockData.id === selectedBlockId);
    if (!data || blockMeshes.length === 0) return;

    const newX = parseFloat(document.getElementById('edit-pos-x').value) || 0;
    const newZ = parseFloat(document.getElementById('edit-pos-z').value) || 0;
    const newW = Math.max(0.5, parseFloat(document.getElementById('edit-size-w').value) || 1);
    const newD = Math.max(0.5, parseFloat(document.getElementById('edit-size-d').value) || 1);
    const newH = Math.max(0.5, parseFloat(document.getElementById('edit-size-h').value) || 1.5);

    data.pos.x = newX;
    data.pos.z = newZ;
    data.size.w = newW;
    data.size.d = newD;
    data.size.h = newH;

    const group = blockGroupsMap[selectedBlockId];
    if (group) {
        group.position.set(newX, data.pos.y, newZ);

        const tierCount = data.tiers || 1;
        const gap = tierCount > 1 ? 0.08 : 0;
        const singleTierH = Math.max(0.15, (data.size.h - gap * (tierCount - 1)) / tierCount);

        blockMeshes.forEach((mesh, idx) => {
            const t = idx + 1;
            mesh.geometry.dispose();
            const newGeo = new THREE.BoxGeometry(newW, singleTierH, newD);
            mesh.geometry = newGeo;
            const yOffset = 0.1 + (t - 1) * (singleTierH + gap) + singleTierH / 2;
            mesh.position.y = yOffset;

            const edgeLine = group.getObjectByName(`edgeLine_${t}`);
            if (edgeLine) {
                edgeLine.geometry.dispose();
                edgeLine.geometry = new THREE.EdgesGeometry(newGeo);
                edgeLine.position.copy(mesh.position);
            }
        });

        const labelSprite = group.getObjectByName("labelSprite");
        if (labelSprite) {
            labelSprite.position.set(0, data.size.h + 0.9, 0);
        }
    }

    saveFactoryData();
}

function toggleGridSnap() {
    const snapChecked = document.getElementById('edit-snap-grid').checked;
    transformControl.setTranslationSnap(snapChecked ? 0.5 : null);
    showToast(snapChecked ? "0.5m 격자 스냅이 켜졌습니다." : "격자 스냅이 해제되어 자유 이동합니다.");
}

function exportLayoutCoordinates() {
    const jsonStr = JSON.stringify(factoryBlocksData, null, 2);
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(jsonStr).then(() => {
            showToast("전체 랙 배치 및 재고 JSON 데이터가 클립보드에 복사되었습니다.");
        }).catch(() => {
            showToast("클립보드 복사에 실패했습니다.");
        });
    } else {
        showToast("데이터가 브라우저 저장소에 이미 저장되어 있습니다.");
    }
}

function resetToDefaultData() {
    openConfirmModal(
        "초기 데이터로 복원",
        "조정한 모든 랙 위치/크기, 추가된 랙/단수 및 품목 데이터를 초기 상태로 되돌리시겠습니까?",
        () => {
            localStorage.removeItem(STORAGE_KEY);
            factoryBlocksData = loadFactoryData();
            rebuildAllBlocks3D();
            if (factoryBlocksData.length > 0) {
                selectBlock(factoryBlocksData[0].id, false, null);
            }
            saveFactoryData(true);
            showToast("모든 데이터가 초기 도면 상태로 복원되었습니다.");
        }
    );
}

/**
 * 6. 랙 다단(Tier) 추가/삭제 및 랙(Rack) 추가/수정/삭제 기능
 */
function changeSelectedRackTiers(delta) {
    if (!selectedBlockId) {
        showToast("먼저 3D 맵에서 랙을 선택해주세요.");
        return;
    }
    const data = factoryBlocksData.find(b => b.id === selectedBlockId);
    if (!data) return;

    const currentTiers = data.tiers || 1;
    const nextTiers = currentTiers + delta;

    if (nextTiers < 1) {
        showToast("최소 1단 이하로는 줄일 수 없습니다.");
        return;
    }
    if (nextTiers > 10) {
        showToast("최대 10단까지 추가할 수 있습니다.");
        return;
    }

    if (delta > 0) {
        // 1단 -> 다단으로 전환 시 기존 품목들의 tier가 없으면 1단으로 지정
        data.profiles.forEach(p => {
            if (!p.tier) p.tier = 1;
        });
        data.tiers = nextTiers;
        // 단 추가 시 높이가 너무 낮으면 자연스럽게 높이 확장
        if (data.size.h < nextTiers * 0.65) {
            data.size.h = Number((nextTiers * 0.7).toFixed(2));
        }
        rebuildSingleBlock3D(data.id);
        populateEditorInputs(data);
        renderSidePanel(data, selectedTier);
        saveFactoryData();
        showToast(`[${data.codeLabel}] 랙이 ${nextTiers}단 구조로 확장되었습니다.`);
    } else {
        // 최상단(currentTiers) 삭제 시 해당 단에 품목이 있는지 확인
        const itemsOnTopTier = data.profiles.filter(p => (p.tier || 1) === currentTiers);
        const applyTierRemoval = () => {
            itemsOnTopTier.forEach(p => {
                p.tier = nextTiers;
                p.layer = `${nextTiers}단`;
            });
            data.tiers = nextTiers;
            if (selectedTier && selectedTier > nextTiers) {
                selectedTier = nextTiers > 1 ? nextTiers : null;
            }
            if (nextTiers === 1) {
                selectedTier = null;
            }
            rebuildSingleBlock3D(data.id);
            populateEditorInputs(data);
            renderSidePanel(data, selectedTier);
            saveFactoryData();
            showToast(`[${data.codeLabel}] 랙이 ${nextTiers}단 구조로 변경되었습니다.`);
        };

        if (itemsOnTopTier.length > 0) {
            openConfirmModal(
                `${currentTiers}단 삭제 확인`,
                `삭제하려는 ${currentTiers}단에 ${itemsOnTopTier.length}종의 품목이 적재되어 있습니다. 단을 삭제하고 해당 품목들을 ${nextTiers}단으로 자동 이동할까요?`,
                applyTierRemoval
            );
        } else {
            applyTierRemoval();
        }
    }
}

function autoSuggestRackCode() {
    if (rackModalMode !== 'add') return;
    const fac = document.getElementById('rack-form-fac').value;
    const floor = document.getElementById('rack-form-floor').value;
    const facPrefix = fac.replace('Fac ', '').trim(); // C, A, B
    const floorCode = floor === 'GROUND' ? '1F' : '2F';
    const prefix = `${facPrefix}-${floorCode}-`;

    const existingCount = factoryBlocksData.filter(b => b.id.startsWith(prefix)).length;
    const nextChar = String.fromCharCode(65 + (existingCount % 26)); // A, B, C, D, E...
    const suggestedCode = `${prefix}${nextChar}1`;

    document.getElementById('rack-form-code').value = suggestedCode;
    document.getElementById('rack-form-name').value = `${suggestedCode} (신규 다단 프로파일 랙)`;
    document.getElementById('rack-form-desc').value = `${fac} 구역 • ${floorCode} 층 • ${nextChar}1 랙`;

    // 동별 기본 X 좌표 제안
    const defaultXMap = { "Fac C": -14.5, "Fac A": 0.5, "Fac B": 14.5 };
    document.getElementById('rack-form-x').value = defaultXMap[fac] ?? 0;
    document.getElementById('rack-form-z').value = 3.5;
}

function openRackModal(mode) {
    if (mode === 'add' && !requireAdminAccess()) return;
    rackModalMode = mode;
    const modal = document.getElementById('rack-modal');
    const titleEl = document.getElementById('rack-modal-title');
    const codeInput = document.getElementById('rack-form-code');

    if (mode === 'edit') {
        if (!selectedBlockId) {
            showToast("수정할 랙을 먼저 선택해주세요.");
            return;
        }
        const data = factoryBlocksData.find(b => b.id === selectedBlockId);
        if (!data) return;

        titleEl.innerHTML = `<i class="fa-solid fa-pen-to-square text-sky-400"></i> 랙(${data.codeLabel}) 정보 수정`;
        document.getElementById('rack-form-fac').value = data.fac || "Fac C";
        document.getElementById('rack-form-floor').value = data.floor || "GROUND";
        codeInput.value = data.codeLabel;
        document.getElementById('rack-form-tiers').value = data.tiers || 1;
        document.getElementById('rack-form-name').value = data.name || "";
        document.getElementById('rack-form-desc').value = data.desc || "";
        document.getElementById('rack-form-w').value = data.size.w;
        document.getElementById('rack-form-d').value = data.size.d;
        document.getElementById('rack-form-h').value = data.size.h;
        document.getElementById('rack-form-x').value = data.pos.x;
        document.getElementById('rack-form-z').value = data.pos.z;
    } else {
        titleEl.innerHTML = `<i class="fa-solid fa-warehouse text-sky-400"></i> 새 랙(구역) 추가`;
        const curData = selectedBlockId ? factoryBlocksData.find(b => b.id === selectedBlockId) : null;
        document.getElementById('rack-form-fac').value = curData ? curData.fac : "Fac C";
        document.getElementById('rack-form-floor').value = curData ? curData.floor : "GROUND";
        document.getElementById('rack-form-tiers').value = 4;
        document.getElementById('rack-form-w').value = 2.0;
        document.getElementById('rack-form-d').value = 8.0;
        document.getElementById('rack-form-h').value = 2.8;
        autoSuggestRackCode();
    }

    modal.classList.remove('hidden');
}

function closeRackModal() {
    document.getElementById('rack-modal').classList.add('hidden');
}

function saveRackModal() {
    const fac = document.getElementById('rack-form-fac').value;
    const floor = document.getElementById('rack-form-floor').value;
    const code = document.getElementById('rack-form-code').value.trim();
    const tiers = Math.min(10, Math.max(1, parseInt(document.getElementById('rack-form-tiers').value) || 1));
    const name = document.getElementById('rack-form-name').value.trim() || `${code} 랙`;
    const desc = document.getElementById('rack-form-desc').value.trim() || `${fac} 구역 • ${floor === 'GROUND' ? '1F' : '2F'} 층`;
    const w = Math.max(0.5, parseFloat(document.getElementById('rack-form-w').value) || 2.0);
    const d = Math.max(0.5, parseFloat(document.getElementById('rack-form-d').value) || 8.0);
    const h = Math.max(0.5, parseFloat(document.getElementById('rack-form-h').value) || 2.5);
    const x = parseFloat(document.getElementById('rack-form-x').value) || 0;
    const z = parseFloat(document.getElementById('rack-form-z').value) || 0;
    const y = floor === "MEZZANINE" ? 6.5 : 0;

    if (!code) {
        showToast("랙 코드(ID)를 입력해주세요.");
        return;
    }

    if (rackModalMode === 'add') {
        if (factoryBlocksData.some(b => b.id.toUpperCase() === code.toUpperCase())) {
            showToast(`이미 존재하는 랙 코드(${code})입니다.`);
            return;
        }

        const newRack = {
            id: code,
            fac,
            floor,
            codeLabel: code,
            name,
            desc,
            pos: { x, y, z },
            size: { w, h, d },
            status: "normal",
            tiers,
            profiles: []
        };

        factoryBlocksData.push(newRack);
        buildSingleBlockGroup(newRack);
        saveFactoryData();
        closeRackModal();
        selectBlock(newRack.id, true, null);
        showToast(`새 랙 [${code}] (${tiers}단)이 추가되었습니다.`);
    } else {
        const data = factoryBlocksData.find(b => b.id === selectedBlockId);
        if (!data) return;

        // 코드가 변경된 경우 중복 검사
        if (code !== data.id && factoryBlocksData.some(b => b.id.toUpperCase() === code.toUpperCase())) {
            showToast(`이미 존재하는 랙 코드(${code})입니다.`);
            return;
        }

        const oldId = data.id;
        data.id = code;
        data.codeLabel = code;
        data.fac = fac;
        data.floor = floor;
        data.name = name;
        data.desc = desc;
        data.tiers = tiers;
        data.size = { w, h, d };
        data.pos = { x, y, z };

        // 줄어든 단수보다 높은 단에 있던 품목은 최상단으로 이동
        data.profiles.forEach(p => {
            if (p.tier && p.tier > tiers) {
                p.tier = tiers;
                p.layer = `${tiers}단`;
            } else if (!p.tier) {
                p.tier = 1;
            }
        });

        // 기존 ID 메쉬 정리 후 새 ID로 재생성
        if (oldId !== code) {
            const oldGroup = blockGroupsMap[oldId];
            if (oldGroup) {
                if (transformControl.object === oldGroup) transformControl.detach();
                if (oldGroup.parent) oldGroup.parent.remove(oldGroup);
                delete blockGroupsMap[oldId];
            }
            interactiveMeshes = interactiveMeshes.filter(m => m.userData.blockData.id !== oldId && m.userData.blockData.id !== code);
            selectedBlockId = code;
        }

        rebuildSingleBlock3D(code);
        saveFactoryData();
        closeRackModal();
        selectBlock(code, false, selectedTier && selectedTier <= tiers ? selectedTier : null);
        showToast(`[${code}] 랙 정보가 수정되었습니다.`);
    }
}

function deleteSelectedRack() {
    if (!selectedBlockId) {
        showToast("삭제할 랙을 먼저 선택해주세요.");
        return;
    }
    const data = factoryBlocksData.find(b => b.id === selectedBlockId);
    if (!data) return;

    openConfirmModal(
        `랙 [${data.codeLabel}] 삭제`,
        `'${data.name}' 구역과 내부에 적재된 품목(${data.profiles.length}종)을 모두 삭제하시겠습니까?`,
        () => {
            const targetId = data.id;
            factoryBlocksData = factoryBlocksData.filter(b => b.id !== targetId);
            rebuildSingleBlock3D(targetId);
            saveFactoryData();

            if (factoryBlocksData.length > 0) {
                selectBlock(factoryBlocksData[0].id, false, null);
            } else {
                selectedBlockId = null;
                selectedTier = null;
                document.getElementById('empty-state').classList.remove('hidden');
                document.getElementById('profile-cards').classList.add('hidden');
                document.getElementById('rack-tier-selector').classList.add('hidden');
                document.getElementById('rack-action-btns').classList.add('hidden');
                document.getElementById('panel-rack-title').textContent = '구역을 선택해주세요';
                document.getElementById('summary-item-count').textContent = '0 종';
                document.getElementById('summary-total-qty').textContent = '0 EA';
            }
            showToast(`[${data.codeLabel}] 랙이 삭제되었습니다.`);
        }
    );
}

/**
 * 7. 우측 사이드 패널 렌더링 & 품목(Profile) 추가/수정/삭제/수량조절
 */
function renderSidePanel(data, activeTier = null) {
    document.getElementById('empty-state').classList.add('hidden');
    const cardsContainer = document.getElementById('profile-cards');
    cardsContainer.classList.remove('hidden');

    const actionBtns = document.getElementById('rack-action-btns');
    actionBtns.classList.remove('hidden');
    actionBtns.classList.add('flex');

    recalculateBlockStatus(data);

    const tierSuffix = activeTier ? ` • ${formatTier(activeTier)}` : '';
    document.getElementById('panel-zone-badge').textContent = `${data.codeLabel}${tierSuffix}`;
    
    const statusBadge = document.getElementById('panel-status-badge');
    if (data.status === 'normal') {
        statusBadge.textContent = t('status_normal');
        statusBadge.className = 'px-2 py-0.5 rounded-lg text-xs font-medium bg-emerald-500/20 text-emerald-400 border border-emerald-500/30';
    } else {
        statusBadge.textContent = t('status_warning');
        statusBadge.className = 'px-2 py-0.5 rounded-lg text-xs font-medium bg-amber-500/20 text-amber-400 border border-amber-500/30';
    }

    document.getElementById('panel-rack-title').textContent = data.name;
    document.getElementById('panel-rack-subtitle').textContent = data.desc;

    // 랙 단수(Tier) 관리 및 필터 탭 바 (1단 랙이라도 단 추가/품목 추가가 가능하도록 항상 표시)
    const tierSelector = document.getElementById('rack-tier-selector');
    const tierButtons = document.getElementById('tier-buttons');
    const tierCount = data.tiers || 1;
    tierSelector.classList.remove('hidden');
    document.getElementById('tier-total-badge').textContent = currentLang === 'en'
        ? `${tierCount} ${tierCount === 1 ? 'Level' : 'Levels'}`
        : `총 ${tierCount}단 구조`;
    tierButtons.innerHTML = '';

    if (tierCount > 1) {
        const allBtn = document.createElement('button');
        allBtn.textContent = `${t('floor_short_all')} (${data.profiles.length})`;
        allBtn.className = activeTier === null
            ? 'px-2.5 py-1 rounded-lg text-xs font-bold bg-rose-500 text-white shadow'
            : 'px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-800 text-slate-300 hover:bg-slate-700';
        allBtn.onclick = () => selectBlock(data.id, false, null);
        tierButtons.appendChild(allBtn);

        for (let tIdx = 1; tIdx <= tierCount; tIdx++) {
            const countInTier = data.profiles.filter(p => (p.tier || 1) === tIdx).length;
            const btn = document.createElement('button');
            btn.innerHTML = `${formatTier(tIdx)} <span class="opacity-75 text-[10px]">(${countInTier})</span>`;
            btn.className = activeTier === tIdx
                ? 'px-2.5 py-1 rounded-lg text-xs font-bold bg-rose-500 text-white shadow'
                : 'px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-800 text-slate-300 hover:bg-slate-700';
            btn.onclick = () => selectBlock(data.id, false, tIdx);
            tierButtons.appendChild(btn);
        }
    } else {
        const singleBadge = document.createElement('span');
        singleBadge.className = 'text-[11px] text-slate-400 px-1';
        singleBadge.textContent = t('single_tier_hint');
        tierButtons.appendChild(singleBadge);
    }

    // 원본 인덱스를 보존하면서 필터링
    const indexedProfiles = data.profiles
        .map((profile, idx) => ({ profile, idx }))
        .filter(item => activeTier ? (item.profile.tier || 1) === activeTier : true);

    cardsContainer.innerHTML = '';
    let totalQty = 0;

    if (indexedProfiles.length === 0) {
        cardsContainer.innerHTML = `
            <div class="p-6 text-center rounded-2xl bg-slate-800/40 border border-slate-800 text-xs text-slate-400 space-y-2">
                <p>${currentLang === 'en' ? 'No profiles stored in this level/rack.' : `${activeTier ? `해당 단(${activeTier}단)에는` : '이 랙에는'} 현재 적재된 프로파일이 없습니다.`}</p>
                <button onclick="openProfileModal('add')" class="px-3 py-1.5 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 border border-sky-500/40 font-bold transition inline-flex items-center gap-1">
                    <i class="fa-solid fa-plus"></i> ${t('btn_add_item')}
                </button>
            </div>
        `;
    }

    indexedProfiles.forEach(({ profile, idx }) => {
        totalQty += Number(profile.qty) || 0;
        const isLow = Number(profile.qty) <= Number(profile.minQty);
        const isSelected = selectedProfileIndex === idx;
        const layerLabel = currentLang === 'en' ? formatTier(profile.tier || 1) : (profile.layer || formatTier(profile.tier || 1));
        const lengthText = getProfileLength(profile) || '-';
        const colorTextRaw = getProfileColor(profile) || '-';
        const colorText = hasKoreanChars(colorTextRaw) ? '-' : colorTextRaw;
        const catItem = getCatalogItemByCode(profile.code);
        const rawEngName = catItem ? formatProfileEnglishName(catItem) : String(profile.name || '').replace(/[\uAC00-\uD7A3\u1100-\u11FF\u3130-\u318F]+/g, ' ').replace(/\s+/g, ' ').trim();
        const displayName = rawEngName || profile.code || profile.name;
        const itemType = profile.itemType || (catItem ? catItem.type : '');
        const imgSrc = catItem && catItem.img ? catItem.img : '';

        const card = document.createElement('div');
        card.draggable = true;
        card.className = `px-2.5 py-2 rounded-lg cursor-grab active:cursor-grabbing select-none transition border ${
            isSelected
                ? 'bg-slate-800 border-sky-400 ring-1 ring-sky-400/30'
                : (isLow ? 'bg-slate-800/70 border-amber-500/50 hover:border-sky-400/60' : 'bg-slate-800/70 border-slate-700/80 hover:border-sky-400/60')
        }`;
        card.onclick = () => toggleProfileSelection(idx);
        card.addEventListener('dragstart', (e) => {
            if (e.target && e.target.closest && e.target.closest('button')) {
                e.preventDefault();
                return;
            }
            draggedProfileTransfer = { blockId: data.id, profileIdx: idx };
            if (e.dataTransfer) {
                e.dataTransfer.effectAllowed = 'move';
                e.dataTransfer.setData('text/plain', JSON.stringify(draggedProfileTransfer));
            }
            card.classList.add('opacity-50');
        });
        card.addEventListener('dragend', () => {
            card.classList.remove('opacity-50');
            clearCanvasDragDropState();
            draggedProfileTransfer = null;
        });

        const sidePanelMeta = [resolveItemProduct(profile), lengthText, colorText].filter(v => v && v !== '-').join(' · ');
        card.innerHTML = `
            <div class="flex items-center justify-between gap-2">
                <div class="flex items-center gap-1.5 min-w-0 flex-1">
                    <i class="fa-solid fa-grip-vertical text-slate-500/80 text-[10px] shrink-0" title="${currentLang === 'en' ? 'Drag to another rack on 3D map' : '3D 맵의 다른 랙으로 드래그하여 이동'}"></i>
                    ${imgSrc ? `<img src="${escapeHtml(imgSrc)}" alt="" draggable="false" title="${currentLang === 'en' ? 'Click to enlarge' : '클릭하여 크게 보기'}" onclick="event.stopPropagation(); openInventoryImagePreview(this.src, '${escapeJsAttr(profile.code || '')}', '${escapeJsAttr(displayName)}', '${escapeJsAttr(sidePanelMeta)}')" class="w-6 h-6 rounded object-contain border border-slate-700 bg-white shrink-0 cursor-zoom-in hover:ring-2 hover:ring-sky-400 hover:scale-110 transition-transform">` : ''}
                    <span class="text-[10px] font-bold text-rose-300 bg-rose-500/15 border border-rose-500/30 px-1.5 py-0.5 rounded shrink-0">${escapeHtml(layerLabel)}</span>
                    ${itemType === 'PART' ? `<span class="text-[9px] font-bold px-1 py-0.5 rounded bg-violet-500/20 text-violet-300 border border-violet-500/30 shrink-0">PART</span>` : ''}
                    <h3 class="font-bold text-slate-100 text-xs ${isSelected ? 'break-words' : 'truncate'}" title="${escapeHtml(displayName)}">${escapeHtml(displayName)}</h3>
                </div>
                <div class="text-right shrink-0 whitespace-nowrap">
                    <span class="text-sm font-bold ${isLow ? 'text-amber-400' : 'text-emerald-400'}">${Number(profile.qty).toLocaleString()}</span>
                    <span class="text-[10px] text-slate-400">EA</span>
                </div>
            </div>

            <div class="mt-1 flex items-center justify-between gap-2 text-[10px] text-slate-400">
                <span class="font-mono text-sky-400 truncate">${escapeHtml(profile.code || '-')}</span>
                <div class="flex items-center gap-2 shrink-0">
                    <span><strong class="text-emerald-300 font-mono font-medium">${escapeHtml(lengthText)}</strong></span>
                    <span class="text-slate-600">·</span>
                    <span><strong class="text-amber-200 font-medium">${escapeHtml(colorText)}</strong></span>
                </div>
            </div>

            ${isSelected ? `
            <div class="mt-2 pt-1.5 border-t border-slate-700/60 flex items-center justify-between gap-2">
                <div class="flex items-center gap-1">
                    <button onclick="event.stopPropagation(); adjustProfileQty(${idx}, -10)" class="px-1.5 py-0.5 rounded bg-slate-900 hover:bg-slate-700 text-[10px] text-slate-300 border border-slate-700 transition">-10</button>
                    <button onclick="event.stopPropagation(); adjustProfileQty(${idx}, -1)" class="px-1.5 py-0.5 rounded bg-slate-900 hover:bg-slate-700 text-[10px] text-slate-300 border border-slate-700 transition">-1</button>
                    <button onclick="event.stopPropagation(); adjustProfileQty(${idx}, 1)" class="px-1.5 py-0.5 rounded bg-slate-900 hover:bg-slate-700 text-[10px] text-slate-300 border border-slate-700 transition">+1</button>
                    <button onclick="event.stopPropagation(); adjustProfileQty(${idx}, 10)" class="px-1.5 py-0.5 rounded bg-slate-900 hover:bg-slate-700 text-[10px] text-slate-300 border border-slate-700 transition">+10</button>
                </div>
                <div class="flex items-center gap-1.5">
                    <button onclick="event.stopPropagation(); openProfileModal('edit', ${idx})" class="px-2 py-0.5 rounded-md bg-slate-900 hover:bg-slate-700 text-slate-200 border border-slate-700 text-[10px] font-medium transition flex items-center gap-1">
                        <i class="fa-solid fa-pen text-sky-400"></i> ${t('btn_edit')}
                    </button>
                    <button onclick="event.stopPropagation(); deleteProfileItem(${idx})" class="px-2 py-0.5 rounded-md bg-rose-500/15 hover:bg-rose-500/30 text-rose-300 border border-rose-500/30 text-[10px] font-medium transition flex items-center gap-1">
                        <i class="fa-solid fa-trash-can"></i> ${t('btn_delete')}
                    </button>
                </div>
            </div>
            ` : ''}
        `;
        cardsContainer.appendChild(card);
    });

    document.getElementById('summary-item-count').textContent = `${indexedProfiles.length} ${t('unit_types')}`;
    document.getElementById('summary-total-qty').textContent = `${totalQty.toLocaleString()} EA`;
}

function toggleProfileSelection(profileIdx) {
    if (!selectedBlockId) return;
    const data = factoryBlocksData.find(b => b.id === selectedBlockId);
    if (!data) return;
    selectedProfileIndex = (selectedProfileIndex === profileIdx) ? null : profileIdx;
    renderSidePanel(data, selectedTier);
}

// 품목 수량 빠른 증감
function adjustProfileQty(profileIdx, delta) {
    if (!selectedBlockId) return;
    const data = factoryBlocksData.find(b => b.id === selectedBlockId);
    if (!data || !data.profiles[profileIdx]) return;

    const item = data.profiles[profileIdx];
    item.qty = Math.max(0, (Number(item.qty) || 0) + delta);
    recalculateBlockStatus(data);
    applySelectionHighlight(selectedBlockId, selectedTier);
    saveFactoryData();
    renderSidePanel(data, selectedTier);
}

function getProfileLength(profile) {
    if (!profile) return '';
    if (profile.length !== undefined) return profile.length;
    const src = `${profile.spec || ''} ${profile.name || ''}`;
    const match = src.match(/L\s*=\s*([^/)\s]+)/i);
    return match ? match[1] : (profile.spec || '');
}

function extractLengthNumber(val) {
    const match = String(val ?? '').match(/(\d+(?:\.\d+)?)/);
    return match ? match[1] : '';
}

function formatLengthMmValue(rawVal) {
    const cleaned = String(rawVal ?? '').trim();
    if (!cleaned) return '-';
    const num = parseFloat(cleaned);
    if (isNaN(num) || num < 0) return '-';
    return `${num}mm`;
}

function getProfileGroupKey(profile) {
    const rawCode = String((profile && profile.code) || '').trim();
    if (rawCode) return rawCode.toUpperCase();
    const rawName = String((profile && profile.name) || 'UNKNOWN').trim().toUpperCase();
    const rawLen = String(getProfileLength(profile) || '').trim().toUpperCase();
    const rawColor = String(getProfileColor(profile) || '').trim().toUpperCase();
    return `__NO_CODE__::${rawName}::${rawLen}::${rawColor}`;
}

function getProfileColor(profile) {
    if (!profile) return '';
    if (profile.color !== undefined) return profile.color;
    const src = `${profile.name || ''} ${profile.spec || ''}`;
    if (src.includes('블랙')) return '블랙';
    if (src.includes('실버')) return '실버';
    if (src.includes('그레이')) return '그레이';
    if (src.includes('아노다이징')) return '아노다이징';
    return '';
}

function populateProfileRackAndTierSelects(selectedRackId, selectedTierVal) {
    const rackSelect = document.getElementById('profile-form-rack');
    rackSelect.innerHTML = '';
    factoryBlocksData.forEach(b => {
        const opt = document.createElement('option');
        opt.value = b.id;
        opt.textContent = `${b.codeLabel} (${b.fac} · ${b.floor === 'MEZZANINE' ? '2F' : '1F'})`;
        rackSelect.appendChild(opt);
    });
    if (selectedRackId && factoryBlocksData.some(b => b.id === selectedRackId)) {
        rackSelect.value = selectedRackId;
    }
    populateProfileTierSelect(rackSelect.value, selectedTierVal);
}

function populateProfileTierSelect(rackId, preferredTier = 1) {
    const rackData = factoryBlocksData.find(b => b.id === rackId);
    const tierSelect = document.getElementById('profile-form-tier');
    const tierCount = rackData ? (rackData.tiers || 1) : 1;
    tierSelect.innerHTML = '';
    for (let t = 1; t <= tierCount; t++) {
        const opt = document.createElement('option');
        opt.value = t;
        opt.textContent = formatTier(t);
        tierSelect.appendChild(opt);
    }
    const clampedTier = Math.min(tierCount, Math.max(1, parseInt(preferredTier) || 1));
    tierSelect.value = clampedTier;
}

function onProfileRackSelectChange() {
    const rackId = document.getElementById('profile-form-rack').value;
    modalTargetBlockId = rackId;
    populateProfileTierSelect(rackId, 1);
    onProfileTierSelectChange();
}

function onProfileTierSelectChange() {
    const tierVal = document.getElementById('profile-form-tier').value;
    document.getElementById('profile-form-layer').value = formatTier(tierVal);
}

let profileCatalogTypeFilter = 'ALL';
let profileCatalogMatches = [];
let profileCatalogHighlightIdx = -1;
let profileEditOriginalKey = null;

function setProfileModalCatalogFilter(typeMode) {
    profileCatalogTypeFilter = typeMode;
    const map = {
        ALL: 'prof-type-filter-all',
        PROFILE: 'prof-type-filter-profile',
        PART: 'prof-type-filter-part'
    };
    Object.entries(map).forEach(([k, id]) => {
        const el = document.getElementById(id);
        if (!el) return;
        el.className = k === typeMode
            ? 'px-2 py-0.5 rounded font-bold bg-sky-500 text-slate-950 transition'
            : 'px-2 py-0.5 rounded font-medium text-slate-300 hover:text-white transition';
    });
    renderProfileCatalogDropdown();
}

function hasKoreanChars(str) {
    return /[\uAC00-\uD7A3\u1100-\u11FF\u3130-\u318F]/.test(String(str || ''));
}

function formatProfileEnglishName(catItem) {
    if (!catItem) return '';
    const eng = String(catItem.partNameEng || '').trim();
    if (eng && !hasKoreanChars(eng)) return eng;
    const stripped = eng.replace(/[\uAC00-\uD7A3\u1100-\u11FF\u3130-\u318F]+/g, ' ').replace(/\s+/g, ' ').trim();
    return stripped || catItem.code || '';
}

function renderProfileSelectedPreview(catItem, fallbackLegacy = null) {
    const box = document.getElementById('profile-selected-preview');
    if (!box) return;
    if (catItem) {
        const typeCls = catItem.type === 'PART'
            ? 'bg-violet-500/20 text-violet-300 border-violet-500/40'
            : 'bg-sky-500/20 text-sky-300 border-sky-500/40';
        const lenNum = extractLengthNumber(catItem.length);
        const colourText = (catItem.colour && !hasKoreanChars(catItem.colour)) ? catItem.colour : '';
        const metaParts = [catItem.product]
            .filter(v => v && !hasKoreanChars(v));
        box.innerHTML = `
            ${catItem.img
                ? `<img src="${escapeHtml(catItem.img)}" alt="" class="w-9 h-9 rounded-lg object-cover border border-slate-700 bg-white shrink-0">`
                : `<div class="w-9 h-9 rounded-lg bg-slate-800 border border-slate-700 flex items-center justify-center text-sky-400 shrink-0"><i class="fa-solid ${catItem.type === 'PART' ? 'fa-screwdriver-wrench' : 'fa-cubes'}"></i></div>`}
            <div class="min-w-0 flex-1">
                <div class="flex items-center gap-1.5 flex-wrap">
                    <span class="px-1.5 py-0.2 rounded border text-[9px] font-bold ${typeCls}">${escapeHtml(catItem.type)}</span>
                    ${(lenNum || catItem.type === 'PROFILE') ? `<span class="px-1.5 py-0.2 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-mono text-[10px] font-semibold">${lenNum ? `${escapeHtml(lenNum)} mm` : '- mm'}</span>` : ''}
                    ${(colourText || catItem.type === 'PROFILE') ? `<span class="px-1.5 py-0.2 rounded bg-amber-500/15 text-amber-200 border border-amber-500/30 text-[10px] font-semibold">${escapeHtml(colourText || '-')}</span>` : ''}
                </div>
                ${metaParts.length > 0 ? `<div class="text-[10px] text-slate-400 truncate mt-0.5">${escapeHtml(metaParts.join(' · '))}</div>` : ''}
            </div>
        `;
    } else if (fallbackLegacy) {
        box.innerHTML = `<i class="fa-solid fa-triangle-exclamation text-amber-400"></i><span class="text-amber-300 text-[10px]">${currentLang === 'en' ? 'Existing rack item (not in Profile/Part List). Pick a registered item above to assign a catalog code.' : '기존 랙 품목(리스트 미등록). 위에서 등록 품목을 선택하면 코드가 자동 부여됩니다.'}</span>`;
    } else {
        box.innerHTML = `<i class="fa-solid fa-circle-info text-slate-500"></i><span>${t('modal_prof_select_hint')}</span>`;
    }
}

function setProfileSpecFieldsLocked(locked) {
    const lenEl = document.getElementById('profile-form-length');
    const colEl = document.getElementById('profile-form-color');
    const lockedLenCls = 'w-full bg-slate-950/80 border border-slate-700/80 rounded-xl pl-3 pr-10 py-2 text-slate-300 font-mono cursor-not-allowed focus:outline-none';
    const editableLenCls = 'w-full bg-slate-800 border border-slate-700 rounded-xl pl-3 pr-10 py-2 text-white font-mono focus:border-sky-400 focus:outline-none';
    const lockedColCls = 'w-full bg-slate-950/80 border border-slate-700/80 rounded-xl px-3 py-2 text-slate-300 cursor-not-allowed focus:outline-none';
    const editableColCls = 'w-full bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-white focus:border-sky-400 focus:outline-none';
    if (lenEl) {
        lenEl.readOnly = Boolean(locked);
        lenEl.tabIndex = locked ? -1 : 0;
        lenEl.className = locked ? lockedLenCls : editableLenCls;
    }
    if (colEl) {
        colEl.readOnly = Boolean(locked);
        colEl.tabIndex = locked ? -1 : 0;
        colEl.className = locked ? lockedColCls : editableColCls;
    }
}

function setProfileCatalogSelection(catItem) {
    if (!catItem) {
        document.getElementById('profile-form-selected-code').value = '';
        document.getElementById('profile-form-code').value = '';
        document.getElementById('profile-form-length').value = '';
        document.getElementById('profile-form-color').value = '';
        setProfileSpecFieldsLocked(true);
        renderProfileSelectedPreview(null);
        return;
    }
    document.getElementById('profile-form-selected-code').value = catItem.code;
    document.getElementById('profile-form-code').value = catItem.code;
    document.getElementById('profile-form-name').value = formatProfileEnglishName(catItem);
    document.getElementById('profile-form-length').value = catItem.type === 'PART'
        ? (catItem.size || catItem.length || '')
        : (extractLengthNumber(catItem.length) || '');
    document.getElementById('profile-form-color').value = catItem.colour || '';
    setProfileSpecFieldsLocked(true);
    renderProfileSelectedPreview(catItem);
    hideProfileCatalogDropdown();
    const qtyEl = document.getElementById('profile-form-qty');
    const modalEl = document.getElementById('profile-modal');
    if (qtyEl && modalEl && !modalEl.classList.contains('hidden')) {
        qtyEl.focus();
        qtyEl.select();
    }
}

function getFilteredActiveCatalogForPicker(queryRaw) {
    const q = String(queryRaw || '').trim().toUpperCase();
    const activeItems = getActiveCatalogItems(profileCatalogTypeFilter);
    if (!q) return activeItems.slice(0, 60);
    return activeItems.filter(it =>
        it.code.toUpperCase().includes(q) ||
        it.partNameEng.toUpperCase().includes(q) ||
        it.oztechName.toUpperCase().includes(q) ||
        it.colour.toUpperCase().includes(q) ||
        it.length.toUpperCase().includes(q) ||
        it.product.toUpperCase().includes(q) ||
        it.manufacture.toUpperCase().includes(q) ||
        it.moldNo.toUpperCase().includes(q)
    ).slice(0, 60);
}

function renderProfileCatalogDropdown() {
    const dropdown = document.getElementById('profile-catalog-dropdown');
    const nameInput = document.getElementById('profile-form-name');
    if (!dropdown || !nameInput) return;

    profileCatalogMatches = getFilteredActiveCatalogForPicker(nameInput.value);
    if (profileCatalogHighlightIdx >= profileCatalogMatches.length) {
        profileCatalogHighlightIdx = profileCatalogMatches.length - 1;
    }

    dropdown.innerHTML = '';
    if (profileCatalogMatches.length === 0) {
        dropdown.innerHTML = `
            <div class="p-3 text-center text-slate-400 text-[11px] space-y-1">
                <div>${currentLang === 'en' ? 'No matching registered item (ACTIVE: YES) in Profile / Part List.' : 'Profile / Part List에 일치하는 등록 품목(ACTIVE: YES)이 없습니다.'}</div>
                ${isAdminMode ? `<button type="button" onclick="openCatalogModal(profileCatalogTypeFilter === 'PART' ? 'PART' : 'PROFILE')" class="mt-1 px-2.5 py-1 rounded-lg bg-sky-500/20 border border-sky-500/40 text-sky-300 font-bold hover:bg-sky-500/30 transition">${currentLang === 'en' ? 'Open Master List' : '마스터 리스트 열기'}</button>` : ''}
            </div>
        `;
        return;
    }

    profileCatalogMatches.forEach((it, idx) => {
        const row = document.createElement('button');
        row.type = 'button';
        const isHl = idx === profileCatalogHighlightIdx;
        row.className = `w-full text-left px-3 py-2 flex items-center gap-2.5 transition ${isHl ? 'bg-sky-500/20' : 'hover:bg-slate-800/90'}`;
        const displayName = formatProfileEnglishName(it);
        const lenNum = extractLengthNumber(it.length);
        const colourText = (it.colour && !hasKoreanChars(it.colour)) ? it.colour : '';
        const engMeta = [it.product]
            .filter(v => v && !hasKoreanChars(v))
            .join(' · ');
        const typeCls = it.type === 'PART'
            ? 'bg-violet-500/20 text-violet-300 border-violet-500/40'
            : 'bg-sky-500/15 text-sky-300 border-sky-500/40';
        row.innerHTML = `
            ${it.img
                ? `<img src="${escapeHtml(it.img)}" alt="" class="w-8 h-8 rounded object-cover border border-slate-700 bg-white shrink-0">`
                : `<div class="w-8 h-8 rounded bg-slate-800 border border-slate-700 flex items-center justify-center text-slate-400 shrink-0"><i class="fa-solid ${it.type === 'PART' ? 'fa-screwdriver-wrench' : 'fa-cubes'} text-xs"></i></div>`}
            <div class="min-w-0 flex-1">
                <div class="flex items-center justify-between gap-2">
                    <span class="font-bold text-slate-100 truncate">${escapeHtml(displayName)}</span>
                    <div class="flex items-center gap-1 shrink-0">
                        <span class="px-1.5 py-0.2 rounded border text-[9px] font-bold ${typeCls}">${escapeHtml(it.type)}</span>
                        <span class="px-1.5 py-0.2 rounded bg-slate-950 border border-slate-700 text-sky-300 font-mono text-[10px] font-bold">${escapeHtml(it.code)}</span>
                    </div>
                </div>
                <div class="flex items-center flex-wrap gap-1.5 mt-1 text-[10px]">
                    ${(lenNum || it.type === 'PROFILE') ? `<span class="px-1.5 py-0.2 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-mono font-semibold">Length: ${lenNum ? `${escapeHtml(lenNum)} mm` : '-'}</span>` : ''}
                    ${(colourText || it.type === 'PROFILE') ? `<span class="px-1.5 py-0.2 rounded bg-amber-500/15 text-amber-200 border border-amber-500/30 font-semibold">Colour: ${escapeHtml(colourText || '-')}</span>` : ''}
                    ${engMeta ? `<span class="text-slate-400 truncate">${escapeHtml(engMeta)}</span>` : ''}
                </div>
            </div>
        `;
        row.onclick = () => setProfileCatalogSelection(it);
        dropdown.appendChild(row);
    });
}

function showProfileCatalogDropdown() {
    const dropdown = document.getElementById('profile-catalog-dropdown');
    if (!dropdown) return;
    renderProfileCatalogDropdown();
    dropdown.classList.remove('hidden');
}

function hideProfileCatalogDropdown() {
    const dropdown = document.getElementById('profile-catalog-dropdown');
    if (dropdown) dropdown.classList.add('hidden');
    profileCatalogHighlightIdx = -1;
}

function toggleProfileCatalogDropdown() {
    const dropdown = document.getElementById('profile-catalog-dropdown');
    if (!dropdown) return;
    if (dropdown.classList.contains('hidden')) {
        showProfileCatalogDropdown();
        document.getElementById('profile-form-name')?.focus();
    } else {
        hideProfileCatalogDropdown();
    }
}

function findUniqueActiveCatalogMatchByName(rawText) {
    const q = String(rawText || '').trim().toUpperCase();
    if (!q) return null;
    const matches = getActiveCatalogItems('ALL').filter(it =>
        it.partNameEng.toUpperCase() === q ||
        (it.oztechName && it.oztechName.toUpperCase() === q) ||
        it.code.toUpperCase() === q
    );
    return matches.length === 1 ? matches[0] : null;
}

function onProfileCatalogSearchInput() {
    const nameInput = document.getElementById('profile-form-name');
    const selectedCodeEl = document.getElementById('profile-form-selected-code');
    const currentSelected = getCatalogItemByCode(selectedCodeEl.value);
    const typed = (nameInput.value || '').trim();

    if (!currentSelected || (currentSelected.partNameEng !== typed && currentSelected.oztechName !== typed)) {
        const uniqueMatch = findUniqueActiveCatalogMatchByName(typed);
        if (uniqueMatch) {
            selectedCodeEl.value = uniqueMatch.code;
            document.getElementById('profile-form-code').value = uniqueMatch.code;
            document.getElementById('profile-form-length').value = extractLengthNumber(uniqueMatch.length) || '';
            document.getElementById('profile-form-color').value = uniqueMatch.colour || '';
            setProfileSpecFieldsLocked(true);
            renderProfileSelectedPreview(uniqueMatch);
        } else {
            selectedCodeEl.value = '';
            document.getElementById('profile-form-code').value = '';
            const isLegacyEdit = profileModalMode === 'edit' && profileEditOriginalKey && !getCatalogItemByCode(profileEditOriginalKey.split('::')[0]);
            if (!isLegacyEdit) {
                document.getElementById('profile-form-length').value = '';
                document.getElementById('profile-form-color').value = '';
            }
            setProfileSpecFieldsLocked(!isLegacyEdit);
            renderProfileSelectedPreview(null);
        }
    }
    profileCatalogHighlightIdx = -1;
    showProfileCatalogDropdown();
}

function onProfileNameInputKeydown(e) {
    const dropdown = document.getElementById('profile-catalog-dropdown');
    if (!dropdown || dropdown.classList.contains('hidden') || profileCatalogMatches.length === 0) return;

    if (e.key === 'ArrowDown') {
        e.preventDefault();
        profileCatalogHighlightIdx = (profileCatalogHighlightIdx + 1) % profileCatalogMatches.length;
        renderProfileCatalogDropdown();
    } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        profileCatalogHighlightIdx = profileCatalogHighlightIdx <= 0 ? profileCatalogMatches.length - 1 : profileCatalogHighlightIdx - 1;
        renderProfileCatalogDropdown();
    } else if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229) {
        const idx = profileCatalogHighlightIdx >= 0 ? profileCatalogHighlightIdx : 0;
        const chosen = profileCatalogMatches[idx];
        if (chosen) {
            e.preventDefault();
            e.stopPropagation();
            setProfileCatalogSelection(chosen);
        }
    } else if (e.key === 'Escape') {
        hideProfileCatalogDropdown();
    }
}

document.addEventListener('click', (e) => {
    const pickerWrap = document.getElementById('profile-name-picker-wrap');
    if (pickerWrap && !pickerWrap.contains(e.target)) {
        hideProfileCatalogDropdown();
    }
});

function openProfileModal(mode, profileIdx = null, overrideBlockId = null, prefillItem = null) {
    const targetId = overrideBlockId || selectedBlockId;
    if (!targetId) {
        showToast(currentLang === 'en' ? 'Please select a rack first.' : '먼저 품목을 관리할 랙을 선택해주세요.');
        return;
    }
    const data = factoryBlocksData.find(b => b.id === targetId);
    if (!data) return;

    profileModalMode = mode;
    editingProfileIndex = profileIdx;
    modalOriginalBlockId = data.id;
    modalTargetBlockId = data.id;
    profileEditOriginalKey = null;
    setProfileModalCatalogFilter('ALL');
    hideProfileCatalogDropdown();

    const modal = document.getElementById('profile-modal');
    const titleEl = document.getElementById('profile-modal-title');

    if (mode === 'edit' && profileIdx !== null && data.profiles[profileIdx]) {
        const item = data.profiles[profileIdx];
        profileEditOriginalKey = `${(item.code || '').trim().toUpperCase()}::${(item.name || '').trim().toUpperCase()}`;
        titleEl.innerHTML = currentLang === 'en'
            ? `<i class="fa-solid fa-pen-to-square text-sky-400"></i> Edit Profile Item`
            : `<i class="fa-solid fa-pen-to-square text-sky-400"></i> 프로파일 품목 수정`;
        populateProfileRackAndTierSelects(data.id, item.tier || 1);
        document.getElementById('profile-form-layer').value = item.layer || formatTier(item.tier || 1);
        document.getElementById('profile-form-material').value = item.material || 'A6063-T5';
        document.getElementById('profile-form-length').value = extractLengthNumber(getProfileLength(item));
        document.getElementById('profile-form-color').value = getProfileColor(item);
        document.getElementById('profile-form-qty').value = item.qty ?? 0;
        document.getElementById('profile-form-minqty').value = item.minQty ?? 0;

        const catMatch = getCatalogItemByCode(item.code) || findUniqueActiveCatalogMatchByName(item.name);
        if (catMatch) {
            document.getElementById('profile-form-selected-code').value = catMatch.code;
            document.getElementById('profile-form-code').value = catMatch.code;
            document.getElementById('profile-form-name').value = formatProfileEnglishName(catMatch) || item.name;
            document.getElementById('profile-form-length').value = extractLengthNumber(catMatch.length) || extractLengthNumber(getProfileLength(item));
            document.getElementById('profile-form-color').value = catMatch.colour || getProfileColor(item);
            setProfileSpecFieldsLocked(true);
            renderProfileSelectedPreview(catMatch);
        } else {
            document.getElementById('profile-form-selected-code').value = '';
            document.getElementById('profile-form-code').value = item.code || '';
            document.getElementById('profile-form-name').value = item.name || '';
            setProfileSpecFieldsLocked(false);
            renderProfileSelectedPreview(null, item);
        }
    } else {
        const defaultTier = (!overrideBlockId && selectedTier) ? selectedTier : 1;
        const prefillLabel = prefillItem ? (prefillItem.code || prefillItem.name || '') : '';
        titleEl.innerHTML = prefillItem
            ? (currentLang === 'en'
                ? `<i class="fa-solid fa-code-branch text-sky-400"></i> Add Stock Location: [${prefillLabel}]`
                : `<i class="fa-solid fa-code-branch text-sky-400"></i> [${prefillLabel}] 타 구역 추가 입고`)
            : (currentLang === 'en'
                ? `<i class="fa-solid fa-box-open text-sky-400"></i> Add Registered Item`
                : `<i class="fa-solid fa-box-open text-sky-400"></i> 등록 품목 입고`);
        populateProfileRackAndTierSelects(data.id, defaultTier);
        document.getElementById('profile-form-layer').value = formatTier(defaultTier);
        document.getElementById('profile-form-material').value = prefillItem ? (prefillItem.material || 'A6063-T5') : 'A6063-T5';
        document.getElementById('profile-form-length').value = prefillItem ? extractLengthNumber(getProfileLength(prefillItem)) : '';
        document.getElementById('profile-form-color').value = prefillItem ? getProfileColor(prefillItem) : '';
        document.getElementById('profile-form-qty').value = 100;
        document.getElementById('profile-form-minqty').value = prefillItem ? (prefillItem.minQty ?? 0) : 0;

        const prefillCat = prefillItem
            ? (getCatalogItemByCode(prefillItem.code) || findUniqueActiveCatalogMatchByName(prefillItem.name))
            : null;
        if (prefillCat && prefillCat.active === 'YES') {
            setProfileCatalogSelection(prefillCat);
        } else {
            document.getElementById('profile-form-selected-code').value = '';
            document.getElementById('profile-form-code').value = '';
            document.getElementById('profile-form-name').value = prefillItem ? (prefillItem.name || '') : '';
            setProfileSpecFieldsLocked(true);
            renderProfileSelectedPreview(null);
        }
    }

    modal.classList.remove('hidden');
}

function closeProfileModal() {
    hideProfileCatalogDropdown();
    document.getElementById('profile-modal').classList.add('hidden');
}

function saveProfileModal() {
    const targetRackId = document.getElementById('profile-form-rack').value || modalTargetBlockId || selectedBlockId;
    const targetData = factoryBlocksData.find(b => b.id === targetRackId);
    const origData = factoryBlocksData.find(b => b.id === (modalOriginalBlockId || targetRackId));
    if (!targetData) return;

    const tier = parseInt(document.getElementById('profile-form-tier').value) || 1;
    const layer = document.getElementById('profile-form-layer').value.trim() || formatTier(tier);
    const selectedCode = document.getElementById('profile-form-selected-code').value.trim();
    const typedName = document.getElementById('profile-form-name').value.trim();
    const material = document.getElementById('profile-form-material').value.trim() || 'A6063-T5';
    // 마스터 리스트 검증: 등록되고 ACTIVE=YES인 품목만 입력 허용 (기존 레거시 항목의 수량/규격 수정은 이름/코드 미변경 시 허용)
    let resolvedCatalog = getCatalogItemByCode(selectedCode) || findUniqueActiveCatalogMatchByName(typedName);
    const isPartCatalog = Boolean(resolvedCatalog && resolvedCatalog.type === 'PART');
    const rawLen = document.getElementById('profile-form-length').value.trim();
    if (!isPartCatalog && rawLen && (isNaN(Number(rawLen)) || Number(rawLen) < 0)) {
        showToast(currentLang === 'en' ? 'Length must be a valid number in mm.' : '길이는 숫자(mm)만 입력해주세요.');
        return;
    }
    let length = isPartCatalog ? (resolvedCatalog.size || rawLen || '-') : formatLengthMmValue(rawLen);
    let color = document.getElementById('profile-form-color').value.trim() || '-';
    const qty = Math.max(0, parseInt(document.getElementById('profile-form-qty').value) || 0);
    let minQty = Math.max(0, parseInt(document.getElementById('profile-form-minqty').value) || 0);

    let code = '';
    let name = typedName;
    let oztechName = '';
    let itemType = '';

    if (resolvedCatalog) {
        if (resolvedCatalog.active !== 'YES') {
            showToast(currentLang === 'en'
                ? `[${resolvedCatalog.code}] is inactive (ACTIVE: NO) in the Master List.`
                : `[${resolvedCatalog.code}] 품목은 마스터 리스트에서 비활성(ACTIVE: NO) 상태입니다.`);
            return;
        }
        code = resolvedCatalog.code;
        name = resolvedCatalog.partNameEng || resolvedCatalog.oztechName || resolvedCatalog.code;
        oztechName = resolvedCatalog.oztechName || '';
        itemType = resolvedCatalog.type || 'PROFILE';
        if (itemType === 'PART') {
            length = resolvedCatalog.size || resolvedCatalog.length || '-';
        } else {
            const catalogLen = extractLengthNumber(resolvedCatalog.length);
            if (catalogLen) length = formatLengthMmValue(catalogLen);
        }
        if (resolvedCatalog.colour) color = resolvedCatalog.colour;
    } else {
        const existingItem = (profileModalMode === 'edit' && origData && editingProfileIndex !== null)
            ? origData.profiles[editingProfileIndex]
            : null;
        const currentKey = `${document.getElementById('profile-form-code').value.trim().toUpperCase()}::${typedName.toUpperCase()}`;
        if (profileModalMode === 'edit' && existingItem && profileEditOriginalKey === currentKey) {
            code = document.getElementById('profile-form-code').value.trim();
            name = typedName || existingItem.name;
            oztechName = existingItem.oztechName || '';
            itemType = existingItem.itemType || '';
        } else {
            const q = typedName.toUpperCase();
            const multiMatches = q ? getActiveCatalogItems('ALL').filter(it =>
                it.partNameEng.toUpperCase() === q || (it.oztechName && it.oztechName.toUpperCase() === q)
            ) : [];
            showToast(multiMatches.length > 1
                ? (currentLang === 'en'
                    ? 'Multiple items match this name. Please select the exact Code from the dropdown.'
                    : '동일한 이름의 품목이 여러 개 있습니다. 드롭다운에서 정확한 코드를 선택해주세요.')
                : (currentLang === 'en'
                    ? 'Only items registered (ACTIVE: YES) in Profile List / Part List can be added.'
                    : 'Profile List 또는 Part List에 등록(ACTIVE: YES)된 품목만 랙에 입력할 수 있습니다.'));
            showProfileCatalogDropdown();
            document.getElementById('profile-form-name')?.focus();
            return;
        }
    }

    const tempKey = getProfileGroupKey({ code, name, length, color });
    const existingGroup = getGroupedInventoryData().find(g => g.key === tempKey);
    if (existingGroup) {
        minQty = existingGroup.safetyStock;
    }

    const profileObj = { tier, code, name, oztechName, itemType, length, color, qty, minQty, layer, material };
    const groupKey = getProfileGroupKey(profileObj);
    const itemLabel = code || name;

    if (profileModalMode === 'edit' && origData && editingProfileIndex !== null && origData.profiles[editingProfileIndex]) {
        if (origData.id === targetData.id) {
            targetData.profiles[editingProfileIndex] = profileObj;
        } else {
            origData.profiles.splice(editingProfileIndex, 1);
            targetData.profiles.push(profileObj);
            recalculateBlockStatus(origData);
        }
        showToast(currentLang === 'en' ? `Updated profile [${itemLabel}].` : `품목 [${itemLabel}] 정보가 수정되었습니다.`);
    } else {
        targetData.profiles.push(profileObj);
        expandedInventoryCodes.add(groupKey);
        showToast(currentLang === 'en'
            ? `Added [${itemLabel}] to ${targetData.codeLabel} (${formatTier(tier)}).`
            : `품목 [${itemLabel}]이(가) ${targetData.codeLabel} (${formatTier(tier)})에 추가되었습니다.`);
    }

    syncProfileMinQtyAcrossBlocks(groupKey, minQty);
    recalculateBlockStatus(targetData);
    if (itemType === 'PART') {
        syncPartRackSummaryToCatalog(code);
    }
    saveFactoryData();
    closeProfileModal();

    const activeBlock = factoryBlocksData.find(b => b.id === selectedBlockId);
    if (activeBlock) renderSidePanel(activeBlock, selectedTier);
    updateInventoryNavBadge();
    if (currentPage === 'inventory') {
        previewProfileOn3D(groupKey, targetData.id, (targetData.tiers || 1) > 1 ? tier : null);
        renderInventoryPage();
        notifyStockAlertForGroup(groupKey);
    } else {
        applySelectionHighlight(selectedBlockId, selectedTier);
    }
}

function deleteProfileItem(profileIdx, overrideBlockId = null) {
    const targetId = overrideBlockId || selectedBlockId;
    if (!targetId) return;
    const data = factoryBlocksData.find(b => b.id === targetId);
    if (!data || !data.profiles[profileIdx]) return;

    const targetItem = data.profiles[profileIdx];
    const itemDesc = targetItem.code ? `[${targetItem.code}] '${targetItem.name}'` : `'${targetItem.name}'`;
    const itemShort = targetItem.code || targetItem.name;
    openConfirmModal(
        currentLang === 'en' ? 'Confirm Delete' : '품목 삭제 확인',
        currentLang === 'en'
            ? `Delete ${itemDesc} from [${data.codeLabel}]?`
            : `[${data.codeLabel}]에서 ${itemDesc} 품목을 삭제하시겠습니까?`,
        () => {
            data.profiles.splice(profileIdx, 1);
            if (targetId === selectedBlockId) {
                selectedProfileIndex = null;
            }
            recalculateBlockStatus(data);
            if (targetItem && targetItem.code) {
                syncPartRackSummaryToCatalog(targetItem.code);
            }
            saveFactoryData();

            const activeBlock = factoryBlocksData.find(b => b.id === selectedBlockId);
            if (activeBlock) renderSidePanel(activeBlock, selectedTier);
            updateInventoryNavBadge();
            if (currentPage === 'inventory') {
                const codeKey = getProfileGroupKey(targetItem);
                const stillExists = getGroupedInventoryData().find(g => g.key === codeKey);
                if (stillExists) {
                    previewProfileOn3D(codeKey);
                } else if (previewFocusLocation && previewFocusLocation.blockId) {
                    previewSingleRackInInventory(previewFocusLocation.blockId, previewFocusLocation.tier ?? null);
                }
                renderInventoryPage();
            } else {
                applySelectionHighlight(selectedBlockId, selectedTier);
            }
            showToast(currentLang === 'en' ? `Deleted [${itemShort}].` : `품목 [${itemShort}]이(가) 삭제되었습니다.`);
        }
    );
}

/**
 * 7-2. 전체 프로파일 인벤토리 통합 관리 페이지 로직 (테이블 + 우측 3D 위치 미리보기)
 */
function switchPage(page) {
    currentPage = page;
    const mapPage = document.getElementById('map-page');
    const invPage = document.getElementById('inventory-page');
    const mapControls = document.getElementById('map-header-controls');
    const navMapBtn = document.getElementById('nav-map-btn');
    const navInvBtn = document.getElementById('nav-inv-btn');
    const mainTitle = document.getElementById('header-main-title');
    const subtitle = document.getElementById('header-subtitle');
    const canvasContainer = document.getElementById('canvas-container');
    const canvasWrapper = document.getElementById('canvas-wrapper');
    const invHost = document.getElementById('inv-3d-host');

    if (page === 'inventory') {
        if (isEditMode) toggleEditMode();
        mapPage.classList.add('hidden');
        invPage.classList.remove('hidden');
        mapControls.classList.add('hidden');

        // Live Three.js 캔버스는 우측 3D 프리뷰 패널이 있을 때만 이동
        if (canvasContainer && invHost && canvasContainer.parentElement !== invHost) {
            invHost.appendChild(canvasContainer);
        }

        navInvBtn.className = 'px-3.5 py-1.5 rounded-lg text-xs font-bold bg-sky-500 text-slate-950 transition flex items-center gap-1.5 shadow';
        navMapBtn.className = 'px-3.5 py-1.5 rounded-lg text-xs font-medium text-slate-300 hover:text-white transition flex items-center gap-1.5';
        if (mainTitle) mainTitle.innerHTML = 'INVENTORY <span class="text-sky-400">STATUS</span>';
        if (subtitle) subtitle.textContent = t('sub_inv');
        window.location.hash = 'inventory';
        renderInventoryPage();
        notifyInventoryAlertsSummary();

        if (invHost) {
            setTimeout(() => {
                onWindowResize();
                if (previewedProfileKey) {
                    previewProfileOn3D(previewedProfileKey, previewFocusLocation?.blockId || null, previewFocusLocation?.tier ?? null);
                } else {
                    const firstGroup = getGroupedInventoryData()[0];
                    if (firstGroup) {
                        previewProfileOn3D(firstGroup.key);
                    } else {
                        resetPreviewCamera();
                    }
                }
            }, 60);
        }
    } else {
        invPage.classList.add('hidden');
        mapPage.classList.remove('hidden');
        mapControls.classList.remove('hidden');

        // Live Three.js 캔버스를 3D 지도 메인 뷰포트로 복원
        if (canvasContainer && canvasWrapper && canvasContainer.parentElement !== canvasWrapper) {
            canvasWrapper.insertBefore(canvasContainer, canvasWrapper.firstChild);
        }

        navMapBtn.className = 'px-3.5 py-1.5 rounded-lg text-xs font-bold bg-sky-500 text-slate-950 transition flex items-center gap-1.5 shadow';
        navInvBtn.className = 'px-3.5 py-1.5 rounded-lg text-xs font-medium text-slate-300 hover:text-white transition flex items-center gap-1.5';
        if (mainTitle) mainTitle.innerHTML = '3D <span class="text-sky-400">MAP</span>';
        if (subtitle) subtitle.textContent = t('sub_map');
        window.location.hash = 'map';

        setTimeout(() => {
            onWindowResize();
            applySelectionHighlight(selectedBlockId, selectedTier);
            const activeBlock = factoryBlocksData.find(b => b.id === selectedBlockId);
            if (activeBlock) renderSidePanel(activeBlock, selectedTier);
        }, 60);
    }

    try {
        if (window.parent && window.parent !== window) {
            window.parent.postMessage({ type: 'ERP_3D_PAGE_CHANGED', page: currentPage }, '*');
        }
    } catch (_) {}
}

let invAlertBannerDismissed = false;

function getStockAlertInfo(totalQty, safetyStock) {
    const qty = Number(totalQty) || 0;
    const min = Math.max(0, Number(safetyStock) || 0);
    if (qty <= 0 || (min > 0 && qty <= Math.floor(min * 0.5))) {
        return { level: 'danger', priority: 2 };
    }
    if (min > 0 && qty <= min) {
        return { level: 'warning', priority: 1 };
    }
    return { level: 'normal', priority: 0 };
}

function syncProfileMinQtyAcrossBlocks(groupKey, newMinQty) {
    const safeMin = Math.max(0, parseInt(newMinQty) || 0);
    factoryBlocksData.forEach(block => {
        let changed = false;
        (block.profiles || []).forEach(p => {
            if (getProfileGroupKey(p) === groupKey) {
                p.minQty = safeMin;
                changed = true;
            }
        });
        if (changed) recalculateBlockStatus(block);
    });
}

function notifyStockAlertForGroup(groupKey) {
    const grp = getGroupedInventoryData().find(g => g.key === groupKey);
    if (!grp || grp.alertLevel === 'normal') return false;
    invAlertBannerDismissed = false;
    const label = grp.code !== '-' ? grp.code : grp.name;
    if (grp.alertLevel === 'danger') {
        showToast(currentLang === 'en'
            ? `DANGER: [${label}] Total ${grp.totalQty.toLocaleString()} EA (Safety: ${grp.safetyStock.toLocaleString()} EA)`
            : `위험 알림: [${label}] 총 재고 ${grp.totalQty.toLocaleString()} EA (안전재고 ${grp.safetyStock.toLocaleString()} EA)`);
    } else {
        showToast(currentLang === 'en'
            ? `WARNING: [${label}] Total ${grp.totalQty.toLocaleString()} EA (Safety: ${grp.safetyStock.toLocaleString()} EA)`
            : `경고 알림: [${label}] 총 재고 ${grp.totalQty.toLocaleString()} EA (안전재고 ${grp.safetyStock.toLocaleString()} EA)`);
    }
    return true;
}

function notifyInventoryAlertsSummary() {
    const groups = getGroupedInventoryData();
    const dangerCount = groups.filter(g => g.alertLevel === 'danger').length;
    const warningCount = groups.filter(g => g.alertLevel === 'warning').length;
    if (dangerCount === 0 && warningCount === 0) return;
    showToast(currentLang === 'en'
        ? `Stock Alert: ${dangerCount} Danger, ${warningCount} Warning profile(s) below safety stock.`
        : `재고 알림: 위험 ${dangerCount}종, 경고 ${warningCount}종이 안전재고 이하입니다.`);
}

function updateProfileSafetyStock(groupKey, rawVal) {
    const safeMin = Math.max(0, parseInt(rawVal) || 0);
    syncProfileMinQtyAcrossBlocks(groupKey, safeMin);
    invAlertBannerDismissed = false;
    saveFactoryData();
    const activeBlock = factoryBlocksData.find(b => b.id === selectedBlockId);
    if (activeBlock) renderSidePanel(activeBlock, selectedTier);
    renderInventoryPage();
    if (!notifyStockAlertForGroup(groupKey)) {
        const grp = getGroupedInventoryData().find(g => g.key === groupKey);
        const label = grp ? (grp.code !== '-' ? grp.code : grp.name) : '';
        showToast(currentLang === 'en'
            ? `Updated Safety Stock for [${label}] to ${safeMin.toLocaleString()} EA.`
            : `[${label}] 안전재고가 ${safeMin.toLocaleString()} EA로 변경되었습니다.`);
    }
}

function focusAlertGroupInInventory(groupKey) {
    expandedInventoryCodes.add(groupKey);
    previewProfileOn3D(groupKey);
    renderInventoryPage();
}

function dismissInvAlertBanner() {
    invAlertBannerDismissed = true;
    renderInventoryPage();
}

let _erpLocalProductMapCache = null;
let _erpLocalProductMapTs = 0;

function getErpLocalProductMap() {
    const now = Date.now();
    if (_erpLocalProductMapCache && (now - _erpLocalProductMapTs) < 5000) {
        return _erpLocalProductMapCache;
    }
    const map = new Map();
    ['gsworld_erp_profiles_db_v1', 'gsworld_erp_parts_db_v1'].forEach(key => {
        try {
            const raw = localStorage.getItem(key);
            if (!raw) return;
            const arr = JSON.parse(raw);
            if (!Array.isArray(arr)) return;
            arr.forEach(it => {
                if (!it) return;
                const prod = String(it.product_group || it.product || '').trim().toUpperCase();
                if (!prod || prod === '-') return;
                const code = String(it.sku || it.code || '').trim().toUpperCase();
                if (code) map.set(code, prod);
            });
        } catch (_) {}
    });
    _erpLocalProductMapCache = map;
    _erpLocalProductMapTs = now;
    return map;
}

function resolveItemProduct(code, rawProduct) {
    const clean = String(rawProduct || '').trim().toUpperCase();
    if (clean && clean !== '-') return clean;
    const c = String(code || '').trim().toUpperCase();
    if (c) {
        // 1. Exact or base-code match from masterCatalogData (Supabase profile_catalog / part_catalog)
        const exactCat = getCatalogItemByCode(c);
        if (exactCat && exactCat.product && exactCat.product !== '-') {
            return String(exactCat.product).trim().toUpperCase();
        }
        const segs = c.split('-');
        if (segs.length >= 3) {
            const basePrefix = segs.slice(0, 3).join('-') + '-';
            const baseCat = (masterCatalogData || []).find(it =>
                it && it.product && it.product !== '-' &&
                (String(it.code || '').trim().toUpperCase() === segs.slice(0, 3).join('-') ||
                 String(it.code || '').trim().toUpperCase().startsWith(basePrefix))
            );
            if (baseCat) return String(baseCat.product).trim().toUpperCase();
        }
        // 2. Fallback to ERP Profile DB / Part DB local cache
        const localMap = getErpLocalProductMap();
        if (localMap.has(c)) return localMap.get(c);
        // 3. Fallback inference from standard GSWORLD code prefix
        if (/^FA-/.test(c)) return 'FAA';
        if (/^OZ-/.test(c)) return 'OZTECH';
        if (/^(LV|LO|GL|LF)-/.test(c)) return 'LOUVRE';
        if (/^WA-/.test(c)) return 'WA';
        if (/^(TR|TS)-/.test(c)) return 'TRUSCREEN';
        if (/^(GE|GN)-/.test(c)) return 'GENIUS';
        if (/^(DA|DR)-/.test(c)) return 'DROP A';
        if (/^CO-/.test(c)) return 'COMMON';
    }
    return '-';
}

function getInventoryProductBadgeClass(prod) {
    const p = String(prod || '').trim().toUpperCase();
    if (!p || p === '-') return 'bg-slate-800 border-slate-700 text-slate-400';
    if (p.includes('FAA') || p.includes('FOLD')) return 'bg-sky-500/15 border-sky-500/35 text-sky-300';
    if (p.includes('OZTECH')) return 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300';
    if (p.includes('LOUVRE') || p.includes('GRAND')) return 'bg-amber-500/15 border-amber-500/35 text-amber-300';
    if (p.includes('GENIUS') || p.includes('TRU') || p.includes('DROP')) return 'bg-violet-500/15 border-violet-500/35 text-violet-300';
    if (p === 'WA' || p.includes('WINDOW')) return 'bg-cyan-500/15 border-cyan-500/35 text-cyan-300';
    return 'bg-indigo-500/15 border-indigo-500/35 text-indigo-300';
}

function populateInventoryProductFilterDropdown(items) {
    const prodSel = document.getElementById('inv-filter-product');
    if (!prodSel) return 'ALL';
    const prevVal = prodSel.value || 'ALL';
    const products = Array.from(new Set(
        (items || []).map(it => String(it.product || '').trim().toUpperCase()).filter(p => p && p !== '-')
    )).sort((a, b) => a.localeCompare(b));
    prodSel.innerHTML = `<option value="ALL">${currentLang === 'en' ? 'All Products' : '전체 제품'}</option>` +
        products.map(p => `<option value="${escapeHtml(p)}">${escapeHtml(p)}</option>`).join('');
    prodSel.value = (prevVal !== 'ALL' && products.includes(prevVal)) ? prevVal : 'ALL';
    return prodSel.value;
}

function setInventorySort(key) {
    if (key === 'color') return;
    if (invSortKey === key) {
        invSortDir = (invSortDir === 'asc') ? 'desc' : 'asc';
    } else {
        invSortKey = key;
        invSortDir = (key === 'totalQty' || key === 'safetyStock') ? 'desc' : 'asc';
    }
    renderInventoryPage();
}

function updateInventorySortIndicators() {
    if (invSortKey === 'color') invSortKey = 'product';
    const keys = ['code', 'product', 'name', 'length', 'totalQty', 'safetyStock'];
    keys.forEach(k => {
        const el = document.getElementById(`sort-ind-${k}`);
        if (!el) return;
        el.textContent = (k === invSortKey) ? (invSortDir === 'asc' ? '▲' : '▼') : '';
    });
}

function getGroupedInventoryData(onlyProfile = false) {
    const groupsMap = new Map();

    factoryBlocksData.forEach(block => {
        (block.profiles || []).forEach((profile, profileIdx) => {
            const catCheck = getCatalogItemByCode(profile.code);
            if (onlyProfile) {
                const resolvedType = String(profile.itemType || (catCheck ? catCheck.type : 'PROFILE')).toUpperCase();
                if (resolvedType === 'PART') return;
            }
            const normKey = getProfileGroupKey(profile);
            const rawMinQty = (profile.minQty !== undefined && profile.minQty !== null) ? Math.max(0, Number(profile.minQty) || 0) : 0;
            if (!groupsMap.has(normKey)) {
                groupsMap.set(normKey, {
                    key: normKey,
                    code: (profile.code || '').trim() || '-',
                    product: resolveItemProduct(profile.code, (catCheck && catCheck.product) || profile.product || ''),
                    name: profile.name,
                    length: getProfileLength(profile) || '-',
                    color: getProfileColor(profile) || '-',
                    material: profile.material || '-',
                    totalQty: 0,
                    safetyStock: rawMinQty,
                    alertLevel: 'normal',
                    alertPriority: 0,
                    hasLow: false,
                    locations: []
                });
            }
            const grp = groupsMap.get(normKey);
            const qty = Number(profile.qty) || 0;
            if (rawMinQty > grp.safetyStock) grp.safetyStock = rawMinQty;

            grp.totalQty += qty;
            grp.locations.push({
                blockId: block.id,
                codeLabel: block.codeLabel,
                fac: block.fac,
                floor: block.floor,
                tiers: block.tiers || 1,
                profileIdx,
                profile,
                tier: profile.tier || 1,
                layer: profile.layer || `${profile.tier || 1}단`,
                length: getProfileLength(profile) || '-',
                color: getProfileColor(profile) || '-',
                qty,
                minQty: rawMinQty,
                isLow: qty <= rawMinQty
            });
        });
    });

    const list = Array.from(groupsMap.values());
    list.forEach(grp => {
        const alertInfo = getStockAlertInfo(grp.totalQty, grp.safetyStock);
        grp.alertLevel = alertInfo.level;
        grp.alertPriority = alertInfo.priority;
        grp.hasLow = alertInfo.level !== 'normal';
    });

    const dir = invSortDir === 'asc' ? 1 : -1;
    list.sort((a, b) => {
        if (invSortKey === 'totalQty' || invSortKey === 'safetyStock') {
            return (a[invSortKey] - b[invSortKey]) * dir;
        }
        const va = String(a[invSortKey] || '');
        const vb = String(b[invSortKey] || '');
        const cmp = va.localeCompare(vb, 'ko', { numeric: true, sensitivity: 'base' });
        if (cmp !== 0) return cmp * dir;
        return a.code.localeCompare(b.code, 'ko', { numeric: true });
    });
    return list;
}

function getPartStockAlertInfo(totalQty, safetyStock) {
    const qty = Number(totalQty) || 0;
    const min = Math.max(0, Number(safetyStock) || 0);
    if (min <= 0) {
        return { level: qty > 0 ? 'normal' : 'unstocked', priority: 0 };
    }
    if (qty <= 0 || qty <= Math.floor(min * 0.5)) {
        return { level: 'danger', priority: 2 };
    }
    if (qty <= min) {
        return { level: 'warning', priority: 1 };
    }
    return { level: 'normal', priority: 0 };
}

function getPartInventoryData() {
    const rackLocsByCode = new Map();
    (factoryBlocksData || []).forEach(block => {
        (block.profiles || []).forEach((p, profileIdx) => {
            const cKey = String(p.code || '').trim().toUpperCase();
            if (!cKey) return;
            if (!rackLocsByCode.has(cKey)) rackLocsByCode.set(cKey, []);
            rackLocsByCode.get(cKey).push({
                blockId: block.id,
                codeLabel: block.codeLabel,
                fac: block.fac,
                floor: block.floor,
                tiers: block.tiers || 1,
                tier: p.tier || 1,
                layer: p.layer || `${p.tier || 1}단`,
                qty: Number(p.qty) || 0,
                profileIdx
            });
        });
    });

    const parts = (masterCatalogData || [])
        .filter(it => it && it.type === 'PART')
        .map(it => {
            const codeKey = String(it.code || '').trim().toUpperCase();
            const rackLocs = rackLocsByCode.get(codeKey) || [];
            const rackQty = rackLocs.reduce((s, l) => s + (Number(l.qty) || 0), 0);
            const totalQty = rackLocs.length > 0 ? rackQty : (Number(it.stockQty) || 0);
            const safetyStock = Math.max(0, Number(it.minQty) || 0);
            const alertInfo = getPartStockAlertInfo(totalQty, safetyStock);
            const unit = /^FA-PCH-A[123]-/i.test(it.code) ? 'PAIR' : (it.unit || 'EA');
            return {
                key: codeKey,
                no: Number(it.no) || 9999,
                code: it.code,
                name: it.partNameEng || it.oztechName || it.code,
                oztechName: it.oztechName || '',
                product: resolveItemProduct(it.code, it.product),
                partType: it.partType || inferCatalogPartSubtype(it, it.code),
                length: (it.size && it.size !== '-') ? it.size : ((it.length && it.length !== '-') ? it.length : '-'),
                color: (it.colour && it.colour !== '-') ? it.colour : '-',
                location: it.location || 'Parts Shelf',
                locations: rackLocs,
                unit,
                totalQty,
                safetyStock,
                alertLevel: alertInfo.level,
                alertPriority: alertInfo.priority,
                img: it.img || '',
                raw: it
            };
        });

    const dir = invSortDir === 'asc' ? 1 : -1;
    parts.sort((a, b) => {
        if (invSortKey === 'totalQty' || invSortKey === 'safetyStock') {
            return (a[invSortKey] - b[invSortKey]) * dir;
        }
        const va = String(a[invSortKey] || '');
        const vb = String(b[invSortKey] || '');
        const cmp = va.localeCompare(vb, 'ko', { numeric: true, sensitivity: 'base' });
        if (cmp !== 0) return cmp * dir;
        return (a.no - b.no) || a.code.localeCompare(b.code, 'ko', { numeric: true });
    });
    return parts;
}

function setInvItemTypeTab(tab) {
    invItemTypeTab = tab === 'PART' ? 'PART' : 'PROFILE';
    if (invQuickFilter === 'multi' && invItemTypeTab === 'PART') {
        invQuickFilter = 'all';
    }
    syncInventoryTypeTabUI();
    renderInventoryPage();
}

function syncInventoryTypeTabUI() {
    const isPart = invItemTypeTab === 'PART';
    const profTab = document.getElementById('inv-type-tab-profile');
    const partTab = document.getElementById('inv-type-tab-part');
    if (profTab && partTab) {
        profTab.className = !isPart
            ? 'px-3.5 py-2 rounded-lg text-xs font-bold bg-sky-500 text-slate-950 transition flex items-center gap-1.5 shadow whitespace-nowrap'
            : 'px-3.5 py-2 rounded-lg text-xs font-medium text-slate-300 hover:text-white transition flex items-center gap-1.5 whitespace-nowrap';
        partTab.className = isPart
            ? 'px-3.5 py-2 rounded-lg text-xs font-bold bg-violet-500 text-white transition flex items-center gap-1.5 shadow whitespace-nowrap'
            : 'px-3.5 py-2 rounded-lg text-xs font-medium text-slate-300 hover:text-white transition flex items-center gap-1.5 whitespace-nowrap';
    }

    // Toggle Profile vs Part toolbar filters & action buttons
    const facSel = document.getElementById('inv-filter-fac');
    const floorSel = document.getElementById('inv-filter-floor');
    const ptSel = document.getElementById('inv-filter-parttype');
    const prodSel = document.getElementById('inv-filter-product');
    const expBtn = document.getElementById('inv-btn-expand-all');
    const colBtn = document.getElementById('inv-btn-collapse-all');
    const impBtn = document.getElementById('inv-btn-import-excel');
    const stockBtn = document.getElementById('inv-btn-stock-in');
    const multiChip = document.getElementById('inv-chip-multi');

    if (facSel) facSel.classList.toggle('hidden', isPart);
    if (floorSel) floorSel.classList.toggle('hidden', isPart);
    if (ptSel) ptSel.classList.toggle('hidden', !isPart);
    if (prodSel) prodSel.classList.toggle('hidden', false);
    if (expBtn) expBtn.classList.toggle('hidden', false);
    if (colBtn) colBtn.classList.toggle('hidden', false);
    if (impBtn) impBtn.classList.toggle('hidden', false);
    if (stockBtn) stockBtn.classList.toggle('hidden', false);

    if (multiChip) {
        multiChip.textContent = isPart
            ? (currentLang === 'en' ? 'In Stock' : '재고 있음')
            : t('chip_multi');
    }

    // Update table header labels for Profile vs Part
    const thName = document.getElementById('inv-th-name-label');
    const thLen = document.getElementById('inv-th-len-label');
    const thLoc = document.getElementById('inv-th-loc-label');
    if (thName) thName.textContent = isPart ? (currentLang === 'en' ? 'Part Name' : '파트 명') : t('th_name');
    if (thLen) thLen.textContent = isPart ? (currentLang === 'en' ? 'Size' : '사이즈') : t('th_length');
    if (thLoc) thLoc.textContent = isPart ? (currentLang === 'en' ? 'Location' : '보관 위치') : t('th_locations');

    const searchInput = document.getElementById('inv-search-input');
    if (searchInput) {
        searchInput.placeholder = isPart
            ? (currentLang === 'en' ? 'Search part code, name, size, color, type...' : '파트 코드, 품목명, 사이즈, 색상, 타입 검색...')
            : t('inv_search_ph');
    }

    // Refresh quick filter chip styles
    const chipStyles = {
        all: ['bg-sky-500 text-slate-950 font-bold', 'text-slate-300 hover:text-white font-medium'],
        multi: ['bg-sky-500 text-slate-950 font-bold', 'text-slate-300 hover:text-white font-medium'],
        low: ['bg-sky-500 text-slate-950 font-bold', 'text-slate-300 hover:text-white font-medium'],
        warning: ['bg-amber-500 text-slate-950 font-bold', 'text-amber-300 hover:text-amber-200 font-medium'],
        danger: ['bg-rose-500 text-white font-bold', 'text-rose-300 hover:text-rose-200 font-medium']
    };
    Object.keys(chipStyles).forEach(key => {
        const el = document.getElementById(`inv-chip-${key}`);
        if (!el) return;
        const stateCls = key === invQuickFilter ? chipStyles[key][0] : chipStyles[key][1];
        el.className = `px-3.5 py-1.5 rounded-lg transition ${stateCls}`;
    });
}

async function persistPartUpdateToCloudAndErp(partItem) {
    if (!partItem || !partItem.code) return;
    saveMasterCatalog(false);

    // Sync local ERP Part DB storage immediately
    try {
        const rawLocal = localStorage.getItem('gsworld_erp_parts_db_v1');
        if (rawLocal) {
            const arr = JSON.parse(rawLocal);
            if (Array.isArray(arr)) {
                const codeUp = partItem.code.toUpperCase();
                const updated = arr.map(p => {
                    if (String(p?.sku || p?.code || '').trim().toUpperCase() === codeUp) {
                        return { ...p, stock_qty: partItem.stockQty, min_qty: partItem.minQty };
                    }
                    return p;
                });
                localStorage.setItem('gsworld_erp_parts_db_v1', JSON.stringify(updated));
            }
        }
    } catch (_) {}

    if (isSupabaseConfigured() && supabaseClient) {
        isPushingToCloud = true;
        try {
            const fullRow = buildSplitCatalogRowsForSupabase([partItem], 'PART', true)[0];
            if (fullRow) {
                let { error } = await supabaseClient.from('part_catalog').upsert([fullRow], { onConflict: 'code' });
                if (error && (String(error.code || '') === 'PGRST204' || String(error.code || '') === '42703')) {
                    const compatRow = buildSplitCatalogRowsForSupabase([partItem], 'PART', false)[0];
                    await supabaseClient.from('part_catalog').upsert([compatRow], { onConflict: 'code' });
                }
            }
            await syncPartsFallbackSnapshotToErpSettings(masterCatalogData);
        } catch (err) {
            console.warn('Part stock cloud sync warning:', err);
        } finally {
            setTimeout(() => { isPushingToCloud = false; }, 350);
        }
    }
}

function syncPartRackSummaryToCatalog(code) {
    const item = getCatalogItemByCode(code);
    if (!item || item.type !== 'PART') return;
    const codeUp = item.code.toUpperCase();
    let totalRackQty = 0;
    const locParts = [];
    (factoryBlocksData || []).forEach(block => {
        (block.profiles || []).forEach(p => {
            if (String(p.code || '').trim().toUpperCase() === codeUp) {
                const q = Math.max(0, Number(p.qty) || 0);
                totalRackQty += q;
                const tLbl = (block.tiers || 1) > 1 ? formatTier(p.tier || 1) : (p.layer || 'L1');
                locParts.push(`${block.codeLabel}·${tLbl}(${q})`);
            }
        });
    });
    if (locParts.length > 0) {
        item.stockQty = totalRackQty;
        item.location = locParts.join(', ');
    } else {
        item.stockQty = 0;
        item.location = 'Parts Shelf';
    }
    persistPartUpdateToCloudAndErp(item);
}

function openInventoryAddLocationForPart(code) {
    const item = getCatalogItemByCode(code);
    if (!item) return;
    const codeUp = item.code.toUpperCase();
    const usedRackIds = new Set();
    let totalRackQty = 0;
    let hasRackLocations = false;
    (factoryBlocksData || []).forEach(block => {
        (block.profiles || []).forEach(p => {
            if (String(p.code || '').trim().toUpperCase() === codeUp) {
                usedRackIds.add(block.id);
                hasRackLocations = true;
                totalRackQty += Math.max(0, Number(p.qty) || 0);
            }
        });
    });
    const currentEnteredQty = hasRackLocations
        ? totalRackQty
        : Math.max(0, Number(item.stockQty) || 0);
    const unusedRack = (factoryBlocksData || []).find(b => !usedRackIds.has(b.id));
    const targetRackId = (unusedRack && unusedRack.id) || selectedBlockId || (factoryBlocksData[0] && factoryBlocksData[0].id);
    if (!targetRackId) {
        showToast(currentLang === 'en' ? 'Please create a rack first.' : '먼저 랙을 생성해주세요.');
        return;
    }
    const prefillPart = {
        code: item.code,
        name: item.partNameEng || item.oztechName || item.code,
        length: item.size || item.length || '-',
        color: item.colour || '-',
        qty: currentEnteredQty,
        minQty: item.minQty || 0,
        material: 'Hardware / Component',
        itemType: 'PART'
    };
    openProfileModal('add', null, targetRackId, prefillPart);
    const qtyEl = document.getElementById('profile-form-qty');
    if (qtyEl) qtyEl.value = currentEnteredQty;
}

function invAdjustPartQty(code, delta) {
    const item = getCatalogItemByCode(code);
    if (!item || item.type !== 'PART') return;
    item.stockQty = Math.max(0, (Number(item.stockQty) || 0) + delta);
    renderInventoryPage();
    persistPartUpdateToCloudAndErp(item);
}

function updatePartSafetyStock(code, rawVal) {
    const item = getCatalogItemByCode(code);
    if (!item || item.type !== 'PART') return;
    const safeMin = Math.max(0, parseInt(rawVal, 10) || 0);
    item.minQty = safeMin;
    invAlertBannerDismissed = false;
    renderInventoryPage();
    persistPartUpdateToCloudAndErp(item);
    showToast(currentLang === 'en'
        ? `Updated Safety Stock for [${item.code}] to ${safeMin.toLocaleString()} ${item.unit || 'EA'}.`
        : `[${item.code}] 안전재고가 ${safeMin.toLocaleString()} ${item.unit || 'EA'}로 변경되었습니다.`);
}

function exportCurrentInventoryTabToExcel() {
    if (invItemTypeTab !== 'PART') {
        exportToExcel();
        return;
    }
    if (typeof XLSX === 'undefined') {
        showToast(currentLang === 'en' ? 'Excel library failed to load.' : '엑셀 라이브러리를 불러오지 못했습니다.');
        return;
    }
    const parts = getPartInventoryData();
    const rows = parts.map(p => {
        const exportLoc = p.locations.length === 1
            ? `${p.locations[0].codeLabel} · L${p.locations[0].tier || 1}`
            : (p.locations.length > 1
                ? p.locations.map(l => `${l.codeLabel}·L${l.tier || 1}(${l.qty})`).join(', ')
                : (p.location || 'Parts Shelf'));
        return {
            Code: p.code,
            Type: p.partType,
            Product: p.product,
            PartName: p.name,
            OztechName: p.oztechName,
            Size: p.length,
            Color: p.color,
            Location: exportLoc,
            StockQty: p.totalQty,
            Unit: p.unit,
            SafetyStock: p.safetyStock
        };
    });
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows.length > 0 ? rows : [{ Code: '', PartName: '', StockQty: 0 }]);
    XLSX.utils.book_append_sheet(wb, ws, 'PartInventory');
    const today = new Date().toISOString().slice(0, 10);
    const filename = `gsworld_part_inventory_${today}.xlsx`;
    XLSX.writeFile(wb, filename);
    showToast(currentLang === 'en' ? `Exported ${rows.length} parts to ${filename}` : `파트 ${rows.length}건을 ${filename}로 내보냈습니다.`);
}

function updateInventoryNavBadge() {
    const profileGroups = getGroupedInventoryData(true);
    const partRows = getPartInventoryData();
    const badge = document.getElementById('nav-inv-count');
    if (badge) badge.textContent = profileGroups.length + partRows.length;

    const profTabCnt = document.getElementById('inv-type-count-profile');
    const partTabCnt = document.getElementById('inv-type-count-part');
    if (profTabCnt) profTabCnt.textContent = profileGroups.length;
    if (partTabCnt) partTabCnt.textContent = partRows.length;

    const alertBadge = document.getElementById('nav-inv-alert-badge');
    if (alertBadge) {
        const dangerCount = profileGroups.filter(g => g.alertLevel === 'danger').length + partRows.filter(p => p.alertLevel === 'danger').length;
        const warningCount = profileGroups.filter(g => g.alertLevel === 'warning').length + partRows.filter(p => p.alertLevel === 'warning').length;
        const totalAlerts = dangerCount + warningCount;
        if (totalAlerts > 0) {
            alertBadge.textContent = dangerCount > 0 ? `! ${totalAlerts}` : `${totalAlerts}`;
            alertBadge.className = dangerCount > 0
                ? 'px-1.5 py-0.2 rounded-md bg-rose-500/25 border border-rose-500/50 text-rose-300 text-[10px] font-bold animate-pulse'
                : 'px-1.5 py-0.2 rounded-md bg-amber-500/25 border border-amber-500/50 text-amber-300 text-[10px] font-bold';
            alertBadge.title = currentLang === 'en'
                ? `${dangerCount} Danger, ${warningCount} Warning stock alert(s)`
                : `위험 ${dangerCount}종, 경고 ${warningCount}종 재고 알림`;
        } else {
            alertBadge.className = 'hidden px-1.5 py-0.2 rounded-md text-[10px] font-bold';
            alertBadge.textContent = '';
        }
    }
}

function setInvQuickFilter(mode) {
    invQuickFilter = mode;
    const chipStyles = {
        all: ['bg-sky-500 text-slate-950 font-bold', 'text-slate-300 hover:text-white font-medium'],
        multi: ['bg-sky-500 text-slate-950 font-bold', 'text-slate-300 hover:text-white font-medium'],
        low: ['bg-sky-500 text-slate-950 font-bold', 'text-slate-300 hover:text-white font-medium'],
        warning: ['bg-amber-500 text-slate-950 font-bold', 'text-amber-300 hover:text-amber-200 font-medium'],
        danger: ['bg-rose-500 text-white font-bold', 'text-rose-300 hover:text-rose-200 font-medium']
    };
    Object.keys(chipStyles).forEach(key => {
        const el = document.getElementById(`inv-chip-${key}`);
        if (!el) return;
        const stateCls = key === mode ? chipStyles[key][0] : chipStyles[key][1];
        el.className = `px-3.5 py-1.5 rounded-lg transition ${stateCls}`;
    });
    renderInventoryPage();
}

function toggleInventoryGroup(normKey) {
    if (expandedInventoryCodes.has(normKey)) {
        expandedInventoryCodes.delete(normKey);
    } else {
        expandedInventoryCodes.add(normKey);
    }
    previewProfileOn3D(normKey);
    renderInventoryPage();
}

function toggleAllInventoryGroups(expand) {
    const groups = getGroupedInventoryData();
    if (expand) {
        groups.forEach(g => expandedInventoryCodes.add(g.key));
    } else {
        expandedInventoryCodes.clear();
    }
    renderInventoryPage();
}

function highlightMultipleTargetsOn3D(targets) {
    // targets: Array of { blockId, tier (nullable) }
    const targetMap = new Map();
    let needsGround = false;
    let needsMezzanine = false;

    targets.forEach(t => {
        const block = factoryBlocksData.find(b => b.id === t.blockId);
        if (!block) return;
        if (block.floor === 'GROUND') needsGround = true;
        if (block.floor === 'MEZZANINE') needsMezzanine = true;

        if (!targetMap.has(t.blockId)) targetMap.set(t.blockId, new Set());
        if (t.tier !== null && t.tier !== undefined && (block.tiers || 1) > 1) {
            targetMap.get(t.blockId).add(t.tier);
        }
    });

    if (needsGround && floorGroups.GROUND) floorGroups.GROUND.visible = true;
    if (needsMezzanine) {
        if (floorGroups.GROUND) floorGroups.GROUND.visible = true;
        if (floorGroups.MEZZANINE) floorGroups.MEZZANINE.visible = true;
    }

    interactiveMeshes.forEach(mesh => {
        const bData = mesh.userData.blockData;
        const mTier = mesh.userData.tier;
        const tierSet = targetMap.get(bData.id);

        if (tierSet) {
            if (tierSet.size > 0 && (bData.tiers || 1) > 1) {
                if (tierSet.has(mTier)) {
                    mesh.material.color.setHex(COLORS.selected);
                    mesh.material.emissive.setHex(COLORS.selected);
                    mesh.material.emissiveIntensity = 0.6;
                } else {
                    mesh.material.color.setHex(0xfca5a5);
                    mesh.material.emissive.setHex(COLORS.selected);
                    mesh.material.emissiveIntensity = 0.14;
                }
            } else {
                mesh.material.color.setHex(COLORS.selected);
                mesh.material.emissive.setHex(COLORS.selected);
                mesh.material.emissiveIntensity = 0.5;
            }
        } else {
            const isEvenTier = (bData.tiers || 1) > 1 && mTier % 2 === 0;
            const origColor = bData.status === 'warning' ? COLORS.warning : (isEvenTier ? COLORS.normalEven : COLORS.normal);
            mesh.material.color.setHex(origColor);
            mesh.material.emissive.setHex(0x000000);
            mesh.material.emissiveIntensity = 0;
        }
    });
}

function focusCameraOnTargets(targets) {
    const blocks = targets
        .map(t => factoryBlocksData.find(b => b.id === t.blockId))
        .filter(Boolean);
    if (blocks.length === 0) return;

    const isInvPreview = currentPage === 'inventory';
    const aspect = (camera && camera.aspect) ? camera.aspect : 1;
    const aspectBoost = (isInvPreview && aspect < 1) ? Math.min(1.6, 1 / Math.max(0.58, aspect)) : 1;
    const facCenterMap = { 'Fac C': -18.5, 'Fac A': -1.5, 'Fac B': 17.5 };

    if (blocks.length === 1) {
        const b = blocks[0];
        const wPos = getBlockWorldPos(b);
        if (isInvPreview) {
            // 인벤토리 우측 3D 프리뷰에서는 동 전체와 주변 랙이 한눈에 들어오도록 줌아웃
            const lookX = (b.fac && facCenterMap[b.fac] !== undefined) ? facCenterMap[b.fac] : wPos.x;
            const lookZ = 6 + (b.floor === 'MEZZANINE' ? MEZZANINE_Z_OFFSET : 0);
            if (isFloorPlanView) {
                const topY = 98 * aspectBoost;
                targetCameraPos = new THREE.Vector3(lookX, topY, lookZ + 0.15);
                targetControlsLookAt = new THREE.Vector3(lookX, 0, lookZ);
            } else {
                const dy = 24 * aspectBoost;
                const dz = 28 * aspectBoost;
                targetCameraPos = new THREE.Vector3(lookX, wPos.y + dy, lookZ + dz);
                targetControlsLookAt = new THREE.Vector3(lookX, wPos.y + 1, lookZ);
            }
        } else if (isFloorPlanView) {
            targetCameraPos = new THREE.Vector3(wPos.x, 78, wPos.z + 0.15);
            targetControlsLookAt = new THREE.Vector3(wPos.x, 0, wPos.z);
        } else {
            targetCameraPos = new THREE.Vector3(wPos.x, wPos.y + 18, wPos.z + 20);
            targetControlsLookAt = new THREE.Vector3(wPos.x, wPos.y + 1, wPos.z);
        }
        return;
    }

    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
    blocks.forEach(b => {
        const wPos = getBlockWorldPos(b);
        minX = Math.min(minX, wPos.x);
        maxX = Math.max(maxX, wPos.x);
        minY = Math.min(minY, wPos.y);
        maxY = Math.max(maxY, wPos.y);
        minZ = Math.min(minZ, wPos.z);
        maxZ = Math.max(maxZ, wPos.z);
    });

    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    const cz = (minZ + maxZ) / 2;
    const span = Math.max(maxX - minX, maxZ - minZ, 14);
    if (isFloorPlanView) {
        const topDist = Math.min(185, Math.max(92, span * 2.4 * aspectBoost));
        targetCameraPos = new THREE.Vector3(cx, topDist, cz + 0.15);
        targetControlsLookAt = new THREE.Vector3(cx, 0, cz);
    } else {
        const dist = Math.min(72, Math.max(32, span * 1.35 * aspectBoost));
        targetCameraPos = new THREE.Vector3(cx, cy + dist * 0.88, cz + dist);
        targetControlsLookAt = new THREE.Vector3(cx, cy + 1, cz);
    }
}

function previewProfileOn3D(normKey, focusBlockId = null, focusTier = null) {
    const grp = getGroupedInventoryData().find(g => g.key === normKey);
    if (!grp) return;

    previewedProfileKey = normKey;
    const allTargets = grp.locations.map(l => ({
        blockId: l.blockId,
        tier: l.tiers > 1 ? l.tier : null
    }));

    const badgeEl = document.getElementById('inv-preview-badge');
    const subEl = document.getElementById('inv-preview-sub');
    const locsBar = document.getElementById('inv-preview-locs');
    const invHost = document.getElementById('inv-3d-host');

    if (focusBlockId) {
        previewFocusLocation = { blockId: focusBlockId, tier: focusTier };
    } else {
        previewFocusLocation = allTargets[0] || null;
    }

    // 우측 3D 프리뷰 패널이 제거된 경우 DOM 접근 없이 안전하게 종료
    if (!invHost || !badgeEl || !subEl || !locsBar) return;

    if (focusBlockId) {
        highlightMultipleTargetsOn3D([{ blockId: focusBlockId, tier: focusTier }]);
        focusCameraOnTargets([{ blockId: focusBlockId, tier: focusTier }]);
        const block = factoryBlocksData.find(b => b.id === focusBlockId);
        const tierTxt = focusTier ? ` · ${formatTier(focusTier)}` : '';
        badgeEl.textContent = `${grp.code} @ ${block ? block.codeLabel : focusBlockId}${tierTxt}`;
    } else {
        highlightMultipleTargetsOn3D(allTargets);
        focusCameraOnTargets(allTargets);
        badgeEl.textContent = `${grp.code} · ${grp.locations.length}${t('unit_locs')}`;
    }

    subEl.textContent = `${grp.name} (${t('lbl_length')} ${grp.length} · ${t('lbl_color')} ${grp.color})`;

    locsBar.innerHTML = grp.locations.map(l => {
        const tVal = l.tiers > 1 ? l.tier : null;
        const tText = tVal ? ` · ${formatTier(tVal)}` : '';
        const isFocused = focusBlockId === l.blockId && (tVal === null || focusTier === tVal);
        return `
            <button onclick="previewProfileOn3D('${grp.key}', '${l.blockId}', ${tVal === null ? 'null' : tVal})"
                class="px-2 py-0.5 rounded-md text-[10px] font-mono border transition ${
                    isFocused
                        ? 'bg-rose-500/25 border-rose-400 text-rose-200 font-bold'
                        : 'bg-slate-800 border-slate-700 text-slate-300 hover:border-sky-400 hover:text-sky-300'
                }">
                ${l.codeLabel}${tText} (${l.qty.toLocaleString()})
            </button>
        `;
    }).join('');

    if (grp.locations.length > 1) {
        const allBtn = document.createElement('button');
        allBtn.textContent = t('all_locations_btn');
        allBtn.className = !focusBlockId
            ? 'px-2 py-0.5 rounded-md text-[10px] font-bold bg-sky-500/25 border border-sky-400 text-sky-200'
            : 'px-2 py-0.5 rounded-md text-[10px] bg-slate-800 border border-slate-700 text-slate-300 hover:text-white';
        allBtn.onclick = () => previewProfileOn3D(grp.key, null, null);
        locsBar.prepend(allBtn);
    }
}

function previewSingleRackInInventory(blockId, tier = null) {
    const block = factoryBlocksData.find(b => b.id === blockId);
    if (!block) return;
    previewFocusLocation = { blockId, tier };
    const badgeEl = document.getElementById('inv-preview-badge');
    const subEl = document.getElementById('inv-preview-sub');
    const locsBar = document.getElementById('inv-preview-locs');
    if (!document.getElementById('inv-3d-host') || !badgeEl || !subEl || !locsBar) return;
    highlightMultipleTargetsOn3D([{ blockId, tier }]);
    focusCameraOnTargets([{ blockId, tier }]);
    const tierTxt = tier ? ` · ${formatTier(tier)}` : '';
    badgeEl.textContent = `${block.codeLabel}${tierTxt}`;
    subEl.textContent = `${block.name} (${block.profiles.length} ${t('unit_types')})`;
    locsBar.innerHTML = '';
}

function resetPreviewCamera() {
    if (isFloorPlanView) {
        targetCameraPos = new THREE.Vector3(0, 128, 2.15);
        targetControlsLookAt = new THREE.Vector3(0, 0, 2);
    } else {
        targetCameraPos = new THREE.Vector3(0, 38, 44);
        targetControlsLookAt = new THREE.Vector3(0, 1, 5);
    }
}

function openPreviewInFullMap() {
    if (previewFocusLocation && previewFocusLocation.blockId) {
        jumpToLocationFromInventory(previewFocusLocation.blockId, previewFocusLocation.tier ?? null);
    } else {
        switchPage('map');
    }
}

function escapeHtml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function escapeJsAttr(str) {
    return String(str ?? '')
        .replace(/\\/g, '\\\\')
        .replace(/'/g, "\\'")
        .replace(/"/g, '&quot;');
}

function renderInventoryAlertBanner(dangerGroups, warningGroups) {
    const banner = document.getElementById('inv-alert-banner');
    if (!banner) return;

    const totalAlerts = dangerGroups.length + warningGroups.length;
    if (totalAlerts === 0 || invAlertBannerDismissed) {
        banner.className = 'hidden rounded-xl border px-3.5 py-2.5 text-xs space-y-1.5';
        banner.innerHTML = '';
        return;
    }

    const hasDanger = dangerGroups.length > 0;
    banner.className = hasDanger
        ? 'rounded-xl border border-rose-500/40 bg-rose-950/35 px-3.5 py-2.5 text-xs space-y-2'
        : 'rounded-xl border border-amber-500/40 bg-amber-950/30 px-3.5 py-2.5 text-xs space-y-2';

    const titleText = currentLang === 'en'
        ? `Total Stock Safety Alert — ${dangerGroups.length} Danger, ${warningGroups.length} Warning`
        : `총재고 안전재고 알림 — 위험 ${dangerGroups.length}종, 경고 ${warningGroups.length}종`;

    banner.innerHTML = `
        <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex items-center gap-2 font-bold ${hasDanger ? 'text-rose-300' : 'text-amber-300'}">
                <i class="fa-solid ${hasDanger ? 'fa-circle-exclamation animate-pulse' : 'fa-triangle-exclamation'}"></i>
                <span>${titleText}</span>
            </div>
            <div class="flex items-center gap-1.5">
                ${dangerGroups.length > 0 ? `<button onclick="setInvQuickFilter('danger')" class="px-2 py-0.5 rounded-md bg-rose-500/20 hover:bg-rose-500/35 border border-rose-500/40 text-rose-200 text-[11px] font-bold transition">${currentLang === 'en' ? `Danger (${dangerGroups.length})` : `위험 (${dangerGroups.length})`}</button>` : ''}
                ${warningGroups.length > 0 ? `<button onclick="setInvQuickFilter('warning')" class="px-2 py-0.5 rounded-md bg-amber-500/20 hover:bg-amber-500/35 border border-amber-500/40 text-amber-200 text-[11px] font-bold transition">${currentLang === 'en' ? `Warning (${warningGroups.length})` : `경고 (${warningGroups.length})`}</button>` : ''}
                <button onclick="dismissInvAlertBanner()" class="px-1.5 py-0.5 rounded text-slate-400 hover:text-white transition" title="Hide alert banner"><i class="fa-solid fa-xmark"></i></button>
            </div>
        </div>
        <div id="inv-alert-banner-chips" class="flex flex-wrap items-center gap-1.5"></div>
    `;

    const chipsContainer = document.getElementById('inv-alert-banner-chips');
    const appendAlertChips = (list, level) => {
        list.forEach(grp => {
            const btn = document.createElement('button');
            const label = grp.code !== '-' ? grp.code : grp.name;
            const locSuffix = (Array.isArray(grp.locations) && grp.locations.length > 1) ? ` · ${grp.locations.length}${t('unit_locs')}` : '';
            const unitTxt = grp.unit || 'EA';
            btn.className = level === 'danger'
                ? 'px-2 py-0.5 rounded-md bg-rose-500/20 hover:bg-rose-500/35 border border-rose-500/40 text-rose-200 text-[11px] font-medium transition inline-flex items-center gap-1'
                : 'px-2 py-0.5 rounded-md bg-amber-500/15 hover:bg-amber-500/30 border border-amber-500/40 text-amber-200 text-[11px] font-medium transition inline-flex items-center gap-1';
            btn.innerHTML = `<span class="font-bold">${level === 'danger' ? t('badge_danger') : t('badge_warning')}</span> <span class="font-mono font-bold">${escapeHtml(label)}</span> <span class="opacity-85">(${grp.totalQty}/${grp.safetyStock} ${escapeHtml(unitTxt)}${locSuffix})</span>`;
            btn.onclick = () => focusAlertGroupInInventory(grp.key);
            chipsContainer.appendChild(btn);
        });
    };
    appendAlertChips(dangerGroups, 'danger');
    appendAlertChips(warningGroups, 'warning');
}

function renderInventoryPartRows() {
    const allParts = getPartInventoryData();

    // Populate dynamic Product dropdown while preserving current selection
    const productFilter = populateInventoryProductFilterDropdown(allParts);

    const dangerParts = [];
    const warningParts = [];
    allParts.forEach(p => {
        if (p.alertLevel === 'danger') dangerParts.push(p);
        else if (p.alertLevel === 'warning') warningParts.push(p);
    });

    const kpiLowEl = document.getElementById('inv-kpi-low');
    const alertTotalCount = dangerParts.length + warningParts.length;
    if (alertTotalCount === 0) {
        kpiLowEl.textContent = currentLang === 'en' ? '0 alerts' : '알림 0건';
        kpiLowEl.className = 'text-sm sm:text-base font-bold text-emerald-400 block';
    } else {
        kpiLowEl.textContent = currentLang === 'en'
            ? `${dangerParts.length} Danger · ${warningParts.length} Warn`
            : `위험 ${dangerParts.length} · 경고 ${warningParts.length}`;
        kpiLowEl.className = dangerParts.length > 0
            ? 'text-sm sm:text-base font-bold text-rose-400 block'
            : 'text-sm sm:text-base font-bold text-amber-400 block';
    }

    renderInventoryAlertBanner(dangerParts, warningParts);

    const query = (document.getElementById('inv-search-input')?.value || '').trim().toUpperCase();
    const partTypeFilter = document.getElementById('inv-filter-parttype')?.value || 'ALL';

    const filteredParts = allParts.filter(p => {
        if (partTypeFilter !== 'ALL' && p.partType !== partTypeFilter) return false;
        if (productFilter !== 'ALL' && p.product !== productFilter) return false;
        if (invQuickFilter === 'multi' && p.totalQty <= 0) return false;
        if (invQuickFilter === 'low' && p.alertLevel !== 'warning' && p.alertLevel !== 'danger') return false;
        if (invQuickFilter === 'warning' && p.alertLevel !== 'warning') return false;
        if (invQuickFilter === 'danger' && p.alertLevel !== 'danger') return false;
        if (query) {
            const hay = `${p.code} ${p.name} ${p.oztechName} ${p.product} ${p.partType} ${p.length} ${p.color} ${p.location}`.toUpperCase();
            if (!hay.includes(query)) return false;
        }
        return true;
    });

    const tbody = document.getElementById('inv-table-body');
    tbody.innerHTML = '';

    if (filteredParts.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="9" class="py-16 text-center text-slate-400 text-sm">
                    <i class="fa-solid fa-screwdriver-wrench text-3xl text-slate-600 mb-3 block"></i>
                    ${currentLang === 'en' ? 'No matching part items found.' : '조건에 일치하는 파트 재고 항목이 없습니다.'}
                </td>
            </tr>
        `;
        return;
    }

    filteredParts.forEach(p => {
        const jsCode = escapeJsAttr(p.code);
        const rowAlertBg = p.alertLevel === 'danger'
            ? 'border-l-4 border-l-rose-500 bg-rose-500/[0.06] hover:bg-rose-500/[0.11]'
            : (p.alertLevel === 'warning'
                ? 'border-l-4 border-l-amber-500 bg-amber-500/[0.05] hover:bg-amber-500/[0.10]'
                : 'hover:bg-slate-900/80');

        const typeCls = p.partType === 'BRACKET'
            ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
            : (p.partType === 'IDLER'
                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                : 'bg-violet-500/20 text-violet-300 border-violet-500/30');

        const totalQtyColor = p.alertLevel === 'danger'
            ? 'text-rose-400'
            : (p.alertLevel === 'warning'
                ? 'text-amber-400'
                : (p.totalQty > 0 ? 'text-emerald-400' : 'text-slate-400'));

        const statusPillHtml = p.alertLevel === 'danger'
            ? `<span class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/40 text-[10px] font-bold"><i class="fa-solid fa-circle-exclamation text-[9px]"></i> ${t('badge_danger')}</span>`
            : (p.alertLevel === 'warning'
                ? `<span class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[10px] font-bold"><i class="fa-solid fa-triangle-exclamation text-[9px]"></i> ${t('badge_warning')}</span>`
                : (p.totalQty > 0
                    ? `<span class="inline-flex items-center px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[10px] font-semibold">${t('badge_normal')}</span>`
                    : `<span class="inline-flex items-center px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 border border-slate-700 text-[10px] font-semibold">-</span>`));

        const partPreviewMeta = [p.product, p.length, p.color].filter(v => v && v !== '-').join(' · ');
        const thumbHtml = p.img
            ? `<img src="${escapeHtml(p.img)}" alt="" title="${currentLang === 'en' ? 'Click to enlarge' : '클릭하여 크게 보기'}" onclick="event.stopPropagation(); openInventoryImagePreview(this.src, '${escapeJsAttr(p.code)}', '${escapeJsAttr(p.name)}', '${escapeJsAttr(partPreviewMeta)}')" class="w-8 h-8 rounded object-contain border border-slate-700 bg-white shrink-0 cursor-zoom-in hover:ring-2 hover:ring-sky-400 hover:scale-110 transition-transform">`
            : '';

        const locChipsHtml = p.locations.length > 0
            ? p.locations.map(loc => {
                const tVal = loc.tiers > 1 ? loc.tier : null;
                const tText = tVal ? ` · ${formatTier(tVal)}` : '';
                return `<button onclick="jumpToLocationFromInventory('${escapeJsAttr(loc.blockId)}', ${tVal === null ? 'null' : tVal});" class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium border bg-slate-800 border-slate-700 text-slate-200 hover:border-sky-400 hover:text-sky-300 transition"><i class="fa-solid fa-location-dot text-[9px] text-sky-400"></i><span class="font-mono font-bold">${escapeHtml(loc.codeLabel)}${escapeHtml(tText)}</span></button>`;
            }).join('')
            : `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] bg-slate-800 border border-slate-700 text-slate-300"><i class="fa-solid fa-box text-[9px] text-violet-400"></i> ${escapeHtml(p.location || 'Parts Shelf')}</span>`;

        const isMulti = p.locations.length > 1;
        const isExpanded = p.locations.length > 0 && (expandedInventoryCodes.has(p.key) || Boolean(query));

        const tr = document.createElement('tr');
        tr.className = `${p.locations.length > 0 ? 'cursor-pointer ' : ''}transition ${rowAlertBg}`;
        if (p.locations.length > 0) {
            tr.onclick = () => toggleInventoryGroup(p.key);
        }
        tr.innerHTML = `
            <td class="py-2.5 pl-4 pr-2 align-middle whitespace-nowrap">
                <div class="flex items-center gap-1.5">
                    ${p.locations.length > 0 ? `<i class="fa-solid fa-chevron-${isExpanded ? 'down' : 'right'} text-slate-500 text-[10px] w-2.5"></i>` : `<span class="inline-block w-2.5"></span>`}
                    <span class="px-1.5 py-0.5 rounded border text-[9px] font-bold ${typeCls}">${escapeHtml(p.partType)}</span>
                    <span class="font-mono font-bold text-sky-400 bg-slate-900 border border-slate-700 px-2 py-0.5 rounded-md text-[11px]">${escapeHtml(p.code)}</span>
                    ${isMulti ? `<span class="text-[10px] font-bold px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">${p.locations.length}${t('unit_locs')}</span>` : ''}
                </div>
            </td>
            <td class="py-2.5 px-2 align-middle whitespace-nowrap">
                <span class="px-2 py-0.5 rounded-md border font-bold text-[11px] ${getInventoryProductBadgeClass(p.product)}">${escapeHtml(p.product || '-')}</span>
            </td>
            <td class="py-2.5 px-2 align-middle font-semibold text-slate-100">
                <div class="flex items-center gap-2 min-w-0">
                    ${thumbHtml}
                    <div class="min-w-0">
                        <div class="truncate max-w-[260px]" title="${escapeHtml(p.name)}">${escapeHtml(p.name)}</div>
                        ${p.oztechName ? `<div class="text-[10px] text-slate-400 truncate max-w-[260px]">${escapeHtml(p.oztechName)}</div>` : ''}
                    </div>
                </div>
            </td>
            <td class="py-2.5 px-2 align-middle whitespace-nowrap text-slate-300 font-mono">${escapeHtml(p.length)}</td>
            <td class="py-2.5 px-2 align-middle whitespace-nowrap text-slate-300">${escapeHtml(p.color)}</td>
            <td class="py-2.5 px-2 align-middle">
                <div class="flex flex-wrap items-center gap-1">${locChipsHtml}</div>
            </td>
            <td class="py-2.5 px-2 align-middle text-right whitespace-nowrap">
                <div class="inline-flex items-center justify-end gap-1.5">
                    ${statusPillHtml}
                    <div>
                        <strong class="font-mono text-sm font-bold ${totalQtyColor}">${p.totalQty.toLocaleString()}</strong>
                        <span class="text-[10px] text-slate-400">${escapeHtml(p.unit)}</span>
                    </div>
                </div>
            </td>
            <td class="py-2.5 px-2 align-middle text-right whitespace-nowrap">
                <div class="inline-flex items-center justify-end gap-1">
                    <input type="number" min="0" value="${p.safetyStock}" class="inv-part-safety-input w-16 bg-slate-900 border ${p.alertLevel === 'danger' ? 'border-rose-500/50' : (p.alertLevel === 'warning' ? 'border-amber-500/50' : 'border-slate-700')} rounded-lg px-2 py-1 text-right font-mono text-xs text-white focus:border-sky-400 focus:outline-none">
                    <span class="text-[10px] text-slate-400">${escapeHtml(p.unit)}</span>
                </div>
            </td>
            <td class="py-2.5 pl-2 pr-4 align-middle text-right whitespace-nowrap">
                <div class="inline-flex items-center gap-1">
                    ${p.locations[0] ? `<button onclick="event.stopPropagation(); jumpToLocationFromInventory('${escapeJsAttr(p.locations[0].blockId)}', ${p.locations[0].tiers > 1 ? p.locations[0].tier : 'null'});" title="${currentLang === 'en' ? 'Locate on 3D Map' : '3D 맵에서 위치 확인'}" class="px-2 py-1 rounded-lg bg-slate-800 hover:bg-sky-500/20 border border-slate-700 hover:border-sky-400 text-sky-300 text-[11px] font-medium transition">
                        <i class="fa-solid fa-crosshairs"></i>
                    </button>` : ''}
                    <button onclick="event.stopPropagation(); openInventoryAddLocationForPart('${jsCode}')" title="${currentLang === 'en' ? 'Add / Assign 3D Rack Location' : '3D 랙 위치 입력 / 입고'}" class="px-2 py-1 rounded-lg bg-sky-500/15 hover:bg-sky-500/30 border border-sky-500/40 text-sky-300 text-[11px] font-bold transition">
                        <i class="fa-solid fa-plus"></i> ${t('btn_stock_in')}
                    </button>
                </div>
            </td>
        `;

        const safetyInput = tr.querySelector('.inv-part-safety-input');
        if (safetyInput) {
            safetyInput.onclick = (e) => e.stopPropagation();
            safetyInput.onchange = (e) => updatePartSafetyStock(p.code, e.target.value);
            safetyInput.onkeydown = (e) => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    e.target.blur();
                }
            };
        }
        tbody.appendChild(tr);

        if (isExpanded) {
            p.locations.forEach(loc => {
                const floorLabel = loc.floor === 'MEZZANINE' ? '2F' : '1F';
                const tierBadge = loc.tiers > 1 ? formatTier(loc.tier) : (currentLang === 'en' ? formatTier(loc.tier || 1) : loc.layer);
                const tVal = loc.tiers > 1 ? loc.tier : null;
                const sharePct = p.totalQty > 0 ? Math.round((loc.qty / p.totalQty) * 100) : 0;

                const subTr = document.createElement('tr');
                subTr.className = 'bg-slate-900/40 hover:bg-slate-900/80 text-[11px] transition';
                subTr.innerHTML = `
                    <td class="py-2 pl-9 pr-2 align-middle whitespace-nowrap text-slate-400">
                        <span class="inline-flex items-center gap-1 text-slate-400">
                            <i class="fa-solid fa-turn-up fa-rotate-90 text-[9px] text-slate-600"></i>
                            ${escapeHtml(loc.fac)} · ${floorLabel}
                        </span>
                    </td>
                    <td class="py-2 px-2 align-middle whitespace-nowrap text-slate-500 text-[10px]">${escapeHtml(p.product || '-')}</td>
                    <td class="py-2 px-2 align-middle whitespace-nowrap">
                        <div class="inline-flex items-center gap-1.5">
                            <button onclick="jumpToLocationFromInventory('${escapeJsAttr(loc.blockId)}', ${tVal === null ? 'null' : tVal});"
                                title="${currentLang === 'en' ? 'Open on 3D Factory Map' : '3D 공장 지도에서 위치 보기'}"
                                class="px-2 py-0.5 rounded bg-slate-800 hover:bg-sky-500/20 border border-slate-700 hover:border-sky-400 text-sky-300 font-mono font-bold transition">
                                ${escapeHtml(loc.codeLabel)}
                            </button>
                            <span class="px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-300 border border-rose-500/30 font-medium">${escapeHtml(tierBadge)}</span>
                        </div>
                    </td>
                    <td class="py-2 px-2 align-middle whitespace-nowrap text-slate-300 font-mono">${escapeHtml(p.length)}</td>
                    <td class="py-2 px-2 align-middle whitespace-nowrap text-slate-300">${escapeHtml(p.color)}</td>
                    <td class="py-2 px-2 align-middle">
                        <div class="inline-flex items-center gap-1">
                            <button onclick="invAdjustQty('${escapeJsAttr(loc.blockId)}', ${loc.profileIdx}, -10)" class="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[10px] text-slate-300">-10</button>
                            <button onclick="invAdjustQty('${escapeJsAttr(loc.blockId)}', ${loc.profileIdx}, -1)" class="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[10px] text-slate-300">-1</button>
                            <button onclick="invAdjustQty('${escapeJsAttr(loc.blockId)}', ${loc.profileIdx}, 1)" class="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[10px] text-slate-300">+1</button>
                            <button onclick="invAdjustQty('${escapeJsAttr(loc.blockId)}', ${loc.profileIdx}, 10)" class="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[10px] text-slate-300">+10</button>
                        </div>
                    </td>
                    <td class="py-2 px-2 align-middle text-right whitespace-nowrap">
                        <span class="font-mono font-bold ${loc.qty <= 0 ? 'text-rose-400' : 'text-slate-200'}">${loc.qty.toLocaleString()}</span>
                        <span class="text-[10px] text-slate-500">${escapeHtml(p.unit)}</span>
                    </td>
                    <td class="py-2 px-2 align-middle text-right whitespace-nowrap text-slate-500 font-mono">
                        ${sharePct}%
                    </td>
                    <td class="py-2 pl-2 pr-4 align-middle text-right whitespace-nowrap">
                        <div class="inline-flex items-center gap-1">
                            <button onclick="openMoveProfileModal('${escapeJsAttr(loc.blockId)}', ${loc.profileIdx})" class="px-2 py-0.5 rounded bg-indigo-500/15 hover:bg-indigo-500/30 text-indigo-300 border border-indigo-500/30 transition">
                                ${t('btn_move')}
                            </button>
                            <button onclick="openProfileModal('edit', ${loc.profileIdx}, '${escapeJsAttr(loc.blockId)}')" class="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition">
                                ${t('btn_edit')}
                            </button>
                            <button onclick="deleteProfileItem(${loc.profileIdx}, '${escapeJsAttr(loc.blockId)}')" class="px-2 py-0.5 rounded bg-rose-500/15 hover:bg-rose-500/30 text-rose-300 border border-rose-500/30 transition">
                                <i class="fa-solid fa-trash-can"></i>
                            </button>
                        </div>
                    </td>
                `;
                tbody.appendChild(subTr);
            });
        }
    });
}

function renderInventoryPage() {
    updateInventoryNavBadge();
    updateInventorySortIndicators();
    syncInventoryTypeTabUI();

    if (invItemTypeTab === 'PART') {
        renderInventoryPartRows();
        return;
    }

    const allGroups = getGroupedInventoryData(true);
    const productFilter = populateInventoryProductFilterDropdown(allGroups);

    // 전체 KPI 갱신 (프로파일 TOTAL vs 안전재고 기준 경고/위험 집계)
    const dangerGroups = [];
    const warningGroups = [];
    allGroups.forEach(g => {
        if (g.alertLevel === 'danger') dangerGroups.push(g);
        else if (g.alertLevel === 'warning') warningGroups.push(g);
    });

    const kpiLowEl = document.getElementById('inv-kpi-low');
    const alertTotalCount = dangerGroups.length + warningGroups.length;
    if (alertTotalCount === 0) {
        kpiLowEl.textContent = currentLang === 'en' ? '0 alerts' : '알림 0건';
        kpiLowEl.className = 'text-sm sm:text-base font-bold text-emerald-400 block';
    } else {
        kpiLowEl.textContent = currentLang === 'en'
            ? `${dangerGroups.length} Danger · ${warningGroups.length} Warn`
            : `위험 ${dangerGroups.length} · 경고 ${warningGroups.length}`;
        kpiLowEl.className = dangerGroups.length > 0
            ? 'text-sm sm:text-base font-bold text-rose-400 block'
            : 'text-sm sm:text-base font-bold text-amber-400 block';
    }

    renderInventoryAlertBanner(dangerGroups, warningGroups);

    const query = (document.getElementById('inv-search-input').value || '').trim().toUpperCase();
    const facFilter = document.getElementById('inv-filter-fac').value;
    const floorFilter = document.getElementById('inv-filter-floor').value;

    const filteredGroups = allGroups.map(grp => {
        if (productFilter !== 'ALL' && grp.product !== productFilter) return null;

        const matchingLocs = grp.locations.filter(loc => {
            if (facFilter !== 'ALL' && loc.fac !== facFilter) return false;
            if (floorFilter !== 'ALL' && loc.floor !== floorFilter) return false;
            return true;
        });

        if (matchingLocs.length === 0) return null;
        if (invQuickFilter === 'multi' && grp.locations.length < 2) return null;
        if (invQuickFilter === 'low' && grp.alertLevel === 'normal') return null;
        if (invQuickFilter === 'warning' && grp.alertLevel !== 'warning') return null;
        if (invQuickFilter === 'danger' && grp.alertLevel !== 'danger') return null;

        if (query) {
            const groupMatch =
                grp.code.toUpperCase().includes(query) ||
                (grp.product || '').toUpperCase().includes(query) ||
                grp.name.toUpperCase().includes(query) ||
                grp.length.toUpperCase().includes(query) ||
                grp.color.toUpperCase().includes(query);
            const locMatch = matchingLocs.some(loc =>
                loc.codeLabel.toUpperCase().includes(query) ||
                loc.layer.toUpperCase().includes(query)
            );
            if (!groupMatch && !locMatch) return null;
        }

        const filteredTotalQty = matchingLocs.reduce((sum, l) => sum + l.qty, 0);
        return {
            ...grp,
            filteredLocations: matchingLocs,
            filteredTotalQty
        };
    }).filter(Boolean);

    const tbody = document.getElementById('inv-table-body');
    tbody.innerHTML = '';

    if (filteredGroups.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="9" class="py-16 text-center text-slate-400 text-sm">
                    <i class="fa-solid fa-box-open text-3xl text-slate-600 mb-3 block"></i>
                    ${currentLang === 'en' ? 'No matching profile items found.' : '조건에 일치하는 프로파일 재고 항목이 없습니다.'}
                </td>
            </tr>
        `;
        return;
    }

    filteredGroups.forEach(grp => {
        const isMulti = grp.locations.length > 1;
        const isExpanded = expandedInventoryCodes.has(grp.key) || Boolean(query);
        const isPreviewed = previewedProfileKey === grp.key;
        const jsKey = escapeJsAttr(grp.key);

        const rowAlertBg = grp.alertLevel === 'danger'
            ? 'border-l-4 border-l-rose-500 bg-rose-500/[0.06] hover:bg-rose-500/[0.11]'
            : (grp.alertLevel === 'warning'
                ? 'border-l-4 border-l-amber-500 bg-amber-500/[0.05] hover:bg-amber-500/[0.10]'
                : 'hover:bg-slate-900/80');

        const mainTr = document.createElement('tr');
        mainTr.className = `cursor-pointer transition ${
            isPreviewed
                ? `bg-sky-500/10 hover:bg-sky-500/15 ${grp.alertLevel === 'danger' ? 'border-l-4 border-l-rose-500' : (grp.alertLevel === 'warning' ? 'border-l-4 border-l-amber-500' : '')}`
                : rowAlertBg
        }`;
        mainTr.onclick = () => toggleInventoryGroup(grp.key);

        const locationChipsHtml = grp.filteredLocations.map(loc => {
            const tVal = loc.tiers > 1 ? loc.tier : null;
            const tText = tVal ? ` · ${formatTier(tVal)}` : '';
            const isChipFocused = isPreviewed && previewFocusLocation && previewFocusLocation.blockId === loc.blockId && (tVal === null || previewFocusLocation.tier === tVal);
            return `
                <button onclick="event.stopPropagation(); jumpToLocationFromInventory('${escapeJsAttr(loc.blockId)}', ${tVal === null ? 'null' : tVal});"
                    title="${currentLang === 'en' ? 'Open on 3D Factory Map' : '3D 공장 지도에서 위치 보기'}"
                    class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium transition border ${
                        isChipFocused
                            ? 'bg-rose-500/25 border-rose-400 text-rose-200'
                            : 'bg-slate-800 border-slate-700 text-slate-200 hover:border-sky-400 hover:text-sky-300'
                    }">
                    <i class="fa-solid fa-location-dot text-[9px] text-sky-400"></i>
                    <span class="font-mono font-bold">${escapeHtml(loc.codeLabel)}${escapeHtml(tText)}</span>
                    <span class="text-slate-400">(${loc.qty.toLocaleString()})</span>
                </button>
            `;
        }).join('');

        const totalQtyColor = grp.alertLevel === 'danger'
            ? 'text-rose-400'
            : (grp.alertLevel === 'warning' ? 'text-amber-400' : 'text-emerald-400');

        const statusPillHtml = grp.alertLevel === 'danger'
            ? `<span class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/40 text-[10px] font-bold"><i class="fa-solid fa-circle-exclamation text-[9px]"></i> ${t('badge_danger')}</span>`
            : (grp.alertLevel === 'warning'
                ? `<span class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[10px] font-bold"><i class="fa-solid fa-triangle-exclamation text-[9px]"></i> ${t('badge_warning')}</span>`
                : `<span class="inline-flex items-center px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[10px] font-semibold">${t('badge_normal')}</span>`);

        const filteredNote = (grp.filteredTotalQty !== grp.totalQty)
            ? `<div class="text-[10px] text-slate-400">${currentLang === 'en' ? 'All' : '전체'}: ${grp.totalQty.toLocaleString()}</div>`
            : '';

        const catInfo = getCatalogItemByCode(grp.code);
        const profilePreviewMeta = [grp.product, grp.length, grp.color].filter(v => v && v !== '-').join(' · ');
        const catThumbHtml = (catInfo && catInfo.img)
            ? `<img src="${escapeHtml(catInfo.img)}" alt="" title="${currentLang === 'en' ? 'Click to enlarge' : '클릭하여 크게 보기'}" onclick="event.stopPropagation(); openInventoryImagePreview(this.src, '${escapeJsAttr(grp.code)}', '${escapeJsAttr(grp.name)}', '${escapeJsAttr(profilePreviewMeta)}')" class="w-8 h-8 rounded object-contain border border-slate-700 bg-white shrink-0 cursor-zoom-in hover:ring-2 hover:ring-sky-400 hover:scale-110 transition-transform">`
            : '';
        const catOzName = (catInfo && catInfo.oztechName) ? `<div class="text-[10px] text-slate-400 truncate max-w-[240px]">${escapeHtml(catInfo.oztechName)}</div>` : '';

        mainTr.innerHTML = `
            <td class="py-2.5 pl-4 pr-2 align-middle whitespace-nowrap">
                <div class="flex items-center gap-2">
                    <i class="fa-solid fa-chevron-${isExpanded ? 'down' : 'right'} text-slate-500 text-[10px] w-2.5"></i>
                    <span class="font-mono font-bold text-sky-400 bg-slate-900 border border-slate-700 px-2 py-0.5 rounded-md text-[11px]">${escapeHtml(grp.code)}</span>
                    ${isMulti ? `<span class="text-[10px] font-bold px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">${grp.locations.length}${t('unit_locs')}</span>` : ''}
                </div>
            </td>
            <td class="py-2.5 px-2 align-middle whitespace-nowrap">
                <span class="px-2 py-0.5 rounded-md border font-bold text-[11px] ${getInventoryProductBadgeClass(grp.product)}">${escapeHtml(grp.product || '-')}</span>
            </td>
            <td class="py-2.5 px-2 align-middle font-semibold text-slate-100">
                <div class="flex items-center gap-2 min-w-0">
                    ${catThumbHtml}
                    <div class="min-w-0">
                        <div class="truncate max-w-[240px]" title="${escapeHtml(grp.name)}">${escapeHtml(grp.name)}</div>
                        ${catOzName}
                    </div>
                </div>
            </td>
            <td class="py-2.5 px-2 align-middle whitespace-nowrap text-slate-300 font-mono">${escapeHtml(grp.length)}</td>
            <td class="py-2.5 px-2 align-middle whitespace-nowrap text-slate-300">${escapeHtml(grp.color)}</td>
            <td class="py-2.5 px-2 align-middle">
                <div class="flex flex-wrap items-center gap-1">${locationChipsHtml}</div>
            </td>
            <td class="py-2.5 px-2 align-middle text-right whitespace-nowrap">
                <div class="inline-flex items-center justify-end gap-1.5">
                    ${statusPillHtml}
                    <div>
                        <strong class="font-mono text-sm font-bold ${totalQtyColor}">${grp.filteredTotalQty.toLocaleString()}</strong>
                        <span class="text-[10px] text-slate-400">EA</span>
                    </div>
                </div>
                ${filteredNote}
            </td>
            <td class="py-2.5 px-2 align-middle text-right whitespace-nowrap">
                <div class="inline-flex items-center justify-end gap-1">
                    <input type="number" min="0" value="${grp.safetyStock}" class="inv-safety-input w-16 bg-slate-900 border ${grp.alertLevel === 'danger' ? 'border-rose-500/50' : (grp.alertLevel === 'warning' ? 'border-amber-500/50' : 'border-slate-700')} rounded-lg px-2 py-1 text-right font-mono text-xs text-white focus:border-sky-400 focus:outline-none">
                    <span class="text-[10px] text-slate-400">EA</span>
                </div>
            </td>
            <td class="py-2.5 pl-2 pr-4 align-middle text-right whitespace-nowrap">
                <div class="inline-flex items-center gap-1">
                    ${grp.filteredLocations[0] ? `<button onclick="event.stopPropagation(); jumpToLocationFromInventory('${escapeJsAttr(grp.filteredLocations[0].blockId)}', ${grp.filteredLocations[0].tiers > 1 ? grp.filteredLocations[0].tier : 'null'});" title="${currentLang === 'en' ? 'Locate on 3D Map' : '3D 맵에서 위치 확인'}" class="px-2 py-1 rounded-lg bg-slate-800 hover:bg-sky-500/20 border border-slate-700 hover:border-sky-400 text-sky-300 text-[11px] font-medium transition">
                        <i class="fa-solid fa-crosshairs"></i>
                    </button>` : ''}
                    <button onclick="event.stopPropagation(); openInventoryAddLocationForCode('${jsKey}')" class="px-2 py-1 rounded-lg bg-sky-500/15 hover:bg-sky-500/30 border border-sky-500/40 text-sky-300 text-[11px] font-bold transition">
                        <i class="fa-solid fa-plus"></i> ${t('btn_stock_in')}
                    </button>
                </div>
            </td>
        `;

        const safetyInput = mainTr.querySelector('.inv-safety-input');
        if (safetyInput) {
            safetyInput.onclick = (e) => e.stopPropagation();
            safetyInput.onchange = (e) => updateProfileSafetyStock(grp.key, e.target.value);
            safetyInput.onkeydown = (e) => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    e.target.blur();
                }
            };
        }

        tbody.appendChild(mainTr);

        if (isExpanded) {
            grp.filteredLocations.forEach(loc => {
                const floorLabel = loc.floor === 'MEZZANINE' ? '2F' : '1F';
                const tierBadge = loc.tiers > 1 ? formatTier(loc.tier) : (currentLang === 'en' ? formatTier(loc.tier || 1) : loc.layer);
                const tVal = loc.tiers > 1 ? loc.tier : null;
                const sharePct = grp.totalQty > 0 ? Math.round((loc.qty / grp.totalQty) * 100) : 0;

                const subTr = document.createElement('tr');
                subTr.className = 'bg-slate-900/40 hover:bg-slate-900/80 text-[11px] transition';
                subTr.innerHTML = `
                    <td class="py-2 pl-9 pr-2 align-middle whitespace-nowrap text-slate-400">
                        <span class="inline-flex items-center gap-1 text-slate-400">
                            <i class="fa-solid fa-turn-up fa-rotate-90 text-[9px] text-slate-600"></i>
                            ${escapeHtml(loc.fac)} · ${floorLabel}
                        </span>
                    </td>
                    <td class="py-2 px-2 align-middle whitespace-nowrap text-slate-500 text-[10px]">${escapeHtml(grp.product || '-')}</td>
                    <td class="py-2 px-2 align-middle whitespace-nowrap">
                        <div class="inline-flex items-center gap-1.5">
                            <button onclick="jumpToLocationFromInventory('${escapeJsAttr(loc.blockId)}', ${tVal === null ? 'null' : tVal});"
                                title="${currentLang === 'en' ? 'Open on 3D Factory Map' : '3D 공장 지도에서 위치 보기'}"
                                class="px-2 py-0.5 rounded bg-slate-800 hover:bg-sky-500/20 border border-slate-700 hover:border-sky-400 text-sky-300 font-mono font-bold transition">
                                ${escapeHtml(loc.codeLabel)}
                            </button>
                            <span class="px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-300 border border-rose-500/30 font-medium">${escapeHtml(tierBadge)}</span>
                        </div>
                    </td>
                    <td class="py-2 px-2 align-middle whitespace-nowrap text-slate-300 font-mono">${escapeHtml(loc.length)}</td>
                    <td class="py-2 px-2 align-middle whitespace-nowrap text-slate-300">${escapeHtml(loc.color)}</td>
                    <td class="py-2 px-2 align-middle">
                        <div class="inline-flex items-center gap-1">
                            <button onclick="invAdjustQty('${escapeJsAttr(loc.blockId)}', ${loc.profileIdx}, -10)" class="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[10px] text-slate-300">-10</button>
                            <button onclick="invAdjustQty('${escapeJsAttr(loc.blockId)}', ${loc.profileIdx}, -1)" class="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[10px] text-slate-300">-1</button>
                            <button onclick="invAdjustQty('${escapeJsAttr(loc.blockId)}', ${loc.profileIdx}, 1)" class="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[10px] text-slate-300">+1</button>
                            <button onclick="invAdjustQty('${escapeJsAttr(loc.blockId)}', ${loc.profileIdx}, 10)" class="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[10px] text-slate-300">+10</button>
                        </div>
                    </td>
                    <td class="py-2 px-2 align-middle text-right whitespace-nowrap">
                        <span class="font-mono font-bold ${loc.qty <= 0 ? 'text-rose-400' : 'text-slate-200'}">${loc.qty.toLocaleString()}</span>
                        <span class="text-[10px] text-slate-500">EA</span>
                    </td>
                    <td class="py-2 px-2 align-middle text-right whitespace-nowrap text-slate-500 font-mono">
                        ${sharePct}%
                    </td>
                    <td class="py-2 pl-2 pr-4 align-middle text-right whitespace-nowrap">
                        <div class="inline-flex items-center gap-1">
                            <button onclick="openMoveProfileModal('${escapeJsAttr(loc.blockId)}', ${loc.profileIdx})" class="px-2 py-0.5 rounded bg-indigo-500/15 hover:bg-indigo-500/30 text-indigo-300 border border-indigo-500/30 transition">
                                ${t('btn_move')}
                            </button>
                            <button onclick="openProfileModal('edit', ${loc.profileIdx}, '${escapeJsAttr(loc.blockId)}')" class="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition">
                                ${t('btn_edit')}
                            </button>
                            <button onclick="deleteProfileItem(${loc.profileIdx}, '${escapeJsAttr(loc.blockId)}')" class="px-2 py-0.5 rounded bg-rose-500/15 hover:bg-rose-500/30 text-rose-300 border border-rose-500/30 transition">
                                <i class="fa-solid fa-trash-can"></i>
                            </button>
                        </div>
                    </td>
                `;
                tbody.appendChild(subTr);
            });
        }
    });
}

function jumpToLocationFromInventory(blockId, tier = null) {
    switchPage('map');
    setTimeout(() => {
        selectBlock(blockId, true, tier);
        const data = factoryBlocksData.find(b => b.id === blockId);
        if (data) {
            const tierText = tier ? ` (${formatTier(tier)})` : '';
            showToast(currentLang === 'en'
                ? `Moved to [${data.codeLabel}${tierText}]`
                : `[${data.codeLabel}${tierText}] 구역으로 이동했습니다.`);
        }
    }, 80);
}

function openInventoryAddModal() {
    const defaultRack = selectedBlockId || (factoryBlocksData[0] && factoryBlocksData[0].id);
    if (!defaultRack) {
        showToast(currentLang === 'en' ? 'Please create a rack first.' : '먼저 랙을 생성해주세요.');
        return;
    }
    openProfileModal('add', null, defaultRack, null);
    setProfileModalCatalogFilter(invItemTypeTab === 'PART' ? 'PART' : 'PROFILE');
}

function openInventoryAddLocationForCode(normKey) {
    const grp = getGroupedInventoryData().find(g => g.key === normKey);
    if (!grp || grp.locations.length === 0) return;
    const sampleLoc = grp.locations[0];
    // 현재 보관되지 않은 다른 랙이 있으면 우선 제안
    const usedRackIds = new Set(grp.locations.map(l => l.blockId));
    const unusedRack = factoryBlocksData.find(b => !usedRackIds.has(b.id));
    const targetRackId = unusedRack ? unusedRack.id : sampleLoc.blockId;

    openProfileModal('add', null, targetRackId, sampleLoc.profile);
}

function invAdjustQty(blockId, profileIdx, delta) {
    const data = factoryBlocksData.find(b => b.id === blockId);
    if (!data || !data.profiles[profileIdx]) return;
    const item = data.profiles[profileIdx];
    item.qty = Math.max(0, (Number(item.qty) || 0) + delta);
    recalculateBlockStatus(data);
    if (item && item.code) {
        syncPartRackSummaryToCatalog(item.code);
    }
    saveFactoryData();
    const normKey = getProfileGroupKey(item);
    previewProfileOn3D(normKey, blockId, (data.tiers || 1) > 1 ? (item.tier || 1) : null);
    renderInventoryPage();
    if (delta < 0) {
        notifyStockAlertForGroup(normKey);
    }
}

function openMoveProfileModal(blockId, profileIdx, preferredTargetBlockId = null, preferredTargetTier = null) {
    const sourceData = factoryBlocksData.find(b => b.id === blockId);
    if (!sourceData || !sourceData.profiles[profileIdx]) return;
    const item = sourceData.profiles[profileIdx];
    const catItem = getCatalogItemByCode(item.code);
    const displayName = (catItem ? formatProfileEnglishName(catItem) : '') || item.name;

    moveSource = { blockId, profileIdx };
    const tierLabel = sourceData.tiers > 1 ? formatTier(item.tier || 1) : (currentLang === 'en' ? formatTier(item.tier || 1) : (item.layer || '1단'));
    document.getElementById('move-item-code').textContent = item.code || '-';
    document.getElementById('move-item-source').textContent = currentLang === 'en'
        ? `Current: ${sourceData.codeLabel} · ${tierLabel} (${item.qty} EA)`
        : `현재 위치: ${sourceData.codeLabel} · ${tierLabel} (보유 ${item.qty} EA)`;
    document.getElementById('move-item-name').textContent = displayName;
    document.getElementById('move-qty').value = item.qty;
    document.getElementById('move-qty').max = item.qty;

    const rackSelect = document.getElementById('move-target-rack');
    rackSelect.innerHTML = '';
    factoryBlocksData.forEach(b => {
        const opt = document.createElement('option');
        opt.value = b.id;
        opt.textContent = `${b.codeLabel} (${b.fac} · ${b.floor === 'MEZZANINE' ? '2F' : '1F'})`;
        rackSelect.appendChild(opt);
    });
    const otherRack = factoryBlocksData.find(b => b.id !== blockId);
    rackSelect.value = (preferredTargetBlockId && factoryBlocksData.some(b => b.id === preferredTargetBlockId))
        ? preferredTargetBlockId
        : (otherRack ? otherRack.id : blockId);
    onMoveTargetRackChange(preferredTargetTier);

    document.getElementById('move-profile-modal').classList.remove('hidden');
    setTimeout(() => {
        const qtyInput = document.getElementById('move-qty');
        if (qtyInput) {
            qtyInput.focus();
            qtyInput.select();
        }
    }, 30);
}

function closeMoveProfileModal() {
    document.getElementById('move-profile-modal').classList.add('hidden');
    moveSource = null;
}

function onMoveTargetRackChange(preferredTier = null) {
    const rackId = document.getElementById('move-target-rack').value;
    const rackData = factoryBlocksData.find(b => b.id === rackId);
    const tierSelect = document.getElementById('move-target-tier');
    const tierCount = rackData ? (rackData.tiers || 1) : 1;
    tierSelect.innerHTML = '';
    for (let t = 1; t <= tierCount; t++) {
        const opt = document.createElement('option');
        opt.value = t;
        opt.textContent = formatTier(t);
        tierSelect.appendChild(opt);
    }
    if (preferredTier !== null && preferredTier !== undefined) {
        const clamped = Math.min(tierCount, Math.max(1, parseInt(preferredTier) || 1));
        tierSelect.value = clamped;
    }
}

function setMoveMaxQty() {
    if (!moveSource) return;
    const sourceData = factoryBlocksData.find(b => b.id === moveSource.blockId);
    if (!sourceData || !sourceData.profiles[moveSource.profileIdx]) return;
    document.getElementById('move-qty').value = sourceData.profiles[moveSource.profileIdx].qty;
}

function confirmMoveProfile() {
    if (!moveSource) return;
    const sourceData = factoryBlocksData.find(b => b.id === moveSource.blockId);
    const item = sourceData && sourceData.profiles[moveSource.profileIdx];
    if (!sourceData || !item) return;

    const targetRackId = document.getElementById('move-target-rack').value;
    const targetTier = parseInt(document.getElementById('move-target-tier').value) || 1;
    const targetData = factoryBlocksData.find(b => b.id === targetRackId);
    if (!targetData) return;

    const moveQty = parseInt(document.getElementById('move-qty').value) || 0;
    const currentQty = Number(item.qty) || 0;
    if (moveQty <= 0 || moveQty > currentQty) {
        showToast(`이동 수량은 1 ~ ${currentQty} EA 사이로 입력해주세요.`);
        return;
    }

    if (sourceData.id === targetData.id && (item.tier || 1) === targetTier) {
        showToast("현재 위치와 동일한 랙/단입니다. 다른 위치를 선택해주세요.");
        return;
    }

    // 대상 랙/단에 동일 품목이 이미 있으면 수량 합산, 없으면 새 항목 생성
    const movedKey = getProfileGroupKey(item);
    const existingTarget = targetData.profiles.find(p =>
        getProfileGroupKey(p) === movedKey &&
        (p.tier || 1) === targetTier
    );

    if (existingTarget) {
        existingTarget.qty = (Number(existingTarget.qty) || 0) + moveQty;
    } else {
        const cloned = JSON.parse(JSON.stringify(item));
        if (moveQty < currentQty) {
            delete cloned._invId;
        }
        cloned.tier = targetTier;
        cloned.layer = formatTier(targetTier);
        cloned.qty = moveQty;
        targetData.profiles.push(cloned);
    }

    if (moveQty >= currentQty) {
        sourceData.profiles.splice(moveSource.profileIdx, 1);
    } else {
        item.qty = currentQty - moveQty;
    }

    recalculateBlockStatus(sourceData);
    recalculateBlockStatus(targetData);
    expandedInventoryCodes.add(movedKey);
    if (item && item.code) {
        syncPartRackSummaryToCatalog(item.code);
    }
    saveFactoryData();
    closeMoveProfileModal();

    if (currentPage === 'map') {
        selectBlock(targetData.id, false, (targetData.tiers || 1) > 1 ? targetTier : null);
    } else {
        const activeBlock = factoryBlocksData.find(b => b.id === selectedBlockId);
        if (activeBlock) renderSidePanel(activeBlock, selectedTier);
        previewProfileOn3D(movedKey, targetData.id, (targetData.tiers || 1) > 1 ? targetTier : null);
        renderInventoryPage();
    }
    const movedLabel = item.code || item.name;
    showToast(currentLang === 'en'
        ? `Moved ${moveQty.toLocaleString()} EA of [${movedLabel}] to ${targetData.codeLabel} (${formatTier(targetTier)}).`
        : `[${movedLabel}] ${moveQty.toLocaleString()} EA를 ${targetData.codeLabel} (${formatTier(targetTier)})으로 이동했습니다.`);
}

/**
 * 7-3. Excel (.xlsx / .xls / .csv) 내보내기 / 가져오기
 */
let pendingExcelImport = null;

function exportToExcel() {
    if (typeof XLSX === 'undefined') {
        showToast(currentLang === 'en' ? 'Excel library failed to load. Please check network.' : '엑셀 라이브러리를 불러오지 못했습니다. 네트워크 연결을 확인해주세요.');
        return;
    }

    const inventoryRows = [];
    factoryBlocksData.forEach(block => {
        (block.profiles || []).forEach(p => {
            inventoryRows.push({
                RackCode: block.codeLabel,
                Facility: block.fac,
                Floor: block.floor === 'MEZZANINE' ? '2F' : '1F',
                Tier: p.tier || 1,
                Layer: p.layer || `${p.tier || 1}단`,
                ProfileCode: p.code || '',
                ProfileName: p.name || '',
                Length: getProfileLength(p) || '-',
                Color: getProfileColor(p) || '-',
                Material: p.material || 'A6063-T5',
                Qty: Number(p.qty) || 0,
                MinQty: Number(p.minQty) || 0
            });
        });
    });

    const rackRows = factoryBlocksData.map(b => ({
        RackCode: b.codeLabel,
        Facility: b.fac,
        Floor: b.floor === 'MEZZANINE' ? '2F' : '1F',
        Tiers: b.tiers || 1,
        Name: b.name || b.codeLabel,
        Desc: b.desc || '',
        PosX: Number(b.pos.x),
        PosY: Number(b.pos.y),
        PosZ: Number(b.pos.z),
        Width: Number(b.size.w),
        Height: Number(b.size.h),
        Depth: Number(b.size.d)
    }));

    const wb = XLSX.utils.book_new();
    const wsInv = XLSX.utils.json_to_sheet(inventoryRows.length > 0 ? inventoryRows : [{
        RackCode: '', Facility: 'Fac C', Floor: '1F', Tier: 1, Layer: '1단',
        ProfileCode: '', ProfileName: '', Length: '', Color: '', Material: 'A6063-T5', Qty: 0, MinQty: 0
    }]);
    wsInv['!cols'] = [
        { wch: 14 }, { wch: 10 }, { wch: 8 }, { wch: 6 }, { wch: 12 },
        { wch: 18 }, { wch: 32 }, { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 10 }, { wch: 10 }
    ];
    XLSX.utils.book_append_sheet(wb, wsInv, 'Inventory');

    const wsRacks = XLSX.utils.json_to_sheet(rackRows);
    wsRacks['!cols'] = [
        { wch: 14 }, { wch: 10 }, { wch: 8 }, { wch: 8 }, { wch: 28 }, { wch: 36 },
        { wch: 8 }, { wch: 8 }, { wch: 8 }, { wch: 8 }, { wch: 8 }, { wch: 8 }
    ];
    XLSX.utils.book_append_sheet(wb, wsRacks, 'Racks');

    const today = new Date().toISOString().slice(0, 10);
    const filename = `smart_factory_inventory_${today}.xlsx`;
    XLSX.writeFile(wb, filename);
    showToast(currentLang === 'en' ? `Exported ${inventoryRows.length} items to ${filename}` : `엑셀 파일(${filename})로 ${inventoryRows.length}건이 내보내졌습니다.`);
}

function triggerExcelImport() {
    if (typeof XLSX === 'undefined') {
        showToast(currentLang === 'en' ? 'Excel library failed to load. Please check network.' : '엑셀 라이브러리를 불러오지 못했습니다. 네트워크 연결을 확인해주세요.');
        return;
    }
    const input = document.getElementById('excel-file-input');
    input.value = '';
    input.click();
}

function normalizeColKey(k) {
    return String(k || '').trim().toLowerCase().replace(/[\s_\-()./]/g, '');
}

function pickExcelCol(row, aliases, fallback = '') {
    const entries = Object.entries(row);
    for (const alias of aliases) {
        const target = normalizeColKey(alias);
        const found = entries.find(([k]) => normalizeColKey(k) === target);
        if (found && found[1] !== undefined && found[1] !== null && String(found[1]).trim() !== '') {
            return found[1];
        }
    }
    return fallback;
}

function normalizeFloorValue(rawFloor, rackCode = '') {
    const s = String(rawFloor || '').trim().toUpperCase();
    if (s === '2F' || s === 'MEZZANINE' || s.includes('2층')) return 'MEZZANINE';
    if (s === '1F' || s === 'GROUND' || s.includes('1층')) return 'GROUND';
    if (String(rackCode).toUpperCase().includes('-2F-')) return 'MEZZANINE';
    return 'GROUND';
}

function normalizeFacValue(rawFac, rackCode = '') {
    const s = String(rawFac || '').trim().toUpperCase();
    if (s.includes('C')) return 'Fac C';
    if (s.includes('A')) return 'Fac A';
    if (s.includes('B')) return 'Fac B';
    const rc = String(rackCode).trim().toUpperCase();
    if (rc.startsWith('C-')) return 'Fac C';
    if (rc.startsWith('A-')) return 'Fac A';
    if (rc.startsWith('B-')) return 'Fac B';
    return 'Fac C';
}

function findMatchingBlockByCode(rawCode) {
    const clean = String(rawCode || '').trim().toUpperCase();
    if (!clean) return null;
    const compact = clean.replace(/\s+/g, '');
    return (factoryBlocksData || []).find(b => {
        const idUp = String(b.id || '').trim().toUpperCase();
        const lblUp = String(b.codeLabel || '').trim().toUpperCase();
        return idUp === clean || lblUp === clean || idUp.replace(/\s+/g, '') === compact || lblUp.replace(/\s+/g, '') === compact;
    }) || null;
}

function parseLocationStringToRackEntries(rawLoc, fallbackQty = 0) {
    const text = String(rawLoc || '').trim();
    if (!text) return [];
    if (/^(?:-|n\/?a|none|null|tbd|parts?\s*shelf|shelf|unassigned|미배정|미지정|없음)$/i.test(text)) {
        return [];
    }

    const segments = text
        .split(/[,;\n]+/)
        .map(s => s.trim())
        .filter(Boolean);

    const parsed = [];
    segments.forEach(rawSeg => {
        let seg = rawSeg.trim();
        if (!seg || /^(?:-|n\/?a|none|parts?\s*shelf|shelf|unassigned|미배정|없음)$/i.test(seg)) return;

        // 1. Optional trailing quantity e.g. "(100)" or "(100 EA)"
        let explicitQty = null;
        const qtyMatch = seg.match(/\(\s*(\d+(?:\.\d+)?)\s*(?:ea|pcs?|pair|set|개|본)?\s*\)\s*$/i);
        if (qtyMatch) {
            explicitQty = Math.max(0, Math.round(Number(qtyMatch[1]) || 0));
            seg = seg.slice(0, qtyMatch.index).trim();
        }
        if (!seg) return;

        // 2. Direct exact match against an existing 3D rack (default L1)
        const directBlock = findMatchingBlockByCode(seg);
        if (directBlock) {
            parsed.push({
                rackCode: directBlock.id,
                fac: directBlock.fac,
                floor: directBlock.floor,
                tier: 1,
                layer: formatTier(1),
                explicitQty,
                matchedExisting: true
            });
            return;
        }

        // 3. Extract explicit level/tier suffix: "·L2", " L2", "-L2", "/ L2", "(L2)", "Level 2", "Tier 2", "2단"
        let tier = 1;
        let hasExplicitTier = false;
        const levelPatterns = [
            /(?:\s*[·•/|,:_-]\s*|\s+)\(?\s*(?:L|LEVEL|TIER)\s*(\d{1,2})\s*\)?\s*$/i,
            /(?:\s*[·•/|,:_-]\s*|\s+)\(?\s*(\d{1,2})\s*단\s*\)?\s*$/i
        ];
        for (const pat of levelPatterns) {
            const m = seg.match(pat);
            if (m) {
                tier = Math.min(10, Math.max(1, parseInt(m[1], 10) || 1));
                seg = seg.slice(0, m.index).trim();
                hasExplicitTier = true;
                break;
            }
        }
        seg = seg.replace(/[\s·•/|,:_-]+$/, '').trim();
        if (!seg || /^(?:-|n\/?a|none|parts?\s*shelf|shelf|warehouse|bin|box|floor|unassigned|미배정|없음)$/i.test(seg)) {
            return;
        }

        const matchedBlock = findMatchingBlockByCode(seg);
        if (matchedBlock) {
            parsed.push({
                rackCode: matchedBlock.id,
                fac: matchedBlock.fac,
                floor: matchedBlock.floor,
                tier,
                layer: formatTier(tier),
                explicitQty,
                matchedExisting: true
            });
            return;
        }

        // 4. Unlisted rack code: accept only structured rack codes (e.g. "C-1R-A", "A-2F-B1") or explicit tier notation
        const cleanRackCode = seg.replace(/\s+/g, '-').toUpperCase();
        const looksLikeRackCode = hasExplicitTier || /^[A-Z0-9]{1,6}-[A-Z0-9-]+$/i.test(cleanRackCode);
        if (!looksLikeRackCode) return;

        parsed.push({
            rackCode: cleanRackCode,
            fac: normalizeFacValue('', cleanRackCode),
            floor: normalizeFloorValue('', cleanRackCode),
            tier,
            layer: formatTier(tier),
            explicitQty,
            matchedExisting: false
        });
    });

    if (parsed.length === 0) return [];

    const hasAnyExplicitQty = parsed.some(e => e.explicitQty !== null);
    const safeFallbackQty = Math.max(0, Math.round(Number(fallbackQty) || 0));
    const mergedMap = new Map();

    parsed.forEach((entry, idx) => {
        const entryQty = hasAnyExplicitQty
            ? (entry.explicitQty !== null ? entry.explicitQty : 0)
            : (idx === 0 ? safeFallbackQty : 0);
        const key = `${entry.rackCode.toUpperCase()}::${entry.tier}`;
        if (mergedMap.has(key)) {
            mergedMap.get(key).qty += entryQty;
        } else {
            mergedMap.set(key, {
                rackCode: entry.rackCode,
                fac: entry.fac,
                floor: entry.floor,
                tier: entry.tier,
                layer: entry.layer,
                qty: entryQty,
                matchedExisting: entry.matchedExisting
            });
        }
    });

    return Array.from(mergedMap.values());
}

function isRackItemPartType(p) {
    if (!p) return false;
    if (String(p.itemType || '').trim().toUpperCase() === 'PART') return true;
    const cat = p.code ? getCatalogItemByCode(p.code) : null;
    return Boolean(cat && cat.type === 'PART');
}

function handleExcelFileSelect(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(e) {
        try {
            const data = new Uint8Array(e.target.result);
            const wb = XLSX.read(data, { type: 'array' });

            const invSheetName = wb.SheetNames.find(n => ['inventory', 'partinventory', 'parts', '재고', '품목'].includes(n.trim().toLowerCase())) || wb.SheetNames[0];
            const rackSheetName = wb.SheetNames.find(n => ['racks', 'rack', '랙'].includes(n.trim().toLowerCase()) && n !== invSheetName);

            const rawInv = invSheetName ? XLSX.utils.sheet_to_json(wb.Sheets[invSheetName], { defval: '' }) : [];
            const rawRacks = rackSheetName ? XLSX.utils.sheet_to_json(wb.Sheets[rackSheetName], { defval: '' }) : [];

            const firstRowKeys = (rawInv[0] && typeof rawInv[0] === 'object') ? Object.keys(rawInv[0]).map(normalizeColKey) : [];
            const sheetHasLocationCol = firstRowKeys.some(k => ['location', 'racklocation', '보관위치', '위치', 'rackcode', 'rack', 'rackid', '랙코드', '랙', '보관랙', '구역'].includes(k));
            const sheetLooksLikePartExport = (invSheetName && invSheetName.trim().toLowerCase() === 'partinventory')
                || firstRowKeys.includes('partname')
                || (firstRowKeys.includes('stockqty') && firstRowKeys.includes('safetystock'));

            const parsedInv = [];
            const parsedPartStock = [];
            rawInv.forEach(row => {
                const rackCode = String(pickExcelCol(row, ['RackCode', 'Rack', 'RackID', '랙코드', '랙', '보관랙', '구역'], '')).trim();
                const rawLocation = String(pickExcelCol(row, ['Location', 'RackLocation', '보관위치', '위치'], '')).trim();
                const profileCode = String(pickExcelCol(row, ['ProfileCode', 'PartCode', 'Code', '프로파일코드', '파트코드', '코드', '품목코드'], '')).trim();
                const profileName = String(pickExcelCol(row, ['ProfileName', 'PartName', 'PART NAME(Eng)', 'Name', '품목명', '프로파일명', '파트명'], '')).trim();
                if (!profileCode && !profileName) return;

                const qty = Math.max(0, Number(pickExcelCol(row, ['Qty', 'StockQty', 'Quantity', '수량', '재고', '현재재고'], 0)) || 0);
                const minQty = Math.max(0, Number(pickExcelCol(row, ['MinQty', 'SafetyStock', '안전재고', '최소수량'], 0)) || 0);
                const length = String(pickExcelCol(row, ['Length', 'Size', 'SIZE', '길이', '사이즈', '규격'], '-')).trim() || '-';
                const color = String(pickExcelCol(row, ['Color', 'Colour', '색상'], '-')).trim() || '-';
                const rawPartType = String(pickExcelCol(row, ['Type', 'PartType', '타입'], '')).trim().toUpperCase();
                const catMatch = profileCode ? getCatalogItemByCode(profileCode) : null;

                const isPartRow = (catMatch && catMatch.type === 'PART')
                    || ['PART', 'BRACKET', 'IDLER'].includes(rawPartType)
                    || (invItemTypeTab === 'PART' && (!catMatch || catMatch.type === 'PART'))
                    || (sheetLooksLikePartExport && (!catMatch || catMatch.type === 'PART'));

                if (isPartRow) {
                    const tierColVal = Math.max(1, parseInt(pickExcelCol(row, ['Tier', 'Level', '단수', '단'], 1), 10) || 1);
                    let rackLocations = [];
                    if (rackCode) {
                        const directMatched = findMatchingBlockByCode(rackCode);
                        const resolvedCode = directMatched ? directMatched.id : rackCode.toUpperCase();
                        rackLocations = [{
                            rackCode: resolvedCode,
                            fac: directMatched ? directMatched.fac : normalizeFacValue(pickExcelCol(row, ['Facility', 'Fac', '동', '소속동'], ''), resolvedCode),
                            floor: directMatched ? directMatched.floor : normalizeFloorValue(pickExcelCol(row, ['Floor', '층', '층수'], ''), resolvedCode),
                            tier: tierColVal,
                            layer: formatTier(tierColVal),
                            qty
                        }];
                    } else if (rawLocation) {
                        rackLocations = parseLocationStringToRackEntries(rawLocation, qty);
                    }

                    const product = String(pickExcelCol(row, ['Product', '제품', '제품군'], '')).trim().toUpperCase();
                    const madeIn = String(pickExcelCol(row, ['MADE IN', 'MadeIn', '원산지'], '')).trim().toUpperCase();
                    const rawActive = String(pickExcelCol(row, ['ACTIVE', 'Active'], '')).trim().toUpperCase();
                    const active = rawActive ? (rawActive === 'NO' ? 'NO' : 'YES') : '';
                    const manufacture = String(pickExcelCol(row, ['Manufacture', 'Manufacturer', '제조사'], '')).trim().toUpperCase();
                    const oztechName = String(pickExcelCol(row, ['OZTECH NAME', 'OztechName', '한글명'], '')).trim();
                    const itemNo = parseInt(pickExcelCol(row, ['No.', 'No', 'ItemNo', '번호'], ''), 10) || 0;
                    const unit = String(pickExcelCol(row, ['Unit', '단위'], '')).trim().toUpperCase();
                    parsedPartStock.push({
                        no: itemNo,
                        code: profileCode,
                        name: profileName || profileCode,
                        oztechName,
                        product,
                        partType: rawPartType,
                        madeIn,
                        active,
                        manufacture,
                        qty,
                        minQty,
                        length,
                        color,
                        unit,
                        location: rawLocation || 'Parts Shelf',
                        hasLocationCol: sheetHasLocationCol,
                        rackLocations
                    });
                    return;
                }

                // Profile row: support either RackCode + Tier OR Location column ("C-1R-A · L1")
                if (!rackCode && rawLocation) {
                    const locEntries = parseLocationStringToRackEntries(rawLocation, qty);
                    const material = String(pickExcelCol(row, ['Material', '재질'], 'A6063-T5')).trim() || 'A6063-T5';
                    locEntries.forEach(loc => {
                        parsedInv.push({
                            rackCode: loc.rackCode,
                            fac: loc.fac,
                            floor: loc.floor,
                            tier: loc.tier,
                            layer: loc.layer,
                            code: profileCode,
                            name: profileName || profileCode,
                            length,
                            color,
                            material,
                            qty: loc.qty,
                            minQty,
                            itemType: 'PROFILE'
                        });
                    });
                    return;
                }

                if (!rackCode) return;

                const tierNum = Math.max(1, parseInt(pickExcelCol(row, ['Tier', 'Level', '단수', '단'], 1), 10) || 1);
                const fac = normalizeFacValue(pickExcelCol(row, ['Facility', 'Fac', '동', '소속동'], ''), rackCode);
                const floor = normalizeFloorValue(pickExcelCol(row, ['Floor', '층', '층수'], ''), rackCode);
                const layer = String(pickExcelCol(row, ['Layer', '위치라벨', '위치'], formatTier(tierNum))).trim() || formatTier(tierNum);
                const material = String(pickExcelCol(row, ['Material', '재질'], 'A6063-T5')).trim() || 'A6063-T5';

                parsedInv.push({
                    rackCode,
                    fac,
                    floor,
                    tier: tierNum,
                    layer,
                    code: profileCode,
                    name: profileName || profileCode,
                    length,
                    color,
                    material,
                    qty,
                    minQty,
                    itemType: 'PROFILE'
                });
            });

            const parsedRacks = rawRacks.map(row => {
                const rackCode = String(pickExcelCol(row, ['RackCode', 'Rack', 'RackID', 'ID', '랙코드', '랙'], '')).trim();
                if (!rackCode) return null;
                const fac = normalizeFacValue(pickExcelCol(row, ['Facility', 'Fac', '동'], ''), rackCode);
                const floor = normalizeFloorValue(pickExcelCol(row, ['Floor', '층'], ''), rackCode);
                const tiers = Math.min(10, Math.max(1, parseInt(pickExcelCol(row, ['Tiers', 'Tier', '단수'], 1)) || 1));
                const name = String(pickExcelCol(row, ['Name', '랙명칭', '명칭'], rackCode)).trim() || rackCode;
                const desc = String(pickExcelCol(row, ['Desc', 'Description', '상세설명', '설명'], `${fac} • ${floor === 'MEZZANINE' ? '2F' : '1F'}`)).trim();
                const x = Number(pickExcelCol(row, ['PosX', 'X', 'X좌표'], 0)) || 0;
                const y = floor === 'MEZZANINE' ? 6.5 : 0;
                const z = Number(pickExcelCol(row, ['PosZ', 'Z', 'Z좌표'], 3.5)) || 3.5;
                const w = Math.max(0.5, Number(pickExcelCol(row, ['Width', 'W', '가로'], 2.0)) || 2.0);
                const h = Math.max(0.5, Number(pickExcelCol(row, ['Height', 'H', '높이'], 2.5)) || 2.5);
                const d = Math.max(0.5, Number(pickExcelCol(row, ['Depth', 'D', '깊이'], 8.0)) || 8.0);

                return {
                    id: rackCode,
                    fac,
                    floor,
                    codeLabel: rackCode,
                    name,
                    desc,
                    pos: { x, y, z },
                    size: { w, h, d },
                    status: 'normal',
                    tiers,
                    profiles: []
                };
            }).filter(Boolean);

            if (parsedInv.length === 0 && parsedRacks.length === 0 && parsedPartStock.length === 0) {
                showToast(currentLang === 'en' ? 'No valid inventory rows found in Excel file.' : '엑셀 파일에서 유효한 재고 데이터를 찾지 못했습니다.');
                return;
            }

            pendingExcelImport = { inventoryRows: parsedInv, rackRows: parsedRacks, partStockRows: parsedPartStock };
            document.getElementById('excel-import-filename').textContent = file.name;
            const totalItemRows = parsedInv.length + parsedPartStock.length;
            const partLocRecognizedCount = parsedPartStock.filter(r => Array.isArray(r.rackLocations) && r.rackLocations.length > 0).length;
            if (parsedPartStock.length > 0 && parsedInv.length === 0 && parsedRacks.length === 0) {
                document.getElementById('excel-import-summary').textContent = currentLang === 'en'
                    ? `Parts: ${parsedPartStock.length} rows (${partLocRecognizedCount} with 3D Rack Locations)`
                    : `파트 ${parsedPartStock.length}건 (3D 랙 위치 인식 ${partLocRecognizedCount}건)`;
            } else {
                document.getElementById('excel-import-summary').textContent = currentLang === 'en'
                    ? `Inventory: ${totalItemRows} rows${partLocRecognizedCount > 0 ? ` (${partLocRecognizedCount} part rack locs)` : ''}, Racks: ${parsedRacks.length}`
                    : `품목 ${totalItemRows}건${partLocRecognizedCount > 0 ? ` (파트 3D 위치 ${partLocRecognizedCount}건)` : ''}, 랙 ${parsedRacks.length}개`;
            }
            document.getElementById('excel-import-modal').classList.remove('hidden');
        } catch (err) {
            console.error('Excel import parse error:', err);
            showToast(currentLang === 'en' ? 'Failed to read Excel file.' : '엑셀 파일을 읽는 중 오류가 발생했습니다.');
        }
    };
    reader.readAsArrayBuffer(file);
}

function closeExcelImportModal() {
    document.getElementById('excel-import-modal').classList.add('hidden');
    pendingExcelImport = null;
}

function ensureRackExistsFromImport(row) {
    let block = factoryBlocksData.find(b => b.id.toUpperCase() === row.rackCode.toUpperCase());
    if (!block) {
        const facCenterMap = { 'Fac C': -18.5, 'Fac A': -1.5, 'Fac B': 17.5 };
        const newRack = {
            id: row.rackCode,
            fac: row.fac,
            floor: row.floor,
            codeLabel: row.rackCode,
            name: `${row.rackCode}`,
            desc: `${row.fac} • ${row.floor === 'MEZZANINE' ? '2F' : '1F'}`,
            pos: { x: facCenterMap[row.fac] ?? 0, y: row.floor === 'MEZZANINE' ? 6.5 : 0, z: 3.5 },
            size: { w: 2.0, h: Math.max(2.2, row.tier * 0.7), d: 8.0 },
            status: 'normal',
            tiers: Math.min(10, Math.max(1, row.tier)),
            profiles: []
        };
        factoryBlocksData.push(newRack);
        block = newRack;
    } else if (row.tier > (block.tiers || 1)) {
        block.tiers = Math.min(10, row.tier);
    }
    return block;
}

function applyExcelImport(mode) {
    if (!pendingExcelImport) return;
    const { inventoryRows, rackRows, partStockRows = [] } = pendingExcelImport;

    if (partStockRows.length > 0 && inventoryRows.length === 0 && rackRows.length === 0) {
        let updatedParts = 0;
        let addedParts = 0;
        let placedPartCount = 0;
        let rackDataChanged = false;

        // Preserve existing Part metadata (images, unitCost, category, origin, maker) even in replace mode
        const prevPartByCode = new Map();
        (masterCatalogData || []).forEach(it => {
            if (it && it.type === 'PART' && it.code) {
                prevPartByCode.set(String(it.code).trim().toUpperCase(), it);
            }
        });

        if (mode === 'replace') {
            masterCatalogData = (masterCatalogData || []).filter(it => it && it.type !== 'PART');
            // Clear ONLY PART placements on 3D racks — keep ALL PROFILE rack items untouched!
            (factoryBlocksData || []).forEach(b => {
                const beforeLen = (b.profiles || []).length;
                b.profiles = (b.profiles || []).filter(p => !isRackItemPartType(p));
                if (b.profiles.length !== beforeLen) rackDataChanged = true;
            });
        }

        let maxNo = (masterCatalogData || [])
            .filter(it => it && it.type === 'PART')
            .reduce((mx, it) => Math.max(mx, Number(it.no) || 0), 0);

        const removePartFromAllRacks = (codeUp) => {
            let removed = false;
            (factoryBlocksData || []).forEach(b => {
                const beforeLen = (b.profiles || []).length;
                b.profiles = (b.profiles || []).filter(p => String(p.code || '').trim().toUpperCase() !== codeUp);
                if (b.profiles.length !== beforeLen) removed = true;
            });
            return removed;
        };

        partStockRows.forEach(row => {
            const cleanCode = String(row.code || '').trim().toUpperCase();
            if (!cleanCode) return;
            const prev = prevPartByCode.get(cleanCode);
            let cat = getCatalogItemByCode(cleanCode);

            if (cat && cat.type === 'PART') {
                cat.stockQty = row.qty;
                cat.minQty = row.minQty;
                if (row.location) cat.location = row.location;
                if (row.name) cat.partNameEng = row.name;
                if (row.oztechName) cat.oztechName = row.oztechName;
                if (row.product) cat.product = row.product;
                if (row.partType) cat.partType = row.partType;
                if (row.madeIn) cat.madeIn = row.madeIn;
                if (row.active) cat.active = row.active === 'NO' ? 'NO' : 'YES';
                if (row.manufacture) cat.manufacture = row.manufacture;
                if (row.length && row.length !== '-') { cat.size = row.length; cat.length = row.length; }
                if (row.color && row.color !== '-') cat.colour = row.color;
                if (row.unit) cat.unit = row.unit;
                updatedParts++;
            } else {
                const resolvedNo = row.no > 0 ? row.no : (prev && Number(prev.no) > 0 ? Number(prev.no) : ++maxNo);
                if (resolvedNo > maxNo) maxNo = resolvedNo;
                const newPart = {
                    no: resolvedNo,
                    code: prev ? prev.code : cleanCode,
                    product: row.product || prev?.product || resolveItemProduct(cleanCode, ''),
                    type: 'PART',
                    partType: row.partType || prev?.partType || inferCatalogPartSubtype({ part_type: row.partType }, cleanCode),
                    madeIn: row.madeIn || prev?.madeIn || '',
                    active: row.active ? (row.active === 'NO' ? 'NO' : 'YES') : (prev?.active || 'YES'),
                    manufacture: row.manufacture || prev?.manufacture || '',
                    partNameEng: row.name || prev?.partNameEng || cleanCode,
                    oztechName: row.oztechName || prev?.oztechName || '',
                    colour: (row.color && row.color !== '-') ? row.color : (prev?.colour || ''),
                    size: (row.length && row.length !== '-') ? row.length : (prev?.size || ''),
                    length: (row.length && row.length !== '-') ? row.length : (prev?.length || ''),
                    unit: row.unit || prev?.unit || (/^FA-PCH-A[123]-/i.test(cleanCode) ? 'PAIR' : 'EA'),
                    stockQty: row.qty,
                    minQty: row.minQty,
                    unitCost: prev?.unitCost ?? 15,
                    location: row.location || prev?.location || 'Parts Shelf',
                    category: prev?.category || 'Hardware & Brackets',
                    moldNo: '',
                    weight: '',
                    img: prev?.img || ''
                };
                masterCatalogData.push(newPart);
                cat = newPart;
                if (prev) updatedParts++;
                else addedParts++;
            }

            // Apply 3D Rack Location(s) parsed from Location / RackCode column
            const parsedLocs = Array.isArray(row.rackLocations) ? row.rackLocations : [];
            if (parsedLocs.length > 0) {
                removePartFromAllRacks(cleanCode);
                const locParts = [];
                let totalRackQty = 0;
                parsedLocs.forEach(loc => {
                    const block = ensureRackExistsFromImport({
                        rackCode: loc.rackCode,
                        fac: loc.fac,
                        floor: loc.floor,
                        tier: loc.tier
                    });
                    const safeLocQty = Math.max(0, Number(loc.qty) || 0);
                    block.profiles.push({
                        tier: loc.tier,
                        code: cat.code,
                        name: cat.partNameEng || cat.oztechName || cat.code,
                        oztechName: cat.oztechName || '',
                        itemType: 'PART',
                        length: cat.size || cat.length || '-',
                        color: cat.colour || '-',
                        qty: safeLocQty,
                        minQty: Math.max(0, Number(cat.minQty) || 0),
                        layer: formatTier(loc.tier),
                        material: 'Hardware / Component'
                    });
                    totalRackQty += safeLocQty;
                    const tLbl = (block.tiers || 1) > 1 ? formatTier(loc.tier) : formatTier(loc.tier || 1);
                    locParts.push(`${block.codeLabel}·${tLbl}(${safeLocQty})`);
                });
                cat.stockQty = totalRackQty;
                cat.location = locParts.join(', ');
                placedPartCount++;
                rackDataChanged = true;
            } else if (row.hasLocationCol) {
                if (removePartFromAllRacks(cleanCode)) {
                    rackDataChanged = true;
                }
                cat.stockQty = row.qty;
                cat.location = row.location || 'Parts Shelf';
            }
        });

        // Sync local ERP Part DB storage immediately
        try {
            const rawLocal = localStorage.getItem('gsworld_erp_parts_db_v1');
            if (rawLocal) {
                const arr = JSON.parse(rawLocal);
                if (Array.isArray(arr)) {
                    const catPartMap = new Map(
                        masterCatalogData.filter(it => it && it.type === 'PART').map(it => [String(it.code).trim().toUpperCase(), it])
                    );
                    const syncedArr = arr.map(p => {
                        const cUp = String(p?.sku || p?.code || '').trim().toUpperCase();
                        const matchedCat = catPartMap.get(cUp);
                        if (matchedCat) {
                            return { ...p, stock_qty: matchedCat.stockQty, min_qty: matchedCat.minQty, location: matchedCat.location };
                        }
                        return p;
                    });
                    localStorage.setItem('gsworld_erp_parts_db_v1', JSON.stringify(syncedArr));
                }
            }
        } catch (_) {}

        saveMasterCatalog(false);
        if (rackDataChanged) {
            factoryBlocksData.forEach(recalculateBlockStatus);
            rebuildAllBlocks3D();
            // Save blocks to localStorage immediately without firing a duplicate cloud push timer
            try {
                const saveHash = computeDataHash(factoryBlocksData);
                localStorage.setItem(STORAGE_KEY, JSON.stringify({
                    revision: Math.max(DEFAULT_DATA_REVISION, Date.now()),
                    sourceHash: saveHash,
                    dirty: true,
                    blocks: factoryBlocksData
                }));
            } catch (_) {}
        }

        if (isSupabaseConfigured() && supabaseClient) {
            isPushingToCloud = true;
            (async () => {
                try {
                    if (rackDataChanged) {
                        await pushDataToSupabase({ silent: true });
                        isPushingToCloud = true;
                    }
                    const partRows = buildSplitCatalogRowsForSupabase(masterCatalogData, 'PART', true);
                    if (mode === 'replace') {
                        const { data: remPartCodes } = await supabaseClient.from('part_catalog').select('code').range(0, 4999);
                        if (Array.isArray(remPartCodes)) {
                            const keepSet = new Set(partRows.map(r => r.code));
                            const delCodes = remPartCodes.map(r => r.code).filter(c => c && !keepSet.has(c));
                            for (let i = 0; i < delCodes.length; i += 100) {
                                await supabaseClient.from('part_catalog').delete().in('code', delCodes.slice(i, i + 100));
                            }
                        }
                    }
                    let ptErr = null;
                    for (let i = 0; i < partRows.length; i += 100) {
                        const { error } = await supabaseClient.from('part_catalog').upsert(partRows.slice(i, i + 100), { onConflict: 'code' });
                        if (error) { ptErr = error; break; }
                    }
                    if (ptErr && (String(ptErr.code || '') === 'PGRST204' || String(ptErr.code || '') === '42703')) {
                        const compatRows = buildSplitCatalogRowsForSupabase(masterCatalogData, 'PART', false);
                        for (let i = 0; i < compatRows.length; i += 100) {
                            await supabaseClient.from('part_catalog').upsert(compatRows.slice(i, i + 100), { onConflict: 'code' });
                        }
                    }
                    await syncPartsFallbackSnapshotToErpSettings(masterCatalogData);
                } catch (err) {
                    console.warn('Part Excel import cloud sync warning:', err);
                } finally {
                    setTimeout(() => { isPushingToCloud = false; }, 500);
                }
            })();
        }

        closeExcelImportModal();
        updateInventoryNavBadge();
        renderInventoryPage();
        showToast(currentLang === 'en'
            ? `Part Excel import complete (${updatedParts} updated, ${addedParts} added · ${placedPartCount} placed on 3D racks).`
            : `파트 엑셀 반영 완료 (수정 ${updatedParts}건 · 신규 ${addedParts}건 · 3D 랙 배치 ${placedPartCount}건).`);
        return;
    }

    if (mode === 'replace') {
        const preserveExistingParts = partStockRows.length === 0 && inventoryRows.every(r => r.itemType !== 'PART');
        const preservedPartsByRack = new Map();
        if (preserveExistingParts) {
            (factoryBlocksData || []).forEach(b => {
                const keptParts = (b.profiles || []).filter(p => isRackItemPartType(p));
                if (keptParts.length > 0) preservedPartsByRack.set(String(b.id).toUpperCase(), keptParts);
            });
        }
        if (rackRows.length > 0) {
            factoryBlocksData = JSON.parse(JSON.stringify(rackRows));
            if (preserveExistingParts) {
                factoryBlocksData.forEach(b => {
                    const kept = preservedPartsByRack.get(String(b.id).toUpperCase());
                    if (kept && kept.length > 0) b.profiles.push(...kept);
                });
            }
        } else {
            factoryBlocksData.forEach(b => {
                b.profiles = preserveExistingParts
                    ? (b.profiles || []).filter(p => isRackItemPartType(p))
                    : [];
            });
        }
        inventoryRows.forEach(row => {
            const block = ensureRackExistsFromImport(row);
            block.profiles.push({
                tier: row.tier,
                code: row.code,
                name: row.name,
                length: row.length,
                color: row.color,
                qty: row.qty,
                minQty: row.minQty,
                layer: row.layer,
                material: row.material
            });
        });
    } else {
        // merge mode
        rackRows.forEach(r => {
            const existing = factoryBlocksData.find(b => b.id.toUpperCase() === r.id.toUpperCase());
            if (!existing) {
                factoryBlocksData.push(JSON.parse(JSON.stringify(r)));
            } else {
                existing.fac = r.fac;
                existing.floor = r.floor;
                existing.tiers = Math.max(existing.tiers || 1, r.tiers || 1);
                existing.name = r.name;
                existing.desc = r.desc;
                existing.pos = r.pos;
                existing.size = r.size;
            }
        });

        inventoryRows.forEach(row => {
            const block = ensureRackExistsFromImport(row);
            const rowGroupKey = getProfileGroupKey(row);
            const existingItem = block.profiles.find(p =>
                getProfileGroupKey(p) === rowGroupKey &&
                (p.tier || 1) === row.tier
            );
            if (existingItem) {
                existingItem.code = row.code;
                existingItem.name = row.name;
                existingItem.length = row.length;
                existingItem.color = row.color;
                existingItem.material = row.material;
                existingItem.qty = row.qty;
                existingItem.minQty = row.minQty;
                existingItem.layer = row.layer;
            } else {
                block.profiles.push({
                    tier: row.tier,
                    code: row.code,
                    name: row.name,
                    length: row.length,
                    color: row.color,
                    qty: row.qty,
                    minQty: row.minQty,
                    layer: row.layer,
                    material: row.material
                });
            }
        });
    }

    factoryBlocksData.forEach(recalculateBlockStatus);
    const touchedPartCodes = new Set(inventoryRows.filter(r => r.itemType === 'PART' && r.code).map(r => r.code));
    touchedPartCodes.forEach(c => syncPartRackSummaryToCatalog(c));
    rebuildAllBlocks3D();
    saveFactoryData();
    closeExcelImportModal();

    if (factoryBlocksData.length > 0) {
        if (!factoryBlocksData.some(b => b.id === selectedBlockId)) {
            selectedBlockId = factoryBlocksData[0].id;
            selectedTier = null;
        }
    } else {
        selectedBlockId = null;
        selectedTier = null;
    }

    renderInventoryPage();
    const firstInv = inventoryRows[0];
    if (currentPage === 'inventory' && firstInv) {
        previewProfileOn3D(firstInv.code.toUpperCase());
    } else if (selectedBlockId) {
        selectBlock(selectedBlockId, false, selectedTier);
    }
    showToast(currentLang === 'en'
        ? `Excel import complete (${inventoryRows.length} rows).`
        : `엑셀 데이터(${inventoryRows.length}건)가 성공적으로 반영되었습니다.`);
}

// 공통 확인 모달 제어
function openConfirmModal(title, desc, onConfirm) {
    document.getElementById('confirm-modal-title').textContent = title;
    document.getElementById('confirm-modal-desc').textContent = desc;
    confirmCallback = onConfirm;
    document.getElementById('confirm-modal').classList.remove('hidden');
}

function closeConfirmModal() {
    document.getElementById('confirm-modal').classList.add('hidden');
    confirmCallback = null;
}

document.getElementById('confirm-modal-ok-btn').addEventListener('click', () => {
    const cb = confirmCallback;
    closeConfirmModal();
    if (typeof cb === 'function') cb();
});

/**
 * 8. 동(Fac C, A, B) 이동 및 층(Ground / Mezzanine) 필터 전환
 */
function focusZone(zone, btnEl) {
    if (btnEl) {
        document.querySelectorAll('.zone-btn').forEach(btn => {
            btn.classList.remove('bg-sky-500', 'text-white', 'font-bold');
            btn.classList.add('text-slate-300', 'font-medium');
        });
        btnEl.classList.add('bg-sky-500', 'text-white', 'font-bold');
        btnEl.classList.remove('text-slate-300', 'font-medium');
    }

    if (zone === 'ALL') {
        if (isFloorPlanView) {
            targetCameraPos = new THREE.Vector3(0, 128, 2.15);
            targetControlsLookAt = new THREE.Vector3(0, 0, 2);
        } else {
            targetCameraPos = new THREE.Vector3(0, 38, 44);
            targetControlsLookAt = new THREE.Vector3(0, 1, 5);
        }
    } else if (zone === 'C') {
        if (isFloorPlanView) {
            targetCameraPos = new THREE.Vector3(-18.5, 86, 2.15);
            targetControlsLookAt = new THREE.Vector3(-18.5, 0, 2);
        } else {
            targetCameraPos = new THREE.Vector3(-18.5, 24, 26);
            targetControlsLookAt = new THREE.Vector3(-18.5, 1, 6);
        }
    } else if (zone === 'A') {
        if (isFloorPlanView) {
            targetCameraPos = new THREE.Vector3(-1.5, 86, 2.15);
            targetControlsLookAt = new THREE.Vector3(-1.5, 0, 2);
        } else {
            targetCameraPos = new THREE.Vector3(-1.5, 24, 26);
            targetControlsLookAt = new THREE.Vector3(-1.5, 1, 6);
        }
    } else if (zone === 'B') {
        if (isFloorPlanView) {
            targetCameraPos = new THREE.Vector3(17.5, 86, 2.15);
            targetControlsLookAt = new THREE.Vector3(17.5, 0, 2);
        } else {
            targetCameraPos = new THREE.Vector3(17.5, 24, 26);
            targetControlsLookAt = new THREE.Vector3(17.5, 1, 6);
        }
    }
}

function updateFloorPlanButtonUI() {
    const mainBtn = document.getElementById('btn-floor-plan');
    const mainText = document.getElementById('floor-plan-btn-text');
    const mainIcon = document.getElementById('floor-plan-btn-icon');
    const invBtn = document.getElementById('inv-btn-floor-plan');
    if (mainBtn) {
        mainBtn.className = isFloorPlanView
            ? 'bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400 text-sky-300 px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5'
            : 'bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 px-3 py-1.5 rounded-xl text-xs font-medium transition flex items-center gap-1.5';
    }
    if (mainText) {
        mainText.textContent = isFloorPlanView ? t('btn_3d_map') : t('btn_floor_plan');
    }
    if (mainIcon) {
        mainIcon.className = isFloorPlanView
            ? 'fa-solid fa-cubes text-sky-300'
            : 'fa-solid fa-map text-sky-400';
    }
    if (invBtn) {
        invBtn.className = isFloorPlanView
            ? 'px-2 py-0.5 rounded bg-sky-500/25 text-sky-300 font-bold transition'
            : 'px-2 py-0.5 rounded text-slate-300 hover:bg-slate-800 transition';
    }
}

function toggleFloorPlanView() {
    isFloorPlanView = !isFloorPlanView;
    const curX = controls ? controls.target.x : 0;
    const curZ = controls ? controls.target.z : 2;

    if (isFloorPlanView) {
        camera.fov = 22;
        camera.updateProjectionMatrix();
        controls.minPolarAngle = 0;
        controls.minDistance = 20;
        controls.maxDistance = 220;
        targetCameraPos = new THREE.Vector3(curX, 128, curZ + 0.15);
        targetControlsLookAt = new THREE.Vector3(curX, 0, curZ);
        showToast(currentLang === 'en' ? 'Switched to 2D Floor Plan View.' : '평면도(Floor Plan) 뷰로 전환되었습니다.');
    } else {
        camera.fov = 42;
        camera.updateProjectionMatrix();
        controls.minDistance = 10;
        controls.maxDistance = 95;
        targetCameraPos = new THREE.Vector3(0, 38, 44);
        targetControlsLookAt = new THREE.Vector3(0, 1, 5);
        showToast(currentLang === 'en' ? 'Switched back to 3D View.' : '3D 입체 뷰로 전환되었습니다.');
    }
    updateFloorPlanButtonUI();
}

function setFloorFilter(floorMode, btnEl) {
    if (btnEl) {
        document.querySelectorAll('.floor-btn').forEach(btn => {
            btn.classList.remove('bg-indigo-500', 'text-white', 'font-bold');
            btn.classList.add('text-slate-300', 'font-medium');
        });
        btnEl.classList.add('bg-indigo-500', 'text-white', 'font-bold');
        btnEl.classList.remove('text-slate-300', 'font-medium');
    }

    if (floorMode === 'ALL') {
        floorGroups.GROUND.visible = true;
        floorGroups.MEZZANINE.visible = true;
        showToast("Ground(1층)와 Mezzanine(2층) 전체를 표시합니다.");
    } else if (floorMode === 'GROUND') {
        floorGroups.GROUND.visible = true;
        floorGroups.MEZZANINE.visible = false;
        showToast("Ground (1층) 레이아웃만 표시합니다.");
    } else if (floorMode === 'MEZZANINE') {
        floorGroups.GROUND.visible = false;
        floorGroups.MEZZANINE.visible = true;
        showToast("Mezzanine (2층 중층) 레이아웃만 표시합니다.");
    }
}

// 전체 뷰 버튼 이벤트
document.getElementById('btn-reset-cam').addEventListener('click', () => {
    if (isFloorPlanView) {
        targetCameraPos = new THREE.Vector3(0, 128, 2.15);
        targetControlsLookAt = new THREE.Vector3(0, 0, 2);
    } else {
        targetCameraPos = new THREE.Vector3(0, 38, 44);
        targetControlsLookAt = new THREE.Vector3(0, 1, 5);
    }
    showToast(currentLang === 'en' ? 'Reset to full factory view.' : '전체 공장 뷰로 초기화되었습니다.');
});

// 프로파일 코드 검색 기능 (예: A-EXT-WA-00-01, AL-4040 등)
document.getElementById('search-input').addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        const query = e.target.value.trim().toUpperCase();
        if (!query) return;

        const matchingBlocks = factoryBlocksData.filter(block => 
            block.codeLabel.toUpperCase().includes(query) || 
            block.profiles.some(p => (p.code || '').toUpperCase().includes(query) || (p.name || '').toUpperCase().includes(query))
        );

        if (matchingBlocks.length > 0) {
            const foundBlock = matchingBlocks[0];
            const matchedProfile = foundBlock.profiles.find(p => (p.code || '').toUpperCase().includes(query) || (p.name || '').toUpperCase().includes(query));
            const targetTier = (matchedProfile && matchedProfile.tier && (foundBlock.tiers || 1) > 1) ? matchedProfile.tier : null;
            selectBlock(foundBlock.id, true, targetTier);
            const tierInfo = targetTier ? ` (${targetTier}단)` : '';
            const extraInfo = matchingBlocks.length > 1 ? ` · 외 ${matchingBlocks.length - 1}곳 보관 중` : '';
            showToast(`'${query}' 자재 위치 [${foundBlock.codeLabel}${tierInfo}]${extraInfo}`);
        } else {
            showToast(`'${query}'에 해당하는 프로파일을 찾을 수 없습니다.`);
        }
    }
});

// 커스텀 토스트 알림
function showToast(msg) {
    const toast = document.getElementById('toast-msg');
    document.getElementById('toast-text').textContent = msg;
    toast.classList.remove('translate-y-20', 'opacity-0');
    setTimeout(() => {
        toast.classList.add('translate-y-20', 'opacity-0');
    }, 3000);
}

// 창 크기 변경 대응
function onWindowResize() {
    const container = document.getElementById('canvas-container');
    if (!container || container.clientWidth === 0 || container.clientHeight === 0) return;
    camera.aspect = container.clientWidth / container.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(container.clientWidth, container.clientHeight);
}

// 메인 렌더링 루프
function animate() {
    requestAnimationFrame(animate);

    // 부드러운 카메라 줌/이동 애니메이션
    if (targetCameraPos && targetControlsLookAt) {
        camera.position.lerp(targetCameraPos, 0.08);
        controls.target.lerp(targetControlsLookAt, 0.08);

        if (camera.position.distanceTo(targetCameraPos) < 0.2) {
            targetCameraPos = null;
            targetControlsLookAt = null;
        }
    }

    controls.update();
    renderer.render(scene, camera);
}

// 공유용 HTML 내보내기를 위한 초기 DOM 스냅샷 & 저장 함수
let PRISTINE_HTML_SNAPSHOT = null;

function capturePristineHtmlSnapshot() {
    if (!PRISTINE_HTML_SNAPSHOT) {
        PRISTINE_HTML_SNAPSHOT = '<!DOCTYPE html>\n' + document.documentElement.outerHTML;
    }
}

async function downloadShareableHtml() {
    if (!requireAdminAccess()) return;
    if (!PRISTINE_HTML_SNAPSHOT) {
        showToast(currentLang === 'en' ? 'Snapshot is not ready yet.' : 'HTML 스냅샷이 아직 준비되지 않았습니다.');
        return;
    }

    const startMarker = '/* __BAKED_DATA_START__ */';
    const endMarker = '/* __BAKED_DATA_END__ */';
    const newRevision = Date.now();
    const closingScriptTag = '</' + 'script>';
    const safeJson = JSON.stringify(factoryBlocksData, null, 12)
        .replace(new RegExp('<\\/' + 'script', 'gi'), '<\\\\/' + 'script');
    const safeCatalogJson = JSON.stringify(masterCatalogData, null, 12)
        .replace(new RegExp('<\\/' + 'script', 'gi'), '<\\\\/' + 'script');

    const bakedReplacement =
        startMarker + '\n' +
        'const DEFAULT_DATA_REVISION = ' + newRevision + ';\n' +
        'const DEFAULT_FACTORY_BLOCKS_DATA = ' + safeJson + ';\n' +
        'const DEFAULT_MASTER_CATALOG_DATA = ' + safeCatalogJson + ';\n' +
        endMarker;

    let finalHtml = '';
    const startIdx = PRISTINE_HTML_SNAPSHOT.indexOf(startMarker);
    const endIdx = PRISTINE_HTML_SNAPSHOT.indexOf(endMarker);

    if (startIdx !== -1 && endIdx !== -1 && endIdx > startIdx) {
        // 단일 HTML 모드 하위 호환
        finalHtml =
            PRISTINE_HTML_SNAPSHOT.slice(0, startIdx) +
            bakedReplacement +
            PRISTINE_HTML_SNAPSHOT.slice(endIdx + endMarker.length);
    } else {
        // 분리된 index.html + styles.css + app.js 환경: CSS/JS를 읽어 단일 공유용 HTML로 병합
        try {
            const [cssRes, jsRes] = await Promise.all([
                fetch('./styles.css', { cache: 'no-store' }),
                fetch('./app.js', { cache: 'no-store' })
            ]);
            if (!cssRes.ok || !jsRes.ok) {
                throw new Error('Failed to fetch separated assets');
            }
            const [cssText, jsText] = await Promise.all([cssRes.text(), jsRes.text()]);
            const jsStart = jsText.indexOf(startMarker);
            const jsEnd = jsText.indexOf(endMarker);
            if (jsStart === -1 || jsEnd === -1 || jsEnd <= jsStart) {
                throw new Error('Data block marker not found in app.js');
            }

            const bakedJs = (
                jsText.slice(0, jsStart) +
                bakedReplacement +
                jsText.slice(jsEnd + endMarker.length)
            ).replace(new RegExp('<\\/' + 'script', 'gi'), '<\\\\/' + 'script');

            const styleLinkRegex = /<link[^>]*href=["']styles\.css(?:\?[^"']*)?["'][^>]*>/i;
            const appScriptRegex = new RegExp('<script[^>]*src=["\']app\\.js(?:\\?[^"\']*)?["\'][^>]*>\\s*<\\/' + 'script>', 'i');

            finalHtml = PRISTINE_HTML_SNAPSHOT
                .replace(styleLinkRegex, () => '<style>\n' + cssText + '\n</style>')
                .replace(appScriptRegex, () => '<script>\n' + bakedJs + '\n' + closingScriptTag);
        } catch (err) {
            showToast(currentLang === 'en'
                ? 'Standalone HTML export requires HTTP/HTTPS for split files. Use [Save data.json] or [Export Excel].'
                : '분리 파일의 로컬(file://) 환경에서는 단일 HTML 병합이 제한됩니다. [data.json 저장] 또는 [엑셀 내보내기]를 이용하세요.');
            return;
        }
    }

    const blob = new Blob([finalHtml], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const today = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `3d_inventory_shared_${today}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    showToast(currentLang === 'en'
        ? 'Saved shareable HTML with all current rack layouts & inventory!'
        : '현재 랙 배치와 재고 데이터가 모두 포함된 공유용 HTML 파일이 저장되었습니다!');
}

function downloadDataJson() {
    if (!requireAdminAccess()) return;
    const payload = {
        revision: Date.now(),
        updatedAt: new Date().toISOString(),
        catalog: masterCatalogData,
        blocks: factoryBlocksData
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'data.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    showToast(currentLang === 'en'
        ? 'Downloaded data.json. Place it next to index.html to deploy!'
        : '배포용 data.json 파일이 다운로드되었습니다. index.html과 같은 폴더에 올리세요.');
}

function triggerJsonImport() {
    const input = document.getElementById('json-file-input');
    input.value = '';
    input.click();
}

function handleJsonFileSelect(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function(e) {
        try {
            const parsed = JSON.parse(e.target.result);
            const blocks = Array.isArray(parsed) ? parsed : (Array.isArray(parsed.blocks) ? parsed.blocks : null);
            if (!blocks || blocks.length === 0) {
                showToast(currentLang === 'en' ? 'Invalid data.json format.' : '유효한 랙/재고 JSON 형식이 아닙니다.');
                return;
            }
            factoryBlocksData = normalizeBlocksArray(blocks);
            currentSourceHash = computeDataHash(factoryBlocksData);
            rebuildAllBlocks3D();
            saveFactoryData(true);

            if (factoryBlocksData.length > 0) {
                selectedBlockId = factoryBlocksData[0].id;
                selectedTier = null;
            }
            renderInventoryPage();
            if (currentPage === 'inventory') {
                const firstGrp = getGroupedInventoryData()[0];
                if (firstGrp) previewProfileOn3D(firstGrp.key);
            } else if (selectedBlockId) {
                selectBlock(selectedBlockId, false, null);
            }
            showToast(currentLang === 'en' ? `Loaded ${blocks.length} racks from JSON.` : `JSON 파일에서 ${blocks.length}개 랙 데이터를 불러왔습니다.`);
        } catch (err) {
            console.error(err);
            showToast(currentLang === 'en' ? 'Failed to parse JSON file.' : 'JSON 파일을 읽는 중 오류가 발생했습니다.');
        }
    };
    reader.readAsText(file, 'utf-8');
}

async function reloadFromDataJson() {
    try {
        const res = await fetch(`./data.json?t=${Date.now()}`, { cache: 'no-store' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        const remoteBlocks = Array.isArray(json) ? json : (Array.isArray(json.blocks) ? json.blocks : null);
        if (!remoteBlocks || remoteBlocks.length === 0) {
            showToast(currentLang === 'en' ? 'data.json has no blocks.' : 'data.json에 랙 데이터가 없습니다.');
            return;
        }
        factoryBlocksData = normalizeBlocksArray(remoteBlocks);
        currentSourceHash = computeDataHash(factoryBlocksData);
        localStorage.setItem(STORAGE_KEY, JSON.stringify({
            revision: Math.max(DEFAULT_DATA_REVISION, Number(json.revision) || 1),
            sourceHash: currentSourceHash,
            dirty: false,
            blocks: factoryBlocksData
        }));
        rebuildAllBlocks3D();
        renderInventoryPage();
        if (currentPage === 'inventory') {
            const firstGrp = getGroupedInventoryData()[0];
            if (firstGrp) previewProfileOn3D(firstGrp.key);
        } else if (factoryBlocksData[0]) {
            selectBlock(factoryBlocksData[0].id, false, null);
        }
        showToast(currentLang === 'en' ? 'Synced with data.json.' : '서버의 data.json 데이터와 동기화되었습니다.');
    } catch (err) {
        showToast(currentLang === 'en'
            ? 'Cannot fetch ./data.json directly over file://. Use [Import JSON] or a web server.'
            : '로컬(file://)에서는 자동 동기화가 제한됩니다. [JSON 불러오기] 또는 웹 서버 배포 환경에서 사용하세요.');
    }
}

/**
 * 9. Supabase 정규화 테이블 실시간 클라우드 DB 연동 (racks / profiles / rack_inventory)
 */
let supabaseClient = null;
let supabaseRealtimeChannel = null;
let cloudSyncState = 'disconnected'; // 'disconnected' | 'syncing' | 'connected' | 'error'
let cloudStatusMessage = '';
let lastCloudSyncAt = null;
let lastSyncedHash = null;
let cloudPushTimer = null;
let realtimePullTimer = null;
let isPushingToCloud = false;
let pendingRemoteBlocks = null;

function generateRowId() {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return crypto.randomUUID();
    }
    return 'inv-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
}

function normalizeSupabaseUrl(raw) {
    if (typeof raw !== 'string') return '';
    return raw.trim().replace(/\/rest\/v1\/?$/i, '').replace(/\/+$/, '');
}

function getSupabaseConfig() {
    let override = {};
    try {
        const raw = localStorage.getItem(SUPABASE_CONFIG_STORAGE_KEY);
        if (raw) override = JSON.parse(raw) || {};
    } catch (_) {}

    const cleanStr = (val) => (typeof val === 'string' ? val.trim() : '');
    return {
        url: normalizeSupabaseUrl(override.url) || normalizeSupabaseUrl(DEFAULT_SUPABASE_CONFIG.url),
        anonKey: cleanStr(override.anonKey) || cleanStr(DEFAULT_SUPABASE_CONFIG.anonKey),
        autoSync: typeof override.autoSync === 'boolean' ? override.autoSync : Boolean(DEFAULT_SUPABASE_CONFIG.autoSync),
        legacyTable: DEFAULT_SUPABASE_CONFIG.legacyTable || 'factory_inventory_state',
        legacyRowId: DEFAULT_SUPABASE_CONFIG.legacyRowId || 'main'
    };
}

function isSupabaseConfigured() {
    const cfg = getSupabaseConfig();
    return Boolean(cfg.url && cfg.anonKey && typeof window.supabase !== 'undefined' && typeof window.supabase.createClient === 'function');
}

function isSupabaseReady() {
    return Boolean(supabaseClient && cloudSyncState !== 'disconnected');
}

function setCloudStatus(state, message = '') {
    cloudSyncState = state;
    cloudStatusMessage = message;
    updateCloudStatusBadge();
}

function updateCloudStatusBadge() {
    const btn = document.getElementById('btn-cloud-config');
    const dot = document.getElementById('cloud-status-dot');
    const text = document.getElementById('cloud-status-text');
    const modalDot = document.getElementById('sb-modal-dot');
    const modalMsg = document.getElementById('sb-modal-status-msg');
    const modalLastSync = document.getElementById('sb-modal-last-sync');

    if (btn && dot && text) {
        if (cloudSyncState === 'connected') {
            btn.className = 'admin-only bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 px-3 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-lg';
            dot.className = 'w-2 h-2 rounded-full bg-emerald-400 inline-block';
            text.textContent = t('cloud_connected');
        } else if (cloudSyncState === 'syncing') {
            btn.className = 'admin-only bg-sky-500/20 hover:bg-sky-500/30 border border-sky-500/40 text-sky-300 px-3 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-lg';
            dot.className = 'w-2 h-2 rounded-full bg-sky-400 animate-pulse inline-block';
            text.textContent = t('cloud_syncing');
        } else if (cloudSyncState === 'error') {
            btn.className = 'admin-only bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-rose-300 px-3 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-lg';
            dot.className = 'w-2 h-2 rounded-full bg-rose-400 inline-block';
            text.textContent = t('cloud_error');
        } else {
            btn.className = 'admin-only bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 px-3 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-lg';
            dot.className = 'w-2 h-2 rounded-full bg-slate-500 inline-block';
            text.textContent = t('cloud_disconnected');
        }
    }

    if (modalDot && modalMsg) {
        if (cloudSyncState === 'connected') {
            modalDot.className = 'w-2.5 h-2.5 rounded-full bg-emerald-400 shrink-0';
            modalMsg.textContent = cloudStatusMessage || (currentLang === 'en' ? 'Connected to Supabase (racks / profiles / rack_inventory)' : 'Supabase 3개 정규화 테이블 실시간 동기화 연결됨');
        } else if (cloudSyncState === 'syncing') {
            modalDot.className = 'w-2.5 h-2.5 rounded-full bg-sky-400 animate-pulse shrink-0';
            modalMsg.textContent = cloudStatusMessage || (currentLang === 'en' ? 'Syncing with Supabase...' : 'Supabase와 동기화 중...');
        } else if (cloudSyncState === 'error') {
            modalDot.className = 'w-2.5 h-2.5 rounded-full bg-rose-400 shrink-0';
            modalMsg.textContent = cloudStatusMessage || (currentLang === 'en' ? 'Connection failed' : 'Supabase 연결 오류');
        } else {
            modalDot.className = 'w-2.5 h-2.5 rounded-full bg-slate-500 shrink-0';
            modalMsg.textContent = currentLang === 'en' ? 'Supabase URL & Anon Key required.' : 'Supabase URL과 Anon Key 설정이 필요합니다.';
        }
    }

    if (modalLastSync) {
        modalLastSync.textContent = lastCloudSyncAt ? new Date(lastCloudSyncAt).toLocaleTimeString() : '-';
    }
    if (typeof applyAdminVisibility === 'function') {
        applyAdminVisibility();
    }
    if (typeof updateFloorPlanButtonUI === 'function') {
        updateFloorPlanButtonUI();
    }
}

function buildNormalizedPayloads(blocks) {
    const now = new Date().toISOString();
    const profileMap = new Map();
    const rackRows = [];
    const invRows = [];

    (blocks || []).forEach((b, idx) => {
        rackRows.push({
            id: String(b.id),
            fac: String(b.fac || 'Fac C'),
            floor: b.floor === 'MEZZANINE' ? 'MEZZANINE' : 'GROUND',
            code_label: String(b.codeLabel || b.id),
            name: String(b.name || b.id),
            description: String(b.desc || ''),
            pos_x: Number(b.pos && b.pos.x) || 0,
            pos_y: b.floor === 'MEZZANINE' ? 6.5 : (Number(b.pos && b.pos.y) || 0),
            pos_z: Number(b.pos && b.pos.z) || 0,
            size_w: Math.max(0.5, Number(b.size && b.size.w) || 2),
            size_h: Math.max(0.5, Number(b.size && b.size.h) || 2.5),
            size_d: Math.max(0.5, Number(b.size && b.size.d) || 8),
            tiers: Math.max(1, parseInt(b.tiers) || 1),
            sort_order: idx,
            updated_at: now
        });

        (b.profiles || []).forEach(p => {
            const rawCode = String(p.code || '').trim();
            const upperKey = getProfileGroupKey(p);
            const dbCode = rawCode || `__AUTO__${fnv1aHash(upperKey)}`;
            const canonicalKey = rawCode ? rawCode.toUpperCase() : upperKey;
            if (!profileMap.has(canonicalKey)) {
                profileMap.set(canonicalKey, {
                    code: dbCode,
                    name: String(p.name || rawCode || 'Unnamed Profile').trim(),
                    length: String(getProfileLength(p) || '-').trim() || '-',
                    color: String(getProfileColor(p) || '-').trim() || '-',
                    material: String(p.material || 'A6063-T5').trim() || 'A6063-T5',
                    default_min_qty: (p.minQty !== undefined && p.minQty !== null) ? Math.max(0, parseInt(p.minQty) || 0) : 30,
                    updated_at: now
                });
            }
            const canonicalCode = profileMap.get(canonicalKey).code;
            if (!p._invId) p._invId = generateRowId();

            const tierNum = Math.max(1, parseInt(p.tier) || 1);
            invRows.push({
                id: String(p._invId),
                rack_id: String(b.id),
                profile_code: canonicalCode,
                tier: tierNum,
                layer_label: String(p.layer || formatTier(tierNum)).trim() || formatTier(tierNum),
                qty: Math.max(0, parseInt(p.qty) || 0),
                min_qty: Math.max(0, parseInt(p.minQty) || 0),
                updated_at: now
            });
        });
    });

    return {
        rackRows,
        profileRows: Array.from(profileMap.values()),
        invRows,
        updatedAt: now
    };
}

function assembleBlocksFromNormalizedTables(rackRows, profileRows, invRows) {
    const profileByUpperCode = new Map();
    (profileRows || []).forEach(pr => {
        if (!pr || !pr.code) return;
        profileByUpperCode.set(String(pr.code).trim().toUpperCase(), pr);
    });

    const invByRackId = new Map();
    (invRows || []).forEach(inv => {
        if (!inv || !inv.rack_id) return;
        if (!invByRackId.has(inv.rack_id)) invByRackId.set(inv.rack_id, []);
        const master = profileByUpperCode.get(String(inv.profile_code || '').trim().toUpperCase());
        const rawDbCode = String(master ? master.code : inv.profile_code || '').trim();
        const uiCode = rawDbCode.startsWith('__AUTO__') ? '' : rawDbCode;
        invByRackId.get(inv.rack_id).push({
            _invId: inv.id,
            tier: Number(inv.tier) || 1,
            code: uiCode,
            name: master ? master.name : uiCode,
            length: master ? master.length : '-',
            color: master ? master.color : '-',
            material: master ? master.material : 'A6063-T5',
            layer: inv.layer_label || `L${Number(inv.tier) || 1}`,
            qty: Number(inv.qty) || 0,
            minQty: (inv.min_qty !== undefined && inv.min_qty !== null)
                ? Number(inv.min_qty)
                : (master && master.default_min_qty !== undefined ? Number(master.default_min_qty) : 30)
        });
    });

    const blocks = (rackRows || []).map(r => {
        const rackProfiles = (invByRackId.get(r.id) || []).sort((a, b) =>
            (a.tier - b.tier) || a.code.localeCompare(b.code)
        );
        return {
            id: r.id,
            fac: r.fac,
            floor: r.floor,
            codeLabel: r.code_label || r.id,
            name: r.name || r.id,
            desc: r.description || '',
            pos: { x: Number(r.pos_x) || 0, y: Number(r.pos_y) || 0, z: Number(r.pos_z) || 0 },
            size: { w: Number(r.size_w) || 2, h: Number(r.size_h) || 2.5, d: Number(r.size_d) || 8 },
            status: 'normal',
            tiers: Number(r.tiers) || 1,
            profiles: rackProfiles
        };
    });

    return normalizeBlocksArray(blocks);
}

function isMissingCatalogTableError(err) {
    const msg = String((err && err.message) || '').toLowerCase();
    const code = String((err && err.code) || '');
    return code === '42P01' || code === 'PGRST205' || msg.includes('could not find the table') || msg.includes('does not exist') || (msg.includes('catalog_items') && !msg.includes('colour') && !msg.includes('length'));
}

function isMissingCatalogVariantColumnError(err) {
    const msg = String((err && err.message) || '').toLowerCase();
    const code = String((err && err.code) || '');
    return code === 'PGRST204' || code === '42703' || msg.includes('colour') || msg.includes('length');
}

function buildSplitCatalogRowsForSupabase(items, targetType = 'PROFILE', includePartNewCols = true) {
    const now = new Date().toISOString();
    return (items || [])
        .filter(it => (it.type === 'PART' ? 'PART' : 'PROFILE') === targetType)
        .map(it => {
            const isPart = targetType === 'PART';
            const sizeClean = String(it.size || it.length || '').trim();
            const base = {
                code: String(it.code),
                item_no: Math.max(1, parseInt(it.no) || 1),
                product: String(it.product || ''),
                made_in: String(it.madeIn || ''),
                active: it.active === 'NO' ? 'NO' : 'YES',
                manufacture: String(it.manufacture || ''),
                part_name_eng: String(it.partNameEng || ''),
                oztech_name: String(it.oztechName || ''),
                colour: String(it.colour || ''),
                length: isPart ? sizeClean : String(it.length || ''),
                mold_no: isPart ? '' : String(it.moldNo || ''),
                weight: isPart ? '' : String(it.weight || ''),
                img: String(it.img || ''),
                updated_at: now
            };
            if (isPart && includePartNewCols) {
                base.size = sizeClean;
                base.part_type = inferCatalogPartSubtype(it, it.code);
                base.unit = /^FA-PCH-A[123]-/i.test(base.code) ? 'PAIR' : (String(it.unit || 'EA').trim().toUpperCase() || 'EA');
                base.stock_qty = Math.max(0, Number(it.stockQty) || 0);
                base.min_qty = Math.max(0, Number(it.minQty) || 0);
                base.unit_cost = Number(it.unitCost) || 15;
                base.location = String(it.location || 'Parts Shelf');
                base.category = String(it.category || 'Hardware & Brackets');
            }
            return base;
        });
}

function buildCatalogRowsForSupabase(items, includeVariantCols = true) {
    const now = new Date().toISOString();
    return (items || []).map(it => {
        const row = {
            code: String(it.code),
            item_no: Math.max(1, parseInt(it.no) || 1),
            product: String(it.product || ''),
            item_type: it.type === 'PART' ? 'PART' : 'PROFILE',
            made_in: String(it.madeIn || ''),
            active: it.active === 'NO' ? 'NO' : 'YES',
            manufacture: String(it.manufacture || ''),
            part_name_eng: String(it.partNameEng || ''),
            oztech_name: String(it.oztechName || ''),
            mold_no: String(it.moldNo || ''),
            weight: String(it.weight || ''),
            img: String(it.img || ''),
            updated_at: now
        };
        if (includeVariantCols) {
            row.colour = String(it.colour || '');
            row.length = String(it.length || '');
        }
        return row;
    });
}

const PART_SETTINGS_CLOUD_KEY = 'part_inventory_db_v1';

async function syncPartsFallbackSnapshotToErpSettings(items) {
    if (!supabaseClient) return;
    try {
        const partRows = buildSplitCatalogRowsForSupabase(items, 'PART', true).map(r => ({
            ...r,
            type: 'PART'
        }));
        await supabaseClient.from('erp_settings').upsert([{
            setting_key: PART_SETTINGS_CLOUD_KEY,
            setting_value: partRows,
            updated_at: new Date().toISOString()
        }], { onConflict: 'setting_key' });
    } catch (_) {}
}

function applyRemoteCatalogFromCloud(catalogRows) {
    if (!Array.isArray(catalogRows)) return;
    const normalized = normalizeCatalogArray(catalogRows);
    if (normalized.length === 0) return;
    const changed = JSON.stringify(normalized) !== JSON.stringify(masterCatalogData);
    if (changed) {
        masterCatalogData = normalized;
        saveMasterCatalog(false);
    }
    if (typeof updateCatalogTabBadges === 'function') {
        updateCatalogTabBadges();
    }
    if (!changed) return;
    if (typeof renderCatalogTable === 'function') {
        const modal = document.getElementById('catalog-modal');
        if (modal && !modal.classList.contains('hidden')) renderCatalogTable();
    }
    const activeBlock = factoryBlocksData.find(b => b.id === selectedBlockId);
    if (activeBlock) renderSidePanel(activeBlock, selectedTier);
    if (currentPage === 'inventory') renderInventoryPage();
}

async function fetchNormalizedFromSupabase() {
    const [rackRes, profileRes, invRes, profCatRes, partCatRes, catRes, partSettingsRes] = await Promise.all([
        supabaseClient.from('racks').select('*').order('sort_order', { ascending: true }),
        supabaseClient.from('profiles').select('*').range(0, 4999),
        supabaseClient.from('rack_inventory').select('*').range(0, 4999),
        supabaseClient.from('profile_catalog').select('*').order('item_no', { ascending: true }).range(0, 4999),
        supabaseClient.from('part_catalog').select('*').order('item_no', { ascending: true }).range(0, 4999),
        supabaseClient.from('catalog_items').select('*').order('item_no', { ascending: true }).range(0, 4999),
        supabaseClient.from('erp_settings').select('setting_value').eq('setting_key', PART_SETTINGS_CLOUD_KEY).maybeSingle()
    ]);

    if (rackRes.error) throw rackRes.error;
    if (profileRes.error) throw profileRes.error;
    if (invRes.error) throw invRes.error;
    if (catRes.error && !isMissingCatalogTableError(catRes.error)) throw catRes.error;

    const legacyRows = (!catRes.error && Array.isArray(catRes.data)) ? catRes.data : [];
    const hasSplitProfiles = !profCatRes.error && Array.isArray(profCatRes.data) && profCatRes.data.length > 0;
    const hasSplitParts = !partCatRes.error && Array.isArray(partCatRes.data) && partCatRes.data.length > 0;
    const cloudFallbackParts = (!partSettingsRes.error && partSettingsRes.data && Array.isArray(partSettingsRes.data.setting_value))
        ? partSettingsRes.data.setting_value
        : [];

    // 1. Resolve Profile List (exact parity with ERP Profile DB: profile_catalog -> catalog_items -> overlay rack-placed profiles)
    const profListRaw = hasSplitProfiles
        ? profCatRes.data.map(r => ({ ...r, item_type: 'PROFILE' }))
        : legacyRows
            .filter(r => String(r.item_type || 'PROFILE').toUpperCase() !== 'PART')
            .map(r => ({ ...r, item_type: 'PROFILE' }));

    // 2. Resolve Part List (exact parity with ERP Part DB: part_catalog -> erp_settings[part_inventory_db_v1] + catalog_items -> local Part DB fallback)
    let partListRaw = [];
    if (hasSplitParts) {
        partListRaw = partCatRes.data.map(r => ({ ...r, item_type: 'PART' }));
    } else {
        const partMap = new Map();
        legacyRows
            .filter(r => String(r.item_type || '').toUpperCase() === 'PART')
            .forEach(r => {
                const k = String(r.code || '').trim().toUpperCase();
                if (k) partMap.set(k, { ...r, item_type: 'PART' });
            });
        cloudFallbackParts.forEach(r => {
            const k = String(r.code || r.sku || '').trim().toUpperCase();
            if (k) {
                partMap.set(k, {
                    ...(partMap.get(k) || {}),
                    ...r,
                    code: String(r.code || r.sku).trim(),
                    item_type: 'PART'
                });
            }
        });
        if (partMap.size === 0) {
            try {
                const rawLocalParts = localStorage.getItem('gsworld_erp_parts_db_v1');
                const localParts = rawLocalParts ? JSON.parse(rawLocalParts) : [];
                if (Array.isArray(localParts)) {
                    localParts.forEach((p, idx) => {
                        const code = String(p?.sku || p?.code || '').trim();
                        if (!code) return;
                        partMap.set(code.toUpperCase(), {
                            item_no: Number(p.item_no) || (idx + 1),
                            code,
                            product: p.product_group || p.product || '',
                            item_type: 'PART',
                            part_type: p.part_type || p.type || 'PART',
                            made_in: p.made_in || '',
                            active: p.active || 'YES',
                            manufacture: p.manufacture || '',
                            part_name_eng: p.name || p.part_name_eng || code,
                            oztech_name: p.oztech_name || '',
                            colour: (p.colour && p.colour !== '-') ? p.colour : '',
                            size: (p.size && p.size !== '-') ? p.size : '',
                            length: (p.size && p.size !== '-') ? p.size : '',
                            unit: p.unit || 'EA',
                            stock_qty: Number(p.stock_qty) || 0,
                            min_qty: Number(p.min_qty) || 0,
                            unit_cost: Number(p.unit_cost) || 15,
                            location: p.location || 'Parts Shelf',
                            category: p.category || 'Hardware & Brackets',
                            img: p.img || ''
                        });
                    });
                }
            } catch (_) {}
        }
        partListRaw = Array.from(partMap.values());
    }

    // 3. Ensure any profile currently placed on a 3D rack (rack_inventory / profiles) is also included in Profile List (matching ERP Profile DB)
    const partCodeSet = new Set(partListRaw.map(r => String(r.code || '').trim().toUpperCase()).filter(Boolean));
    const profCodeSet = new Set(profListRaw.map(r => String(r.code || '').trim().toUpperCase()).filter(Boolean));
    const profMasterByCode = new Map();
    (profileRes.data || []).forEach(pr => {
        if (pr && pr.code) profMasterByCode.set(String(pr.code).trim().toUpperCase(), pr);
    });
    let maxProfNo = profListRaw.reduce((mx, r) => Math.max(mx, Number(r.item_no ?? r.no) || 0), 0);
    (invRes.data || []).forEach(inv => {
        const rawCode = String(inv?.profile_code || '').trim();
        if (!rawCode || rawCode.startsWith('__AUTO__')) return;
        const codeUpper = rawCode.toUpperCase();
        if (profCodeSet.has(codeUpper) || partCodeSet.has(codeUpper)) return;
        profCodeSet.add(codeUpper);
        const master = profMasterByCode.get(codeUpper);
        const cleanLen = String(master?.length || '').replace(/mm$/i, '').trim();
        const cleanCol = String(master?.color || '').trim();
        const inferredProd = codeUpper.startsWith('FA-') ? 'FAA'
            : (codeUpper.startsWith('WA-') ? 'WA'
            : (codeUpper.startsWith('OZ-') ? 'OZTECH'
            : (codeUpper.startsWith('GE-') ? 'Genius'
            : (codeUpper.startsWith('TR-') ? 'TruScreen'
            : (codeUpper.startsWith('LO-') ? 'Louvre' : '')))));
        maxProfNo += 1;
        profListRaw.push({
            item_no: maxProfNo,
            code: master ? master.code : rawCode,
            product: inferredProd,
            item_type: 'PROFILE',
            made_in: '',
            active: 'YES',
            manufacture: '',
            part_name_eng: (master && master.name) ? master.name : rawCode,
            oztech_name: '',
            colour: (cleanCol && cleanCol !== '-') ? cleanCol : '',
            length: (cleanLen && cleanLen !== '-') ? cleanLen : '',
            mold_no: '',
            weight: '',
            img: ''
        });
    });

    const mergedCatalog = (profListRaw.length > 0 || partListRaw.length > 0)
        ? [...profListRaw, ...partListRaw]
        : null;

    return {
        rackRows: rackRes.data || [],
        profileRows: profileRes.data || [],
        invRows: invRes.data || [],
        catalogRows: mergedCatalog
    };
}

async function tryMigrateFromLegacyStateTable() {
    const cfg = getSupabaseConfig();
    try {
        const { data, error } = await supabaseClient
            .from(cfg.legacyTable)
            .select('blocks')
            .eq('id', cfg.legacyRowId)
            .maybeSingle();
        if (!error && data && Array.isArray(data.blocks) && data.blocks.length > 0) {
            return normalizeBlocksArray(data.blocks);
        }
    } catch (_) {}
    return null;
}

function applyRemoteBlocksFromCloud(remoteBlocks, updatedAt = null, showNotice = false) {
    if (!Array.isArray(remoteBlocks) || remoteBlocks.length === 0) return;

    const normalized = normalizeBlocksArray(JSON.parse(JSON.stringify(remoteBlocks)));
    const incomingHash = computeDataHash(normalized);
    const localHash = computeDataHash(factoryBlocksData);

    lastSyncedHash = incomingHash;
    currentSourceHash = incomingHash;
    lastCloudSyncAt = updatedAt || new Date().toISOString();

    if (incomingHash === localHash) {
        // 동일 데이터라도 _invId 동기화를 위해 내부 배열만 업데이트
        factoryBlocksData = normalized;
        updateCloudStatusBadge();
        return;
    }

    factoryBlocksData = normalized;
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({
            revision: Math.max(DEFAULT_DATA_REVISION, Date.now()),
            sourceHash: incomingHash,
            dirty: false,
            blocks: factoryBlocksData
        }));
    } catch (_) {}

    if (typeof scene !== 'undefined' && scene) {
        rebuildAllBlocks3D();
        if (factoryBlocksData.length > 0) {
            if (!factoryBlocksData.some(b => b.id === selectedBlockId)) {
                selectedBlockId = factoryBlocksData[0].id;
                selectedTier = null;
            }
            const activeBlock = factoryBlocksData.find(b => b.id === selectedBlockId);
            if (activeBlock) {
                populateEditorInputs(activeBlock);
                renderSidePanel(activeBlock, selectedTier);
                applySelectionHighlight(selectedBlockId, selectedTier);
            }
        }
        renderInventoryPage();
        if (currentPage === 'inventory' && previewedProfileKey) {
            previewProfileOn3D(previewedProfileKey, previewFocusLocation?.blockId || null, previewFocusLocation?.tier ?? null);
        }
        updateInventoryNavBadge();
    }

    updateCloudStatusBadge();
    if (showNotice) {
        showToast(currentLang === 'en'
            ? 'Synced latest layout & inventory from another device!'
            : '다른 컴퓨터에서 변경된 최신 레이아웃/재고가 실시간 반영되었습니다!');
    }
}

function teardownSupabaseRealtime() {
    if (realtimePullTimer) {
        clearTimeout(realtimePullTimer);
        realtimePullTimer = null;
    }
    if (supabaseRealtimeChannel && supabaseClient) {
        try {
            supabaseClient.removeChannel(supabaseRealtimeChannel);
        } catch (_) {}
    }
    supabaseRealtimeChannel = null;
}

function scheduleRealtimePull() {
    if (!getSupabaseConfig().autoSync || isPushingToCloud) return;
    if (realtimePullTimer) clearTimeout(realtimePullTimer);
    realtimePullTimer = setTimeout(async () => {
        realtimePullTimer = null;
        if (isPushingToCloud || !supabaseClient) return;
        try {
            const { rackRows, profileRows, invRows, catalogRows } = await fetchNormalizedFromSupabase();
            if (catalogRows && catalogRows.length > 0) {
                applyRemoteCatalogFromCloud(catalogRows);
            }
            if (rackRows.length === 0) return;
            const assembled = assembleBlocksFromNormalizedTables(rackRows, profileRows, invRows);
            if (computeDataHash(assembled) === computeDataHash(factoryBlocksData)) return;

            if (typeof transformControl !== 'undefined' && transformControl && transformControl.dragging) {
                pendingRemoteBlocks = assembled;
                return;
            }
            applyRemoteBlocksFromCloud(assembled, new Date().toISOString(), true);
        } catch (err) {
            console.warn('Realtime sync fetch skipped:', err.message);
        }
    }, 350);
}

function subscribeSupabaseRealtime() {
    teardownSupabaseRealtime();
    if (!supabaseClient) return;

    supabaseRealtimeChannel = supabaseClient
        .channel('factory-normalized-sync')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'racks' }, scheduleRealtimePull)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, scheduleRealtimePull)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'rack_inventory' }, scheduleRealtimePull)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'profile_catalog' }, scheduleRealtimePull)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'part_catalog' }, scheduleRealtimePull)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'catalog_items' }, scheduleRealtimePull)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'erp_settings' }, scheduleRealtimePull)
        .subscribe((status) => {
            if (status === 'SUBSCRIBED') {
                setCloudStatus('connected', currentLang === 'en' ? 'Connected (racks / profiles / rack_inventory)' : 'Supabase 정규화 테이블 실시간 동기화 연결됨');
            }
        });
}

async function initSupabaseConnection() {
    teardownSupabaseRealtime();
    supabaseClient = null;

    if (!isSupabaseConfigured()) {
        setCloudStatus('disconnected', '');
        return false;
    }

    const cfg = getSupabaseConfig();
    try {
        setCloudStatus('syncing', currentLang === 'en' ? 'Connecting to Supabase...' : 'Supabase 연결 중...');
        supabaseClient = window.supabase.createClient(cfg.url, cfg.anonKey);

        const { rackRows, profileRows, invRows, catalogRows } = await fetchNormalizedFromSupabase();
        if (catalogRows && catalogRows.length > 0) {
            applyRemoteCatalogFromCloud(catalogRows);
        }

        if (rackRows.length > 0) {
            const assembled = assembleBlocksFromNormalizedTables(rackRows, profileRows, invRows);
            const latestTs = rackRows[0].updated_at || new Date().toISOString();
            applyRemoteBlocksFromCloud(assembled, latestTs, false);
        } else {
            // 3개 테이블이 비어있으면 기존 factory_inventory_state 데이터가 있을 경우 자동 이관, 없으면 초기 데이터 시딩
            const legacyBlocks = await tryMigrateFromLegacyStateTable();
            if (legacyBlocks && legacyBlocks.length > 0) {
                factoryBlocksData = legacyBlocks;
            }
            migrateCatalogCodesToMeterRule({ persistLocal: true });
            const ok = await pushDataToSupabase({ silent: true });
            if (!ok) return false;
        }

        const migRes = migrateCatalogCodesToMeterRule({ persistLocal: true });
        if (migRes.migratedCount > 0 || migRes.rackUpdatedCount > 0) {
            const activeBlock = factoryBlocksData.find(b => b.id === selectedBlockId);
            if (activeBlock) renderSidePanel(activeBlock, selectedTier);
            if (currentPage === 'inventory') renderInventoryPage();
            const catModal = document.getElementById('catalog-modal');
            if (catModal && !catModal.classList.contains('hidden')) renderCatalogTable();
            await pushDataToSupabase({ silent: true, reportErrors: true });
            showToast(currentLang === 'en'
                ? `Updated ${migRes.migratedCount} code(s) to length/1000 format.`
                : `기존 코드 ${migRes.migratedCount}건을 길이(/1000) 규칙으로 업데이트했습니다.`);
        }

        subscribeSupabaseRealtime();
        setCloudStatus('connected', currentLang === 'en' ? 'Connected (racks / profiles / rack_inventory)' : 'Supabase 정규화 테이블 실시간 동기화 연결됨');
        return true;
    } catch (err) {
        console.error('Supabase init error:', err);
        const msg = err && err.message ? err.message : 'Connection error';
        setCloudStatus('error', msg);
        return false;
    }
}

function scheduleCloudPush() {
    if (!isSupabaseConfigured()) return;
    const cfg = getSupabaseConfig();
    if (!cfg.autoSync) return;

    if (cloudPushTimer) clearTimeout(cloudPushTimer);
    setCloudStatus('syncing', currentLang === 'en' ? 'Saving to Supabase...' : 'Supabase에 저장 중...');
    cloudPushTimer = setTimeout(() => {
        cloudPushTimer = null;
        pushDataToSupabase({ silent: true });
    }, 800);
}

async function pushDataToSupabase({ silent = false, reportErrors = !silent } = {}) {
    if (!isSupabaseConfigured()) {
        if (!silent) openSupabaseModal();
        return false;
    }
    const cfg = getSupabaseConfig();
    if (!supabaseClient) {
        supabaseClient = window.supabase.createClient(cfg.url, cfg.anonKey);
    }

    isPushingToCloud = true;
    try {
        setCloudStatus('syncing', currentLang === 'en' ? 'Saving to normalized tables...' : '정규화 테이블에 저장 중...');
        const { rackRows, profileRows, invRows, updatedAt } = buildNormalizedPayloads(factoryBlocksData);

        if (profileRows.length > 0) {
            const { error: profErr } = await supabaseClient
                .from('profiles')
                .upsert(profileRows, { onConflict: 'code' });
            if (profErr) throw profErr;
        }

        if (rackRows.length > 0) {
            const { error: rackErr } = await supabaseClient
                .from('racks')
                .upsert(rackRows, { onConflict: 'id' });
            if (rackErr) throw rackErr;
        }

        if (invRows.length > 0) {
            const { error: invErr } = await supabaseClient
                .from('rack_inventory')
                .upsert(invRows, { onConflict: 'id' });
            if (invErr) throw invErr;
        }

        // 삭제된 적재 항목 및 삭제된 랙 정리 (racks 삭제보다 rack_inventory 정리를 먼저 실행해 랙 코드 변경 시 연쇄 삭제 방지)
        const [{ data: remoteInvIds, error: selInvErr }, { data: remoteRackIds, error: selRackErr }] = await Promise.all([
            supabaseClient.from('rack_inventory').select('id'),
            supabaseClient.from('racks').select('id')
        ]);
        if (selInvErr) throw selInvErr;
        if (selRackErr) throw selRackErr;

        const currentInvIdSet = new Set(invRows.map(r => r.id));
        const removedInvIds = (remoteInvIds || []).map(r => r.id).filter(id => !currentInvIdSet.has(id));
        if (removedInvIds.length > 0) {
            const { error: delInvErr } = await supabaseClient.from('rack_inventory').delete().in('id', removedInvIds);
            if (delInvErr) throw delInvErr;
        }

        const currentRackIdSet = new Set(rackRows.map(r => r.id));
        const removedRackIds = (remoteRackIds || []).map(r => r.id).filter(id => !currentRackIdSet.has(id));
        if (removedRackIds.length > 0) {
            const { error: delRackErr } = await supabaseClient.from('racks').delete().in('id', removedRackIds);
            if (delRackErr) throw delRackErr;
        }

        // 분리된 마스터 테이블(profile_catalog / part_catalog) 우선 동기화 + 하위 호환(catalog_items)
        const splitProfileRows = buildSplitCatalogRowsForSupabase(masterCatalogData, 'PROFILE');
        const splitPartRows = buildSplitCatalogRowsForSupabase(masterCatalogData, 'PART');

        // 1) profile_catalog sync (upsert-only during routine 3D rack saves — NEVER wipe profiles added in ERP Profile DB!)
        try {
            if (splitProfileRows.length > 0) {
                for (let i = 0; i < splitProfileRows.length; i += 100) {
                    await supabaseClient.from('profile_catalog').upsert(splitProfileRows.slice(i, i + 100), { onConflict: 'code' });
                }
            }
        } catch (_) {}

        // 2) part_catalog sync (upsert-only during routine 3D rack saves — NEVER delete newer cloud parts!)
        try {
            if (splitPartRows.length > 0) {
                let ptCatErr = null;
                for (let i = 0; i < splitPartRows.length; i += 100) {
                    const { error } = await supabaseClient.from('part_catalog').upsert(splitPartRows.slice(i, i + 100), { onConflict: 'code' });
                    if (error) { ptCatErr = error; break; }
                }
                if (ptCatErr && (String(ptCatErr.code || '') === 'PGRST204' || String(ptCatErr.code || '') === '42703')) {
                    const compatPartRows = buildSplitCatalogRowsForSupabase(masterCatalogData, 'PART', false);
                    for (let i = 0; i < compatPartRows.length; i += 100) {
                        await supabaseClient.from('part_catalog').upsert(compatPartRows.slice(i, i + 100), { onConflict: 'code' });
                    }
                }
                // Only update erp_settings fallback if part_catalog doesn't have more parts than local memory
                const { count: cloudPartCnt } = await supabaseClient.from('part_catalog').select('code', { count: 'exact', head: true });
                if (!cloudPartCnt || splitPartRows.length >= cloudPartCnt) {
                    await syncPartsFallbackSnapshotToErpSettings(masterCatalogData);
                }
            }
        } catch (_) {}

        // 3) Legacy catalog_items sync (backward compatibility)
        const catalogRows = buildCatalogRowsForSupabase(masterCatalogData, true);
        let catalogTableAvailable = true;
        if (catalogRows.length > 0) {
            const { error: catUpsertErr } = await supabaseClient
                .from('catalog_items')
                .upsert(catalogRows, { onConflict: 'code' });
            if (catUpsertErr) {
                if (isMissingCatalogTableError(catUpsertErr)) {
                    catalogTableAvailable = false;
                } else if (isMissingCatalogVariantColumnError(catUpsertErr)) {
                    const legacyCatRows = buildCatalogRowsForSupabase(masterCatalogData, false);
                    const { error: legacyErr } = await supabaseClient
                        .from('catalog_items')
                        .upsert(legacyCatRows, { onConflict: 'code' });
                    if (legacyErr) throw legacyErr;
                    showToast(currentLang === 'en'
                        ? 'Supabase catalog_items needs colour/length columns! Run DB Setup -> Copy SQL in Supabase SQL Editor.'
                        : 'Supabase catalog_items 테이블에 colour/length 컬럼이 없습니다! DB Setup -> Copy SQL을 Supabase에서 실행해주세요.');
                } else {
                    throw catUpsertErr;
                }
            }
        }
        if (catalogTableAvailable) {
            const { data: remoteCatCodes, error: selCatErr } = await supabaseClient.from('catalog_items').select('code');
            if (selCatErr && !isMissingCatalogTableError(selCatErr)) throw selCatErr;
            if (!selCatErr) {
                const currentCatSet = new Set(catalogRows.map(r => r.code));
                const removedCatCodes = (remoteCatCodes || []).map(r => r.code).filter(c => !currentCatSet.has(c));
                if (removedCatCodes.length > 0) {
                    const { error: delCatErr } = await supabaseClient.from('catalog_items').delete().in('code', removedCatCodes);
                    if (delCatErr) throw delCatErr;
                }
            }
        }

        lastSyncedHash = computeDataHash(factoryBlocksData);
        currentSourceHash = lastSyncedHash;
        lastCloudSyncAt = updatedAt;
        localStorage.setItem(STORAGE_KEY, JSON.stringify({
            revision: DEFAULT_DATA_REVISION,
            sourceHash: lastSyncedHash,
            dirty: false,
            blocks: factoryBlocksData
        }));

        if (!supabaseRealtimeChannel) {
            subscribeSupabaseRealtime();
        }
        setCloudStatus('connected', currentLang === 'en' ? 'Saved to Supabase!' : 'Supabase 저장 완료');
        if (!silent) {
            showToast(currentLang === 'en'
                ? 'Saved to Supabase! Other devices will reflect this immediately.'
                : 'Supabase 서버에 저장되었습니다! 다른 컴퓨터에서도 바로 반영됩니다.');
        }
        return true;
    } catch (err) {
        console.error('Supabase push error:', err);
        setCloudStatus('error', err.message || 'Save failed');
        if (reportErrors) {
            showToast((currentLang === 'en' ? 'Supabase save failed: ' : '서버 저장 실패: ') + (err.message || 'Error'));
        }
        return false;
    } finally {
        setTimeout(() => { isPushingToCloud = false; }, 300);
    }
}

async function pullDataFromSupabase({ silent = false } = {}) {
    if (!isSupabaseConfigured()) {
        if (!silent) openSupabaseModal();
        return false;
    }
    const cfg = getSupabaseConfig();
    if (!supabaseClient) {
        supabaseClient = window.supabase.createClient(cfg.url, cfg.anonKey);
    }

    try {
        setCloudStatus('syncing', currentLang === 'en' ? 'Fetching from Supabase...' : '서버 데이터 불러오는 중...');
        const { rackRows, profileRows, invRows, catalogRows } = await fetchNormalizedFromSupabase();
        if (catalogRows && catalogRows.length > 0) {
            applyRemoteCatalogFromCloud(catalogRows);
        }
        if (rackRows.length === 0) {
            setCloudStatus('connected', currentLang === 'en' ? 'No remote racks yet.' : '서버에 저장된 랙 데이터가 아직 없습니다.');
            if (!silent) {
                showToast(currentLang === 'en' ? 'No saved data on Supabase yet.' : '서버에 저장된 데이터가 아직 없습니다.');
            }
            return false;
        }

        const assembled = assembleBlocksFromNormalizedTables(rackRows, profileRows, invRows);
        applyRemoteBlocksFromCloud(assembled, new Date().toISOString(), false);
        const migRes = migrateCatalogCodesToMeterRule({ persistLocal: true });
        if (migRes.migratedCount > 0 || migRes.rackUpdatedCount > 0) {
            const activeBlock = factoryBlocksData.find(b => b.id === selectedBlockId);
            if (activeBlock) renderSidePanel(activeBlock, selectedTier);
            if (currentPage === 'inventory') renderInventoryPage();
            await pushDataToSupabase({ silent: true, reportErrors: true });
        }
        setCloudStatus('connected', currentLang === 'en' ? 'Synced from Supabase' : '서버 데이터 동기화 완료');
        if (!silent) {
            showToast(currentLang === 'en' ? 'Loaded latest layout & inventory from Supabase!' : 'Supabase에서 최신 레이아웃과 재고를 불러왔습니다!');
        }
        return true;
    } catch (err) {
        console.error('Supabase pull error:', err);
        setCloudStatus('error', err.message || 'Fetch failed');
        if (!silent) {
            showToast((currentLang === 'en' ? 'Supabase load failed: ' : '서버 불러오기 실패: ') + (err.message || 'Error'));
        }
        return false;
    }
}

function pushToSupabaseManual() {
    if (cloudPushTimer) {
        clearTimeout(cloudPushTimer);
        cloudPushTimer = null;
    }
    pushDataToSupabase({ silent: false });
}

function pullFromSupabaseManual() {
    pullDataFromSupabase({ silent: false });
}

function openSupabaseModal() {
    if (!requireAdminAccess()) return;
    const cfg = getSupabaseConfig();
    document.getElementById('sb-form-url').value = cfg.url;
    document.getElementById('sb-form-key').value = cfg.anonKey;
    document.getElementById('sb-form-autosync').checked = cfg.autoSync;
    updateCloudStatusBadge();
    document.getElementById('supabase-modal').classList.remove('hidden');
}

function closeSupabaseModal() {
    document.getElementById('supabase-modal').classList.add('hidden');
}

async function saveSupabaseConfigAndConnect() {
    const url = normalizeSupabaseUrl(document.getElementById('sb-form-url').value);
    const anonKey = document.getElementById('sb-form-key').value.trim();
    const autoSync = document.getElementById('sb-form-autosync').checked;

    if (!url || !anonKey) {
        showToast(currentLang === 'en' ? 'Please enter both Supabase URL and Anon Key.' : 'Supabase URL과 Anon Key를 모두 입력해주세요.');
        return;
    }

    localStorage.setItem(SUPABASE_CONFIG_STORAGE_KEY, JSON.stringify({ url, anonKey, autoSync }));
    const ok = await initSupabaseConnection();
    if (ok) {
        showToast(currentLang === 'en' ? 'Supabase connected & synced!' : 'Supabase 연결 및 동기화가 완료되었습니다!');
        closeSupabaseModal();
    } else {
        showToast(currentLang === 'en' ? 'Failed to connect. Check URL/Key or run SQL setup.' : '연결 실패: URL/Key 또는 테이블 SQL 설정을 확인해주세요.');
    }
}

function clearSupabaseOverrideConfig() {
    localStorage.removeItem(SUPABASE_CONFIG_STORAGE_KEY);
    teardownSupabaseRealtime();
    supabaseClient = null;
    initSupabaseConnection();
    openSupabaseModal();
    showToast(currentLang === 'en' ? 'Supabase browser settings cleared.' : '브라우저에 저장된 DB 설정을 초기화했습니다.');
}

function copySupabaseSql() {
    const sql = [
        `create table if not exists public.racks (`,
        `  id text primary key,`,
        `  fac text not null,`,
        `  floor text not null check (floor in ('GROUND', 'MEZZANINE')),`,
        `  code_label text not null,`,
        `  name text not null,`,
        `  description text not null default '',`,
        `  pos_x double precision not null default 0,`,
        `  pos_y double precision not null default 0,`,
        `  pos_z double precision not null default 0,`,
        `  size_w double precision not null default 2.0,`,
        `  size_h double precision not null default 2.5,`,
        `  size_d double precision not null default 8.0,`,
        `  tiers integer not null default 1,`,
        `  sort_order integer not null default 0,`,
        `  updated_at timestamptz not null default now()`,
        `);`,
        ``,
        `create table if not exists public.profiles (`,
        `  code text primary key,`,
        `  name text not null,`,
        `  length text not null default '-',`,
        `  color text not null default '-',`,
        `  material text not null default 'A6063-T5',`,
        `  default_min_qty integer not null default 30,`,
        `  updated_at timestamptz not null default now()`,
        `);`,
        ``,
        `create table if not exists public.rack_inventory (`,
        `  id text primary key,`,
        `  rack_id text not null references public.racks(id) on delete cascade on update cascade,`,
        `  profile_code text not null references public.profiles(code) on delete cascade on update cascade,`,
        `  tier integer not null default 1,`,
        `  layer_label text not null default 'L1',`,
        `  qty integer not null default 0 check (qty >= 0),`,
        `  min_qty integer not null default 0 check (min_qty >= 0),`,
        `  updated_at timestamptz not null default now()`,
        `);`,
        ``,
        `create index if not exists idx_rack_inventory_rack_id on public.rack_inventory(rack_id);`,
        `create index if not exists idx_rack_inventory_profile_code on public.rack_inventory(profile_code);`,
        ``,
        `create table if not exists public.catalog_items (`,
        `  code text primary key,`,
        `  item_no integer not null default 1,`,
        `  product text not null default '',`,
        `  item_type text not null default 'PROFILE' check (item_type in ('PROFILE', 'PART')),`,
        `  made_in text not null default '',`,
        `  active text not null default 'YES' check (active in ('YES', 'NO')),`,
        `  manufacture text not null default '',`,
        `  part_name_eng text not null default '',`,
        `  oztech_name text not null default '',`,
        `  colour text not null default '',`,
        `  length text not null default '',`,
        `  mold_no text not null default '',`,
        `  weight text not null default '',`,
        `  img text not null default '',`,
        `  updated_at timestamptz not null default now()`,
        `);`,
        ``,
        `alter table public.catalog_items add column if not exists colour text not null default '';`,
        `alter table public.catalog_items add column if not exists length text not null default '';`,
        ``,
        `alter table public.racks enable row level security;`,
        `alter table public.profiles enable row level security;`,
        `alter table public.rack_inventory enable row level security;`,
        `alter table public.catalog_items enable row level security;`,
        ``,
        `drop policy if exists "racks_public_all" on public.racks;`,
        `create policy "racks_public_all" on public.racks for all using (true) with check (true);`,
        `drop policy if exists "profiles_public_all" on public.profiles;`,
        `create policy "profiles_public_all" on public.profiles for all using (true) with check (true);`,
        `drop policy if exists "rack_inventory_public_all" on public.rack_inventory;`,
        `create policy "rack_inventory_public_all" on public.rack_inventory for all using (true) with check (true);`,
        `drop policy if exists "catalog_items_public_all" on public.catalog_items;`,
        `create policy "catalog_items_public_all" on public.catalog_items for all using (true) with check (true);`,
        ``,
        `do $$ begin`,
        `  begin alter publication supabase_realtime add table public.racks; exception when duplicate_object then null; end;`,
        `  begin alter publication supabase_realtime add table public.profiles; exception when duplicate_object then null; end;`,
        `  begin alter publication supabase_realtime add table public.rack_inventory; exception when duplicate_object then null; end;`,
        `  begin alter publication supabase_realtime add table public.catalog_items; exception when duplicate_object then null; end;`,
        `end $$;`
    ].join('\n');

    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(sql).then(() => {
            showToast(currentLang === 'en' ? 'Copied normalized SQL (4 tables) to clipboard!' : '4개 정규화 테이블 SQL이 클립보드에 복사되었습니다!');
        }).catch(() => {
            showToast(currentLang === 'en' ? 'Clipboard copy failed.' : '클립보드 복사에 실패했습니다.');
        });
    }
}

/**
 * 10. 관리자 전용 컨트롤(Layout Edit / Live Sync / Save data.json / Save for Share) 제어
 */
function applyAdminVisibility() {
    document.querySelectorAll('.admin-only').forEach(el => {
        el.classList.toggle('hidden', !isAdminMode);
    });

    const toggleBtn = document.getElementById('btn-admin-toggle');
    const lockIcon = document.getElementById('admin-lock-icon');
    const lockText = document.getElementById('admin-lock-text');

    if (toggleBtn && lockIcon && lockText) {
        if (isAdminMode) {
            toggleBtn.className = 'bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/60 text-amber-300 px-3 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-lg';
            lockIcon.className = 'fa-solid fa-lock-open text-amber-400';
            lockText.textContent = t('admin_unlocked');
        } else {
            toggleBtn.className = 'bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 px-3 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-lg';
            lockIcon.className = 'fa-solid fa-lock text-slate-400';
            lockText.textContent = t('admin_locked');
        }
    }
}

function requireAdminAccess() {
    if (isAdminMode) return true;
    showToast(t('admin_required_msg'));
    openAdminModal();
    return false;
}

function onAdminToggleClick() {
    if (isAdminMode) {
        lockAdminMode();
    } else {
        openAdminModal();
    }
}

function openAdminModal() {
    const input = document.getElementById('admin-passcode-input');
    if (input) input.value = '';
    document.getElementById('admin-modal').classList.remove('hidden');
    setTimeout(() => {
        if (input) input.focus();
    }, 50);
}

function closeAdminModal() {
    document.getElementById('admin-modal').classList.add('hidden');
}

function submitAdminPasscode() {
    const input = document.getElementById('admin-passcode-input');
    const entered = input ? input.value : '';
    if (entered === ADMIN_PASSCODE) {
        isAdminMode = true;
        sessionStorage.setItem(ADMIN_SESSION_KEY, '1');
        applyAdminVisibility();
        closeAdminModal();
        showToast(currentLang === 'en' ? 'Admin mode unlocked.' : '관리자 모드가 활성화되었습니다.');
    } else {
        showToast(t('admin_wrong_pw'));
        if (input) {
            input.value = '';
            input.focus();
        }
    }
}

function lockAdminMode() {
    if (isEditMode) {
        toggleEditMode();
    }
    isAdminMode = false;
    sessionStorage.removeItem(ADMIN_SESSION_KEY);
    applyAdminVisibility();
    showToast(currentLang === 'en' ? 'Admin mode locked.' : '관리자 모드가 잠금 상태로 전환되었습니다.');
}

/**
 * 11. 회사 마스터 물품 리스트 관리 모달 (Profile List / Part List)
 */
let currentCatalogTab = 'PROFILE'; // 'PROFILE' | 'PART'
let editingCatalogCode = null;
let pendingImgUploadTarget = null; // 'form' | catalogCode
let catalogSortKey = 'no';
let catalogSortDir = 'asc';

function normalizeCountryPrefix2(madeInRaw) {
    const trimmed = String(madeInRaw || '').trim().toUpperCase();
    const koMap = {
        '한국': 'KO', '대한민국': 'KO',
        '말레이시아': 'MA',
        '중국': 'CH',
        '호주': 'AU',
        '베트남': 'VI',
        '대만': 'TA',
        '일본': 'JP',
        '미국': 'US',
        '태국': 'TH',
        '인도네시아': 'IN'
    };
    for (const [k, v] of Object.entries(koMap)) {
        if (trimmed.includes(k)) return v;
    }
    return trimmed.replace(/[^A-Z0-9]/g, '').slice(0, 2);
}

function normalizeColourPrefix2(colour) {
    const trimmed = String(colour || '').trim().toUpperCase();
    if (!trimmed) return '';
    const koMap = {
        '블랙': 'BL', '검정': 'BL',
        '화이트': 'WH', '백색': 'WH', '흰색': 'WH',
        '차콜': 'CH',
        '우드': 'WO', '우드랜드': 'WO',
        '실버': 'SL', '은색': 'SL',
        '밀피니시': 'MF', '무도장': 'MF',
        '브론즈': 'BR',
        '그레이': 'GR', '회색': 'GR'
    };
    for (const [k, v] of Object.entries(koMap)) {
        if (trimmed.includes(k)) return v;
    }
    return trimmed.replace(/[^A-Z0-9]/g, '').slice(0, 2);
}

function normalizeLegacyLengthPrefix3(length) {
    const digits = String(length ?? '').replace(/[^0-9]/g, '');
    if (!digits) return '';
    return digits.length >= 3 ? digits.slice(0, 3) : digits.padStart(3, '0');
}

function formatCatalogLengthMetersCode(length) {
    const cleaned = String(length ?? '').replace(/,/g, '').trim();
    if (!cleaned) return '';
    const num = parseFloat(cleaned);
    if (isNaN(num) || num < 0) return '';
    if (num === 0) return '0';
    return String(Number((num / 1000).toFixed(6)));
}

function normalizeSizePrefix2(size) {
    const clean = String(size ?? '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!clean) return '';
    return clean.slice(0, 2);
}

function generateCatalogCode({ product, type, madeIn, active, no, length, size, colour }) {
    const prod2 = String(product || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 2);
    const rawTypeUp = String(type || 'PROFILE').trim().toUpperCase();
    const isPartType = rawTypeUp === 'PART' || rawTypeUp === 'BRACKET' || rawTypeUp === 'IDLER';
    const type1 = rawTypeUp.charAt(0) || 'P';
    const country2 = normalizeCountryPrefix2(madeIn);
    const active1 = String(active || 'YES').trim().toUpperCase() === 'YES' ? 'A' : 'N';
    const noNum = parseInt(no);
    const noStr = (!isNaN(noNum) && noNum > 0) ? String(noNum) : '';
    if (!prod2 || prod2.length < 2 || !country2 || country2.length < 2 || !noStr) return '';
    const baseCode = `${prod2}-${type1}${country2}-${active1}${noStr}`;
    const col2 = normalizeColourPrefix2(colour);
    if (isPartType) {
        const size2 = normalizeSizePrefix2(size || length);
        const variantSuffix = `${size2}${col2}`;
        return variantSuffix ? `${baseCode}-${variantSuffix}` : baseCode;
    }
    const lenCode = formatCatalogLengthMetersCode(length);
    const variantSuffix = `${lenCode}${col2}`;
    return variantSuffix ? `${baseCode}-${variantSuffix}` : baseCode;
}

function migrateCatalogCodesToMeterRule({ persistLocal = true } = {}) {
    if (!Array.isArray(masterCatalogData) || masterCatalogData.length === 0) {
        return { migratedCount: 0, rackUpdatedCount: 0 };
    }
    const usedUpperCodes = new Set(masterCatalogData.map(it => String(it.code || '').trim().toUpperCase()).filter(Boolean));
    const renameMap = new Map();
    let migratedCount = 0;

    masterCatalogData.forEach(it => {
        if (!it || it.type === 'PART' || !it.code || !it.length) return;
        const legacyLen3 = normalizeLegacyLengthPrefix3(it.length);
        const meterLen = formatCatalogLengthMetersCode(it.length);
        if (!legacyLen3 || !meterLen || legacyLen3 === meterLen) return;

        const col2 = normalizeColourPrefix2(it.colour);
        const legacySuffix = `-${legacyLen3}${col2}`;
        const newSuffix = `-${meterLen}${col2}`;
        const curCode = String(it.code).trim();
        if (!curCode.toUpperCase().endsWith(legacySuffix.toUpperCase())) return;

        const newCode = curCode.slice(0, curCode.length - legacySuffix.length) + newSuffix;
        const oldUpper = curCode.toUpperCase();
        const newUpper = newCode.toUpperCase();
        if (oldUpper === newUpper || usedUpperCodes.has(newUpper)) return;

        usedUpperCodes.delete(oldUpper);
        usedUpperCodes.add(newUpper);
        it.code = newCode;
        renameMap.set(oldUpper, newCode);
        migratedCount++;
    });

    let rackUpdatedCount = 0;
    const catalogByUpper = new Map(masterCatalogData.map(it => [String(it.code || '').trim().toUpperCase(), it]));
    (factoryBlocksData || []).forEach(block => {
        let blockChanged = false;
        (block.profiles || []).forEach(p => {
            const pUpper = String(p.code || '').trim().toUpperCase();
            if (!pUpper) return;
            if (renameMap.has(pUpper)) {
                p.code = renameMap.get(pUpper);
                blockChanged = true;
                rackUpdatedCount++;
                return;
            }
            const lenNum = extractLengthNumber(getProfileLength(p));
            const colRaw = getProfileColor(p);
            const legacyLen3 = normalizeLegacyLengthPrefix3(lenNum);
            const meterLen = formatCatalogLengthMetersCode(lenNum);
            const col2 = normalizeColourPrefix2(colRaw === '-' ? '' : colRaw);
            if (legacyLen3 && meterLen && legacyLen3 !== meterLen) {
                const legacySuffix = `-${legacyLen3}${col2}`;
                const newSuffix = `-${meterLen}${col2}`;
                if (pUpper.endsWith(legacySuffix.toUpperCase())) {
                    const candidate = p.code.slice(0, p.code.length - legacySuffix.length) + newSuffix;
                    if (catalogByUpper.has(candidate.toUpperCase())) {
                        p.code = catalogByUpper.get(candidate.toUpperCase()).code;
                        blockChanged = true;
                        rackUpdatedCount++;
                    }
                }
            }
        });
        if (blockChanged) recalculateBlockStatus(block);
    });

    if (migratedCount > 0 && persistLocal) {
        saveMasterCatalog(false);
    }
    if (rackUpdatedCount > 0 && persistLocal) {
        try {
            currentSourceHash = computeDataHash(factoryBlocksData);
            localStorage.setItem(STORAGE_KEY, JSON.stringify({
                revision: DEFAULT_DATA_REVISION,
                sourceHash: currentSourceHash,
                dirty: true,
                blocks: factoryBlocksData
            }));
        } catch (_) {}
    }

    return { migratedCount, rackUpdatedCount };
}

function syncCatalogFormFieldVisibility() {
    const typeVal = String(document.getElementById('cat-form-type')?.value || currentCatalogTab).trim().toUpperCase();
    const isPart = typeVal !== 'PROFILE';
    const sizeWrap = document.getElementById('cat-form-size-wrap');
    const lenWrap = document.getElementById('cat-form-length-wrap');
    const moldWrap = document.getElementById('cat-form-mold-wrap');
    const weightWrap = document.getElementById('cat-form-weight-wrap');
    if (sizeWrap) sizeWrap.classList.toggle('hidden', !isPart);
    if (lenWrap) lenWrap.classList.toggle('hidden', isPart);
    if (moldWrap) moldWrap.classList.toggle('hidden', isPart);
    if (weightWrap) weightWrap.classList.toggle('hidden', isPart);
}

function syncCatalogTableHeaderVisibility() {
    const isPartTab = currentCatalogTab === 'PART';
    const thSize = document.getElementById('cat-th-size');
    const thLen = document.getElementById('cat-th-length');
    const thMold = document.getElementById('cat-th-mold');
    const thWeight = document.getElementById('cat-th-weight');
    if (thSize) thSize.classList.toggle('hidden', !isPartTab);
    if (thLen) thLen.classList.toggle('hidden', isPartTab);
    if (thMold) thMold.classList.toggle('hidden', isPartTab);
    if (thWeight) thWeight.classList.toggle('hidden', isPartTab);
}

function onCatalogFormTypeChange() {
    syncCatalogFormFieldVisibility();
    updateCatalogAutoCodePreview();
}

function updateCatalogAutoCodePreview() {
    const codeInput = document.getElementById('cat-form-code');
    if (!codeInput) return;
    const generated = generateCatalogCode({
        product: document.getElementById('cat-form-product')?.value,
        type: document.getElementById('cat-form-type')?.value,
        madeIn: document.getElementById('cat-form-madein')?.value,
        active: document.getElementById('cat-form-active')?.value,
        no: document.getElementById('cat-form-no')?.value,
        length: document.getElementById('cat-form-length')?.value,
        size: document.getElementById('cat-form-size')?.value,
        colour: document.getElementById('cat-form-colour')?.value
    });
    codeInput.value = generated;
}

function openCatalogFormPanel() {
    const panel = document.getElementById('cat-form-panel');
    if (panel) panel.classList.remove('hidden');
}

function closeCatalogFormPanel() {
    const panel = document.getElementById('cat-form-panel');
    if (panel) panel.classList.add('hidden');
    editingCatalogCode = null;
}

function toggleCatalogFormPanel() {
    const panel = document.getElementById('cat-form-panel');
    if (!panel) return;
    if (panel.classList.contains('hidden')) {
        resetCatalogForm();
        openCatalogFormPanel();
        document.getElementById('cat-form-product')?.focus();
    } else {
        closeCatalogFormPanel();
    }
}

function openCatalogModal(tabType = 'PROFILE') {
    if (!requireAdminAccess()) return;
    currentCatalogTab = tabType === 'PART' ? 'PART' : 'PROFILE';
    switchCatalogTab(currentCatalogTab);
    document.getElementById('catalog-modal').classList.remove('hidden');
}

function closeCatalogModal() {
    closeCatalogFormPanel();
    document.getElementById('catalog-modal').classList.add('hidden');
}

function updateCatalogTabBadges() {
    const profCount = masterCatalogData.filter(it => it.type === 'PROFILE').length;
    const partCount = masterCatalogData.filter(it => it.type === 'PART').length;
    const profBadge = document.getElementById('cat-count-profile');
    const partBadge = document.getElementById('cat-count-part');
    const hdrProfBadge = document.getElementById('hdr-count-profile');
    const hdrPartBadge = document.getElementById('hdr-count-part');
    if (profBadge) profBadge.textContent = profCount;
    if (partBadge) partBadge.textContent = partCount;
    if (hdrProfBadge) hdrProfBadge.textContent = profCount;
    if (hdrPartBadge) hdrPartBadge.textContent = partCount;
}

function switchCatalogTab(tabType) {
    currentCatalogTab = tabType === 'PART' ? 'PART' : 'PROFILE';
    const profTab = document.getElementById('cat-tab-profile');
    const partTab = document.getElementById('cat-tab-part');
    if (profTab && partTab) {
        profTab.className = currentCatalogTab === 'PROFILE'
            ? 'px-3 py-1 rounded-lg text-xs font-bold bg-sky-500 text-slate-950 transition flex items-center gap-1.5'
            : 'px-3 py-1 rounded-lg text-xs font-medium text-slate-300 hover:text-white transition flex items-center gap-1.5';
        partTab.className = currentCatalogTab === 'PART'
            ? 'px-3 py-1 rounded-lg text-xs font-bold bg-violet-500 text-white transition flex items-center gap-1.5'
            : 'px-3 py-1 rounded-lg text-xs font-medium text-slate-300 hover:text-white transition flex items-center gap-1.5';
    }
    const regText = document.getElementById('cat-btn-register-text');
    if (regText) {
        regText.textContent = currentLang === 'en'
            ? `Register New ${currentCatalogTab}`
            : `신규 ${currentCatalogTab} 등록`;
    }
    const prodFilter = document.getElementById('cat-filter-product');
    const madeInFilter = document.getElementById('cat-filter-madein');
    const colourFilter = document.getElementById('cat-filter-colour');
    if (prodFilter) prodFilter.value = 'ALL';
    if (madeInFilter) madeInFilter.value = 'ALL';
    if (colourFilter) colourFilter.value = 'ALL';

    resetCatalogForm();
    closeCatalogFormPanel();
    syncCatalogTableHeaderVisibility();
    renderCatalogTable();
}

function getNextCatalogNoForType(typeVal) {
    const items = masterCatalogData.filter(it => it.type === typeVal);
    if (items.length === 0) return 1;
    return Math.max(...items.map(it => Number(it.no) || 0)) + 1;
}

function updateCatalogFormImagePreview() {
    const url = (document.getElementById('cat-form-img')?.value || '').trim();
    const imgEl = document.getElementById('cat-form-img-preview');
    if (!imgEl) return;
    if (url) {
        imgEl.src = url;
        imgEl.classList.remove('hidden');
    } else {
        imgEl.src = '';
        imgEl.classList.add('hidden');
    }
}

function resetCatalogForm() {
    editingCatalogCode = null;
    document.getElementById('cat-form-no').value = getNextCatalogNoForType(currentCatalogTab);
    document.getElementById('cat-form-code').value = '';
    document.getElementById('cat-form-product').value = '';
    document.getElementById('cat-form-type').value = currentCatalogTab;
    document.getElementById('cat-form-madein').value = '';
    document.getElementById('cat-form-active').value = 'YES';
    document.getElementById('cat-form-mfg').value = '';
    document.getElementById('cat-form-eng').value = '';
    document.getElementById('cat-form-oz').value = '';
    document.getElementById('cat-form-colour').value = '';
    if (document.getElementById('cat-form-size')) document.getElementById('cat-form-size').value = '';
    document.getElementById('cat-form-length').value = '';
    document.getElementById('cat-form-mold').value = '';
    document.getElementById('cat-form-weight').value = '';
    document.getElementById('cat-form-img').value = '';
    syncCatalogFormFieldVisibility();
    updateCatalogFormImagePreview();
    updateCatalogAutoCodePreview();

    const lbl = document.getElementById('cat-form-mode-label');
    if (lbl) {
        lbl.innerHTML = `<i class="fa-solid fa-plus-circle"></i> ${currentLang === 'en' ? `Register New ${currentCatalogTab}` : `신규 ${currentCatalogTab} 등록`}`;
    }
    const saveBtn = document.getElementById('cat-form-save-btn');
    if (saveBtn) {
        saveBtn.innerHTML = `<i class="fa-solid fa-check"></i> ${currentLang === 'en' ? 'Save Item' : '등록 저장'}`;
    }
}

function editCatalogItem(code) {
    const item = getCatalogItemByCode(code);
    if (!item) return;
    editingCatalogCode = item.code;
    openCatalogFormPanel();
    document.getElementById('cat-form-no').value = item.no || 1;
    document.getElementById('cat-form-product').value = item.product || '';
    document.getElementById('cat-form-type').value = item.type === 'PART' ? (item.partType || inferCatalogPartSubtype(item, item.code)) : 'PROFILE';
    document.getElementById('cat-form-madein').value = item.madeIn || '';
    document.getElementById('cat-form-active').value = item.active || 'YES';
    document.getElementById('cat-form-mfg').value = item.manufacture || '';
    document.getElementById('cat-form-eng').value = item.partNameEng || '';
    document.getElementById('cat-form-oz').value = item.oztechName || '';
    document.getElementById('cat-form-colour').value = item.colour || '';
    if (document.getElementById('cat-form-size')) document.getElementById('cat-form-size').value = item.size || item.length || '';
    document.getElementById('cat-form-length').value = item.type === 'PART' ? '' : (item.length || '');
    document.getElementById('cat-form-mold').value = item.type === 'PART' ? '' : (item.moldNo || '');
    document.getElementById('cat-form-weight').value = item.type === 'PART' ? '' : (item.weight || '');
    document.getElementById('cat-form-img').value = item.img || '';
    syncCatalogFormFieldVisibility();
    updateCatalogFormImagePreview();
    updateCatalogAutoCodePreview();
    const codeInput = document.getElementById('cat-form-code');
    if (codeInput && !codeInput.value) codeInput.value = item.code;

    const lbl = document.getElementById('cat-form-mode-label');
    if (lbl) {
        lbl.innerHTML = `<i class="fa-solid fa-pen-to-square text-amber-400"></i> ${currentLang === 'en' ? `Editing [${item.code}]` : `[${item.code}] 수정 중`}`;
    }
    const saveBtn = document.getElementById('cat-form-save-btn');
    if (saveBtn) {
        saveBtn.innerHTML = `<i class="fa-solid fa-check"></i> ${currentLang === 'en' ? 'Update Item' : '수정 저장'}`;
    }
}

function syncCatalogChangesToRacks(oldCode, item) {
    const oldUpper = String(oldCode || '').trim().toUpperCase();
    const newUpper = item.code.toUpperCase();
    let anyUpdated = false;
    factoryBlocksData.forEach(block => {
        (block.profiles || []).forEach(p => {
            const pCodeUpper = String(p.code || '').trim().toUpperCase();
            if (pCodeUpper === oldUpper || pCodeUpper === newUpper) {
                p.code = item.code;
                p.name = item.partNameEng || item.oztechName || item.code;
                p.oztechName = item.oztechName || '';
                p.itemType = item.type;
                if (item.length) p.length = formatLengthMmValue(item.length);
                if (item.colour) p.color = item.colour;
                anyUpdated = true;
            }
        });
    });
    if (anyUpdated) {
        saveFactoryData();
        const activeBlock = factoryBlocksData.find(b => b.id === selectedBlockId);
        if (activeBlock) renderSidePanel(activeBlock, selectedTier);
        if (currentPage === 'inventory') renderInventoryPage();
    }
}

function saveCatalogItemForm() {
    const no = Math.max(1, parseInt(document.getElementById('cat-form-no').value) || getNextCatalogNoForType(currentCatalogTab));
    const product = document.getElementById('cat-form-product').value.trim().toUpperCase();
    const rawFormType = String(document.getElementById('cat-form-type').value || currentCatalogTab).trim().toUpperCase();
    const isPart = rawFormType !== 'PROFILE';
    const type = isPart ? 'PART' : 'PROFILE';
    const partType = isPart ? rawFormType : 'PROFILE';
    const madeIn = document.getElementById('cat-form-madein').value.trim().toUpperCase();
    const active = document.getElementById('cat-form-active').value === 'NO' ? 'NO' : 'YES';
    const manufacture = document.getElementById('cat-form-mfg').value.trim();
    const partNameEng = document.getElementById('cat-form-eng').value.trim();
    const oztechName = document.getElementById('cat-form-oz').value.trim();
    const colour = (document.getElementById('cat-form-colour')?.value || '').trim().toUpperCase();
    const size = isPart ? (document.getElementById('cat-form-size')?.value || '').trim().toUpperCase() : '';
    const length = isPart ? size : extractCatalogLengthNumber(document.getElementById('cat-form-length')?.value);
    const moldNo = isPart ? '' : document.getElementById('cat-form-mold').value.trim();
    const weight = isPart ? '' : document.getElementById('cat-form-weight').value.trim();
    const img = document.getElementById('cat-form-img').value.trim();

    const code = generateCatalogCode({ product, type: partType, madeIn, active, no, length, size, colour });
    if (!code) {
        showToast(currentLang === 'en'
            ? 'Enter Product (2+ chars), MADE IN (2+ chars), and No. to auto-generate Code.'
            : '코드 자동 생성을 위해 Product(2자 이상), MADE IN(2자 이상), No.를 입력해주세요.');
        return;
    }

    if (!partNameEng && !oztechName) {
        showToast(currentLang === 'en'
            ? 'Please enter PART NAME(Eng).'
            : 'PART NAME(Eng)를 입력해주세요.');
        return;
    }

    const dup = masterCatalogData.find(it =>
        it.code.toUpperCase() === code.toUpperCase() &&
        (!editingCatalogCode || it.code.toUpperCase() !== editingCatalogCode.toUpperCase())
    );
    if (dup) {
        showToast(currentLang === 'en'
            ? `Generated Code [${code}] already exists. Change No. or edit the existing row.`
            : `자동 생성된 코드 [${code}]가 이미 존재합니다. No.를 변경하거나 기존 항목을 수정하세요.`);
        return;
    }

    const itemObj = normalizeCatalogItem({
        no, code, product, type, partType, madeIn, active, manufacture, partNameEng, oztechName, colour, size, length, moldNo, weight, img
    });

    if (editingCatalogCode) {
        const idx = masterCatalogData.findIndex(it => it.code.toUpperCase() === editingCatalogCode.toUpperCase());
        const prevCode = editingCatalogCode;
        if (idx !== -1) {
            masterCatalogData[idx] = itemObj;
        } else {
            masterCatalogData.push(itemObj);
        }
        syncCatalogChangesToRacks(prevCode, itemObj);
        showToast(currentLang === 'en' ? `Updated [${code}].` : `[${code}] 정보가 수정되었습니다.`);
    } else {
        masterCatalogData.push(itemObj);
        showToast(currentLang === 'en' ? `Registered [${code}] to ${type} List.` : `[${code}]이(가) ${type} 리스트에 등록되었습니다.`);
    }

    saveMasterCatalog();
    closeCatalogFormPanel();
    if (itemObj.type !== currentCatalogTab) {
        switchCatalogTab(itemObj.type);
    } else {
        renderCatalogTable();
    }
}

function toggleCatalogActive(code) {
    const item = getCatalogItemByCode(code);
    if (!item) return;
    item.active = item.active === 'YES' ? 'NO' : 'YES';
    saveMasterCatalog();
    renderCatalogTable();
}

function deleteCatalogItem(code) {
    const item = getCatalogItemByCode(code);
    if (!item) return;
    openConfirmModal(
        currentLang === 'en' ? 'Delete Master Item' : '마스터 품목 삭제',
        currentLang === 'en'
            ? `Remove [${item.code}] '${item.partNameEng || item.oztechName}' from the ${item.type} List?`
            : `[${item.code}] '${item.partNameEng || item.oztechName}' 항목을 ${item.type} 리스트에서 삭제하시겠습니까?`,
        async () => {
            const delCode = item.code;
            const delUpper = delCode.toUpperCase();
            masterCatalogData = masterCatalogData.filter(it => it.code.toUpperCase() !== delUpper);
            saveMasterCatalog(false);
            if (editingCatalogCode && editingCatalogCode.toUpperCase() === delUpper) {
                resetCatalogForm();
            }
            renderCatalogTable();

            // Immediately delete from Supabase across split + legacy tables under cloud push lock
            if (isSupabaseConfigured() && supabaseClient) {
                isPushingToCloud = true;
                try {
                    const targetTables = item.type === 'PART'
                        ? ['part_catalog', 'catalog_items']
                        : ['profile_catalog', 'catalog_items'];
                    await Promise.allSettled(
                        targetTables.map(tbl => supabaseClient.from(tbl).delete().eq('code', delCode))
                    );
                    if (item.type === 'PART') {
                        await syncPartsFallbackSnapshotToErpSettings(masterCatalogData);
                    }
                } catch (_) {} finally {
                    setTimeout(() => { isPushingToCloud = false; }, 500);
                }
            }
            scheduleCloudPush();
            showToast(currentLang === 'en' ? `Deleted [${delCode}].` : `[${delCode}] 삭제 완료`);
        }
    );
}

function triggerCatalogImageUpload(target) {
    pendingImgUploadTarget = target;
    const input = document.getElementById('cat-img-file-input');
    if (input) {
        input.value = '';
        input.click();
    }
}

function handleCatalogImageFileSelect(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function(e) {
        const img = new Image();
        img.onload = function() {
            const maxDim = 160;
            const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
            const canvas = document.createElement('canvas');
            canvas.width = Math.max(1, Math.round(img.width * scale));
            canvas.height = Math.max(1, Math.round(img.height * scale));
            const ctx = canvas.getContext('2d');
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            const dataUrl = canvas.toDataURL('image/jpeg', 0.82);

            if (pendingImgUploadTarget === 'form') {
                const urlInput = document.getElementById('cat-form-img');
                if (urlInput) urlInput.value = dataUrl;
                updateCatalogFormImagePreview();
            } else if (pendingImgUploadTarget) {
                const item = getCatalogItemByCode(pendingImgUploadTarget);
                if (item) {
                    item.img = dataUrl;
                    saveMasterCatalog();
                    renderCatalogTable();
                    if (editingCatalogCode && editingCatalogCode.toUpperCase() === item.code.toUpperCase()) {
                        document.getElementById('cat-form-img').value = dataUrl;
                        updateCatalogFormImagePreview();
                    }
                }
            }
            pendingImgUploadTarget = null;
        };
        img.src = e.target.result;
    };
    reader.readAsDataURL(file);
}

function setCatalogSort(key) {
    if (catalogSortKey === key) {
        catalogSortDir = catalogSortDir === 'asc' ? 'desc' : 'asc';
    } else {
        catalogSortKey = key;
        catalogSortDir = (key === 'weight' || key === 'length') ? 'desc' : 'asc';
    }
    renderCatalogTable();
}

function updateCatalogSortIndicators() {
    const keys = ['no', 'code', 'product', 'type', 'madeIn', 'active', 'manufacture', 'partNameEng', 'oztechName', 'colour', 'size', 'length', 'moldNo', 'weight'];
    keys.forEach(k => {
        const el = document.getElementById(`cat-sort-ind-${k}`);
        if (!el) return;
        el.textContent = (k === catalogSortKey) ? (catalogSortDir === 'asc' ? '▲' : '▼') : '';
    });
}

function populateCatalogFilterOptions() {
    const tabItems = masterCatalogData.filter(it => it.type === currentCatalogTab);
    const prodSelect = document.getElementById('cat-filter-product');
    const madeInSelect = document.getElementById('cat-filter-madein');
    const colourSelect = document.getElementById('cat-filter-colour');

    if (prodSelect) {
        const prev = prodSelect.value || 'ALL';
        const products = Array.from(new Set(tabItems.map(it => it.product).filter(Boolean))).sort((a, b) => a.localeCompare(b));
        prodSelect.innerHTML = `<option value="ALL">Product: ALL</option>` +
            products.map(p => `<option value="${escapeHtml(p)}">${escapeHtml(p)}</option>`).join('');
        prodSelect.value = (prev !== 'ALL' && products.includes(prev)) ? prev : 'ALL';
    }
    if (madeInSelect) {
        const prev = madeInSelect.value || 'ALL';
        const countries = Array.from(new Set(tabItems.map(it => it.madeIn).filter(Boolean))).sort((a, b) => a.localeCompare(b));
        madeInSelect.innerHTML = `<option value="ALL">MADE IN: ALL</option>` +
            countries.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
        madeInSelect.value = (prev !== 'ALL' && countries.includes(prev)) ? prev : 'ALL';
    }
    if (colourSelect) {
        const prev = colourSelect.value || 'ALL';
        const colours = Array.from(new Set(tabItems.map(it => it.colour).filter(Boolean))).sort((a, b) => a.localeCompare(b));
        colourSelect.innerHTML = `<option value="ALL">Colour: ALL</option>` +
            colours.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
        colourSelect.value = (prev !== 'ALL' && colours.includes(prev)) ? prev : 'ALL';
    }
}

function renderCatalogTable() {
    updateCatalogTabBadges();
    populateCatalogFilterOptions();
    updateCatalogSortIndicators();
    syncCatalogTableHeaderVisibility();
    const tbody = document.getElementById('cat-table-body');
    if (!tbody) return;
    const isPartTab = currentCatalogTab === 'PART';

    const query = (document.getElementById('cat-search-input')?.value || '').trim().toUpperCase();
    const activeFilter = document.getElementById('cat-filter-active')?.value || 'ALL';
    const prodFilter = document.getElementById('cat-filter-product')?.value || 'ALL';
    const madeInFilter = document.getElementById('cat-filter-madein')?.value || 'ALL';
    const colourFilter = document.getElementById('cat-filter-colour')?.value || 'ALL';

    const rows = masterCatalogData.filter(it => {
        if (it.type !== currentCatalogTab) return false;
        if (activeFilter !== 'ALL' && it.active !== activeFilter) return false;
        if (prodFilter !== 'ALL' && it.product !== prodFilter) return false;
        if (madeInFilter !== 'ALL' && it.madeIn !== madeInFilter) return false;
        if (colourFilter !== 'ALL' && it.colour !== colourFilter) return false;
        if (query) {
            return (
                it.code.toUpperCase().includes(query) ||
                it.product.toUpperCase().includes(query) ||
                String(it.partType || it.type || '').toUpperCase().includes(query) ||
                it.madeIn.toUpperCase().includes(query) ||
                it.manufacture.toUpperCase().includes(query) ||
                it.partNameEng.toUpperCase().includes(query) ||
                it.oztechName.toUpperCase().includes(query) ||
                it.colour.toUpperCase().includes(query) ||
                String(it.size || '').toUpperCase().includes(query) ||
                it.length.toUpperCase().includes(query) ||
                it.moldNo.toUpperCase().includes(query)
            );
        }
        return true;
    });

    const dir = catalogSortDir === 'asc' ? 1 : -1;
    rows.sort((a, b) => {
        if (catalogSortKey === 'no') {
            return ((Number(a.no) || 0) - (Number(b.no) || 0)) * dir;
        }
        if (catalogSortKey === 'weight') {
            return ((parseFloat(a.weight) || 0) - (parseFloat(b.weight) || 0)) * dir;
        }
        if (catalogSortKey === 'length') {
            return ((parseFloat(a.length) || 0) - (parseFloat(b.length) || 0)) * dir;
        }
        const cmp = String(a[catalogSortKey] || '').localeCompare(String(b[catalogSortKey] || ''), 'ko', { numeric: true, sensitivity: 'base' });
        if (cmp !== 0) return cmp * dir;
        return (Number(a.no) || 0) - (Number(b.no) || 0);
    });

    tbody.innerHTML = '';
    if (rows.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="${isPartTab ? 12 : 14}" class="py-12 text-center text-slate-400">
                    ${currentLang === 'en' ? `No items in ${currentCatalogTab} List matching your filter.` : `${currentCatalogTab} 리스트에 해당하는 항목이 없습니다.`}
                </td>
            </tr>
        `;
        return;
    }

    rows.forEach(it => {
        const jsCode = escapeJsAttr(it.code);
        const tr = document.createElement('tr');
        tr.className = `hover:bg-slate-800/70 transition ${it.active === 'NO' ? 'opacity-55' : ''}`;
        const activeCls = it.active === 'YES'
            ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
            : 'bg-slate-800 text-slate-400 border-slate-700';
        const dispType = isPartTab ? (it.partType || inferCatalogPartSubtype(it, it.code)) : 'PROFILE';
        const typeCls = isPartTab
            ? (dispType === 'BRACKET'
                ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                : (dispType === 'IDLER' ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' : 'bg-violet-500/20 text-violet-300 border-violet-500/30'))
            : 'bg-sky-500/15 text-sky-300 border-sky-500/30';

        tr.innerHTML = `
            <td class="py-2 pl-4 pr-2 font-mono text-slate-400 whitespace-nowrap">${it.no}</td>
            <td class="py-2 px-2 font-mono font-bold text-sky-300 whitespace-nowrap">${escapeHtml(it.code)}</td>
            <td class="py-2 px-2 text-slate-200 whitespace-nowrap">${escapeHtml(it.product || '-')}</td>
            <td class="py-2 px-2 whitespace-nowrap"><span class="px-1.5 py-0.5 rounded border text-[10px] font-bold ${typeCls}">${escapeHtml(dispType)}</span></td>
            <td class="py-2 px-2 text-slate-300 whitespace-nowrap">${escapeHtml(it.madeIn || '-')}</td>
            <td class="py-2 px-2 text-center whitespace-nowrap">
                <button onclick="toggleCatalogActive('${jsCode}')" class="px-2 py-0.5 rounded border text-[10px] font-bold transition ${activeCls}" title="Click to toggle YES/NO">${it.active}</button>
            </td>
            <td class="py-2 px-2 text-slate-200 whitespace-nowrap">${escapeHtml(it.manufacture || '-')}</td>
            <td class="py-2 px-2 text-slate-100 font-semibold">${escapeHtml(it.partNameEng)}</td>
            <td class="py-2 px-2 text-amber-200 whitespace-nowrap">${escapeHtml(it.colour || '-')}</td>
            ${isPartTab ? `
                <td class="py-2 px-2 font-mono font-bold text-emerald-300 whitespace-nowrap">${escapeHtml(it.size || it.length || '-')}</td>
            ` : `
                <td class="py-2 px-2 font-mono text-emerald-300 text-right whitespace-nowrap">${escapeHtml(it.length || '-')}</td>
                <td class="py-2 px-2 font-mono text-slate-300 whitespace-nowrap">${escapeHtml(it.moldNo || '-')}</td>
                <td class="py-2 px-2 font-mono text-amber-200 text-right whitespace-nowrap">${escapeHtml(it.weight || '-')}</td>
            `}
            <td class="py-2 px-2 text-center whitespace-nowrap">
                <button onclick="triggerCatalogImageUpload('${jsCode}')" class="inline-flex items-center justify-center w-9 h-7 rounded border border-slate-700 bg-slate-800 hover:border-sky-400 overflow-hidden transition" title="Upload / Change Image">
                    ${it.img ? `<img src="${escapeHtml(it.img)}" alt="" class="w-full h-full object-cover bg-white">` : `<i class="fa-solid fa-camera text-[10px] text-slate-400"></i>`}
                </button>
            </td>
            <td class="py-2 pl-2 pr-4 text-right whitespace-nowrap">
                <div class="inline-flex items-center gap-1">
                    <button onclick="editCatalogItem('${jsCode}')" class="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-[11px] transition"><i class="fa-solid fa-pen text-sky-400"></i></button>
                    <button onclick="deleteCatalogItem('${jsCode}')" class="px-2 py-1 rounded bg-rose-500/15 hover:bg-rose-500/30 border border-rose-500/30 text-rose-300 text-[11px] transition"><i class="fa-solid fa-trash-can"></i></button>
                </div>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

function exportCatalogToExcel() {
    if (typeof XLSX === 'undefined') {
        showToast(currentLang === 'en' ? 'Excel library failed to load.' : '엑셀 라이브러리를 불러오지 못했습니다.');
        return;
    }
    const isPartTab = currentCatalogTab === 'PART';
    const items = masterCatalogData.filter(it => it.type === currentCatalogTab);
    const rows = isPartTab
        ? (items.length > 0 ? items : [normalizeCatalogItem({ no: 1, code: 'FA-PCH-A1-15WH', product: 'FAA', madeIn: 'CHINA', type: 'PART', partType: 'PART', active: 'YES', manufacture: 'DUOCAI', partNameEng: 'TITAN ARM', oztechName: '타이탄용 암', colour: 'WHITE', size: '1500' })]).map(it => ({
            'No.': it.no,
            'Code': it.code,
            'Product': it.product,
            'Type': it.partType || inferCatalogPartSubtype(it, it.code),
            'MADE IN': it.madeIn,
            'ACTIVE': it.active,
            'Manufacture': it.manufacture,
            'PART NAME(Eng)': it.partNameEng,
            'OZTECH NAME': it.oztechName,
            'Colour': it.colour,
            'SIZE': it.size || it.length || ''
        }))
        : (items.length > 0 ? items : [normalizeCatalogItem({ no: 1, code: 'FA-PMA-A1-11MF', product: 'FAA', madeIn: 'MALAYSIA', type: 'PROFILE', active: 'YES', partNameEng: 'Sample Item', colour: 'MF', length: '11000' })]).map(it => ({
            'No.': it.no,
            'Code': it.code,
            'Product': it.product,
            'Type': it.type,
            'MADE IN': it.madeIn,
            'ACTIVE': it.active,
            'Manufacture': it.manufacture,
            'PART NAME(Eng)': it.partNameEng,
            'OZTECH NAME': it.oztechName,
            'Colour': it.colour,
            'length(M)': it.length,
            'MOLD NO.': it.moldNo,
            'WEIGHT (KG/M2)': it.weight,
            'Img': it.img && !it.img.startsWith('data:') ? it.img : ''
        }));
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows);
    ws['!cols'] = isPartTab
        ? [{ wch: 6 }, { wch: 18 }, { wch: 10 }, { wch: 10 }, { wch: 12 }, { wch: 8 }, { wch: 14 }, { wch: 34 }, { wch: 22 }, { wch: 16 }, { wch: 12 }]
        : [{ wch: 6 }, { wch: 18 }, { wch: 10 }, { wch: 10 }, { wch: 12 }, { wch: 8 }, { wch: 14 }, { wch: 34 }, { wch: 22 }, { wch: 16 }, { wch: 11 }, { wch: 12 }, { wch: 15 }, { wch: 20 }];
    XLSX.utils.book_append_sheet(wb, ws, isPartTab ? 'PartList' : 'ProfileList');
    const today = new Date().toISOString().slice(0, 10);
    XLSX.writeFile(wb, `master_${currentCatalogTab.toLowerCase()}_list_${today}.xlsx`);
    showToast(currentLang === 'en' ? `Exported ${items.length} ${currentCatalogTab} rows.` : `${currentCatalogTab} 리스트 ${items.length}건을 내보냈습니다.`);
}

function triggerCatalogExcelImport() {
    if (typeof XLSX === 'undefined') {
        showToast(currentLang === 'en' ? 'Excel library failed to load.' : '엑셀 라이브러리를 불러오지 못했습니다.');
        return;
    }
    const input = document.getElementById('cat-excel-file-input');
    if (input) {
        input.value = '';
        input.click();
    }
}

function pickCatalogSheetFromWorkbook(wb, targetType) {
    const names = wb.SheetNames || [];
    if (names.length === 0) return null;
    const preferred = targetType === 'PART'
        ? names.find(n => /part/i.test(n))
        : names.find(n => /profile/i.test(n));
    const sheetName = preferred || names[0];
    return wb.Sheets[sheetName];
}

function findMatchingCatalogIndexForImport(itemObj, hasExplicitCode = true) {
    const upperCode = itemObj.code.toUpperCase();
    const byCode = masterCatalogData.findIndex(it => it.code.toUpperCase() === upperCode);
    if (byCode !== -1) return byCode;

    // 엑셀에 Code가 명시되어 있는데 기존 DB에 해당 Code가 없다면,
    // 같은 No.의 다른 길이/색상 품목(예: 61번 -11MF, -7WH, -7BL)을 덮어쓰지 않고 신규 행으로 추가한다.
    if (hasExplicitCode) {
        return -1;
    }

    if (itemObj.product && itemObj.madeIn && itemObj.no) {
        const byIdentity = masterCatalogData.findIndex(it =>
            it.type === itemObj.type &&
            it.product.toUpperCase() === itemObj.product.toUpperCase() &&
            it.madeIn.toUpperCase() === itemObj.madeIn.toUpperCase() &&
            Number(it.no) === Number(itemObj.no) &&
            it.colour.toUpperCase() === itemObj.colour.toUpperCase() &&
            it.length.toUpperCase() === itemObj.length.toUpperCase()
        );
        if (byIdentity !== -1) return byIdentity;
    }

    if (itemObj.partNameEng && itemObj.madeIn) {
        const bySpec = masterCatalogData.findIndex(it =>
            it.type === itemObj.type &&
            it.partNameEng.toUpperCase() === itemObj.partNameEng.toUpperCase() &&
            it.madeIn.toUpperCase() === itemObj.madeIn.toUpperCase() &&
            it.manufacture.toUpperCase() === itemObj.manufacture.toUpperCase() &&
            it.colour.toUpperCase() === itemObj.colour.toUpperCase() &&
            it.length.toUpperCase() === itemObj.length.toUpperCase() &&
            it.moldNo.toUpperCase() === itemObj.moldNo.toUpperCase()
        );
        if (bySpec !== -1) return bySpec;
    }
    return -1;
}

function handleCatalogExcelImport(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function(e) {
        try {
            const data = new Uint8Array(e.target.result);
            const wb = XLSX.read(data, { type: 'array' });
            const sheet = pickCatalogSheetFromWorkbook(wb, currentCatalogTab);
            if (!sheet) return;
            const rawRows = XLSX.utils.sheet_to_json(sheet, { defval: '' });
            let updatedCount = 0;
            let addedCount = 0;

            rawRows.forEach((row, idx) => {
                const no = Math.max(1, parseInt(pickExcelCol(row, ['No.', 'No', 'ItemNo', '번호', '순번'], idx + 1)) || (idx + 1));
                const product = String(pickExcelCol(row, ['Product', 'Prod', '제품', '제품군'], '')).trim().toUpperCase();
                const typeRaw = String(pickExcelCol(row, ['Type', 'ItemType', '구분', '타입'], currentCatalogTab)).trim().toUpperCase();
                const isPartRow = currentCatalogTab === 'PART' || typeRaw === 'PART' || typeRaw === 'BRACKET' || typeRaw === 'IDLER';
                const type = isPartRow ? 'PART' : 'PROFILE';
                const partType = isPartRow ? (['PART', 'BRACKET', 'IDLER'].includes(typeRaw) ? typeRaw : 'PART') : 'PROFILE';
                const madeIn = String(pickExcelCol(row, ['MADE IN', 'MadeIn', 'Country', 'Origin', '생산국', '원산지'], '')).trim().toUpperCase();
                const activeRaw = String(pickExcelCol(row, ['ACTIVE', 'Active', 'Status', '사용여부', '활성'], 'YES')).trim().toUpperCase();
                const active = activeRaw === 'NO' || activeRaw === 'N' || activeRaw === 'FALSE' ? 'NO' : 'YES';
                const colour = String(pickExcelCol(row, ['Colour', 'Color', '색상', '컬러'], '')).trim().toUpperCase();
                const size = isPartRow ? String(pickExcelCol(row, ['SIZE', 'Size', '사이즈', 'Length', 'length(M)'], '')).trim().toUpperCase() : '';
                const length = isPartRow ? size : extractCatalogLengthNumber(pickExcelCol(row, ['length(M)', 'Length(M)', 'Length(mm)', 'Length', '길이'], ''));
                const rawCode = String(pickExcelCol(row, ['Code', 'ItemCode', 'ProfileCode', 'PartCode', '코드', '품목코드'], '')).trim();
                const code = rawCode || generateCatalogCode({ product, type: partType, madeIn, active, no, length, size, colour });
                if (!code) return;

                const manufacture = String(pickExcelCol(row, ['Manufacture', 'Manufacturer', 'Maker', 'Vendor', '제조사', '생산업체'], '')).trim();
                const partNameEng = String(pickExcelCol(row, ['PART NAME(Eng)', 'PartNameEng', 'PartName', 'ProfileName', 'Name', '영문명', '품목명'], '')).trim();
                const oztechName = String(pickExcelCol(row, ['OZTECH NAME', 'OztechName', 'KoreanName', '한글명', '오즈텍명'], '')).trim();
                const moldNo = isPartRow ? '' : String(pickExcelCol(row, ['MOLD NO.', 'MoldNo', 'Mold', '금형번호', '몰드번호'], '')).trim();
                const weight = isPartRow ? '' : String(pickExcelCol(row, ['WEIGHT (KG/M2)', 'WEIGHT(KG/M2)', 'WEIGHT', 'Weight', '무게', '중량'], '')).trim();
                const img = String(pickExcelCol(row, ['Img', 'Image', 'Photo', '사진', '이미지'], '')).trim();

                const itemObj = normalizeCatalogItem({
                    no, code, product, type, partType, madeIn, active, manufacture, partNameEng, oztechName, colour, size, length, moldNo, weight, img
                });

                const existingIdx = findMatchingCatalogIndexForImport(itemObj, Boolean(rawCode));
                if (existingIdx !== -1) {
                    const prevCode = masterCatalogData[existingIdx].code;
                    if (!itemObj.img && masterCatalogData[existingIdx].img) {
                        itemObj.img = masterCatalogData[existingIdx].img;
                    }
                    masterCatalogData[existingIdx] = itemObj;
                    syncCatalogChangesToRacks(prevCode, itemObj);
                    updatedCount++;
                } else {
                    masterCatalogData.push(itemObj);
                    addedCount++;
                }
            });

            if (updatedCount + addedCount === 0) {
                showToast(currentLang === 'en' ? 'No valid rows with Code found in Excel.' : '엑셀에서 유효한 Code 행을 찾지 못했습니다.');
                return;
            }

            saveMasterCatalog(true);
            if (isSupabaseConfigured() && getSupabaseConfig().autoSync) {
                if (cloudPushTimer) {
                    clearTimeout(cloudPushTimer);
                    cloudPushTimer = null;
                }
                pushDataToSupabase({ silent: true, reportErrors: true });
            }
            resetCatalogForm();
            renderCatalogTable();
            showToast(currentLang === 'en'
                ? `Excel import complete: ${updatedCount} overwritten, ${addedCount} added.`
                : `엑셀 반영 완료: 기존 ${updatedCount}건 덮어쓰기, 신규 ${addedCount}건 추가`);
        } catch (err) {
            console.error('Catalog Excel import error:', err);
            showToast(currentLang === 'en' ? 'Failed to import Excel file.' : '엑셀 파일을 읽는 중 오류가 발생했습니다.');
        }
    };
    reader.readAsArrayBuffer(file);
}

function openInventoryImagePreview(imgUrl, code = '', name = '', metaText = '') {
    if (!imgUrl) return;
    let modal = document.getElementById('inv-img-lightbox');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'inv-img-lightbox';
        modal.className = 'fixed inset-0 z-[80] hidden items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm';
        modal.innerHTML = `
            <div class="w-full max-w-lg rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl overflow-hidden flex flex-col" onclick="event.stopPropagation()">
                <div class="px-4 py-3 border-b border-slate-800 flex items-center justify-between gap-3">
                    <div class="min-w-0 flex items-center gap-2">
                        <span id="inv-img-lightbox-code" class="font-mono font-bold text-sky-400 bg-slate-950 border border-slate-700 px-2 py-0.5 rounded-md text-xs shrink-0"></span>
                        <h3 id="inv-img-lightbox-name" class="font-bold text-sm text-slate-100 truncate"></h3>
                    </div>
                    <button type="button" onclick="closeInventoryImagePreview()" class="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white flex items-center justify-center transition shrink-0" title="Close (ESC)">
                        <i class="fa-solid fa-xmark text-sm"></i>
                    </button>
                </div>
                <div class="p-5 flex items-center justify-center bg-slate-950/60">
                    <div class="w-full rounded-xl bg-white border border-slate-700/40 p-4 flex items-center justify-center min-h-[260px] max-h-[62vh] shadow-inner">
                        <img id="inv-img-lightbox-img" src="" alt="" class="max-w-full max-h-[56vh] min-w-[220px] min-h-[220px] object-contain select-none">
                    </div>
                </div>
                <div class="px-4 py-2.5 border-t border-slate-800 flex items-center justify-between gap-2 text-xs text-slate-400">
                    <span id="inv-img-lightbox-meta" class="truncate font-medium text-slate-300"></span>
                    <span class="text-[11px] text-slate-500 shrink-0">ESC</span>
                </div>
            </div>
        `;
        modal.addEventListener('click', () => closeInventoryImagePreview());
        document.body.appendChild(modal);
    }

    const imgEl = document.getElementById('inv-img-lightbox-img');
    const codeEl = document.getElementById('inv-img-lightbox-code');
    const nameEl = document.getElementById('inv-img-lightbox-name');
    const metaEl = document.getElementById('inv-img-lightbox-meta');
    if (imgEl) {
        imgEl.src = imgUrl;
        imgEl.alt = name || code || 'Image Preview';
    }
    if (codeEl) {
        codeEl.textContent = code || '-';
        codeEl.classList.toggle('hidden', !code);
    }
    if (nameEl) {
        nameEl.textContent = name || '';
        nameEl.title = name || '';
    }
    if (metaEl) {
        metaEl.textContent = metaText || '';
    }

    modal.classList.remove('hidden');
    modal.classList.add('flex');
}

function closeInventoryImagePreview() {
    const modal = document.getElementById('inv-img-lightbox');
    if (!modal) return;
    modal.classList.add('hidden');
    modal.classList.remove('flex');
}

// 모달 입력창에서 Enter 키로 Save/확인 실행 (한글 IME 조합 중 및 버튼/텍스트영역 포커스 제외)
const MODAL_ENTER_SUBMIT_HANDLERS = [
    ['rack-modal', () => saveRackModal()],
    ['profile-modal', () => saveProfileModal()],
    ['move-profile-modal', () => confirmMoveProfile()],
    ['supabase-modal', () => saveSupabaseConfigAndConnect()],
    ['confirm-modal', () => document.getElementById('confirm-modal-ok-btn')?.click()]
];

document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        const imgLightbox = document.getElementById('inv-img-lightbox');
        if (imgLightbox && !imgLightbox.classList.contains('hidden')) {
            e.preventDefault();
            closeInventoryImagePreview();
            return;
        }
    }
    if (e.key !== 'Enter' || e.isComposing || e.keyCode === 229) return;
    const tag = e.target?.tagName;
    if (tag === 'BUTTON' || tag === 'A' || tag === 'TEXTAREA') return;

    const active = MODAL_ENTER_SUBMIT_HANDLERS.find(([id]) => {
        const modal = document.getElementById(id);
        return modal && !modal.classList.contains('hidden');
    });
    if (!active) return;

    e.preventDefault();
    active[1]();
});

function handleErp3dFocusOrCatalogCommand(queryOrCmd) {
    if (!queryOrCmd) return;
    const q = String(queryOrCmd).trim();
    if (!q) return;

    if (q.startsWith('__CATALOG__:')) {
        const tab = q.split(':')[1] === 'PART' ? 'PART' : 'PROFILE';
        isAdminMode = true;
        applyAdminVisibility();
        openCatalogModal(tab);
        return;
    }

    const upper = q.toUpperCase();
    const matchingBlocks = (factoryBlocksData || []).filter(block =>
        block.codeLabel.toUpperCase() === upper ||
        block.codeLabel.toUpperCase().includes(upper) ||
        (block.profiles || []).some(p => (p.code || '').toUpperCase() === upper || (p.code || '').toUpperCase().includes(upper) || (p.name || '').toUpperCase().includes(upper))
    );

    if (matchingBlocks.length > 0) {
        if (currentPage !== 'map') switchPage('map');
        const foundBlock = matchingBlocks[0];
        const matchedProfile = (foundBlock.profiles || []).find(p => (p.code || '').toUpperCase() === upper || (p.code || '').toUpperCase().includes(upper));
        const targetTier = (matchedProfile && matchedProfile.tier && (foundBlock.tiers || 1) > 1) ? matchedProfile.tier : null;
        selectBlock(foundBlock.id, true, targetTier);
        const searchInput = document.getElementById('search-input');
        if (searchInput) searchInput.value = q;
        const tierInfo = targetTier ? ` (${formatTier(targetTier)})` : '';
        showToast(currentLang === 'en'
            ? `Located '${q}' at [${foundBlock.codeLabel}${tierInfo}]`
            : `'${q}' 위치 확인: [${foundBlock.codeLabel}${tierInfo}]`);
        return;
    }

    // If item is in Master Catalog (Profile/Part List) but not yet placed on a rack, open Master Catalog filtered to that item
    const catMatch = getCatalogItemByCode(q) || masterCatalogData.find(it => it.code.toUpperCase().includes(upper));
    if (catMatch) {
        isAdminMode = true;
        applyAdminVisibility();
        openCatalogModal(catMatch.type === 'PART' ? 'PART' : 'PROFILE');
        const catSearch = document.getElementById('cat-search-input');
        if (catSearch) {
            catSearch.value = catMatch.code;
            renderCatalogTable();
        }
        showToast(currentLang === 'en'
            ? `[${catMatch.code}] is in ${catMatch.type} List (not yet placed on a 3D rack).`
            : `[${catMatch.code}] 품목은 마스터 ${catMatch.type} 리스트에 등록되어 있습니다 (현재 3D 랙 미배정).`);
    }
}

window.addEventListener('message', (e) => {
    const data = e && e.data;
    if (!data || typeof data !== 'object') return;
    if (data.type === 'ERP_3D_FOCUS' && data.query) {
        handleErp3dFocusOrCatalogCommand(data.query);
    } else if (data.type === 'ERP_OPEN_CATALOG') {
        handleErp3dFocusOrCatalogCommand(`__CATALOG__:${data.tab === 'PART' ? 'PART' : 'PROFILE'}`);
    } else if (data.type === 'ERP_3D_SET_PAGE') {
        const targetPage = data.page === 'inventory' ? 'inventory' : 'map';
        if (currentPage !== targetPage) {
            switchPage(targetPage);
        }
    } else if (data.type === 'ERP_PULL_SUPABASE_NOW') {
        pullDataFromSupabase({ silent: true });
    } else if (data.type === 'ERP_THEME_CHANGE' && data.theme) {
        apply3dTheme(data.theme);
    } else if (data.type === 'ERP_LANG_CHANGE' && data.lang) {
        const nextLang = data.lang === 'ko' ? 'ko' : 'en';
        if (currentLang !== nextLang) {
            currentLang = nextLang;
            try { localStorage.setItem(LANG_STORAGE_KEY, currentLang); } catch (_) {}
            applyLanguage();
        }
    }
});

window.addEventListener('storage', (e) => {
    if (e.key === ERP_THEME_STORAGE_KEY && e.newValue) {
        apply3dTheme(e.newValue);
    } else if (e.key === ERP_LANG_STORAGE_KEY && e.newValue) {
        const nextLang = e.newValue === 'ko' ? 'ko' : 'en';
        if (currentLang !== nextLang) {
            currentLang = nextLang;
            applyLanguage();
        }
    }
});

// 페이지 로드 완료 시 초기화
window.onload = async function() {
    capturePristineHtmlSnapshot();
    await loadInitialDataFromJsonOrStorage();
    migrateCatalogCodesToMeterRule({ persistLocal: true });
    updateCatalogTabBadges();
    await initSupabaseConnection();
    updateCatalogTabBadges();
    init3D();
    applyLanguage();
    applyAdminVisibility();
    updateInventoryNavBadge();
    updateCatalogTabBadges();
    updateCloudStatusBadge();
    if (window.location.hash === '#inventory' || _urlParams3D.get('page') === 'inventory') {
        switchPage('inventory');
    } else {
        const mainTitle = document.getElementById('header-main-title');
        if (mainTitle) mainTitle.innerHTML = '3D <span class="text-sky-400">MAP</span>';
    }
    const initCatalogParam = _urlParams3D.get('catalog');
    const initFocusParam = _urlParams3D.get('focus');
    if (initCatalogParam) {
        setTimeout(() => handleErp3dFocusOrCatalogCommand(`__CATALOG__:${initCatalogParam}`), 350);
    } else if (initFocusParam) {
        setTimeout(() => handleErp3dFocusOrCatalogCommand(initFocusParam), 350);
    }
};
