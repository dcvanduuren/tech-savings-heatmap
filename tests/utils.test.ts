import { describe, expect, it } from 'vitest';
import {
  roundBallpark,
  formatBallparkSingle,
  formatEuroRange,
  formatCostRange,
  formatDeltaRange,
} from '@/utils/formatRange';
import { getDistance } from '@/utils/geometry';
import { createDenseGaussianGradient, getDynamicColors } from '@/utils/colorScales';

describe('formatRange utilities', () => {
  it('rounds numbers to clean ballpark increments', () => {
    expect(roundBallpark(3417)).toBe(3400);
    expect(roundBallpark(642)).toBe(650);
    expect(roundBallpark(213)).toBe(225);
    expect(roundBallpark(-642)).toBe(-650);
  });

  it('formats single values and ranges cleanly', () => {
    expect(formatBallparkSingle(3417, true)).toBe('€3.4k');
    expect(formatEuroRange([3200, 4400], 0, { compact: true })).toBe('€3.2k–4.4k');
    expect(formatEuroRange([-400, 300], 0, { compact: true })).toBe('-€400 to +€300');
    expect(formatCostRange([1400, 1900], 0, true)).toBe('-€1.4k–1.9k');
  });

  it('formats delta ranges including zero, positive, negative, and mixed', () => {
    expect(formatDeltaRange([2000, 3000], [2000, 3000], 2500, 2500)).toBe('Same ballpark (€0)');
    expect(formatDeltaRange([3000, 4200], [2000, 2800], 3600, 2400)).toBe('+€1k–1.4k');
    expect(formatDeltaRange([1500, 2000], [2500, 3200], 1750, 2850)).toBe('-€1k–1.2k');
  });
});

describe('geometry utilities', () => {
  it('computes zero for identical coordinates and accurate London-Paris distance', () => {
    expect(getDistance(51.5074, -0.1278, 51.5074, -0.1278)).toBe(0);
    const londonToParisKm = getDistance(51.5074, -0.1278, 48.8566, 2.3522);
    expect(londonToParisKm).toBeGreaterThan(335);
    expect(londonToParisKm).toBeLessThan(355);
  });
});

describe('colorScales utilities', () => {
  it('creates 22-stop radial gradient', () => {
    const gradient = createDenseGaussianGradient(0.7, 80, 90);
    expect(gradient.startsWith('radial-gradient(circle closest-side,')).toBe(true);
    expect(gradient.split(',').length).toBeGreaterThanOrEqual(22);
  });

  it('scales glow and top-tier flag monotonically from min to max savings', () => {
    const low = getDynamicColors(500, 500, 5000, 10, 0);
    const mid = getDynamicColors(2500, 500, 5000, 10, 0.5);
    const high = getDynamicColors(5000, 500, 5000, 10, 1);

    expect(low.isTopTier).toBe(false);
    expect(high.isTopTier).toBe(true);
    expect(low.glowMultiplier).toBeLessThan(mid.glowMultiplier);
    expect(mid.glowMultiplier).toBeLessThan(high.glowMultiplier);
  });
});
