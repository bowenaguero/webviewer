const IPV4 = /^(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)$/;
const IPV6 = /^[0-9a-f:]+$/i;

export function hostOf(item) {
  const host = String(item?.domain || '').replace(/^\[|\]$/g, '');
  return host && host !== 'Unknown' ? host : '';
}

export function isIpAddress(host) {
  return IPV4.test(host) || (host.includes(':') && IPV6.test(host));
}

const encode = encodeURIComponent;

export const SEND_TO_PROVIDERS = {
  virustotal: {
    label: 'VirusTotal',
    target: hostOf,
    getUrl: (host) =>
      isIpAddress(host)
        ? `https://www.virustotal.com/gui/ip-address/${encode(host)}`
        : `https://www.virustotal.com/gui/domain/${encode(host)}`,
  },
  browserling: {
    label: 'Browserling',
    target: (item) => item?.url || '',
    getUrl: (url) => `https://www.browserling.com/browse/win10/chrome/${url}`,
  },
  urlscan: {
    label: 'URLScan',
    target: hostOf,
    getUrl: (host) => `https://urlscan.io/search/#${host}`,
  },
  urlquery: {
    label: 'urlquery',
    target: hostOf,
    getUrl: (host) => `https://urlquery.net/search?q=${encode(host)}`,
  },
  hybridanalysis: {
    label: 'Hybrid Analysis',
    target: (item) => item?.fileHash || hostOf(item),
    getUrl: (term) => `https://www.hybrid-analysis.com/search?query=${encode(term)}`,
  },
  abuseipdb: {
    label: 'AbuseIPDB',
    target: (item) => (isIpAddress(hostOf(item)) ? hostOf(item) : ''),
    getUrl: (ip) => `https://www.abuseipdb.com/check/${encode(ip)}`,
  },
  shodan: {
    label: 'Shodan',
    target: hostOf,
    getUrl: (host) =>
      isIpAddress(host)
        ? `https://www.shodan.io/host/${encode(host)}`
        : `https://www.shodan.io/search?query=${encode(`hostname:${host}`)}`,
  },
};

export function sendToLinks(item) {
  return Object.entries(SEND_TO_PROVIDERS).flatMap(([key, provider]) => {
    const target = provider.target(item);
    return target ? [{ key, label: provider.label, href: provider.getUrl(target) }] : [];
  });
}
