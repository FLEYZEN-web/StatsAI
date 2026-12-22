import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { useAppStore } from '../context/AppStoreContext';
import {
  currencyString,
  formatCurrencyValue,
  signedCurrencyString,
} from '../domain/formatters';
import type { AppCurrency } from '../domain/types';
import { useReducedMotion } from '../hooks/useReducedMotion';

// MARK: - Pure testable parser mirroring AnimatedFormattedStringText in Swift

export interface ParsedMetric {
  prefix: string;
  number: number;
  decimals: number;
  suffix: string;
  usesGrouping: boolean;
}

const PREFIX_CHARS = new Set(['+', '-', '−', '$', '€', '₴']);

export function parseFormattedMetric(raw: string): ParsedMetric | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  let idx = 0;
  let prefix = '';
  while (idx < trimmed.length && PREFIX_CHARS.has(trimmed[idx])) {
    prefix += trimmed[idx];
    idx += 1;
  }

  let numChars = '';
  let hasDigit = false;
  while (idx < trimmed.length) {
    const ch = trimmed[idx];
    if (
      (ch >= '0' && ch <= '9') ||
      ch === '.' ||
      ch === ',' ||
      ch === ' ' ||
      ch === '\u00A0'
    ) {
      if (ch >= '0' && ch <= '9') hasDigit = true;
      numChars += ch;
      idx += 1;
    } else {
      break;
    }
  }

  if (!hasDigit) return null;

  let trailingSpaces = '';
  while (
    numChars.length > 0 &&
    (numChars[numChars.length - 1] === ' ' || numChars[numChars.length - 1] === '\u00A0')
  ) {
    trailingSpaces = numChars[numChars.length - 1] + trailingSpaces;
    numChars = numChars.slice(0, -1);
  }

  const suffix = trailingSpaces + trimmed.slice(idx);
  const isCurrency = prefix.includes('$') || suffix.includes('₴') || suffix.includes('€');
  const usesGrouping = isCurrency || numChars.includes(' ') || numChars.includes('\u00A0');
  const normalized = numChars
    .replaceAll(' ', '')
    .replaceAll('\u00A0', '')
    .replaceAll(',', '.');

  const value = Number(normalized);
  if (!Number.isFinite(value)) return null;

  const dotIdx = normalized.indexOf('.');
  const decimals = dotIdx >= 0 ? normalized.length - dotIdx - 1 : 0;

  return {
    prefix,
    number: value,
    decimals,
    suffix,
    usesGrouping,
  };
}

