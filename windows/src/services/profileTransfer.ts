import {
  getCustomEntryNetIncome,
  getDealNetProfit,
  getDJEntryNetIncome,
  getITNetIncomeInBase,
  getITNetIncomeInProjectCurrency,
  getWaiterTotalEarnings,
  isDealSold,
  isDJEntryCompleted,
  isSameCalendarDay,
} from '../domain/calculations';
import {
  editableNumberString,
  MAX_FINANCIAL_AMOUNT,
  shortDateString,
  toSwiftIso8601,
} from '../domain/formatters';
import {
  APP_VERSION,
  CURRENT_SCHEMA_VERSION,
  DEFAULT_USD_RATE,
  isAppCurrency,
  parseDealStatus,
  parseDJEntryType,
  parseDJStatus,
  parseIncomeStreamTemplate,
  parseITProjectStatus,
  parseSalePlatform,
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

export const SUPPORTED_SCHEMA_VERSIONS: readonly number[] = [1, 2, 3, 4];
export const UTF8_BOM = '\uFEFF';
const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// MARK: - DTO Interfaces (mirroring Swift BackupPayload v1–v4)

export interface IncomeStreamDTO {
  id: string;
  name: string;
  icon: string;
  template: string;
  sortOrder: number;
  createdAt?: string | null;
}

export interface CustomIncomeEntryDTO {
  id?: string | null;
  streamID: string;
  date: string;
  title: string;
  clientOrVenue?: string | null;
  amount: number;
  tipsOrBonus?: number | null;
  expenses?: number | null;
  workingHours?: string | null;
  isPaid?: boolean | null;
  notes?: string | null;
}

export interface DealDTO {
  id?: string | null;
  title: string;
  category: string;
  buyPrice: number;
  sellPrice: number;
  deliveryCost: number;
  repairCost: number;
  status: string;
  platform: string;
  buyDate: string;
  sellDate?: string | null;
  serialNumber?: string | null;
  batteryHealth?: string | null;
  condition?: string | null;
  notes?: string | null;
}

export interface DJEntryDTO {
  id?: string | null;
  title: string;
  venueOrPlatform?: string | null;
  type?: string | null;
  status?: string | null;
  fee?: number | null;
  pay?: number | null; // legacy v1 fallback
  tips?: number | null;
  expenses?: number | null;
  durationMinutes?: number | null;
  workingHours?: string | null;
  bpmRange?: string | null;
  genre?: string | null;
  date: string;
  notes?: string | null;
}

export interface WaiterEntryDTO {
  id?: string | null;
  date: string;
  shiftBasePay?: number | null;
  tips?: number | null;
  bonus?: number | null;
  totalReported?: number | null;
  venue?: string | null;
  notes?: string | null;
}

export interface SideJobDTO {
  id?: string | null;
  date: string;
  title: string;
  workingHours?: string | null;
  pay: number;
  isPaid?: boolean | null;
  notes?: string | null;
}

export interface ITProjectDTO {
  id?: string | null;
  title: string;
  client?: string | null;
  status?: string | null;
  currency?: string | null;
  exchangeRate?: number | null;
  contractPrice?: number | null;
  receivedAmount: number;
  expenses?: number | null;
  billingDate: string;
  startDate?: string | null;
  endDate?: string | null;
  manualDaysSpent?: number | null;
  taskAndStack?: string | null;
  paymentNotes?: string | null;
}

export interface BackupPayload {
  schemaVersion: number;
  appVersion: string;
  exportedAt: string;
  incomeStreams?: IncomeStreamDTO[] | null;
  deals: DealDTO[];
  customEntries?: CustomIncomeEntryDTO[] | null;
  itEntries?: ITProjectDTO[] | null;
  djEntries: DJEntryDTO[];
  waiterEntries: WaiterEntryDTO[];
  sideJobs: SideJobDTO[];
}

export type ProfileTransferErrorCode =
  | 'UNSUPPORTED_SCHEMA_VERSION'
  | 'INVALID_NUMERIC_VALUE'
  | 'INVALID_JSON';

export class ProfileTransferError extends Error {
  readonly code: ProfileTransferErrorCode;
  readonly detail?: unknown;

  constructor(code: ProfileTransferErrorCode, message: string, detail?: unknown) {
    super(message);
    this.name = 'ProfileTransferError';
    this.code = code;
    this.detail = detail;
  }
}

export interface ImportStats {
  importedStreams: number;
  importedRecords: number;
  skippedDuplicates: number;
}

// MARK: - Sanitization & CSV Helpers

function makeId(): string {
  return crypto.randomUUID().toUpperCase();
}

function ensureUuid(raw: unknown): string {
  if (typeof raw === 'string' && UUID_REGEX.test(raw.trim())) {
    return raw.trim().toUpperCase();
  }
  return makeId();
}

function safeString(raw: unknown, fallback = ''): string {
  return typeof raw === 'string' ? raw : fallback;
}

function safeTrimmedString(raw: unknown, fallback = ''): string {
  return typeof raw === 'string' ? raw.trim() : fallback;
}

function safePositiveInt(raw: unknown, fallback: number, max = 1_000_000): number {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    const rounded = Math.round(raw);
    if (rounded >= 1 && rounded <= max) return rounded;
  }
  return fallback;
}

