/**
 * Backwards-compatible facade over the 2026 tax engine in `data/taxRules.ts`.
 *
 * Older call-sites work with MONTHLY gross and a city NAME. These helpers resolve the
 * city to its country/tax region and delegate to `calculateTax`.
 * New code should call `calculateTax` directly.
 */
import { calculateTax, TaxResult } from '@/data/taxRules';
import { getCityProfile } from '@/data/europeCities';
import type { HouseholdStatus } from '@/types/city';

export type TaxBreakdownItem = {
  label: string;
  amount: number; // monthly EUR
};

function taxForCity(
  monthlyGross: number,
  cityName: string,
  applyExpatPerk = false,
  household: HouseholdStatus = 'single'
): TaxResult | null {
  const profile = getCityProfile(cityName);
  if (!profile) return null;
  return calculateTax(monthlyGross * 12, profile.countryCode, applyExpatPerk, household, {
    region: profile.taxRegion,
  });
}

/**
 * Estimated net monthly salary for a monthly gross salary (EUR) in a given city.
 * Unknown cities fall back to a 35% effective deduction rate.
 */
export function calculateNetSalary(
  monthlyGross: number,
  cityName: string,
  applyExpatPerk = false,
  household: HouseholdStatus = 'single'
): number {
  const result = taxForCity(monthlyGross, cityName, applyExpatPerk, household);
  if (!result) return Math.round(Math.max(0, monthlyGross) * 0.65);
  return result.netMonthly;
}

/** Monthly tax/social-security breakdown for a monthly gross salary in a given city. */
export function getTaxBreakdown(
  monthlyGross: number,
  cityName: string,
  applyExpatPerk = false,
  household: HouseholdStatus = 'single'
): TaxBreakdownItem[] {
  const result = taxForCity(monthlyGross, cityName, applyExpatPerk, household);
  if (!result) {
    const amount = Math.round(Math.max(0, monthlyGross) * 0.35);
    return amount > 0 ? [{ label: 'Estimated tax & social security', amount }] : [];
  }
  const items = result.taxBreakdown.map((l) => ({
    label: l.label,
    amount: Math.round(l.amount / 12),
  }));
  if (result.perkApplied && result.perk)
    items.unshift({ label: `${result.perk.name} applied`, amount: 0 });
  return items;
}
