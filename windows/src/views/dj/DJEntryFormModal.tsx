import { useEffect, useId, useState } from 'react';
import { Minus, Plus, X } from 'lucide-react';
import { useAppStore } from '../../context/AppStoreContext';
import { fromDateInputValue, toDateInputValue } from '../../domain/dealsFilter';
import {
  currencyString,
  editableNumberString,
  parseNonNegativeDouble,
} from '../../domain/formatters';
import {
  formatDuration,
  getDJEntryTypeLabel,
  getDJStatusLabel,
  t,
} from '../../domain/l10n';
import {
  CURRENCY_META,
  DJ_ENTRY_TYPE_VALUES,
  DJ_STATUS_VALUES,
  type DJEntry,
  type DJEntryType,
  type DJStatus,
} from '../../domain/types';
import { DesignTokens } from '../../styles/tokens';

export interface DJEntryFormModalProps {
  open: boolean;
  entry: DJEntry | null;
  onClose: () => void;
}

export function DJEntryFormModal({ open, entry, onClose }: DJEntryFormModalProps) {
  const { isDark, currency, lang, upsertDJEntry } = useAppStore();
  const titleId = useId();
  const isEditing = entry !== null;
  const symbol = CURRENCY_META[currency].symbol;

  const [title, setTitle] = useState('');
  const [venueOrPlatform, setVenueOrPlatform] = useState('');
  const [type, setType] = useState<DJEntryType>('Выступление / Сет');
  const [status, setStatus] = useState<DJStatus>('Запланировано');
  const [feeText, setFeeText] = useState('');
  const [tipsText, setTipsText] = useState('');
  const [expensesText, setExpensesText] = useState('');
  const [dateStr, setDateStr] = useState(() => toDateInputValue(new Date()));
  const [durationMinutes, setDurationMinutes] = useState(120);
  const [workingHours, setWorkingHours] = useState('');
  const [bpmRange, setBpmRange] = useState('');
  const [genre, setGenre] = useState('');
  const [notes, setNotes] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (entry) {
      setTitle(entry.title);
      setVenueOrPlatform(entry.venueOrPlatform);
      setType(entry.type);
      setStatus(entry.status);
      setFeeText(editableNumberString(entry.fee));
      setTipsText(editableNumberString(entry.tips));
      setExpensesText(editableNumberString(entry.expenses));
      setDateStr(toDateInputValue(entry.date));
      setDurationMinutes(entry.durationMinutes);
      setWorkingHours(entry.workingHours);
      setBpmRange(entry.bpmRange);
      setGenre(entry.genre);
      setNotes(entry.notes);
    } else {
      setTitle('');
      setVenueOrPlatform('');
      setType('Выступление / Сет');
      setStatus('Запланировано');
      setFeeText('');
      setTipsText('');
      setExpensesText('');
      setDateStr(toDateInputValue(new Date()));
      setDurationMinutes(120);
      setWorkingHours('');
      setBpmRange('');
      setGenre('');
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

  const fee = parseNonNegativeDouble(feeText) ?? 0;
  const tips = parseNonNegativeDouble(tipsText) ?? 0;
  const expenses = parseNonNegativeDouble(expensesText) ?? 0;
  const netIncome = fee + tips - expenses;

  const handleSave = async () => {
    const trimmedTitle = title.trim();
    if (!trimmedTitle || submitting) return;

    const parsedFee = parseNonNegativeDouble(feeText);
    const parsedTips = parseNonNegativeDouble(tipsText);
    const parsedExpenses = parseNonNegativeDouble(expensesText);
    if (parsedFee === null || parsedTips === null || parsedExpenses === null) {
      setErrorMessage(
        t(
          {
            ru: 'Проверьте суммы гонорара, чаевых и расходов: они должны быть корректными неотрицательными числами.',
            uk: 'Перевірте суми гонорару, чайових та витрат: вони мають бути коректними невід’ємними числами.',
            en: 'Check fee, tips, and expenses: values must be valid non-negative numbers.',
          },
          lang
        )
      );
      return;
    }

    const nextEntry: DJEntry = {
      id: entry ? entry.id : crypto.randomUUID().toUpperCase(),
      title: trimmedTitle,
      venueOrPlatform: venueOrPlatform.trim(),
      type,
      status,
      fee: parsedFee,
      tips: parsedTips,
      expenses: parsedExpenses,
      date: fromDateInputValue(dateStr),
      durationMinutes,
      workingHours: workingHours.trim(),
      bpmRange: bpmRange.trim(),
      genre: genre.trim(),
      notes: notes.trim(),
    };

    setSubmitting(true);
    setErrorMessage(null);
    try {
      await upsertDJEntry(nextEntry);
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
        className="glass-modal flex max-h-[90vh] w-full max-w-[540px] flex-col overflow-hidden p-6"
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
              : t({ ru: 'Новый DJ-сет / Ивент', uk: 'Новий DJ-сет / Івент', en: 'New DJ Set / Event' }, lang)}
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
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1">
              <span className="text-[11.5px]" style={{ color: DesignTokens.secondaryText(isDark) }}>
                {t({ ru: 'Название события / сета', uk: 'Назва події / сету', en: 'Event / Set Title' }, lang)}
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
                {t({ ru: 'Клуб / Площадка', uk: 'Клуб / Локація', en: 'Club / Venue' }, lang)}
              </span>
              <input
                type="text"
                value={venueOrPlatform}
                onChange={(e) => setVenueOrPlatform(e.target.value)}
                className="glass-input h-9 px-3 text-[13px]"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1">
              <span className="text-[11.5px]" style={{ color: DesignTokens.secondaryText(isDark) }}>
                {t({ ru: 'Тип записи', uk: 'Тип запису', en: 'Entry Type' }, lang)}
              </span>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as DJEntryType)}
                className="glass-input h-9 px-2.5 text-[13px]"
              >
                {DJ_ENTRY_TYPE_VALUES.map((item) => (
                  <option key={item} value={item}>
                    {getDJEntryTypeLabel(item, lang)}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[11.5px]" style={{ color: DesignTokens.secondaryText(isDark) }}>
                {t({ ru: 'Статус', uk: 'Статус', en: 'Status' }, lang)}
              </span>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as DJStatus)}
                className="glass-input h-9 px-2.5 text-[13px]"
              >
                {DJ_STATUS_VALUES.map((st) => (
                  <option key={st} value={st}>
                    {getDJStatusLabel(st, lang)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="flex flex-col gap-1">
              <span className="text-[11px]" style={{ color: DesignTokens.secondaryText(isDark) }}>
                {t({ ru: 'Жанр', uk: 'Жанр', en: 'Genre' }, lang)}
              </span>
              <input
                type="text"
                value={genre}
                onChange={(e) => setGenre(e.target.value)}
                placeholder="House / Club"
                className="glass-input h-9 px-2.5 text-[12.5px]"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[11px]" style={{ color: DesignTokens.secondaryText(isDark) }}>
                BPM
              </span>
              <input
                type="text"
                value={bpmRange}
                onChange={(e) => setBpmRange(e.target.value)}
                placeholder="126-128"
                className="glass-input h-9 px-2.5 text-[12.5px]"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[11px]" style={{ color: DesignTokens.secondaryText(isDark) }}>
                {t({ ru: 'Дата', uk: 'Дата', en: 'Date' }, lang)}
              </span>
              <input
                type="date"
                value={dateStr}
                onChange={(e) => setDateStr(e.target.value)}
                className="glass-input h-9 px-2.5 text-[12.5px]"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1">
              <span className="text-[11px]" style={{ color: DesignTokens.secondaryText(isDark) }}>
                {t({ ru: 'Длительность', uk: 'Тривалість', en: 'Duration' }, lang)}:{' '}
                {formatDuration(durationMinutes, lang)}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label={t(
                    {
                      ru: 'Уменьшить длительность на 15 мин',
                      uk: 'Зменшити тривалість на 15 хв',
                      en: 'Decrease duration by 15 minutes',
                    },
                    lang
                  )}
                  onClick={() => setDurationMinutes((v) => Math.max(15, v - 15))}
                  className="glass-input flex h-9 w-9 cursor-pointer items-center justify-center"
                >
                  <Minus size={14} />
                </button>
                <div className="glass-input flex h-9 flex-1 items-center justify-center text-[13px] font-medium tabular-nums">
                  {durationMinutes} {t({ ru: 'мин', uk: 'хв', en: 'min' }, lang)}
                </div>
                <button
                  type="button"
                  aria-label={t(
                    {
                      ru: 'Увеличить длительность на 15 мин',
                      uk: 'Збільшити тривалість на 15 хв',
                      en: 'Increase duration by 15 minutes',
                    },
                    lang
                  )}
                  onClick={() => setDurationMinutes((v) => Math.min(720, v + 15))}
                  className="glass-input flex h-9 w-9 cursor-pointer items-center justify-center"
                >
                  <Plus size={14} />
                </button>
              </div>
            </div>

            <label className="flex flex-col gap-1">
              <span className="text-[11px]" style={{ color: DesignTokens.secondaryText(isDark) }}>
                {t({ ru: 'Время работы', uk: 'Час роботи', en: 'Working Hours' }, lang)}
              </span>
              <input
                type="text"
                value={workingHours}
                onChange={(e) => setWorkingHours(e.target.value)}
                placeholder="18:00 - 22:00"
                className="glass-input h-9 px-3 text-[12.5px]"
              />
            </label>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <label className="flex flex-col gap-1">
              <span className="text-[11px]" style={{ color: DesignTokens.secondaryText(isDark) }}>
                {t({ ru: 'Гонорар', uk: 'Гонорар', en: 'Fee' }, lang)} ({symbol})
              </span>
              <input
                type="text"
                inputMode="decimal"
                value={feeText}
                onChange={(e) => setFeeText(e.target.value)}
                placeholder="0"
                className="glass-input h-9 px-2.5 text-[13px] tabular-nums"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[11px]" style={{ color: DesignTokens.secondaryText(isDark) }}>
                {t({ ru: 'Чаевые', uk: 'Чайові', en: 'Tips' }, lang)} ({symbol})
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

          <label className="flex flex-col gap-1">
            <span className="text-[11.5px]" style={{ color: DesignTokens.secondaryText(isDark) }}>
              {t({ ru: 'Заметки и треклист', uk: 'Нотатки та трекліст', en: 'Notes & Tracklist' }, lang)}
            </span>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="glass-input resize-none p-2.5 text-[12.5px]"
            />
          </label>

          {errorMessage && (
            <p className="text-[12px]" style={{ color: DesignTokens.negative(isDark) }}>
              {errorMessage}
            </p>
          )}
        </div>

        <div
          className="mt-4 flex items-center justify-between pt-4"
          style={{ borderTop: `1px solid ${DesignTokens.divider(isDark)}` }}
        >
          <div className="text-[13px] font-semibold tabular-nums">
            <span style={{ color: DesignTokens.secondaryText(isDark) }}>
              {t({ ru: 'Чистая прибыль сета', uk: 'Чистий прибуток сету', en: 'Net Profit' }, lang)}:{' '}
            </span>
            <span
              style={{
                color:
                  netIncome >= 0
                    ? DesignTokens.positive(isDark)
                    : DesignTokens.negative(isDark),
              }}
            >
              {currencyString(netIncome, currency)}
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
              {t({ ru: 'Сохранить', uk: 'Зберегти', en: 'Save' }, lang)}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