function safeOptionalPositiveInt(raw: unknown, max = 3650): number | null {
  if (typeof raw === 'number' && Number.isFinite(raw) && Number.isInteger(raw)) {
    if (raw >= 1 && raw <= max) return raw;
  }
  return null;
}

function normalizeIsoDate(raw: unknown, fallbackIso: string): string {
  if (typeof raw === 'string' && raw.trim().length > 0) {
    const parsed = new Date(raw);
    if (Number.isFinite(parsed.getTime())) {
      return toSwiftIso8601(parsed);
    }
  }
  return fallbackIso;
}

function normalizeOptionalIsoDate(raw: unknown): string | null {
  if (typeof raw === 'string' && raw.trim().length > 0) {
    const parsed = new Date(raw);
    if (Number.isFinite(parsed.getTime())) {
      return toSwiftIso8601(parsed);
    }
  }
  return null;
}

export function sanitizeAmount(value: number | null | undefined): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    return 0;
  }
  return Math.min(value, MAX_FINANCIAL_AMOUNT);
}

/**
 * Formats a numeric CSV cell preserving legitimate negative numbers with ASCII `-`.
 * Throws `ProfileTransferError('INVALID_NUMERIC_VALUE')` for non-finite or out-of-bounds values.
 */
export function csvNumber(value: number): string {
  if (
    typeof value !== 'number' ||
    !Number.isFinite(value) ||
    Math.abs(value) > MAX_FINANCIAL_AMOUNT
  ) {
    throw new ProfileTransferError(
      'INVALID_NUMERIC_VALUE',
      `Invalid or out-of-bounds financial amount: ${String(value)}`,
      value
    );
  }
  return value.toFixed(2);
}

const FORMULA_TRIGGERS = new Set(['=', '+', '-', '@', '\t', '\r']);

/**
 * RFC 4180 CSV escaping for text cells with spreadsheet formula-injection neutralization
 * (checking both the first character and the first non-whitespace character).
 */
export function csvEscape(raw: string): string {
  let value = raw;
  const firstChar = value.length > 0 ? value[0] : undefined;
  let firstNonSpace: string | undefined;
  for (let i = 0; i < value.length; i += 1) {
    const ch = value[i];
    if (ch !== ' ' && ch !== '\t' && ch !== '\r' && ch !== '\n') {
      firstNonSpace = ch;
      break;
    }
  }
  if (
    (firstChar !== undefined && FORMULA_TRIGGERS.has(firstChar)) ||
    (firstNonSpace !== undefined && FORMULA_TRIGGERS.has(firstNonSpace))
  ) {
    value = `'${value}`;
  }

  const escaped = value.replaceAll('"', '""');
  if (
    escaped.includes(',') ||
    escaped.includes('"') ||
    escaped.includes('\n') ||
    escaped.includes('\r')
  ) {
    return `"${escaped}"`;
  }
  return escaped;
}

