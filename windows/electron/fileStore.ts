import crypto from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';

const RETRYABLE_FS_CODES = new Set(['EPERM', 'EBUSY', 'EACCES']);
const MAX_FS_RETRIES = 5;
const writeQueues = new Map<string, Promise<void>>();

function stripUtf8Bom(text: string): string {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

function getErrnoCode(error: unknown): string | undefined {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const code = (error as NodeJS.ErrnoException).code;
    return typeof code === 'string' ? code : undefined;
  }
  return undefined;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function withWindowsRetry<T>(operation: () => Promise<T>): Promise<T> {
  let attempt = 0;
  for (;;) {
    try {
      return await operation();
    } catch (error) {
      const code = getErrnoCode(error);
      if (!code || !RETRYABLE_FS_CODES.has(code) || attempt >= MAX_FS_RETRIES - 1) {
        throw error;
      }
      const delayMs = 25 * Math.pow(2, attempt);
      attempt += 1;
      await sleep(delayMs);
    }
  }
}

async function fileExists(targetPath: string): Promise<boolean> {
  try {
    await fs.access(targetPath);
    return true;
  } catch {
    return false;
  }
}

function enqueueForPath(targetPath: string, task: () => Promise<void>): Promise<void> {
  const key = path.resolve(targetPath);
  const previous = writeQueues.get(key) ?? Promise.resolve();
  const next = previous.catch(() => undefined).then(task);
  writeQueues.set(key, next);
  void next.finally(() => {
    if (writeQueues.get(key) === next) {
      writeQueues.delete(key);
    }
  });
  return next;
}

async function writeTempAndFlush(tmpPath: string, content: string): Promise<void> {
  const handle = await fs.open(tmpPath, 'w');
  try {
    await handle.writeFile(content, 'utf8');
    await handle.sync();
  } finally {
    await handle.close();
  }
}

/**
 * Reads a JSON database file with UTF-8 BOM tolerance and fallback to `<filePath>.bak`
 * if the main file is missing/corrupted. Returns `createEmpty()` when neither file exists.
 */
export async function readDatabaseFile<T>(
  filePath: string,
  createEmpty: () => T
): Promise<T> {
  let mainError: unknown = null;

  try {
    const raw = await withWindowsRetry(() => fs.readFile(filePath, 'utf8'));
    return JSON.parse(stripUtf8Bom(raw)) as T;
  } catch (error) {
    if (getErrnoCode(error) === 'ENOENT') {
      const backupPath = `${filePath}.bak`;
      if (!(await fileExists(backupPath))) {
        return createEmpty();
      }
      mainError = error;
    } else {
      mainError = error;
    }
  }

  const backupPath = `${filePath}.bak`;
  try {
    const backupRaw = await withWindowsRetry(() => fs.readFile(backupPath, 'utf8'));
    return JSON.parse(stripUtf8Bom(backupRaw)) as T;
  } catch (backupError) {
    const mainMsg = mainError instanceof Error ? mainError.message : String(mainError);
    const bakMsg = backupError instanceof Error ? backupError.message : String(backupError);
    throw new Error(`Failed to read database file (${mainMsg}) and backup (${bakMsg}).`);
  }
}

/**
 * Serialized, crash-safe atomic write with unique temp paths, fsync, `.bak` backup,
 * and Windows NTFS `EPERM`/`EBUSY`/`EACCES` retry with exponential backoff.
 */
export function writeDatabaseFile<T>(filePath: string, data: T): Promise<void> {
  return enqueueForPath(filePath, async () => {
    const dir = path.dirname(filePath);
    const tmpPath = `${filePath}.${process.pid}.${crypto.randomUUID()}.tmp`;
    const backupPath = `${filePath}.bak`;

    await fs.mkdir(dir, { recursive: true });
    const serialized = JSON.stringify(data, null, 2);

    try {
      await writeTempAndFlush(tmpPath, serialized);

      if (await fileExists(filePath)) {
        await withWindowsRetry(() => fs.copyFile(filePath, backupPath));
      }

      await withWindowsRetry(() => fs.rename(tmpPath, filePath));
    } catch (error) {
      await fs.unlink(tmpPath).catch(() => undefined);
      throw error;
    }
  });
}

/**
 * Serialized atomic write for UTF-8 export files (JSON / CSV) with unique temp path & retry.
 */
export function writeTextFileAtomic(filePath: string, content: string): Promise<void> {
  return enqueueForPath(filePath, async () => {
    const dir = path.dirname(filePath);
    const tmpPath = `${filePath}.${process.pid}.${crypto.randomUUID()}.tmp`;

    await fs.mkdir(dir, { recursive: true });
    try {
      await writeTempAndFlush(tmpPath, content);
      await withWindowsRetry(() => fs.rename(tmpPath, filePath));
    } catch (error) {
      await fs.unlink(tmpPath).catch(() => undefined);
      throw error;
    }
  });
}
