export const STAT_FIELDS = [
  'url_count',
  'domain_count',
  'domain_unique_urls',
  'apex_domain_count',
  'apex_domain_unique_urls',
  'apex_domain_unique_subdomains',
];

const INDEX_VERSION = 1;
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
    finish: () => data.slice(0, length),
  };
}

function interner() {
  const codes = new Map();
  const names = [];
  return {
    names,
    code(name) {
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

function entryOf(row) {
  const entry = {};
  for (const field of ENTRY_FIELDS) if (row[field]) entry[field] = row[field];
  if (entry.eventEntity === entry.url) delete entry.eventEntity;
  if (row.additionalFields?.referrer) entry.additionalFields = { referrer: row.additionalFields.referrer };
  return entry;
}

function entryKey(entry) {
  let key = '';
  for (const field of ENTRY_FIELDS) key += `${entry[field] || ''}\u0001`;
  return key + (entry.additionalFields?.referrer || '');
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

export function createIndexBuilder() {
  const ids = growable(Uint32Array);
  const times = growable(Float64Array);
  const types = growable(Uint8Array);
  const browsers = growable(Uint8Array);
  const entryCodes = growable(Uint32Array);
  const stats = Object.fromEntries(STAT_FIELDS.map((field) => [field, growable(Uint32Array)]));
  const typeNames = interner();
  const browserNames = interner();
  const entryCodesByKey = new Map();
  const entries = [];

  return {
    add(row, id) {
      const entry = entryOf(row);
      const key = entryKey(entry);
      let code = entryCodesByKey.get(key);
      if (code === undefined) {
        code = entries.length;
        entryCodesByKey.set(key, code);
        entries.push(entry);
      }
      ids.push(id);
      times.push(Number.isFinite(row.visitTime) ? row.visitTime : 0);
      types.push(typeNames.code(row.eventType || 'Visit'));
      browsers.push(browserNames.code(row.browser || ''));
      entryCodes.push(code);
      for (const field of STAT_FIELDS) stats[field].push(row[field] || 0);
    },
    finish(stamp) {
      const time = times.finish();
      const order = sortedOrder(time);
      const columns = {
        ids: reorder(ids.finish(), order),
        visitTime: reorder(time, order),
        type: reorder(types.finish(), order),
        browser: reorder(browsers.finish(), order),
        entry: reorder(entryCodes.finish(), order),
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
        columns,
        entries,
      };
    },
  };
}

function remap(names, target) {
  return Uint32Array.from(names, (name) => target.code(name));
}

// Both indexes are already sorted by time, so one pass merges them.
export function mergeIndexes(base, extra, stamp) {
  const typeNames = interner();
  const browserNames = interner();
  const baseTypes = remap(base.meta.types, typeNames);
  const baseBrowsers = remap(base.meta.browsers, browserNames);
  const extraTypes = remap(extra.meta.types, typeNames);
  const extraBrowsers = remap(extra.meta.browsers, browserNames);
  const entryOffset = base.entries.length;
  const count = base.meta.count + extra.meta.count;

  const columns = {};
  for (const name of Object.keys(base.columns)) {
    columns[name] = new base.columns[name].constructor(count);
  }

  let a = 0;
  let b = 0;
  for (let out = 0; out < count; out += 1) {
    const fromBase =
      b >= extra.meta.count ||
      (a < base.meta.count && base.columns.visitTime[a] <= extra.columns.visitTime[b]);
    const side = fromBase ? base : extra;
    const at = fromBase ? a : b;
    for (const name of Object.keys(columns)) columns[name][out] = side.columns[name][at];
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
    columns,
    entries: base.entries.concat(extra.entries),
  };
}

export function indexRecords(index) {
  const records = [{ id: 'meta', ...index.meta, entryChunks: Math.ceil(index.entries.length / ENTRY_CHUNK) }];
  for (const [name, data] of Object.entries(index.columns)) records.push({ id: `col:${name}`, data });
  for (let chunk = 0; chunk * ENTRY_CHUNK < index.entries.length; chunk += 1) {
    records.push({ id: `entries:${chunk}`, list: index.entries.slice(chunk * ENTRY_CHUNK, (chunk + 1) * ENTRY_CHUNK) });
  }
  return records;
}

export function indexFromRecords(records) {
  const byId = new Map(records.map((record) => [record.id, record]));
  const meta = byId.get('meta');
  if (!meta || meta.version !== INDEX_VERSION) return null;
  const columns = {};
  for (const name of ['ids', 'visitTime', 'type', 'browser', 'entry', ...STAT_FIELDS]) {
    const record = byId.get(`col:${name}`);
    if (!record) return null;
    columns[name] = record.data;
  }
  const entries = [];
  for (let chunk = 0; chunk < meta.entryChunks; chunk += 1) {
    const record = byId.get(`entries:${chunk}`);
    if (!record) return null;
    for (const entry of record.list) entries.push(entry);
  }
  const { version, stamp, count, types, browsers } = meta;
  return { meta: { version, stamp, count, types, browsers }, columns, entries };
}

export function indexTransferables(index) {
  return Object.values(index.columns).map((column) => column.buffer);
}