// MARK: - Deterministic JSON Encoding / Decoding

function sortKeysDeep(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(sortKeysDeep);
  }
  if (value !== null && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => a.localeCompare(b, 'en'));
    const sorted: Record<string, unknown> = {};
    for (const [k, v] of entries) {
      sorted[k] = sortKeysDeep(v);
    }
    return sorted;
  }
  return value;
}

export function encodeBackupPayload(payload: BackupPayload): string {
  return JSON.stringify(sortKeysDeep(payload), null, 2);
}

export function decodeBackupPayload(jsonText: string): BackupPayload {
  const cleaned = jsonText.charCodeAt(0) === 0xfeff ? jsonText.slice(1) : jsonText;
  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch (error) {
    throw new ProfileTransferError(
      'INVALID_JSON',
      `Invalid JSON profile: ${error instanceof Error ? error.message : String(error)}`,
      error
    );
  }

  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new ProfileTransferError('INVALID_JSON', 'Profile JSON must be an object.');
  }

  const obj = parsed as Record<string, unknown>;
  const schemaVersion = obj.schemaVersion;
  if (typeof schemaVersion !== 'number' || !Number.isInteger(schemaVersion)) {
    throw new ProfileTransferError('INVALID_JSON', 'Missing or invalid schemaVersion.');
  }
  if (!SUPPORTED_SCHEMA_VERSIONS.includes(schemaVersion)) {
    throw new ProfileTransferError(
      'UNSUPPORTED_SCHEMA_VERSION',
      `Unsupported profile schema version: ${schemaVersion}`,
      schemaVersion
    );
  }

  if (
    typeof obj.appVersion !== 'string' ||
    typeof obj.exportedAt !== 'string' ||
    !Array.isArray(obj.deals) ||
    !Array.isArray(obj.djEntries) ||
    !Array.isArray(obj.waiterEntries) ||
    !Array.isArray(obj.sideJobs)
  ) {
    throw new ProfileTransferError(
      'INVALID_JSON',
      'Profile JSON is missing required fields (appVersion, exportedAt, deals, djEntries, waiterEntries, sideJobs).'
    );
  }

  for (const optionalKey of ['incomeStreams', 'customEntries', 'itEntries'] as const) {
    const val = obj[optionalKey];
    if (val !== undefined && val !== null && !Array.isArray(val)) {
      throw new ProfileTransferError(
        'INVALID_JSON',
        `Field "${optionalKey}" must be an array when present.`
      );
    }
  }

  return obj as unknown as BackupPayload;
}

// MARK: - Build v4 Backup Payload from Snapshot

