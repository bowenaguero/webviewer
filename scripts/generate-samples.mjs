/**
 * Build the synthetic browser-history samples in samples/.
 *
 * Every timestamp is anchored to 2026-01-20T15:00:00Z. Re-running the script
 * rewrites the same bytes aside from SQLite header metadata that does not
 * affect the rows.
 *
 *   node scripts/generate-samples.mjs
 */

import Database from 'better-sqlite3';
import { createHash } from 'crypto';
import { mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { assertCleanSampleText } from '../lib/sample-scan.ts';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'samples');
const artifactDir = path.join(outDir, 'artifacts');
const ANCHOR_MS = Date.UTC(2026, 0, 20, 15, 0, 0);
const CHROME_EPOCH_OFFSET = 11644473600000000n;
const SAFARI_EPOCH_OFFSET = 978307200;

const phishingSearch = 'https://www.google.com/search?q=how+to+report+a+phishing+site';
const invoiceSearch = 'https://www.bing.com/search?q=invoice+payment+portal&form=QBLH';

const storyDraft = [
  { days: 20, hours: 3, minutes: 2, url: phishingSearch, title: 'how to report a phishing site - Google Search', transition: 1, referrer: '' },
  { days: 20, hours: 3, url: 'https://www.wikipedia.org/wiki/Phishing', title: 'Phishing - Wikipedia', transition: 0, referrer: phishingSearch },
  { days: 20, hours: 2, url: 'https://developer.mozilla.org/en-US/docs/Web/Security', title: 'Web security | MDN Web Docs', transition: 0, referrer: 'https://developer.mozilla.org/' },
  { days: 18, hours: 5, url: 'https://github.com/', title: 'GitHub', transition: 1, seconds: 95, referrer: '' },
  { days: 18, hours: 4, url: 'https://github.com/github/docs', title: 'GitHub Docs', transition: 0, referrer: 'https://github.com/' },
  { days: 16, hours: 6, url: 'https://stackoverflow.com/', title: 'Stack Overflow', transition: 0, referrer: '' },
  { days: 16, hours: 5, url: 'https://www.bbc.com/news', title: 'BBC News', transition: 1, referrer: '' },
  { days: 14, hours: 4, url: 'https://apnews.com/', title: 'Associated Press News', transition: 0, source: 0, seconds: 42, referrer: 'https://www.bbc.com/news' },
  { days: 12, hours: 3, url: 'https://www.reuters.com/', title: 'Reuters', transition: 0, referrer: '' },
  { days: 11, hours: 2, url: 'https://www.google.com/', title: 'Google', transition: 1, referrer: '' },
  { days: 10, hours: 6, url: 'https://example.com/', title: 'Example Domain', transition: 1, referrer: '' },
  { days: 10, hours: 5, minutes: 5, url: invoiceSearch, title: 'invoice payment portal - Bing', transition: 1, referrer: '' },
  { days: 10, hours: 5, url: 'https://example.com/invoice-portal', title: 'Secure invoice portal', transition: 0, seconds: 185, referrer: 'https://example.com/' },
  { days: 9, hours: 4, url: 'https://www.wikipedia.org/wiki/Computer_security', title: 'Computer security - Wikipedia', transition: 0, referrer: 'https://www.wikipedia.org/wiki/Phishing' },
  { days: 7, hours: 2, url: 'https://developer.mozilla.org/', title: 'MDN Web Docs', transition: 1, referrer: '' },
  { days: 5, hours: 3, url: 'https://news.ycombinator.com/', title: 'Hacker News', transition: 1, referrer: '' },
  { days: 3, hours: 4, url: 'https://www.wikipedia.org/wiki/Spear_phishing', title: 'Spear phishing - Wikipedia', transition: 0, referrer: 'https://www.wikipedia.org/wiki/Phishing' },
  { days: 2, hours: 5, url: 'https://github.com/owasp/cheatsheetseries', title: 'OWASP Cheat Sheet Series', transition: 0, referrer: 'https://github.com/' },
  { days: 1, hours: 2, url: 'https://example.com/invoice-portal', title: 'Secure invoice portal', transition: 1, referrer: '' },
  { days: 0, hours: 4, url: 'https://www.bbc.com/news/technology', title: 'Technology - BBC News', transition: 0, referrer: 'https://www.bbc.com/news' },
  { days: 10, hours: 5, minutes: -1, url: 'https://example.com/go/invoice', title: 'Redirecting', transition: 0, redirect: true, referrer: 'https://example.com/invoice-portal' },
  { days: 18, hours: 5, minutes: -10, url: 'https://github.com/', title: 'GitHub', transition: 8, reload: true, source: 3, referrer: 'https://github.com/', outOfOrder: true },
];

const byTime = (a, b) => whenMs(a.days, a.hours, a.minutes) - whenMs(b.days, b.hours, b.minutes);

