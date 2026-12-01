import { describe, expect, it } from 'vitest';
import { calculateTax, COUNTRY_TAX_META, getExpatPerk } from '@/data/taxRules';
import { CITY_PROFILES } from '@/data/europeCities';
import type { CountryCode } from '@/types/city';

describe('calculateTax', () => {
  it('handles zero and negative gross amounts cleanly', () => {
    const zeroRes = calculateTax(0, 'DE');
    expect(zeroRes.grossAnnual).toBe(0);
    expect(zeroRes.netAnnual).toBe(0);
    expect(zeroRes.netMonthly).toBe(0);
    expect(zeroRes.effectiveTaxRate).toBe(0);
    expect(zeroRes.taxBreakdown).toEqual([]);

    const negRes = calculateTax(-5000, 'DE');
    expect(negRes.grossAnnual).toBe(0);
    expect(negRes.netAnnual).toBe(0);
  });

  it('maintains core accounting invariants across countries', () => {
    const samples: Array<{ code: CountryCode; gross: number; region?: string }> = [
      { code: 'DE', gross: 95000 },
      { code: 'NL', gross: 90000 },
      { code: 'GB', gross: 105000 },
      { code: 'CH', gross: 150000, region: 'ZH' },
      { code: 'US', gross: 160000, region: 'CA' },
      { code: 'CA', gross: 110000, region: 'ON' },
      { code: 'SG', gross: 120000 },
      { code: 'AE', gross: 120000 },
      { code: 'GE', gross: 45000 },
    ];

    for (const { code, gross, region } of samples) {
      const res = calculateTax(gross, code, false, 'single', { region });
      const breakdownSum = res.taxBreakdown.reduce((acc, item) => acc + item.amount, 0);
      expect(res.effectiveTaxRate).toBeGreaterThanOrEqual(0);
      expect(res.effectiveTaxRate).toBeLessThan(1);
      expect(res.netAnnual + Math.min(gross, breakdownSum)).toBe(gross);
      expect(res.netMonthly).toBe(Math.round(res.netAnnual / 12));
    }
  });

  it('applies German married splitting to reduce income tax vs single', () => {
    const single = calculateTax(100000, 'DE', false, 'single');
    const married = calculateTax(100000, 'DE', false, 'married');
    expect(married.netAnnual).toBeGreaterThan(single.netAnnual);
    expect(married.effectiveTaxRate).toBeLessThan(single.effectiveTaxRate);
  });

  it('applies Netherlands 30% ruling expat perk when enabled', () => {
    const standard = calculateTax(95000, 'NL', false, 'single');
    const expat = calculateTax(95000, 'NL', true, 'single');
    expect(expat.perkEligible).toBe(true);
    expect(expat.perkApplied).toBe(true);
    expect(expat.netAnnual).toBeGreaterThan(standard.netAnnual);
  });

  it('differentiates US high-tax states (CA) from 0%-income-tax states (TX)', () => {
    const ca = calculateTax(160000, 'US', false, 'single', { region: 'CA' });
    const tx = calculateTax(160000, 'US', false, 'single', { region: 'TX' });
    expect(tx.netAnnual).toBeGreaterThan(ca.netAnnual);
  });

  it('differentiates Swiss cantons (ZH vs GE)', () => {
    const zh = calculateTax(150000, 'CH', false, 'single', { region: 'ZH' });
    const ge = calculateTax(150000, 'CH', false, 'single', { region: 'GE' });
    expect(zh.netAnnual).toBeGreaterThan(ge.netAnnual);
  });

  it('differentiates Canadian provinces (ON vs AB)', () => {
    const on = calculateTax(120000, 'CA', false, 'single', { region: 'ON' });
    const ab = calculateTax(120000, 'CA', false, 'single', { region: 'AB' });
    expect(ab.netAnnual).toBeGreaterThan(on.netAnnual);
  });

  it('models 0% personal income tax in UAE and Georgia IT status perk', () => {
    const ae = calculateTax(120000, 'AE');
    expect(ae.effectiveTaxRate).toBe(0);
    expect(ae.netAnnual).toBe(120000);

    const geStandard = calculateTax(50000, 'GE', false);
    const gePerk = calculateTax(50000, 'GE', true);
    expect(gePerk.perkApplied).toBe(true);
    expect(gePerk.netAnnual).toBeGreaterThan(geStandard.netAnnual);
  });

  it('returns expat perks for eligible countries and null otherwise', () => {
    expect(getExpatPerk('NL')?.id).toBe('nl_30_ruling');
    expect(getExpatPerk('US')).toBeNull();
  });

  it('has tax metadata for every country code referenced in CITY_PROFILES', () => {
    for (const profile of CITY_PROFILES) {
      expect(COUNTRY_TAX_META[profile.countryCode]).toBeDefined();
    }
  });
});
