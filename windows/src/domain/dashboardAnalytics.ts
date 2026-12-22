import {
  doesITCountTowardIncome,
  getCustomEntryNetIncome,
  getDealNetProfit,
  getDealTotalCost,
  getDJEntryNetIncome,
  getITNetIncomeInBase,
  getWaiterTotalEarnings,
  isDealSold,
  isDJEntryCompleted,
} from './calculations';
import { currencyString } from './formatters';
import {
  getFullMonth,
  getITProjectStatusLabel,
  getSalePlatformLabel,
  getShortMonth,
  t,
} from './l10n';
import type {
  AppLanguage,
  DatabaseSnapshot,
  Deal,
  IncomeStream,
} from './types';
import { DesignTokens } from '../styles/tokens';

export type StatsPeriodFilter = { kind: 'year'; year: number } | { kind: 'all' };

export type BottomTableTab = 'monthly' | 'topResale' | 'recent';

export interface MonthSummary {
  id: string;
  year: number;
  month: number; // 1..12
  monthName: string;
  resale: number;
  streamTotals: Record<string, number>;
  total: number;
}

export interface DonutSlice {
  id: string;
  name: string;
  amount: number;
  color: string;
  isEmptyPlaceholder?: boolean;
}

export interface RecentStreamActivity {
  id: string;
  title: string;
  subtitle: string;
  category: string;
  icon: string;
  date: string;
  amount: number;
}

export interface MonthlyGoalStats {
  earned: number;
  target: number;
  remaining: number;
  progress: number;
  monthName: string;
  daysLeft: number;
}

export interface DashboardMetrics {
  isCompletelyEmpty: boolean;
  sortedStreams: IncomeStream[];
  resaleProfit: number;
  inStockCapital: number;
  streamTotalsById: Record<string, number>;
  streamSubtitlesById: Record<string, string>;
  extraStreamsTotal: number;
  grandTotalIncome: number;
  totalOperationsCount: number;
  resaleShare: number;
  sharePercent: (part: number) => number;
  grandTotalSubtitle: string;
  donutSlices: DonutSlice[];
  monthlySummaries: MonthSummary[];
  topResaleDeals: Deal[];
  recentActivities: RecentStreamActivity[];
  monthlyGoalStats: MonthlyGoalStats;
}

// Exact match of Swift `DashboardView.streamPalette`
export const STREAM_PALETTE: readonly string[] = [
  'rgb(56, 173, 194)',
  'rgb(51, 117, 189)',
  'rgb(61, 168, 128)',
  'rgb(112, 138, 168)',
  'rgb(204, 143, 61)',
];

export function periodKey(period: StatsPeriodFilter): string {
  return period.kind === 'year' ? String(period.year) : 'ALL';
}

export function periodLabel(period: StatsPeriodFilter, lang: AppLanguage): string {
  if (period.kind === 'year') return String(period.year);
  return t({ ru: 'Все', uk: 'Усі', en: 'All' }, lang);
}

export function getAvailablePeriods(
  db: DatabaseSnapshot,
  now: Date = new Date()
): StatsPeriodFilter[] {
  const years = new Set<number>([now.getFullYear()]);
  const addDate = (iso: string) => {
    const y = new Date(iso).getFullYear();
    if (Number.isFinite(y)) years.add(y);
  };

  for (const d of db.deals) addDate(d.sellDate ?? d.buyDate);
  for (const e of db.djEntries) addDate(e.date);
  for (const e of db.waiterEntries) addDate(e.date);
  for (const j of db.sideJobs) addDate(j.date);
  for (const c of db.customEntries) addDate(c.date);
  for (const it of db.itEntries) addDate(it.billingDate);

  const sortedYears = [...years]
    .sort((a, b) => b - a)
    .slice(0, 4)
    .map<StatsPeriodFilter>((year) => ({ kind: 'year', year }));

  return [...sortedYears, { kind: 'all' }];
}

export function matchesPeriod(dateIso: string, period: StatsPeriodFilter): boolean {
  if (period.kind === 'all') return true;
  return new Date(dateIso).getFullYear() === period.year;
}

