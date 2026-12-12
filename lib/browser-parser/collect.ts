import psl from 'psl';
import { BROWSER_QUERIES } from './queries';
import { createTransformCache, transformRow } from './processing';
import { detectChromiumBrowserFromDatabase } from './detect';
import type { TransformedRow } from './processing';
import type { ParseOptions, SqlDatabase } from './types';

function* stepRows(sqlDb: SqlDatabase, query: string) {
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

  for (const [browserKey, queries] of Object.entries(BROWSER_QUERIES)) {
    for (const query of Object.values(queries)) {
      try {
        for (const { values, columns } of stepRows(sqlDb, query)) {
          const transformed = transformRow(values, columns, { psl, cache });
          if (browserKey === 'chrome') {
            transformed.browser = chromiumBrowser;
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
