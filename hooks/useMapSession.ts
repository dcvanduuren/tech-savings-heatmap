import { useEffect, useRef } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import { CityData, MAP_SESSION_STORAGE_KEY, UserProfile } from '@/types/city';
import type { FilterState, MacroRegionKey } from '@/hooks/useMapScale';

export type MapSessionParams = {
  isOnboarded: boolean;
  launchMode: 'fresh' | 'resume';
  launchVersion: number;
  homeMacroRegion: MacroRegionKey;
  defaultCenter: { lng: number; lat: number };
  userProfile?: UserProfile | null;
  initialCities: CityData[];
  adjustedCities: CityData[];
  filters: FilterState;
  setFilters: Dispatch<SetStateAction<FilterState>>;
  clearFilters: (homeMacro: MacroRegionKey) => void;
  selectedCity: CityData | null;
  setSelectedCity: (city: CityData | null) => void;
  activeCenter?: { lng: number; lat: number };
  setActiveCenter: (center: { lng: number; lat: number } | undefined) => void;
  isFiltersOpen: boolean;
  setIsFiltersOpen: (open: boolean) => void;
  isMenuOpen: boolean;
  setIsMenuOpen: (open: boolean) => void;
  isNomadMode: boolean;
  setIsNomadMode: (mode: boolean) => void;
  arbitrageMode: 'work' | 'home';
  setArbitrageMode: (mode: 'work' | 'home') => void;
  arbitrationCityId: string;
  setArbitrationCityId: (id: string) => void;
};

/**
 * Handles restoring map session state on "Resume" (or resetting on fresh launch)
 * and persisting active map session state to `localStorage`.
 */
export function useMapSession({
  isOnboarded,
  launchMode,
  launchVersion,
  homeMacroRegion,
  defaultCenter,
  userProfile,
  initialCities,
  adjustedCities,
  filters,
  setFilters,
  clearFilters,
  selectedCity,
  setSelectedCity,
  activeCenter,
  setActiveCenter,
  isFiltersOpen,
  setIsFiltersOpen,
  isMenuOpen,
  setIsMenuOpen,
  isNomadMode,
  setIsNomadMode,
  arbitrageMode,
  setArbitrageMode,
  arbitrationCityId,
  setArbitrationCityId,
}: MapSessionParams) {
  const lastHandledLaunchRef = useRef<number>(0);

  useEffect(() => {
    if (!launchVersion || launchVersion === lastHandledLaunchRef.current) return;
    lastHandledLaunchRef.current = launchVersion;

    if (launchMode === 'resume') {
      try {
        const raw = localStorage.getItem(MAP_SESSION_STORAGE_KEY);
        if (raw) {
          const saved = JSON.parse(raw);
          if (saved.filters && typeof saved.filters === 'object') {
            setFilters((prev) => ({
              ...prev,
              ...saved.filters,
              includedRegions: {
                ...prev.includedRegions,
                ...(saved.filters.includedRegions ?? {}),
              },
            }));
          }
          if (typeof saved.isFiltersOpen === 'boolean') {
            setIsFiltersOpen(saved.isFiltersOpen);
          }
          if (typeof saved.isMenuOpen === 'boolean') {
            setIsMenuOpen(saved.isMenuOpen);
          }
          if (typeof saved.isNomadMode === 'boolean') {
            setIsNomadMode(saved.isNomadMode);
          }
          if (saved.arbitrageMode === 'work' || saved.arbitrageMode === 'home') {
            setArbitrageMode(saved.arbitrageMode);
          }
          if (typeof saved.arbitrationCityId === 'string') {
            setArbitrationCityId(saved.arbitrationCityId);
          }
          if (
            saved.activeCenter &&
            typeof saved.activeCenter.lng === 'number' &&
            typeof saved.activeCenter.lat === 'number'
          ) {
            setActiveCenter(saved.activeCenter);
          }
          if (typeof saved.selectedCityName === 'string' && saved.selectedCityName) {
            const match = adjustedCities.find((c) => c.name === saved.selectedCityName);
            if (match) setSelectedCity(match);
          }
        }
      } catch {
        // Ignore malformed session state
      }
    } else {
      clearFilters(homeMacroRegion);
      setSelectedCity(null);
      setIsFiltersOpen(false);
      setIsMenuOpen(true);
      setIsNomadMode(false);
      if (userProfile?.baselineCity) {
        const match = initialCities.find((c) => c.name === userProfile.baselineCity);
        if (match) {
          setActiveCenter({ lng: match.lng, lat: match.lat });
        }
      } else {
        setActiveCenter(defaultCenter);
      }
    }
  }, [
    launchVersion,
    launchMode,
    homeMacroRegion,
    defaultCenter,
    clearFilters,
    setFilters,
    setIsFiltersOpen,
    setIsMenuOpen,
    setIsNomadMode,
    setArbitrageMode,
    setArbitrationCityId,
    setActiveCenter,
    setSelectedCity,
    adjustedCities,
    initialCities,
    userProfile?.baselineCity,
  ]);

  useEffect(() => {
    if (!isOnboarded) return;
    try {
      const payload = {
        filters,
        selectedCityName: selectedCity?.name ?? null,
        activeCenter,
        isFiltersOpen,
        isMenuOpen,
        isNomadMode,
        arbitrageMode,
        arbitrationCityId,
      };
      localStorage.setItem(MAP_SESSION_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage errors
    }
  }, [
    isOnboarded,
    filters,
    selectedCity,
    activeCenter,
    isFiltersOpen,
    isMenuOpen,
    isNomadMode,
    arbitrageMode,
    arbitrationCityId,
  ]);
}
