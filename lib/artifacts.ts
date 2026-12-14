import type { EventType, HistoryRow } from './types';

interface ArtifactField {
  key: string;
  label: string;
  mono?: boolean;
  secondary?: boolean;
  flag?: boolean;
  list?: boolean;
  onlyWhenSet?: boolean;
}

export interface ArtifactDetail {
  label: string;
  value: string;
  mono: boolean;
  secondary?: boolean;
  flag?: boolean;
}

type Item = Partial<HistoryRow> | null | undefined;

const FIELD_GROUPS: Record<string, ArtifactField[]> = {
  Login: [
    { key: 'signonRealm', label: 'Saved for' },
    { key: 'timesUsed', label: 'Times used' },
    { key: 'lastUsed', label: 'Last used (UTC)', mono: true },
    { key: 'formAction', label: 'Form posts to', mono: true, secondary: true },
    { key: 'created', label: 'Saved (UTC)', mono: true, secondary: true },
    { key: 'passwordChanged', label: 'Changed (UTC)', mono: true, secondary: true },
    { key: 'neverSave', label: 'Never save', flag: true, onlyWhenSet: true },
  ],
  Cookie: [
    { key: 'lastAccessed', label: 'Last used (UTC)', mono: true },
    { key: 'expires', label: 'Expires (UTC)', mono: true },
    { key: 'sameSite', label: 'SameSite' },
    { key: 'persistent', label: 'Persistent', flag: true },
    { key: 'secure', label: 'Secure', flag: true },
    { key: 'httpOnly', label: 'HttpOnly', flag: true },
  ],
  Form: [
    { key: 'timesUsed', label: 'Times used' },
    { key: 'firstUsed', label: 'First used (UTC)', mono: true },
  ],
  Bookmark: [
    { key: 'folder', label: 'Folder' },
    { key: 'lastUsed', label: 'Last used (UTC)', mono: true },
  ],
  Setting: [
    { key: 'contentType', label: 'Setting' },
    { key: 'state', label: 'Value' },
  ],
  Extension: [
    { key: 'version', label: 'Version' },
    { key: 'status', label: 'Status' },
    { key: 'source', label: 'Installed from' },
    { key: 'permissions', label: 'Permissions', list: true, secondary: true },
    { key: 'hosts', label: 'Site access', list: true, mono: true, secondary: true },
    { key: 'updateUrl', label: 'Update URL', mono: true, secondary: true },
    { key: 'location', label: 'Folder', mono: true, secondary: true },
  ],
};

export const ARTIFACT_TYPES = Object.keys(FIELD_GROUPS) as EventType[];

export function isArtifact(item: Item) {
  return ARTIFACT_TYPES.includes(item?.eventType as EventType);
}

function formatValue(field: ArtifactField, value: unknown) {
  if (field.flag) return value ? 'Yes' : 'No';
  if (field.list) return Array.isArray(value) ? value.join(', ') : '';
  return value == null ? '' : String(value);
}

export function artifactFields(item: Item): ArtifactDetail[] {
  const extra = item?.additionalFields || {};
  const fields: ArtifactDetail[] = [];
  for (const field of FIELD_GROUPS[item?.eventType as string] || []) {
    const raw = extra[field.key];
    if (raw == null || raw === '' || (field.onlyWhenSet && !raw)) continue;
    const value = formatValue(field, raw);
    if (!value) continue;
    fields.push({
      label: field.label,
      value,
      mono: Boolean(field.mono),
      ...(field.secondary && { secondary: true }),
      ...(field.flag && { flag: Boolean(raw) }),
    });
  }
  return fields;
}

export function rowTarget(item: Item) {
  return item?.url || item?.eventEntity || '';
}

export function rowTitle(item: Item) {
  if (item?.fileName || item?.title) return item.fileName || item.title;
  if (item?.eventType === 'Login' && item.additionalFields?.neverSave) return 'Never save for this site';
  return 'Untitled';
}

const plural = (count: number, word: string) => `${count.toLocaleString()} ${word}${count === 1 ? '' : 's'}`;

function durationText(micros: number) {
  const seconds = Math.round(micros / 1e6);
  if (!(seconds >= 1)) return '';
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const rest = seconds % 60;
  if (hours) return `${hours}h ${minutes}m`;
  if (minutes) return `${minutes}m ${rest}s`;
  return `${rest}s`;
}

export interface VisitDetail {
  label: string;
  value: string;
  tier: 'main' | 'more';
}

export interface VisitSourceTag {
  // Short text for the tag in the list.
  label: string;
  title: string;
  // What the source means, for the note in the expanded row.
  detail: string;
}

export const THIS_DEVICE_NOTE = 'A visit made on this device has no tag.';

function sourceDetail(source: string) {
  if (source === 'Synced') {
    return 'Copied from another device signed in to the same account. It was not browsed on this computer, and its time comes from that device.';
  }
  if (source === 'Extension') {
    return 'Added to the history by a browser extension. The page may not have been opened by the person.';
  }
  if (source.startsWith('Imported')) {
    const from = source.replace('Imported from ', '');
    return `Brought in when history was imported from ${from}. It was browsed there, not in this browser, at the time shown.`;
  }
  return 'The browser recorded a source for this visit that is not one of the known kinds.';
}

// A visit made on this device needs no tag. Anything else says where it came from, which
// separates local browsing from a synced device, an extension, or another browser's import.
export function visitSourceTag(item: Item): VisitSourceTag | null {
  const source = item?.additionalFields?.visitSource;
  if (typeof source !== 'string' || !source || source === 'This device') return null;
  const label = source.startsWith('Imported') ? 'Imported' : source;
  return { label, title: `Visit source: ${source}`, detail: sourceDetail(source) };
}

// How often the page was visited and typed, and time on the page.
export function visitFields(item: Item): VisitDetail[] {
  const extra = item?.additionalFields || {};
  const fields: VisitDetail[] = [];
  const visits = Number(extra.visitCount);
  if (Number.isFinite(visits) && visits > 0) {
    const typed = Math.min(Number(extra.typedCount) || 0, visits);
    const typedText = typed > 0 ? `, ${typed.toLocaleString()} typed` : '';
    fields.push({ label: 'Page visits', value: `${plural(visits, 'visit')}${typedText}`, tier: 'more' });
  }
  const time = durationText(Number(extra.visitDuration));
  if (time) fields.push({ label: 'Time on page', value: time, tier: 'more' });
  return fields;
}
