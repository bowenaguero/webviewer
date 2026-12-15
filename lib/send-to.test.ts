import { describe, it, expect } from 'vitest';
import { lookupsByGroup, hostOf, isIpAddress, sendToLinks } from './send-to';
import type { HistoryRow } from './types';

const byKey = (item: Partial<HistoryRow>) => Object.fromEntries(sendToLinks(item).map((link) => [link.key, link.href]));

describe('isIpAddress', () => {
  it('recognizes IPv4 and IPv6 hosts only', () => {
    expect(isIpAddress('198.51.100.7')).toBe(true);
    expect(isIpAddress('2001:db8::1')).toBe(true);
    expect(isIpAddress('example.com')).toBe(false);
    expect(isIpAddress('999.1.1.1')).toBe(false);
    expect(isIpAddress('')).toBe(false);
  });
});

describe('hostOf', () => {
  it('strips IPv6 brackets and ignores unknown hosts', () => {
    expect(hostOf({ domain: '[2001:db8::1]' })).toBe('2001:db8::1');
    expect(hostOf({ domain: 'Unknown' })).toBe('');
    expect(hostOf({})).toBe('');
  });
});

describe('sendToLinks', () => {
  it('offers the domain tools for a site', () => {
    const links = byKey({ domain: 'example.com', url: 'https://example.com/a' });
    expect(Object.keys(links)).toEqual(['virustotal', 'browserling', 'urlscan', 'urlquery', 'hybridanalysis', 'shodan']);
    expect(links.virustotal).toBe('https://www.virustotal.com/gui/domain/example.com');
    expect(links.urlquery).toBe('https://urlquery.net/search?q=example.com');
    expect(links.hybridanalysis).toBe('https://www.hybrid-analysis.com/search?query=example.com');
    expect(links.shodan).toBe('https://www.shodan.io/search?query=hostname%3Aexample.com');
    expect(links.browserling).toBe('https://www.browserling.com/browse/win10/chrome/https://example.com/a');
  });

  it('offers nothing for browser-internal and local pages', () => {
    expect(sendToLinks({ domain: 'settings', url: 'chrome://settings/' })).toEqual([]);
    expect(sendToLinks({ domain: 'abc', url: 'chrome-extension://abc/page.html' })).toEqual([]);
    expect(sendToLinks({ domain: '', url: 'file:///C:/notes.txt' })).toEqual([]);
  });

  it('adds AbuseIPDB and host lookups for an IP address', () => {
    const links = byKey({ domain: '198.51.100.7', url: 'http://198.51.100.7/x' });
    expect(links.abuseipdb).toBe('https://www.abuseipdb.com/check/198.51.100.7');
    expect(links.shodan).toBe('https://www.shodan.io/host/198.51.100.7');
    expect(links.virustotal).toBe('https://www.virustotal.com/gui/ip-address/198.51.100.7');
  });

  it('searches Hybrid Analysis by file hash for a download', () => {
    const hash = 'a'.repeat(64);
    const links = byKey({ domain: 'example.com', url: 'https://example.com/f.zip', fileHash: hash });
    expect(links.hybridanalysis).toBe(`https://www.hybrid-analysis.com/search?query=${hash}`);
  });

  it('offers nothing for a row with no site', () => {
    expect(sendToLinks({ eventType: 'Form', eventEntity: 'x' })).toEqual([]);
  });
});

describe('lookupsByGroup', () => {
  it('groups services by what they check', () => {
    const groups = lookupsByGroup(sendToLinks({ domain: 'example.com', url: 'https://example.com/a', fileHash: 'abc123' }));
    expect(groups.host.map((l) => l.key)).toEqual(['virustotal', 'urlscan', 'urlquery', 'shodan']);
    expect(groups.url.map((l) => l.key)).toEqual(['browserling']);
    expect(groups.file.map((l) => l.key)).toEqual(['hybridanalysis']);
  });
});
