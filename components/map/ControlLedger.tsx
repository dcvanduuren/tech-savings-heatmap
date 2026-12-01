'use client';

import React from 'react';
import {
  CityData,
  HouseholdStatus,
  LIFESTYLE_LABELS,
  LifestyleMode,
  LevelId,
  RoleId,
  UserProfile,
} from '@/types/city';
import type { FilterState } from '@/hooks/useMapScale';
import { formatEuroRange } from '@/utils/formatRange';
import { NomadPanel } from '@/components/nomad/NomadPanel';
import { Accordion } from '@/components/ui/Accordion';
import { GlassSelect } from '@/components/ui/GlassSelect';
import { GlassCitySelect } from '@/components/ui/GlassCitySelect';

export type ControlLedgerProps = {
  isMenuOpen: boolean;
  setIsMenuOpen: (open: boolean) => void;
  isFiltersOpen: boolean;
  setIsFiltersOpen: React.Dispatch<React.SetStateAction<boolean>>;
  initialCities: CityData[];
  computedCities: CityData[];
  visibleCities: CityData[];
  topCities: CityData[];
  baselineCity: CityData;
  selectedCity: CityData | null;
  onSelectCity: (city: CityData) => void;
  onCenterChange: (center: { lng: number; lat: number }) => void;
  selectedRole: string;
  setSelectedRole: (role: string) => void;
  selectedLevel: string;
  setSelectedLevel: (level: string) => void;
  roleKey: string;
  lifestyle: LifestyleMode;
  setLifestyle: (mode: LifestyleMode) => void;
  household: HouseholdStatus;
  setHousehold: (status: HouseholdStatus) => void;
  applyExpatPerk: boolean;
  setApplyExpatPerk: (val: boolean) => void;
  filters: FilterState;
  onUpdateFilter: (key: keyof FilterState, value: string | boolean) => void;
  isNomadMode: boolean;
  setIsNomadMode: (mode: boolean) => void;
  arbitrageMode: 'work' | 'home';
  setArbitrageMode: (mode: 'work' | 'home') => void;
  arbitrationCityId: string;
  setArbitrationCityId: (id: string) => void;
  onProfileChange: (patch: Partial<UserProfile>) => void;
  onOpenAbout?: () => void;
};

/**
 * Right-side Atlas glass ledger containing parameter selectors, top keeping hubs,
 * lifestyle/household/expat toggles, and Nomad Arbitrage controls.
 */
export function ControlLedger({
  isMenuOpen,
  setIsMenuOpen,
  isFiltersOpen,
  setIsFiltersOpen,
  initialCities,
  computedCities,
  visibleCities,
  topCities,
  baselineCity,
  selectedCity,
  onSelectCity,
  onCenterChange,
  selectedRole,
  setSelectedRole,
  selectedLevel,
  setSelectedLevel,
  roleKey,
  lifestyle,
  setLifestyle,
  household,
  setHousehold,
  applyExpatPerk,
  setApplyExpatPerk,
  filters,
  onUpdateFilter,
  isNomadMode,
  setIsNomadMode,
  arbitrageMode,
  setArbitrageMode,
  arbitrationCityId,
  setArbitrationCityId,
  onProfileChange,
  onOpenAbout,
}: ControlLedgerProps) {
  const activeLifestyleMeta = LIFESTYLE_LABELS[lifestyle] ?? LIFESTYLE_LABELS.citizen;

  return (
    <>
      {/* Floating Menu Toggle Button */}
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

      {/* Right Glass Ledger */}
      <div
        className={`absolute top-8 right-8 bottom-8 w-84 z-40 flex flex-col gap-5 rounded-3xl bg-slate-950/25 backdrop-blur-md border border-white/[0.12] text-white shadow-[0_24px_80px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.14)] pointer-events-auto overflow-y-auto custom-scrollbar p-6 transition-all duration-300 origin-right ${
          isMenuOpen
            ? 'translate-x-0 opacity-100 scale-100'
            : 'translate-x-12 opacity-0 pointer-events-none scale-95'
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

        {/* Core Configuration Rows */}
        <div className="space-y-2.5">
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

          <div className="rounded-2xl bg-white/[0.025] border border-white/[0.08] px-4 py-2.5 flex items-center justify-between gap-3">
            <span className="text-[11px] uppercase tracking-wider text-white/55 shrink-0">
              Baseline
            </span>
            <GlassCitySelect
              value={baselineCity?.name ?? ''}
              onChange={(nextName) => {
                const match = initialCities.find((c) => c.name === nextName);
                if (match) {
                  onCenterChange({ lng: match.lng, lat: match.lat });
                  onProfileChange({ baselineCity: match.name });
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

          <div className="rounded-2xl bg-white/[0.025] border border-white/[0.08] px-4 py-2.5 flex items-center justify-between gap-3">
            <span className="text-[11px] uppercase tracking-wider text-white/55 shrink-0">
              Role
            </span>
            <GlassSelect
              value={selectedRole}
              onChange={(val) => {
                setSelectedRole(val);
                if (val !== 'average') onProfileChange({ role: val as RoleId });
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

          <div className="rounded-2xl bg-white/[0.025] border border-white/[0.08] px-4 py-2.5 flex items-center justify-between gap-3">
            <span className="text-[11px] uppercase tracking-wider text-white/55 shrink-0">
              Seniority
            </span>
            <GlassSelect
              value={selectedLevel}
              onChange={(val) => {
                setSelectedLevel(val);
                if (val !== 'average') onProfileChange({ level: val as LevelId });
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

        {/* Top Keeping Hubs */}
        <div className="space-y-2 pt-1">
          <div className="flex items-center justify-between px-1">
            <span className="text-[10px] font-medium uppercase tracking-[0.2em] text-white/45">
              Highest Monthly Kept
            </span>
            <button
              type="button"
              onClick={() =>
                onUpdateFilter('onlyUnderdogs', filters.onlyUnderdogs === 'true' ? '' : 'true')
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
                  onSelectCity(city);
                  onCenterChange({ lng: city.lng, lat: city.lat });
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
                          onProfileChange({ lifestyle: mode });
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
                        onProfileChange({ household: status });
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
                    onProfileChange({ applyExpatPerk: next });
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
    </>
  );
}
