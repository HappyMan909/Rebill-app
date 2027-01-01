import React from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowDownAZ,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowUpDown,
  AudioLines,
  Banknote,
  BarChart3,
  Bell,
  BellOff,
  BellRing,
  BookOpen,
  Bot,
  Briefcase,
  Calendar,
  CalendarDays,
  CalendarRange,
  Camera,
  Car,
  Check,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Circle,
  Clock,
  Cloud,
  Coffee,
  Contrast,
  Cpu,
  CreditCard,
  Delete,
  Download,
  Droplets,
  Dumbbell,
  Eye,
  EyeOff,
  FileSpreadsheet,
  FileText,
  Fingerprint,
  Flame,
  FolderPlus,
  Gamepad2,
  Gift,
  Globe,
  GraduationCap,
  GripVertical,
  Heart,
  HeartPulse,
  Home,
  Hourglass,
  KeyRound,
  Landmark,
  Laptop,
  Layers,
  LayoutGrid,
  Lock,
  LockOpen,
  Mail,
  Minus,
  Moon,
  Music,
  Palette,
  PauseCircle,
  PawPrint,
  Pencil,
  PiggyBank,
  Plane,
  Play,
  PlayCircle,
  Plus,
  PlusCircle,
  Radio,
  ReceiptText,
  RefreshCw,
  Repeat,
  RotateCcw,
  Search,
  Settings,
  Share2,
  Shield,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  SlidersHorizontal,
  Smartphone,
  SmilePlus,
  Sparkles,
  StickyNote,
  Sun,
  Tag,
  Terminal,
  Trash2,
  TrendingUp,
  Upload,
  Volume2,
  VolumeX,
  Wallet,
  Wifi,
  Wrench,
  X,
  Zap,
  type LucideProps,
} from 'lucide-react';

const ICON_MAP: Record<string, React.ComponentType<LucideProps>> = {
  // Navigation & Actions
  calendar_month: Calendar,
  calendar_today: CalendarDays,
  calendar_view_week: CalendarRange,
  date_range: CalendarRange,
  event_note: CalendarDays,
  edit_calendar: CalendarRange,
  event_available: CheckCircle2,
  event_repeat: Repeat,
  grid_view: LayoutGrid,
  bar_chart: BarChart3,
  settings: Settings,
  add: Plus,
  add_circle: PlusCircle,
  remove: Minus,
  close: X,
  search: Search,
  tune: SlidersHorizontal,
  swap_vert: ArrowUpDown,
  chevron_left: ChevronLeft,
  chevron_right: ChevronRight,
  chevron_up: ChevronUp,
  expand_more: ChevronDown,
  grip_vertical: GripVertical,
  arrow_back: ArrowLeft,
  arrow_forward: ArrowRight,
  arrow_downward: ArrowDown,
  arrow_upward: ArrowUp,
  sort_by_alpha: ArrowDownAZ,
  check: Check,
  check_circle: CheckCircle2,
  verified: ShieldCheck,
  radio_button_unchecked: Circle,
  edit: Pencil,
  delete: Trash2,
  delete_sweep: Trash2,
  restart_alt: RotateCcw,
  refresh: RefreshCw,
  error: AlertCircle,
  sticky_note_2: StickyNote,
  receipt_long: ReceiptText,
  insights: TrendingUp,
  smile_plus: SmilePlus,

  // Themes, Languages, Finance
  light_mode: Sun,
  dark_mode: Moon,
  contrast: Contrast,
  translate: Globe,
  payments: Banknote,
  currency_exchange: RefreshCw,
  account_balance_wallet: Wallet,
  palette: Palette,

  // Expanded Category Icons (Tech, Cloud, AI, Productivity, Finance, Home, Utilities, Education, Fitness, Lifestyle)
  cloud_done: Cloud,
  bot: Bot,
  cpu: Cpu,
  wifi: Wifi,
  globe: Globe,
  laptop: Laptop,
  terminal: Terminal,
  shield: Shield,
  work: Briefcase,
  layers: Layers,
  check_square: CheckSquare,
  mail: Mail,
  camera: Camera,
  credit_score: CreditCard,
  landmark: Landmark,
  piggy_bank: PiggyBank,
  home: Home,
  zap: Zap,
  droplets: Droplets,
  flame: Flame,
  wrench: Wrench,
  school: GraduationCap,
  book_open: BookOpen,
  fitness_center: Dumbbell,
  heart_pulse: HeartPulse,
  favorite: Heart,
  shopping_bag: ShoppingBag,
  shopping_cart: ShoppingCart,
  local_cafe: Coffee,
  gift: Gift,
  directions_car: Car,
  flight: Plane,
  sports_esports: Gamepad2,
  play_circle: PlayCircle,
  cell_tower: Radio,
  pets: PawPrint,
  music_note: Music,
  create_new_folder: FolderPlus,

  // Security & App Lock
  lock: Lock,
  lock_open: LockOpen,
  fingerprint: Fingerprint,
  backspace: Delete,
  key_round: KeyRound,

  // Media, Sounds, Notifications, Widgets, Backup
  schedule: Clock,
  notifications: Bell,
  notifications_active: BellRing,
  notifications_off: BellOff,
  volume_up: Volume2,
  volume_off: VolumeX,
  play_arrow: Play,
  pause_circle: PauseCircle,
  graphic_eq: AudioLines,
  summarize: FileText,
  visibility: Eye,
  visibility_off: EyeOff,
  sell: Tag,
  picture_as_pdf: FileSpreadsheet,
  ios_share: Share2,
  hourglass_top: Hourglass,
  auto_awesome: Sparkles,
  download: Download,
  upload: Upload,
  install_mobile: Smartphone,
};

