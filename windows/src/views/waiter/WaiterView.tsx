import { useEffect, useId, useMemo, useState } from 'react';
import { Inbox, Pencil, Plus, Trash2, Utensils, X } from 'lucide-react';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { GlassBadge } from '../../components/GlassBadge';
import { GlassCard } from '../../components/GlassCard';
import { MetricCard } from '../../components/MetricCard';
import { useAppStore } from '../../context/AppStoreContext';
import { getWaiterTotalEarnings } from '../../domain/calculations';
import { fromDateInputValue, toDateInputValue } from '../../domain/dealsFilter';
import {
  currencyString,
  editableNumberString,
  parseNonNegativeDouble,
  shortDateString,
} from '../../domain/formatters';
import { getFullMonth, t } from '../../domain/l10n';
import { CURRENCY_META, type WaiterEntry } from '../../domain/types';
import { DesignTokens } from '../../styles/tokens';

export function WaiterView() {
  const { db, isDark, currency, lang, deleteWaiterEntry } = useAppStore();

  const [selectedMonth, setSelectedMonth] = useState<number | null>(null);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [editingShift, setEditingShift] = useState<WaiterEntry | null>(null);
  const [shiftPendingDelete, setShiftPendingDelete] = useState<WaiterEntry | null>(null);

  const sortedShifts = useMemo(
    () =>
      [...db.waiterEntries].sort(
        (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
      ),
    [db.waiterEntries]
  );

  const filteredShifts = useMemo(() => {
    if (selectedMonth === null) return sortedShifts;
    return sortedShifts.filter((s) => new Date(s.date).getMonth() + 1 === selectedMonth);
  }, [sortedShifts, selectedMonth]);

  const totalEarnings = filteredShifts.reduce((sum, s) => sum + getWaiterTotalEarnings(s), 0);
  const totalTips = filteredShifts.reduce((sum, s) => sum + s.tips, 0);

  const primaryBtnBg = isDark ? DesignTokens.accent : '#0f1729';

  return (
    <div className="mx-auto flex max-w-[1160px] flex-col gap-4 p-6 pb-10">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1
            className="text-[26px] font-semibold tracking-tight leading-tight"
            style={{ color: DesignTokens.headerTitle(isDark) }}
          >
            {t({ ru: 'Официант (Фицом)', uk: 'Офіціант (Фіцом)', en: 'Waiter Shifts' }, lang)}
          </h1>
          <p className="text-[12.5px]" style={{ color: DesignTokens.headerSubtitle(isDark) }}>
            {t(
              {
                ru: 'Учёт рабочих смен, чаевых и премий',
                uk: 'Облік робочих змін, чайових та премій',
                en: 'Track shifts, tips, and bonuses',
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
          <span>{t({ ru: 'Добавить смену', uk: 'Додати зміну', en: 'Add Shift' }, lang)}</span>
        </button>
      </header>

      {/* KPIs */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <MetricCard
          title={t({ ru: 'Общий заработок', uk: 'Загальний заробіток', en: 'Total Earnings' }, lang)}
          value={currencyString(totalEarnings, currency)}
          subtitle={t(
            { ru: 'Ставка + Чай + Премии', uk: 'Ставка + Чай + Премії', en: 'Base + Tips + Bonus' },
            lang
          )}
          symbol="tray.fill"
          trendIsPositive
        />
        <MetricCard
          title={t({ ru: 'Чаевые', uk: 'Чайові', en: 'Tips' }, lang)}
          value={currencyString(totalTips, currency)}
          subtitle={t({ ru: 'Зафиксированный чай', uk: 'Зафіксовані чайові', en: 'Logged tips' }, lang)}
          symbol="banknote"
        />
        <MetricCard
          title={t({ ru: 'Смен отработано', uk: 'Змін відпрацьовано', en: 'Shifts Worked' }, lang)}
          value={String(filteredShifts.length)}
          subtitle={t(
            { ru: 'За выбранный период', uk: 'За обраний період', en: 'Selected period' },
            lang
          )}
          symbol="calendar.badge.checkmark"
        />
      </section>

      {/* Month Filter */}
      <GlassCard cornerRadius={14} padding={14}>
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span
              className="text-[12.5px] font-medium"
              style={{ color: DesignTokens.secondaryText(isDark) }}
            >
              {t({ ru: 'Месяц', uk: 'Місяць', en: 'Month' }, lang)}
            </span>
            <select
              aria-label={t({ ru: 'Фильтр месяца', uk: 'Фільтр місяця', en: 'Month Filter' }, lang)}
              value={selectedMonth === null ? 'all' : String(selectedMonth)}
              onChange={(e) =>
                setSelectedMonth(e.target.value === 'all' ? null : Number(e.target.value))
              }
              className="glass-input h-9 min-w-[180px] px-2.5 text-[12.5px]"
            >
              <option value="all">
                {t({ ru: 'Все месяцы', uk: 'Усі місяці', en: 'All months' }, lang)}
              </option>
              {Array.from({ length: 12 }, (_, i) => i + 1).map((month) => (
                <option key={month} value={month}>
                  {getFullMonth(month, lang)} ({String(month).padStart(2, '0')})
                </option>
              ))}
            </select>
          </div>
        </div>
      </GlassCard>

      {/* Shifts List */}
      {filteredShifts.length === 0 ? (
        <GlassCard cornerRadius={14} padding={32}>
          <div className="flex flex-col items-center justify-center gap-2 text-center">
            <Inbox size={32} style={{ color: DesignTokens.mutedText(isDark) }} />
            <p
              className="text-[15px] font-semibold"
              style={{ color: DesignTokens.primaryText(isDark) }}
            >
              {t({ ru: 'Нет записей смен', uk: 'Немає записів змін', en: 'No shifts yet' }, lang)}
            </p>
            <p className="text-[12px]" style={{ color: DesignTokens.mutedText(isDark) }}>
              {t(
                {
                  ru: 'Добавляйте смены официанта, фиксируйте ставку и чай.',
                  uk: 'Додавайте зміни офіціанта, фіксуйте ставку та чай.',
                  en: 'Add waiter shifts with base pay, tips, and bonuses.',
                },
                lang
              )}
            </p>
          </div>
        </GlassCard>
      ) : (
        <div className="flex flex-col gap-2.5">
          {filteredShifts.map((shift) => (
            <GlassCard key={shift.id} cornerRadius={14} padding={14}>
              <div className="flex items-center gap-3.5">
                <div
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
                  style={{
                    backgroundColor: isDark
                      ? 'rgba(255, 255, 255, 0.08)'
                      : 'rgba(15, 23, 41, 0.07)',
                    color: DesignTokens.primaryText(isDark),
                  }}
                >
                  <Utensils size={16} />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="text-[14px] font-semibold"
                      style={{ color: DesignTokens.primaryText(isDark) }}
                    >
                      {shortDateString(shift.date, lang)}
                    </span>
                    <GlassBadge
                      label={t({ ru: 'Отработано', uk: 'Відпрацьовано', en: 'Completed' }, lang)}
                      symbol="checkmark.circle.fill"
                      color="rgb(77, 217, 140)"
                      tinted
                      isDark={isDark}
                    />
                    {shift.venue.length > 0 && (
                      <span
                        className="text-[12px]"
                        style={{ color: DesignTokens.mutedText(isDark) }}
                      >
                        • {shift.venue}
                      </span>
                    )}
                  </div>

                  <div
                    className="mt-1 flex flex-wrap items-center gap-2.5 text-[11.5px] tabular-nums"
                    style={{ color: DesignTokens.secondaryText(isDark) }}
                  >
                    <span>
                      {t({ ru: 'Ставка', uk: 'Ставка', en: 'Base' }, lang)}:{' '}
                      {currencyString(shift.shiftBasePay, currency)}
                    </span>
                    {shift.tips > 0 && (
                      <span
                        className="font-medium"
                        style={{ color: DesignTokens.primaryText(isDark) }}
                      >
                        {t({ ru: 'Чай', uk: 'Чай', en: 'Tips' }, lang)}: +
                        {currencyString(shift.tips, currency)}
                      </span>
                    )}
                    {shift.bonus > 0 && (
                      <span className="font-medium">
                        {t({ ru: 'Премия', uk: 'Премія', en: 'Bonus' }, lang)}: +
                        {currencyString(shift.bonus, currency)}
                      </span>
                    )}
                    {shift.notes.length > 0 && (
                      <span style={{ color: DesignTokens.mutedText(isDark) }}>
                        • {shift.notes}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-col items-end gap-1.5">
                  <span
                    className="text-[16px] font-bold tabular-nums"
                    style={{ color: DesignTokens.primaryText(isDark) }}
                  >
                    {currencyString(getWaiterTotalEarnings(shift), currency)}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setEditingShift(shift)}
                      aria-label={t(
                        { ru: 'Редактировать смену', uk: 'Редагувати зміну', en: 'Edit shift' },
                        lang
                      )}
                      className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full hover:bg-black/10 dark:hover:bg-white/10"
                      style={{ color: DesignTokens.secondaryText(isDark) }}
                    >
                      <Pencil size={12} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setShiftPendingDelete(shift)}
                      aria-label={t(
                        { ru: 'Удалить смену', uk: 'Видалити зміну', en: 'Delete shift' },
                        lang
                      )}
                      className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full hover:bg-black/10 dark:hover:bg-white/10"
                      style={{ color: DesignTokens.negative(isDark) }}
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
              </div>
            </GlassCard>
          ))}
        </div>
      )}

      <WaiterFormModal
        open={isAddOpen || editingShift !== null}
        shift={editingShift}
        onClose={() => {
          setIsAddOpen(false);
          setEditingShift(null);
        }}
      />

      <ConfirmDialog
        open={shiftPendingDelete !== null}
        isDark={isDark}
        destructive
        title={t({ ru: 'Удалить смену?', uk: 'Видалити зміну?', en: 'Delete Shift?' }, lang)}
        message={
          shiftPendingDelete
            ? t(
                {
                  ru: `Смена от ${shortDateString(shiftPendingDelete.date, lang)} будет удалена.`,
                  uk: `Зміну від ${shortDateString(shiftPendingDelete.date, lang)} буде видалено.`,
                  en: `Shift on ${shortDateString(shiftPendingDelete.date, lang)} will be deleted.`,
                },
                lang
              )
            : ''
        }
        cancelLabel={t({ ru: 'Отмена', uk: 'Скасувати', en: 'Cancel' }, lang)}
        confirmLabel={t({ ru: 'Удалить', uk: 'Видалити', en: 'Delete' }, lang)}
        onCancel={() => setShiftPendingDelete(null)}
        onConfirm={() => {
          if (shiftPendingDelete) {
            void deleteWaiterEntry(shiftPendingDelete.id).catch(() => undefined);
          }
          setShiftPendingDelete(null);
        }}
      />
    </div>
  );
}

function WaiterFormModal({
  open,
  shift,
  onClose,
}: {
  open: boolean;
  shift: WaiterEntry | null;
  onClose: () => void;
}) {
  const { isDark, currency, lang, upsertWaiterEntry } = useAppStore();
  const titleId = useId();
  const isEditing = shift !== null;
  const symbol = CURRENCY_META[currency].symbol;

  const [dateStr, setDateStr] = useState(() => toDateInputValue(new Date()));
  const [venue, setVenue] = useState('');
  const [basePayText, setBasePayText] = useState('1100');
  const [tipsText, setTipsText] = useState('');
  const [bonusText, setBonusText] = useState('');
  const [totalReportedText, setTotalReportedText] = useState('');
  const [notes, setNotes] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (shift) {
      setDateStr(toDateInputValue(shift.date));
      setVenue(shift.venue);
      setBasePayText(editableNumberString(shift.shiftBasePay));
      setTipsText(editableNumberString(shift.tips));
      setBonusText(editableNumberString(shift.bonus));
      setTotalReportedText(
        shift.totalReported !== null && shift.totalReported > 0
          ? editableNumberString(shift.totalReported)
          : ''
      );
      setNotes(shift.notes);
    } else {
      setDateStr(toDateInputValue(new Date()));
      setVenue(t({ ru: 'Ресторан', uk: 'Ресторан', en: 'Restaurant' }, lang));
      setBasePayText('1100');
      setTipsText('');
      setBonusText('');
      setTotalReportedText('');
      setNotes('');
    }
    setErrorMessage(null);
    setSubmitting(false);
  }, [open, shift, lang]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const base = parseNonNegativeDouble(basePayText) ?? 0;
  const tips = parseNonNegativeDouble(tipsText) ?? 0;
  const bonus = parseNonNegativeDouble(bonusText) ?? 0;
  const rep = parseNonNegativeDouble(totalReportedText) ?? 0;
  const totalCalc = rep > 0 ? rep : base + tips + bonus;

  const handleSave = async () => {
    if (submitting) return;
    const parsedBase = parseNonNegativeDouble(basePayText);
    const parsedTips = parseNonNegativeDouble(tipsText);
    const parsedBonus = parseNonNegativeDouble(bonusText);
    const parsedRep = parseNonNegativeDouble(totalReportedText);

    if (
      parsedBase === null ||
      parsedTips === null ||
      parsedBonus === null ||
      parsedRep === null
    ) {
      setErrorMessage(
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

    const nextShift: WaiterEntry = {
      id: shift ? shift.id : crypto.randomUUID().toUpperCase(),
      date: fromDateInputValue(dateStr),
      shiftBasePay: parsedBase,
      tips: parsedTips,
      bonus: parsedBonus,
      totalReported: parsedRep > 0 ? parsedRep : null,
      venue: venue.trim(),
      notes: notes.trim(),
    };

    setSubmitting(true);
    setErrorMessage(null);
    try {
      await upsertWaiterEntry(nextShift);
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
              ? t({ ru: 'Редактировать смену', uk: 'Редагувати зміну', en: 'Edit Shift' }, lang)
              : t({ ru: 'Новая смена', uk: 'Нова зміна', en: 'New Shift' }, lang)}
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
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1">
              <span className="text-[11.5px]" style={{ color: DesignTokens.secondaryText(isDark) }}>
                {t({ ru: 'Дата смены', uk: 'Дата зміни', en: 'Shift Date' }, lang)}
              </span>
              <input
                type="date"
                value={dateStr}
                onChange={(e) => setDateStr(e.target.value)}
                className="glass-input h-9 px-3 text-[13px]"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[11.5px]" style={{ color: DesignTokens.secondaryText(isDark) }}>
                {t({ ru: 'Заведение / Банкет', uk: 'Заклад / Банкет', en: 'Venue / Event' }, lang)}
              </span>
              <input
                type="text"
                value={venue}
                onChange={(e) => setVenue(e.target.value)}
                className="glass-input h-9 px-3 text-[13px]"
              />
            </label>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <label className="flex flex-col gap-1">
              <span className="text-[11px]" style={{ color: DesignTokens.secondaryText(isDark) }}>
                {t({ ru: 'Ставка', uk: 'Ставка', en: 'Base' }, lang)} ({symbol})
              </span>
              <input
                type="text"
                inputMode="decimal"
                value={basePayText}
                onChange={(e) => setBasePayText(e.target.value)}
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
                {t({ ru: 'Премия', uk: 'Премія', en: 'Bonus' }, lang)} ({symbol})
              </span>
              <input
                type="text"
                inputMode="decimal"
                value={bonusText}
                onChange={(e) => setBonusText(e.target.value)}
                placeholder="0"
                className="glass-input h-9 px-2.5 text-[13px] tabular-nums"
              />
            </label>
          </div>

          <label className="flex flex-col gap-1">
            <span className="text-[11.5px]" style={{ color: DesignTokens.secondaryText(isDark) }}>
              {t(
                {
                  ru: 'Фиксированный итог (если отличается)',
                  uk: 'Фіксований підсумок (якщо відрізняється)',
                  en: 'Fixed total override (optional)',
                },
                lang
              )}
            </span>
            <input
              type="text"
              inputMode="decimal"
              value={totalReportedText}
              onChange={(e) => setTotalReportedText(e.target.value)}
              placeholder={t({ ru: 'Авторасчёт', uk: 'Авторозрахунок', en: 'Auto' }, lang)}
              className="glass-input h-9 px-3 text-[13px] tabular-nums"
            />
          </label>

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
          className="mt-4 flex items-center justify-between pt-4"
          style={{ borderTop: `1px solid ${DesignTokens.divider(isDark)}` }}
        >
          <div
            className="text-[13px] font-semibold tabular-nums"
            style={{ color: DesignTokens.primaryText(isDark) }}
          >
            {t({ ru: 'Итого', uk: 'Разом', en: 'Total' }, lang)}:{' '}
            <span style={{ color: DesignTokens.accent }}>
              {currencyString(totalCalc, currency)}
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
              disabled={submitting}
              onClick={() => void handleSave()}
              className="cursor-pointer rounded-[9px] px-4 py-2 text-[12.5px] font-semibold text-white hover:opacity-90 disabled:opacity-55"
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
