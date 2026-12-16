'use client';

import type {
  ParserRequest,
  ParseRequestOptions,
  ParserResponse,
  ProgressPayload,
} from '@/workers/history-parser/protocol';
import db from '@/lib/db';
import { type HistoryIndex, assignProfile, indexFromRecords, indexRecords, mergeIndexes } from '@/lib/history-index';
import { MAX_PROFILES, type ProfileMeta, profileName, withCounts } from '@/lib/profiles';
import { summarizeIndex } from '@/lib/history-index-query';
import { type SaveSnapshot, createWriteQueue } from '@/lib/save-queue';
import { type DetectedProfile } from '@/lib/profile/detect';
import { mergeProfileInfo } from '@/lib/profile/info';
import { profileLabel } from '@/lib/profile/label';
import type { HistoryRow } from '@/lib/types';
import { type StoredSummary, describeFile, summaryFiles } from '@/lib/upload-summary';
import { useCallback, useEffect, useRef, useState } from 'react';

type Progress = Omit<ProgressPayload, 'stage'> & { stage: string };

interface AppendState {
  baseSummary: StoredSummary;
  offset: number;
  // True when the file is another profile, not an extra file of the first one.
  profile: boolean;
}

// A detected profile folder, or one history file.
export type ImportItem = DetectedProfile | File;

export interface AddOptions {
  append?: boolean;
  profile?: boolean;
}

// The profile code written onto rows being saved. The first profile is left untagged.
const rowTag = { code: 0 };

const INITIAL_SAVE: SaveSnapshot = { active: false, saved: 0, total: 0, error: null };


const clearStores = () =>
  Promise.all([db.history.clear(), db.summary.clear(), db.index.clear()]);

const storeIndex = (index: HistoryIndex) =>
  db.transaction('rw', db.index, async () => {
    await db.index.clear();
    await db.index.bulkPut(indexRecords(index));
  });

const mergeStored = async (extra: HistoryIndex, stamp: string) => {
  const base = indexFromRecords(await db.index.toArray());
  return base ? mergeIndexes(base, extra, stamp) : extra;
};

const wasmUrl = () => `${window.location.origin}/sql-wasm.wasm`;

// Ids are not contiguous once a profile has been removed, so the next file starts after the largest.
const highestStoredId = async () => {
  const column = (await db.index.get('col:ids'))?.data as Uint32Array | undefined;
  let highest = 0;
  if (column) for (let i = 0; i < column.length; i += 1) if (column[i] > highest) highest = column[i];
  return highest;
};

// The first profile, named from what its file says.
const firstProfile = (summary: StoredSummary): ProfileMeta => ({
  name: profileName({ info: summary.profile, browser: summary.browser, fileName: summary.fileName }),
  browser: summary.browser,
  fileName: summary.fileName,
  total: summary.total ?? 0,
});

const joinNames = (first?: string | null, second?: string | null) => [first, second].filter(Boolean).join(' + ') || null;

