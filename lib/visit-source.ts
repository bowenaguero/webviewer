// Where a visit was made: this device, or synced, added by an extension, or imported. Chromium
// writes the source in its visit_source table. The index keeps it as one byte per row so a filter
// scans a column instead of reading rows.

export const SOURCE_KINDS = ['device', 'synced', 'extension', 'imported'] as const;
export type SourceKind = (typeof SOURCE_KINDS)[number];

// What the parser writes for each kind. A tag and a note read the same names.
const SOURCE_NAMES: Record<SourceKind, string> = {
  device: 'This device',
  synced: 'Synced',
  extension: 'Extension',
  imported: 'Imported',
};

export const SOURCE_LABELS: Record<SourceKind, string> = SOURCE_NAMES;

export const THIS_DEVICE_NOTE = 'Visits made on this device have no tag.';

export function sourceDetail(source: string) {
  if (source === 'This device') {
    return 'Browsed on this computer. Chromium writes no source for these visits, so they have no tag.';
  }
  if (source === 'Synced') {
    return 'Copied from another device signed in to the same account. It was not browsed on this computer, so the time is from that device.';
  }
  if (source === 'Extension') {
    return 'Added to the history by a browser extension, so the page may not have been opened by the person.';
  }
  if (source.startsWith('Imported')) {
    const from = source.replace('Imported from ', '');
    return `Brought in when history was imported from ${from}. It was browsed there, not in this browser.`;
  }
  return 'The browser recorded a source for this visit that is not one of the known kinds.';
}

export function sourceKindOf(source: unknown): SourceKind | null {
  if (typeof source !== 'string' || !source) return null;
  if (source === 'This device') return 'device';
  if (source === 'Synced') return 'synced';
  if (source === 'Extension') return 'extension';
  if (source.startsWith('Imported')) return 'imported';
  return null;
}

// Column value: 0 when the row has no known source (not a Chromium visit, or a file with no
// visit_source table), then one code per kind.
export function sourceCode(source: unknown) {
  const kind = sourceKindOf(source);
  return kind ? SOURCE_KINDS.indexOf(kind) + 1 : 0;
}

export function sourceMask(kinds: readonly string[]) {
  let mask = 0;
  for (const kind of kinds) {
    const at = SOURCE_KINDS.indexOf(kind as SourceKind);
    if (at >= 0) mask |= 1 << (at + 1);
  }
  return mask;
}

export function parseSourceParam(raw?: string | null) {
  const kinds = (raw || '').split(',').map((part) => part.trim());
  return SOURCE_KINDS.filter((kind) => kinds.includes(kind)).join(',');
}

export interface SourceSummary {
  kinds: { kind: SourceKind; count: number }[];
}

export function summarizeSources(column: Uint8Array): SourceSummary {
  const counts = new Uint32Array(SOURCE_KINDS.length + 1);
  for (let i = 0; i < column.length; i += 1) counts[column[i]] += 1;
  return {
    kinds: SOURCE_KINDS.flatMap((kind, at) => (counts[at + 1] ? [{ kind, count: counts[at + 1] }] : [])),
  };
}
