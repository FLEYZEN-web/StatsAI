import { useMemo, useState } from 'react';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { GlassCard } from '../../components/GlassCard';
import { MetricCard } from '../../components/MetricCard';
import { SymbolIcon } from '../../components/SymbolIcon';
import { useAppStore } from '../../context/AppStoreContext';
import { getCustomEntryNetIncome } from '../../domain/calculations';
import { currencyString, shortDateString } from '../../domain/formatters';
import { t } from '../../domain/l10n';
import type { CustomIncomeEntry, IncomeStream } from '../../domain/types';
import { DesignTokens, hexOrRgbWithAlpha } from '../../styles/tokens';
import { CustomIncomeEntryFormModal } from './CustomIncomeEntryFormModal';

export function CustomStreamView({ stream }: { stream: IncomeStream }) {
  const { db, isDark, currency, lang, deleteCustomEntry } = useAppStore();

  const [searchText, setSearchText] = useState('');
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<CustomIncomeEntry | null>(null);
  const [entryPendingDelete, setEntryPendingDelete] = useState<CustomIncomeEntry | null>(null);

  const entries = useMemo(
    () =>
      db.customEntries
        .filter((e) => e.streamID === stream.id)
        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()),
    [db.customEntries, stream.id]
  );

  const filteredEntries = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    if (!q) return entries;
    return entries.filter(
      (e) =>
        e.title.toLowerCase().includes(q) ||
        e.clientOrVenue.toLowerCase().includes(q) ||
        e.notes.toLowerCase().includes(q)
    );
  }, [entries, searchText]);

  const paidEntries = entries.filter((e) => e.isPaid);
  const unpaidEntries = entries.filter((e) => !e.isPaid);
  const totalPaidIncome = paidEntries.reduce((sum, e) => sum + getCustomEntryNetIncome(e), 0);
  const pendingIncome = unpaidEntries.reduce((sum, e) => sum + getCustomEntryNetIncome(e), 0);
  const averageIncome = paidEntries.length > 0 ? totalPaidIncome / paidEntries.length : 0;

  const primaryBtnBg = isDark ? DesignTokens.accent : '#0f1729';

  return (
    <div className="mx-auto flex max-w-[1160px] flex-col gap-4 p-6 pb-10">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2.5">
            <SymbolIcon
              name={stream.icon}
              size={22}
              style={{ color: DesignTokens.headerTitle(isDark) }}
            />
            <h1
              className="text-[26px] font-semibold tracking-tight leading-tight"
              style={{ color: DesignTokens.headerTitle(isDark) }}
            >
              {stream.name}
            </h1>
          </div>
          <p className="text-[12.5px]" style={{ color: DesignTokens.headerSubtitle(isDark) }}>
            {t(
              {
                ru: 'Пользовательский источник дохода',
                uk: 'Користувацьке джерело доходу',
                en: 'Custom Income Stream',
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
          <span>{t({ ru: 'Добавить запись', uk: 'Додати запис', en: 'Add Entry' }, lang)}</span>
        </button>
      </header>

      {/* 3 KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <MetricCard
          title={t({ ru: 'Всего заработано', uk: 'Усього зароблено', en: 'Total Earned' }, lang)}
          value={currencyString(totalPaidIncome, currency)}
          subtitle={t(
            {
              ru: `Оплаченных записей: ${paidEntries.length}`,
              uk: `Оплачених записів: ${paidEntries.length}`,
              en: `Paid entries: ${paidEntries.length}`,
            },
            lang
          )}
          symbol={stream.icon}
          trendIsPositive
        />
        <MetricCard
          title={t({ ru: 'Средний доход', uk: 'Середній дохід', en: 'Average Income' }, lang)}
          value={currencyString(averageIncome, currency)}
          subtitle={t({ ru: 'За одну запись', uk: 'За один запис', en: 'Per entry' }, lang)}
          symbol="chart.bar"
          trendIsPositive
        />
        <MetricCard
          title={t({ ru: 'Ожидается оплата', uk: 'Очікується оплата', en: 'Pending Payment' }, lang)}
          value={currencyString(pendingIncome, currency)}
          subtitle={t(
            {
              ru: `Не оплачено: ${unpaidEntries.length}`,
              uk: `Не оплачено: ${unpaidEntries.length}`,
              en: `Unpaid: ${unpaidEntries.length}`,
            },
            lang
          )}
          symbol="clock"
          trendIsPositive={pendingIncome === 0}
        />
      </div>

      {/* Entries List Card */}
      <GlassCard>
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2
              className="text-[15px] font-semibold"
              style={{ color: DesignTokens.primaryText(isDark) }}
            >
              {t({ ru: 'Записи', uk: 'Записи', en: 'Entries' }, lang)} ({filteredEntries.length})
            </h2>

            <div className="relative w-[220px]">
              <Search
                size={13}
                className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2"
                style={{ color: DesignTokens.mutedText(isDark) }}
              />
              <input
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder={t({ ru: 'Поиск…', uk: 'Пошук…', en: 'Search…' }, lang)}
                className="glass-input h-8 w-full pr-3 pl-8 text-[12.5px]"
              />
            </div>
          </div>

          <div className="h-px w-full" style={{ backgroundColor: DesignTokens.divider(isDark) }} />

          {filteredEntries.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 py-10 text-center">
              <SymbolIcon
                name={stream.icon}
                size={24}
                style={{ color: DesignTokens.mutedText(isDark) }}
              />
              <p
                className="text-[13px] font-medium"
                style={{ color: DesignTokens.secondaryText(isDark) }}
              >
                {entries.length === 0
                  ? t(
                      {
                        ru: `Пока нет записей в «${stream.name}»`,
                        uk: `Поки немає записів у «${stream.name}»`,
                        en: `No entries in “${stream.name}” yet`,
                      },
                      lang
                    )
                  : t({ ru: 'Ничего не найдено', uk: 'Нічого не знайдено', en: 'Nothing found' }, lang)}
              </p>
              {entries.length === 0 && (
                <p className="text-[12px]" style={{ color: DesignTokens.mutedText(isDark) }}>
                  {t(
                    {
                      ru: 'Нажми «Добавить запись», чтобы начать учёт доходов',
                      uk: 'Натисни «Додати запис», щоб почати облік доходів',
                      en: 'Click “Add Entry” to start tracking income',
                    },
                    lang
                  )}
                </p>
              )}
            </div>
          ) : (
            <div className="flex flex-col">
              {filteredEntries.map((entry) => {
                const net = getCustomEntryNetIncome(entry);
                const warnColor = DesignTokens.warning(isDark);
                return (
                  <div key={entry.id}>
                    <div className="flex items-center gap-3 py-2.5">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span
                            className="truncate text-[13px] font-medium"
                            style={{ color: DesignTokens.primaryText(isDark) }}
                          >
                            {entry.title}
                          </span>
                          {!entry.isPaid && (
                            <span
                              className="rounded-full px-2 py-0.5 text-[10.5px] font-medium whitespace-nowrap"
                              style={{
                                color: warnColor,
                                backgroundColor: hexOrRgbWithAlpha(warnColor, 0.14),
                              }}
                            >
                              {t({ ru: 'Не оплачено', uk: 'Не оплачено', en: 'Unpaid' }, lang)}
                            </span>
                          )}
                        </div>
                        <div
                          className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11.5px]"
                          style={{ color: DesignTokens.mutedText(isDark) }}
                        >
                          <span>{shortDateString(entry.date, lang)}</span>
                          {entry.clientOrVenue.length > 0 && (
                            <span>• {entry.clientOrVenue}</span>
                          )}
                          {entry.workingHours.length > 0 && <span>• {entry.workingHours}</span>}
                          {entry.notes.length > 0 && (
                            <span className="truncate">• {entry.notes}</span>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-col items-end">
                        <span
                          className="text-[13.5px] font-semibold tabular-nums"
                          style={{
                            color: entry.isPaid
                              ? DesignTokens.primaryText(isDark)
                              : warnColor,
                          }}
                        >
                          {currencyString(net, currency)}
                        </span>
                        {(entry.tipsOrBonus > 0 || entry.expenses > 0) && (
                          <span
                            className="text-[10.5px] tabular-nums whitespace-nowrap"
                            style={{ color: DesignTokens.mutedText(isDark) }}
                          >
                            +{currencyString(entry.tipsOrBonus, currency)} / −
                            {currencyString(entry.expenses, currency)}
                          </span>
                        )}
                      </div>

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
                        className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg hover:bg-black/10 dark:hover:bg-white/10"
                        style={{ color: DesignTokens.secondaryText(isDark) }}
                      >
                        <Pencil size={13} />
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
                        className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg hover:bg-black/10 dark:hover:bg-white/10"
                        style={{ color: DesignTokens.negative(isDark) }}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                    <div
                      className="h-px w-full"
                      style={{
                        backgroundColor: isDark
                          ? 'rgba(255, 255, 255, 0.06)'
                          : 'rgba(15, 23, 41, 0.06)',
                      }}
                    />
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </GlassCard>

      <CustomIncomeEntryFormModal
        open={isAddOpen || editingEntry !== null}
        streamId={stream.id}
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
        title={t({ ru: 'Удалить запись?', uk: 'Видалити запис?', en: 'Delete Entry?' }, lang)}
        message={
          entryPendingDelete
            ? t(
                {
                  ru: `Запись «${entryPendingDelete.title}» будет удалена без возможности восстановления.`,
                  uk: `Запис «${entryPendingDelete.title}» буде видалено без можливості відновлення.`,
                  en: `Entry “${entryPendingDelete.title}” will be permanently deleted.`,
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
            void deleteCustomEntry(entryPendingDelete.id).catch(() => undefined);
          }
          setEntryPendingDelete(null);
        }}
      />
    </div>
  );
}
