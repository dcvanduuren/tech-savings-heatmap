import React, { useMemo } from 'react';
import { EUROPE_CITIES } from '../../data/europeCities';
import { CityData } from '../../types/city';
import { formatEuroRange } from '../../utils/formatRange';
import { GlassCitySelect } from '../ui/GlassCitySelect';

export type NomadPanelProps = {
    cities?: CityData[];
    roleKey?: string;
    isNomadMode: boolean;
    setIsNomadMode: (mode: boolean) => void;
    arbitrageMode: 'work' | 'home';
    setArbitrageMode: (mode: 'work' | 'home') => void;
    arbitrationCityId: string;
    setArbitrationCityId: (id: string) => void;
};

export function NomadPanel({
    cities = EUROPE_CITIES,
    roleKey = 'average_average',
    isNomadMode,
    setIsNomadMode,
    arbitrageMode,
    setArbitrageMode,
    arbitrationCityId,
    setArbitrationCityId,
}: NomadPanelProps) {
    const sortedCities = useMemo(
        () => [...cities].sort((a, b) => a.name.localeCompare(b.name)),
        [cities]
    );
    const anchor = useMemo(
        () => cities.find((c) => c.name === arbitrationCityId),
        [cities, arbitrationCityId]
    );

    return (
        <div className="w-full flex-shrink-0 space-y-4 text-slate-100">
            <div className="space-y-4">
                {/* Go Nomad Toggle */}
                <div className="flex items-center justify-between rounded-2xl bg-white/[0.04] border border-white/10 p-3.5">
                    <div>
                        <h3 className="text-xs font-medium text-white">Geo-Arbitrage Mode</h3>
                        <p className="text-[11px] text-white/50 mt-0.5">
                            Earn in one hub, live in another.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={() => setIsNomadMode(!isNomadMode)}
                        className={`relative inline-flex h-5 w-10 flex-shrink-0 items-center rounded-full transition-colors focus:outline-none cursor-pointer ${
                            isNomadMode
                                ? 'bg-blue-400 shadow-[0_0_16px_rgba(147,197,253,0.55)]'
                                : 'bg-white/15'
                        }`}
                    >
                        <span
                            className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                                isNomadMode ? 'translate-x-5' : 'translate-x-1'
                            }`}
                        />
                    </button>
                </div>

                {isNomadMode && (
                    <div className="space-y-3.5 pt-1">
                        {/* Segmented Control */}
                        <div className="flex rounded-xl bg-black/30 border border-white/10 p-1">
                            <button
                                type="button"
                                onClick={() => setArbitrageMode('work')}
                                className={`flex-1 rounded-lg py-1.5 text-[11px] font-medium transition-all cursor-pointer ${
                                    arbitrageMode === 'work'
                                        ? 'bg-white/15 text-white border border-white/20 shadow-sm'
                                        : 'text-white/50 hover:text-white/80'
                                }`}
                            >
                                Work Base
                            </button>
                            <button
                                type="button"
                                onClick={() => setArbitrageMode('home')}
                                className={`flex-1 rounded-lg py-1.5 text-[11px] font-medium transition-all cursor-pointer ${
                                    arbitrageMode === 'home'
                                        ? 'bg-white/15 text-white border border-white/20 shadow-sm'
                                        : 'text-white/50 hover:text-white/80'
                                }`}
                            >
                                Home Base
                            </button>
                        </div>

                        {/* City Selector */}
                        <div>
                            <label className="block text-[10px] uppercase tracking-wider text-white/50 mb-1.5">
                                {arbitrageMode === 'work' ? 'Remote Income Source' : 'Living Base'}
                            </label>
                            <GlassCitySelect
                                value={arbitrationCityId}
                                onChange={setArbitrationCityId}
                                cities={sortedCities}
                                allowGlobal={true}
                                globalLabel="None (Default Baseline)"
                                variant="box"
                                menuWidth={300}
                                ariaLabel={arbitrageMode === 'work' ? 'Remote Income Source' : 'Living Base'}
                            />
                        </div>

                        {anchor && (
                            <div className="rounded-xl bg-blue-400/[0.08] p-3 border border-blue-300/20">
                                <p className="text-[11px] text-blue-100/85 leading-relaxed">
                                    {arbitrageMode === 'work'
                                        ? `City glows reflect earning ${anchor.name}'s net pay (${formatEuroRange(
                                              anchor.salaryNetRange?.[roleKey] ?? anchor.salaryNetRange?.['average_average'],
                                              anchor.salaryNet[roleKey] ?? anchor.salaryNet['average_average'],
                                              { compact: true }
                                          )}/mo) while paying local rent & living costs.`
                                        : `City glows reflect paying ${anchor.name}'s living costs (${formatEuroRange(
                                              [
                                                  anchor.rentRange[0] + anchor.livingRange[0],
                                                  anchor.rentRange[1] + anchor.livingRange[1],
                                              ],
                                              anchor.rent + anchor.living,
                                              { compact: true }
                                          )}/mo) while earning local salaries.`}
                                </p>
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}
