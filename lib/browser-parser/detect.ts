import type { ExecSource } from './types';

// Chromium history files share one schema. Internal URL schemes are the
// reliable signal for which browser wrote the file. With no signal, the
// label stays "Chromium" rather than claiming Chrome.

const CHROMIUM_MARKERS = [
  { name: 'Edge', prefix: 'edge:' },
  { name: 'Brave', prefix: 'brave:' },
  { name: 'Opera', prefix: 'opera:' },
  { name: 'Vivaldi', prefix: 'vivaldi:' },
  { name: 'Chrome', prefix: 'chrome:' },
];

const MARKER_QUERIES = [
  `SELECT url FROM urls
   WHERE lower(url) LIKE 'edge:%'
      OR lower(url) LIKE 'brave:%'
      OR lower(url) LIKE 'opera:%'
      OR lower(url) LIKE 'vivaldi:%'
      OR lower(url) LIKE 'chrome:%'
   LIMIT 500`,
  `SELECT tab_url FROM downloads
   WHERE lower(tab_url) LIKE 'edge:%'
      OR lower(tab_url) LIKE 'brave:%'
      OR lower(tab_url) LIKE 'opera:%'
      OR lower(tab_url) LIKE 'vivaldi:%'
      OR lower(tab_url) LIKE 'chrome:%'
   LIMIT 200`,
];

export function detectChromiumBrowser(urls: unknown[]): string {
  const scores = new Map(CHROMIUM_MARKERS.map((marker) => [marker.name, 0]));

  for (const raw of urls) {
    if (typeof raw !== 'string') continue;
    const url = raw.toLowerCase();
    for (const marker of CHROMIUM_MARKERS) {
      if (url.startsWith(marker.prefix)) {
        scores.set(marker.name, (scores.get(marker.name) ?? 0) + 1);
        break;
      }
    }
  }

  let best = 'Chromium';
  let bestCount = 0;
  for (const marker of CHROMIUM_MARKERS) {
    const count = scores.get(marker.name) ?? 0;
    if (count > bestCount) {
      best = marker.name;
      bestCount = count;
    }
  }

  return best;
}

export function detectChromiumBrowserFromDatabase(sqlDb: ExecSource): string {
  const urls: unknown[] = [];

  for (const query of MARKER_QUERIES) {
    try {
      const result = sqlDb.exec(query)[0];
      if (!result?.values) continue;
      for (const row of result.values) urls.push(row[0]);
    } catch {
      // urls/downloads are absent on Firefox and Safari files.
    }
  }

  return detectChromiumBrowser(urls);
}
