"use client";

import React, { useState, useRef, useEffect, useCallback, useId } from 'react';
import { createPortal } from 'react-dom';

export type GlassSelectOption<T extends string = string> = {
    value: T;
    label: string;
    sublabel?: string;
    badge?: string;
    icon?: React.ReactNode;
};

export type GlassSelectProps<T extends string = string> = {
    value: T;
    onChange: (value: T) => void;
    options: GlassSelectOption<T>[];
    placeholder?: string;
    variant?: 'pill' | 'row' | 'compact';
    className?: string;
    menuWidth?: number;
    align?: 'left' | 'right';
    ariaLabel?: string;
    disabled?: boolean;
};

export function GlassSelect<T extends string = string>({
    value,
    onChange,
    options,
    placeholder = 'Select…',
    variant = 'pill',
    className = '',
    menuWidth,
    align = 'left',
    ariaLabel,
    disabled = false,
}: GlassSelectProps<T>) {
    const [isOpen, setIsOpen] = useState(false);
    const triggerRef = useRef<HTMLButtonElement | null>(null);
    const menuRef = useRef<HTMLDivElement | null>(null);
    const listboxId = useId();

    const selectedOption = options.find((opt) => opt.value === value);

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
        const effectiveWidth = menuWidth || Math.max(rect.width, 210);

        const spaceBelow = window.innerHeight - rect.bottom;
        const spaceAbove = rect.top;
        const openUp = spaceBelow < 240 && spaceAbove > spaceBelow;

        let leftPos = align === 'right' ? rect.right - effectiveWidth : rect.left;
        // Keep within viewport padding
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
            setIsOpen(true);
        } else {
            setIsOpen(false);
        }
    };

    // Close on click outside & window events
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

    // Keyboard navigation within list
    const handleListKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            const currIdx = options.findIndex((o) => o.value === value);
            const nextIdx = (currIdx + 1) % options.length;
            onChange(options[nextIdx].value);
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            const currIdx = options.findIndex((o) => o.value === value);
            const prevIdx = (currIdx - 1 + options.length) % options.length;
            onChange(options[prevIdx].value);
        } else if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setIsOpen(false);
            triggerRef.current?.focus();
        }
    };

    // Style variants for trigger
    const getTriggerClasses = () => {
        if (variant === 'pill') {
            return `flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs sm:text-sm font-medium text-white transition-all cursor-pointer select-none group ${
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
        // compact
        return `flex items-center justify-between gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-white transition-all cursor-pointer select-none ${
            isOpen ? 'bg-white/[0.12] ring-1 ring-white/20' : 'hover:bg-white/[0.06]'
        } ${className}`;
    };

    return (
        <div className="relative inline-block text-left">
            <button
                ref={triggerRef}
                type="button"
                aria-haspopup="listbox"
                aria-expanded={isOpen}
                aria-label={ariaLabel || placeholder}
                aria-controls={listboxId}
                onClick={toggleOpen}
                disabled={disabled}
                className={getTriggerClasses()}
            >
                <span className="truncate max-w-[190px] sm:max-w-[240px]">
                    {selectedOption?.label || placeholder}
                </span>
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

            {/* Floating Glass Popover via Portal */}
            {isOpen &&
                coords &&
                typeof document !== 'undefined' &&
                createPortal(
                    <div
                        ref={menuRef}
                        id={listboxId}
                        role="listbox"
                        tabIndex={0}
                        onKeyDown={handleListKeyDown}
                        style={{
                            position: 'fixed',
                            ...(coords.top !== undefined ? { top: `${coords.top}px` } : {}),
                            ...(coords.bottom !== undefined ? { bottom: `${coords.bottom}px` } : {}),
                            left: `${coords.left}px`,
                            width: `${coords.width}px`,
                        }}
                        className={`z-[9999] rounded-2xl bg-slate-950/90 backdrop-blur-2xl border border-white/[0.14] text-white shadow-[0_20px_50px_rgba(0,0,0,0.7),inset_0_1px_0_rgba(255,255,255,0.12)] p-1.5 focus:outline-none overflow-hidden animate-in fade-in zoom-in-95 duration-150 ${
                            coords.openUp ? 'origin-bottom' : 'origin-top'
                        }`}
                    >
                        <div className="max-h-64 overflow-y-auto custom-scrollbar space-y-0.5">
                            {options.map((option) => {
                                const isSelected = option.value === value;
                                return (
                                    <button
                                        key={option.value}
                                        type="button"
                                        role="option"
                                        aria-selected={isSelected}
                                        onClick={() => {
                                            onChange(option.value);
                                            setIsOpen(false);
                                            triggerRef.current?.focus();
                                        }}
                                        className={`w-full flex items-center justify-between gap-3 px-3 py-2 rounded-xl text-left transition-all cursor-pointer text-xs ${
                                            isSelected
                                                ? 'bg-blue-500/20 text-white font-medium shadow-[0_0_15px_rgba(147,197,253,0.15)] border border-blue-400/30'
                                                : 'text-white/75 hover:text-white hover:bg-white/[0.07] border border-transparent'
                                        }`}
                                    >
                                        <div className="flex items-center gap-2 min-w-0">
                                            {option.icon && (
                                                <span className="shrink-0 text-white/60">
                                                    {option.icon}
                                                </span>
                                            )}
                                            <div className="min-w-0 truncate">
                                                <span className="truncate block font-sans">
                                                    {option.label}
                                                </span>
                                                {option.sublabel && (
                                                    <span className="block text-[10px] text-white/45 truncate mt-0.5">
                                                        {option.sublabel}
                                                    </span>
                                                )}
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-1.5 shrink-0">
                                            {option.badge && (
                                                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-md bg-white/[0.08] text-white/60">
                                                    {option.badge}
                                                </span>
                                            )}
                                            {isSelected && (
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
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                    </div>,
                    document.body
                )}
        </div>
    );
}
