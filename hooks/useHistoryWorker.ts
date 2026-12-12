'use client';

import type {
  ParserRequest,
  ParserResponse,
  ProgressPayload,
} from '@/workers/history-parser/protocol';
import db from '@/lib/db';
import { type HistoryIndex, indexFromRecords, indexRecords, mergeIndexes } from '@/lib/history-index';
import { summarizeIndex } from '@/lib/history-index-query';
import { type SaveSnapshot, createWriteQueue } from '@/lib/save-queue';
import type { HistoryRow } from '@/lib/types';
import { type StoredSummary, describeFile, summaryFiles } from '@/lib/upload-summary';
import { useCallback, useEffect, useRef, useState } from 'react';

type Progress = Omit<ProgressPayload, 'stage'> & { stage: string };

interface AppendState {
  baseSummary: StoredSummary;
  offset: number;
}

const INITIAL_SAVE: SaveSnapshot = { active: false, saved: 0, total: 0, error: null };

const writeChunk = (items: HistoryRow[]) => db.history.bulkAdd(items);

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

const joinNames = (first?: string | null, second?: string | null) => [first, second].filter(Boolean).join(' + ') || null;

export function useHistoryWorker() {
  const workerRef = useRef<Worker | null>(null);
  const fileRef = useRef<{ name: string; size: number | null }>({ name: '', size: null });
  const summaryRef = useRef<StoredSummary | null>(null);
  const indexRef = useRef<HistoryIndex | null>(null);
  const appendRef = useRef<AppendState | null>(null);
  const [queue] = useState(() => createWriteQueue<HistoryRow>(writeChunk));
  const [progress, setProgress] = useState<Progress | null>(null);
  const [error, setError] = useState<{ message: string; stack?: string } | null>(null);
  const [summary, setSummary] = useState<StoredSummary | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [save, setSave] = useState<SaveSnapshot>(INITIAL_SAVE);
  const [summaryStored, setSummaryStored] = useState(false);

  useEffect(() => {
    const finishAppend = async (next: StoredSummary, index: HistoryIndex) => {
      const { baseSummary } = appendRef.current!;
      const merged = await mergeStored(index, next.stamp as string);
      await storeIndex(merged);
      const combined = {
        ...summarizeIndex(merged),
        stamp: next.stamp,
        fileName: joinNames(baseSummary.fileName, next.fileName),
        files: [...summaryFiles(baseSummary), ...(next.files ?? [])],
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
            setSummaryStored(true);
            setSave(snap);
          })
          .catch((err) => {
            console.error(err);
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
            setError({ message: 'This file has no history, login, cookie, form, or extension rows.' });
            setIsProcessing(false);
            break;
          }
          const parsed: StoredSummary = payload.summary || { total: payload.totalProcessed || 0 };
          const { name, size } = fileRef.current;
          const nextSummary = {
            ...parsed,
            fileName: name || null,
            files: [describeFile({ name, size, summary: parsed })],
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
          setIsProcessing(false);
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

  const parseHistory = useCallback(async (file: File, { append = false } = {}) => {
    if (!workerRef.current) return;

    fileRef.current = { name: file?.name || '', size: file?.size ?? null };
    summaryRef.current = null;
    appendRef.current = null;
    setSummaryStored(false);
    setIsProcessing(true);
    setError(null);
    setSummary(null);
    setProgress({ stage: 'reading', message: 'Reading the file…', percent: 2 });

    await queue.settle();
    queue.reset();

    const baseSummary = append ? await db.summary.get('current') : null;
    let options: { idOffset: number; browser?: string | null } | undefined;
    if (baseSummary) {
      const offset = baseSummary.total as number;
      await db.history.where(':id').above(offset).delete();
      appendRef.current = { baseSummary, offset };
      options = { idOffset: offset, browser: baseSummary.browser as string | undefined };
    } else {
      await clearStores();
    }

    const arrayBuffer = await file.arrayBuffer();
    const uint8Array = new Uint8Array(arrayBuffer);
    const wasmUrl = `${window.location.origin}/sql-wasm.wasm`;

    const request: ParserRequest = {
      type: 'PARSE_HISTORY',
      payload: { data: uint8Array, wasmUrl, options },
    };
    workerRef.current.postMessage(request);
  }, [queue]);

  const cancel = useCallback(() => {
    workerRef.current?.postMessage({ type: 'CANCEL' });
    setIsProcessing(false);
    setProgress(null);
  }, []);

  const reset = useCallback(() => {
    summaryRef.current = null;
    appendRef.current = null;
    indexRef.current = null;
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
