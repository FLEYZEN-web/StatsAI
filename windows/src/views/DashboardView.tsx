import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Pencil, Plus, PlusCircle, Sparkles } from 'lucide-react';
import {
  AnimatedCurrencyText,
  AnimatedIntText,
  AnimatedPercentText,
} from '../components/AnimatedNumber';
import { IncomeDonutChart } from '../components/charts/IncomeDonutChart';
import { MonthlyBarChart } from '../components/charts/MonthlyBarChart';
import { GlassCard } from '../components/GlassCard';
import { MetricCard } from '../components/MetricCard';
import { SymbolIcon } from '../components/SymbolIcon';
import { useAppStore } from '../context/AppStoreContext';
import { getDealNetProfit, getDealRoi } from '../domain/calculations';
import {
  computeDashboardMetrics,
  getAvailablePeriods,
  periodKey,
  periodLabel,
  type BottomTableTab,
  type StatsPeriodFilter,
} from '../domain/dashboardAnalytics';
import {
  currencyString,
  editableNumberString,
  parseNonNegativeDouble,
  shortDateString,
  signedCurrencyString,
} from '../domain/formatters';
import { getSalePlatformLabel, t } from '../domain/l10n';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { DesignTokens, hexOrRgbWithAlpha } from '../styles/tokens';

export interface DashboardViewProps {
  onAddStream: () => void;
  onAddFirstDeal: () => void;
}

const KPI_GRID_CLASSES: Record<number, string> = {
  2: 'grid-cols-1 sm:grid-cols-2',
  3: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3',
  4: 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-4',
};

const BOTTOM_TABS: readonly BottomTableTab[] = ['monthly', 'topResale', 'recent'];

