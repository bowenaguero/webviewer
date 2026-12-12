// Web Worker for parsing browser history SQLite files
// This is the source file that gets bundled to public/historyParser.worker.js

import { WORKER_CHUNK_SIZE } from '../../lib/constants/browser';
import { estimateTotalRows, extensionRows, historyRows, isExtensionJson } from '../../lib/browser-parser';
import { isSqliteHeader } from '../../lib/sqlite';
import { createIndexBuilder, indexTransferables } from '../../lib/history-index';
import { summarizeIndex } from '../../lib/history-index-query';
import type { SqlDatabase } from '../../lib/browser-parser/types';
import type { HistoryRow } from '../../lib/types';
import type { ParseRequestOptions, ParserRequest, ParserResponse } from './protocol';
import { addRowStats, attachStats, createStats } from './stats';

interface ClosableDatabase extends SqlDatabase {
  close(): void;
}

interface SqlJs {
  Database: new (data: Uint8Array) => ClosableDatabase;
}

// The worker lib is not loaded alongside the DOM lib, so the scope is described by hand.
const scope = self as unknown as {
  location: Location;
  onmessage: ((event: MessageEvent<ParserRequest>) => void) | null;
  postMessage(message: ParserResponse, transfer?: Transferable[]): void;
  importScripts(...urls: string[]): void;
  initSqlJs(options: { locateFile: () => string }): Promise<SqlJs>;
};

const PASS_YIELD_ROWS = 50000;
const MAX_INFLIGHT_CHUNKS = 16;

let inflight = 0;
let roomWaiter: (() => void) | null = null;

const yieldToMessages = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

const waitForRoom = () => {
  if (inflight < MAX_INFLIGHT_CHUNKS || cancelRequested) return yieldToMessages();
  return new Promise<void>((resolve) => {
    roomWaiter = resolve;
  });
};

const releaseRoom = () => {
  if (inflight < MAX_INFLIGHT_CHUNKS && roomWaiter) {
    const resolve = roomWaiter;
    roomWaiter = null;
    resolve();
  }
};

// Global SQL instance. The loader and wasm are copied from node_modules/sql.js
// into public/ by scripts/build-worker.mjs so parsing never contacts a CDN.
let SQL: SqlJs | null = null;

const loadSql = async (wasmUrl: string) => {
  if (SQL) return;
  scope.importScripts(new URL('/sql-wasm.js', scope.location.origin).href);
  SQL = await scope.initSqlJs({ locateFile: () => wasmUrl });
};

const readJsonRows = (bytes: Uint8Array, options: ParseRequestOptions) => {
  const data = JSON.parse(new TextDecoder().decode(bytes));
  return isExtensionJson(data) ? extensionRows(data, options) : [];
};

// Main parsing function
const parseHistory = async (
  data: ArrayBuffer | Uint8Array,
  wasmUrl: string,
  { idOffset = 0, browser }: ParseRequestOptions = {},
) => {
  const uint8Array = data instanceof Uint8Array ? data : new Uint8Array(data);

  try {
    scope.postMessage({
      type: 'PROGRESS',
      payload: { stage: 'init', message: 'Initializing database engine...', percent: 0 },
    });

    const isDatabase = isSqliteHeader(uint8Array);
    if (isDatabase) await loadSql(wasmUrl);
    const db = isDatabase ? new SQL!.Database(uint8Array) : null;
    const jsonRows = isDatabase ? null : readJsonRows(uint8Array, { browser });
    const rowSource = (): Iterable<HistoryRow> => (db ? historyRows(db, { browser }) : jsonRows!);

    scope.postMessage({
      type: 'PROGRESS',
      payload: { stage: 'counting', message: 'Analyzing database...', percent: 2 },
    });

    const totalRows = db ? estimateTotalRows(db) : Math.max(jsonRows!.length, 1);

    scope.postMessage({
      type: 'PROGRESS',
      payload: {
        stage: 'collecting',
        message: 'Collecting history data...',
        percent: 5,
        totalRows,
      },
    });

    // Pass 1 only counts. Rows are never held, so memory stays flat on huge files.
    const stats = createStats();
    let collected = 0;
    for (const row of rowSource()) {
      addRowStats(stats, row);
      collected += 1;
      if (collected % PASS_YIELD_ROWS === 0) {
        scope.postMessage({
          type: 'PROGRESS',
          payload: {
            stage: 'collecting',
            message: 'Collecting history data...',
            percent: Math.min(45, 5 + Math.round((collected / totalRows) * 40)),
            processedRows: collected,
            totalRows,
          },
        });
        await yieldToMessages();
        if (cancelRequested) return;
      }
    }

    // Pass 2 re-reads the file, attaches the counts, and streams chunks to be saved.
    const builder = createIndexBuilder();
    const stamp = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    let streamedRows = 0;
    let chunk: HistoryRow[] = [];

    const flush = async () => {
      inflight += 1;
      scope.postMessage({
        type: 'CHUNK',
        payload: {
          items: chunk,
          progress: Math.min(99, 50 + Math.round((streamedRows / collected) * 49)),
          processedRows: streamedRows,
          totalRows: collected,
        },
      });
      chunk = [];
      await waitForRoom();
    };

    for (const row of rowSource()) {
      attachStats(row, stats.urlStats, stats.domainStats, stats.apexDomainStats, stats.referrerStats);
      streamedRows += 1;
      row.id = idOffset + streamedRows;
      builder.add(row, row.id);
      chunk.push(row);
      if (chunk.length >= WORKER_CHUNK_SIZE) {
        await flush();
        if (cancelRequested) return;
      }
    }
    if (chunk.length > 0) await flush();
    if (cancelRequested) return;

    db?.close();

    const index = builder.finish(stamp);
    const summary = summarizeIndex(index);
    scope.postMessage(
      {
        type: 'COMPLETE',
        payload: { totalProcessed: streamedRows, summary: { ...summary, stamp }, index },
      },
      indexTransferables(index),
    );
  } catch (error) {
    const failure = error as Error;
    let message = failure.message;

    if (error instanceof SyntaxError) {
      message = 'This file is not a browser database or extension list.';
    } else if (message.includes('not a database') || message.includes('file is not a database')) {
      message = 'Invalid database file. Please upload a valid browser history file.';
    } else if (message.includes('WASM')) {
      message = 'Failed to load database engine. Please refresh and try again.';
    }

    scope.postMessage({
      type: 'ERROR',
      payload: { message, stack: failure.stack },
    });
  }
};

let cancelRequested = false;

// Message handler
scope.onmessage = function (event) {
  const request = event.data;

  if (request.type === 'CHUNK_SAVED') {
    inflight = Math.max(0, inflight - 1);
    releaseRoom();
  } else if (request.type === 'PARSE_HISTORY') {
    const { payload } = request;
    cancelRequested = false;
    inflight = 0;
    roomWaiter = null;
    parseHistory(payload.data, payload.wasmUrl, payload.options)
      .catch((err: Error) => {
        if (cancelRequested) return;
        scope.postMessage({
          type: 'ERROR',
          payload: { message: err.message, stack: err.stack },
        });
      });
  } else if (request.type === 'CANCEL') {
    cancelRequested = true;
    inflight = 0;
    releaseRoom();
    scope.postMessage({ type: 'CANCELLED' });
  }
};
