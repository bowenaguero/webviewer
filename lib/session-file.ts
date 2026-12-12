import type { HistoryRow } from './types';
import type { Investigation } from './investigation';
import type { StoredSummary } from './upload-summary';

export const SESSION_BATCH = 5000;

export interface SessionHeader {
  investigation: Investigation;
  rows: number;
  summary: StoredSummary | null;
}

type Row = HistoryRow & { id?: number };

const encoder = new TextEncoder();

export function isGzipHeader(bytes: Uint8Array) {
  return bytes.length >= 2 && bytes[0] === 0x1f && bytes[1] === 0x8b;
}

export function compressionSupported() {
  return typeof CompressionStream !== 'undefined' && typeof DecompressionStream !== 'undefined';
}

// Header line first, then one history row per line, all gzipped as one stream.
// Rows are pulled in batches, so a multi-million row history never sits in memory.
export function encodeSession(
  header: SessionHeader,
  batches: AsyncIterable<Row[]>,
  onProgress?: (rows: number) => void,
  signal?: AbortSignal,
) {
  const iterator = batches[Symbol.asyncIterator]();
  let sent = 0;
  let started = false;
  const source = new ReadableStream<Uint8Array>({
    async pull(controller) {
      if (signal?.aborted) {
        controller.error(new DOMException('Cancelled', 'AbortError'));
        return;
      }
      if (!started) {
        started = true;
        controller.enqueue(encoder.encode(`${JSON.stringify(header)}\n`));
        return;
      }
      const next = await iterator.next();
      if (next.done) {
        controller.close();
        return;
      }
      let text = '';
      for (const row of next.value) text += `${JSON.stringify(row)}\n`;
      sent += next.value.length;
      onProgress?.(sent);
      controller.enqueue(encoder.encode(text));
    },
    async cancel() {
      await iterator.return?.();
    },
  });
  return source.pipeThrough(new CompressionStream('gzip') as unknown as ReadableWritablePair<Uint8Array, Uint8Array>);
}

async function* lines(stream: ReadableStream<Uint8Array>) {
  type Pipe<I, O> = ReadableWritablePair<O, I>;
  const unzipped = stream.pipeThrough(new DecompressionStream('gzip') as unknown as Pipe<Uint8Array, Uint8Array>);
  const reader = unzipped.pipeThrough(new TextDecoderStream() as unknown as Pipe<Uint8Array, string>).getReader();
  let rest = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    rest += value;
    let start = 0;
    for (let at = rest.indexOf('\n', start); at >= 0; at = rest.indexOf('\n', start)) {
      yield rest.slice(start, at);
      start = at + 1;
    }
    rest = rest.slice(start);
  }
  if (rest.trim()) yield rest;
}

export async function decodeSession(stream: ReadableStream<Uint8Array>) {
  const iterator = lines(stream);
  const first = await iterator.next();
  if (first.done) throw new Error('This file is empty.');
  let header: SessionHeader;
  try {
    header = JSON.parse(first.value) as SessionHeader;
  } catch {
    throw new Error('This is not a saved investigation.');
  }
  async function* rows(): AsyncGenerator<Row[]> {
    let batch: Row[] = [];
    for await (const line of iterator) {
      batch.push(JSON.parse(line) as Row);
      if (batch.length >= SESSION_BATCH) {
        yield batch;
        batch = [];
      }
    }
    if (batch.length) yield batch;
  }
  return { header, rows: rows() };
}

export async function readAll(stream: ReadableStream<Uint8Array>) {
  const parts: Uint8Array[] = [];
  const reader = stream.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value);
  }
  return new Blob(parts as BlobPart[], { type: 'application/gzip' });
}

// Measured on the 500k-visit sample after gzip. Only used to tell people roughly
// how big the file will be before they save it.
export const ESTIMATED_BYTES_PER_ROW = 60;
