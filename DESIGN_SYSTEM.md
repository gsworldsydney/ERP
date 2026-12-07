# Dark Glass & Sapphire Blue Design System (`DESIGN_SYSTEM.md`)

> 이 문서는 **Dark Glass + Electric Sapphire Blue** 기반 웹 대시보드/관리자 콘솔/포털/사이니지 UI를 다른 웹 프로젝트에서도 그대로 재현할 수 있도록 정리한 디자인 시스템 명세서입니다.  
> 새 프로젝트를 시작할 때 이 파일을 함께 첨부하면 동일한 컬러·유리 질감·컴포넌트·모션 언어를 일관되게 적용할 수 있습니다.

---

## 1. 디자인 콘셉트 & 핵심 원칙

1. **Dark Glass (기본) + Light Glass (전환 지원)**
   - 순수 검정(`#000`) 대신 깊이 있는 쿨 옵시디언 캔버스(`#0E1014`) 위에 은은한 블루 앰비언트 글로우를 깔고, 반투명 프로스트 글래스(`backdrop-filter: blur(18px~24px)`) 카드를 얹어 입체감을 형성합니다.
   - 카드 상단에 `inset 0 1px 0 rgba(255, 255, 255, 0.07)` 미세 유리 테두리(top sheen)를 주어 어두운 화면에서도 경계가 선명하고 고급스럽게 구분됩니다.
2. **Electric Sapphire Blue 포인트 체계**
   - 핵심 인터랙션(활성 사이드바 필, 세그먼트 탭 슬라이더, 기본 CTA 버튼, 브랜드 아이콘, 토글 스위치, 포커스 링)에만 선명한 **사파이어 블루 그라데이션(`#3B82F6` → `#2563EB`)** 을 집중 사용합니다.
   - 상태 전달(정상/온라인=에메랄드, 주의/진행=앰버, 긴급/오류=로즈)은 시맨틱 컬러로 명확히 분리합니다.
3. **유기적인 젤리(Liquid Jelly) & 블러-투-포커스 모션**
   - 모든 전환은 끊김 없는 물리 감각을 지향합니다:
     - **사이드바 활성 필**과 **세그먼트 탭**은 버튼 간 이동 시 Web Animations API 기반 **젤리(Stretch → Squash → Elastic Wobble)** 물리로 늘어나며 이동하고 착지 시 탄성 있게 흔들리며 안착합니다.
     - **액션 버튼 클릭** 시 촉각적인 `.jelly-pop` 미세 바운스를 제공합니다.
     - **페이지/탭 전환**은 부드러운 블러 해제(`blur(9px) → 0`)와 순차 카드 캐스케이드(`--stagger`)로 등장합니다.
     - **핵심 수치(KPI)** 는 진입 시 부드럽게 카운트업되며, 원형 링 게이지와 마이크로 프로그레스 바가 채워집니다.
4. **명확한 타이포그래피 & 수치 가독성**
   - 한글/영문 산세리프(`Pretendard`, `Noto Sans KR`) + 수치·코드·배지 전용 모노스페이스(`JetBrains Mono`)를 조합하고, 모든 숫자에 `font-variant-numeric: tabular-nums`를 적용합니다.

---

## 2. 컬러 팔레트 & CSS 디자인 토큰

### 2-1. 컬러 요약표

