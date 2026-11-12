import { useState } from 'react';

export function Accordion({
    title,
    children,
    defaultOpen = false,
}: {
    title: string;
    children: React.ReactNode;
    defaultOpen?: boolean;
}) {
    const [isOpen, setIsOpen] = useState(defaultOpen);

    return (
        <div className="flex-shrink-0 space-y-2.5">
            <button
                type="button"
                onClick={() => setIsOpen(!isOpen)}
                className="w-full flex items-center justify-between pt-3 border-t border-white/10 hover:border-white/25 transition-colors group cursor-pointer"
            >
                <h3 className="font-sans font-medium text-white/80 text-xs uppercase tracking-[0.16em] group-hover:text-white transition-colors">
                    {title}
                </h3>
                <svg
                    xmlns="http://www.w3.org/2000/svg"
                    fill="none"
                    viewBox="0 0 24 24"
                    strokeWidth={2}
                    stroke="currentColor"
                    className={`w-3.5 h-3.5 text-white/50 group-hover:text-white transition-transform duration-300 ${
                        isOpen ? 'rotate-180' : ''
                    }`}
                >
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
                </svg>
            </button>

            <div
                className={`overflow-hidden transition-all duration-500 ease-in-out ${
                    isOpen ? 'max-h-[950px] opacity-100' : 'max-h-0 opacity-0'
                }`}
            >
                <div className="pb-1 pt-1">{children}</div>
            </div>
        </div>
    );
}
