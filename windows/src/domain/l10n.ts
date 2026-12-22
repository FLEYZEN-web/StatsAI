import type {
  AppLanguage,
  DealStatus,
  DJEntryType,
  DJStatus,
  IncomeStreamTemplate,
  ITProjectStatus,
  SalePlatform,
} from './types';

export function t(strings: { ru: string; uk: string; en: string }, lang: AppLanguage): string {
  switch (lang) {
    case 'ru':
      return strings.ru;
    case 'uk':
      return strings.uk;
    case 'en':
      return strings.en;
  }
}

const SHORT_MONTHS: Record<AppLanguage, Record<number, string>> = {
  ru: {
    1: 'Янв',
    2: 'Фев',
    3: 'Мар',
    4: 'Апр',
    5: 'Май',
    6: 'Июн',
    7: 'Июл',
    8: 'Авг',
    9: 'Сен',
    10: 'Окт',
    11: 'Ноя',
    12: 'Дек',
  },
  uk: {
    1: 'Січ',
    2: 'Лют',
    3: 'Бер',
    4: 'Кві',
    5: 'Тра',
    6: 'Чер',
    7: 'Лип',
    8: 'Сер',
    9: 'Вер',
    10: 'Жов',
    11: 'Лис',
    12: 'Гру',
  },
  en: {
    1: 'Jan',
    2: 'Feb',
    3: 'Mar',
    4: 'Apr',
    5: 'May',
    6: 'Jun',
    7: 'Jul',
    8: 'Aug',
    9: 'Sep',
    10: 'Oct',
    11: 'Nov',
    12: 'Dec',
  },
};

const FULL_MONTHS: Record<AppLanguage, Record<number, string>> = {
  ru: {
    1: 'Январь',
    2: 'Февраль',
    3: 'Март',
    4: 'Апрель',
    5: 'Май',
    6: 'Июнь',
    7: 'Июль',
    8: 'Август',
    9: 'Сентябрь',
    10: 'Октябрь',
    11: 'Ноябрь',
    12: 'Декабрь',
  },
  uk: {
    1: 'Січень',
    2: 'Лютий',
    3: 'Березень',
    4: 'Квітень',
    5: 'Травень',
    6: 'Червень',
    7: 'Липень',
    8: 'Серпень',
    9: 'Вересень',
    10: 'Жовтень',
    11: 'Листопад',
    12: 'Грудень',
  },
  en: {
    1: 'January',
    2: 'February',
    3: 'March',
    4: 'April',
    5: 'May',
    6: 'June',
    7: 'July',
    8: 'August',
    9: 'September',
    10: 'October',
    11: 'November',
    12: 'December',
  },
};

export function getShortMonth(month: number, lang: AppLanguage): string {
  const table = SHORT_MONTHS[lang] ?? SHORT_MONTHS.ru;
  return table[month] ?? String(month);
}

export function getFullMonth(month: number, lang: AppLanguage): string {
  const table = FULL_MONTHS[lang] ?? FULL_MONTHS.ru;
  return table[month] ?? String(month);
}

export function getITProjectStatusLabel(status: ITProjectStatus, lang: AppLanguage): string {
  switch (status) {
    case 'В планах':
      return t({ ru: 'В планах', uk: 'У планах', en: 'Planned' }, lang);
    case 'В работе':
      return t({ ru: 'В работе', uk: 'В роботі', en: 'In Progress' }, lang);
    case 'На проверке':
      return t({ ru: 'На проверке', uk: 'На перевірці', en: 'In Review' }, lang);
    case 'Сдан':
      return t({ ru: 'Сдан', uk: 'Здано', en: 'Completed' }, lang);
    case 'Отменён':
      return t({ ru: 'Отменён', uk: 'Скасовано', en: 'Cancelled' }, lang);
  }
}

