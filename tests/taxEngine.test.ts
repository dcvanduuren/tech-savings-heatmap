import { describe, expect, it } from 'vitest';
import { calculateNetSalary, getTaxBreakdown } from '@/utils/taxEngine';

describe('taxEngine facade', () => {
  it('computes net monthly salary and breakdown for a known city', () => {
    const net = calculateNetSalary(8000, 'Berlin', false, 'single');
    expect(net).toBeGreaterThan(3500);
    expect(net).toBeLessThan(6000);

    const breakdown = getTaxBreakdown(8000, 'Berlin', false, 'single');
    expect(breakdown.length).toBeGreaterThan(0);
    expect(breakdown.every((item) => item.amount >= 0)).toBe(true);
  });

  it('includes expat perk annotation in breakdown when applied', () => {
    const standardNet = calculateNetSalary(8000, 'Amsterdam', false, 'single');
    const expatNet = calculateNetSalary(8000, 'Amsterdam', true, 'single');
    expect(expatNet).toBeGreaterThan(standardNet);

    const breakdown = getTaxBreakdown(8000, 'Amsterdam', true, 'single');
    expect(breakdown[0]?.amount).toBe(0);
    expect(breakdown[0]?.label).toContain('applied');
  });

  it('falls back to 35% deduction for unknown cities', () => {
    expect(calculateNetSalary(10000, 'Atlantis')).toBe(6500);
    expect(getTaxBreakdown(10000, 'Atlantis')).toEqual([
      { label: 'Estimated tax & social security', amount: 3500 },
    ]);
    expect(getTaxBreakdown(0, 'Atlantis')).toEqual([]);
  });
});
