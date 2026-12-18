import Dexie, { type Table } from 'dexie';

import type { IndexRecord } from './history-index';
import type { Annotation } from './annotations';
import type { SavedSession } from './saved-sessions';
import type { IocRecord } from './ioc/store';
import type { SummaryRecord } from './upload-summary';
import type { HistoryRow } from './types';
import type { ExtensionInfo } from './extension-lookup';

type HistoryDatabase = Dexie & {
  history: Table<HistoryRow & { id?: number }, number>;
  summary: Table<SummaryRecord, string>;
  iocs: Table<IocRecord, string>;
  index: Table<IndexRecord, string>;
  annotations: Table<Annotation, string>;
  sessions: Table<SavedSession, string>;
  extensions: Table<ExtensionInfo, string>;
};

const indexedDb = new Dexie('browserHistory') as HistoryDatabase;

const HISTORY_INDEXES =
  '++id, url, domain, apexDomain, title, visitTime, referrer, eventType, browser, eventEntity, eventEntityType, url_count, url_first_visit, url_last_visit, domain_count, domain_first_visit, domain_last_visit, domain_unique_urls, apex_domain_count, apex_domain_unique_urls, apex_domain_unique_subdomains';

indexedDb.version(3).stores({
  history: HISTORY_INDEXES,
});

// Version 4 adds compound indexes and a summary record. Existing rows stay.
indexedDb.version(4).stores({
  history: `${HISTORY_INDEXES}, [eventType+visitTime], [domain+visitTime]`,
  summary: 'id',
});

function extensionOf(row: Partial<HistoryRow>) {
  const name = String(row.fileName || row.filePath || '').split(/[/\\]/).pop() || '';
  const dot = name.lastIndexOf('.');
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : '';
}

function searchTextOf(row: Partial<HistoryRow>) {
  return [row.url, row.title, row.domain, row.apexDomain, row.referrer, row.fileName, row.filePath, row.eventType]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
}

// Version 5 indexes host, apex, and extension lookups. Existing rows are backfilled.
indexedDb.version(5).stores({
  history: `${HISTORY_INDEXES}, [eventType+visitTime], [domain+visitTime], domainLower, apexLower, ext`,
  summary: 'id',
}).upgrade((tx) =>
  tx.table('history').toCollection().modify((row: Record<string, unknown> & Partial<HistoryRow>) => {
    row.domainLower = String(row.domain || '').toLowerCase();
    row.apexLower = String(row.apexDomain || '').toLowerCase();
    row.ext = extensionOf(row);
    row.searchText = searchTextOf(row);
  }),
);

// Version 6 indexes the browser visit id so from_visit chains can be walked.
indexedDb.version(6).stores({
  history: `${HISTORY_INDEXES}, [eventType+visitTime], [domain+visitTime], domainLower, apexLower, ext, visitId`,
  summary: 'id',
});

// Version 7 keeps the user's IOC list next to the history so the query worker can read it.
indexedDb.version(7).stores({
  history: `${HISTORY_INDEXES}, [eventType+visitTime], [domain+visitTime], domainLower, apexLower, ext, visitId`,
  summary: 'id',
  iocs: 'id',
});

// Version 8 keeps only the indexes the chain queries use. Search, filters and the
// timeline read the compact `index` records instead of scanning rows.
indexedDb.version(8).stores({
  history: '++id, url, visitTime, visitId',
  summary: 'id',
  iocs: 'id',
  index: 'id',
});

// Version 9 keeps the user's pins, tags and notes. They are keyed by the event,
// not the row id, so they stay valid when a file is imported again.
indexedDb.version(9).stores({
  history: '++id, url, visitTime, visitId',
  summary: 'id',
  iocs: 'id',
  index: 'id',
  annotations: 'key',
});

// Version 10 keeps saved sessions: a compressed copy of an investigation, history
// included, that Start over leaves alone.
indexedDb.version(10).stores({
  history: '++id, url, visitTime, visitId',
  summary: 'id',
  iocs: 'id',
  index: 'id',
  annotations: 'key',
  sessions: 'id, savedAt',
});

// Version 11 remembers extension names looked up online, so an ID is asked about once per
// browser. Start over leaves it alone: it holds store data, not the user's history.
indexedDb.version(11).stores({
  history: '++id, url, visitTime, visitId',
  summary: 'id',
  iocs: 'id',
  index: 'id',
  annotations: 'key',
  sessions: 'id, savedAt',
  extensions: 'id',
});

if (typeof indexedDB !== 'undefined') {
  indexedDb.open();
}

export default indexedDb;
