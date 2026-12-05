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

if (typeof indexedDB !== 'undefined') {
  indexedDb.open();
}

export default indexedDb;
