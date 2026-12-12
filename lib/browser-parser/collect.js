import psl from 'psl';
import { BROWSER_QUERIES } from './queries';
import { createTransformCache, transformRow } from './processing';
import { detectChromiumBrowserFromDatabase } from './detect';

function* stepRows(sqlDb, query) {
  const statement = sqlDb.prepare(query);
  try {
    const columns = statement.getColumnNames();
    while (statement.step()) yield { values: statement.get(), columns };
  } finally {
    statement.free();
  }
}

/**
 * Walk every browser query against an open sql.js database, one row at a time.
 * Chromium-family rows are relabeled from internal URL schemes.
 * @param {object} sqlDb
 * @param {{ browser?: string }} [options] label for a Chromium file with no internal URLs to read it from
 * @returns {Generator<object>} transformed rows
 */
export function* historyRows(sqlDb, options = {}) {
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

/**
 * @param {object} sqlDb
 * @param {(row: object, index: number) => void} [onRow]
 * @param {{ browser?: string }} [options]
 * @returns {number} rows emitted
 */
export function collectHistoryRows(sqlDb, onRow, options) {
  let count = 0;
  for (const row of historyRows(sqlDb, options)) {
    count += 1;
    onRow?.(row, count);
  }
  return count;
}
