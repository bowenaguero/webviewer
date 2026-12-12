import { type Annotation, markKeys } from './annotations';
import {
  getAnnotationState,
  replaceAnnotations,
} from './annotations-store';
import db from './db';
import { downloadTextFile } from './export';
import { queryHistory } from './history-client';
import { getIocState, saveIocs } from './ioc/store';
import {
  buildInvestigation,
  investigationFileName,
  mergeAnnotations,
  parseInvestigation,
} from './investigation';

const MAX_FILE_BYTES = 100 * 1024 * 1024;

export async function saveInvestigation() {
  const ioc = getIocState();
  const summary = (await db.summary.get('current')) ?? null;
  const investigation = buildInvestigation({
    annotations: getAnnotationState().items,
    iocs: ioc.total > 0 ? { name: ioc.name, iocs: ioc.iocs } : null,
    view: window.location.search,
    summary,
  });
  downloadTextFile(investigationFileName(), JSON.stringify(investigation, null, 2), 'application/json');
  return { notes: investigation.annotations.length, iocs: ioc.total };
}

export type OpenResult =
  | { ok: false; error: string }
  | {
      ok: true;
      notes: number;
      iocs: number;
      matched: number | null;
      sourceFile: string | null;
      view: string;
    };

// Matching needs a loaded file; without one the notes are kept and waiting.
async function matchedNotes(items: Annotation[]) {
  const summary = await db.summary.get('current');
  if (!summary?.total) return null;
  const { matched } = await queryHistory<{ matched: string[] }>({ mode: 'marks', marks: markKeys(items, 'any') });
  return matched.length;
}

export async function openInvestigation(file: File): Promise<OpenResult> {
  if (file.size > MAX_FILE_BYTES) return { ok: false, error: 'This file is too large to be a saved investigation.' };
  const parsed = parseInvestigation(await file.text());
  if (!parsed.ok) return parsed;
  const { investigation } = parsed;
  const merged = mergeAnnotations(getAnnotationState().items, investigation.annotations);
  await replaceAnnotations(merged);
  if (investigation.iocs) await saveIocs(investigation.iocs);
  const matched = await matchedNotes(investigation.annotations).catch(() => null);
  return {
    ok: true,
    notes: investigation.annotations.length,
    iocs: investigation.iocs ? investigation.iocs.iocs.domains.length + investigation.iocs.iocs.ips.length + investigation.iocs.iocs.urls.length + investigation.iocs.iocs.hashes.length : 0,
    matched,
    sourceFile: investigation.source.fileName,
    view: investigation.view,
  };
}

export function describeOpened(result: Extract<OpenResult, { ok: true }>) {
  const parts = [
    `${result.notes} ${result.notes === 1 ? 'note' : 'notes'}`,
    ...(result.iocs ? [`${result.iocs} ${result.iocs === 1 ? 'indicator' : 'indicators'}`] : []),
  ];
  const base = `Loaded ${parts.join(' and ')}`;
  if (result.matched == null || !result.notes) return base;
  return `${base}. ${result.matched} of ${result.notes} match events in this file.`;
}
