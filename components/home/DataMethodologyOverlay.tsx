import React from 'react';

export function DataMethodologyOverlay({
    isOpen,
    onClose,
}: {
    isOpen: boolean;
    onClose: () => void;
}) {
    return (
        <div
            className={`fixed inset-0 z-50 flex flex-col bg-[#030712]/80 backdrop-blur-2xl overflow-y-auto transition-all duration-500 ease-in-out selection:bg-blue-400/30 selection:text-white ${
                isOpen ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8 pointer-events-none'
            }`}
        >
            <div className="flex-1 flex items-center justify-center p-6 min-h-screen">
                <div className="w-full max-w-2xl py-8">
                    <button
                        type="button"
                        onClick={onClose}
                        className="group inline-flex items-center gap-2 text-xs font-medium text-white/55 hover:text-white transition-colors mb-4 cursor-pointer"
                    >
                        <svg
                            xmlns="http://www.w3.org/2000/svg"
                            className="h-4 w-4 transition-transform group-hover:-translate-x-1"
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                            strokeWidth={1.75}
                        >
                            <path strokeLinecap="round" strokeLinejoin="round" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                        </svg>
                        Back to Globe
                    </button>

                    <div className="rounded-3xl bg-white/[0.05] backdrop-blur-2xl border border-white/[0.14] text-white shadow-[0_32px_90px_rgba(0,0,0,0.8)] p-7 md:p-9 space-y-6 relative overflow-hidden">
                        <div className="space-y-2 relative z-10">
                            <span className="text-[11px] uppercase tracking-[0.22em] text-blue-200/80">
                                Architecture &amp; Assumptions
                            </span>
                            <h1 className="text-2xl md:text-3xl font-semibold tracking-tight text-white">
                                Global Range Methodology
                            </h1>
                            <p className="text-sm text-white/75 leading-relaxed max-w-xl">
                                Here is how net kept ranges and purchasing power are modelled across 200 global tech
                                hubs and sleeper underdogs.
                            </p>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 relative z-10">
                            <section className="space-y-2 rounded-2xl bg-white/[0.03] border border-white/10 p-4">
                                <h2 className="text-xs font-medium text-blue-200">
                                    1. Ballpark Market Ranges (No False Precision)
                                </h2>
                                <p className="text-xs leading-relaxed text-white/65">
                                    Compensation and housing costs vary within every city. Instead of showing exact
                                    last digits, every hub in <code className="text-blue-200">data/europeCities.ts</code>{' '}
                                    models a realistic P25–P75 market band for Gross Pay, 1BR Rent (inner suburb to
                                    prime center), and Monthly Living Costs, rounded to clean ballpark increments.
                                </p>
                            </section>

                            <section className="space-y-2 rounded-2xl bg-white/[0.03] border border-white/10 p-4">
                                <h2 className="text-xs font-medium text-blue-200">
                                    2. 62-Country &amp; Sub-National Tax Engine
                                </h2>
                                <p className="text-xs leading-relaxed text-white/65">
                                    Every city maps to a statutory calculator in{' '}
                                    <code className="text-blue-200">data/taxRules.ts</code> covering 62 countries, US
                                    state income taxes (0% in WA/TX/FL/TN/NV/NH vs CA/NY), Canadian provinces, Swiss
                                    cantons, social security caps, and 24 inbound expat or tech-park tax regimes.
                                </p>
                            </section>
                        </div>

                        <section className="pt-5 border-t border-white/10 relative z-10 space-y-2">
                            <h2 className="text-xs font-medium text-blue-200">
                                3. 200 Global Hubs &amp; Sleeper Underdogs
                            </h2>
                            <p className="text-xs leading-relaxed text-white/65">
                                Alongside 41 European hubs and global Tier-1 centers (San Francisco, New York, London,
                                Zurich, Singapore, Tokyo), we include high-kept sleeper underdogs—such as US Research
                                Triangle &amp; 0%-tax secondary hubs, Taiwan semiconductor capitals (Hsinchu), Gulf
                                0%-tax hubs (Sharjah, Abu Dhabi, Manama, Riyadh), and low-tax IT zones in the Caucasus,
                                Central Asia, and Latin America.
                            </p>
                        </section>
                    </div>
                </div>
            </div>
        </div>
    );
}
