import { useMemo, useState } from 'react';
import { Mic, Music, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { GlassBadge } from '../../components/GlassBadge';
import { GlassCard } from '../../components/GlassCard';
import { MetricCard } from '../../components/MetricCard';
import { useAppStore } from '../../context/AppStoreContext';
import { getDJEntryNetIncome, isDJEntryCompleted } from '../../domain/calculations';
import { currencyString, shortDateString } from '../../domain/formatters';
import {
  formatDuration,
  formatSetCount,
  getDJEntryTypeLabel,
  getDJStatusLabel,
  t,
} from '../../domain/l10n';
import { DJ_ENTRY_TYPE_VALUES, type DJEntry, type DJEntryType } from '../../domain/types';
import { DesignTokens, DJ_STATUS_STYLE } from '../../styles/tokens';
import { DJEntryFormModal } from './DJEntryFormModal';

export function DJView() {
  const { db, isDark, currency, lang, deleteDJEntry } = useAppStore();

  const [searchText, setSearchText] = useState('');
  const [selectedFilter, setSelectedFilter] = useState<DJEntryType | 'all'>('all');
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<DJEntry | null>(null);
  const [entryPendingDelete, setEntryPendingDelete] = useState<DJEntry | null>(null);

  const sortedEntries = useMemo(
    () =>
      [...db.djEntries].sort(
        (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
      ),
    [db.djEntries]
  );

  const filteredEntries = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return sortedEntries.filter((entry) => {
      const matchesType = selectedFilter === 'all' || entry.type === selectedFilter;
      const matchesSearch =
        q.length === 0 ||
        entry.title.toLowerCase().includes(q) ||
        entry.venueOrPlatform.toLowerCase().includes(q) ||
        entry.genre.toLowerCase().includes(q) ||
        entry.notes.toLowerCase().includes(q);
      return matchesType && matchesSearch;
    });
  }, [sortedEntries, selectedFilter, searchText]);

  const totalEarned = sortedEntries
    .filter(isDJEntryCompleted)
    .reduce((sum, e) => sum + getDJEntryNetIncome(e), 0);
  const totalTips = sortedEntries.reduce((sum, e) => sum + e.tips, 0);
  const totalMinutes = sortedEntries
    .filter(isDJEntryCompleted)
    .reduce((sum, e) => sum + e.durationMinutes, 0);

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
            Event DJ
          </h1>
          <p className="text-[12.5px]" style={{ color: DesignTokens.headerSubtitle(isDark) }}>
            {t(
              {
                ru: 'Календарь заказов, отработанные часы и оплата',
                uk: 'Календар замовлень, відпрацьовані години та оплата',
                en: 'Gigs calendar, hours played, and fees',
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
          <span>{t({ ru: 'Добавить сет', uk: 'Додати сет', en: 'Add Set' }, lang)}</span>
        </button>
      </header>

      {/* KPIs */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <MetricCard
          title={t({ ru: 'Доход с сетов', uk: 'Дохід із сетів', en: 'Sets Income' }, lang)}
          value={currencyString(totalEarned, currency)}
          subtitle={t({ ru: 'Оплата + Чай', uk: 'Оплата + Чай', en: 'Fee + Tips' }, lang)}
          symbol="sparkles"
          trendIsPositive={totalEarned >= 0}
        />
        <MetricCard
          title={t({ ru: 'Чаевые', uk: 'Чайові', en: 'Tips' }, lang)}
          value={currencyString(totalTips, currency)}
          subtitle={t(
            { ru: 'Зафиксировано от гостей', uk: 'Зафіксовано від гостей', en: 'Logged from guests' },
            lang
          )}
          symbol="banknote"
        />
        <MetricCard
          title={t({ ru: 'Отыграно времени', uk: 'Відіграно часу', en: 'Hours Played' }, lang)}
          value={formatDuration(totalMinutes, lang)}
          subtitle={formatSetCount(sortedEntries.length, lang)}
          symbol="headphones"
        />
      </section>

      {/* Controls */}
      <GlassCard cornerRadius={14} padding={14}>
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[200px] flex-1">
            <Search
              size={14}
              className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2"
              style={{ color: DesignTokens.mutedText(isDark) }}
            />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder={t(
                {
                  ru: 'Поиск по трекам, клубам, заметкам…',
                  uk: 'Пошук за треками, клубами, нотатками…',
                  en: 'Search sets, venues, genres…',
                },
                lang
              )}
              className="glass-input h-9 w-full pr-3 pl-9 text-[12.5px]"
            />
          </div>

          <select
            aria-label={t(
              { ru: 'Фильтр категории DJ', uk: 'Фільтр категорії DJ', en: 'DJ Category Filter' },
              lang
            )}
            value={selectedFilter}
            onChange={(e) => setSelectedFilter(e.target.value as DJEntryType | 'all')}
            className="glass-input h-9 min-w-[172px] px-2.5 text-[12.5px]"
          >
            <option value="all">
              {t({ ru: 'Все категории', uk: 'Усі категорії', en: 'All categories' }, lang)}
            </option>
            {DJ_ENTRY_TYPE_VALUES.map((item) => (
              <option key={item} value={item}>
                {getDJEntryTypeLabel(item, lang)}
              </option>
            ))}
          </select>
        </div>
      </GlassCard>

      {/* List */}
      {filteredEntries.length === 0 ? (
        <GlassCard cornerRadius={14} padding={32}>
          <div className="flex flex-col items-center justify-center gap-2 text-center">
            <Mic size={32} style={{ color: DesignTokens.mutedText(isDark) }} />
            <p
              className="text-[15px] font-semibold"
              style={{ color: DesignTokens.primaryText(isDark) }}
            >
              {t(
                {
                  ru: 'Нет записей в Event DJ',
                  uk: 'Немає записів у Event DJ',
                  en: 'No Event DJ entries yet',
                },
                lang
              )}
            </p>
            <p className="text-[12px]" style={{ color: DesignTokens.mutedText(isDark) }}>
              {t(
                {
                  ru: 'Добавляйте сеты и выступления.',
                  uk: 'Додавайте сети та виступи.',
                  en: 'Add your DJ sets and performances.',
                },
                lang
              )}
            </p>
          </div>
        </GlassCard>
      ) : (
        <div className="flex flex-col gap-2.5">
          {filteredEntries.map((entry) => {
            const stStyle = DJ_STATUS_STYLE[entry.status];
            return (
              <GlassCard key={entry.id} cornerRadius={14} padding={14}>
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
                    <Music size={16} />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="text-[14px] font-semibold"
                        style={{ color: DesignTokens.primaryText(isDark) }}
                      >
                        {entry.title}
                      </span>
                      <GlassBadge
                        label={getDJStatusLabel(entry.status, lang)}
                        symbol={stStyle.symbol}
                        color={stStyle.color}
                        tinted
                        isDark={isDark}
                      />
                      {entry.venueOrPlatform.length > 0 && (
                        <span
                          className="text-[12px]"
                          style={{ color: DesignTokens.mutedText(isDark) }}
                        >
                          • {entry.venueOrPlatform}
                        </span>
                      )}
                    </div>

                    <div
                      className="mt-1 flex flex-wrap items-center gap-2 text-[11.5px]"
                      style={{ color: DesignTokens.secondaryText(isDark) }}
                    >
                      <span
                        className="rounded-full px-2 py-0.5 text-[11px] font-medium"
                        style={{
                          backgroundColor: isDark
                            ? 'rgba(255, 255, 255, 0.08)'
                            : 'rgba(15, 23, 41, 0.07)',
                        }}
                      >
                        {shortDateString(entry.date, lang)}
                      </span>
                      {entry.workingHours.length > 0 && <span>{entry.workingHours}</span>}
                      <span>• {formatDuration(entry.durationMinutes, lang)}</span>
                      {entry.tips > 0 && (
                        <span
                          className="font-medium"
                          style={{ color: DesignTokens.primaryText(isDark) }}
                        >
                          • {t({ ru: 'Чай', uk: 'Чай', en: 'Tips' }, lang)}: +
                          {currencyString(entry.tips, currency)}
                        </span>
                      )}
                      {entry.notes.length > 0 && (
                        <span
                          className="truncate"
                          style={{ color: DesignTokens.mutedText(isDark) }}
                        >
                          • {entry.notes}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-1.5">
                    <span
                      className="text-[16px] font-bold tabular-nums"
                      style={{ color: DesignTokens.primaryText(isDark) }}
                    >
                      {currencyString(getDJEntryNetIncome(entry), currency)}
                    </span>
                    <div className="flex items-center gap-1.5">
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
                        className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full hover:bg-black/10 dark:hover:bg-white/10"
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
                        className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full hover:bg-black/10 dark:hover:bg-white/10"
                        style={{ color: DesignTokens.negative(isDark) }}
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                </div>
              </GlassCard>
            );
          })}
        </div>
      )}

      <DJEntryFormModal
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
            void deleteDJEntry(entryPendingDelete.id).catch(() => undefined);
          }
          setEntryPendingDelete(null);
        }}
      />
    </div>
  );
}
