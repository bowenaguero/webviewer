import type { HistoryRow } from '../types';
import type { ProfileInfo } from '../profile/info';
import { type BookmarksData, bookmarkRows, isBookmarksJson } from './bookmarks';
import { type ExtensionData, extensionRows, isExtensionJson } from './extensions';
import { type PreferencesData, isPreferencesJson, preferencesInfo, preferencesRows } from './preferences';
import type { ParseOptions } from './types';

export interface JsonSource {
  rows: HistoryRow[];
  info: ProfileInfo;
}

export const hasJsonRows = (data: unknown) => {
  const value = data as ExtensionData & BookmarksData & PreferencesData;
  return isExtensionJson(value) || isBookmarksJson(value) || isPreferencesJson(value);
};

// One JSON file can say several things: Secure Preferences lists extensions and
// Preferences lists site permissions plus the profile's facts.
export function readJsonSource(data: unknown, options: ParseOptions = {}): JsonSource {
  const value = data as ExtensionData & BookmarksData & PreferencesData;
  const rows: HistoryRow[] = [];
  let info: ProfileInfo = {};

  if (isBookmarksJson(value)) rows.push(...bookmarkRows(value, options));
  if (isExtensionJson(value)) rows.push(...extensionRows(value, options));
  if (isPreferencesJson(value)) {
    rows.push(...preferencesRows(value, options));
    info = preferencesInfo(value);
  }

  // Firefox times.json: { "created": 1700000000000, "firstUse": ... }
  const created = Number((value as { created?: unknown }).created);
  if (!rows.length && Number.isFinite(created) && created > 1e11) info = { ...info, created };
  return { rows, info };
}

// Plain-text profile files: Chromium "Last Version" and Firefox compatibility.ini.
export function readTextInfo(name: string, text: string): ProfileInfo {
  const lower = name.toLowerCase();
  if (lower === 'last version') {
    const version = text.trim().split(/\s+/)[0];
    return /^\d+(\.\d+)+$/.test(version) ? { version } : {};
  }
  if (lower === 'compatibility.ini') {
    const match = text.match(/^LastVersion=(\d+(?:\.\d+)*)/m);
    return match ? { version: match[1] } : {};
  }
  return {};
}
