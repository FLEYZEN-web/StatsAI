import { useEffect, useId, useState } from 'react';
import { X } from 'lucide-react';
import { useAppStore } from '../../context/AppStoreContext';
import { fromDateInputValue, toDateInputValue } from '../../domain/dealsFilter';
import {
  currencyString,
  editableNumberString,
  parseNonNegativeDouble,
} from '../../domain/formatters';
import { t } from '../../domain/l10n';
import { CURRENCY_META, type CustomIncomeEntry } from '../../domain/types';
import { DesignTokens } from '../../styles/tokens';

export interface CustomIncomeEntryFormModalProps {
  open: boolean;
  streamId: string;
  entry: CustomIncomeEntry | null;
  onClose: () => void;
}

export function CustomIncomeEntryFormModal({
  open,
  streamId,
  entry,
  onClose,
}: CustomIncomeEntryFormModalProps) {
  const { isDark, currency, lang, upsertCustomEntry } = useAppStore();
  const titleId = useId();
  const isEditing = entry !== null;
  const symbol = CURRENCY_META[currency].symbol;

  const [title, setTitle] = useState('');
  const [clientOrVenue, setClientOrVenue] = useState('');
  const [dateStr, setDateStr] = useState(() => toDateInputValue(new Date()));
  const [amountText, setAmountText] = useState('');
  const [tipsText, setTipsText] = useState('');
  const [expensesText, setExpensesText] = useState('');
  const [workingHours, setWorkingHours] = useState('');
  const [isPaid, setIsPaid] = useState(true);
  const [notes, setNotes] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (entry) {
      setTitle(entry.title);
      setClientOrVenue(entry.clientOrVenue);
      setDateStr(toDateInputValue(entry.date));
      setAmountText(editableNumberString(entry.amount));
      setTipsText(editableNumberString(entry.tipsOrBonus));
      setExpensesText(editableNumberString(entry.expenses));
      setWorkingHours(entry.workingHours);
      setIsPaid(entry.isPaid);
      setNotes(entry.notes);
    } else {
      setTitle('');
      setClientOrVenue('');
      setDateStr(toDateInputValue(new Date()));
      setAmountText('');
      setTipsText('');
      setExpensesText('');
      setWorkingHours('');
      setIsPaid(true);
      setNotes('');
    }
    setErrorMessage(null);
    setSubmitting(false);
  }, [open, entry]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const parsedAmount = parseNonNegativeDouble(amountText) ?? 0;
  const parsedTips = parseNonNegativeDouble(tipsText) ?? 0;
  const parsedExpenses = parseNonNegativeDouble(expensesText) ?? 0;
  const netTotal = parsedAmount + parsedTips - parsedExpenses;

  const handleSave = async () => {
    const trimmed = title.trim();
    if (!trimmed || submitting) return;

    const validAmount = parseNonNegativeDouble(amountText);
    const validTips = parseNonNegativeDouble(tipsText);
    const validExpenses = parseNonNegativeDouble(expensesText);

    if (validAmount === null || validTips === null || validExpenses === null) {
      setErrorMessage(
        t(
          {
            ru: 'Проверьте числовые поля: суммы должны быть корректными неотрицательными числами в пределах лимита.',
            uk: 'Перевірте числові поля: суми мають бути коректними невід’ємними числами в межах ліміту.',
            en: 'Check numeric fields: amounts must be valid non-negative numbers within limits.',
          },
          lang
        )
      );
      return;
    }

    const nextEntry: CustomIncomeEntry = {
      id: entry ? entry.id : crypto.randomUUID().toUpperCase(),
      streamID: streamId,
      date: fromDateInputValue(dateStr),
      title: trimmed,
      clientOrVenue: clientOrVenue.trim(),
      amount: validAmount,
      tipsOrBonus: validTips,
      expenses: validExpenses,
      workingHours: workingHours.trim(),
      isPaid,
      notes: notes.trim(),
    };

    setSubmitting(true);
    setErrorMessage(null);
    try {
      await upsertCustomEntry(nextEntry);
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
        className="glass-modal flex max-h-[90vh] w-full max-w-[460px] flex-col overflow-hidden p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2
            id={titleId}
            className="text-[18px] font-semibold"
            style={{ color: DesignTokens.primaryText(isDark) }}
          >
            {isEditing
              ? t({ ru: 'Редактировать запись', uk: 'Редагувати запис', en: 'Edit Entry' }, lang)
              : t({ ru: 'Новая запись', uk: 'Новий запис', en: 'New Entry' }, lang)}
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

        <div className="mt-4 flex flex-1 flex-col gap-3 overflow-y-auto pr-1">
          <label className="flex flex-col gap-1">
            <span className="text-[11.5px]" style={{ color: DesignTokens.secondaryText(isDark) }}>
              {t({ ru: 'Название', uk: 'Назва', en: 'Title' }, lang)}
            </span>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="glass-input h-9 px-3 text-[13px]"
              autoFocus
            />
          </label>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1">
              <span className="text-[11.5px]" style={{ color: DesignTokens.secondaryText(isDark) }}>
                {t({ ru: 'Клиент / Локация', uk: 'Клієнт / Локація', en: 'Client / Venue' }, lang)}
              </span>
              <input
                type="text"
                value={clientOrVenue}
                onChange={(e) => setClientOrVenue(e.target.value)}
                className="glass-input h-9 px-3 text-[13px]"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[11.5px]" style={{ color: DesignTokens.secondaryText(isDark) }}>
                {t({ ru: 'Дата', uk: 'Дата', en: 'Date' }, lang)}
              </span>
              <input
                type="date"
                value={dateStr}
                onChange={(e) => setDateStr(e.target.value)}
                className="glass-input h-9 px-3 text-[13px]"
              />
            </label>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <label className="flex flex-col gap-1">
              <span className="text-[11px]" style={{ color: DesignTokens.secondaryText(isDark) }}>
                {t({ ru: 'Сумма', uk: 'Сума', en: 'Amount' }, lang)} ({symbol})
              </span>
              <input
                type="text"
                inputMode="decimal"
                value={amountText}
                onChange={(e) => setAmountText(e.target.value)}
                placeholder="0"
                className="glass-input h-9 px-2.5 text-[13px] tabular-nums"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[11px]" style={{ color: DesignTokens.secondaryText(isDark) }}>
                {t({ ru: 'Чаевые / Бонус', uk: 'Чайові / Бонус', en: 'Tips / Bonus' }, lang)} ({symbol})
              </span>
              <input
                type="text"
                inputMode="decimal"
                value={tipsText}
                onChange={(e) => setTipsText(e.target.value)}
                placeholder="0"
                className="glass-input h-9 px-2.5 text-[13px] tabular-nums"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[11px]" style={{ color: DesignTokens.secondaryText(isDark) }}>
                {t({ ru: 'Расходы', uk: 'Витрати', en: 'Expenses' }, lang)} ({symbol})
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

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1">
              <span className="text-[11.5px]" style={{ color: DesignTokens.secondaryText(isDark) }}>
                {t({ ru: 'Время / Часы', uk: 'Час / Години', en: 'Working Hours' }, lang)}
              </span>
              <input
                type="text"
                value={workingHours}
                onChange={(e) => setWorkingHours(e.target.value)}
                placeholder={t({ ru: 'Необязательно', uk: 'Необов’язково', en: 'Optional' }, lang)}
                className="glass-input h-9 px-3 text-[13px]"
              />
            </label>

            <div className="flex items-end pb-1.5">
              <label className="inline-flex cursor-pointer items-center gap-2.5 text-[13px] font-medium">
                <input
                  type="checkbox"
                  checked={isPaid}
                  onChange={(e) => setIsPaid(e.target.checked)}
                  className="h-4 w-4 accent-[#0d85a3]"
                />
                <span style={{ color: DesignTokens.primaryText(isDark) }}>
                  {t({ ru: 'Оплачено', uk: 'Оплачено', en: 'Paid' }, lang)}
                </span>
              </label>
            </div>
          </div>

          <label className="flex flex-col gap-1">
            <span className="text-[11.5px]" style={{ color: DesignTokens.secondaryText(isDark) }}>
              {t({ ru: 'Заметки', uk: 'Нотатки', en: 'Notes' }, lang)}
            </span>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="glass-input h-9 px-3 text-[13px]"
            />
          </label>

          {errorMessage && (
            <p className="text-[12px]" style={{ color: DesignTokens.negative(isDark) }}>
              {errorMessage}
            </p>
          )}
        </div>

        <div
          className="mt-5 flex items-center justify-between pt-4"
          style={{ borderTop: `1px solid ${DesignTokens.divider(isDark)}` }}
        >
          <div className="text-[13px] font-semibold tabular-nums" style={{ color: DesignTokens.primaryText(isDark) }}>
            {t({ ru: 'Чистый доход', uk: 'Чистий дохід', en: 'Net Income' }, lang)}:{' '}
            <span style={{ color: DesignTokens.accent }}>
              {currencyString(netTotal, currency)}
            </span>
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
