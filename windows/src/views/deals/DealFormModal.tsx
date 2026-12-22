import { useEffect, useId, useState } from 'react';
import { Banknote, Flag, StickyNote, Tag, X } from 'lucide-react';
import { SegmentedControl } from '../../components/SegmentedControl';
import { useAppStore } from '../../context/AppStoreContext';
import { fromDateInputValue, toDateInputValue } from '../../domain/dealsFilter';
import {
  currencyString,
  editableNumberString,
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
  DEAL_CATEGORY_VALUES,
  DEAL_STATUS_VALUES,
  SALE_PLATFORM_VALUES,
  type Deal,
  type DealStatus,
  type SalePlatform,
} from '../../domain/types';
import { DesignTokens } from '../../styles/tokens';

export interface DealFormModalProps {
  open: boolean;
  deal: Deal | null;
  onClose: () => void;
}

export function DealFormModal({ open, deal, onClose }: DealFormModalProps) {
  const { isDark, currency, lang, upsertDeal } = useAppStore();
  const titleId = useId();
  const isEditing = deal !== null;
  const symbol = CURRENCY_META[currency].symbol;

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<string>('Другое');
  const [platform, setPlatform] = useState<SalePlatform>('OLX');
  const [serialNumber, setSerialNumber] = useState('');
  const [batteryHealth, setBatteryHealth] = useState('');
  const [condition, setCondition] = useState('');

  const [buyPriceText, setBuyPriceText] = useState('');
  const [deliveryCostText, setDeliveryCostText] = useState('');
  const [repairCostText, setRepairCostText] = useState('');
  const [sellPriceText, setSellPriceText] = useState('');

  const [status, setStatus] = useState<DealStatus>('В наличии');
  const [buyDateStr, setBuyDateStr] = useState(() => toDateInputValue(new Date()));
  const [sellDateStr, setSellDateStr] = useState(() => toDateInputValue(new Date()));
  const [notes, setNotes] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (deal) {
      setTitle(deal.title);
      setCategory(deal.category || 'Другое');
      setPlatform(deal.platform);
      setSerialNumber(deal.serialNumber);
      setBatteryHealth(deal.batteryHealth);
      setCondition(deal.condition);
      setBuyPriceText(editableNumberString(deal.buyPrice));
      setDeliveryCostText(editableNumberString(deal.deliveryCost));
      setRepairCostText(editableNumberString(deal.repairCost));
      setSellPriceText(editableNumberString(deal.sellPrice));
      setStatus(deal.status);
      setBuyDateStr(toDateInputValue(deal.buyDate));
      setSellDateStr(toDateInputValue(deal.sellDate ?? new Date()));
      setNotes(deal.notes);
    } else {
      setTitle('');
      setCategory('Другое');
      setPlatform('OLX');
      setSerialNumber('');
      setBatteryHealth('');
      setCondition('');
      setBuyPriceText('');
      setDeliveryCostText('');
      setRepairCostText('');
      setSellPriceText('');
      setStatus('В наличии');
      const today = toDateInputValue(new Date());
      setBuyDateStr(today);
      setSellDateStr(today);
      setNotes('');
    }
    setValidationError(null);
    setSubmitting(false);
  }, [open, deal]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const buyPrice = parseNonNegativeDouble(buyPriceText) ?? 0;
  const deliveryCost = parseNonNegativeDouble(deliveryCostText) ?? 0;
  const repairCost = parseNonNegativeDouble(repairCostText) ?? 0;
  const effectiveSellPrice =
    status === 'Продано' ? (parseNonNegativeDouble(sellPriceText) ?? 0) : 0;

  const liveTotalCost = buyPrice + repairCost + deliveryCost;
  const liveNetProfit = effectiveSellPrice - liveTotalCost;
  const liveROI = liveTotalCost > 0 ? (liveNetProfit / liveTotalCost) * 100 : 0;

  const categoryOptions: string[] = (DEAL_CATEGORY_VALUES as readonly string[]).includes(category)
    ? [...DEAL_CATEGORY_VALUES]
    : [...DEAL_CATEGORY_VALUES, category];

  const handleSave = async () => {
    const trimmedTitle = title.trim();
    if (!trimmedTitle || submitting) return;

    const parsedBuy = parseNonNegativeDouble(buyPriceText);
    const parsedDelivery = parseNonNegativeDouble(deliveryCostText);
    const parsedRepair = parseNonNegativeDouble(repairCostText);
    const parsedSell =
      status === 'Продано' ? parseNonNegativeDouble(sellPriceText, false) : 0;

    if (parsedBuy === null || parsedDelivery === null || parsedRepair === null) {
      setValidationError(
        t(
          {
            ru: 'Проверьте числовые поля: суммы должны быть корректными неотрицательными числами.',
            uk: 'Перевірте числові поля: суми мають бути коректними невід’ємними числами.',
            en: 'Check numeric fields: amounts must be valid non-negative numbers.',
          },
          lang
        )
      );
      return;
    }

    if (status === 'Продано' && parsedSell === null) {
      setValidationError(
        t(
          {
            ru: 'Укажите цену продажи для проданной сделки.',
            uk: 'Вкажіть ціну продажу для проданої угоди.',
            en: 'Enter a sale price for a sold deal.',
          },
          lang
        )
      );
      return;
    }

    const nextDeal: Deal = {
      id: deal ? deal.id : crypto.randomUUID().toUpperCase(),
      title: trimmedTitle,
      category,
      buyPrice: parsedBuy,
      sellPrice: status === 'Продано' ? (parsedSell ?? 0) : 0,
      deliveryCost: parsedDelivery,
      repairCost: parsedRepair,
      status,
      platform,
      buyDate: fromDateInputValue(buyDateStr),
      sellDate: status === 'Продано' ? fromDateInputValue(sellDateStr) : null,
      serialNumber: serialNumber.trim(),
      batteryHealth: batteryHealth.trim(),
      condition: condition.trim(),
      notes: notes.trim(),
    };

    setSubmitting(true);
    setValidationError(null);
    try {
      await upsertDeal(nextDeal);
      onClose();
    } catch (error) {
      setValidationError(error instanceof Error ? error.message : String(error));
    } finally {
      setSubmitting(false);
    }
  };

  const canSave = title.trim().length > 0 && !submitting;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[3px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={onClose}
    >
      <div
        className="glass-modal flex max-h-[90vh] w-full max-w-[580px] flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between px-6 py-4"
          style={{ borderBottom: `1px solid ${DesignTokens.divider(isDark)}` }}
        >
          <div>
            <h2
              id={titleId}
              className="text-[18px] font-bold"
              style={{ color: DesignTokens.primaryText(isDark) }}
            >
              {isEditing
                ? t(
                    {
                      ru: 'Редактировать сделку',
                      uk: 'Редагувати угоду',
                      en: 'Edit Deal',
                    },
                    lang
                  )
                : t({ ru: 'Новая сделка', uk: 'Нова угода', en: 'New Deal' }, lang)}
            </h2>
            <p className="text-[12px]" style={{ color: DesignTokens.mutedText(isDark) }}>
              {isEditing
                ? t(
                    {
                      ru: 'Обновите данные по товару',
                      uk: 'Оновіть дані по товару',
                      en: 'Update item details',
                    },
                    lang
                  )
                : t(
                    {
                      ru: 'Добавьте закупленный товар в учёт',
                      uk: 'Додайте закуплений товар до обліку',
                      en: 'Add purchased item to inventory',
                    },
                    lang
                  )}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t({ ru: 'Закрыть', uk: 'Закрити', en: 'Close' }, lang)}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full transition-colors hover:bg-black/10 dark:hover:bg-white/10"
            style={{ color: DesignTokens.secondaryText(isDark) }}
          >
            <X size={15} />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-6 py-5">
          {/* Main Info */}
          <section
            className="flex flex-col gap-3 rounded-[14px] p-4"
            style={{
              backgroundColor: isDark
                ? 'rgba(255, 255, 255, 0.04)'
                : 'rgba(15, 23, 41, 0.03)',
              border: `1px solid ${DesignTokens.divider(isDark)}`,
            }}
          >
            <div
              className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide"
              style={{ color: DesignTokens.mutedText(isDark) }}
            >
              <Tag size={12} />
              <span>{t({ ru: 'Основное', uk: 'Основне', en: 'General' }, lang)}</span>
            </div>

            <label className="flex flex-col gap-1">
              <span className="text-[11px]" style={{ color: DesignTokens.secondaryText(isDark) }}>
                {t({ ru: 'Название товара', uk: 'Назва товару', en: 'Item Title' }, lang)}
              </span>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={t(
                  {
                    ru: 'Напр. MacBook Air M2 16/256GB',
                    uk: 'Напр. MacBook Air M2 16/256GB',
                    en: 'e.g. MacBook Air M2 16/256GB',
                  },
                  lang
                )}
                className="glass-input h-9 px-3 text-[13px]"
                autoFocus
              />
            </label>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1">
                <span className="text-[11px]" style={{ color: DesignTokens.secondaryText(isDark) }}>
                  {t({ ru: 'Категория', uk: 'Категорія', en: 'Category' }, lang)}
                </span>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="glass-input h-9 px-2.5 text-[13px]"
                >
                  {categoryOptions.map((cat) => (
                    <option key={cat} value={cat}>
                      {getDealCategoryLabel(cat, lang)}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-[11px]" style={{ color: DesignTokens.secondaryText(isDark) }}>
                  {t({ ru: 'Площадка', uk: 'Майданчик', en: 'Platform' }, lang)}
                </span>
                <select
                  value={platform}
                  onChange={(e) => setPlatform(e.target.value as SalePlatform)}
                  className="glass-input h-9 px-2.5 text-[13px]"
                >
                  {SALE_PLATFORM_VALUES.map((p) => (
                    <option key={p} value={p}>
                      {getSalePlatformLabel(p, lang)}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <label className="flex flex-col gap-1">
                <span className="text-[11px]" style={{ color: DesignTokens.secondaryText(isDark) }}>
                  {t({ ru: 'Серийник / IMEI', uk: 'Серійник / IMEI', en: 'Serial / IMEI' }, lang)}
                </span>
                <input
                  type="text"
                  value={serialNumber}
                  onChange={(e) => setSerialNumber(e.target.value)}
                  placeholder={t({ ru: 'Необязательно', uk: 'Необов’язково', en: 'Optional' }, lang)}
                  className="glass-input h-9 px-3 text-[12.5px]"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[11px]" style={{ color: DesignTokens.secondaryText(isDark) }}>
                  {t({ ru: 'АКБ', uk: 'АКБ', en: 'Battery' }, lang)}
                </span>
                <input
                  type="text"
                  value={batteryHealth}
                  onChange={(e) => setBatteryHealth(e.target.value)}
                  placeholder="94%"
                  className="glass-input h-9 px-3 text-[12.5px]"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[11px]" style={{ color: DesignTokens.secondaryText(isDark) }}>
                  {t({ ru: 'Состояние', uk: 'Стан', en: 'Condition' }, lang)}
                </span>
                <input
                  type="text"
                  value={condition}
                  onChange={(e) => setCondition(e.target.value)}
                  placeholder={t({ ru: 'Как новый', uk: 'Як новий', en: 'Mint' }, lang)}
                  className="glass-input h-9 px-3 text-[12.5px]"
                />
              </label>
            </div>
          </section>

          {/* Finance */}
          <section
            className="flex flex-col gap-3 rounded-[14px] p-4"
            style={{
              backgroundColor: isDark
                ? 'rgba(255, 255, 255, 0.04)'
                : 'rgba(15, 23, 41, 0.03)',
              border: `1px solid ${DesignTokens.divider(isDark)}`,
            }}
          >
            <div
              className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide"
              style={{ color: DesignTokens.mutedText(isDark) }}
            >
              <Banknote size={12} />
              <span>{t({ ru: 'Финансы', uk: 'Фінанси', en: 'Finances' }, lang)}</span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1">
                <span className="text-[11px]" style={{ color: DesignTokens.secondaryText(isDark) }}>
                  {t({ ru: 'Цена закупки', uk: 'Ціна закупівлі', en: 'Buy price' }, lang)}, {symbol}
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={buyPriceText}
                  onChange={(e) => setBuyPriceText(e.target.value)}
                  placeholder="0"
                  className="glass-input h-9 px-3 text-[13px] tabular-nums"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[11px]" style={{ color: DesignTokens.secondaryText(isDark) }}>
                  {t({ ru: 'Доставка', uk: 'Доставка', en: 'Delivery' }, lang)}, {symbol}
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={deliveryCostText}
                  onChange={(e) => setDeliveryCostText(e.target.value)}
                  placeholder="0"
                  className="glass-input h-9 px-3 text-[13px] tabular-nums"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[11px]" style={{ color: DesignTokens.secondaryText(isDark) }}>
                  {t({ ru: 'Ремонт / запчасти', uk: 'Ремонт / запчастини', en: 'Repair / parts' }, lang)}, {symbol}
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={repairCostText}
                  onChange={(e) => setRepairCostText(e.target.value)}
                  placeholder="0"
                  className="glass-input h-9 px-3 text-[13px] tabular-nums"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[11px]" style={{ color: DesignTokens.secondaryText(isDark) }}>
                  {t({ ru: 'Дата покупки', uk: 'Дата купівлі', en: 'Buy Date' }, lang)}
                </span>
                <input
                  type="date"
                  value={buyDateStr}
                  onChange={(e) => setBuyDateStr(e.target.value)}
                  className="glass-input h-9 px-3 text-[13px]"
                />
              </label>
            </div>
          </section>

          {/* Status & Sale */}
          <section
            className="flex flex-col gap-3 rounded-[14px] p-4"
            style={{
              backgroundColor: isDark
                ? 'rgba(255, 255, 255, 0.04)'
                : 'rgba(15, 23, 41, 0.03)',
              border: `1px solid ${DesignTokens.divider(isDark)}`,
            }}
          >
            <div
              className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide"
              style={{ color: DesignTokens.mutedText(isDark) }}
            >
              <Flag size={12} />
              <span>
                {t({ ru: 'Статус и продажа', uk: 'Статус та продаж', en: 'Status & Sale' }, lang)}
              </span>
            </div>

            <SegmentedControl<DealStatus>
              ariaLabel={t({ ru: 'Статус сделки', uk: 'Статус угоди', en: 'Deal Status' }, lang)}
              isDark={isDark}
              value={status}
              options={DEAL_STATUS_VALUES.map((s) => ({
                value: s,
                label: getDealStatusLabel(s, lang),
              }))}
              onChange={(next) => {
                setStatus(next);
                setValidationError(null);
              }}
            />

            {status === 'Продано' && (
              <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2">
                <label className="flex flex-col gap-1">
                  <span className="text-[11px]" style={{ color: DesignTokens.secondaryText(isDark) }}>
                    {t({ ru: 'Цена продажи', uk: 'Ціна продажу', en: 'Sale price' }, lang)}, {symbol}
                  </span>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={sellPriceText}
                    onChange={(e) => {
                      setSellPriceText(e.target.value);
                      setValidationError(null);
                    }}
                    placeholder="0"
                    className="glass-input h-9 px-3 text-[13px] tabular-nums"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[11px]" style={{ color: DesignTokens.secondaryText(isDark) }}>
                    {t({ ru: 'Дата продажи', uk: 'Дата продажу', en: 'Sale Date' }, lang)}
                  </span>
                  <input
                    type="date"
                    value={sellDateStr}
                    onChange={(e) => setSellDateStr(e.target.value)}
                    className="glass-input h-9 px-3 text-[13px]"
                  />
                </label>
              </div>
            )}
          </section>

          {/* Notes */}
          <section
            className="flex flex-col gap-2 rounded-[14px] p-4"
            style={{
              backgroundColor: isDark
                ? 'rgba(255, 255, 255, 0.04)'
                : 'rgba(15, 23, 41, 0.03)',
              border: `1px solid ${DesignTokens.divider(isDark)}`,
            }}
          >
            <div
              className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide"
              style={{ color: DesignTokens.mutedText(isDark) }}
            >
              <StickyNote size={12} />
              <span>{t({ ru: 'Заметки', uk: 'Нотатки', en: 'Notes' }, lang)}</span>
            </div>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={t(
                {
                  ru: 'Состояние, комплект, дефекты…',
                  uk: 'Стан, комплект, дефекти…',
                  en: 'Condition, accessories, defects…',
                },
                lang
              )}
              className="glass-input resize-none p-2.5 text-[12.5px]"
            />
          </section>

          {validationError && (
            <p className="text-[12px] font-medium" style={{ color: DesignTokens.negative(isDark) }}>
              {validationError}
            </p>
          )}
        </div>

        {/* Live Calculator */}
        <div
          className="grid grid-cols-3 divide-x py-3"
          style={{
            borderTop: `1px solid ${DesignTokens.divider(isDark)}`,
            borderBottom: `1px solid ${DesignTokens.divider(isDark)}`,
            backgroundColor: isDark
              ? 'rgba(255, 255, 255, 0.03)'
              : 'rgba(15, 23, 41, 0.025)',
            borderColor: DesignTokens.divider(isDark),
          }}
        >
          <div className="flex flex-col items-center gap-0.5 px-2">
            <span className="text-[10.5px]" style={{ color: DesignTokens.mutedText(isDark) }}>
              {t({ ru: 'Себестоимость', uk: 'Собівартість', en: 'Total Cost' }, lang)}
            </span>
            <span
              className="text-[15px] font-bold tabular-nums"
              style={{ color: DesignTokens.accent }}
            >
              {currencyString(liveTotalCost, currency)}
            </span>
          </div>
          <div className="flex flex-col items-center gap-0.5 px-2">
            <span className="text-[10.5px]" style={{ color: DesignTokens.mutedText(isDark) }}>
              {t({ ru: 'Профит', uk: 'Профіт', en: 'Net Profit' }, lang)}
            </span>
            <span
              className="text-[15px] font-bold tabular-nums"
              style={{
                color:
                  status !== 'Продано'
                    ? DesignTokens.mutedText(isDark)
                    : liveNetProfit >= 0
                      ? DesignTokens.positive(isDark)
                      : DesignTokens.negative(isDark),
              }}
            >
              {status === 'Продано' ? signedCurrencyString(liveNetProfit, currency) : '—'}
            </span>
          </div>
          <div className="flex flex-col items-center gap-0.5 px-2">
            <span className="text-[10.5px]" style={{ color: DesignTokens.mutedText(isDark) }}>
              ROI
            </span>
            <span
              className="text-[15px] font-bold tabular-nums"
              style={{
                color:
                  status !== 'Продано'
                    ? DesignTokens.mutedText(isDark)
                    : liveROI >= 0
                      ? DesignTokens.positive(isDark)
                      : DesignTokens.negative(isDark),
              }}
            >
              {status === 'Продано' ? percentString(liveROI, 1) : '—'}
            </span>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-[9px] px-4 py-2 text-[13px] font-medium"
            style={{ color: DesignTokens.secondaryText(isDark) }}
          >
            {t({ ru: 'Отмена', uk: 'Скасувати', en: 'Cancel' }, lang)}
          </button>
          <button
            type="button"
            disabled={!canSave}
            onClick={() => void handleSave()}
            className="cursor-pointer rounded-full px-5 py-2 text-[13px] font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-55"
            style={{ backgroundColor: DesignTokens.accent }}
          >
            {isEditing
              ? t(
                  {
                    ru: 'Сохранить изменения',
                    uk: 'Зберегти зміни',
                    en: 'Save Changes',
                  },
                  lang
                )
              : t(
                  {
                    ru: 'Добавить сделку',
                    uk: 'Додати угоду',
                    en: 'Add Deal',
                  },
                  lang
                )}
          </button>
        </div>
      </div>
    </div>
  );
}
