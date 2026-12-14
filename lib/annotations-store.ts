import db from './db';
import {
  type AnnotatedRow,
  type Annotation,
  type AnnotationPatch,
  annotationKeys,
  applyPatch,
  findingsMarkdown,
  isEmptyAnnotation,
} from './annotations';
import { downloadTextFile } from './export';
import type { TimeZoneMode } from './types';

const listeners = new Set<() => void>();

export interface AnnotationState {
  ready: boolean;
  version: number;
  items: Annotation[];
}

let byKey = new Map<string, Annotation>();
let state: AnnotationState = { ready: false, version: 0, items: [] };

function publish(next: Map<string, Annotation>, ready = true) {
  byKey = next;
  state = { ready, version: state.version + 1, items: [...next.values()] };
  listeners.forEach((listener) => listener());
}

export function subscribeAnnotations(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getAnnotationState() {
  return state;
}

export function getAnnotation(key: string) {
  return byKey.get(key);
}

export function findAnnotation(row: AnnotatedRow) {
  for (const key of annotationKeys(row)) {
    const found = byKey.get(key);
    if (found) return found;
  }
  return undefined;
}

export async function loadStoredAnnotations() {
  if (state.ready) return;
  try {
    const records = await db.annotations.toArray();
    publish(new Map(records.map((record) => [record.key, record])));
  } catch {
    publish(new Map());
  }
}

export async function annotateRow(row: AnnotatedRow, patch: AnnotationPatch) {
  const next = applyPatch(findAnnotation(row), row, patch, Date.now());
  const key = next.key;
  const map = new Map(byKey);
  if (isEmptyAnnotation(next)) {
    map.delete(key);
    publish(map);
    await db.annotations.delete(key);
    return;
  }
  map.set(key, next);
  publish(map);
  await db.annotations.put(next);
}

export async function clearAnnotations() {
  publish(new Map());
  await db.annotations.clear();
}

export function downloadFindings(zone: TimeZoneMode) {
  const stamp = new Date().toISOString().slice(0, 10);
  downloadTextFile(`findings-${stamp}.md`, findingsMarkdown(state.items, zone), 'text/markdown');
}

export async function replaceAnnotations(items: Annotation[]) {
  const map = new Map(items.map((item) => [item.key, item]));
  publish(map);
  await db.transaction('rw', db.annotations, async () => {
    await db.annotations.clear();
    await db.annotations.bulkPut(items);
  });
}
