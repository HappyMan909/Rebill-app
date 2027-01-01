import type { CategoryColorKey } from '../types';

export interface SemanticColorToken {
  id: CategoryColorKey;
  /** Calibrated accent hex for Light mode charts, PDF reports, and swatches */
  swatch: string;
  /** Calibrated luminous accent hex for True-Black AMOLED Dark mode */
  swatchDark: string;
  /** Tailwind background class for swatches, dots, and progress bars (auto Light/AMOLED Dark) */
  swatchBg: string;
  /** High-contrast checkmark color inside selected swatch circle */
  checkText: string;
  /** 10-15% tinted badge/icon container surface (Light & AMOLED Dark) */
  badgeBg: string;
  /** Calibrated icon/label foreground on tinted surface */
  badgeText: string;
  /** Subtle hairline border for tinted badges/pills */
  badgeBorder: string;
  /** Crisp accent border for selected bento cards */
  activeBorder: string;
  /** Soft halo ring for selected bento cards */
  activeRing: string;
  /** Legacy compatibility fields */
  bg: string;
  text: string;
  border: string;
  /** Raw light/dark tint hex pairs for custom badge storage & lookups */
  lightTintBg: string;
  lightTintText: string;
  darkTintBg: string;
  darkTintText: string;
}

/**
 * 14 harmonious semantic colors expanding the Stitch Rebill palette.
 * Ordered spectrally for balanced 7x2 color pickers across Categories and Custom Badges.
 * Preserves all 6 legacy keys (mint, sky, royal, coral, peach, butter) for zero-data-loss upgrades.
 */
export const CATEGORY_COLOR_KEYS: CategoryColorKey[] = [
  'mint',
  'emerald',
  'teal',
  'sky',
  'royal',
  'indigo',
  'lavender',
  'rose',
  'coral',
  'peach',
  'butter',
  'bronze',
  'slate',
  'charcoal',
];

