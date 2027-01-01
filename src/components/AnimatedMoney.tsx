import React, { useEffect, useRef, useState } from 'react';
import type { Language } from '../types';
import { formatAmount, formatMoney } from '../utils/i18n';

interface AnimatedMoneyProps {
  value: number;
  currency?: string;
  lang: Language;
  decimals?: number;
  /** When true, formats with currency symbol via formatMoney; otherwise formats numeric amount only. */
  showCurrency?: boolean;
  className?: string;
}

const DURATION_MS = 240;

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/**
 * Subtle, zero-bloat tabular numeric transition (240ms ease-out).
 * Never animates on initial mount and immediately snaps when prefers-reduced-motion is enabled.
 */
export const AnimatedMoney: React.FC<AnimatedMoneyProps> = ({
  value,
  currency = 'SAR',
  lang,
  decimals,
  showCurrency = true,
  className,
}) => {
  const safeValue = Number.isFinite(value) ? value : 0;
  const [displayValue, setDisplayValue] = useState(safeValue);
  const currentRef = useRef(safeValue);
  const hasMountedRef = useRef(false);

  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      currentRef.current = safeValue;
      setDisplayValue(safeValue);
      return;
    }

    const from = currentRef.current;
    const delta = safeValue - from;
    if (Math.abs(delta) < 0.005 || prefersReducedMotion()) {
      currentRef.current = safeValue;
      setDisplayValue(safeValue);
      return;
    }

    let rafId = 0;
    const startTime = performance.now();

    const step = (now: number) => {
      const t = Math.min(1, (now - startTime) / DURATION_MS);
      // Smooth ease-out curve matching cubic-bezier(0.2, 0, 0, 1) feel without overshoot
      const eased = 1 - Math.pow(1 - t, 3);
      const next = t >= 1 ? safeValue : from + delta * eased;
      currentRef.current = next;
      setDisplayValue(next);
      if (t < 1) {
        rafId = requestAnimationFrame(step);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [safeValue]);

  const formatted = showCurrency
    ? formatMoney(displayValue, currency, lang, decimals)
    : formatAmount(displayValue, decimals ?? 2);

  return <span className={className}>{formatted}</span>;
};
