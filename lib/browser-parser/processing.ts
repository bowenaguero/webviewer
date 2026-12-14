// Shared processing functions for browser history parsing
// SINGLE SOURCE OF TRUTH - used by both lib/ and web worker

import {
  CHROME_EPOCH_OFFSET,
  FIREFOX_PRECISION_DIVISOR,
  SAFARI_EPOCH_OFFSET,
} from '../constants/browser';
import { formatTimestamp } from '../time';
import type { HistoryRow } from '../types';
import { describeTransition } from './transitions';
import type { SqlValue } from './types';

// Column mapping for standardized output
export const COLUMN_MAP: Record<string, string> = {
  lastVisitTime: 'visitTime',
  title: 'title',
  eventType: 'eventType',
  eventEntity: 'eventEntity',
  browser: 'browser',
  eventEntityType: 'eventEntityType',
};

const CACHE_LIMIT = 500000;

export interface TransformCache {
  domains: Map<string, string>;
  apexes: Map<string, string>;
}

interface PslLike {
  parse(domain: string): { domain?: string | null };
}

export type TransformedRow = HistoryRow & { additionalFields: Record<string, unknown> };

export interface TransformOptions {
  onUrlStats?: (url: string, domain: string) => void;
  psl?: PslLike;
  cache?: TransformCache;
}

export const createTransformCache = (): TransformCache => ({ domains: new Map(), apexes: new Map() });

const cached = <K, V>(map: Map<K, V>, key: K, compute: (key: K) => V): V => {
  let value = map.get(key);
  if (value === undefined) {
    if (map.size >= CACHE_LIMIT) map.clear();
    value = compute(key);
    map.set(key, value);
  }
  return value as V;
};

/**
 * Extract hostname from URL
 */
export const urlToDomain = (url: string): string => {
  try {
    return new URL(url).hostname;
  } catch {
    return 'Unknown';
  }
};

/**
 * Extract apex domain from FQDN using PSL library
 * Note: psl must be available in the calling context (global in worker, imported in main thread)
 */
export const domainToApex = (domain: string, pslInstance: PslLike | null = null): string => {
  if (domain === 'Unknown') return 'Unknown';

  // Use provided psl instance or try global
  const pslLib = pslInstance || (globalThis as { psl?: PslLike }).psl || null;

  if (pslLib) {
    try {
      const parsed = pslLib.parse(domain);
      return parsed.domain || domain;
    } catch {
      // Fall through to fallback
    }
  }

  // Fallback: return last two parts
  const parts = domain.split('.');
  return parts.length <= 2 ? domain : parts.slice(-2).join('.');
};

export const TIME_FORMAT = { chrome: 1, firefox: 2, safari: 3, other: 4, unset: 5 } as const;

// Chromium writes 0 or all ones (UINT64_MAX) where a time was never set. These are
// markers, not dates, and reading them as dates gives 2001 or the year 586524.
const UNSET_ALL_ONES = 1.8e19;

/**
 * Which epoch a raw timestamp is stored in, judged by its size.
 * 0 means the value is not a number.
 */
export const timestampFormat = (timestamp: unknown): number => {
  if (typeof timestamp !== 'number') return 0;
  if (timestamp === 0 || timestamp >= UNSET_ALL_ONES) return TIME_FORMAT.unset;
  // Chrome/Edge: Windows FILETIME epoch (microseconds since Jan 1, 1601)
  if (timestamp > CHROME_EPOCH_OFFSET) return TIME_FORMAT.chrome;
  // Firefox: Unix timestamp in microseconds
  if (timestamp > 1000000000000) return TIME_FORMAT.firefox;
  // Safari: Mac absolute time (seconds since Jan 1, 2001)
  if (timestamp < 1000000000) return TIME_FORMAT.safari;
  return TIME_FORMAT.other;
};

/**
 * Convert browser-specific timestamp to JavaScript milliseconds
 * Handles Chrome/Edge, Firefox, and Safari epoch differences
 */
