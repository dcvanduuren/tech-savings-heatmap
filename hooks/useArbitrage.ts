import { useState, useMemo } from 'react';
import { CityData } from '../types/city';
import { computeKeptRange } from '../data/europeCities';
import { roundBallpark } from '../utils/formatRange';

/**
 * useArbitrage Hook
 *
 * Handles 'Work' vs 'Home' baselines, Anchor City selection, and 'Composite Savings' ballpark range math.
 * Transforms the static city data into composite 'Adjusted' profiles based on the Nomad Mode setup.
 */
export function useArbitrage(initialCities: CityData[], roleKey: string) {
    const [isNomadMode, setIsNomadMode] = useState(false);
    const [arbitrageMode, setArbitrageMode] = useState<'work' | 'home'>('work');
    const [arbitrationCityId, setArbitrationCityId] = useState<string>('');

    const adjustedCities = useMemo(() => {
        if (!isNomadMode || !arbitrationCityId) {
            return initialCities;
        }

        const anchorCity = initialCities.find((c) => c.name === arbitrationCityId);
        if (!anchorCity) {
            return initialCities;
        }

        const anchorNetRange = anchorCity.salaryNetRange?.[roleKey] ?? [
            roundBallpark(anchorCity.salaryNet[roleKey] * 0.85),
            roundBallpark(anchorCity.salaryNet[roleKey] * 1.15),
        ];

        return initialCities.map((candidate) => {
            const isAnchor = candidate.name === anchorCity.name;
            const candNetRange = candidate.salaryNetRange?.[roleKey] ?? [
                roundBallpark(candidate.salaryNet[roleKey] * 0.85),
                roundBallpark(candidate.salaryNet[roleKey] * 1.15),
            ];

            if (arbitrageMode === 'work') {
                // Work Baseline (Geo-Arbitrage): Earning from Anchor, living in Candidate
                const compositeRange = computeKeptRange(
                    anchorNetRange,
                    candidate.rentRange,
                    candidate.livingRange
                );
                const compositeMid = roundBallpark((compositeRange[0] + compositeRange[1]) / 2);

                return {
                    ...candidate,
                    savings: { ...candidate.savings, [roleKey]: compositeMid },
                    savingsRange: { ...candidate.savingsRange, [roleKey]: compositeRange },
                    isArbitrageBase: isAnchor,
                };
            } else {
                // Home Baseline (Digital Nomad): Earning from Candidate, living in Anchor
                const compositeRange = computeKeptRange(
                    candNetRange,
                    anchorCity.rentRange,
                    anchorCity.livingRange
                );
                const compositeMid = roundBallpark((compositeRange[0] + compositeRange[1]) / 2);

                return {
                    ...candidate,
                    rent: anchorCity.rent,
                    rentRange: anchorCity.rentRange,
                    living: anchorCity.living,
                    livingRange: anchorCity.livingRange,
                    savings: { ...candidate.savings, [roleKey]: compositeMid },
                    savingsRange: { ...candidate.savingsRange, [roleKey]: compositeRange },
                    isArbitrageBase: isAnchor,
                };
            }
        });
    }, [initialCities, arbitrationCityId, arbitrageMode, isNomadMode, roleKey]);

    return {
        isNomadMode,
        setIsNomadMode,
        arbitrageMode,
        setArbitrageMode,
        arbitrationCityId,
        setArbitrationCityId,
        adjustedCities,
    };
}
