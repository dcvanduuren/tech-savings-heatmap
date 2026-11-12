import { useState, useMemo } from 'react';
import { CityData, getMacroRegion, MacroRegion } from '../types/city';

export type MacroRegionKey = Exclude<MacroRegion, 'all'>;

export function createDefaultIncludedRegions(
    homeMacro: MacroRegionKey = 'europe'
): Record<MacroRegionKey, boolean> {
    return {
        europe: homeMacro === 'europe',
        north_america: homeMacro === 'north_america',
        asia_pacific: homeMacro === 'asia_pacific',
        middle_east_eurasia: homeMacro === 'middle_east_eurasia',
        latin_america: homeMacro === 'latin_america',
        africa: homeMacro === 'africa',
    };
}

export const DEFAULT_INCLUDED_REGIONS: Record<MacroRegionKey, boolean> = {
    europe: true,
    north_america: false,
    asia_pacific: false,
    middle_east_eurasia: false,
    latin_america: false,
    africa: false,
};

export type FilterState = {
    includedRegions: Record<MacroRegionKey, boolean>;
    includeGlobalSleepers: boolean;
    onlyUnderdogs: string;
    minNet: string;
    maxNet: string;
    minRent: string;
    maxRent: string;
    minLiving: string;
    maxLiving: string;
    minKept: string;
    maxKept: string;
    minSunshine: string;
};

/**
 * useMapScale Hook
 *
 * Takes adjustedCities and active filters to calculate the resulting visible subset.
 * Dynamically computes minSavings and maxSavings bounds specifically for the visible elements,
 * enabling seamless Relative Color Scaling visually on the heatmap.
 *
 * Default configuration focuses on the user's Home Continent + Global Sleeper Underdogs,
 * preventing mega-salary regions (like US tech hubs) from washing out European/regional contrast.
 */
