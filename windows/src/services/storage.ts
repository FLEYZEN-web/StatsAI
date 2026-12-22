import { MAX_FINANCIAL_AMOUNT } from '../domain/formatters';
import {
  createEmptyDatabase,
  createEmptyPreferences,
  isAppCurrency,
  isAppLanguage,
  type AppPreferencesState,
  type DatabaseSnapshot,
} from '../domain/types';

export interface OpenJsonDialogResult {
  canceled: boolean;
  fileName?: string;
  content?: string;
}

export interface SaveFileDialogResult {
  canceled: boolean;
  fileName?: string;
}

export interface ResaleBridgeAPI {
  loadDatabase: () => Promise<DatabaseSnapshot>;
  saveDatabase: (snapshot: DatabaseSnapshot) => Promise<void>;
  openJsonFile: () => Promise<OpenJsonDialogResult>;
  saveTextFile: (options: {
    defaultPath: string;
    content: string;
    filters?: Array<{ name: string; extensions: string[] }>;
  }) => Promise<SaveFileDialogResult>;
  getAppInfo: () => Promise<{ version: string; platform: string }>;
}

declare global {
  interface Window {
    resaleAPI?: ResaleBridgeAPI;
  }
}

const LOCAL_STORAGE_KEY = 'resaleai_db_v4';

export function isElectronRuntime(): boolean {
  return typeof window !== 'undefined' && typeof window.resaleAPI !== 'undefined';
}

function sanitizePreferences(raw: Partial<AppPreferencesState> | null | undefined): AppPreferencesState {
  const defaults = createEmptyPreferences();
  if (!raw || typeof raw !== 'object') {
    return defaults;
  }
  const currency = isAppCurrency(raw.currency) ? raw.currency : defaults.currency;
  const language = isAppLanguage(raw.language) ? raw.language : defaults.language;
  const usdRate =
    typeof raw.usdRate === 'number' &&
    Number.isFinite(raw.usdRate) &&
    raw.usdRate > 0 &&
    raw.usdRate <= MAX_FINANCIAL_AMOUNT
      ? raw.usdRate
      : defaults.usdRate;
  const monthlyGoal =
    typeof raw.monthlyGoal === 'number' &&
    Number.isFinite(raw.monthlyGoal) &&
    raw.monthlyGoal >= 0 &&
    raw.monthlyGoal <= MAX_FINANCIAL_AMOUNT
      ? raw.monthlyGoal
      : defaults.monthlyGoal;
  const isDarkMode =
    typeof raw.isDarkMode === 'boolean' ? raw.isDarkMode : defaults.isDarkMode;

  return {
    currency,
    language,
    usdRate,
    monthlyGoal,
    isDarkMode,
  };
}

export function normalizeSnapshot(
  raw: Partial<DatabaseSnapshot> | null | undefined
): DatabaseSnapshot {
  const empty = createEmptyDatabase();
  if (!raw || typeof raw !== 'object') {
    return empty;
  }
  return {
    version: typeof raw.version === 'number' && Number.isInteger(raw.version) ? raw.version : empty.version,
    preferences: sanitizePreferences(raw.preferences),
    incomeStreams: Array.isArray(raw.incomeStreams) ? raw.incomeStreams : [],
    deals: Array.isArray(raw.deals) ? raw.deals : [],
    customEntries: Array.isArray(raw.customEntries) ? raw.customEntries : [],
    itEntries: Array.isArray(raw.itEntries) ? raw.itEntries : [],
    djEntries: Array.isArray(raw.djEntries) ? raw.djEntries : [],
    waiterEntries: Array.isArray(raw.waiterEntries) ? raw.waiterEntries : [],
    sideJobs: Array.isArray(raw.sideJobs) ? raw.sideJobs : [],
  };
}

export async function loadDatabase(): Promise<DatabaseSnapshot> {
  if (window.resaleAPI) {
    const raw = await window.resaleAPI.loadDatabase();
    return normalizeSnapshot(raw);
  }
  const rawText = localStorage.getItem(LOCAL_STORAGE_KEY);
  if (!rawText) {
    return createEmptyDatabase();
  }
  const cleaned = rawText.charCodeAt(0) === 0xfeff ? rawText.slice(1) : rawText;
  return normalizeSnapshot(JSON.parse(cleaned) as Partial<DatabaseSnapshot>);
}

export async function saveDatabase(snapshot: DatabaseSnapshot): Promise<void> {
  if (window.resaleAPI) {
    await window.resaleAPI.saveDatabase(snapshot);
    return;
  }
  localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(snapshot));
}

export async function pickAndReadJsonProfile(): Promise<OpenJsonDialogResult> {
  if (window.resaleAPI) {
    return window.resaleAPI.openJsonFile();
  }
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) {
        resolve({ canceled: true });
        return;
      }
      try {
        const content = await file.text();
        resolve({ canceled: false, fileName: file.name, content });
      } catch (error) {
        reject(error);
      }
    };
    input.oncancel = () => resolve({ canceled: true });
    input.click();
  });
}

export async function saveExportFile(
  defaultFileName: string,
  content: string,
  kind: 'json' | 'csv'
): Promise<SaveFileDialogResult> {
  if (window.resaleAPI) {
    return window.resaleAPI.saveTextFile({
      defaultPath: defaultFileName,
      content,
      filters:
        kind === 'json'
          ? [{ name: 'JSON Profile', extensions: ['json'] }]
          : [{ name: 'CSV Table', extensions: ['csv'] }],
    });
  }

  const mime = kind === 'json' ? 'application/json;charset=utf-8' : 'text/csv;charset=utf-8';
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = defaultFileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return { canceled: false, fileName: defaultFileName };
}
