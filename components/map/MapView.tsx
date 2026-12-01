'use client';

import { useCallback, useEffect, useMemo, useState, useRef, memo } from 'react';
import { getDistance } from '@/utils/geometry';
import { useArbitrage } from '@/hooks/useArbitrage';
import { useMapScale, FilterState, MacroRegionKey } from '@/hooks/useMapScale';
import { useMapSession } from '@/hooks/useMapSession';
import { roundBallpark } from '@/utils/formatRange';

import { EarthGlobe } from './EarthGlobe';
import { ControlLedger } from './ControlLedger';
import { FiltersWindow } from '@/components/filters/FiltersWindow';
import { ArbitrageModal } from '@/components/nomad/ArbitrageModal';
import {
  CityData,
  UserProfile,
  RoleId,
  LevelId,
  HouseholdStatus,
  LifestyleMode,
  LIFESTYLE_LABELS,
  MACRO_REGION_LABELS,
  getMacroRegion,
} from '@/types/city';
import { buildCities, getCityProfile, computeKeptRange } from '@/data/cities';
import { calculateTax } from '@/data/tax';

const EUROPE_CENTER = { lng: 11.5, lat: 49.5 };

type MapViewProps = {
  initialCities: CityData[];
  isOnboarded?: boolean;
  userProfile?: UserProfile | null;
  launchMode?: 'fresh' | 'resume';
  launchVersion?: number;
  onUpdateProfile?: (profile: UserProfile) => void;
  initialCenter?: { lng: number; lat: number };
  onOpenAbout?: () => void;
};

