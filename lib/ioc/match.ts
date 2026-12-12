import { type IocToken, normalizeHost, normalizeUrl } from './classify';
import type { IocSet } from './parse';

interface MatchableRow {
  url?: string;
  domain?: string;
  fileHash?: string;
}

function urlCandidates(url: string) {
  const candidates: string[] = [];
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

function hostCandidates(host: string) {
  const labels = host.split('.');
  const candidates: string[] = [];
  for (let index = 0; index < labels.length - 1; index += 1) {
    candidates.push(labels.slice(index).join('.'));
  }
  return candidates;
}

export function createMatcher(iocs: IocSet) {
  const domains = new Set(iocs.domains);
  const ips = new Set(iocs.ips);
  const urls = new Set(iocs.urls);
  const hashes = new Set(iocs.hashes);

  const match = (row: MatchableRow): IocToken | null => {
    if (hashes.size && row.fileHash) {
      const hash = String(row.fileHash).toLowerCase();
      if (hashes.has(hash)) return { kind: 'hash', value: hash };
    }
    if (urls.size && row.url) {
      const hit = urlCandidates(row.url).find((candidate) => urls.has(candidate));
      if (hit) return { kind: 'url', value: hit };
    }
    const host = normalizeHost(row.domain);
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