export function getDealStatusLabel(status: DealStatus, lang: AppLanguage): string {
  switch (status) {
    case 'В наличии':
      return t({ ru: 'В наличии', uk: 'В наявності', en: 'In Stock' }, lang);
    case 'Продано':
      return t({ ru: 'Продано', uk: 'Продано', en: 'Sold' }, lang);
    case 'Забронировано':
      return t({ ru: 'Забронировано', uk: 'Заброньовано', en: 'Reserved' }, lang);
    case 'Возврат':
      return t({ ru: 'Возврат', uk: 'Повернення', en: 'Returned' }, lang);
  }
}

export function getSalePlatformLabel(platform: SalePlatform, lang: AppLanguage): string {
  switch (platform) {
    case 'OLX':
      return 'OLX';
    case 'Telegram':
      return 'Telegram';
    case 'Личная встреча':
      return t({ ru: 'Личная встреча', uk: 'Особиста зустріч', en: 'In Person' }, lang);
    case 'Другое':
      return t({ ru: 'Другое', uk: 'Інше', en: 'Other' }, lang);
  }
}

export function getDealCategoryLabel(category: string, lang: AppLanguage): string {
  switch (category) {
    case 'Смартфоны':
      return t({ ru: 'Смартфоны', uk: 'Смартфони', en: 'Smartphones' }, lang);
    case 'Ноутбуки':
      return t({ ru: 'Ноутбуки', uk: 'Ноутбуки', en: 'Laptops' }, lang);
    case 'Планшеты':
      return t({ ru: 'Планшеты', uk: 'Планшети', en: 'Tablets' }, lang);
    case 'Аудио':
      return t({ ru: 'Аудио', uk: 'Аудіо', en: 'Audio' }, lang);
    case 'Комплектующие':
      return t({ ru: 'Комплектующие', uk: 'Комплектуючі', en: 'Components' }, lang);
    case 'Аксессуары':
      return t({ ru: 'Аксессуары', uk: 'Аксесуари', en: 'Accessories' }, lang);
    case 'Другое':
      return t({ ru: 'Другое', uk: 'Інше', en: 'Other' }, lang);
    default:
      return category;
  }
}

export function getDJEntryTypeLabel(type: DJEntryType, lang: AppLanguage): string {
  switch (type) {
    case 'Выступление / Сет':
      return t({ ru: 'Выступление / Сет', uk: 'Виступ / Сет', en: 'Gig / Set' }, lang);
    case 'Трек / Релиз':
      return t({ ru: 'Трек / Релиз', uk: 'Трек / Реліз', en: 'Track / Release' }, lang);
    case 'Оборудование':
      return t({ ru: 'Оборудование', uk: 'Обладнання', en: 'Equipment' }, lang);
    case 'Мастер-класс':
      return t({ ru: 'Мастер-класс', uk: 'Майстер-клас', en: 'Workshop' }, lang);
  }
}

export function getDJStatusLabel(status: DJStatus, lang: AppLanguage): string {
  switch (status) {
    case 'Запланировано':
      return t({ ru: 'Запланировано', uk: 'Заплановано', en: 'Planned' }, lang);
    case 'Завершено':
      return t({ ru: 'Завершено', uk: 'Завершено', en: 'Completed' }, lang);
    case 'Отменено':
      return t({ ru: 'Отменено', uk: 'Скасовано', en: 'Cancelled' }, lang);
  }
}

export function getStreamTemplateDisplayName(
  tpl: IncomeStreamTemplate,
  lang: AppLanguage
): string {
  switch (tpl) {
    case 'custom':
      return t(
        {
          ru: 'Свой источник (универсальный)',
          uk: 'Власне джерело (універсальне)',
          en: 'Custom Stream (Universal)',
        },
        lang
      );
    case 'it':
      return t(
        {
          ru: 'IT / Фриланс (Проекты)',
          uk: 'IT / Фриланс (Проєкти)',
          en: 'IT / Freelance (Projects)',
        },
        lang
      );
    case 'waiter':
      return t(
        {
          ru: 'Смены и чаевые (Официант)',
          uk: 'Зміни та чайові (Офіціант)',
          en: 'Shifts & Tips (Waiter)',
        },
        lang
      );
    case 'dj':
      return t(
        {
          ru: 'Event DJ / Выступления',
          uk: 'Event DJ / Виступи',
          en: 'Event DJ / Performances',
        },
        lang
      );
    case 'sideJobs':
      return t(
        {
          ru: 'Подработки / Разовые задачи',
          uk: 'Підробітки / Разові задачі',
          en: 'Side Jobs / One-off Tasks',
        },
        lang
      );
  }
}