const MapView = memo(function MapView({
  initialCities,
  isOnboarded = false,
  userProfile,
  launchMode = 'fresh',
  launchVersion = 0,
  onUpdateProfile,
  initialCenter: entryCenter,
  onOpenAbout,
}: MapViewProps) {
  const [activeCenter, setActiveCenter] = useState<{ lng: number; lat: number } | undefined>(
    entryCenter
  );
  const [selectedCity, setSelectedCity] = useState<CityData | null>(null);
  const [isMenuOpen, setIsMenuOpen] = useState(true);
  const [isFiltersOpen, setIsFiltersOpen] = useState(false);
  const [isGlobeReady, setIsGlobeReady] = useState(false);

  const handleGlobeReady = useCallback(() => {
    setIsGlobeReady(true);
  }, []);

  // --- GLOBAL ROLE & TAX STATE ---
  const [selectedRole, setSelectedRole] = useState<string>(
    userProfile?.role ?? 'software_engineer'
  );
  const [selectedLevel, setSelectedLevel] = useState<string>(userProfile?.level ?? 'senior');
  const [household, setHousehold] = useState<HouseholdStatus>(userProfile?.household ?? 'single');
  const [lifestyle, setLifestyle] = useState<LifestyleMode>(userProfile?.lifestyle ?? 'citizen');
  const [applyExpatPerk, setApplyExpatPerk] = useState<boolean>(
    userProfile?.applyExpatPerk ?? false
  );
  const [customGrossAnnual, setCustomGrossAnnual] = useState<number | null>(
    userProfile?.customGrossAnnual ?? null
  );

  const roleKey = `${selectedRole}_${selectedLevel}`;

  // Sync incoming userProfile from HorizonWelcome into MapView state & target center
  useEffect(() => {
    if (!userProfile) return;
    setSelectedRole(userProfile.role);
    setSelectedLevel(userProfile.level);
    setHousehold(userProfile.household);
    if (userProfile.lifestyle && LIFESTYLE_LABELS[userProfile.lifestyle]) {
      setLifestyle(userProfile.lifestyle);
    }
    setApplyExpatPerk(userProfile.applyExpatPerk);
    setCustomGrossAnnual(userProfile.customGrossAnnual ?? null);

    if (userProfile.baselineCity) {
      const match = initialCities.find((c) => c.name === userProfile.baselineCity);
      if (match) {
        setActiveCenter({ lng: match.lng, lat: match.lat });
      }
    } else {
      setActiveCenter(EUROPE_CENTER);
    }
  }, [userProfile, initialCities]);

  useEffect(() => {
    if (entryCenter) {
      setActiveCenter(entryCenter);
    }
  }, [entryCenter]);

  const emitProfileChange = useCallback(
    (patch: Partial<UserProfile>) => {
      if (!onUpdateProfile) return;
      const next: UserProfile = {
        role: (patch.role ??
          (selectedRole === 'average' ? 'software_engineer' : selectedRole)) as RoleId,
        level: (patch.level ?? (selectedLevel === 'average' ? 'senior' : selectedLevel)) as LevelId,
        baselineCity:
          patch.baselineCity !== undefined
            ? patch.baselineCity
            : (userProfile?.baselineCity ?? 'Amsterdam'),
        household: patch.household ?? household,
        lifestyle: patch.lifestyle ?? lifestyle,
        applyExpatPerk: patch.applyExpatPerk ?? applyExpatPerk,
        customGrossAnnual:
          patch.customGrossAnnual !== undefined ? patch.customGrossAnnual : customGrossAnnual,
      };
      onUpdateProfile(next);
    },
    [
      onUpdateProfile,
      selectedRole,
      selectedLevel,
      userProfile,
      household,
      lifestyle,
      applyExpatPerk,
      customGrossAnnual,
    ]
  );

  // Dynamically recompute city dataset when lifestyle, household status, expat perks, or custom baseline salary change
  const computedCities = useMemo(() => {
    let base: CityData[];
    if (!applyExpatPerk && household === 'single' && lifestyle === 'citizen') {
      base = initialCities;
    } else {
      base = buildCities({ applyExpatPerk, householdStatus: household, lifestyle });
    }

    if (customGrossAnnual && customGrossAnnual > 0 && userProfile?.baselineCity) {
      const profile = getCityProfile(userProfile.baselineCity);
      if (profile) {
        const grossLo = customGrossAnnual * 0.92;
        const grossHi = customGrossAnnual * 1.08;
        const taxMid = calculateTax(
          customGrossAnnual,
          profile.countryCode,
          applyExpatPerk,
          household,
          {
            region: profile.taxRegion,
          }
        );
        const taxLo = calculateTax(grossLo, profile.countryCode, applyExpatPerk, household, {
          region: profile.taxRegion,
        });
        const taxHi = calculateTax(grossHi, profile.countryCode, applyExpatPerk, household, {
          region: profile.taxRegion,
        });

        const monthlyGross = roundBallpark(customGrossAnnual / 12);
        const monthlyGrossBand: [number, number] = [
          roundBallpark(grossLo / 12),
          roundBallpark(grossHi / 12),
        ];
        const monthlyNetBand: [number, number] = [
          roundBallpark(taxLo.netMonthly),
          roundBallpark(taxHi.netMonthly),
        ];

        base = base.map((city) => {
          if (city.name !== profile.name) return city;
          const keptBand = computeKeptRange(monthlyNetBand, city.rentRange, city.livingRange);
          const keptMid = roundBallpark((keptBand[0] + keptBand[1]) / 2);

          const totalColMid = Math.max(1, city.rent + city.living);
          const totalColLo = Math.max(1, city.rentRange[0] + city.livingRange[0]);
          const totalColHi = Math.max(1, city.rentRange[1] + city.livingRange[1]);
          const customPpMid = Number((taxMid.netMonthly / totalColMid).toFixed(2));
          const customPpLo = Number((taxLo.netMonthly / totalColHi).toFixed(2));
          const customPpHi = Number((taxHi.netMonthly / totalColLo).toFixed(2));

          return {
            ...city,
            salaryGross: { ...city.salaryGross, [roleKey]: monthlyGross },
            salaryGrossRange: { ...city.salaryGrossRange, [roleKey]: monthlyGrossBand },
            salaryNet: { ...city.salaryNet, [roleKey]: roundBallpark(taxMid.netMonthly) },
            salaryNetRange: { ...city.salaryNetRange, [roleKey]: monthlyNetBand },
            effectiveTaxRate: { ...city.effectiveTaxRate, [roleKey]: taxMid.effectiveTaxRate },
            effectiveTaxRateRange: {
              ...city.effectiveTaxRateRange,
              [roleKey]: [
                Math.min(taxLo.effectiveTaxRate, taxHi.effectiveTaxRate),
                Math.max(taxLo.effectiveTaxRate, taxHi.effectiveTaxRate),
              ],
            },
            savings: {
              ...city.savings,
              [roleKey]: keptMid,
            },
            savingsRange: {
              ...city.savingsRange,
              [roleKey]: keptBand,
            },
            purchasingPower: {
              ...city.purchasingPower,
              [roleKey]: customPpMid,
            },
            purchasingPowerRange: {
              ...city.purchasingPowerRange,
              [roleKey]: [customPpLo, customPpHi],
            },
          };
        });
      }
    }

    return base;
  }, [
    initialCities,
    applyExpatPerk,
    household,
    lifestyle,
    customGrossAnnual,
    userProfile?.baselineCity,
    roleKey,
  ]);

  // --- CUSTOM HOOKS: Core Logic Extraction ---
  const {
    isNomadMode,
    setIsNomadMode,
    arbitrageMode,
    setArbitrageMode,
    arbitrationCityId,
    setArbitrationCityId,
    adjustedCities,
  } = useArbitrage(computedCities, roleKey);

  // Determine home macro-region from baseline city (defaulting to Europe)
  const homeMacroRegion = useMemo<MacroRegionKey>(() => {
    const baseName = userProfile?.baselineCity ?? 'Amsterdam';
    const city = initialCities.find((c) => c.name === baseName);
    return city ? getMacroRegion(city.region) : 'europe';
  }, [userProfile?.baselineCity, initialCities]);

  const {
    filters,
    setFilters,
    updateFilter: rawUpdateFilter,
    toggleRegion,
    setHomeContinent,
    setAllRegions,
    clearFilters,
    minSavings,
    maxSavings,
    visibleCities,
    clickableCities,
    scopedCities,
  } = useMapScale(adjustedCities, isNomadMode, arbitrageMode, roleKey, homeMacroRegion);

  useMapSession({
    isOnboarded,
    launchMode,
    launchVersion,
    homeMacroRegion,
    defaultCenter: EUROPE_CENTER,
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
  });

  // When baselineCity macro-region changes inside the sidebar, dynamically align home continent
  const prevBaseMacroRef = useRef<MacroRegionKey>(homeMacroRegion);
  useEffect(() => {
    if (prevBaseMacroRef.current !== homeMacroRegion) {
      prevBaseMacroRef.current = homeMacroRegion;
      if (launchMode !== 'resume') {
        setHomeContinent(homeMacroRegion);
      }
    }
  }, [homeMacroRegion, setHomeContinent, launchMode]);

  const handleUpdateFilter = useCallback(
    (key: keyof FilterState, value: string | boolean) => {
      rawUpdateFilter(key, value);
    },
    [rawUpdateFilter]
  );

  // Keep selectedCity synced if tax/role/scope parameters change while modal is open
  useEffect(() => {
    if (!selectedCity) return;
    const updated = scopedCities.find((c) => c.name === selectedCity.name);
    if (updated && updated !== selectedCity) {
      setSelectedCity(updated);
    }
  }, [scopedCities, selectedCity]);

  // --- BASELINE / ANCHOR CALCULATION ---
  const baselineCity = useMemo(() => {
    if (isNomadMode && arbitrationCityId) {
      const anchor = scopedCities.find((c) => c.name === arbitrationCityId);
      if (anchor) return anchor;
    }

    if (userProfile?.baselineCity) {
      const explicit = scopedCities.find((c) => c.name === userProfile.baselineCity);
      if (explicit) return explicit;
    }

    const center = activeCenter || EUROPE_CENTER;

    return scopedCities.reduce((closest, current) => {
      const currentDist = getDistance(center.lat, center.lng, current.lat, current.lng);
      const closestDist = getDistance(center.lat, center.lng, closest.lat, closest.lng);
      return currentDist < closestDist ? current : closest;
    }, scopedCities[0]);
  }, [activeCenter, scopedCities, isNomadMode, arbitrationCityId, userProfile?.baselineCity]);

  // Top 5 keeping cities for quick-jump pills inside the Atlas Global OS glass panel
  const topCities = useMemo(() => {
    return [...visibleCities]
      .sort((a, b) => (b.savings[roleKey] ?? 0) - (a.savings[roleKey] ?? 0))
      .slice(0, 5);
  }, [visibleCities, roleKey]);

  const handleSelectCity = useCallback((city: CityData | null) => {
    setSelectedCity(city);
    if (city) {
      setActiveCenter({ lng: city.lng, lat: city.lat });
    }
  }, []);

  return (
    <div
      className={`h-full w-full min-h-[400px] relative bg-[#030712] transition-opacity duration-1000 ease-out ${
        isGlobeReady ? 'opacity-100' : 'opacity-90'
      }`}
    >
      {/* Custom Three.js Blue Marble Earth with Natural Blue Fresnel Glow & Soft White/Blue City Halos */}
      <EarthGlobe
        cities={scopedCities}
        visibleCities={visibleCities}
        clickableCities={clickableCities}
        baselineCity={baselineCity}
        selectedCity={selectedCity}
        onSelectCity={handleSelectCity}
        isOnboarded={isOnboarded}
        targetCenter={activeCenter}
        minSavings={minSavings}
        maxSavings={maxSavings}
        roleKey={roleKey}
        isNomadMode={isNomadMode}
        arbitrationCityId={arbitrationCityId}
        onReady={handleGlobeReady}
      />

      {/* --- RIGHT GLASS LEDGER & FLOATING TOGGLE --- */}
      {isOnboarded && (
        <ControlLedger
          isMenuOpen={isMenuOpen}
          setIsMenuOpen={setIsMenuOpen}
          isFiltersOpen={isFiltersOpen}
          setIsFiltersOpen={setIsFiltersOpen}
          initialCities={initialCities}
          computedCities={computedCities}
          visibleCities={visibleCities}
          topCities={topCities}
          baselineCity={baselineCity}
          selectedCity={selectedCity}
          onSelectCity={setSelectedCity}
          onCenterChange={setActiveCenter}
          selectedRole={selectedRole}
          setSelectedRole={setSelectedRole}
          selectedLevel={selectedLevel}
          setSelectedLevel={setSelectedLevel}
          roleKey={roleKey}
          lifestyle={lifestyle}
          setLifestyle={setLifestyle}
          household={household}
          setHousehold={setHousehold}
          applyExpatPerk={applyExpatPerk}
          setApplyExpatPerk={setApplyExpatPerk}
          filters={filters}
          onUpdateFilter={handleUpdateFilter}
          isNomadMode={isNomadMode}
          setIsNomadMode={setIsNomadMode}
          arbitrageMode={arbitrageMode}
          setArbitrageMode={setArbitrageMode}
          arbitrationCityId={arbitrationCityId}
          setArbitrationCityId={setArbitrationCityId}
          onProfileChange={emitProfileChange}
          onOpenAbout={onOpenAbout}
        />
      )}

      {/* --- CITY COMPARISON & ARBITRAGE MODAL (LEFT WINDOW) --- */}
      {isOnboarded && (
        <ArbitrageModal
          isOpen={isOnboarded}
          selectedCity={selectedCity}
          setSelectedCity={handleSelectCity}
          baselineCity={baselineCity}
          isNomadMode={isNomadMode}
          arbitrageMode={arbitrageMode}
          arbitrationCityId={arbitrationCityId}
          roleKey={roleKey}
          applyExpatPerk={applyExpatPerk}
          household={household}
        />
      )}

      {/* --- DEDICATED REGIONS & FILTERS WINDOW (MIDDLE / RIGHT WINDOW) --- */}
      <FiltersWindow
        isOpen={isOnboarded && isMenuOpen && isFiltersOpen}
        onClose={() => setIsFiltersOpen(false)}
        filters={filters}
        updateFilter={handleUpdateFilter}
        toggleRegion={toggleRegion}
        onResetToHomeContinent={() => setHomeContinent(homeMacroRegion)}
        onSetAllRegions={setAllRegions}
        homeContinentName={MACRO_REGION_LABELS[homeMacroRegion]}
        clearFilters={() => clearFilters(homeMacroRegion)}
        visibleCount={visibleCities.length}
        totalCount={adjustedCities.length}
        isNomadMode={isNomadMode}
        arbitrageMode={arbitrageMode}
        applyExpatPerk={applyExpatPerk}
        onToggleExpatPerk={(nextVal) => {
          setApplyExpatPerk(nextVal);
          emitProfileChange({ applyExpatPerk: nextVal });
        }}
      />
    </div>
  );
});

export default MapView;
