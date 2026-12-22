import { useEffect, useId, useMemo, useState } from 'react';
import { Pencil, Plus, Trash2, Wrench, X } from 'lucide-react';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { GlassBadge } from '../../components/GlassBadge';
import { GlassCard } from '../../components/GlassCard';
import { MetricCard } from '../../components/MetricCard';
import { useAppStore } from '../../context/AppStoreContext';
import { fromDateInputValue, toDateInputValue } from '../../domain/dealsFilter';
import {
  currencyString,
  editableNumberString,
  parseNonNegativeDouble,
  shortDateString,
} from '../../domain/formatters';
import { t } from '../../domain/l10n';
import { CURRENCY_META, type SideJobEntry } from '../../domain/types';
import { DesignTokens } from '../../styles/tokens';

export function SideJobsView() {
  const { db, isDark, currency, lang, deleteSideJob, toggleSideJobPaid } = useAppStore();

  const [isAddOpen, setIsAddOpen] = useState(false);
  const [editingJob, setEditingJob] = useState<SideJobEntry | null>(null);
  const [jobPendingDelete, setJobPendingDelete] = useState<SideJobEntry | null>(null);

  const sortedJobs = useMemo(
    () =>
      [...db.sideJobs].sort(
        (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
      ),
    [db.sideJobs]
  );

  const paidJobs = sortedJobs.filter((j) => j.isPaid);
  const totalEarned = paidJobs.reduce((sum, j) => sum + j.pay, 0);
  const pendingTotal = sortedJobs
    .filter((j) => !j.isPaid)
    .reduce((sum, j) => sum + j.pay, 0);
  const avgCheck = paidJobs.length > 0 ? totalEarned / paidJobs.length : 0;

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
            {t({ ru: 'Доп. заработок', uk: 'Дод. заробіток', en: 'Side Jobs' }, lang)}
          </h1>
          <p className="text-[12.5px]" style={{ color: DesignTokens.headerSubtitle(isDark) }}>
            {t(
              {
                ru: 'Монтаж, демонтаж, технические задания и учебные работы',
                uk: 'Монтаж, демонтаж, технічні завдання та навчальні роботи',
                en: 'Gigs, setups, tasks, and one-off jobs',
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
          <span>
            {t({ ru: 'Добавить подработку', uk: 'Додати підробіток', en: 'Add Side Job' }, lang)}
          </span>
        </button>
      </header>

      {/* KPIs */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <MetricCard
          title={t({ ru: 'Доп. заработок', uk: 'Дод. заробіток', en: 'Side Income' }, lang)}
          value={currencyString(totalEarned, currency)}
          subtitle={
            pendingTotal > 0
              ? `${t({ ru: 'Ожидает', uk: 'Очікує', en: 'Pending' }, lang)}: ${currencyString(pendingTotal, currency)}`
              : t({ ru: 'Оплаченные задачи', uk: 'Оплачені задачі', en: 'Paid jobs' }, lang)
          }
          symbol="wrench.and.screwdriver"
          trendIsPositive
        />
        <MetricCard
          title={t({ ru: 'Всего задач', uk: 'Усього задач', en: 'Total Jobs' }, lang)}
          value={String(sortedJobs.length)}
          subtitle={t(
            { ru: 'Выполненных подработок', uk: 'Виконаних підробітків', en: 'Logged jobs' },
            lang
          )}
          symbol="checkmark.circle"
        />
        <MetricCard
          title={t({ ru: 'Средний чек', uk: 'Середній чек', en: 'Average Pay' }, lang)}
          value={currencyString(avgCheck, currency)}
          subtitle={t(
            { ru: 'За оплаченную задачу', uk: 'За оплачену задачу', en: 'Per paid job' },
            lang
          )}
          symbol="chart.line.uptrend.xyaxis"
        />
      </section>

      {/* List */}
      {sortedJobs.length === 0 ? (
        <GlassCard cornerRadius={14} padding={32}>
          <div className="flex flex-col items-center justify-center gap-2 text-center">
            <Wrench size={32} style={{ color: DesignTokens.mutedText(isDark) }} />
            <p
              className="text-[15px] font-semibold"
              style={{ color: DesignTokens.primaryText(isDark) }}
            >
              {t(
                {
                  ru: 'Нет записей подработок',
                  uk: 'Немає записів підробітків',
                  en: 'No side jobs yet',
                },
                lang
              )}
            </p>
            <p className="text-[12px]" style={{ color: DesignTokens.mutedText(isDark) }}>
              {t(
                {
                  ru: 'Фиксируйте монтажи, демонтажи и разовые заказы.',
                  uk: 'Фіксуйте монтажі, демонтажі та разові замовлення.',
                  en: 'Track one-off gigs and tasks.',
                },
                lang
              )}
            </p>
          </div>
        </GlassCard>
      ) : (
        <div className="flex flex-col gap-2.5">
          {sortedJobs.map((job) => (
            <GlassCard key={job.id} cornerRadius={14} padding={14}>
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
                  <Wrench size={16} />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="text-[14px] font-semibold"
                      style={{ color: DesignTokens.primaryText(isDark) }}
                    >
                      {job.title}
                    </span>
                    <button
                      type="button"
                      onClick={() => void toggleSideJobPaid(job.id).catch(() => undefined)}
                      title={
                        job.isPaid
                          ? t(
                              {
                                ru: 'Нажмите, чтобы отметить как неоплачено',
                                uk: 'Натисніть, щоб позначити як неоплачено',
                                en: 'Click to mark unpaid',
                              },
                              lang
                            )
                          : t(
                              {
                                ru: 'Нажмите, чтобы отметить как оплачено',
                                uk: 'Натисніть, щоб позначити як оплачено',
                                en: 'Click to mark paid',
                              },
                              lang
                            )
                      }
                      className="cursor-pointer transition-opacity hover:opacity-80"
                    >
                      <GlassBadge
                        label={
                          job.isPaid
                            ? t({ ru: 'Оплачено', uk: 'Оплачено', en: 'Paid' }, lang)
                            : t({ ru: 'Ожидает оплаты', uk: 'Очікує оплати', en: 'Pending' }, lang)
                        }
                        symbol={job.isPaid ? 'checkmark.seal.fill' : 'clock.fill'}
                        color={
                          job.isPaid
                            ? DesignTokens.positive(isDark)
                            : DesignTokens.warning(isDark)
                        }
                        tinted
                        isDark={isDark}
                      />
                    </button>
                    <span
                      className="text-[12px]"
                      style={{ color: DesignTokens.mutedText(isDark) }}
                    >
                      • {shortDateString(job.date, lang)}
                    </span>
                  </div>

                  {job.workingHours.length > 0 && (
                    <div
                      className="mt-1 text-[11.5px]"
                      style={{ color: DesignTokens.secondaryText(isDark) }}
                    >
                      {t({ ru: 'Время', uk: 'Час', en: 'Hours' }, lang)}: {job.workingHours}
                    </div>
                  )}
                  {job.notes.length > 0 && (
                    <div
                      className="mt-0.5 text-[11.5px]"
                      style={{ color: DesignTokens.mutedText(isDark) }}
                    >
                      {job.notes}
                    </div>
                  )}
                </div>

                <div className="flex flex-col items-end gap-1.5">
                  <span
                    className="text-[16px] font-bold tabular-nums"
                    style={{ color: DesignTokens.primaryText(isDark) }}
                  >
                    {currencyString(job.pay, currency)}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setEditingJob(job)}
                      aria-label={t(
                        {
                          ru: `Редактировать ${job.title}`,
                          uk: `Редагувати ${job.title}`,
                          en: `Edit ${job.title}`,
                        },
                        lang
                      )}
                      className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full hover:bg-black/10 dark:hover:bg-white/10"
                      style={{ color: DesignTokens.secondaryText(isDark) }}
                    >
                      <Pencil size={12} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setJobPendingDelete(job)}
                      aria-label={t(
                        {
                          ru: `Удалить ${job.title}`,
                          uk: `Видалити ${job.title}`,
                          en: `Delete ${job.title}`,
                        },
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

      <SideJobFormModal
        open={isAddOpen || editingJob !== null}
        job={editingJob}
        onClose={() => {
          setIsAddOpen(false);
          setEditingJob(null);
        }}
      />

      <ConfirmDialog
        open={jobPendingDelete !== null}
        isDark={isDark}
        destructive
        title={t({ ru: 'Удалить подработку?', uk: 'Видалити підробіток?', en: 'Delete Side Job?' }, lang)}
        message={
          jobPendingDelete
            ? t(
                {
                  ru: `Запись «${jobPendingDelete.title}» будет удалена без возможности восстановления.`,
                  uk: `Запис «${jobPendingDelete.title}» буде видалено без можливості відновлення.`,
                  en: `Entry “${jobPendingDelete.title}” will be permanently deleted.`,
                },
                lang
              )
            : ''
        }
        cancelLabel={t({ ru: 'Отмена', uk: 'Скасувати', en: 'Cancel' }, lang)}
        confirmLabel={t({ ru: 'Удалить', uk: 'Видалити', en: 'Delete' }, lang)}
        onCancel={() => setJobPendingDelete(null)}
        onConfirm={() => {
          if (jobPendingDelete) {
            void deleteSideJob(jobPendingDelete.id).catch(() => undefined);
          }
          setJobPendingDelete(null);
        }}
      />
    </div>
  );
}

function SideJobFormModal({
  open,
  job,
  onClose,
}: {
  open: boolean;
  job: SideJobEntry | null;
  onClose: () => void;
}) {
  const { isDark, currency, lang, upsertSideJob } = useAppStore();
  const titleId = useId();
  const isEditing = job !== null;
  const symbol = CURRENCY_META[currency].symbol;

  const [title, setTitle] = useState('');
  const [dateStr, setDateStr] = useState(() => toDateInputValue(new Date()));
  const [workingHours, setWorkingHours] = useState('');
  const [payText, setPayText] = useState('');
  const [isPaid, setIsPaid] = useState(true);
  const [notes, setNotes] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (job) {
      setTitle(job.title);
      setDateStr(toDateInputValue(job.date));
      setWorkingHours(job.workingHours);
      setPayText(editableNumberString(job.pay));
      setIsPaid(job.isPaid);
      setNotes(job.notes);
    } else {
      setTitle('');
      setDateStr(toDateInputValue(new Date()));
      setWorkingHours('');
      setPayText('');
      setIsPaid(true);
      setNotes('');
    }
    setErrorMessage(null);
    setSubmitting(false);
  }, [open, job]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleSave = async () => {
    const trimmedTitle = title.trim();
    if (!trimmedTitle || submitting) return;

    const parsedPay = parseNonNegativeDouble(payText);
    if (parsedPay === null) {
      setErrorMessage(
        t(
          {
            ru: 'Сумма оплаты должна быть корректным неотрицательным числом.',
            uk: 'Сума оплати має бути коректним невід’ємним числом.',
            en: 'Payment amount must be a valid non-negative number.',
          },
          lang
        )
      );
      return;
    }

    const nextJob: SideJobEntry = {
      id: job ? job.id : crypto.randomUUID().toUpperCase(),
      date: fromDateInputValue(dateStr),
      title: trimmedTitle,
      workingHours: workingHours.trim(),
      pay: parsedPay,
      isPaid,
      notes: notes.trim(),
    };

    setSubmitting(true);
    setErrorMessage(null);
    try {
      await upsertSideJob(nextJob);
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
              ? t({ ru: 'Редактировать', uk: 'Редагувати', en: 'Edit Side Job' }, lang)
              : t({ ru: 'Новая подработка', uk: 'Новий підробіток', en: 'New Side Job' }, lang)}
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
              {t({ ru: 'Название (напр. Монтаж, Демонтаж)', uk: 'Назва (напр. Монтаж, Демонтаж)', en: 'Title' }, lang)}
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
                {t({ ru: 'Дата', uk: 'Дата', en: 'Date' }, lang)}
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
                {t({ ru: 'Время работы', uk: 'Час роботи', en: 'Working Hours' }, lang)}
              </span>
              <input
                type="text"
                value={workingHours}
                onChange={(e) => setWorkingHours(e.target.value)}
                placeholder="14:00 - 16:00"
                className="glass-input h-9 px-3 text-[13px]"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1">
              <span className="text-[11.5px]" style={{ color: DesignTokens.secondaryText(isDark) }}>
                {t({ ru: 'Сумма оплаты', uk: 'Сума оплати', en: 'Amount' }, lang)} ({symbol})
              </span>
              <input
                type="text"
                inputMode="decimal"
                value={payText}
                onChange={(e) => setPayText(e.target.value)}
                placeholder="0"
                className="glass-input h-9 px-3 text-[13px] tabular-nums"
              />
            </label>
            <div className="flex items-end pb-1.5">
              <label className="inline-flex cursor-pointer items-center gap-2 text-[13px] font-medium">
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
              {t({ ru: 'Заметки / Описание', uk: 'Нотатки / Опис', en: 'Notes / Description' }, lang)}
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
          className="mt-4 flex items-center justify-end gap-2 pt-4"
          style={{ borderTop: `1px solid ${DesignTokens.divider(isDark)}` }}
        >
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
  );
}
