import React from 'react';

interface GpuProgressBarProps {
  /** Fill percentage (0..100). */
  percent: number;
  /** Whether the current document/locale is RTL. */
  isRtl: boolean;
  /** Track utility classes (height, background, width, etc.). */
  trackClassName?: string;
  /** Fill color classes. */
  fillClassName: string;
  /** Optional mount fill-in animation (ideal when opening Analytics). */
  animateOnMount?: boolean;
  /** Optional stagger delay in ms for mount fill-in. */
  delayMs?: number;
}

/**
 * 100% GPU-composited progress bar using `clip-path` for smooth value transitions
 * and `transform: scaleX()` for mount reveals (zero layout/width thrashing, 120fps).
 */
export const GpuProgressBar: React.FC<GpuProgressBarProps> = ({
  percent,
  isRtl,
  trackClassName = 'w-full h-1.5 rounded-full bg-light-surface-container-low dark:bg-dark-card-low',
  fillClassName,
  animateOnMount = false,
  delayMs = 0,
}) => {
  const clamped = Math.max(0, Math.min(100, Number.isFinite(percent) ? percent : 0));
  const hiddenPct = Number((100 - clamped).toFixed(2));
  const clipPath = isRtl
    ? `inset(0 0 0 ${hiddenPct}% round 9999px)`
    : `inset(0 ${hiddenPct}% 0 0 round 9999px)`;

  return (
    <div className={`${trackClassName} overflow-hidden`}>
      <div
        className={`w-full h-full ${animateOnMount ? 'animate-bar-reveal-x' : ''}`}
        style={
          animateOnMount && delayMs > 0
            ? { animationDelay: `${delayMs}ms` }
            : undefined
        }
      >
        <div
          className={`w-full h-full rounded-full gpu-bar-fill ${fillClassName}`}
          style={{ clipPath }}
        />
      </div>
    </div>
  );
};
