"use client";

import React from 'react';
import { FilterState, MacroRegionKey } from '../../hooks/useMapScale';
import { HouseholdStatus, MACRO_REGION_LABELS } from '../../types/city';

export type FiltersWindowProps = {
    isOpen: boolean;
    onClose: () => void;
    filters: FilterState;
    updateFilter: (key: keyof FilterState, value: string | boolean) => void;
    toggleRegion: (region: MacroRegionKey) => void;
    toggleGlobalSleepers?: () => void;
    onResetToHomeContinent?: () => void;
    onSetAllRegions?: (included: boolean) => void;
    homeContinentName?: string;
    setRegionPreset?: (preset: 'europe_only' | 'worldwide' | 'no_north_america') => void;
    clearFilters: () => void;
    visibleCount: number;
    totalCount: number;
    isNomadMode: boolean;
    arbitrageMode: 'work' | 'home';
    household?: HouseholdStatus;
    onHouseholdChange?: (household: HouseholdStatus) => void;
    applyExpatPerk?: boolean;
    onToggleExpatPerk?: (val: boolean) => void;
};

const REGIONS: { key: MacroRegionKey; label: string; code: string; count: number }[] = [
    { key: 'europe', label: 'Europe', code: 'EU', count: 41 },
    { key: 'north_america', label: 'North America', code: 'US', count: 52 },
    { key: 'asia_pacific', label: 'Asia-Pacific', code: 'AP', count: 42 },
    { key: 'middle_east_eurasia', label: 'Middle East & Eurasia', code: 'ME', count: 22 },
    { key: 'latin_america', label: 'Latin America', code: 'LA', count: 26 },
    { key: 'africa', label: 'Africa', code: 'AF', count: 17 },
];