export function computeDashboardMetrics(
  db: DatabaseSnapshot,
  period: StatsPeriodFilter,
  now: Date = new Date()
): DashboardMetrics {
  const { currency, language: lang, monthlyGoal } = db.preferences;

  const isCompletelyEmpty =
    db.deals.length === 0 &&
    db.incomeStreams.length === 0 &&
    db.customEntries.length === 0 &&
    db.itEntries.length === 0 &&
    db.djEntries.length === 0 &&
    db.waiterEntries.length === 0 &&
    db.sideJobs.length === 0;

  const sortedStreams = [...db.incomeStreams].sort((a, b) => a.sortOrder - b.sortOrder);

  const soldInPeriod = db.deals.filter(
    (d) => isDealSold(d) && matchesPeriod(d.sellDate ?? d.buyDate, period)
  );
  const resaleProfit = soldInPeriod.reduce((sum, d) => sum + getDealNetProfit(d), 0);
  const inStockCapital = db.deals
    .filter((d) => d.status === 'В наличии')
    .reduce((sum, d) => sum + getDealTotalCost(d), 0);

  const streamTotalsById: Record<string, number> = {};
  const streamSubtitlesById: Record<string, string> = {};
  let extraStreamsTotal = 0;
  let streamOpsCount = 0;

  for (const stream of sortedStreams) {
    let total = 0;
    let subtitle = '';

    switch (stream.template) {
      case 'it': {
        const items = db.itEntries.filter(
          (e) => doesITCountTowardIncome(e) && matchesPeriod(e.billingDate, period)
        );
        total = items.reduce((sum, e) => sum + getITNetIncomeInBase(e, currency), 0);
        streamOpsCount += items.length;
        subtitle = t(
          {
            ru: `Проектов: ${items.length}`,
            uk: `Проєктів: ${items.length}`,
            en: `Projects: ${items.length}`,
          },
          lang
        );
        break;
      }
      case 'dj': {
        const items = db.djEntries.filter(
          (e) => isDJEntryCompleted(e) && matchesPeriod(e.date, period)
        );
        total = items.reduce((sum, e) => sum + getDJEntryNetIncome(e), 0);
        streamOpsCount += items.length;
        const hrs = Math.round(
          items.reduce((sum, e) => sum + e.durationMinutes, 0) / 60
        );
        subtitle = t(
          {
            ru: `${hrs} ч отыграно`,
            uk: `${hrs} год відіграно`,
            en: `${hrs} hrs played`,
          },
          lang
        );
        break;
      }
      case 'waiter': {
        const items = db.waiterEntries.filter((e) => matchesPeriod(e.date, period));
        total = items.reduce((sum, e) => sum + getWaiterTotalEarnings(e), 0);
        streamOpsCount += items.length;
        subtitle = t(
          {
            ru: `Смен: ${items.length}`,
            uk: `Змін: ${items.length}`,
            en: `Shifts: ${items.length}`,
          },
          lang
        );
        break;
      }
      case 'sideJobs': {
        const items = db.sideJobs.filter(
          (j) => j.isPaid && matchesPeriod(j.date, period)
        );
        total = items.reduce((sum, j) => sum + j.pay, 0);
        streamOpsCount += items.length;
        subtitle = t(
          {
            ru: `Выполнено: ${items.length}`,
            uk: `Виконано: ${items.length}`,
            en: `Completed: ${items.length}`,
          },
          lang
        );
        break;
      }
      case 'custom': {
        const items = db.customEntries.filter(
          (e) => e.streamID === stream.id && e.isPaid && matchesPeriod(e.date, period)
        );
        total = items.reduce((sum, e) => sum + getCustomEntryNetIncome(e), 0);
        streamOpsCount += items.length;
        subtitle = t(
          {
            ru: `Записей: ${items.length}`,
            uk: `Записів: ${items.length}`,
            en: `Entries: ${items.length}`,
          },
          lang
        );
        break;
      }
    }

    streamTotalsById[stream.id] = total;
    streamSubtitlesById[stream.id] = subtitle;
    extraStreamsTotal += total;
  }

  const grandTotalIncome = resaleProfit + extraStreamsTotal;
  const totalOperationsCount = soldInPeriod.length + streamOpsCount;

  const sharePercent = (part: number): number => {
    if (grandTotalIncome <= 0) return 0;
    return Math.max(0, Math.min(100, (part / grandTotalIncome) * 100));
  };

  const resaleShare = sharePercent(resaleProfit);

  const grandTotalSubtitle =
    sortedStreams.length === 0
      ? t(
          {
            ru: 'Resale (Флиппинг)',
            uk: 'Resale (Фліпінг)',
            en: 'Resale & Flipping',
          },
          lang
        )
      : ['Resale', ...sortedStreams.map((s) => s.name)].join(' • ');

  // Donut slices
  const donutSlices: DonutSlice[] = [];
  if (resaleProfit > 0) {
    donutSlices.push({
      id: 'resale',
      name: 'Resale',
      amount: resaleProfit,
      color: DesignTokens.accent,
    });
  }
  sortedStreams.forEach((stream, idx) => {
    const val = streamTotalsById[stream.id] ?? 0;
    if (val > 0) {
      donutSlices.push({
        id: stream.id,
        name: stream.name,
        amount: val,
        color: STREAM_PALETTE[idx % STREAM_PALETTE.length],
      });
    }
  });
  if (donutSlices.length === 0) {
    donutSlices.push({
      id: 'empty',
      name: t({ ru: 'Нет данных', uk: 'Немає даних', en: 'No data' }, lang),
      amount: 1,
      color: 'rgba(128, 145, 160, 0.20)',
      isEmptyPlaceholder: true,
    });
  }

  // Monthly breakdown
  const resaleMap = new Map<string, number>();
  const streamMap = new Map<string, Record<string, number>>();
  const keyMeta = new Map<string, { year: number; month: number }>();

  const ensureKey = (dateIso: string): string | null => {
    const d = new Date(dateIso);
    const year = d.getFullYear();
    const month = d.getMonth() + 1;
    if (!Number.isFinite(year) || !Number.isFinite(month)) return null;
    if (period.kind === 'year' && year !== period.year) return null;
    const key = `${year}-${String(month).padStart(2, '0')}`;
    if (!keyMeta.has(key)) keyMeta.set(key, { year, month });
    return key;
  };

  const addStreamAmount = (key: string, streamId: string, amount: number) => {
    const bucket = streamMap.get(key) ?? {};
    bucket[streamId] = (bucket[streamId] ?? 0) + amount;
    streamMap.set(key, bucket);
  };

  for (const deal of db.deals) {
    if (!isDealSold(deal)) continue;
    const key = ensureKey(deal.sellDate ?? deal.buyDate);
    if (!key) continue;
    resaleMap.set(key, (resaleMap.get(key) ?? 0) + getDealNetProfit(deal));
  }

  for (const stream of sortedStreams) {
    switch (stream.template) {
      case 'it':
        for (const e of db.itEntries) {
          if (!doesITCountTowardIncome(e)) continue;
          const key = ensureKey(e.billingDate);
          if (key) addStreamAmount(key, stream.id, getITNetIncomeInBase(e, currency));
        }
        break;
      case 'dj':
        for (const e of db.djEntries) {
          if (!isDJEntryCompleted(e)) continue;
          const key = ensureKey(e.date);
          if (key) addStreamAmount(key, stream.id, getDJEntryNetIncome(e));
        }
        break;
      case 'waiter':
        for (const e of db.waiterEntries) {
          const key = ensureKey(e.date);
          if (key) addStreamAmount(key, stream.id, getWaiterTotalEarnings(e));
        }
        break;
      case 'sideJobs':
        for (const j of db.sideJobs) {
          if (!j.isPaid) continue;
          const key = ensureKey(j.date);
          if (key) addStreamAmount(key, stream.id, j.pay);
        }
        break;
      case 'custom':
        for (const e of db.customEntries) {
          if (e.streamID !== stream.id || !e.isPaid) continue;
          const key = ensureKey(e.date);
          if (key) addStreamAmount(key, stream.id, getCustomEntryNetIncome(e));
        }
        break;
    }
  }

  const monthlySummaries: MonthSummary[] = [...keyMeta.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([id, { year, month }]) => {
      const resale = resaleMap.get(id) ?? 0;
      const streamTotals = streamMap.get(id) ?? {};
      const streamSum = Object.values(streamTotals).reduce((s, v) => s + v, 0);
      const shortName = getShortMonth(month, lang);
      return {
        id,
        year,
        month,
        monthName: period.kind === 'all' ? `${shortName} ${year % 100}` : shortName,
        resale,
        streamTotals,
        total: resale + streamSum,
      };
    });

  // Top Resale (sold deals sorted by netProfit desc, top 8)
  const topResaleDeals = db.deals
    .filter(isDealSold)
    .sort((a, b) => getDealNetProfit(b) - getDealNetProfit(a))
    .slice(0, 8);

  // Recent activities (top 10 across Resale + streams)
  const activities: RecentStreamActivity[] = [];
  for (const d of db.deals) {
    if (!isDealSold(d)) continue;
    activities.push({
      id: d.id,
      title: d.title,
      subtitle:
        d.condition.length > 0 ? d.condition : getSalePlatformLabel(d.platform, lang),
      category: 'Resale',
      icon: 'macbook.and.iphone',
      date: d.sellDate ?? d.buyDate,
      amount: getDealNetProfit(d),
    });
  }
  for (const stream of sortedStreams) {
    switch (stream.template) {
      case 'it':
        for (const e of db.itEntries) {
          if (!doesITCountTowardIncome(e)) continue;
          const statusLbl = getITProjectStatusLabel(e.status, lang);
          activities.push({
            id: e.id,
            title: e.title,
            subtitle: e.client.length > 0 ? `${e.client} • ${statusLbl}` : statusLbl,
            category: stream.name,
            icon: stream.icon,
            date: e.billingDate,
            amount: getITNetIncomeInBase(e, currency),
          });
        }
        break;
      case 'dj':
        for (const e of db.djEntries) {
          activities.push({
            id: e.id,
            title: e.title,
            subtitle: e.venueOrPlatform.length > 0 ? e.venueOrPlatform : e.genre,
            category: stream.name,
            icon: stream.icon,
            date: e.date,
            amount: getDJEntryNetIncome(e),
          });
        }
        break;
      case 'waiter':
        for (const e of db.waiterEntries) {
          activities.push({
            id: e.id,
            title: e.venue.length > 0 ? e.venue : stream.name,
            subtitle: `${t({ ru: 'Чаевые', uk: 'Чайові', en: 'Tips' }, lang)}: ${currencyString(e.tips, currency)}`,
            category: stream.name,
            icon: stream.icon,
            date: e.date,
            amount: getWaiterTotalEarnings(e),
          });
        }
        break;
      case 'sideJobs':
        for (const j of db.sideJobs) {
          activities.push({
            id: j.id,
            title: j.title,
            subtitle:
              j.workingHours.length > 0
                ? j.workingHours
                : t({ ru: 'Подработка', uk: 'Підробіток', en: 'Side job' }, lang),
            category: stream.name,
            icon: stream.icon,
            date: j.date,
            amount: j.pay,
          });
        }
        break;
      case 'custom':
        for (const e of db.customEntries) {
          if (e.streamID !== stream.id) continue;
          activities.push({
            id: e.id,
            title: e.title,
            subtitle: e.clientOrVenue.length > 0 ? e.clientOrVenue : stream.name,
            category: stream.name,
            icon: stream.icon,
            date: e.date,
            amount: getCustomEntryNetIncome(e),
          });
        }
        break;
    }
  }
  const recentActivities = activities
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, 10);

  // Monthly goal stats (strictly current calendar month of `now`)
  const currentMonth = now.getMonth() + 1;
  const currentYear = now.getFullYear();
  const isCurrentMonth = (iso: string): boolean => {
    const d = new Date(iso);
    return d.getMonth() + 1 === currentMonth && d.getFullYear() === currentYear;
  };

  const monthResale = db.deals
    .filter((d) => isDealSold(d) && isCurrentMonth(d.sellDate ?? d.buyDate))
    .reduce((sum, d) => sum + getDealNetProfit(d), 0);

  let monthStreams = 0;
  for (const stream of sortedStreams) {
    switch (stream.template) {
      case 'it':
        monthStreams += db.itEntries
          .filter((e) => doesITCountTowardIncome(e) && isCurrentMonth(e.billingDate))
          .reduce((sum, e) => sum + getITNetIncomeInBase(e, currency), 0);
        break;
      case 'dj':
        monthStreams += db.djEntries
          .filter((e) => isDJEntryCompleted(e) && isCurrentMonth(e.date))
          .reduce((sum, e) => sum + getDJEntryNetIncome(e), 0);
        break;
      case 'waiter':
        monthStreams += db.waiterEntries
          .filter((e) => isCurrentMonth(e.date))
          .reduce((sum, e) => sum + getWaiterTotalEarnings(e), 0);
        break;
      case 'sideJobs':
        monthStreams += db.sideJobs
          .filter((j) => j.isPaid && isCurrentMonth(j.date))
          .reduce((sum, j) => sum + j.pay, 0);
        break;
      case 'custom':
        monthStreams += db.customEntries
          .filter((e) => e.streamID === stream.id && e.isPaid && isCurrentMonth(e.date))
          .reduce((sum, e) => sum + getCustomEntryNetIncome(e), 0);
        break;
    }
  }

  const earned = monthResale + monthStreams;
  const target = monthlyGoal;
  const progress = target > 0 ? Math.min(Math.max(earned / target, 0), 1) : 0;
  const remaining = Math.max(target - earned, 0);
  const totalDaysInMonth = new Date(currentYear, currentMonth, 0).getDate();
  const daysLeft = Math.max(totalDaysInMonth - now.getDate(), 0);

  return {
    isCompletelyEmpty,
    sortedStreams,
    resaleProfit,
    inStockCapital,
    streamTotalsById,
    streamSubtitlesById,
    extraStreamsTotal,
    grandTotalIncome,
    totalOperationsCount,
    resaleShare,
    sharePercent,
    grandTotalSubtitle,
    donutSlices,
    monthlySummaries,
    topResaleDeals,
    recentActivities,
    monthlyGoalStats: {
      earned,
      target,
      remaining,
      progress,
      monthName: getFullMonth(currentMonth, lang),
      daysLeft,
    },
  };
}
