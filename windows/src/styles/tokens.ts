import type {
  DealStatus,
  DJEntryType,
  DJStatus,
  ITProjectStatus,
  SalePlatform,
} from '../domain/types';

// Exact port of DesignTokens from GlassCard.swift
export const DesignTokens = {
  accent: '#0d85a3',
  accentLight: '#38bdd6',

  primaryText(isDark: boolean): string {
    return isDark ? '#f2f7fa' : '#0f1729';
  },
  secondaryText(isDark: boolean): string {
    return isDark ? '#adc2cc' : '#47576b';
  },
  mutedText(isDark: boolean): string {
    return isDark ? '#8096a3' : '#6b7a8f';
  },
  positive(isDark: boolean): string {
    return isDark ? '#47d1a3' : '#0f7a5c';
  },
  negative(isDark: boolean): string {
    return isDark ? '#f0757a' : '#bd2933';
  },
  warning(isDark: boolean): string {
    return isDark ? '#f2b852' : '#b8700f';
  },
  headerTitle(isDark: boolean): string {
    return isDark ? '#f2f7fa' : '#ffffff';
  },
  headerSubtitle(isDark: boolean): string {
    return isDark ? '#adc2cc' : 'rgba(255, 255, 255, 0.84)';
  },
  divider(isDark: boolean): string {
    return isDark ? 'rgba(255, 255, 255, 0.10)' : 'rgba(15, 23, 41, 0.08)';
  },
} as const;

export const DEAL_STATUS_STYLE: Record<DealStatus, { color: string; symbol: string }> = {
  'В наличии': { color: 'rgb(92, 168, 255)', symbol: 'shippingbox.fill' },
  Продано: { color: 'rgb(77, 217, 140)', symbol: 'checkmark.seal.fill' },
  Забронировано: { color: 'rgb(250, 184, 77)', symbol: 'clock.badge.checkmark.fill' },
  Возврат: { color: 'rgb(242, 97, 107)', symbol: 'arrow.uturn.backward.circle.fill' },
};

export const SALE_PLATFORM_SYMBOL: Record<SalePlatform, string> = {
  OLX: 'cart.fill',
  Telegram: 'paperplane.fill',
  'Личная встреча': 'person.2.fill',
  Другое: 'ellipsis.circle.fill',
};

export const DJ_ENTRY_TYPE_STYLE: Record<DJEntryType, { color: string; symbol: string }> = {
  'Выступление / Сет': { color: 'rgb(242, 89, 179)', symbol: 'music.note.house.fill' },
  'Трек / Релиз': { color: 'rgb(102, 179, 255)', symbol: 'waveform.path' },
  Оборудование: { color: 'rgb(255, 191, 64)', symbol: 'slider.vertical.3' },
  'Мастер-класс': { color: 'rgb(89, 224, 166)', symbol: 'person.3.sequence.fill' },
};

export const DJ_STATUS_STYLE: Record<DJStatus, { color: string; symbol: string }> = {
  Запланировано: { color: 'rgb(92, 168, 255)', symbol: 'clock.fill' },
  Завершено: { color: 'rgb(77, 217, 140)', symbol: 'checkmark.seal.fill' },
  Отменено: { color: 'rgb(242, 97, 107)', symbol: 'xmark.circle.fill' },
};

export function getITStatusColor(status: ITProjectStatus, isDark: boolean): string {
  switch (status) {
    case 'В планах':
      return 'rgb(112, 138, 173)';
    case 'В работе':
      return DesignTokens.accent;
    case 'На проверке':
      return DesignTokens.warning(isDark);
    case 'Сдан':
      return DesignTokens.positive(isDark);
    case 'Отменён':
      return DesignTokens.negative(isDark);
  }
}

export function hexOrRgbWithAlpha(color: string, alpha: number): string {
  if (color.startsWith('#') && color.length === 7) {
    const r = Number.parseInt(color.slice(1, 3), 16);
    const g = Number.parseInt(color.slice(3, 5), 16);
    const b = Number.parseInt(color.slice(5, 7), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
  const match = color.match(/rgb\(\s*(\d+),\s*(\d+),\s*(\d+)\s*\)/);
  if (match) {
    return `rgba(${match[1]}, ${match[2]}, ${match[3]}, ${alpha})`;
  }
  return color;
}
