import { NumRange } from '../types/city';

/**
 * Round a monthly EUR number to a clean ballpark increment so the UI never displays
 * false-precision single digits (e.g. €3,417 -> €3,400, €642 -> €650).
 */
export function roundBallpark(n: number): number {
    const abs = Math.abs(n);
    const sign = n < 0 ? -1 : 1;
    if (abs >= 2000) return sign * Math.round(abs / 100) * 100;
    if (abs >= 500) return sign * Math.round(abs / 50) * 50;
    return sign * Math.round(abs / 25) * 25;
}

/**
 * Format a single ballpark EUR amount in compact (`€3.4k`, `€850`) or standard (`€3,400`) form.
 */
export function formatBallparkSingle(n: number, compact = false): string {
    const r = roundBallpark(n);
    const abs = Math.abs(r);
    const sign = r < 0 ? '-' : '';
    if (compact && abs >= 1000) {
        const k = abs / 1000;
        const formatted = Number.isInteger(k) ? `${k}k` : `${k.toFixed(1).replace(/\.0$/, '')}k`;
        return `${sign}€${formatted}`;
    }
    return `${sign}€${abs.toLocaleString()}`;
}

/**
 * Format a [min, max] monthly EUR range cleanly.
 *
 * Examples (compact = true):
 *   [3200, 4400] -> "€3.2k–€4.4k"
 *   [750, 1100]  -> "€750–€1.1k"
 *   [-400, 300]  -> "-€400 to +€300"
 *
 * Examples (compact = false):
 *   [3200, 4400] -> "€3,200 – €4,400"
 */
export function formatEuroRange(
    range: NumRange | undefined,
    fallbackMid = 0,
    options: { compact?: boolean; prefix?: string; suffix?: string } = {}
): string {
    const { compact = false, prefix = '', suffix = '' } = options;
    const rawMin = range ? range[0] : Math.round(fallbackMid * 0.85);
    const rawMax = range ? range[1] : Math.round(fallbackMid * 1.15);

    const lo = roundBallpark(Math.min(rawMin, rawMax));
    const hi = roundBallpark(Math.max(rawMin, rawMax));

    if (lo === hi) {
        return `${prefix}${formatBallparkSingle(lo, compact)}${suffix}`;
    }

    // Mixed sign range (e.g. -€300 to +€400)
    if (lo < 0 && hi > 0) {
        return `${formatBallparkSingle(lo, compact)} to +${formatBallparkSingle(hi, compact)}${suffix}`;
    }

    if (compact) {
        // Both >= 1000 and same sign: "€3.2k–4.4k"
        if (lo >= 1000 && hi >= 1000) {
            const kLo = (lo / 1000).toFixed(1).replace(/\.0$/, '');
            const kHi = (hi / 1000).toFixed(1).replace(/\.0$/, '');
            return `${prefix}€${kLo}k–${kHi}k${suffix}`;
        }
        return `${prefix}${formatBallparkSingle(lo, true)}–${formatBallparkSingle(hi, true).replace(/^€/, '')}${suffix}`;
    }

    return `${prefix}${formatBallparkSingle(lo, false)} – ${formatBallparkSingle(hi, false)}${suffix}`;
}

/**
 * Format a deduction/cost range (always shown as a cost, e.g. "-€1.4k–1.9k" or "-€1,400 – €1,900").
 */
export function formatCostRange(
    range: NumRange | undefined,
    fallbackMid = 0,
    compact = true
): string {
    const rawMin = Math.max(0, range ? range[0] : Math.round(fallbackMid * 0.85));
    const rawMax = Math.max(0, range ? range[1] : Math.round(fallbackMid * 1.15));
    return formatEuroRange([rawMin, rawMax], fallbackMid, { compact, prefix: '-' });
}

/**
 * Format a delta range between a target city's kept range and a baseline city's kept range.
 */
export function formatDeltaRange(
    targetRange: NumRange | undefined,
    baselineRange: NumRange | undefined,
    targetMid: number,
    baselineMid: number,
    compact = true
): string {
    const tLo = targetRange ? targetRange[0] : Math.round(targetMid * 0.85);
    const tHi = targetRange ? targetRange[1] : Math.round(targetMid * 1.15);
    const bLo = baselineRange ? baselineRange[0] : Math.round(baselineMid * 0.85);
    const bHi = baselineRange ? baselineRange[1] : Math.round(baselineMid * 1.15);

    const dLo = roundBallpark(tLo - bLo);
    const dHi = roundBallpark(tHi - bHi);
    const lo = Math.min(dLo, dHi);
    const hi = Math.max(dLo, dHi);

    if (lo === 0 && hi === 0) return 'Same ballpark (€0)';
    if (lo >= 0 && hi >= 0) {
        return formatEuroRange([lo, hi], targetMid - baselineMid, { compact, prefix: '+' });
    }
    if (lo < 0 && hi <= 0) {
        return formatEuroRange([Math.abs(hi), Math.abs(lo)], Math.abs(targetMid - baselineMid), {
            compact,
            prefix: '-',
        });
    }
    return `${formatBallparkSingle(lo, compact)} to +${formatBallparkSingle(hi, compact)}`;
}
