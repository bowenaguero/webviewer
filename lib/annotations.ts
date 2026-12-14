import { formatTimestamp } from './time';
import type { TimeZoneMode } from './types';

export const SUGGESTED_TAGS = ['suspect', 'benign', 'pivot', 'follow up'] as const;
export const MAX_NOTE_CHARS = 5000;
export const MAX_TAG_CHARS = 40;

export interface AnnotationSnapshot {
  eventType: string;
  visitTime: number;
  url: string;
  title: string;
  domain: string;
  eventEntity: string;
  fileName: string;
}

export interface Annotation {
  key: string;
  pinned: boolean;
  tags: string[];
  note: string;
  updatedAt: number;
  snapshot: AnnotationSnapshot;
}

export type AnnotationPatch = Partial<Pick<Annotation, 'pinned' | 'tags' | 'note'>>;

export interface AnnotatedRow {
  eventType?: string;
  visitTime?: number;
  url?: string;
  title?: string;
  domain?: string;
  eventEntity?: string;
  fileName?: string;
}

type KeyRow = AnnotatedRow;

// What a row is, apart from where it sits in this import. Row ids change on every
// import, so notes follow the event itself and survive loading the same file again.
export function annotationIdentity(row: Pick<KeyRow, 'url' | 'eventEntity' | 'fileName'>) {
  return row.url || row.eventEntity || row.fileName || '';
}

export function annotationKey(row: KeyRow) {
  return `${row.eventType || ''}|${row.visitTime ?? 0}|${annotationIdentity(row)}`;
}

// Notes made before Search became a type sit under the type the row had then.
const LEGACY_TYPES: Record<string, string[]> = { Search: ['Visit', 'Keyword'] };

export function annotationKeys(row: KeyRow) {
  const keys = [annotationKey(row)];
  for (const type of LEGACY_TYPES[row.eventType || ''] || []) keys.push(annotationKey({ ...row, eventType: type }));
  return keys;
}

export function keyTypeMatches(rowType: string, keyType: string) {
  return rowType === keyType || Boolean(LEGACY_TYPES[rowType]?.includes(keyType));
}

export function parseAnnotationKey(key: string) {
  const first = key.indexOf('|');
  const second = key.indexOf('|', first + 1);
  if (first < 0 || second < 0) return null;
  const time = Number(key.slice(first + 1, second));
  if (!Number.isFinite(time)) return null;
  return { type: key.slice(0, first), time, identity: key.slice(second + 1) };
}

export function snapshotOf(row: AnnotatedRow): AnnotationSnapshot {
  return {
    eventType: row.eventType || '',
    visitTime: row.visitTime ?? 0,
    url: row.url || '',
    title: row.title || '',
    domain: row.domain || '',
    eventEntity: row.eventEntity || '',
    fileName: row.fileName || '',
  };
}

export function normalizeTag(tag: string) {
  return tag.replace(/[\s,]+/g, ' ').trim().toLowerCase().slice(0, MAX_TAG_CHARS);
}

export function addTag(tags: string[], tag: string) {
  const next = normalizeTag(tag);
  return !next || tags.includes(next) ? tags : [...tags, next];
}

export function isEmptyAnnotation(annotation: Pick<Annotation, 'pinned' | 'tags' | 'note'>) {
  return !annotation.pinned && annotation.tags.length === 0 && annotation.note.trim() === '';
}

export function applyPatch(current: Annotation | undefined, row: AnnotatedRow, patch: AnnotationPatch, now: number): Annotation {
  return {
    key: current?.key ?? annotationKey(row),
    pinned: patch.pinned ?? current?.pinned ?? false,
    tags: patch.tags ?? current?.tags ?? [],
    note: (patch.note ?? current?.note ?? '').slice(0, MAX_NOTE_CHARS),
    updatedAt: now,
    snapshot: current?.snapshot ?? snapshotOf(row),
  };
}

// URL value of the "Notes" filter: `pinned`, `any`, or `tag:<name>`.
export function parseMark(value: string | null | undefined) {
  if (value === 'pinned' || value === 'any') return value;
  if (value?.startsWith('tag:') && normalizeTag(value.slice(4))) return `tag:${normalizeTag(value.slice(4))}`;
  return '';
}

export function markLabel(mark: string) {
  if (mark === 'pinned') return 'Pinned only';
  if (mark === 'any') return 'With notes or tags';
  if (mark.startsWith('tag:')) return `Tagged ${mark.slice(4)}`;
  return '';
}

export function markKeys(annotations: Annotation[], mark: string) {
  const matches = (annotation: Annotation) => {
    if (mark === 'pinned') return annotation.pinned;
    if (mark.startsWith('tag:')) return annotation.tags.includes(mark.slice(4));
    return true;
  };
  return annotations.filter(matches).map((annotation) => annotation.key);
}

export function tagCounts(annotations: Annotation[]) {
  const counts = new Map<string, number>();
  for (const annotation of annotations) {
    for (const tag of annotation.tags) counts.set(tag, (counts.get(tag) || 0) + 1);
  }
  return [...counts].map(([tag, count]) => ({ tag, count })).sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
}

function fence(value: string) {
  return value.replace(/`/g, '′');
}

function line(value: string) {
  return value.replace(/\s+/g, ' ').trim();
}

function entryLines(annotation: Annotation, zone: TimeZoneMode) {
  const { snapshot } = annotation;
  const target = annotationIdentity(snapshot);
  const out = [`- **${formatTimestamp(snapshot.visitTime, zone)}** · ${snapshot.eventType || 'Event'}${annotation.pinned ? ' · pinned' : ''}`];
  if (target) out.push(`  - \`${fence(line(target))}\``);
  if (snapshot.title && snapshot.title !== target) out.push(`  - ${line(snapshot.title)}`);
  if (snapshot.domain) out.push(`  - Host: \`${fence(snapshot.domain)}\``);
  if (annotation.note.trim()) {
    for (const part of annotation.note.trim().split(/\r?\n/)) out.push(`  > ${part}`);
  }
  return out;
}

// A findings report grouped by tag. A row with several tags appears under each.
export function findingsMarkdown(annotations: Annotation[], zone: TimeZoneMode = 'utc', generated = new Date()) {
  const sorted = [...annotations].sort((a, b) => a.snapshot.visitTime - b.snapshot.visitTime);
  const lines = [
    '# Findings',
    '',
    `Generated ${generated.toISOString()} · ${sorted.length} ${sorted.length === 1 ? 'item' : 'items'} · times in ${zone === 'utc' ? 'UTC' : 'local time'}`,
    '',
  ];
  const sections = new Map<string, Annotation[]>();
  for (const annotation of sorted) {
    const tags = annotation.tags.length ? annotation.tags : [annotation.pinned ? 'pinned' : 'untagged'];
    for (const tag of tags) sections.set(tag, [...(sections.get(tag) || []), annotation]);
  }
  const names = [...sections.keys()].sort((a, b) => (sections.get(b)!.length - sections.get(a)!.length) || a.localeCompare(b));
  for (const name of names) {
    lines.push(`## ${name} (${sections.get(name)!.length})`, '');
    for (const annotation of sections.get(name)!) lines.push(...entryLines(annotation, zone));
    lines.push('');
  }
  return `${lines.join('\n').trimEnd()}\n`;
}