| 역할 | 토큰명 | Dark Glass (기본) | Light Glass | 용도 |
|---|---|---|---|---|
| 캔버스 배경 | `--bg` | `#0E1014` | `#EEF2F7` | 페이지 기본 배경 |
| 보조 배경 | `--bg-elevated` | `#151921` | `#E4EAF3` | 드롭다운, 모달, 네이티브 `<option>` |
| 사이드바 유리 | `--sidebar-bg` | `rgba(18, 21, 28, 0.88)` | `rgba(247, 250, 253, 0.88)` | 좌측 네비게이션 |
| 상단바 유리 | `--topbar-bg` | `rgba(16, 19, 25, 0.74)` | `rgba(247, 250, 253, 0.80)` | 스티키 상단 유틸리티 바 |
| 카드 유리 | `--surface` | `rgba(26, 30, 39, 0.74)` | `rgba(255, 255, 255, 0.82)` | KPI/컨텐츠/모니터 카드 |
| 카드 호버 | `--surface-hover` | `rgba(34, 40, 52, 0.86)` | `rgba(255, 255, 255, 0.95)` | 인터랙션 호버 상태 |
| 내부 서브 패널 | `--surface-subtle` | `rgba(255, 255, 255, 0.038)` | `rgba(15, 23, 42, 0.035)` | 카드 안 리스트/요약 박스 |
| 입력창 배경 | `--surface-input` | `rgba(13, 16, 22, 0.76)` | `rgba(255, 255, 255, 0.94)` | Input / Select / Textarea |
| 기본 테두리 | `--border` | `rgba(255, 255, 255, 0.085)` | `rgba(15, 23, 42, 0.09)` | 헤어라인 카드/구분선 |
| 강조 테두리 | `--border-strong` | `rgba(255, 255, 255, 0.155)` | `rgba(15, 23, 42, 0.16)` | 호버/모달/입력창 강조 |
| 상단 유리 하이라이트 | `--border-highlight` | `rgba(255, 255, 255, 0.07)` | `rgba(255, 255, 255, 0.88)` | `inset 0 1px 0` 유리 광택 |
| 기본 텍스트 | `--text` | `#F4F6FA` | `#0F172A` | 제목, 본문 핵심 텍스트 |
| 보조 텍스트 | `--text-secondary` | `#CFD6E4` | `#334155` | 라벨, 배지 텍스트 |
| 흐린 텍스트 | `--text-muted` | `#8B95A9` | `#64748B` | 설명, 부제목, 플레이스홀더 |
| **시그니처 블루 (Base)** | `--primary` | `#2563EB` | `#2563EB` | 그라데이션 하단, 토글 ON |
| **시그니처 블루 (Bright)** | `--primary-bright` | `#3B82F6` | `#3B82F6` | 그라데이션 상단, 포커스 |
| **시그니처 블루 (Light)** | `--primary-light` | `#60A5FA` | `#2563EB` | 다크 배경 위 블루 텍스트 |
| **블루 소프트 배경** | `--primary-soft` | `rgba(59, 130, 246, 0.16)` | `rgba(37, 99, 235, 0.12)` | 배지, 호버, 포커스 링 |
| **블루 글로우** | `--primary-glow` | `rgba(59, 130, 246, 0.38)` | `rgba(37, 99, 235, 0.28)` | 버튼·활성 필 발광 그림자 |
| 온라인/성공 | `--emerald` | `#34D399` | `#059669` | 정상 상태, 완료, 온라인 |
| 주의/진행 | `--amber` | `#F59E0B` | `#D97706` | 경고, 동기화/대기 |
| 긴급/오류 | `--rose` | `#FB7185` / `#E11D48` | `#E11D48` | 긴급 알림, 삭제, 오프라인 |
| 정보/스트림 | `--cyan` | `#38BDF8` | `#0284C7` | 보조 정보, 프로그레스 끝단 |

### 2-2. 복사용 `:root` CSS 토큰

