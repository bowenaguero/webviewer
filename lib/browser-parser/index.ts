// Barrel export for browser history parsing utilities
// This module is the SINGLE SOURCE OF TRUTH for parsing logic

export { BROWSER_QUERIES } from './queries';
export { collectHistoryRows, historyRows } from './collect';
export {
  detectChromiumBrowser,
  detectChromiumBrowserFromDatabase,
} from './detect';
export { extensionRows, isExtensionJson } from './extensions';
export { bookmarkRows, isBookmarksJson } from './bookmarks';
export { isPreferencesJson, preferencesInfo, preferencesRows } from './preferences';
export { hasJsonRows, readJsonSource, readTextInfo } from './json-sources';
export { estimateTotalRows, EVENT_COUNT_QUERIES } from './estimate';
export {
  COLUMN_MAP,
  urlToDomain,
  domainToApex,
  processVisitTimestamp,
  formatDate,
  transformRow,
} from './processing';
export { describeTransition, chromiumTransition, firefoxTransition } from './transitions';