// Visit ids follow the order rows are written, and the timestamp checks read an id that
// runs behind a newer one as a clock that went backwards. Everything is written oldest
// first so the sample stays quiet, apart from the one row marked outOfOrder. It is saved
// last on purpose, so Timestamp warnings has exactly one "Clock went backwards" row to show.
const story = [...storyDraft.filter((visit) => !visit.outOfOrder).sort(byTime), ...storyDraft.filter((visit) => visit.outOfOrder)];

// Chromium records search terms on the results page that the search opened, not on
// the page someone clicked afterward.
const searches = [
  { url: invoiceSearch, days: 10, hours: 5, term: 'invoice payment portal' },
  { url: phishingSearch, days: 20, hours: 3, term: 'how to report a phishing site' },
];

const downloads = [
  {
    file: 'invoice-attachment.zip',
    url: 'https://example.com/files/invoice-attachment.zip',
    chain: ['https://example.com/go/invoice', 'https://example.com/files/invoice-attachment.zip'],
    mime: 'application/zip',
    bytes: 84213,
    days: 10,
    hours: 5,
    tab: 'https://example.com/invoice-portal',
    minutes: -2,
  },
  {
    file: 'security-notes.pdf',
    url: 'https://example.com/files/security-notes.pdf',
    chain: ['https://example.com/files/security-notes.pdf'],
    mime: 'application/pdf',
    bytes: 120448,
    days: 9,
    hours: 1,
    tab: 'https://www.wikipedia.org/wiki/Computer_security',
  },
];

const CHROME_SERVER_REDIRECT = 0x80000000;
const CHROME_RELOAD = 8;

function whenMs(days, hours, minutes = 0) {
  return ANCHOR_MS - ((days * 24 + hours) * 60 + minutes) * 60 * 1000;
}

function chromeTime(days, hours, minutes) {
  return (BigInt(whenMs(days, hours, minutes)) * 1000n + CHROME_EPOCH_OFFSET).toString();
}

function firefoxTime(days, hours, minutes) {
  return (BigInt(whenMs(days, hours, minutes)) * 1000n).toString();
}

function safariTime(days, hours, minutes) {
  return Math.floor(whenMs(days, hours, minutes) / 1000) - SAFARI_EPOCH_OFFSET;
}

function chromeTransition(visit) {
  if (visit.redirect) return CHROME_SERVER_REDIRECT;
  return visit.transition;
}

function firefoxVisitType(visit) {
  if (visit.redirect) return 5;
  if (visit.reload) return 9;
  return visit.transition === 1 ? 2 : 1;
}

function parentOf(visit, visitsByUrl) {
  const at = whenMs(visit.days, visit.hours, visit.minutes);
  const earlier = (visitsByUrl.get(visit.from || visit.referrer) || []).filter((entry) => entry.at <= at);
  return earlier.length ? earlier.reduce((a, b) => (b.at > a.at ? b : a)).id : 0;
}

function remember(visitsByUrl, visit, id) {
  const list = visitsByUrl.get(visit.url) || [];
  list.push({ id, at: whenMs(visit.days, visit.hours, visit.minutes) });
  visitsByUrl.set(visit.url, list);
}

function openDatabase(fileName, dir = outDir) {
  const filePath = path.join(dir, fileName);
  rmSync(filePath, { force: true });
  const db = new Database(filePath);
  db.pragma('journal_mode = DELETE');
  return db;
}

function finish(db) {
  db.exec('VACUUM');
  db.close();
}

const CHROMIUM_SCHEMA = `
  CREATE TABLE meta (key TEXT NOT NULL PRIMARY KEY, value TEXT);
  CREATE TABLE urls (
    id INTEGER PRIMARY KEY,
    url TEXT NOT NULL,
    title TEXT,
    visit_count INTEGER DEFAULT 0,
    typed_count INTEGER DEFAULT 0,
    last_visit_time INTEGER NOT NULL,
    hidden INTEGER DEFAULT 0
  );
  CREATE TABLE visits (
    id INTEGER PRIMARY KEY,
    url INTEGER NOT NULL,
    visit_time INTEGER NOT NULL,
    from_visit INTEGER,
    transition INTEGER DEFAULT 0,
    segment_id INTEGER,
    visit_duration INTEGER DEFAULT 0,
    incremented_omnibox_typed_score INTEGER DEFAULT 0,
    external_referrer_url TEXT
  );
  CREATE TABLE visit_source (
    id INTEGER PRIMARY KEY,
    source INTEGER NOT NULL
  );
  CREATE TABLE downloads (
    id INTEGER PRIMARY KEY,
    guid TEXT NOT NULL,
    current_path TEXT,
    target_path TEXT,
    start_time INTEGER NOT NULL,
    received_bytes INTEGER DEFAULT 0,
    total_bytes INTEGER DEFAULT 0,
    state INTEGER DEFAULT 1,
    danger_type INTEGER DEFAULT 0,
    interrupt_reason INTEGER DEFAULT 0,
    end_time INTEGER,
    opened INTEGER DEFAULT 0,
    referrer TEXT,
    tab_url TEXT,
    tab_referrer_url TEXT,
    mime_type TEXT,
    original_mime_type TEXT,
    hash BLOB
  );
  CREATE TABLE downloads_url_chains (
    id INTEGER NOT NULL,
    chain_index INTEGER NOT NULL,
    url TEXT NOT NULL,
    PRIMARY KEY (id, chain_index)
  );
  CREATE TABLE keyword_search_terms (
    keyword_id INTEGER NOT NULL,
    url_id INTEGER NOT NULL,
    term TEXT NOT NULL,
    normalized_term TEXT NOT NULL
  );
  CREATE TABLE content_annotations (
    visit_id INTEGER PRIMARY KEY,
    search_terms TEXT
  );
`;

