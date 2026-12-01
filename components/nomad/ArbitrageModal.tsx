import React, { useEffect, useState } from 'react';
import { CityData, HouseholdStatus, NumRange } from '@/types/city';
import { formatEuroRange, formatCostRange, roundBallpark } from '@/utils/formatRange';
import { ComparisonGrid, getTaxRange } from './ComparisonGrid';

export type ArbitrageModalProps = {
  selectedCity: CityData | null;
  setSelectedCity: (city: CityData | null) => void;
  baselineCity: CityData;
  isNomadMode: boolean;
  arbitrageMode: 'work' | 'home';
  arbitrationCityId: string;
  roleKey: string;
  applyExpatPerk?: boolean;
  household?: HouseholdStatus;
  isOpen?: boolean;
};

export function ArbitrageModal({
  selectedCity,
  setSelectedCity,
  baselineCity,
  isNomadMode,
  arbitrageMode,
  arbitrationCityId,
  roleKey,
  applyExpatPerk = false,
  household = 'single',
  isOpen = true,
}: ArbitrageModalProps) {
  const [displayCity, setDisplayCity] = useState<CityData | null>(isOpen ? selectedCity : null);
  const [isActive, setIsActive] = useState(false);

  useEffect(() => {
    if (selectedCity && isOpen) {
      const mountTimer = setTimeout(() => setDisplayCity(selectedCity), 0);
      const activeTimer = setTimeout(() => setIsActive(true), 16);
      return () => {
        clearTimeout(mountTimer);
        clearTimeout(activeTimer);
      };
    } else {
      const deactivateTimer = setTimeout(() => setIsActive(false), 0);
      const clearTimer = setTimeout(() => setDisplayCity(null), 300);
      return () => {
        clearTimeout(deactivateTimer);
        clearTimeout(clearTimer);
      };
    }
  }, [selectedCity, isOpen]);

  if (!displayCity) return null;

  const baselineGross = baselineCity.salaryGross[roleKey] || 0;
  const baselineGrossRange = baselineCity.salaryGrossRange?.[roleKey];
  const baselineNet = baselineCity.salaryNet[roleKey] || 0;
  const baselineNetRange = baselineCity.salaryNetRange?.[roleKey];
  const baselineTax = Math.max(0, baselineGross - baselineNet);
  const baselineTaxRange = getTaxRange(baselineGrossRange, baselineNetRange);
  const baselineKept = baselineCity.savings[roleKey] || 0;
  const baselineKeptRange = baselineCity.savingsRange?.[roleKey];

  const displayGross = displayCity.salaryGross[roleKey] || 0;
  const displayGrossRange = displayCity.salaryGrossRange?.[roleKey];
  const displayNet = displayCity.salaryNet[roleKey] || 0;
  const displayNetRange = displayCity.salaryNetRange?.[roleKey];
  const displayTax = Math.max(0, displayGross - displayNet);
  const displayTaxRange = getTaxRange(displayGrossRange, displayNetRange);
  const displayKept = displayCity.savings[roleKey] || 0;
  const displayKeptRange = displayCity.savingsRange?.[roleKey];

  const deltaKept = displayKept - baselineKept;
  const annualDeltaRange: NumRange | undefined =
    displayKeptRange && baselineKeptRange
      ? [
          roundBallpark((displayKeptRange[0] - baselineKeptRange[0]) * 12),
          roundBallpark((displayKeptRange[1] - baselineKeptRange[1]) * 12),
        ]
      : undefined;

  // Nomad composite breakdown figures
  const nomadIncomeCity = arbitrageMode === 'work' ? baselineCity : displayCity;
  const nomadLivingCity = arbitrageMode === 'work' ? displayCity : baselineCity;
  const nomadGross = nomadIncomeCity.salaryGross[roleKey] || 0;
  const nomadGrossRange = nomadIncomeCity.salaryGrossRange?.[roleKey];
  const nomadNet = nomadIncomeCity.salaryNet[roleKey] || 0;
  const nomadNetRange = nomadIncomeCity.salaryNetRange?.[roleKey];
  const nomadTax = Math.max(0, nomadGross - nomadNet);
  const nomadTaxRange = getTaxRange(nomadGrossRange, nomadNetRange);

  // Precomputed purchasing power for Sleeper callout
  const localTotalCost = Math.max(1, (displayCity.rent || 0) + (displayCity.living || 0));
  const purchasingPowerMultiple = (
    displayCity.purchasingPower?.[roleKey] ?? (displayNet > 0 ? displayNet / localTotalCost : 2.5)
  ).toFixed(1);

  return (
    <div
      className={`absolute top-8 left-8 bottom-8 w-88 z-40 flex flex-col rounded-3xl bg-slate-950/25 backdrop-blur-md border border-white/[0.12] text-white shadow-[0_24px_80px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.14)] pointer-events-auto overflow-y-auto custom-scrollbar transition-all duration-300 origin-left ${
        isActive
          ? 'translate-x-0 opacity-100 scale-100'
          : '-translate-x-12 opacity-0 pointer-events-none scale-95'
      }`}
    >
      {/* Header */}
      <div className="flex-shrink-0 p-6 pb-3 border-b border-white/[0.08]">
        <div className="flex justify-between items-center">
          <div className="flex items-center gap-2.5">
            <span className="h-2 w-2 rounded-full bg-blue-200 shadow-[0_0_10px_rgba(191,219,254,0.9)]" />
            <h2 className="font-sans text-[11px] font-medium uppercase tracking-[0.22em] text-white/75">
              {isNomadMode && arbitrationCityId
                ? 'Nomad Arbitrage Ranges'
                : 'Ballpark Range Comparison'}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setSelectedCity(null)}
            className="text-[11px] font-medium text-white/50 hover:text-white transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>

      {/* Scrollable Content Container */}
      <div className="flex-1 overflow-y-auto custom-scrollbar p-6 space-y-4">
        {/* Sleeper Underdog Callout Pill — High Purchasing Power */}
        {displayCity.isUnderdog && (
          <div className="group relative rounded-2xl bg-amber-500/[0.06] hover:bg-amber-500/[0.1] border border-amber-300/25 px-4 py-2.5 shadow-[0_0_20px_rgba(251,191,36,0.06)] transition-all cursor-help">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-amber-300 text-xs">★</span>
                <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-amber-200/90 truncate">
                  High Purchasing Power
                </span>
              </div>
              <span className="font-mono text-xs px-2.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/30 text-amber-100 font-bold shrink-0">
                {purchasingPowerMultiple}×
              </span>
            </div>

            {/* Hover Information Tooltip */}
            <div className="pointer-events-none absolute left-0 right-0 top-full mt-2 z-50 rounded-2xl bg-slate-950/95 border border-amber-300/30 backdrop-blur-xl p-3.5 text-xs text-white/90 shadow-[0_16px_40px_rgba(0,0,0,0.7),0_0_20px_rgba(251,191,36,0.1)] opacity-0 -translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-200">
              <div className="flex items-center gap-1.5 text-amber-200 font-medium text-[11px] mb-1">
                <span>{purchasingPowerMultiple}× Purchasing Power Multiple</span>
              </div>
              <p className="text-[11px] text-white/80 leading-relaxed">
                Net take-home income in {displayCity.name} covers total Cost of Living (1BR rent +
                living expenses){' '}
                <span className="font-semibold text-amber-200">
                  {purchasingPowerMultiple}× over
                </span>
                .
              </p>
              {displayCity.underdogTag && (
                <p className="text-[10px] text-amber-200/70 mt-1.5 pt-1.5 border-t border-white/[0.08] leading-snug">
                  {displayCity.underdogTag}
                </p>
              )}
            </div>
          </div>
        )}

        {isNomadMode && arbitrationCityId ? (
          // --- NOMAD SUMMARY MODE ---
          <div className="space-y-4">
            <div className="rounded-2xl bg-white/[0.025] p-4 border border-white/[0.08]">
              <div className="flex flex-col gap-0.5 border-b border-white/[0.08] pb-2.5 mb-3">
                <span className="font-sans text-[10px] text-white/50 uppercase tracking-wider">
                  Income Source
                </span>
                <span className="font-sans text-base font-semibold text-white">
                  {nomadIncomeCity.name} ({nomadIncomeCity.countryCode})
                </span>
              </div>
              <div className="flex justify-between items-center text-xs mb-1.5">
                <span className="text-white/55">Gross Salary Range</span>
                <span className="font-mono text-white/90">
                  {formatEuroRange(nomadGrossRange, nomadGross, { compact: true })}/mo
                </span>
              </div>
              <div className="flex justify-between items-center text-xs mb-1.5">
                <span className="text-white/55">Tax &amp; Social Security</span>
                <span className="font-mono text-white/60">
                  {formatCostRange(nomadTaxRange, nomadTax, true)}/mo
                </span>
              </div>
              <div className="flex justify-between items-center pt-2 border-t border-white/[0.08]">
                <span className="font-sans text-xs text-white/80 font-medium">
                  Net Take-Home Range
                </span>
                <span className="font-mono text-blue-200 font-semibold text-sm">
                  {formatEuroRange(nomadNetRange, nomadNet, { compact: true })}/mo
                </span>
              </div>
            </div>

            <div className="rounded-2xl bg-white/[0.025] p-4 border border-white/[0.08]">
              <div className="flex flex-col gap-0.5 border-b border-white/[0.08] pb-2.5 mb-3">
                <span className="font-sans text-[10px] text-white/50 uppercase tracking-wider">
                  Living Base
                </span>
                <span className="font-sans text-base font-semibold text-white">
                  {nomadLivingCity.name} ({nomadLivingCity.countryCode})
                </span>
              </div>
              <div className="flex justify-between items-center mb-2">
                <span className="font-sans text-xs text-white/55">1BR Rent Range</span>
                <span className="font-mono text-white/80 text-xs">
                  {formatCostRange(nomadLivingCity.rentRange, nomadLivingCity.rent, true)}/mo
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="font-sans text-xs text-white/55">Monthly Living Cost</span>
                <span className="font-mono text-white/80 text-xs">
                  {formatCostRange(nomadLivingCity.livingRange, nomadLivingCity.living, true)}/mo
                </span>
              </div>
            </div>

            {/* Net Kept Card with Full Math Tooltip */}
            <div className="group/kept relative rounded-2xl border border-blue-400/25 bg-blue-500/[0.08] p-5 text-center shadow-[0_0_30px_rgba(147,197,253,0.1)] cursor-help">
              <p className="font-sans text-[10px] text-blue-100/80 uppercase tracking-[0.18em] mb-1">
                Ballpark Monthly Kept
              </p>
              <p className="font-mono text-xl font-semibold text-white border-b border-dashed border-white/30 inline-block pb-0.5">
                {formatEuroRange(displayKeptRange, displayKept, { compact: false })}/mo
              </p>

              {/* Transparency Tooltip */}
              <div className="pointer-events-none absolute left-1/2 -translate-x-1/2 bottom-full mb-3 w-64 rounded-2xl border border-white/[0.15] bg-slate-950/90 p-4 text-left opacity-0 shadow-[0_16px_40px_rgba(0,0,0,0.6)] backdrop-blur-md transition-all duration-200 group-hover/kept:opacity-100 group-hover/kept:translate-y-0 translate-y-1 z-50">
                <p className="font-sans text-[9px] uppercase tracking-wider text-white/50 mb-2 border-b border-white/[0.08] pb-1.5">
                  Ballpark Range Breakdown
                </p>
                <div className="space-y-1 font-mono text-[11px]">
                  <div className="flex justify-between text-white/85">
                    <span>Gross ({nomadIncomeCity.name})</span>
                    <span>{formatEuroRange(nomadGrossRange, nomadGross, { compact: true })}</span>
                  </div>
                  <div className="flex justify-between text-white/55">
                    <span>Tax &amp; Social</span>
                    <span>{formatCostRange(nomadTaxRange, nomadTax, true)}</span>
                  </div>
                  <div className="flex justify-between text-white font-semibold border-t border-white/[0.08] pt-1">
                    <span>Net Salary</span>
                    <span>{formatEuroRange(nomadNetRange, nomadNet, { compact: true })}</span>
                  </div>
                  <div className="flex justify-between text-white/55">
                    <span>1BR Rent ({nomadLivingCity.name})</span>
                    <span>
                      {formatCostRange(nomadLivingCity.rentRange, nomadLivingCity.rent, true)}
                    </span>
                  </div>
                  <div className="flex justify-between text-white/55">
                    <span>Living Costs</span>
                    <span>
                      {formatCostRange(nomadLivingCity.livingRange, nomadLivingCity.living, true)}
                    </span>
                  </div>
                  <div className="flex justify-between text-blue-200 font-semibold border-t border-white/[0.08] pt-1">
                    <span>Net Kept / mo</span>
                    <span>{formatEuroRange(displayKeptRange, displayKept, { compact: true })}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <ComparisonGrid
            baselineCity={baselineCity}
            displayCity={displayCity}
            roleKey={roleKey}
            applyExpatPerk={applyExpatPerk}
            household={household}
            baselineGross={baselineGross}
            baselineGrossRange={baselineGrossRange}
            baselineNet={baselineNet}
            baselineNetRange={baselineNetRange}
            baselineTax={baselineTax}
            baselineTaxRange={baselineTaxRange}
            baselineKept={baselineKept}
            baselineKeptRange={baselineKeptRange}
            displayGross={displayGross}
            displayGrossRange={displayGrossRange}
            displayNet={displayNet}
            displayNetRange={displayNetRange}
            displayTax={displayTax}
            displayTaxRange={displayTaxRange}
            displayKept={displayKept}
            displayKeptRange={displayKeptRange}
            deltaKept={deltaKept}
            annualDeltaRange={annualDeltaRange}
          />
        )}
      </div>
    </div>
  );
}
