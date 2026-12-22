// Domain models and enums mirroring ResaleAI macOS SwiftData models 1-to-1.

export const APP_VERSION = '1.4';
export const APP_BUILD = '4';
export const DEFAULT_USD_RATE = 45.21;
export const DEFAULT_MONTHLY_GOAL = 50000;
export const CURRENT_SCHEMA_VERSION = 4;

// MARK: - AppCurrency

export type AppCurrency = 'UAH' | 'USD' | 'EUR';
export const APP_CURRENCY_VALUES: readonly AppCurrency[] = ['UAH', 'USD', 'EUR'];

export interface CurrencyMeta {
  symbol: string;
  displayLabel: string;
  isPrefix: boolean;
}

export const CURRENCY_META: Record<AppCurrency, CurrencyMeta> = {
  UAH: { symbol: '₴', displayLabel: '₴ UAH', isPrefix: false },
  USD: { symbol: '$', displayLabel: '$ USD', isPrefix: true },
  EUR: { symbol: '€', displayLabel: '€ EUR', isPrefix: false },
};

export function isAppCurrency(value: string | null | undefined): value is AppCurrency {
  return value === 'UAH' || value === 'USD' || value === 'EUR';
}

// MARK: - AppLanguage

export type AppLanguage = 'ru' | 'uk' | 'en';
export const APP_LANGUAGE_VALUES: readonly AppLanguage[] = ['ru', 'uk', 'en'];

export interface LanguageMeta {
  shortLabel: string;
  localeIdentifier: string;
  bcp47: string;
}

export const LANGUAGE_META: Record<AppLanguage, LanguageMeta> = {
  ru: { shortLabel: 'RU', localeIdentifier: 'ru_RU', bcp47: 'ru-RU' },
  uk: { shortLabel: 'UA', localeIdentifier: 'uk_UA', bcp47: 'uk-UA' },
  en: { shortLabel: 'EN', localeIdentifier: 'en_US', bcp47: 'en-US' },
};

export function isAppLanguage(value: string | null | undefined): value is AppLanguage {
  return value === 'ru' || value === 'uk' || value === 'en';
}

// MARK: - Deal Enums

export type DealStatus = 'В наличии' | 'Продано' | 'Забронировано' | 'Возврат';
export const DEAL_STATUS_VALUES: readonly DealStatus[] = [
  'В наличии',
  'Продано',
  'Забронировано',
  'Возврат',
];

export function parseDealStatus(raw: string | null | undefined): DealStatus {
  if (raw && (DEAL_STATUS_VALUES as readonly string[]).includes(raw)) {
    return raw as DealStatus;
  }
  return 'В наличии';
}

export type SalePlatform = 'OLX' | 'Telegram' | 'Личная встреча' | 'Другое';
export const SALE_PLATFORM_VALUES: readonly SalePlatform[] = [
  'OLX',
  'Telegram',
  'Личная встреча',
  'Другое',
];

export function parseSalePlatform(raw: string | null | undefined): SalePlatform {
  if (raw && (SALE_PLATFORM_VALUES as readonly string[]).includes(raw)) {
    return raw as SalePlatform;
  }
  return 'Другое';
}

export type DealCategory =
  | 'Смартфоны'
  | 'Ноутбуки'
  | 'Планшеты'
  | 'Аудио'
  | 'Комплектующие'
  | 'Аксессуары'
  | 'Другое';
export const DEAL_CATEGORY_VALUES: readonly DealCategory[] = [
  'Смартфоны',
  'Ноутбуки',
  'Планшеты',
  'Аудио',
  'Комплектующие',
  'Аксессуары',
  'Другое',
];

// MARK: - IncomeStreamTemplate

export type IncomeStreamTemplate = 'custom' | 'it' | 'dj' | 'waiter' | 'sideJobs';
export const INCOME_STREAM_TEMPLATE_VALUES: readonly IncomeStreamTemplate[] = [
  'custom',
  'it',
  'dj',
  'waiter',
  'sideJobs',
];

export interface IncomeStreamTemplateMeta {
  displayName: string;
  descriptionText: string;
  defaultIcon: string;
  defaultName: string;
}

export const INCOME_STREAM_TEMPLATE_META: Record<IncomeStreamTemplate, IncomeStreamTemplateMeta> = {
  custom: {
    displayName: 'Свой источник (универсальный)',
    descriptionText: 'Услуги, доставка, дизайн или любой другой заработок',
    defaultIcon: 'briefcase.fill',
    defaultName: '',
  },
  it: {
    displayName: 'IT / Фриланс (Проекты)',
    descriptionText: 'Заказы в $ / ₴ / €, предоплата, остаток, статусы, сроки и стек',
    defaultIcon: 'laptopcomputer',
    defaultName: 'IT',
  },
  waiter: {
    displayName: 'Смены и чаевые (Официант)',
    descriptionText: 'Ставка за смену, чаевые, премии и локации',
    defaultIcon: 'fork.knife',
    defaultName: 'Официант (Фицом)',
  },
  dj: {
    displayName: 'Event DJ / Выступления',
    descriptionText: 'Гонорары, чаевые, расходы, длительность и жанры',
    defaultIcon: 'music.note.house.fill',
    defaultName: 'Event DJ',
  },
  sideJobs: {
    displayName: 'Подработки / Разовые задачи',
    descriptionText: 'Задачи, рабочие часы, оплата и статус выплаты',
    defaultIcon: 'wrench.and.screwdriver.fill',
    defaultName: 'Доп. заработок',
  },
};

