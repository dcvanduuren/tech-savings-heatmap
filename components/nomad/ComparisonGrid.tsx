'use client';

import React from 'react';
import { CityData, HouseholdStatus, NumRange } from '@/types/city';
import { getTaxBreakdown } from '@/utils/taxEngine';
import {
  formatEuroRange,
  formatCostRange,
  formatDeltaRange,
  roundBallpark,
} from '@/utils/formatRange';

export function getTaxRange(
  grossRange: NumRange | undefined,
  netRange: NumRange | undefined
): NumRange {
  if (!grossRange || !netRange) return [0, 0];
  const tLo = Math.max(0, roundBallpark(grossRange[0] - netRange[0]));
  const tHi = Math.max(0, roundBallpark(grossRange[1] - netRange[1]));
  return [Math.min(tLo, tHi), Math.max(tLo, tHi)];
}

export function formatPctRange(rateRange: NumRange | undefined, midRate = 0): string {
  if (!rateRange) return `${Math.round(midRate * 100)}%`;
  const pLo = Math.round(rateRange[0] * 100);
  const pHi = Math.round(rateRange[1] * 100);
  return pLo === pHi ? `${pLo}%` : `${pLo}–${pHi}%`;
}

type CityColumnMetrics = {
  city: CityData;
  gross: number;
  grossRange?: NumRange;
  net: number;
  netRange?: NumRange;
  tax: number;
  taxRange: NumRange;
  kept: number;
  keptRange?: NumRange;
};

function TaxCell({
  metrics,
  roleKey,
  applyExpatPerk,
  household,
  side,
}: {
  metrics: CityColumnMetrics;
  roleKey: string;
  applyExpatPerk: boolean;
  household: HouseholdStatus;
  side: 'left' | 'right';
}) {
  const alignClass = side === 'left' ? 'left-0' : 'right-0';
  return (
    <div className="text-center group/tooltip relative cursor-help">
      <span className="font-mono text-white/60 border-b border-dashed border-white/25 pointer-events-auto">
        {formatCostRange(metrics.taxRange, metrics.tax, true)}
      </span>
      <div
        className={`pointer-events-none absolute ${alignClass} bottom-full mb-3 w-56 rounded-2xl border border-white/[0.15] bg-slate-950/90 p-4 text-left opacity-0 shadow-[0_16px_40px_rgba(0,0,0,0.6)] backdrop-blur-md transition-all duration-200 group-hover/tooltip:opacity-100 group-hover/tooltip:translate-y-0 translate-y-1 z-50`}
      >
        <p className="font-sans text-[9px] uppercase text-white/50 mb-2 border-b border-white/[0.08] pb-1.5 flex items-center justify-between">
          <span>{metrics.city.name} Effective Tax</span>
          <span className="font-mono text-blue-200">
            {formatPctRange(
              metrics.city.effectiveTaxRateRange?.[roleKey],
              metrics.city.effectiveTaxRate?.[roleKey]
            )}
          </span>
        </p>
        {getTaxBreakdown(metrics.gross, metrics.city.name, applyExpatPerk, household).map(
          (t, idx) => (
            <div
              key={idx}
              className="flex justify-between items-center mb-1.5 text-white/80 font-mono text-[10px]"
            >
              <span className="font-sans text-[10px] text-white/55 pr-2">{t.label}</span>
              <span className="font-medium text-white">
                {t.amount > 0 ? `~€${roundBallpark(t.amount).toLocaleString()}` : 'Active'}
              </span>
            </div>
          )
        )}
      </div>
    </div>
  );
}

