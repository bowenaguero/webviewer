// Browser-specific SQL queries for parsing history databases
// SINGLE SOURCE OF TRUTH - used by both lib/ and web worker

import { QUERY_ROW_LIMIT } from '../constants/browser';

const chromeTime = (column: string) =>
  `CASE WHEN ${column} > 0 THEN datetime(${column} / 1000000 - 11644473600, 'unixepoch') END`;

const unixTime = (column: string) => `CASE WHEN ${column} > 0 THEN datetime(${column}, 'unixepoch') END`;

const firefoxTime = (column: string) =>
  `CASE WHEN ${column} > 0 THEN datetime(${column} / 1000000, 'unixepoch') END`;

const CHROMIUM_SAMESITE = `CASE samesite WHEN 0 THEN 'None' WHEN 1 THEN 'Lax' WHEN 2 THEN 'Strict' ELSE 'Unspecified' END`;
const FIREFOX_SAMESITE = `CASE sameSite WHEN 1 THEN 'Lax' WHEN 2 THEN 'Strict' ELSE 'None' END`;
// Chromium only writes a visit_source row for a visit that was not browsed on this
// device, so a missing row means it was.
const CHROMIUM_VISIT_SOURCE = `CASE COALESCE(visit_source.source, 1)
  WHEN 0 THEN 'Synced'
  WHEN 1 THEN 'This device'
  WHEN 2 THEN 'Extension'
  WHEN 3 THEN 'Imported from Firefox'
  WHEN 4 THEN 'Imported from Internet Explorer'
  WHEN 5 THEN 'Imported from Safari'
  WHEN 6 THEN 'Imported from Chrome'
  WHEN 7 THEN 'Imported from Edge'
  ELSE 'Unknown' END`;

const FIREFOX_EXPIRY = 'CASE WHEN expiry > 100000000000 THEN expiry / 1000 ELSE expiry END';

// Older Chromium files have no visit_source table or visit_duration column, so the
// visit query would not run at all. This one reads only what every version has.
export const CHROMIUM_VISITS_BASIC = `
    SELECT
      visits.visit_time as lastVisitTime,
      urls.url as url,
      urls.title,
      urls.url as eventEntity,
      visits.external_referrer_url as referrer,
      visits.id AS visitId,
      visits.from_visit AS fromVisit,
      visits.transition AS transition,
      urls.visit_count AS visitCount,
      urls.typed_count AS typedCount,
      'URL' as eventEntityType,
      'Visit' as eventType,
      'Chromium' as browser
    FROM
      visits
    JOIN
      urls ON visits.url = urls.id
    ORDER BY visits.visit_time DESC
    LIMIT ${QUERY_ROW_LIMIT}
    `;

