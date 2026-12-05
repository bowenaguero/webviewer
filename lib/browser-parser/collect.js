import psl from 'psl';
import { BROWSER_QUERIES } from './queries';
import { transformRow } from './processing';
import { detectChromiumBrowserFromDatabase } from './detect';

/**
 * Run every browser query against an open sql.js database.
 * Chromium-family rows are relabeled from internal URL schemes.
 * @param {object} sqlDb
 * @param {(row: object, index: number) => void} [onRow]
 * @returns {number} rows emitted
 */
export function collectHistoryRows(sqlDb, onRow) {
  const chromiumBrowser = detectChromiumBrowserFromDatabase(sqlDb);
  let count = 0;

  for (const [browserKey, queries] of Object.entries(BROWSER_QUERIES)) {
    for (const query of Object.values(queries)) {
      try {
        const result = sqlDb.exec(query)[0];
        if (!result?.values?.length) continue;

        for (const row of result.values) {
          const transformed = transformRow(row, result.columns, { psl });
          if (browserKey === 'chrome') {
            transformed.browser = chromiumBrowser;
          }
          count += 1;
          onRow?.(transformed, count);
        }
      } catch {
        // Query does not apply to this file.
      }
    }
  }

  return count;
}
