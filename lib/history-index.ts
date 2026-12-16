import { markRelatedFlags, rowTimeFlags } from './time-sanity';
import type { EventType, LooseRow } from './types';
import { sourceCode } from './visit-source';

export const STAT_FIELDS = [
  'url_count',
  'domain_count',
  'domain_unique_urls',
  'apex_domain_count',
  'apex_domain_unique_urls',
  'apex_domain_unique_subdomains',
] as const;

export type StatField = (typeof STAT_FIELDS)[number];

export interface IndexMeta {
  version: number;
  stamp: string;
  count: number;
  types: string[];
  browsers: string[];
}

export interface IndexEntry {
  url?: string;
  title?: string;
  domain?: string;
  apexDomain?: string;
  referrer?: string;
  fileName?: string;
  filePath?: string;
  eventType?: EventType;
  eventEntity?: string;
  fileHash?: string;
  additionalFields?: Record<string, unknown>;
}

export type IndexColumns = {
  ids: Uint32Array;
  visitTime: Float64Array;
  type: Uint8Array;
  browser: Uint8Array;
  entry: Uint32Array;
  flags: Uint8Array;
  // Where the visit was made. See visit-source.
  source: Uint8Array;
  // Which loaded profile the row came from. See profiles.
  profile: Uint8Array;
} & Record<StatField, Uint32Array>;

export interface HistoryIndex {
  meta: IndexMeta;
  columns: IndexColumns;
  entries: IndexEntry[];
}

export type IndexRecord = { id: string } & Record<string, unknown>;

type TypedArrayConstructor<T extends ArrayBufferView> = new (length: number) => T;

const INDEX_VERSION = 3;
const ENTRY_CHUNK = 20000;
const ENTRY_FIELDS = [
  'url',
  'title',
  'domain',
  'apexDomain',
  'referrer',
  'fileName',
  'filePath',
  'eventType',
  'eventEntity',
  'fileHash',
] as const;

type NumericArray = Uint8Array | Uint32Array | Float64Array;

function growable<T extends NumericArray>(Type: TypedArrayConstructor<T>) {
  let data = new Type(1 << 16);
  let length = 0;
  return {
    push(value: number) {
      if (length === data.length) {
        const next = new Type(length * 2);
        next.set(data as unknown as ArrayLike<number>);
        data = next;
      }
      data[length] = value;
      length += 1;
    },
    finish: () => data.slice(0, length) as T,
  };
}

function interner() {
  const codes = new Map<string, number>();
  const names: string[] = [];
  return {
    names,
    code(name: string) {
      let code = codes.get(name);
      if (code === undefined) {
        code = names.length;
        codes.set(name, code);
        names.push(name);
      }
      return code;
    },
  };
}

function entryOf(row: LooseRow): IndexEntry {
  const entry: IndexEntry = {};
  for (const field of ENTRY_FIELDS) if (row[field]) (entry as Record<string, unknown>)[field] = row[field];
  if (entry.eventEntity === entry.url) delete entry.eventEntity;
  if (row.additionalFields?.referrer) entry.additionalFields = { referrer: row.additionalFields.referrer };
  return entry;
}

function entryKey(entry: IndexEntry) {
  let key = '';
  for (const field of ENTRY_FIELDS) key += `${entry[field] || ''}\u0001`;
  return key + (entry.additionalFields?.referrer || '');
}

function sortedOrder(times: Float64Array) {
  let sorted = true;
  for (let i = 1; i < times.length; i += 1) {
    if (times[i] < times[i - 1]) {
      sorted = false;
      break;
    }
  }
  if (sorted) return null;
  const order = new Uint32Array(times.length);
  for (let i = 0; i < order.length; i += 1) order[i] = i;
  return order.sort((a, b) => times[a] - times[b] || a - b);
}

function reorder<T extends NumericArray>(column: T, order: Uint32Array | null): T {
  if (!order) return column;
  const next = new (column.constructor as TypedArrayConstructor<T>)(column.length);
  for (let i = 0; i < order.length; i += 1) next[i] = column[order[i]];
  return next;
}

function positiveId(value: unknown) {
  return typeof value === 'number' && Number.isInteger(value) && value > 0 && value <= 0xffffffff ? value : 0;
}

