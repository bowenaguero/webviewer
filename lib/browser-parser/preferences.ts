import type { ProfileInfo } from '../profile/info';
import { chromeMicrosToMs } from './bookmarks';
import { type TransformedRow, transformRow } from './processing';
import type { ParseOptions } from './types';

type Dict = Record<string, unknown>;

export interface PreferencesData extends Dict {
  profile?: Dict;
  browser?: Dict;
  extensions?: Dict;
  account_info?: unknown;
  download?: Dict;
  default_search_provider_data?: Dict;
}

const COLUMNS = ['lastVisitTime', 'url', 'title', 'eventEntity', 'eventEntityType', 'eventType', 'browser', 'contentType', 'state'];
const COLUMNS_NO_URL = COLUMNS.filter((column) => column !== 'url');

// Site permissions are the useful part: when a site was allowed or blocked.
const PERMISSION_LABELS: Record<string, string> = {
  notifications: 'Notifications',
  geolocation: 'Location',
  media_stream_camera: 'Camera',
  media_stream_mic: 'Microphone',
  clipboard: 'Clipboard',
  popups: 'Pop-ups',
  automatic_downloads: 'Automatic downloads',
  midi_sysex: 'MIDI devices',
  usb_guard: 'USB devices',
  serial_guard: 'Serial ports',
  sound: 'Sound',
  javascript: 'JavaScript',
  images: 'Images',
  cookies: 'Cookies',
  ads: 'Ads',
  background_sync: 'Background sync',
  payment_handler: 'Payment handlers',
  protocol_handlers: 'Protocol handlers',
};

const SETTING_STATES: Record<number, string> = { 1: 'Allowed', 2: 'Blocked', 3: 'Ask' };
const MAX_PERMISSION_ROWS = 20000;

const isDict = (value: unknown): value is Dict => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
const text = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : '');
const micros = (value: unknown) => {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : 0;
};

// Chromium Preferences. Secure Preferences shares the format but is read for extensions.
export function isPreferencesJson(data: PreferencesData | null | undefined): boolean {
  if (!isDict(data)) return false;
  return isDict(data.profile) || isDict(data.browser) || isDict(data.default_search_provider_data) || Array.isArray(data.account_info);
}

export function preferencesInfo(data: PreferencesData): ProfileInfo {
  const info: ProfileInfo = {};
  const version = text(data.extensions?.last_chromium_version);
  if (version) info.version = version;
  const name = text(data.profile?.name);
  if (name) info.profileName = name;
  const accounts = (Array.isArray(data.account_info) ? data.account_info : [])
    .map((account) => text(isDict(account) ? account.email : ''))
    .filter(Boolean);
  if (accounts.length) info.accounts = [...new Set(accounts)];
  const engine = text(isDict(data.default_search_provider_data?.template_url_data) ? (data.default_search_provider_data!.template_url_data as Dict).short_name : '');
  if (engine) info.searchEngine = engine;
  const downloadDir = text(data.download?.default_directory);
  if (downloadDir) info.downloadDir = downloadDir;
  const cleared = micros(data.browser?.last_clear_browsing_data_time);
  if (cleared) info.lastCleared = chromeMicrosToMs(cleared);
  return info;
}

// "https://example.com:443,*" and "[*.]example.com,*" name the site a permission applies to.
function siteOf(pattern: string) {
  const primary = pattern.split(',')[0] || '';
  const match = primary.match(/^(https?):\/\/([^/:]+)(?::(\d+))?/i);
  if (!match) return { label: primary.replace(/^\[\*\.\]/, '*.'), url: undefined };
  const [, scheme, host, port] = match;
  const defaultPort = scheme.toLowerCase() === 'https' ? '443' : '80';
  const suffix = port && port !== defaultPort ? `:${port}` : '';
  const url = `${scheme.toLowerCase()}://${host}${suffix}/`;
  return { label: url, url };
}

function* exceptions(data: PreferencesData) {
  const groups = (data.profile?.content_settings as Dict | undefined)?.exceptions;
  if (!isDict(groups)) return;
  for (const [type, entries] of Object.entries(groups)) {
    if (!isDict(entries)) continue;
    for (const [pattern, entry] of Object.entries(entries)) {
      if (!isDict(entry)) continue;
      const modified = micros(entry.last_modified);
      const state = typeof entry.setting === 'number' ? entry.setting : undefined;
      if (!modified || state == null) continue;
      yield { type, pattern, modified, state };
    }
  }
}

export function preferencesRows(data: PreferencesData, options: ParseOptions = {}): TransformedRow[] {
  const browser = options.browser || 'Chromium';
  const rows: TransformedRow[] = [];

  const cleared = micros(data.browser?.last_clear_browsing_data_time);
  if (cleared) {
    rows.push(
      transformRow(
        [cleared, 'Browsing data cleared', 'Browsing data cleared', 'Event', 'Setting', browser, 'Browsing data', 'Cleared'],
        COLUMNS_NO_URL,
      ),
    );
  }

  let count = 0;
  for (const { type, pattern, modified, state } of exceptions(data)) {
    if (count >= MAX_PERMISSION_ROWS) break;
    count += 1;
    const site = siteOf(pattern);
    const permission = PERMISSION_LABELS[type] || type.replace(/_/g, ' ');
    const stateLabel = SETTING_STATES[state] || `Setting ${state}`;
    const title = `${permission}: ${stateLabel}`;
    const values = [modified, site.url, title, site.label, 'Site', 'Setting', browser, permission, stateLabel];
    rows.push(site.url ? transformRow(values, COLUMNS) : transformRow([modified, title, site.label, 'Site', 'Setting', browser, permission, stateLabel], COLUMNS_NO_URL));
  }
  return rows;
}
