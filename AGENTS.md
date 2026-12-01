# AGENTS.md — `tech-savings-heatmap` ("kept.")

## Project Snapshot

**kept.** is a client-rendered Next.js 16 + Three.js 3D globe application comparing net kept income, statutory taxes, rent, living costs, purchasing power, and Nomad geo-arbitrage across 200 global tech hubs and 62 countries.

## Key Modules

- `app/page.tsx` -> `components/home/HomeClient.tsx`: Horizon welcome screen (`HorizonWelcome`), About & Methodology overlays, and dynamic `MapView` (`ssr: false`).
- `components/map/`:
  - `MapView.tsx`: Orchestrates profile state, city calculations, arbitrage (`useArbitrage`), filtering/scaling (`useMapScale`), and session persistence (`useMapSession`).
  - `EarthGlobe.tsx` & `globe/`: Three.js globe rendering (`geometry.ts`, `shaders.ts`, `CityMarker.tsx`).
  - `ControlLedger.tsx`: Right-side parameter ledger, top keeping hubs, lifestyle/household/expat controls, and Nomad panel.
- `components/nomad/`: `ArbitrageModal.tsx`, `ComparisonGrid.tsx`, `NomadPanel.tsx`.
- `components/filters/FiltersWindow.tsx`: Macro-region glow scope, sleeper filter, and financial/sunshine thresholds.
- `data/cities.ts`: Single source of truth for the 200 global hubs (`CITY_PROFILES`, `buildCities`, `GLOBAL_CITIES`).
- `data/tax/`: Modular 2026 tax engine (`index.ts`, `countries/{europe,americas,apac,mea}.ts`, `expatPerks.ts`, `fx.ts`, `helpers.ts`, `types.ts`).
- `docs/MATH_AND_THRESHOLDS.md`: Reference formulas for ballpark math, sleeper quotas, lifestyle multipliers, and orb intensity curves.

## Working Guidelines

- Prefer `@/` path aliases for imports outside the current directory.
- Do not introduce state management libraries, backend/auth stubs, or external map SDKs unless explicitly requested.
- Preserve existing visual glassmorphism styling and Three.js rendering behavior when refactoring.
- Always run the verification suite after code/data changes:
  - `npm run typecheck`
  - `npm run lint`
  - `npm run format:check`
  - `npm test`
  - `npm run build`
