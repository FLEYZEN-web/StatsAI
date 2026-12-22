import { useEffect, useState } from 'react';
import type { DonutSlice } from '../../domain/dashboardAnalytics';
import { currencyString } from '../../domain/formatters';
import { t } from '../../domain/l10n';
import type { AppCurrency, AppLanguage } from '../../domain/types';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { DesignTokens } from '../../styles/tokens';
import { AnimatedPercentText } from '../AnimatedNumber';

export interface IncomeDonutChartProps {
  slices: DonutSlice[];
  resaleShare: number;
  currency: AppCurrency;
  isDark: boolean;
  lang: AppLanguage;
  revealKey: string;
}

const SIZE = 156;
const CX = SIZE / 2;
const CY = SIZE / 2;
const OUTER_R = 72;
const INNER_R = 49; // ~0.68 ratio matching Swift innerRadius: .ratio(0.68)
const MID_R = (OUTER_R + INNER_R) / 2;
const STROKE_W = OUTER_R - INNER_R;
const MIN_SLICE_DEG = 3;

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeDonutArc(
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  startAngle: number,
  endAngle: number
): string {
  const largeArc = endAngle - startAngle > 180 ? 1 : 0;
  const oStart = polarToCartesian(cx, cy, outerR, startAngle);
  const oEnd = polarToCartesian(cx, cy, outerR, endAngle);
  const iEnd = polarToCartesian(cx, cy, innerR, endAngle);
  const iStart = polarToCartesian(cx, cy, innerR, startAngle);

  return [
    `M ${oStart.x} ${oStart.y}`,
    `A ${outerR} ${outerR} 0 ${largeArc} 1 ${oEnd.x} ${oEnd.y}`,
    `L ${iEnd.x} ${iEnd.y}`,
    `A ${innerR} ${innerR} 0 ${largeArc} 0 ${iStart.x} ${iStart.y}`,
    'Z',
  ].join(' ');
}

export function IncomeDonutChart({
  slices,
  resaleShare,
  currency,
  isDark,
  lang,
  revealKey,
}: IncomeDonutChartProps) {
  const reduceMotion = useReducedMotion();
  const [revealed, setRevealed] = useState(reduceMotion);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  useEffect(() => {
    if (reduceMotion) {
      setRevealed(true);
      return;
    }
    setRevealed(false);
    const raf = requestAnimationFrame(() => setRevealed(true));
    return () => cancelAnimationFrame(raf);
  }, [revealKey, reduceMotion]);

  const total = slices.reduce((sum, s) => sum + Math.max(s.amount, 0), 0);
  // Only render a single ring when there is literally 1 slice (never drop tiny slices <0.1%).
  const isSingleSlice = slices.length === 1;

  // Compute sweeps with minimum visible angle so tiny non-zero slices stay visible.
  const rawSweeps = slices.map((s) =>
    total > 0 ? Math.max((Math.max(s.amount, 0) / total) * 360, MIN_SLICE_DEG) : 0
  );
  const sweepSum = rawSweeps.reduce((a, b) => a + b, 0);
  const scale = sweepSum > 0 ? 360 / sweepSum : 1;

  let angleCursor = 0;
  const computedArcs = slices.map((slice, idx) => {
    const sweep = rawSweeps[idx] * scale;
    const gap = slices.length > 1 && sweep > 4 ? 1.8 : 0;
    const startAngle = angleCursor + gap / 2;
    const endAngle = angleCursor + sweep - gap / 2;
    angleCursor += sweep;
    return {
      slice,
      startAngle,
      endAngle,
      valid: endAngle > startAngle,
    };
  });

  const nonEmptySlices = slices.filter((s) => !s.isEmptyPlaceholder);

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="relative mx-auto flex h-[156px] w-[156px] items-center justify-center">
        <svg
          width={SIZE}
          height={SIZE}
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          className="overflow-visible"
          style={{
            transform: revealed ? 'scale(1)' : 'scale(0.92)',
            opacity: revealed ? 1 : 0,
            transition: reduceMotion
              ? 'none'
              : 'transform 650ms cubic-bezier(0.22, 1, 0.36, 1), opacity 450ms ease',
          }}
        >
          {isSingleSlice ? (
            (() => {
              const only = slices[0];
              const isHovered = hoveredId === only.id;
              return (
                <circle
                  cx={CX}
                  cy={CY}
                  r={MID_R}
                  fill="none"
                  stroke={only.color}
                  strokeWidth={isHovered ? STROKE_W + 2 : STROKE_W}
                  className={only.isEmptyPlaceholder ? '' : 'cursor-pointer transition-all duration-150'}
                  onMouseEnter={() => {
                    if (!only.isEmptyPlaceholder) setHoveredId(only.id);
                  }}
                  onMouseLeave={() => setHoveredId(null)}
                >
                  {!only.isEmptyPlaceholder && (
                    <title>{`${only.name}: ${currencyString(only.amount, currency)}`}</title>
                  )}
                </circle>
              );
            })()
          ) : (
            computedArcs.map(({ slice, startAngle, endAngle, valid }) => {
              if (!valid) return null;
              const isHovered = hoveredId === slice.id;
              return (
                <path
                  key={slice.id}
                  d={describeDonutArc(
                    CX,
                    CY,
                    isHovered ? OUTER_R + 2 : OUTER_R,
                    INNER_R,
                    startAngle,
                    endAngle
                  )}
                  fill={slice.color}
                  className={
                    slice.isEmptyPlaceholder ? '' : 'cursor-pointer transition-all duration-150'
                  }
                  opacity={hoveredId && !isHovered ? 0.65 : 1}
                  onMouseEnter={() => {
                    if (!slice.isEmptyPlaceholder) setHoveredId(slice.id);
                  }}
                  onMouseLeave={() => setHoveredId(null)}
                >
                  {!slice.isEmptyPlaceholder && (
                    <title>{`${slice.name}: ${currencyString(slice.amount, currency)}`}</title>
                  )}
                </path>
              );
            })
          )}
        </svg>

        {/* Center readout */}
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-0.5 text-center">
          <AnimatedPercentText
            percent={resaleShare}
            duration={0.75}
            className="text-[24px] font-semibold leading-none tracking-tight"
            style={{ color: DesignTokens.primaryText(isDark) }}
          />
          <span className="text-[11px]" style={{ color: DesignTokens.mutedText(isDark) }}>
            {t({ ru: 'доля Resale', uk: 'частка Resale', en: 'Resale share' }, lang)}
          </span>
        </div>
      </div>

      {/* Compact color-coded legend for active slices */}
      {nonEmptySlices.length > 0 && (
        <div className="flex flex-wrap justify-center gap-x-3 gap-y-1">
          {nonEmptySlices.map((s) => {
            const pct = total > 0 ? Math.round((s.amount / total) * 100) : 0;
            const isHovered = hoveredId === s.id;
            return (
              <div
                key={s.id}
                onMouseEnter={() => setHoveredId(s.id)}
                onMouseLeave={() => setHoveredId(null)}
                className="inline-flex cursor-default items-center gap-1.5 text-[11px]"
                style={{
                  color: isHovered
                    ? DesignTokens.primaryText(isDark)
                    : DesignTokens.secondaryText(isDark),
                  fontWeight: isHovered ? 600 : 400,
                }}
              >
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: s.color }}
                />
                <span className="max-w-[110px] truncate">{s.name}</span>
                <span className="tabular-nums opacity-75">{pct}%</span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
