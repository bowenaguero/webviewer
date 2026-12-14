// Web Worker for parsing browser history SQLite files
// This is the source file that gets bundled to public/historyParser.worker.js

import { WORKER_CHUNK_SIZE } from '../../lib/constants/browser';
import { detectChromiumBrowserFromDatabase, estimateTotalRows, historyRows } from '../../lib/browser-parser';
import { readJsonSource, readTextInfo } from '../../lib/browser-parser/json-sources';
import { mergeProfileInfo, type ProfileInfo } from '../../lib/profile/info';
import { isSqliteHeader } from '../../lib/sqlite';
import { createIndexBuilder, indexTransferables } from '../../lib/history-index';
import { summarizeIndex } from '../../lib/history-index-query';
import type { HistoryRow } from '../../lib/types';
import type { SqlDatabase } from '../../lib/browser-parser/types';
import type {
  ParseRequestOptions,
  ParserRequest,
  ParserResponse,
  ProfileFileResult,
  ProfileSourceRequest,
} from './protocol';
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

interface SourceLoader {
  name: string;
  label: string;
  size: number;
  load: () => Promise<Uint8Array>;
}

interface OpenSource {
  rows: () => Iterable<HistoryRow>;
  estimate: number;
  info: ProfileInfo;
  close: () => void;
}

const TEXT_INFO_FILES = ['last version', 'compatibility.ini'];

// Opens one file as a row source. A database streams rows from SQLite. A JSON file
// (extensions, bookmarks, preferences) is small enough to read at once.
const openSource = async (
  loader: SourceLoader,
  wasmUrl: string,
  options: ParseRequestOptions,
  onBrowser: (name: string) => void,
  seenExtensions: Set<string>,
): Promise<OpenSource> => {
  const bytes = await loader.load();
  const base = loader.name.split('/').pop()!.toLowerCase();

  if (TEXT_INFO_FILES.includes(base)) {
    return {
      rows: () => [],
      estimate: 0,
      info: readTextInfo(base, new TextDecoder().decode(bytes)),
      close() {},
    };
  }

  if (isSqliteHeader(bytes)) {
    await loadSql(wasmUrl);
    const db = new SQL!.Database(bytes);
    const detected = detectChromiumBrowserFromDatabase(db);
    if (detected !== 'Chromium') onBrowser(detected);
    return {
      rows: () => historyRows(db, { browser: options.browser }),
      estimate: estimateTotalRows(db),
      info: {},
      close: () => db.close(),
    };
  }

  const { rows, info } = readJsonSource(JSON.parse(new TextDecoder().decode(bytes)), { browser: options.browser });
  const unique = rows.filter((row) => {
    const id = row.eventType === 'Extension' ? String(row.additionalFields?.extensionId ?? '') : '';
    if (!id) return true;
    if (seenExtensions.has(id)) return false;
    seenExtensions.add(id);
    return true;
  });
  return { rows: () => unique, estimate: Math.max(unique.length, 1), info, close() {} };
};

const failureNote = (error: unknown) => {
  const message = (error as Error)?.message ?? '';
  if (error instanceof SyntaxError || /not a database|malformed|encrypted/i.test(message)) return 'Not readable (not a database or JSON file)';
  return 'Could not be read';
};

interface ParseMode {
  /** One file: errors stop the import. A profile skips the files it cannot read. */
  strict: boolean;
  idOffset?: number;
  browser?: string;
}

