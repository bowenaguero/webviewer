import { type IocKind, classifyToken } from './classify';
import { stixObjects, stixTokens } from './stix';

export interface IocSet {
  domains: string[];
  ips: string[];
  urls: string[];
  hashes: string[];
}

export const IOC_KINDS: IocKind[] = ['domain', 'ip', 'url', 'hash'];

const KIND_KEYS: Record<IocKind, keyof IocSet> = { domain: 'domains', ip: 'ips', url: 'urls', hash: 'hashes' };
const TOKEN_SPLIT = /[\s,"]+/;

export function emptyIocs(): IocSet {
  return { domains: [], ips: [], urls: [], hashes: [] };
}

export function iocCounts(iocs: IocSet) {
  return {
    domains: iocs.domains.length,
    ips: iocs.ips.length,
    urls: iocs.urls.length,
    hashes: iocs.hashes.length,
  };
}

export function iocTotal(iocs: IocSet) {
  return iocs.domains.length + iocs.ips.length + iocs.urls.length + iocs.hashes.length;
}

function textTokens(text: string) {
  return text
    .split(/\r?\n/)
    .filter((line) => !/^\s*#/.test(line))
    .flatMap((line) => line.split(TOKEN_SPLIT));
}

function tokensOf(text: string): { tokens: string[]; format: 'stix' | 'text' } {
  const objects = text.trimStart().startsWith('{') || text.trimStart().startsWith('[')
    ? stixObjects(text)
    : null;
  return objects ? { tokens: stixTokens(objects), format: 'stix' } : { tokens: textTokens(text), format: 'text' };
}

export function parseIocs(input?: unknown) {
  const text = String(input || '');
  const { tokens, format } = tokensOf(text);
  const seen = new Set();
  const iocs = emptyIocs();
  let skipped = 0;

  for (const token of tokens) {
    if (!token) continue;
    const found = classifyToken(token);
    if (!found) {
      skipped += 1;
      continue;
    }
    const key = `${found.kind}:${found.value}`;
    if (seen.has(key)) continue;
    seen.add(key);
    iocs[KIND_KEYS[found.kind]].push(found.value);
  }

  return { iocs, format, skipped, total: iocTotal(iocs) };
}
