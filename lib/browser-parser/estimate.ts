// Count the rows the parser will actually emit. Place-level tables (urls,
// moz_places) are omitted because each visit is already counted in the
// visit table, and adding both inflated the progress total.

import type { ExecSource } from './types';

export const EVENT_COUNT_QUERIES = [
  'SELECT COUNT(*) FROM moz_historyvisits',
  `SELECT COUNT(*) FROM moz_annos
     JOIN moz_anno_attributes
       ON moz_annos.anno_attribute_id = moz_anno_attributes.id
     WHERE moz_anno_attributes.name = 'downloads/destinationFileURI'`,
  'SELECT COUNT(*) FROM moz_bookmarks WHERE fk IS NOT NULL',
  'SELECT COUNT(*) FROM moz_inputhistory',
  'SELECT COUNT(*) FROM visits',
  'SELECT COUNT(*) FROM downloads',
  `SELECT COUNT(*) FROM content_annotations WHERE search_terms IS NOT ''`,
  'SELECT COUNT(*) FROM history_visits',
  'SELECT COUNT(*) FROM logins',
  'SELECT COUNT(*) FROM cookies',
  'SELECT COUNT(*) FROM autofill',
  'SELECT COUNT(*) FROM moz_cookies',
  'SELECT COUNT(*) FROM moz_formhistory',
];

export function estimateTotalRows(db: ExecSource): number {
  let total = 0;

  for (const query of EVENT_COUNT_QUERIES) {
    try {
      const result = db.exec(query)[0];
      const count = result?.values?.[0]?.[0];
      if (typeof count === 'number') total += count;
    } catch {
      // This browser does not have the table.
    }
  }

  return Math.max(total, 1);
}