```css
:root,
html[data-theme="dark-glass"] {
  color-scheme: dark;
  --font-sans: "Pretendard", "Noto Sans KR", "Malgun Gothic", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  --font-mono: "JetBrains Mono", "Cascadia Code", "D2Coding", "Consolas", ui-monospace, SFMono-Regular, monospace;

  --bg: #0e1014;
  --bg-elevated: #151921;
  --sidebar-bg: rgba(18, 21, 28, 0.88);
  --topbar-bg: rgba(16, 19, 25, 0.74);
  --surface: rgba(26, 30, 39, 0.74);
  --surface-hover: rgba(34, 40, 52, 0.86);
  --surface-subtle: rgba(255, 255, 255, 0.038);
  --surface-input: rgba(13, 16, 22, 0.76);
  --surface-pill-track: rgba(255, 255, 255, 0.048);

  --border: rgba(255, 255, 255, 0.085);
  --border-strong: rgba(255, 255, 255, 0.155);
  --border-highlight: rgba(255, 255, 255, 0.07);

  --text: #f4f6fa;
  --text-secondary: #cfd6e4;
  --text-muted: #8b95a9;
  --sidebar-text: #9aa4b8;

  --primary: #2563eb;
  --primary-bright: #3b82f6;
  --primary-light: #60a5fa;
  --primary-hover: #1d4ed8;
  --primary-soft: rgba(59, 130, 246, 0.16);
  --primary-glow: rgba(59, 130, 246, 0.38);

  --emerald: #34d399;
  --emerald-soft: rgba(52, 211, 153, 0.14);
  --amber: #f59e0b;
  --amber-soft: rgba(245, 158, 11, 0.16);
  --rose: #fb7185;
  --rose-solid: #e11d48;
  --rose-soft: rgba(244, 63, 94, 0.16);
  --cyan: #38bdf8;
  --cyan-soft: rgba(56, 189, 248, 0.14);

  --shadow-card: inset 0 1px 0 var(--border-highlight), 0 12px 32px rgba(0, 0, 0, 0.3);
  --shadow-md: 0 14px 36px rgba(0, 0, 0, 0.38);

  --spring: cubic-bezier(0.22, 1.15, 0.36, 1);
  --ease-out-expo: cubic-bezier(0.16, 1, 0.3, 1);
}

html[data-theme="light-glass"] {
  color-scheme: light;
  --bg: #eef2f7;
  --bg-elevated: #e4eaf3;
  --sidebar-bg: rgba(247, 250, 253, 0.88);
  --topbar-bg: rgba(247, 250, 253, 0.8);
  --surface: rgba(255, 255, 255, 0.82);
  --surface-hover: rgba(255, 255, 255, 0.95);
  --surface-subtle: rgba(15, 23, 42, 0.035);
  --surface-input: rgba(255, 255, 255, 0.94);
  --surface-pill-track: rgba(15, 23, 42, 0.055);

  --border: rgba(15, 23, 42, 0.09);
  --border-strong: rgba(15, 23, 42, 0.16);
  --border-highlight: rgba(255, 255, 255, 0.88);

  --text: #0f172a;
  --text-secondary: #334155;
  --text-muted: #64748b;
  --sidebar-text: #475569;

  --primary: #2563eb;
  --primary-bright: #3b82f6;
  --primary-light: #2563eb;
  --primary-hover: #1d4ed8;
  --primary-soft: rgba(37, 99, 235, 0.12);
  --primary-glow: rgba(37, 99, 235, 0.28);

  --emerald: #059669;
  --emerald-soft: rgba(5, 150, 105, 0.12);
  --amber: #d97706;
  --amber-soft: rgba(217, 119, 6, 0.14);
  --rose: #e11d48;
  --rose-solid: #e11d48;
  --rose-soft: rgba(225, 29, 72, 0.11);
  --cyan: #0284c7;
  --cyan-soft: rgba(2, 132, 199, 0.12);

  --shadow-card: inset 0 1px 0 var(--border-highlight), 0 8px 26px rgba(15, 23, 42, 0.06);
  --shadow-md: 0 12px 30px rgba(15, 23, 42, 0.1);
}
```

---

## 3. 타이포그래피, 여백 & 라운딩 규칙