export function useMapScale(
    adjustedCities: CityData[],
    isNomadMode: boolean,
    arbitrageMode: 'work' | 'home',
    roleKey: string,
    initialHomeRegion: MacroRegionKey = 'europe'
) {
    const [filters, setFilters] = useState<FilterState>(() => ({
        includedRegions: createDefaultIncludedRegions(initialHomeRegion),
        includeGlobalSleepers: true,
        onlyUnderdogs: '',
        minNet: '',
        maxNet: '',
        minRent: '',
        maxRent: '',
        minLiving: '',
        maxLiving: '',
        minKept: '',
        maxKept: '',
        minSunshine: '',
    }));

    const { minSavings, maxSavings, visibleCities, clickableCities, scopedCities } = useMemo(() => {
        const isSunshineFilterActive = isNomadMode && arbitrageMode === 'work' && filters.minSunshine !== '';

        const anyRegionSelected = Object.values(filters.includedRegions).some(Boolean);

        const passesNumericFilters = (city: CityData) => {
            return (
                (filters.minNet === '' || city.salaryNet[roleKey] >= Number(filters.minNet)) &&
                (filters.maxNet === '' || city.salaryNet[roleKey] <= Number(filters.maxNet)) &&
                (filters.minRent === '' || city.rent >= Number(filters.minRent)) &&
                (filters.maxRent === '' || city.rent <= Number(filters.maxRent)) &&
                (filters.minLiving === '' || city.living >= Number(filters.minLiving)) &&
                (filters.maxLiving === '' || city.living <= Number(filters.maxLiving)) &&
                (filters.minKept === '' || city.savings[roleKey] >= Number(filters.minKept)) &&
                (filters.maxKept === '' || city.savings[roleKey] <= Number(filters.maxKept)) &&
                (!isSunshineFilterActive || city.sunshine >= Number(filters.minSunshine))
            );
        };

        // 1. Hubs in the active region selection (before sleeper filter) form the current selection pool
        const activePool = adjustedCities.filter((city) => {
            if (!passesNumericFilters(city)) return false;
            const macro = getMacroRegion(city.region);
            return anyRegionSelected && !!filters.includedRegions[macro];
        });

        // 2. Exclude top net-income hubs from the sleeper candidates:
        //    "No one sleeps on cities where the income is so high" (e.g. Zurich, Geneva, US mega-comp).
        //    We exclude hubs in the top 20% by net pay within the active selection (or with senior net > €8,000/mo),
        //    focusing sleeper recognition purely on under-the-radar hubs where modest/normal salaries deliver
        //    enormous local lifestyle leverage.
        const sortedByNet = [...activePool].sort(
            (a, b) => (b.salaryNet[roleKey] ?? 0) - (a.salaryNet[roleKey] ?? 0)
        );
        const topIncomeCutoffCount = Math.max(1, Math.round(sortedByNet.length * 0.20));
        const highIncomeNames = new Set(
            sortedByNet.slice(0, topIncomeCutoffCount).map((c) => c.name)
        );

        const candidateSleepers = activePool.filter((city) => {
            if (highIncomeNames.has(city.name)) return false;
            // Also absolute threshold safety: net earnings over €8,000/mo are never "slept on"
            if ((city.salaryNet[roleKey] ?? 0) > 8000) return false;
            return true;
        });

        // 3. Dynamically select the top ~13% (10–15%) of the current selection of hubs
        //    ranked purely by the precalculated `purchasingPower` matrix:
        const sleeperQuota =
            activePool.length > 0 ? Math.max(1, Math.round(activePool.length * 0.13)) : 0;

        const topSleeperNames = new Set(
            [...candidateSleepers]
                .sort((a, b) => (b.purchasingPower[roleKey] ?? 0) - (a.purchasingPower[roleKey] ?? 0))
                .slice(0, sleeperQuota)
                .map((c) => c.name)
        );

        // 4. Tag cities dynamically with `isUnderdog` for the current selection
        const citiesWithDynamicSleepers = adjustedCities.map((city) => {
            const isDynamicSleeper = topSleeperNames.has(city.name);
            if (Boolean(city.isUnderdog) === isDynamicSleeper) return city;
            return {
                ...city,
                isUnderdog: isDynamicSleeper,
            };
        });

        // 4. All cities on the planet that pass numeric/sleeper filters remain clickable on the globe
        const allClickable = citiesWithDynamicSleepers.filter((city) => {
            if (!passesNumericFilters(city)) return false;
            if (filters.onlyUnderdogs === 'true') {
                return !!city.isUnderdog;
            }
            return true;
        });

        // 5. Cities in the active continent scope receive the glowing orbs & calibrate the relative Kept scale
        const glowingCities = allClickable.filter((city) => {
            const macro = getMacroRegion(city.region);
            return anyRegionSelected && !!filters.includedRegions[macro];
        });

        let min = Infinity;
        let max = -Infinity;

        for (const city of glowingCities) {
            if (city.savings[roleKey] < min) min = city.savings[roleKey];
            if (city.savings[roleKey] > max) max = city.savings[roleKey];
        }

        return {
            minSavings: min === Infinity ? 0 : min,
            maxSavings: max === -Infinity ? 0 : max,
            visibleCities: glowingCities,
            clickableCities: allClickable,
            scopedCities: citiesWithDynamicSleepers,
        };
    }, [adjustedCities, filters, isNomadMode, arbitrageMode, roleKey]);

    const updateFilter = (key: keyof FilterState, value: string | boolean) => {
        setFilters((prev) => ({ ...prev, [key]: value }));
    };

    const toggleRegion = (region: MacroRegionKey) => {
        setFilters((prev) => ({
            ...prev,
            includedRegions: {
                ...prev.includedRegions,
                [region]: !prev.includedRegions[region],
            },
        }));
    };

    const toggleGlobalSleepers = () => {
        setFilters((prev) => ({
            ...prev,
            includeGlobalSleepers: !prev.includeGlobalSleepers,
        }));
    };

    const setHomeContinent = (macro: MacroRegionKey) => {
        setFilters((prev) => ({
            ...prev,
            includedRegions: createDefaultIncludedRegions(macro),
            includeGlobalSleepers: true,
        }));
    };

    const setAllRegions = (included: boolean) => {
        setFilters((prev) => ({
            ...prev,
            includedRegions: {
                europe: included,
                north_america: included,
                asia_pacific: included,
                middle_east_eurasia: included,
                latin_america: included,
                africa: included,
            },
        }));
    };

    const setRegionPreset = (preset: 'europe_only' | 'worldwide' | 'no_north_america') => {
        if (preset === 'europe_only') {
            setFilters((prev) => ({
                ...prev,
                includedRegions: {
                    europe: true,
                    north_america: false,
                    asia_pacific: false,
                    middle_east_eurasia: false,
                    latin_america: false,
                    africa: false,
                },
                includeGlobalSleepers: true,
            }));
        } else if (preset === 'no_north_america') {
            setFilters((prev) => ({
                ...prev,
                includedRegions: {
                    europe: true,
                    north_america: false,
                    asia_pacific: true,
                    middle_east_eurasia: true,
                    latin_america: true,
                    africa: true,
                },
                includeGlobalSleepers: true,
            }));
        } else {
            // worldwide
            setFilters((prev) => ({
                ...prev,
                includedRegions: {
                    europe: true,
                    north_america: true,
                    asia_pacific: true,
                    middle_east_eurasia: true,
                    latin_america: true,
                    africa: true,
                },
                includeGlobalSleepers: true,
            }));
        }
    };

    const clearFilters = (homeMacro: MacroRegionKey = initialHomeRegion) => {
        setFilters({
            includedRegions: createDefaultIncludedRegions(homeMacro),
            includeGlobalSleepers: true,
            onlyUnderdogs: '',
            minNet: '',
            maxNet: '',
            minRent: '',
            maxRent: '',
            minLiving: '',
            maxLiving: '',
            minKept: '',
            maxKept: '',
            minSunshine: '',
        });
    };

    return {
        filters,
        setFilters,
        updateFilter,
        toggleRegion,
        toggleGlobalSleepers,
        setHomeContinent,
        setAllRegions,
        setRegionPreset,
        clearFilters,
        minSavings,
        maxSavings,
        visibleCities,
        clickableCities,
        scopedCities,
    };
}
