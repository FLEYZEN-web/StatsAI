import {
  ArrowLeftRight,
  LayoutGrid,
  Moon,
  Plus,
  Settings,
  Sun,
  Trash2,
} from 'lucide-react';
import { useAppStore } from '../context/AppStoreContext';
import { getDealTotalCost } from '../domain/calculations';
import { t } from '../domain/l10n';
import type { IncomeStream } from '../domain/types';
import { DesignTokens, hexOrRgbWithAlpha } from '../styles/tokens';
import { AnimatedCurrencyText } from './AnimatedNumber';
import { SymbolIcon } from './SymbolIcon';

export type NavSelection =
  | { kind: 'dashboard' }
  | { kind: 'resale' }
  | { kind: 'stream'; streamId: string }
  | { kind: 'settings' };

export interface SidebarProps {
  selection: NavSelection;
  onSelect: (next: NavSelection) => void;
  onAddStreamClick: () => void;
  onRequestDeleteStream: (stream: IncomeStream) => void;
}

export function Sidebar({
  selection,
  onSelect,
  onAddStreamClick,
  onRequestDeleteStream,
}: SidebarProps) {
  const { db, isDark, lang, updatePreferences } = useAppStore();

  const sortedStreams = [...db.incomeStreams].sort((a, b) => a.sortOrder - b.sortOrder);

  const getEntryCount = (stream: IncomeStream): number => {
    switch (stream.template) {
      case 'it':
        return db.itEntries.length;
      case 'dj':
        return db.djEntries.length;
      case 'waiter':
        return db.waiterEntries.length;
      case 'sideJobs':
        return db.sideJobs.length;
      case 'custom':
        return db.customEntries.filter((e) => e.streamID === stream.id).length;
    }
  };

  const inStockCapital = db.deals
    .filter((d) => d.status === 'В наличии')
    .reduce((sum, d) => sum + getDealTotalCost(d), 0);

  const isSelected = (kind: NavSelection['kind'], streamId?: string): boolean => {
    if (selection.kind !== kind) return false;
    if (kind === 'stream' && selection.kind === 'stream') {
      return selection.streamId === streamId;
    }
    return true;
  };

  const rowBg = (active: boolean): string => {
    if (!active) return 'transparent';
    return hexOrRgbWithAlpha(DesignTokens.accent, isDark ? 0.22 : 0.14);
  };

  return (
    <aside className="glass-sidebar flex h-full w-[248px] shrink-0 flex-col">
      {/* App Header */}
      <div className="flex items-center gap-3 px-4 pt-5 pb-3">
        <div
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] text-white shadow-sm"
          style={{ backgroundColor: DesignTokens.accent }}
        >
          <LayoutGrid size={15} strokeWidth={2.2} />
        </div>
        <div className="min-w-0">
          <div
            className="text-[14px] font-semibold leading-tight"
            style={{ color: DesignTokens.primaryText(isDark) }}
          >
            ResaleAI
          </div>
          <div
            className="text-[11px] leading-tight"
            style={{ color: DesignTokens.mutedText(isDark) }}
          >
            {t({ ru: 'Учёт доходов', uk: 'Облік доходів', en: 'Income Tracker' }, lang)}
          </div>
        </div>
      </div>

      {/* Scrollable Nav Lists */}
      <nav className="flex-1 overflow-y-auto px-3 py-2">
        <div className="mb-1.5 px-2.5 text-[11px] font-medium" style={{ color: DesignTokens.mutedText(isDark) }}>
          {t({ ru: 'Основное', uk: 'Основне', en: 'Main' }, lang)}
        </div>
        <div className="flex flex-col gap-0.5">
          <button
            type="button"
            onClick={() => onSelect({ kind: 'dashboard' })}
            className="flex h-9 w-full cursor-pointer items-center gap-2 rounded-[10px] px-2.5 text-left transition-colors"
            style={{ backgroundColor: rowBg(isSelected('dashboard')) }}
          >
            <span
              className="flex w-5 justify-center"
              style={{
                color: isSelected('dashboard')
                  ? DesignTokens.accent
                  : DesignTokens.secondaryText(isDark),
              }}
            >
              <SymbolIcon name="chart.pie" size={14} />
            </span>
            <span
              className="flex-1 truncate text-[13px] font-medium"
              style={{
                color: isSelected('dashboard')
                  ? DesignTokens.accent
                  : DesignTokens.primaryText(isDark),
              }}
            >
              {t({ ru: 'Финансы', uk: 'Фінанси', en: 'Finance' }, lang)}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onSelect({ kind: 'resale' })}
            className="flex h-9 w-full cursor-pointer items-center gap-2 rounded-[10px] px-2.5 text-left transition-colors"
            style={{ backgroundColor: rowBg(isSelected('resale')) }}
          >
            <span
              className="flex w-5 justify-center"
              style={{
                color: isSelected('resale')
                  ? DesignTokens.accent
                  : DesignTokens.secondaryText(isDark),
              }}
            >
              <SymbolIcon name="macbook.and.iphone" size={14} />
            </span>
            <span
              className="flex-1 truncate text-[13px] font-medium"
              style={{
                color: isSelected('resale')
                  ? DesignTokens.accent
                  : DesignTokens.primaryText(isDark),
              }}
            >
              Resale
            </span>
            {db.deals.length > 0 && (
              <span
                className="font-mono text-[11px] font-medium tabular-nums"
                style={{ color: DesignTokens.mutedText(isDark) }}
              >
                {db.deals.length}
              </span>
            )}
          </button>
        </div>

        {sortedStreams.length > 0 && (
          <div className="mt-5">
            <div
              className="mb-1.5 px-2.5 text-[11px] font-medium"
              style={{ color: DesignTokens.mutedText(isDark) }}
            >
              {t({ ru: 'Источники дохода', uk: 'Джерела доходу', en: 'Income Streams' }, lang)}
            </div>
            <div className="flex flex-col gap-0.5">
              {sortedStreams.map((stream) => {
                const active = isSelected('stream', stream.id);
                const count = getEntryCount(stream);
                return (
                  <div
                    key={stream.id}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      onRequestDeleteStream(stream);
                    }}
                    className="group flex h-9 items-center gap-2 rounded-[10px] px-2.5 transition-colors"
                    style={{ backgroundColor: rowBg(active) }}
                  >
                    <button
                      type="button"
                      onClick={() => onSelect({ kind: 'stream', streamId: stream.id })}
                      className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left"
                    >
                      <span
                        className="flex w-5 shrink-0 justify-center"
                        style={{
                          color: active
                            ? DesignTokens.accent
                            : DesignTokens.secondaryText(isDark),
                        }}
                      >
                        <SymbolIcon name={stream.icon} size={14} />
                      </span>
                      <span
                        className="flex-1 truncate text-[13px] font-medium"
                        style={{
                          color: active
                            ? DesignTokens.accent
                            : DesignTokens.primaryText(isDark),
                        }}
                      >
                        {stream.name}
                      </span>
                      {count > 0 && (
                        <span
                          className="font-mono text-[11px] font-medium tabular-nums"
                          style={{ color: DesignTokens.mutedText(isDark) }}
                        >
                          {count}
                        </span>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => onRequestDeleteStream(stream)}
                      aria-label={t(
                        {
                          ru: `Удалить раздел ${stream.name}`,
                          uk: `Видалити розділ ${stream.name}`,
                          en: `Delete stream ${stream.name}`,
                        },
                        lang
                      )}
                      className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-md opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 focus-visible:opacity-100 hover:bg-black/10 dark:hover:bg-white/10"
                      style={{ color: DesignTokens.negative(isDark) }}
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </nav>

      {/* Add Stream & Settings Buttons */}
      <div className="flex flex-col gap-1 px-3 pb-2">
        <button
          type="button"
          onClick={onAddStreamClick}
          aria-label={t(
            {
              ru: 'Добавить новый источник дохода',
              uk: 'Додати нове джерело доходу',
              en: 'Add new income stream',
            },
            lang
          )}
          className="flex h-9 w-full cursor-pointer items-center gap-2 rounded-[10px] px-3 text-left transition-opacity hover:opacity-90"
          style={{
            backgroundColor: hexOrRgbWithAlpha(DesignTokens.accent, isDark ? 0.16 : 0.10),
            border: `1px solid ${hexOrRgbWithAlpha(DesignTokens.accent, 0.24)}`,
          }}
        >
          <span className="flex w-5 justify-center" style={{ color: DesignTokens.accent }}>
            <Plus size={14} strokeWidth={2.4} />
          </span>
          <span
            className="text-[12.5px] font-medium"
            style={{ color: DesignTokens.primaryText(isDark) }}
          >
            {t({ ru: 'Добавить источник', uk: 'Додати джерело', en: 'Add Stream' }, lang)}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onSelect({ kind: 'settings' })}
          aria-label={t(
            {
              ru: 'Открыть настройки',
              uk: 'Відкрити налаштування',
              en: 'Open Settings',
            },
            lang
          )}
          className="flex h-9 w-full cursor-pointer items-center gap-2 rounded-[10px] px-3 text-left transition-colors"
          style={{
            backgroundColor: isSelected('settings')
              ? hexOrRgbWithAlpha(DesignTokens.accent, 0.14)
              : 'transparent',
          }}
        >
          <span
            className="flex w-5 justify-center"
            style={{
              color: isSelected('settings')
                ? DesignTokens.accent
                : DesignTokens.secondaryText(isDark),
            }}
          >
            <Settings size={14} />
          </span>
          <span
            className="text-[12.5px] font-medium"
            style={{
              color: isSelected('settings')
                ? DesignTokens.accent
                : DesignTokens.primaryText(isDark),
            }}
          >
            {t({ ru: 'Настройки', uk: 'Налаштування', en: 'Settings' }, lang)}
          </span>
        </button>
      </div>

      {/* Footer: Theme Toggle & Inventory Capital */}
      <div className="flex flex-col gap-3 pt-1">
        <div className="h-px w-full" style={{ backgroundColor: DesignTokens.divider(isDark) }} />

        <div className="px-3">
          <button
            type="button"
            onClick={() => void updatePreferences({ isDarkMode: !isDark })}
            aria-label={t(
              {
                ru: 'Переключить тему оформления',
                uk: 'Перемкнути тему оформлення',
                en: 'Toggle theme',
              },
              lang
            )}
            className="flex h-9 w-full cursor-pointer items-center gap-2 rounded-[10px] px-3 transition-colors"
            style={{
              backgroundColor: isDark
                ? 'rgba(255, 255, 255, 0.06)'
                : 'rgba(15, 23, 41, 0.05)',
            }}
          >
            <span
              className="flex w-5 justify-center"
              style={{ color: DesignTokens.secondaryText(isDark) }}
            >
              {isDark ? <Moon size={14} /> : <Sun size={14} />}
            </span>
            <span
              className="flex-1 text-left text-[12.5px] font-medium"
              style={{ color: DesignTokens.primaryText(isDark) }}
            >
              {isDark
                ? t({ ru: 'Тёмная тема', uk: 'Темна тема', en: 'Dark Mode' }, lang)
                : t({ ru: 'Светлая тема', uk: 'Світла тема', en: 'Light Mode' }, lang)}
            </span>
            <ArrowLeftRight size={11} style={{ color: DesignTokens.mutedText(isDark) }} />
          </button>
        </div>

        <div className="px-4 pb-4">
          <div className="text-[11px]" style={{ color: DesignTokens.mutedText(isDark) }}>
            {t(
              {
                ru: 'Капитал в товаре',
                uk: 'Капітал у товарі',
                en: 'Inventory Capital',
              },
              lang
            )}
          </div>
          <AnimatedCurrencyText
            amount={inStockCapital}
            duration={0.8}
            className="text-[15px] font-semibold"
            style={{ color: DesignTokens.primaryText(isDark) }}
          />
        </div>
      </div>
    </aside>
  );
}