export function useHistoryWorker() {
  const workerRef = useRef<Worker | null>(null);
  const fileRef = useRef<{ name: string; size: number | null }>({ name: '', size: null });
  const summaryRef = useRef<StoredSummary | null>(null);
  const indexRef = useRef<HistoryIndex | null>(null);
  const appendRef = useRef<AppendState | null>(null);
  const pendingRef = useRef<ImportItem[]>([]);
  const startNextRef = useRef<() => void>(() => {});
  const [queue] = useState(() =>
    createWriteQueue<HistoryRow>((items) =>
      db.history.bulkAdd(rowTag.code ? items.map((item) => ({ ...item, profile: rowTag.code })) : items),
    ),
  );
  const [progress, setProgress] = useState<Progress | null>(null);
  const [error, setError] = useState<{ message: string; stack?: string } | null>(null);
  const [summary, setSummary] = useState<StoredSummary | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [save, setSave] = useState<SaveSnapshot>(INITIAL_SAVE);
  const [summaryStored, setSummaryStored] = useState(false);

  useEffect(() => {
    const finishAppend = async (next: StoredSummary, index: HistoryIndex) => {
      const { baseSummary, profile: isProfile } = appendRef.current!;
      const known = baseSummary.profiles ?? [firstProfile(baseSummary)];
      const code = isProfile ? known.length : 0;
      const merged = await mergeStored(isProfile ? assignProfile(index, code) : index, next.stamp as string);
      await storeIndex(merged);
      const profiles = isProfile
        ? withCounts(
            [
              ...known,
              {
                name: profileName({
                  info: next.profile,
                  browser: next.browser,
                  fileName: next.fileName,
                  taken: known.map((item) => item.name),
                }),
                browser: next.browser,
                fileName: next.fileName,
                total: 0,
              },
            ],
            merged.columns.profile,
          )
        : baseSummary.profiles;
      const combined = {
        ...summarizeIndex(merged),
        stamp: next.stamp,
        fileName: joinNames(baseSummary.fileName, next.fileName),
        files: [...summaryFiles(baseSummary), ...(next.files ?? [])],
        ...(profiles && { profiles }),
        // One profile card would mix people, so it is kept only while there is one profile.
        ...(!isProfile && (baseSummary.profile || next.profile) && { profile: mergeProfileInfo(baseSummary.profile, next.profile) }),
      };
      await db.summary.put({ id: 'current', ...combined });
      appendRef.current = null;
      return combined;
    };

    const storeSummary = (snap: SaveSnapshot) => {
      const next = summaryRef.current;
      if (!snap.active && !snap.error && next && snap.saved > 0) {
        const index = indexRef.current;
        indexRef.current = null;
        summaryRef.current = null;
        const stored = appendRef.current
          ? finishAppend(next, index!).then(setSummary)
          : Promise.resolve(index && storeIndex(index)).then(() => db.summary.put({ id: 'current', ...next }));
        stored
          .then(() => {
            rowTag.code = 0;
            setSummaryStored(true);
            setSave(snap);
            if (pendingRef.current.length) startNextRef.current();
          })
          .catch((err) => {
            console.error(err);
            pendingRef.current = [];
            setIsProcessing(false);
            setSave({ ...snap, error: 'save-failed' });
          });
        return;
      }
      setSave(snap);
    };
    const unsubscribe = queue.subscribe(storeSummary);
    const worker = new Worker('/historyParser.worker.js');
    workerRef.current = worker;

    worker.onmessage = (event: MessageEvent<ParserResponse>) => {
      const message = event.data;

      switch (message.type) {
        case 'PROGRESS':
          setProgress(message.payload);
          break;

        case 'CHUNK': {
          const { payload } = message;
          queue
            .enqueue(payload.items, payload.totalRows)
            .catch(() => {})
            .finally(() => worker.postMessage({ type: 'CHUNK_SAVED' }));
          setProgress({
            stage: 'processing',
            message: `Processed ${payload.processedRows.toLocaleString()} rows...`,
            percent: payload.progress,
            processedRows: payload.processedRows,
            totalRows: payload.totalRows,
          });
          break;
        }

        case 'COMPLETE': {
          const { payload } = message;
          if (appendRef.current && !payload.totalProcessed) {
            appendRef.current = null;
            rowTag.code = 0;
            pendingRef.current = [];
            setError({ message: 'This file has no history, login, cookie, form, bookmark, or extension rows.' });
            setIsProcessing(false);
            break;
          }
          const parsed: StoredSummary = payload.summary || { total: payload.totalProcessed || 0 };
          const { name, size } = fileRef.current;
          const nextSummary = {
            ...parsed,
            fileName: name || null,
            files: payload.files ?? [describeFile({ name, size, summary: parsed })],
            ...(payload.profile && Object.keys(payload.profile).length > 0 && { profile: payload.profile }),
          };
          summaryRef.current = nextSummary;
          indexRef.current = (payload.index as HistoryIndex) || null;
          setSummary(appendRef.current ? null : nextSummary);
          storeSummary(queue.snapshot());
          setProgress({
            stage: 'complete',
            message: 'Ready',
            percent: 100,
            processedRows: payload.totalProcessed,
          });
          if (!pendingRef.current.length) setIsProcessing(false);
          break;
        }

        case 'CANCELLED':
          setProgress(null);
          setIsProcessing(false);
          break;

        case 'ERROR':
          setError(message.payload);
          setIsProcessing(false);
          break;
      }
    };

    worker.onerror = (workerError) => {
      console.error('Worker error:', workerError);
      setError({ message: workerError.message || 'Worker error occurred' });
      setIsProcessing(false);
    };

    return () => {
      unsubscribe();
      worker.terminate();
    };
  }, [queue]);

  const begin = useCallback(async (label: { name: string; size: number | null }, { append = false, profile = false }: AddOptions = {}) => {
    fileRef.current = label;
    summaryRef.current = null;
    appendRef.current = null;
    setSummaryStored(false);
    setIsProcessing(true);
    setError(null);
    setSummary(null);
    setProgress({ stage: 'reading', message: 'Reading the file…', percent: 2 });

    await queue.settle();
    queue.reset();

    const baseSummary = append || profile ? await db.summary.get('current') : null;
    let options: ParseRequestOptions | undefined;
    if (baseSummary) {
      const known = baseSummary.profiles?.length ?? 1;
      if (profile && known >= MAX_PROFILES) {
        setError({ message: `Up to ${MAX_PROFILES} profiles can be open at once. Remove one first.` });
        setIsProcessing(false);
        return null;
      }
      const offset = await highestStoredId();
      await db.history.where(':id').above(offset).delete();
      appendRef.current = { baseSummary, offset, profile };
      rowTag.code = profile ? known : 0;
      // Another profile may come from another browser, so only an extra file is told which one.
      options = { idOffset: offset, ...(!profile && { browser: baseSummary.browser ?? undefined }) };
    } else {
      await clearStores();
    }

    return options;
  }, [queue]);

  const parseHistory = useCallback(async (file: File, add: AddOptions = {}) => {
    if (!workerRef.current) return;
    const options = await begin({ name: file?.name || '', size: file?.size ?? null }, add);
    if (options === null) return;
    const uint8Array = new Uint8Array(await file.arrayBuffer());
    const request: ParserRequest = {
      type: 'PARSE_HISTORY',
      payload: { data: uint8Array, wasmUrl: wasmUrl(), options },
    };
    workerRef.current.postMessage(request);
  }, [begin]);

  // A whole profile is one import: every artifact file is read in the worker, one at a
  // time, into a single index.
  const parseProfile = useCallback(async (profile: DetectedProfile, add: AddOptions = {}) => {
    if (!workerRef.current) return;
    const total = profile.sources.reduce((sum, source) => sum + source.file.size, 0);
    const base = await begin({ name: profileLabel(profile), size: total }, add);
    if (base === null) return;
    const request: ParserRequest = {
      type: 'PARSE_PROFILE',
      payload: {
        sources: profile.sources.map(({ name, label, file }) => ({ name, label, file })),
        wasmUrl: wasmUrl(),
        options: { ...base, browser: profile.brand },
      },
    };
    workerRef.current.postMessage(request);
  }, [begin]);

  // Several profiles at once: the first replaces what is open (or joins it with `add`), the rest
  // follow one at a time, each as its own profile.
  const parseImports = useCallback(async (items: ImportItem[], add: AddOptions = {}) => {
    const [first, ...rest] = items;
    if (!first) return;
    pendingRef.current = rest;
    startNextRef.current = () => {
      const next = pendingRef.current.shift();
      if (!next) return;
      if ('sources' in next) void parseProfile(next, { profile: true });
      else void parseHistory(next, { profile: true });
    };
    if ('sources' in first) await parseProfile(first, add);
    else await parseHistory(first, add);
  }, [parseProfile, parseHistory]);

  const cancel = useCallback(() => {
    workerRef.current?.postMessage({ type: 'CANCEL' });
    setIsProcessing(false);
    setProgress(null);
  }, []);

  const reset = useCallback(() => {
    summaryRef.current = null;
    appendRef.current = null;
    indexRef.current = null;
    pendingRef.current = [];
    rowTag.code = 0;
    queue.reset();
    setSummaryStored(false);
    setSave(INITIAL_SAVE);
    setSummary(null);
    setProgress(null);
    setError(null);
    setIsProcessing(false);
  }, [queue]);

  const cancelSave = useCallback(async () => {
    const append = appendRef.current;
    summaryRef.current = null;
    queue.reset();
    await queue.settle();
    if (append) await db.history.where(':id').above(append.offset).delete();
    else await clearStores();
    reset();
  }, [queue, reset]);

  return {
    parseHistory,
    parseProfile,
    parseImports,
    cancel,
    cancelSave,
    reset,
    progress,
    error,
    summary,
    isProcessing,
    save,
    summaryStored,
  };
}
