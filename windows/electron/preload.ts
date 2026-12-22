import { contextBridge, ipcRenderer } from 'electron';
import type { DatabaseSnapshot } from '../src/domain/types';

export interface OpenJsonDialogResult {
  canceled: boolean;
  fileName?: string;
  content?: string;
}

export interface SaveFileDialogOptions {
  defaultPath: string;
  content: string;
  filters?: Array<{ name: string; extensions: string[] }>;
}

export interface SaveFileDialogResult {
  canceled: boolean;
  fileName?: string;
}

export interface AppInfo {
  version: string;
  platform: string;
}

const resaleAPI = {
  loadDatabase: (): Promise<DatabaseSnapshot> => ipcRenderer.invoke('db:load'),
  saveDatabase: (snapshot: DatabaseSnapshot): Promise<void> =>
    ipcRenderer.invoke('db:save', snapshot),
  openJsonFile: (): Promise<OpenJsonDialogResult> => ipcRenderer.invoke('dialog:openJson'),
  saveTextFile: (options: SaveFileDialogOptions): Promise<SaveFileDialogResult> =>
    ipcRenderer.invoke('dialog:saveFile', options),
  getAppInfo: (): Promise<AppInfo> => ipcRenderer.invoke('app:getInfo'),
};

contextBridge.exposeInMainWorld('resaleAPI', resaleAPI);
