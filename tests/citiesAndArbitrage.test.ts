import { describe, expect, it } from 'vitest';
import {
  buildEuropeCities,
  CITY_PROFILES,
  computeKeptRange,
  EUROPE_CITIES,
  getCityProfile,
} from '@/data/europeCities';
import { COUNTRY_TAX_META } from '@/data/taxRules';
import { roundBallpark } from '@/utils/formatRange';

describe('city dataset integrity', () => {
  it('contains 200 unique global city profiles with valid coordinates and positive baselines', () => {
    expect(CITY_PROFILES.length).toBe(200);
    expect(EUROPE_CITIES.length).toBe(200);

    const ids = new Set<string>();
    const names = new Set<string>();
    for (const city of CITY_PROFILES) {
      expect(ids.has(city.id)).toBe(false);
      expect(names.has(city.name)).toBe(false);
      ids.add(city.id);
      names.add(city.name);

      expect(city.lat).toBeGreaterThanOrEqual(-90);
      expect(city.lat).toBeLessThanOrEqual(90);
      expect(city.lng).toBeGreaterThanOrEqual(-180);
      expect(city.lng).toBeLessThanOrEqual(180);
      expect(city.baseSalary).toBeGreaterThan(0);
      expect(city.rent.center).toBeGreaterThan(0);
      expect(city.rent.outer).toBeGreaterThan(0);
      expect(city.living).toBeGreaterThan(0);
      expect(COUNTRY_TAX_META[city.countryCode]).toBeDefined();
    }
  });

  it('finds profiles case-insensitively by id or name', () => {
    expect(getCityProfile('amsterdam')?.name).toBe('Amsterdam');
    expect(getCityProfile('  New York City  ')?.id).toBe('new-york');
    expect(getCityProfile('nonexistent-city')).toBeUndefined();
  });
});

describe('computeKeptRange & lifestyle/tax build options', () => {
  it('computes ordered ballpark kept ranges', () => {
    const kept = computeKeptRange([4500, 6000], [1100, 1500], [900, 1100]);
    expect(kept[0]).toBeLessThanOrEqual(kept[1]);
    expect(kept[0]).toBe(
      roundBallpark(4500 - (1100 * 0.65 + 1500 * 0.35 + 900 * 0.65 + 1100 * 0.35))
    );
    expect(kept[1]).toBe(
      roundBallpark(6000 - (1100 * 0.35 + 1500 * 0.65 + 900 * 0.35 + 1100 * 0.65))
    );
  });

  it('scales rent and living costs across monk, citizen, and baller lifestyles', () => {
    const monk = buildEuropeCities({ lifestyle: 'monk' }).find((c) => c.id === 'berlin')!;
    const citizen = buildEuropeCities({ lifestyle: 'citizen' }).find((c) => c.id === 'berlin')!;
    const baller = buildEuropeCities({ lifestyle: 'baller' }).find((c) => c.id === 'berlin')!;

    expect(monk.living).toBeLessThan(citizen.living);
    expect(citizen.living).toBeLessThan(baller.living);
    expect(monk.rent).toBeLessThanOrEqual(citizen.rent);
    expect(citizen.rent).toBeLessThanOrEqual(baller.rent);
    expect(monk.savings.software_engineer_senior).toBeGreaterThan(
      baller.savings.software_engineer_senior
    );
  });

  it('applies expat perks and household status during city builds', () => {
    const baseline = buildEuropeCities({ applyExpatPerk: false, householdStatus: 'single' });
    const withPerk = buildEuropeCities({ applyExpatPerk: true, householdStatus: 'single' });
    const married = buildEuropeCities({ applyExpatPerk: false, householdStatus: 'married' });

    const amsBase = baseline.find((c) => c.id === 'amsterdam')!;
    const amsPerk = withPerk.find((c) => c.id === 'amsterdam')!;
    expect(amsPerk.salaryNet.software_engineer_senior).toBeGreaterThan(
      amsBase.salaryNet.software_engineer_senior
    );

    const berBase = baseline.find((c) => c.id === 'berlin')!;
    const berMarried = married.find((c) => c.id === 'berlin')!;
    expect(berMarried.salaryNet.software_engineer_senior).toBeGreaterThan(
      berBase.salaryNet.software_engineer_senior
    );
  });
});
