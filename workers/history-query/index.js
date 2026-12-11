import { createMatcher } from '../../lib/ioc/match';
import { buildTimeline } from '../../lib/timeline';
import { canUseTimeIndex, fieldIndexPlan, orderRows, pageOf, rowMatches, withSpan } from '../../lib/history-query';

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

let cachedRows = null;
let loadingRows = null;

function loadRows(db) {
  if (cachedRows) return Promise.resolve(cachedRows);
  if (!loadingRows) {
    loadingRows = requestResult(historyStore(db).getAll())
      .then((rows) => {
        cachedRows = rows;
        loadingRows = null;
        return rows;
      })
      .catch((error) => {
        loadingRows = null;
        throw error;
      });
  }
  return loadingRows;
}

async function fieldPage(db, criteria, plan) {
  const store = historyStore(db);
  if (!store.indexNames.contains(plan.index)) return null;
  const exact = plan.index === 'ext' || plan.index === 'eventType';
  const range = exact
    ? IDBKeyRange.only(plan.value)
    : IDBKeyRange.bound(plan.value, `${plan.value}\uffff`);
  const rows = await requestResult(store.index(plan.index).getAll(range));
  const matched = [];
  for (const row of rows) {
    if (criteria.start != null && criteria.end != null) {
      if (row.visitTime < criteria.start || row.visitTime > criteria.end) continue;
    }
    if (criteria.types?.length && !criteria.types.includes(row.eventType)) continue;
    matched.push(row);
  }
  const ordered = orderRows(matched, criteria.sort || 'desc');
  return { rows: pageOf(ordered, criteria), total: ordered.length };
}

function cachedPage(rows, criteria, isCurrent) {
  const matches = [];
  for (let index = 0; index < rows.length; index += 1) {
    if ((index & 2047) === 0 && !isCurrent()) return null;
    if (rowMatches(rows[index], criteria)) matches.push(rows[index]);
  }
  if (!isCurrent()) return null;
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

let activeId = 0;

self.onmessage = async (event) => {
  const { id, criteria, type } = event.data || {};
  if (type === 'CANCEL') {
    activeId = 0;
    return;
  }
  if (criteria?.mode === 'warm') {
    try {
      const db = await openDatabase();
      await loadRows(db);
      self.postMessage({ id, result: { warm: true } });
    } catch (error) {
      self.postMessage({ id, error: error?.message || 'History query failed' });
    }
    return;
  }
  if (criteria?.mode === 'count') {
    try {
      const db = await openDatabase();
      const [rows, matcher] = await Promise.all([loadRows(db), iocMatcherFor(db, criteria.ioc)]);
      const count = matcher ? rows.filter((row) => matcher.match(row)).length : 0;
      self.postMessage({ id, result: { count } });
    } catch (error) {
      self.postMessage({ id, error: error?.message || 'IOC count failed' });
    }
    return;
  }
  if (criteria?.mode === 'timeline') {
    try {
      const db = await openDatabase();
      const summary = (await readSummary(db)) || (await buildSummary(db));
      const [rows, matcher] = await Promise.all([loadRows(db), iocMatcherFor(db, criteria.ioc)]);
      const timeline = buildTimeline(rows, { ...criteria, iocMatcher: matcher }, summary);
      self.postMessage({ id, result: { timeline } });
    } catch (error) {
      self.postMessage({ id, error: error?.message || 'Timeline query failed' });
    }
    return;
  }
  activeId = id;
  try {
    const db = await openDatabase();
    if (activeId !== id) {
      self.postMessage({ id, cancelled: true });
      return;
    }
    if (criteria.mode === 'summary') {
      let summary = await readSummary(db);
      if (!summary) summary = await buildSummary(db);
      if (activeId !== id) {
        self.postMessage({ id, cancelled: true });
        return;
      }
      self.postMessage({ id, result: { summary } });
      return;
    }

    const summary = await readSummary(db);
    const dbTotal = await requestResult(historyStore(db).count());
    if (cachedRows && cachedRows.length !== dbTotal) cachedRows = null;
    const active = withSpan(criteria, summary?.latest);
    active.iocMatcher = await iocMatcherFor(db, criteria.ioc);
    let page = null;
    const plan = fieldIndexPlan(active);
    if (plan) page = await fieldPage(db, active, plan);
    if (!page && canUseTimeIndex(active)) page = await indexedPage(db, active);
    if (!page) {
      const rows = await loadRows(db);
      if (activeId !== id) {
        self.postMessage({ id, cancelled: true });
        return;
      }
      page = cachedPage(rows, active, () => activeId === id);
    }
    if (!page || activeId !== id) {
      self.postMessage({ id, cancelled: true });
      return;
    }
    self.postMessage({
      id,
      result: { ...page, dbTotal, summary: summary || null },
    });
  } catch (error) {
    if (activeId !== id) {
      self.postMessage({ id, cancelled: true });
      return;
    }
    self.postMessage({ id, error: error?.message || 'History query failed' });
  }
};
