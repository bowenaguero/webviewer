const TYPE_PLURALS = {
  visit: 'visits',
  download: 'downloads',
  bookmark: 'bookmarks',
  autofill: 'autofills',
  keyword: 'keywords',
  form: 'form entries',
};

export function typeNoun(type, count) {
  const word = String(type || 'row').toLowerCase();
  if (count === 1) return word === 'form' ? 'form entry' : word;
  return TYPE_PLURALS[word] || `${word}s`;
}

export function guessBrowserLabel(fileName) {
  const name = String(fileName || '').toLowerCase();
  if (name.endsWith('places.sqlite')) return 'Firefox';
  if (name.endsWith('history.db')) return 'Safari';
  if (name === 'history') return 'Chromium';
  return null;
}

export function formatFileSize(bytes) {
  const count = Number(bytes) || 0;
  const format = (value, unit) =>
    `${new Intl.NumberFormat(undefined, {
      maximumFractionDigits: value < 10 ? 1 : 0,
    }).format(value)}\u00A0${unit}`;

  if (count < 1024) return format(count, 'B');
  if (count < 1024 * 1024) return format(count / 1024, 'KB');
  return format(count / (1024 * 1024), 'MB');
}

export function stageLabel(stage) {
  switch (stage) {
    case 'reading':
      return 'Reading the file…';
    case 'init':
      return 'Starting the database…';
    case 'counting':
    case 'collecting':
      return 'Reading history…';
    case 'stats':
    case 'streaming':
    case 'processing':
      return 'Saving results…';
    default:
      return 'Working…';
  }
}

export function summarizeRows(rows) {
  const types = new Map();
  const browsers = new Map();
  let earliest = Infinity;
  let latest = -Infinity;

  for (const row of rows || []) {
    const type = row?.eventType || 'Visit';
    types.set(type, (types.get(type) || 0) + 1);
    if (row?.browser) {
      browsers.set(row.browser, (browsers.get(row.browser) || 0) + 1);
    }
    if (typeof row?.visitTime === 'number' && Number.isFinite(row.visitTime)) {
      if (row.visitTime < earliest) earliest = row.visitTime;
      if (row.visitTime > latest) latest = row.visitTime;
    }
  }

  let browser = null;
  let best = 0;
  for (const [name, count] of browsers) {
    if (count > best) {
      browser = name;
      best = count;
    }
  }

  const eventTypes = [...types.entries()]
    .map(([type, count]) => ({ type, count }))
    .sort((a, b) => b.count - a.count);

  return {
    total: rows?.length || 0,
    browser,
    eventTypes,
    earliest: Number.isFinite(earliest) ? earliest : null,
    latest: Number.isFinite(latest) ? latest : null,
  };
}

export function formatTypeCounts(eventTypes) {
  if (!eventTypes?.length) return '';
  return eventTypes
    .map(({ type, count }) => `${new Intl.NumberFormat().format(count)} ${typeNoun(type, count)}`)
    .join(', ');
}

export function formatVisitRange(earliest, latest) {
  if (earliest == null || latest == null) return null;
  const fmt = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });
  const start = fmt.format(new Date(earliest));
  const end = fmt.format(new Date(latest));
  return start === end ? start : `${start} – ${end}`;
}

const SOURCE_KINDS = {
  Login: 'Saved logins',
  Cookie: 'Cookies',
  Form: 'Form history',
  Extension: 'Extensions',
};

export function describeFile({ name, size, summary }) {
  const types = (summary?.eventTypes || []).map(({ type }) => type);
  const kind = (types.length === 1 && SOURCE_KINDS[types[0]]) || 'History';
  return {
    name,
    size: size ?? null,
    kind,
    browser: summary?.browser || null,
    total: summary?.total || 0,
  };
}

export function summaryFiles(summary) {
  if (summary?.files?.length) return summary.files;
  return String(summary?.fileName || '')
    .split(' + ')
    .filter(Boolean)
    .map((name) => ({ name }));
}

export function fileKindLabel({ kind, browser }) {
  if (!kind) return browser || null;
  if (kind === 'History') return `${browser || 'Browser'} history`;
  return browser ? `${kind} · ${browser}` : kind;
}
