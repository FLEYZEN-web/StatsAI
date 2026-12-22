import { describe, expect, it } from 'vitest';
import {
  calendarDaysBetween,
  doesITCountTowardIncome,
  getCustomEntryNetIncome,
  getDealDaysInStock,
  getDealNetProfit,
  getDealRoi,
  getDealTotalCost,
  getDJEntryNetIncome,
  getITDailyRateInProjectCurrency,
  getITEffectiveDaysSpent,
  getITNetIncomeInBase,
  getITNetIncomeInProjectCurrency,
  getITRemainingInProjectCurrency,
  getWaiterTotalEarnings,
  isDealSold,
} from '../calculations';
import {
  currencyString,
  editableNumberString,
  MAX_FINANCIAL_AMOUNT,
  monthLabelString,
  monthYearLabelString,
  parseNonNegativeDouble,
  percentString,
  shortDateString,
  signedCurrencyString,
  toSwiftIso8601,
} from '../formatters';
import {
  formatDuration,
  formatSetCount,
  getDealCategoryLabel,
  getDealStatusLabel,
  getDJEntryTypeLabel,
  getDJStatusLabel,
  getFullMonth,
  getSalePlatformLabel,
  getShortMonth,
  getStreamTemplateDisplayName,
  t,
} from '../l10n';
import {
  createEmptyDatabase,
  DEAL_CATEGORY_VALUES,
  DEFAULT_MONTHLY_GOAL,
  DEFAULT_USD_RATE,
  type Deal,
  type ITProjectEntry,
} from '../types';
import { normalizeSnapshot } from '../../services/storage';

describe('Deal calculations', () => {
  it('computes totalCost, netProfit, ROI and isSold', () => {
    const deal: Deal = {
      id: '1',
      title: 'iPhone 15 Pro',
      category: 'Смартфоны',
      buyPrice: 20000,
      sellPrice: 26000,
      deliveryCost: 500,
      repairCost: 500,
      status: 'Продано',
      platform: 'OLX',
      buyDate: '2026-12-01T12:00:00Z',
      sellDate: '2026-12-10T12:00:00Z',
      serialNumber: '',
      batteryHealth: '',
      condition: '',
      notes: '',
    };

    expect(getDealTotalCost(deal)).toBeCloseTo(21000, 3);
    expect(getDealNetProfit(deal)).toBeCloseTo(5000, 3);
    expect(getDealRoi(deal)).toBeCloseTo((5000 / 21000) * 100, 2);
    expect(isDealSold(deal)).toBe(true);
    expect(getDealDaysInStock(deal)).toBe(9);
  });

  it('returns 0 ROI when totalCost is 0 and clamps negative daysInStock', () => {
    expect(
      getDealRoi({ buyPrice: 0, sellPrice: 100, deliveryCost: 0, repairCost: 0 })
    ).toBe(0);
    expect(
      getDealDaysInStock({
        buyDate: '2026-12-10T12:00:00Z',
        sellDate: '2026-12-05T12:00:00Z',
      })
    ).toBe(0);
  });
});

describe('Custom, DJ and Waiter calculations', () => {
  it('computes net income accurately', () => {
    expect(getDJEntryNetIncome({ fee: 5000, tips: 800, expenses: 300 })).toBeCloseTo(5500, 3);

    expect(
      getWaiterTotalEarnings({ shiftBasePay: 1000, tips: 650, bonus: 150, totalReported: null })
    ).toBeCloseTo(1800, 3);
    expect(
      getWaiterTotalEarnings({ shiftBasePay: 1000, tips: 650, bonus: 150, totalReported: 2000 })
    ).toBeCloseTo(2000, 3);

    expect(
      getCustomEntryNetIncome({ amount: 12000, tipsOrBonus: 1000, expenses: 400 })
    ).toBeCloseTo(12600, 3);
  });
});

