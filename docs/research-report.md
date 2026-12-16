# Construction Site Material & Warehouse Tracking Research Report

## 1. Construction Site Material Tracking UX
Field environments impose specific constraints on mobile and web UX: bright sunlight, gloved hands, spotty connectivity, and time-pressured site workers. Effective material tracking interfaces address these through:

- **One-Handed & Glove-Friendly Ergonomics:** Primary actions (Scan, Quick Add, Transfer, Deduct) should sit in the bottom thumb zone with minimum **48x48 dp** tap targets and high-contrast outdoor legibility.
- **Minimal Typing & Visual Pick-Lists:** Field crews prefer dropdowns, predictive auto-fill, and photo-first catalogs over typing SKUs, since workers often recognize parts visually or by trade name rather than exact codes.
- **Rapid Intake & Transfer Flows:**
  - *Receiving:* Camera-based barcode/QR or packing-slip scanning with a visual verification checklist and single-tap discrepancy flagging with photo attachment.
  - *Transfers:* A simple "From -> To" flow (e.g., Central Warehouse -> Jobsite B / Zone) with continuous multi-scan support.
  - *Consumption:* Smart defaults (remembering active site/project) to log usage in two taps.
- **Offline-First & Immediate Feedback:** Local caching for basements/concrete structures with background sync, paired with distinct audio/haptic cues for successful scans vs. errors (e.g., negative stock attempts).

*Sources: GoCodes (https://gocodes.com), Inventory-HQ (https://inventory-hq.com), Deelo.ai (https://deelo.ai)*

---

## 2. Turkish Şantiye & Depo Workflows
In Turkish construction operations, warehouse management differs from standard retail inventory because stock moves dynamically across central warehouses, site depots, subcontractors, and cost centers:

- **Depo Giriş (Warehouse Intake):** Recording incoming materials (rebar, cement, hardware, electrical) from suppliers with **irsaliye/fatura** (dispatch note/invoice) numbers, updating both stock quantities and unit/average costs.
- **Şantiyeye Sevk / Çıkış (Site Dispatch & Consumption):** Issuing materials from the depot to specific crews, subcontractors (*taşeron*), or work packages (*imalat kalemi*, e.g., 3rd Floor Formwork). Linking every exit to a project/block/cost center is essential for accurate job costing.
- **Şantiyeden İade (Site Returns):** Returning unused, reusable materials (e.g., leftover cable, pipe, scaffolding) from the active site back into depot stock. Without this step, project costs appear artificially inflated. Defective or excess deliveries are similarly returned to suppliers (*tedarikçiye iade*).
- **Kritik Stok Uyarısı (Critical Stock Alerts):** Setting minimum thresholds for fast-moving consumables (PPE, drill bits, nails, fasteners). Dropping below the threshold triggers automated alerts to procurement so site work does not stall.
- **Sipariş Takibi (Order & Request Tracking):** Role-based approval chains where the *Şantiye Şefi* (site manager) submits material requests, *Merkez* (HQ/procurement) approves orders, and the *Depo Sorumlusu* (warehouse keeper) executes physical intake and handover.

*Sources: İnotip Stok (https://inotip.com), ŞantiyeCep (https://santiyecep.com), ParsekPro (https://parsekpro.com), ProjePos (https://projepos.com)*

---

## 3. Competitor & Reference Tools

| Tool | Primary Focus | Material & Inventory Capabilities | Strengths & Limitations |
| :--- | :--- | :--- | :--- |
| **Procore** | Enterprise construction project management & financials | Tracks materials from estimation and purchase orders (commitments) through delivery and cost codes across multiple projects. | Strong financial/procurement integration; heavy and complex for granular day-to-day consumable or warehouse bin tracking. |
| **Fieldwire** (by Hilti) | Field-first task management, plans, and site coordination | No native SKU/stock ledger. Crews log deliveries via digital **Forms** (daily logs, sign-offs) and attach photos to tasks/drawings. | Fast for field coordination and delivery verification; lacks automated low-stock alerts or quantity ledger tracking. |
| **Sortly** | Dedicated, visual inventory & asset tracking | Photo-first catalog, barcode/QR scanning, automated low-stock alerts, pick lists, offline mode, and multi-location tracking (warehouse, truck, site). | Ideal for lightweight, fast physical stock control; lacks native construction accounting/ERP or Turkish *irsaliye* workflows. |

*Sources: Procore (https://procore.com), Sortly (https://sortly.com), Qualix Solutions (https://qualixsolutions.com), Infrakit (https://infrakit.com)*
