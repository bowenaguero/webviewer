import { type Annotation, markKeys } from './annotations';
import { getAnnotationState, replaceAnnotations } from './annotations-store';
import db from './db';
import { downloadBlob } from './export';
import { queryHistory } from './history-client';
import { getIocState, saveIocs } from './ioc/store';
import {
  type Investigation,
  buildInvestigation,
  mergeAnnotations,
  parseInvestigation,
  sessionFileName,
} from './investigation';
import {
  SESSION_BATCH,
  decodeSession,
  encodeSession,
  isGzipHeader,
  readAll,
} from './session-file';
import type { HistoryRow } from './types';
import { saveSessionBlob } from './saved-sessions';

const MAX_LIGHT_BYTES = 100 * 1024 * 1024;

export interface SaveOptions {
  includeHistory: boolean;
  onProgress?: (rows: number, total: number) => void;
  signal?: AbortSignal;
}

export interface BuiltSession {
  blob: Blob;
  notes: number;
  iocs: number;
  rows: number;
  fileName: string | null;
}

async function* storedRows(): AsyncGenerator<(HistoryRow & { id?: number })[]> {
  let after = 0;
  for (;;) {
    const batch = await db.history.where(':id').above(after).limit(SESSION_BATCH).toArray();
    if (!batch.length) return;
    yield batch;
    after = batch[batch.length - 1].id as number;
  }
}

// One gzip stream: notes, indicators, filters, and the history when asked for.
export async function buildSession({ includeHistory, onProgress, signal }: SaveOptions): Promise<BuiltSession> {
  const ioc = getIocState();
  const summary = (await db.summary.get('current')) ?? null;
  const investigation = buildInvestigation({
    annotations: getAnnotationState().items,
    iocs: ioc.total > 0 ? { name: ioc.name, iocs: ioc.iocs } : null,
    view: window.location.search,
    summary,
  });
  const rows = includeHistory && summary?.total ? summary.total : 0;
  const stream = encodeSession(
    { investigation, rows, summary },
    rows ? storedRows() : (async function* (): AsyncGenerator<never[]> {})(),
    (done) => onProgress?.(done, rows),
    signal,
  );
  return {
    blob: await readAll(stream),
    notes: investigation.annotations.length,
    iocs: ioc.total,
    rows,
    fileName: summary?.fileName ?? null,
  };
}

export async function saveToBrowser(name: string, options: SaveOptions) {
  const built = await buildSession(options);
  const saved = await saveSessionBlob({ name, ...built });
  return { ...built, saved };
}

export async function saveToFile(options: SaveOptions) {
  const built = await buildSession(options);
  const fileName = sessionFileName();
  downloadBlob(fileName, built.blob);
  return { ...built, downloadName: fileName };
}

export type OpenResult =
  | { ok: false; error: string }
  | {
      ok: true;
      notes: number;
      iocs: number;
      matched: number | null;
      restored: number;
      view: string;
    };

// Matching needs a loaded file; without one the notes are kept and waiting.
async function matchedNotes(items: Annotation[]) {
  const summary = await db.summary.get('current');
  if (!summary?.total) return null;
  const { matched } = await queryHistory<{ matched: string[] }>({ mode: 'marks', marks: markKeys(items, 'any') });
  return matched.length;
}

async function applyInvestigation(investigation: Investigation, restored: number): Promise<OpenResult> {
  const merged = mergeAnnotations(getAnnotationState().items, investigation.annotations);
  await replaceAnnotations(merged);
  if (investigation.iocs) await saveIocs(investigation.iocs);
  const matched = await matchedNotes(investigation.annotations).catch(() => null);
  const set = investigation.iocs?.iocs;
  return {
    ok: true,
    notes: investigation.annotations.length,
    iocs: set ? set.domains.length + set.ips.length + set.urls.length + set.hashes.length : 0,
    matched,
    restored,
    view: investigation.view,
  };
}

export async function fileKind(file: Blob): Promise<'session' | 'light'> {
  const head = new Uint8Array(await file.slice(0, 2).arrayBuffer());
  return isGzipHeader(head) ? 'session' : 'light';
}

export interface SessionPeek {
  rows: number;
  notes: number;
  fileName: string | null;
}

// Reads only the first line, so a confirmation can say what is inside.
export async function peekSession(file: Blob): Promise<SessionPeek> {
  const { header } = await decodeSession(file.stream());
  return { rows: header.rows, notes: header.investigation.annotations.length, fileName: header.investigation.source.fileName };
}

export async function openLightInvestigation(file: Blob): Promise<OpenResult> {
  if (file.size > MAX_LIGHT_BYTES) return { ok: false, error: 'This file is too large to be a saved investigation.' };
  const parsed = parseInvestigation(await file.text());
  if (!parsed.ok) return parsed;
  return applyInvestigation(parsed.investigation, 0);
}

export async function restoreSession(
  file: Blob,
  onProgress?: (rows: number, total: number) => void,
): Promise<OpenResult> {
  let decoded: Awaited<ReturnType<typeof decodeSession>>;
  try {
    decoded = await decodeSession(file.stream());
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'This file could not be read.' };
  }
  const { header, rows } = decoded;
  const parsed = parseInvestigation(JSON.stringify(header.investigation));
  if (!parsed.ok) return parsed;
  // A session saved without its history only brings back notes, indicators and filters.
  if (!header.rows) return applyInvestigation(parsed.investigation, 0);
  await Promise.all([db.history.clear(), db.summary.clear(), db.index.clear()]);
  let written = 0;
  try {
    for await (const batch of rows) {
      await db.history.bulkAdd(batch);
      written += batch.length;
      onProgress?.(written, header.rows);
    }
  } catch (error) {
    await Promise.all([db.history.clear(), db.summary.clear(), db.index.clear()]);
    console.error(error);
    return { ok: false, error: 'This file ended early or is damaged. Nothing was restored.' };
  }
  await db.summary.put({
    id: 'current',
    ...(header.summary ?? {}),
    total: written,
    stamp: `restore-${Date.now()}`,
  });
  return applyInvestigation(parsed.investigation, written);
}

export async function openInvestigation(file: Blob): Promise<OpenResult> {
  return (await fileKind(file)) === 'session' ? restoreSession(file) : openLightInvestigation(file);
}

export function describeOpened(result: Extract<OpenResult, { ok: true }>) {
  const parts = [
    ...(result.restored ? [`${result.restored.toLocaleString()} events`] : []),
    `${result.notes} ${result.notes === 1 ? 'note' : 'notes'}`,
    ...(result.iocs ? [`${result.iocs} ${result.iocs === 1 ? 'indicator' : 'indicators'}`] : []),
  ];
  const base = `Loaded ${parts.join(', ')}`;
  if (result.restored || result.matched == null || !result.notes) return base;
  return `${base}. ${result.matched} of ${result.notes} match events in this file.`;
}