/**
 * Curated 30-icon library for Categories across Tech, AI, Cloud, Internet,
 * Productivity, Finance, Home, Utilities, Education, Fitness, Shopping & Travel.
 */
export const CATEGORY_ICON_OPTIONS: string[] = [
  'cloud_done',
  'bot',
  'cpu',
  'wifi',
  'laptop',
  'terminal',
  'shield',
  'layers',
  'check_square',
  'work',
  'mail',
  'camera',
  'credit_score',
  'landmark',
  'piggy_bank',
  'home',
  'zap',
  'droplets',
  'wrench',
  'school',
  'book_open',
  'fitness_center',
  'heart_pulse',
  'shopping_bag',
  'shopping_cart',
  'local_cafe',
  'directions_car',
  'flight',
  'sports_esports',
  'favorite',
];

export function isKnownIconName(name: string): boolean {
  return Boolean(name && name in ICON_MAP);
}

/**
 * Extracts the latest grapheme cluster (including multi-codepoint ZWJ emojis and flags)
 * so the Open Custom Emoji input replaces smoothly on any mobile keyboard.
 */
export function extractLastGrapheme(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return '';
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    try {
      const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
      const segments = Array.from(segmenter.segment(trimmed), (s) => s.segment);
      return segments[segments.length - 1] || '';
    } catch {
      // Fallback below
    }
  }
  const chars = Array.from(trimmed);
  return chars[chars.length - 1] || '';
}

interface AppIconProps {
  name: string;
  size?: number;
  strokeWidth?: number;
  className?: string;
}

export const AppIcon: React.FC<AppIconProps> = ({
  name,
  size = 18,
  strokeWidth = 2,
  className = '',
}) => {
  const IconComp = ICON_MAP[name];
  if (IconComp) {
    return (
      <IconComp
        size={size}
        strokeWidth={strokeWidth}
        className={`shrink-0 block ${className}`}
        aria-hidden="true"
      />
    );
  }

  // Render custom user-picked emojis or Unicode symbols cleanly at matching visual weight
  if (name && /[^a-z0-9_]/i.test(name)) {
    return (
      <span
        className={`inline-flex items-center justify-center shrink-0 leading-none select-none ${className}`}
        style={{ fontSize: `${Math.round(size * 1.05)}px`, width: `${size}px`, height: `${size}px` }}
        aria-hidden="true"
      >
        {name}
      </span>
    );
  }

  return (
    <Circle
      size={size}
      strokeWidth={strokeWidth}
      className={`shrink-0 block ${className}`}
      aria-hidden="true"
    />
  );
};