const parseSources = async (loaders: SourceLoader[], wasmUrl: string, mode: ParseMode) => {
  try {
    scope.postMessage({
      type: 'PROGRESS',
      payload: { stage: 'init', message: 'Initializing database engine...', percent: 0 },
    });

    let profileBrowser: string | undefined;
    const options: ParseRequestOptions = { browser: mode.browser };
    const resolveOptions = (): ParseRequestOptions => ({ ...options, browser: profileBrowser ?? mode.browser });
    const open = (loader: SourceLoader, seen: Set<string>) =>
      openSource(loader, wasmUrl, resolveOptions(), (name) => {
        profileBrowser ??= name;
      }, seen);

    scope.postMessage({
      type: 'PROGRESS',
      payload: { stage: 'counting', message: 'Analyzing database...', percent: 2 },
    });

    // Pass 1 only counts. Rows are never held, so memory stays flat on huge files.
    const stats = createStats();
    const notes = new Map<number, string>();
    const counts: number[] = loaders.map(() => 0);
    let info: ProfileInfo = {};
    let collected = 0;
    let seen = new Set<string>();

    for (const [index, loader] of loaders.entries()) {
      let source: OpenSource;
      try {
        source = await open(loader, seen);
      } catch (error) {
        if (mode.strict) throw error;
        notes.set(index, failureNote(error));
        continue;
      }
      info = mergeProfileInfo(info, source.info);
      try {
        const estimate = Math.max(source.estimate, 1);
        let inSource = 0;
        for (const row of source.rows()) {
          addRowStats(stats, row);
          collected += 1;
          inSource += 1;
          if (collected % PASS_YIELD_ROWS === 0) {
            scope.postMessage({
              type: 'PROGRESS',
              payload: {
                stage: 'collecting',
                message: 'Collecting history data...',
                percent: Math.min(45, 5 + Math.round(((index + Math.min(inSource / estimate, 1)) / loaders.length) * 40)),
                processedRows: collected,
                totalRows: Math.max(collected, estimate),
                file: loader.name,
              },
            });
            await yieldToMessages();
            if (cancelRequested) return;
          }
        }
        counts[index] = inSource;
      } catch (error) {
        if (mode.strict) throw error;
        notes.set(index, failureNote(error));
      } finally {
        source.close();
      }
      if (loaders.length > 1) {
        scope.postMessage({
          type: 'PROGRESS',
          payload: {
            stage: 'collecting',
            message: 'Collecting history data...',
            percent: Math.min(45, 5 + Math.round(((index + 1) / loaders.length) * 40)),
            file: loader.name,
          },
        });
      }
    }

    // Pass 2 re-reads each file, attaches the counts, and streams chunks to be saved.
    const builder = createIndexBuilder();
    const stamp = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const idOffset = mode.idOffset ?? 0;
    const browsers: (string | null)[] = loaders.map(() => null);
    let streamedRows = 0;
    let chunk: HistoryRow[] = [];
    seen = new Set<string>();

    const flush = async () => {
      inflight += 1;
      scope.postMessage({
        type: 'CHUNK',
        payload: {
          items: chunk,
          progress: Math.min(99, 50 + Math.round((streamedRows / Math.max(collected, 1)) * 49)),
          processedRows: streamedRows,
          totalRows: collected,
        },
      });
      chunk = [];
      await waitForRoom();
    };

    for (const [index, loader] of loaders.entries()) {
      if (notes.has(index)) continue;
      const source = await open(loader, seen);
      try {
        for (const row of source.rows()) {
          attachStats(row, stats.urlStats, stats.domainStats, stats.apexDomainStats, stats.referrerStats);
          streamedRows += 1;
          row.id = idOffset + streamedRows;
          browsers[index] ??= row.browser ?? null;
          builder.add(row, row.id);
          chunk.push(row);
          if (chunk.length >= WORKER_CHUNK_SIZE) {
            await flush();
            if (cancelRequested) return;
          }
        }
      } finally {
        source.close();
      }
    }
    if (chunk.length > 0) await flush();
    if (cancelRequested) return;

    const index = builder.finish(stamp);
    const summary = summarizeIndex(index);
    const files: ProfileFileResult[] = loaders.map((loader, position) => ({
      name: loader.name,
      size: loader.size,
      kind: loader.label,
      browser: browsers[position],
      total: counts[position],
      ...(notes.has(position) && { note: notes.get(position) }),
    }));
    scope.postMessage(
      {
        type: 'COMPLETE',
        payload: {
          totalProcessed: streamedRows,
          summary: { ...summary, stamp },
          index,
          ...(!mode.strict && { files, profile: info }),
          ...(mode.strict && Object.keys(info).length > 0 && { profile: info }),
        },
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

const parseHistory = (
  data: ArrayBuffer | Uint8Array,
  wasmUrl: string,
  { idOffset = 0, browser }: ParseRequestOptions = {},
) => {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  const loader: SourceLoader = { name: 'history', label: 'History', size: bytes.length, load: async () => bytes };
  return parseSources([loader], wasmUrl, { strict: true, idOffset, browser });
};

const parseProfile = (sources: ProfileSourceRequest[], wasmUrl: string, { browser }: ParseRequestOptions = {}) => {
  const loaders = sources.map<SourceLoader>((source) => ({
    name: source.name,
    label: source.label,
    size: source.file.size,
    load: async () => new Uint8Array(await source.file.arrayBuffer()),
  }));
  return parseSources(loaders, wasmUrl, { strict: false, browser });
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
  } else if (request.type === 'PARSE_PROFILE') {
    const { payload } = request;
    cancelRequested = false;
    inflight = 0;
    roomWaiter = null;
    parseProfile(payload.sources, payload.wasmUrl, payload.options)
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
