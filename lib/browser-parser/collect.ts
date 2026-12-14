import psl from 'psl';
import { BROWSER_QUERIES, CHROMIUM_VISITS_BASIC } from './queries';
import { createTransformCache, transformRow } from './processing';
import { detectChromiumBrowserFromDatabase } from './detect';
import { searchTermFromUrl } from '@/lib/search-terms';
import type { TransformedRow } from './processing';
import type { ParseOptions, SqlDatabase } from './types';

function* stepRows(sqlDb: SqlDatabase, query: string, fallback?: string) {
  if (fallback) {
    try {
      sqlDb.prepare(query).free();
    } catch {
      query = fallback;
    }
  }
  const statement = sqlDb.prepare(query);
  try {
    const columns = statement.getColumnNames();
    while (statement.step()) yield { values: statement.get(), columns };
  } finally {
    statement.free();
  }
}

// Chromium-family rows are relabeled from internal URL schemes. options.browser labels
// a Chromium file that has no internal URLs to read it from.
export function* historyRows(sqlDb: SqlDatabase, options: ParseOptions = {}): Generator<TransformedRow> {
  const detected = detectChromiumBrowserFromDatabase(sqlDb);
  const chromiumBrowser = detected === 'Chromium' && options.browser ? options.browser : detected;
  const cache = createTransformCache();
  // A Chromium search visit also has a Keyword row with the same time and page.
  // The visit keeps the path details, so the Keyword row only stays when the
  // address alone did not say it was a search.
  const searchVisits = new Set<string>();

  for (const [browserKey, queries] of Object.entries(BROWSER_QUERIES)) {
    for (const [name, query] of Object.entries(queries)) {
      try {
        const fallback = browserKey === 'chrome' && name === 'visits' ? CHROMIUM_VISITS_BASIC : undefined;
        for (const { values, columns } of stepRows(sqlDb, query, fallback)) {
          const transformed = transformRow(values, columns, { psl, cache });
          if (browserKey === 'chrome') {
            transformed.browser = chromiumBrowser;
          }
          if (transformed.eventType === 'Visit' && searchTermFromUrl(transformed.url)) {
            transformed.eventType = 'Search';
            searchVisits.add(`${transformed.visitTime}|${transformed.url}`);
          } else if (transformed.eventType === 'Keyword') {
            if (searchVisits.has(`${transformed.visitTime}|${transformed.url}`)) continue;
            transformed.eventType = 'Search';
          }
          yield transformed;
        }
      } catch {
        // Query does not apply to this file.
      }
    }
  }
}

export function collectHistoryRows(
  sqlDb: SqlDatabase,
  onRow?: (row: TransformedRow, index: number) => void,
  options?: ParseOptions,
): number {
  let count = 0;
  for (const row of historyRows(sqlDb, options)) {
    count += 1;
    onRow?.(row, count);
  }
  return count;
}
