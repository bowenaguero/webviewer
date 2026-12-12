const FIELD_GROUPS = {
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

export const ARTIFACT_TYPES = Object.keys(FIELD_GROUPS);

export function isArtifact(item) {
  return ARTIFACT_TYPES.includes(item?.eventType);
}

function formatValue(field, value) {
  if (field.flag) return value ? 'Yes' : 'No';
  if (field.list) return Array.isArray(value) ? value.join(', ') : '';
  return value == null ? '' : String(value);
}

export function artifactFields(item) {
  const extra = item?.additionalFields || {};
  const fields = [];
  for (const field of FIELD_GROUPS[item?.eventType] || []) {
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

export function rowTarget(item) {
  return item?.url || item?.eventEntity || '';
}

export function rowTitle(item) {
  if (item?.fileName || item?.title) return item.fileName || item.title;
  if (item?.eventType === 'Login' && item.additionalFields?.neverSave) return 'Never save for this site';
  return 'Untitled';
}