export function createIndexBuilder({ now = Date.now() }: { now?: number } = {}) {
  const ids = growable(Uint32Array);
  const times = growable(Float64Array);
  const types = growable(Uint8Array);
  const browsers = growable(Uint8Array);
  const entryCodes = growable(Uint32Array);
  const flags = growable(Uint8Array);
  const sources = growable(Uint8Array);
  const profiles = growable(Uint8Array);
  // Kept only until finish(), which uses them to compare records with each other.
  const visitIds = growable(Uint32Array);
  const fromVisits = growable(Uint32Array);
  const formats = growable(Uint8Array);
  const stats = Object.fromEntries(
    STAT_FIELDS.map((field) => [field, growable(Uint32Array)]),
  ) as Record<StatField, ReturnType<typeof growable<Uint32Array>>>;
  const typeNames = interner();
  const browserNames = interner();
  const entryCodesByKey = new Map();
  const entries: IndexEntry[] = [];

  return {
    add(row: LooseRow, id: number) {
      const entry = entryOf(row);
      const key = entryKey(entry);
      let code = entryCodesByKey.get(key);
      if (code === undefined) {
        code = entries.length;
        entryCodesByKey.set(key, code);
        entries.push(entry);
      }
      const time = typeof row.visitTime === 'number' && Number.isFinite(row.visitTime) ? row.visitTime : 0;
      ids.push(id);
      times.push(time);
      flags.push(rowTimeFlags(row, time, now));
      sources.push(sourceCode(row.additionalFields?.visitSource));
      profiles.push(0);
      visitIds.push(positiveId(row.visitId));
      fromVisits.push(positiveId(row.fromVisit));
      // An unset time is a marker, not a format, so it takes no part in the format check.
      formats.push(row.timeFormat && row.timeFormat < 5 ? row.timeFormat : 0);
      types.push(typeNames.code(row.eventType || 'Visit'));
      browsers.push(browserNames.code(row.browser || ''));
      entryCodes.push(code);
      for (const field of STAT_FIELDS) stats[field].push(row[field] || 0);
    },
    finish(stamp: string): HistoryIndex {
      const time = times.finish();
      const flagColumn = flags.finish();
      const typeColumn = types.finish();
      const browserColumn = browsers.finish();
      markRelatedFlags(
        {
          time,
          visitId: visitIds.finish(),
          fromVisit: fromVisits.finish(),
          browser: browserColumn,
          format: formats.finish(),
          type: typeColumn,
          flags: flagColumn,
        },
        browserNames.names.length,
        typeNames.names.length,
      );
      const order = sortedOrder(time);
      const columns: Partial<IndexColumns> & Record<string, NumericArray> = {
        ids: reorder(ids.finish(), order),
        visitTime: reorder(time, order),
        type: reorder(typeColumn, order),
        browser: reorder(browserColumn, order),
        entry: reorder(entryCodes.finish(), order),
        flags: reorder(flagColumn, order),
        source: reorder(sources.finish(), order),
        profile: reorder(profiles.finish(), order),
      };
      for (const field of STAT_FIELDS) columns[field] = reorder(stats[field].finish(), order);
      return {
        meta: {
          version: INDEX_VERSION,
          stamp,
          count: time.length,
          types: typeNames.names,
          browsers: browserNames.names,
        },
        columns: columns as IndexColumns,
        entries,
      };
    },
  };
}

function remap(names: string[], target: ReturnType<typeof interner>) {
  return Uint32Array.from(names, (name) => target.code(name));
}

