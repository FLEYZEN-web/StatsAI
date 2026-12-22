import { useEffect, useId, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Package,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { StatusBadge } from '../../components/GlassBadge';
import { GlassCard } from '../../components/GlassCard';
import { useAppStore } from '../../context/AppStoreContext';
import {
  getDealDaysInStock,
  getDealNetProfit,
  getDealRoi,
  getDealTotalCost,
  isDealSold,
} from '../../domain/calculations';
import {
  filterAndSortDeals,
  type DealPlatformFilter,
  type DealSortOption,
  type DealStatusFilter,
} from '../../domain/dealsFilter';
import {
  currencyString,
  parseNonNegativeDouble,
  percentString,
  signedCurrencyString,
} from '../../domain/formatters';
import {
  getDealCategoryLabel,
  getDealStatusLabel,
  getSalePlatformLabel,
  t,
} from '../../domain/l10n';
import {
  CURRENCY_META,
  DEAL_STATUS_VALUES,
  SALE_PLATFORM_VALUES,
  type Deal,
} from '../../domain/types';
import { DesignTokens } from '../../styles/tokens';
import { DealFormModal } from './DealFormModal';

export function DealsTableView() {
  const {
    db,
    isDark,
    currency,
    lang,
    deleteDeal,
    duplicateDeal,
    markDealSold,
  } = useAppStore();

  const quickSaleTitleId = useId();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<DealStatusFilter>('all');
  const [platformFilter, setPlatformFilter] = useState<DealPlatformFilter>('all');
  const [sortOption, setSortOption] = useState<DealSortOption>('dateDesc');

  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [editingDeal, setEditingDeal] = useState<Deal | null>(null);
  const [quickSaleDeal, setQuickSaleDeal] = useState<Deal | null>(null);
  const [quickSalePriceText, setQuickSalePriceText] = useState('');
  const [quickSaleError, setQuickSaleError] = useState<string | null>(null);
  const [quickSaleSubmitting, setQuickSaleSubmitting] = useState(false);
  const [dealPendingDelete, setDealPendingDelete] = useState<Deal | null>(null);

  useEffect(() => {
    if (!quickSaleDeal) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setQuickSaleDeal(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [quickSaleDeal]);

  const filteredDeals = useMemo(
    () =>
      filterAndSortDeals(db.deals, {
        search,
        status: statusFilter,
        platform: platformFilter,
        sort: sortOption,
      }),
    [db.deals, search, statusFilter, platformFilter, sortOption]
  );

  const openQuickSale = (deal: Deal) => {
    setQuickSaleDeal(deal);
    setQuickSalePriceText('');
    setQuickSaleError(null);
    setQuickSaleSubmitting(false);
  };

  const handleConfirmQuickSale = async () => {
    if (!quickSaleDeal || quickSaleSubmitting) return;
    const price = parseNonNegativeDouble(quickSalePriceText, false);
    if (price === null) {
      setQuickSaleError(
        t(
          {
            ru: 'Укажите корректную неотрицательную цену продажи.',
            uk: 'Вкажіть коректну невід’ємну ціну продажу.',
            en: 'Enter a valid non-negative sale price.',
          },
          lang
        )
      );
      return;
    }
    setQuickSaleSubmitting(true);
    try {
      await markDealSold(quickSaleDeal.id, price);
      setQuickSaleDeal(null);
      setQuickSalePriceText('');
      setQuickSaleError(null);
    } catch (error) {
      setQuickSaleError(error instanceof Error ? error.message : String(error));
    } finally {
      setQuickSaleSubmitting(false);
    }
  };

  const primaryBtnBg = isDark ? DesignTokens.accent : '#0f1729';
  const symbol = CURRENCY_META[currency].symbol;
  const stickyCellBg = isDark ? 'rgba(18, 34, 44, 0.96)' : 'rgba(248, 251, 253, 0.96)';

  return (
    <div className="mx-auto flex max-w-[1360px] flex-col gap-4 p-6 pb-10">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1
            className="text-[26px] font-semibold tracking-tight leading-tight"
            style={{ color: DesignTokens.headerTitle(isDark) }}
          >
            {t({ ru: 'Реестр сделок', uk: 'Реєстр угод', en: 'Deals Registry' }, lang)}
          </h1>
          <p className="text-[12.5px]" style={{ color: DesignTokens.headerSubtitle(isDark) }}>
            {t(
              {
                ru: `${filteredDeals.length} из ${db.deals.length} сделок`,
                uk: `${filteredDeals.length} із ${db.deals.length} угод`,
                en: `${filteredDeals.length} of ${db.deals.length} deals`,
              },
              lang
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsNewModalOpen(true)}
          className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-4 text-[12.5px] font-semibold text-white transition-opacity hover:opacity-90"
          style={{ backgroundColor: primaryBtnBg }}
        >
          <Plus size={14} strokeWidth={2.5} />
          <span>{t({ ru: 'Новая сделка', uk: 'Нова угода', en: 'New Deal' }, lang)}</span>
        </button>
      </header>

      {/* Search & Filters */}
      <GlassCard padding={14}>
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[200px] flex-1">
            <Search
              size={14}
              className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2"
              style={{ color: DesignTokens.mutedText(isDark) }}
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t(
                {
                  ru: 'Поиск по названию, заметкам, серийнику или IMEI',
                  uk: 'Пошук за назвою, нотатками, серійником або IMEI',
                  en: 'Search by title, notes, serial or IMEI',
                },
                lang
              )}
              className="glass-input h-9 w-full pr-3 pl-9 text-[12.5px]"
            />
          </div>

          <select
            aria-label={t({ ru: 'Фильтр статуса', uk: 'Фільтр статусу', en: 'Status Filter' }, lang)}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as DealStatusFilter)}
            className="glass-input h-9 min-w-[140px] px-2.5 text-[12.5px]"
          >
            <option value="all">
              {t({ ru: 'Все статусы', uk: 'Усі статуси', en: 'All statuses' }, lang)}
            </option>
            {DEAL_STATUS_VALUES.map((s) => (
              <option key={s} value={s}>
                {getDealStatusLabel(s, lang)}
              </option>
            ))}
          </select>

          <select
            aria-label={t(
              { ru: 'Фильтр площадки', uk: 'Фільтр майданчика', en: 'Platform Filter' },
              lang
            )}
            value={platformFilter}
            onChange={(e) => setPlatformFilter(e.target.value as DealPlatformFilter)}
            className="glass-input h-9 min-w-[142px] px-2.5 text-[12.5px]"
          >
            <option value="all">
              {t({ ru: 'Все площадки', uk: 'Усі майданчики', en: 'All platforms' }, lang)}
            </option>
            {SALE_PLATFORM_VALUES.map((p) => (
              <option key={p} value={p}>
                {getSalePlatformLabel(p, lang)}
              </option>
            ))}
          </select>

          <select
            aria-label={t({ ru: 'Сортировка', uk: 'Сортування', en: 'Sort Option' }, lang)}
            value={sortOption}
            onChange={(e) => setSortOption(e.target.value as DealSortOption)}
            className="glass-input h-9 min-w-[162px] px-2.5 text-[12.5px]"
          >
            <option value="dateDesc">
              {t({ ru: 'Дата (новые)', uk: 'Дата (нові)', en: 'Date (newest)' }, lang)}
            </option>
            <option value="dateAsc">
              {t({ ru: 'Дата (старые)', uk: 'Дата (старі)', en: 'Date (oldest)' }, lang)}
            </option>
            <option value="buyPriceDesc">
              {t({ ru: 'Цена закупки ↓', uk: 'Ціна закупівлі ↓', en: 'Buy price ↓' }, lang)}
            </option>
            <option value="buyPriceAsc">
              {t({ ru: 'Цена закупки ↑', uk: 'Ціна закупівлі ↑', en: 'Buy price ↑' }, lang)}
            </option>
            <option value="profitDesc">
              {t({ ru: 'Прибыль ↓', uk: 'Прибуток ↓', en: 'Profit ↓' }, lang)}
            </option>
            <option value="profitAsc">
              {t({ ru: 'Прибыль ↑', uk: 'Прибуток ↑', en: 'Profit ↑' }, lang)}
            </option>
          </select>
        </div>
      </GlassCard>

      {/* Glass Table */}
      <GlassCard padding={0}>
        {filteredDeals.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 py-16 text-center">
            <Package size={26} style={{ color: DesignTokens.mutedText(isDark) }} />
            <p
              className="text-[13.5px] font-medium"
              style={{ color: DesignTokens.secondaryText(isDark) }}
            >
              {db.deals.length === 0
                ? t(
                    {
                      ru: 'Пока нет ни одной сделки',
                      uk: 'Поки немає жодної угоди',
                      en: 'No deals yet',
                    },
                    lang
                  )
                : t(
                    {
                      ru: 'Ничего не найдено по текущим фильтрам',
                      uk: 'Нічого не знайдено за поточними фільтрами',
                      en: 'No deals match your filters',
                    },
                    lang
                  )}
            </p>
            {db.deals.length === 0 && (
              <p className="text-[12px]" style={{ color: DesignTokens.mutedText(isDark) }}>
                {t(
                  {
                    ru: 'Нажмите «Новая сделка», чтобы добавить первую покупку',
                    uk: 'Натисніть «Нова угода», щоб додати першу покупку',
                    en: 'Click “New Deal” to record your first flip',
                  },
                  lang
                )}
              </p>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] border-collapse text-left">
              <thead>
                <tr
                  className="text-[11px] font-medium whitespace-nowrap"
                  style={{
                    color: DesignTokens.mutedText(isDark),
                    borderBottom: `1px solid ${DesignTokens.divider(isDark)}`,
                  }}
                >
                  <th className="py-3 pr-2 pl-4">
                    {t({ ru: 'Товар', uk: 'Товар', en: 'Item' }, lang)}
                  </th>
                  <th className="px-2 py-3">
                    {t({ ru: 'Статус', uk: 'Статус', en: 'Status' }, lang)}
                  </th>
                  <th className="px-2 py-3">
                    {t({ ru: 'Категория', uk: 'Категорія', en: 'Category' }, lang)}
                  </th>
                  <th className="px-2 py-3 text-right">
                    {t({ ru: 'Закупка', uk: 'Закупівля', en: 'Buy' }, lang)}
                  </th>
                  <th className="px-2 py-3 text-right">
                    {t({ ru: 'Продажа', uk: 'Продаж', en: 'Sell' }, lang)}
                  </th>
                  <th className="px-2 py-3 text-right">
                    {t({ ru: 'Себест.', uk: 'Собіварт.', en: 'Cost' }, lang)}
                  </th>
                  <th className="px-2 py-3 text-right">
                    {t({ ru: 'Профит', uk: 'Профіт', en: 'Profit' }, lang)}
                  </th>
                  <th className="px-2 py-3 text-right">ROI</th>
                  <th className="px-2 py-3 text-right">
                    {t({ ru: 'Дней', uk: 'Днів', en: 'Days' }, lang)}
                  </th>
                  <th
                    className="sticky right-0 py-3 pr-4 pl-2 text-right"
                    style={{ backgroundColor: stickyCellBg }}
                  >
                    {t({ ru: 'Действия', uk: 'Дії', en: 'Actions' }, lang)}
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredDeals.map((deal) => {
                  const sold = isDealSold(deal);
                  const totalCost = getDealTotalCost(deal);
                  const profit = getDealNetProfit(deal);
                  const roi = getDealRoi(deal);
                  const days = getDealDaysInStock(deal);
                  const cleanBattery = deal.batteryHealth.trim().replace(/%+$/, '');

                  return (
                    <tr
                      key={deal.id}
                      className="transition-colors hover:bg-black/[0.03] dark:hover:bg-white/[0.04]"
                      style={{
                        borderBottom: `1px solid ${
                          isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(15, 23, 41, 0.06)'
                        }`,
                      }}
                    >
                      <td className="max-w-[220px] py-2.5 pr-2 pl-4">
                        <div
                          className="truncate text-[12.5px] font-medium"
                          style={{ color: DesignTokens.primaryText(isDark) }}
                          title={deal.title}
                        >
                          {deal.title}
                        </div>
                        {(cleanBattery.length > 0 || deal.condition.length > 0) && (
                          <div className="mt-0.5 flex items-center gap-2 text-[10.5px]">
                            {cleanBattery.length > 0 && (
                              <span
                                className="shrink-0 font-semibold whitespace-nowrap"
                                style={{ color: DesignTokens.positive(isDark) }}
                              >
                                {t({ ru: 'АКБ', uk: 'АКБ', en: 'Bat' }, lang)}: {cleanBattery}%
                              </span>
                            )}
                            {deal.condition.length > 0 && (
                              <span
                                className="truncate"
                                style={{ color: DesignTokens.mutedText(isDark) }}
                              >
                                {deal.condition}
                              </span>
                            )}
                          </div>
                        )}
                      </td>

                      <td className="px-2 py-2.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            if (!sold) openQuickSale(deal);
                          }}
                          title={
                            sold
                              ? t({ ru: 'Продано', uk: 'Продано', en: 'Sold' }, lang)
                              : t(
                                  {
                                    ru: 'Нажмите, чтобы отметить как продано',
                                    uk: 'Натисніть, щоб позначити як продано',
                                    en: 'Click to mark as sold',
                                  },
                                  lang
                                )
                          }
                          className={
                            sold
                              ? 'cursor-default'
                              : 'cursor-pointer transition-opacity hover:opacity-80'
                          }
                        >
                          <StatusBadge status={deal.status} isDark={isDark} lang={lang} />
                        </button>
                      </td>

                      <td
                        className="px-2 py-2.5 text-[12px] whitespace-nowrap"
                        style={{ color: DesignTokens.secondaryText(isDark) }}
                      >
                        {getDealCategoryLabel(deal.category, lang)}
                      </td>

                      <td
                        className="px-2 py-2.5 text-right text-[12px] tabular-nums whitespace-nowrap"
                        style={{ color: DesignTokens.primaryText(isDark) }}
                      >
                        {currencyString(deal.buyPrice, currency)}
                      </td>

                      <td
                        className="px-2 py-2.5 text-right text-[12px] tabular-nums whitespace-nowrap"
                        style={{
                          color: sold
                            ? DesignTokens.primaryText(isDark)
                            : DesignTokens.mutedText(isDark),
                        }}
                      >
                        {sold ? currencyString(deal.sellPrice, currency) : '—'}
                      </td>

                      <td
                        className="px-2 py-2.5 text-right text-[12px] tabular-nums whitespace-nowrap"
                        style={{ color: DesignTokens.secondaryText(isDark) }}
                      >
                        {currencyString(totalCost, currency)}
                      </td>

                      <td
                        className="px-2 py-2.5 text-right text-[12px] font-bold tabular-nums whitespace-nowrap"
                        style={{
                          color: sold
                            ? profit >= 0
                              ? DesignTokens.positive(isDark)
                              : DesignTokens.negative(isDark)
                            : DesignTokens.mutedText(isDark),
                        }}
                      >
                        {sold ? signedCurrencyString(profit, currency) : '—'}
                      </td>

                      <td
                        className="px-2 py-2.5 text-right text-[12px] font-semibold tabular-nums whitespace-nowrap"
                        style={{
                          color: sold
                            ? roi >= 0
                              ? DesignTokens.positive(isDark)
                              : DesignTokens.negative(isDark)
                            : DesignTokens.mutedText(isDark),
                        }}
                      >
                        {sold ? percentString(roi, 0) : '—'}
                      </td>

                      <td
                        className="px-2 py-2.5 text-right text-[12px] tabular-nums whitespace-nowrap"
                        style={{ color: DesignTokens.secondaryText(isDark) }}
                      >
                        {days}
                      </td>

                      <td
                        className="sticky right-0 py-2.5 pr-4 pl-2 whitespace-nowrap"
                        style={{ backgroundColor: stickyCellBg }}
                      >
                        <div className="flex items-center justify-end gap-0.5">
                          {!sold && (
                            <button
                              type="button"
                              onClick={() => openQuickSale(deal)}
                              aria-label={t(
                                {
                                  ru: `Отметить проданным ${deal.title}`,
                                  uk: `Позначити проданим ${deal.title}`,
                                  en: `Mark sold ${deal.title}`,
                                },
                                lang
                              )}
                              title={t(
                                {
                                  ru: 'Отметить как продано',
                                  uk: 'Позначити як продано',
                                  en: 'Mark as sold',
                                },
                                lang
                              )}
                              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg transition-colors hover:bg-black/10 dark:hover:bg-white/10"
                              style={{ color: DesignTokens.positive(isDark) }}
                            >
                              <CheckCircle2 size={14} />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setEditingDeal(deal)}
                            aria-label={t(
                              {
                                ru: `Редактировать ${deal.title}`,
                                uk: `Редагувати ${deal.title}`,
                                en: `Edit ${deal.title}`,
                              },
                              lang
                            )}
                            title={t({ ru: 'Редактировать', uk: 'Редагувати', en: 'Edit' }, lang)}
                            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg transition-colors hover:bg-black/10 dark:hover:bg-white/10"
                            style={{ color: DesignTokens.secondaryText(isDark) }}
                          >
                            <Pencil size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => void duplicateDeal(deal).catch(() => undefined)}
                            aria-label={t(
                              {
                                ru: `Дублировать ${deal.title}`,
                                uk: `Дублювати ${deal.title}`,
                                en: `Duplicate ${deal.title}`,
                              },
                              lang
                            )}
                            title={t({ ru: 'Дублировать', uk: 'Дублювати', en: 'Duplicate' }, lang)}
                            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg transition-colors hover:bg-black/10 dark:hover:bg-white/10"
                            style={{ color: DesignTokens.secondaryText(isDark) }}
                          >
                            <Copy size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDealPendingDelete(deal)}
                            aria-label={t(
                              {
                                ru: `Удалить ${deal.title}`,
                                uk: `Видалити ${deal.title}`,
                                en: `Delete ${deal.title}`,
                              },
                              lang
                            )}
                            title={t({ ru: 'Удалить', uk: 'Видалити', en: 'Delete' }, lang)}
                            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg transition-colors hover:bg-black/10 dark:hover:bg-white/10"
                            style={{ color: DesignTokens.negative(isDark) }}
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </GlassCard>

      {/* New / Edit Deal Modal */}
      <DealFormModal
        open={isNewModalOpen || editingDeal !== null}
        deal={editingDeal}
        onClose={() => {
          setIsNewModalOpen(false);
          setEditingDeal(null);
        }}
      />

      {/* Quick Sale Modal */}
      {quickSaleDeal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby={quickSaleTitleId}
          onClick={() => setQuickSaleDeal(null)}
        >
          <div
            className="glass-modal w-full max-w-[400px] p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <h3
              id={quickSaleTitleId}
              className="text-[16px] font-semibold"
              style={{ color: DesignTokens.primaryText(isDark) }}
            >
              {t(
                {
                  ru: 'Отметить как продано',
                  uk: 'Позначити як продано',
                  en: 'Mark as Sold',
                },
                lang
              )}
            </h3>
            <p
              className="mt-1.5 text-[13px]"
              style={{ color: DesignTokens.secondaryText(isDark) }}
            >
              {t(
                {
                  ru: `Укажите итоговую цену продажи для «${quickSaleDeal.title}»`,
                  uk: `Вкажіть підсумкову ціну продажу для «${quickSaleDeal.title}»`,
                  en: `Enter final sale price for “${quickSaleDeal.title}”`,
                },
                lang
              )}
            </p>
            <div className="relative mt-4">
              <input
                type="text"
                inputMode="decimal"
                value={quickSalePriceText}
                onChange={(e) => {
                  setQuickSalePriceText(e.target.value);
                  setQuickSaleError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void handleConfirmQuickSale();
                }}
                placeholder={t(
                  { ru: 'Цена продажи', uk: 'Ціна продажу', en: 'Sale price' },
                  lang
                )}
                className="glass-input h-9 w-full pr-9 pl-3 text-[13px] tabular-nums"
                autoFocus
              />
              <span
                className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-[13px] font-medium"
                style={{ color: DesignTokens.secondaryText(isDark) }}
              >
                {symbol}
              </span>
            </div>
            {quickSaleError && (
              <p
                className="mt-2 text-[12px]"
                style={{ color: DesignTokens.negative(isDark) }}
              >
                {quickSaleError}
              </p>
            )}
            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setQuickSaleDeal(null)}
                className="cursor-pointer rounded-[9px] px-4 py-2 text-[13px] font-medium"
                style={{
                  backgroundColor: isDark
                    ? 'rgba(255, 255, 255, 0.08)'
                    : 'rgba(15, 23, 41, 0.07)',
                  color: DesignTokens.primaryText(isDark),
                }}
              >
                {t({ ru: 'Отмена', uk: 'Скасувати', en: 'Cancel' }, lang)}
              </button>
              <button
                type="button"
                disabled={quickSaleSubmitting}
                onClick={() => void handleConfirmQuickSale()}
                className="cursor-pointer rounded-[9px] px-4 py-2 text-[13px] font-semibold text-white hover:opacity-90 disabled:opacity-55"
                style={{ backgroundColor: '#0f7a5c' }}
              >
                {t({ ru: 'Подтвердить', uk: 'Підтвердити', en: 'Confirm' }, lang)}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={dealPendingDelete !== null}
        isDark={isDark}
        destructive
        title={t({ ru: 'Удалить сделку?', uk: 'Видалити угоду?', en: 'Delete Deal?' }, lang)}
        message={
          dealPendingDelete
            ? t(
                {
                  ru: `Сделка «${dealPendingDelete.title}» будет удалена без возможности восстановления.`,
                  uk: `Угоду «${dealPendingDelete.title}» буде видалено без можливості відновлення.`,
                  en: `Deal “${dealPendingDelete.title}” will be permanently deleted.`,
                },
                lang
              )
            : ''
        }
        cancelLabel={t({ ru: 'Отмена', uk: 'Скасувати', en: 'Cancel' }, lang)}
        confirmLabel={t({ ru: 'Удалить', uk: 'Видалити', en: 'Delete' }, lang)}
        onCancel={() => setDealPendingDelete(null)}
        onConfirm={() => {
          if (dealPendingDelete) {
            void deleteDeal(dealPendingDelete.id).catch(() => undefined);
          }
          setDealPendingDelete(null);
        }}
      />
    </div>
  );
}
