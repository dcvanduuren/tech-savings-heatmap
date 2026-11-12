"use client";

import { useCallback, useEffect, useMemo, useState, useRef, memo } from 'react';
import { getDistance } from '../../utils/geometry';
import { useArbitrage } from '../../hooks/useArbitrage';
import { useMapScale, FilterState, MacroRegionKey } from '../../hooks/useMapScale';
import { formatEuroRange, roundBallpark } from '../../utils/formatRange';

import { EarthGlobe } from './EarthGlobe';
import { FiltersWindow } from '../filters/FiltersWindow';
import { NomadPanel } from '../nomad/NomadPanel';
import { ArbitrageModal } from '../nomad/ArbitrageModal';
import { Accordion } from '../ui/Accordion';
import { GlassSelect } from '../ui/GlassSelect';
import { GlassCitySelect } from '../ui/GlassCitySelect';
import {
  CityData,
  UserProfile,
  RoleId,
  LevelId,
  HouseholdStatus,
  LifestyleMode,
  LIFESTYLE_LABELS,
  MACRO_REGION_LABELS,
  MAP_SESSION_STORAGE_KEY,
  getMacroRegion,
} from '../../types/city';
import { buildEuropeCities, getCityProfile, computeKeptRange } from '../../data/europeCities';
import { calculateTax } from '../../data/taxRules';

const EUROPE_CENTER = { lng: 11.5, lat: 49.5 };

