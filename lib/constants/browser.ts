// Browser-related constants for parsing history databases

// Safety bound only. Rows stream one at a time, so multi-year files are read in full.
export const QUERY_ROW_LIMIT = 100000000;

// Chunk size for streaming results from worker to main thread
export const WORKER_CHUNK_SIZE = 1000;

// Chrome/Edge: Windows FILETIME epoch (microseconds since Jan 1, 1601)
export const CHROME_EPOCH_OFFSET = 11644473600000000;

// Firefox: uses microseconds, divide by 1000 to get milliseconds
export const FIREFOX_PRECISION_DIVISOR = 1000;

// Safari: Mac absolute time (seconds since Jan 1, 2001)
export const SAFARI_EPOCH_OFFSET = 978307200;

// Browser name mappings
export const BROWSER_NAMES = new Map<string, string>([
  ['chrome', 'Chrome'],
  ['firefox', 'Firefox'],
  ['safari', 'Safari'],
  ['edge', 'Edge'],
  ['opera', 'Opera'],
  ['brave', 'Brave'],
  ['vivaldi', 'Vivaldi'],
]);

// Longest from_visit chain followed before giving up (guards against loops)
export const MAX_CHAIN_DEPTH = 25;

// Minutes either side of a download shown in the history pivot
export const PIVOT_WINDOW_MINUTES = [2, 5, 15, 30];
export const DEFAULT_PIVOT_MINUTES = 5;

// Minutes either side of a row offered by "Show everything around this event"
export const AROUND_MINUTES = [1, 5, 30, 120];
export const DEFAULT_AROUND_MINUTES = 5;
