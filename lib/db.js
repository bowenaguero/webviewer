import Dexie from 'dexie';

const indexedDb = new Dexie('browserHistory');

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

function extensionOf(row) {
  const name = String(row.fileName || row.filePath || '').split(/[/\\]/).pop() || '';
  const dot = name.lastIndexOf('.');
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : '';
}

function searchTextOf(row) {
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
  tx.table('history').toCollection().modify((row) => {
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

if (typeof indexedDB !== 'undefined') {
  indexedDb.open();
}

export default indexedDb;
