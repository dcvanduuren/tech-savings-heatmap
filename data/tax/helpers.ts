import type { HouseholdStatus } from '@/types/city';
import type { Bracket } from './types';

export function progressive(income: number, brackets: readonly Bracket[]): number {
  let tax = 0;
  let lower = 0;
  for (const [upper, rate] of brackets) {
    if (income <= lower) break;
    tax += (Math.min(income, upper) - lower) * rate;
    lower = upper;
  }
  return tax;
}

export function interpolate(x: number, points: readonly (readonly [number, number])[]): number {
  if (x <= points[0][0]) return points[0][1] * Math.max(0, x / points[0][0]);
  for (let i = 1; i < points.length; i++) {
    const [x1, y1] = points[i];
    if (x <= x1) {
      const [x0, y0] = points[i - 1];
      return y0 + ((x - x0) / (x1 - x0)) * (y1 - y0);
    }
  }
  return points[points.length - 1][1];
}

export const pos = (n: number) => Math.max(0, n);
export const married = (h: HouseholdStatus) => h !== 'single';
export const withKids = (h: HouseholdStatus) => h === 'married_kids';