type MapViewProps = {
  initialCities: CityData[];
  isOnboarded?: boolean;
  userProfile?: UserProfile | null;
  launchMode?: 'fresh' | 'resume';
  launchVersion?: number;
  onUpdateProfile?: (profile: UserProfile) => void;
  onResetProfile?: () => void;
  entryCityQuery?: string;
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
  const [activeCenter, setActiveCenter] = useState<{ lng: number; lat: number } | undefined>(entryCenter);
  const [selectedCity, setSelectedCity] = useState<CityData | null>(null);
  const [isMenuOpen, setIsMenuOpen] = useState(true);
  const [isFiltersOpen, setIsFiltersOpen] = useState(false);
  const [isGlobeReady, setIsGlobeReady] = useState(false);

  const handleGlobeReady = useCallback(() => {
    setIsGlobeReady(true);
  }, []);

  // --- GLOBAL ROLE & TAX STATE ---
  const [selectedRole, setSelectedRole] = useState<string>(userProfile?.role ?? 'software_engineer');
  const [selectedLevel, setSelectedLevel] = useState<string>(userProfile?.level ?? 'senior');
  const [household, setHousehold] = useState<HouseholdStatus>(userProfile?.household ?? 'single');
  const [lifestyle, setLifestyle] = useState<LifestyleMode>(userProfile?.lifestyle ?? 'citizen');
  const [applyExpatPerk, setApplyExpatPerk] = useState<boolean>(userProfile?.applyExpatPerk ?? false);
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
        role: (patch.role ?? (selectedRole === 'average' ? 'software_engineer' : selectedRole)) as RoleId,
        level: (patch.level ?? (selectedLevel === 'average' ? 'senior' : selectedLevel)) as LevelId,
        baselineCity:
          patch.baselineCity !== undefined ? patch.baselineCity : (userProfile?.baselineCity ?? 'Amsterdam'),
        household: patch.household ?? household,
        lifestyle: patch.lifestyle ?? lifestyle,
        applyExpatPerk: patch.applyExpatPerk ?? applyExpatPerk,
        customGrossAnnual:
          patch.customGrossAnnual !== undefined ? patch.customGrossAnnual : customGrossAnnual,
      };
      onUpdateProfile(next);
    },
    [onUpdateProfile, selectedRole, selectedLevel, userProfile, household, lifestyle, applyExpatPerk, customGrossAnnual]
  );

  // Dynamically recompute city dataset when lifestyle, household status, expat perks, or custom baseline salary change
  const computedCities = useMemo(() => {
    let base: CityData[];
    if (!applyExpatPerk && household === 'single' && lifestyle === 'citizen') {
      base = initialCities;
    } else {
      base = buildEuropeCities({ applyExpatPerk, householdStatus: household, lifestyle });
    }

    if (customGrossAnnual && customGrossAnnual > 0 && userProfile?.baselineCity) {
      const profile = getCityProfile(userProfile.baselineCity);
      if (profile) {
        const grossLo = customGrossAnnual * 0.92;
        const grossHi = customGrossAnnual * 1.08;
        const taxMid = calculateTax(customGrossAnnual, profile.countryCode, applyExpatPerk, household, {
          region: profile.taxRegion,
        });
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
  }, [initialCities, applyExpatPerk, household, lifestyle, customGrossAnnual, userProfile?.baselineCity, roleKey]);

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
  } = useMapScale(adjustedCities, isNomadMode, arbitrageMode, roleKey, homeMacroRegion);

  // Handle "Resume" vs "Start Over" launch modes from HorizonWelcome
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
          if (saved.activeCenter && typeof saved.activeCenter.lng === 'number' && typeof saved.activeCenter.lat === 'number') {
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
      // Starting over fresh from the main center option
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
        setActiveCenter(EUROPE_CENTER);
      }
    }
  }, [
    launchVersion,
    launchMode,
    homeMacroRegion,
    clearFilters,
    setFilters,
    setIsNomadMode,
    setArbitrageMode,
    setArbitrationCityId,
    adjustedCities,
    initialCities,
    userProfile?.baselineCity,
  ]);

  // Persist active map session state so "Resume" restores where the user last left off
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

  const handleSetRegionPreset = useCallback(
    (preset: 'europe_only' | 'worldwide' | 'no_north_america') => {
      setRegionPreset(preset);
      if (preset === 'europe_only' || preset === 'no_north_america') {
        setActiveCenter(EUROPE_CENTER);
      }
    },
    [setRegionPreset]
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

  const sortedAllCities = useMemo(() => {
    return [...initialCities].sort((a, b) => a.name.localeCompare(b.name));
  }, [initialCities]);

  const scopeSummaryText = useMemo(() => {
    const activeRegionKeys = (Object.keys(filters.includedRegions) as MacroRegionKey[]).filter(
      (k) => filters.includedRegions[k]
    );
    if (activeRegionKeys.length === 6) {
      return `Worldwide Glow (${visibleCities.length} hubs)`;
    }
    if (activeRegionKeys.length === 1) {
      const singleLabel = MACRO_REGION_LABELS[activeRegionKeys[0]];
      return `${singleLabel} Glow (${visibleCities.length}) · ${clickableCities.length} Clickable`;
    }
    if (activeRegionKeys.length === 0) {
      return `No Active Glow · ${clickableCities.length} Clickable`;
    }
    return `${activeRegionKeys.length} Continents Glow (${visibleCities.length}) · ${clickableCities.length} Clickable`;
  }, [filters.includedRegions, visibleCities.length, clickableCities.length]);

  const activeLifestyleMeta = LIFESTYLE_LABELS[lifestyle] ?? LIFESTYLE_LABELS.citizen;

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

      {/* --- FLOATING MENU TOGGLE BUTTON (Atlas Glassmorphism) --- */}
      {isOnboarded && (
        <div
          className={`absolute top-8 right-8 z-40 flex items-center transition-all duration-300 ${
            isMenuOpen ? 'opacity-0 pointer-events-none scale-90' : 'opacity-100 scale-100'
          }`}
        >
          <button
            type="button"
            onClick={() => setIsMenuOpen(true)}
            className="p-3 rounded-2xl bg-slate-950/25 backdrop-blur-md border border-white/[0.12] shadow-[0_16px_40px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.14)] text-white/90 hover:border-white/30 hover:bg-white/[0.08] hover:text-white transition-all cursor-pointer"
            title="Open Parameters"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <line x1="3" y1="12" x2="21" y2="12"></line>
              <line x1="3" y1="6" x2="21" y2="6"></line>
              <line x1="3" y1="18" x2="21" y2="18"></line>
            </svg>
          </button>
        </div>
      )}

      {/* --- ATLAS GLOBAL OS INSPIRED RIGHT GLASS LEDGER --- */}
      {isOnboarded && (
        <div
          className={`absolute top-8 right-8 bottom-8 w-84 z-40 flex flex-col gap-5 rounded-3xl bg-slate-950/25 backdrop-blur-md border border-white/[0.12] text-white shadow-[0_24px_80px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.14)] pointer-events-auto overflow-y-auto custom-scrollbar p-6 transition-all duration-300 origin-right ${
            isMenuOpen ? 'translate-x-0 opacity-100 scale-100' : 'translate-x-12 opacity-0 pointer-events-none scale-95'
          }`}
        >
          {/* Header Row */}
          <div className="flex justify-between items-center pb-2 border-b border-white/[0.08]">
            <span className="text-[11px] font-medium uppercase tracking-[0.22em] text-white/60">
              Parameters ({visibleCities.length} Hubs)
            </span>
            <button
              type="button"
              onClick={() => {
                setIsMenuOpen(false);
                setIsFiltersOpen(false);
              }}
              className="text-[11px] font-medium text-white/50 hover:text-white transition-colors cursor-pointer"
            >
              Hide
            </button>
          </div>

          {/* Atlas-style Glass Rows for Core Configuration */}
          <div className="space-y-2.5">
            {/* Area Scope Window Trigger — Primary Scope at the Top */}
            <button
              type="button"
              onClick={() => setIsFiltersOpen((prev) => !prev)}
              className={`w-full rounded-2xl border px-4 py-2.5 flex items-center justify-between gap-3 transition-all cursor-pointer text-left group shadow-sm ${
                isFiltersOpen
                  ? 'bg-blue-400/20 border-blue-300/40 text-blue-100 shadow-[0_0_20px_rgba(147,197,253,0.22)]'
                  : 'bg-white/[0.035] hover:bg-white/[0.07] border-white/10 text-white'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <span className="text-sm shrink-0">🌐</span>
                <span className="text-xs font-semibold text-white group-hover:text-blue-100 transition-colors">
                  Area Scope
                </span>
              </div>
              <span className="text-[11px] font-medium text-blue-200 shrink-0">
                {isFiltersOpen ? 'Opened' : 'Configure →'}
              </span>
            </button>

            {/* Baseline Hub Row */}
            <div className="rounded-2xl bg-white/[0.025] border border-white/[0.08] px-4 py-2.5 flex items-center justify-between gap-3">
              <span className="text-[11px] uppercase tracking-wider text-white/55 shrink-0">Baseline</span>
              <GlassCitySelect
                value={baselineCity?.name ?? ''}
                onChange={(nextName) => {
                  const match = initialCities.find((c) => c.name === nextName);
                  if (match) {
                    setActiveCenter({ lng: match.lng, lat: match.lat });
                    emitProfileChange({ baselineCity: match.name });
                  }
                }}
                cities={initialCities}
                allowGlobal={false}
                variant="row"
                align="right"
                menuWidth={300}
                ariaLabel="Baseline city"
              />
            </div>

            {/* Role Row */}
            <div className="rounded-2xl bg-white/[0.025] border border-white/[0.08] px-4 py-2.5 flex items-center justify-between gap-3">
              <span className="text-[11px] uppercase tracking-wider text-white/55 shrink-0">Role</span>
              <GlassSelect
                value={selectedRole}
                onChange={(val) => {
                  setSelectedRole(val);
                  if (val !== 'average') emitProfileChange({ role: val as RoleId });
                }}
                options={[
                  { value: 'average', label: 'Average Role' },
                  { value: 'software_engineer', label: 'Software Engineer' },
                  { value: 'data_scientist', label: 'Data Scientist' },
                  { value: 'product_manager', label: 'Product Manager' },
                  { value: 'product_designer', label: 'Product Designer' },
                  { value: 'devops_engineer', label: 'DevOps / Platform' },
                ]}
                variant="row"
                align="right"
                menuWidth={220}
                ariaLabel="Tech role"
              />
            </div>

            {/* Experience Row */}
            <div className="rounded-2xl bg-white/[0.025] border border-white/[0.08] px-4 py-2.5 flex items-center justify-between gap-3">
              <span className="text-[11px] uppercase tracking-wider text-white/55 shrink-0">Seniority</span>
              <GlassSelect
                value={selectedLevel}
                onChange={(val) => {
                  setSelectedLevel(val);
                  if (val !== 'average') emitProfileChange({ level: val as LevelId });
                }}
                options={[
                  { value: 'average', label: 'Average Level' },
                  { value: 'junior', label: 'Junior (0–2y)' },
                  { value: 'mid', label: 'Mid-Level (3–5y)' },
                  { value: 'senior', label: 'Senior (6+y)' },
                  { value: 'lead', label: 'Lead / Staff (8+y)' },
                ]}
                variant="row"
                align="right"
                menuWidth={200}
                ariaLabel="Seniority level"
              />
            </div>
          </div>

          {/* Top Keeping Hubs — Atlas Global OS Stack Style (Ballpark Ranges) */}
          <div className="space-y-2 pt-1">
            <div className="flex items-center justify-between px-1">
              <span className="text-[10px] font-medium uppercase tracking-[0.2em] text-white/45">
                Highest Monthly Kept
              </span>
              <button
                type="button"
                onClick={() =>
                  handleUpdateFilter(
                    'onlyUnderdogs',
                    filters.onlyUnderdogs === 'true' ? '' : 'true'
                  )
                }
                className={`text-[10px] font-medium transition-colors cursor-pointer ${
                  filters.onlyUnderdogs === 'true'
                    ? 'text-blue-200 underline'
                    : 'text-white/45 hover:text-white/80'
                }`}
              >
                {filters.onlyUnderdogs === 'true' ? '★ Underdogs Only' : 'Show Underdogs'}
              </button>
            </div>
            {topCities.map((city) => {
              const kept = city.savings[roleKey] ?? 0;
              const keptBand = city.savingsRange?.[roleKey];
              const isSelected = selectedCity?.name === city.name;
              return (
                <button
                  key={city.name}
                  type="button"
                  onClick={() => {
                    setSelectedCity(city);
                    setActiveCenter({ lng: city.lng, lat: city.lat });
                  }}
                  className={`w-full rounded-2xl border px-4 py-3 flex items-center justify-between transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-white/[0.12] border-white/30 shadow-[0_0_25px_rgba(191,219,254,0.2)]'
                      : 'bg-white/[0.03] border-white/[0.08] hover:bg-white/[0.07] hover:border-white/20'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="h-2 w-2 flex-shrink-0 rounded-full bg-blue-200 shadow-[0_0_10px_rgba(191,219,254,0.9)]" />
                    <span className="text-xs font-medium text-white truncate">
                      {city.name}{' '}
                      <span className="text-white/45 text-[10px]">({city.countryCode})</span>
                    </span>
                  </div>
                  <span className="font-mono text-xs font-semibold text-blue-100 flex-shrink-0 ml-2">
                    {formatEuroRange(keptBand, kept, { compact: true })}/mo
                  </span>
                </button>
              );
            })}
          </div>

          {/* Lifestyle & Household Profile */}
          <div className="space-y-3 pt-1">
            <Accordion title="Lifestyle &amp; Household" defaultOpen={true}>
              <div className="space-y-3.5">
                {/* Lifestyle Segmented Control */}
                <div>
                  <div className="flex justify-between items-center mb-1.5 px-0.5">
                    <label className="text-[10px] font-medium uppercase tracking-[0.18em] text-white/45">
                      Lifestyle Profile
                    </label>
                    <span className="text-[10px] font-mono text-blue-200/80">
                      {lifestyle === 'monk'
                        ? '-25% living · outer rent'
                        : lifestyle === 'baller'
                        ? '+40% living · prime central'
                        : 'standard benchmark'}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-white/[0.03] border border-white/[0.08]">
                    {(['monk', 'citizen', 'baller'] as const).map((mode) => {
                      const isActive = lifestyle === mode;
                      const meta = LIFESTYLE_LABELS[mode];
                      return (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => {
                            setLifestyle(mode);
                            emitProfileChange({ lifestyle: mode });
                          }}
                          className={`rounded-xl py-2 px-1 text-center transition-all cursor-pointer group ${
                            isActive
                              ? 'bg-blue-400/20 border border-blue-300/40 text-blue-100 shadow-[0_0_15px_rgba(147,197,253,0.25)]'
                              : 'text-white/60 hover:text-white hover:bg-white/[0.04]'
                          }`}
                        >
                          <span
                            className={`inline-flex items-center justify-center w-7 h-7 rounded-xl mx-auto mb-1 transition-all ${
                              isActive
                                ? 'bg-blue-400/25 border border-blue-300/40 text-sm shadow-[0_0_10px_rgba(147,197,253,0.35)] scale-105'
                                : 'bg-white/[0.04] border border-white/[0.06] text-xs opacity-75 group-hover:opacity-100 group-hover:scale-105'
                            }`}
                          >
                            {meta.icon}
                          </span>
                          <span className="block text-[10px] font-semibold leading-tight">
                            {meta.title}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[10px] text-white/40 mt-1.5 px-1 leading-relaxed">
                    {activeLifestyleMeta.subtitle}
                  </p>
                </div>

                {/* Household Status */}
                <div className="pt-2 border-t border-white/[0.06]">
                  <label className="block text-[10px] font-medium uppercase tracking-[0.18em] text-white/45 mb-1.5 px-0.5">
                    Household Situation
                  </label>
                  <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-white/[0.03] border border-white/[0.08]">
                    {(
                      [
                        ['single', 'Single'],
                        ['married', 'Couple'],
                        ['married_kids', 'Family (2k)'],
                      ] as const
                    ).map(([status, label]) => (
                      <button
                        key={status}
                        type="button"
                        onClick={() => {
                          setHousehold(status);
                          emitProfileChange({ household: status });
                        }}
                        className={`py-1.5 text-center text-[10px] font-medium rounded-lg transition-colors cursor-pointer ${
                          household === status
                            ? 'bg-white/20 text-white font-semibold shadow-sm'
                            : 'text-white/50 hover:text-white'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Expat Perks Toggle */}
                <div className="flex items-center justify-between pt-2 border-t border-white/[0.06] px-0.5">
                  <div>
                    <span className="block text-xs font-medium text-white">Expat Tax Perks</span>
                    <span className="block text-[10px] text-white/45">
                      30% ruling, Beckham, IFICI…
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const next = !applyExpatPerk;
                      setApplyExpatPerk(next);
                      emitProfileChange({ applyExpatPerk: next });
                    }}
                    className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors cursor-pointer ${
                      applyExpatPerk
                        ? 'bg-blue-400 shadow-[0_0_12px_rgba(147,197,253,0.5)]'
                        : 'bg-white/15'
                    }`}
                  >
                    <span
                      className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                        applyExpatPerk ? 'translate-x-4' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
              </div>
            </Accordion>

            <Accordion title="Nomad Arbitrage">
              <NomadPanel
                cities={computedCities}
                roleKey={roleKey}
                isNomadMode={isNomadMode}
                setIsNomadMode={setIsNomadMode}
                arbitrageMode={arbitrageMode}
                setArbitrageMode={setArbitrageMode}
                arbitrationCityId={arbitrationCityId}
                setArbitrationCityId={setArbitrationCityId}
              />
            </Accordion>
          </div>

          {/* Footer Links */}
          <div className="mt-auto pt-4 flex justify-between items-center border-t border-white/[0.08] text-[11px] text-white/50">
            <button
              type="button"
              onClick={onOpenAbout}
              className="hover:text-white transition-colors cursor-pointer"
            >
              About &amp; Methodology
            </button>
            <span className="text-[10px] text-white/35">{visibleCities.length} Hubs Visible</span>
          </div>
        </div>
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
        toggleGlobalSleepers={toggleGlobalSleepers}
        onResetToHomeContinent={() => setHomeContinent(homeMacroRegion)}
        onSetAllRegions={setAllRegions}
        homeContinentName={MACRO_REGION_LABELS[homeMacroRegion]}
        setRegionPreset={handleSetRegionPreset}
        clearFilters={() => clearFilters(homeMacroRegion)}
        visibleCount={visibleCities.length}
        totalCount={adjustedCities.length}
        isNomadMode={isNomadMode}
        arbitrageMode={arbitrageMode}
        household={household}
        onHouseholdChange={(nextHousehold) => {
          setHousehold(nextHousehold);
          emitProfileChange({ household: nextHousehold });
        }}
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