export function buildBackupPayload(
  snapshot: DatabaseSnapshot,
  exportedAt: Date = new Date()
): BackupPayload {
  // Ensure deterministic valid UUID mapping for streams so macOS Swift JSONDecoder (UUID) always accepts exports.
  const streamIdRemap = new Map<string, string>();
  const streamsDto: IncomeStreamDTO[] = snapshot.incomeStreams.map((s) => {
    const validId = ensureUuid(s.id);
    streamIdRemap.set(s.id, validId);
    return {
      id: validId,
      name: s.name,
      icon: s.icon,
      template: s.template,
      sortOrder: s.sortOrder,
      createdAt: toSwiftIso8601(s.createdAt),
    };
  });

  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    appVersion: APP_VERSION,
    exportedAt: toSwiftIso8601(exportedAt),
    incomeStreams: streamsDto,
    deals: snapshot.deals.map((d) => ({
      id: ensureUuid(d.id),
      title: d.title,
      category: d.category,
      buyPrice: d.buyPrice,
      sellPrice: d.sellPrice,
      deliveryCost: d.deliveryCost,
      repairCost: d.repairCost,
      status: d.status,
      platform: d.platform,
      buyDate: toSwiftIso8601(d.buyDate),
      sellDate: d.sellDate ? toSwiftIso8601(d.sellDate) : null,
      serialNumber: d.serialNumber,
      batteryHealth: d.batteryHealth,
      condition: d.condition,
      notes: d.notes,
    })),
    customEntries: snapshot.customEntries.map((e) => ({
      id: ensureUuid(e.id),
      streamID: streamIdRemap.get(e.streamID) ?? ensureUuid(e.streamID),
      date: toSwiftIso8601(e.date),
      title: e.title,
      clientOrVenue: e.clientOrVenue,
      amount: e.amount,
      tipsOrBonus: e.tipsOrBonus,
      expenses: e.expenses,
      workingHours: e.workingHours,
      isPaid: e.isPaid,
      notes: e.notes,
    })),
    itEntries: snapshot.itEntries.map((e) => ({
      id: ensureUuid(e.id),
      title: e.title,
      client: e.client,
      status: e.status,
      currency: e.currency,
      exchangeRate: e.exchangeRate,
      contractPrice: e.contractPrice,
      receivedAmount: e.receivedAmount,
      expenses: e.expenses,
      billingDate: toSwiftIso8601(e.billingDate),
      startDate: e.startDate ? toSwiftIso8601(e.startDate) : null,
      endDate: e.endDate ? toSwiftIso8601(e.endDate) : null,
      manualDaysSpent: e.manualDaysSpent,
      taskAndStack: e.taskAndStack,
      paymentNotes: e.paymentNotes,
    })),
    djEntries: snapshot.djEntries.map((e) => ({
      id: ensureUuid(e.id),
      title: e.title,
      venueOrPlatform: e.venueOrPlatform,
      type: e.type,
      status: e.status,
      fee: e.fee,
      pay: null,
      tips: e.tips,
      expenses: e.expenses,
      durationMinutes: e.durationMinutes,
      workingHours: e.workingHours,
      bpmRange: e.bpmRange,
      genre: e.genre,
      date: toSwiftIso8601(e.date),
      notes: e.notes,
    })),
    waiterEntries: snapshot.waiterEntries.map((e) => ({
      id: ensureUuid(e.id),
      date: toSwiftIso8601(e.date),
      shiftBasePay: e.shiftBasePay,
      tips: e.tips,
      bonus: e.bonus,
      totalReported: e.totalReported,
      venue: e.venue,
      notes: e.notes,
    })),
    sideJobs: snapshot.sideJobs.map((e) => ({
      id: ensureUuid(e.id),
      date: toSwiftIso8601(e.date),
      title: e.title,
      workingHours: e.workingHours,
      pay: e.pay,
      isPaid: e.isPaid,
      notes: e.notes,
    })),
  };
}

// MARK: - Merge BackupPayload (v1–v4) into Snapshot with Full Deduplication