function writeChromium(fileName, internalUrls) {
  const db = openDatabase(fileName);
  db.exec(CHROMIUM_SCHEMA);
  db.prepare('INSERT INTO meta (key, value) VALUES (?, ?)').run('mmap_status', 'ok');

  const insertUrl = db.prepare(
    'INSERT INTO urls (url, title, visit_count, typed_count, last_visit_time, hidden) VALUES (?, ?, ?, ?, ?, 0)',
  );
  const insertVisit = db.prepare(
    'INSERT INTO visits (url, visit_time, from_visit, transition, external_referrer_url, visit_duration) VALUES (?, ?, ?, ?, ?, ?)',
  );
  const urlIds = new Map();

  const ensureUrl = (url, title, days, hours) => {
    if (urlIds.has(url)) return urlIds.get(url);
    const info = insertUrl.run(url, title, 1, 0, chromeTime(days, hours));
    urlIds.set(url, Number(info.lastInsertRowid));
    return urlIds.get(url);
  };

  const visitIdsByUrl = new Map();
  const visitCounts = new Map();
  const typedCounts = new Map();
  // Chromium writes a visit_source row only for a visit made somewhere else (0 is synced).
  const insertSource = db.prepare('INSERT INTO visit_source (id, source) VALUES (?, ?)');
  const timeline = [
    ...[...internalUrls.map((page) => ({ ...page, transition: 1, referrer: '' })), ...story.filter((visit) => !visit.outOfOrder)].sort(byTime),
    ...story.filter((visit) => visit.outOfOrder),
  ];
  for (const visit of timeline) {
    const id = ensureUrl(visit.url, visit.title, visit.days, visit.hours);
    const info = insertVisit.run(
      id,
      chromeTime(visit.days, visit.hours, visit.minutes),
      parentOf(visit, visitIdsByUrl),
      chromeTransition(visit),
      visit.referrer,
      (visit.seconds || 0) * 1000000,
    );
    remember(visitIdsByUrl, visit, Number(info.lastInsertRowid));
    visitCounts.set(id, (visitCounts.get(id) || 0) + 1);
    if (chromeTransition(visit) === 1) typedCounts.set(id, (typedCounts.get(id) || 0) + 1);
    if (visit.source !== undefined) insertSource.run(Number(info.lastInsertRowid), visit.source);
  }
  const updateCounts = db.prepare('UPDATE urls SET visit_count = ?, typed_count = ? WHERE id = ?');
  for (const [id, count] of visitCounts) updateCounts.run(count, typedCounts.get(id) || 0, id);

  const insertTerm = db.prepare(
    'INSERT INTO keyword_search_terms (keyword_id, url_id, term, normalized_term) VALUES (1, ?, ?, ?)',
  );
  const insertAnnotation = db.prepare(
    'INSERT INTO content_annotations (visit_id, search_terms) VALUES (?, ?)',
  );
  for (const search of searches) {
    const urlId = urlIds.get(search.url);
    const visitId = (visitIdsByUrl.get(search.url) || [])[0]?.id;
    insertTerm.run(urlId, search.term, search.term.toLowerCase());
    insertAnnotation.run(visitId, search.term);
  }

  const insertDownload = db.prepare(
    `INSERT INTO downloads (
      guid, current_path, target_path, start_time, received_bytes, total_bytes,
      state, end_time, referrer, tab_url, tab_referrer_url, mime_type, original_mime_type, hash
    ) VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?)`,
  );
  const insertChain = db.prepare(
    'INSERT INTO downloads_url_chains (id, chain_index, url) VALUES (?, ?, ?)',
  );
  downloads.forEach((item, index) => {
    const target = `C:\\Users\\analyst\\Downloads\\${item.file}`;
    const started = chromeTime(item.days, item.hours, item.minutes);
    const info = insertDownload.run(
      `sample-download-${index + 1}`,
      target,
      target,
      started,
      item.bytes,
      item.bytes,
      started,
      item.tab,
      item.tab,
      '',
      item.mime,
      item.mime,
      createHash('sha256').update(item.file).digest(),
    );
    item.chain.forEach((url, chainIndex) => {
      insertChain.run(Number(info.lastInsertRowid), chainIndex, url);
    });
  });

  finish(db);
}

