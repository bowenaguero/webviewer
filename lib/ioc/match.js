import { normalizeHost, normalizeUrl } from './classify';

function urlCandidates(url) {
  const candidates = [];
  let current = normalizeUrl(url);
  if (!current) return candidates;
  candidates.push(current);
  const query = current.indexOf('?');
  if (query >= 0) {
    current = current.slice(0, query);
    candidates.push(current);
  }
  for (let slash = current.lastIndexOf('/'); slash > 0; slash = current.lastIndexOf('/')) {
    current = current.slice(0, slash);
    candidates.push(current);
  }
  return candidates;
}

function hostCandidates(host) {
  const labels = host.split('.');
  const candidates = [];
  for (let index = 0; index < labels.length - 1; index += 1) {
    candidates.push(labels.slice(index).join('.'));
  }
  return candidates;
}

export function createMatcher(iocs) {
  const domains = new Set(iocs.domains);
  const ips = new Set(iocs.ips);
  const urls = new Set(iocs.urls);
  const hashes = new Set(iocs.hashes);

  const match = (row) => {
    if (hashes.size && row.fileHash) {
      const hash = String(row.fileHash).toLowerCase();
      if (hashes.has(hash)) return { kind: 'hash', value: hash };
    }
    if (urls.size && row.url) {
      const hit = urlCandidates(row.url).find((candidate) => urls.has(candidate));
      if (hit) return { kind: 'url', value: hit };
    }
    const host = normalizeHost(row.domainLower || row.domain);
    if (!host || host === 'unknown') return null;
    if (ips.has(host)) return { kind: 'ip', value: host };
    if (domains.size) {
      const hit = hostCandidates(host).find((candidate) => domains.has(candidate));
      if (hit) return { kind: 'domain', value: hit };
    }
    return null;
  };

  return { match };
}
