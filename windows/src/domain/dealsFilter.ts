import { getDealNetProfit } from './calculations';
import { toSwiftIso8601 } from './formatters';
import type { Deal, DealStatus, SalePlatform } from './types';

export type DealStatusFilter = 'all' | DealStatus;
export type DealPlatformFilter = 'all' | SalePlatform;
export type DealSortOption =
  | 'dateDesc'
  | 'dateAsc'
  | 'buyPriceDesc'
  | 'buyPriceAsc'
  | 'profitDesc'
  | 'profitAsc';

export interface DealsFilterOptions {
  search: string;
  status: DealStatusFilter;
  platform: DealPlatformFilter;
  sort: DealSortOption;
}

function safeTimestamp(iso: string): number {
  const ts = new Date(iso).getTime();
  return Number.isFinite(ts) ? ts : 0;
}

export function filterAndSortDeals(
  deals: readonly Deal[],
  options: DealsFilterOptions
): Deal[] {
  let result = [...deals];

  if (options.status !== 'all') {
    result = result.filter((d) => d.status === options.status);
  }
  if (options.platform !== 'all') {
    result = result.filter((d) => d.platform === options.platform);
  }

  const query = options.search.trim().toLowerCase();
  if (query.length > 0) {
    result = result.filter(
      (d) =>
        d.title.toLowerCase().includes(query) ||
        d.notes.toLowerCase().includes(query) ||
        d.serialNumber.toLowerCase().includes(query) ||
        d.condition.toLowerCase().includes(query)
    );
  }

  result.sort((a, b) => {
    switch (options.sort) {
      case 'dateDesc':
        return safeTimestamp(b.buyDate) - safeTimestamp(a.buyDate);
      case 'dateAsc':
        return safeTimestamp(a.buyDate) - safeTimestamp(b.buyDate);
      case 'buyPriceDesc':
        return b.buyPrice - a.buyPrice;
      case 'buyPriceAsc':
        return a.buyPrice - b.buyPrice;
      case 'profitDesc':
        return getDealNetProfit(b) - getDealNetProfit(a);
      case 'profitAsc':
        return getDealNetProfit(a) - getDealNetProfit(b);
    }
  });

  return result;
}

/** Formats ISO date or Date as local `YYYY-MM-DD` for HTML `<input type="date">`. */
export function toDateInputValue(date: Date | string): string {
  const d = date instanceof Date ? date : new Date(date);
  if (!Number.isFinite(d.getTime())) {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Strictly validates `YYYY-MM-DD` and converts it into Swift-compatible ISO-8601 at local noon.
 * Rejects malformed strings, 2-digit years, and impossible calendar dates (e.g. Feb 31).
 */
export function fromDateInputValue(dateStr: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    if (year >= 1970 && year <= 2100 && month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      const candidate = new Date(year, month - 1, day, 12, 0, 0);
      if (
        candidate.getFullYear() === year &&
        candidate.getMonth() === month - 1 &&
        candidate.getDate() === day
      ) {
        return toSwiftIso8601(candidate);
      }
    }
  }
  return toSwiftIso8601(new Date());
}
