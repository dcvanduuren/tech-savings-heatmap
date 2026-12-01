import type { CountryCode, CurrencyCode, ExpatPerk, HouseholdStatus } from '@/types/city';

export type TaxLineKind = 'income_tax' | 'social_security' | 'surcharge';

export type TaxLine = {
  label: string;
  /** Annual amount in EUR (always >= 0, it is a deduction from gross). */
  amount: number;
  kind: TaxLineKind;
};

export type TaxOptions = {
  /** Sub-national tax region (e.g. US state code, CA province, CH canton, ES/IT region). */
  region?: string;
};

export type TaxResult = {
  grossAnnual: number;
  netAnnual: number;
  netMonthly: number;
  /** (gross - net) / gross, 0–1. */
  effectiveTaxRate: number;
  taxBreakdown: TaxLine[];
  perk: ExpatPerk | null;
  /** Salary meets the perk's machine-checkable thresholds. */
  perkEligible: boolean;
  /** The perk was requested AND eligible, and is reflected in the numbers. */
  perkApplied: boolean;
};

export type CountryTaxMeta = {
  code: CountryCode;
  name: string;
  currency: CurrencyCode;
  /** Short notes describing what the model covers. */
  notes: string[];
};

export type Bracket = readonly [number, number];
export type Ctx = { household: HouseholdStatus; perk: boolean; region?: string };
export type RuleLine = { label: string; amount: number; kind: TaxLineKind };
export type RuleResult = { lines: RuleLine[]; perkApplied?: boolean };
export type CountryRule = {
  meta: CountryTaxMeta;
  compute: (grossLocal: number, ctx: Ctx) => RuleResult;
};
