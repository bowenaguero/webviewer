import { describe, expect, it } from 'vitest';
import { createIndexBuilder } from './history-index';
import { disguisedName, downloadFindings, extensionFindings, extensionIds, isIpHost, rankFindings, timeFindings } from './look-first';
import type { LooseRow } from './types';

const NOW = Date.UTC(2026, 0, 12);

function download(id: number, fileName: string, domain: string, url = `https://${domain}/${fileName}`): LooseRow {
  return { id, url, title: fileName, fileName, domain, apexDomain: domain, eventType: 'Download', browser: 'Chrome', visitTime: NOW - id * 1000 } as LooseRow;
}

function build(rows: LooseRow[]) {
  const builder = createIndexBuilder({ now: NOW + 86400000 });
  rows.forEach((row) => builder.add(row, row.id as number));
  return builder.finish('stamp');
}

describe('look first: downloads', () => {
  it('spots programs named like documents and bare IP hosts', () => {
    const index = build([
      download(1, 'invoice.pdf.exe', 'files.test'),
      download(2, 'tool.exe', '203.0.113.9', 'http://203.0.113.9/tool.exe'),
      download(3, 'report.pdf', 'files.test'),
    ]);
    const keys = downloadFindings(index).map((f) => f.key);
    expect(keys).toEqual(['download-disguised', 'download-ip', 'download-http', 'download-runs']);
    const disguised = downloadFindings(index)[0];
    expect(disguised.jump).toEqual({ type: 'Download', clause: { field: 'title', value: 'invoice.pdf.exe' } });
  });
  it('is quiet for ordinary downloads', () => {
    expect(downloadFindings(build([download(1, 'photo.jpg', 'files.test')]))).toEqual([]);
  });
  it('reads names and hosts', () => {
    expect(disguisedName('a.docx.scr')).toBe(true);
    expect(disguisedName('setup.exe')).toBe(false);
    expect(isIpHost('10.0.0.1')).toBe(true);
    expect(isIpHost('example.com')).toBe(false);
  });
});

describe('look first: extensions', () => {
  const row = (title: string, permissions: string[], hosts: string[] = []) =>
    ({ eventType: 'Extension', title, additionalFields: { permissions, hosts } }) as never;
  it('lists risky extensions, high first, and skips quiet ones', () => {
    const found = extensionFindings([row('Quiet', ['storage']), row('Cookies', ['cookies']), row('Spy', [], ['<all_urls>'])]);
    expect(found.map((f) => f.severity)).toEqual(['high', 'review']);
    expect(found[0].jump).toEqual({ type: 'Extension', clause: { field: 'title', value: 'Spy' } });
  });
  it('finds extension ids in an index', () => {
    const index = build([{ id: 7, eventType: 'Extension', title: 'X', browser: 'Chrome', visitTime: NOW } as LooseRow]);
    expect(extensionIds(index)).toEqual([7]);
  });
});

describe('look first: ranking', () => {
  it('puts high before review and groups in order', () => {
    const time = timeFindings({ flagged: 3, kinds: [{ kind: 'future', count: 2, first: 0, last: 0 }, { kind: 'format', count: 1, first: 0, last: 0 }] });
    expect(time.map((f) => f.severity)).toEqual(['review', 'high']);
    const ranked = rankFindings([...time, { key: 'i', severity: 'high', group: 'ioc', label: '', count: 1, jump: { ioc: true } }]);
    expect(ranked.map((f) => f.key)).toEqual(['i', 'time-format', 'time-future']);
  });
  it('is empty without flags', () => {
    expect(timeFindings(null)).toEqual([]);
  });
});