export const processVisitTimestamp = <T>(timestamp: T): T | number => {
  if (typeof timestamp !== 'number') {
    return timestamp;
  }

  switch (timestampFormat(timestamp)) {
    case TIME_FORMAT.chrome:
      return (timestamp - CHROME_EPOCH_OFFSET) / 1000;
    case TIME_FORMAT.firefox:
      return timestamp / FIREFOX_PRECISION_DIVISOR;
    case TIME_FORMAT.safari:
      return (timestamp + SAFARI_EPOCH_OFFSET) * 1000;
    case TIME_FORMAT.unset:
      return 0;
    default:
      return timestamp;
  }
};

/**
 * Format timestamp to locale string
 */
export const fileNameFromPath = (filePath: unknown): string => {
  if (!filePath) return '';
  const normalized = String(filePath).replace(/\\/g, '/');
  const name = normalized.split('/').filter(Boolean).pop() || normalized;
  try {
    return decodeURIComponent(name);
  } catch {
    return name;
  }
};

export const formatDate = (timestamp: number | string | Date) => formatTimestamp(timestamp, 'utc');

/**
 * Transform a raw database row into a standardized history object
 * @param {Array} row - Raw row values from SQL query
 * @param {Array} columns - Column names from SQL query
 * @param {Object} options - Optional configuration
 * @param {Function} options.onUrlStats - Callback to track URL/domain stats (for legacy processing.js compatibility)
 * @param {Object} options.psl - PSL library instance for apex domain parsing
 */
export const transformRow = (
  row: SqlValue[] | unknown[],
  columns: string[],
  options: TransformOptions = {},
): TransformedRow => {
  const { onUrlStats, psl: pslInstance, cache } = options;
  const historyObject: Partial<HistoryRow> & { additionalFields: Record<string, unknown> } = {
    additionalFields: {},
  };

  const fields = historyObject as Record<string, unknown>;

  columns.forEach((column, index) => {
    const value = row[index];

    if (column === 'url') {
      const url = value as string;
      const domain = cache ? cached(cache.domains, url, urlToDomain) : urlToDomain(url);
      const apexDomain = cache
        ? cached(cache.apexes, domain, (name) => domainToApex(name, pslInstance))
        : domainToApex(domain, pslInstance);
      historyObject.url = url;
      historyObject.domain = domain;
      historyObject.apexDomain = apexDomain;

      // Call stats callback if provided (for legacy compatibility)
      if (onUrlStats) {
        onUrlStats(url, domain);
      }
    } else if (column === 'lastVisitTime') {
      historyObject.visitTime = processVisitTimestamp(value) as number;
      const format = timestampFormat(value);
      if (format) historyObject.timeFormat = format;
    } else if (column === 'referrer') {
      if (value) historyObject.referrer = value as string;
      return;
    } else if (column === 'fromVisit') {
      if ((value as number) > 0) historyObject.fromVisit = value as number;
      return;
    } else if (column === 'fileHash') {
      if (value) historyObject.fileHash = String(value).toLowerCase();
      return;
    } else if (column === 'visitId' || column === 'transition') {
      fields[column] = value;
      return;
    } else if (column === 'filePath' && value) {
      historyObject.filePath = value as string;
      historyObject.fileName = fileNameFromPath(value);
      return;
    } else if (COLUMN_MAP[column]) {
      fields[COLUMN_MAP[column]] = value;
    } else {
      historyObject.additionalFields[column] = value;
    }
  });

  if (historyObject.transition != null) {
    historyObject.transition = describeTransition(historyObject.transition, historyObject.browser);
  }

  if (historyObject.eventType === 'Download') {
    const pathValue = historyObject.filePath || historyObject.eventEntity;
    const name = historyObject.fileName || fileNameFromPath(pathValue);
    if (name) {
      historyObject.fileName = name;
      historyObject.filePath = pathValue;
      historyObject.title = name;
    }
  }

  const extensionName = String(historyObject.fileName || historyObject.filePath || '');
  const extensionDot = extensionName.lastIndexOf('.');
  historyObject.ext = extensionDot > 0 ? extensionName.slice(extensionDot + 1).toLowerCase() : '';

  return historyObject as TransformedRow;
};