function writeFirefox() {
  const db = openDatabase('firefox-places.sqlite');
  db.exec(`
    CREATE TABLE moz_origins (
      id INTEGER PRIMARY KEY,
      prefix TEXT NOT NULL,
      host TEXT NOT NULL,
      frecency INTEGER DEFAULT 0
    );
    CREATE TABLE moz_places (
      id INTEGER PRIMARY KEY,
      url TEXT NOT NULL,
      title TEXT,
      rev_host TEXT,
      visit_count INTEGER DEFAULT 0,
      hidden INTEGER DEFAULT 0,
      typed INTEGER DEFAULT 0,
      frecency INTEGER DEFAULT 0,
      last_visit_date INTEGER,
      guid TEXT,
      origin_id INTEGER,
      url_hash INTEGER DEFAULT 0,
      description TEXT,
      preview_image_url TEXT
    );
    CREATE TABLE moz_historyvisits (
      id INTEGER PRIMARY KEY,
      from_visit INTEGER,
      place_id INTEGER NOT NULL,
      visit_date INTEGER,
      visit_type INTEGER,
      session INTEGER
    );
    CREATE TABLE moz_bookmarks (
      id INTEGER PRIMARY KEY,
      type INTEGER,
      fk INTEGER,
      parent INTEGER,
      position INTEGER,
      title TEXT,
      dateAdded INTEGER,
      lastModified INTEGER,
      guid TEXT
    );
    CREATE TABLE moz_anno_attributes (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL
    );
    CREATE TABLE moz_annos (
      id INTEGER PRIMARY KEY,
      place_id INTEGER,
      anno_attribute_id INTEGER,
      content TEXT,
      flags INTEGER DEFAULT 0,
      expiration INTEGER DEFAULT 0,
      type INTEGER DEFAULT 3,
      dateAdded INTEGER,
      lastModified INTEGER
    );
    CREATE TABLE moz_inputhistory (
      place_id INTEGER,
      input TEXT,
      use_count INTEGER,
      PRIMARY KEY (place_id, input)
    );
  `);

  const insertOrigin = db.prepare(
    'INSERT INTO moz_origins (prefix, host, frecency) VALUES (?, ?, 100)',
  );
  const origins = new Map();
  const originId = (url) => {
    const parsed = new URL(url);
    const key = `${parsed.protocol}//${parsed.host}`;
    if (origins.has(key)) return origins.get(key);
    const info = insertOrigin.run(`${parsed.protocol}//`, parsed.host);
    origins.set(key, Number(info.lastInsertRowid));
    return origins.get(key);
  };

  const insertPlace = db.prepare(
    `INSERT INTO moz_places (
      url, title, rev_host, visit_count, typed, frecency, last_visit_date, guid, origin_id
    ) VALUES (?, ?, ?, 1, ?, 100, ?, ?, ?)`,
  );
  const insertVisit = db.prepare(
    'INSERT INTO moz_historyvisits (from_visit, place_id, visit_date, visit_type, session) VALUES (?, ?, ?, ?, 1)',
  );
  const places = new Map();
  const ensurePlace = (url, title, days, hours, typed) => {
    if (places.has(url)) return places.get(url);
    const host = new URL(url).hostname.split('.').reverse().join('.') + '.';
    const info = insertPlace.run(
      url,
      title,
      host,
      typed ? 1 : 0,
      firefoxTime(days, hours),
      `sample-place-${places.size + 1}`,
      originId(url),
    );
    places.set(url, Number(info.lastInsertRowid));
    return places.get(url);
  };

  const visitIdsByUrl = new Map();
  for (const visit of story) {
    const id = ensurePlace(visit.url, visit.title, visit.days, visit.hours, visit.transition === 1);
    const info = insertVisit.run(
      parentOf(visit, visitIdsByUrl),
      id,
      firefoxTime(visit.days, visit.hours, visit.minutes),
      firefoxVisitType(visit),
    );
    remember(visitIdsByUrl, visit, Number(info.lastInsertRowid));
  }

  const insertBookmark = db.prepare(
    'INSERT INTO moz_bookmarks (type, fk, parent, position, title, dateAdded, lastModified, guid) VALUES (1, ?, 2, ?, ?, ?, ?, ?)',
  );
  ['https://www.wikipedia.org/wiki/Phishing', 'https://developer.mozilla.org/en-US/docs/Web/Security'].forEach(
    (url, index) => {
      const when = firefoxTime(19 - index, 1);
      insertBookmark.run(places.get(url), index, story.find((item) => item.url === url).title, when, when, `sample-bookmark-${index + 1}`);
    },
  );

  db.prepare('INSERT INTO moz_anno_attributes (name) VALUES (?)').run('downloads/destinationFileURI');
  db.prepare('INSERT INTO moz_anno_attributes (name) VALUES (?)').run('places/description');
  const insertAnno = db.prepare(
    'INSERT INTO moz_annos (place_id, anno_attribute_id, content, dateAdded, lastModified) VALUES (?, ?, ?, ?, ?)',
  );
  for (const item of downloads) {
    const id = ensurePlace(item.url, item.file, item.days, item.hours, 0);
    const when = firefoxTime(item.days, item.hours, item.minutes);
    insertVisit.run(parentOf({ ...item, from: item.tab }, visitIdsByUrl), id, when, 7);
    insertAnno.run(
      id,
      1,
      `file:///C:/Users/analyst/Downloads/${item.file}`,
      when,
      when,
    );
  }
  const when = firefoxTime(20, 3);
  insertAnno.run(places.get('https://www.wikipedia.org/wiki/Phishing'), 2, 'not a download', when, when);

  db.prepare('INSERT INTO moz_inputhistory (place_id, input, use_count) VALUES (?, ?, 2)').run(
    places.get('https://example.com/invoice-portal'),
    'invoice',
  );

  finish(db);
}

