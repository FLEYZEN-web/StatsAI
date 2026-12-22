import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { createEmptyDatabase } from '../../domain/types';
import { loadDemoIntoSnapshot } from '../demoData';
import {
  buildBackupPayload,
  buildCsvExport,
  csvEscape,
  csvNumber,
  decodeBackupPayload,
  encodeBackupPayload,
  mergeBackupIntoSnapshot,
  ProfileTransferError,
  sanitizeAmount,
  UTF8_BOM,
  type BackupPayload,
} from '../profileTransfer';
import { MAX_FINANCIAL_AMOUNT } from '../../domain/formatters';

const __dirname = dirname(fileURLToPath(import.meta.url));

describe('Profile transfer JSON v1–v4', () => {
  it('round-trips v3 payload', () => {
    const streamID = 'A1111111-1111-4111-8111-111111111101';
    const dealID = 'D1111111-1111-4111-8111-111111111101';
    const entryID = 'C1111111-1111-4111-8111-111111111101';
    const refDate = '2026-11-15T12:00:00Z';

    const payload: BackupPayload = {
      schemaVersion: 3,
      appVersion: '1.3',
      exportedAt: refDate,
      incomeStreams: [
        {
          id: streamID,
          name: 'Freelance',
          icon: 'laptopcomputer',
          template: 'custom',
          sortOrder: 0,
          createdAt: refDate,
        },
      ],
      deals: [
        {
          id: dealID,
          title: 'MacBook Air M2',
          category: 'Ноутбуки',
          buyPrice: 24000,
          sellPrice: 31000,
          deliveryCost: 300,
          repairCost: 200,
          status: 'Продано',
          platform: 'OLX',
          buyDate: refDate,
          sellDate: refDate,
          serialNumber: 'SN123',
          batteryHealth: '95%',
          condition: 'Mint',
          notes: 'Fast flip',
        },
      ],
      customEntries: [
        {
          id: entryID,
          streamID,
          date: refDate,
          title: 'Dashboard UI',
          clientOrVenue: 'Client A',
          amount: 15000,
          tipsOrBonus: 1000,
          expenses: 500,
          workingHours: '10h',
          isPaid: true,
          notes: '',
        },
      ],
      djEntries: [],
      waiterEntries: [],
      sideJobs: [],
    };

    const json = encodeBackupPayload(payload);
    const decoded = decodeBackupPayload(json);

    expect(decoded.schemaVersion).toBe(3);
    expect(decoded.appVersion).toBe('1.3');
    expect(decoded.incomeStreams?.length).toBe(1);
    expect(decoded.incomeStreams?.[0].id).toBe(streamID);
    expect(decoded.deals.length).toBe(1);
    expect(decoded.deals[0].title).toBe('MacBook Air M2');
    expect(decoded.customEntries?.length).toBe(1);
    expect(decoded.customEntries?.[0].amount).toBe(15000);
  });

  it('round-trips v4 payload with IT projects and strips fractional seconds from dates', () => {
    const start = '2026-12-08T12:00:00Z';
    const end = '2026-12-12T12:00:00Z';

    const empty = createEmptyDatabase();
    const withIt = {
      ...empty,
      incomeStreams: [
        {
          id: 'S1',
          name: 'IT',
          icon: 'laptopcomputer',
          template: 'it' as const,
          sortOrder: 0,
          createdAt: '2026-12-08T12:00:00.123Z',
        },
      ],
      itEntries: [
        {
          id: 'IT1',
          title: 'Map Vorex Express LLC',
          client: 'Vorex Express LLC',
          status: 'В работе' as const,
          currency: 'USD' as const,
          exchangeRate: 45.20710345,
          contractPrice: 600,
          receivedAmount: 300,
          expenses: 10,
          billingDate: '2026-12-12T12:00:00.789Z',
          startDate: start,
          endDate: end,
          manualDaysSpent: null,
          taskAndStack: 'Next.js 15, MapLibre GL',
          paymentNotes: '50% prepayment',
        },
      ],
    };

    const payload = buildBackupPayload(withIt, new Date('2026-12-12T12:34:56.789Z'));
    const json = encodeBackupPayload(payload);
    // macOS Swift JSONDecoder (.iso8601) rejects fractional seconds.
    expect(json).not.toMatch(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d+Z/);

    const decoded = decodeBackupPayload(json);
    expect(decoded.schemaVersion).toBe(4);
    expect(decoded.incomeStreams?.[0].template).toBe('it');
    expect(decoded.itEntries?.length).toBe(1);
    expect(decoded.itEntries?.[0].contractPrice).toBe(600);
    expect(decoded.itEntries?.[0].receivedAmount).toBe(300);
  });

  it('decodes legacy v1 payload with pay fallback and auto-creates streams', () => {
    const v1Json = JSON.stringify({
      schemaVersion: 1,
      appVersion: '1.0',
      exportedAt: '2026-05-01T12:00:00Z',
      deals: [],
      djEntries: [{ title: 'Club Set', pay: 4500, date: '2026-05-01T12:00:00Z' }],
      waiterEntries: [],
      sideJobs: [],
    });

    const decoded = decodeBackupPayload(v1Json);
    expect(decoded.schemaVersion).toBe(1);
    expect(decoded.incomeStreams).toBeUndefined();
    expect(decoded.djEntries[0].pay).toBe(4500);

    const { next, stats } = mergeBackupIntoSnapshot(createEmptyDatabase(), decoded);
    expect(stats.importedStreams).toBe(1);
    expect(stats.importedRecords).toBe(1);
    expect(next.incomeStreams[0].template).toBe('dj');
    expect(next.djEntries[0].fee).toBe(4500);
  });

  it('throws UNSUPPORTED_SCHEMA_VERSION for version 99', () => {
    const invalidJson = JSON.stringify({
      schemaVersion: 99,
      appVersion: '9.0',
      exportedAt: '2026-05-01T12:00:00Z',
      deals: [],
      djEntries: [],
      waiterEntries: [],
      sideJobs: [],
    });

    expect(() => decodeBackupPayload(invalidJson)).toThrow(ProfileTransferError);
    try {
      decodeBackupPayload(invalidJson);
    } catch (error) {
      expect(error).toBeInstanceOf(ProfileTransferError);
      expect((error as ProfileTransferError).code).toBe('UNSUPPORTED_SCHEMA_VERSION');
    }
  });

  it('sanitizes invalid and negative amounts', () => {
    expect(sanitizeAmount(null)).toBe(0);
    expect(sanitizeAmount(undefined)).toBe(0);
    expect(sanitizeAmount(-500)).toBe(0);
    expect(sanitizeAmount(Number.NaN)).toBe(0);
    expect(sanitizeAmount(Number.POSITIVE_INFINITY)).toBe(0);
    expect(sanitizeAmount(1234.5)).toBe(1234.5);
  });

  it('imports real ResaleAI/Profiles/Demo_Profile.json idempotently and exports v4 JSON + CSV', () => {
    const fixturePath = resolve(__dirname, '../../../../Profiles/Demo_Profile.json');
    const raw = readFileSync(fixturePath, 'utf8');
    const decoded = decodeBackupPayload(raw);

    const first = mergeBackupIntoSnapshot(createEmptyDatabase(), decoded);
    expect(first.stats.importedStreams).toBe(2);
    expect(first.stats.importedRecords).toBe(7); // 4 deals + 3 custom entries
    expect(first.stats.skippedDuplicates).toBe(0);
    expect(first.next.incomeStreams).toHaveLength(2);
    expect(first.next.deals).toHaveLength(4);
    expect(first.next.customEntries).toHaveLength(3);

    // Second import must skip every duplicate record
    const second = mergeBackupIntoSnapshot(first.next, decoded);
    expect(second.stats.importedStreams).toBe(0);
    expect(second.stats.importedRecords).toBe(0);
    expect(second.stats.skippedDuplicates).toBe(7);

    // Export back to v4 JSON and CSV
    const exportedJson = encodeBackupPayload(buildBackupPayload(first.next));
    expect(exportedJson).not.toMatch(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d+Z/);
    const reDecoded = decodeBackupPayload(exportedJson);
    expect(reDecoded.schemaVersion).toBe(4);
    expect(reDecoded.deals).toHaveLength(4);

    const csv = buildCsvExport(first.next);
    expect(csv.startsWith(UTF8_BOM)).toBe(true);
    expect(csv.split('\n')).toHaveLength(8); // header + 4 deals + 3 custom entries
  });

  it('decodes UTF-8 BOM profiles, deduplicates intra-file ID-less records, normalizes invalid dates, and ensures UUIDs on export', () => {
    const rawWithBom =
      '\uFEFF' +
      JSON.stringify({
        schemaVersion: 4,
        appVersion: '1.4',
        exportedAt: 'not-a-date',
        incomeStreams: [
          {
            id: 'not-a-uuid-stream',
            name: 'Custom Stream',
            icon: 'laptopcomputer',
            template: 'custom',
            sortOrder: 0,
            createdAt: '2026-12-01T12:00:00Z',
          },
        ],
        deals: [
          {
            title: '  iPhone 15 Pro  ',
            category: 'Смартфоны',
            buyPrice: 20000,
            sellPrice: 26000,
            status: 'Продано',
            platform: 'OLX',
            buyDate: '2026-12-01T12:00:00Z',
            sellDate: 'invalid-date',
          },
          {
            title: 'iPhone 15 Pro',
            category: 'Смартфоны',
            buyPrice: 20000,
            sellPrice: 26000,
            status: 'Продано',
            platform: 'OLX',
            buyDate: '2026-12-01T12:00:00Z',
            sellDate: null,
          },
        ],
        customEntries: [
          {
            streamID: 'not-a-uuid-stream',
            date: '2026-12-02T12:00:00Z',
            title: '  Logo  ',
            amount: 5000,
          },
          {
            streamID: 'not-a-uuid-stream',
            date: '2026-12-02T12:00:00Z',
            title: 'Logo',
            amount: 5000,
          },
        ],
        itEntries: [],
        djEntries: [],
        waiterEntries: [],
        sideJobs: [],
      });

    const decoded = decodeBackupPayload(rawWithBom);
    const { next, stats } = mergeBackupIntoSnapshot(createEmptyDatabase(), decoded);
    expect(next.deals).toHaveLength(1);
    expect(next.deals[0].sellDate).toBeNull();
    expect(next.customEntries).toHaveLength(1);
    expect(stats.skippedDuplicates).toBe(2);

    const exported = buildBackupPayload(next);
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    expect(exported.incomeStreams?.[0].id).toMatch(uuidRegex);
    expect(exported.customEntries?.[0].streamID).toBe(exported.incomeStreams?.[0].id);
    expect(exported.deals[0].id).toMatch(uuidRegex);
  });

  it('rejects malformed non-array optional sections in backup payloads', () => {
    const badJson = JSON.stringify({
      schemaVersion: 4,
      appVersion: '1.4',
      exportedAt: '2026-12-01T12:00:00Z',
      deals: [],
      djEntries: [],
      waiterEntries: [],
      sideJobs: [],
      itEntries: 'corrupted',
    });
    expect(() => decodeBackupPayload(badJson)).toThrow(ProfileTransferError);
  });
});