export function DashboardView({ onAddStream, onAddFirstDeal }: DashboardViewProps) {
  const { db, isDark, currency, lang, updatePreferences, loadDemoProfile } = useAppStore();
  const reduceMotion = useReducedMotion();

  const [selectedPeriod, setSelectedPeriod] = useState<StatsPeriodFilter>(() => ({
    kind: 'year',
    year: new Date().getFullYear(),
  }));
  const [selectedBottomTab, setSelectedBottomTab] = useState<BottomTableTab>('monthly');
  const [hoveredMonthId, setHoveredMonthId] = useState<string | null>(null);
  const [isEditingGoal, setIsEditingGoal] = useState(false);
  const [goalEditText, setGoalEditText] = useState('');
  const [goalBarRevealed, setGoalBarRevealed] = useState(reduceMotion);

  const availablePeriods = useMemo(() => getAvailablePeriods(db), [db]);
  const metrics = useMemo(
    () => computeDashboardMetrics(db, selectedPeriod),
    [db, selectedPeriod]
  );

  const revealKey = `${periodKey(selectedPeriod)}-${db.deals.length}-${db.incomeStreams.length}-${db.customEntries.length}-${db.itEntries.length}-${db.djEntries.length}-${db.waiterEntries.length}-${db.sideJobs.length}`;

  useEffect(() => {
    if (reduceMotion) {
      setGoalBarRevealed(true);
      return;
    }
    setGoalBarRevealed(false);
    const raf = requestAnimationFrame(() => setGoalBarRevealed(true));
    return () => cancelAnimationFrame(raf);
  }, [revealKey, reduceMotion]);

  const activePeriodKey = periodKey(selectedPeriod);
  const kpiCols = Math.min(Math.max(2 + metrics.sortedStreams.length, 2), 4);
  const hoveredSummary = hoveredMonthId
    ? metrics.monthlySummaries.find((m) => m.id === hoveredMonthId) ?? null
    : null;
  const periodSum = metrics.monthlySummaries.reduce((sum, m) => sum + m.total, 0);

  const handleSaveGoal = () => {
    const val = parseNonNegativeDouble(goalEditText, false);
    if (val !== null) {
      void updatePreferences({ monthlyGoal: val });
    }
    setIsEditingGoal(false);
  };

  const tabLabel = (tab: BottomTableTab): string => {
    switch (tab) {
      case 'monthly':
        return t({ ru: 'По месяцам', uk: 'За місяцями', en: 'By Month' }, lang);
      case 'topResale':
        return t({ ru: 'Топ Resale', uk: 'Топ Resale', en: 'Top Resale' }, lang);
      case 'recent':
        return t({ ru: 'Последние', uk: 'Останні', en: 'Recent' }, lang);
    }
  };

  const primaryBtnBg = isDark ? DesignTokens.accent : '#0f1729';

  return (
    <div className="mx-auto flex max-w-[1280px] flex-col gap-4 p-6 pb-10">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1
            className="text-[26px] font-semibold tracking-tight leading-tight"
            style={{ color: DesignTokens.headerTitle(isDark) }}
          >
            {t({ ru: 'Финансы', uk: 'Фінанси', en: 'Finance' }, lang)}
          </h1>
          <p
            className="text-[12.5px]"
            style={{ color: DesignTokens.headerSubtitle(isDark) }}
          >
            {metrics.grandTotalSubtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Period Switcher */}
          <div
            className="inline-flex items-center gap-1 rounded-full p-1"
            style={{
              backgroundColor: isDark
                ? 'rgba(255, 255, 255, 0.08)'
                : 'rgba(255, 255, 255, 0.76)',
              border: `1px solid ${
                isDark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(255, 255, 255, 0.85)'
              }`,
            }}
          >
            {availablePeriods.map((period) => {
              const key = periodKey(period);
              const active = key === activePeriodKey;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSelectedPeriod(period)}
                  className="h-7 cursor-pointer rounded-full px-3 text-[12px] font-medium transition-colors"
                  style={{
                    backgroundColor: active ? primaryBtnBg : 'transparent',
                    color: active
                      ? '#ffffff'
                      : isDark
                        ? DesignTokens.secondaryText(true)
                        : '#0f1729',
                  }}
                >
                  {periodLabel(period, lang)}
                </button>
              );
            })}
          </div>

          {/* + Stream Button */}
          <button
            type="button"
            onClick={onAddStream}
            aria-label={t(
              {
                ru: 'Добавить новый источник дохода',
                uk: 'Додати нове джерело доходу',
                en: 'Add new income stream',
              },
              lang
            )}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-[12px] font-medium text-white transition-opacity hover:opacity-90"
            style={{ backgroundColor: primaryBtnBg }}
          >
            <Plus size={13} strokeWidth={2.5} />
            <span>{t({ ru: 'Источник', uk: 'Джерело', en: 'Stream' }, lang)}</span>
          </button>
        </div>
      </header>

      {/* Onboarding Card (empty DB) */}
      {metrics.isCompletelyEmpty && (
        <GlassCard>
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1">
              <h2
                className="text-[16px] font-semibold"
                style={{ color: DesignTokens.primaryText(isDark) }}
              >
                {t(
                  {
                    ru: 'Быстрый старт в ResaleAI',
                    uk: 'Швидкий старт у ResaleAI',
                    en: 'Quick Start with ResaleAI',
                  },
                  lang
                )}
              </h2>
              <p
                className="text-[12.5px]"
                style={{ color: DesignTokens.secondaryText(isDark) }}
              >
                {t(
                  {
                    ru: 'База сейчас пуста. Добавь первую сделку, подключи дополнительный источник дохода или загрузи демо-данные для просмотра аналитики.',
                    uk: 'База зараз порожня. Додай першу угоду, підключи додаткове джерело доходу або завантаж демо-дані для перегляду аналітики.',
                    en: 'Your workspace is clean. Add your first resale deal, connect a custom income stream, or load sample data to explore analytics.',
                  },
                  lang
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onAddFirstDeal}
                className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-full px-4 text-[12.5px] font-medium text-white transition-opacity hover:opacity-90"
                style={{ backgroundColor: primaryBtnBg }}
              >
                <PlusCircle size={14} />
                <span>
                  {t(
                    {
                      ru: 'Добавить первую сделку',
                      uk: 'Додати першу угоду',
                      en: 'Add First Deal',
                    },
                    lang
                  )}
                </span>
              </button>

              <button
                type="button"
                onClick={onAddStream}
                className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-full px-4 text-[12.5px] font-medium transition-opacity hover:opacity-85"
                style={{
                  backgroundColor: isDark
                    ? 'rgba(255, 255, 255, 0.10)'
                    : 'rgba(15, 23, 41, 0.07)',
                  color: DesignTokens.primaryText(isDark),
                }}
              >
                <Plus size={14} />
                <span>
                  {t(
                    {
                      ru: 'Подключить источник дохода',
                      uk: 'Підключити джерело доходу',
                      en: 'Add Income Stream',
                    },
                    lang
                  )}
                </span>
              </button>

              <button
                type="button"
                onClick={() => void loadDemoProfile()}
                className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-full px-4 text-[12.5px] font-medium transition-opacity hover:opacity-85"
                style={{
                  backgroundColor: hexOrRgbWithAlpha(
                    DesignTokens.accent,
                    isDark ? 0.16 : 0.1
                  ),
                  border: `1px solid ${hexOrRgbWithAlpha(DesignTokens.accent, 0.28)}`,
                  color: DesignTokens.primaryText(isDark),
                }}
              >
                <Sparkles size={14} style={{ color: DesignTokens.accent }} />
                <span>
                  {t(
                    {
                      ru: 'Загрузить демо-профиль',
                      uk: 'Завантажити демо-профіль',
                      en: 'Load Demo Profile',
                    },
                    lang
                  )}
                </span>
              </button>
            </div>
          </div>
        </GlassCard>
      )}

      {/* 1. Dynamic KPI Row */}
      <section className={`grid gap-4 ${KPI_GRID_CLASSES[kpiCols]}`}>
        <MetricCard
          title={t({ ru: 'Общий доход', uk: 'Загальний дохід', en: 'Total Income' }, lang)}
          value={currencyString(metrics.grandTotalIncome, currency)}
          subtitle={t(
            {
              ru: `Операций за период: ${metrics.totalOperationsCount}`,
              uk: `Операцій за період: ${metrics.totalOperationsCount}`,
              en: `Operations: ${metrics.totalOperationsCount}`,
            },
            lang
          )}
          symbol="chart.pie"
          trendIsPositive={metrics.grandTotalIncome >= 0}
          badgeText={periodLabel(selectedPeriod, lang)}
        />
        <MetricCard
          title={t(
            { ru: 'Resale (Флиппинг)', uk: 'Resale (Фліпінг)', en: 'Resale' },
            lang
          )}
          value={currencyString(metrics.resaleProfit, currency)}
          subtitle={`${t({ ru: 'В товаре', uk: 'У товарі', en: 'In stock' }, lang)}: ${currencyString(metrics.inStockCapital, currency)}`}
          symbol="macbook.and.iphone"
          trendIsPositive={metrics.resaleProfit >= 0}
          badgeText={`${Math.round(metrics.sharePercent(metrics.resaleProfit))}%`}
        />
        {metrics.sortedStreams.map((stream) => {
          const val = metrics.streamTotalsById[stream.id] ?? 0;
          return (
            <MetricCard
              key={stream.id}
              title={stream.name}
              value={currencyString(val, currency)}
              subtitle={metrics.streamSubtitlesById[stream.id] ?? ''}
              symbol={stream.icon}
              trendIsPositive={val >= 0}
              badgeText={`${Math.round(metrics.sharePercent(val))}%`}
            />
          );
        })}
      </section>

      {/* 2. Asymmetric 2-Column Analytics Row */}
      <section className="flex flex-col gap-4 lg:flex-row lg:items-stretch">
        <GlassCard className="min-w-0 flex-1">
          <div className="flex h-full flex-col gap-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex flex-col gap-1">
                <h2
                  className="text-[15px] font-semibold"
                  style={{ color: DesignTokens.primaryText(isDark) }}
                >
                  {t(
                    {
                      ru: 'Доходы по месяцам',
                      uk: 'Доходи за місяцями',
                      en: 'Income by Month',
                    },
                    lang
                  )}
                </h2>
                <div className="flex items-center gap-1.5 text-[12px]">
                  <span style={{ color: DesignTokens.mutedText(isDark) }}>
                    {t({ ru: 'Итого за', uk: 'Разом за', en: 'Total for' }, lang)}{' '}
                    {periodLabel(selectedPeriod, lang)}:
                  </span>
                  <AnimatedCurrencyText
                    amount={periodSum}
                    duration={0.85}
                    className="text-[12.5px] font-semibold"
                    style={{ color: DesignTokens.primaryText(isDark) }}
                  />
                </div>
              </div>

              {hoveredSummary && (
                <div
                  className="flex flex-col items-end gap-0.5 rounded-[10px] px-3 py-1.5"
                  style={{
                    backgroundColor: isDark
                      ? 'rgba(255, 255, 255, 0.08)'
                      : 'rgba(15, 23, 41, 0.05)',
                  }}
                >
                  <div className="flex items-center gap-2">
                    <span
                      className="text-[11.5px] font-medium"
                      style={{ color: DesignTokens.secondaryText(isDark) }}
                    >
                      {hoveredSummary.monthName}
                    </span>
                    <span
                      className="text-[12.5px] font-semibold tabular-nums"
                      style={{ color: DesignTokens.accent }}
                    >
                      {currencyString(hoveredSummary.total, currency)}
                    </span>
                  </div>
                  <div
                    className="flex flex-wrap justify-end gap-2 text-[10.5px] tabular-nums"
                    style={{ color: DesignTokens.mutedText(isDark) }}
                  >
                    {hoveredSummary.resale !== 0 && (
                      <span>Resale {currencyString(hoveredSummary.resale, currency)}</span>
                    )}
                    {metrics.sortedStreams.map((stream) => {
                      const val = hoveredSummary.streamTotals[stream.id] ?? 0;
                      if (val === 0) return null;
                      return (
                        <span key={stream.id}>
                          {stream.name} {currencyString(val, currency)}
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <MonthlyBarChart
              summaries={metrics.monthlySummaries}
              hoveredMonthId={hoveredMonthId}
              onHoverMonth={setHoveredMonthId}
              isDark={isDark}
              lang={lang}
              revealKey={revealKey}
            />
          </div>
        </GlassCard>

        <GlassCard className="w-full shrink-0 lg:w-[320px]">
          <div className="flex h-full flex-col justify-between gap-4">
            <div className="flex flex-col gap-1">
              <h2
                className="text-[15px] font-semibold"
                style={{ color: DesignTokens.primaryText(isDark) }}
              >
                {t(
                  {
                    ru: 'Структура доходов',
                    uk: 'Структура доходів',
                    en: 'Income Breakdown',
                  },
                  lang
                )}
              </h2>
              <span className="text-[12px]" style={{ color: DesignTokens.mutedText(isDark) }}>
                {t({ ru: 'Распределение за', uk: 'Розподіл за', en: 'Distribution for' }, lang)}{' '}
                {periodLabel(selectedPeriod, lang)}
              </span>
            </div>

            <IncomeDonutChart
              slices={metrics.donutSlices}
              resaleShare={metrics.resaleShare}
              currency={currency}
              isDark={isDark}
              lang={lang}
              revealKey={revealKey}
            />

            <div className="grid grid-cols-3 gap-2">
              <MiniStatTile label="Resale" isDark={isDark}>
                <AnimatedCurrencyText amount={metrics.resaleProfit} compact duration={0.85} />
              </MiniStatTile>
              <MiniStatTile
                label={t({ ru: 'Источники', uk: 'Джерела', en: 'Streams' }, lang)}
                isDark={isDark}
              >
                <AnimatedCurrencyText
                  amount={metrics.extraStreamsTotal}
                  compact
                  duration={0.85}
                />
              </MiniStatTile>
              <MiniStatTile
                label={t({ ru: 'Операций', uk: 'Операцій', en: 'Deals' }, lang)}
                isDark={isDark}
              >
                <AnimatedIntText count={metrics.totalOperationsCount} duration={0.75} />
              </MiniStatTile>
            </div>
          </div>
        </GlassCard>
      </section>

      {/* 3. Monthly Goal Progress Card */}
      <GlassCard>
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2
              className="text-[14.5px] font-semibold"
              style={{ color: DesignTokens.primaryText(isDark) }}
            >
              {t({ ru: 'Цель на', uk: 'Ціль на', en: 'Goal for' }, lang)}{' '}
              {metrics.monthlyGoalStats.monthName}
            </h2>

            {isEditingGoal ? (
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  inputMode="decimal"
                  value={goalEditText}
                  onChange={(e) => setGoalEditText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSaveGoal();
                    if (e.key === 'Escape') setIsEditingGoal(false);
                  }}
                  placeholder={t({ ru: 'Цель', uk: 'Ціль', en: 'Goal' }, lang)}
                  className="glass-input h-7 w-[108px] px-2 text-right text-[12px] tabular-nums"
                  autoFocus
                />
                <button
                  type="button"
                  onClick={handleSaveGoal}
                  className="cursor-pointer rounded-md px-2.5 py-1 text-[11.5px] font-medium text-white"
                  style={{ backgroundColor: DesignTokens.accent }}
                >
                  {t({ ru: 'Сохранить', uk: 'Зберегти', en: 'Save' }, lang)}
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setGoalEditText(editableNumberString(metrics.monthlyGoalStats.target));
                  setIsEditingGoal(true);
                }}
                aria-label={t(
                  {
                    ru: 'Изменить месячную цель',
                    uk: 'Змінити місячну ціль',
                    en: 'Edit monthly goal',
                  },
                  lang
                )}
                className="inline-flex cursor-pointer items-center gap-1.5 text-[12px] tabular-nums transition-opacity hover:opacity-80"
                style={{ color: DesignTokens.secondaryText(isDark) }}
              >
                <span>
                  {t({ ru: 'Цель', uk: 'Ціль', en: 'Target' }, lang)}:{' '}
                  {currencyString(metrics.monthlyGoalStats.target, currency)}
                </span>
                <Pencil size={11} style={{ color: DesignTokens.mutedText(isDark) }} />
              </button>
            )}
          </div>

          {/* Capsule Progress Bar */}
          <div
            className="relative h-4 w-full overflow-hidden rounded-full"
            style={{
              backgroundColor: isDark
                ? 'rgba(255, 255, 255, 0.10)'
                : 'rgba(15, 23, 41, 0.08)',
            }}
          >
            <div
              className="h-full rounded-full"
              style={{
                width: `${goalBarRevealed ? metrics.monthlyGoalStats.progress * 100 : 0}%`,
                backgroundColor:
                  metrics.monthlyGoalStats.progress >= 1
                    ? DesignTokens.positive(isDark)
                    : DesignTokens.accent,
                transition: reduceMotion
                  ? 'none'
                  : 'width 850ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            />
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <AnimatedPercentText
                percent={metrics.monthlyGoalStats.progress * 100}
                duration={0.75}
                className="text-[10.5px] font-semibold"
                style={{
                  color:
                    metrics.monthlyGoalStats.progress > 0.48
                      ? isDark && metrics.monthlyGoalStats.progress >= 1
                        ? '#0a171f'
                        : '#ffffff'
                      : DesignTokens.primaryText(isDark),
                }}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
            <div className="flex items-center gap-1.5">
              <span style={{ color: DesignTokens.mutedText(isDark) }}>
                {t({ ru: 'Заработано', uk: 'Зароблено', en: 'Earned' }, lang)}:
              </span>
              <AnimatedCurrencyText
                amount={metrics.monthlyGoalStats.earned}
                duration={0.85}
                className="text-[12.5px] font-semibold"
                style={{ color: DesignTokens.primaryText(isDark) }}
              />
            </div>

            <div className="flex items-center gap-2">
              <span style={{ color: DesignTokens.mutedText(isDark) }}>
                {t({ ru: 'Осталось', uk: 'Залишилось', en: 'Remaining' }, lang)}:
              </span>
              <AnimatedCurrencyText
                amount={metrics.monthlyGoalStats.remaining}
                duration={0.85}
                className="text-[12.5px] font-semibold"
                style={{
                  color:
                    metrics.monthlyGoalStats.remaining > 0
                      ? DesignTokens.warning(isDark)
                      : DesignTokens.positive(isDark),
                }}
              />
              <span
                className="text-[11.5px] tabular-nums"
                style={{ color: DesignTokens.mutedText(isDark) }}
              >
                • {metrics.monthlyGoalStats.daysLeft}{' '}
                {t({ ru: 'дн.', uk: 'дн.', en: 'd left' }, lang)}
              </span>
            </div>
          </div>
        </div>
      </GlassCard>

      {/* 4. Bottom Details Table Card */}
      <GlassCard>
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-col gap-1">
              <h2
                className="text-[15px] font-semibold"
                style={{ color: DesignTokens.primaryText(isDark) }}
              >
                {t(
                  {
                    ru: 'Детализация доходов',
                    uk: 'Деталізація доходів',
                    en: 'Income Details',
                  },
                  lang
                )}
              </h2>
              <span className="text-[12px]" style={{ color: DesignTokens.mutedText(isDark) }}>
                {t(
                  {
                    ru: 'Сводка по месяцам, лучшие сделки и последние поступления',
                    uk: 'Зведення за місяцями, найкращі угоди та останні надходження',
                    en: 'Monthly summary, top resale flips, and recent entries',
                  },
                  lang
                )}
              </span>
            </div>

            <div
              className="inline-flex items-center gap-1 rounded-full p-1"
              style={{
                backgroundColor: isDark
                  ? 'rgba(255, 255, 255, 0.06)'
                  : 'rgba(15, 23, 41, 0.05)',
              }}
            >
              {BOTTOM_TABS.map((tab) => {
                const active = selectedBottomTab === tab;
                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setSelectedBottomTab(tab)}
                    className="h-7 cursor-pointer rounded-full px-3 text-[11.5px] font-medium transition-colors"
                    style={{
                      backgroundColor: active ? primaryBtnBg : 'transparent',
                      color: active ? '#ffffff' : DesignTokens.secondaryText(isDark),
                    }}
                  >
                    {tabLabel(tab)}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="h-px w-full" style={{ backgroundColor: DesignTokens.divider(isDark) }} />

          {selectedBottomTab === 'monthly' && (
            <div className="overflow-x-auto">
              <div className="w-max min-w-full">
                <div
                  className="flex items-center pb-2 text-[11.5px] font-medium"
                  style={{ color: DesignTokens.mutedText(isDark) }}
                >
                  <div className="w-[100px] shrink-0">
                    {t({ ru: 'Месяц', uk: 'Місяць', en: 'Month' }, lang)}
                  </div>
                  <div className="w-[104px] shrink-0 text-right">Resale</div>
                  {metrics.sortedStreams.map((s) => (
                    <div key={s.id} className="w-[104px] shrink-0 truncate pl-2 text-right" title={s.name}>
                      {s.name}
                    </div>
                  ))}
                  <div className="flex-1" />
                  <div className="w-[108px] shrink-0 pl-2 text-right">
                    {t({ ru: 'Итого', uk: 'Разом', en: 'Total' }, lang)}
                  </div>
                  {currency !== 'USD' && db.preferences.usdRate > 0 && (
                    <div className="w-[86px] shrink-0 pl-2 text-right">USD (~)</div>
                  )}
                </div>

                {metrics.monthlySummaries.length === 0 ? (
                  <p
                    className="py-3 text-[12.5px]"
                    style={{ color: DesignTokens.mutedText(isDark) }}
                  >
                    {t(
                      {
                        ru: 'Нет записей за выбранный период',
                        uk: 'Немає записів за обраний період',
                        en: 'No entries for this period',
                      },
                      lang
                    )}
                  </p>
                ) : (
                  metrics.monthlySummaries.map((m) => (
                    <div key={m.id}>
                      <div className="flex items-center py-2.5 text-[12.5px]">
                        <div
                          className="w-[100px] shrink-0 text-[13px] font-medium whitespace-nowrap"
                          style={{ color: DesignTokens.primaryText(isDark) }}
                        >
                          {m.monthName}
                        </div>
                        <div
                          className="w-[104px] shrink-0 text-right tabular-nums whitespace-nowrap"
                          style={{
                            color:
                              m.resale < 0
                                ? DesignTokens.negative(isDark)
                                : m.resale > 0
                                  ? DesignTokens.primaryText(isDark)
                                  : DesignTokens.mutedText(isDark),
                          }}
                        >
                          {m.resale !== 0 ? currencyString(m.resale, currency) : '—'}
                        </div>
                        {metrics.sortedStreams.map((s) => {
                          const val = m.streamTotals[s.id] ?? 0;
                          return (
                            <div
                              key={s.id}
                              className="w-[104px] shrink-0 pl-2 text-right tabular-nums whitespace-nowrap"
                              style={{
                                color:
                                  val < 0
                                    ? DesignTokens.negative(isDark)
                                    : val > 0
                                      ? DesignTokens.primaryText(isDark)
                                      : DesignTokens.mutedText(isDark),
                              }}
                            >
                              {val !== 0 ? currencyString(val, currency) : '—'}
                            </div>
                          );
                        })}
                        <div className="flex-1" />
                        <div
                          className="w-[108px] shrink-0 pl-2 text-right text-[13px] font-semibold tabular-nums whitespace-nowrap"
                          style={{
                            color:
                              m.total < 0
                                ? DesignTokens.negative(isDark)
                                : DesignTokens.primaryText(isDark),
                          }}
                        >
                          {currencyString(m.total, currency)}
                        </div>
                        {currency !== 'USD' && db.preferences.usdRate > 0 && (
                          <div
                            className="w-[86px] shrink-0 pl-2 text-right text-[12px] font-medium tabular-nums whitespace-nowrap"
                            style={{ color: DesignTokens.secondaryText(isDark) }}
                          >
                            {currencyString(m.total / db.preferences.usdRate, 'USD')}
                          </div>
                        )}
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
                  ))
                )}
              </div>
            </div>
          )}

          {selectedBottomTab === 'topResale' &&
            (metrics.topResaleDeals.length === 0 ? (
              <p
                className="py-3 text-[12.5px]"
                style={{ color: DesignTokens.mutedText(isDark) }}
              >
                {t(
                  {
                    ru: 'Проданных сделок пока нет',
                    uk: 'Проданих угод поки немає',
                    en: 'No sold deals yet',
                  },
                  lang
                )}
              </p>
            ) : (
              <div className="flex flex-col">
                {metrics.topResaleDeals.map((deal) => {
                  const profit = getDealNetProfit(deal);
                  const roi = Math.round(getDealRoi(deal));
                  const posColor = DesignTokens.positive(isDark);
                  return (
                    <div key={deal.id}>
                      <div className="flex items-center gap-3 py-2.5">
                        <div
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
                          style={{
                            backgroundColor: hexOrRgbWithAlpha(
                              DesignTokens.accent,
                              isDark ? 0.16 : 0.1
                            ),
                            color: DesignTokens.accent,
                          }}
                        >
                          <SymbolIcon name="macbook.and.iphone" size={14} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div
                            className="truncate text-[13px] font-medium"
                            style={{ color: DesignTokens.primaryText(isDark) }}
                          >
                            {deal.title}
                          </div>
                          <div
                            className="truncate text-[11.5px]"
                            style={{ color: DesignTokens.mutedText(isDark) }}
                          >
                            {getSalePlatformLabel(deal.platform, lang)} •{' '}
                            {shortDateString(deal.sellDate ?? deal.buyDate, lang)}
                          </div>
                        </div>
                        <span
                          className="rounded-full px-2 py-1 text-[11px] font-medium tabular-nums whitespace-nowrap"
                          style={{
                            color: posColor,
                            backgroundColor: hexOrRgbWithAlpha(posColor, 0.12),
                          }}
                        >
                          ROI {roi}%
                        </span>
                        <div
                          className="w-[116px] shrink-0 text-right text-[13px] font-semibold tabular-nums"
                          style={{ color: DesignTokens.primaryText(isDark) }}
                        >
                          {signedCurrencyString(profit, currency)}
                        </div>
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
            ))}

          {selectedBottomTab === 'recent' &&
            (metrics.recentActivities.length === 0 ? (
              <p
                className="py-3 text-[12.5px]"
                style={{ color: DesignTokens.mutedText(isDark) }}
              >
                {t(
                  {
                    ru: 'Операций пока нет',
                    uk: 'Операцій поки немає',
                    en: 'No operations yet',
                  },
                  lang
                )}
              </p>
            ) : (
              <div className="flex flex-col">
                {metrics.recentActivities.map((item) => (
                  <div key={item.id}>
                    <div className="flex items-center gap-3 py-2.5">
                      <div
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
                        style={{
                          backgroundColor: isDark
                            ? 'rgba(255, 255, 255, 0.08)'
                            : 'rgba(15, 23, 41, 0.05)',
                          color: DesignTokens.secondaryText(isDark),
                        }}
                      >
                        <SymbolIcon name={item.icon} size={14} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div
                          className="truncate text-[13px] font-medium"
                          style={{ color: DesignTokens.primaryText(isDark) }}
                        >
                          {item.title}
                        </div>
                        <div
                          className="truncate text-[11.5px]"
                          style={{ color: DesignTokens.mutedText(isDark) }}
                        >
                          {item.subtitle} • {shortDateString(item.date, lang)}
                        </div>
                      </div>
                      <span
                        className="rounded-full px-2 py-1 text-[11px] font-medium whitespace-nowrap"
                        style={{
                          color: DesignTokens.secondaryText(isDark),
                          backgroundColor: isDark
                            ? 'rgba(255, 255, 255, 0.06)'
                            : 'rgba(15, 23, 41, 0.06)',
                        }}
                      >
                        {item.category}
                      </span>
                      <div
                        className="w-[116px] shrink-0 text-right text-[13px] font-semibold tabular-nums"
                        style={{ color: DesignTokens.primaryText(isDark) }}
                      >
                        {currencyString(item.amount, currency)}
                      </div>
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
                ))}
              </div>
            ))}
        </div>
      </GlassCard>
    </div>
  );
}

function MiniStatTile({
  label,
  isDark,
  children,
}: {
  label: string;
  isDark: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className="flex flex-col items-center gap-1 rounded-[10px] px-1 py-2.5 text-center"
      style={{
        backgroundColor: isDark
          ? 'rgba(255, 255, 255, 0.06)'
          : 'rgba(15, 23, 41, 0.04)',
      }}
    >
      <div
        className="max-w-full truncate text-[12.5px] font-semibold"
        style={{ color: DesignTokens.primaryText(isDark) }}
      >
        {children}
      </div>
      <div
        className="max-w-full truncate text-[10.5px]"
        style={{ color: DesignTokens.mutedText(isDark) }}
      >
        {label}
      </div>
    </div>
  );
}
