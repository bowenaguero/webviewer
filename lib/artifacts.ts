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
