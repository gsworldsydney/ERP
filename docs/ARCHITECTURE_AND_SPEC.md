# GSWORLD TOTAL ERP SYSTEM — Architecture & Technical Specification

> **System Domain**: Australian Motorized Awning, Retractable Pergola, Zip-Guided Outdoor Blind & Bioclimatic Aluminium Louvre Manufacturing Factory ERP + Online B2B/B2C Customer Order Portal + Real-Time BOM Inventory System.

---

## 1. System Architecture Overview

```mermaid
flowchart LR
    subgraph Portal["Online Customer Portal (portal.html)"]
        PLogin["Customer ID Login"]
        PConfig["Product Configurator\n(Width x Drop, Color, Motor)"]
        PTrack["Live 6-Stage Production Tracker"]
    end

    subgraph Core["Internal ERP Shell (index.html + js/state.js + js/i18n.js)"]
        I18n["Bilingual Switcher (EN / KR)\nDefault: 100% English ('en')"]
        RBAC["Employee RBAC Switcher\n(Admin / Sales / Accounting / Factory)"]
        Dash["Visual Dashboard\n(Low Stock, 6-Stage Pipeline, Issues)"]
        Contacts["1. Contacts & 6-Product Discounts\n(FAA, WA, OZTECH, Genius, TruScreen, Louvre)"]
        Orders["2. Orders & Portal Approval\n+ 1-Click Job Sheet Generator"]
        WorkStatus["3. Work Status 6-Stage Kanban\n(Fabric -> Cutting -> Coating -> Assemble -> Packing -> Dispatch)"]
        Inventory["4. Factory Inventory & Auto-BOM Deduction"]
        Accounting["5. Accounting (Custom Payment & Sales Report)"]
        Settings["6. Master Settings & BOM Rules"]
    end

    subgraph Storage["Unified Data Persistence"]
        LS["Browser localStorage\n(Clean Init [] + Cross-Tab Reactive Sync)"]
        SB["Supabase PostgreSQL\n(Cloud Sync Bridge)"]
    end

    PLogin --> PConfig
    PConfig -->|Submit Portal Order| Orders
    Orders -->|Approve & Generate Job Sheet| WorkStatus
    Orders -->|Auto-Apply Discount & A/R| Contacts
    WorkStatus -->|Trigger Auto-BOM Deduction| Inventory
    WorkStatus -->|Real-Time Stage Sync| PTrack
    Orders --> Accounting
    Accounting -->|Update A/R Balance| Contacts
    Core <--> LS
    Core <--> SB
```

---

## 2. Bilingual Support (`EN / KR`) & Clean Initialization

### 2.1 Default English Mode (`js/i18n.js`)
- Default UI language is **English (`'en'`)** with zero Korean characters rendered in English mode.
- Clicking the Language Toggle button (`#btnToggleLang` in `index.html` or `#btnPortalToggleLang` in `portal.html`) calls `ERPI18n.toggleLang()`, switching between `'en'` and `'ko'` and firing `'erp-language-changed'`.
- All static DOM nodes use `data-en="..." data-ko="..."` attributes, and dynamic JS templates use `L(enText, koText)`.

### 2.2 Clean Empty Data Initialization (`js/state.js`)
- On initial load (`gsworld_erp_clean_init_v3`), all business collections (`contacts`, `orders`, `jobs`, `inventory`, `inventoryTx`, `payments`) initialize as empty arrays (`[]`) so the system starts completely clean without pre-populated demo records.
- Master configuration settings (`settings` for product base prices, frame colors, motor options, fabrics, and BOM formulas) and Employee RBAC presets (`EMPLOYEES`) remain ready for immediate operation.
- `ERPState.clearAllData()` resets all business collections to `[]` at any time, while `ERPState.resetAllSampleData()` is available only if the user explicitly requests sample data.

---

## 3. Role-Based Access Control (RBAC)

Employees log in or switch active accounts in the top header bar. Each role dynamically controls sidebar menu visibility and dashboard widgets (with an **Admin Override / View All** toggle for testing and management).

