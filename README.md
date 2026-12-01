# kept. (`tech-savings-heatmap`)

An interactive 3D globe explorer for comparing global tech compensation, statutory taxes, living costs, purchasing power, and geo-arbitrage across **200 global tech hubs** and **62 countries**.

## Tech Stack

- **Framework:** Next.js 16 (App Router), React 19, TypeScript
- **3D Rendering:** Three.js (`EarthGlobe` with 8K Blue Marble textures, 10m/50m GeoJSON coastlines/borders, and inverted S-curve orb halos)
- **Styling:** Tailwind CSS v4 (glassmorphic dark UI)
- **Testing & Tooling:** Vitest, ESLint (`eslint-config-next`), Prettier, `tsx`

## Project Structure

```text
app/                         Next.js App Router entry (`layout.tsx`, `page.tsx`, `globals.css`)
components/
  filters/                   Area Scope & numerical threshold filters (`FiltersWindow.tsx`)
  home/                      Shell, About, and Methodology overlays (`HomeClient.tsx`, etc.)
  map/                       3D globe, WebGL helpers (`globe/`), right ledger (`ControlLedger.tsx`), and orchestration (`MapView.tsx`)
  nomad/                     Nomad mode panel, comparison modal (`ArbitrageModal.tsx`), and ledger grid (`ComparisonGrid.tsx`)
  onboarding/                Horizon welcome screen (`HorizonWelcome.tsx`)
  ui/                        Shared glass dropdowns & accordion (`GlassSelect.tsx`, `GlassCitySelect.tsx`, `Accordion.tsx`)
data/
  cities.ts                  200 global city profiles (`CITY_PROFILES`), P25–P75 ballpark range builder (`buildCities`, `GLOBAL_CITIES`)
  tax/                       62-country + sub-national 2026 tax engine (`index.ts`, `expatPerks.ts`, `fx.ts`, `helpers.ts`, `countries/*.ts`)
docs/
  MATH_AND_THRESHOLDS.md     Economic equations, sleeper selection, lifestyle multipliers, and orb glow math
hooks/                       Arbitrage math, map scope scaling, session persistence, and dropdown positioning
public/textures/             Earth textures (`.webp`) and coastline/border `.geojson` vectors
scripts/                     Dataset exporters (`exportCities.ts`, `exportCsv.ts` -> gitignored `exports/`)
tests/                       Vitest unit tests for tax rules, utilities, and city dataset integrity
types/city.ts                Shared domain types, role/level/lifestyle constants, and profile sanitization
utils/                       Ballpark formatting, color scales, Haversine distance, and monthly tax facade
```

## Local Setup

No `.env` variables or external API keys are required to run the app locally.

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) (or pass `-p 5000` to `next dev` to use port 5000).

## Available Scripts

| Script                 | Description                                                            |
| :--------------------- | :--------------------------------------------------------------------- |
| `npm run dev`          | Start Next.js dev server (`next dev --webpack`)                        |
| `npm run build`        | Build production bundle                                                |
| `npm run start`        | Serve production build                                                 |
| `npm run lint`         | Run ESLint across the repository                                       |
| `npm run typecheck`    | Run TypeScript (`tsc --noEmit`)                                        |
| `npm test`             | Run Vitest unit tests once                                             |
| `npm run test:watch`   | Run Vitest in watch mode                                               |
| `npm run format`       | Format codebase with Prettier                                          |
| `npm run format:check` | Check Prettier formatting                                              |
| `npm run export:data`  | Export `GLOBAL_CITIES` profiles to `exports/cities_dataset.{json,csv}` |

## Adding a City or Tax Rule

1. **Add or update a country tax rule:** Add the `CountryCode` (and `CurrencyCode` / `ExpatPerkId` if needed) in `types/city.ts`, add FX rates in `data/tax/fx.ts` if introducing a new currency, and implement the rule in the matching regional file under `data/tax/countries/` (`europe.ts`, `americas.ts`, `apac.ts`, or `mea.ts`). TypeScript enforces exhaustiveness across all `CountryCode` values in `data/tax/index.ts`.
2. **Add a city hub:** Add a `CityProfile` entry in `data/cities.ts` (`CITY_PROFILES`).
3. **Verify:** Run `npm run typecheck && npm run lint && npm test && npm run build`.