function writeSafari() {
  const db = openDatabase('safari-history.db');
  db.exec(`
    CREATE TABLE history_items (
      id INTEGER PRIMARY KEY,
      url TEXT,
      domain_expansion TEXT,
      visit_count INTEGER,
      daily_visit_counts BLOB,
      weekly_visit_counts BLOB,
      autocomplete_triggers BLOB,
      should_recompute_derived_visit_counts INTEGER,
      visit_count_score INTEGER
    );
    CREATE TABLE history_visits (
      id INTEGER PRIMARY KEY,
      history_item INTEGER NOT NULL,
      visit_time REAL NOT NULL,
      title TEXT,
      load_successful INTEGER DEFAULT 1,
      http_non_get INTEGER DEFAULT 0,
      synthesized INTEGER DEFAULT 0,
      redirect_source INTEGER,
      redirect_destination INTEGER,
      origin INTEGER,
      generation INTEGER,
      attributes INTEGER DEFAULT 0,
      score INTEGER DEFAULT 100
    );
  `);
  const insertItem = db.prepare(
    'INSERT INTO history_items (url, visit_count, should_recompute_derived_visit_counts, visit_count_score) VALUES (?, 1, 0, 100)',
  );
  const insertVisit = db.prepare(
    'INSERT INTO history_visits (history_item, visit_time, title, redirect_source, origin) VALUES (?, ?, ?, ?, 0)',
  );
  // Safari keeps no general referrer. Only a redirect is linked: the new visit points back
  // at the visit that sent it (redirect_source), and that visit points forward (redirect_destination).
  const setDestination = db.prepare('UPDATE history_visits SET redirect_destination = ? WHERE id = ?');
  const items = new Map();
  const visitIdsByUrl = new Map();
  for (const visit of story) {
    if (!items.has(visit.url)) {
      const info = insertItem.run(visit.url);
      items.set(visit.url, Number(info.lastInsertRowid));
    }
    const source = visit.redirect ? parentOf(visit, visitIdsByUrl) : 0;
    const info = insertVisit.run(
      items.get(visit.url),
      safariTime(visit.days, visit.hours, visit.minutes),
      visit.title,
      source || null,
    );
    const id = Number(info.lastInsertRowid);
    if (source) setDestination.run(id, source);
    remember(visitIdsByUrl, visit, id);
  }
  finish(db);
}

function databaseText(filePath) {
  const db = new Database(filePath, { readonly: true });
  const tables = db
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'")
    .all();
  const chunks = [];
  for (const { name } of tables) {
    const rows = db.prepare(`SELECT * FROM ${name}`).all();
    for (const row of rows) {
      for (const value of Object.values(row)) {
        if (typeof value === 'string' || typeof value === 'bigint') chunks.push(String(value));
      }
    }
  }
  db.close();
  return chunks.join('\n');
}

const CHROME_EXTENSIONS = {
  abcdefghijklmnopabcdefghijklmnop: {
    name: 'Page Notes',
    version: '2.4.1',
    days: 40,
    webstore: true,
    permissions: ['storage', 'activeTab'],
    hosts: [],
  },
  bcdefghijklmnopabcdefghijklmnopa: {
    name: 'Tab Saver',
    version: '1.9.0',
    days: 25,
    webstore: true,
    permissions: ['tabs', 'storage'],
    hosts: [],
  },
  cdefghijklmnopabcdefghijklmnopab: {
    name: 'Invoice Helper',
    version: '0.3.0',
    days: 9,
    webstore: false,
    location: 4,
    permissions: ['cookies', 'webRequest', 'storage'],
    hosts: ['https://example.com/*', 'https://www.example.com/*'],
    folder: 'C:\\Users\\analyst\\Documents\\invoice-helper',
  },
};

function chromeExtensionSettings() {
  const settings = {};
  for (const [id, item] of Object.entries(CHROME_EXTENSIONS)) {
    settings[id] = {
      active_permissions: { api: item.permissions, explicit_host: item.hosts },
      from_webstore: item.webstore,
      install_time: chromeTime(item.days, 2),
      location: item.location || 1,
      manifest: {
        name: item.name,
        version: item.version,
        permissions: item.permissions,
        ...(item.webstore ? { update_url: 'https://clients2.google.com/service/update2/crx' } : {}),
      },
      path: item.folder || `${id}\\${item.version}_0`,
      state: 1,
    };
  }
  settings.nmmhkkegccagdldgiimedpiccmgmieda = {
    location: 5,
    manifest: { name: 'Built-in viewer', version: '1.0' },
    state: 1,
  };
  return settings;
}