| Role Code | Employee Account Preset | Card ID | Visible Modules | Primary Responsibilities |
| :--- | :--- | :--- | :--- | :--- |
| **`Admin`** | `jun` — Jun Park (Director) | `EM3000000` | `Dashboard`, `Contacts`, `Orders`, `Work Status`, `Inventory`, `Accounting`, `Settings` | Full system control, master pricing, BOM formulas, DB config |
| **`Sales`** | `sarah` — Sarah Mitchell | `EM3000002` | `Dashboard`, `Contacts`, `Orders`, `Work Status`, `Inventory` | Quote/Order entry, Portal order approval, Job Sheet generation |
| **`Accounting`** | `seoyeon` — Seoyeon Lee | `EM3000003` | `Dashboard`, `Contacts`, `Orders`, `Accounting` | Customer payments, A/R balance & credit limit monitoring, GST sales reports |
| **`Factory`** | `minsoo` — Minsoo Kim | `EM3000001` | `Dashboard`, `Work Status`, `Inventory` | 6-stage production execution, cutting specs, flagging job issues, stock checks |
| **`Portal`** | Customer Login (`CF190029X`) | `CF...` | `portal.html` (Standalone Customer Portal) | Self-service online order configuration with personalized discounts & live factory stage tracking |

---

## 4. Product Lines, Pricing Formula & Customer Discount Linkage

### 4.1 Supported Australian Factory Product Lines
1. **`FAA` — Folding Arm Awning**: Full-cassette commercial motorized awning (`Dickson Acrylic Canvas`, `Somfy RTS 50Nm`).
2. **`WA` — Window / Pivot Arm Awning**: Architectural drop-arm sunblind (`Outlook Mode 95% Mesh`, `Alpha Tubular 25Nm`).
3. **`OZTECH` — OZTECH Retractable Pergola System**: All-weather waterproof PVC pergola roof (`Ferrari Precontraint 502`, `Somfy IO 85Nm`).
4. **`Genius` — Genius Cassette Roller Blind**: External architectural roller blind (`Ferrari Soltis 86`, `Somfy RTS`).
5. **`TruScreen` — TruScreen Zip Track Outdoor Blind**: High-wind side-retention zip blind (`Visiontex Plus 94%`, `Alpha 35Nm Obstacle Detect`).
6. **`Louvre` — Motorized Aluminium Bioclimatic Louvre**: 200mm rotating aluminium blade roof (`200mm Extruded Blade`, `Linak 24V Actuator`).

### 4.2 Automatic Price & Customer Discount Formula
When a customer (`card_id`) and product (`product_code`) are selected in **Orders -> New Order** or **Online Customer Portal (`portal.html`)**:
1. **Area Calculation**:
   $$\text{Area (m}^2\text{)} = \frac{\text{Width (mm)}}{1000} \times \frac{\text{Drop/Projection (mm)}}{1000}$$
2. **Gross Unit Price**:
   $$\text{Unit Price} = \text{Base Price}_{\text{product}} + (\text{Area} \times \text{Rate per m}^2) + \text{Motor Price} + \text{Powder Coat Surcharge}$$
3. **Customer-Specific Product Discount Lookup**:
   - Reads `contact.discounts[product_code]` from the Customer's Contact Card.
   $$\text{Discounted Unit Price} = \text{Unit Price} \times \left(1 - \frac{\text{Discount \%}}{100}\right)$$
4. **Australian GST (10%) & Total**:
   $$\text{Subtotal} = \text{Discounted Unit Price} \times \text{Qty}, \quad \text{GST} = \text{Subtotal} \times 0.10, \quad \text{Total AUD} = \text{Subtotal} + \text{GST}$$

---

## 5. Factory 6-Stage Production Pipeline & Job Sheet Generation

When an order is confirmed and **"Generate Job Sheet"** is clicked:
1. A Work Order (`JOB-2026-XXXX`) is created and linked to `order_no`.
2. Exact factory cutting specifications are calculated automatically:
   - Headbox Cut Length (`mm`), Roller Tube / Louvre Blade Cut Length (`mm`), Side Channel / Rafter Length (`mm`), and Fabric Weld Dimensions (`mm`).
3. The job enters Stage 1 (`Fabric`) and progresses through the 6-stage pipeline:
   - **`1. Fabric`** (Fabric cutting & high-frequency welding / louvre blade prep)
   - **`2. Cutting`** (Aluminium cassette, roller tube & side channel extrusion cutting)
   - **`3. Coating`** (Dulux / Colorbond powder coating & curing)
   - **`4. Assemble`** (Somfy/Alpha/Linak motor installation, limit calibration & frame assembly)
   - **`5. Packing`** (Final QA inspection, hardware bracket inclusion & protective packaging)
   - **`6. Dispatch`** (Factory pickup or freight dispatch complete)