| 요소 | 크기 | 굵기 | 자간 / 폰트 |
|---|---|---|---|
| 페이지 히어로 타이틀 (`.page-title`) | `30px` (포털 `clamp(28px, 4vw, 40px)`) | `800` | `-0.03em`, `--font-sans` |
| 카드 섹션 제목 (`.card-title`) | `16.5px` | `800` | `-0.015em` |
| KPI 핵심 수치 (`.kpi-value`) | `30px` | `800` | `-0.03em`, `--font-mono`, `tabular-nums` |
| 본문 / 입력값 | `13.5px` | `500~600` | 기본 |
| 보조 설명 / 라벨 | `12px ~ 13px` | `600~700` | `--text-muted` |
| 사이드바 그룹 헤더 | `10px` | `700` | `0.11em`, 대문자 (`UPPERCASE`) |
| 배지 / 코드 태그 | `11px ~ 11.5px` | `700~800` | `--font-mono`, `border-radius: 999px` |

### Border Radius 스케일
- **모달 카드**: `24px`
- **메인 글래스 카드 / KPI 카드**: `20px`
- **서브 패널 / 드롭존 / 리스트 박스**: `14px ~ 16px`
- **입력창 / 사이드바 활성 필 / 일반 버튼**: `11px ~ 12px`
- **주요 CTA 버튼 / 세그먼트 탭 / 검색창 / 배지 / 토글**: `999px` (Full Pill)

---

## 4. 배경 앰비언트 & 글래스 표면 구현

유리 질감(`backdrop-filter: blur`)이 돋보이려면 배경에 은은한 빛의 레이어가 필요합니다.

```html
<div class="ambient-bg" aria-hidden="true">
  <span class="ambient-orb orb-1"></span>
  <span class="ambient-orb orb-2"></span>
</div>
```

```css
.ambient-bg {
  position: fixed;
  inset: 0;
  pointer-events: none;
  z-index: 0;
  overflow: hidden;
}

.ambient-orb {
  position: absolute;
  border-radius: 50%;
  filter: blur(115px);
  opacity: 0.55;
}

.ambient-orb.orb-1 {
  width: 560px;
  height: 560px;
  top: -190px;
  left: 14%;
  background: radial-gradient(circle, rgba(59, 130, 246, 0.18) 0%, rgba(59, 130, 246, 0) 70%);
}

.ambient-orb.orb-2 {
  width: 620px;
  height: 620px;
  bottom: -220px;
  right: 4%;
  background: radial-gradient(circle, rgba(14, 165, 233, 0.11) 0%, rgba(14, 165, 233, 0) 70%);
}

/* 기본 글래스 카드 */
.glass-card {
  background: var(--surface);
  backdrop-filter: blur(18px) saturate(130%);
  -webkit-backdrop-filter: blur(18px) saturate(130%);
  border: 1px solid var(--border);
  border-radius: 20px;
  padding: 22px 24px;
  box-shadow: var(--shadow-card);
  transition: transform 0.24s var(--spring), border-color 0.22s ease, background-color 0.22s ease;
}

.glass-card:hover {
  transform: translateY(-2px);
  border-color: var(--border-strong);
  background: var(--surface-hover);
}
```

---

## 5. 레이아웃 아키텍처

### 5-1. 대시보드 / 관리자 콘솔 셸 (`248px` 좌측 사이드바 + 우측 워크스페이스)
```text
┌───────────────────┬──────────────────────────────────────────────────────┐
│ [Blue Icon] Brand │ Greeting / Crumb   [ 🔍 Search... ]  [EN/한] [+ CTA] │ ← Sticky Glass Topbar
├───────────────────┼──────────────────────────────────────────────────────┤
│ GROUP LABEL       │ Page Title                                           │
│ ┌───────────────┐ │ Subtitle                           [Secondary] [CTA] │
│ │ ● Active Pill │ │                                                      │
│ └───────────────┘ │ ┌───────┐ ┌───────┐ ┌───────┐ ┌───────┐              │
│   Nav Item        │ │ KPI 1 │ │ KPI 2 │ │ KPI 3 │ │ KPI 4 │              │
│   Nav Item        │ └───────┘ └───────┘ └───────┘ └───────┘              │
│                   │                                                      │
│ ───────────────── │ ┌───────────────────────┐ ┌────────────────────────┐ │
│ Fleet Summary Box │ │     Glass Card A      │ │      Glass Card B      │ │
│ Dark glass  [●━━] │ └───────────────────────┘ └────────────────────────┘ │
│ ● Live Connected  │                                                      │
└───────────────────┴──────────────────────────────────────────────────────┘
```
- **브레이크포인트**:
  - `<= 1080px`: 2단 컬럼(`.two-col`, `.split-col`) → 1단 스택
  - `<= 860px`: 사이드바 상단 고정 해제 → 1단 모바일 레이아웃

