import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  computeDashboardMetrics,
  getAvailablePeriods,
} from '../dashboardAnalytics';
import { createEmptyDatabase, type DatabaseSnapshot } from '../types';
import { decodeBackupPayload, mergeBackupIntoSnapshot } from '../../services/profileTransfer';

const __dirname = dirname(fileURLToPath(import.meta.url));

describe('dashboardAnalytics', () => {
  it('handles completely empty database gracefully', () => {
    const now = new Date('2026-12-21T12:00:00Z');
    const db = createEmptyDatabase();

    const periods = getAvailablePeriods(db, now);
    expect(periods).toEqual([{ kind: 'year', year: 2026 }, { kind: 'all' }]);

    const metrics = computeDashboardMetrics(db, { kind: 'year', year: 2026 }, now);
    expect(metrics.isCompletelyEmpty).toBe(true);
    expect(metrics.grandTotalIncome).toBe(0);
    expect(metrics.resaleProfit).toBe(0);
    expect(metrics.inStockCapital).toBe(0);
    expect(metrics.donutSlices).toHaveLength(1);
    expect(metrics.donutSlices[0].isEmptyPlaceholder).toBe(true);
    expect(metrics.monthlySummaries).toHaveLength(0);
    expect(metrics.topResaleDeals).toHaveLength(0);
    expect(metrics.recentActivities).toHaveLength(0);
    expect(metrics.monthlyGoalStats.daysLeft).toBe(10); // Dec 31 - Dec 21
  });

  it('caps available years at 4 descending plus all', () => {
    const db = createEmptyDatabase();
    db.deals = [2021, 2022, 2023, 2024, 2025].map((year) => ({
      id: `D-${year}`,
      title: `Deal ${year}`,
      category: 'Ноутбуки',
      buyPrice: 100,
      sellPrice: 200,
      deliveryCost: 0,
      repairCost: 0,
      status: 'Продано',
      platform: 'OLX',
      buyDate: `${year}-05-01T12:00:00Z`,
      sellDate: `${year}-05-05T12:00:00Z`,
      serialNumber: '',
      batteryHealth: '',
      condition: '',
      notes: '',
    }));

    const periods = getAvailablePeriods(db, new Date('2026-01-15T12:00:00Z'));
    expect(periods).toEqual([
      { kind: 'year', year: 2026 },
      { kind: 'year', year: 2025 },
      { kind: 'year', year: 2024 },
      { kind: 'year', year: 2023 },
      { kind: 'all' },
    ]);
  });

  it('computes KPIs, monthly breakdown, donut slices and goal accurately from Demo_Profile + typed streams', () => {
    const fixturePath = resolve(__dirname, '../../../../Profiles/Demo_Profile.json');
    const decoded = decodeBackupPayload(readFileSync(fixturePath, 'utf8'));
    const { next: baseDb } = mergeBackupIntoSnapshot(createEmptyDatabase(), decoded);

    const db: DatabaseSnapshot = {
      ...baseDb,
      preferences: { ...baseDb.preferences, currency: 'UAH', language: 'ru', monthlyGoal: 50000 },
      incomeStreams: [
        ...baseDb.incomeStreams,
        { id: 'S-IT', name: 'IT', icon: 'laptopcomputer', template: 'it', sortOrder: 2, createdAt: '2026-12-01T12:00:00Z' },
        { id: 'S-DJ', name: 'Event DJ', icon: 'music.note.house.fill', template: 'dj', sortOrder: 3, createdAt: '2026-12-01T12:00:00Z' },
        { id: 'S-W', name: 'Waiter', icon: 'fork.knife', template: 'waiter', sortOrder: 4, createdAt: '2026-12-01T12:00:00Z' },
        { id: 'S-SJ', name: 'Side Jobs', icon: 'wrench.and.screwdriver.fill', template: 'sideJobs', sortOrder: 5, createdAt: '2026-12-01T12:00:00Z' },
      ],
      itEntries: [
        {
          id: 'IT-1',
          title: 'Web App',
          client: 'Acme',
          status: 'В работе',
          currency: 'USD',
          exchangeRate: 40,
          contractPrice: 500,
          receivedAmount: 300,
          expenses: 50,
          billingDate: '2026-12-10T12:00:00Z',
          startDate: null,
          endDate: null,
          manualDaysSpent: null,
          taskAndStack: 'React',
          paymentNotes: '',
        },
      ],
      djEntries: [
        {
          id: 'DJ-1',
          title: 'Club Night',
          venueOrPlatform: 'Club X',
          type: 'Выступление / Сет',
          status: 'Завершено',
          fee: 4000,
          tips: 500,
          expenses: 200,
          date: '2026-12-12T12:00:00Z',
          durationMinutes: 180,
          workingHours: '22-01',
          bpmRange: '124-128',
          genre: 'House',
          notes: '',
        },
      ],
      waiterEntries: [
        {
          id: 'W-1',
          date: '2026-12-14T12:00:00Z',
          shiftBasePay: 1100,
          tips: 400,
          bonus: 0,
          totalReported: null,
          venue: 'Bistro',
          notes: '',
        },
      ],
      sideJobs: [
        {
          id: 'SJ-1',
          date: '2026-12-15T12:00:00Z',
          title: 'Setup',
          workingHours: '2h',
          pay: 1200,
          isPaid: true,
          notes: '',
        },
      ],
    };

    const now = new Date('2026-12-21T12:00:00Z');
    const yearMetrics = computeDashboardMetrics(db, { kind: 'year', year: 2026 }, now);
    // Demo sold deals profit:
    // M2: 31500 - (24500+350) = 6650
    // iPhone: 34200 - (28000+250+400) = 5550
    // MBP14: 57500 - (48000+450) = 9050
    // Total resale = 21250; in-stock M3 = 36500+300 = 36800
    expect(yearMetrics.resaleProfit).toBe(21250);
    expect(yearMetrics.inStockCapital).toBe(36800);

    // Demo custom entries (all paid): 15500 + 18000 + 2250 = 35750
    // IT: (300 - 50) * 40 = 10000
    // DJ: 4000 + 500 - 200 = 4300
    // Waiter: 1500
    // SideJobs: 1200
    // Extra total = 35750 + 10000 + 4300 + 1500 + 1200 = 52750
    expect(yearMetrics.extraStreamsTotal).toBe(52750);
    expect(yearMetrics.grandTotalIncome).toBe(74000);
    expect(yearMetrics.totalOperationsCount).toBe(3 + 3 + 4);
    expect(yearMetrics.resaleShare).toBeCloseTo((21250 / 74000) * 100, 2);

    expect(yearMetrics.monthlySummaries.map((m) => m.monthName)).toEqual([
      'Окт',
      'Ноя',
      'Дек',
    ]);

    const allMetrics = computeDashboardMetrics(db, { kind: 'all' }, now);
    expect(allMetrics.monthlySummaries.map((m) => m.monthName)).toEqual([
      'Окт 26',
      'Ноя 26',
      'Дек 26',
    ]);

    // Top Resale excludes in-stock deal and sorts descending by netProfit
    expect(yearMetrics.topResaleDeals.map((d) => d.id)).toEqual([
      'D1111111-1111-4111-8111-111111111103',
      'D1111111-1111-4111-8111-111111111101',
      'D1111111-1111-4111-8111-111111111102',
    ]);

    // Recent activities sorted descending by date and capped at 10
    expect(yearMetrics.recentActivities).toHaveLength(10);
    expect(yearMetrics.recentActivities[0].id).toBe('SJ-1');

    // Monthly goal for December: IT 10000 + DJ 4300 + Waiter 1500 + SideJobs 1200 = 17000
    expect(yearMetrics.monthlyGoalStats.earned).toBe(17000);
    expect(yearMetrics.monthlyGoalStats.remaining).toBe(33000);
    expect(yearMetrics.monthlyGoalStats.progress).toBeCloseTo(17000 / 50000, 4);
    expect(yearMetrics.monthlyGoalStats.monthName).toBe('Декабрь');
    expect(yearMetrics.monthlyGoalStats.daysLeft).toBe(10);
  });
});