export function getStreamTemplateDescription(
  tpl: IncomeStreamTemplate,
  lang: AppLanguage
): string {
  switch (tpl) {
    case 'custom':
      return t(
        {
          ru: 'Услуги, доставка, дизайн или любой другой заработок',
          uk: 'Послуги, доставка, дизайн або будь-який інший дохід',
          en: 'Services, delivery, design, or any other income',
        },
        lang
      );
    case 'it':
      return t(
        {
          ru: 'Заказы в $ / ₴ / €, предоплата, остаток, статусы, сроки и стек',
          uk: 'Замовлення у $ / ₴ / €, передоплата, залишок, статуси, терміни та стек',
          en: 'Orders in $ / ₴ / €, prepayments, balance, stages, dates & stack',
        },
        lang
      );
    case 'waiter':
      return t(
        {
          ru: 'Ставка за смену, чаевые, премии и локации',
          uk: 'Ставка за зміну, чайові, премії та локації',
          en: 'Shift base pay, tips, bonuses, and venues',
        },
        lang
      );
    case 'dj':
      return t(
        {
          ru: 'Гонорары, чаевые, расходы, длительность и жанры',
          uk: 'Гонорари, чайові, витрати, тривалість і жанри',
          en: 'Fees, tips, expenses, duration, and genres',
        },
        lang
      );
    case 'sideJobs':
      return t(
        {
          ru: 'Задачи, рабочие часы, оплата и статус выплаты',
          uk: 'Задачі, робочі години, оплата та статус виплати',
          en: 'Tasks, hours worked, payment, and paid status',
        },
        lang
      );
  }
}

export function getStreamTemplateDefaultName(
  tpl: IncomeStreamTemplate,
  lang: AppLanguage
): string {
  switch (tpl) {
    case 'custom':
      return '';
    case 'it':
      return 'IT';
    case 'waiter':
      return t(
        { ru: 'Официант (Фицом)', uk: 'Офіціант (Фіцом)', en: 'Waiter Shifts' },
        lang
      );
    case 'dj':
      return 'Event DJ';
    case 'sideJobs':
      return t({ ru: 'Доп. заработок', uk: 'Дод. заробіток', en: 'Side Jobs' }, lang);
  }
}

function slavicPlural(n: number, one: string, few: string, many: string): string {
  const abs = Math.abs(n) % 100;
  const last = abs % 10;
  if (abs > 10 && abs < 20) return many;
  if (last === 1) return one;
  if (last >= 2 && last <= 4) return few;
  return many;
}

export function formatSetCount(count: number, lang: AppLanguage): string {
  switch (lang) {
    case 'ru':
      return `${count} ${slavicPlural(count, 'сет', 'сета', 'сетов')} в графике`;
    case 'uk':
      return `${count} ${slavicPlural(count, 'сет', 'сети', 'сетів')} у графіку`;
    case 'en':
      return `${count} ${count === 1 ? 'set' : 'sets'} scheduled`;
  }
}

export function formatDuration(minutes: number, lang: AppLanguage): string {
  const safe = Number.isFinite(minutes) ? Math.max(0, Math.round(minutes)) : 0;
  const hrs = Math.floor(safe / 60);
  const mins = safe % 60;
  const hUnit = t({ ru: 'ч', uk: 'год', en: 'h' }, lang);
  const mUnit = t({ ru: 'мин', uk: 'хв', en: 'm' }, lang);
  if (hrs === 0) return `${mins} ${mUnit}`;
  if (mins === 0) return `${hrs} ${hUnit}`;
  return `${hrs} ${hUnit} ${mins} ${mUnit}`;
}
