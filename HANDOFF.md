# GSWORLD TOTAL ERP SYSTEM — 프로젝트 인수인계 문서 (HANDOFF)

> **작성일:** 2026-12-18  
> **용도:** 다른 PC 또는 새로운 Antigravity 대화 세션에서 즉시 기존 맥락을 이어받아 개발/유지보수할 수 있도록 핵심 아키텍처, 구현 완료 기능, 제품별 작업지시서(Work Direction) 공식, DB/스토리지 구조, 캐시 버전 및 작업 규칙을 정리한 문서입니다.  
> **새 PC에서 이어가는 방법:** 새 대화창에 `@HANDOFF.md 읽고 여기서부터 이어서 작업하자` 라고 입력하면 됩니다.

---

## 1. 시스템 개요 및 아키텍처

- **프레임워크:** 순수 HTML / CSS / Vanilla JavaScript (빌드 스텝 없음, 정적 웹 앱)
- **쉘 구조:** `index.html`이 영구 사이드바 쉘(Persistent Shell Host)로 동작하며, 각 모듈 페이지를 `embed=1` iframe으로 로드 (`js/app.js`의 `buildEmbeddedFrameUrl`)
- **테마:** Light Glass / Dark Glass (`css/style.css`, `css/dark-glass-theme.css`, `localStorage['gsworld_erp_theme_v2']`)
- **기본 언어:** 영어 UI 기본(한글 토글 키 제거됨), 사용자와의 대화 응답은 **한국어**
- **클라우드 DB:** Supabase (`https://lrpmdelrvebjzuqaskni.supabase.co`, `js/config.js` 및 `inventory3d/app.js` 기본 연결)
  - 오프라인/로컬 폴백: `localStorage` + `erp_settings` JSON 스냅샷 동기화

### 주요 파일 맵

| 파일 | 역할 |
| :--- | :--- |
| `index.html` / `js/app.js` / `js/dashboard.js` | 메인 쉘, 사이드바 권한 제어, 금주 일정 위젯, 6개 공정 아이콘 대시보드 |
| `contacts.html` / `js/contacts.js` | 거래처(Customer/Supplier/Employee/Others) 카드 관리, Customer 기본 탭, Import/Export |
| `orders.html` / `js/orders.js` | New Order(Awning Full Set / Kit Only / Parts / Others), Sales Register, Portal Orders, 다중 품목(Multi-Item) 오더 |
| `workstatus.html` / `js/workstatus.js` | 작업 현황(6단계 공정: Fabric / Cutting / Coating / Assemble / Packing / Dispatch) |
| `work-direction.html` / `js/work-direction.js` | 전 제품군 공식 작업지시서(Work Direction) 엔진 및 독립 탭 뷰어 + Level A/B 인라인 편집 |
| `schedule.html` / `js/schedule.js` | 공장 일정 캘린더(작업지시서 ETD 드래그 날짜 변경 + 일반 일정 추가) 및 직원 업무 공유 채팅/포스팅 보드 |
| `inventory.html` / `js/inventory.js` | Profile DB / Part DB(상단 고정 레이아웃), Auto-BOM, `inventory3d/index.html` iframe 호스트 |
| `inventory3d/index.html` / `inventory3d/app.js` / `inventory3d/styles.css` | **Inventory Status**(Profile/Part 구분 탭, 사진 확대, Excel Location Import/Export) 및 **3D MAP**(Three.js 창고 랙 맵) |
| `settings.html` / `js/settings.js` | 8개 관리 탭 (Product Lines, Frame/PC Colors, Motors & Controls, Fabrics & Mesh, Upgrade Management, Part Management, BOM Rules, **WD Profile/Part Mapping**) |
| `js/wd-mapping.js` | 작업지시서 프로파일/파트 코드 맵핑 마스터 (`gsworld_erp_wd_mappings_v1` + Supabase `erp_settings.erp_wd_mappings`), 작업지시서 및 Auto-BOM 실시간 연동 |
| `js/price-data.js` | 전 제품 가격표, Powder Coat 옵션, Motor/Sensor, Fabric/Mesh 요율 (Settings 탭과 실시간 양방향 연동) |
| `js/upgrade-data.js` | Others(Upgrade) 품목 마스터 (`UG001~UG133`, `localStorage` + `erp_settings`) |
| `js/part-catalog.js` | New Order → Parts 용 418개 부품 카탈로그 (`Part No. 1~760`, `localStorage` + `erp_settings`) |
| `js/faa-arm-table.js` | Folding Arm 암브라켓 수량/포지션(`C`, `D`, `E`) 마스터 테이블 |
| `js/parts-master-data.js` | Profile / Part 인벤토리 마스터 기본 시드 데이터 |
| `js/state.js` | 전역 ERP 상태, 오더/잡/재고/트랜잭션 로컬 & Supabase 동기화 |

