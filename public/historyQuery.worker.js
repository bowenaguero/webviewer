(() => {
  // lib/search.js
  var SEARCH_FIELDS = [
    "url",
    "title",
    "eventType",
    "eventEntity",
    "referrer",
    "domain",
    "apexDomain",
    "fileName",
    "filePath"
  ];
  function escapeRegExp(value) {
    return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }
  function searchValues(item) {
    const values = SEARCH_FIELDS.map((field) => item?.[field]);
    if (item?.additionalFields?.referrer) values.push(item.additionalFields.referrer);
    return values.filter((value) => value != null && value !== "").map(String);
  }
  function compileSearch(query, { regex = false } = {}) {
    if (!query) return null;
    const source = regex ? query : escapeRegExp(query);
    try {
      return new RegExp(source, "gi");
    } catch {
      const literal = query.toLowerCase();
      return {
        test(value) {
          return String(value).toLowerCase().includes(literal);
        },
        exec() {
          return null;
        },
        literal: true
      };
    }
  }
  function itemMatchesSearch(item, query, options) {
    const matcher = compileSearch(query, options);
    if (!matcher) return true;
    return searchValues(item).some((value) => {
      matcher.lastIndex = 0;
      return matcher.test(value);
    });
  }

  // lib/query.js
  var FIELD_SOURCE = '(-?)(domain|host|apex|url|title|type|ext|referrer):(?:"([^"]*)"|(\\S+))';
  function parseQuery(input) {
    const source = String(input || "");
    const clauses = [];
    const textParts = [];
    let last = 0;
    for (const match of source.matchAll(new RegExp(FIELD_SOURCE, "gi"))) {
      const before = source.slice(last, match.index).trim();
      if (before) textParts.push(before);
      const value = match[3] != null ? match[3] : match[4];
      if (value) {
        clauses.push({
          negate: match[1] === "-",
          field: match[2].toLowerCase(),
          value
        });
      }
      last = match.index + match[0].length;
    }
    const tail = source.slice(last).trim();
    if (tail) textParts.push(tail);
    return { clauses, text: textParts.join(" ") };
  }
  function extensionOf(item) {
    const name = String(item.fileName || item.filePath || "").split(/[/\\]/).pop() || "";
    const dot = name.lastIndexOf(".");
    return dot > 0 ? name.slice(dot + 1).toLowerCase() : "";
  }
  function fieldValue(item, field) {
    if (field === "ext") return extensionOf(item);
    if (field === "title") return `${item.title || ""} ${item.fileName || ""}`.trim();
    if (field === "host" || field === "domain") return item.domain || "";
    if (field === "apex") return item.apexDomain || "";
    if (field === "type") return item.eventType || "";
    if (field === "referrer") return item.referrer || item.additionalFields?.referrer || "";
    if (field === "url") return item.url || "";
    return "";
  }
  function matchesValue(haystack, needle, { regex = false, exact = false } = {}) {
    const text = String(haystack);
    const expected = String(needle);
    if (!regex) {
      return exact ? text.toLowerCase() === expected.toLowerCase() : text.toLowerCase().includes(expected.toLowerCase());
    }
    try {
      const pattern = new RegExp(expected, "i");
      return exact ? pattern.test(text) && pattern.source.length > 0 : pattern.test(text);
    } catch {
      return text.toLowerCase().includes(expected.toLowerCase());
    }
  }
  function itemMatchesQuery(item, query, options = {}) {
    const parsed = typeof query === "string" ? parseQuery(query) : query;
    if (parsed.text && !itemMatchesSearch(item, parsed.text, options)) return false;
    for (const clause of parsed.clauses) {
      const exact = clause.field === "ext" || clause.field === "type";
      const matched = matchesValue(fieldValue(item, clause.field), clause.value, {
        regex: options.regex,
        exact: exact && !options.regex
      });
      if (clause.negate ? matched : !matched) return false;
    }
    return true;
  }

  // lib/history-query.js
  function canUseTimeIndex(criteria) {
    if (!criteria || criteria.mode === "all" || criteria.mode === "summary") return false;
    if (criteria.q) return false;
    if (criteria.once) return false;
    if (criteria.sort === "rare") return false;
    const ranges = criteria.ranges || {};
    return !Object.values(ranges).some((range) => range && (range.min != null || range.max != null));
  }
  function rowMatches(row, criteria) {
    if (!criteria.parsed) criteria.parsed = parseQuery(criteria.q || "");
    const parsed = criteria.parsed;
    if ((parsed.text || parsed.clauses.length) && !itemMatchesQuery(row, parsed, { regex: criteria.regex })) {
      return false;
    }
    if (criteria.types?.length && !criteria.types.includes(row.eventType)) return false;
    if (criteria.once && (row.domain_count || 0) > 1) return false;
    if (criteria.start != null && criteria.end != null) {
      if (row.visitTime < criteria.start || row.visitTime > criteria.end) return false;
    }
    for (const [field, range] of Object.entries(criteria.ranges || {})) {
      if (!range) continue;
      const value = row[field];
      if (range.min != null && value < range.min) return false;
      if (range.max != null && value > range.max) return false;
    }
    return true;
  }
  function orderRows(rows, sort) {
    const copy = [...rows];
    if (sort === "rare") {
      copy.sort(
        (a, b) => (a.domain_count || 0) - (b.domain_count || 0) || b.visitTime - a.visitTime
      );
      return copy;
    }
    copy.sort((a, b) => sort === "asc" ? a.visitTime - b.visitTime : b.visitTime - a.visitTime);
    return copy;
  }
  function pageOf(rows, criteria) {
    if (criteria.mode === "all") return rows;
    const per = criteria.per || 15;
    const page = criteria.page || 1;
    const start = (page - 1) * per;
    return rows.slice(start, start + per);
  }

  // workers/history-query/index.js
  var DB_NAME = "browserHistory";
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
    if (!db.objectStoreNames.contains("summary")) return Promise.resolve(null);
    const store = db.transaction("summary", "readonly").objectStore("summary");
    return requestResult(store.get("current"));
  }
  function writeSummary(db, summary) {
    if (!db.objectStoreNames.contains("summary")) return Promise.resolve();
    const store = db.transaction("summary", "readwrite").objectStore("summary");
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
    return db.transaction("history", "readonly").objectStore("history");
  }
  async function indexedPage(db, criteria) {
    const direction = criteria.sort === "asc" ? "next" : "prev";
    const offset = ((criteria.page || 1) - 1) * (criteria.per || 15);
    const limit = criteria.per || 15;
    const types = criteria.types || [];
    const store = historyStore(db);
    if (types.length === 1 && store.indexNames.contains("eventType+visitTime")) {
      const range = typeTimeRange(types[0], criteria);
      const total = await requestResult(store.index("eventType+visitTime").count(range));
      const rows = await readPage(
        historyStore(db).index("eventType+visitTime"),
        range,
        direction,
        offset,
        limit
      );
      return { rows, total };
    }
    if (types.length === 0 && store.indexNames.contains("visitTime")) {
      const range = timeRange(criteria);
      const total = await requestResult(
        range ? store.index("visitTime").count(range) : store.index("visitTime").count()
      );
      const rows = await readPage(historyStore(db).index("visitTime"), range, direction, offset, limit);
      return { rows, total };
    }
    return null;
  }
  async function scannedPage(db, criteria) {
    const direction = criteria.sort === "asc" ? "next" : "prev";
    const index = historyStore(db).index("visitTime");
    const collectAll = criteria.mode === "all" || criteria.sort === "rare";
    const offset = ((criteria.page || 1) - 1) * (criteria.per || 15);
    const limit = criteria.per || 15;
    const matches = [];
    let total = 0;
    await visitCursor(index, null, collectAll ? "prev" : direction, (row) => {
      if (!rowMatches(row, criteria)) return;
      total += 1;
      if (collectAll || total > offset && matches.length < limit) matches.push(row);
    });
    if (!collectAll) return { rows: matches, total };
    const ordered = orderRows(matches, criteria.sort);
    return { rows: pageOf(ordered, criteria), total: ordered.length };
  }
  async function buildSummary(db) {
    const index = historyStore(db).index("visitTime");
    const types = /* @__PURE__ */ new Map();
    const browsers = /* @__PURE__ */ new Map();
    let total = 0;
    let earliest = null;
    let latest = null;
    await visitCursor(index, null, "next", (row) => {
      total += 1;
      const type = row.eventType || "Visit";
      types.set(type, (types.get(type) || 0) + 1);
      if (row.browser) browsers.set(row.browser, (browsers.get(row.browser) || 0) + 1);
      if (typeof row.visitTime === "number") {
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
      id: "current",
      total,
      browser,
      earliest,
      latest,
      eventTypes: [...types.entries()].map(([type, count]) => ({ type, count })).sort((a, b) => b.count - a.count)
    };
    await writeSummary(db, summary);
    return summary;
  }
  self.onmessage = async (event) => {
    const { id, criteria } = event.data;
    try {
      const db = await openDatabase();
      if (criteria.mode === "summary") {
        let summary2 = await readSummary(db);
        if (!summary2) summary2 = await buildSummary(db);
        self.postMessage({ id, result: { summary: summary2 } });
        return;
      }
      const summary = await readSummary(db);
      const dbTotal = await requestResult(historyStore(db).count());
      let page = null;
      if (canUseTimeIndex(criteria)) page = await indexedPage(db, criteria);
      if (!page) page = await scannedPage(db, criteria);
      self.postMessage({
        id,
        result: { ...page, dbTotal, summary: summary || null }
      });
    } catch (error) {
      self.postMessage({ id, error: error?.message || "History query failed" });
    }
  };
})();
//# sourceMappingURL=historyQuery.worker.js.map
