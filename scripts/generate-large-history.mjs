import Database from 'better-sqlite3';
import { mkdirSync } from 'fs';
import path from 'path';
import { parseArgs } from 'util';

const CHROME_EPOCH_OFFSET_US = 11644473600000000;
const DAY_MS = 86400000;

const { values } = parseArgs({
  options: {
    rows: { type: 'string', default: '1000000' },
    years: { type: 'string', default: '4' },
    out: { type: 'string', default: 'tmp/large-history.db' },
    seed: { type: 'string', default: '7' },
  },
});

const rows = Number(values.rows);
const years = Number(values.years);

function mulberry32(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const random = mulberry32(Number(values.seed));
const pick = (list) => list[Math.floor(random() * list.length)];
const zipf = (size) => Math.min(size - 1, Math.floor(size ** random() - 1));

const WORDS = ['invoice', 'report', 'login', 'account', 'docs', 'news', 'shop', 'mail', 'video', 'search', 'repo', 'wiki', 'forum', 'cart', 'settings'];
const TLDS = ['com', 'org', 'net', 'io', 'co.uk', 'dev'];

const apexes = Array.from({ length: 4000 }, (_, i) => `${pick(WORDS)}${i}.${pick(TLDS)}`);
const hosts = apexes.flatMap((apex, i) => (i % 3 === 0 ? [apex, `www.${apex}`, `app.${apex}`] : [`www.${apex}`]));
const urlCount = Math.max(1000, Math.floor(rows / 4));
const urls = Array.from({ length: urlCount }, (_, i) => {
  const host = hosts[zipf(hosts.length)];
  return `https://${host}/${pick(WORDS)}/${i}?ref=${Math.floor(random() * 99)}`;
});

const end = Date.UTC(2026, 0, 20, 15);
const start = end - years * 365 * DAY_MS;

function visitTimeMs() {
  const day = Math.floor(random() * years * 365);
  const weekday = new Date(start + day * DAY_MS).getUTCDay();
  const activeBias = weekday === 0 || weekday === 6 ? 0.6 : 1;
  if (random() > activeBias) return visitTimeMs();
  const hour = Math.min(23, Math.max(0, Math.round(14 + (random() + random() + random() - 1.5) * 8)));
  return start + day * DAY_MS + hour * 3600000 + Math.floor(random() * 3600000);
}

const toChrome = (ms) => BigInt(Math.round(ms)) * 1000n + BigInt(CHROME_EPOCH_OFFSET_US);

const outPath = path.resolve(values.out);
mkdirSync(path.dirname(outPath), { recursive: true });
const db = new Database(outPath);
db.pragma('journal_mode = OFF');
db.pragma('synchronous = OFF');
db.exec(`
  DROP TABLE IF EXISTS meta; DROP TABLE IF EXISTS urls; DROP TABLE IF EXISTS visits;
  DROP TABLE IF EXISTS downloads; DROP TABLE IF EXISTS downloads_url_chains;
  DROP TABLE IF EXISTS keyword_search_terms; DROP TABLE IF EXISTS content_annotations;
  CREATE TABLE meta (key TEXT NOT NULL PRIMARY KEY, value TEXT);
  CREATE TABLE urls (id INTEGER PRIMARY KEY, url TEXT NOT NULL, title TEXT, visit_count INTEGER DEFAULT 0, typed_count INTEGER DEFAULT 0, last_visit_time INTEGER NOT NULL, hidden INTEGER DEFAULT 0);
  CREATE TABLE visits (id INTEGER PRIMARY KEY, url INTEGER NOT NULL, visit_time INTEGER NOT NULL, from_visit INTEGER, transition INTEGER DEFAULT 0, segment_id INTEGER, visit_duration INTEGER DEFAULT 0, incremented_omnibox_typed_score INTEGER DEFAULT 0, external_referrer_url TEXT);
  CREATE TABLE downloads (id INTEGER PRIMARY KEY, guid TEXT NOT NULL, current_path TEXT, target_path TEXT, start_time INTEGER NOT NULL, received_bytes INTEGER DEFAULT 0, total_bytes INTEGER DEFAULT 0, state INTEGER DEFAULT 1, danger_type INTEGER DEFAULT 0, interrupt_reason INTEGER DEFAULT 0, end_time INTEGER, opened INTEGER DEFAULT 0, referrer TEXT, tab_url TEXT, tab_referrer_url TEXT, mime_type TEXT, original_mime_type TEXT, hash BLOB);
  CREATE TABLE downloads_url_chains (id INTEGER NOT NULL, chain_index INTEGER NOT NULL, url TEXT NOT NULL, PRIMARY KEY (id, chain_index));
  CREATE TABLE keyword_search_terms (keyword_id INTEGER NOT NULL, url_id INTEGER NOT NULL, term TEXT NOT NULL, normalized_term TEXT NOT NULL);
  CREATE TABLE content_annotations (visit_id INTEGER PRIMARY KEY, search_terms TEXT);
`);
db.prepare('INSERT INTO meta (key, value) VALUES (?, ?)').run('mmap_status', 'ok');

const insertUrl = db.prepare('INSERT INTO urls (id, url, title, visit_count, last_visit_time) VALUES (?, ?, ?, 1, ?)');
const insertVisit = db.prepare('INSERT INTO visits (id, url, visit_time, from_visit, transition, external_referrer_url) VALUES (?, ?, ?, ?, ?, ?)');
const insertDownload = db.prepare('INSERT INTO downloads (id, guid, current_path, target_path, start_time, received_bytes, total_bytes, end_time, tab_url, tab_referrer_url, mime_type, original_mime_type) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
const insertChain = db.prepare('INSERT INTO downloads_url_chains (id, chain_index, url) VALUES (?, ?, ?)');
const insertSearch = db.prepare('INSERT INTO content_annotations (visit_id, search_terms) VALUES (?, ?)');

const times = Array.from({ length: rows }, visitTimeMs).sort((a, b) => a - b);

db.transaction(() => {
  urls.forEach((url, i) => {
    insertUrl.run(i + 1, url, `${pick(WORDS)} ${pick(WORDS)} page ${i}`, Number(toChrome(end)));
  });
  let previous = 0;
  times.forEach((time, i) => {
    const id = i + 1;
    const chained = previous && random() < 0.35 && time - times[i - 1] < 120000;
    insertVisit.run(
      id,
      zipf(urls.length) + 1,
      Number(toChrome(time)),
      chained ? previous : 0,
      chained ? 0 : 805306368,
      random() < 0.1 ? pick(urls) : null,
    );
    previous = id;
    if (random() < 0.01) insertSearch.run(id, `${pick(WORDS)} ${pick(WORDS)} ${pick(WORDS)}`);
  });
  const downloads = Math.floor(rows / 400);
  for (let i = 1; i <= downloads; i += 1) {
    const time = times[Math.floor(random() * times.length)];
    const file = `${pick(WORDS)}-${i}.${pick(['zip', 'pdf', 'exe', 'docx', 'iso'])}`;
    const source = pick(urls);
    insertDownload.run(i, `guid-${i}`, `/home/user/Downloads/${file}`, `/home/user/Downloads/${file}`, Number(toChrome(time)), 2048, 2048, Number(toChrome(time + 4000)), pick(urls), pick(urls), 'application/octet-stream', 'application/octet-stream');
    insertChain.run(i, 0, source);
  }
})();

db.close();
console.log(`wrote ${rows.toLocaleString()} visits over ${years} years to ${outPath}`);
