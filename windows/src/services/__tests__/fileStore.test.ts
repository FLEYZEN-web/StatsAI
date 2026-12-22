import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { readDatabaseFile, writeDatabaseFile } from '../../../electron/fileStore';
import { createEmptyDatabase, type DatabaseSnapshot } from '../../domain/types';

describe('Electron atomic fileStore', () => {
  let tempDir: string;
  let dbPath: string;

  beforeEach(async () => {
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'resaleai-store-'));
    dbPath = path.join(tempDir, 'resaleai-db.json');
  });

  afterEach(async () => {
    await fs.rm(tempDir, { recursive: true, force: true });
  });

  it('returns empty database when file does not exist', async () => {
    const result = await readDatabaseFile<DatabaseSnapshot>(dbPath, createEmptyDatabase);
    expect(result).toEqual(createEmptyDatabase());
  });

  it('writes and reads back database snapshots cleanly', async () => {
    const sample = createEmptyDatabase();
    sample.preferences.currency = 'USD';

    await writeDatabaseFile(dbPath, sample);
    const loaded = await readDatabaseFile<DatabaseSnapshot>(dbPath, createEmptyDatabase);
    expect(loaded.preferences.currency).toBe('USD');
  });

  it('creates .bak on overwrite and recovers when main JSON is corrupted', async () => {
    const v1 = createEmptyDatabase();
    v1.preferences.currency = 'EUR';
    await writeDatabaseFile(dbPath, v1);

    const v2 = createEmptyDatabase();
    v2.preferences.currency = 'USD';
    await writeDatabaseFile(dbPath, v2);

    const backupRaw = await fs.readFile(`${dbPath}.bak`, 'utf8');
    expect((JSON.parse(backupRaw) as DatabaseSnapshot).preferences.currency).toBe('EUR');

    // Corrupt main file and verify recovery from .bak
    await fs.writeFile(dbPath, '{not valid json', 'utf8');
    const recovered = await readDatabaseFile<DatabaseSnapshot>(dbPath, createEmptyDatabase);
    expect(recovered.preferences.currency).toBe('EUR');
  });

  it('serializes concurrent writes without corrupting JSON or leaving temp files', async () => {
    const writes = Array.from({ length: 12 }, (_, idx) => {
      const snap = createEmptyDatabase();
      snap.preferences.monthlyGoal = 10000 + idx * 1000;
      return writeDatabaseFile(dbPath, snap);
    });
    await Promise.all(writes);

    const loaded = await readDatabaseFile<DatabaseSnapshot>(dbPath, createEmptyDatabase);
    expect(loaded.preferences.monthlyGoal).toBe(21000);

    const dirEntries = await fs.readdir(tempDir);
    expect(dirEntries.filter((name) => name.endsWith('.tmp'))).toHaveLength(0);
  });

  it('reads database files containing a leading UTF-8 BOM', async () => {
    const sample = createEmptyDatabase();
    sample.preferences.currency = 'EUR';
    await fs.writeFile(dbPath, `\uFEFF${JSON.stringify(sample)}`, 'utf8');

    const loaded = await readDatabaseFile<DatabaseSnapshot>(dbPath, createEmptyDatabase);
    expect(loaded.preferences.currency).toBe('EUR');
  });
});
