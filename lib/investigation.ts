import {
  type Annotation,
  MAX_NOTE_CHARS,
  normalizeTag,
  snapshotOf,
} from './annotations';
import type { IocSet } from './ioc/parse';
import type { StoredSummary } from './upload-summary';

// Kept as 'webviewer-investigation' so files saved before the rename still open.
export const INVESTIGATION_FORMAT = 'webviewer-investigation';
export const INVESTIGATION_VERSION = 1;
const MAX_ANNOTATIONS = 50000;
const MAX_IOCS = 500000;

export interface InvestigationSource {
  fileName: string | null;
  browser: string | null;
  total: number | null;
  earliest: number | null;
  latest: number | null;
}

export interface Investigation {
  format: typeof INVESTIGATION_FORMAT;
  version: number;
  savedAt: string;
  source: InvestigationSource;
  view: string;
  iocs: { name: string; iocs: IocSet } | null;
  annotations: Annotation[];
}

export type ParsedInvestigation = { ok: true; investigation: Investigation } | { ok: false; error: string };

const text = (value: unknown, max = 4000) => (typeof value === 'string' ? value.slice(0, max) : '');
const numberOrNull = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? value : null);

function stringList(value: unknown) {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
}

function cleanAnnotation(value: unknown): Annotation | null {
  if (!value || typeof value !== 'object') return null;
  const raw = value as Record<string, unknown>;
  const key = text(raw.key, 8000);
  const snapshot = raw.snapshot && typeof raw.snapshot === 'object' ? (raw.snapshot as Record<string, unknown>) : null;
  const visitTime = numberOrNull(snapshot?.visitTime);
  if (!key || !snapshot || visitTime == null) return null;
  const tags = [...new Set(stringList(raw.tags).map(normalizeTag).filter(Boolean))];
  const clean: Annotation = {
    key,
    pinned: raw.pinned === true,
    tags,
    note: text(raw.note, MAX_NOTE_CHARS),
    updatedAt: numberOrNull(raw.updatedAt) ?? 0,
    snapshot: {
      ...snapshotOf({}),
      eventType: text(snapshot.eventType, 200),
      visitTime,
      url: text(snapshot.url, 8000),
      title: text(snapshot.title, 2000),
      domain: text(snapshot.domain, 500),
      eventEntity: text(snapshot.eventEntity, 8000),
      fileName: text(snapshot.fileName, 1000),
    },
  };
  return clean.pinned || tags.length || clean.note.trim() ? clean : null;
}

function cleanIocs(value: unknown): Investigation['iocs'] {
  if (!value || typeof value !== 'object') return null;
  const raw = value as { name?: unknown; iocs?: Record<string, unknown> };
  if (!raw.iocs || typeof raw.iocs !== 'object') return null;
  const iocs: IocSet = {
    domains: stringList(raw.iocs.domains),
    ips: stringList(raw.iocs.ips),
    urls: stringList(raw.iocs.urls),
    hashes: stringList(raw.iocs.hashes),
  };
  const total = iocs.domains.length + iocs.ips.length + iocs.urls.length + iocs.hashes.length;
  if (!total || total > MAX_IOCS) return null;
  return { name: text(raw.name, 200), iocs };
}

// The part of the address bar worth saving: filters and sort, not the page.
function cleanView(value: unknown) {
  const params = new URLSearchParams(text(value, 4000).replace(/^\?/, ''));
  params.delete('page');
  return params.toString();
}

export function buildInvestigation({
  annotations,
  iocs,
  view,
  summary,
  now = new Date(),
}: {
  annotations: Annotation[];
  iocs: { name: string; iocs: IocSet } | null;
  view: string;
  summary: StoredSummary | null;
  now?: Date;
}): Investigation {
  return {
    format: INVESTIGATION_FORMAT,
    version: INVESTIGATION_VERSION,
    savedAt: now.toISOString(),
    source: {
      fileName: summary?.fileName ?? null,
      browser: summary?.browser ?? null,
      total: summary?.total ?? null,
      earliest: summary?.earliest ?? null,
      latest: summary?.latest ?? null,
    },
    view: cleanView(view),
    iocs,
    annotations,
  };
}

export function parseInvestigation(contents: string): ParsedInvestigation {
  let raw: unknown;
  try {
    raw = JSON.parse(contents);
  } catch {
    return { ok: false, error: 'This file is not valid JSON.' };
  }
  const data = raw as Record<string, unknown> | null;
  if (!data || typeof data !== 'object' || data.format !== INVESTIGATION_FORMAT) {
    return { ok: false, error: 'This is not a saved investigation.' };
  }
  if (typeof data.version !== 'number' || data.version > INVESTIGATION_VERSION) {
    return { ok: false, error: 'This investigation was saved by a newer version of Backtrack.' };
  }
  const list = Array.isArray(data.annotations) ? data.annotations.slice(0, MAX_ANNOTATIONS) : [];
  const annotations = list.map(cleanAnnotation).filter((item): item is Annotation => item !== null);
  const source = (data.source && typeof data.source === 'object' ? data.source : {}) as Record<string, unknown>;
  return {
    ok: true,
    investigation: {
      format: INVESTIGATION_FORMAT,
      version: INVESTIGATION_VERSION,
      savedAt: text(data.savedAt, 40),
      source: {
        fileName: text(source.fileName, 500) || null,
        browser: text(source.browser, 100) || null,
        total: numberOrNull(source.total),
        earliest: numberOrNull(source.earliest),
        latest: numberOrNull(source.latest),
      },
      view: cleanView(data.view),
      iocs: cleanIocs(data.iocs),
      annotations,
    },
  };
}

// Merge loaded notes into the current ones. The newer edit wins; tags and pins are
// never lost, so loading an older save can't undo work done since.
export function mergeAnnotations(current: Annotation[], loaded: Annotation[]) {
  const merged = new Map(current.map((item) => [item.key, item]));
  for (const item of loaded) {
    const existing = merged.get(item.key);
    if (!existing) {
      merged.set(item.key, item);
      continue;
    }
    const [older, newer] = existing.updatedAt > item.updatedAt ? [item, existing] : [existing, item];
    merged.set(item.key, {
      ...newer,
      pinned: newer.pinned || older.pinned,
      tags: [...new Set([...newer.tags, ...older.tags])],
      note: newer.note.trim() ? newer.note : older.note,
    });
  }
  return [...merged.values()];
}

export function investigationFileName(now = new Date()) {
  return `investigation-${now.toISOString().slice(0, 10)}.json`;
}

export function sessionFileName(now = new Date()) {
  return `investigation-${now.toISOString().slice(0, 10)}.wvi`;
}

// A quick look at the start of a file, before choosing between the history parser
// and the investigation reader.
export function looksLikeInvestigation(head: string) {
  return new RegExp(`"format"\\s*:\\s*"${INVESTIGATION_FORMAT}"`).test(head);
}
