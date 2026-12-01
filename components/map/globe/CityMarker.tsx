'use client';

import React, { memo, useMemo } from 'react';
import { CityData } from '@/types/city';
import { getDynamicColors, createDenseGaussianGradient } from '@/utils/colorScales';
import { formatEuroRange, formatDeltaRange } from '@/utils/formatRange';

export type CityMarkerProps = {
  city: CityData;
  isVisible: boolean;
  isClickable: boolean;
  isOnboarded: boolean;
  isHovered: boolean;
  isSelected: boolean;
  isBaseline: boolean;
  isAnchor: boolean;
  savingsVal: number;
  savingsBand?: [number, number];
  baselineSavings: number;
  baselineBand?: [number, number];
  baselineCityName: string;
  rankRatio: number;
  minSavings: number;
  maxSavings: number;
  visibleCount: number;
  isNomadMode: boolean;
  arbitrationCityId: string;
  onHover: (city: CityData) => void;
  onLeave: () => void;
  onClick: (city: CityData) => void;
  markerRef: (el: HTMLDivElement | null) => void;
};

/**
 * Memoized single city marker on the 3D globe (prevents re-rendering all 200 items on hover).
 */
export const CityMarker = memo(function CityMarker({
  city,
  isVisible,
  isClickable,
  isOnboarded,
  isHovered,
  isSelected,
  isBaseline,
  isAnchor,
  savingsVal,
  savingsBand,
  baselineSavings,
  baselineBand,
  baselineCityName,
  rankRatio,
  minSavings,
  maxSavings,
  visibleCount,
  isNomadMode,
  arbitrationCityId,
  onHover,
  onLeave,
  onClick,
  markerRef,
}: CityMarkerProps) {
  const baseColors = getDynamicColors(savingsVal, minSavings, maxSavings, visibleCount, rankRatio);

  const isSleeper = !!city.isUnderdog;

  const coreColor =
    isAnchor || isSelected || isHovered
      ? '#ffffff'
      : isSleeper
        ? '#f3e4ae'
        : isVisible
          ? baseColors.core
          : 'hsla(212, 45%, 72%, 0.78)';

  const anchorGlow = useMemo(() => createDenseGaussianGradient(0.76, 88, 95, true), []);

  const showOrbGlow = isVisible || isAnchor || isHovered || isSelected;
  const glowBg = isAnchor ? anchorGlow : showOrbGlow ? baseColors.glow : 'none';

  const pulseDelay = useMemo(() => {
    const hash = Math.abs(Math.sin(city.lat * 12.9898 + city.lng * 78.233) * 43758.5453);
    return -Number(((hash % 4600) / 1000).toFixed(2));
  }, [city.lat, city.lng]);

  const pulseDuration = useMemo(() => {
    const hash = Math.abs(Math.cos(city.lat * 37.1 + city.lng * 19.3));
    return Number((4.0 + (hash % 1.8)).toFixed(2));
  }, [city.lat, city.lng]);

  const nodeOpacity = !isClickable
    ? 0
    : isOnboarded
      ? isVisible || isHovered || isSelected || isBaseline
        ? 1
        : 0.82
      : rankRatio >= 0.48
        ? 0.55
        : 0.22;

  const coreSize = isOnboarded ? (isHovered || isSelected ? 9 : 6) : 5;

  const sleeperRingShadow =
    '0 0 0 0.5px rgba(243, 226, 170, 0.55), 0 0 4px rgba(243, 226, 170, 0.18)';

  const difference = savingsVal - baselineSavings;

  return (
    <div
      ref={markerRef}
      style={{
        opacity: nodeOpacity,
        zIndex:
          isHovered || isSelected
            ? 40
            : isVisible
              ? Math.round(rankRatio * 20) + 5
              : isSleeper
                ? 4
                : 1,
        willChange: 'transform',
      }}
      className="pointer-events-none absolute top-0 left-0 -translate-x-1/2 -translate-y-1/2"
    >
      <div className="pointer-events-none relative flex h-32 w-32 items-center justify-center">
        {/* Radial Glow Halo: 22-stop dense Gaussian falloff with organic breathing life (Active Scope Only) */}
        {showOrbGlow && glowBg !== 'none' && baseColors.glowMultiplier > 0 && (
          <div
            className="pointer-events-none absolute inset-0 flex items-center justify-center"
            style={{
              // For sleepers, mask strictly the exact physical boundary of the 6px marker (radius 3px).
              // Placed on this unscaled wrapper so the cutout never expands with glow scale.
              maskImage: isSleeper
                ? 'radial-gradient(circle at center, transparent 0px, transparent 3px, black 3.8px)'
                : undefined,
              WebkitMaskImage: isSleeper
                ? 'radial-gradient(circle at center, transparent 0px, transparent 3px, black 3.8px)'
                : undefined,
            }}
          >
            <div
              className="pointer-events-none absolute inset-0 flex items-center justify-center transition-transform duration-300 ease-out"
              style={{
                transform: `scale(${
                  (isOnboarded ? 1.0 : 0.45) *
                  (isVisible ? (baseColors.glowMultiplier ?? 1) : 0.75) *
                  (isHovered || isSelected ? 1.35 : 1)
                })`,
              }}
            >
              <div
                className="pointer-events-none h-full w-full rounded-full animate-orb-breathe"
                style={{
                  background: glowBg,
                  filter: 'blur(2px)',
                  WebkitFilter: 'blur(2px)',
                  animationDuration: `${pulseDuration}s`,
                  animationDelay: `${pulseDelay}s`,
                }}
              />
            </div>
          </div>
        )}

        {/* Tight Interactive Hitbox Around City Bulb */}
        <div
          style={{
            pointerEvents: isOnboarded && isClickable ? 'auto' : 'none',
          }}
          onMouseEnter={() => onHover(city)}
          onMouseLeave={onLeave}
          onClick={(e) => {
            e.stopPropagation();
            onClick(city);
          }}
          className="relative z-10 flex h-6 w-6 items-center justify-center rounded-full cursor-pointer"
        >
          <div
            className={`rounded-full transition-all duration-300 ${
              isBaseline ? 'ring-2 ring-white/95 ring-offset-2 ring-offset-slate-950' : ''
            }`}
            style={{
              width: `${coreSize}px`,
              height: `${coreSize}px`,
              backgroundColor: coreColor,
              boxShadow:
                isHovered || isSelected
                  ? '0 0 12px rgba(255, 255, 255, 0.95), 0 0 24px rgba(147, 197, 253, 0.85), 0 0 40px rgba(96, 165, 250, 0.6)'
                  : isSleeper
                    ? sleeperRingShadow
                    : isVisible
                      ? baseColors.coreShadow
                      : 'none',
            }}
          />
        </div>

        {/* Atlas Glass Tooltip */}
        {isOnboarded && isHovered && (
          <div className="pointer-events-none absolute bottom-12 left-1/2 -translate-x-1/2 rounded-xl bg-slate-950/80 border border-white/20 backdrop-blur-md px-3.5 py-2 shadow-[0_12px_36px_rgba(0,0,0,0.7)] whitespace-nowrap z-50">
            <div className="flex items-center gap-2.5">
              <span className="font-sans text-xs font-semibold text-white">
                {city.name} ({city.countryCode})
              </span>
              <span className="font-mono text-[11px] text-blue-200/90">
                {formatEuroRange(savingsBand, savingsVal, { compact: true })}/mo kept
              </span>
            </div>
            {city.isUnderdog && (
              <div className="mt-0.5 text-[10px] text-amber-200/90 font-medium">
                ★ Sleeper · High Purchasing Power
              </div>
            )}
            <div className="mt-0.5 font-mono text-[10px] text-slate-300">
              {isNomadMode && arbitrationCityId
                ? city.isArbitrageBase
                  ? 'Anchor Hub'
                  : `Net Kept: ${formatEuroRange(savingsBand, savingsVal, {
                      compact: true,
                    })}/mo`
                : isBaseline
                  ? 'Baseline City'
                  : difference === 0
                    ? 'Same ballpark as Baseline'
                    : `${formatDeltaRange(
                        savingsBand,
                        baselineBand,
                        savingsVal,
                        baselineSavings,
                        true
                      )}/mo vs ${baselineCityName}`}
            </div>
          </div>
        )}
      </div>
    </div>
  );
});
