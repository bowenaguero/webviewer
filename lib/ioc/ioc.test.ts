import { describe, expect, it } from 'vitest';
import { classifyToken, parseIocs, createMatcher, iocCounts } from './index';

const SHA256 = 'a'.repeat(64);
const MD5 = 'B'.repeat(32);

describe('classifyToken', () => {
  it('recognizes each indicator type', () => {
    expect(classifyToken('Evil.Example.COM')).toEqual({ kind: 'domain', value: 'evil.example.com' });
    expect(classifyToken('203.0.113.9')).toEqual({ kind: 'ip', value: '203.0.113.9' });
    expect(classifyToken('2001:DB8::1')).toEqual({ kind: 'ip', value: '2001:db8::1' });
    expect(classifyToken(SHA256)).toEqual({ kind: 'hash', value: SHA256 });
    expect(classifyToken(MD5)).toEqual({ kind: 'hash', value: MD5.toLowerCase() });
    expect(classifyToken('https://Evil.example/Payload.exe#frag')).toEqual({
      kind: 'url',
      value: 'evil.example/payload.exe',
    });
  });

  it('treats a host with a path as a URL and drops a port from a bare host', () => {
    expect(classifyToken('evil.example/a/b')).toEqual({ kind: 'url', value: 'evil.example/a/b' });
    expect(classifyToken('203.0.113.9:8080')).toEqual({ kind: 'ip', value: '203.0.113.9' });
  });

  it('refangs defanged indicators', () => {
    expect(classifyToken('hxxps://evil[.]example/login')).toEqual({ kind: 'url', value: 'evil.example/login' });
    expect(classifyToken('evil(.)example')).toEqual({ kind: 'domain', value: 'evil.example' });
    expect(classifyToken('203[.]0[.]113[.]9')).toEqual({ kind: 'ip', value: '203.0.113.9' });
  });

  it('strips wildcards and rejects words, times, and bad IPs', () => {
    expect(classifyToken('*.evil.example')).toEqual({ kind: 'domain', value: 'evil.example' });
    expect(classifyToken('malware')).toBeNull();
    expect(classifyToken('10:30')).toBeNull();
    expect(classifyToken('999.1.1.1')).toBeNull();
    expect(classifyToken('')).toBeNull();
  });
});

describe('parseIocs', () => {
  it('reads one indicator per line, skips comments, and dedupes', () => {
    const { iocs, skipped, format } = parseIocs(
      ['# feed', 'evil.example', 'EVIL.example', '203.0.113.9', 'not an indicator', ''].join('\n'),
    );
    expect(format).toBe('text');
    expect(iocs.domains).toEqual(['evil.example']);
    expect(iocs.ips).toEqual(['203.0.113.9']);
    expect(skipped).toBe(3);
  });

  it('reads indicators from every CSV cell and ignores headers', () => {
    const csv = [
      'indicator,type,note',
      `evil.example,domain,"C2, stage one"`,
      `${SHA256},sha256,dropper`,
      'https://bad.example/p?id=1,url,',
    ].join('\n');
    const { iocs } = parseIocs(csv);
    expect(iocCounts(iocs)).toEqual({ domains: 1, ips: 0, urls: 1, hashes: 1 });
    expect(iocs.urls).toEqual(['bad.example/p?id=1']);
  });

  it('reads indicator patterns and observables from a STIX bundle', () => {
    const bundle = JSON.stringify({
      type: 'bundle',
      objects: [
        { type: 'indicator', pattern: "[domain-name:value = 'evil.example' OR ipv4-addr:value = '203.0.113.9']" },
        { type: 'indicator', pattern: `[file:hashes.'SHA-256' = '${SHA256}']` },
        { type: 'indicator', pattern: "[url:value = 'http://bad.example/x']" },
        { type: 'domain-name', value: 'other.example' },
        { type: 'file', hashes: { MD5: MD5 } },
        { type: 'malware', name: 'ignored.example' },
      ],
    });
    const { iocs, format } = parseIocs(bundle);
    expect(format).toBe('stix');
    expect(iocCounts(iocs)).toEqual({ domains: 2, ips: 1, urls: 1, hashes: 2 });
  });

  it('falls back to text when JSON-looking input does not parse', () => {
    const { iocs, format } = parseIocs('[.]evil.example\nbad.example');
    expect(format).toBe('text');
    expect(iocs.domains).toContain('bad.example');
  });
});

describe('createMatcher', () => {
  const matcher = createMatcher({
    domains: ['evil.example'],
    ips: ['203.0.113.9', '2001:db8::1'],
    urls: ['bad.example/drop'],
    hashes: [SHA256],
  });

  it('matches a host and its subdomains but not lookalikes', () => {
    expect(matcher.match({ url: 'https://evil.example/', domain: 'evil.example' })).toEqual({
      kind: 'domain',
      value: 'evil.example',
    });
    expect(matcher.match({ url: 'https://a.b.evil.example/', domain: 'a.b.evil.example' })?.kind).toBe('domain');
    expect(matcher.match({ url: 'https://notevil.example/', domain: 'notevil.example' })).toBeNull();
    expect(matcher.match({ url: 'https://evil.example.org/', domain: 'evil.example.org' })).toBeNull();
  });

  it('matches IPv4 and IPv6 hosts', () => {
    expect(matcher.match({ url: 'http://203.0.113.9/x', domain: '203.0.113.9' })?.kind).toBe('ip');
    expect(matcher.match({ url: 'http://[2001:db8::1]/x', domain: '[2001:db8::1]' })?.kind).toBe('ip');
    expect(matcher.match({ url: 'http://203.0.113.10/x', domain: '203.0.113.10' })).toBeNull();
  });

  it('matches a URL at a path boundary, ignoring scheme and query', () => {
    const row = (url: string, domain: string) => ({ url, domain });
    expect(matcher.match(row('http://bad.example/drop', 'bad.example'))?.kind).toBe('url');
    expect(matcher.match(row('https://bad.example/drop/a.exe?x=1', 'bad.example'))?.kind).toBe('url');
    expect(matcher.match(row('https://bad.example/dropper', 'bad.example'))).toBeNull();
    expect(matcher.match(row('https://bad.example/other', 'bad.example'))).toBeNull();
  });

  it('matches a file hash case-insensitively', () => {
    expect(matcher.match({ fileHash: SHA256.toUpperCase(), domain: 'ok.example' })).toEqual({
      kind: 'hash',
      value: SHA256,
    });
  });

  it('ignores rows with no usable host', () => {
    expect(matcher.match({ url: 'about:blank', domain: 'Unknown' })).toBeNull();
    expect(matcher.match({})).toBeNull();
  });
});
