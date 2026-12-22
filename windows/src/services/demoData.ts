import { toSwiftIso8601 } from '../domain/formatters';
import type {
  CustomIncomeEntry,
  DatabaseSnapshot,
  Deal,
  IncomeStream,
} from '../domain/types';

function daysAgoIso(now: Date, days: number): string {
  const copy = new Date(now.getTime());
  copy.setDate(copy.getDate() - days);
  return toSwiftIso8601(copy);
}

/**
 * Port of Swift `DemoDataLoader.loadDemo(into:)`:
 * appends 6 sample Resale deals, 2 custom income streams, and 4 custom entries.
 */
export function loadDemoIntoSnapshot(
  current: DatabaseSnapshot,
  now: Date = new Date()
): DatabaseSnapshot {
  const demoDeals: Deal[] = [
    {
      id: crypto.randomUUID().toUpperCase(),
      title: 'MacBook Air M2 13" 8/256',
      category: 'Ноутбуки',
      buyPrice: 24500,
      sellPrice: 31500,
      deliveryCost: 350,
      repairCost: 0,
      status: 'Продано',
      platform: 'OLX',
      buyDate: daysAgoIso(now, 54),
      sellDate: daysAgoIso(now, 48),
      serialNumber: '',
      batteryHealth: '94%',
      condition: 'Отличное, полный комплект',
      notes: '',
    },
    {
      id: crypto.randomUUID().toUpperCase(),
      title: 'iPhone 15 Pro 256GB Natural',
      category: 'Смартфоны',
      buyPrice: 28000,
      sellPrice: 34200,
      deliveryCost: 250,
      repairCost: 400,
      status: 'Продано',
      platform: 'Другое',
      buyDate: daysAgoIso(now, 38),
      sellDate: daysAgoIso(now, 31),
      serialNumber: '',
      batteryHealth: '91%',
      condition: 'Идеальное состояние',
      notes: '',
    },
    {
      id: crypto.randomUUID().toUpperCase(),
      title: 'iPad Air M1 64GB Wi-Fi',
      category: 'Планшеты',
      buyPrice: 14200,
      sellPrice: 18500,
      deliveryCost: 200,
      repairCost: 0,
      status: 'Продано',
      platform: 'OLX',
      buyDate: daysAgoIso(now, 24),
      sellDate: daysAgoIso(now, 18),
      serialNumber: '',
      batteryHealth: '96%',
      condition: 'Как новый, с чехлом',
      notes: '',
    },
    {
      id: crypto.randomUUID().toUpperCase(),
      title: 'MacBook Pro 14" M3 16/512',
      category: 'Ноутбуки',
      buyPrice: 48000,
      sellPrice: 57500,
      deliveryCost: 450,
      repairCost: 0,
      status: 'Продано',
      platform: 'Telegram',
      buyDate: daysAgoIso(now, 15),
      sellDate: daysAgoIso(now, 7),
      serialNumber: '',
      batteryHealth: '98%',
      condition: 'Коробка, зарядка',
      notes: '',
    },
    {
      id: crypto.randomUUID().toUpperCase(),
      title: 'AirPods Pro 2 (USB-C)',
      category: 'Аксессуары',
      buyPrice: 6800,
      sellPrice: 8900,
      deliveryCost: 150,
      repairCost: 0,
      status: 'Продано',
      platform: 'OLX',
      buyDate: daysAgoIso(now, 9),
      sellDate: daysAgoIso(now, 4),
      serialNumber: '',
      batteryHealth: '',
      condition: 'Запечатанные',
      notes: '',
    },
    {
      id: crypto.randomUUID().toUpperCase(),
      title: 'MacBook Air M3 13" 16/256',
      category: 'Ноутбуки',
      buyPrice: 36500,
      sellPrice: 0,
      deliveryCost: 300,
      repairCost: 0,
      status: 'В наличии',
      platform: 'OLX',
      buyDate: daysAgoIso(now, 2),
      sellDate: null,
      serialNumber: '',
      batteryHealth: '100%',
      condition: 'В наличии, выставлен на продажу',
      notes: '',
    },
  ];

  const freelanceStream: IncomeStream = {
    id: crypto.randomUUID().toUpperCase(),
    name: 'Фриланс',
    icon: 'laptopcomputer',
    template: 'custom',
    sortOrder: 0,
    createdAt: toSwiftIso8601(now),
  };

  const servicesStream: IncomeStream = {
    id: crypto.randomUUID().toUpperCase(),
    name: 'Услуги и настройка',
    icon: 'wrench.and.screwdriver.fill',
    template: 'custom',
    sortOrder: 1,
    createdAt: toSwiftIso8601(now),
  };

  const demoEntries: CustomIncomeEntry[] = [
    {
      id: crypto.randomUUID().toUpperCase(),
      streamID: freelanceStream.id,
      date: daysAgoIso(now, 42),
      title: 'Лендинг для локального бренда',
      clientOrVenue: 'Studio North',
      amount: 14000,
      tipsOrBonus: 1500,
      expenses: 0,
      workingHours: '12 ч',
      isPaid: true,
      notes: '',
    },
    {
      id: crypto.randomUUID().toUpperCase(),
      streamID: freelanceStream.id,
      date: daysAgoIso(now, 19),
      title: 'Редизайн интерфейса дашборда',
      clientOrVenue: 'FinTrack',
      amount: 18500,
      tipsOrBonus: 0,
      expenses: 500,
      workingHours: '16 ч',
      isPaid: true,
      notes: '',
    },
    {
      id: crypto.randomUUID().toUpperCase(),
      streamID: servicesStream.id,
      date: daysAgoIso(now, 27),
      title: 'Чистка и замена термопасты MacBook',
      clientOrVenue: 'Частный клиент',
      amount: 2200,
      tipsOrBonus: 300,
      expenses: 250,
      workingHours: '2 ч',
      isPaid: true,
      notes: '',
    },
    {
      id: crypto.randomUUID().toUpperCase(),
      streamID: servicesStream.id,
      date: daysAgoIso(now, 5),
      title: 'Настройка рабочего Mac и перенос данных',
      clientOrVenue: 'Офис на Подоле',
      amount: 3500,
      tipsOrBonus: 500,
      expenses: 0,
      workingHours: '3 ч',
      isPaid: true,
      notes: '',
    },
  ];

  return {
    ...current,
    incomeStreams: [...current.incomeStreams, freelanceStream, servicesStream],
    deals: [...current.deals, ...demoDeals],
    customEntries: [...current.customEntries, ...demoEntries],
  };
}
