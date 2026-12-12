import { describe, it, expect } from 'vitest';
import { MAX_CHAIN_DEPTH } from './constants/browser';
import type { HistoryRow } from './types';
import { buildDownloadOrigin, buildVisitPath, pivotBounds } from './chains';

const visit = (
  visitId: number,
  fromVisit: number | undefined,
  url: string,
  visitTime = visitId * 1000,
): HistoryRow => ({
  visitId,
  fromVisit,
  url,
  visitTime,
  eventType: 'Visit',
});

const lookupFrom = (rows: HistoryRow[]) => async (id: number) => rows.find((row) => row.visitId === id) || null;

describe('buildVisitPath', () => {
  it('returns the visit alone when it has no parent', async () => {
    const root = visit(1, undefined, 'https://a.test');
    expect(await buildVisitPath(root, lookupFrom([root]))).toEqual([root]);
  });

  it('walks from_visit back to the start, oldest first', async () => {
    const rows = [
      visit(1, undefined, 'https://a.test'),
      visit(2, 1, 'https://a.test/go'),
      visit(3, 2, 'https://b.test'),
    ];
    const path = await buildVisitPath(rows[2], lookupFrom(rows));
    expect(path.map((row) => row.visitId)).toEqual([1, 2, 3]);
  });

  it('stops at a parent that is not in the file', async () => {
    const child = visit(5, 4, 'https://b.test');
    const path = await buildVisitPath(child, lookupFrom([child]));
    expect(path).toEqual([child]);
  });

  it('stops on a loop', async () => {
    const rows = [visit(1, 2, 'https://a.test'), visit(2, 1, 'https://b.test')];
    const path = await buildVisitPath(rows[0], lookupFrom(rows));
    expect(path.map((row) => row.visitId)).toEqual([2, 1]);
  });

  it('caps the chain length', async () => {
    const rows = Array.from({ length: MAX_CHAIN_DEPTH + 10 }, (_, index) =>
      visit(index + 1, index, `https://a.test/${index}`),
    );
    const path = await buildVisitPath(rows[rows.length - 1], lookupFrom(rows));
    expect(path).toHaveLength(MAX_CHAIN_DEPTH);
  });
});

describe('buildDownloadOrigin', () => {
  const rows = [visit(1, undefined, 'https://a.test'), visit(2, 1, 'https://a.test/page')];
  const getVisit = lookupFrom(rows);

  it('follows fromVisit when the download carries one', async () => {
    const download: HistoryRow = { eventType: 'Download', fromVisit: 2, visitTime: 9000 };
    const { path } = await buildDownloadOrigin(download, {
      getVisit,
      findVisit: async () => null,
    });
    expect(path.map((row) => row.visitId)).toEqual([1, 2]);
  });

  it('falls back to the latest visit of the referrer before the download', async () => {
    const calls: [string, number][] = [];
    const download: HistoryRow = {
      eventType: 'Download',
      referrer: 'https://a.test/page',
      visitTime: 9000,
    };
    const { path, referrer } = await buildDownloadOrigin(download, {
      getVisit,
      findVisit: async (url: string, before: number) => {
        calls.push([url, before]);
        return rows[1];
      },
    });
    expect(calls).toEqual([['https://a.test/page', 9000]]);
    expect(path.map((row) => row.visitId)).toEqual([1, 2]);
    expect(referrer).toBe('https://a.test/page');
  });

  it('tries the tab referrer when the tab URL has no visit', async () => {
    const download: HistoryRow = {
      eventType: 'Download',
      referrer: 'https://x.test',
      additionalFields: { tabReferrerUrl: 'https://a.test/page' },
      visitTime: 9000,
    };
    const { path } = await buildDownloadOrigin(download, {
      getVisit,
      findVisit: async (url: string) => (url === 'https://a.test/page' ? rows[1] : null),
    });
    expect(path).toHaveLength(2);
  });

  it('returns an empty path when nothing matches', async () => {
    const download: HistoryRow = { eventType: 'Download', visitTime: 9000 };
    const result = await buildDownloadOrigin(download, { getVisit, findVisit: async () => null });
    expect(result).toEqual({ path: [], referrer: '' });
  });
});

describe('pivotBounds', () => {
  it('spans the minutes either side', () => {
    expect(pivotBounds(600000, 5)).toEqual({ start: 300000, end: 900000 });
  });
});
