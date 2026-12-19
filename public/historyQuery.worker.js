"use strict";
(() => {
  // lib/ioc/classify.ts
  var SCHEME = /^[a-z][a-z0-9+.-]*:\/\//i;
  function normalizeUrl(value) {
    return String(value).trim().replace(SCHEME, "").replace(/#.*$/, "").replace(/\/+$/, "").toLowerCase();
  }
  function normalizeHost(host) {
    return String(host || "").toLowerCase().replace(/^\[|\]$/g, "").replace(/\.$/, "");
  }

  // lib/ioc/match.ts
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
      const host = normalizeHost(row.domain);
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

  // lib/search.ts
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
        lastIndex: 0,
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

  // lib/search-terms.ts
  var ENGINES = [
    { host: /(^|\.)google\.[a-z.]+$/, params: ["q"], path: /^\/(search|webhp|images|maps)?\/?$/ },
    { host: /(^|\.)bing\.com$/, params: ["q"], path: /^\/(search|images|videos|news|maps)/ },
    { host: /(^|\.)duckduckgo\.com$/, params: ["q"] },
    { host: /(^|\.)search\.yahoo\.com$/, params: ["p", "q"] },
    { host: /(^|\.)yandex\.[a-z.]+$/, params: ["text"] },
    { host: /(^|\.)baidu\.com$/, params: ["wd", "word"] },
    { host: /(^|\.)ecosia\.org$/, params: ["q"] },
    { host: /(^|\.)brave\.com$/, params: ["q"] },
    { host: /(^|\.)startpage\.com$/, params: ["query", "q"] },
    { host: /(^|\.)qwant\.com$/, params: ["q"] },
    { host: /(^|\.)(youtube|github|reddit|amazon|ebay|wikipedia)\.[a-z.]+$/, params: ["search_query", "q", "k", "_nkw", "search"] }
  ];
  var GENERIC_PATH = /(^|[/._-])(search|results?|find|query)([/._-]|$)/i;
  var GENERIC_PARAMS = ["q", "query", "search", "search_query", "keyword", "keywords", "term", "s"];
  var MAX_TERM = 300;
  var cache = /* @__PURE__ */ new WeakMap();
  function clean(value) {
    const text = (value || "").replace(/\s+/g, " ").trim();
    return text ? text.slice(0, MAX_TERM) : "";
  }
  function firstParam(params, names2) {
    for (const name of names2) {
      const value = clean(params.get(name));
      if (value) return value;
    }
    return "";
  }
  function parseWebUrl(url) {
    if (!url || url.length < 8 || !url.includes("?") && !url.includes("#")) return null;
    try {
      const parsed = new URL(url);
      return parsed.protocol === "http:" || parsed.protocol === "https:" ? parsed : null;
    } catch {
      return null;
    }
  }
  function fragmentParams(parsed) {
    return new URLSearchParams(parsed.hash.replace(/^#!?\??/, ""));
  }
  function searchTermFromUrl(url) {
    const parsed = parseWebUrl(url);
    if (!parsed) return "";
    const host = parsed.hostname.toLowerCase();
    const engine = ENGINES.find((item) => item.host.test(host));
    if (engine) {
      if (engine.path && !engine.path.test(parsed.pathname)) return "";
      return firstParam(parsed.searchParams, engine.params) || firstParam(fragmentParams(parsed), engine.params);
    }
    if (!GENERIC_PATH.test(parsed.pathname)) return "";
    return firstParam(parsed.searchParams, GENERIC_PARAMS);
  }
  function searchTermOf(item) {
    if (!item) return "";
    if (item.eventType === "Keyword") return clean(item.eventEntity || "");
    if (item.eventType && item.eventType !== "Visit" && item.eventType !== "Search") return "";
    if (item.eventType === "Search" && item.eventEntity && item.eventEntity !== item.url) return clean(item.eventEntity);
    const hit = cache.get(item);
    if (hit !== void 0) return hit;
    const term = searchTermFromUrl(item.url);
    cache.set(item, term);
    return term;
  }
  function queryParams(url) {
    const parsed = parseWebUrl(url);
    if (!parsed) return [];
    const pairs = [];
    parsed.searchParams.forEach((value, name) => pairs.push([name, value]));
    if (/^#!?\??[^=/]+=/.test(parsed.hash)) fragmentParams(parsed).forEach((value, name) => pairs.push([name, value]));
    return pairs;
  }
  var EARLIEST_MS = Date.UTC(2e3, 0, 1);
  var LATEST_MS = Date.UTC(2100, 0, 1);
  var paramText = /* @__PURE__ */ new WeakMap();
  function paramsTextOf(item) {
    if (!item) return "";
    const hit = paramText.get(item);
    if (hit !== void 0) return hit;
    const text = queryParams(item.url).map(([name, value]) => `${name}=${value}`).join("\n");
    paramText.set(item, text);
    return text;
  }

  // lib/query.ts
  var FIELD_SOURCE = '(-?)(domain|host|apex|url|title|type|ext|referrer|search|param):(?:"([^"]*)"|(\\S+))';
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
    if (field === "search") return searchTermOf(item);
    if (field === "param") return paramsTextOf(item);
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
      const value = fieldValue(item, clause.field);
      const matched = clause.field === "search" && clause.value === "*" ? Boolean(value) : matchesValue(value, clause.value, { regex: false, exact, prefix });
      if (clause.negate ? matched : !matched) return false;
    }
    return true;
  }

  // lib/time.ts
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

  // lib/history-query.ts
  function seenMax(criteria) {
    if (criteria?.seen != null) return criteria.seen;
    if (criteria?.once) return 1;
    return null;
  }
  function searchHaystack(row) {
    if (row.searchText) return row.searchText;
    row.searchText = [row.url, row.title, row.domain, row.apexDomain, row.referrer, row.fileName, row.filePath, row.eventEntity, row.eventType].filter(Boolean).join(" ").toLowerCase();
    return row.searchText;
  }
  function withSpan(criteria, latest) {
    if (!criteria?.span || criteria.span === "custom") return criteria;
    const bounds = spanBounds(criteria.span, latest ?? 0);
    if (bounds.start == null) return criteria;
    return { ...criteria, start: bounds.start, end: bounds.end };
  }
  function textMatches(row, criteria) {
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
    return !criteria.iocMatcher || Boolean(criteria.iocMatcher.match(row));
  }

  // lib/time-sanity.ts
  var TIME_FLAG = {
    missing: 64,
    future: 1,
    early: 2,
    format: 32,
    server: 128,
    backwards: 16,
    referrer: 4,
    download: 8
  };
  var ALL_TIME_FLAGS = 255;
  var TIME_FLAG_KINDS = Object.keys(TIME_FLAG);
  var FUTURE_SLACK_MS = 24 * 60 * 60 * 1e3;
  var BACKWARD_JUMP_MS = 24 * 60 * 60 * 1e3;
  var ORDER_SLACK_MS = 1e3;
  var SERVER_AHEAD_MS = 60 * 60 * 1e3;
  var GOOGLE_SITE_TIME = /google\..*&n=(\d{13})(?!\d)/;
  var UNSET_FORMAT = 5;
  var LAUNCH_MS = {
    chromium: Date.UTC(2008, 8, 2),
    firefox: Date.UTC(2007, 10, 19),
    safari: Date.UTC(2003, 0, 7)
  };
  var FALLBACK_LAUNCH_MS = Date.UTC(1993, 0, 1);
  var launchCache = /* @__PURE__ */ new Map();
  function browserLaunch(browser) {
    const key = (browser || "").toLowerCase();
    let launch = launchCache.get(key);
    if (launch === void 0) {
      if (key.startsWith("firefox")) launch = LAUNCH_MS.firefox;
      else if (key.startsWith("safari")) launch = LAUNCH_MS.safari;
      else if (/^(chrom|edge|brave|opera|vivaldi)/.test(key)) launch = LAUNCH_MS.chromium;
      else launch = FALLBACK_LAUNCH_MS;
      launchCache.set(key, launch);
    }
    return launch;
  }
  function maskForKinds(kinds) {
    let mask = 0;
    for (const kind of kinds) {
      if (kind === "any") return ALL_TIME_FLAGS;
      if (kind in TIME_FLAG) mask |= TIME_FLAG[kind];
    }
    return mask;
  }
  function parseUtc(text) {
    if (typeof text !== "string" || !text) return NaN;
    return Date.parse(`${text.replace(" ", "T")}Z`);
  }
  function rowTimeFlags(row, time, now) {
    if (row.timeFormat === UNSET_FORMAT || time === 0 && row.eventType !== "Extension") {
      return TIME_FLAG.missing;
    }
    let flags = 0;
    if (time > now + FUTURE_SLACK_MS) flags |= TIME_FLAG.future;
    if (time < browserLaunch(row.browser) && time !== 0) flags |= TIME_FLAG.early;
    if (row.eventType === "Download") {
      const end = parseUtc(row.additionalFields?.endTime);
      if (Number.isFinite(end) && end < Math.floor(time / 1e3) * 1e3) flags |= TIME_FLAG.download;
    }
    if (row.eventType === "Visit" && row.url && row.url.includes("&n=")) {
      const site = GOOGLE_SITE_TIME.exec(row.url);
      if (site && Number(site[1]) - time > SERVER_AHEAD_MS) flags |= TIME_FLAG.server;
    }
    return flags;
  }
  function visitOrder(visitId) {
    const positions = [];
    for (let i = 0; i < visitId.length; i += 1) if (visitId[i] > 0) positions.push(i);
    const order = Uint32Array.from(positions);
    let ascending = true;
    let descending = true;
    for (let i = 1; i < order.length && (ascending || descending); i += 1) {
      const step = visitId[order[i]] - visitId[order[i - 1]];
      if (step < 0) ascending = false;
      if (step > 0) descending = false;
    }
    if (ascending) return order;
    if (descending) return order.reverse();
    return order.sort((a, b) => visitId[a] - visitId[b] || a - b);
  }
  function firstAtOrAfter(order, visitId, target) {
    let low = 0;
    let high = order.length;
    while (low < high) {
      const mid = low + high >>> 1;
      if (visitId[order[mid]] < target) low = mid + 1;
      else high = mid;
    }
    return low;
  }
  function markVisitOrder({ time, visitId, fromVisit, browser, flags }, browsers) {
    const order = visitOrder(visitId);
    const previous = new Float64Array(browsers).fill(NaN);
    for (let at = 0; at < order.length; at += 1) {
      const row = order[at];
      const when = time[row];
      if (!(when > 0)) continue;
      if (previous[browser[row]] - when > BACKWARD_JUMP_MS) flags[row] |= TIME_FLAG.backwards;
      previous[browser[row]] = when;
    }
    for (let row = 0; row < fromVisit.length; row += 1) {
      const parent = fromVisit[row];
      if (!parent || !(time[row] > 0)) continue;
      for (let hit = firstAtOrAfter(order, visitId, parent); hit < order.length && visitId[order[hit]] === parent; hit += 1) {
        const other = order[hit];
        if (browser[other] === browser[row] && time[other] - time[row] > ORDER_SLACK_MS) {
          flags[row] |= TIME_FLAG.referrer;
          break;
        }
      }
    }
  }
  function markFormats({ browser, type, format, flags }, browsers, types) {
    const formats = 5;
    const counts = new Uint32Array(browsers * types * formats);
    const slot = (row) => (browser[row] * types + type[row]) * formats;
    for (let i = 0; i < format.length; i += 1) if (format[i]) counts[slot(i) + format[i]] += 1;
    const dominant = new Uint8Array(browsers * types);
    for (let group = 0; group < dominant.length; group += 1) {
      let total = 0;
      let best = 0;
      for (let code = 1; code < formats; code += 1) {
        const count = counts[group * formats + code];
        total += count;
        if (count > counts[group * formats + best]) best = code;
      }
      if (best && counts[group * formats + best] * 2 > total) dominant[group] = best;
    }
    for (let i = 0; i < format.length; i += 1) {
      const wanted = dominant[browser[i] * types + type[i]];
      if (wanted && format[i] && format[i] !== wanted) flags[i] |= TIME_FLAG.format;
    }
  }
  function markRelatedFlags(columns, browsers, types) {
    markVisitOrder(columns, browsers);
    markFormats(columns, browsers, types);
  }
  function summarizeTimeFlags(flags, visitTime) {
    const counts = new Uint32Array(TIME_FLAG_KINDS.length);
    const first = new Float64Array(TIME_FLAG_KINDS.length).fill(NaN);
    const last = new Float64Array(TIME_FLAG_KINDS.length).fill(NaN);
    let flagged = 0;
    for (let i = 0; i < flags.length; i += 1) {
      const value = flags[i];
      if (!value) continue;
      flagged += 1;
      for (let k = 0; k < TIME_FLAG_KINDS.length; k += 1) {
        if (!(value & TIME_FLAG[TIME_FLAG_KINDS[k]])) continue;
        counts[k] += 1;
        if (Number.isNaN(first[k])) first[k] = visitTime[i];
        last[k] = visitTime[i];
      }
    }
    return {
      flagged,
      kinds: TIME_FLAG_KINDS.flatMap(
        (kind, k) => counts[k] ? [{ kind, count: counts[k], first: first[k], last: last[k] }] : []
      )
    };
  }

  // lib/visit-source.ts
  var SOURCE_KINDS = ["device", "synced", "extension", "imported"];
  function sourceKindOf(source) {
    if (typeof source !== "string" || !source) return null;
    if (source === "This device") return "device";
    if (source === "Synced") return "synced";
    if (source === "Extension") return "extension";
    if (source.startsWith("Imported")) return "imported";
    return null;
  }
  function sourceCode(source) {
    const kind = sourceKindOf(source);
    return kind ? SOURCE_KINDS.indexOf(kind) + 1 : 0;
  }
  function sourceMask(kinds) {
    let mask = 0;
    for (const kind of kinds) {
      const at = SOURCE_KINDS.indexOf(kind);
      if (at >= 0) mask |= 1 << at + 1;
    }
    return mask;
  }
  function summarizeSources(column) {
    const counts = new Uint32Array(SOURCE_KINDS.length + 1);
    for (let i = 0; i < column.length; i += 1) counts[column[i]] += 1;
    return {
      kinds: SOURCE_KINDS.flatMap((kind, at) => counts[at + 1] ? [{ kind, count: counts[at + 1] }] : [])
    };
  }

  // lib/history-index.ts
  var STAT_FIELDS = [
    "url_count",
    "domain_count",
    "domain_unique_urls",
    "apex_domain_count",
    "apex_domain_unique_urls",
    "apex_domain_unique_subdomains"
  ];
  var INDEX_VERSION = 3;
  var ENTRY_CHUNK = 2e4;
  var ENTRY_FIELDS = [
    "url",
    "title",
    "domain",
    "apexDomain",
    "referrer",
    "fileName",
    "filePath",
    "eventType",
    "eventEntity",
    "fileHash"
  ];
  function growable(Type) {
    let data = new Type(1 << 16);
    let length = 0;
    return {
      push(value) {
        if (length === data.length) {
          const next = new Type(length * 2);
          next.set(data);
          data = next;
        }
        data[length] = value;
        length += 1;
      },
      finish: () => data.slice(0, length)
    };
  }
  function interner() {
    const codes = /* @__PURE__ */ new Map();
    const names2 = [];
    return {
      names: names2,
      code(name) {
        let code = codes.get(name);
        if (code === void 0) {
          code = names2.length;
          codes.set(name, code);
          names2.push(name);
        }
        return code;
      }
    };
  }
  function entryOf(row) {
    const entry = {};
    for (const field of ENTRY_FIELDS) if (row[field]) entry[field] = row[field];
    if (entry.eventEntity === entry.url) delete entry.eventEntity;
    if (row.additionalFields?.referrer) entry.additionalFields = { referrer: row.additionalFields.referrer };
    return entry;
  }
  function entryKey(entry) {
    let key = "";
    for (const field of ENTRY_FIELDS) key += `${entry[field] || ""}`;
    return key + (entry.additionalFields?.referrer || "");
  }
  function sortedOrder(times) {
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
  function reorder(column, order) {
    if (!order) return column;
    const next = new column.constructor(column.length);
    for (let i = 0; i < order.length; i += 1) next[i] = column[order[i]];
    return next;
  }
  function profileCode(value) {
    return typeof value === "number" && Number.isInteger(value) && value > 0 && value < 256 ? value : 0;
  }
  function positiveId(value) {
    return typeof value === "number" && Number.isInteger(value) && value > 0 && value <= 4294967295 ? value : 0;
  }
  function createIndexBuilder({ now = Date.now() } = {}) {
    const ids = growable(Uint32Array);
    const times = growable(Float64Array);
    const types = growable(Uint8Array);
    const browsers = growable(Uint8Array);
    const entryCodes = growable(Uint32Array);
    const flags = growable(Uint8Array);
    const sources = growable(Uint8Array);
    const profiles = growable(Uint8Array);
    const visitIds = growable(Uint32Array);
    const fromVisits = growable(Uint32Array);
    const formats = growable(Uint8Array);
    const stats = Object.fromEntries(
      STAT_FIELDS.map((field) => [field, growable(Uint32Array)])
    );
    const typeNames = interner();
    const browserNames = interner();
    const entryCodesByKey = /* @__PURE__ */ new Map();
    const entries = [];
    return {
      add(row, id) {
        const entry = entryOf(row);
        const key = entryKey(entry);
        let code = entryCodesByKey.get(key);
        if (code === void 0) {
          code = entries.length;
          entryCodesByKey.set(key, code);
          entries.push(entry);
        }
        const time = typeof row.visitTime === "number" && Number.isFinite(row.visitTime) ? row.visitTime : 0;
        ids.push(id);
        times.push(time);
        flags.push(rowTimeFlags(row, time, now));
        sources.push(sourceCode(row.additionalFields?.visitSource));
        profiles.push(profileCode(row.profile));
        visitIds.push(positiveId(row.visitId));
        fromVisits.push(positiveId(row.fromVisit));
        formats.push(row.timeFormat && row.timeFormat < 5 ? row.timeFormat : 0);
        types.push(typeNames.code(row.eventType || "Visit"));
        browsers.push(browserNames.code(row.browser || ""));
        entryCodes.push(code);
        for (const field of STAT_FIELDS) stats[field].push(row[field] || 0);
      },
      finish(stamp) {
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
            flags: flagColumn
          },
          browserNames.names.length,
          typeNames.names.length
        );
        const order = sortedOrder(time);
        const columns = {
          ids: reorder(ids.finish(), order),
          visitTime: reorder(time, order),
          type: reorder(typeColumn, order),
          browser: reorder(browserColumn, order),
          entry: reorder(entryCodes.finish(), order),
          flags: reorder(flagColumn, order),
          source: reorder(sources.finish(), order),
          profile: reorder(profiles.finish(), order)
        };
        for (const field of STAT_FIELDS) columns[field] = reorder(stats[field].finish(), order);
        return {
          meta: {
            version: INDEX_VERSION,
            stamp,
            count: time.length,
            types: typeNames.names,
            browsers: browserNames.names
          },
          columns,
          entries
        };
      }
    };
  }
  function indexRecords(index) {
    const records = [{ id: "meta", ...index.meta, entryChunks: Math.ceil(index.entries.length / ENTRY_CHUNK) }];
    for (const [name, data] of Object.entries(index.columns)) records.push({ id: `col:${name}`, data });
    for (let chunk = 0; chunk * ENTRY_CHUNK < index.entries.length; chunk += 1) {
      records.push({ id: `entries:${chunk}`, list: index.entries.slice(chunk * ENTRY_CHUNK, (chunk + 1) * ENTRY_CHUNK) });
    }
    return records;
  }
  function indexFromRecords(records) {
    const byId = new Map(records.map((record) => [record.id, record]));
    const meta = byId.get("meta");
    if (!meta || meta.version !== INDEX_VERSION) return null;
    const columns = {};
    for (const name of ["ids", "visitTime", "type", "browser", "entry", "flags", "source", ...STAT_FIELDS]) {
      const record = byId.get(`col:${name}`);
      if (!record) return null;
      columns[name] = record.data;
    }
    columns.profile = byId.get("col:profile")?.data ?? new Uint8Array(meta.count);
    const entries = [];
    for (let chunk = 0; chunk < meta.entryChunks; chunk += 1) {
      const record = byId.get(`entries:${chunk}`);
      if (!record) return null;
      for (const entry of record.list) entries.push(entry);
    }
    const { version, stamp, count, types, browsers } = meta;
    return { meta: { version, stamp, count, types, browsers }, columns, entries };
  }

  // lib/annotations.ts
  function annotationIdentity(row) {
    return row.url || row.eventEntity || row.fileName || "";
  }
  var LEGACY_TYPES = { Search: ["Visit", "Keyword"] };
  function keyTypeMatches(rowType, keyType) {
    return rowType === keyType || Boolean(LEGACY_TYPES[rowType]?.includes(keyType));
  }
  function parseAnnotationKey(key) {
    const first = key.indexOf("|");
    const second = key.indexOf("|", first + 1);
    if (first < 0 || second < 0) return null;
    const time = Number(key.slice(first + 1, second));
    if (!Number.isFinite(time)) return null;
    return { type: key.slice(0, first), time, identity: key.slice(second + 1) };
  }

  // lib/profiles.ts
  function profileMask(raw) {
    let mask = 0;
    for (const code of raw.split(",")) if (code !== "") mask |= 1 << Number(code);
    return mask;
  }

  // lib/history-index-query.ts
  function lowerBound(values, target) {
    let low = 0;
    let high = values.length;
    while (low < high) {
      const mid = low + high >>> 1;
      if (values[mid] < target) low = mid + 1;
      else high = mid;
    }
    return low;
  }
  function upperBound(values, target) {
    let low = 0;
    let high = values.length;
    while (low < high) {
      const mid = low + high >>> 1;
      if (values[mid] <= target) low = mid + 1;
      else high = mid;
    }
    return low;
  }
  function entryFlags(index, criteria) {
    const needsText = criteria.q || criteria.iocMatcher;
    if (!needsText) return null;
    const flags = new Uint8Array(index.entries.length);
    const probe = { q: criteria.q, iocMatcher: criteria.iocMatcher };
    for (let i = 0; i < flags.length; i += 1) {
      if (textMatches(index.entries[i], probe)) flags[i] = 1;
    }
    return flags;
  }
  function typeMask(index, types) {
    if (!types?.length) return null;
    const mask = new Uint8Array(index.meta.types.length);
    for (const type of types) {
      const code = index.meta.types.indexOf(type);
      if (code >= 0) mask[code] = 1;
    }
    return mask;
  }
  function activeRanges(index, ranges) {
    const active = [];
    for (const field of STAT_FIELDS) {
      const range = ranges?.[field];
      if (!range || range.min == null && range.max == null) continue;
      active.push({
        values: index.columns[field],
        min: range.min == null ? -Infinity : range.min,
        max: range.max == null ? Infinity : range.max
      });
    }
    return active;
  }
  function markedPositions(index, keys, found) {
    const { visitTime, type, entry } = index.columns;
    const marked = /* @__PURE__ */ new Set();
    for (const key of keys) {
      const parsed = parseAnnotationKey(key);
      if (!parsed) continue;
      const end = upperBound(visitTime, parsed.time);
      for (let i = lowerBound(visitTime, parsed.time); i < end; i += 1) {
        if (!keyTypeMatches(index.meta.types[type[i]], parsed.type)) continue;
        if (annotationIdentity(index.entries[entry[i]]) === parsed.identity) {
          marked.add(i);
          found?.add(key);
        }
      }
    }
    return marked;
  }
  function matchedMarkKeys(index, keys) {
    const found = /* @__PURE__ */ new Set();
    markedPositions(index, keys, found);
    return [...found];
  }
  function matchPositions(index, criteria, flags) {
    const { visitTime, type, entry, flags: timeFlags, source, profile } = index.columns;
    const oddMask = criteria.odd ? maskForKinds(criteria.odd.split(",")) : 0;
    const sourceBits = criteria.src ? sourceMask(criteria.src.split(",")) : 0;
    const profileBits = criteria.prof ? profileMask(criteria.prof) : 0;
    let low = 0;
    let high = index.meta.count;
    if (criteria.start != null && criteria.end != null) {
      low = lowerBound(visitTime, criteria.start);
      high = upperBound(visitTime, criteria.end);
    }
    const mask = typeMask(index, criteria.types);
    const maxSeen = seenMax(criteria);
    const seenValues = index.columns.domain_count;
    const ranges = activeRanges(index, criteria.ranges);
    const marked = criteria.marks ? markedPositions(index, criteria.marks) : null;
    const out = new Uint32Array(Math.max(high - low, 0));
    let size = 0;
    for (let i = low; i < high; i += 1) {
      if (mask && !mask[type[i]]) continue;
      if (flags && !flags[entry[i]]) continue;
      if (oddMask && !(timeFlags[i] & oddMask)) continue;
      if (sourceBits && !(sourceBits & 1 << source[i])) continue;
      if (profileBits && !(profileBits & 1 << profile[i])) continue;
      if (marked && !marked.has(i)) continue;
      if (maxSeen != null && seenValues[i] > maxSeen) continue;
      let inRange = true;
      for (const range of ranges) {
        const value = range.values[i];
        if (value < range.min || value > range.max) {
          inRange = false;
          break;
        }
      }
      if (inRange) {
        out[size] = i;
        size += 1;
      }
    }
    return out.subarray(0, size);
  }
  function pagePositions(positions, { sort, page = 1, per = 15 }) {
    const offset = (page - 1) * per;
    const last = Math.min(positions.length, offset + per);
    const picked = [];
    if (sort === "asc") {
      for (let i = offset; i < last; i += 1) picked.push(positions[i]);
    } else {
      for (let i = offset; i < last; i += 1) picked.push(positions[positions.length - 1 - i]);
    }
    return picked;
  }
  function pickPositions(positions, { sort }, limit) {
    const take = Math.min(positions.length, limit);
    const picked = new Array(take);
    for (let i = 0; i < take; i += 1) {
      picked[i] = sort === "asc" ? positions[i] : positions[positions.length - 1 - i];
    }
    return picked;
  }
  function countFlagged(index, flags) {
    if (!flags) return 0;
    const { entry } = index.columns;
    let count = 0;
    for (let i = 0; i < entry.length; i += 1) count += flags[entry[i]];
    return count;
  }
  function summarizeIndex(index) {
    const { type, browser, visitTime } = index.columns;
    const typeCounts = new Array(index.meta.types.length).fill(0);
    const browserCounts = new Array(index.meta.browsers.length).fill(0);
    for (let i = 0; i < type.length; i += 1) {
      typeCounts[type[i]] += 1;
      browserCounts[browser[i]] += 1;
    }
    let browserName = null;
    let best = 0;
    browserCounts.forEach((count2, code) => {
      if (index.meta.browsers[code] && count2 > best) {
        browserName = index.meta.browsers[code];
        best = count2;
      }
    });
    const count = visitTime.length;
    return {
      total: count,
      browser: browserName,
      earliest: count ? visitTime[0] : null,
      latest: count ? visitTime[count - 1] : null,
      eventTypes: index.meta.types.map((name, code) => ({ type: name, count: typeCounts[code] })).filter((entry) => entry.count > 0).sort((a, b) => b.count - a.count)
    };
  }

  // lib/extension-risk.ts
  var HIGH = {
    debugger: "Debugger: can read and change any page and its network traffic",
    webRequestBlocking: "Can block or rewrite web requests as they happen",
    proxy: "Can route browser traffic through a proxy",
    nativeMessaging: "Can talk to programs installed on this computer",
    declarativeNetRequestFeedback: "Can see which requests it matched on any site",
    management: "Can list, disable or remove other extensions",
    vpnProvider: "Can set up a VPN and route traffic through it",
    privacy: "Can change browser privacy settings"
  };
  var MEDIUM = {
    cookies: "Can read and change cookies",
    history: "Can read and delete browsing history",
    webNavigation: "Can see every page you open",
    tabs: "Can see the address and title of every open tab",
    downloads: "Can start and read downloads",
    clipboardRead: "Can read the clipboard",
    clipboardWrite: "Can write to the clipboard",
    bookmarks: "Can read and change bookmarks",
    topSites: "Can read your most visited sites",
    browsingData: "Can clear browsing data",
    scripting: "Can run code in pages",
    tabCapture: "Can record tab audio and video",
    desktopCapture: "Can record the screen",
    pageCapture: "Can save pages as they are shown",
    contentSettings: "Can change site settings such as scripts and cookies",
    geolocation: "Can read your location",
    webRequest: "Can watch web requests on the sites it can reach",
    declarativeNetRequest: "Can block or redirect requests",
    declarativeNetRequestWithHostAccess: "Can block or redirect requests on the sites it can reach",
    identity: "Can read the signed-in account",
    "identity.email": "Can read the account email address"
  };
  var BROAD_HOST = /^(\*|https?:\/\/\*|\*:\/\/\*|<all_urls>|file:\/\/\/?\*?)(\/\*)?$/i;
  var TOP_LEVEL_WILDCARD = /^(\*|https?|\*):\/\/\*\.?(com|net|org|io|co)?\/\*$/i;
  function isBroadHost(pattern) {
    const value = pattern.trim();
    return value === "<all_urls>" || BROAD_HOST.test(value) || TOP_LEVEL_WILDCARD.test(value);
  }
  function strings(value) {
    return Array.isArray(value) ? value.filter((item) => typeof item === "string") : [];
  }
  function assessExtension(permissions, hosts) {
    const perms = strings(permissions);
    const sites = strings(hosts);
    const reasons = [];
    if (sites.some(isBroadHost)) {
      reasons.push({ level: "high", text: "Can read and change data on every site you visit" });
    }
    const insecure = sites.filter((host) => /^http:\/\//i.test(host) && !isBroadHost(host));
    if (insecure.length) {
      reasons.push({ level: "medium", text: `Reaches ${insecure.length} site${insecure.length === 1 ? "" : "s"} over plain HTTP` });
    }
    for (const permission of perms) {
      const high = HIGH[permission];
      if (high) reasons.push({ level: "high", text: `${permission}: ${high}` });
    }
    for (const permission of perms) {
      const medium = MEDIUM[permission];
      if (medium && !HIGH[permission]) reasons.push({ level: "medium", text: `${permission}: ${medium}` });
    }
    if (!reasons.length) return null;
    return { level: reasons.some((reason) => reason.level === "high") ? "high" : "medium", reasons };
  }
  var MANY_MEDIUM = 4;
  function extensionRisk(item) {
    if (item?.eventType !== "Extension") return null;
    const extra = item.additionalFields || {};
    const risk = assessExtension(extra.permissions, extra.hosts);
    if (risk && risk.level === "medium" && risk.reasons.length >= MANY_MEDIUM) {
      return { ...risk, level: "high" };
    }
    return risk;
  }
  var RISK_LABEL = {
    high: "High risk",
    medium: "Review"
  };

  // lib/file-types.ts
  var KINDS = [
    { label: "Executable", runs: true, exts: ["exe", "msi", "scr", "com", "dll", "app", "apk", "jar"] },
    { label: "Script", runs: true, exts: ["bat", "cmd", "ps1", "vbs", "js", "sh", "py", "wsf", "hta"] },
    { label: "Disk image", runs: true, exts: ["iso", "img", "dmg", "vhd"] },
    { label: "Shortcut", runs: true, exts: ["lnk", "url"] },
    { label: "Archive", exts: ["zip", "rar", "7z", "tar", "gz", "tgz", "bz2", "xz"] },
    { label: "Document", exts: ["pdf", "doc", "docx", "docm", "rtf", "txt", "odt"] },
    { label: "Spreadsheet", exts: ["xls", "xlsx", "xlsm", "csv", "ods"] },
    { label: "Presentation", exts: ["ppt", "pptx", "pptm", "odp"] },
    { label: "Image", exts: ["png", "jpg", "jpeg", "gif", "webp", "svg", "bmp"] },
    { label: "Media", exts: ["mp3", "mp4", "mov", "avi", "mkv", "wav", "webm"] }
  ];
  var BY_EXTENSION = new Map(
    KINDS.flatMap((kind) => kind.exts.map((ext) => [ext, { label: kind.label, runs: Boolean(kind.runs) }]))
  );
  function fileKind(ext) {
    const key = String(ext || "").toLowerCase();
    if (!key) return null;
    return BY_EXTENSION.get(key) || { label: "Other", runs: false };
  }

  // lib/look-first.ts
  var MAX_ITEMS_PER_GROUP = 4;
  var MAX_EXTENSION_ROWS = 2e3;
  var IPV4 = /^\d{1,3}(\.\d{1,3}){3}$/;
  function isIpHost(host) {
    const value = String(host || "").replace(/^\[|\]$/g, "");
    return IPV4.test(value) || value.includes(":") && /^[0-9a-f:]+$/i.test(value);
  }
  var LOOKS_SAFE = /* @__PURE__ */ new Set(["pdf", "doc", "docx", "xls", "xlsx", "ppt", "pptx", "txt", "rtf", "jpg", "jpeg", "png", "gif", "zip", "mp3", "mp4"]);
  function disguisedName(name) {
    const parts = name.split(/[/\\]/).pop()?.toLowerCase().split(".") || [];
    if (parts.length < 3) return false;
    const last = parts[parts.length - 1];
    const before = parts[parts.length - 2];
    return Boolean(fileKind(last)?.runs) && LOOKS_SAFE.has(before);
  }
  function downloadName(entry) {
    return entry.fileName || entry.title || entry.filePath || entry.url || "Download";
  }
  function extensionOf2(entry) {
    const name = entry.fileName || entry.filePath || "";
    const dot = name.lastIndexOf(".");
    return dot > 0 ? name.slice(dot + 1).toLowerCase() : "";
  }
  var downloadJump = (name) => ({ type: "Download", clause: { field: "title", value: name } });
  function names(list) {
    const shown = list.slice(0, 3).join(", ");
    return list.length > 3 ? `${shown} and ${list.length - 3} more` : shown;
  }
  function downloadFindings(index) {
    const code = index.meta.types.indexOf("Download");
    if (code < 0) return [];
    const { type, entry } = index.columns;
    const disguised = [];
    const fromIp = [];
    const insecure = [];
    let runnable = 0;
    const seen = /* @__PURE__ */ new Set();
    for (let i = type.length - 1; i >= 0; i -= 1) {
      if (type[i] !== code) continue;
      const item = index.entries[entry[i]];
      const runs = Boolean(fileKind(extensionOf2(item))?.runs);
      if (runs) runnable += 1;
      const name = downloadName(item);
      if (seen.has(`${entry[i]}`)) continue;
      seen.add(`${entry[i]}`);
      if (disguisedName(name)) disguised.push(name);
      if (runs && isIpHost(item.domain)) fromIp.push(name);
      if (runs && /^http:\/\//i.test(item.url || "")) insecure.push(name);
    }
    const out = [];
    if (disguised.length) {
      out.push({
        key: "download-disguised",
        severity: "high",
        group: "download",
        label: disguised.length === 1 ? "download is a program named like a document" : "downloads are programs named like documents",
        count: disguised.length,
        detail: names(disguised),
        jump: disguised.length === 1 ? downloadJump(disguised[0]) : { type: "Download" }
      });
    }
    if (fromIp.length) {
      out.push({
        key: "download-ip",
        severity: "high",
        group: "download",
        label: fromIp.length === 1 ? "program was downloaded from a bare IP address" : "programs were downloaded from bare IP addresses",
        count: fromIp.length,
        detail: names(fromIp),
        jump: fromIp.length === 1 ? downloadJump(fromIp[0]) : { type: "Download" }
      });
    }
    if (insecure.length) {
      out.push({
        key: "download-http",
        severity: "review",
        group: "download",
        label: insecure.length === 1 ? "program was downloaded over plain HTTP" : "programs were downloaded over plain HTTP",
        count: insecure.length,
        detail: names(insecure),
        jump: insecure.length === 1 ? downloadJump(insecure[0]) : { type: "Download" }
      });
    }
    if (runnable) {
      out.push({
        key: "download-runs",
        severity: "review",
        group: "download",
        label: runnable === 1 ? "download can run code" : "downloads can run code",
        count: runnable,
        jump: { type: "Download" }
      });
    }
    return out;
  }
  function extensionIds(index) {
    const code = index.meta.types.indexOf("Extension");
    if (code < 0) return [];
    const ids = [];
    const { type, ids: rowIds } = index.columns;
    for (let i = 0; i < type.length && ids.length < MAX_EXTENSION_ROWS; i += 1) {
      if (type[i] === code) ids.push(rowIds[i]);
    }
    return ids;
  }
  function extensionFindings(rows) {
    const risky = rows.flatMap((row) => {
      const risk = extensionRisk(row);
      const name = row?.title || row?.eventEntity;
      return risk && name ? [{ name, risk }] : [];
    });
    risky.sort((a, b) => Number(b.risk.level === "high") - Number(a.risk.level === "high") || a.name.localeCompare(b.name));
    const out = risky.slice(0, MAX_ITEMS_PER_GROUP).map(({ name, risk }) => {
      const top = risk.reasons.find((reason) => reason.level === risk.level) || risk.reasons[0];
      return {
        key: `extension-${name}`,
        severity: risk.level === "high" ? "high" : "review",
        group: "extension",
        label: `${name}: ${RISK_LABEL[risk.level].toLowerCase()} extension`,
        count: 1,
        detail: top.text + (risk.reasons.length > 1 ? ` (+${risk.reasons.length - 1} more)` : ""),
        jump: { type: "Extension", clause: { field: "title", value: name } }
      };
    });
    if (risky.length > out.length) {
      out.push({
        key: "extension-more",
        severity: "review",
        group: "extension",
        label: "extensions have risky permissions",
        count: risky.length,
        jump: { type: "Extension" }
      });
    }
    return out;
  }

  // lib/overview.ts
  var TOP_SITES = 8;
  var RECENT_ITEMS = 5;
  var HOUR_MS = 60 * 60 * 1e3;
  var UNUSABLE_TIME = TIME_FLAG.missing | TIME_FLAG.future | TIME_FLAG.early;
  var INTERNAL_PAGE = /^(about|chrome|chrome-extension|chrome-untrusted|brave|edge|moz-extension|opera|vivaldi|view-source|devtools|file|data|blob):/i;
  var isVisitType = (name) => name === "Visit" || name === "Search";
  function typeCode(index, name) {
    return index.meta.types.indexOf(name);
  }
  function extensionOf3(entry) {
    const name = entry.fileName || entry.filePath || "";
    const dot = name.lastIndexOf(".");
    return dot > 0 ? name.slice(dot + 1).toLowerCase() : "";
  }
  function isPage(entry) {
    if (entry.url && INTERNAL_PAGE.test(entry.url)) return false;
    const host = entry.apexDomain || entry.domain;
    return Boolean(host) && host !== "Unknown";
  }
  function newest(index, code, each) {
    if (code < 0) return;
    const { type } = index.columns;
    for (let i = type.length - 1; i >= 0; i -= 1) {
      if (type[i] === code && each(i) === false) return;
    }
  }
  function summarizeSites(index, visitCodes) {
    const { type, entry, visitTime, flags, apex_domain_unique_urls: unique } = index.columns;
    const perEntry = new Uint32Array(index.entries.length);
    const lastByEntry = new Float64Array(index.entries.length);
    const pagesByEntry = new Uint32Array(index.entries.length);
    let visits = 0;
    let earliest = null;
    let latest = null;
    let anyEarliest = null;
    let anyLatest = null;
    const hourly = [];
    for (let i = 0; i < type.length; i += 1) {
      const time = flags[i] & UNUSABLE_TIME ? 0 : visitTime[i];
      if (time > 0) {
        if (anyEarliest == null) anyEarliest = time;
        anyLatest = time;
      }
      if (!visitCodes.has(type[i])) continue;
      if (time > 0) {
        if (earliest == null) earliest = time;
        latest = time;
      }
      const code = entry[i];
      perEntry[code] += 1;
      if (time > lastByEntry[code]) lastByEntry[code] = time;
      if (unique[i] > pagesByEntry[code]) pagesByEntry[code] = unique[i];
      visits += 1;
      if (time > 0) {
        const hour = Math.floor(time / HOUR_MS);
        if (hourly.length && hourly[hourly.length - 2] === hour) hourly[hourly.length - 1] += 1;
        else hourly.push(hour, 1);
      }
    }
    const bySite = /* @__PURE__ */ new Map();
    for (let code = 0; code < perEntry.length; code += 1) {
      if (!perEntry[code]) continue;
      const item = index.entries[code];
      if (!isPage(item)) continue;
      const host = item.apexDomain || item.domain;
      const site = bySite.get(host) || { host, visits: 0, pages: 0, last: 0 };
      site.visits += perEntry[code];
      site.pages = Math.max(site.pages, pagesByEntry[code]);
      site.last = Math.max(site.last, lastByEntry[code]);
      bySite.set(host, site);
    }
    const sites = [...bySite.values()];
    sites.sort((a, b) => b.visits - a.visits || b.last - a.last || a.host.localeCompare(b.host));
    return {
      visits,
      earliest: earliest ?? anyEarliest,
      latest: latest ?? anyLatest,
      hourly,
      sites: sites.length,
      onceSites: sites.filter((site) => site.visits === 1).length,
      topSites: sites.slice(0, TOP_SITES)
    };
  }
  function summarizeDownloads(index) {
    const { entry, visitTime } = index.columns;
    const code = typeCode(index, "Download");
    const kinds = /* @__PURE__ */ new Map();
    let total = 0;
    let runnable = 0;
    const recent = [];
    const typeColumn = index.columns.type;
    for (let i = 0; i < typeColumn.length; i += 1) {
      if (typeColumn[i] !== code) continue;
      total += 1;
      const kind = fileKind(extensionOf3(index.entries[entry[i]]));
      const label = kind?.label || "Other";
      kinds.set(label, (kinds.get(label) || 0) + 1);
      if (kind?.runs) runnable += 1;
    }
    newest(index, code, (position) => {
      const item = index.entries[entry[position]];
      const kind = fileKind(extensionOf3(item));
      recent.push({
        id: index.columns.ids[position],
        time: visitTime[position],
        name: item.fileName || item.title || item.filePath || item.url || "Download",
        host: item.domain && item.domain !== "Unknown" ? item.domain : "",
        kind: kind?.label || "Other",
        runs: Boolean(kind?.runs)
      });
      return recent.length < RECENT_ITEMS;
    });
    return {
      total,
      runnable,
      kinds: [...kinds].map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label)),
      recent
    };
  }
  function summarizeExtensions(index) {
    const { entry, visitTime, ids } = index.columns;
    const code = typeCode(index, "Extension");
    const recent = [];
    let total = 0;
    for (let i = 0; i < index.columns.type.length; i += 1) if (index.columns.type[i] === code) total += 1;
    newest(index, code, (position) => {
      const item = index.entries[entry[position]];
      recent.push({
        id: ids[position],
        time: visitTime[position],
        name: item.title || item.eventEntity || "Extension"
      });
      return recent.length < RECENT_ITEMS;
    });
    return { total, recent };
  }
  function summarizeSearches(index) {
    const { entry, visitTime, type } = index.columns;
    const codes = new Set(["Search", "Keyword"].map((name) => typeCode(index, name)).filter((code) => code >= 0));
    const terms = /* @__PURE__ */ new Map();
    const termOf = (code) => {
      let term = terms.get(code);
      if (term === void 0) {
        term = searchTermOf(index.entries[code]);
        terms.set(code, term);
      }
      return term;
    };
    const seen = /* @__PURE__ */ new Set();
    const recent = [];
    let total = 0;
    for (let i = type.length - 1; i >= 0; i -= 1) {
      if (!codes.has(type[i])) continue;
      const term = termOf(entry[i]);
      if (!term) continue;
      total += 1;
      const key = term.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      if (recent.length < RECENT_ITEMS) recent.push({ term, time: visitTime[i] });
    }
    return { total, distinct: seen.size, recent };
  }
  function buildOverview(index) {
    const visitCodes = new Set(
      index.meta.types.map((name, code) => isVisitType(name) ? code : -1).filter((code) => code >= 0)
    );
    const typeCounts = new Array(index.meta.types.length).fill(0);
    const browserCounts = new Array(index.meta.browsers.length).fill(0);
    const { type, browser } = index.columns;
    for (let i = 0; i < type.length; i += 1) {
      typeCounts[type[i]] += 1;
      browserCounts[browser[i]] += 1;
    }
    let browserName = null;
    let best = 0;
    browserCounts.forEach((count, code) => {
      if (index.meta.browsers[code] && count > best) {
        browserName = index.meta.browsers[code];
        best = count;
      }
    });
    const sites = summarizeSites(index, visitCodes);
    return {
      total: index.meta.count,
      browser: browserName,
      earliest: sites.earliest,
      latest: sites.latest,
      visits: sites.visits,
      sites: sites.sites,
      onceSites: sites.onceSites,
      topSites: sites.topSites,
      hourly: sites.hourly,
      counts: index.meta.types.map((name, code) => ({ type: name, count: typeCounts[code] })).filter((entry) => entry.count > 0).sort((a, b) => b.count - a.count),
      downloads: summarizeDownloads(index),
      extensions: summarizeExtensions(index),
      searches: summarizeSearches(index),
      findings: downloadFindings(index)
    };
  }

  // lib/timeline.ts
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
  function timelineGrid(criteria, summary) {
    const bounds = timelineBounds(criteria, summary);
    if (!bounds) return null;
    const bucketMs = chooseBucketMs(bounds.end - bounds.start);
    const start = Math.floor(bounds.start / bucketMs) * bucketMs;
    const length = Math.floor((bounds.end - start) / bucketMs) + 1;
    return { bounds, bucketMs, start, length, active: withSpan(criteria, summary.latest) };
  }
  function buildIndexTimeline(index, criteria, summary) {
    const grid = timelineGrid(criteria, summary);
    if (!grid) return emptyTimeline();
    const { bounds, bucketMs, start, length } = grid;
    const active = { ...grid.active, start: bounds.start, end: bounds.end };
    const positions = matchPositions(index, active, entryFlags(index, active));
    const counts = new Array(length).fill(0);
    const times = index.columns.visitTime;
    for (let i = 0; i < positions.length; i += 1) {
      counts[Math.floor((times[positions[i]] - start) / bucketMs)] += 1;
    }
    return { start, end: bounds.end, bucketMs, counts, total: positions.length };
  }

  // workers/history-query/index.ts
  var DB_NAME = "browserHistory";
  var ALL_ROWS_CAP = 1e5;
  var ALL_ROWS_BATCH = 5e3;
  var SCAN_BATCH = 1e4;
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
    if (!db.objectStoreNames.contains("summary")) return Promise.resolve(null);
    const store = db.transaction("summary", "readonly").objectStore("summary");
    return requestResult(store.get("current"));
  }
  function writeSummary(db, summary) {
    if (!db.objectStoreNames.contains("summary")) return Promise.resolve();
    const store = db.transaction("summary", "readwrite").objectStore("summary");
    return requestResult(store.put(summary));
  }
  function historyStore(db) {
    return db.transaction("history", "readonly").objectStore("history");
  }
  async function readRows(db, ids) {
    const store = historyStore(db);
    return Promise.all(ids.map((id) => requestResult(store.get(id))));
  }
  async function scanIndex(db, stamp) {
    const builder = createIndexBuilder();
    let after = null;
    for (; ; ) {
      const range = after == null ? null : IDBKeyRange.lowerBound(after, true);
      const rows = await requestResult(historyStore(db).getAll(range, SCAN_BATCH));
      for (const row of rows) builder.add(row, row.id);
      if (rows.length < SCAN_BATCH) break;
      after = rows[rows.length - 1].id;
    }
    return builder.finish(stamp);
  }
  async function readStoredIndex(db) {
    if (!db.objectStoreNames.contains("index")) return null;
    const records = await requestResult(
      db.transaction("index", "readonly").objectStore("index").getAll()
    );
    return indexFromRecords(records);
  }
  async function storeIndex(db, index) {
    if (!db.objectStoreNames.contains("index")) return;
    const transaction = db.transaction("index", "readwrite");
    const store = transaction.objectStore("index");
    store.clear();
    for (const record of indexRecords(index)) store.put(record);
    await transactionDone(transaction);
  }
  var cached = null;
  var loading = null;
  function isCurrent(index, summary) {
    if (!index || !summary) return false;
    if (summary.stamp) return index.meta.stamp === summary.stamp;
    return index.meta.count === summary.total;
  }
  async function loadIndex(db, summary) {
    let index = await readStoredIndex(db);
    if (!isCurrent(index, summary)) {
      index = await scanIndex(db, summary?.stamp || `scan-${Date.now()}`);
      await storeIndex(db, index).catch(() => {
      });
    }
    return index;
  }
  async function getIndex(db, summary) {
    if (isCurrent(cached, summary)) return cached;
    if (!loading) {
      loading = loadIndex(db, summary).then((index) => {
        cached = index;
        return index;
      }).finally(() => {
        loading = null;
      });
    }
    return loading;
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
  async function readAllRows(db, ids) {
    const rows = [];
    for (let start = 0; start < ids.length; start += ALL_ROWS_BATCH) {
      rows.push(...await readRows(db, ids.slice(start, start + ALL_ROWS_BATCH)));
    }
    return rows;
  }
  async function answer(db, criteria) {
    let summary = await readSummary(db);
    if (criteria.mode === "summary" && summary) return { summary };
    const index = await getIndex(db, summary);
    if (!summary) {
      summary = { ...summarizeIndex(index), stamp: index.meta.stamp };
      await writeSummary(db, { id: "current", ...summary });
    }
    if (criteria.mode === "summary") return { summary };
    if (criteria.mode === "warm") return { warm: true };
    if (criteria.mode === "timechecks") {
      return { timeChecks: summarizeTimeFlags(index.columns.flags, index.columns.visitTime) };
    }
    if (criteria.mode === "overview") {
      const overview = buildOverview(index);
      const rows2 = await readRows(db, overview.extensions.recent.map((item) => item.id));
      overview.extensions.recent.forEach((item, at) => {
        const extra = rows2[at]?.additionalFields;
        if (typeof extra?.status === "string") item.status = extra.status;
        if (typeof extra?.version === "string") item.version = extra.version;
      });
      const extensionRows = await readRows(db, extensionIds(index));
      overview.findings.push(...extensionFindings(extensionRows));
      return { overview };
    }
    if (criteria.mode === "sources") return { sources: summarizeSources(index.columns.source) };
    if (criteria.mode === "marks") return { matched: matchedMarkKeys(index, criteria.marks || []) };
    const active = withSpan(criteria, summary.latest);
    active.iocMatcher = await iocMatcherFor(db, criteria.ioc);
    if (criteria.mode === "count") {
      const matcherFlags = entryFlags(index, { iocMatcher: active.iocMatcher });
      return { count: countFlagged(index, matcherFlags) };
    }
    if (criteria.mode === "timeline") {
      return { timeline: buildIndexTimeline(index, active, summary) };
    }
    const positions = matchPositions(index, active, entryFlags(index, active));
    const toIds = (picked2) => picked2.map((position) => index.columns.ids[position]);
    if (criteria.mode === "all") {
      const pickedAll = pickPositions(positions, active, ALL_ROWS_CAP);
      const rows2 = await readAllRows(db, toIds(pickedAll));
      pickedAll.forEach((position, at) => {
        const flags = index.columns.flags[position];
        const row = rows2[at];
        if (flags && row) row.timeFlags = flags;
        if (row) row.profile = index.columns.profile[position];
      });
      return {
        rows: rows2,
        total: positions.length,
        truncated: positions.length > ALL_ROWS_CAP
      };
    }
    const picked = pagePositions(positions, active);
    const ids = toIds(picked);
    const rows = await readRows(db, ids);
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
      summary
    };
  }
  var SUPERSEDABLE = /* @__PURE__ */ new Set(["page"]);
  var activeId = 0;
  var scope = self;
  scope.onmessage = async (event) => {
    const { id, criteria, type } = event.data || {};
    if (type === "CANCEL") {
      activeId = 0;
      return;
    }
    const supersedable = SUPERSEDABLE.has(criteria?.mode || "page");
    if (supersedable) activeId = id;
    let db = null;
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
      scope.postMessage({ id, error: error?.message || "History query failed" });
    } finally {
      db?.close();
    }
  };
})();
//# sourceMappingURL=historyQuery.worker.js.map
