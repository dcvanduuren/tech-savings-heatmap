# Repository Instructions for `tech-savings-heatmap` ("kept.")

## Architecture Overview

- **Next.js 16 App Router** (`app/page.tsx` -> `components/home/HomeClient.tsx` -> dynamically imported `components/map/MapView.tsx`).
- **3D Globe:** Custom Three.js globe in `components/map/EarthGlobe.tsx` with helpers in `components/map/globe/` (`geometry.ts`, `shaders.ts`, `CityMarker.tsx`) and static textures/GeoJSON under `public/textures/`. No Mapbox or Supabase runtime dependencies exist.
- **200-Hub Dataset:** `data/cities.ts` (`CITY_PROFILES`, `buildCities`, `GLOBAL_CITIES`) models P25–P75 ballpark monthly ranges in EUR across 5 roles × 4 seniority levels, 3 lifestyle modes (`monk`, `citizen`, `baller`), and 3 household statuses.
- **Tax Engine:** `data/tax/` (`index.ts`, `types.ts`, `fx.ts`, `expatPerks.ts`, `helpers.ts`, `countries/{europe,americas,apac,mea}.ts`) models 62 countries plus sub-national regions (US states, Canadian provinces, Swiss cantons, Spanish/Italian regions) and 24 expat/tech-park tax regimes.
- **Math & Visual Spec:** See `docs/MATH_AND_THRESHOLDS.md` before changing purchasing power, sleeper selection, lifestyle multipliers, or inverted S-curve orb glow logic.

## Conventions

- Use the `@/` path alias for cross-directory imports (avoid `../../` parent climbs).
- Keep all UI currency outputs rounded to clean ballpark increments via `utils/formatRange.ts` (`roundBallpark`, `formatEuroRange`, `formatCostRange`, `formatDeltaRange`).
- Keep `data/cities.ts` and `data/tax/` deterministic and covered by unit tests in `tests/`.
- Run formatting, linting, typechecking, and tests before finishing changes:
  - `npm run format:check`
  - `npm run typecheck`
  - `npm run lint`
  - `npm test`
  - `npm run build`
