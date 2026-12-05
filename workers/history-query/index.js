import { canUseTimeIndex, orderRows, pageOf, rowMatches } from '../../lib/history-query';

const DB_NAME = 'browserHistory';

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

function visitCursor(index, range, direction, onRow) {
  return new Promise((resolve, reject) => {
    const request = index.openCursor(range || null, direction);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const cursor = request.result;
      if (!cursor) {
        resolve();
        return;
      }
      onRow(cursor.value);
      cursor.continue();
    };
  });
}

function readPage(index, range, direction, offset, limit) {
  return new Promise((resolve, reject) => {
    const rows = [];
    let skipped = 0;
    const request = index.openCursor(range || null, direction);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const cursor = request.result;
      if (!cursor || rows.length >= limit) {
        resolve(rows);
        return;
      }
      if (skipped < offset) {
        skipped += 1;
        cursor.continue();
        return;
      }
      rows.push(cursor.value);
      cursor.continue();
    };
  });
}

function timeRange(criteria) {
  if (criteria.start == null || criteria.end == null) return null;
  return IDBKeyRange.bound(criteria.start, criteria.end);
}

function typeTimeRange(type, criteria) {
  const start = criteria.start == null ? 0 : criteria.start;
  const end = criteria.end == null ? Number.MAX_SAFE_INTEGER : criteria.end;
  return IDBKeyRange.bound([type, start], [type, end]);
}

function historyStore(db) {
  return db.transaction('history', 'readonly').objectStore('history');
}

async function indexedPage(db, criteria) {
  const direction = criteria.sort === 'asc' ? 'next' : 'prev';
  const offset = ((criteria.page || 1) - 1) * (criteria.per || 15);
  const limit = criteria.per || 15;
  const types = criteria.types || [];
  const store = historyStore(db);

  if (types.length === 1 && store.indexNames.contains('eventType+visitTime')) {
    const range = typeTimeRange(types[0], criteria);
    const total = await requestResult(store.index('eventType+visitTime').count(range));
    const rows = await readPage(
      historyStore(db).index('eventType+visitTime'),
      range,
      direction,
      offset,
      limit,
    );
    return { rows, total };
  }

  if (types.length === 0 && store.indexNames.contains('visitTime')) {
    const range = timeRange(criteria);
    const total = await requestResult(
      range ? store.index('visitTime').count(range) : store.index('visitTime').count(),
    );
    const rows = await readPage(historyStore(db).index('visitTime'), range, direction, offset, limit);
    return { rows, total };
  }

  return null;
}

async function scannedPage(db, criteria) {
  const direction = criteria.sort === 'asc' ? 'next' : 'prev';
  const index = historyStore(db).index('visitTime');
  const collectAll = criteria.mode === 'all' || criteria.sort === 'rare';
  const offset = ((criteria.page || 1) - 1) * (criteria.per || 15);
  const limit = criteria.per || 15;
  const matches = [];
  let total = 0;

  await visitCursor(index, null, collectAll ? 'prev' : direction, (row) => {
    if (!rowMatches(row, criteria)) return;
    total += 1;
    if (collectAll || (total > offset && matches.length < limit)) matches.push(row);
  });

  if (!collectAll) return { rows: matches, total };
  const ordered = orderRows(matches, criteria.sort);
  return { rows: pageOf(ordered, criteria), total: ordered.length };
}

async function buildSummary(db) {
  const index = historyStore(db).index('visitTime');
  const types = new Map();
  const browsers = new Map();
  let total = 0;
  let earliest = null;
  let latest = null;

  await visitCursor(index, null, 'next', (row) => {
    total += 1;
    const type = row.eventType || 'Visit';
    types.set(type, (types.get(type) || 0) + 1);
    if (row.browser) browsers.set(row.browser, (browsers.get(row.browser) || 0) + 1);
    if (typeof row.visitTime === 'number') {
      if (earliest == null || row.visitTime < earliest) earliest = row.visitTime;
      if (latest == null || row.visitTime > latest) latest = row.visitTime;
    }
  });

  let browser = null;
  let best = 0;
  for (const [name, count] of browsers) {
    if (count > best) {
      browser = name;
      best = count;
    }
  }

  const summary = {
    id: 'current',
    total,
    browser,
    earliest,
    latest,
    eventTypes: [...types.entries()]
      .map(([type, count]) => ({ type, count }))
      .sort((a, b) => b.count - a.count),
  };
  await writeSummary(db, summary);
  return summary;
}

self.onmessage = async (event) => {
  const { id, criteria } = event.data;
  try {
    const db = await openDatabase();
    if (criteria.mode === 'summary') {
      let summary = await readSummary(db);
      if (!summary) summary = await buildSummary(db);
      self.postMessage({ id, result: { summary } });
      return;
    }

    const summary = await readSummary(db);
    const dbTotal = await requestResult(historyStore(db).count());
    let page = null;
    if (canUseTimeIndex(criteria)) page = await indexedPage(db, criteria);
    if (!page) page = await scannedPage(db, criteria);
    self.postMessage({
      id,
      result: { ...page, dbTotal, summary: summary || null },
    });
  } catch (error) {
    self.postMessage({ id, error: error?.message || 'History query failed' });
  }
};
