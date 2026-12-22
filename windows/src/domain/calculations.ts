import type {
  AppCurrency,
  CustomIncomeEntry,
  Deal,
  DJEntry,
  ITProjectEntry,
  WaiterEntry,
} from './types';

function toDate(value: Date | string): Date {
  return value instanceof Date ? value : new Date(value);
}

/** Compares two dates in the user's local calendar (year, month, day). */
export function isSameCalendarDay(a: Date | string, b: Date | string): boolean {
  const da = toDate(a);
  const db = toDate(b);
  return (
    da.getFullYear() === db.getFullYear() &&
    da.getMonth() === db.getMonth() &&
    da.getDate() === db.getDate()
  );
}

/**
 * Computes signed whole calendar days between `start` and `end`.
 * Uses Date.UTC on local Y/M/D parts so DST transitions never cause off-by-one shifts.
 */
export function calendarDaysBetween(start: Date | string, end: Date | string): number {
  const ds = toDate(start);
  const de = toDate(end);
  const startUtc = Date.UTC(ds.getFullYear(), ds.getMonth(), ds.getDate());
  const endUtc = Date.UTC(de.getFullYear(), de.getMonth(), de.getDate());
  return Math.round((endUtc - startUtc) / 86_400_000);
}

// MARK: - Deal calculations

export function getDealTotalCost(deal: Pick<Deal, 'buyPrice' | 'repairCost' | 'deliveryCost'>): number {
  return deal.buyPrice + deal.repairCost + deal.deliveryCost;
}

export function getDealNetProfit(
  deal: Pick<Deal, 'buyPrice' | 'sellPrice' | 'repairCost' | 'deliveryCost'>
): number {
  return deal.sellPrice - getDealTotalCost(deal);
}

export function getDealRoi(
  deal: Pick<Deal, 'buyPrice' | 'sellPrice' | 'repairCost' | 'deliveryCost'>
): number {
  const totalCost = getDealTotalCost(deal);
  if (totalCost <= 0) return 0;
  return (getDealNetProfit(deal) / totalCost) * 100;
}

export function getDealDaysInStock(
  deal: Pick<Deal, 'buyDate' | 'sellDate'>,
  now: Date = new Date()
): number {
  const endDate = deal.sellDate ?? now;
  return Math.max(calendarDaysBetween(deal.buyDate, endDate), 0);
}

export function isDealSold(deal: Pick<Deal, 'status'>): boolean {
  return deal.status === 'Продано';
}

// MARK: - Custom income entry calculations

export function getCustomEntryNetIncome(
  entry: Pick<CustomIncomeEntry, 'amount' | 'tipsOrBonus' | 'expenses'>
): number {
  return entry.amount + entry.tipsOrBonus - entry.expenses;
}

// MARK: - DJ entry calculations

export function getDJEntryNetIncome(entry: Pick<DJEntry, 'fee' | 'tips' | 'expenses'>): number {
  return entry.fee + entry.tips - entry.expenses;
}

export function isDJEntryCompleted(entry: Pick<DJEntry, 'status'>): boolean {
  return entry.status === 'Завершено';
}

// MARK: - Waiter entry calculations

export function getWaiterTotalEarnings(
  entry: Pick<WaiterEntry, 'shiftBasePay' | 'tips' | 'bonus' | 'totalReported'>
): number {
  if (entry.totalReported !== null && entry.totalReported > 0) {
    return entry.totalReported;
  }
  return entry.shiftBasePay + entry.tips + entry.bonus;
}

// MARK: - IT Project calculations

export function getITNetIncomeInProjectCurrency(
  entry: Pick<ITProjectEntry, 'receivedAmount' | 'expenses'>
): number {
  return entry.receivedAmount - entry.expenses;
}

export function getITRemainingInProjectCurrency(
  entry: Pick<ITProjectEntry, 'status' | 'contractPrice' | 'receivedAmount'>
): number {
  if (entry.status === 'Отменён' || entry.contractPrice === null || entry.contractPrice <= 0) {
    return 0;
  }
  return Math.max(0, entry.contractPrice - entry.receivedAmount);
}

export function getITEffectiveDaysSpent(
  entry: Pick<ITProjectEntry, 'manualDaysSpent' | 'startDate' | 'endDate'>
): number | null {
  if (entry.manualDaysSpent !== null && entry.manualDaysSpent > 0) {
    return entry.manualDaysSpent;
  }
  if (!entry.startDate || !entry.endDate) {
    return null;
  }
  const diff = calendarDaysBetween(entry.startDate, entry.endDate);
  return Math.max(diff, 1);
}

export function getITDailyRateInProjectCurrency(
  entry: Pick<ITProjectEntry, 'manualDaysSpent' | 'startDate' | 'endDate' | 'receivedAmount' | 'expenses'>
): number | null {
  const days = getITEffectiveDaysSpent(entry);
  const net = getITNetIncomeInProjectCurrency(entry);
  if (days === null || days <= 0 || net <= 0) {
    return null;
  }
  return net / days;
}

export function doesITCountTowardIncome(
  entry: Pick<ITProjectEntry, 'status' | 'receivedAmount' | 'expenses'>
): boolean {
  return entry.status !== 'Отменён' && (entry.receivedAmount > 0 || entry.expenses > 0);
}

export function convertITAmountToBase(
  entry: Pick<ITProjectEntry, 'currency' | 'exchangeRate'>,
  amount: number,
  baseCurrency: AppCurrency
): number {
  if (entry.currency === baseCurrency) {
    return amount;
  }
  const rate = entry.exchangeRate > 0 && Number.isFinite(entry.exchangeRate) ? entry.exchangeRate : 1.0;
  return amount * rate;
}

export function getITNetIncomeInBase(
  entry: Pick<ITProjectEntry, 'status' | 'currency' | 'exchangeRate' | 'receivedAmount' | 'expenses'>,
  baseCurrency: AppCurrency
): number {
  if (entry.status === 'Отменён') {
    return 0;
  }
  return convertITAmountToBase(entry, getITNetIncomeInProjectCurrency(entry), baseCurrency);
}

export function getITRemainingInBase(
  entry: Pick<ITProjectEntry, 'status' | 'currency' | 'exchangeRate' | 'contractPrice' | 'receivedAmount'>,
  baseCurrency: AppCurrency
): number {
  return convertITAmountToBase(entry, getITRemainingInProjectCurrency(entry), baseCurrency);
}