export function mergeBackupIntoSnapshot(
  current: DatabaseSnapshot,
  payload: BackupPayload
): { next: DatabaseSnapshot; stats: ImportStats } {
  const nowIso = toSwiftIso8601(new Date());
  const streams: IncomeStream[] = [...current.incomeStreams];
  const deals: Deal[] = [...current.deals];
  const customEntries: CustomIncomeEntry[] = [...current.customEntries];
  const itEntries: ITProjectEntry[] = [...current.itEntries];
  const djEntries: DJEntry[] = [...current.djEntries];
  const waiterEntries: WaiterEntry[] = [...current.waiterEntries];
  const sideJobs: SideJobEntry[] = [...current.sideJobs];

  const existingStreamIDs = new Set(streams.map((s) => s.id));
  const existingStreamTemplates = new Set<IncomeStreamTemplate>(
    streams.filter((s) => s.template !== 'custom').map((s) => s.template)
  );
  const existingDealIDs = new Set(deals.map((d) => d.id));
  const existingCustomIDs = new Set(customEntries.map((e) => e.id));
  const existingITIDs = new Set(itEntries.map((e) => e.id));
  const existingDJIDs = new Set(djEntries.map((e) => e.id));
  const existingWaiterIDs = new Set(waiterEntries.map((e) => e.id));
  const existingSideIDs = new Set(sideJobs.map((e) => e.id));

  let importedStreams = 0;
  let importedRecords = 0;
  let skippedDuplicates = 0;

  if (payload.incomeStreams != null) {
    for (const dto of payload.incomeStreams) {
      if (!dto || typeof dto !== 'object') continue;
      const candidateID =
        typeof dto.id === 'string' && dto.id.trim().length > 0 ? dto.id.trim() : makeId();
      const tpl = parseIncomeStreamTemplate(safeString(dto.template));
      const isDup =
        existingStreamIDs.has(candidateID) ||
        (tpl !== 'custom' && existingStreamTemplates.has(tpl));
      if (isDup) continue;

      streams.push({
        id: candidateID,
        name: safeTrimmedString(dto.name, 'Stream'),
        icon: safeString(dto.icon, 'briefcase.fill'),
        template: tpl,
        sortOrder:
          typeof dto.sortOrder === 'number' && Number.isFinite(dto.sortOrder)
            ? Math.round(dto.sortOrder)
            : streams.length,
        createdAt: normalizeIsoDate(dto.createdAt, nowIso),
      });
      existingStreamIDs.add(candidateID);
      if (tpl !== 'custom') existingStreamTemplates.add(tpl);
      importedStreams += 1;
    }
  } else {
    // Legacy v1/v2 auto-creation of typed streams when incomeStreams is omitted.
    let nextOrder =
      streams.reduce((max, s) => (s.sortOrder > max ? s.sortOrder : max), -1) + 1;

    if (payload.djEntries.length > 0 && !existingStreamTemplates.has('dj')) {
      streams.push({
        id: makeId(),
        name: 'Event DJ',
        icon: 'music.note.house.fill',
        template: 'dj',
        sortOrder: nextOrder,
        createdAt: nowIso,
      });
      existingStreamTemplates.add('dj');
      nextOrder += 1;
      importedStreams += 1;
    }
    if (payload.waiterEntries.length > 0 && !existingStreamTemplates.has('waiter')) {
      streams.push({
        id: makeId(),
        name: 'Официант (Фицом)',
        icon: 'fork.knife',
        template: 'waiter',
        sortOrder: nextOrder,
        createdAt: nowIso,
      });
      existingStreamTemplates.add('waiter');
      nextOrder += 1;
      importedStreams += 1;
    }
    if (payload.sideJobs.length > 0 && !existingStreamTemplates.has('sideJobs')) {
      streams.push({
        id: makeId(),
        name: 'Доп. заработок',
        icon: 'wrench.and.screwdriver.fill',
        template: 'sideJobs',
        sortOrder: nextOrder,
        createdAt: nowIso,
      });
      existingStreamTemplates.add('sideJobs');
      nextOrder += 1;
      importedStreams += 1;
    }
    if ((payload.itEntries ?? []).length > 0 && !existingStreamTemplates.has('it')) {
      streams.push({
        id: makeId(),
        name: 'IT',
        icon: 'laptopcomputer',
        template: 'it',
        sortOrder: nextOrder,
        createdAt: nowIso,
      });
      existingStreamTemplates.add('it');
      importedStreams += 1;
    }
  }

  for (const dto of payload.deals) {
    if (!dto || typeof dto !== 'object') continue;
    const candidateID =
      typeof dto.id === 'string' && dto.id.trim().length > 0 ? dto.id.trim() : makeId();
    const title = safeTrimmedString(dto.title);
    const buyPrice = sanitizeAmount(dto.buyPrice);
    const buyDate = normalizeIsoDate(dto.buyDate, nowIso);
    const isDup =
      existingDealIDs.has(candidateID) ||
      deals.some(
        (d) =>
          d.title === title &&
          d.buyPrice === buyPrice &&
          isSameCalendarDay(d.buyDate, buyDate)
      );
    if (isDup) {
      skippedDuplicates += 1;
      continue;
    }
    deals.push({
      id: candidateID,
      title,
      category: safeTrimmedString(dto.category, 'Другое') || 'Другое',
      buyPrice,
      sellPrice: sanitizeAmount(dto.sellPrice),
      deliveryCost: sanitizeAmount(dto.deliveryCost),
      repairCost: sanitizeAmount(dto.repairCost),
      status: parseDealStatus(safeString(dto.status)),
      platform: parseSalePlatform(safeString(dto.platform)),
      buyDate,
      sellDate: normalizeOptionalIsoDate(dto.sellDate),
      serialNumber: safeString(dto.serialNumber),
      batteryHealth: safeString(dto.batteryHealth),
      condition: safeString(dto.condition),
      notes: safeString(dto.notes),
    });
    existingDealIDs.add(candidateID);
    importedRecords += 1;
  }

  for (const dto of payload.customEntries ?? []) {
    if (!dto || typeof dto !== 'object') continue;
    const candidateID =
      typeof dto.id === 'string' && dto.id.trim().length > 0 ? dto.id.trim() : makeId();
    const title = safeTrimmedString(dto.title);
    const streamID = safeTrimmedString(dto.streamID);
    const date = normalizeIsoDate(dto.date, nowIso);
    const isDup =
      existingCustomIDs.has(candidateID) ||
      customEntries.some(
        (e) => e.streamID === streamID && e.title === title && isSameCalendarDay(e.date, date)
      );
    if (isDup) {
      skippedDuplicates += 1;
      continue;
    }
    customEntries.push({
      id: candidateID,
      streamID,
      date,
      title,
      clientOrVenue: safeString(dto.clientOrVenue),
      amount: sanitizeAmount(dto.amount),
      tipsOrBonus: sanitizeAmount(dto.tipsOrBonus),
      expenses: sanitizeAmount(dto.expenses),
      workingHours: safeString(dto.workingHours),
      isPaid: typeof dto.isPaid === 'boolean' ? dto.isPaid : true,
      notes: safeString(dto.notes),
    });
    existingCustomIDs.add(candidateID);
    importedRecords += 1;
  }

  for (const dto of payload.itEntries ?? []) {
    if (!dto || typeof dto !== 'object') continue;
    const candidateID =
      typeof dto.id === 'string' && dto.id.trim().length > 0 ? dto.id.trim() : makeId();
    const title = safeTrimmedString(dto.title);
    const billingDate = normalizeIsoDate(dto.billingDate, nowIso);
    const isDup =
      existingITIDs.has(candidateID) ||
      itEntries.some(
        (e) => e.title === title && isSameCalendarDay(e.billingDate, billingDate)
      );
    if (isDup) {
      skippedDuplicates += 1;
      continue;
    }
    const sanitizedPrice =
      dto.contractPrice != null ? sanitizeAmount(dto.contractPrice) : null;
    const rate = sanitizeAmount(dto.exchangeRate);
    itEntries.push({
      id: candidateID,
      title,
      client: safeTrimmedString(dto.client),
      status: parseITProjectStatus(safeString(dto.status)),
      currency: isAppCurrency(safeString(dto.currency)) ? (dto.currency as 'UAH' | 'USD' | 'EUR') : 'USD',
      exchangeRate: rate > 0 ? rate : DEFAULT_USD_RATE,
      contractPrice: sanitizedPrice !== null && sanitizedPrice > 0 ? sanitizedPrice : null,
      receivedAmount: sanitizeAmount(dto.receivedAmount),
      expenses: sanitizeAmount(dto.expenses),
      billingDate,
      startDate: normalizeOptionalIsoDate(dto.startDate),
      endDate: normalizeOptionalIsoDate(dto.endDate),
      manualDaysSpent: safeOptionalPositiveInt(dto.manualDaysSpent),
      taskAndStack: safeTrimmedString(dto.taskAndStack),
      paymentNotes: safeTrimmedString(dto.paymentNotes),
    });
    existingITIDs.add(candidateID);
    importedRecords += 1;
  }

  for (const dto of payload.djEntries) {
    if (!dto || typeof dto !== 'object') continue;
    const candidateID =
      typeof dto.id === 'string' && dto.id.trim().length > 0 ? dto.id.trim() : makeId();
    const title = safeTrimmedString(dto.title);
    const date = normalizeIsoDate(dto.date, nowIso);
    const isDup =
      existingDJIDs.has(candidateID) ||
      djEntries.some((e) => e.title === title && isSameCalendarDay(e.date, date));
    if (isDup) {
      skippedDuplicates += 1;
      continue;
    }
    djEntries.push({
      id: candidateID,
      title,
      venueOrPlatform: safeString(dto.venueOrPlatform),
      type: parseDJEntryType(safeString(dto.type)),
      status: parseDJStatus(safeString(dto.status)),
      fee: sanitizeAmount(dto.fee ?? dto.pay),
      tips: sanitizeAmount(dto.tips),
      expenses: sanitizeAmount(dto.expenses),
      date,
      durationMinutes: safePositiveInt(dto.durationMinutes, 120, 1440),
      workingHours: safeString(dto.workingHours),
      bpmRange: safeString(dto.bpmRange, '124-128'),
      genre: safeString(dto.genre, 'House / EDM'),
      notes: safeString(dto.notes),
    });
    existingDJIDs.add(candidateID);
    importedRecords += 1;
  }

  for (const dto of payload.waiterEntries) {
    if (!dto || typeof dto !== 'object') continue;
    const candidateID =
      typeof dto.id === 'string' && dto.id.trim().length > 0 ? dto.id.trim() : makeId();
    const venue = safeTrimmedString(dto.venue);
    const date = normalizeIsoDate(dto.date, nowIso);
    const isDup =
      existingWaiterIDs.has(candidateID) ||
      waiterEntries.some((e) => isSameCalendarDay(e.date, date) && e.venue === venue);
    if (isDup) {
      skippedDuplicates += 1;
      continue;
    }
    const rep = sanitizeAmount(dto.totalReported);
    waiterEntries.push({
      id: candidateID,
      date,
      shiftBasePay: sanitizeAmount(dto.shiftBasePay),
      tips: sanitizeAmount(dto.tips),
      bonus: sanitizeAmount(dto.bonus),
      totalReported: rep > 0 ? rep : null,
      venue,
      notes: safeString(dto.notes),
    });
    existingWaiterIDs.add(candidateID);
    importedRecords += 1;
  }

  for (const dto of payload.sideJobs) {
    if (!dto || typeof dto !== 'object') continue;
    const candidateID =
      typeof dto.id === 'string' && dto.id.trim().length > 0 ? dto.id.trim() : makeId();
    const title = safeTrimmedString(dto.title);
    const date = normalizeIsoDate(dto.date, nowIso);
    const isDup =
      existingSideIDs.has(candidateID) ||
      sideJobs.some((e) => e.title === title && isSameCalendarDay(e.date, date));
    if (isDup) {
      skippedDuplicates += 1;
      continue;
    }
    sideJobs.push({
      id: candidateID,
      date,
      title,
      workingHours: safeString(dto.workingHours),
      pay: sanitizeAmount(dto.pay),
      isPaid: typeof dto.isPaid === 'boolean' ? dto.isPaid : true,
      notes: safeString(dto.notes),
    });
    existingSideIDs.add(candidateID);
    importedRecords += 1;
  }

  return {
    next: {
      ...current,
      version: CURRENT_SCHEMA_VERSION,
      incomeStreams: streams,
      deals,
      customEntries,
      itEntries,
      djEntries,
      waiterEntries,
      sideJobs,
    },
    stats: {
      importedStreams,
      importedRecords,
      skippedDuplicates,
    },
  };
}

