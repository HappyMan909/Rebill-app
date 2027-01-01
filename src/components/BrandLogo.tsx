import React, { useEffect, useState } from 'react';
import { resolveBrand } from '../data/brands';
import { resolveBadgeTokenFromHex } from '../data/palette';
import type { CustomBadge, LogoMode } from '../types';

interface BrandLogoProps {
  name: string;
  website?: string;
  logoMode?: LogoMode;
  brandColor?: string;
  brandTextColor?: string;
  brandShort?: string;
  customBadge?: CustomBadge;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  shape?: 'rounded' | 'circle';
  className?: string;
}

const SIZE_CLASSES = {
  xs: 'w-7 h-7 text-[11px]',
  sm: 'w-8 h-8 text-[12px]',
  md: 'w-10 h-10 text-[14px]',
  lg: 'w-11 h-11 text-[16px]',
};

const RADIUS_CLASSES = {
  xs: 'rounded-sm',
  sm: 'rounded-sm',
  md: 'rounded-md',
  lg: 'rounded-md',
};

export const BrandLogo: React.FC<BrandLogoProps> = ({
  name,
  website,
  logoMode = 'auto',
  brandColor,
  brandTextColor,
  brandShort,
  customBadge,
  size = 'md',
  shape = 'rounded',
  className = '',
}) => {
  const resolved = resolveBrand(name, website);
  // Prefer bundled offline logo first, then online favicon fallback
  const imgSrc =
    logoMode === 'auto'
      ? resolved.localLogoUrl || resolved.faviconUrl
      : undefined;
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [imgSrc]);

  const shapeClass = shape === 'circle' ? 'rounded-full' : RADIUS_CLASSES[size];
  const baseClass = `inline-flex items-center justify-center shrink-0 overflow-hidden select-none ${SIZE_CLASSES[size]} ${shapeClass} ${className}`;

  if (logoMode === 'custom' && customBadge) {
    const token = resolveBadgeTokenFromHex(customBadge.bgColor);
    if (token) {
      return (
        <span
          className={`${baseClass} ${token.badgeBg} ${token.badgeText} border ${token.badgeBorder}`}
          aria-hidden="true"
        >
          <span className="leading-none text-[1.15em]">{customBadge.emoji}</span>
        </span>
      );
    }
    return (
      <span
        className={`${baseClass} border border-black/5 dark:border-dark-border`}
        style={{
          backgroundColor: customBadge.bgColor,
          color: customBadge.textColor,
        }}
        aria-hidden="true"
      >
        <span className="leading-none text-[1.15em]">{customBadge.emoji}</span>
      </span>
    );
  }

  const bg = brandColor || resolved.bgColor;
  const fg = brandTextColor || resolved.textColor;
  const short = brandShort || resolved.short;

  if (imgSrc && !imgFailed) {
    return (
      <span
        className={`${baseClass} bg-light-surface-container-lowest dark:bg-dark-card-low border border-light-outline-variant dark:border-dark-border shadow-sm dark:shadow-none p-1`}
        aria-hidden="true"
      >
        <img
          src={imgSrc}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          className="w-full h-full object-contain rounded-[4px]"
          onError={() => setImgFailed(true)}
        />
      </span>
    );
  }

  const fallbackToken = resolveBadgeTokenFromHex(bg);
  if (fallbackToken) {
    return (
      <span
        className={`${baseClass} font-headline font-bold ${fallbackToken.badgeBg} ${fallbackToken.badgeText} border ${fallbackToken.badgeBorder}`}
        aria-hidden="true"
      >
        {short}
      </span>
    );
  }

  return (
    <span
      className={`${baseClass} font-headline font-bold shadow-sm dark:shadow-none border border-black/5 dark:border-dark-border`}
      style={{ backgroundColor: bg, color: fg }}
      aria-hidden="true"
    >
      {short}
    </span>
  );
};
