(() => {
  // lib/ioc/classify.js
  var SCHEME = /^[a-z][a-z0-9+.-]*:\/\//i;
  function normalizeUrl(value) {
    return String(value).trim().replace(SCHEME, "").replace(/#.*$/, "").replace(/\/+$/, "").toLowerCase();
  }
  function normalizeHost(host) {
    return String(host || "").toLowerCase().replace(/^\[|\]$/g, "").replace(/\.$/, "");
  }

  // lib/ioc/match.js
  function urlCandidates(url) {
    const candidates = [];
    let current = normalizeUrl(url);
    if (!current) return candidates;
    candidates.push(current);
    const query = current.indexOf("?");
    if (query >= 0) {
      current = current.slice(0, query);
      candidates.push(current);
    }
    for (let slash = current.lastIndexOf("/"); slash > 0; slash = current.lastIndexOf("/")) {
      current = current.slice(0, slash);
      candidates.push(current);
    }
    return candidates;
  }
  function hostCandidates(host) {
    const labels = host.split(".");
    const candidates = [];
    for (let index = 0; index < labels.length - 1; index += 1) {
      candidates.push(labels.slice(index).join("."));
    }
    return candidates;
  }
  function createMatcher(iocs) {
    const domains = new Set(iocs.domains);
    const ips = new Set(iocs.ips);
    const urls = new Set(iocs.urls);
    const hashes = new Set(iocs.hashes);
    const match = (row) => {
      if (hashes.size && row.fileHash) {
        const hash = String(row.fileHash).toLowerCase();
        if (hashes.has(hash)) return { kind: "hash", value: hash };
      }
      if (urls.size && row.url) {
        const hit = urlCandidates(row.url).find((candidate) => urls.has(candidate));
        if (hit) return { kind: "url", value: hit };
      }
      const host = normalizeHost(row.domainLower || row.domain);
      if (!host || host === "unknown") return null;
      if (ips.has(host)) return { kind: "ip", value: host };
      if (domains.size) {
        const hit = hostCandidates(host).find((candidate) => domains.has(candidate));
        if (hit) return { kind: "domain", value: hit };
      }
      return null;
    };
    return { match };
  }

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
  function matchesValue(haystack, needle, { regex = false, exact = false, prefix = false } = {}) {
    const text = String(haystack);
    const expected = String(needle);
    if (!regex) {
      const left = text.toLowerCase();
      const right = expected.toLowerCase();
      if (exact) return left === right;
      if (prefix) return left.startsWith(right);
      return left.includes(right);
    }
    try {
      const pattern = new RegExp(expected, "i");
      return exact ? pattern.test(text) && pattern.source.length > 0 : pattern.test(text);
    } catch {
      return text.toLowerCase().includes(expected.toLowerCase());
    }
  }
  function itemMatchesQuery(item, query) {
    const parsed = typeof query === "string" ? parseQuery(query) : query;
    if (parsed.text && !itemMatchesSearch(item, parsed.text, { regex: true })) return false;
    for (const clause of parsed.clauses) {
      const exact = clause.field === "ext" || clause.field === "type";
      const prefix = clause.field === "host" || clause.field === "domain" || clause.field === "apex";
      const matched = matchesValue(fieldValue(item, clause.field), clause.value, {
        regex: false,
        exact,
        prefix
      });
      if (clause.negate ? matched : !matched) return false;
    }
    return true;
  }

  // lib/time.js
  var SPAN_MS = {
    "24h": 24 * 60 * 60 * 1e3,
    "7d": 7 * 24 * 60 * 60 * 1e3,
    "30d": 30 * 24 * 60 * 60 * 1e3
  };
  function spanBounds(span, latest) {
    const width = SPAN_MS[span];
    const end = latest instanceof Date ? latest.getTime() : Number(latest);
    if (!width || !Number.isFinite(end)) return { start: null, end: null };
    return { start: end - width, end };
  }

  // lib/history-query.js
  function seenMax(criteria) {
    if (criteria?.seen != null) return criteria.seen;
    if (criteria?.once) return 1;
    return null;
  }
  function canUseTimeIndex(criteria) {
    if (!criteria || criteria.mode === "all" || criteria.mode === "summary") return false;
    if (criteria.q || criteria.ioc) return false;
    if (seenMax(criteria) != null) return false;
    const ranges = criteria.ranges || {};
    return !Object.values(ranges).some((range) => range && (range.min != null || range.max != null));
  }
  function fieldIndexPlan(criteria) {
    if (!criteria || criteria.mode === "all" || criteria.ioc || seenMax(criteria) != null) {
      return null;
    }
    const ranges = criteria.ranges || {};
    if (Object.values(ranges).some((range) => range && (range.min != null || range.max != null))) {
      return null;
    }
    const parsed = parseQuery(criteria.q || "");
    if (parsed.text || parsed.clauses.length !== 1 || parsed.clauses[0].negate) return null;
    const clause = parsed.clauses[0];
    const value = clause.value.toLowerCase();
    if (clause.field === "host" || clause.field === "domain") return { index: "domainLower", value };
    if (clause.field === "apex") return { index: "apexLower", value };
    if (clause.field === "ext") return { index: "ext", value };
    if (clause.field === "type") {
      return { index: "eventType", value: value.charAt(0).toUpperCase() + value.slice(1) };
    }
    return null;
  }
  function searchHaystack(row) {
    if (row.searchText) return row.searchText;
    row.searchText = [row.url, row.title, row.domain, row.apexDomain, row.referrer, row.fileName, row.filePath, row.eventType].filter(Boolean).join(" ").toLowerCase();
    return row.searchText;
  }
  function withSpan(criteria, latest) {
    if (!criteria?.span || criteria.span === "custom") return criteria;
    const bounds = spanBounds(criteria.span, latest);
    if (bounds.start == null) return criteria;
    return { ...criteria, start: bounds.start, end: bounds.end };
  }
  function rowMatches(row, criteria) {
    if (!criteria.parsed) criteria.parsed = parseQuery(criteria.q || "");
    const parsed = criteria.parsed;
    if (parsed.text) {
      const haystack = searchHaystack(row);
      if (criteria._regexSource !== parsed.text) {
        criteria._regexSource = parsed.text;
        try {
          criteria._regex = new RegExp(parsed.text, "i");
        } catch {
          criteria._regex = null;
        }
      }
      const matched = criteria._regex ? criteria._regex.test(haystack) : haystack.includes(parsed.text.toLowerCase());
      if (criteria._regex) criteria._regex.lastIndex = 0;
      if (!matched) return false;
    }
    if (parsed.clauses.length && !itemMatchesQuery(row, { text: "", clauses: parsed.clauses })) {
      return false;
    }
    if (criteria.iocMatcher && !criteria.iocMatcher.match(row)) return false;
    if (criteria.types?.length && !criteria.types.includes(row.eventType)) return false;
    const maxSeen = seenMax(criteria);
    if (maxSeen != null && (row.domain_count || 0) > maxSeen) return false;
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

  // lib/timeline.js
  var TIMELINE_BUCKETS = 60;
  var MINUTE = 60 * 1e3;
  var HOUR = 60 * MINUTE;
  var DAY = 24 * HOUR;
  var BUCKET_STEPS = [
    MINUTE,
    2 * MINUTE,
    5 * MINUTE,
    10 * MINUTE,
    15 * MINUTE,
    30 * MINUTE,
    HOUR,
    2 * HOUR,
    3 * HOUR,
    6 * HOUR,
    12 * HOUR,
    DAY,
    2 * DAY,
    7 * DAY,
    14 * DAY,
    30 * DAY
  ];
  function chooseBucketMs(spanMs) {
    const wanted = Math.max(spanMs, 0) / TIMELINE_BUCKETS;
    return BUCKET_STEPS.find((step) => step >= wanted) ?? BUCKET_STEPS[BUCKET_STEPS.length - 1];
  }
  function emptyTimeline() {
    return { start: 0, end: 0, bucketMs: MINUTE, counts: [], total: 0 };
  }
  function timelineBounds(criteria, summary) {
    if (summary?.earliest == null || summary?.latest == null) return null;
    const active = withSpan(criteria, summary.latest);
    const start = active.start == null ? summary.earliest : Math.max(active.start, summary.earliest);
    const end = active.end == null ? summary.latest : Math.min(active.end, summary.latest);
    return end < start ? null : { start, end };
  }
  function buildTimeline(rows, criteria, summary) {
    const bounds = timelineBounds(criteria, summary);
    if (!bounds) return emptyTimeline();
    const bucketMs = chooseBucketMs(bounds.end - bounds.start);
    const start = Math.floor(bounds.start / bucketMs) * bucketMs;
    const length = Math.floor((bounds.end - start) / bucketMs) + 1;
    const counts = new Array(length).fill(0);
    const active = { ...withSpan(criteria, summary.latest), parsed: null };
    let total = 0;
    for (const row of rows) {
      if (typeof row.visitTime !== "number" || !rowMatches(row, active)) continue;
      const index = Math.floor((row.visitTime - start) / bucketMs);
      if (index < 0 || index >= length) continue;
      counts[index] += 1;
      total += 1;
    }
    return { start, end: bounds.end, bucketMs, counts, total };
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
  var cachedRows = null;
  var loadingRows = null;
  function loadRows(db) {
    if (cachedRows) return Promise.resolve(cachedRows);
    if (!loadingRows) {
      loadingRows = requestResult(historyStore(db).getAll()).then((rows) => {
        cachedRows = rows;
        loadingRows = null;
        return rows;
      }).catch((error) => {
        loadingRows = null;
        throw error;
      });
    }
    return loadingRows;
  }
  async function fieldPage(db, criteria, plan) {
    const store = historyStore(db);
    if (!store.indexNames.contains(plan.index)) return null;
    const exact = plan.index === "ext" || plan.index === "eventType";
    const range = exact ? IDBKeyRange.only(plan.value) : IDBKeyRange.bound(plan.value, `${plan.value}\uFFFF`);
    const rows = await requestResult(store.index(plan.index).getAll(range));
    const matched = [];
    for (const row of rows) {
      if (criteria.start != null && criteria.end != null) {
        if (row.visitTime < criteria.start || row.visitTime > criteria.end) continue;
      }
      if (criteria.types?.length && !criteria.types.includes(row.eventType)) continue;
      matched.push(row);
    }
    const ordered = orderRows(matched, criteria.sort || "desc");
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
  var cachedMatcher = null;
  async function iocMatcherFor(db, ioc) {
    if (!ioc) return null;
    if (cachedMatcher?.version === ioc.version) return cachedMatcher.matcher;
    if (!db.objectStoreNames.contains("iocs")) return null;
    const store = db.transaction("iocs", "readonly").objectStore("iocs");
    const record = await requestResult(store.get("current"));
    if (!record || record.version !== ioc.version) return null;
    cachedMatcher = { version: record.version, matcher: createMatcher(record.iocs) };
    return cachedMatcher.matcher;
  }
  var activeId = 0;
  self.onmessage = async (event) => {
    const { id, criteria, type } = event.data || {};
    if (type === "CANCEL") {
      activeId = 0;
      return;
    }
    if (criteria?.mode === "warm") {
      try {
        const db = await openDatabase();
        await loadRows(db);
        self.postMessage({ id, result: { warm: true } });
      } catch (error) {
        self.postMessage({ id, error: error?.message || "History query failed" });
      }
      return;
    }
    if (criteria?.mode === "count") {
      try {
        const db = await openDatabase();
        const [rows, matcher] = await Promise.all([loadRows(db), iocMatcherFor(db, criteria.ioc)]);
        const count = matcher ? rows.filter((row) => matcher.match(row)).length : 0;
        self.postMessage({ id, result: { count } });
      } catch (error) {
        self.postMessage({ id, error: error?.message || "IOC count failed" });
      }
      return;
    }
    if (criteria?.mode === "timeline") {
      try {
        const db = await openDatabase();
        const summary = await readSummary(db) || await buildSummary(db);
        const [rows, matcher] = await Promise.all([loadRows(db), iocMatcherFor(db, criteria.ioc)]);
        const timeline = buildTimeline(rows, { ...criteria, iocMatcher: matcher }, summary);
        self.postMessage({ id, result: { timeline } });
      } catch (error) {
        self.postMessage({ id, error: error?.message || "Timeline query failed" });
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
      if (criteria.mode === "summary") {
        let summary2 = await readSummary(db);
        if (!summary2) summary2 = await buildSummary(db);
        if (activeId !== id) {
          self.postMessage({ id, cancelled: true });
          return;
        }
        self.postMessage({ id, result: { summary: summary2 } });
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
        result: { ...page, dbTotal, summary: summary || null }
      });
    } catch (error) {
      if (activeId !== id) {
        self.postMessage({ id, cancelled: true });
        return;
      }
      self.postMessage({ id, error: error?.message || "History query failed" });
    }
  };
})();
//# sourceMappingURL=historyQuery.worker.js.map