export function parseIncomeStreamTemplate(raw: string | null | undefined): IncomeStreamTemplate {
  if (raw && (INCOME_STREAM_TEMPLATE_VALUES as readonly string[]).includes(raw)) {
    return raw as IncomeStreamTemplate;
  }
  return 'custom';
}

// MARK: - ITProjectStatus

export type ITProjectStatus = 'В планах' | 'В работе' | 'На проверке' | 'Сдан' | 'Отменён';
export const IT_PROJECT_STATUS_VALUES: readonly ITProjectStatus[] = [
  'В планах',
  'В работе',
  'На проверке',
  'Сдан',
  'Отменён',
];

export function parseITProjectStatus(raw: string | null | undefined): ITProjectStatus {
  if (raw && (IT_PROJECT_STATUS_VALUES as readonly string[]).includes(raw)) {
    return raw as ITProjectStatus;
  }
  return 'В планах';
}

// MARK: - DJ Enums

export type DJEntryType = 'Выступление / Сет' | 'Трек / Релиз' | 'Оборудование' | 'Мастер-класс';
export const DJ_ENTRY_TYPE_VALUES: readonly DJEntryType[] = [
  'Выступление / Сет',
  'Трек / Релиз',
  'Оборудование',
  'Мастер-класс',
];

export function parseDJEntryType(raw: string | null | undefined): DJEntryType {
  if (raw && (DJ_ENTRY_TYPE_VALUES as readonly string[]).includes(raw)) {
    return raw as DJEntryType;
  }
  return 'Выступление / Сет';
}

export type DJStatus = 'Запланировано' | 'Завершено' | 'Отменено';
export const DJ_STATUS_VALUES: readonly DJStatus[] = ['Запланировано', 'Завершено', 'Отменено'];

export function parseDJStatus(raw: string | null | undefined): DJStatus {
  if (raw && (DJ_STATUS_VALUES as readonly string[]).includes(raw)) {
    return raw as DJStatus;
  }
  return 'Запланировано';
}

// MARK: - Entity Models (all dates stored as ISO-8601 strings for JSON persistence)

export interface Deal {
  id: string;
  title: string;
  category: string;
  buyPrice: number;
  sellPrice: number;
  deliveryCost: number;
  repairCost: number;
  status: DealStatus;
  platform: SalePlatform;
  buyDate: string;
  sellDate: string | null;
  serialNumber: string;
  batteryHealth: string;
  condition: string;
  notes: string;
}

export interface IncomeStream {
  id: string;
  name: string;
  icon: string;
  template: IncomeStreamTemplate;
  sortOrder: number;
  createdAt: string;
}

export interface CustomIncomeEntry {
  id: string;
  streamID: string;
  date: string;
  title: string;
  clientOrVenue: string;
  amount: number;
  tipsOrBonus: number;
  expenses: number;
  workingHours: string;
  isPaid: boolean;
  notes: string;
}

export interface ITProjectEntry {
  id: string;
  title: string;
  client: string;
  status: ITProjectStatus;
  currency: AppCurrency;
  exchangeRate: number;
  contractPrice: number | null;
  receivedAmount: number;
  expenses: number;
  billingDate: string;
  startDate: string | null;
  endDate: string | null;
  manualDaysSpent: number | null;
  taskAndStack: string;
  paymentNotes: string;
}

export interface DJEntry {
  id: string;
  title: string;
  venueOrPlatform: string;
  type: DJEntryType;
  status: DJStatus;
  fee: number;
  tips: number;
  expenses: number;
  date: string;
  durationMinutes: number;
  workingHours: string;
  bpmRange: string;
  genre: string;
  notes: string;
}

export interface WaiterEntry {
  id: string;
  date: string;
  shiftBasePay: number;
  tips: number;
  bonus: number;
  totalReported: number | null;
  venue: string;
  notes: string;
}

export interface SideJobEntry {
  id: string;
  date: string;
  title: string;
  workingHours: string;
  pay: number;
  isPaid: boolean;
  notes: string;
}

export interface AppPreferencesState {
  currency: AppCurrency;
  language: AppLanguage;
  usdRate: number;
  monthlyGoal: number;
  isDarkMode: boolean;
}

export interface DatabaseSnapshot {
  version: number;
  preferences: AppPreferencesState;
  incomeStreams: IncomeStream[];
  deals: Deal[];
  customEntries: CustomIncomeEntry[];
  itEntries: ITProjectEntry[];
  djEntries: DJEntry[];
  waiterEntries: WaiterEntry[];
  sideJobs: SideJobEntry[];
}

export function createEmptyPreferences(): AppPreferencesState {
  return {
    currency: 'UAH',
    language: 'ru',
    usdRate: DEFAULT_USD_RATE,
    monthlyGoal: DEFAULT_MONTHLY_GOAL,
    isDarkMode: false,
  };
}

export function createEmptyDatabase(): DatabaseSnapshot {
  return {
    version: CURRENT_SCHEMA_VERSION,
    preferences: createEmptyPreferences(),
    incomeStreams: [],
    deals: [],
    customEntries: [],
    itEntries: [],
    djEntries: [],
    waiterEntries: [],
    sideJobs: [],
  };
}
