import { describe, expect, it } from 'vitest';
import type { HistoryRow } from './types';
import { historyToCsv, historyToJson } from './export';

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
    expect(csv.split('\n')[0]).toBe('time,type,url,title,host,apex,referrer,fileName,filePath,browser');
    expect(csv).toContain('"Notes, draft"');
    expect(csv).toContain('https://example.com/files/a.zip');
    expect(JSON.parse(historyToJson(rows))[0].fileName).toBe('a.zip');
  });
});