4. Any stage update or **Production Issue flag (`has_issue: true`)** immediately updates both the internal **Dashboard** and the customer's **Online Portal (`portal.html`)** progress bar.

---

## 6. Inventory Management & Automatic BOM Deduction

Every Work Order creation calls `window.ERPState.deductBomForJob(job)` (idempotent via `job.bom_deducted`):

| Product Code | Automatically Deducted BOM Parts (Scaled by Width, Drop & Qty) |
| :--- | :--- |
| **`FAA`** | `EXT-CAS-135` (Cassette m), `EXT-ROL-78` (Roller Tube m), `HDW-FAA-ARM` (Folding Arm set), `FAB-DIC-ACR` (Acrylic sqm), `PWD-DUL-COAT` (Powder kg), `HDW-BRK-KIT`, + Selected Motor SKU |
| **`WA`** | `EXT-CAS-95` (Headbox m), `EXT-ROL-63` (Roller Tube m), `FAB-OUT-95M` (Mesh sqm), `PWD-DUL-COAT` (Powder kg), `HDW-BRK-KIT`, + Selected Motor SKU |
| **`OZTECH`** | `EXT-OZT-RAF` (Rafter/Gutter m), `FAB-FER-502` (PVC Membrane sqm), `PWD-DUL-COAT` (Powder kg), `HDW-OZT-BELT` (Drive Belt kit), `HDW-BRK-KIT` (x2), + Selected Motor SKU |
| **`Genius`** | `EXT-CAS-95` (Cassette/Bar m), `EXT-ROL-63` (Tube m), `FAB-FER-S86` (Soltis 86 sqm), `PWD-DUL-COAT` (Powder kg), `HDW-BRK-KIT`, + Selected Motor SKU |
| **`TruScreen`** | `EXT-CAS-135` (Square Cassette m), `EXT-ZIP-CHN` (Side Zip Channel 2x Drop m), `EXT-ROL-78` (Tube m), `FAB-VIS-94M` (Visiontex 94% sqm), `PWD-DUL-COAT`, `HDW-BRK-KIT`, + Selected Motor SKU |
| **`Louvre`** | `EXT-LOU-200B` (200mm Aluminium Blades m), `EXT-OZT-RAF` (Perimeter Frame m), `PWD-DUL-COAT` (Powder kg), `HDW-LOU-PIN` (Pivot Pin & Linkage kit), `HDW-BRK-KIT`, + Selected Motor SKU |

---

## 7. Shared Global State API (`window.ERPState` in `js/state.js`)

All modules communicate through `window.ERPState` and listen to `window.addEventListener('erp-data-changed', ...)`:
- **Clean State & Reset**: `init()`, `clearAllData()`, `resetAllSampleData()`, `saveAll()`
- **Auth / RBAC**: `getEmployees()`, `getCurrentUser()`, `setCurrentUser(loginId, adminOverride)`, `setAdminOverride(bool)`, `canAccessModule(moduleName)`
- **Contacts & Discounts**: `getContacts(category)`, `getCustomers()`, `getContactByCardId(cardIdOrLoginId)`, `getCustomerDiscount(cardId, productCode)`, `updateCustomerArBalance(cardId, deltaAmount, logMessage)`
- **Pricing & BOM**: `calculateOrderPrice(params)`, `calculateCuttingSpecs(orderOrJob)`, `calculateBomRequirements(orderOrJob)`
- **Orders**: `getOrders(filter)`, `addOrder(orderInput)`, `updateOrder(idOrNo, patch)`, `deleteOrder(idOrNo)`, `approvePortalOrder(idOrNo, generateJobNow)`
- **Work Status (Jobs)**: `getJobs(filter)`, `generateJobFromOrder(orderIdOrObj, options)`, `updateJobStage(jobIdOrNo, nextStage, worker, note)`, `advanceJobStage(jobIdOrNo, worker, note)`, `setJobIssue(jobIdOrNo, hasIssue, description, worker)`
- **Inventory**: `getInventory(filter)`, `getLowStockItems()`, `getInventoryTransactions()`, `saveInventoryItem(item, editId)`, `deleteInventoryItem(idOrSku)`, `adjustStock(idOrSku, delta, txType, refInfo)`, `deductBomForJob(jobOrOrder)`
- **Accounting**: `getPayments(filter)`, `recordPayment(paymentInput)`
- **Dashboard KPIs**: `getDashboardMetrics()`
