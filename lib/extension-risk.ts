import type { HistoryRow } from './types';

// Extension risk. Hindsight lists each extension's permissions so an analyst can scan them,
// but it ships no rules for which ones matter. These rules fill that gap using Chrome's own
// permission warnings: what an extension can read or change, and on which sites. Everything
// is computed from the permission and site lists already on the row, in the browser.

export type ExtensionRiskLevel = 'high' | 'medium';

export interface ExtensionRisk {
  level: ExtensionRiskLevel;
  reasons: { level: ExtensionRiskLevel; text: string }[];
}

const HIGH: Record<string, string> = {
  debugger: 'Debugger: can read and change any page and its network traffic',
  webRequestBlocking: 'Can block or rewrite web requests as they happen',
  proxy: 'Can route browser traffic through a proxy',
  nativeMessaging: 'Can talk to programs installed on this computer',
  declarativeNetRequestFeedback: 'Can see which requests it matched on any site',
  management: 'Can list, disable or remove other extensions',
  vpnProvider: 'Can set up a VPN and route traffic through it',
  privacy: 'Can change browser privacy settings',
};

const MEDIUM: Record<string, string> = {
  cookies: 'Can read and change cookies',
  history: 'Can read and delete browsing history',
  webNavigation: 'Can see every page you open',
  tabs: 'Can see the address and title of every open tab',
  downloads: 'Can start and read downloads',
  clipboardRead: 'Can read the clipboard',
  clipboardWrite: 'Can write to the clipboard',
  bookmarks: 'Can read and change bookmarks',
  topSites: 'Can read your most visited sites',
  browsingData: 'Can clear browsing data',
  scripting: 'Can run code in pages',
  tabCapture: 'Can record tab audio and video',
  desktopCapture: 'Can record the screen',
  pageCapture: 'Can save pages as they are shown',
  contentSettings: 'Can change site settings such as scripts and cookies',
  geolocation: 'Can read your location',
  webRequest: 'Can watch web requests on the sites it can reach',
  declarativeNetRequest: 'Can block or redirect requests',
  declarativeNetRequestWithHostAccess: 'Can block or redirect requests on the sites it can reach',
  identity: 'Can read the signed-in account',
  'identity.email': 'Can read the account email address',
};

const BROAD_HOST = /^(\*|https?:\/\/\*|\*:\/\/\*|<all_urls>|file:\/\/\/?\*?)(\/\*)?$/i;
const TOP_LEVEL_WILDCARD = /^(\*|https?|\*):\/\/\*\.?(com|net|org|io|co)?\/\*$/i;

export function isBroadHost(pattern: string) {
  const value = pattern.trim();
  return value === '<all_urls>' || BROAD_HOST.test(value) || TOP_LEVEL_WILDCARD.test(value);
}

function strings(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
}

export function assessExtension(permissions: unknown, hosts: unknown): ExtensionRisk | null {
  const perms = strings(permissions);
  const sites = strings(hosts);
  const reasons: ExtensionRisk['reasons'] = [];

  if (sites.some(isBroadHost)) {
    reasons.push({ level: 'high', text: 'Can read and change data on every site you visit' });
  }
  const insecure = sites.filter((host) => /^http:\/\//i.test(host) && !isBroadHost(host));
  if (insecure.length) {
    reasons.push({ level: 'medium', text: `Reaches ${insecure.length} site${insecure.length === 1 ? '' : 's'} over plain HTTP` });
  }
  for (const permission of perms) {
    const high = HIGH[permission];
    if (high) reasons.push({ level: 'high', text: `${permission}: ${high}` });
  }
  for (const permission of perms) {
    const medium = MEDIUM[permission];
    if (medium && !HIGH[permission]) reasons.push({ level: 'medium', text: `${permission}: ${medium}` });
  }
  if (!reasons.length) return null;
  return { level: reasons.some((reason) => reason.level === 'high') ? 'high' : 'medium', reasons };
}

// Reading many sensitive permissions together is what makes a spy: browsing data plus
// access to every site. Escalate a medium extension that holds several of them.
const MANY_MEDIUM = 4;

export function extensionRisk(item: Partial<HistoryRow> | null | undefined): ExtensionRisk | null {
  if (item?.eventType !== 'Extension') return null;
  const extra = item.additionalFields || {};
  const risk = assessExtension(extra.permissions, extra.hosts);
  if (risk && risk.level === 'medium' && risk.reasons.length >= MANY_MEDIUM) {
    return { ...risk, level: 'high' };
  }
  return risk;
}

export const RISK_LABEL: Record<ExtensionRiskLevel, string> = {
  high: 'High risk',
  medium: 'Review',
};
