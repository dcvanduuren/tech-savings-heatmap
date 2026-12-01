import { useState, useRef, useEffect, useCallback } from 'react';

export type DropdownCoords = {
  top?: number;
  bottom?: number;
  left: number;
  width: number;
  openUp: boolean;
};

export type UseGlassDropdownOptions = {
  menuWidth?: number;
  minWidth?: number;
  align?: 'left' | 'right';
  flipThreshold?: number;
  disabled?: boolean;
  onOpen?: () => void;
};

/**
 * Shared portal positioning, outside-click dismissal, Escape handling,
 * and scroll/resize repositioning for GlassSelect and GlassCitySelect.
 */
export function useGlassDropdown({
  menuWidth,
  minWidth = 210,
  align = 'left',
  flipThreshold = 240,
  disabled = false,
  onOpen,
}: UseGlassDropdownOptions) {
  const [isOpen, setIsOpen] = useState(false);
  const [coords, setCoords] = useState<DropdownCoords | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const updatePosition = useCallback(() => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const effectiveWidth = menuWidth
      ? Math.max(rect.width, menuWidth)
      : Math.max(rect.width, minWidth);

    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    const openUp = spaceBelow < flipThreshold && spaceAbove > spaceBelow;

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
  }, [menuWidth, minWidth, align, flipThreshold]);

  const toggleOpen = useCallback(() => {
    if (disabled) return;
    if (!isOpen) {
      updatePosition();
      onOpen?.();
      setIsOpen(true);
    } else {
      setIsOpen(false);
    }
  }, [disabled, isOpen, updatePosition, onOpen]);

  useEffect(() => {
    if (!isOpen) return;

    const handleMouseDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) {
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

  return {
    isOpen,
    setIsOpen,
    coords,
    triggerRef,
    menuRef,
    toggleOpen,
  };
}
