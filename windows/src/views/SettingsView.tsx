import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Banknote,
  CheckCircle2,
  FileDown,
  FileUp,
  Globe,
  HardDrive,
  Info,
  Moon,
  RefreshCw,
  SlidersHorizontal,
  Sun,
  Table,
  Target,
  Trash2,
} from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { GlassCard } from '../components/GlassCard';
import { SegmentedControl } from '../components/SegmentedControl';
import { useAppStore } from '../context/AppStoreContext';
import { editableNumberString, parseNonNegativeDouble } from '../domain/formatters';
import { t } from '../domain/l10n';
import {
  APP_BUILD,
  APP_CURRENCY_VALUES,
  APP_LANGUAGE_VALUES,
  APP_VERSION,
  CURRENCY_META,
  LANGUAGE_META,
  type AppCurrency,
  type AppLanguage,
} from '../domain/types';
import {
  buildBackupPayload,
  buildCsvExport,
  encodeBackupPayload,
} from '../services/profileTransfer';
import {
  isElectronRuntime,
  pickAndReadJsonProfile,
  saveExportFile,
} from '../services/storage';
import { DesignTokens, hexOrRgbWithAlpha } from '../styles/tokens';

interface StatusBanner {
  message: string;
  isError: boolean;
}

export function SettingsView() {
  const {
    db,
    isDark,
    currency,
    lang,
    updatePreferences,
    importProfileFromJson,
    resetAllData,
  } = useAppStore();

  const [goalText, setGoalText] = useState(() =>
    editableNumberString(db.preferences.monthlyGoal)
  );
  const [usdRateText, setUsdRateText] = useState(() =>
    editableNumberString(db.preferences.usdRate, 4)
  );
  const [goalHint, setGoalHint] = useState<string | null>(null);
  const [rateHint, setRateHint] = useState<string | null>(null);
  const [status, setStatus] = useState<StatusBanner | null>(null);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [runtimeVersion, setRuntimeVersion] = useState(APP_VERSION);

  const goalTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rateTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let active = true;
    if (window.resaleAPI?.getAppInfo) {
      void window.resaleAPI
        .getAppInfo()
        .then((info) => {
          if (active && info.version) setRuntimeVersion(info.version);
        })
        .catch(() => undefined);
    }
    return () => {
      active = false;
      if (goalTimerRef.current) clearTimeout(goalTimerRef.current);
      if (rateTimerRef.current) clearTimeout(rateTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const parsed = parseNonNegativeDouble(goalText, false);
    if (parsed !== db.preferences.monthlyGoal) {
      setGoalText(editableNumberString(db.preferences.monthlyGoal));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db.preferences.monthlyGoal]);

  useEffect(() => {
    const parsed = parseNonNegativeDouble(usdRateText, false);
    if (parsed !== db.preferences.usdRate) {
      setUsdRateText(editableNumberString(db.preferences.usdRate, 4));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db.preferences.usdRate]);

  const showStatus = (message: string, isError: boolean) => {
    setStatus({ message, isError });
  };

  const handleExportCsv = async () => {
    try {
      const csv = buildCsvExport(db);
      const result = await saveExportFile('ResaleAI_Export.csv', csv, 'csv');
      if (!result.canceled) {
        showStatus(
          `${t({ ru: 'CSV сохранён', uk: 'CSV збережено', en: 'CSV saved' }, lang)}: ${result.fileName ?? 'ResaleAI_Export.csv'}`,
          false
        );
      }
    } catch (error) {
      const prefix = t({ ru: 'Ошибка CSV', uk: 'Помилка CSV', en: 'CSV error' }, lang);
      showStatus(
        `${prefix}: ${error instanceof Error ? error.message : String(error)}`,
        true
      );
    }
  };

  const handleExportProfile = async () => {
    try {
      const payload = buildBackupPayload(db);
      const json = encodeBackupPayload(payload);
      const result = await saveExportFile('ResaleAI_Profile.json', json, 'json');
      if (!result.canceled) {
        showStatus(
          `${t({ ru: 'Профиль сохранён', uk: 'Профіль збережено', en: 'Profile saved' }, lang)}: ${result.fileName ?? 'ResaleAI_Profile.json'}`,
          false
        );
      }
    } catch (error) {
      const prefix = t(
        { ru: 'Ошибка экспорта', uk: 'Помилка експорту', en: 'Export error' },
        lang
      );
      showStatus(
        `${prefix}: ${error instanceof Error ? error.message : String(error)}`,
        true
      );
    }
  };

  const handleImportProfile = async () => {
    try {
      const picked = await pickAndReadJsonProfile();
      if (picked.canceled || !picked.content) return;
      const stats = await importProfileFromJson(picked.content);
      showStatus(
        t(
          {
            ru: `Импортировано: источников ${stats.importedStreams}, записей ${stats.importedRecords}, дублей ${stats.skippedDuplicates}`,
            uk: `Імпортовано: джерел ${stats.importedStreams}, записів ${stats.importedRecords}, дублів ${stats.skippedDuplicates}`,
            en: `Imported: ${stats.importedStreams} streams, ${stats.importedRecords} records, ${stats.skippedDuplicates} duplicates skipped`,
          },
          lang
        ),
        false
      );
    } catch (error) {
      const prefix = t(
        { ru: 'Ошибка импорта', uk: 'Помилка імпорту', en: 'Import error' },
        lang
      );
      showStatus(
        `${prefix}: ${error instanceof Error ? error.message : String(error)}`,
        true
      );
    }
  };

  const handleConfirmReset = async () => {
    setShowClearConfirm(false);
    try {
      await resetAllData();
      showStatus(
        t(
          {
            ru: 'База очищена — приложение готово к новому профилю',
            uk: 'Базу очищено — застосунок готовий до нового профілю',
            en: 'Database cleared — ready for a fresh profile',
          },
          lang
        ),
        false
      );
    } catch (error) {
      const prefix = t(
        { ru: 'Ошибка очистки', uk: 'Помилка очищення', en: 'Reset error' },
        lang
      );
      showStatus(
        `${prefix}: ${error instanceof Error ? error.message : String(error)}`,
        true
      );
    }
  };

  const handleGoalChange = (value: string) => {
    setGoalText(value);
    setGoalHint(null);
    if (goalTimerRef.current) clearTimeout(goalTimerRef.current);
    const parsed = parseNonNegativeDouble(value, false);
    if (parsed !== null) {
      goalTimerRef.current = setTimeout(() => {
        void updatePreferences({ monthlyGoal: parsed }).catch(() => undefined);
      }, 300);
    }
  };

  const handleGoalBlur = () => {
    if (goalTimerRef.current) {
      clearTimeout(goalTimerRef.current);
      goalTimerRef.current = null;
    }
    const parsed = parseNonNegativeDouble(goalText, false);
    if (parsed !== null) {
      setGoalHint(null);
      setGoalText(editableNumberString(parsed));
      if (parsed !== db.preferences.monthlyGoal) {
        void updatePreferences({ monthlyGoal: parsed }).catch(() => undefined);
      }
    } else {
      setGoalText(editableNumberString(db.preferences.monthlyGoal));
      setGoalHint(
        t(
          {
            ru: 'Восстановлено прошлое значение цели',
            uk: 'Відновлено попереднє значення цілі',
            en: 'Restored previous goal value',
          },
          lang
        )
      );
    }
  };

  const handleUsdRateChange = (value: string) => {
    setUsdRateText(value);
    setRateHint(null);
    if (rateTimerRef.current) clearTimeout(rateTimerRef.current);
    const parsed = parseNonNegativeDouble(value, false);
    if (parsed !== null && parsed > 0) {
      rateTimerRef.current = setTimeout(() => {
        void updatePreferences({ usdRate: parsed }).catch(() => undefined);
      }, 300);
    }
  };

  const handleUsdRateBlur = () => {
    if (rateTimerRef.current) {
      clearTimeout(rateTimerRef.current);
      rateTimerRef.current = null;
    }
    const parsed = parseNonNegativeDouble(usdRateText, false);
    if (parsed !== null && parsed > 0) {
      setRateHint(null);
      setUsdRateText(editableNumberString(parsed, 4));
      if (parsed !== db.preferences.usdRate) {
        void updatePreferences({ usdRate: parsed }).catch(() => undefined);
      }
    } else {
      setUsdRateText(editableNumberString(db.preferences.usdRate, 4));
      setRateHint(
        t(
          {
            ru: 'Курс должен быть > 0 — восстановлено прошлое значение',
            uk: 'Курс має бути > 0 — відновлено попереднє значення',
            en: 'Rate must be > 0 — restored previous value',
          },
          lang
        )
      );
    }
  };

  const totalStreamEntries =
    db.itEntries.length +
    db.djEntries.length +
    db.waiterEntries.length +
    db.sideJobs.length +
    db.customEntries.length;

  const actionTiles = [
    {
      title: t({ ru: 'Экспорт CSV', uk: 'Експорт CSV', en: 'Export CSV' }, lang),
      icon: Table,
      color: DesignTokens.positive(isDark),
      onClick: () => void handleExportCsv(),
    },
    {
      title: t({ ru: 'Экспорт профиля', uk: 'Експорт профілю', en: 'Export Profile' }, lang),
      icon: FileDown,
      color: DesignTokens.accent,
      onClick: () => void handleExportProfile(),
    },
    {
      title: t({ ru: 'Импорт профиля', uk: 'Імпорт профілю', en: 'Import Profile' }, lang),
      icon: FileUp,
      color: DesignTokens.warning(isDark),
      onClick: () => void handleImportProfile(),
    },
    {
      title: t({ ru: 'Очистить всё', uk: 'Очистити все', en: 'Reset All' }, lang),
      icon: Trash2,
      color: DesignTokens.negative(isDark),
      onClick: () => setShowClearConfirm(true),
    },
  ];

  return (
    <div className="mx-auto flex max-w-[1040px] flex-col gap-4 p-6 pb-10">
      {/* Header */}
      <header className="flex flex-col gap-1">
        <h1
          className="text-[26px] font-semibold tracking-tight"
          style={{ color: DesignTokens.headerTitle(isDark) }}
        >
          {t({ ru: 'Настройки', uk: 'Налаштування', en: 'Settings' }, lang)}
        </h1>
        <p
          className="text-[12.5px]"
          style={{ color: DesignTokens.headerSubtitle(isDark) }}
        >
          {t(
            {
              ru: 'Валюта, язык, профили данных и параметры приложения',
              uk: 'Валюта, мова, профілі даних та параметри застосунку',
              en: 'Currency, language, data profiles, and app preferences',
            },
            lang
          )}
        </p>
      </header>

      {/* Data & Profile */}
      <GlassCard>
        <div className="flex flex-col gap-4">
          <div
            className="flex items-center gap-2 text-[15px] font-semibold"
            style={{ color: DesignTokens.primaryText(isDark) }}
          >
            <HardDrive size={16} />
            <span>
              {t({ ru: 'Данные и профиль', uk: 'Дані та профіль', en: 'Data & Profile' }, lang)}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {actionTiles.map((tile) => {
              const Icon = tile.icon;
              return (
                <button
                  key={tile.title}
                  type="button"
                  onClick={tile.onClick}
                  className="flex cursor-pointer flex-col items-center gap-2 rounded-[10px] px-3 py-3.5 transition-opacity hover:opacity-85"
                  style={{
                    backgroundColor: hexOrRgbWithAlpha(tile.color, isDark ? 0.14 : 0.08),
                    border: `1px solid ${hexOrRgbWithAlpha(tile.color, 0.22)}`,
                  }}
                >
                  <Icon size={18} style={{ color: tile.color }} />
                  <span
                    className="truncate text-[12px] font-medium"
                    style={{ color: DesignTokens.primaryText(isDark) }}
                  >
                    {tile.title}
                  </span>
                </button>
              );
            })}
          </div>

          {status && (
            <div
              className="flex items-center gap-2 text-[12px] font-medium"
              style={{
                color: status.isError
                  ? DesignTokens.negative(isDark)
                  : DesignTokens.positive(isDark),
              }}
            >
              {status.isError ? <AlertTriangle size={14} /> : <CheckCircle2 size={14} />}
              <span>{status.message}</span>
            </div>
          )}
        </div>
      </GlassCard>

      {/* Preferences */}
      <GlassCard>
        <div className="flex flex-col gap-4">
          <div
            className="flex items-center gap-2 text-[15px] font-semibold"
            style={{ color: DesignTokens.primaryText(isDark) }}
          >
            <SlidersHorizontal size={16} />
            <span>{t({ ru: 'Параметры', uk: 'Параметри', en: 'Preferences' }, lang)}</span>
          </div>

          {/* Currency */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Banknote size={15} style={{ color: DesignTokens.secondaryText(isDark) }} />
              <span
                className="text-[13px] font-medium"
                style={{ color: DesignTokens.primaryText(isDark) }}
              >
                {t({ ru: 'Валюта', uk: 'Валюта', en: 'Currency' }, lang)}
              </span>
            </div>
            <SegmentedControl<AppCurrency>
              ariaLabel={t({ ru: 'Валюта', uk: 'Валюта', en: 'Currency' }, lang)}
              isDark={isDark}
              minWidth={228}
              value={currency}
              options={APP_CURRENCY_VALUES.map((c) => ({
                value: c,
                label: CURRENCY_META[c].displayLabel,
              }))}
              onChange={(next) =>
                void updatePreferences({ currency: next }).catch(() => undefined)
              }
            />
          </div>

          <div className="h-px w-full" style={{ backgroundColor: DesignTokens.divider(isDark) }} />

          {/* Language */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Globe size={15} style={{ color: DesignTokens.secondaryText(isDark) }} />
              <span
                className="text-[13px] font-medium"
                style={{ color: DesignTokens.primaryText(isDark) }}
              >
                {t(
                  {
                    ru: 'Язык интерфейса',
                    uk: 'Мова інтерфейсу',
                    en: 'Language',
                  },
                  lang
                )}
              </span>
            </div>
            <SegmentedControl<AppLanguage>
              ariaLabel={t(
                { ru: 'Язык интерфейса', uk: 'Мова інтерфейсу', en: 'Language' },
                lang
              )}
              isDark={isDark}
              minWidth={180}
              value={lang}
              options={APP_LANGUAGE_VALUES.map((l) => ({
                value: l,
                label: LANGUAGE_META[l].shortLabel,
              }))}
              onChange={(next) =>
                void updatePreferences({ language: next }).catch(() => undefined)
              }
            />
          </div>

          <div className="h-px w-full" style={{ backgroundColor: DesignTokens.divider(isDark) }} />

          {/* Appearance */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              {isDark ? (
                <Moon size={15} style={{ color: DesignTokens.secondaryText(isDark) }} />
              ) : (
                <Sun size={15} style={{ color: DesignTokens.secondaryText(isDark) }} />
              )}
              <span
                className="text-[13px] font-medium"
                style={{ color: DesignTokens.primaryText(isDark) }}
              >
                {t(
                  {
                    ru: 'Тема оформления',
                    uk: 'Тема оформлення',
                    en: 'Appearance',
                  },
                  lang
                )}
              </span>
            </div>
            <SegmentedControl<'light' | 'dark'>
              ariaLabel={t(
                { ru: 'Тема оформления', uk: 'Тема оформлення', en: 'Appearance' },
                lang
              )}
              isDark={isDark}
              minWidth={180}
              value={isDark ? 'dark' : 'light'}
              options={[
                { value: 'light', label: t({ ru: 'Светлая', uk: 'Світла', en: 'Light' }, lang) },
                { value: 'dark', label: t({ ru: 'Тёмная', uk: 'Темна', en: 'Dark' }, lang) },
              ]}
              onChange={(next) =>
                void updatePreferences({ isDarkMode: next === 'dark' }).catch(() => undefined)
              }
            />
          </div>

          <div className="h-px w-full" style={{ backgroundColor: DesignTokens.divider(isDark) }} />

          {/* Monthly Goal */}
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Target size={15} style={{ color: DesignTokens.secondaryText(isDark) }} />
                <span
                  className="text-[13px] font-medium"
                  style={{ color: DesignTokens.primaryText(isDark) }}
                >
                  {t(
                    {
                      ru: 'Месячная цель',
                      uk: 'Місячна ціль',
                      en: 'Monthly Goal',
                    },
                    lang
                  )}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  inputMode="decimal"
                  value={goalText}
                  onChange={(e) => handleGoalChange(e.target.value)}
                  onBlur={handleGoalBlur}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleGoalBlur();
                  }}
                  placeholder={t({ ru: 'Сумма', uk: 'Сума', en: 'Amount' }, lang)}
                  className="glass-input h-8 w-[124px] px-2.5 text-right text-[12.5px] tabular-nums"
                />
                <span
                  className="w-4 text-[13px] font-medium"
                  style={{ color: DesignTokens.secondaryText(isDark) }}
                >
                  {CURRENCY_META[currency].symbol}
                </span>
              </div>
            </div>
            {goalHint && (
              <span
                className="text-right text-[11px]"
                style={{ color: DesignTokens.warning(isDark) }}
              >
                {goalHint}
              </span>
            )}
          </div>

          {/* USD Rate (shown when base currency is not USD) */}
          {currency !== 'USD' && (
            <>
              <div className="h-px w-full" style={{ backgroundColor: DesignTokens.divider(isDark) }} />
              <div className="flex flex-col gap-1">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <RefreshCw size={15} style={{ color: DesignTokens.secondaryText(isDark) }} />
                    <span
                      className="text-[13px] font-medium"
                      style={{ color: DesignTokens.primaryText(isDark) }}
                    >
                      {t(
                        {
                          ru: `Курс 1 USD → ${CURRENCY_META[currency].symbol} (для IT и сводки)`,
                          uk: `Курс 1 USD → ${CURRENCY_META[currency].symbol} (для IT та зведення)`,
                          en: `Rate 1 USD → ${CURRENCY_META[currency].symbol} (IT & Summary)`,
                        },
                        lang
                      )}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      inputMode="decimal"
                      value={usdRateText}
                      onChange={(e) => handleUsdRateChange(e.target.value)}
                      onBlur={handleUsdRateBlur}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleUsdRateBlur();
                      }}
                      placeholder="45.21"
                      className="glass-input h-8 w-[98px] px-2.5 text-right text-[12.5px] tabular-nums"
                    />
                    <span
                      className="w-4 text-[13px] font-medium"
                      style={{ color: DesignTokens.secondaryText(isDark) }}
                    >
                      {CURRENCY_META[currency].symbol}
                    </span>
                  </div>
                </div>
                {rateHint && (
                  <span
                    className="text-right text-[11px]"
                    style={{ color: DesignTokens.warning(isDark) }}
                  >
                    {rateHint}
                  </span>
                )}
              </div>
            </>
          )}
        </div>
      </GlassCard>

      {/* About */}
      <GlassCard>
        <div className="flex flex-col gap-3.5">
          <div
            className="flex items-center gap-2 text-[15px] font-semibold"
            style={{ color: DesignTokens.primaryText(isDark) }}
          >
            <Info size={16} />
            <span>{t({ ru: 'О программе', uk: 'Про програму', en: 'About' }, lang)}</span>
          </div>

          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex flex-col gap-1">
              <div
                className="text-[13px] font-semibold"
                style={{ color: DesignTokens.primaryText(isDark) }}
              >
                ResaleAI — Finance &amp; Tracking
              </div>
              <div
                className="text-[11.5px] tabular-nums"
                style={{ color: DesignTokens.mutedText(isDark) }}
              >
                v{runtimeVersion} ({APP_BUILD}) • Windows • Electron • React{' '}
                {isElectronRuntime() ? '• Desktop Store' : '• Browser Preview'}
              </div>
              <div className="text-[11px]" style={{ color: DesignTokens.mutedText(isDark) }}>
                {t(
                  {
                    ru: 'Работает полностью офлайн — данные хранятся локально на вашем ПК',
                    uk: 'Працює повністю офлайн — дані зберігаються локально на вашому ПК',
                    en: '100% offline — all financial records stay locally on your PC',
                  },
                  lang
                )}
              </div>
            </div>

            <div
              className="flex flex-col items-end gap-1 text-[11.5px] tabular-nums"
              style={{ color: DesignTokens.secondaryText(isDark) }}
            >
              <div>
                {t({ ru: 'Сделок Resale', uk: 'Угод Resale', en: 'Resale Deals' }, lang)}:{' '}
                {db.deals.length}
              </div>
              <div>
                {t(
                  {
                    ru: 'Источников дохода',
                    uk: 'Джерел доходу',
                    en: 'Income Streams',
                  },
                  lang
                )}
                : {db.incomeStreams.length}
              </div>
              <div>
                {t(
                  {
                    ru: 'Записей в источниках',
                    uk: 'Записів у джерелах',
                    en: 'Stream Entries',
                  },
                  lang
                )}
                : {totalStreamEntries}
              </div>
            </div>
          </div>
        </div>
      </GlassCard>

      <ConfirmDialog
        open={showClearConfirm}
        isDark={isDark}
        destructive
        title={t(
          {
            ru: 'Очистить все данные?',
            uk: 'Очистити всі дані?',
            en: 'Reset All Data?',
          },
          lang
        )}
        message={t(
          {
            ru: 'Все сделки, добавленные источники дохода и записи будут удалены. Советуем сначала сделать экспорт профиля.',
            uk: 'Усі угоди, додані джерела доходу та записи буде видалено. Радимо спочатку експортувати профіль.',
            en: 'All deals, income streams, and entries will be permanently deleted. Consider exporting a profile backup first.',
          },
          lang
        )}
        cancelLabel={t({ ru: 'Отмена', uk: 'Скасувати', en: 'Cancel' }, lang)}
        confirmLabel={t({ ru: 'Очистить', uk: 'Очистити', en: 'Reset' }, lang)}
        onCancel={() => setShowClearConfirm(false)}
        onConfirm={() => void handleConfirmReset()}
      />
    </div>
  );
}
