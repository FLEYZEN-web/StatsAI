import {
  AudioWaveform,
  Banknote,
  BarChart3,
  Briefcase,
  Cable,
  CalendarCheck,
  CalendarClock,
  Camera,
  Car,
  CheckCircle2,
  CircleDollarSign,
  Clock,
  Cpu,
  Ellipsis,
  GraduationCap,
  Hammer,
  Headphones,
  Inbox,
  Laptop,
  MonitorSmartphone,
  Music,
  Package,
  Paintbrush,
  PieChart,
  RotateCcw,
  Send,
  Settings,
  ShoppingCart,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  TrendingUp,
  Users,
  Utensils,
  Wrench,
  XCircle,
  type LucideIcon,
} from 'lucide-react';
import type { CSSProperties } from 'react';

const SF_SYMBOL_MAP: Record<string, LucideIcon> = {
  'briefcase.fill': Briefcase,
  laptopcomputer: Laptop,
  'fork.knife': Utensils,
  'music.note.house.fill': Music,
  'wrench.and.screwdriver.fill': Wrench,
  'wrench.and.screwdriver': Wrench,
  'car.fill': Car,
  'camera.fill': Camera,
  'paintbrush.fill': Paintbrush,
  'dollarsign.circle.fill': CircleDollarSign,
  'chart.line.uptrend.xyaxis': TrendingUp,
  'graduationcap.fill': GraduationCap,
  'cart.fill': ShoppingCart,
  'shippingbox.fill': Package,
  shippingbox: Package,
  'checkmark.seal.fill': CheckCircle2,
  'checkmark.circle': CheckCircle2,
  'checkmark.circle.fill': CheckCircle2,
  'clock.badge.checkmark.fill': Clock,
  'clock.badge.checkmark': Clock,
  'clock.fill': Clock,
  clock: Clock,
  'calendar.badge.clock': CalendarClock,
  'calendar.badge.checkmark': CalendarCheck,
  'hammer.fill': Hammer,
  sparkles: Sparkles,
  banknote: Banknote,
  'tray.fill': Inbox,
  'arrow.uturn.backward.circle.fill': RotateCcw,
  'paperplane.fill': Send,
  'person.2.fill': Users,
  'person.3.sequence.fill': Users,
  'ellipsis.circle.fill': Ellipsis,
  'chart.pie': PieChart,
  'macbook.and.iphone': MonitorSmartphone,
  gearshape: Settings,
  'chart.bar': BarChart3,
  iphone: Smartphone,
  headphones: Headphones,
  'cpu.fill': Cpu,
  'cable.connector': Cable,
  'waveform.path': AudioWaveform,
  'slider.vertical.3': SlidersHorizontal,
  'xmark.circle.fill': XCircle,
};

/** Exact 12 icon choices from macOS `AddIncomeStreamSheet`. */
export const STREAM_ICON_OPTIONS: readonly string[] = [
  'briefcase.fill',
  'laptopcomputer',
  'fork.knife',
  'music.note.house.fill',
  'wrench.and.screwdriver.fill',
  'car.fill',
  'camera.fill',
  'paintbrush.fill',
  'dollarsign.circle.fill',
  'chart.line.uptrend.xyaxis',
  'graduationcap.fill',
  'cart.fill',
];

export interface SymbolIconProps {
  name: string;
  size?: number;
  className?: string;
  style?: CSSProperties;
  strokeWidth?: number;
}

export function SymbolIcon({
  name,
  size = 15,
  className,
  style,
  strokeWidth = 2,
}: SymbolIconProps) {
  const Icon = SF_SYMBOL_MAP[name] ?? Briefcase;
  return <Icon size={size} className={className} style={style} strokeWidth={strokeWidth} />;
}