// Both indexes are already sorted by time, so one pass merges them.
export function mergeIndexes(base: HistoryIndex, extra: HistoryIndex, stamp: string): HistoryIndex {
  const typeNames = interner();
  const browserNames = interner();
  const baseTypes = remap(base.meta.types, typeNames);
  const baseBrowsers = remap(base.meta.browsers, browserNames);
  const extraTypes = remap(extra.meta.types, typeNames);
  const extraBrowsers = remap(extra.meta.browsers, browserNames);
  const entryOffset = base.entries.length;
  const count = base.meta.count + extra.meta.count;

  const columns = {} as Record<keyof IndexColumns, NumericArray>;
  const names = Object.keys(base.columns) as (keyof IndexColumns)[];
  for (const name of names) {
    columns[name] = new (base.columns[name].constructor as TypedArrayConstructor<NumericArray>)(count);
  }

  let a = 0;
  let b = 0;
  for (let out = 0; out < count; out += 1) {
    const fromBase =
      b >= extra.meta.count ||
      (a < base.meta.count && base.columns.visitTime[a] <= extra.columns.visitTime[b]);
    const side = fromBase ? base : extra;
    const at = fromBase ? a : b;
    for (const name of names) columns[name][out] = side.columns[name][at];
    if (fromBase) {
      columns.type[out] = baseTypes[base.columns.type[at]];
      columns.browser[out] = baseBrowsers[base.columns.browser[at]];
      a += 1;
    } else {
      columns.type[out] = extraTypes[extra.columns.type[at]];
      columns.browser[out] = extraBrowsers[extra.columns.browser[at]];
      columns.entry[out] += entryOffset;
      b += 1;
    }
  }

  return {
    meta: { version: INDEX_VERSION, stamp, count, types: typeNames.names, browsers: browserNames.names },
    columns: columns as IndexColumns,
    entries: base.entries.concat(extra.entries),
  };
}

export function indexRecords(index: HistoryIndex): IndexRecord[] {
  const records: IndexRecord[] = [{ id: 'meta', ...index.meta, entryChunks: Math.ceil(index.entries.length / ENTRY_CHUNK) }];
  for (const [name, data] of Object.entries(index.columns)) records.push({ id: `col:${name}`, data });
  for (let chunk = 0; chunk * ENTRY_CHUNK < index.entries.length; chunk += 1) {
    records.push({ id: `entries:${chunk}`, list: index.entries.slice(chunk * ENTRY_CHUNK, (chunk + 1) * ENTRY_CHUNK) });
  }
  return records;
}

export function indexFromRecords(records: IndexRecord[]): HistoryIndex | null {
  const byId = new Map(records.map((record) => [record.id, record]));
  const meta = byId.get('meta') as unknown as (IndexMeta & { entryChunks: number }) | undefined;
  if (!meta || meta.version !== INDEX_VERSION) return null;
  const columns: Record<string, unknown> = {};
  for (const name of ['ids', 'visitTime', 'type', 'browser', 'entry', 'flags', 'source', ...STAT_FIELDS]) {
    const record = byId.get(`col:${name}`);
    if (!record) return null;
    columns[name] = record.data;
  }
  // An index stored before profiles existed has one profile.
  columns.profile = byId.get('col:profile')?.data ?? new Uint8Array(meta.count);
  const entries: IndexEntry[] = [];
  for (let chunk = 0; chunk < meta.entryChunks; chunk += 1) {
    const record = byId.get(`entries:${chunk}`);
    if (!record) return null;
    for (const entry of record.list as IndexEntry[]) entries.push(entry);
  }
  const { version, stamp, count, types, browsers } = meta;
  return { meta: { version, stamp, count, types, browsers }, columns: columns as IndexColumns, entries };
}

// Marks every row of an index as coming from one profile, before it is merged into another.
export function assignProfile(index: HistoryIndex, code: number) {
  index.columns.profile.fill(code);
  return index;
}

// The index without one profile's rows, and the ids of the rows it dropped. Other profiles keep
// their codes.
export function withoutProfile(index: HistoryIndex, code: number, stamp: string) {
  const { profile, ids } = index.columns;
  const keep: number[] = [];
  const dropped: number[] = [];
  for (let i = 0; i < profile.length; i += 1) {
    if (profile[i] === code) dropped.push(ids[i]);
    else keep.push(i);
  }
  const columns = {} as Record<keyof IndexColumns, NumericArray>;
  for (const name of Object.keys(index.columns) as (keyof IndexColumns)[]) {
    const source = index.columns[name];
    const next = new (source.constructor as TypedArrayConstructor<NumericArray>)(keep.length);
    for (let i = 0; i < keep.length; i += 1) next[i] = source[keep[i]];
    columns[name] = next;
  }
  return {
    index: { meta: { ...index.meta, stamp, count: keep.length }, columns: columns as IndexColumns, entries: index.entries },
    dropped,
  };
}

export function indexTransferables(index: HistoryIndex): ArrayBuffer[] {
  return Object.values(index.columns).map((column) => column.buffer as ArrayBuffer);
}