export function FiltersWindow({
    isOpen,
    onClose,
    filters,
    updateFilter,
    toggleRegion,
    toggleGlobalSleepers,
    onResetToHomeContinent,
    onSetAllRegions,
    homeContinentName = 'Europe',
    clearFilters,
    visibleCount,
    totalCount,
    isNomadMode,
    arbitrageMode,
    household = 'single',
    onHouseholdChange,
    applyExpatPerk = false,
    onToggleExpatPerk,
}: FiltersWindowProps) {
    return (
        <div
            className={`fixed top-8 right-6 md:right-[380px] bottom-8 w-84 md:w-88 max-w-[calc(100vw-2rem)] z-40 flex flex-col rounded-3xl bg-slate-950/25 backdrop-blur-md border border-white/[0.12] text-white shadow-[0_24px_80px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.14)] pointer-events-auto overflow-hidden transition-all duration-300 origin-right ${
                isOpen
                    ? 'translate-x-0 opacity-100 scale-100'
                    : 'translate-x-8 opacity-0 pointer-events-none scale-95'
            }`}
        >
            {/* Header */}
            <div className="flex-shrink-0 p-5 pb-3 border-b border-white/[0.08] flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                    <span className="h-2 w-2 rounded-full bg-blue-200 shadow-[0_0_10px_rgba(191,219,254,0.9)]" />
                    <div>
                        <h2 className="font-sans text-[11px] font-medium uppercase tracking-[0.22em] text-white/75">
                            Area Scope &amp; Filters
                        </h2>
                        <span className="text-[10px] font-mono text-blue-200/80">
                            {visibleCount} glowing orbs · {totalCount} clickable hubs
                        </span>
                    </div>
                </div>
                <div className="flex items-center gap-3">
                    <button
                        type="button"
                        onClick={clearFilters}
                        className="text-[10px] text-white/45 hover:text-white uppercase tracking-wider transition-colors cursor-pointer"
                        title="Reset all filters to Home Continent"
                    >
                        Reset
                    </button>
                    <button
                        type="button"
                        onClick={onClose}
                        className="text-[11px] font-medium text-white/50 hover:text-white transition-colors cursor-pointer"
                    >
                        Close
                    </button>
                </div>
            </div>

            {/* Scrollable Content */}
            <div className="flex-1 overflow-y-auto custom-scrollbar p-5 space-y-5">
                {/* ─── INDIVIDUAL REGION INCLUDE / EXCLUDE ─── */}
                <div className="space-y-2">
                    <div className="flex justify-between items-center px-0.5">
                        <span className="block text-[10px] font-medium uppercase tracking-[0.18em] text-white/45">
                            Glowing Orb Scope
                        </span>
                        <div className="flex items-center gap-2">
                            {onResetToHomeContinent && (
                                <button
                                    type="button"
                                    onClick={onResetToHomeContinent}
                                    className="text-[10px] text-blue-300 hover:text-blue-100 transition-colors cursor-pointer font-medium"
                                    title={`Reset glowing orb scope to your ${homeContinentName} home continent`}
                                >
                                    Home Focus
                                </button>
                            )}
                            {onSetAllRegions && (
                                <>
                                    <span className="text-white/20 text-[10px]">·</span>
                                    <button
                                        type="button"
                                        onClick={() => onSetAllRegions(true)}
                                        className="text-[10px] text-white/45 hover:text-white transition-colors cursor-pointer"
                                    >
                                        Worldwide
                                    </button>
                                </>
                            )}
                        </div>
                    </div>

                    <div className="space-y-1.5">
                        {REGIONS.map((reg) => {
                            const isIncluded = !!filters.includedRegions[reg.key];
                            return (
                                <button
                                    key={reg.key}
                                    type="button"
                                    onClick={() => toggleRegion(reg.key)}
                                    className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-2xl border transition-all cursor-pointer text-left ${
                                        isIncluded
                                            ? 'bg-white/[0.05] border-white/20 text-white shadow-[0_0_12px_rgba(255,255,255,0.04)]'
                                            : 'bg-white/[0.015] border-white/[0.05] text-white/40 hover:border-white/10 hover:text-white/60'
                                    }`}
                                >
                                    <div className="flex items-center gap-2.5">
                                        <span className="font-mono text-xs font-bold text-white/75 w-6 text-left">
                                            {reg.code}
                                        </span>
                                        <span className="text-xs font-medium">{reg.label}</span>
                                    </div>
                                    <div className="flex items-center gap-2.5">
                                        <span className="text-[10px] font-mono text-white/40">
                                            {reg.count} hubs
                                        </span>
                                        <span
                                            className={`inline-flex items-center justify-center h-4 w-4 rounded-full border text-[9px] font-bold ${
                                                isIncluded
                                                    ? 'bg-blue-400/30 border-blue-300 text-blue-100'
                                                    : 'border-white/20 text-transparent'
                                            }`}
                                        >
                                            ✓
                                        </span>
                                    </div>
                                </button>
                            );
                        })}
                    </div>

                    {/* Explanatory Tip Box */}
                    <div className="rounded-2xl bg-blue-500/[0.06] border border-blue-400/20 p-3 mt-2">
                        <p className="text-[11px] text-blue-200/90 leading-relaxed">
                            <span className="font-semibold text-blue-100">Honest Orb Calibration:</span> All {totalCount} cities remain clickable on the planet at all times. Toggling continents controls which regions emit glowing orbs. <span className="text-amber-300/95 font-medium">Sleeper Cities</span> (exceptional local purchasing power) are marked with a subtle warm gold ring.
                        </p>
                    </div>
                </div>

                {/* ─── SLEEPER UNDERDOGS & EXPAT PERKS ─── */}
                <div className="space-y-2 pt-1 border-t border-white/[0.08]">
                    <span className="block text-[10px] font-medium uppercase tracking-[0.18em] text-white/45">
                        Special Regimes
                    </span>

                    {/* Underdogs */}
                    <div className="flex items-center justify-between bg-white/[0.025] border border-white/[0.08] rounded-2xl p-3">
                        <div>
                            <span className="block text-xs font-medium text-white">Purchasing Power Sleepers</span>
                            <span className="block text-[10px] text-white/45">
                                High local purchasing power vs low living costs
                            </span>
                        </div>
                        <button
                            type="button"
                            onClick={() =>
                                updateFilter(
                                    'onlyUnderdogs',
                                    filters.onlyUnderdogs === 'true' ? '' : 'true'
                                )
                            }
                            className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors cursor-pointer ${
                                filters.onlyUnderdogs === 'true'
                                    ? 'bg-blue-400 shadow-[0_0_12px_rgba(147,197,253,0.5)]'
                                    : 'bg-white/15'
                            }`}
                        >
                            <span
                                className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                                    filters.onlyUnderdogs === 'true' ? 'translate-x-4' : 'translate-x-1'
                                }`}
                            />
                        </button>
                    </div>

                    {/* Expat Perk Toggle */}
                    {onToggleExpatPerk && (
                        <div className="flex items-center justify-between bg-white/[0.025] border border-white/[0.08] rounded-2xl p-3">
                            <div>
                                <span className="block text-xs font-medium text-white">Expat Tax Perks</span>
                                <span className="block text-[10px] text-white/45">
                                    30% ruling, Beckham law, IFICI…
                                </span>
                            </div>
                            <button
                                type="button"
                                onClick={() => onToggleExpatPerk(!applyExpatPerk)}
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
                )}
            </div>

            {/* ─── NUMERIC BENCHMARKS ─── */}
            <div className="space-y-3 pt-1 border-t border-white/[0.08]">
                <span className="block text-[10px] font-medium uppercase tracking-[0.18em] text-white/45">
                    Financial Thresholds
                </span>

                {/* Monthly Net Salary */}
                <div>
                    <label className="block text-[10px] text-white/50 uppercase tracking-wider mb-1">
                        Net Salary (€/mo)
                    </label>
                    <div className="flex gap-2">
                        <input
                            type="number"
                            placeholder="Min"
                            value={filters.minNet}
                            onChange={(e) => updateFilter('minNet', e.target.value)}
                            className="w-full bg-black/30 border border-white/10 rounded-xl px-3 py-1.5 text-xs font-mono text-white placeholder:text-white/30 focus:outline-none focus:border-white/30"
                        />
                        <input
                            type="number"
                            placeholder="Max"
                            value={filters.maxNet}
                            onChange={(e) => updateFilter('maxNet', e.target.value)}
                            className="w-full bg-black/30 border border-white/10 rounded-xl px-3 py-1.5 text-xs font-mono text-white placeholder:text-white/30 focus:outline-none focus:border-white/30"
                        />
                    </div>
                </div>

                {/* 1BR Central Rent */}
                <div>
                    <label className="block text-[10px] text-white/50 uppercase tracking-wider mb-1">
                        1BR Central Rent (€/mo)
                    </label>
                    <div className="flex gap-2">
                        <input
                            type="number"
                            placeholder="Min"
                            value={filters.minRent}
                            onChange={(e) => updateFilter('minRent', e.target.value)}
                            className="w-full bg-black/30 border border-white/10 rounded-xl px-3 py-1.5 text-xs font-mono text-white placeholder:text-white/30 focus:outline-none focus:border-white/30"
                        />
                        <input
                            type="number"
                            placeholder="Max"
                            value={filters.maxRent}
                            onChange={(e) => updateFilter('maxRent', e.target.value)}
                            className="w-full bg-black/30 border border-white/10 rounded-xl px-3 py-1.5 text-xs font-mono text-white placeholder:text-white/30 focus:outline-none focus:border-white/30"
                        />
                    </div>
                </div>

                {/* Sunshine filter for Nomad mode */}
                {isNomadMode && arbitrageMode === 'work' && (
                    <div className="pt-1">
                        <div className="flex justify-between items-center mb-1.5">
                            <label className="block text-[10px] text-white/50 uppercase tracking-wider">
                                Annual Sunshine
                            </label>
                            <span className="text-[11px] font-mono text-blue-200">
                                Min {filters.minSunshine || '0'}h
                            </span>
                        </div>
                        <input
                            type="range"
                            min="0"
                            max="3600"
                            step="100"
                            value={filters.minSunshine || '0'}
                            onChange={(e) => updateFilter('minSunshine', e.target.value)}
                            className="w-full h-1.5 bg-white/15 rounded-lg appearance-none cursor-pointer accent-blue-300"
                        />
                    </div>
                )}
            </div>
        </div>
    </div>
);
}
