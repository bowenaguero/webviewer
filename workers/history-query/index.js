import { createMatcher } from '../../lib/ioc/match';
import { withSpan } from '../../lib/history-query';
import { createIndexBuilder, indexFromRecords, indexRecords } from '../../lib/history-index';
import {
  countFlagged,
  entryFlags,
  matchPositions,
  pagePositions,
  pickPositions,
  summarizeIndex,
} from '../../lib/history-index-query';
import { buildIndexTimeline } from '../../lib/timeline';

const DB_NAME = 'browserHistory';
const ALL_ROWS_CAP = 100000;
const ALL_ROWS_BATCH = 5000;
const SCAN_BATCH = 10000;

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
}

function requestResult(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function transactionDone(transaction) {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
}

function readSummary(db) {
  if (!db.objectStoreNames.contains('summary')) return Promise.resolve(null);
  const store = db.transaction('summary', 'readonly').objectStore('summary');
  return requestResult(store.get('current'));
}

function writeSummary(db, summary) {
  if (!db.objectStoreNames.contains('summary')) return Promise.resolve();
  const store = db.transaction('summary', 'readwrite').objectStore('summary');
  return requestResult(store.put(summary));
}

function historyStore(db) {
  return db.transaction('history', 'readonly').objectStore('history');
}

async function readRows(db, ids) {
  const store = historyStore(db);
  return Promise.all(ids.map((id) => requestResult(store.get(id))));
}

async function scanIndex(db) {
  const builder = createIndexBuilder();
  let after = null;
  for (;;) {
    const range = after == null ? null : IDBKeyRange.lowerBound(after, true);
    const rows = await requestResult(historyStore(db).getAll(range, SCAN_BATCH));
    for (const row of rows) builder.add(row, row.id);
    if (rows.length < SCAN_BATCH) break;
    after = rows[rows.length - 1].id;
  }
  return builder.finish(`scan-${Date.now()}`);
}

async function readStoredIndex(db) {
  if (!db.objectStoreNames.contains('index')) return null;
  const records = await requestResult(db.transaction('index', 'readonly').objectStore('index').getAll());
  return indexFromRecords(records);
}

async function storeIndex(db, index) {
  if (!db.objectStoreNames.contains('index')) return;
  const transaction = db.transaction('index', 'readwrite');
  const store = transaction.objectStore('index');
  store.clear();
  for (const record of indexRecords(index)) store.put(record);
  await transactionDone(transaction);
}

let cached = null;
let loading = null;

// IndexedDB count() walks every record, so a multi-million row store answers it
// in seconds. The import stamp and the stored total say whether the index is current.
function isCurrent(index, summary) {
  if (!index || !summary) return false;
  if (summary.stamp) return index.meta.stamp === summary.stamp;
  return index.meta.count === summary.total;
}

async function loadIndex(db, summary) {
  let index = await readStoredIndex(db);
  if (!isCurrent(index, summary)) {
    index = await scanIndex(db);
    await storeIndex(db, index).catch(() => {});
  }
  return index;
}

async function getIndex(db, summary) {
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

let cachedMatcher = null;

async function iocMatcherFor(db, ioc) {
  if (!ioc) return null;
  if (cachedMatcher?.version === ioc.version) return cachedMatcher.matcher;
  if (!db.objectStoreNames.contains('iocs')) return null;
  const store = db.transaction('iocs', 'readonly').objectStore('iocs');
  const record = await requestResult(store.get('current'));
  if (!record || record.version !== ioc.version) return null;
  cachedMatcher = { version: record.version, matcher: createMatcher(record.iocs) };
  return cachedMatcher.matcher;
}

async function readAllRows(db, ids) {
  const rows = [];
  for (let start = 0; start < ids.length; start += ALL_ROWS_BATCH) {
    rows.push(...(await readRows(db, ids.slice(start, start + ALL_ROWS_BATCH))));
  }
  return rows;
}

async function answer(db, criteria) {
  let summary = await readSummary(db);
  if (criteria.mode === 'summary' && summary) return { summary };

  const index = await getIndex(db, summary);
  if (!summary) {
    summary = { ...summarizeIndex(index), stamp: index.meta.stamp };
    await writeSummary(db, { id: 'current', ...summary });
  }
  if (criteria.mode === 'summary') return { summary };
  if (criteria.mode === 'warm') return { warm: true };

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
  const toIds = (picked) => picked.map((position) => index.columns.ids[position]);

  if (criteria.mode === 'all') {
    const ids = toIds(pickPositions(positions, active, ALL_ROWS_CAP));
    return {
      rows: await readAllRows(db, ids),
      total: positions.length,
      truncated: positions.length > ALL_ROWS_CAP,
    };
  }

  const ids = toIds(pagePositions(positions, active));
  return {
    rows: await readRows(db, ids),
    total: positions.length,
    dbTotal: index.meta.count,
    summary,
  };
}

const SUPERSEDABLE = new Set(['page']);
let activeId = 0;

self.onmessage = async (event) => {
  const { id, criteria, type } = event.data || {};
  if (type === 'CANCEL') {
    activeId = 0;
    return;
  }
  const supersedable = SUPERSEDABLE.has(criteria?.mode || 'page');
  if (supersedable) activeId = id;
  let db = null;
  try {
    db = await openDatabase();
    const result = await answer(db, criteria || {});
    if (supersedable && activeId !== id) {
      self.postMessage({ id, cancelled: true });
      return;
    }
    self.postMessage({ id, result });
  } catch (error) {
    if (supersedable && activeId !== id) {
      self.postMessage({ id, cancelled: true });
      return;
    }
    self.postMessage({ id, error: error?.message || 'History query failed' });
  } finally {
    db?.close();
  }
};
