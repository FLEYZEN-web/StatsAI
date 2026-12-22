import { getDealStatusLabel, getSalePlatformLabel } from '../domain/l10n';
import type { AppLanguage, DealStatus, SalePlatform } from '../domain/types';
import {
  DEAL_STATUS_STYLE,
  DesignTokens,
  hexOrRgbWithAlpha,
  SALE_PLATFORM_SYMBOL,
} from '../styles/tokens';
import { SymbolIcon } from './SymbolIcon';

export interface GlassBadgeProps {
  label: string;
  symbol?: string | null;
  color?: string;
  tinted?: boolean;
  isDark?: boolean;
}

export function GlassBadge({
  label,
  symbol = null,
  color,
  tinted = false,
  isDark = false,
}: GlassBadgeProps) {
  const baseColor = color ?? DesignTokens.primaryText(isDark);
  const bg = tinted
    ? hexOrRgbWithAlpha(baseColor, isDark ? 0.18 : 0.14)
    : isDark
      ? 'rgba(255, 255, 255, 0.08)'
      : 'rgba(15, 23, 41, 0.08)';
  const border = tinted
    ? hexOrRgbWithAlpha(baseColor, isDark ? 0.40 : 0.34)
    : isDark
      ? 'rgba(255, 255, 255, 0.14)'
      : 'rgba(15, 23, 41, 0.14)';
  const fg = tinted ? baseColor : hexOrRgbWithAlpha(DesignTokens.primaryText(isDark), 0.92);

  return (
    <span
      className="inline-flex items-center gap-[5px] rounded-full px-[9px] py-[4px] text-[11.5px] font-semibold leading-none whitespace-nowrap"
      style={{
        backgroundColor: bg,
        border: `1px solid ${border}`,
        color: fg,
      }}
    >
      {symbol && <SymbolIcon name={symbol} size={10} strokeWidth={2.3} />}
      <span>{label}</span>
    </span>
  );
}

export function StatusBadge({
  status,
  isDark = false,
  lang = 'ru',
}: {
  status: DealStatus;
  isDark?: boolean;
  lang?: AppLanguage;
}) {
  const style = DEAL_STATUS_STYLE[status];
  return (
    <GlassBadge
      label={getDealStatusLabel(status, lang)}
      symbol={style.symbol}
      color={style.color}
      tinted
      isDark={isDark}
    />
  );
}

export function PlatformBadge({
  platform,
  isDark = false,
  lang = 'ru',
}: {
  platform: SalePlatform;
  isDark?: boolean;
  lang?: AppLanguage;
}) {
  return (
    <GlassBadge
      label={getSalePlatformLabel(platform, lang)}
      symbol={SALE_PLATFORM_SYMBOL[platform]}
      isDark={isDark}
    />
  );
}
