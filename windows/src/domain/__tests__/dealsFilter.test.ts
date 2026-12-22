import { describe, expect, it } from 'vitest';
import {
  filterAndSortDeals,
  fromDateInputValue,
  toDateInputValue,
} from '../dealsFilter';
import type { Deal } from '../types';

const sampleDeals: Deal[] = [
  {
    id: '1',
    title: 'MacBook Air M2',
    category: 'Ноутбуки',
    buyPrice: 24000,
    sellPrice: 31000,
    deliveryCost: 300,
    repairCost: 0,
    status: 'Продано',
    platform: 'OLX',
    buyDate: '2026-10-05T12:00:00Z',
    sellDate: '2026-10-12T12:00:00Z',
    serialNumber: 'C02ABC123',
    batteryHealth: '94%',
    condition: 'Отличное',
    notes: 'Быстрая продажа',
  },
  {
    id: '2',
    title: 'iPhone 15 Pro',
    category: 'Смартфоны',
    buyPrice: 28000,
    sellPrice: 34000,
    deliveryCost: 200,
    repairCost: 500,
    status: 'Продано',
    platform: 'Telegram',
    buyDate: '2026-11-10T12:00:00Z',
    sellDate: '2026-11-15T12:00:00Z',
    serialNumber: 'IMEI999888',
    batteryHealth: '91%',
    condition: 'Идеал',
    notes: 'С чехлом',
  },
  {
    id: '3',
    title: 'AirPods Pro 2',
    category: 'Аксессуары',
    buyPrice: 6800,
    sellPrice: 0,
    deliveryCost: 150,
    repairCost: 0,
    status: 'В наличии',
    platform: 'OLX',
    buyDate: '2026-12-01T12:00:00Z',
    sellDate: null,
    serialNumber: '',
    batteryHealth: '100%',
    condition: 'Запечатанные',
    notes: '',
  },
];

describe('dealsFilter', () => {
  it('filters by status, platform and search query across title/serial/notes', () => {
    const soldOlx = filterAndSortDeals(sampleDeals, {
      search: '',
      status: 'Продано',
      platform: 'OLX',
      sort: 'dateDesc',
    });
    expect(soldOlx.map((d) => d.id)).toEqual(['1']);

    const bySerial = filterAndSortDeals(sampleDeals, {
      search: 'imei999',
      status: 'all',
      platform: 'all',
      sort: 'dateDesc',
    });
    expect(bySerial.map((d) => d.id)).toEqual(['2']);

    const byNotes = filterAndSortDeals(sampleDeals, {
      search: 'быстрая',
      status: 'all',
      platform: 'all',
      sort: 'dateDesc',
    });
    expect(byNotes.map((d) => d.id)).toEqual(['1']);
  });

  it('sorts across all 6 sort options without mutating original array', () => {
    const base = { search: '', status: 'all' as const, platform: 'all' as const };
    const originalOrder = sampleDeals.map((d) => d.id);

    expect(filterAndSortDeals(sampleDeals, { ...base, sort: 'dateDesc' }).map((d) => d.id)).toEqual(['3', '2', '1']);
    expect(filterAndSortDeals(sampleDeals, { ...base, sort: 'dateAsc' }).map((d) => d.id)).toEqual(['1', '2', '3']);
    expect(filterAndSortDeals(sampleDeals, { ...base, sort: 'buyPriceDesc' }).map((d) => d.id)).toEqual(['2', '1', '3']);
    expect(filterAndSortDeals(sampleDeals, { ...base, sort: 'buyPriceAsc' }).map((d) => d.id)).toEqual(['3', '1', '2']);
    // Net profits: #1 = 6700, #2 = 5300, #3 = -6950
    expect(filterAndSortDeals(sampleDeals, { ...base, sort: 'profitDesc' }).map((d) => d.id)).toEqual(['1', '2', '3']);
    expect(filterAndSortDeals(sampleDeals, { ...base, sort: 'profitAsc' }).map((d) => d.id)).toEqual(['3', '2', '1']);

    expect(sampleDeals.map((d) => d.id)).toEqual(originalOrder);
  });

  it('round-trips date input strings without calendar day drift', () => {
    const iso = fromDateInputValue('2026-11-15');
    expect(iso).not.toMatch(/\.\d+Z$/);
    expect(toDateInputValue(iso)).toBe('2026-11-15');
  });

  it('handles malformed and impossible date input strings safely', () => {
    const malformed = ['2026--05', '26-11-15', '2026-02-31', '2026-13-01', 'invalid'];
    for (const input of malformed) {
      const iso = fromDateInputValue(input);
      expect(iso).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/);
      expect(Number.isFinite(new Date(iso).getTime())).toBe(true);
    }
    expect(toDateInputValue('not-a-date')).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
