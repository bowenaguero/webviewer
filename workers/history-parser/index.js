// Web Worker for parsing browser history SQLite files
// This is the source file that gets bundled to public/historyParser.worker.js

import { WORKER_CHUNK_SIZE } from '../../lib/constants/browser';
import { collectHistoryRows, estimateTotalRows } from '../../lib/browser-parser';
import { summarizeRows } from '../../lib/upload-summary';
import { buildStats, attachStats } from './stats';

// Global SQL instance. The loader and wasm are copied from node_modules/sql.js
// into public/ by scripts/build-worker.mjs so parsing never contacts a CDN.
let SQL = null;

// Main parsing function
const parseHistory = async (data, wasmUrl) => {
  const uint8Array = data instanceof Uint8Array ? data : new Uint8Array(data);

  try {
    self.postMessage({
      type: 'PROGRESS',
      payload: { stage: 'init', message: 'Initializing database engine...', percent: 0 },
    });

    if (!SQL) {
      importScripts(new URL('/sql-wasm.js', self.location.origin).href);
      SQL = await initSqlJs({
        locateFile: () => wasmUrl,
      });
    }

    const db = new SQL.Database(uint8Array);

    self.postMessage({
      type: 'PROGRESS',
      payload: { stage: 'counting', message: 'Analyzing database...', percent: 2 },
    });

    const totalRows = estimateTotalRows(db);

    self.postMessage({
      type: 'PROGRESS',
      payload: {
        stage: 'collecting',
        message: 'Collecting history data...',
        percent: 5,
        totalRows,
      },
    });

    // PASS 1: Collect all rows
    const allRows = [];
    const collectedRows = collectHistoryRows(db, (transformed, index) => {
      allRows.push(transformed);

      if (index % 5000 === 0) {
        const progress = Math.min(45, 5 + Math.round((index / totalRows) * 40));
        self.postMessage({
          type: 'PROGRESS',
          payload: {
            stage: 'collecting',
            message: 'Collecting history data...',
            percent: progress,
            processedRows: index,
            totalRows,
          },
        });
      }
    });

    db.close();

    self.postMessage({
      type: 'PROGRESS',
      payload: {
        stage: 'stats',
        message: 'Calculating statistics...',
        percent: 50,
        processedRows: collectedRows,
        totalRows: collectedRows,
      },
    });

    // Build statistics from all collected rows
    const { urlStats, domainStats, apexDomainStats, referrerStats } = buildStats(allRows);

    self.postMessage({
      type: 'PROGRESS',
      payload: {
        stage: 'streaming',
        message: 'Processing results...',
        percent: 55,
        processedRows: 0,
        totalRows: allRows.length,
      },
    });

    // PASS 2: Stream rows with stats attached
    let streamedRows = 0;
    let chunk = [];

    for (const row of allRows) {
      attachStats(row, urlStats, domainStats, apexDomainStats, referrerStats);
      chunk.push(row);
      streamedRows++;

      if (chunk.length >= WORKER_CHUNK_SIZE) {
        const progress = Math.min(99, 55 + Math.round((streamedRows / allRows.length) * 44));

        self.postMessage({
          type: 'CHUNK',
          payload: {
            items: chunk,
            progress,
            processedRows: streamedRows,
            totalRows: allRows.length,
          },
        });

        chunk = [];

        // Yield so a cancel message can land, then stop the stream.
        await new Promise((resolve) => setTimeout(resolve, 0));
        if (cancelRequested) return;
      }
    }

    // Send remaining items
    if (chunk.length > 0) {
      self.postMessage({
        type: 'CHUNK',
        payload: {
          items: chunk,
          progress: 99,
          processedRows: streamedRows,
          totalRows: allRows.length,
        },
      });
    }

    self.postMessage({
      type: 'COMPLETE',
      payload: {
        totalProcessed: streamedRows,
        summary: summarizeRows(allRows),
      },
    });
  } catch (error) {
    let message = error.message;

    if (message.includes('not a database') || message.includes('file is not a database')) {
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

  if (type === 'PARSE_HISTORY') {
    cancelRequested = false;
    parseHistory(payload.data, payload.wasmUrl)
      .catch(err => {
        if (cancelRequested) return;
        self.postMessage({
          type: 'ERROR',
          payload: { message: err.message, stack: err.stack },
        });
      });
  } else if (type === 'CANCEL') {
    cancelRequested = true;
    self.postMessage({ type: 'CANCELLED' });
  }
};
