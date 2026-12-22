import { useEffect, useMemo, useState } from 'react';
import { Code2, Laptop, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { GlassCard } from '../../components/GlassCard';
import { MetricCard } from '../../components/MetricCard';
import { useAppStore } from '../../context/AppStoreContext';
import {
  getITEffectiveDaysSpent,
  getITNetIncomeInBase,
  getITNetIncomeInProjectCurrency,
  getITRemainingInBase,
  getITRemainingInProjectCurrency,
} from '../../domain/calculations';
import { currencyString } from '../../domain/formatters';
import { getFullMonth, getITProjectStatusLabel, t } from '../../domain/l10n';
import {
  IT_PROJECT_STATUS_VALUES,
  type ITProjectEntry,
  type ITProjectStatus,
} from '../../domain/types';
import { DesignTokens, getITStatusColor, hexOrRgbWithAlpha } from '../../styles/tokens';
import { ITProjectFormModal } from './ITProjectFormModal';

interface ITMonthGroup {
  id: string;
  year: number;
  month: number;
  entries: ITProjectEntry[];
}

function compactDayMonth(iso: string): string {
  const d = new Date(iso);
  return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function ITView() {
  const { db, isDark, currency: baseCurrency, lang, deleteITEntry } = useAppStore();

  const [searchText, setSearchText] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<ITProjectStatus | null>(null);
  const [selectedYear, setSelectedYear] = useState<number | null>(null);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<ITProjectEntry | null>(null);
  const [entryPendingDelete, setEntryPendingDelete] = useState<ITProjectEntry | null>(null);

  const sortedEntries = useMemo(
    () =>
      [...db.itEntries].sort(
        (a, b) => new Date(b.billingDate).getTime() - new Date(a.billingDate).getTime()
      ),
    [db.itEntries]
  );

  const availableYears = useMemo(() => {
    const years = new Set(sortedEntries.map((e) => new Date(e.billingDate).getFullYear()));
    return [...years].sort((a, b) => b - a);
  }, [sortedEntries]);

  // Prevent getting stuck on an empty year after deleting the last entry in that year.
  useEffect(() => {
    if (selectedYear !== null && !availableYears.includes(selectedYear)) {
      setSelectedYear(null);
    }
  }, [availableYears, selectedYear]);

  const filteredEntries = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return sortedEntries.filter((e) => {
      if (selectedStatus && e.status !== selectedStatus) return false;
      if (selectedYear !== null && new Date(e.billingDate).getFullYear() !== selectedYear) {
        return false;
      }
      if (q.length > 0) {
        const hit =
          e.title.toLowerCase().includes(q) ||
          e.client.toLowerCase().includes(q) ||
          e.taskAndStack.toLowerCase().includes(q) ||
          e.paymentNotes.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [sortedEntries, selectedStatus, selectedYear, searchText]);

  const monthGroups = useMemo<ITMonthGroup[]>(() => {
    const map = new Map<string, ITMonthGroup>();
    for (const e of filteredEntries) {
      const d = new Date(e.billingDate);
      const year = d.getFullYear();
      const month = d.getMonth() + 1;
      const id = `${year}-${String(month).padStart(2, '0')}`;
      const existing = map.get(id);
      if (existing) {
        existing.entries.push(e);
      } else {
        map.set(id, { id, year, month, entries: [e] });
      }
    }
    return [...map.values()].sort((a, b) =>
      a.year !== b.year ? b.year - a.year : b.month - a.month
    );
  }, [filteredEntries]);

  // KPIs
  const totalNetBase = filteredEntries.reduce(
    (sum, e) => sum + getITNetIncomeInBase(e, baseCurrency),
    0
  );
  const totalNetUSD = filteredEntries
    .filter((e) => e.status !== 'Отменён' && e.currency === 'USD')
    .reduce((sum, e) => sum + getITNetIncomeInProjectCurrency(e), 0);
  const totalRemainingBase = filteredEntries.reduce(
    (sum, e) => sum + getITRemainingInBase(e, baseCurrency),
    0
  );
  const totalRemainingUSD = filteredEntries
    .filter((e) => e.currency === 'USD')
    .reduce((sum, e) => sum + getITRemainingInProjectCurrency(e), 0);
  const totalDaysSpent = filteredEntries.reduce(
    (sum, e) => sum + (getITEffectiveDaysSpent(e) ?? 0),
    0
  );
  const avgDailyBase = totalDaysSpent > 0 ? totalNetBase / totalDaysSpent : 0;
  const inProgressCount = filteredEntries.filter(
    (e) => e.status === 'В работе' || e.status === 'На проверке'
  ).length;
  const plannedCount = filteredEntries.filter((e) => e.status === 'В планах').length;

  const primaryBtnBg = isDark ? DesignTokens.accent : '#0f1729';

  return (
    <div className="mx-auto flex max-w-[1280px] flex-col gap-4 p-6 pb-10">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2.5">
            <Laptop size={22} style={{ color: DesignTokens.headerTitle(isDark) }} />
            <h1
              className="text-[26px] font-semibold tracking-tight leading-tight"
              style={{ color: DesignTokens.headerTitle(isDark) }}
            >
              IT
            </h1>
          </div>
          <p className="text-[12.5px]" style={{ color: DesignTokens.headerSubtitle(isDark) }}>
            {t(
              {
                ru: 'Заказы, предоплаты, статусы, сроки и стек в $ / ₴ / €',
                uk: 'Замовлення, передоплати, статуси, терміни та стек у $ / ₴ / €',
                en: 'Projects, prepayments, stages, timelines, and stack in $ / ₴ / €',
              },
              lang
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsAddOpen(true)}
          className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-4 text-[12.5px] font-medium text-white transition-opacity hover:opacity-90"
          style={{ backgroundColor: primaryBtnBg }}
        >
          <Plus size={14} strokeWidth={2.5} />
          <span>{t({ ru: 'Добавить проект', uk: 'Додати проєкт', en: 'Add Project' }, lang)}</span>
        </button>
      </header>

      {/* 4 KPI Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          title={t({ ru: 'Чистая прибыль', uk: 'Чистий прибуток', en: 'Net Income' }, lang)}
          value={currencyString(totalNetBase, baseCurrency)}
          subtitle={
            totalNetUSD > 0 && baseCurrency !== 'USD'
              ? `${t({ ru: 'В долларах', uk: 'У доларах', en: 'In USD' }, lang)}: ${currencyString(totalNetUSD, 'USD')}`
              : t(
                  {
                    ru: `Проектов: ${filteredEntries.length}`,
                    uk: `Проєктів: ${filteredEntries.length}`,
                    en: `Projects: ${filteredEntries.length}`,
                  },
                  lang
                )
          }
          symbol="laptopcomputer"
          trendIsPositive={totalNetBase >= 0}
        />

        <MetricCard
          title={t(
            { ru: 'Ожидается доплата', uk: 'Очікується доплата', en: 'Remaining Balance' },
            lang
          )}
          value={
            totalRemainingUSD > 0 && baseCurrency !== 'USD'
              ? currencyString(totalRemainingUSD, 'USD')
              : currencyString(totalRemainingBase, baseCurrency)
          }
          subtitle={
            totalRemainingUSD > 0 && baseCurrency !== 'USD'
              ? `≈ ${currencyString(totalRemainingBase, baseCurrency)}`
              : t(
                  {
                    ru: 'Остаток по контрактам',
                    uk: 'Залишок за контрактами',
                    en: 'Unpaid contract balance',
                  },
                  lang
                )
          }
          symbol="clock.badge.checkmark"
          trendIsPositive={totalRemainingBase === 0}
        />

        <MetricCard
          title={t({ ru: 'Ставка в день', uk: 'Ставка на день', en: 'Daily Rate' }, lang)}
          value={currencyString(avgDailyBase, baseCurrency)}
          subtitle={t(
            {
              ru: `Потрачено дней: ${totalDaysSpent}`,
              uk: `Витрачено днів: ${totalDaysSpent}`,
              en: `Days spent: ${totalDaysSpent}`,
            },
            lang
          )}
          symbol="calendar.badge.clock"
          trendIsPositive={avgDailyBase > 0}
        />

        <MetricCard
          title={t({ ru: 'Активные проекты', uk: 'Активні проєкти', en: 'Active Projects' }, lang)}
          value={String(inProgressCount)}
          subtitle={t(
            {
              ru: `В планах: ${plannedCount}`,
              uk: `У планах: ${plannedCount}`,
              en: `Planned: ${plannedCount}`,
            },
            lang
          )}
          symbol="hammer.fill"
          trendIsPositive
        />
      </section>

      {/* Filter Bar */}
      <GlassCard cornerRadius={14} padding={14}>
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedStatus(null)}
              className="h-7 cursor-pointer rounded-full px-3 text-[11.5px] font-medium transition-colors"
              style={{
                backgroundColor:
                  selectedStatus === null
                    ? primaryBtnBg
                    : isDark
                      ? 'rgba(255, 255, 255, 0.07)'
                      : 'rgba(15, 23, 41, 0.05)',
                color:
                  selectedStatus === null
                    ? '#ffffff'
                    : DesignTokens.secondaryText(isDark),
              }}
            >
              {t({ ru: 'Все', uk: 'Усі', en: 'All' }, lang)}
            </button>
            {IT_PROJECT_STATUS_VALUES.map((st) => {
              const active = selectedStatus === st;
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => setSelectedStatus(st)}
                  className="h-7 cursor-pointer rounded-full px-3 text-[11.5px] font-medium transition-colors"
                  style={{
                    backgroundColor: active
                      ? primaryBtnBg
                      : isDark
                        ? 'rgba(255, 255, 255, 0.07)'
                        : 'rgba(15, 23, 41, 0.05)',
                    color: active ? '#ffffff' : DesignTokens.secondaryText(isDark),
                  }}
                >
                  {getITProjectStatusLabel(st, lang)}
                </button>
              );
            })}
          </div>

          <div className="flex-1" />

          {availableYears.length > 1 && (
            <select
              aria-label={t({ ru: 'Фильтр года', uk: 'Фільтр року', en: 'Year Filter' }, lang)}
              value={selectedYear === null ? 'all' : String(selectedYear)}
              onChange={(e) =>
                setSelectedYear(e.target.value === 'all' ? null : Number(e.target.value))
              }
              className="glass-input h-8 px-2.5 text-[12px]"
            >
              <option value="all">
                {t({ ru: 'Все годы', uk: 'Усі роки', en: 'All Years' }, lang)}
              </option>
              {availableYears.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          )}

          <div className="relative w-[210px]">
            <Search
              size={13}
              className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2"
              style={{ color: DesignTokens.mutedText(isDark) }}
            />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder={t(
                {
                  ru: 'Проект, клиент, стек…',
                  uk: 'Проєкт, клієнт, стек…',
                  en: 'Project, client, stack…',
                },
                lang
              )}
              className="glass-input h-8 w-full pr-3 pl-8 text-[12.5px]"
            />
          </div>
        </div>
      </GlassCard>

      {/* Monthly Grouped Tables */}
      {monthGroups.length === 0 ? (
        <GlassCard padding={24}>
          <div className="flex flex-col items-center justify-center gap-2 py-8 text-center">
            <Laptop size={28} style={{ color: DesignTokens.mutedText(isDark) }} />
            <p
              className="text-[13.5px] font-medium"
              style={{ color: DesignTokens.secondaryText(isDark) }}
            >
              {sortedEntries.length === 0
                ? t(
                    {
                      ru: 'Пока нет IT-проектов',
                      uk: 'Поки немає IT-проєктів',
                      en: 'No IT projects yet',
                    },
                    lang
                  )
                : t(
                    {
                      ru: 'Ничего не найдено',
                      uk: 'Нічого не знайдено',
                      en: 'No matching projects',
                    },
                    lang
                  )}
            </p>
            {sortedEntries.length === 0 && (
              <p className="text-[12px]" style={{ color: DesignTokens.mutedText(isDark) }}>
                {t(
                  {
                    ru: 'Нажми «Добавить проект», чтобы вести заказы в $ / ₴ / €, предоплаты, статусы и стек',
                    uk: 'Натисни «Додати проєкт», щоб вести замовлення у $ / ₴ / €, передоплати, статуси та стек',
                    en: 'Click “Add Project” to track orders in $ / ₴ / €, prepayments, statuses, and tech stack',
                  },
                  lang
                )}
              </p>
            )}
          </div>
        </GlassCard>
      ) : (
        monthGroups.map((group) => {
          const monthName = getFullMonth(group.month, lang);
          const monthPadded = String(group.month).padStart(2, '0');
          const monthNetBase = group.entries.reduce(
            (sum, e) => sum + getITNetIncomeInBase(e, baseCurrency),
            0
          );
          const monthNetUSD = group.entries
            .filter((e) => e.status !== 'Отменён' && e.currency === 'USD')
            .reduce((sum, e) => sum + getITNetIncomeInProjectCurrency(e), 0);
          const monthReceivedUSD = group.entries
            .filter((e) => e.status !== 'Отменён' && e.currency === 'USD')
            .reduce((sum, e) => sum + e.receivedAmount, 0);
          const monthExpensesUSD = group.entries
            .filter((e) => e.status !== 'Отменён' && e.currency === 'USD')
            .reduce((sum, e) => sum + e.expenses, 0);
          const monthDays = group.entries.reduce(
            (sum, e) => sum + (getITEffectiveDaysSpent(e) ?? 0),
            0
          );

          return (
            <GlassCard key={group.id}>
              <div className="flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <h2
                    className="text-[15px] font-semibold"
                    style={{ color: DesignTokens.primaryText(isDark) }}
                  >
                    {monthName} {group.year} ({monthPadded})
                  </h2>
                  <span
                    className="text-[11.5px] font-medium"
                    style={{ color: DesignTokens.mutedText(isDark) }}
                  >
                    {group.entries.length}{' '}
                    {t({ ru: 'пр.', uk: 'пр.', en: 'proj.' }, lang)}
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <div className="w-full min-w-[720px]">
                    {/* Column Headers */}
                    <div
                      className="flex items-center gap-2 pb-2 text-[11px] font-medium whitespace-nowrap"
                      style={{
                        color: DesignTokens.mutedText(isDark),
                        borderBottom: `1px solid ${DesignTokens.divider(isDark)}`,
                      }}
                    >
                      <div className="min-w-[140px] flex-1">
                        {t(
                          { ru: 'Проект / Клиент', uk: 'Проєкт / Клієнт', en: 'Project / Client' },
                          lang
                        )}
                      </div>
                      <div className="w-[88px] shrink-0">
                        {t({ ru: 'Статус', uk: 'Статус', en: 'Status' }, lang)}
                      </div>
                      <div className="w-[68px] shrink-0 text-right">
                        {t({ ru: 'Цена', uk: 'Ціна', en: 'Price' }, lang)}
                      </div>
                      <div className="w-[74px] shrink-0 text-right">
                        {t({ ru: 'Получено', uk: 'Отримано', en: 'Received' }, lang)}
                      </div>
                      <div className="w-[64px] shrink-0 text-right">
                        {t({ ru: 'Расходы', uk: 'Витрати', en: 'Expenses' }, lang)}
                      </div>
                      <div className="w-[92px] shrink-0 text-right">
                        {t({ ru: 'Чистая', uk: 'Чиста', en: 'Net' }, lang)}
                      </div>
                      <div className="w-[82px] shrink-0 text-right">
                        {t({ ru: 'Сроки', uk: 'Терміни', en: 'Timeline' }, lang)}
                      </div>
                      <div className="w-[54px] shrink-0" />
                    </div>

                    {/* Rows */}
                    {group.entries.map((entry) => {
                      const tint = getITStatusColor(entry.status, isDark);
                      const netProj = getITNetIncomeInProjectCurrency(entry);
                      const netBase = getITNetIncomeInBase(entry, baseCurrency);
                      const remProj = getITRemainingInProjectCurrency(entry);
                      const days = getITEffectiveDaysSpent(entry);
                      const warnColor = DesignTokens.warning(isDark);

                      return (
                        <div
                          key={entry.id}
                          className="flex flex-col gap-1.5 py-2.5"
                          style={{
                            borderBottom: `1px solid ${
                              isDark
                                ? 'rgba(255, 255, 255, 0.06)'
                                : 'rgba(15, 23, 41, 0.06)'
                            }`,
                          }}
                        >
                          <div className="flex items-center gap-2">
                            <div className="min-w-[140px] flex-1">
                              <div
                                className="truncate text-[13px] font-semibold"
                                style={{ color: DesignTokens.primaryText(isDark) }}
                              >
                                {entry.title}
                              </div>
                              {entry.client.length > 0 && (
                                <div
                                  className="truncate text-[11px]"
                                  style={{ color: DesignTokens.mutedText(isDark) }}
                                >
                                  {entry.client}
                                </div>
                              )}
                            </div>

                            <div className="w-[88px] shrink-0">
                              <span
                                className="inline-block rounded-full px-2 py-0.5 text-[10.5px] font-medium whitespace-nowrap"
                                style={{
                                  color: tint,
                                  backgroundColor: hexOrRgbWithAlpha(tint, 0.14),
                                }}
                              >
                                {getITProjectStatusLabel(entry.status, lang)}
                              </span>
                            </div>

                            <div
                              className="w-[68px] shrink-0 text-right text-[12px] tabular-nums whitespace-nowrap"
                              style={{
                                color:
                                  entry.contractPrice && entry.contractPrice > 0
                                    ? DesignTokens.primaryText(isDark)
                                    : DesignTokens.mutedText(isDark),
                              }}
                            >
                              {entry.contractPrice && entry.contractPrice > 0
                                ? currencyString(entry.contractPrice, entry.currency)
                                : '?'}
                            </div>

                            <div
                              className="w-[74px] shrink-0 text-right text-[12px] tabular-nums whitespace-nowrap"
                              style={{
                                color:
                                  entry.receivedAmount > 0
                                    ? DesignTokens.primaryText(isDark)
                                    : DesignTokens.mutedText(isDark),
                              }}
                            >
                              {currencyString(entry.receivedAmount, entry.currency)}
                            </div>

                            <div
                              className="w-[64px] shrink-0 text-right text-[12px] tabular-nums whitespace-nowrap"
                              style={{
                                color:
                                  entry.expenses > 0
                                    ? DesignTokens.negative(isDark)
                                    : DesignTokens.mutedText(isDark),
                              }}
                            >
                              {entry.expenses > 0
                                ? `−${currencyString(entry.expenses, entry.currency)}`
                                : '0'}
                            </div>

                            <div className="flex w-[92px] shrink-0 flex-col items-end whitespace-nowrap">
                              <span
                                className="text-[12.5px] font-semibold tabular-nums"
                                style={{
                                  color:
                                    netProj > 0
                                      ? DesignTokens.positive(isDark)
                                      : DesignTokens.mutedText(isDark),
                                }}
                              >
                                {currencyString(netProj, entry.currency)}
                              </span>
                              {entry.currency !== baseCurrency && netProj !== 0 && (
                                <span
                                  className="text-[10px] tabular-nums"
                                  style={{ color: DesignTokens.mutedText(isDark) }}
                                >
                                  ≈ {currencyString(netBase, baseCurrency)}
                                </span>
                              )}
                            </div>

                            <div className="flex w-[82px] shrink-0 flex-col items-end whitespace-nowrap">
                              <span
                                className="text-[12px] font-medium tabular-nums"
                                style={{
                                  color:
                                    days !== null
                                      ? DesignTokens.primaryText(isDark)
                                      : DesignTokens.mutedText(isDark),
                                }}
                              >
                                {days !== null
                                  ? `${days} ${t({ ru: 'дн.', uk: 'дн.', en: 'd' }, lang)}`
                                  : '—'}
                              </span>
                              {entry.startDate && (
                                <span
                                  className="text-[10px] tabular-nums"
                                  style={{ color: DesignTokens.mutedText(isDark) }}
                                >
                                  {compactDayMonth(entry.startDate)}–
                                  {entry.endDate ? compactDayMonth(entry.endDate) : '…'}
                                </span>
                              )}
                            </div>

                            <div className="flex w-[54px] shrink-0 items-center justify-end gap-0.5">
                              <button
                                type="button"
                                onClick={() => setEditingEntry(entry)}
                                aria-label={t(
                                  {
                                    ru: `Редактировать ${entry.title}`,
                                    uk: `Редагувати ${entry.title}`,
                                    en: `Edit ${entry.title}`,
                                  },
                                  lang
                                )}
                                className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md hover:bg-black/10 dark:hover:bg-white/10"
                                style={{ color: DesignTokens.secondaryText(isDark) }}
                              >
                                <Pencil size={12} />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEntryPendingDelete(entry)}
                                aria-label={t(
                                  {
                                    ru: `Удалить ${entry.title}`,
                                    uk: `Видалити ${entry.title}`,
                                    en: `Delete ${entry.title}`,
                                  },
                                  lang
                                )}
                                className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md hover:bg-black/10 dark:hover:bg-white/10"
                                style={{ color: DesignTokens.negative(isDark) }}
                              >
                                <Trash2 size={12} />
                              </button>
                            </div>
                          </div>

                          {(entry.taskAndStack.length > 0 ||
                            entry.paymentNotes.length > 0 ||
                            remProj > 0) && (
                            <div className="flex flex-wrap items-center gap-2 text-[11px]">
                              {entry.taskAndStack.length > 0 && (
                                <span
                                  className="inline-flex items-center gap-1"
                                  style={{ color: DesignTokens.secondaryText(isDark) }}
                                >
                                  <Code2 size={12} />
                                  {entry.taskAndStack}
                                </span>
                              )}
                              {entry.paymentNotes.length > 0 && (
                                <span style={{ color: DesignTokens.mutedText(isDark) }}>
                                  • {entry.paymentNotes}
                                </span>
                              )}
                              {remProj > 0 && (
                                <span
                                  className="rounded-full px-2 py-0.5 text-[10.5px] font-medium tabular-nums whitespace-nowrap"
                                  style={{
                                    color: warnColor,
                                    backgroundColor: hexOrRgbWithAlpha(warnColor, 0.14),
                                  }}
                                >
                                  {t({ ru: 'Остаток', uk: 'Залишок', en: 'Left' }, lang)}:{' '}
                                  {currencyString(remProj, entry.currency)}
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Month Summary Footer */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[12px]">
                  <span
                    className="font-semibold"
                    style={{ color: DesignTokens.primaryText(isDark) }}
                  >
                    {t(
                      {
                        ru: `Чистая за ${monthName} (${monthPadded}):`,
                        uk: `Чиста за ${monthName} (${monthPadded}):`,
                        en: `Net for ${monthName} (${monthPadded}):`,
                      },
                      lang
                    )}
                  </span>

                  <div className="flex flex-wrap items-center gap-3 tabular-nums">
                    {monthReceivedUSD > 0 && (
                      <span style={{ color: DesignTokens.secondaryText(isDark) }}>
                        {t({ ru: 'Получено', uk: 'Отримано', en: 'Rec.' }, lang)}:{' '}
                        {currencyString(monthReceivedUSD, 'USD')}
                      </span>
                    )}
                    {monthExpensesUSD > 0 && (
                      <span style={{ color: DesignTokens.mutedText(isDark) }}>
                        {t({ ru: 'Расходы', uk: 'Витрати', en: 'Exp.' }, lang)}:{' '}
                        {currencyString(monthExpensesUSD, 'USD')}
                      </span>
                    )}
                    {monthDays > 0 && (
                      <span
                        className="font-medium"
                        style={{ color: DesignTokens.secondaryText(isDark) }}
                      >
                        • {monthDays} {t({ ru: 'дн.', uk: 'дн.', en: 'd' }, lang)}
                      </span>
                    )}
                    <div className="flex items-center gap-1.5">
                      {monthNetUSD > 0 && baseCurrency !== 'USD' ? (
                        <>
                          <span
                            className="text-[13.5px] font-bold"
                            style={{ color: DesignTokens.positive(isDark) }}
                          >
                            {currencyString(monthNetUSD, 'USD')}
                          </span>
                          <span
                            className="text-[11.5px] font-medium"
                            style={{ color: DesignTokens.secondaryText(isDark) }}
                          >
                            ({currencyString(monthNetBase, baseCurrency)})
                          </span>
                        </>
                      ) : (
                        <span
                          className="text-[13.5px] font-bold"
                          style={{ color: DesignTokens.positive(isDark) }}
                        >
                          {currencyString(monthNetBase, baseCurrency)}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </GlassCard>
          );
        })
      )}

      <ITProjectFormModal
        open={isAddOpen || editingEntry !== null}
        entry={editingEntry}
        onClose={() => {
          setIsAddOpen(false);
          setEditingEntry(null);
        }}
      />

      <ConfirmDialog
        open={entryPendingDelete !== null}
        isDark={isDark}
        destructive
        title={t({ ru: 'Удалить проект?', uk: 'Видалити проєкт?', en: 'Delete Project?' }, lang)}
        message={
          entryPendingDelete
            ? t(
                {
                  ru: `Проект «${entryPendingDelete.title}» будет удалён без возможности восстановления.`,
                  uk: `Проєкт «${entryPendingDelete.title}» буде видалено без можливості відновлення.`,
                  en: `Project “${entryPendingDelete.title}” will be permanently deleted.`,
                },
                lang
              )
            : ''
        }
        cancelLabel={t({ ru: 'Отмена', uk: 'Скасувати', en: 'Cancel' }, lang)}
        confirmLabel={t({ ru: 'Удалить', uk: 'Видалити', en: 'Delete' }, lang)}
        onCancel={() => setEntryPendingDelete(null)}
        onConfirm={() => {
          if (entryPendingDelete) {
            void deleteITEntry(entryPendingDelete.id).catch(() => undefined);
          }
          setEntryPendingDelete(null);
        }}
      />
    </div>
  );
}
