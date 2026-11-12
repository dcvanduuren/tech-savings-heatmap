"use client";

import React, { useState, useEffect, useMemo } from 'react';
import {
    ROLES,
    LEVELS,
    ROLE_LABELS,
    LEVEL_LABELS,
    RoleId,
    LevelId,
    UserProfile,
    USER_PROFILE_STORAGE_KEY,
    MAP_SESSION_STORAGE_KEY,
} from '../../types/city';
import { CITY_PROFILES } from '../../data/europeCities';
import { GlassSelect, GlassSelectOption } from '../ui/GlassSelect';
import { GlassCitySelect } from '../ui/GlassCitySelect';

export type HorizonWelcomeProps = {
    isVisible: boolean;
    savedProfile: UserProfile | null;
    onLaunch: (profile: UserProfile, mode?: 'fresh' | 'resume') => void;
    onOpenAbout?: () => void;
};

const DEFAULT_PROFILE: UserProfile = {
    role: 'software_engineer',
    level: 'senior',
    baselineCity: 'Amsterdam',
    household: 'single',
    lifestyle: 'citizen',
    applyExpatPerk: false,
    customGrossAnnual: null,
};

export function HorizonWelcome({
    isVisible,
    savedProfile,
    onLaunch,
    onOpenAbout,
}: HorizonWelcomeProps) {
    // The main option in the middle always lets the user start over fresh
    const [role, setRole] = useState<RoleId>(DEFAULT_PROFILE.role);
    const [level, setLevel] = useState<LevelId>(DEFAULT_PROFILE.level);
    const [baselineCity, setBaselineCity] = useState<string>(DEFAULT_PROFILE.baselineCity);
    const [isReady, setIsReady] = useState(false);

    useEffect(() => {
        const t = setTimeout(() => setIsReady(true), 80);
        return () => clearTimeout(t);
    }, []);

    const levelOptions = useMemo<GlassSelectOption<LevelId>[]>(() => {
        return LEVELS.map((l) => ({
            value: l,
            label: LEVEL_LABELS[l],
        }));
    }, []);

    const roleOptions = useMemo<GlassSelectOption<RoleId>[]>(() => {
        return ROLES.map((r) => ({
            value: r,
            label: ROLE_LABELS[r],
        }));
    }, []);

    // Starting over via the main center form resets profile & map session to clean defaults
    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        const freshProfile: UserProfile = {
            role,
            level,
            baselineCity,
            household: DEFAULT_PROFILE.household,
            lifestyle: DEFAULT_PROFILE.lifestyle,
            applyExpatPerk: DEFAULT_PROFILE.applyExpatPerk,
            customGrossAnnual: DEFAULT_PROFILE.customGrossAnnual,
        };
        try {
            localStorage.setItem(USER_PROFILE_STORAGE_KEY, JSON.stringify(freshProfile));
            localStorage.removeItem(MAP_SESSION_STORAGE_KEY);
        } catch {
            // Ignore storage quota errors
        }
        onLaunch(freshProfile, 'fresh');
    };

    const resumeSummary = useMemo(() => {
        if (!savedProfile) return '';
        const levelShort = (LEVEL_LABELS[savedProfile.level] ?? 'Senior').split(' ')[0];
        const roleLabel = ROLE_LABELS[savedProfile.role] ?? 'Software Engineer';
        const cityLabel = savedProfile.baselineCity || 'Global';
        return `${levelShort} ${roleLabel} · ${cityLabel}`;
    }, [savedProfile]);

    return (
        <div
            className={`fixed inset-0 z-30 flex flex-col justify-between transition-all duration-[1200ms] ease-out ${
                isVisible ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
            }`}
            aria-hidden={!isVisible}
        >
            {/* Minimal Top Header — Cosmos style */}
            <header className="relative z-10 flex items-center justify-between px-8 py-7 md:px-14">
                <span className="text-sm font-semibold uppercase tracking-[0.35em] text-white/90">
                    kept.
                </span>

                <div className="flex items-center gap-4 sm:gap-6">
                    {savedProfile && (
                        <button
                            type="button"
                            onClick={() => onLaunch(savedProfile, 'resume')}
                            className="group flex items-center gap-2 rounded-full bg-white/[0.07] hover:bg-white/[0.14] border border-white/15 hover:border-blue-300/40 backdrop-blur-xl px-4 py-1.5 text-xs font-medium text-blue-100 hover:text-white shadow-[0_8px_24px_rgba(0,0,0,0.4)] transition-all cursor-pointer"
                            title="Resume right where you left off"
                        >
                            <span className="h-1.5 w-1.5 rounded-full bg-blue-300 shadow-[0_0_8px_rgba(147,197,253,0.9)]" />
                            <span>Resume ({resumeSummary})</span>
                            <span className="text-blue-200 group-hover:translate-x-0.5 transition-transform">&rarr;</span>
                        </button>
                    )}
                    {onOpenAbout && (
                        <button
                            type="button"
                            onClick={onOpenAbout}
                            className="text-xs font-medium text-white/60 hover:text-white transition-colors cursor-pointer"
                        >
                            Methodology
                        </button>
                    )}
                </div>
            </header>

            {/* Center Minimal Cosmos Typography & Effortless Inline Pill Bar */}
            <main className="relative z-10 mx-auto flex w-full max-w-4xl flex-1 flex-col items-center justify-center px-6 text-center">
                <div
                    className={`transition-all duration-1000 ease-out ${
                        isReady ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
                    }`}
                >
                    <p className="text-xs sm:text-sm font-normal tracking-wide text-blue-100/75 mb-4">
                        Global tech compensation ranges, taxes &amp; real purchasing power across 200 hubs
                    </p>
                    <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight text-white leading-[1.15] max-w-2xl mx-auto drop-shadow-[0_8px_30px_rgba(0,0,0,0.65)]">
                        Discover where your skills let you keep the most.
                    </h1>
                </div>

                {/* Minimal Horizontal Glass Pill Bar (Integrated Action Button) */}
                <form
                    onSubmit={handleSubmit}
                    className={`mt-10 w-full sm:w-auto max-w-full flex justify-center transition-all duration-1000 delay-150 ease-out ${
                        isReady ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-6'
                    }`}
                >
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center rounded-2xl sm:rounded-full bg-slate-950/40 border border-white/[0.14] backdrop-blur-2xl p-1.5 pl-3 sm:pl-3.5 pr-1.5 gap-1.5 sm:gap-2 shadow-[0_20px_60px_rgba(0,0,0,0.65)] hover:border-white/25 transition-all w-full max-w-sm sm:max-w-none sm:w-fit">
                        {/* Seniority */}
                        <GlassSelect<LevelId>
                            value={level}
                            onChange={setLevel}
                            options={levelOptions}
                            variant="pill"
                            menuWidth={180}
                            ariaLabel="Seniority level"
                        />

                        <div className="hidden sm:block h-5 w-px bg-white/15 shrink-0" />

                        {/* Role */}
                        <GlassSelect<RoleId>
                            value={role}
                            onChange={setRole}
                            options={roleOptions}
                            variant="pill"
                            menuWidth={240}
                            ariaLabel="Tech role"
                        />

                        <div className="hidden sm:block h-5 w-px bg-white/15 shrink-0" />

                        {/* Baseline City */}
                        <GlassCitySelect
                            value={baselineCity}
                            onChange={setBaselineCity}
                            cities={CITY_PROFILES}
                            allowGlobal={true}
                            globalLabel="Global View (200 Hubs)"
                            variant="pill"
                            menuWidth={320}
                            ariaLabel="Baseline city"
                        />

                        {/* Primary Soft White Explore Button — Nestled Inside Pill */}
                        <button
                            type="submit"
                            className="rounded-xl sm:rounded-full bg-white hover:bg-blue-50 px-5 py-2.5 text-xs font-semibold tracking-wider uppercase text-slate-950 shadow-[0_0_20px_rgba(255,255,255,0.35)] hover:shadow-[0_0_30px_rgba(255,255,255,0.65)] transition-all shrink-0 cursor-pointer flex items-center justify-center gap-1.5"
                        >
                            <span>Explore</span>
                            <span className="text-sm font-bold leading-none">&rarr;</span>
                        </button>
                    </div>
                </form>
            </main>

            {/* Bottom Minimal Prompt */}
            <footer className="relative z-10 pb-8 flex flex-col items-center text-white/40 pointer-events-none">
                <span className="text-[11px] sm:text-xs tracking-wide text-white/45">
                    200 global tech hubs &amp; 30 sleeper underdogs compared in real time
                </span>
            </footer>
        </div>
    );
}
