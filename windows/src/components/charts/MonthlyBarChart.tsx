import { useEffect, useState } from 'react';
import { BarChart3 } from 'lucide-react';
import type { MonthSummary } from '../../domain/dashboardAnalytics';
import { t } from '../../domain/l10n';
import type { AppLanguage } from '../../domain/types';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { DesignTokens } from '../../styles/tokens';

export interface MonthlyBarChartProps {
  summaries: MonthSummary[];
  hoveredMonthId: string | null;
  onHoverMonth: (id: string | null) => void;
  isDark: boolean;
  lang: AppLanguage;
  revealKey: string;
}

function formatAxisTick(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1_000_000) {
    const m = value / 1_000_000;
    return `${Number(m.toFixed(1))}M`;
  }
  if (abs >= 1000) {
    const k = value / 1000;
    return `${Number(k.toFixed(1))}K`;
  }
  return String(Math.round(value));
}

function computeNiceMax(maxValue: number): number {
  if (maxValue <= 0) return 1000;
  const magnitude = Math.pow(10, Math.floor(Math.log10(maxValue)));
  const normalized = maxValue / magnitude;
  if (normalized <= 1.2) return 1.2 * magnitude;
  if (normalized <= 2) return 2 * magnitude;
  if (normalized <= 3) return 3 * magnitude;
  if (normalized <= 6) return 6 * magnitude;
  return 12 * magnitude;
}

export function MonthlyBarChart({
  summaries,
  hoveredMonthId,
  onHoverMonth,
  isDark,
  lang,
  revealKey,
}: MonthlyBarChartProps) {
  const reduceMotion = useReducedMotion();
  const [revealed, setRevealed] = useState(reduceMotion);

  useEffect(() => {
    if (reduceMotion) {
      setRevealed(true);
      return;
    }
    setRevealed(false);
    const raf = requestAnimationFrame(() => setRevealed(true));
    return () => cancelAnimationFrame(raf);
  }, [revealKey, reduceMotion]);

  if (summaries.length === 0) {
    return (
      <div className="flex h-[232px] w-full flex-col items-center justify-center gap-2">
        <BarChart3 size={24} style={{ color: DesignTokens.mutedText(isDark) }} />
        <span className="text-[12.5px]" style={{ color: DesignTokens.mutedText(isDark) }}>
          {t(
            {
              ru: 'Нет данных за выбранный период',
              uk: 'Немає даних за обраний період',
              en: 'No data for this period',
            },
            lang
          )}
        </span>
      </div>
    );
  }

  const rawMax = summaries.reduce((max, s) => Math.max(max, Math.abs(s.total)), 0);
  const niceMax = computeNiceMax(rawMax);
  const ticks = [niceMax, (niceMax * 2) / 3, niceMax / 3, 0];
  const needsScroll = summaries.length > 12;

  return (
    <div className="flex h-[232px] w-full gap-3 pt-2">
      {/* Sticky Y-axis labels */}
      <div className="flex w-12 shrink-0 flex-col justify-between pb-6 text-right font-mono text-[10.5px] tabular-nums">
        {ticks.map((tick, idx) => (
          <span key={idx} style={{ color: DesignTokens.mutedText(isDark) }}>
            {formatAxisTick(tick)}
          </span>
        ))}
      </div>

      {/* Synchronized scrollable bars + X-axis */}
      <div className={`min-w-0 flex-1 ${needsScroll ? 'overflow-x-auto' : 'overflow-hidden'}`}>
        <div
          className="flex h-full flex-col"
          style={{ minWidth: needsScroll ? `${summaries.length * 46}px` : undefined }}
        >
          {/* Plot area */}
          <div className="relative flex flex-1 items-end pb-1">
            {/* Dashed horizontal grid lines */}
            <div className="pointer-events-none absolute inset-0 bottom-1 flex flex-col justify-between">
              {ticks.map((_, idx) => (
                <div
                  key={idx}
                  className="w-full"
                  style={{
                    borderTop: `1px dashed ${
                      isDark ? 'rgba(255, 255, 255, 0.10)' : 'rgba(15, 23, 41, 0.09)'
                    }`,
                  }}
                />
              ))}
            </div>

            {/* Bars */}
            <div className="relative z-10 flex h-full w-full items-end gap-2 px-1">
              {summaries.map((item) => {
                const isNegative = item.total < 0;
                const magnitude = Math.abs(item.total);
                const targetPct = niceMax > 0 ? Math.min((magnitude / niceMax) * 100, 100) : 0;
                const isHovered = hoveredMonthId === item.id;
                const barColor = isNegative
                  ? DesignTokens.negative(isDark)
                  : isHovered
                    ? DesignTokens.accent
                    : DesignTokens.accentLight;

                return (
                  <div
                    key={item.id}
                    onMouseEnter={() => onHoverMonth(item.id)}
                    onMouseLeave={() => onHoverMonth(null)}
                    className="flex h-full min-w-[28px] flex-1 cursor-pointer flex-col items-center justify-end"
                  >
                    <div
                      className="w-full max-w-[44px] rounded-t-[6px]"
                      style={{
                        height: `${revealed ? targetPct : 0}%`,
                        minHeight: magnitude > 0 && revealed ? 4 : 0,
                        backgroundColor: barColor,
                        opacity: isHovered ? 1 : isDark ? 0.85 : 0.9,
                        transition: reduceMotion
                          ? 'none'
                          : 'height 650ms cubic-bezier(0.22, 1, 0.36, 1), background-color 160ms ease, opacity 160ms ease',
                      }}
                    />
                  </div>
                );
              })}
            </div>
          </div>

          {/* X-axis month labels */}
          <div className="flex h-6 items-center gap-2 px-1">
            {summaries.map((item) => {
              const isHovered = hoveredMonthId === item.id;
              return (
                <div
                  key={item.id}
                  onMouseEnter={() => onHoverMonth(item.id)}
                  onMouseLeave={() => onHoverMonth(null)}
                  className="min-w-[28px] flex-1 truncate text-center text-[11px] font-medium"
                  style={{
                    color: isHovered
                      ? DesignTokens.accent
                      : DesignTokens.secondaryText(isDark),
                  }}
                >
                  {item.monthName}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