function KeptCell({
  metrics,
  side,
  highlightPositive,
}: {
  metrics: CityColumnMetrics;
  side: 'left' | 'right';
  highlightPositive?: boolean;
}) {
  const alignClass = side === 'left' ? 'left-0' : 'right-0';
  return (
    <div className="text-center group/keptcell relative cursor-help">
      <span
        className={`font-mono font-semibold text-xs border-b border-dashed ${
          highlightPositive ? 'text-blue-200 border-blue-200/50' : 'text-white/90 border-white/30'
        }`}
      >
        {formatEuroRange(metrics.keptRange, metrics.kept, { compact: true })}
      </span>
      <div
        className={`pointer-events-none absolute ${alignClass} bottom-full mb-3 w-56 rounded-2xl border border-white/[0.15] bg-slate-950/90 p-3.5 text-left opacity-0 shadow-[0_16px_40px_rgba(0,0,0,0.6)] backdrop-blur-md transition-all duration-200 group-hover/keptcell:opacity-100 group-hover/keptcell:translate-y-0 translate-y-1 z-50`}
      >
        <p className="font-sans text-[9px] uppercase text-white/50 mb-2 border-b border-white/[0.08] pb-1">
          {metrics.city.name} Ballpark Band
        </p>
        <div className="space-y-1 font-mono text-[10px]">
          <div className="flex justify-between text-white/80">
            <span>Gross Band</span>
            <span>{formatEuroRange(metrics.grossRange, metrics.gross, { compact: true })}</span>
          </div>
          <div className="flex justify-between text-white/55">
            <span>Taxes &amp; Social</span>
            <span>{formatCostRange(metrics.taxRange, metrics.tax, true)}</span>
          </div>
          <div className="flex justify-between text-white/55">
            <span>1BR Rent</span>
            <span>{formatCostRange(metrics.city.rentRange, metrics.city.rent, true)}</span>
          </div>
          <div className="flex justify-between text-white/55">
            <span>Living Costs</span>
            <span>{formatCostRange(metrics.city.livingRange, metrics.city.living, true)}</span>
          </div>
          <div className="flex justify-between text-blue-200 font-semibold border-t border-white/[0.08] pt-1">
            <span>Net Kept / mo</span>
            <span>{formatEuroRange(metrics.keptRange, metrics.kept, { compact: true })}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export type ComparisonGridProps = {
  baselineCity: CityData;
  displayCity: CityData;
  roleKey: string;
  applyExpatPerk: boolean;
  household: HouseholdStatus;
  baselineGross: number;
  baselineGrossRange?: NumRange;
  baselineNet: number;
  baselineNetRange?: NumRange;
  baselineTax: number;
  baselineTaxRange: NumRange;
  baselineKept: number;
  baselineKeptRange?: NumRange;
  displayGross: number;
  displayGrossRange?: NumRange;
  displayNet: number;
  displayNetRange?: NumRange;
  displayTax: number;
  displayTaxRange: NumRange;
  displayKept: number;
  displayKeptRange?: NumRange;
  deltaKept: number;
  annualDeltaRange?: NumRange;
};

/**
 * Side-by-side comparison ledger between the baseline hub and the selected hub.
 */
export function ComparisonGrid({
  baselineCity,
  displayCity,
  roleKey,
  applyExpatPerk,
  household,
  baselineGross,
  baselineGrossRange,
  baselineNet,
  baselineNetRange,
  baselineTax,
  baselineTaxRange,
  baselineKept,
  baselineKeptRange,
  displayGross,
  displayGrossRange,
  displayNet,
  displayNetRange,
  displayTax,
  displayTaxRange,
  displayKept,
  displayKeptRange,
  deltaKept,
  annualDeltaRange,
}: ComparisonGridProps) {
  const baselineMetrics: CityColumnMetrics = {
    city: baselineCity,
    gross: baselineGross,
    grossRange: baselineGrossRange,
    net: baselineNet,
    netRange: baselineNetRange,
    tax: baselineTax,
    taxRange: baselineTaxRange,
    kept: baselineKept,
    keptRange: baselineKeptRange,
  };

  const displayMetrics: CityColumnMetrics = {
    city: displayCity,
    gross: displayGross,
    grossRange: displayGrossRange,
    net: displayNet,
    netRange: displayNetRange,
    tax: displayTax,
    taxRange: displayTaxRange,
    kept: displayKept,
    keptRange: displayKeptRange,
  };

  return (
    <div className="space-y-4">
      {/* Headers */}
      <div className="grid grid-cols-2 gap-3 text-center">
        <div className="flex flex-col items-center gap-1 rounded-2xl bg-white/[0.025] border border-white/[0.08] p-3">
          <div className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-white/80 block" />
            <span className="font-sans text-xs font-semibold text-white truncate" title="Baseline">
              {baselineCity.name}
            </span>
          </div>
          <span className="text-[10px] text-white/45">Baseline ({baselineCity.countryCode})</span>
        </div>

        <div className="flex flex-col items-center gap-1 rounded-2xl bg-white/[0.025] border border-white/[0.08] p-3">
          <div className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-blue-300 shadow-[0_0_8px_rgba(147,197,253,0.9)] block" />
            <span
              className="font-sans text-xs font-semibold text-white truncate"
              title={displayCity.name}
            >
              {displayCity.name}
            </span>
          </div>
          <span className="text-[10px] text-blue-200/75">Selected ({displayCity.countryCode})</span>
        </div>
      </div>

      {/* Data Grid Body (Ballpark Ranges) */}
      <div className="rounded-2xl bg-white/[0.025] border border-white/[0.08] p-4 text-[11px]">
        <div className="grid grid-cols-[1fr_auto_1fr] items-center py-2.5 border-b border-white/[0.08]">
          <span className="font-mono text-center text-white/85">
            {formatEuroRange(baselineGrossRange, baselineGross, { compact: true })}
          </span>
          <span className="font-sans uppercase tracking-wider text-white/45 text-[9px] w-14 text-center">
            Gross
          </span>
          <span className="font-mono text-center text-white/85">
            {formatEuroRange(displayGrossRange, displayGross, { compact: true })}
          </span>
        </div>

        <div className="grid grid-cols-[1fr_auto_1fr] items-center py-2.5 border-b border-white/[0.08] relative">
          <TaxCell
            metrics={baselineMetrics}
            roleKey={roleKey}
            applyExpatPerk={applyExpatPerk}
            household={household}
            side="left"
          />
          <span className="font-sans uppercase tracking-wider text-white/45 text-[9px] w-14 text-center">
            Taxes
          </span>
          <TaxCell
            metrics={displayMetrics}
            roleKey={roleKey}
            applyExpatPerk={applyExpatPerk}
            household={household}
            side="right"
          />
        </div>

        <div className="grid grid-cols-[1fr_auto_1fr] items-center py-2.5 border-b border-white/[0.08] bg-white/[0.02]">
          <span className="font-mono text-center font-semibold text-white">
            {formatEuroRange(baselineNetRange, baselineNet, { compact: true })}
          </span>
          <span className="font-sans uppercase tracking-wider text-white/60 text-[9px] w-14 text-center">
            Net
          </span>
          <span className="font-mono text-center font-semibold text-white">
            {formatEuroRange(displayNetRange, displayNet, { compact: true })}
          </span>
        </div>

        <div className="grid grid-cols-[1fr_auto_1fr] items-center py-2.5 border-b border-white/[0.08]">
          <span className="font-mono text-center text-white/60">
            {formatCostRange(baselineCity.rentRange, baselineCity.rent, true)}
          </span>
          <span className="font-sans uppercase tracking-wider text-white/45 text-[9px] w-14 text-center">
            Rent
          </span>
          <span
            className={`font-mono text-center ${
              (displayCity.rent || 0) < (baselineCity.rent || 0)
                ? 'text-blue-200 font-medium'
                : 'text-white/60'
            }`}
          >
            {formatCostRange(displayCity.rentRange, displayCity.rent, true)}
          </span>
        </div>

        <div className="grid grid-cols-[1fr_auto_1fr] items-center py-2.5 border-b border-white/[0.08]">
          <span className="font-mono text-center text-white/60">
            {formatCostRange(baselineCity.livingRange, baselineCity.living, true)}
          </span>
          <span className="font-sans uppercase tracking-wider text-white/45 text-[9px] w-14 text-center">
            Living
          </span>
          <span
            className={`font-mono text-center ${
              (displayCity.living || 0) < (baselineCity.living || 0)
                ? 'text-blue-200 font-medium'
                : 'text-white/60'
            }`}
          >
            {formatCostRange(displayCity.livingRange, displayCity.living, true)}
          </span>
        </div>

        <div className="grid grid-cols-[1fr_auto_1fr] items-center py-3.5 bg-white/[0.025] relative">
          <KeptCell metrics={baselineMetrics} side="left" />
          <span className="font-sans uppercase tracking-wider text-blue-200 text-[9px] w-14 text-center">
            Kept
          </span>
          <KeptCell
            metrics={displayMetrics}
            side="right"
            highlightPositive={displayKept > baselineKept}
          />
        </div>
      </div>

      {/* Expat Perk Badge if Available in Target City */}
      {displayCity.expatPerk && (
        <div className="rounded-2xl bg-white/[0.025] border border-white/[0.08] px-4 py-3">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-medium text-blue-200">{displayCity.expatPerk.name}</span>
            <span className="font-mono text-[10px] text-white/55">
              {applyExpatPerk ? 'Active' : 'Available'}
            </span>
          </div>
          <p className="text-[11px] text-white/55 leading-relaxed">
            {displayCity.expatPerk.summary}
          </p>
        </div>
      )}

      {/* Bottom Total Summary (Ballpark Difference) */}
      <div className="rounded-2xl bg-white/[0.025] border border-white/[0.08] p-4 flex items-center justify-between px-5">
        <div>
          <p className="font-sans text-[10px] uppercase tracking-wider text-white/55">
            Monthly Difference
          </p>
          <p className="font-mono text-[11px] text-white/45 mt-0.5">
            {formatDeltaRange(annualDeltaRange, [0, 0], deltaKept * 12, 0, true)} / yr
          </p>
        </div>
        <p
          className={`font-mono text-base font-semibold tracking-tight ${
            deltaKept > 0 ? 'text-blue-200' : deltaKept < 0 ? 'text-white/55' : 'text-white'
          }`}
        >
          {formatDeltaRange(displayKeptRange, baselineKeptRange, displayKept, baselineKept, true)}
          /mo
        </p>
      </div>
    </div>
  );
}
