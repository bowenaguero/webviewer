import type { HistoryRow } from '../types';
import { type TransformOptions, transformRow } from './processing';
import type { ParseOptions } from './types';

interface ChromiumEntry {
  manifest?: {
    name?: string;
    version?: string;
    update_url?: string;
    permissions?: unknown;
    host_permissions?: unknown;
  };
  first_install_time?: string | number;
  install_time?: string | number;
  state?: number;
  from_webstore?: boolean;
  location?: number;
  path?: string;
  active_permissions?: {
    api?: unknown;
    explicit_host?: unknown;
    scriptable_host?: unknown;
  };
}

interface FirefoxAddon {
  id: string;
  version?: string;
  installDate?: number;
  location?: string;
  active?: boolean;
  userDisabled?: boolean;
  appDisabled?: boolean;
  sourceURI?: string;
  path?: string;
  defaultLocale?: { name?: string };
  userPermissions?: AddonPermissions;
  optionalPermissions?: AddonPermissions;
}

interface AddonPermissions {
  permissions?: unknown;
  origins?: unknown;
}

export interface ExtensionData {
  addons?: FirefoxAddon[];
  extensions?: { settings?: Record<string, ChromiumEntry> };
}

type ExtensionValues = (string | number | string[])[];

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

const CHROMIUM_LOCATIONS: Record<number, string> = {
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

const FIREFOX_LOCATIONS: Record<string, string> = {
  'app-profile': 'Installed in profile',
  'app-temporary': 'Loaded temporarily',
};

export function isExtensionJson(data: ExtensionData | null | undefined): boolean {
  return Array.isArray(data?.addons) || Boolean(data?.extensions?.settings);
}

function list(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item) => typeof item === 'string') : [];
}

function unique(values: string[]) {
  return [...new Set(values)];
}

function chromiumBrowser(entries: ChromiumEntry[]) {
  const urls = entries.map((entry) => String(entry.manifest?.update_url || ''));
  if (urls.some((url) => url.includes('edge.microsoft.com'))) return 'Edge';
  if (urls.some((url) => url.includes('clients2.google.com'))) return 'Chrome';
  return 'Chromium';
}

function chromiumName(id: string, entry: ChromiumEntry) {
  const name = entry.manifest?.name;
  return name && !name.startsWith('__MSG_') ? name : id;
}

function chromiumRow([id, entry]: [string, ChromiumEntry], browser: string): ExtensionValues {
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
    entry.from_webstore ? 'Web Store' : CHROMIUM_LOCATIONS[entry.location ?? 0] || `Location ${entry.location}`,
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

function firefoxRow(addon: FirefoxAddon): ExtensionValues {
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
    FIREFOX_LOCATIONS[addon.location ?? ''] || addon.location || '',
    list(permissions.permissions),
    list(permissions.origins),
    addon.sourceURI || '',
    addon.path || '',
  ];
}

function chromiumEntries(data: ExtensionData) {
  return Object.entries(data.extensions?.settings ?? {}).filter(
    ([, entry]) =>
      entry &&
      typeof entry === 'object' &&
      entry.location !== CHROMIUM_COMPONENT &&
      entry.location !== CHROMIUM_EXTERNAL_COMPONENT,
  );
}

function isFirefoxUserAddon(addon: FirefoxAddon) {
  return addon && typeof addon === 'object' && addon.id && !/^app-(builtin|system)/.test(addon.location || '');
}

function valueRows(data: ExtensionData, browser?: string): ExtensionValues[] {
  if (Array.isArray(data?.addons)) return data.addons.filter(isFirefoxUserAddon).map(firefoxRow);
  if (!data?.extensions?.settings) return [];
  const entries = chromiumEntries(data);
  const label = browser || chromiumBrowser(entries.map(([, entry]) => entry));
  return entries.map((entry) => chromiumRow(entry, label));
}

export function extensionRows(
  data: ExtensionData,
  options: ParseOptions & TransformOptions = {},
): HistoryRow[] {
  return valueRows(data, options.browser).map((values) => {
    const row = transformRow(values, COLUMNS, options);
    if (!values[0]) {
      row.visitTime = 0;
      delete row.timeFormat;
    }
    return row;
  });
}