### 5-2. 포털 / 랜딩 페이지
- 화면 중앙 정렬(`max-width: 1020px`), 상단에 브랜드 배지 + `Dark glass` 토글 배치.
- 2열 주요 진입 카드(Primary CTA는 블루 그라데이션 필, Secondary는 글래스 필) + 하단 바로가기 그리드.

### 5-3. 16:9 풀스크린 모니터링 / 사이니지 화면
- `100vw × 100vh`, `grid-template-rows: 7.5vh minmax(0, 1fr) 9.5vh` (상단 글래스 바 / 메인 콘텐츠 / 하단 티커 바).
- 좌측 메인 스테이지 + 하단 캡슐형 선택 바(활성 항목 블루 그라데이션 필), 우측 글래스 패널 스택.

---

## 6. 핵심 컴포넌트 스타일 가이드

### 6-1. 버튼 (`.btn`, `.btn-pill`, `.btn-primary`)
```css
.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 9px 15px;
  border-radius: 11px;
  border: 1px solid var(--border);
  background: var(--surface-subtle);
  color: var(--text);
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  transition: background-color 0.18s ease, border-color 0.18s ease, transform 0.16s var(--spring), box-shadow 0.2s ease;
}

.btn-pill {
  border-radius: 999px;
  padding-left: 16px;
  padding-right: 16px;
}

.btn:hover {
  background: var(--surface-hover);
  border-color: var(--border-strong);
  transform: translateY(-1px);
}

.btn:active {
  transform: scale(0.96);
}

.btn-primary {
  background: linear-gradient(135deg, var(--primary-bright) 0%, var(--primary) 100%);
  border-color: transparent;
  color: #ffffff;
  box-shadow: 0 6px 18px var(--primary-glow), inset 0 1px 0 rgba(255, 255, 255, 0.24);
}

.btn-primary:hover {
  background: linear-gradient(135deg, #60a5fa 0%, var(--primary-bright) 100%);
  box-shadow: 0 8px 24px rgba(59, 130, 246, 0.48), inset 0 1px 0 rgba(255, 255, 255, 0.3);
}
```

### 6-2. 리세스드 글래스 입력창 & 포커스 링
```css
.input, .select, .textarea {
  width: 100%;
  padding: 10px 13px;
  border-radius: 12px;
  border: 1px solid var(--border);
  background: var(--surface-input);
  color: var(--text);
  font-size: 13.5px;
  transition: border-color 0.18s ease, box-shadow 0.18s ease;
}

.input:focus, .select:focus, .textarea:focus {
  outline: none;
  border-color: var(--primary-bright);
  box-shadow: 0 0 0 3px var(--primary-soft);
}
```

### 6-3. Dark Glass 토글 스위치
```css
.toggle-switch { position: relative; display: inline-block; width: 38px; height: 22px; }
.toggle-switch input { opacity: 0; width: 0; height: 0; }
.toggle-slider {
  position: absolute; inset: 0; border-radius: 999px;
  background: rgba(148, 163, 184, 0.35);
  transition: background-color 0.25s ease;
}
.toggle-slider::before {
  content: ""; position: absolute; width: 16px; height: 16px; left: 3px; top: 3px;
  border-radius: 50%; background: #fff; box-shadow: 0 2px 6px rgba(0,0,0,0.28);
  transition: transform 0.28s var(--spring);
}
.toggle-switch input:checked + .toggle-slider { background: var(--primary); }
.toggle-switch input:checked + .toggle-slider::before { transform: translateX(16px); }
```

