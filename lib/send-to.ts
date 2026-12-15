import type { HistoryRow } from './types';

type Item = Partial<HistoryRow> | null | undefined;

export interface SendToProvider {
  hint: string;
  label: string;
  group?: string | ((item: Item) => string);
  target: (item: Item) => string;
  getUrl: (target: string) => string;
}

export interface SendToLink {
  key: string;
  label: string;
  hint: string;
  group: string;
  href: string;
}

const IPV4 = /^(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)$/;
const IPV6 = /^[0-9a-f:]+$/i;
const WEB_URL = /^(?:https?|ftp):/i;

export function isWebItem(item: Item) {
  return !item?.url || WEB_URL.test(item.url);
}

export function hostOf(item: Item) {
  const host = String(item?.domain || '').replace(/^\[|\]$/g, '');
  return host && host !== 'Unknown' ? host : '';
}

export function isIpAddress(host: string) {
  return IPV4.test(host) || (host.includes(':') && IPV6.test(host));
}

const encode = encodeURIComponent;

export const LOOKUP_GROUPS: Record<string, string> = {
  host: 'Host or IP',
  url: 'Full URL',
  file: 'File hash',
};

export const SEND_TO_PROVIDERS: Record<string, SendToProvider> = {
  virustotal: {
    hint: 'Reputation and detections',
    label: 'VirusTotal',
    target: hostOf,
    getUrl: (host) =>
      isIpAddress(host)
        ? `https://www.virustotal.com/gui/ip-address/${encode(host)}`
        : `https://www.virustotal.com/gui/domain/${encode(host)}`,
  },
  browserling: {
    hint: 'Open the page in a disposable browser',
    label: 'Browserling',
    group: 'url',
    target: (item) => item?.url || '',
    getUrl: (url) => `https://www.browserling.com/browse/win10/chrome/${url}`,
  },
  urlscan: {
    hint: 'Past scans and screenshots',
    label: 'URLScan',
    target: hostOf,
    getUrl: (host) => `https://urlscan.io/search/#${host}`,
  },
  urlquery: {
    hint: 'Past scans of this host',
    label: 'urlquery',
    target: hostOf,
    getUrl: (host) => `https://urlquery.net/search?q=${encode(host)}`,
  },
  hybridanalysis: {
    hint: 'Sandbox reports',
    label: 'Hybrid Analysis',
    group: (item) => (item?.fileHash ? 'file' : 'host'),
    target: (item) => item?.fileHash || hostOf(item),
    getUrl: (term) => `https://www.hybrid-analysis.com/search?query=${encode(term)}`,
  },
  abuseipdb: {
    hint: 'Abuse reports for this IP',
    label: 'AbuseIPDB',
    target: (item) => (isIpAddress(hostOf(item)) ? hostOf(item) : ''),
    getUrl: (ip) => `https://www.abuseipdb.com/check/${encode(ip)}`,
  },
  shodan: {
    hint: 'Open ports and services',
    label: 'Shodan',
    target: hostOf,
    getUrl: (host) =>
      isIpAddress(host)
        ? `https://www.shodan.io/host/${encode(host)}`
        : `https://www.shodan.io/search?query=${encode(`hostname:${host}`)}`,
  },
};

export function sendToLinks(item: Item): SendToLink[] {
  if (!isWebItem(item)) return [];
  return Object.entries(SEND_TO_PROVIDERS).flatMap(([key, provider]) => {
    const target = provider.target(item);
    if (!target) return [];
    const group = typeof provider.group === 'function' ? provider.group(item) : provider.group || 'host';
    return [{ key, label: provider.label, hint: provider.hint, group, href: provider.getUrl(target) }];
  });
}

export function lookupsByGroup(links: SendToLink[]) {
  return Object.fromEntries(
    Object.keys(LOOKUP_GROUPS).map((group) => [group, links.filter((link) => link.group === group)]),
  );
}