const FIREFOX_ADDONS = [
  { id: '{6f1c2d3e-4a5b-4c6d-8e7f-0a1b2c3d4e5f}', name: 'Reader Plus', version: '4.2.0', days: 33, location: 'app-profile', source: 'https://addons.mozilla.org/firefox/downloads/file/1/reader-plus.xpi' },
  { id: '{7a2d3e4f-5b6c-4d7e-9f80-1b2c3d4e5f60}', name: 'Quick Capture', version: '1.1.3', days: 12, location: 'app-profile', source: 'https://addons.mozilla.org/firefox/downloads/file/2/quick-capture.xpi' },
  { id: '{8b3e4f50-6c7d-4e8f-a091-2c3d4e5f6071}', name: 'Invoice Helper', version: '0.3.0', days: 9, location: 'app-temporary', source: '' },
];

// Chromium Bookmarks and Preferences. Both are JSON files beside History in a profile.
function writeChromiumProfileFiles() {
  const bookmark = (id, name, url, days, hours, usedDays) => ({
    date_added: chromeTime(days, hours),
    ...(usedDays == null ? {} : { date_last_used: chromeTime(usedDays, 1) }),
    guid: `00000000-0000-4000-8000-0000000000${String(id).padStart(2, '0')}`,
    id: String(id),
    name,
    type: 'url',
    url,
  });
  const bookmarks = {
    checksum: '00000000000000000000000000000000',
    roots: {
      bookmark_bar: {
        children: [
          bookmark(5, 'GitHub', 'https://github.com/', 19, 3, 2),
          {
            children: [
              bookmark(7, 'OWASP Cheat Sheet Series', 'https://github.com/owasp/cheatsheetseries', 12, 6, 1),
              bookmark(8, 'Phishing - Wikipedia', 'https://www.wikipedia.org/wiki/Phishing', 20, 2),
            ],
            date_added: chromeTime(12, 6),
            id: '6',
            name: 'Security reading',
            type: 'folder',
          },
        ],
        id: '1',
        name: 'Bookmarks bar',
        type: 'folder',
      },
      other: {
        children: [bookmark(9, 'Secure invoice portal', 'https://example.com/invoice-portal', 10, 4)],
        id: '2',
        name: 'Other bookmarks',
        type: 'folder',
      },
      synced: { children: [], id: '3', name: 'Mobile bookmarks', type: 'folder' },
    },
    version: 1,
  };
  writeFileSync(path.join(artifactDir, 'chrome-bookmarks.json'), `${JSON.stringify(bookmarks, null, 2)}\n`);

  const preferences = {
    browser: { last_clear_browsing_data_time: chromeTime(6, 3) },
    default_search_provider_data: { template_url_data: { short_name: 'Example Search' } },
    download: { default_directory: 'C:\\Users\\analyst\\Downloads' },
    extensions: { last_chromium_version: '131.0.6778.86' },
    profile: {
      name: 'Analyst workstation',
      content_settings: {
        exceptions: {
          notifications: {
            'https://example.com:443,*': { last_modified: chromeTime(10, 5), setting: 1 },
            'https://news.ycombinator.com:443,*': { last_modified: chromeTime(5, 3), setting: 2 },
          },
          geolocation: {
            'https://www.bbc.com:443,*': { last_modified: chromeTime(16, 5), setting: 2 },
          },
          popups: {
            '[*.]example.com,*': { last_modified: chromeTime(10, 4), setting: 1 },
          },
        },
      },
    },
  };
  writeFileSync(path.join(artifactDir, 'chrome-preferences.json'), `${JSON.stringify(preferences, null, 2)}\n`);
}

