export type IocKind = 'domain' | 'ip' | 'url' | 'hash';

export interface IocToken {
  kind: IocKind;
  value: string;
}

const HASH_LENGTHS = new Set([32, 40, 64]);
const IPV4 = /^(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)$/;
const IPV6 = /^[0-9a-f:]*:[0-9a-f:.]*$/i;
const DOMAIN = /^(?=.{4,253}$)(?:[a-z0-9_](?:[a-z0-9_-]{0,61}[a-z0-9_])?\.)+(?:[a-z]{2,63}|xn--[a-z0-9-]{1,59})$/i;
const SCHEME = /^[a-z][a-z0-9+.-]*:\/\//i;

export function refang(token: string) {
  return token
    .replace(/^hxxp/i, 'http')
    .replace(/^fxp/i, 'ftp')
    .replace(/\[:\/\/\]/g, '://')
    .replace(/\[:\]/g, ':')
    .replace(/[[({]\s*(?:\.|dot)\s*[\])}]/gi, '.');
}

export function normalizeUrl(value: unknown) {
  return String(value)
    .trim()
    .replace(SCHEME, '')
    .replace(/#.*$/, '')
    .replace(/\/+$/, '')
    .toLowerCase();
}

export function normalizeHost(host: unknown) {
  return String(host || '')
    .toLowerCase()
    .replace(/^\[|\]$/g, '')
    .replace(/\.$/, '');
}

function canonicalIpv6(value: string) {
  if (!IPV6.test(value)) return null;
  try {
    return normalizeHost(new URL(`http://[${value}]`).hostname);
  } catch {
    return null;
  }
}

function classifyHost(host: string): IocToken | null {
  if (IPV4.test(host)) return { kind: 'ip', value: host };
  const ipv6 = canonicalIpv6(host);
  if (ipv6) return { kind: 'ip', value: ipv6 };
  if (DOMAIN.test(host)) return { kind: 'domain', value: host.toLowerCase() };
  return null;
}

function splitHostPath(token: string) {
  const slash = token.search(/[/?]/);
  if (slash < 0) return { host: token, rest: '' };
  return { host: token.slice(0, slash), rest: token.slice(slash) };
}

function stripPort(host: string) {
  const match = host.match(/^([^:]+):\d{1,5}$/);
  return match ? match[1] : host;
}

export function classifyToken(raw: unknown): IocToken | null {
  const token = refang(String(raw).trim().replace(/^["'<([]+|["'>)\],;]+$/g, ''));
  if (!token) return null;

  if (/^[a-f0-9]+$/i.test(token) && HASH_LENGTHS.has(token.length)) {
    return { kind: 'hash', value: token.toLowerCase() };
  }

  if (SCHEME.test(token)) {
    const value = normalizeUrl(token);
    return value ? { kind: 'url', value } : null;
  }

  const bare = token.replace(/^\*\./, '').replace(/^\./, '');
  const { host, rest } = splitHostPath(bare);
  const base = classifyHost(rest ? stripPort(host) : host);
  if (base && rest) return { kind: 'url', value: normalizeUrl(bare) };
  if (base) return base;

  const withPort = classifyHost(stripPort(host));
  if (withPort && !rest) return withPort;
  return null;
}