describe('ITProject calculations & DST safety', () => {
  it('handles currency conversion, remaining balance, and effective days', () => {
    const project: ITProjectEntry = {
      id: 'it-1',
      title: 'Map Vorex Express LLC',
      client: 'Vorex Express LLC',
      status: 'В работе',
      currency: 'USD',
      exchangeRate: 45.20710345,
      contractPrice: 600,
      receivedAmount: 300,
      expenses: 10,
      billingDate: '2026-12-12T12:00:00Z',
      startDate: '2026-12-08T12:00:00Z',
      endDate: '2026-12-12T12:00:00Z',
      manualDaysSpent: null,
      taskAndStack: 'Next.js 15, TypeScript, MapLibre GL',
      paymentNotes: '50% prepayment',
    };

    expect(getITNetIncomeInProjectCurrency(project)).toBeCloseTo(290, 3);
    expect(getITRemainingInProjectCurrency(project)).toBeCloseTo(300, 3);
    expect(getITEffectiveDaysSpent(project)).toBe(4);
    expect(getITDailyRateInProjectCurrency(project)).toBeCloseTo(72.5, 3);
    expect(getITNetIncomeInBase(project, 'UAH')).toBeCloseTo(13110.06, 2);
    expect(getITNetIncomeInBase(project, 'USD')).toBeCloseTo(290, 3);
    expect(doesITCountTowardIncome(project)).toBe(true);
  });

  it('supports manual day override, planned/cancelled projects, and DST transitions', () => {
    expect(
      getITEffectiveDaysSpent({
        manualDaysSpent: 7,
        startDate: '2026-12-08T12:00:00Z',
        endDate: '2026-12-12T12:00:00Z',
      })
    ).toBe(7);

    // Same-day start/end gives minimum 1 day
    expect(
      getITEffectiveDaysSpent({
        manualDaysSpent: null,
        startDate: '2026-12-12T10:00:00Z',
        endDate: '2026-12-12T18:00:00Z',
      })
    ).toBe(1);

    // Planned entry with no dates or income
    expect(
      getITRemainingInProjectCurrency({
        status: 'В планах',
        contractPrice: null,
        receivedAmount: 0,
      })
    ).toBe(0);
    expect(
      getITEffectiveDaysSpent({ manualDaysSpent: null, startDate: null, endDate: null })
    ).toBeNull();
    expect(
      doesITCountTowardIncome({ status: 'В планах', receivedAmount: 0, expenses: 0 })
    ).toBe(false);

    // Cancelled project contributes 0
    expect(
      getITNetIncomeInBase(
        {
          status: 'Отменён',
          currency: 'USD',
          exchangeRate: 45,
          receivedAmount: 500,
          expenses: 50,
        },
        'UAH'
      )
    ).toBe(0);

    // Across DST spring-forward / fall-back dates
    expect(calendarDaysBetween(new Date(2026, 2, 28, 12), new Date(2026, 2, 30, 12))).toBe(2);
    expect(calendarDaysBetween(new Date(2026, 9, 24, 12), new Date(2026, 9, 26, 12))).toBe(2);
  });
});

describe('Formatters and parsing', () => {
  it('parses non-negative doubles identically to Swift', () => {
    expect(parseNonNegativeDouble('')).toBe(0);
    expect(parseNonNegativeDouble('', false)).toBeNull();
    expect(parseNonNegativeDouble('12 500,50')).toBe(12500.5);
    expect(parseNonNegativeDouble('1000000000000')).toBe(MAX_FINANCIAL_AMOUNT);
    expect(parseNonNegativeDouble('1000000000001')).toBeNull();
    expect(parseNonNegativeDouble('1e300')).toBeNull();
    expect(parseNonNegativeDouble('-100')).toBeNull();
    expect(parseNonNegativeDouble('abc')).toBeNull();
  });

  it('formats currencies with space grouping, Unicode minus and zero-sign safety', () => {
    expect(currencyString(32500, 'UAH')).toBe('32 500 ₴');
    expect(currencyString(32500, 'USD')).toBe('$32 500');
    expect(currencyString(32500, 'EUR')).toBe('32 500 €');
    expect(signedCurrencyString(1500, 'USD')).toBe('+$1 500');
    expect(signedCurrencyString(-500, 'EUR')).toBe('−500 €');

    // Negative / fractional zero rounding must never emit "−0" or "+0"
    expect(currencyString(-0.4, 'UAH')).toBe('0 ₴');
    expect(signedCurrencyString(0.4, 'USD')).toBe('$0');
    expect(signedCurrencyString(-0.4, 'EUR')).toBe('0 €');
    expect(percentString(-0.04, 1)).toBe('0.0%');
    expect(percentString(0.04, 1)).toBe('0.0%');

    // Non-finite numbers fall back cleanly to 0
    expect(currencyString(Number.NaN, 'UAH')).toBe('0 ₴');
    expect(signedCurrencyString(Number.POSITIVE_INFINITY, 'USD')).toBe('$0');
    expect(percentString(Number.NEGATIVE_INFINITY, 1)).toBe('0.0%');

    // Editable number formatting with custom precision
    expect(editableNumberString(41.525, 4)).toBe('41.525');
    expect(editableNumberString(0)).toBe('');
  });

  it('formats ISO-8601 dates without milliseconds and handles invalid dates safely', () => {
    const iso = toSwiftIso8601('2026-11-15T12:00:00.456Z');
    expect(iso).toBe('2026-11-15T12:00:00Z');
    expect(shortDateString('invalid-date', 'ru')).toBe('—');
    expect(monthLabelString('invalid-date', 'en')).toBe('—');
    expect(monthYearLabelString('invalid-date', 'uk')).toBe('—');
    expect(toSwiftIso8601('invalid-date')).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/);
  });
});

