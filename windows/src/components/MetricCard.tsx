import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import { useAppStore } from '../context/AppStoreContext';
import { DesignTokens, hexOrRgbWithAlpha } from '../styles/tokens';
import { AnimatedFormattedStringText } from './AnimatedNumber';
import { GlassCard } from './GlassCard';
import { SymbolIcon } from './SymbolIcon';

export interface MetricCardProps {
  title: string;
  value: string;
  subtitle?: string;
  symbol: string;
  trendIsPositive?: boolean;
  badgeText?: string;
}

export function MetricCard({
  title,
  value,
  subtitle,
  symbol,
  trendIsPositive,
  badgeText,
}: MetricCardProps) {
  const { isDark } = useAppStore();
  const hasBadge = Boolean(badgeText && badgeText.length > 0);
  const isPos = trendIsPositive ?? true;
  const pillColor = isPos ? DesignTokens.positive(isDark) : DesignTokens.negative(isDark);

  return (
    <GlassCard cornerRadius={16} padding={20} enableHoverLift className="h-full">
      <div className="flex h-full flex-col justify-between gap-4">
        <div className="flex items-center justify-between">
          <div
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
            style={{
              backgroundColor: isDark
                ? 'rgba(255, 255, 255, 0.08)'
                : 'rgba(15, 23, 41, 0.06)',
              color: DesignTokens.secondaryText(isDark),
            }}
          >
            <SymbolIcon name={symbol} size={15} strokeWidth={2} />
          </div>

          {hasBadge && (
            <span
              className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-medium tabular-nums whitespace-nowrap"
              style={{
                color: pillColor,
                backgroundColor: hexOrRgbWithAlpha(pillColor, isDark ? 0.16 : 0.12),
              }}
            >
              {isPos ? <ArrowUpRight size={11} /> : <ArrowDownRight size={11} />}
              {badgeText}
            </span>
          )}
        </div>

        <div className="flex min-w-0 flex-col gap-1">
          <AnimatedFormattedStringText
            raw={value}
            className="truncate text-[24px] font-semibold leading-tight tracking-tight"
            style={{ color: DesignTokens.primaryText(isDark) }}
          />
          <span
            className="truncate text-[13px] font-medium"
            style={{ color: DesignTokens.secondaryText(isDark) }}
          >
            {title}
          </span>
          <span
            className="min-h-[16px] truncate text-[11.5px]"
            style={{ color: DesignTokens.mutedText(isDark) }}
          >
            {subtitle ?? ''}
          </span>
        </div>
      </div>
    </GlassCard>
  );
}
