// Web Worker for parsing browser history SQLite files
// This is the source file that gets bundled to public/historyParser.worker.js

import { WORKER_CHUNK_SIZE } from '../../lib/constants/browser';
import { estimateTotalRows, extensionRows, historyRows, isExtensionJson } from '../../lib/browser-parser';
import { isSqliteHeader } from '../../lib/sqlite';
import { createIndexBuilder, indexTransferables } from '../../lib/history-index';
import { summarizeIndex } from '../../lib/history-index-query';
import { addRowStats, attachStats, createStats } from './stats';

const PASS_YIELD_ROWS = 50000;
const MAX_INFLIGHT_CHUNKS = 16;

let inflight = 0;
let roomWaiter = null;

const yieldToMessages = () => new Promise((resolve) => setTimeout(resolve, 0));

const waitForRoom = () => {
  if (inflight < MAX_INFLIGHT_CHUNKS || cancelRequested) return yieldToMessages();
  return new Promise((resolve) => {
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
let SQL = null;

const loadSql = async (wasmUrl) => {
  if (SQL) return;
  importScripts(new URL('/sql-wasm.js', self.location.origin).href);
  SQL = await initSqlJs({ locateFile: () => wasmUrl });
};

const readJsonRows = (bytes, options) => {
  const data = JSON.parse(new TextDecoder().decode(bytes));
  return isExtensionJson(data) ? extensionRows(data, options) : [];
};

// Main parsing function
const parseHistory = async (data, wasmUrl, { idOffset = 0, browser } = {}) => {
  const uint8Array = data instanceof Uint8Array ? data : new Uint8Array(data);

  try {
    self.postMessage({
      type: 'PROGRESS',
      payload: { stage: 'init', message: 'Initializing database engine...', percent: 0 },
    });

    const isDatabase = isSqliteHeader(uint8Array);
    if (isDatabase) await loadSql(wasmUrl);
    const db = isDatabase ? new SQL.Database(uint8Array) : null;
    const jsonRows = isDatabase ? null : readJsonRows(uint8Array, { browser });
    const rowSource = () => (db ? historyRows(db, { browser }) : jsonRows);

    self.postMessage({
      type: 'PROGRESS',
      payload: { stage: 'counting', message: 'Analyzing database...', percent: 2 },
    });

    const totalRows = db ? estimateTotalRows(db) : Math.max(jsonRows.length, 1);

    self.postMessage({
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
        self.postMessage({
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
    let chunk = [];

    const flush = async () => {
      inflight += 1;
      self.postMessage({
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
    self.postMessage(
      {
        type: 'COMPLETE',
        payload: { totalProcessed: streamedRows, summary: { ...summary, stamp }, index },
      },
      indexTransferables(index),
    );
  } catch (error) {
    let message = error.message;

    if (error instanceof SyntaxError) {
      message = 'This file is not a browser database or extension list.';
    } else if (message.includes('not a database') || message.includes('file is not a database')) {
      message = 'Invalid database file. Please upload a valid browser history file.';
    } else if (message.includes('WASM')) {
      message = 'Failed to load database engine. Please refresh and try again.';
    }

    self.postMessage({
      type: 'ERROR',
      payload: { message, stack: error.stack },
    });
  }
};

let cancelRequested = false;

// Message handler
self.onmessage = function(event) {
  const { type, payload } = event.data;

  if (type === 'CHUNK_SAVED') {
    inflight = Math.max(0, inflight - 1);
    releaseRoom();
  } else if (type === 'PARSE_HISTORY') {
    cancelRequested = false;
    inflight = 0;
    roomWaiter = null;
    parseHistory(payload.data, payload.wasmUrl, payload.options)
      .catch(err => {
        if (cancelRequested) return;
        self.postMessage({
          type: 'ERROR',
          payload: { message: err.message, stack: err.stack },
        });
      });
  } else if (type === 'CANCEL') {
    cancelRequested = true;
    inflight = 0;
    releaseRoom();
    self.postMessage({ type: 'CANCELLED' });
  }
};
