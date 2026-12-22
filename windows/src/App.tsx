import { useState } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { AddIncomeStreamModal } from './components/AddIncomeStreamModal';
import { ConfirmDialog } from './components/ConfirmDialog';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Sidebar, type NavSelection } from './components/Sidebar';
import { AppStoreProvider, useAppStore } from './context/AppStoreContext';
import { t } from './domain/l10n';
import type { IncomeStream } from './domain/types';
import { DashboardView } from './views/DashboardView';
import { SettingsView } from './views/SettingsView';
import { CustomStreamView } from './views/custom/CustomStreamView';
import { DealFormModal } from './views/deals/DealFormModal';
import { DealsTableView } from './views/deals/DealsTableView';
import { DJView } from './views/dj/DJView';
import { ITView } from './views/it/ITView';
import { SideJobsView } from './views/sidejobs/SideJobsView';
import { WaiterView } from './views/waiter/WaiterView';

function AppShell() {
  const {
    db,
    isLoaded,
    loadError,
    isReadOnlyRecovery,
    isDark,
    lang,
    saveError,
    clearSaveError,
    retryLoad,
    startFreshAfterLoadFailure,
    deleteStream,
  } = useAppStore();

  const [selection, setSelection] = useState<NavSelection>({ kind: 'dashboard' });
  const [showAddStream, setShowAddStream] = useState(false);
  const [showQuickAddDeal, setShowQuickAddDeal] = useState(false);
  const [streamPendingDelete, setStreamPendingDelete] = useState<IncomeStream | null>(null);
  const [showStartFreshConfirm, setShowStartFreshConfirm] = useState(false);

  if (!isLoaded) {
    return (
      <div className="ambient-canvas flex h-full items-center justify-center text-white/90">
        {t(
          { ru: 'Загрузка ResaleAI…', uk: 'Завантаження ResaleAI…', en: 'Loading ResaleAI…' },
          lang
        )}
      </div>
    );
  }

  const handleConfirmDeleteStream = async () => {
    if (!streamPendingDelete) return;
    const target = streamPendingDelete;
    setStreamPendingDelete(null);
    if (selection.kind === 'stream' && selection.streamId === target.id) {
      setSelection({ kind: 'dashboard' });
    }
    try {
      await deleteStream(target.id);
    } catch {
      // saveError dialog shown by AppStoreContext
    }
  };

  const renderDetail = () => {
    switch (selection.kind) {
      case 'dashboard':
        return (
          <DashboardView
            onAddStream={() => setShowAddStream(true)}
            onAddFirstDeal={() => setShowQuickAddDeal(true)}
          />
        );
      case 'resale':
        return <DealsTableView />;
      case 'stream': {
        const stream = db.incomeStreams.find((s) => s.id === selection.streamId);
        if (!stream) {
          return (
            <DashboardView
              onAddStream={() => setShowAddStream(true)}
              onAddFirstDeal={() => setShowQuickAddDeal(true)}
            />
          );
        }
        switch (stream.template) {
          case 'it':
            return <ITView />;
          case 'dj':
            return <DJView />;
          case 'waiter':
            return <WaiterView />;
          case 'sideJobs':
            return <SideJobsView />;
          case 'custom':
            return <CustomStreamView key={stream.id} stream={stream} />;
        }
      }
      case 'settings':
        return <SettingsView />;
    }
  };

  return (
    <div className="ambient-canvas flex h-full w-full overflow-hidden">
      <Sidebar
        selection={selection}
        onSelect={setSelection}
        onAddStreamClick={() => setShowAddStream(true)}
        onRequestDeleteStream={(stream) => setStreamPendingDelete(stream)}
      />

      <main className="h-full min-w-0 flex-1 overflow-y-auto">
        {isReadOnlyRecovery && (
          <div className="mx-auto max-w-[1280px] px-6 pt-5">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-amber-400/50 bg-amber-500/15 px-4 py-3 text-[12.5px] text-amber-950 backdrop-blur dark:text-amber-100">
              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                <AlertTriangle size={16} className="shrink-0 text-amber-600 dark:text-amber-300" />
                <span className="leading-snug">
                  {t(
                    {
                      ru: `Ошибка чтения базы данных (${loadError ?? ''}). Включён защищённый режим без записи, чтобы не перезаписать ваши данные на диске.`,
                      uk: `Помилка читання бази даних (${loadError ?? ''}). Увімкнено захищений режим без запису, щоб не перезаписати ваші дані на диску.`,
                      en: `Database failed to load (${loadError ?? ''}). Read-only recovery mode is active to protect your existing data on disk.`,
                    },
                    lang
                  )}
                </span>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => void retryLoad()}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 text-[12px] font-semibold text-white hover:bg-amber-700"
                >
                  <RotateCcw size={12} />
                  {t({ ru: 'Повторить', uk: 'Повторити', en: 'Retry' }, lang)}
                </button>
                <button
                  type="button"
                  onClick={() => setShowStartFreshConfirm(true)}
                  className="cursor-pointer rounded-lg border border-rose-500/50 bg-rose-500/15 px-3 py-1.5 text-[12px] font-medium text-rose-900 hover:bg-rose-500/25 dark:text-rose-200"
                >
                  {t({ ru: 'Начать с нуля', uk: 'Почати з нуля', en: 'Start Fresh' }, lang)}
                </button>
              </div>
            </div>
          </div>
        )}

        {renderDetail()}
      </main>

      <AddIncomeStreamModal
        open={showAddStream}
        onClose={() => setShowAddStream(false)}
        onCreated={(created) => setSelection({ kind: 'stream', streamId: created.id })}
      />

      <DealFormModal
        open={showQuickAddDeal}
        deal={null}
        onClose={() => setShowQuickAddDeal(false)}
      />

      <ConfirmDialog
        open={streamPendingDelete !== null}
        isDark={isDark}
        destructive
        title={t({ ru: 'Удалить раздел?', uk: 'Видалити розділ?', en: 'Delete Stream?' }, lang)}
        message={
          streamPendingDelete
            ? t(
                {
                  ru: `Раздел «${streamPendingDelete.name}» будет удалён из меню.`,
                  uk: `Розділ «${streamPendingDelete.name}» буде видалено з меню.`,
                  en: `Stream “${streamPendingDelete.name}” will be removed from the sidebar.`,
                },
                lang
              )
            : ''
        }
        cancelLabel={t({ ru: 'Отмена', uk: 'Скасувати', en: 'Cancel' }, lang)}
        confirmLabel={t({ ru: 'Удалить', uk: 'Видалити', en: 'Delete' }, lang)}
        onCancel={() => setStreamPendingDelete(null)}
        onConfirm={() => void handleConfirmDeleteStream()}
      />

      <ConfirmDialog
        open={showStartFreshConfirm}
        isDark={isDark}
        destructive
        title={t(
          {
            ru: 'Перезаписать базу пустым профилем?',
            uk: 'Перезаписати базу порожнім профілем?',
            en: 'Overwrite Database With Empty Profile?',
          },
          lang
        )}
        message={t(
          {
            ru: 'Повреждённый файл базы будет заменён новой пустой базой. Перед этим вы можете сделать копию файла resaleai-db.json вручную.',
            uk: 'Пошкоджений файл бази буде замінено новою порожньою базою. Перед цим ви можете скопіювати файл resaleai-db.json вручну.',
            en: 'The corrupted database file will be replaced with a fresh empty database. Consider backing up resaleai-db.json first.',
          },
          lang
        )}
        cancelLabel={t({ ru: 'Отмена', uk: 'Скасувати', en: 'Cancel' }, lang)}
        confirmLabel={t({ ru: 'Начать с нуля', uk: 'Почати з нуля', en: 'Start Fresh' }, lang)}
        onCancel={() => setShowStartFreshConfirm(false)}
        onConfirm={() => {
          setShowStartFreshConfirm(false);
          void startFreshAfterLoadFailure();
        }}
      />

      <ConfirmDialog
        open={saveError !== null}
        isDark={isDark}
        title={t({ ru: 'Ошибка сохранения', uk: 'Помилка збереження', en: 'Save Error' }, lang)}
        message={saveError ?? ''}
        confirmLabel="OK"
        onCancel={clearSaveError}
        onConfirm={clearSaveError}
      />
    </div>
  );
}

export function App() {
  return (
    <ErrorBoundary>
      <AppStoreProvider>
        <AppShell />
      </AppStoreProvider>
    </ErrorBoundary>
  );
}