function groupIntegerPart(digits: string): string {
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

export function formatParsedMetricValue(parsed: ParsedMetric, current: number): string {
  const safe = Number.isFinite(current) ? current : 0;
  let formattedNum: string;
  let isEffectivelyZero = false;

  if (parsed.usesGrouping && parsed.decimals === 0) {
    const rounded = Math.round(safe);
    isEffectivelyZero = rounded === 0;
    const absStr = String(Math.abs(rounded));
    formattedNum = `${rounded < 0 ? '-' : ''}${groupIntegerPart(absStr)}`;
  } else if (parsed.usesGrouping) {
    const fixed = safe.toFixed(parsed.decimals);
    isEffectivelyZero = Number(fixed) === 0;
    const isNeg = fixed.startsWith('-') && !isEffectivelyZero;
    const unsigned = fixed.startsWith('-') ? fixed.slice(1) : fixed;
    const [intPart, fracPart] = unsigned.split('.');
    formattedNum = `${isNeg ? '-' : ''}${groupIntegerPart(intPart)}.${fracPart}`;
  } else {
    const fixed = safe.toFixed(parsed.decimals);
    isEffectivelyZero = Number(fixed) === 0;
    formattedNum = isEffectivelyZero ? Math.abs(0).toFixed(parsed.decimals) : fixed;
  }

  // Suppress leading sign (+/- / −) when the animated counter is at 0 so we never flash "−0 ₴".
  const effectivePrefix = isEffectivelyZero
    ? parsed.prefix.replace(/^[+\-−]+/, '')
    : parsed.prefix;

  return `${effectivePrefix}${formattedNum}${parsed.suffix}`;
}

// MARK: - SmoothCounterText

export interface SmoothCounterTextProps {
  value: number;
  duration?: number;
  formatter: (val: number) => string;
  className?: string;
  style?: CSSProperties;
}

export function SmoothCounterText({
  value,
  duration = 0.7,
  formatter,
  className,
  style,
}: SmoothCounterTextProps) {
  const safeValue = Number.isFinite(value) ? value : 0;
  const reduceMotion = useReducedMotion();
  // Small integer counts (e.g. 0..3) render immediately so KPI cards never flicker "0" for 200ms.
  const isTinyInitial = Math.abs(safeValue) <= 3;

  const [displayValue, setDisplayValue] = useState<number>(() =>
    reduceMotion || isTinyInitial ? safeValue : 0
  );
  const currentRef = useRef<number>(reduceMotion || isTinyInitial ? safeValue : 0);
  const mountedRef = useRef(false);

  useEffect(() => {
    const from = mountedRef.current ? currentRef.current : 0;
    const isUpdate = mountedRef.current;
    mountedRef.current = true;

    const delta = Math.abs(safeValue - from);
    // Jump immediately on Reduce Motion, identical values, tiny deltas (<=3), or filter updates to 0.
    if (reduceMotion || delta === 0 || delta <= 3 || (isUpdate && safeValue === 0)) {
      currentRef.current = safeValue;
      setDisplayValue(safeValue);
      return;
    }

    const animDurationMs = (isUpdate ? 0.25 : duration) * 1000;
    if (animDurationMs <= 0) {
      currentRef.current = safeValue;
      setDisplayValue(safeValue);
      return;
    }

    let rafId = 0;
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / animDurationMs, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = from + (safeValue - from) * eased;
      currentRef.current = next;
      setDisplayValue(next);
      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        currentRef.current = safeValue;
        setDisplayValue(safeValue);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [safeValue, duration, reduceMotion]);

  return (
    <span className={`tabular-nums ${className ?? ''}`} style={style}>
      {formatter(displayValue)}
    </span>
  );
}

// MARK: - Convenience Counters

function compactCurrency(value: number, currency: AppCurrency): string {
  const safe = Number.isFinite(value) ? value : 0;
  const absVal = Math.abs(safe);
  const sign = safe < 0 && Math.round(absVal) > 0 ? '−' : '';
  if (absVal >= 1_000_000) {
    return formatCurrencyValue(`${(absVal / 1_000_000).toFixed(1)}M`, currency, sign);
  }
  if (absVal >= 10_000) {
    return formatCurrencyValue(`${(absVal / 1_000).toFixed(1)}K`, currency, sign);
  }
  return currencyString(safe, currency);
}

export function AnimatedCurrencyText({
  amount,
  signed = false,
  compact = false,
  duration = 0.7,
  className,
  style,
}: {
  amount: number;
  signed?: boolean;
  compact?: boolean;
  duration?: number;
  className?: string;
  style?: CSSProperties;
}) {
  const { currency } = useAppStore();
  return (
    <SmoothCounterText
      value={amount}
      duration={duration}
      className={className}
      style={style}
      formatter={(val) => {
        if (compact) return compactCurrency(val, currency);
        return signed ? signedCurrencyString(val, currency) : currencyString(val, currency);
      }}
    />
  );
}

export function AnimatedPercentText({
  percent,
  duration = 0.7,
  className,
  style,
}: {
  percent: number;
  duration?: number;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <SmoothCounterText
      value={percent}
      duration={duration}
      className={className}
      style={style}
      formatter={(val) => `${Math.round(val)}%`}
    />
  );
}

export function AnimatedIntText({
  count,
  suffix = '',
  duration = 0.6,
  className,
  style,
}: {
  count: number;
  suffix?: string;
  duration?: number;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <SmoothCounterText
      value={count}
      duration={duration}
      className={className}
      style={style}
      formatter={(val) => `${Math.round(val)}${suffix}`}
    />
  );
}

export function AnimatedFormattedStringText({
  raw,
  duration = 0.7,
  className,
  style,
}: {
  raw: string;
  duration?: number;
  className?: string;
  style?: CSSProperties;
}) {
  const parsed = useMemo(() => parseFormattedMetric(raw), [raw]);

  if (!parsed) {
    return (
      <span className={className} style={style}>
        {raw}
      </span>
    );
  }

  return (
    <SmoothCounterText
      value={parsed.number}
      duration={duration}
      className={className}
      style={style}
      formatter={(current) => formatParsedMetricValue(parsed, current)}
    />
  );
}
