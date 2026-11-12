"use client";

import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
    CountryCode,
    EuropeRegion,
    MacroRegion,
    MACRO_REGION_LABELS,
    getMacroRegion,
} from '../../types/city';

export type GlassCityItem = {
    name: string;
    countryCode: CountryCode | string;
    region: EuropeRegion;
    isUnderdog?: boolean;
};

export type GlassCitySelectProps = {
    value: string; // city name or ''
    onChange: (cityName: string) => void;
    cities: GlassCityItem[];
    placeholder?: string;
    globalLabel?: string;
    allowGlobal?: boolean;
    variant?: 'pill' | 'row' | 'box';
    className?: string;
    menuWidth?: number;
    align?: 'left' | 'right';
    ariaLabel?: string;
    disabled?: boolean;
};

const REGION_ORDER: Exclude<MacroRegion, 'all'>[] = [
    'europe',
    'north_america',
    'asia_pacific',
    'middle_east_eurasia',
    'latin_america',
    'africa',
];

export function GlassCitySelect({
    value,
    onChange,
    cities,
    placeholder = 'Select Hub…',
    globalLabel = 'Global View (200 Hubs)',
    allowGlobal = true,
    variant = 'pill',
    className = '',
    menuWidth = 320,
    align = 'left',
    ariaLabel,
    disabled = false,
}: GlassCitySelectProps) {
    const [isOpen, setIsOpen] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const triggerRef = useRef<HTMLButtonElement | null>(null);
    const menuRef = useRef<HTMLDivElement | null>(null);
    const searchInputRef = useRef<HTMLInputElement | null>(null);

    const selectedCity = useMemo(() => {
        return cities.find((c) => c.name.toLowerCase() === value.toLowerCase());
    }, [cities, value]);

    const displayText = useMemo(() => {
        if (!value) return allowGlobal ? globalLabel : placeholder;
        if (selectedCity) return `${selectedCity.name} (${selectedCity.countryCode})`;
        return value;
    }, [value, selectedCity, allowGlobal, globalLabel, placeholder]);

    const [coords, setCoords] = useState<{
        top?: number;
        bottom?: number;
        left: number;
        width: number;
        openUp: boolean;
    } | null>(null);

    const updatePosition = useCallback(() => {
        if (!triggerRef.current) return;
        const rect = triggerRef.current.getBoundingClientRect();
        const effectiveWidth = Math.max(rect.width, menuWidth);

        const spaceBelow = window.innerHeight - rect.bottom;
        const spaceAbove = rect.top;
        const openUp = spaceBelow < 340 && spaceAbove > spaceBelow;

        let leftPos = align === 'right' ? rect.right - effectiveWidth : rect.left;
        if (leftPos + effectiveWidth > window.innerWidth - 12) {
            leftPos = window.innerWidth - effectiveWidth - 12;
        }
        if (leftPos < 12) {
            leftPos = 12;
        }

        if (openUp) {
            setCoords({
                bottom: window.innerHeight - rect.top + 6,
                left: leftPos,
                width: effectiveWidth,
                openUp: true,
            });
        } else {
            setCoords({
                top: rect.bottom + 6,
                left: leftPos,
                width: effectiveWidth,
                openUp: false,
            });
        }
    }, [menuWidth, align]);

    const toggleOpen = () => {
        if (disabled) return;
        if (!isOpen) {
            updatePosition();
            setSearchQuery('');
            setIsOpen(true);
        } else {
            setIsOpen(false);
        }
    };

    // Auto-focus search input when opened
    useEffect(() => {
        if (isOpen) {
            const timer = setTimeout(() => {
                searchInputRef.current?.focus();
            }, 60);
            return () => clearTimeout(timer);
        }
    }, [isOpen]);

    // Close on click outside & window resize
    useEffect(() => {
        if (!isOpen) return;

        const handleMouseDown = (e: MouseEvent | TouchEvent) => {
            const target = e.target as Node;
            if (
                triggerRef.current?.contains(target) ||
                menuRef.current?.contains(target)
            ) {
                return;
            }
            setIsOpen(false);
        };

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                setIsOpen(false);
                triggerRef.current?.focus();
            }
        };

        const handleReposition = () => {
            updatePosition();
        };

        document.addEventListener('mousedown', handleMouseDown);
        document.addEventListener('touchstart', handleMouseDown);
        window.addEventListener('keydown', handleKeyDown);
        window.addEventListener('resize', handleReposition);
        window.addEventListener('scroll', handleReposition, true);

        return () => {
            document.removeEventListener('mousedown', handleMouseDown);
            document.removeEventListener('touchstart', handleMouseDown);
            window.removeEventListener('keydown', handleKeyDown);
            window.removeEventListener('resize', handleReposition);
            window.removeEventListener('scroll', handleReposition, true);
        };
    }, [isOpen, updatePosition]);

    // Filter cities by search query
    const filteredCities = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) return cities;
        return cities.filter(
            (c) =>
                c.name.toLowerCase().includes(q) ||
                c.countryCode.toLowerCase().includes(q) ||
                c.region.toLowerCase().includes(q)
        );
    }, [cities, searchQuery]);

    // Group filtered cities by macro-region
    const groupedCities = useMemo(() => {
        return REGION_ORDER.map((macro) => {
            const macroCities = filteredCities.filter(
                (c) => getMacroRegion(c.region) === macro
            );
            return {
                macro,
                label: MACRO_REGION_LABELS[macro],
                cities: macroCities.sort((a, b) => a.name.localeCompare(b.name)),
            };
        }).filter((group) => group.cities.length > 0);
    }, [filteredCities]);

    const handleSelect = (cityName: string) => {
        onChange(cityName);
        setIsOpen(false);
        triggerRef.current?.focus();
    };

    const getTriggerClasses = () => {
        if (variant === 'pill') {
            return `flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs sm:text-sm font-medium text-white transition-all cursor-pointer select-none group min-w-0 ${
                isOpen
                    ? 'bg-white/[0.12] text-white shadow-[0_0_20px_rgba(255,255,255,0.1)] ring-1 ring-white/25'
                    : 'hover:bg-white/[0.07] hover:text-white text-white/90'
            } ${className}`;
        }
        if (variant === 'row') {
            return `flex items-center justify-end gap-2 text-xs font-medium text-right text-white transition-all cursor-pointer select-none group py-0.5 px-2 rounded-xl hover:bg-white/[0.06] ${
                isOpen ? 'bg-white/[0.1] ring-1 ring-white/20' : ''
            } ${className}`;
        }
        // box (e.g. Nomad panel)
        return `w-full flex items-center justify-between gap-2 rounded-xl bg-black/30 border border-white/15 px-3.5 py-2.5 text-xs font-medium text-white transition-all cursor-pointer select-none group ${
            isOpen ? 'border-white/35 ring-1 ring-white/20' : 'hover:border-white/25'
        } ${className}`;
    };

    return (
        <div className="relative inline-block text-left w-full sm:w-auto">
            <button
                ref={triggerRef}
                type="button"
                aria-haspopup="dialog"
                aria-expanded={isOpen}
                aria-label={ariaLabel || placeholder}
                onClick={toggleOpen}
                disabled={disabled}
                className={getTriggerClasses()}
            >
                <div className="flex items-center gap-2 min-w-0 truncate">
                    <span className="truncate max-w-[190px] sm:max-w-[260px]">
                        {displayText}
                    </span>
                </div>
                <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 20 20"
                    fill="currentColor"
                    className={`w-3.5 h-3.5 text-white/50 group-hover:text-white/80 transition-transform duration-200 shrink-0 ${
                        isOpen ? 'rotate-180 text-blue-200' : ''
                    }`}
                >
                    <path
                        fillRule="evenodd"
                        d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"
                        clipRule="evenodd"
                    />
                </svg>
            </button>

            {/* Floating Searchable Combobox Popover */}
            {isOpen &&
                coords &&
                typeof document !== 'undefined' &&
                createPortal(
                    <div
                        ref={menuRef}
                        style={{
                            position: 'fixed',
                            ...(coords.top !== undefined ? { top: `${coords.top}px` } : {}),
                            ...(coords.bottom !== undefined ? { bottom: `${coords.bottom}px` } : {}),
                            left: `${coords.left}px`,
                            width: `${coords.width}px`,
                        }}
                        className={`z-[9999] flex flex-col rounded-2xl bg-slate-950/92 backdrop-blur-2xl border border-white/[0.14] text-white shadow-[0_24px_60px_rgba(0,0,0,0.75),inset_0_1px_0_rgba(255,255,255,0.12)] p-2 focus:outline-none overflow-hidden animate-in fade-in zoom-in-95 duration-150 ${
                            coords.openUp ? 'origin-bottom' : 'origin-top'
                        }`}
                    >
                        {/* Search Input Bar */}
                        <div className="relative mb-2 shrink-0">
                            <svg
                                xmlns="http://www.w3.org/2000/svg"
                                viewBox="0 0 20 20"
                                fill="currentColor"
                                className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-white/40 pointer-events-none"
                            >
                                <path
                                    fillRule="evenodd"
                                    d="M9 3.5a5.5 5.5 0 100 11 5.5 5.5 0 000-11zM2 9a7 7 0 1112.452 4.391l3.328 3.329a.75.75 0 11-1.06 1.06l-3.329-3.328A7 7 0 012 9z"
                                    clipRule="evenodd"
                                />
                            </svg>
                            <input
                                ref={searchInputRef}
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Search 200 hubs or country..."
                                className="w-full rounded-xl bg-white/[0.05] border border-white/10 pl-8 pr-7 py-1.5 text-xs text-white placeholder-white/40 focus:outline-none focus:border-blue-400/40 focus:bg-white/[0.08] transition-all"
                            />
                            {searchQuery && (
                                <button
                                    type="button"
                                    onClick={() => setSearchQuery('')}
                                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-white/40 hover:text-white transition-colors cursor-pointer"
                                >
                                    ✕
                                </button>
                            )}
                        </div>

                        {/* City List */}
                        <div className="max-h-72 overflow-y-auto custom-scrollbar space-y-2 pr-0.5">
                            {/* Global Option */}
                            {allowGlobal && !searchQuery && (
                                <div className="pb-1 border-b border-white/[0.06]">
                                    <button
                                        type="button"
                                        onClick={() => handleSelect('')}
                                        className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-left transition-all cursor-pointer text-xs ${
                                            value === ''
                                                ? 'bg-blue-500/20 text-white font-medium border border-blue-400/30'
                                                : 'text-blue-200/90 hover:text-white hover:bg-white/[0.07] border border-transparent'
                                        }`}
                                    >
                                        <div className="flex items-center gap-2">
                                            <span className="text-sm">🌐</span>
                                            <span className="font-sans font-medium">
                                                {globalLabel}
                                            </span>
                                        </div>
                                        {value === '' && (
                                            <svg
                                                xmlns="http://www.w3.org/2000/svg"
                                                viewBox="0 0 20 20"
                                                fill="currentColor"
                                                className="w-3.5 h-3.5 text-blue-200"
                                            >
                                                <path
                                                    fillRule="evenodd"
                                                    d="M16.704 4.153a.75.75 0 01.143 1.052l-8 10.5a.75.75 0 01-1.127.075l-4.5-4.5a.75.75 0 011.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 011.05-.143z"
                                                    clipRule="evenodd"
                                                />
                                            </svg>
                                        )}
                                    </button>
                                </div>
                            )}

                            {groupedCities.length === 0 ? (
                                <div className="py-6 text-center text-xs text-white/45">
                                    No tech hubs matching &ldquo;{searchQuery}&rdquo;
                                </div>
                            ) : (
                                groupedCities.map((group) => (
                                    <div key={group.macro} className="space-y-0.5">
                                        <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-white/40 flex items-center justify-between">
                                            <span>{group.label}</span>
                                            <span className="font-mono text-[9px] text-white/30">
                                                {group.cities.length}
                                            </span>
                                        </div>

                                        {group.cities.map((city) => {
                                            const isSelected =
                                                city.name.toLowerCase() === value.toLowerCase();
                                            return (
                                                <button
                                                    key={city.name}
                                                    type="button"
                                                    onClick={() => handleSelect(city.name)}
                                                    className={`w-full flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl text-left transition-all cursor-pointer text-xs ${
                                                        isSelected
                                                            ? 'bg-blue-500/20 text-white font-medium shadow-[0_0_12px_rgba(147,197,253,0.15)] border border-blue-400/30'
                                                            : 'text-white/80 hover:text-white hover:bg-white/[0.07] border border-transparent'
                                                    }`}
                                                >
                                                    <div className="flex items-center gap-2 min-w-0">
                                                        <span className="truncate">{city.name}</span>
                                                        <span className="font-mono text-[10px] text-white/40 shrink-0">
                                                            {city.countryCode}
                                                        </span>
                                                        {city.isUnderdog && (
                                                            <span
                                                                className="text-[9px] font-mono text-amber-300 bg-amber-400/10 border border-amber-300/20 px-1 py-0.2 rounded shrink-0"
                                                                title="Sleeper Underdog Hub"
                                                            >
                                                                ★
                                                            </span>
                                                        )}
                                                    </div>

                                                    {isSelected && (
                                                        <svg
                                                            xmlns="http://www.w3.org/2000/svg"
                                                            viewBox="0 0 20 20"
                                                            fill="currentColor"
                                                            className="w-3.5 h-3.5 text-blue-200 shrink-0"
                                                        >
                                                            <path
                                                                fillRule="evenodd"
                                                                d="M16.704 4.153a.75.75 0 01.143 1.052l-8 10.5a.75.75 0 01-1.127.075l-4.5-4.5a.75.75 0 011.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 011.05-.143z"
                                                                clipRule="evenodd"
                                                            />
                                                        </svg>
                                                    )}
                                                </button>
                                            );
                                        })}
                                    </div>
                                ))
                            )}
                        </div>
                    </div>,
                    document.body
                )}
        </div>
    );
}
