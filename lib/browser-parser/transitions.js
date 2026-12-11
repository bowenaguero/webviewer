const CHROMIUM_CORE_TYPES = {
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

const FIREFOX_VISIT_TYPES = {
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

export function chromiumTransition(raw) {
  const value = Number(raw) >>> 0;
  if (value & (CHROMIUM_CLIENT_REDIRECT | CHROMIUM_SERVER_REDIRECT)) return 'Redirect';
  return CHROMIUM_CORE_TYPES[value & CHROMIUM_CORE_MASK] || 'Other';
}

export function firefoxTransition(raw) {
  return FIREFOX_VISIT_TYPES[Number(raw)] || 'Other';
}

export function describeTransition(raw, browser) {
  if (raw == null) return '';
  return browser === 'Firefox' ? firefoxTransition(raw) : chromiumTransition(raw);
}
