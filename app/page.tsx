import { HomeClient } from '../components/home/HomeClient';
import { EUROPE_CITIES } from '../data/europeCities';

export default function Page() {
  // Deterministic 2026 global 200-hub dataset with ballpark market ranges (data/europeCities.ts).
  // Community submissions via Supabase are reserved for a future release.
  return <HomeClient initialCities={EUROPE_CITIES} />;
}
