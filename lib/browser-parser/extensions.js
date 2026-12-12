import { transformRow } from './processing';

const COLUMNS = [
  'lastVisitTime',
  'title',
  'eventEntity',
  'eventEntityType',
  'eventType',
  'browser',
  'extensionId',
  'version',
  'status',
  'source',
  'permissions',
  'hosts',
  'updateUrl',
  'location',
];

const CHROMIUM_LOCATIONS = {
  1: 'Installed by the browser',
  2: 'External preference',
  3: 'External registry',
  4: 'Unpacked (developer mode)',
  6: 'External preference download',
  7: 'External policy download',
  8: 'Command line',
  9: 'External policy',
};
const CHROMIUM_COMPONENT = 5;
const CHROMIUM_EXTERNAL_COMPONENT = 10;

const FIREFOX_LOCATIONS = {
  'app-profile': 'Installed in profile',
  'app-temporary': 'Loaded temporarily',
};

export function isExtensionJson(data) {
  return Array.isArray(data?.addons) || Boolean(data?.extensions?.settings);
}

function list(value) {
  return Array.isArray(value) ? value.filter((item) => typeof item === 'string') : [];
}

function unique(values) {
  return [...new Set(values)];
}

function chromiumBrowser(entries) {
  const urls = entries.map((entry) => String(entry.manifest?.update_url || ''));
  if (urls.some((url) => url.includes('edge.microsoft.com'))) return 'Edge';
  if (urls.some((url) => url.includes('clients2.google.com'))) return 'Chrome';
  return 'Chromium';
}

function chromiumName(id, entry) {
  const name = entry.manifest?.name;
  return name && !name.startsWith('__MSG_') ? name : id;
}

function chromiumRow([id, entry], browser) {
  const manifest = entry.manifest || {};
  const installTime = Number(entry.first_install_time || entry.install_time);
  return [
    installTime > 0 ? installTime : 0,
    chromiumName(id, entry),
    id,
    'Extension ID',
    'Extension',
    browser,
    id,
    manifest.version || '',
    entry.state === 1 ? 'Enabled' : 'Disabled',
    entry.from_webstore ? 'Web Store' : CHROMIUM_LOCATIONS[entry.location] || `Location ${entry.location}`,
    unique([...list(manifest.permissions), ...list(entry.active_permissions?.api)]),
    unique([
      ...list(manifest.host_permissions),
      ...list(entry.active_permissions?.explicit_host),
      ...list(entry.active_permissions?.scriptable_host),
    ]),
    manifest.update_url || '',
    entry.path || '',
  ];
}

function firefoxRow(addon) {
  const permissions = addon.userPermissions || addon.optionalPermissions || {};
  return [
    Number(addon.installDate) > 0 ? Number(addon.installDate) * 1000 : 0,
    addon.defaultLocale?.name || addon.id,
    addon.id,
    'Extension ID',
    'Extension',
    'Firefox',
    addon.id,
    addon.version || '',
    addon.active && !addon.userDisabled && !addon.appDisabled ? 'Enabled' : 'Disabled',
    FIREFOX_LOCATIONS[addon.location] || addon.location || '',
    list(permissions.permissions),
    list(permissions.origins),
    addon.sourceURI || '',
    addon.path || '',
  ];
}

function chromiumEntries(data) {
  return Object.entries(data.extensions.settings).filter(
    ([, entry]) =>
      entry &&
      typeof entry === 'object' &&
      entry.location !== CHROMIUM_COMPONENT &&
      entry.location !== CHROMIUM_EXTERNAL_COMPONENT,
  );
}

function isFirefoxUserAddon(addon) {
  return addon && typeof addon === 'object' && addon.id && !/^app-(builtin|system)/.test(addon.location || '');
}

function valueRows(data, browser) {
  if (Array.isArray(data?.addons)) return data.addons.filter(isFirefoxUserAddon).map(firefoxRow);
  if (!data?.extensions?.settings) return [];
  const entries = chromiumEntries(data);
  const label = browser || chromiumBrowser(entries.map(([, entry]) => entry));
  return entries.map((entry) => chromiumRow(entry, label));
}

export function extensionRows(data, options = {}) {
  return valueRows(data, options.browser).map((values) => {
    const row = transformRow(values, COLUMNS, options);
    if (!values[0]) row.visitTime = 0;
    return row;
  });
}
