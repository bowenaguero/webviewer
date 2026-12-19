import { createMatcher } from '../../lib/ioc/match';
import type { IocRecord } from '../../lib/ioc/store';
import type { HistoryRow } from '../../lib/types';
import { type Criteria, type IocMatcher, withSpan } from '../../lib/history-query';
import {
  type HistoryIndex,
  type IndexRecord,
  createIndexBuilder,
  indexFromRecords,
  indexRecords,
} from '../../lib/history-index';
import {
  countFlagged,
  entryFlags,
  matchPositions,
  matchedMarkKeys,
  pagePositions,
  pickPositions,
  summarizeIndex,
} from '../../lib/history-index-query';
import { extensionFindings, extensionIds } from '../../lib/look-first';
import { buildOverview } from '../../lib/overview';
import { buildIndexTimeline } from '../../lib/timeline';
import { summarizeTimeFlags } from '../../lib/time-sanity';
import { summarizeSources } from '../../lib/visit-source';

type Summary = ReturnType<typeof summarizeIndex> & { stamp?: string };

const DB_NAME = 'browserHistory';
const ALL_ROWS_CAP = 100000;
const ALL_ROWS_BATCH = 5000;
const SCAN_BATCH = 10000;

function openDatabase() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
}

function requestResult<T>(request: IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function transactionDone(transaction: IDBTransaction) {
  return new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
}

function readSummary(db: IDBDatabase): Promise<Summary | null> {
  if (!db.objectStoreNames.contains('summary')) return Promise.resolve(null);
  const store = db.transaction('summary', 'readonly').objectStore('summary');
  return requestResult(store.get('current'));
}

function writeSummary(db: IDBDatabase, summary: Summary & { id: string }) {
  if (!db.objectStoreNames.contains('summary')) return Promise.resolve();
  const store = db.transaction('summary', 'readwrite').objectStore('summary');
  return requestResult(store.put(summary));
}

function historyStore(db: IDBDatabase) {
  return db.transaction('history', 'readonly').objectStore('history');
}

async function readRows(db: IDBDatabase, ids: number[]) {
  const store = historyStore(db);
  return Promise.all(ids.map((id) => requestResult(store.get(id))));
}

async function scanIndex(db: IDBDatabase, stamp: string) {
  const builder = createIndexBuilder();
  let after: number | null = null;
  for (;;) {
    const range: IDBKeyRange | null = after == null ? null : IDBKeyRange.lowerBound(after, true);
    const rows: (HistoryRow & { id: number })[] = await requestResult(historyStore(db).getAll(range, SCAN_BATCH));
    for (const row of rows) builder.add(row, row.id);
    if (rows.length < SCAN_BATCH) break;
    after = rows[rows.length - 1].id;
  }
  return builder.finish(stamp);
}

async function readStoredIndex(db: IDBDatabase) {
  if (!db.objectStoreNames.contains('index')) return null;
  const records: IndexRecord[] = await requestResult(
    db.transaction('index', 'readonly').objectStore('index').getAll(),
  );
  return indexFromRecords(records);
}

async function storeIndex(db: IDBDatabase, index: HistoryIndex) {
  if (!db.objectStoreNames.contains('index')) return;
  const transaction = db.transaction('index', 'readwrite');
  const store = transaction.objectStore('index');
  store.clear();
  for (const record of indexRecords(index)) store.put(record);
  await transactionDone(transaction);
}

let cached: HistoryIndex | null = null;
let loading: Promise<HistoryIndex> | null = null;

// IndexedDB count() walks every record, so a multi-million row store answers it
// in seconds. The import stamp and the stored total say whether the index is current.
function isCurrent(index: HistoryIndex | null, summary: Summary | null): index is HistoryIndex {
  if (!index || !summary) return false;
  if (summary.stamp) return index.meta.stamp === summary.stamp;
  return index.meta.count === summary.total;
}

async function loadIndex(db: IDBDatabase, summary: Summary | null) {
  let index = await readStoredIndex(db);
  if (!isCurrent(index, summary)) {
    index = await scanIndex(db, summary?.stamp || `scan-${Date.now()}`);
    await storeIndex(db, index).catch(() => {});
  }
  return index;
}

async function getIndex(db: IDBDatabase, summary: Summary | null) {
  if (isCurrent(cached, summary)) return cached;
  if (!loading) {
    loading = loadIndex(db, summary)
      .then((index) => {
        cached = index;
        return index;
      })
      .finally(() => {
        loading = null;
      });
  }
  return loading;
}

let cachedMatcher: { version: number; matcher: IocMatcher } | null = null;

async function iocMatcherFor(db: IDBDatabase, ioc: Criteria['ioc']) {
  if (!ioc) return null;
  if (cachedMatcher?.version === ioc.version) return cachedMatcher.matcher;
  if (!db.objectStoreNames.contains('iocs')) return null;
  const store = db.transaction('iocs', 'readonly').objectStore('iocs');
  const record = (await requestResult(store.get('current'))) as IocRecord | undefined;
  if (!record || record.version !== ioc.version) return null;
  cachedMatcher = { version: record.version, matcher: createMatcher(record.iocs) };
  return cachedMatcher.matcher;
}

async function readAllRows(db: IDBDatabase, ids: number[]) {
  const rows: unknown[] = [];
  for (let start = 0; start < ids.length; start += ALL_ROWS_BATCH) {
    rows.push(...(await readRows(db, ids.slice(start, start + ALL_ROWS_BATCH))));
  }
  return rows;
}

async function answer(db: IDBDatabase, criteria: Criteria) {
  let summary = await readSummary(db);
  if (criteria.mode === 'summary' && summary) return { summary };

  const index = await getIndex(db, summary);
  if (!summary) {
    summary = { ...summarizeIndex(index), stamp: index.meta.stamp };
    await writeSummary(db, { id: 'current', ...summary });
  }
  if (criteria.mode === 'summary') return { summary };
  if (criteria.mode === 'warm') return { warm: true };
  if (criteria.mode === 'timechecks') {
    return { timeChecks: summarizeTimeFlags(index.columns.flags, index.columns.visitTime) };
  }
  if (criteria.mode === 'overview') {
    const overview = buildOverview(index);
    // The index holds names but not an extension's version or state, so read those few rows.
    const rows = (await readRows(db, overview.extensions.recent.map((item) => item.id))) as (HistoryRow | undefined)[];
    overview.extensions.recent.forEach((item, at) => {
      const extra = rows[at]?.additionalFields;
      if (typeof extra?.status === 'string') item.status = extra.status;
      if (typeof extra?.version === 'string') item.version = extra.version;
    });
    // Permissions live on the row, not in the index, so read the Extension rows to rate them.
    const extensionRows = (await readRows(db, extensionIds(index))) as (HistoryRow | undefined)[];
    overview.findings.push(...extensionFindings(extensionRows));
    return { overview };
  }
  if (criteria.mode === 'sources') return { sources: summarizeSources(index.columns.source) };
  if (criteria.mode === 'marks') return { matched: matchedMarkKeys(index, criteria.marks || []) };

  const active = withSpan(criteria, summary.latest);
  active.iocMatcher = await iocMatcherFor(db, criteria.ioc);

  if (criteria.mode === 'count') {
    const matcherFlags = entryFlags(index, { iocMatcher: active.iocMatcher });
    return { count: countFlagged(index, matcherFlags) };
  }
  if (criteria.mode === 'timeline') {
    return { timeline: buildIndexTimeline(index, active, summary) };
  }

  const positions = matchPositions(index, active, entryFlags(index, active));
  const toIds = (picked: number[]) => picked.map((position) => index.columns.ids[position]);

  if (criteria.mode === 'all') {
    const pickedAll = pickPositions(positions, active, ALL_ROWS_CAP);
    const rows = (await readAllRows(db, toIds(pickedAll))) as (HistoryRow | undefined)[];
    pickedAll.forEach((position, at) => {
      const flags = index.columns.flags[position];
      const row = rows[at];
      if (flags && row) row.timeFlags = flags;
      if (row) row.profile = index.columns.profile[position];
    });
    return {
      rows,
      total: positions.length,
      truncated: positions.length > ALL_ROWS_CAP,
    };
  }

  const picked = pagePositions(positions, active);
  const ids = toIds(picked);
  const rows = (await readRows(db, ids)) as (HistoryRow | undefined)[];
  picked.forEach((position, at) => {
    const flags = index.columns.flags[position];
    const row = rows[at];
    if (flags && row) row.timeFlags = flags;
    if (row) row.profile = index.columns.profile[position];
  });
  return {
    rows,
    total: positions.length,
    dbTotal: index.meta.count,
    summary,
  };
}

const SUPERSEDABLE = new Set(['page']);
let activeId = 0;

interface QueryRequest {
  id: number;
  criteria?: Criteria;
  type?: 'CANCEL';
}

const scope = self as unknown as {
  onmessage: ((event: MessageEvent<QueryRequest>) => void) | null;
  postMessage(message: unknown): void;
};

scope.onmessage = async (event) => {
  const { id, criteria, type } = event.data || ({} as QueryRequest);
  if (type === 'CANCEL') {
    activeId = 0;
    return;
  }
  const supersedable = SUPERSEDABLE.has(criteria?.mode || 'page');
  if (supersedable) activeId = id;
  let db: IDBDatabase | null = null;
  try {
    db = await openDatabase();
    const result = await answer(db, criteria || {});
    if (supersedable && activeId !== id) {
      scope.postMessage({ id, cancelled: true });
      return;
    }
    scope.postMessage({ id, result });
  } catch (error) {
    if (supersedable && activeId !== id) {
      scope.postMessage({ id, cancelled: true });
      return;
    }
    scope.postMessage({ id, error: (error as Error)?.message || 'History query failed' });
  } finally {
    db?.close();
  }
};
