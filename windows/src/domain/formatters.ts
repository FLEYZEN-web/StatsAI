import { getFullMonth, getShortMonth } from './l10n';
import { CURRENCY_META, type AppCurrency, type AppLanguage } from './types';

export const MAX_FINANCIAL_AMOUNT = 1_000_000_000_000;

/** Formats non-negative rounded integer with space thousands grouping. */
function groupInteger(roundedAbs: number): string {
  const digits = String(roundedAbs);
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

export function formatCurrencyValue(
  formattedNumber: string,
  currency: AppCurrency,
  signPrefix = ''
): string {
  const meta = CURRENCY_META[currency] ?? CURRENCY_META.UAH;
  if (meta.isPrefix) {
    return `${signPrefix}${meta.symbol}${formattedNumber}`;
  }
  return `${signPrefix}${formattedNumber} ${meta.symbol}`;
}

export function currencyString(value: number, currency: AppCurrency): string {
  const safe = Number.isFinite(value) ? value : 0;
  const roundedAbs = Math.round(Math.abs(safe));
  const sign = safe < 0 && roundedAbs > 0 ? '−' : '';
  return formatCurrencyValue(groupInteger(roundedAbs), currency, sign);
}

export function signedCurrencyString(value: number, currency: AppCurrency): string {
  const safe = Number.isFinite(value) ? value : 0;
  const roundedAbs = Math.round(Math.abs(safe));
  const prefix = roundedAbs === 0 ? '' : safe > 0 ? '+' : '−';
  return formatCurrencyValue(groupInteger(roundedAbs), currency, prefix);
}

export function percentString(value: number, fractionDigits = 1): string {
  const safe = Number.isFinite(value) ? value : 0;
  const factor = Math.pow(10, fractionDigits);
  const rounded = Math.round(safe * factor) / factor;
  const abs = Math.abs(rounded).toFixed(fractionDigits);
  const prefix = rounded > 0 ? '+' : rounded < 0 ? '−' : '';
  return `${prefix}${abs}%`;
}

function toValidDate(value: Date | string): Date | null {
  const d = value instanceof Date ? value : new Date(value);
  return Number.isFinite(d.getTime()) ? d : null;
}

export function shortDateString(date: Date | string, language: AppLanguage): string {
  const d = toValidDate(date);
  if (!d) return '—';
  const day = d.getDate();
  const month = getShortMonth(d.getMonth() + 1, language);
  const year = d.getFullYear();
  return `${day} ${month} ${year}`;
}

export function monthLabelString(date: Date | string, language: AppLanguage): string {
  const d = toValidDate(date);
  if (!d) return '—';
  return getShortMonth(d.getMonth() + 1, language);
}

export function monthYearLabelString(date: Date | string, language: AppLanguage): string {
  const d = toValidDate(date);
  if (!d) return '—';
  return `${getFullMonth(d.getMonth() + 1, language)} ${d.getFullYear()}`;
}

/**
 * Parses a non-negative finite number from user text within [0, maxValue].
 * Matches Swift `Formatters.parseNonNegativeDouble` edge-case behavior.
 */
export function parseNonNegativeDouble(
  text: string,
  allowEmpty = true,
  maxValue = MAX_FINANCIAL_AMOUNT
): number | null {
  const trimmed = text.trim();
  if (trimmed.length === 0) {
    return allowEmpty ? 0 : null;
  }
  const normalized = trimmed.replace(/\s+/g, '').replace(/,/g, '.');
  if (!/^[+]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(normalized)) {
    return null;
  }
  const value = Number(normalized);
  if (!Number.isFinite(value) || value < 0 || value > maxValue) {
    return null;
  }
  return value;
}

/** Formats a number for editable text inputs without losing fractional digits. */
export function editableNumberString(value: number, maxDecimals = 2): string {
  if (!Number.isFinite(value) || value === 0) {
    return '';
  }
  if (value % 1 === 0) {
    return value.toFixed(0);
  }
  return String(Number(value.toFixed(maxDecimals)));
}

/**
 * Formats a Date or ISO string as ISO-8601 UTC without fractional seconds (`YYYY-MM-DDTHH:mm:ssZ`).
 * Falls back to current time if the input is an invalid Date rather than throwing RangeError.
 */
export function toSwiftIso8601(date: Date | string): string {
  const d = toValidDate(date) ?? new Date();
  return d.toISOString().replace(/\.\d{3}Z$/, 'Z');
}
