import { app, BrowserWindow, dialog, ipcMain, Menu, session } from 'electron';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { createEmptyDatabase, type DatabaseSnapshot } from '../src/domain/types';
import { readDatabaseFile, writeDatabaseFile, writeTextFileAtomic } from './fileStore';

const DB_FILENAME = 'resaleai-db.json';
const MAX_IMPORT_FILE_BYTES = 50 * 1024 * 1024; // 50 MB safety cap

function getDatabasePath(): string {
  return path.join(app.getPath('userData'), DB_FILENAME);
}

async function detectInitialDarkMode(): Promise<boolean> {
  try {
    const snapshot = await readDatabaseFile<Partial<DatabaseSnapshot>>(
      getDatabasePath(),
      createEmptyDatabase
    );
    return snapshot.preferences?.isDarkMode === true;
  } catch {
    return false;
  }
}

function configureMenu(): void {
  if (!app.isPackaged) return;

  // Minimal offline production menu retaining clipboard shortcuts while removing Reload/DevTools.
  const template: Electron.MenuItemConstructorOptions[] = [
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' },
      ],
    },
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function configureCsp(): void {
  const devServerUrl = process.env.VITE_DEV_SERVER_URL;
  const csp = devServerUrl
    ? "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self' ws: http:;"
    : "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self';";

  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    callback({
      responseHeaders: {
        ...details.responseHeaders,
        'Content-Security-Policy': [csp],
      },
    });
  });
}

async function createWindow(): Promise<BrowserWindow> {
  const isDark = await detectInitialDarkMode();
  const devServerUrl = process.env.VITE_DEV_SERVER_URL;
  const allowedDevOrigin = devServerUrl ? new URL(devServerUrl).origin : null;

  const win = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 960,
    minHeight: 640,
    title: 'ResaleAI',
    icon: path.join(__dirname, '../build/icon.png'),
    autoHideMenuBar: process.platform === 'win32',
    backgroundColor: isDark ? '#0a171f' : '#296b80',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  // Strict offline app: deny external window opens & unintended drag-drop navigations.
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (event, targetUrl) => {
    if (allowedDevOrigin) {
      try {
        if (new URL(targetUrl).origin === allowedDevOrigin) return;
      } catch {
        // fall through to preventDefault
      }
    }
    event.preventDefault();
  });

  try {
    if (devServerUrl) {
      await win.loadURL(devServerUrl);
    } else {
      await win.loadFile(path.join(__dirname, '../dist/index.html'));
    }
  } catch (error) {
    dialog.showErrorBox(
      'ResaleAI',
      `Failed to load application UI: ${error instanceof Error ? error.message : String(error)}`
    );
  }

  return win;
}

function registerIpcHandlers(): void {
  ipcMain.handle('db:load', async () => {
    return readDatabaseFile<DatabaseSnapshot>(getDatabasePath(), createEmptyDatabase);
  });

  ipcMain.handle('db:save', async (_event, snapshot: unknown) => {
    if (snapshot === null || typeof snapshot !== 'object' || Array.isArray(snapshot)) {
      throw new Error('Invalid database snapshot payload.');
    }
    await writeDatabaseFile<DatabaseSnapshot>(getDatabasePath(), snapshot as DatabaseSnapshot);
  });

  ipcMain.handle('dialog:openJson', async () => {
    const win = BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0];
    const result = win
      ? await dialog.showOpenDialog(win, {
          properties: ['openFile'],
          filters: [{ name: 'JSON Profile', extensions: ['json'] }],
        })
      : await dialog.showOpenDialog({
          properties: ['openFile'],
          filters: [{ name: 'JSON Profile', extensions: ['json'] }],
        });

    if (result.canceled || result.filePaths.length === 0) {
      return { canceled: true };
    }

    const filePath = result.filePaths[0];
    const stat = await fs.stat(filePath);
    if (stat.size > MAX_IMPORT_FILE_BYTES) {
      throw new Error('Selected JSON file exceeds the 50 MB size limit.');
    }

    const content = await fs.readFile(filePath, 'utf8');
    return {
      canceled: false,
      fileName: path.basename(filePath),
      content,
    };
  });

  ipcMain.handle(
    'dialog:saveFile',
    async (
      _event,
      options: {
        defaultPath?: unknown;
        content?: unknown;
        filters?: Array<{ name: string; extensions: string[] }>;
      }
    ) => {
      if (
        !options ||
        typeof options.defaultPath !== 'string' ||
        typeof options.content !== 'string'
      ) {
        throw new Error('Invalid saveFile dialog payload.');
      }

      const win = BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0];
      const dialogOptions = {
        defaultPath: options.defaultPath,
        filters: Array.isArray(options.filters) ? options.filters : undefined,
      };
      const result = win
        ? await dialog.showSaveDialog(win, dialogOptions)
        : await dialog.showSaveDialog(dialogOptions);

      if (result.canceled || !result.filePath) {
        return { canceled: true };
      }

      await writeTextFileAtomic(result.filePath, options.content);
      return {
        canceled: false,
        fileName: path.basename(result.filePath),
      };
    }
  );

  ipcMain.handle('app:getInfo', () => {
    return {
      version: app.getVersion(),
      platform: process.platform,
    };
  });
}

// Enforce single instance on Windows so two windows never race on resaleai-db.json.
const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    const existing = BrowserWindow.getAllWindows()[0];
    if (existing) {
      if (existing.isMinimized()) existing.restore();
      existing.focus();
    }
  });

  void app.whenReady().then(async () => {
    configureMenu();
    configureCsp();
    registerIpcHandlers();
    await createWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        void createWindow();
      }
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}
