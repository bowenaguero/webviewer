// Resolving a browser extension ID to its name from the Chrome Web Store and the Edge
// Add-ons store. Shared by the API route and the client. Ported from the
// extension-search project. Only the ID ever leaves the page.

export const EXTENSION_ID_LENGTH = 32;
export const MAX_LOOKUP_IDS = 100;

// Chromium IDs are a SHA-256 prefix written with the letters a to p instead of 0 to f.
const ID_PATTERN = `[a-p]{${EXTENSION_ID_LENGTH}}`;
const ID_ONLY = new RegExp(`^${ID_PATTERN}$`);

export type ExtensionStore = 'Chrome' | 'Edge';

export interface StoreConfig {
  store: ExtensionStore;
  url: string;
  // Titles the store shows for a page that is not an extension.
  genericTitle: RegExp;
}

export const STORES: StoreConfig[] = [
  {
    store: 'Chrome',
    url: 'https://chromewebstore.google.com/detail/',
    genericTitle: /^chrome web store$/i,
  },
  {
    store: 'Edge',
    url: 'https://microsoftedge.microsoft.com/addons/detail/',
    genericTitle: /^microsoft edge add-?ons?/i,
  },
];

export interface ExtensionInfo {
  id: string;
  found: boolean;
  name: string;
  store: ExtensionStore | null;
  url: string;
  checkedAt: number;
}

export function isExtensionId(value: string) {
  return ID_ONLY.test(value);
}

// Pulls every distinct ID out of pasted text, in the order first seen.
export function parseExtensionIds(text: string, limit = MAX_LOOKUP_IDS) {
  const found = text.match(new RegExp(ID_PATTERN, 'g')) ?? [];
  return [...new Set(found)].slice(0, limit);
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

function decodeEntities(text: string) {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, code: string) => {
    if (code[0] === '#') {
      const point = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(point) && point > 0 && point <= 0x10ffff ? String.fromCodePoint(point) : whole;
    }
    return ENTITIES[code.toLowerCase()] ?? whole;
  });
}

// "Name - Chrome Web Store" becomes "Name". A page with only the store's own title is
// the store's not-found page.
export function extensionNameFromHtml(html: string, config: StoreConfig) {
  const match = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html);
  if (!match) return null;
  const title = decodeEntities(match[1]).replace(/\s+/g, ' ').trim();
  const name = title.split(' - ')[0].trim();
  if (!name || config.genericTitle.test(name)) return null;
  return name;
}

export function notFound(id: string, now: number): ExtensionInfo {
  return { id, found: false, name: '', store: null, url: '', checkedAt: now };
}