function writeArtifacts() {
  mkdirSync(artifactDir, { recursive: true });

  let db = openDatabase('chrome-login-data', artifactDir);
  db.exec(`
    CREATE TABLE logins (
      origin_url VARCHAR NOT NULL,
      action_url VARCHAR,
      username_element VARCHAR,
      username_value VARCHAR,
      password_element VARCHAR,
      password_value BLOB,
      submit_element VARCHAR,
      signon_realm VARCHAR NOT NULL,
      date_created INTEGER NOT NULL,
      blacklisted_by_user INTEGER NOT NULL,
      scheme INTEGER NOT NULL,
      password_type INTEGER,
      times_used INTEGER,
      form_data BLOB,
      date_last_used INTEGER NOT NULL DEFAULT 0,
      date_password_modified INTEGER NOT NULL DEFAULT 0
    );
  `);
  const insertLogin = db.prepare(
    `INSERT INTO logins (origin_url, action_url, username_value, password_value, signon_realm,
       date_created, blacklisted_by_user, scheme, times_used, date_last_used, date_password_modified)
     VALUES (?, ?, ?, x'', ?, ?, ?, 0, ?, ?, ?)`,
  );
  [
    ['https://example.com/invoice-portal', 'https://example.com/invoice-portal/sign-in', 'ap-clerk', 'https://example.com/', 14, 3, 2, 10, 1, 0],
    ['https://github.com/login', 'https://github.com/session', 'analyst-dev', 'https://github.com/', 60, 4, 41, 18, 5, 45],
    ['https://news.ycombinator.com/login', 'https://news.ycombinator.com/login', 'analyst-reader', 'https://news.ycombinator.com/', 30, 2, 6, 5, 1, 30],
    ['https://www.bbc.com/', '', '', 'https://www.bbc.com/', 22, 0, 0, 0, 1, 0],
  ].forEach(([origin, action, user, realm, createdDays, createdHours, used, usedDays, never, changedDays]) => {
    insertLogin.run(
      origin,
      action,
      user,
      realm,
      chromeTime(createdDays, createdHours),
      never === 1 && !user ? 1 : 0,
      used,
      used ? chromeTime(usedDays, 1) : 0,
      changedDays ? chromeTime(changedDays, 1) : 0,
    );
  });
  finish(db);

  db = openDatabase('chrome-cookies', artifactDir);
  db.exec(`
    CREATE TABLE cookies (
      creation_utc INTEGER NOT NULL,
      host_key TEXT NOT NULL,
      top_frame_site_key TEXT NOT NULL,
      name TEXT NOT NULL,
      value TEXT NOT NULL,
      encrypted_value BLOB NOT NULL,
      path TEXT NOT NULL,
      expires_utc INTEGER NOT NULL,
      is_secure INTEGER NOT NULL,
      is_httponly INTEGER NOT NULL,
      last_access_utc INTEGER NOT NULL,
      has_expires INTEGER NOT NULL DEFAULT 1,
      is_persistent INTEGER NOT NULL DEFAULT 1,
      priority INTEGER NOT NULL DEFAULT 1,
      samesite INTEGER NOT NULL DEFAULT -1,
      source_scheme INTEGER NOT NULL DEFAULT 0,
      source_port INTEGER NOT NULL DEFAULT -1
    );
  `);
  const insertCookie = db.prepare(
    `INSERT INTO cookies (creation_utc, host_key, top_frame_site_key, name, value, encrypted_value, path,
       expires_utc, is_secure, is_httponly, last_access_utc, has_expires, is_persistent, samesite)
     VALUES (?, ?, '', ?, '', x'', ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  [
    ['.example.com', 'portal_sid', '/', 10, 5, 400, 1, 1, 10, 4, 1, 1],
    ['example.com', 'invoice_ref', '/invoice-portal', 10, 5, 0, 1, 0, 10, 4, 0, -1],
    ['.github.com', 'logged_in', '/', 60, 4, 300, 1, 1, 2, 2, 1, 1],
    ['.wikipedia.org', 'GeoIP', '/', 20, 3, 14, 1, 0, 9, 1, 1, -1],
    ['www.bbc.com', 'ckns_policy', '/', 22, 2, 200, 0, 0, 1, 3, 1, 0],
  ].forEach(([host, name, cookiePath, createdDays, createdHours, expiresInDays, secure, httpOnly, accessedDays, accessedHours, persistent, sameSite]) => {
    const expires = expiresInDays > 0 ? chromeTime(-expiresInDays, 0) : 0;
    insertCookie.run(
      chromeTime(createdDays, createdHours),
      host,
      name,
      cookiePath,
      expires,
      secure,
      httpOnly,
      chromeTime(accessedDays, accessedHours),
      expiresInDays > 0 ? 1 : 0,
      persistent,
      sameSite,
    );
  });
  finish(db);

  db = openDatabase('chrome-web-data', artifactDir);
  db.exec(`
    CREATE TABLE autofill (
      name VARCHAR,
      value VARCHAR,
      value_lower VARCHAR,
      date_created INTEGER DEFAULT 0,
      date_last_used INTEGER DEFAULT 0,
      count INTEGER DEFAULT 1,
      PRIMARY KEY (name, value)
    );
  `);
  const insertField = db.prepare(
    'INSERT INTO autofill (name, value, value_lower, date_created, date_last_used, count) VALUES (?, ?, ?, ?, ?, ?)',
  );
  [
    ['invoice_number', 'INV-20418', 10, 5, 10, 4, 3],
    ['company', 'Example Supply Co', 10, 5, 10, 4, 2],
    ['q', 'invoice payment portal', 10, 6, 10, 5, 1],
    ['q', 'how to report a phishing site', 20, 3, 20, 3, 1],
  ].forEach(([field, value, createdDays, createdHours, usedDays, usedHours, count]) => {
    insertField.run(
      field,
      value,
      value.toLowerCase(),
      Math.floor(whenMs(createdDays, createdHours) / 1000),
      Math.floor(whenMs(usedDays, usedHours) / 1000),
      count,
    );
  });
  finish(db);

  db = openDatabase('firefox-cookies.sqlite', artifactDir);
  db.exec(`
    CREATE TABLE moz_cookies (
      id INTEGER PRIMARY KEY,
      originAttributes TEXT NOT NULL DEFAULT '',
      name TEXT,
      value TEXT,
      host TEXT,
      path TEXT,
      expiry INTEGER,
      lastAccessed INTEGER,
      creationTime INTEGER,
      isSecure INTEGER,
      isHttpOnly INTEGER,
      inBrowserElement INTEGER DEFAULT 0,
      sameSite INTEGER DEFAULT 0,
      schemeMap INTEGER DEFAULT 0
    );
  `);
  const insertFirefoxCookie = db.prepare(
    `INSERT INTO moz_cookies (name, value, host, path, expiry, lastAccessed, creationTime, isSecure, isHttpOnly, sameSite)
     VALUES (?, '', ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  [
    ['portal_sid', '.example.com', '/', 10, 5, 400, 1, 1, 1],
    ['logged_in', '.github.com', '/', 18, 3, 300, 1, 1, 1],
    ['consent_state', '.wikipedia.org', '/', 20, 3, 60, 1, 0, 0],
  ].forEach(([name, host, cookiePath, createdDays, createdHours, expiresInDays, secure, httpOnly, sameSite]) => {
    insertFirefoxCookie.run(
      name,
      host,
      cookiePath,
      Math.floor(whenMs(-expiresInDays, 0) / 1000),
      firefoxTime(createdDays - 1, createdHours),
      firefoxTime(createdDays, createdHours),
      secure,
      httpOnly,
      sameSite,
    );
  });
  finish(db);

  db = openDatabase('firefox-formhistory.sqlite', artifactDir);
  db.exec(`
    CREATE TABLE moz_formhistory (
      id INTEGER PRIMARY KEY,
      fieldname TEXT NOT NULL,
      value TEXT NOT NULL,
      timesUsed INTEGER,
      firstUsed INTEGER,
      lastUsed INTEGER,
      guid TEXT
    );
  `);
  const insertFormEntry = db.prepare(
    'INSERT INTO moz_formhistory (fieldname, value, timesUsed, firstUsed, lastUsed, guid) VALUES (?, ?, ?, ?, ?, ?)',
  );
  [
    ['invoice_number', 'INV-20418', 3, 10, 5, 10, 4],
    ['company', 'Example Supply Co', 2, 10, 5, 10, 4],
    ['searchbar-history', 'phishing report', 4, 19, 2, 3, 1],
  ].forEach(([field, value, count, firstDays, firstHours, lastDays, lastHours], index) => {
    insertFormEntry.run(field, value, count, firefoxTime(firstDays, firstHours), firefoxTime(lastDays, lastHours), `sample-form-${index + 1}`);
  });
  finish(db);

  writeFileSync(
    path.join(artifactDir, 'chrome-secure-preferences.json'),
    `${JSON.stringify({ extensions: { settings: chromeExtensionSettings() } }, null, 2)}\n`,
  );

  writeChromiumProfileFiles();

  const addons = FIREFOX_ADDONS.map((addon) => ({
    id: addon.id,
    version: addon.version,
    type: 'extension',
    active: true,
    userDisabled: false,
    appDisabled: false,
    installDate: whenMs(addon.days, 2),
    updateDate: whenMs(addon.days, 2),
    location: addon.location,
    sourceURI: addon.source,
    defaultLocale: { name: addon.name },
    userPermissions: {
      permissions: addon.location === 'app-temporary' ? ['cookies', 'webRequest'] : ['storage'],
      origins: addon.location === 'app-temporary' ? ['https://example.com/*'] : [],
    },
  }));
  addons.push({ id: '{9c4f5061-7d8e-4f90-b1a2-3d4e5f607182}', type: 'theme', location: 'app-builtin', active: true, installDate: 0 });
  writeFileSync(
    path.join(artifactDir, 'firefox-extensions.json'),
    `${JSON.stringify({ schemaVersion: 36, addons }, null, 2)}\n`,
  );
}

mkdirSync(outDir, { recursive: true });
writeChromium('chrome-history.db', [
  { url: 'chrome://newtab/', title: 'New Tab', days: 20, hours: 4 },
  { url: 'chrome://settings/', title: 'Settings', days: 8, hours: 1 },
]);
writeChromium('edge-history.db', [
  { url: 'edge://newtab/', title: 'New Tab', days: 20, hours: 4 },
  { url: 'edge://settings/', title: 'Settings', days: 8, hours: 1 },
]);
writeFirefox();
writeSafari();
writeArtifacts();

const checked = [
  ...readdirSync(outDir).filter((name) => /\.(db|sqlite)$/.test(name)).map((name) => path.join(outDir, name)),
  ...readdirSync(artifactDir).map((name) => path.join(artifactDir, name)),
];
for (const filePath of checked) {
  const name = path.relative(outDir, filePath);
  assertCleanSampleText(filePath.endsWith('.json') ? readFileSync(filePath, 'utf8') : databaseText(filePath));
  const size = statSync(filePath).size;
  console.log(`${name}\t${size} bytes`);
}