describe('CSV escaping & numeric export', () => {
  it('escapes RFC 4180 cells and neutralizes formula injection prefixes', () => {
    expect(csvEscape('MacBook Air')).toBe('MacBook Air');
    expect(csvEscape('Air, M2')).toBe('"Air, M2"');
    expect(csvEscape('13" Pro')).toBe('"13"" Pro"');
    expect(csvEscape('Line1\nLine2')).toBe('"Line1\nLine2"');

    expect(csvEscape('=SUM(A1:A5)')).toBe("'=SUM(A1:A5)");
    expect(csvEscape(' =SUM(A1:A5)')).toBe("' =SUM(A1:A5)");
    expect(csvEscape('  +1+1')).toBe("'  +1+1");
    expect(UTF8_BOM).toBe('\uFEFF');
    expect(csvEscape("+cmd|' /C calc'!A0")).toBe("'+cmd|' /C calc'!A0");
    expect(csvEscape('-2+3')).toBe("'-2+3");
    expect(csvEscape('@SUM(1,2)')).toBe('"\'@SUM(1,2)"');
  });

  it('preserves negative numbers and rejects non-finite or overflowing values', () => {
    expect(csvNumber(12500.5)).toBe('12500.50');
    expect(csvNumber(-1500.25)).toBe('-1500.25');
    expect(csvNumber(0)).toBe('0.00');
    expect(() => csvNumber(Number.NaN)).toThrow(ProfileTransferError);
    expect(() => csvNumber(Number.POSITIVE_INFINITY)).toThrow(ProfileTransferError);
    expect(() => csvNumber(MAX_FINANCIAL_AMOUNT + 1)).toThrow(ProfileTransferError);
  });
});

describe('DemoDataLoader', () => {
  it('loads 6 deals, 2 streams, and 4 custom entries', () => {
    const next = loadDemoIntoSnapshot(createEmptyDatabase(), new Date('2026-12-21T12:00:00Z'));
    expect(next.deals).toHaveLength(6);
    expect(next.incomeStreams).toHaveLength(2);
    expect(next.customEntries).toHaveLength(4);
  });
});
