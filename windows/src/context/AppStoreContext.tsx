import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { toSwiftIso8601 } from '../domain/formatters';
import { t } from '../domain/l10n';
import {
  createEmptyDatabase,
  type AppCurrency,
  type AppLanguage,
  type AppPreferencesState,
  type CustomIncomeEntry,
  type DatabaseSnapshot,
  type Deal,
  type DJEntry,
  type IncomeStream,
  type IncomeStreamTemplate,
  type ITProjectEntry,
  type SideJobEntry,
  type WaiterEntry,
} from '../domain/types';
import { loadDemoIntoSnapshot } from '../services/demoData';
import {
  decodeBackupPayload,
  mergeBackupIntoSnapshot,
  type ImportStats,
} from '../services/profileTransfer';
import { loadDatabase, saveDatabase } from '../services/storage';

export interface AddStreamInput {
  name: string;
  icon: string;
  template: IncomeStreamTemplate;
}

export interface AppStoreContextValue {
  db: DatabaseSnapshot;
  isLoaded: boolean;
  loadError: string | null;
  isReadOnlyRecovery: boolean;
  isDark: boolean;
  currency: AppCurrency;
  lang: AppLanguage;
  saveError: string | null;
  clearSaveError: () => void;
  retryLoad: () => Promise<void>;
  startFreshAfterLoadFailure: () => Promise<void>;
  updateDatabase: (updater: (prev: DatabaseSnapshot) => DatabaseSnapshot) => Promise<void>;
  updatePreferences: (patch: Partial<AppPreferencesState>) => Promise<void>;
  addStream: (input: AddStreamInput) => Promise<IncomeStream>;
  deleteStream: (streamId: string) => Promise<void>;
  upsertDeal: (deal: Deal) => Promise<void>;
  deleteDeal: (dealId: string) => Promise<void>;
  duplicateDeal: (deal: Deal) => Promise<void>;
  markDealSold: (dealId: string, sellPrice: number) => Promise<void>;
  upsertCustomEntry: (entry: CustomIncomeEntry) => Promise<void>;
  deleteCustomEntry: (entryId: string) => Promise<void>;
  upsertITEntry: (entry: ITProjectEntry) => Promise<void>;
  deleteITEntry: (entryId: string) => Promise<void>;
  upsertDJEntry: (entry: DJEntry) => Promise<void>;
  deleteDJEntry: (entryId: string) => Promise<void>;
  upsertWaiterEntry: (entry: WaiterEntry) => Promise<void>;
  deleteWaiterEntry: (entryId: string) => Promise<void>;
  upsertSideJob: (entry: SideJobEntry) => Promise<void>;
  deleteSideJob: (entryId: string) => Promise<void>;
  toggleSideJobPaid: (entryId: string) => Promise<void>;
  loadDemoProfile: () => Promise<void>;
  importProfileFromJson: (jsonText: string) => Promise<ImportStats>;
  resetAllData: () => Promise<void>;
}

const AppStoreContext = createContext<AppStoreContextValue | null>(null);