// MARK: - CSV Export (matching SettingsView.exportCSV)

export function buildCsvExport(snapshot: DatabaseSnapshot): string {
  const { language: lang, currency } = snapshot.preferences;
  const streamNamesByID = new Map(snapshot.incomeStreams.map((s) => [s.id, s.name]));
  const lines: string[] = ['Section,Title,Date,Amount,Details'];

  for (const deal of snapshot.deals) {
    const dateStr = shortDateString(deal.sellDate ?? deal.buyDate, lang);
    const details = `${deal.status} | ${deal.condition}`;
    lines.push(
      [
        csvEscape('Resale'),
        csvEscape(deal.title),
        csvEscape(dateStr),
        csvNumber(isDealSold(deal) ? getDealNetProfit(deal) : 0),
        csvEscape(details),
      ].join(',')
    );
  }

  for (const entry of snapshot.customEntries) {
    const dateStr = shortDateString(entry.date, lang);
    const streamName = streamNamesByID.get(entry.streamID) ?? 'Stream';
    const details = `${entry.isPaid ? 'Paid' : 'Pending'} | ${entry.clientOrVenue}`;
    lines.push(
      [
        csvEscape(streamName),
        csvEscape(entry.title),
        csvEscape(dateStr),
        csvNumber(entry.isPaid ? getCustomEntryNetIncome(entry) : 0),
        csvEscape(details),
      ].join(',')
    );
  }

  for (const entry of snapshot.itEntries) {
    const dateStr = shortDateString(entry.billingDate, lang);
    const details = `${entry.status} | ${entry.client} | ${entry.currency} net ${editableNumberString(getITNetIncomeInProjectCurrency(entry))} | ${entry.taskAndStack}`;
    lines.push(
      [
        csvEscape('IT'),
        csvEscape(entry.title),
        csvEscape(dateStr),
        csvNumber(getITNetIncomeInBase(entry, currency)),
        csvEscape(details),
      ].join(',')
    );
  }

  for (const entry of snapshot.djEntries) {
    const dateStr = shortDateString(entry.date, lang);
    lines.push(
      [
        csvEscape('Event DJ'),
        csvEscape(entry.title),
        csvEscape(dateStr),
        csvNumber(isDJEntryCompleted(entry) ? getDJEntryNetIncome(entry) : 0),
        csvEscape(`${entry.status} | ${entry.workingHours}`),
      ].join(',')
    );
  }

  for (const entry of snapshot.waiterEntries) {
    const dateStr = shortDateString(entry.date, lang);
    lines.push(
      [
        csvEscape('Waiter'),
        csvEscape(entry.venue),
        csvEscape(dateStr),
        csvNumber(getWaiterTotalEarnings(entry)),
        csvEscape(`Tips: ${editableNumberString(entry.tips)}`),
      ].join(',')
    );
  }

  for (const job of snapshot.sideJobs) {
    const dateStr = shortDateString(job.date, lang);
    lines.push(
      [
        csvEscape('SideJob'),
        csvEscape(job.title),
        csvEscape(dateStr),
        csvNumber(job.pay),
        csvEscape(job.isPaid ? 'Paid' : 'Pending'),
      ].join(',')
    );
  }

  return UTF8_BOM + lines.join('\n');
}
