# ResaleAI for Windows — Roadmap

## Stack

**Electron + Vite + React 19 + TypeScript + Tailwind CSS v4 + Vitest**

Chosen over Tauri because:
- Node.js v26 and npm 11 are already installed locally (no Rust toolchain needed).
- Zero-native-addon atomic JSON file store (`resaleai-db.json` + `.bak` recovery) works identically on macOS and Windows with no C++/SQLite rebuild pain.
- Full UI can be developed and verified locally on macOS (`npm run dev`), while Windows `.exe` / NSIS installer builds are produced cleanly on GitHub Actions `windows-latest` in Stage 6.
- 100% offline, strict `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, CSP enabled.
- 100% profile compatibility with macOS Swift `ResaleAI` (`schemaVersion: 1–4`, ISO-8601 UTC dates without fractional seconds).

## Directory Layout

```text
windows/
├── electron/
│   ├── fileStore.ts        # Atomic JSON persistence (.tmp + .bak recovery)
│   ├── main.ts             # Offline BrowserWindow & IPC handlers
│   └── preload.ts          # Safe contextBridge API (window.resaleAPI)
├── scripts/
│   └── build-electron.mjs  # esbuild bundler for dist-electron/*.cjs
├── src/
│   ├── domain/             # Models, enums, l10n (RU/UA/EN), calculations, formatters
│   ├── services/           # JSON v1–v4 transfer, CSV export, DemoDataLoader, storage adapter
│   ├── App.tsx             # Stage 1 smoke-test shell (replaced progressively in Stages 2–5)
│   └── main.tsx
├── package.json
├── tsconfig.json
├── vite.config.ts
└── vitest.config.ts
```

## 6-Stage Plan

- [x] **Stage 1 — Core Foundation & Data Compatibility**
  - Project scaffold (`windows/`), Electron + Vite + React + TS + Tailwind v4 + Vitest.
  - All 7 domain models (`Deal`, `IncomeStream`, `CustomIncomeEntry`, `ITProjectEntry`, `DJEntry`, `WaiterEntry`, `SideJobEntry`).
  - Financial calculations (ROI, net profit, DST-safe day deltas, IT multi-currency conversion).
  - Formatters (`UAH/USD/EUR`, Unicode minus `−` in UI, Swift-compatible ISO-8601).
  - Localization helpers (`RU/UA/EN`, all 12 short/full months, IT status labels).
  - JSON profile import/export (`v1–v4`, legacy v1 `pay` fallback & stream auto-creation, deduplication).
  - RFC 4180 CSV export with UTF-8 BOM and formula-injection defense.
  - `DemoDataLoader`, atomic file store + `localStorage` preview fallback, smoke-test UI, full unit tests.
- [x] **Stage 2 — Design System, Navigation & Settings**
  - Glass Admin Dashboard V2 tokens (`DesignTokens`, `GlassCard`, `GlassBadge`, `AnimatedNumber`, `MetricCard`, `SegmentedControl`, `ConfirmDialog`).
  - Light/dark theme toggle and `Reduce Motion` support (`useReducedMotion`).
  - Dynamic sidebar navigation (`Sidebar`, `AddIncomeStreamModal`, stream delete confirmation, inventory capital counter).
  - Global `AppStoreContext` with automatic persistence and `monthlyGoal` preference normalization.
  - Full `SettingsView` (currency, language, theme, monthly goal, USD rate, JSON/CSV import/export, reset DB, about counters).
- [x] **Stage 3 — Dashboard**
  - Pure `dashboardAnalytics.ts` aggregator (`year` / `all` period filter, monthly summaries, donut slices, top resale, recent activities, monthly goal stats).
  - Pure SVG `MonthlyBarChart` (dashed Y-axis grid, hover breakdown tooltip, reveal animation) and `IncomeDonutChart` (0.68 ring ratio, single-slice circle handling, animated center share).
  - Full `DashboardView` with onboarding card, dynamic KPI grid, inline-editable monthly goal bar, and 3-tab details table (`По месяцам` / `Топ Resale` / `Последние`).
- [x] **Stage 4 — Resale (Deals) & Custom Streams**
  - Pure `dealsFilter.ts` (status/platform/search filter, 6 sort modes, DST/timezone-safe `<input type="date">` helpers) + CRUD actions in `AppStoreContext`.
  - `DealsTableView` with search, filters, sorting, quick-sale modal, duplicate/delete actions, and `DealFormModal` with live Cost/Profit/ROI calculator.
  - `CustomStreamView` with 3 KPI cards, search, unpaid badges, and `CustomIncomeEntryFormModal` with live net income preview.
  - Dashboard onboarding "Add First Deal" wired directly to `DealFormModal`.
- [x] **Stage 5 — Specialized Sections**
  - `ITView` + `ITProjectFormModal` (4 KPI cards, status pills, year filter, search, monthly grouped tables with foreign currency & base equivalents, remaining balance badges, stack/notes strip, and live preview modal).
  - `DJView` + `DJEntryFormModal` (3 KPIs, category filter, search, duration stepper, genre/BPM/workingHours, live net profit).
  - `WaiterView` + `WaiterFormModal` (3 KPIs, month filter, base/tips/bonus + optional fixed total override).
  - `SideJobsView` + `SideJobFormModal` (3 KPIs, clickable Paid/Pending badge toggle, edit/delete).
  - All 5 stream templates wired in `App.tsx` (placeholder removed).
- [x] **Stage 6 — Windows Packaging & Release**
  - Multi-resolution Windows app icon (`build/icon.ico` with 6 PNG sizes 16–256px + `build/icon.png`) converted from macOS `Assets.xcassets`.
  - `electron-builder.yml` configured for NSIS installer (`ResaleAI-Setup-${version}.exe`) and Portable (`ResaleAI-Portable-${version}.exe`), plus `autoHideMenuBar` & window icon on Windows.
  - GitHub Actions workflows: `.github/workflows/windows-ci.yml` and `.github/workflows/windows-release.yml` (`windows-latest`, manual `workflow_dispatch` + `v*` tags).
  - End-to-end verification (unit tests, build, and read-only compatibility check on real macOS profiles) and `README.md` documentation update.