export const CATEGORY_THEME_MAP: Record<CategoryColorKey, SemanticColorToken> = {
  mint: {
    id: 'mint',
    swatch: '#10B981',
    swatchDark: '#34D399',
    swatchBg: 'bg-[#10B981] dark:bg-[#34D399]',
    checkText: 'text-white dark:text-[#042F1E]',
    badgeBg: 'bg-[#ECFDF5] dark:bg-[#0B221A]',
    badgeText: 'text-[#047857] dark:text-[#34D399]',
    badgeBorder: 'border-[#A7F3D0]/80 dark:border-[#34D399]/25',
    activeBorder: 'border-[#10B981] dark:border-[#34D399]',
    activeRing: 'ring-[#10B981]/20 dark:ring-[#34D399]/25',
    bg: 'bg-[#ECFDF5] dark:bg-[#0B221A]',
    text: 'text-[#047857] dark:text-[#34D399]',
    border: 'border-[#10B981] dark:border-[#34D399]',
    lightTintBg: '#ECFDF5',
    lightTintText: '#047857',
    darkTintBg: '#0B221A',
    darkTintText: '#34D399',
  },
  emerald: {
    id: 'emerald',
    swatch: '#059669',
    swatchDark: '#2ECC9B',
    swatchBg: 'bg-[#059669] dark:bg-[#2ECC9B]',
    checkText: 'text-white dark:text-[#04261B]',
    badgeBg: 'bg-[#E6F7F0] dark:bg-[#092018]',
    badgeText: 'text-[#065F46] dark:text-[#6EE7B7]',
    badgeBorder: 'border-[#99E5C9]/80 dark:border-[#2ECC9B]/25',
    activeBorder: 'border-[#059669] dark:border-[#2ECC9B]',
    activeRing: 'ring-[#059669]/20 dark:ring-[#2ECC9B]/25',
    bg: 'bg-[#E6F7F0] dark:bg-[#092018]',
    text: 'text-[#065F46] dark:text-[#6EE7B7]',
    border: 'border-[#059669] dark:border-[#2ECC9B]',
    lightTintBg: '#E6F7F0',
    lightTintText: '#065F46',
    darkTintBg: '#092018',
    darkTintText: '#6EE7B7',
  },
  teal: {
    id: 'teal',
    swatch: '#14B8A6',
    swatchDark: '#2DD4BF',
    swatchBg: 'bg-[#14B8A6] dark:bg-[#2DD4BF]',
    checkText: 'text-white dark:text-[#042F2E]',
    badgeBg: 'bg-[#F0FDFA] dark:bg-[#0A211F]',
    badgeText: 'text-[#0D9488] dark:text-[#2DD4BF]',
    badgeBorder: 'border-[#99F6E4]/80 dark:border-[#2DD4BF]/25',
    activeBorder: 'border-[#14B8A6] dark:border-[#2DD4BF]',
    activeRing: 'ring-[#14B8A6]/20 dark:ring-[#2DD4BF]/25',
    bg: 'bg-[#F0FDFA] dark:bg-[#0A211F]',
    text: 'text-[#0D9488] dark:text-[#2DD4BF]',
    border: 'border-[#14B8A6] dark:border-[#2DD4BF]',
    lightTintBg: '#F0FDFA',
    lightTintText: '#0D9488',
    darkTintBg: '#0A211F',
    darkTintText: '#2DD4BF',
  },
  sky: {
    id: 'sky',
    swatch: '#0EA5E9',
    swatchDark: '#38BDF8',
    swatchBg: 'bg-[#0EA5E9] dark:bg-[#38BDF8]',
    checkText: 'text-white dark:text-[#082F49]',
    badgeBg: 'bg-[#F0F9FF] dark:bg-[#0C1E2E]',
    badgeText: 'text-[#0369A1] dark:text-[#38BDF8]',
    badgeBorder: 'border-[#BAE6FD]/80 dark:border-[#38BDF8]/25',
    activeBorder: 'border-[#0EA5E9] dark:border-[#38BDF8]',
    activeRing: 'ring-[#0EA5E9]/20 dark:ring-[#38BDF8]/25',
    bg: 'bg-[#F0F9FF] dark:bg-[#0C1E2E]',
    text: 'text-[#0369A1] dark:text-[#38BDF8]',
    border: 'border-[#0EA5E9] dark:border-[#38BDF8]',
    lightTintBg: '#F0F9FF',
    lightTintText: '#0369A1',
    darkTintBg: '#0C1E2E',
    darkTintText: '#38BDF8',
  },
  royal: {
    id: 'royal',
    swatch: '#3B82F6',
    swatchDark: '#60A5FA',
    swatchBg: 'bg-[#3B82F6] dark:bg-[#60A5FA]',
    checkText: 'text-white dark:text-[#0B1F3F]',
    badgeBg: 'bg-[#EFF6FF] dark:bg-[#0F1C2E]',
    badgeText: 'text-[#2563EB] dark:text-[#60A5FA]',
    badgeBorder: 'border-[#BFDBFE]/80 dark:border-[#60A5FA]/25',
    activeBorder: 'border-[#3B82F6] dark:border-[#60A5FA]',
    activeRing: 'ring-[#3B82F6]/20 dark:ring-[#60A5FA]/25',
    bg: 'bg-[#EFF6FF] dark:bg-[#0F1C2E]',
    text: 'text-[#2563EB] dark:text-[#60A5FA]',
    border: 'border-[#3B82F6] dark:border-[#60A5FA]',
    lightTintBg: '#EFF6FF',
    lightTintText: '#2563EB',
    darkTintBg: '#0F1C2E',
    darkTintText: '#60A5FA',
  },
  indigo: {
    id: 'indigo',
    swatch: '#6366F1',
    swatchDark: '#818CF8',
    swatchBg: 'bg-[#6366F1] dark:bg-[#818CF8]',
    checkText: 'text-white dark:text-[#161742]',
    badgeBg: 'bg-[#EEF2FF] dark:bg-[#151630]',
    badgeText: 'text-[#4338CA] dark:text-[#818CF8]',
    badgeBorder: 'border-[#C7D2FE]/80 dark:border-[#818CF8]/25',
    activeBorder: 'border-[#6366F1] dark:border-[#818CF8]',
    activeRing: 'ring-[#6366F1]/20 dark:ring-[#818CF8]/25',
    bg: 'bg-[#EEF2FF] dark:bg-[#151630]',
    text: 'text-[#4338CA] dark:text-[#818CF8]',
    border: 'border-[#6366F1] dark:border-[#818CF8]',
    lightTintBg: '#EEF2FF',
    lightTintText: '#4338CA',
    darkTintBg: '#151630',
    darkTintText: '#818CF8',
  },
  lavender: {
    id: 'lavender',
    swatch: '#8B5CF6',
    swatchDark: '#A78BFA',
    swatchBg: 'bg-[#8B5CF6] dark:bg-[#A78BFA]',
    checkText: 'text-white dark:text-[#221142]',
    badgeBg: 'bg-[#F5F3FF] dark:bg-[#1B142B]',
    badgeText: 'text-[#7C3AED] dark:text-[#A78BFA]',
    badgeBorder: 'border-[#DDD6FE]/80 dark:border-[#A78BFA]/25',
    activeBorder: 'border-[#8B5CF6] dark:border-[#A78BFA]',
    activeRing: 'ring-[#8B5CF6]/20 dark:ring-[#A78BFA]/25',
    bg: 'bg-[#F5F3FF] dark:bg-[#1B142B]',
    text: 'text-[#7C3AED] dark:text-[#A78BFA]',
    border: 'border-[#8B5CF6] dark:border-[#A78BFA]',
    lightTintBg: '#F5F3FF',
    lightTintText: '#7C3AED',
    darkTintBg: '#1B142B',
    darkTintText: '#A78BFA',
  },
  rose: {
    id: 'rose',
    swatch: '#EC4899',
    swatchDark: '#F472B6',
    swatchBg: 'bg-[#EC4899] dark:bg-[#F472B6]',
    checkText: 'text-white dark:text-[#3B0A22]',
    badgeBg: 'bg-[#FDF2F8] dark:bg-[#28121E]',
    badgeText: 'text-[#BE185D] dark:text-[#F472B6]',
    badgeBorder: 'border-[#FBCFE8]/80 dark:border-[#F472B6]/25',
    activeBorder: 'border-[#EC4899] dark:border-[#F472B6]',
    activeRing: 'ring-[#EC4899]/20 dark:ring-[#F472B6]/25',
    bg: 'bg-[#FDF2F8] dark:bg-[#28121E]',
    text: 'text-[#BE185D] dark:text-[#F472B6]',
    border: 'border-[#EC4899] dark:border-[#F472B6]',
    lightTintBg: '#FDF2F8',
    lightTintText: '#BE185D',
    darkTintBg: '#28121E',
    darkTintText: '#F472B6',
  },
  coral: {
    id: 'coral',
    swatch: '#EF4444',
    swatchDark: '#F87171',
    swatchBg: 'bg-[#EF4444] dark:bg-[#F87171]',
    checkText: 'text-white dark:text-[#3B0B0C]',
    badgeBg: 'bg-[#FEF2F2] dark:bg-[#261112]',
    badgeText: 'text-[#B91C1C] dark:text-[#F87171]',
    badgeBorder: 'border-[#FECACA]/80 dark:border-[#F87171]/25',
    activeBorder: 'border-[#EF4444] dark:border-[#F87171]',
    activeRing: 'ring-[#EF4444]/20 dark:ring-[#F87171]/25',
    bg: 'bg-[#FEF2F2] dark:bg-[#261112]',
    text: 'text-[#B91C1C] dark:text-[#F87171]',
    border: 'border-[#EF4444] dark:border-[#F87171]',
    lightTintBg: '#FEF2F2',
    lightTintText: '#B91C1C',
    darkTintBg: '#261112',
    darkTintText: '#F87171',
  },
  peach: {
    id: 'peach',
    swatch: '#F97316',
    swatchDark: '#FB923C',
    swatchBg: 'bg-[#F97316] dark:bg-[#FB923C]',
    checkText: 'text-white dark:text-[#3B1806]',
    badgeBg: 'bg-[#FFF7ED] dark:bg-[#26160B]',
    badgeText: 'text-[#C2410C] dark:text-[#FB923C]',
    badgeBorder: 'border-[#FED7AA]/80 dark:border-[#FB923C]/25',
    activeBorder: 'border-[#F97316] dark:border-[#FB923C]',
    activeRing: 'ring-[#F97316]/20 dark:ring-[#FB923C]/25',
    bg: 'bg-[#FFF7ED] dark:bg-[#26160B]',
    text: 'text-[#C2410C] dark:text-[#FB923C]',
    border: 'border-[#F97316] dark:border-[#FB923C]',
    lightTintBg: '#FFF7ED',
    lightTintText: '#C2410C',
    darkTintBg: '#26160B',
    darkTintText: '#FB923C',
  },
  butter: {
    id: 'butter',
    swatch: '#F59E0B',
    swatchDark: '#FBBF24',
    swatchBg: 'bg-[#F59E0B] dark:bg-[#FBBF24]',
    checkText: 'text-white dark:text-[#332104]',
    badgeBg: 'bg-[#FFFBEB] dark:bg-[#241A09]',
    badgeText: 'text-[#9A5B04] dark:text-[#FBBF24]',
    badgeBorder: 'border-[#FDE68A]/80 dark:border-[#FBBF24]/25',
    activeBorder: 'border-[#F59E0B] dark:border-[#FBBF24]',
    activeRing: 'ring-[#F59E0B]/20 dark:ring-[#FBBF24]/25',
    bg: 'bg-[#FFFBEB] dark:bg-[#241A09]',
    text: 'text-[#9A5B04] dark:text-[#FBBF24]',
    border: 'border-[#F59E0B] dark:border-[#FBBF24]',
    lightTintBg: '#FFFBEB',
    lightTintText: '#9A5B04',
    darkTintBg: '#241A09',
    darkTintText: '#FBBF24',
  },
  bronze: {
    id: 'bronze',
    swatch: '#B47B38',
    swatchDark: '#D4A359',
    swatchBg: 'bg-[#B47B38] dark:bg-[#D4A359]',
    checkText: 'text-white dark:text-[#291C08]',
    badgeBg: 'bg-[#FAF5EB] dark:bg-[#211A0E]',
    badgeText: 'text-[#85541C] dark:text-[#D4A359]',
    badgeBorder: 'border-[#E7D5B3]/80 dark:border-[#D4A359]/25',
    activeBorder: 'border-[#B47B38] dark:border-[#D4A359]',
    activeRing: 'ring-[#B47B38]/20 dark:ring-[#D4A359]/25',
    bg: 'bg-[#FAF5EB] dark:bg-[#211A0E]',
    text: 'text-[#85541C] dark:text-[#D4A359]',
    border: 'border-[#B47B38] dark:border-[#D4A359]',
    lightTintBg: '#FAF5EB',
    lightTintText: '#85541C',
    darkTintBg: '#211A0E',
    darkTintText: '#D4A359',
  },
  slate: {
    id: 'slate',
    swatch: '#64748B',
    swatchDark: '#94A3B8',
    swatchBg: 'bg-[#64748B] dark:bg-[#94A3B8]',
    checkText: 'text-white dark:text-[#0F172A]',
    badgeBg: 'bg-[#F1F5F9] dark:bg-[#161B22]',
    badgeText: 'text-[#334155] dark:text-[#94A3B8]',
    badgeBorder: 'border-[#CBD5E1]/80 dark:border-[#94A3B8]/25',
    activeBorder: 'border-[#64748B] dark:border-[#94A3B8]',
    activeRing: 'ring-[#64748B]/20 dark:ring-[#94A3B8]/25',
    bg: 'bg-[#F1F5F9] dark:bg-[#161B22]',
    text: 'text-[#334155] dark:text-[#94A3B8]',
    border: 'border-[#64748B] dark:border-[#94A3B8]',
    lightTintBg: '#F1F5F9',
    lightTintText: '#334155',
    darkTintBg: '#161B22',
    darkTintText: '#94A3B8',
  },
  charcoal: {
    id: 'charcoal',
    swatch: '#374151',
    swatchDark: '#E5E7EB',
    swatchBg: 'bg-[#374151] dark:bg-[#E5E7EB]',
    checkText: 'text-white dark:text-[#111111]',
    badgeBg: 'bg-[#F3F4F6] dark:bg-[#1C1C1E]',
    badgeText: 'text-[#111827] dark:text-[#E5E7EB]',
    badgeBorder: 'border-[#D1D5DB]/80 dark:border-[#E5E7EB]/20',
    activeBorder: 'border-[#374151] dark:border-[#E5E7EB]',
    activeRing: 'ring-[#374151]/20 dark:ring-[#E5E7EB]/25',
    bg: 'bg-[#F3F4F6] dark:bg-[#1C1C1E]',
    text: 'text-[#111827] dark:text-[#E5E7EB]',
    border: 'border-[#374151] dark:border-[#E5E7EB]',
    lightTintBg: '#F3F4F6',
    lightTintText: '#111827',
    darkTintBg: '#1C1C1E',
    darkTintText: '#E5E7EB',
  },
};