describe('Localization & Storage Normalization', () => {
  it('provides all 12 months in RU/UA/EN and translates strings', () => {
    for (let month = 1; month <= 12; month += 1) {
      expect(getShortMonth(month, 'ru').length).toBeGreaterThan(0);
      expect(getShortMonth(month, 'uk').length).toBeGreaterThan(0);
      expect(getShortMonth(month, 'en').length).toBeGreaterThan(0);
      expect(getFullMonth(month, 'ru').length).toBeGreaterThan(0);
      expect(getFullMonth(month, 'uk').length).toBeGreaterThan(0);
      expect(getFullMonth(month, 'en').length).toBeGreaterThan(0);
    }
    expect(getFullMonth(1, 'ru')).toBe('Январь');
    expect(getFullMonth(1, 'uk')).toBe('Січень');
    expect(getFullMonth(1, 'en')).toBe('January');
    expect(t({ ru: 'Финансы', uk: 'Фінанси', en: 'Finance' }, 'en')).toBe('Finance');
  });

  it('localizes enum labels, pluralized set counts, durations and includes Tablets category', () => {
    expect(DEAL_CATEGORY_VALUES).toContain('Планшеты');
    expect(getDealStatusLabel('В наличии', 'en')).toBe('In Stock');
    expect(getDealStatusLabel('Забронировано', 'uk')).toBe('Заброньовано');
    expect(getSalePlatformLabel('Личная встреча', 'en')).toBe('In Person');
    expect(getDealCategoryLabel('Планшеты', 'en')).toBe('Tablets');
    expect(getDJEntryTypeLabel('Выступление / Сет', 'en')).toBe('Gig / Set');
    expect(getDJStatusLabel('Отменено', 'uk')).toBe('Скасовано');
    expect(getStreamTemplateDisplayName('waiter', 'en')).toBe('Shifts & Tips (Waiter)');

    expect(formatSetCount(1, 'ru')).toBe('1 сет в графике');
    expect(formatSetCount(2, 'ru')).toBe('2 сета в графике');
    expect(formatSetCount(5, 'ru')).toBe('5 сетов в графике');
    expect(formatSetCount(11, 'ru')).toBe('11 сетов в графике');
    expect(formatSetCount(21, 'uk')).toBe('21 сет у графіку');
    expect(formatSetCount(1, 'en')).toBe('1 set scheduled');
    expect(formatSetCount(3, 'en')).toBe('3 sets scheduled');
    expect(formatDuration(150, 'en')).toBe('2 h 30 m');
    expect(formatDuration(180, 'uk')).toBe('3 год');
    expect(formatDuration(45, 'ru')).toBe('45 мин');
  });

  it('normalizes corrupted preferences safely without crashing', () => {
    const normalized = normalizeSnapshot({
      preferences: {
        currency: 'BTC' as never,
        language: 'de' as never,
        usdRate: -10,
        monthlyGoal: Number.NaN,
        isDarkMode: 'yes' as never,
      },
      deals: 'invalid' as never,
    });
    expect(normalized.preferences.currency).toBe('UAH');
    expect(normalized.preferences.language).toBe('ru');
    expect(normalized.preferences.usdRate).toBe(DEFAULT_USD_RATE);
    expect(normalized.preferences.monthlyGoal).toBe(DEFAULT_MONTHLY_GOAL);
    expect(normalized.preferences.isDarkMode).toBe(false);
    expect(normalized.deals).toEqual([]);
  });

  it('initializes monthlyGoal default in empty database', () => {
    expect(createEmptyDatabase().preferences.monthlyGoal).toBe(DEFAULT_MONTHLY_GOAL);
    expect(DEFAULT_MONTHLY_GOAL).toBe(50000);
  });
});
