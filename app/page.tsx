import { HomeClient } from '@/components/home/HomeClient';
import { GLOBAL_CITIES } from '@/data/cities';

export default function Page() {
  // Deterministic 2026 global 200-hub dataset with ballpark market ranges (data/cities.ts).
  // Community submissions via Supabase are reserved for a future release.
  return <HomeClient initialCities={GLOBAL_CITIES} />;
}