### 6-4. SVG 원형 링 게이지 (KPI 카드 내)
- 크기 `56×56px`, 반지름 `r="22"`, 둘레 `2πr ≈ 138.2`.
- `<svg>`에 `transform: rotate(-90deg)` 적용하여 12시 방향부터 시계 방향으로 채워지게 합니다.
- `stroke-dashoffset`에 `transition: stroke-dashoffset 0.75s var(--ease-out-expo)`를 주어 진입 시 부드럽게 그려집니다.

---

## 7. 시그니처 애니메이션 명세 (복사 사용)

### 7-1. 사이드바 젤리(Liquid Jelly) 활성 필 (세로 Stretch → Squash → Wobble)
메뉴 클릭 시 블루 캡슐 배경(`.nav-active-pill`)이 **이동 방향으로 길게 늘어나며 가로가 살짝 좁아졌다가(`scaleX 0.89`), 목적지 착지 순간 납작하게 눌린 뒤(`scaleX 1.07, scaleY 0.88`) 탄성 있게 흔들리며 안착**합니다. 연속 클릭 시에도 `getBoundingClientRect()`로 현재 시각 좌표를 읽어 끊김 없이 방향을 전환합니다.

```css
.nav-list { position: relative; }

.nav-active-pill {
  position: absolute; left: 0; right: 0; top: 0;
  border-radius: 12px;
  background: linear-gradient(135deg, var(--primary-bright) 0%, var(--primary) 100%);
  box-shadow: 0 8px 22px var(--primary-glow), inset 0 1px 0 rgba(255, 255, 255, 0.28);
  pointer-events: none; z-index: 0;
  transform-origin: center center;
  transition: opacity 0.2s ease, box-shadow 0.28s ease;
  will-change: transform, height;
}

.nav-active-pill.gliding {
  box-shadow: 0 14px 34px rgba(59, 130, 246, 0.58), inset 0 1px 0 rgba(255, 255, 255, 0.4);
}
```

