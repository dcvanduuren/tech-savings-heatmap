import type { CountryCode, HouseholdStatus } from '@/types/city';
import { EUROPE_RULES } from './countries/europe';
import { AMERICAS_RULES } from './countries/americas';
import { APAC_RULES } from './countries/apac';
import { MEA_RULES } from './countries/mea';
import { getExpatPerk, EXPAT_PERKS } from './expatPerks';
import { FX_EUR_TO_LOCAL } from './fx';
import type {
  CountryRule,
  CountryTaxMeta,
  Ctx,
  TaxLine,
  TaxLineKind,
  TaxOptions,
  TaxResult,
} from './types';

export type { CountryTaxMeta, TaxLine, TaxLineKind, TaxOptions, TaxResult };
export { EXPAT_PERKS, FX_EUR_TO_LOCAL, getExpatPerk };

const RULES: Record<CountryCode, CountryRule> = {
  ...EUROPE_RULES,
  ...AMERICAS_RULES,
  ...APAC_RULES,
  ...MEA_RULES,
};

export const COUNTRY_TAX_META: Record<CountryCode, CountryTaxMeta> = Object.fromEntries(
  Object.entries(RULES).map(([code, rule]) => [code, rule.meta])
) as Record<CountryCode, CountryTaxMeta>;

/**
 * Deterministic 2026 tax & social security calculation for a given gross annual EUR salary.
 */
export function calculateTax(
  grossAnnual: number,
  countryCode: CountryCode,
  applyExpatPerk = false,
  householdStatus: HouseholdStatus = 'single',
  options: TaxOptions = {}
): TaxResult {
  const rule = RULES[countryCode];
  const perk = getExpatPerk(countryCode);
  const gross = Math.max(0, grossAnnual || 0);

  if (!rule || gross === 0) {
    return {
      grossAnnual: gross,
      netAnnual: gross,
      netMonthly: Math.round(gross / 12),
      effectiveTaxRate: 0,
      taxBreakdown: [],
      perk,
      perkEligible: false,
      perkApplied: false,
    };
  }

  const fx = FX_EUR_TO_LOCAL[rule.meta.currency];
  const ctx: Ctx = {
    household: householdStatus,
    perk: applyExpatPerk && !!perk,
    region: options.region,
  };
  const result = rule.compute(gross * fx, ctx);

  const taxBreakdown: TaxLine[] = result.lines
    .map((l) => ({ ...l, amount: Math.round(Math.max(0, l.amount) / fx) }))
    .filter((l) => l.amount > 0);

  const totalDeductions = Math.min(
    gross,
    taxBreakdown.reduce((sum, l) => sum + l.amount, 0)
  );
  const netAnnual = Math.round(gross - totalDeductions);

  const perkApplied = !!result.perkApplied;
  const perkEligible = perk
    ? perkApplied ||
      (!applyExpatPerk && !!rule.compute(gross * fx, { ...ctx, perk: true }).perkApplied)
    : false;

  return {
    grossAnnual: gross,
    netAnnual,
    netMonthly: Math.round(netAnnual / 12),
    effectiveTaxRate: Math.round((totalDeductions / gross) * 10000) / 10000,
    taxBreakdown,
    perk,
    perkEligible,
    perkApplied,
  };
}
