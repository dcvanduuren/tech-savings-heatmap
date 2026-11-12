export function AboutOverlay({
    isOpen,
    onClose,
    onOpenMethodology,
}: {
    isOpen: boolean;
    onClose: () => void;
    onOpenMethodology: () => void;
}) {
    return (
        <div
            className={`fixed inset-0 z-50 flex flex-col bg-[#030712]/80 backdrop-blur-2xl overflow-y-auto transition-all duration-500 ease-in-out selection:bg-blue-400/30 selection:text-white ${
                isOpen ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8 pointer-events-none'
            }`}
        >
            <div className="flex-1 flex items-center justify-center p-6 min-h-screen">
                <div className="w-full max-w-lg py-8">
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

                    <div className="rounded-3xl bg-white/[0.05] backdrop-blur-2xl border border-white/[0.14] text-white shadow-[0_32px_90px_rgba(0,0,0,0.75)] p-7 md:p-9 space-y-6 relative overflow-hidden">
                        <div className="space-y-2 relative z-10">
                            <span className="text-[11px] uppercase tracking-[0.22em] text-blue-200/80">
                                About kept.
                            </span>
                            <h1 className="text-2xl md:text-3xl font-semibold tracking-tight text-white">
                                Global Purchasing Power, Without False Precision
                            </h1>
                        </div>

                        <section className="space-y-2 relative z-10">
                            <h2 className="text-[11px] font-medium uppercase tracking-wider text-blue-200/80">
                                The Mission
                            </h2>
                            <p className="text-sm leading-relaxed text-white/75">
                                <span className="text-white font-medium">kept.</span> helps engineers, designers, and
                                product builders discover where their skills let them keep the most across{' '}
                                <span className="text-white font-medium">200 global tech hubs</span>. Headline gross
                                salaries hide massive differences in progressive taxes, state/provincial levies, expat
                                tax regimes, and local rent.
                            </p>
                        </section>

                        <section className="space-y-2 relative z-10">
                            <h2 className="text-[11px] font-medium uppercase tracking-wider text-blue-200/80">
                                200 Hubs, Sleeper Underdogs &amp; Ballpark Ranges
                            </h2>
                            <p className="text-sm leading-relaxed text-white/75">
                                Coverage spans 41 European hubs plus 159 cities across North America, Asia-Pacific, the
                                Middle East, Eurasia, Latin America, and Africa—including unexpected sleeper hubs where
                                low taxes and affordable housing outperform famous Tier-1 cities. Instead of pretending
                                single-euro precision exists, we model realistic P25–P75 ballpark ranges.
                            </p>
                        </section>

                        <section className="pt-5 border-t border-white/10 relative z-10 flex flex-col items-start gap-4">
                            <div>
                                <h2 className="text-[11px] font-medium uppercase tracking-wider text-white/60 mb-1">
                                    Open Methodology
                                </h2>
                                <p className="text-white/55 leading-relaxed text-xs">
                                    Read how our 62-country tax engine, ballpark range bands, and expat/tech-zone perks
                                    are calculated.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={onOpenMethodology}
                                className="inline-flex items-center justify-center gap-2 rounded-xl bg-white/10 hover:bg-white/15 text-white border border-white/15 px-4 py-2.5 text-xs font-medium transition-all cursor-pointer"
                            >
                                Read Methodology &rarr;
                            </button>
                        </section>
                    </div>
                </div>
            </div>
        </div>
    );
}