```js
let navPillAnim = null;
let navPillGeom = null;

function positionNavPill(animate = true) {
  const pill = document.getElementById('navActivePill');
  const navEl = document.getElementById('sidebarNav');
  const activeBtn = document.querySelector('#sidebarNav .nav-btn.active');
  if (!pill || !navEl || !activeBtn) return;

  const toTop = activeBtn.offsetTop;
  const toHeight = activeBtn.offsetHeight;
  let fromTop = navPillGeom ? navPillGeom.top : toTop;
  let fromHeight = navPillGeom ? navPillGeom.height : toHeight;

  if (navPillAnim) {
    const navRect = navEl.getBoundingClientRect();
    const pillRect = pill.getBoundingClientRect();
    if (pillRect.height > 0) {
      fromTop = pillRect.top - navRect.top;
      fromHeight = pillRect.height;
    }
    navPillAnim.cancel();
    navPillAnim = null;
  }

  const commitFinal = () => {
    pill.style.height = `${toHeight}px`;
    pill.style.transform = `translate3d(0, ${toTop}px, 0) scale3d(1, 1, 1)`;
    pill.style.borderRadius = '12px';
    pill.classList.add('ready');
    pill.classList.remove('gliding');
    navPillGeom = { top: toTop, height: toHeight };
  };

  const dy = toTop - fromTop;
  const dist = Math.abs(dy);
  if (!animate || !navPillGeom || dist < 1 || typeof pill.animate !== 'function') {
    commitFinal();
    return;
  }

  const movingDown = dy > 0;
  const fullSpan = Math.max(fromTop + fromHeight, toTop + toHeight) - Math.min(fromTop, toTop);
  const stretchHeight = Math.max(toHeight * 1.32, Math.min(fullSpan * 0.84, toHeight * 2.55));
  const stretchTop = movingDown
    ? Math.min(toTop + toHeight - stretchHeight + 5, fromTop + dist * 0.25)
    : Math.max(toTop - 5, fromTop + fromHeight - stretchHeight - dist * 0.25);

  const overshootY = movingDown ? 4 : -4;
  const reboundY = movingDown ? -1.8 : 1.8;
  const duration = Math.min(640, Math.max(480, Math.round(430 + dist * 0.72)));

  pill.classList.add('ready', 'gliding');
  navPillGeom = { top: toTop, height: toHeight };

  navPillAnim = pill.animate(
    [
      { height: `${fromHeight}px`, transform: `translate3d(0, ${fromTop}px, 0) scale3d(1, 1, 1)`, borderRadius: '12px', easing: 'cubic-bezier(0.32, 0, 0.67, 0)' },
      { height: `${stretchHeight}px`, transform: `translate3d(0, ${stretchTop}px, 0) scale3d(0.89, 1.04, 1)`, borderRadius: '18px', offset: 0.36, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
      { height: `${toHeight}px`, transform: `translate3d(0, ${toTop + overshootY}px, 0) scale3d(1.07, 0.88, 1)`, borderRadius: '11px', offset: 0.64, easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)' },
      { height: `${toHeight}px`, transform: `translate3d(0, ${toTop + reboundY}px, 0) scale3d(0.965, 1.055, 1)`, borderRadius: '13px', offset: 0.8, easing: 'ease-in-out' },
      { height: `${toHeight}px`, transform: `translate3d(0, ${toTop}px, 0) scale3d(1.02, 0.985, 1)`, borderRadius: '12px', offset: 0.91, easing: 'ease-out' },
      { height: `${toHeight}px`, transform: `translate3d(0, ${toTop}px, 0) scale3d(1, 1, 1)`, borderRadius: '12px' }
    ],
    { duration }
  );
  navPillAnim.onfinish = () => { navPillAnim = null; commitFinal(); };
}
```

### 7-2. 세그먼트 탭 가로 젤리(Jelly) 슬라이더
가로 탭 전환 시에도 동일한 부피 보존 젤리 물리(이동 중 가로 `stretchWidth` 확장 + 세로 `scaleY(0.82)` 수축 → 착지 시 `scaleX(0.91) scaleY(1.13)` 압축 → 탄성 바운스)를 적용합니다.

```css
.segmented-tabs {
  position: relative; display: inline-flex; gap: 4px; padding: 5px;
  border-radius: 999px; background: var(--surface-pill-track); border: 1px solid var(--border);
}

.segmented-slider {
  position: absolute; top: 5px; bottom: 5px; left: 0; border-radius: 999px;
  background: linear-gradient(135deg, var(--primary-bright) 0%, var(--primary) 100%);
  box-shadow: 0 4px 14px var(--primary-glow), inset 0 1px 0 rgba(255, 255, 255, 0.25);
  transform-origin: center center;
  transition: opacity 0.2s ease, box-shadow 0.25s ease;
  will-change: transform, width;
  pointer-events: none; z-index: 0;
}

.segmented-slider.gliding {
  box-shadow: 0 8px 24px rgba(59, 130, 246, 0.56), inset 0 1px 0 rgba(255, 255, 255, 0.38);
}
```
> **핵심 팁**: 탭 클릭 시 DOM 전체를 매번 `innerHTML`로 덮어쓰면 슬라이더가 순간이동합니다. 탭 목록이 변하지 않았을 때는 `.active` 클래스만 토글하고 `slider.animate(...)`로 이전 `left/width`에서 새 `activeBtn.offsetLeft / offsetWidth`로 젤리 전환을 실행하세요.

