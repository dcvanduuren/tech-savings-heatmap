"use client";

import { useState, useCallback, useEffect } from 'react';
import dynamic from 'next/dynamic';
import {
    CityData,
    UserProfile,
    USER_PROFILE_STORAGE_KEY,
    ROLE_LABELS,
    LEVEL_LABELS,
    LIFESTYLE_LABELS,
    sanitizeUserProfile,
} from '../../types/city';
import { HorizonWelcome } from '../onboarding/HorizonWelcome';
import { AboutOverlay } from './AboutOverlay';
import { DataMethodologyOverlay } from './DataMethodologyOverlay';

const MapView = dynamic(() => import('../map/MapView'), { ssr: false });

export function HomeClient({ initialCities }: { initialCities: CityData[] }) {
    const [isOnboarded, setIsOnboarded] = useState(false);
    const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
    const [launchMode, setLaunchMode] = useState<'fresh' | 'resume'>('fresh');
    const [launchVersion, setLaunchVersion] = useState(0);
    const [isAboutOpen, setIsAboutOpen] = useState(false);
    const [isMethodologyOpen, setIsMethodologyOpen] = useState(false);

    useEffect(() => {
        try {
            const raw = localStorage.getItem(USER_PROFILE_STORAGE_KEY);
            if (raw) {
                const parsed = sanitizeUserProfile(JSON.parse(raw));
                if (parsed) {
                    setUserProfile(parsed);
                }
            }
        } catch {
            // Ignore malformed storage
        }
    }, []);

    const handleLaunchMap = useCallback((profile: UserProfile, mode: 'fresh' | 'resume' = 'fresh') => {
        setUserProfile(profile);
        setLaunchMode(mode);
        setLaunchVersion((v) => v + 1);
        setIsOnboarded(true);
    }, []);

    const handleProfileUpdate = useCallback((nextProfile: UserProfile) => {
        setUserProfile(nextProfile);
        try {
            localStorage.setItem(USER_PROFILE_STORAGE_KEY, JSON.stringify(nextProfile));
        } catch {
            // Ignore storage quota errors
        }
    }, []);

    const handleResetProfile = useCallback(() => {
        setIsOnboarded(false);
    }, []);

    const handleOpenAbout = useCallback(() => setIsAboutOpen(true), []);

    return (
        <>
            {/* Minimal Top Status Pill (visible when onboarded on the globe) */}
            {isOnboarded && (
                <div className="fixed top-6 left-1/2 -translate-x-1/2 z-40 flex items-center gap-3 pointer-events-auto">
                    <div className="flex items-center gap-3.5 rounded-full bg-white/[0.06] border border-white/[0.14] backdrop-blur-2xl px-5 py-2 text-white shadow-[0_12px_40px_rgba(0,0,0,0.45)]">
                        <span className="text-xs font-semibold uppercase tracking-[0.28em] text-white/90">
                            kept.
                        </span>
                        {userProfile && (
                            <>
                                <span className="h-3.5 w-px bg-white/15" />
                                <span className="text-xs text-white/75">
                                    {(LEVEL_LABELS[userProfile.level] ?? 'Senior').split(' ')[0]}{' '}
                                    {ROLE_LABELS[userProfile.role] ?? 'Software Engineer'}
                                    {userProfile.baselineCity ? ` · ${userProfile.baselineCity}` : ' · Global (200 Hubs)'}
                                    {userProfile.lifestyle && LIFESTYLE_LABELS[userProfile.lifestyle]
                                        ? ` · ${LIFESTYLE_LABELS[userProfile.lifestyle].title}`
                                        : ''}
                                    {userProfile.applyExpatPerk ? ' · Expat Perk' : ''}
                                </span>
                            </>
                        )}
                        <button
                            type="button"
                            onClick={handleResetProfile}
                            className="ml-1 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 px-3 py-1 text-[11px] font-medium text-blue-100 hover:text-white transition-all cursor-pointer"
                            title="Return to horizon screen"
                        >
                            Horizon View
                        </button>
                    </div>
                </div>
            )}

            {/* Minimal Cosmos-inspired Welcome Screen */}
            <HorizonWelcome
                isVisible={!isOnboarded}
                savedProfile={userProfile}
                onLaunch={handleLaunchMap}
                onOpenAbout={handleOpenAbout}
            />

            {/* 3D Three.js Earth Canvas — Full screen behind welcome overlay */}
            <div className={`fixed inset-0 z-0 ${isOnboarded ? '' : 'pointer-events-none'}`}>
                <div className="h-full w-full">
                    <MapView
                        initialCities={initialCities}
                        isOnboarded={isOnboarded}
                        userProfile={userProfile}
                        launchMode={launchMode}
                        launchVersion={launchVersion}
                        onUpdateProfile={handleProfileUpdate}
                        onResetProfile={handleResetProfile}
                        onOpenAbout={handleOpenAbout}
                    />
                </div>
            </div>

            {/* About Overlay */}
            <AboutOverlay
                isOpen={isAboutOpen}
                onClose={() => setIsAboutOpen(false)}
                onOpenMethodology={() => {
                    setIsAboutOpen(false);
                    setIsMethodologyOpen(true);
                }}
            />

            {/* Methodology Overlay */}
            <DataMethodologyOverlay
                isOpen={isMethodologyOpen}
                onClose={() => setIsMethodologyOpen(false)}
            />
        </>
    );
}