export function getCategoryTheme(color?: string): SemanticColorToken {
  if (color && color in CATEGORY_THEME_MAP) {
    return CATEGORY_THEME_MAP[color as CategoryColorKey];
  }
  return CATEGORY_THEME_MAP.mint;
}

/** Map legacy stored hex codes (from older app versions) to calibrated Light/AMOLED Dark tokens */
const LEGACY_HEX_TO_KEY: Record<string, CategoryColorKey> = {
  '#141413': 'charcoal',
  '#c6ecc2': 'mint',
  '#cbe3ff': 'sky',
  '#fcd7c2': 'peach',
  '#fff0a8': 'butter',
  '#3e5ce8': 'royal',
  '#b84744': 'coral',
};

export function resolveBadgeTokenFromHex(hex?: string): SemanticColorToken | null {
  if (!hex) return null;
  const norm = hex.trim().toLowerCase();
  if (LEGACY_HEX_TO_KEY[norm]) {
    return CATEGORY_THEME_MAP[LEGACY_HEX_TO_KEY[norm]];
  }
  for (const key of CATEGORY_COLOR_KEYS) {
    const token = CATEGORY_THEME_MAP[key];
    if (
      token.lightTintBg.toLowerCase() === norm ||
      token.swatch.toLowerCase() === norm ||
      token.darkTintBg.toLowerCase() === norm ||
      token.swatchDark.toLowerCase() === norm
    ) {
      return token;
    }
  }
  return null;
}