export const BROWSER_QUERIES: Record<string, Record<string, string>> = {
  firefox: {
    downloads: `
      SELECT
        moz_places.last_visit_date AS lastVisitTime,
        moz_places.url,
        moz_places.title,
        moz_annos.content AS filePath,
        moz_annos.content AS eventEntity,
        (SELECT visits.from_visit FROM moz_historyvisits AS visits
          WHERE visits.place_id = moz_places.id AND visits.from_visit > 0
          ORDER BY visits.visit_date DESC
          LIMIT 1) AS fromVisit,
        'File path' AS eventEntityType,
        'Download' AS eventType,
        'Firefox' as browser
      FROM
        moz_places
      JOIN
        moz_annos ON moz_places.id = moz_annos.place_id
      JOIN
        moz_anno_attributes ON moz_annos.anno_attribute_id = moz_anno_attributes.id
      WHERE
        moz_anno_attributes.name = 'downloads/destinationFileURI'
        AND moz_annos.content NOT LIKE '%deleted%'
      ORDER BY moz_places.last_visit_date DESC
      LIMIT ${QUERY_ROW_LIMIT}
      `,
    visits: `
      SELECT
          moz_historyvisits.visit_date as lastVisitTime,
          moz_places.url,
          moz_places.title,
          moz_places.url as eventEntity,
          moz_historyvisits.id AS visitId,
          moz_historyvisits.from_visit AS fromVisit,
          moz_historyvisits.visit_type AS transition,
          moz_places.visit_count AS visitCount,
          moz_places.typed AS typedCount,
          'URL' AS eventEntityType,
          'Visit' AS eventType,
          'Firefox' as browser
      FROM
          moz_places
      JOIN
          moz_historyvisits ON moz_places.id = moz_historyvisits.place_id
      ORDER BY moz_historyvisits.visit_date DESC
      LIMIT ${QUERY_ROW_LIMIT}
      `,
    autofill: `
      SELECT
      moz_places.last_visit_date AS lastVisitTime,
      moz_places.url,
      moz_places.title,
      moz_inputhistory.input AS eventEntity,
      'Input' AS eventEntityType,
      'Autofill' AS eventType,
      'Firefox' as browser
      FROM
        moz_places
      JOIN
      moz_inputhistory ON moz_places.id = moz_inputhistory.place_id
      ORDER BY moz_places.last_visit_date DESC
      LIMIT ${QUERY_ROW_LIMIT}
    `,
    bookmarks: `
      SELECT
        moz_places.last_visit_date AS lastVisitTime,
        moz_places.url,
        moz_places.title,
        moz_bookmarks.title AS eventEntity,
        'Bookmark Name' AS eventEntityType,
        'Bookmark' AS eventType,
        'Firefox' as browser
      FROM
        moz_places
      JOIN
        moz_bookmarks ON moz_places.id = moz_bookmarks.fk
      WHERE
        moz_bookmarks.fk IS NOT NULL
      ORDER BY moz_places.last_visit_date DESC
      LIMIT ${QUERY_ROW_LIMIT}
    `,
    cookies: `
      SELECT
        creationTime AS lastVisitTime,
        (CASE WHEN isSecure THEN 'https://' ELSE 'http://' END) || ltrim(host, '.') || path AS url,
        name AS title,
        name AS eventEntity,
        'Cookie name' AS eventEntityType,
        'Cookie' AS eventType,
        'Firefox' AS browser,
        ${firefoxTime('lastAccessed')} AS lastAccessed,
        CASE WHEN expiry > 0 THEN datetime(${FIREFOX_EXPIRY}, 'unixepoch') END AS expires,
        isSecure AS secure,
        isHttpOnly AS httpOnly,
        ${FIREFOX_SAMESITE} AS sameSite
      FROM
        moz_cookies
      ORDER BY creationTime DESC
      LIMIT ${QUERY_ROW_LIMIT}
    `,
    formHistory: `
      SELECT
        COALESCE(NULLIF(lastUsed, 0), firstUsed) AS lastVisitTime,
        fieldname AS title,
        value AS eventEntity,
        'Value' AS eventEntityType,
        'Form' AS eventType,
        'Firefox' AS browser,
        timesUsed,
        ${firefoxTime('firstUsed')} AS firstUsed
      FROM
        moz_formhistory
      ORDER BY lastVisitTime DESC
      LIMIT ${QUERY_ROW_LIMIT}
    `,
  },
  chrome: {
    logins: `
      SELECT
        CASE WHEN date_last_used > 0 THEN date_last_used ELSE date_created END AS lastVisitTime,
        origin_url AS url,
        username_value AS title,
        username_value AS eventEntity,
        'Username' AS eventEntityType,
        'Login' AS eventType,
        'Chromium' AS browser,
        signon_realm AS signonRealm,
        action_url AS formAction,
        ${chromeTime('date_created')} AS created,
        ${chromeTime('date_last_used')} AS lastUsed,
        ${chromeTime('date_password_modified')} AS passwordChanged,
        times_used AS timesUsed,
        blacklisted_by_user AS neverSave
      FROM
        logins
      ORDER BY lastVisitTime DESC
      LIMIT ${QUERY_ROW_LIMIT}
    `,
    cookies: `
      SELECT
        creation_utc AS lastVisitTime,
        (CASE WHEN is_secure THEN 'https://' ELSE 'http://' END) || ltrim(host_key, '.') || path AS url,
        name AS title,
        name AS eventEntity,
        'Cookie name' AS eventEntityType,
        'Cookie' AS eventType,
        'Chromium' AS browser,
        ${chromeTime('last_access_utc')} AS lastAccessed,
        CASE WHEN has_expires THEN ${chromeTime('expires_utc')} END AS expires,
        is_secure AS secure,
        is_httponly AS httpOnly,
        ${CHROMIUM_SAMESITE} AS sameSite,
        is_persistent AS persistent
      FROM
        cookies
      ORDER BY creation_utc DESC
      LIMIT ${QUERY_ROW_LIMIT}
    `,
    formHistory: `
      SELECT
        COALESCE(NULLIF(date_last_used, 0), date_created) * 1000000 AS lastVisitTime,
        name AS title,
        value AS eventEntity,
        'Value' AS eventEntityType,
        'Form' AS eventType,
        'Chromium' AS browser,
        count AS timesUsed,
        ${unixTime('date_created')} AS firstUsed
      FROM
        autofill
      ORDER BY lastVisitTime DESC
      LIMIT ${QUERY_ROW_LIMIT}
    `,
    downloads: `
      SELECT
        downloads.start_time as lastVisitTime,
        ${chromeTime('downloads.end_time')} AS endTime,
        downloads.target_path as filePath,
        downloads.target_path as eventEntity,
        COALESCE(
          (SELECT chains.url FROM downloads_url_chains AS chains
            WHERE chains.id = downloads.id
            ORDER BY chains.chain_index DESC
            LIMIT 1),
          downloads.tab_url
        ) as url,
        downloads.tab_url as referrer,
        downloads.tab_referrer_url as tabReferrerUrl,
        downloads.mime_type as mimeType,
        downloads.original_mime_type as originalMimeType,
        lower(hex(downloads.hash)) as fileHash,
        downloads.received_bytes as receivedBytes,
        downloads.total_bytes as totalBytes,
        'File path' AS eventEntityType,
        'Download' as eventType,
        'Chromium' as browser
      FROM
        downloads
      ORDER BY downloads.start_time DESC
      LIMIT ${QUERY_ROW_LIMIT}
    `,
    visits: `
    SELECT
      visits.visit_time as lastVisitTime,
      urls.url as url,
      urls.title,
      urls.url as eventEntity,
      visits.external_referrer_url as referrer,
      visits.id AS visitId,
      visits.from_visit AS fromVisit,
      visits.transition AS transition,
      ${CHROMIUM_VISIT_SOURCE} AS visitSource,
      visits.visit_duration AS visitDuration,
      urls.visit_count AS visitCount,
      urls.typed_count AS typedCount,
      'URL' as eventEntityType,
      'Visit' as eventType,
      'Chromium' as browser
    FROM
      visits
    JOIN
      urls ON visits.url = urls.id
    LEFT JOIN
      visit_source ON visit_source.id = visits.id
    ORDER BY visits.visit_time DESC
    LIMIT ${QUERY_ROW_LIMIT}
    `,
    keyword_search: `
    SELECT
      content_annotations.search_terms as eventEntity,
      visits.visit_time as lastVisitTime,
      urls.url,
      urls.title,
      'Keyword' as eventEntityType,
      'Keyword' as eventType,
      'Chromium' as browser
    FROM
      content_annotations
    JOIN
      visits ON content_annotations.visit_id = visits.id
	  JOIN
      urls ON urls.id = visits.url
    WHERE content_annotations.search_terms IS NOT NULL
      AND content_annotations.search_terms != ''
    ORDER BY visits.visit_time DESC
    LIMIT ${QUERY_ROW_LIMIT}
    `,
  },
  safari: {
    visits: `
    SELECT
      history_visits.visit_time as lastVisitTime,
      history_items.url,
      history_visits.title,
      history_items.url as eventEntity,
      history_visits.id AS visitId,
      history_visits.redirect_source AS fromVisit,
      CASE WHEN history_visits.redirect_source IS NOT NULL THEN 1 END AS transition,
      'URL' as eventEntityType,
      'Visit' as eventType,
      'Safari' as browser
    FROM
      history_visits
    JOIN
      history_items ON history_visits.history_item = history_items.id
    ORDER BY history_visits.visit_time DESC
    LIMIT ${QUERY_ROW_LIMIT}
    `,
  },
};
