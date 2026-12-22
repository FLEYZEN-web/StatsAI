import { useEffect, useId, useState } from 'react';
import { CheckCircle2, X } from 'lucide-react';
import { useAppStore } from '../context/AppStoreContext';
import {
  getStreamTemplateDefaultName,
  getStreamTemplateDescription,
  getStreamTemplateDisplayName,
  t,
} from '../domain/l10n';
import {
  APP_LANGUAGE_VALUES,
  INCOME_STREAM_TEMPLATE_META,
  INCOME_STREAM_TEMPLATE_VALUES,
  type IncomeStream,
  type IncomeStreamTemplate,
} from '../domain/types';
import { DesignTokens, hexOrRgbWithAlpha } from '../styles/tokens';
import { STREAM_ICON_OPTIONS, SymbolIcon } from './SymbolIcon';

export interface AddIncomeStreamModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: (stream: IncomeStream) => void;
}

const ALL_DEFAULT_NAMES = new Set(
  INCOME_STREAM_TEMPLATE_VALUES.flatMap((tpl) =>
    APP_LANGUAGE_VALUES.map((l) => getStreamTemplateDefaultName(tpl, l))
  ).filter((s) => s.length > 0)
);

export function AddIncomeStreamModal({
  open,
  onClose,
  onCreated,
}: AddIncomeStreamModalProps) {
  const { db, isDark, lang, addStream } = useAppStore();
  const titleId = useId();
  const [selectedTemplate, setSelectedTemplate] = useState<IncomeStreamTemplate>('custom');
  const [name, setName] = useState('');
  const [selectedIcon, setSelectedIcon] = useState('briefcase.fill');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setSelectedTemplate('custom');
      setName('');
      setSelectedIcon('briefcase.fill');
      setErrorMessage(null);
      setSubmitting(false);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const isTemplateAlreadyAdded = (tpl: IncomeStreamTemplate): boolean => {
    if (tpl === 'custom') return false;
    return db.incomeStreams.some((s) => s.template === tpl);
  };

  const handleSelectTemplate = (tpl: IncomeStreamTemplate) => {
    if (isTemplateAlreadyAdded(tpl)) return;
    const meta = INCOME_STREAM_TEMPLATE_META[tpl];
    setSelectedTemplate(tpl);
    setSelectedIcon(meta.defaultIcon);
    if (name.trim().length === 0 || ALL_DEFAULT_NAMES.has(name.trim())) {
      setName(getStreamTemplateDefaultName(tpl, lang));
    }
  };

  const handleSubmit = async () => {
    const trimmed = name.trim();
    if (!trimmed || submitting) return;
    setSubmitting(true);
    setErrorMessage(null);
    try {
      const created = await addStream({
        name: trimmed,
        icon: selectedIcon,
        template: selectedTemplate,
      });
      onCreated(created);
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
        className="glass-modal flex max-h-[92vh] w-full max-w-[480px] flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="flex items-start justify-between gap-4 px-5 pt-5 pb-3"
          style={{ borderBottom: `1px solid ${DesignTokens.divider(isDark)}` }}
        >
          <div>
            <h2
              id={titleId}
              className="text-[17px] font-semibold"
              style={{ color: DesignTokens.primaryText(isDark) }}
            >
              {t(
                {
                  ru: 'Новый источник дохода',
                  uk: 'Нове джерело доходу',
                  en: 'New Income Stream',
                },
                lang
              )}
            </h2>
            <p
              className="mt-0.5 text-[11.5px]"
              style={{ color: DesignTokens.mutedText(isDark) }}
            >
              {t(
                {
                  ru: 'Resale всегда встроен, а остальные направления добавляются по желанию',
                  uk: 'Resale завжди вбудований, а інші напрямки додаються за бажанням',
                  en: 'Resale is always built in; add any extra streams you need',
                },
                lang
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t({ ru: 'Закрыть', uk: 'Закрити', en: 'Close' }, lang)}
            className="cursor-pointer rounded-lg p-1 transition-colors hover:bg-black/5 dark:hover:bg-white/10"
            style={{ color: DesignTokens.mutedText(isDark) }}
          >
            <X size={16} />
          </button>
        </div>

        <div className="flex flex-1 flex-col gap-3.5 overflow-y-auto px-5 py-4">
          <div className="flex flex-col gap-1.5">
            <span
              className="text-[12px] font-medium"
              style={{ color: DesignTokens.secondaryText(isDark) }}
            >
              {t({ ru: 'Тип раздела', uk: 'Тип розділу', en: 'Stream Type' }, lang)}
            </span>
            {INCOME_STREAM_TEMPLATE_VALUES.map((tpl) => {
              const meta = INCOME_STREAM_TEMPLATE_META[tpl];
              const alreadyAdded = isTemplateAlreadyAdded(tpl);
              const selected = selectedTemplate === tpl;
              return (
                <button
                  key={tpl}
                  type="button"
                  disabled={alreadyAdded}
                  onClick={() => handleSelectTemplate(tpl)}
                  className="flex w-full cursor-pointer items-center gap-3 rounded-[10px] px-3 py-2.5 text-left transition-colors disabled:cursor-not-allowed"
                  style={{
                    opacity: alreadyAdded ? 0.45 : 1,
                    backgroundColor: selected
                      ? hexOrRgbWithAlpha(DesignTokens.accent, isDark ? 0.18 : 0.10)
                      : isDark
                        ? 'rgba(255, 255, 255, 0.05)'
                        : 'rgba(15, 23, 41, 0.04)',
                    border: `1px solid ${
                      selected
                        ? hexOrRgbWithAlpha(DesignTokens.accent, 0.42)
                        : isDark
                          ? 'rgba(255, 255, 255, 0.08)'
                          : 'rgba(15, 23, 41, 0.08)'
                    }`,
                  }}
                >
                  <div
                    className="flex w-6 shrink-0 justify-center"
                    style={{
                      color: selected ? DesignTokens.accent : DesignTokens.primaryText(isDark),
                    }}
                  >
                    <SymbolIcon name={meta.defaultIcon} size={15} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div
                      className="text-[12.5px] font-medium"
                      style={{ color: DesignTokens.primaryText(isDark) }}
                    >
                      {getStreamTemplateDisplayName(tpl, lang)}
                    </div>
                    <div
                      className="text-[11px] leading-snug"
                      style={{ color: DesignTokens.mutedText(isDark) }}
                    >
                      {alreadyAdded
                        ? t(
                            {
                              ru: 'Уже добавлен в меню',
                              uk: 'Вже додано в меню',
                              en: 'Already added to sidebar',
                            },
                            lang
                          )
                        : getStreamTemplateDescription(tpl, lang)}
                    </div>
                  </div>
                  {selected && (
                    <CheckCircle2 size={16} className="shrink-0" style={{ color: DesignTokens.accent }} />
                  )}
                </button>
              );
            })}
          </div>

          <label className="flex flex-col gap-1">
            <span
              className="text-[12px] font-medium"
              style={{ color: DesignTokens.secondaryText(isDark) }}
            >
              {t({ ru: 'Название', uk: 'Назва', en: 'Name' }, lang)}
            </span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  void handleSubmit();
                }
              }}
              placeholder={t(
                {
                  ru: 'Например: Фриланс, Официант, Курьер…',
                  uk: 'Наприклад: Фриланс, Офіціант, Кур’єр…',
                  en: 'e.g. Freelance, Courier, Consulting…',
                },
                lang
              )}
              className="glass-input h-9 px-3 text-[13px]"
            />
          </label>

          <div className="flex flex-col gap-1.5">
            <span
              className="text-[12px] font-medium"
              style={{ color: DesignTokens.secondaryText(isDark) }}
            >
              {t({ ru: 'Иконка', uk: 'Іконка', en: 'Icon' }, lang)}
            </span>
            <div className="grid grid-cols-6 gap-2">
              {STREAM_ICON_OPTIONS.map((sym) => {
                const selected = selectedIcon === sym;
                return (
                  <button
                    key={sym}
                    type="button"
                    aria-label={t(
                      {
                        ru: `Выбрать иконку ${sym}`,
                        uk: `Обрати іконку ${sym}`,
                        en: `Select icon ${sym}`,
                      },
                      lang
                    )}
                    onClick={() => setSelectedIcon(sym)}
                    className="flex h-8 cursor-pointer items-center justify-center rounded-[8px] transition-colors"
                    style={{
                      backgroundColor: selected
                        ? hexOrRgbWithAlpha(DesignTokens.accent, 0.16)
                        : isDark
                          ? 'rgba(255, 255, 255, 0.06)'
                          : 'rgba(15, 23, 41, 0.05)',
                      border: `1.2px solid ${selected ? DesignTokens.accent : 'transparent'}`,
                      color: selected
                        ? DesignTokens.accent
                        : DesignTokens.primaryText(isDark),
                    }}
                  >
                    <SymbolIcon name={sym} size={14} />
                  </button>
                );
              })}
            </div>
          </div>

          {errorMessage && (
            <p className="text-[12px]" style={{ color: DesignTokens.negative(isDark) }}>
              {errorMessage}
            </p>
          )}
        </div>

        <div
          className="flex items-center justify-end gap-2.5 px-5 py-3.5"
          style={{ borderTop: `1px solid ${DesignTokens.divider(isDark)}` }}
        >
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-[9px] px-4 py-2 text-[13px] font-medium"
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
            disabled={name.trim().length === 0 || submitting}
            onClick={() => void handleSubmit()}
            className="cursor-pointer rounded-[9px] px-4 py-2 text-[13px] font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-55"
            style={{ backgroundColor: DesignTokens.accent }}
          >
            {t({ ru: 'Добавить', uk: 'Додати', en: 'Add' }, lang)}
          </button>
        </div>
      </div>
    </div>
  );
}
