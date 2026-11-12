/**
 * Procedurally generates an ultra-dense, 22-stop Gaussian radial gradient.
 * Uses a C-infinity continuous decay curve e^(-4.2*t^2)*(1-t^1.8) so no discrete
 * concentric rings, bands, or layers are visually perceptible.
 */
export function createDenseGaussianGradient(
    peakAlpha: number,
    coreLightness: number,
    sat: number,
    isAnchor = false
): string {
    const stops: string[] = [];
    const stopPercents = [
        0, 3, 6, 9, 12, 16, 20, 24, 28, 33, 38, 44, 50, 56, 62, 68, 74, 80, 86, 91, 96, 100,
    ];

    for (const p of stopPercents) {
        const t = p / 100;
        // Asymptotic Gaussian decay with zero derivative at both center (t=0) and perimeter (t=1)
        const decay = Math.exp(-4.2 * t * t) * Math.max(0, 1 - Math.pow(t, 1.8));
        const alpha = +(peakAlpha * decay).toFixed(4);

        if (isAnchor) {
            stops.push(`rgba(235, 245, 255, ${alpha}) ${p}%`);
        } else {
            const h = Math.round(208 + t * 16); // 208 (cyan-white) -> 224 (deep celestial navy)
            const s = Math.round(sat - t * 10);
            const l = Math.round(44 + (coreLightness - 44) * Math.pow(1 - t, 1.35));
            stops.push(`hsla(${h}, ${s}%, ${l}%, ${alpha}) ${p}%`);
        }
    }

    return `radial-gradient(circle closest-side, ${stops.join(', ')})`;
}

// --- Inverted S-Curve Modulation Constants ---
// c = 0.07 gently modulates rank percentile with +c*sin(2*pi*p), bending slightly towards linear.
// P0 = 0.58 shifts the center of the curve to the right so bottom percentages stay darker and cleaner,
// while the top tier remains at full brilliance.
const INVERTED_S_AMPLITUDE = 0.07;
const CURVE_CENTER_P0 = 0.58;
const CURVE_GAMMA = Math.log(0.5) / Math.log(CURVE_CENTER_P0); // ~1.272

// --- COLOR: Inverted S-Curve Relative Kept Scale for Active Region Scope ---
export function getDynamicColors(
    savings: number,
    minSavings: number,
    maxSavings: number,
    visibleCount: number,
    rankRatio?: number // Optional 0..1 percentile rank (0 = lowest savings city, 1 = highest savings city)
) {
    const range = maxSavings - minSavings;
    let linearRatio = 0.5;

    if (range > 0) {
        linearRatio = Math.max(0, Math.min(1, (savings - minSavings) / range));
    } else if (visibleCount === 1) {
        linearRatio = 1;
    }

    const p = rankRatio !== undefined ? Math.max(0, Math.min(1, rankRatio)) : linearRatio;

    // Shift the center to the right (P0 = 0.58) so lower percentiles receive less light
    // while the upper tier stays untouched
    const pShifted = Math.pow(p, CURVE_GAMMA);

    // Inverted S-Curve: P_shifted + c * sin(2 * pi * P_shifted)
    const sInv = Math.max(0, Math.min(1, pShifted + INVERTED_S_AMPLITUDE * Math.sin(2 * Math.PI * pShifted)));

    // Combined with economic factor so true monetary kings (e.g. Zurich, Geneva) command the highest tier
    const economicBoost = 0.72 + 0.28 * Math.pow(linearRatio, 0.75);
    const intensity = Math.max(0, Math.min(1, sInv * economicBoost));

    const hue = 212;
    // Core dot saturation & lightness: crisp steel-blue for modest cities, rising to refined celestial blue-white at top
    const sat = Math.round(58 + sInv * 42); // 58% -> 100%
    const lit = Math.round(52 + Math.pow(sInv, 1.2) * 36); // 52% -> 88%

    // Halo peak alpha: continuous ramp up to 0.76 (~14% calmer profile)
    const peakAlpha = +(intensity * 0.76).toFixed(3);
    const coreLightness = Math.round(58 + intensity * 30); // 58% -> 88%

    const glow =
        peakAlpha >= 0.015 ? createDenseGaussianGradient(peakAlpha, coreLightness, sat) : 'none';

    // Halo size multiplier: 0.22x at tail, smoothly expanding up to 1.40x for top beacons
    const glowMultiplier = +(0.22 + intensity * 1.18).toFixed(3);

    const coreSizePx = 6;

    const isTopTier = intensity >= 0.72;
    const coreShadow = isTopTier
        ? `0 0 5px rgba(255, 255, 255, 0.80), 0 0 13px rgba(191, 219, 254, 0.68), 0 0 24px rgba(96, 165, 250, 0.45)`
        : intensity >= 0.12
        ? `0 0 5px rgba(147, 197, 253, ${(0.22 + intensity * 0.42).toFixed(2)}), 0 0 10px rgba(96, 165, 250, ${(0.10 + intensity * 0.26).toFixed(2)})`
        : `0 0 3px rgba(147, 197, 253, 0.25)`;

    return {
        core: `hsl(${hue}, ${sat}%, ${lit}%)`,
        glow,
        glowMultiplier,
        coreSizePx,
        coreShadow,
        ratio: sInv,
        isTopTier,
    };
}