### 7-3. 일반 클릭 버튼 젤리 바운스 (`.jelly-pop`)
```css
.jelly-pop {
  animation: jellyPop 0.48s cubic-bezier(0.22, 1, 0.36, 1) both;
}

@keyframes jellyPop {
  0% { transform: scale3d(1, 1, 1); }
  22% { transform: scale3d(1.07, 0.91, 1); }
  46% { transform: scale3d(0.95, 1.06, 1); }
  68% { transform: scale3d(1.025, 0.98, 1); }
  85% { transform: scale3d(0.992, 1.01, 1); }
  100% { transform: scale3d(1, 1, 1); }
}
```
```js
document.addEventListener('click', (e) => {
  const btn = e.target.closest('.btn, .admin-lang-btn');
  if (!btn || btn.disabled) return;
  btn.classList.remove('jelly-pop');
  void btn.offsetWidth;
  btn.classList.add('jelly-pop');
  clearTimeout(btn._jellyTimer);
  btn._jellyTimer = setTimeout(() => btn.classList.remove('jelly-pop'), 500);
});
```

### 7-4. 블러-투-포커스 페이지 전환 & 순차 카드 캐스케이드
```css
.tab-section.tab-entering {
  animation: pageReveal 0.48s var(--ease-out-expo) both;
}

.tab-section.tab-entering .glass-card {
  animation: cardCascade 0.52s var(--ease-out-expo) both;
  animation-delay: calc(var(--stagger, 0) * 52ms);
}

@keyframes pageReveal {
  0% { opacity: 0; filter: blur(9px); transform: translate3d(0, 14px, 0) scale(0.988); }
  100% { opacity: 1; filter: blur(0); transform: translate3d(0, 0, 0) scale(1); }
}

@keyframes cardCascade {
  0% { opacity: 0; filter: blur(6px); transform: translate3d(0, 18px, 0) scale(0.985); }
  100% { opacity: 1; filter: blur(0); transform: translate3d(0, 0, 0) scale(1); }
}
```
> **주의**: 실시간 SSE/폴링 데이터 갱신 때마다 `tab-entering`을 재실행하면 화면이 깜빡입니다. **사용자가 탭이나 페이지를 전환할 때만** 트리거하세요.

### 7-5. KPI 롤링 카운트업
```js
function animateCountEl(el, target, suffix = '', duration = 560) {
  const end = Number(target) || 0;
  const startTime = performance.now();
  function step(now) {
    const p = Math.min(1, (now - startTime) / duration);
    const eased = 1 - Math.pow(1 - p, 3); // easeOutCubic
    el.textContent = `${Math.round(end * eased)}${suffix}`;
    if (p < 1) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}
```

### 7-6. 접근성 (모션 축소 환경 대응)
```css
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
  }
}
```

---

## 8. 새 프로젝트 적용용 프롬프트 템플릿

다른 웹페이지를 새로 만들 때 이 `DESIGN_SYSTEM.md` 파일과 함께 아래처럼 요청하면 동일한 스타일을 바로 적용할 수 있습니다:

```text
첨부한 DESIGN_SYSTEM.md의 Dark Glass & Sapphire Blue 디자인 시스템을 그대로 적용해서 웹페이지를 만들어줘.
- 기본 테마는 Dark Glass(data-theme="dark-glass")로 하고, 사이드바 하단에 Light Glass 전환 토글을 넣어줘.
- 모든 주요 포인트 컬러는 Sapphire Blue(#2563EB -> #3B82F6 / #60A5FA)로 통일해줘.
- 사이드바 활성 필 및 세그먼트 탭의 젤리(Liquid Jelly: Stretch -> Squash -> Elastic Wobble) 전환 애니메이션과 버튼 클릭 .jelly-pop 바운스를 적용해줘.
- 탭 전환 시 블러-투-포커스 + 카드 순차 캐스케이드, KPI 카운트업 애니메이션을 포함해줘.
```
