import { describe, expect, it } from 'vitest';
import { buildInvestigation } from './investigation';
import { SESSION_BATCH, decodeSession, encodeSession, isGzipHeader, readAll } from './session-file';
import type { HistoryRow } from './types';

const investigation = buildInvestigation({
  annotations: [],
  iocs: null,
  view: '?q=a',
  summary: { fileName: 'History', browser: 'Chrome', total: 3 },
});

function row(id: number): HistoryRow {
  return { id, visitTime: id * 1000, eventType: 'Visit', url: `https://a.test/${id}`, title: 'A\nline "quoted"' };
}

async function* batchesOf(count: number): AsyncGenerator<HistoryRow[]> {
  let batch: HistoryRow[] = [];
  for (let id = 1; id <= count; id += 1) {
    batch.push(row(id));
    if (batch.length === 2000) {
      yield batch;
      batch = [];
    }
  }
  if (batch.length) yield batch;
}

describe('session file', () => {
  it('round-trips the header and every row, including awkward text', async () => {
    const progress: number[] = [];
    const blob = await readAll(encodeSession({ investigation, rows: 7, summary: null }, batchesOf(7), (n) => progress.push(n)));
    const bytes = new Uint8Array(await blob.arrayBuffer());
    expect(isGzipHeader(bytes)).toBe(true);
    const { header, rows } = await decodeSession(blob.stream());
    expect(header.rows).toBe(7);
    expect(header.investigation.view).toBe('q=a');
    const all: HistoryRow[] = [];
    for await (const batch of rows) all.push(...batch);
    expect(all).toEqual(Array.from({ length: 7 }, (_, i) => row(i + 1)));
    expect(progress).toEqual([7]);
  });

  it('streams more rows than one batch and keeps them in order', async () => {
    const count = SESSION_BATCH * 2 + 17;
    const blob = await readAll(encodeSession({ investigation, rows: count, summary: null }, batchesOf(count)));
    const { rows } = await decodeSession(blob.stream());
    let seen = 0;
    let batches = 0;
    for await (const batch of rows) {
      batches += 1;
      for (const item of batch) {
        seen += 1;
        expect(item.id).toBe(seen);
      }
    }
    expect(seen).toBe(count);
    expect(batches).toBe(3);
  });

  it('compresses repetitive history far below its raw size', async () => {
    const count = 20000;
    const blob = await readAll(encodeSession({ investigation, rows: count, summary: null }, batchesOf(count)));
    const raw = Array.from({ length: count }, (_, i) => JSON.stringify(row(i + 1))).join('\n').length;
    expect(blob.size).toBeLessThan(raw / 5);
  });

  it('stops when cancelled', async () => {
    const controller = new AbortController();
    const stream = encodeSession({ investigation, rows: 9, summary: null }, batchesOf(50000), (n) => n > 2000 && controller.abort(), controller.signal);
    await expect(readAll(stream)).rejects.toThrow();
  });

  it('rejects text that is not a session', async () => {
    const plain = new Blob(['hello']).stream().pipeThrough(new CompressionStream('gzip'));
    await expect(decodeSession(plain)).rejects.toThrow('not a saved investigation');
  });
});