---

## 2. 권한 체계 (Employee Access Control)

- **Level A (Admin/Management):** 전체 모듈 열람·수정, 단가/재고자산(Unit Cost/Valuation) 열람, 작업지시서 편집 가능
- **Level B (Accounting/Manager):** 단가 제외 주요 업무 열람·수정, **작업지시서 인라인 편집 가능**
- **Level C (Factory/Production — 예: `jake`):**
  - **제한(접근 불가):** `Contacts` 탭, `Orders` 탭, `Analysis` 탭, Inventory의 `Profile DB` / `Part DB` 탭
  - **허용:** Dashboard, Job Status(작업지시서 View Only), Schedule & Team, Inventory → `Inventory Status` 및 `3D MAP`
- **Employee vs Customer 로그인 분리 (`contacts.js`):**
  - Employee의 ID/PW → 본 ERP 로그인용, 근무시작일/근무년월 표시
  - Customer의 ID/PW → 차후 온라인 오더 포탈(`portal.html`) 접속용

---

## 3. Orders & Settings 핵심 구현 사항

### 3-1. New Order (`js/orders.js`)
- **4가지 오더 유형:** `Awning Full Set`, `Kit Only`, `Parts` (418개 카탈로그 연동), `Others` (Upgrade `UG001~UG133` 연동)
- **Multi-Item(단일 Sales# 복수 품목):**
  - `+ Add This Product / Part / Item to Current Sales#` 버튼은 하단 `Save Order`와 동일한 파란 pill 버튼 스타일로 통일
  - 품목 리스트에서 `Edit` 클릭 시 Awning / Parts / Others 유형에 맞는 입력 폼으로 정확히 전환 및 복원
- **New Order 네비게이션 보호:**
  - 우측 상단 `+ New Order` 버튼 제거됨
  - 좌측 메인 메뉴에서 `New Order` 클릭 시 작성 중인 데이터가 소실된다는 확인창 후 승인 시 초기화
- **OZTECH 오더 입력:**
  - `Fabric Code`와 `Powder Coat Code`는 **필수 입력 항목**
  - 2모듈/3모듈 선택 시 `MODULE SIZE (EVEN / UNEVEN)` 선택 UI + 구분선 제공. `UNEVEN` 선택 시 각 모듈 폭 합계가 `Rafter System Width (= Total Width - Overhang L - Overhang R)`와 일치해야 저장 가능
- **Family / FAA 오더 입력:**
  - `STEP 5. OPTIONS`: `LED Lighting` 우측에 세로 구분선(`border-left: 1px solid #cbd5e1`) + `Fabric Tray (FAMILY)` 2버튼(`None` / `Fabric Tray`)
  - **FAA Dual LED (`ARM LED` + `MAXI LED` 동시 선택):**
    - `Becker` / `Somfy` 모터: `ARM LED`와 `MAXI LED` 동시 토글 선택 허용 + **`+ Extra Light Box`** 자동 표기 (주문 요약 및 작업지시서 Page 1/Page 4 파트 리스트 반영)
    - `Alpha` 모터: **너비 3,500mm 미만 & 돌출 2,000mm 미만** 조건일 때만 동시 선택 허용 (치수/모터 변경 시 조건 미충족하면 자동 단일 LED로 정리)
    - 가격 계산 시 두 LED 요금을 합산 및 개별 내역 표시, 수정/재조회 시 동시 선택 상태(`arm_maxi_led`) 복원
  - `fabric_tray` (`'yes' | 'no'`)가 오더·다중품목·작업지시서까지 전체 저장/복원됨
- **Additional Brackets & Extras:**
  - 체크박스 선택/해제 및 수량 변경 시 전체 DOM을 다시 그리지 않고 **제자리 부분 업데이트**하여 스크롤 및 포커스가 항상 제자리에 유지됨
  - FAA 추가 Wall Bracket 입력 시 기본 브라켓 수량 + 추가 입력 수량으로 작업지시서 합산 반영
- **Base System Price 임의 수정 (`#ordLivePriceBox` 상단):**
  - New Order 및 Edit Order 우측 금액 요약 카드 상단의 `Base System Price` 행에서 시스템 기본 가격을 직접 입력/수정 가능 (`calcSpecState.manualBasePrice`)
  - 수정 즉시 Base Discount, Duratec `%` 서차지, Unit Price, Net Subtotal, GST(10%), Total Amount가 실시간 재계산되며, 입력 중 포커스가 유지됨
  - 임의 수정 시 `Auto: $...` 원래 테이블 가격 배지와 `↺` 원복 버튼이 표시되며, 저장 및 재편집(`manual_base_price`) 시에도 그대로 유지됨
- **LouvreFlex / Grand Louvre:**
  - `Exclude Posts` 체크 및 수량 입력 시 작업지시서 `Post Qty Reduce`에 반영되고 `Front Post for Louvre` 수량에서 차감
  - Grand Louvre 모터 힘은 항상 `2500N` 고정

### 3-2. Settings (`js/settings.js`)
8개 탭 순서 (System / Data Reset 탭 제거됨):
1. `1. Product Lines & Pricing` — `price-data.js` 실시간 연동
2. `2. Frame / Powder Coat Colors ($)` — `price-data.js` 실시간 연동 (추가/수정/삭제)
3. `3. Motors & Controls ($)` — FAA 표준 모터, 14개 모델별 모터, 센서/리모컨 + LouvreFlex Becker Dimmer 실시간 연동
4. `4. Fabrics & Mesh ($/m²)` — 실제 오더 가격에 연동되는 원단 DB 실시간 연동
5. `5. Upgrade Management` — `js/upgrade-data.js` (`gsworld_erp_upgrades_v1` + Supabase `erp_settings.upgrade_catalog_v1`)
6. `6. Part Management` — `js/part-catalog.js` (`gsworld_erp_part_catalog_v2` + Supabase `erp_settings.part_catalog_v1`)
7. `7. BOM Auto-Deduction Rules`
8. `8. WD Profile/Part Mapping` — `js/wd-mapping.js` (`gsworld_erp_wd_mappings_v1` + Supabase `erp_settings.erp_wd_mappings`). OZTECH / FAA / LOUVRE / TRUSCREEN 작업지시서 프로파일·파트의 표시 명칭, 연결 DB 코드(`EXACT` / `COLOR_LENGTH` / `COLOR_ONLY` / `BASE_CODE`), 동반 차감 세트 코드(`paired_codes`), Auto-BOM 차감 ON/OFF를 UI에서 직접 편집(Profile/Part DB 라이브 코드 피커 + Excel Export/Import 포함).

> **참고:** 5번(Upgrade)과 6번(Part Catalog)은 현재 `localStorage` + Supabase `erp_settings` JSON 키로 이미 클라우드 동기화되고 있으며, 추후 품목이 수천 건 이상 늘어나거나 별도 쿼리가 필요해지면 전용 테이블로 승격 가능.

---

## 4. 작업지시서 (Work Direction — `js/work-direction.js`) 제품별 공식

### 4-1. Folding Arm (FAA) — 5페이지 팩
- **지원 모델:** Kompakt-C, Family Complete, Family Basic, Family Flex, Millennium, Titan Open, Titan Trendy
- **공통 사항:**
  - `BRACKET POSITION`의 `C` 값은 브라켓 중심이 아닌 **브라켓 시작점(외측 모서리)** 기준 (`Page 2` SVG 도면 반영 완료)
  - 암브라켓 수량 및 포지션(`C`, `D`, `E`)은 `js/faa-arm-table.js` 기준 (`FOLDING_ARM_BASIC_arm_bracket_position.xls` 기반)
  - **Kompakt-C 교정 수치:** 튜브 길이 `W - 139`, 원단 너비(Skin Width) `W - 159`, `Fabric Position C = Bracket Pos C + 90` (예: W=5670 → 튜브 5531, 원단 5511, 암브라켓 800, Fabric C 890)
  - **Family Basic 교정 수치:** W=4200 기준 튜브 4067, 원단 4047, 암브라켓 포지션 100
  - **Titan Open / Titan Trendy:** `FOLDING ARM OPEN.xlsm` / `FOLDING ARM TRENDY.xlsm` 공식 적용 (모터 차감: Manual 55 / Somfy 50 / Alpha·Becker 44 등)
  - **Family Complete Fabric Tray 연동:**
    - `None` (`trayOption = 'DEFAULT'`) → Page 3 `2EA / 100MM X 2`, Page 5 `TRAY 100MM / 100MM X 2 / QTY 2`
    - `Fabric Tray` (`trayOption = 'FULL'`) → Family Flex와 동일 공식 `Width - 40mm` (`FA-PMA-A3`), Page 3 `1EA / (W-40)MM`, Page 5 `TRAY PROFILE / (W-40)MM / QTY 1`
    - Page 1에서 `TRAY OPTION` / `HOOD OPTION` 직접 편집 시 Page 3·5 즉시 재계산
  - **Page 4 (PARTS INFO) 파트 이미지:** `68px × 44px` 확대 사이즈(`data-wd-img-size="faa-part"`), `IMAGE` 열 18%, 행 높이 `48px` (A4 가로 1페이지 맞춤)

### 4-2. OZTECH — 4페이지 고가독성 팩
- **지원 모델:** TERA / ARISTO (Standard, Freestanding, Cantilever — 1/2/3 모듈), IZI, MUSE, HARBOUR, HALO
- **레이아웃 및 규칙:**
  - 상단 배너: `DUE DATE = ISSUE DATE + 3 WEEKS` 기본값, `PO REF` 옆 `QTY` 및 `DANNY AREA` 제거
  - 상단 KPI: `FRONT WIDTH`, `PROJECTION`, `FRONT/BACK HEIGHT` 직접 수정 가능 (기존 Rafter/Fabric Cut 박스 위치에 앞/뒤 높이 및 각도 표시)
  - `2. FRAME & HARDWARE`: `POWDER COAT / PC COLOUR / PC LOCATION` 통합, `LED GUTTER` 명칭, `BRACKET` 독립 행, `MID BARS / GAP` 이동
  - `POST BASE`: `CASTING` (앞높이 `-20mm`) / `FLAT` (앞높이 `-18mm`)
  - `OVERHANG`: 전체 폭에서 좌/우 오버행을 뺀 **라프터 기준 폭**으로 모듈 폭(`W1, W2, W3`) 계산
  - `EVEN`: `YES` = 등간격, `NO` = 비등간격 (Single Module일 때는 Module Split 숨김)
  - 하단 옵션 바: Plan View 아래 항상 표시, `Special Stopper` 명칭, `Uni LED` 항목 제거, 좌/우 선택은 우측 상단 배치
  - `ADD MID BAR`: Light Middle Bar 추가 시 `4-1` 파트 `+2`, 일반 Middle Bar 추가 시 `4` 파트 `+2`
  - **프로파일 커팅 / 파트리스트:** `CHK` 및 `KIT` 열 삭제, 이름 앞 이미지 표시. 명칭·코드 매핑:
    - `GUTTER` (`OZ-PMA-A63`), `TERA RAFTER` (`OZ-PMA-A60`), `FRONT POST` (`OZ-PMA-A54`), `TOP HOOD SUPPORT BAR` (`OZ-PKO-A82`)
    - `MIDDLE BAR` (`OZ-PMA-A59`), `LED MIDDLE BAR` (`OZ-PMA-A57`), `LED MIDDLE BAR COVER (END / MID / DISTANCE / -MID JOINT)` (`OZ-PMA-A58`) — Profile DB(`profile_catalog`)의 실제 재고 색상·길이에 맞춰 코드 자동 지정
    - **OZTECH Part 코드 및 Auto-BOM 세트 차감:** `SLIDER SMALL` (`OZ-PCH-H42-EAPA`), `SLIDER BIG` (`OZ-PCH-H43-EAPA`), `SLIDER LOCKING KIT` (`OZ-PCH-H44-EAMF`), `SLIDER FIXING PLATE` (`OZ-PCH-H74-EAPA`), `LED MIDDLE END PLUG` (`OZ-PCH-H45-EAPA` + 세트 차감 `OZ-PCH-H47-EAPA`), `NORMAL MIDDLE END PLUG` (`OZ-PCH-H46-EAPA` + 세트 차감 `OZ-PCH-H47-EAPA`), `PULLER BAR END PLUG` (`OZ-PCH-H48-EAPA` + 세트 차감 `OZ-PCH-H49-EAPA`)
    - `MOTOR BOX SUPPORT BAR` + `TOP HOOD SUPPORT BAR` 분리 (싱글: M1 / 더블: M1+T1 / 트리플: M1+T2, 더블모터 시 T1→M1 전환, 파우더코팅 미적용)

### 4-3. LOUVRE — 4페이지 팩
- **LouvreFlex** (`PRODUCTION_SHEET_SMART_LOUVRE.xls`) 및 **Grand Louvre** (`PRODUCTION_SHEET_GRAND_LOUVRE.xls`) 적용 완료 (Grand Louvre 모터 `2500N` 고정, Exclude Posts 연동)

### 4-4. TRUSCREEN — 2페이지 팩
- `PRODUCTION_SHEET_TruScreen.xls` 기반 `computeTruScreenSpec` (TRUSCREEN / Truscreen Deduction / 8×14 SPRING TABLE) 및 2페이지 출력 완료

---

## 5. Inventory / 3D MAP / Schedule 핵심 구현 사항

### 5-1. Inventory Status & 3D MAP (`inventory3d/app.js`, `inventory3d/index.html`)
- ERP 전체 테마(Light/Dark Glass)와 배경색 통일, 제목 `INVENTORY STATUS` (서브 문구 제거)
- Inventory 메뉴 진입 시 **Inventory Status**가 기본 첫 화면
- 상단 메뉴 정리: `Profile List`, `Part List`, `Live Sync`, `Save Cloud`, `Save data.json`, `Save for Share`, 한글 변환 키 제거, **Admin 기본 OFF** 시작
- **Profile / Part 구분 탭** 제공, **Product 컬럼 표시 및 Product별 정렬** 지원 (Color 정렬 제거)
- 썸네일 클릭 시 **사진 확대 모달** 지원
- Part 행의 `-10 ~ +10` 버튼 대신 Profile과 동일한 **`+ Add Loc`** 위치 입력 버튼 제공 (클릭 시 현재 입력된 수량이 자동 입력됨)
- **Excel Export / Import `Location` 자동 파싱 (최근 완료):**
  - Part Export의 `Location` 열에 `C-1R-A L1`, `C-1R-A · L1`, `C-1R-A-L1`, `C-1R-A / L1`, `C-1R-A 1단`, `C-1R-A`(기본 L1), 또는 복수 위치 `C-1R-A·L1(100), C-1R-B·L2(50)` 입력 후 Import하면 3D 랙 위치로 즉시 배치 + Supabase 동기화
  - `Replace(덮어쓰기)` 시 Part 덮어쓰기는 Profile 랙을 보호하고 기존 Part 사진/제조사/원산지 메타데이터를 보존하며, Profile 덮어쓰기는 Part 랙을 보호함

### 5-2. Profile DB / Part DB (`js/inventory.js`)
- `Stock QTY` / `MIN safety` 열 제거됨 (실재고는 Inventory Status에서 관리)
- `Product`와 `Type` 독립 열 구성 및 정렬 지원
- 이미지 등록/수정 기능 + 모달에서 `MAKER`, `ORIGIN`, `NO.` 편집 가능
- **상단 영역 고정 레이아웃 (최근 완료):** 헤더·KPI·서브탭·검색/필터 바 + 테이블 `thead` 고정, 테이블 본문만 독립 스크롤 + 재렌더링 시 스크롤 위치 보존

### 5-3. Schedule & Chat board & HR (`schedule.html`, `js/schedule.js`, `js/hr.js`)
- `Settings` 아래 `SCHEDULE & HR` 섹션으로 독립 배치 (`Schedule & Chat board` + `HR` 두 독립 메뉴 + 상단 탭 전환, `Dashboard`에는 금주 일정만 표시)
- **Schedule & Chat board**: 작업지시서 ETD 표시(제품군별 색상 레이블, 드래그 앤 드롭 날짜 변경), 일반 업무 일정 추가/수정/삭제, 직원 업무 공유 채팅/포스팅 보드
- **HR** (사이드바 `HR` 하위 메뉴로 **`Timesheet`** · **`Employee Details`** 2개 탭 분리):
  - **Timesheet (`subtab=attendance`)**: 실시간 시계, 본인 `Clock In (출근)` / `Clock Out (퇴근)` 버튼, **공장 중심 반경 1km GPS 위치 제한(`erp_hr_geofence_v1`, `allow="geolocation"`)**, **시간 편집·수동 추가는 Level C 이상 관리자(Level A/B/C) 전용**, 기간별 조회(원클릭 프리셋 + 시작/종료일), 기본 근무 기준 **1일 7.6시간(7시간 36분) · 점심 60분(12:00~13:00, 급여제외) · 휴게 24분** 자동 적용, 7.60h 기준 대비 과부족(`vs 7.6h`) 표시, 관리자 오늘 전 직원 출퇴근 실시간 현황판 및 기간별 직원 급여 근무시간 집계, CSV 내보내기, Supabase `erp_settings` (`erp_hr_attendance_v1`) 클라우드 동기화
  - **Employee Details (`subtab=staff`)**: 기존 `contacts` 테이블(`category === 'Employee'`)과 100% 연동 유지 — 내부 2개 서브탭으로 구성:
    1. **`Employee List`**: Card ID(`EM...`), 부서/직무, 권한등급(`Level A~F`), ERP ID/Password, 근무시작일·근무년월 자동 계산, 비상연락처, 인사 이력 로그 관리 (`Contacts`에서는 `Customer`/`Supplier`/`Others` 3개 카테고리만 표시)
    2. **`Level Settings (Level A–F)`**: 각 권한 레벨(`Level A ~ Level F`)별 메인 메뉴 접근, Inventory 하위 DB(Profile DB / Part DB) 접근, 세부 기능 권한(작업지시서 편집·재고 단가 열람·근태 시간 편집/공장 GPS·HR 관리자), 레벨 표시명·기본 시작 페이지·설명 및 배정 직원 확인을 매트릭스로 직접 설정 (`localStorage` + Supabase `erp_settings.erp_level_permissions_v1` 실시간 동기화, `window.ERPLevelConfig`)

---

## 6. 현재 스크립트 캐시 버전 (Cache Busting)

파일 수정 시 브라우저 캐시 방지를 위해 아래 버전을 항상 `+1` 올려주세요:

| 대상 | 현재 버전 | 참조 파일 |
| :--- | :--- | :--- |
| `js/config.js` | `v=100` | 전 모듈 HTML (`ERPLevelConfig` 포함) |
| `js/app.js` | `v=187` (embed `v=224`) | `index.html`, `orders.html`, `contacts.html`, `schedule.html`, `inventory.html`, `settings.html` 등 + `js/app.js` |
| `js/orders.js` | `v=151` | `orders.html` |
| `js/contacts.js` | `v=119` | `contacts.html`, `orders.html` |
| `js/schedule.js` | `v=122` | `schedule.html`, `index.html` |
| `js/hr.js` | `v=12` | `schedule.html` |
| `js/dashboard.js` | `v=123` | `index.html` |
| `js/state.js` | `v=125` | `index.html`, `orders.html`, `contacts.html`, `schedule.html`, `workstatus.html`, `work-direction.html`, `inventory.html`, `settings.html` |
| `js/work-direction.js` | `v=158` | `orders.html`, `workstatus.html`, `work-direction.html` |
| `js/workstatus.js` | `v=119` | `workstatus.html` |
| `js/wd-mapping.js` | `v=2` | `settings.html`, `orders.html`, `workstatus.html`, `work-direction.html`, `inventory.html`, `index.html` |
| `js/inventory.js` | `v=145` | `inventory.html` |
| `inventory3d/app.js` | `v=55` | `inventory3d/index.html`, `js/inventory.js` (`iframeParams`) |
| `js/settings.js` | `v=97` | `settings.html` |
| `js/part-catalog.js` | `v=2` | `orders.html`, `settings.html` |
| `js/upgrade-data.js` | `v=1` | `orders.html`, `settings.html` |
| `js/price-data.js` | `v=91` | `orders.html`, `settings.html` |

---

## 7. 작업 시 주의사항 및 사용자 선호 규칙

1. **불필요한 터미널 승인 팝업 최소화:** 파일 검색/읽기/수정은 가능한 한 `read_file`, `edit_file`, `write_file` 도구를 직접 사용하고, 인라인 `node -e "..."` 등의 쉘 명령 호출을 남발하지 말 것.
2. **작업지시서 단가 비노출 원칙:** 작업지시서(Work Direction)에는 어떠한 가격/단가/서차지 금액(`$`, `%`)도 노출하지 말 것 (`stripPriceInfo` 유지).
3. **데이터 동기화 안전:** `inventory3d/app.js`와 `js/inventory.js`의 Supabase 동기화 시, Profile 작업이 Part 데이터를 덮어쓰거나 반대로 Part 작업이 Profile 랙을 지우지 않도록 분리 규칙 유지.
4. **응답 스타일:** 간결한 한국어 요약 + 수정된 파일의 클릭 가능한 `file:///` 링크 제공.
