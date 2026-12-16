import { type Annotation, markKeys } from './annotations';
import { getAnnotationState, replaceAnnotations } from './annotations-store';
import db from './db';
import { downloadBlob } from './export';
import { queryHistory } from './history-client';
import { getIocState, saveIocs } from './ioc/store';
import type { IocSet } from './ioc/parse';
import { MAX_PROFILES, type ProfileMeta, profilesOf, uniqueName } from './profiles';
import { type EventTypeCount, type StoredSummary, summaryFiles } from './upload-summary';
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

const unionIocs = (left: IocSet, right: IocSet): IocSet => ({
  domains: [...new Set([...left.domains, ...right.domains])],
  ips: [...new Set([...left.ips, ...right.ips])],
  urls: [...new Set([...left.urls, ...right.urls])],
  hashes: [...new Set([...left.hashes, ...right.hashes])],
});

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

async function applyInvestigation(
  investigation: Investigation,
  restored: number,
  combineIocs = false,
): Promise<OpenResult> {
  const merged = mergeAnnotations(getAnnotationState().items, investigation.annotations);
  await replaceAnnotations(merged);
  if (investigation.iocs) {
    const current = getIocState();
    await saveIocs(
      combineIocs && current.total > 0
        ? { name: current.name, iocs: unionIocs(current.iocs, investigation.iocs.iocs) }
        : investigation.iocs,
    );
  }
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

export interface SessionSource {
  blob: Blob;
  id?: string;
  // Becomes the profile's name when the session holds one profile.
  name: string;
}

interface RestoreOptions {
  // Join what is open instead of replacing it.
  add?: boolean;
  onProgress?: (rows: number, total: number) => void;
}

const clearStores = () => Promise.all([db.history.clear(), db.summary.clear(), db.index.clear()]);

async function highestId() {
  const column = (await db.index.get('col:ids'))?.data as Uint32Array | undefined;
  let highest = 0;
  if (column) for (let i = 0; i < column.length; i += 1) if (column[i] > highest) highest = column[i];
  return highest || (await db.history.orderBy(':id').last())?.id || 0;
}

function mergeTypes(lists: (EventTypeCount[] | undefined)[]) {
  const counts = new Map<string, number>();
  for (const list of lists) for (const { type, count } of list ?? []) counts.set(type, (counts.get(type) ?? 0) + count);
  return [...counts].map(([type, count]) => ({ type, count })).sort((x, y) => y.count - x.count);
}

// One or several saved sessions as one history. Each session's profile gets its own code, rows are
// tagged with it, and ids are shifted so they never meet. Notes join, indicators are combined.
export async function restoreSessions(
  sources: SessionSource[],
  { add = false, onProgress }: RestoreOptions = {},
): Promise<OpenResult> {
  const decoded: Awaited<ReturnType<typeof decodeSession>>[] = [];
  const parsedAll: Investigation[] = [];
  try {
    for (const source of sources) {
      const one = await decodeSession(source.blob.stream());
      const parsed = parseInvestigation(JSON.stringify(one.header.investigation));
      if (!parsed.ok) return parsed;
      decoded.push(one);
      parsedAll.push(parsed.investigation);
    }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : 'This file could not be read.' };
  }

  const base = add ? await db.summary.get('current') : null;
  const known: ProfileMeta[] = base?.total ? profilesOf(base) : [];
  const incoming = decoded.reduce((sum, one) => sum + (one.header.rows ? (one.header.summary?.profiles?.length ?? 1) : 0), 0);
  if (known.length + incoming > MAX_PROFILES) {
    return { ok: false, error: `Up to ${MAX_PROFILES} profiles can be open at once. Remove one first.` };
  }
  const total = decoded.reduce((sum, one) => sum + one.header.rows, 0);
  const startAt = known.length ? await highestId() : 0;
  // A session saved without its history only brings notes and indicators, and leaves what is open alone.
  if (total) {
    if (!add) await clearStores();
    else await db.index.clear();
  }

  const profiles = [...known];
  const summaries: StoredSummary[] = base?.total ? [base] : [];
  const names: (string | null | undefined)[] = base?.total ? [base.fileName] : [];
  let written = 0;
  let offset = startAt;
  try {
    for (const [at, one] of decoded.entries()) {
      const { header, rows } = one;
      if (!header.rows) continue;
      const own = header.summary?.profiles?.length ? header.summary.profiles : null;
      const first = profiles.length;
      let top = 0;
      for await (const batch of rows) {
        for (const row of batch) {
          const code = first + (row.profile ?? 0);
          row.id = (row.id ?? 0) + offset;
          top = Math.max(top, row.id);
          if (code) row.profile = code;
          else delete row.profile;
        }
        await db.history.bulkAdd(batch);
        written += batch.length;
        onProgress?.(written, total);
      }
      offset = Math.max(offset, top);
      const browser = header.summary?.browser;
      const fileName = header.summary?.fileName ?? null;
      if (own) {
        for (const profile of own) {
          profiles.push({ ...profile, name: profile.removed ? profile.name : uniqueName(profile.name, profiles.map((item) => item.name)) });
        }
      } else {
        profiles.push({
          name: uniqueName(sources[at].name || profilesOf(header.summary)[0].name, profiles.map((item) => item.name)),
          browser,
          fileName,
          total: header.rows,
          ...(sources[at].id && { sessionId: sources[at].id }),
        });
      }
      if (header.summary) summaries.push(header.summary);
      names.push(fileName);
    }
  } catch (error) {
    if (add) await db.history.where(':id').above(startAt).delete();
    else await clearStores();
    console.error(error);
    return { ok: false, error: 'This file ended early or is damaged. Nothing was restored.' };
  }

  if (written) {
    const earliest = summaries.map((item) => item.earliest).filter((value): value is number => value != null);
    const latest = summaries.map((item) => item.latest).filter((value): value is number => value != null);
    const combined: StoredSummary = {
      browser: summaries[0]?.browser ?? null,
      earliest: earliest.length ? Math.min(...earliest) : null,
      latest: latest.length ? Math.max(...latest) : null,
      eventTypes: mergeTypes(summaries.map((item) => item.eventTypes)),
      fileName: names.filter(Boolean).join(' + ') || null,
      files: summaries.flatMap((item) => summaryFiles(item)),
      profiles,
      ...(profiles.length === 1 && summaries[0]?.profile ? { profile: summaries[0].profile } : {}),
      total: (base?.total ?? 0) + written,
      stamp: `restore-${Date.now()}`,
    };
    await db.summary.put({ id: 'current', ...combined });
  }

  const results: Extract<OpenResult, { ok: true }>[] = [];
  for (const [at, investigation] of parsedAll.entries()) {
    const applied = await applyInvestigation(investigation, at === 0 ? written : 0, at > 0 || add);
    if (!applied.ok) return applied;
    results.push(applied);
  }
  const [firstResult] = results;
  if (!firstResult) return { ok: false, error: 'Nothing to open.' };
  return {
    ...firstResult,
    notes: results.reduce((sum, item) => sum + item.notes, 0),
    iocs: results.reduce((sum, item) => sum + item.iocs, 0),
    matched: results[results.length - 1].matched,
    restored: written,
  };
}

export function restoreSession(file: Blob, onProgress?: (rows: number, total: number) => void, name = '') {
  return restoreSessions([{ blob: file, name }], { onProgress });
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
