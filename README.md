# FileSure — Company Story Report

An interactive corporate intelligence web application built for **FileSure (`filesure.in`)** that transforms messy MCA filing records for **Tarangini Packaging Private Limited** into an accurate, readable 1-minute business story with full data-quality auditability.

---

## Features

- **Company Header & 1-Minute Brief** — Displays company identity, incorporation date, initial capital, filing span, and an automatically synthesized summary strictly grounded in the source JSON (omitting unavailable registry fields like CIN or MCA status rather than inventing them).
- **Executive Summary** — Latest revenue, net profit, net profit margin, YoY revenue change, unique vs raw filing counts, financial year coverage, and data-quality flag counts, clearly labeled as `Reported` vs `Calculated`.
- **Interactive Financial Performance** — Multi-view Recharts visualizations (`Revenue & Profit`, `Revenue`, `Profit / Loss`, `Margin %`) with Indian currency formatting (`₹ Cr` / `₹ L`), negative profit below zero, explicit missing-year gaps (`FY 2020-21`), revised statement markers (`S1171` vs `S1166`), and tooltips showing original units.
- **Chronological Company Timeline** — All unique corporate events sorted by normalized ISO filing date with category filters (`Accounts`, `Leadership`, `Equity`, `Loans`, `Returns`).
- **Leadership & Ownership** — Board director appointments/departures and shareholder count trajectory from Annual returns without inventing ownership percentages or assuming indefinite active status.
- **Funding & Loans** — Clean separation of equity capital (incorporation + share allotment) and debt facilities, highlighting the Sample Bank loan chronology conflict.
- **Data-Quality & Anomaly Audit Panel** — Severity-ranked, filterable audit report explaining for each issue: (1) what the original filing says, (2) what the issue is, (3) why it matters, (4) what the app did, and (5) whether it remains unresolved, with record-level transformation traceability.
- **Searchable Original Filings Ledger** — Search and filter by form type, financial year, or toggle removed duplicates, with responsive mobile card layouts.
- **JSON Inspector & Edge-Case Tester** — Built-in modal to paste or upload custom, empty, or malformed JSON payloads to verify error handling live in the browser.

---

## Technology Stack

- **React 18** + **TypeScript** — Strict type safety across raw, normalized, and derived domain models.
- **Vite 6** — Fast development server and optimized production bundling.
- **Tailwind CSS v4** — Restrained editorial styling (`#F7F6F2` canvas, `#0F1B2D` ink, semantic emerald/crimson/amber indicators).
- **Recharts** — Responsive financial charts with custom tooltips and missing-data gap handling.
- **Lucide React** — Crisp, lightweight iconography.
- **Vitest** — Unit and integration testing for the data-processing pipeline.

---

## Installation & Local Development

```bash
# 1. Install dependencies
npm install

# 2. Start the local dev server
npm run dev

# 3. Run automated tests
npm test

# 4. Build for production
npm run build

# 5. Preview the production build locally
npm run preview
```

---

## Project Structure

```text
├── ai-chats/                  # Genuine AI chat exports & submission checklist
├── public/
│   └── favicon.svg
├── src/
│   ├── data/
│   │   └── filings.json       # Untouched original source dataset
│   ├── types/
│   │   └── filings.ts         # TypeScript interfaces for raw & processed data
│   ├── lib/
│   │   ├── parseFilings.ts    # Safe JSON parsing & malformed record isolation
│   │   ├── normalizeFilings.ts# Date normalization, unit conversion, deduplication
│   │   ├── financialMetrics.ts# FY series, missing-year gaps, revisions, YoY swings
│   │   ├── companyEvents.ts   # Leadership, equity, loans, chronological timeline
│   │   ├── dataQuality.ts     # Rule-based anomaly detection & traceability
│   │   ├── processDataset.ts  # Single pipeline orchestrator
│   │   ├── formatters.ts      # Indian currency (Cr/L/₹), dates, percentages
│   │   └── __tests__/
│   │       └── pipeline.test.ts
│   ├── components/
│   │   ├── Navbar.tsx
│   │   ├── CompanyHeader.tsx
│   │   ├── ExecutiveSummary.tsx
│   │   ├── FinancialSection.tsx
│   │   ├── TimelineSection.tsx
│   │   ├── LeadershipSection.tsx
│   │   ├── FundingLoansSection.tsx
│   │   ├── DataQualitySection.tsx
│   │   ├── FilingsTableSection.tsx
│   │   ├── DatasetModal.tsx
│   │   └── EmptyState.tsx
│   ├── App.tsx
│   ├── index.css
│   └── main.tsx
├── vercel.json
└── README.md
```

---

## Data-Processing Architecture & Rules

All transformations run client-side in `src/lib/` before any React component renders:

1. **Safe Parsing (`parseFilings.ts`)**: Validates top-level structure and isolates malformed records instead of crashing.
2. **Date Normalization (`normalizeFilings.ts`)**: Supports both ISO (`YYYY-MM-DD`) and Indian (`DD/MM/YYYY`) formats with calendar validation, normalizing internally to `YYYY-MM-DD` while preserving the raw string.
3. **Deduplication (`normalizeFilings.ts`)**: Groups by filing `id`. Filing `S1081` appears twice (once as `29/10/2019`, once as `2019-10-29`) with identical normalized values; the ISO-dated copy is retained as canonical and the duplicate is excluded from counts and charts while logged in the audit panel.
4. **Unit Normalization (`normalizeFilings.ts`)**: Converts all `Accounts` revenue and profit figures to INR prior to any comparison or arithmetic:
   - `rupees` → `× 1`
   - `lakhs` → `× 100,000`
   - `crores` → `× 10,000,000`
5. **Revised Statements (`financialMetrics.ts`)**: When multiple `Accounts` filings exist for the same financial year (`FY 2021-22`: `S1166` original and `S1171` marked `"Revised"`), the explicitly revised filing is used for trend metrics while `S1166` is preserved in the tooltip and audit trail.
6. **Missing Years (`financialMetrics.ts`)**: `FY 2020-21` has no `Accounts` filing and is kept explicitly as `null` (`Unavailable`), never interpolated or coerced to `₹0`.
7. **Anomaly Detection (`dataQuality.ts`)**:
   - **Loan Chronology**: `S1190` (`Loan repaid`, `2019-06-30`) predates `S1102` (`Loan registered`, `2020-01-20`) by 204 days for the same lender (`Sample Bank`) and amount (`₹1.20 Cr`). Flagged as unresolved without altering dates.
   - **Unusual Revenue Movement**: `FY 2023-24` (`S1239`) reports `₹8.91 L` revenue (-98.6% vs `FY 2022-23`'s `₹6.38 Cr`), followed by `₹11.25 Cr` in `FY 2024-25` (+12,522%), while net profit margin stays ~8.5%–9.1%. Flagged as unresolved without guessing a unit correction.

---

## Known Limitations

- **Client-side dataset only**: Processes the bundled `filings.json` (or user-provided JSON via the Inspector modal) without a live MCA backend.
- **No external registry enrichment**: Fields absent from the JSON (such as CIN, registered address, or official MCA status) are intentionally shown as unavailable.
- **No source PDFs**: MCA form download links are omitted because original PDFs were not supplied.

---

## Deployment

The project is pre-configured for zero-config static deployment on **Vercel** (`vercel.json` included) or **Netlify**:

1. Push the repository to a public GitHub repo.
2. Import the repository in Vercel (`Framework Preset: Vite`, `Build Command: npm run build`, `Output Directory: dist`).
3. Deploy — the live URL will be publicly accessible without sign-in.
