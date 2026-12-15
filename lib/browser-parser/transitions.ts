const CHROMIUM_CORE_TYPES: Record<number, string> = {
  0: 'Link',
  1: 'Typed',
  2: 'Bookmark',
  3: 'Frame',
  4: 'Frame',
  5: 'Search',
  6: 'Typed',
  7: 'Form',
  8: 'Reload',
  9: 'Search',
  10: 'Search',
};

const CHROMIUM_CORE_MASK = 0xff;
const CHROMIUM_CLIENT_REDIRECT = 0x40000000;
const CHROMIUM_SERVER_REDIRECT = 0x80000000;

const FIREFOX_VISIT_TYPES: Record<number, string> = {
  1: 'Link',
  2: 'Typed',
  3: 'Bookmark',
  4: 'Frame',
  5: 'Redirect',
  6: 'Redirect',
  7: 'Download',
  8: 'Frame',
  9: 'Reload',
};

export function chromiumTransition(raw: unknown): string {
  const value = Number(raw) >>> 0;
  if (value & (CHROMIUM_CLIENT_REDIRECT | CHROMIUM_SERVER_REDIRECT)) return 'Redirect';
  return CHROMIUM_CORE_TYPES[value & CHROMIUM_CORE_MASK] || 'Other';
}

export function firefoxTransition(raw: unknown): string {
  return FIREFOX_VISIT_TYPES[Number(raw)] || 'Other';
}

export function describeTransition(raw: unknown, browser?: string): string {
  if (raw == null) return '';
  // Safari only records redirects (redirect_source); every other visit has no transition.
  if (browser === 'Safari') return raw ? 'Redirect' : '';
  return browser === 'Firefox' ? firefoxTransition(raw) : chromiumTransition(raw);
}
