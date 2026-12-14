import psl from 'psl';
import { CHROME_EPOCH_OFFSET } from '../constants/browser';
import { type TransformedRow, createTransformCache, transformRow } from './processing';
import type { ParseOptions } from './types';

interface BookmarkNode {
  type?: string;
  name?: string;
  url?: string;
  date_added?: string | number;
  date_last_used?: string | number;
  guid?: string;
  children?: BookmarkNode[];
}

export interface BookmarksData {
  roots?: Record<string, BookmarkNode | string | number | undefined>;
  version?: number;
}

const COLUMNS = [
  'lastVisitTime',
  'url',
  'title',
  'eventEntity',
  'eventEntityType',
  'eventType',
  'browser',
  'folder',
];

const ROOT_LABELS: Record<string, string> = {
  bookmark_bar: 'Bookmarks bar',
  other: 'Other bookmarks',
  synced: 'Mobile bookmarks',
};

const MAX_DEPTH = 40;

export function isBookmarksJson(data: BookmarksData | null | undefined): boolean {
  return Boolean(data && typeof data.roots === 'object' && data.roots && 'bookmark_bar' in data.roots);
}

export const chromeMicrosToMs = (micros: number) => (micros - CHROME_EPOCH_OFFSET) / 1000;

function micros(value: unknown) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : 0;
}

function* walk(node: BookmarkNode, trail: string[], depth: number): Generator<[BookmarkNode, string]> {
  if (!node || typeof node !== 'object' || depth > MAX_DEPTH) return;
  if (node.type === 'url' || (node.url && !node.children)) {
    yield [node, trail.join(' / ')];
    return;
  }
  const next = node.name ? [...trail, node.name] : trail;
  for (const child of node.children ?? []) yield* walk(child, next, depth + 1);
}

// Chromium Bookmarks is a JSON tree. Each saved page becomes one Bookmark row
// at the time it was added, with the folder it sits in.
export function bookmarkRows(data: BookmarksData, options: ParseOptions = {}): TransformedRow[] {
  const cache = createTransformCache();
  const rows: TransformedRow[] = [];
  for (const [key, root] of Object.entries(data.roots ?? {})) {
    if (!root || typeof root !== 'object') continue;
    // The root is named by its key, so the walk starts above it.
    const label = ROOT_LABELS[key] || root.name || key;
    for (const [node, folder] of walk({ ...root, name: label }, [], 0)) {
      if (!node.url) continue;
      const added = micros(node.date_added);
      const used = micros(node.date_last_used);
      const row = transformRow(
        [
          added,
          node.url,
          node.name || node.url,
          node.name || node.url,
          'Bookmark Name',
          'Bookmark',
          options.browser || 'Chromium',
          folder,
        ],
        COLUMNS,
        { psl, cache },
      );
      if (!added) row.visitTime = 0;
      if (used) row.additionalFields.lastUsed = new Date(chromeMicrosToMs(used)).toISOString().slice(0, 19).replace('T', ' ');
      rows.push(row);
    }
  }
  return rows;
}