export function AppStoreProvider({ children }: { children: ReactNode }) {
  const [db, setDb] = useState<DatabaseSnapshot>(() => createEmptyDatabase());
  const dbRef = useRef<DatabaseSnapshot>(db);
  const saveChainRef = useRef<Promise<void>>(Promise.resolve());
  const readOnlyRef = useRef<boolean>(false);

  const [isLoaded, setIsLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isReadOnlyRecovery, setIsReadOnlyRecovery] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    dbRef.current = db;
  }, [db]);

  const performLoad = useCallback(async () => {
    setLoadError(null);
    try {
      const loaded = await loadDatabase();
      dbRef.current = loaded;
      readOnlyRef.current = false;
      setDb(loaded);
      setIsReadOnlyRecovery(false);
      setIsLoaded(true);
    } catch (error) {
      readOnlyRef.current = true;
      setIsReadOnlyRecovery(true);
      setLoadError(error instanceof Error ? error.message : String(error));
      setIsLoaded(true);
    }
  }, []);

  useEffect(() => {
    void performLoad();
  }, [performLoad]);

  // Apply dark mode class, color-scheme, and <html lang> to documentElement
  useEffect(() => {
    const root = document.documentElement;
    if (db.preferences.isDarkMode) {
      root.classList.add('dark');
      root.style.colorScheme = 'dark';
    } else {
      root.classList.remove('dark');
      root.style.colorScheme = 'light';
    }
    root.lang = db.preferences.language;
  }, [db.preferences.isDarkMode, db.preferences.language]);

  const startFreshAfterLoadFailure = useCallback(async () => {
    const fresh = createEmptyDatabase();
    readOnlyRef.current = false;
    setIsReadOnlyRecovery(false);
    setLoadError(null);
    dbRef.current = fresh;
    setDb(fresh);
    try {
      await saveDatabase(fresh);
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      setSaveError(msg);
      throw error;
    }
  }, []);

  /**
   * Serializes state mutations & disk writes; rolls back in-memory state and rethrows
   * if disk persistence fails (matching macOS `modelContext.rollback()`).
   * Blocks disk writes when in read-only recovery mode after a startup load failure.
   */
  const updateDatabase = useCallback(
    async (updater: (prev: DatabaseSnapshot) => DatabaseSnapshot): Promise<void> => {
      const run = saveChainRef.current.catch(() => undefined).then(async () => {
        if (readOnlyRef.current) {
          const msg = t(
            {
              ru: 'Приложение работает в защищённом режиме после ошибки чтения БД. Сохранение на диск заблокировано, чтобы не перезаписать ваши данные.',
              uk: 'Застосунок працює в захищеному режимі після помилки читання БД. Збереження на диск заблоковано, щоб не перезаписати ваші дані.',
              en: 'Read-only recovery mode is active after a database load failure. Saving is blocked to protect your data on disk.',
            },
            dbRef.current.preferences.language
          );
          setSaveError(msg);
          throw new Error(msg);
        }

        const previous = dbRef.current;
        const next = updater(previous);
        dbRef.current = next;
        setDb(next);

        try {
          await saveDatabase(next);
        } catch (error) {
          // Roll back optimistic state on persistence failure
          dbRef.current = previous;
          setDb(previous);
          const msg = error instanceof Error ? error.message : String(error);
          setSaveError(msg);
          throw error;
        }
      });

      saveChainRef.current = run.catch(() => undefined);
      return run;
    },
    []
  );

  const updatePreferences = useCallback(
    async (patch: Partial<AppPreferencesState>) => {
      await updateDatabase((prev) => ({
        ...prev,
        preferences: {
          ...prev.preferences,
          ...patch,
        },
      }));
    },
    [updateDatabase]
  );

  const addStream = useCallback(
    async (input: AddStreamInput): Promise<IncomeStream> => {
      let created: IncomeStream | null = null;
      await updateDatabase((cur) => {
        const nextOrder =
          cur.incomeStreams.reduce((max, s) => (s.sortOrder > max ? s.sortOrder : max), -1) + 1;
        created = {
          id: crypto.randomUUID().toUpperCase(),
          name: input.name.trim(),
          icon: input.icon,
          template: input.template,
          sortOrder: nextOrder,
          createdAt: toSwiftIso8601(new Date()),
        };
        return {
          ...cur,
          incomeStreams: [...cur.incomeStreams, created],
        };
      });
      return created!;
    },
    [updateDatabase]
  );

  const deleteStream = useCallback(
    async (streamId: string) => {
      await updateDatabase((prev) => {
        const target = prev.incomeStreams.find((s) => s.id === streamId);
        if (!target) return prev;
        return {
          ...prev,
          incomeStreams: prev.incomeStreams.filter((s) => s.id !== streamId),
          customEntries:
            target.template === 'custom'
              ? prev.customEntries.filter((e) => e.streamID !== streamId)
              : prev.customEntries,
        };
      });
    },
    [updateDatabase]
  );

  const upsertDeal = useCallback(
    async (deal: Deal) => {
      await updateDatabase((prev) => {
        const exists = prev.deals.some((d) => d.id === deal.id);
        return {
          ...prev,
          deals: exists
            ? prev.deals.map((d) => (d.id === deal.id ? deal : d))
            : [deal, ...prev.deals],
        };
      });
    },
    [updateDatabase]
  );

  const deleteDeal = useCallback(
    async (dealId: string) => {
      await updateDatabase((prev) => ({
        ...prev,
        deals: prev.deals.filter((d) => d.id !== dealId),
      }));
    },
    [updateDatabase]
  );

  const duplicateDeal = useCallback(
    async (deal: Deal) => {
      await updateDatabase((prev) => {
        const suffix = t(
          { ru: '(копия)', uk: '(копія)', en: '(copy)' },
          prev.preferences.language
        );
        const copy: Deal = {
          ...deal,
          id: crypto.randomUUID().toUpperCase(),
          title: `${deal.title} ${suffix}`,
          sellPrice: 0,
          status: 'В наличии',
          buyDate: toSwiftIso8601(new Date()),
          sellDate: null,
          serialNumber: '',
        };
        return {
          ...prev,
          deals: [copy, ...prev.deals],
        };
      });
    },
    [updateDatabase]
  );

  const markDealSold = useCallback(
    async (dealId: string, sellPrice: number) => {
      const nowIso = toSwiftIso8601(new Date());
      await updateDatabase((prev) => ({
        ...prev,
        deals: prev.deals.map((d) =>
          d.id === dealId
            ? {
                ...d,
                status: 'Продано',
                sellPrice,
                sellDate: d.sellDate ?? nowIso,
              }
            : d
        ),
      }));
    },
    [updateDatabase]
  );

  const upsertCustomEntry = useCallback(
    async (entry: CustomIncomeEntry) => {
      await updateDatabase((prev) => {
        const exists = prev.customEntries.some((e) => e.id === entry.id);
        return {
          ...prev,
          customEntries: exists
            ? prev.customEntries.map((e) => (e.id === entry.id ? entry : e))
            : [entry, ...prev.customEntries],
        };
      });
    },
    [updateDatabase]
  );

  const deleteCustomEntry = useCallback(
    async (entryId: string) => {
      await updateDatabase((prev) => ({
        ...prev,
        customEntries: prev.customEntries.filter((e) => e.id !== entryId),
      }));
    },
    [updateDatabase]
  );

  const upsertITEntry = useCallback(
    async (entry: ITProjectEntry) => {
      await updateDatabase((prev) => {
        const exists = prev.itEntries.some((e) => e.id === entry.id);
        return {
          ...prev,
          itEntries: exists
            ? prev.itEntries.map((e) => (e.id === entry.id ? entry : e))
            : [entry, ...prev.itEntries],
        };
      });
    },
    [updateDatabase]
  );

  const deleteITEntry = useCallback(
    async (entryId: string) => {
      await updateDatabase((prev) => ({
        ...prev,
        itEntries: prev.itEntries.filter((e) => e.id !== entryId),
      }));
    },
    [updateDatabase]
  );

  const upsertDJEntry = useCallback(
    async (entry: DJEntry) => {
      await updateDatabase((prev) => {
        const exists = prev.djEntries.some((e) => e.id === entry.id);
        return {
          ...prev,
          djEntries: exists
            ? prev.djEntries.map((e) => (e.id === entry.id ? entry : e))
            : [entry, ...prev.djEntries],
        };
      });
    },
    [updateDatabase]
  );

  const deleteDJEntry = useCallback(
    async (entryId: string) => {
      await updateDatabase((prev) => ({
        ...prev,
        djEntries: prev.djEntries.filter((e) => e.id !== entryId),
      }));
    },
    [updateDatabase]
  );

  const upsertWaiterEntry = useCallback(
    async (entry: WaiterEntry) => {
      await updateDatabase((prev) => {
        const exists = prev.waiterEntries.some((e) => e.id === entry.id);
        return {
          ...prev,
          waiterEntries: exists
            ? prev.waiterEntries.map((e) => (e.id === entry.id ? entry : e))
            : [entry, ...prev.waiterEntries],
        };
      });
    },
    [updateDatabase]
  );

  const deleteWaiterEntry = useCallback(
    async (entryId: string) => {
      await updateDatabase((prev) => ({
        ...prev,
        waiterEntries: prev.waiterEntries.filter((e) => e.id !== entryId),
      }));
    },
    [updateDatabase]
  );

  const upsertSideJob = useCallback(
    async (entry: SideJobEntry) => {
      await updateDatabase((prev) => {
        const exists = prev.sideJobs.some((e) => e.id === entry.id);
        return {
          ...prev,
          sideJobs: exists
            ? prev.sideJobs.map((e) => (e.id === entry.id ? entry : e))
            : [entry, ...prev.sideJobs],
        };
      });
    },
    [updateDatabase]
  );

  const deleteSideJob = useCallback(
    async (entryId: string) => {
      await updateDatabase((prev) => ({
        ...prev,
        sideJobs: prev.sideJobs.filter((e) => e.id !== entryId),
      }));
    },
    [updateDatabase]
  );

  const toggleSideJobPaid = useCallback(
    async (entryId: string) => {
      await updateDatabase((prev) => ({
        ...prev,
        sideJobs: prev.sideJobs.map((j) =>
          j.id === entryId ? { ...j, isPaid: !j.isPaid } : j
        ),
      }));
    },
    [updateDatabase]
  );

  const loadDemoProfile = useCallback(async () => {
    await updateDatabase((prev) => loadDemoIntoSnapshot(prev));
  }, [updateDatabase]);

  const importProfileFromJson = useCallback(
    async (jsonText: string): Promise<ImportStats> => {
      const payload = decodeBackupPayload(jsonText);
      let capturedStats: ImportStats = {
        importedStreams: 0,
        importedRecords: 0,
        skippedDuplicates: 0,
      };
      await updateDatabase((prev) => {
        const { next, stats } = mergeBackupIntoSnapshot(prev, payload);
        capturedStats = stats;
        return next;
      });
      return capturedStats;
    },
    [updateDatabase]
  );

  const resetAllData = useCallback(async () => {
    await updateDatabase((prev) => ({
      ...createEmptyDatabase(),
      preferences: prev.preferences,
    }));
  }, [updateDatabase]);

  const clearSaveError = useCallback(() => setSaveError(null), []);

  const value = useMemo<AppStoreContextValue>(
    () => ({
      db,
      isLoaded,
      loadError,
      isReadOnlyRecovery,
      isDark: db.preferences.isDarkMode,
      currency: db.preferences.currency,
      lang: db.preferences.language,
      saveError,
      clearSaveError,
      retryLoad: performLoad,
      startFreshAfterLoadFailure,
      updateDatabase,
      updatePreferences,
      addStream,
      deleteStream,
      upsertDeal,
      deleteDeal,
      duplicateDeal,
      markDealSold,
      upsertCustomEntry,
      deleteCustomEntry,
      upsertITEntry,
      deleteITEntry,
      upsertDJEntry,
      deleteDJEntry,
      upsertWaiterEntry,
      deleteWaiterEntry,
      upsertSideJob,
      deleteSideJob,
      toggleSideJobPaid,
      loadDemoProfile,
      importProfileFromJson,
      resetAllData,
    }),
    [
      db,
      isLoaded,
      loadError,
      isReadOnlyRecovery,
      saveError,
      clearSaveError,
      performLoad,
      startFreshAfterLoadFailure,
      updateDatabase,
      updatePreferences,
      addStream,
      deleteStream,
      upsertDeal,
      deleteDeal,
      duplicateDeal,
      markDealSold,
      upsertCustomEntry,
      deleteCustomEntry,
      upsertITEntry,
      deleteITEntry,
      upsertDJEntry,
      deleteDJEntry,
      upsertWaiterEntry,
      deleteWaiterEntry,
      upsertSideJob,
      deleteSideJob,
      toggleSideJobPaid,
      loadDemoProfile,
      importProfileFromJson,
      resetAllData,
    ]
  );

  return <AppStoreContext.Provider value={value}>{children}</AppStoreContext.Provider>;
}

export function useAppStore(): AppStoreContextValue {
  const ctx = useContext(AppStoreContext);
  if (!ctx) {
    throw new Error('useAppStore must be used inside AppStoreProvider');
  }
  return ctx;
}
