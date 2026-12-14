import { describe, expect, it } from 'vitest';
import type { HistoryRow } from './types';
import { unzipSync, strFromU8 } from 'fflate';
import { historyToCsv, historyToJson, historyToRecords } from './export';
import { recordsToXlsx } from './export-xlsx';
import { TIME_FLAG } from './time-sanity';

describe('history export', () => {
  it('quotes commas and keeps the download URL and file name', () => {
    const rows: HistoryRow[] = [
      {
        visitTime: Date.UTC(2026, 0, 20, 15, 4, 5),
        eventType: 'Download',
        url: 'https://example.com/files/a.zip',
        title: 'Notes, draft',
        domain: 'example.com',
        apexDomain: 'example.com',
        referrer: 'https://example.com/start',
        fileName: 'a.zip',
        filePath: 'C:\\Users\\analyst\\Downloads\\a.zip',
        browser: 'Chrome',
      },
    ];
    const csv = historyToCsv(rows);
    expect(csv.split('\n')[0]).toBe('time,type,url,title,host,apex,referrer,fileName,filePath,browser,flags,pinned,tags,note,chain');
    expect(csv).toContain('"Notes, draft"');
    expect(csv).toContain('https://example.com/files/a.zip');
    expect(JSON.parse(historyToJson(rows))[0].fileName).toBe('a.zip');
  });

  it('neutralizes spreadsheet formulas and quotes carriage returns in CSV only', () => {
    const rows: HistoryRow[] = [
      {
        visitTime: Date.UTC(2026, 0, 20, 15, 4, 5),
        eventType: 'Visit',
        url: 'https://example.com/',
        title: '=HYPERLINK("http://evil.example","Click")',
        domain: 'example.com',
        apexDomain: 'example.com',
        referrer: '@cmd',
        fileName: '-2+3',
        filePath: 'line one\rline two',
        browser: 'Chrome',
      },
    ];
    const csv = historyToCsv(rows);
    expect(csv).toContain('"\'=HYPERLINK(""http://evil.example"",""Click"")"');
    expect(csv).toContain(",'@cmd,");
    expect(csv).toContain(",'-2+3,");
    expect(csv).toContain('"line one\rline two"');
    expect(JSON.parse(historyToJson(rows))[0].title).toBe('=HYPERLINK("http://evil.example","Click")');
  });

  it('adds timestamp flags, notes, tags and the referral chain', () => {
    const row: HistoryRow = {
      visitTime: Date.UTC(2026, 0, 20, 15, 4, 5),
      eventType: 'Visit',
      url: 'https://b.example/',
      timeFlags: TIME_FLAG[Object.keys(TIME_FLAG)[0] as keyof typeof TIME_FLAG],
    };
    const lookup = () => ({
      annotation: { pinned: true, tags: ['suspect', 'pivot'], note: 'seen "twice", check' },
      chain: ['https://a.example/', 'https://b.example/'],
    });
    const [record] = JSON.parse(historyToJson([row], 'utc', lookup));
    expect(record.pinned).toBe(true);
    expect(record.tags).toEqual(['suspect', 'pivot']);
    expect(record.chain).toEqual(['https://a.example/', 'https://b.example/']);
    expect(record.flags).toHaveLength(1);
    const csv = historyToCsv([row], 'utc', lookup);
    expect(csv).toContain(',yes,suspect; pivot,"seen ""twice"", check",https://a.example/ > https://b.example/');
  });

  it('writes an XLSX workbook with text cells', () => {
    const rows: HistoryRow[] = [
      { visitTime: 0, eventType: 'Visit', url: 'https://x.example/?a=1&b=<2>', title: '=SUM(A1)' },
    ];
    const files = unzipSync(recordsToXlsx(historyToRecords(rows)));
    expect(Object.keys(files)).toContain('xl/worksheets/sheet1.xml');
    const sheet = strFromU8(files['xl/worksheets/sheet1.xml']);
    expect(sheet).toContain('https://x.example/?a=1&amp;b=&lt;2&gt;');
    expect(sheet).toContain('<t xml:space="preserve">=SUM(A1)</t>');
    expect(sheet).not.toContain('<f>');
  });
});
