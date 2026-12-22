import { useEffect, useId, useState } from 'react';
import { X } from 'lucide-react';
import { SegmentedControl } from '../../components/SegmentedControl';
import { useAppStore } from '../../context/AppStoreContext';
import { fromDateInputValue, toDateInputValue } from '../../domain/dealsFilter';
import {
  currencyString,
  editableNumberString,
  parseNonNegativeDouble,
} from '../../domain/formatters';
import { getITProjectStatusLabel, t } from '../../domain/l10n';
import {
  APP_CURRENCY_VALUES,
  CURRENCY_META,
  IT_PROJECT_STATUS_VALUES,
  type AppCurrency,
  type ITProjectEntry,
  type ITProjectStatus,
} from '../../domain/types';
import { DesignTokens } from '../../styles/tokens';

export interface ITProjectFormModalProps {
  open: boolean;
  entry: ITProjectEntry | null;
  onClose: () => void;
}

export function ITProjectFormModal({ open, entry, onClose }: ITProjectFormModalProps) {
  const { db, isDark, currency: baseCurrency, lang, upsertITEntry } = useAppStore();
  const titleId = useId();
  const isEditing = entry !== null;

  const [title, setTitle] = useState('');
  const [client, setClient] = useState('');
  const [status, setStatus] = useState<ITProjectStatus>('В работе');
  const [projectCurrency, setProjectCurrency] = useState<AppCurrency>('USD');
  const [exchangeRateText, setExchangeRateText] = useState('');
  const [contractPriceText, setContractPriceText] = useState('');
  const [receivedText, setReceivedText] = useState('0');
  const [expensesText, setExpensesText] = useState('0');
  const [billingDateStr, setBillingDateStr] = useState(() => toDateInputValue(new Date()));
  const [hasStartDate, setHasStartDate] = useState(false);
  const [startDateStr, setStartDateStr] = useState(() => toDateInputValue(new Date()));
  const [hasEndDate, setHasEndDate] = useState(false);
  const [endDateStr, setEndDateStr] = useState(() => toDateInputValue(new Date()));
  const [manualDaysText, setManualDaysText] = useState('');
  const [taskAndStack, setTaskAndStack] = useState('');
  const [paymentNotes, setPaymentNotes] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (entry) {
      setTitle(entry.title);
      setClient(entry.client);
      setStatus(entry.status);
      setProjectCurrency(entry.currency);
      setExchangeRateText(editableNumberString(entry.exchangeRate, 4));
      setContractPriceText(
        entry.contractPrice !== null ? editableNumberString(entry.contractPrice) : ''
      );
      setReceivedText(editableNumberString(entry.receivedAmount));
      setExpensesText(editableNumberString(entry.expenses));
      setBillingDateStr(toDateInputValue(entry.billingDate));
      setHasStartDate(entry.startDate !== null);
      setStartDateStr(toDateInputValue(entry.startDate ?? new Date()));
      setHasEndDate(entry.endDate !== null);
      setEndDateStr(toDateInputValue(entry.endDate ?? new Date()));
      setManualDaysText(
        entry.manualDaysSpent !== null && entry.manualDaysSpent > 0
          ? String(entry.manualDaysSpent)
          : ''
      );
      setTaskAndStack(entry.taskAndStack);
      setPaymentNotes(entry.paymentNotes);
    } else {
      const today = toDateInputValue(new Date());
      setTitle('');
      setClient('');
      setStatus('В работе');
      setProjectCurrency('USD');
      setExchangeRateText(editableNumberString(db.preferences.usdRate, 4));
      setContractPriceText('');
      setReceivedText('');
      setExpensesText('');
      setBillingDateStr(today);
      setHasStartDate(false);
      setStartDateStr(today);
      setHasEndDate(false);
      setEndDateStr(today);
      setManualDaysText('');
      setTaskAndStack('');
      setPaymentNotes('');
    }
    setErrorMessage(null);
    setSubmitting(false);
  }, [open, entry, db.preferences.usdRate]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const trimmedPrice = contractPriceText.trim();
  const parsedPrice =
    trimmedPrice.length > 0 && trimmedPrice !== '?'
      ? parseNonNegativeDouble(trimmedPrice, false)
      : null;
  const parsedReceived = parseNonNegativeDouble(receivedText) ?? 0;
  const parsedExpenses = parseNonNegativeDouble(expensesText) ?? 0;
  const parsedRate = parseNonNegativeDouble(exchangeRateText, false) ?? 1.0;

  const previewNet = parsedReceived - parsedExpenses;
  const previewNetBase =
    projectCurrency === baseCurrency
      ? previewNet
      : previewNet * (parsedRate > 0 ? parsedRate : 1.0);
  const previewRemaining =
    status !== 'Отменён' && parsedPrice !== null && parsedPrice > 0
      ? Math.max(0, parsedPrice - parsedReceived)
      : 0;

  const pSym = CURRENCY_META[projectCurrency].symbol;
  const bSym = CURRENCY_META[baseCurrency].symbol;

  const handleCurrencyChange = (next: AppCurrency) => {
    setProjectCurrency(next);
    if (next !== baseCurrency) {
      const current = parseNonNegativeDouble(exchangeRateText, false);
      if (current === null || current === 1) {
        setExchangeRateText(
          next === 'USD' ? editableNumberString(db.preferences.usdRate, 4) : ''
        );
      }
    }
  };

  const handleSave = async () => {
    const trimmedTitle = title.trim();
    if (!trimmedTitle || submitting) return;

    let validContractPrice: number | null = null;
    if (trimmedPrice.length > 0 && trimmedPrice !== '?') {
      const p = parseNonNegativeDouble(trimmedPrice, false);
      if (p === null) {
        setErrorMessage(
          t(
            {
              ru: 'Проверьте поле «Цена заказа»: введите корректное неотрицательное число или оставьте пустым.',
              uk: 'Перевірте поле «Ціна замовлення»: введіть коректне невід’ємне число або залиште порожнім.',
              en: 'Check Contract Price: enter a valid non-negative number or leave blank.',
            },
            lang
          )
        );
        return;
      }
      validContractPrice = p;
    }

    const validReceived = parseNonNegativeDouble(receivedText);
    const validExpenses = parseNonNegativeDouble(expensesText);
    if (validReceived === null || validExpenses === null) {
      setErrorMessage(
        t(
          {
            ru: 'Проверьте суммы «Получено» и «Расходы».',
            uk: 'Перевірте суми «Отримано» та «Витрати».',
            en: 'Check Received and Expenses numeric fields.',
          },
          lang
        )
      );
      return;
    }

    let validRate = 1.0;
    if (projectCurrency !== baseCurrency) {
      const r = parseNonNegativeDouble(exchangeRateText, false);
      if (r === null || r <= 0) {
        setErrorMessage(
          t(
            {
              ru: 'Укажите корректный курс валюты больше 0.',
              uk: 'Вкажіть коректний курс валюти більший за 0.',
              en: 'Enter a valid exchange rate greater than 0.',
            },
            lang
          )
        );
        return;
      }
      validRate = r;
    }

    let validManualDays: number | null = null;
    const trimmedDays = manualDaysText.trim();
    if (trimmedDays.length > 0) {
      const d = Number(trimmedDays);
      if (!Number.isInteger(d) || d < 1 || d > 3650) {
        setErrorMessage(
          t(
            {
              ru: 'Количество дней должно быть целым числом от 1 до 3650.',
              uk: 'Кількість днів має бути цілим числом від 1 до 3650.',
              en: 'Days spent must be an integer between 1 and 3650.',
            },
            lang
          )
        );
        return;
      }
      validManualDays = d;
    }

    const nextEntry: ITProjectEntry = {
      id: entry ? entry.id : crypto.randomUUID().toUpperCase(),
      title: trimmedTitle,
      client: client.trim(),
      status,
      currency: projectCurrency,
      exchangeRate: validRate,
      contractPrice: validContractPrice,
      receivedAmount: validReceived,
      expenses: validExpenses,
      billingDate: fromDateInputValue(billingDateStr),
      startDate: hasStartDate ? fromDateInputValue(startDateStr) : null,
      endDate: hasEndDate ? fromDateInputValue(endDateStr) : null,
      manualDaysSpent: validManualDays,
      taskAndStack: taskAndStack.trim(),
      paymentNotes: paymentNotes.trim(),
    };

    setSubmitting(true);
    setErrorMessage(null);
    try {
      await upsertITEntry(nextEntry);
      onClose();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : String(error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={onClose}
    >
      <div
        className="glass-modal flex max-h-[90vh] w-full max-w-[560px] flex-col overflow-hidden p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2
            id={titleId}
            className="text-[18px] font-semibold"
            style={{ color: DesignTokens.primaryText(isDark) }}
          >
            {isEditing
              ? t({ ru: 'Редактировать проект', uk: 'Редагувати проєкт', en: 'Edit Project' }, lang)
              : t({ ru: 'Новый IT-проект', uk: 'Новий IT-проєкт', en: 'New IT Project' }, lang)}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t({ ru: 'Закрыть', uk: 'Закрити', en: 'Close' }, lang)}
            className="cursor-pointer rounded-lg p-1 hover:bg-black/10 dark:hover:bg-white/10"
            style={{ color: DesignTokens.mutedText(isDark) }}
          >
            <X size={16} />
          </button>
        </div>

        <div className="mt-4 flex flex-1 flex-col gap-3.5 overflow-y-auto pr-1">
          {/* General */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1">
              <span className="text-[11.5px]" style={{ color: DesignTokens.secondaryText(isDark) }}>
                {t({ ru: 'Название проекта', uk: 'Назва проєкту', en: 'Project Name' }, lang)}
              </span>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="glass-input h-9 px-3 text-[13px]"
                autoFocus
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[11.5px]" style={{ color: DesignTokens.secondaryText(isDark) }}>
                {t({ ru: 'Клиент', uk: 'Клієнт', en: 'Client' }, lang)}
              </span>
              <input
                type="text"
                value={client}
                onChange={(e) => setClient(e.target.value)}
                className="glass-input h-9 px-3 text-[13px]"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1">
              <span className="text-[11.5px]" style={{ color: DesignTokens.secondaryText(isDark) }}>
                {t({ ru: 'Статус', uk: 'Статус', en: 'Status' }, lang)}
              </span>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as ITProjectStatus)}
                className="glass-input h-9 px-2.5 text-[13px]"
              >
                {IT_PROJECT_STATUS_VALUES.map((st) => (
                  <option key={st} value={st}>
                    {getITProjectStatusLabel(st, lang)}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[11.5px]" style={{ color: DesignTokens.secondaryText(isDark) }}>
                {t({ ru: 'Месяц учёта', uk: 'Місяць обліку', en: 'Billing Date' }, lang)}
              </span>
              <input
                type="date"
                value={billingDateStr}
                onChange={(e) => setBillingDateStr(e.target.value)}
                className="glass-input h-9 px-3 text-[13px]"
              />
            </label>
          </div>

          {/* Finances & Currency */}
          <div className="flex flex-col gap-2">
            <span className="text-[11.5px]" style={{ color: DesignTokens.secondaryText(isDark) }}>
              {t({ ru: 'Валюта заказа', uk: 'Валюта замовлення', en: 'Order Currency' }, lang)}
            </span>
            <SegmentedControl<AppCurrency>
              ariaLabel={t(
                { ru: 'Валюта заказа', uk: 'Валюта замовлення', en: 'Order Currency' },
                lang
              )}
              isDark={isDark}
              value={projectCurrency}
              options={APP_CURRENCY_VALUES.map((c) => ({
                value: c,
                label: CURRENCY_META[c].displayLabel,
              }))}
              onChange={handleCurrencyChange}
            />
          </div>

          {projectCurrency !== baseCurrency && (
            <label className="flex flex-col gap-1">
              <span className="text-[11.5px]" style={{ color: DesignTokens.secondaryText(isDark) }}>
                {t({ ru: 'Курс', uk: 'Курс', en: 'Rate' }, lang)} (1 {pSym} → {bSym})
              </span>
              <input
                type="text"
                inputMode="decimal"
                value={exchangeRateText}
                onChange={(e) => setExchangeRateText(e.target.value)}
                placeholder="45.21"
                className="glass-input h-9 px-3 text-[13px] tabular-nums"
              />
            </label>
          )}

          <div className="grid grid-cols-3 gap-2.5">
            <label className="flex flex-col gap-1">
              <span className="text-[11px]" style={{ color: DesignTokens.secondaryText(isDark) }}>
                {t(
                  {
                    ru: 'Цена (пусто = ?)',
                    uk: 'Ціна (порожньо = ?)',
                    en: 'Price (blank = ?)',
                  },
                  lang
                )}{' '}
                ({pSym})
              </span>
              <input
                type="text"
                inputMode="decimal"
                value={contractPriceText}
                onChange={(e) => setContractPriceText(e.target.value)}
                placeholder="?"
                className="glass-input h-9 px-2.5 text-[13px] tabular-nums"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[11px]" style={{ color: DesignTokens.secondaryText(isDark) }}>
                {t({ ru: 'Получено', uk: 'Отримано', en: 'Received' }, lang)} ({pSym})
              </span>
              <input
                type="text"
                inputMode="decimal"
                value={receivedText}
                onChange={(e) => setReceivedText(e.target.value)}
                placeholder="0"
                className="glass-input h-9 px-2.5 text-[13px] tabular-nums"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[11px]" style={{ color: DesignTokens.secondaryText(isDark) }}>
                {t({ ru: 'Расходы', uk: 'Витрати', en: 'Expenses' }, lang)} ({pSym})
              </span>
              <input
                type="text"
                inputMode="decimal"
                value={expensesText}
                onChange={(e) => setExpensesText(e.target.value)}
                placeholder="0"
                className="glass-input h-9 px-2.5 text-[13px] tabular-nums"
              />
            </label>
          </div>

          {/* Timeline */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <div className="flex flex-col gap-1.5">
              <label className="inline-flex cursor-pointer items-center gap-2 text-[11.5px]">
                <input
                  type="checkbox"
                  checked={hasStartDate}
                  onChange={(e) => setHasStartDate(e.target.checked)}
                  className="accent-[#0d85a3]"
                />
                <span style={{ color: DesignTokens.secondaryText(isDark) }}>
                  {t({ ru: 'Взял заказ', uk: 'Взяв замовлення', en: 'Start Date' }, lang)}
                </span>
              </label>
              {hasStartDate && (
                <input
                  type="date"
                  value={startDateStr}
                  onChange={(e) => setStartDateStr(e.target.value)}
                  className="glass-input h-8 px-2.5 text-[12px]"
                />
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="inline-flex cursor-pointer items-center gap-2 text-[11.5px]">
                <input
                  type="checkbox"
                  checked={hasEndDate}
                  onChange={(e) => setHasEndDate(e.target.checked)}
                  className="accent-[#0d85a3]"
                />
                <span style={{ color: DesignTokens.secondaryText(isDark) }}>
                  {t({ ru: 'Сдал заказ', uk: 'Здав замовлення', en: 'End Date' }, lang)}
                </span>
              </label>
              {hasEndDate && (
                <input
                  type="date"
                  value={endDateStr}
                  onChange={(e) => setEndDateStr(e.target.value)}
                  className="glass-input h-8 px-2.5 text-[12px]"
                />
              )}
            </div>

            <label className="flex flex-col gap-1">
              <span className="text-[11px]" style={{ color: DesignTokens.secondaryText(isDark) }}>
                {t(
                  {
                    ru: 'Дней (авто, если пусто)',
                    uk: 'Днів (авто, якщо порожньо)',
                    en: 'Days (auto if blank)',
                  },
                  lang
                )}
              </span>
              <input
                type="text"
                inputMode="numeric"
                value={manualDaysText}
                onChange={(e) => setManualDaysText(e.target.value)}
                placeholder={t({ ru: 'авто', uk: 'авто', en: 'auto' }, lang)}
                className="glass-input h-8 px-2.5 text-[12.5px] tabular-nums"
              />
            </label>
          </div>

          {/* Scope, Stack & Notes */}
          <label className="flex flex-col gap-1">
            <span className="text-[11.5px]" style={{ color: DesignTokens.secondaryText(isDark) }}>
              {t({ ru: 'Задача и стек', uk: 'Задача та стек', en: 'Task & Tech Stack' }, lang)}
            </span>
            <input
              type="text"
              value={taskAndStack}
              onChange={(e) => setTaskAndStack(e.target.value)}
              placeholder="Next.js, TypeScript, Tailwind…"
              className="glass-input h-9 px-3 text-[12.5px]"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-[11.5px]" style={{ color: DesignTokens.secondaryText(isDark) }}>
              {t({ ru: 'Заметки / Оплата', uk: 'Нотатки / Оплата', en: 'Notes / Payment' }, lang)}
            </span>
            <input
              type="text"
              value={paymentNotes}
              onChange={(e) => setPaymentNotes(e.target.value)}
              className="glass-input h-9 px-3 text-[12.5px]"
            />
          </label>

          {errorMessage && (
            <p className="text-[12px]" style={{ color: DesignTokens.negative(isDark) }}>
              {errorMessage}
            </p>
          )}
        </div>

        {/* Footer */}
        <div
          className="mt-4 flex flex-wrap items-center justify-between gap-3 pt-4"
          style={{ borderTop: `1px solid ${DesignTokens.divider(isDark)}` }}
        >
          <div className="flex flex-col gap-0.5 text-[12px] tabular-nums">
            <span className="font-semibold" style={{ color: DesignTokens.primaryText(isDark) }}>
              {t({ ru: 'Чистая', uk: 'Чиста', en: 'Net' }, lang)}:{' '}
              {currencyString(previewNet, projectCurrency)}
              {projectCurrency !== baseCurrency &&
                ` (≈ ${currencyString(previewNetBase, baseCurrency)})`}
            </span>
            {previewRemaining > 0 && (
              <span className="text-[11px]" style={{ color: DesignTokens.warning(isDark) }}>
                {t({ ru: 'Остаток к получению', uk: 'Залишок до отримання', en: 'Remaining' }, lang)}:{' '}
                {currencyString(previewRemaining, projectCurrency)}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-[9px] px-3.5 py-2 text-[12.5px] font-medium"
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
              disabled={title.trim().length === 0 || submitting}
              onClick={() => void handleSave()}
              className="cursor-pointer rounded-[9px] px-4 py-2 text-[12.5px] font-semibold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-55"
              style={{ backgroundColor: DesignTokens.accent }}
            >
              {isEditing
                ? t({ ru: 'Сохранить', uk: 'Зберегти', en: 'Save' }, lang)
                : t({ ru: 'Добавить', uk: 'Додати', en: 'Add' }, lang)}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
