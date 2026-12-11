'use client';

import db from '@/lib/db';
import { indexRecords } from '@/lib/history-index';
import { createWriteQueue } from '@/lib/save-queue';
import { useCallback, useEffect, useRef, useState } from 'react';

const writeChunk = (items) => db.history.bulkAdd(items);

const clearStores = () =>
  Promise.all([db.history.clear(), db.summary.clear(), db.index.clear()]);

const storeIndex = (index) =>
  db.transaction('rw', db.index, async () => {
    await db.index.clear();
    await db.index.bulkPut(indexRecords(index));
  });

export function useHistoryWorker() {
  const workerRef = useRef(null);
  const fileNameRef = useRef('');
  const summaryRef = useRef(null);
  const indexRef = useRef(null);
  const [queue] = useState(() => createWriteQueue(writeChunk));
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState(null);
  const [summary, setSummary] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [save, setSave] = useState({ active: false, saved: 0, total: 0, error: null });
  const [summaryStored, setSummaryStored] = useState(false);

  useEffect(() => {
    const storeSummary = (snap) => {
      const next = summaryRef.current;
      if (!snap.active && !snap.error && next && snap.saved > 0) {
        const index = indexRef.current;
        indexRef.current = null;
        Promise.resolve(index && storeIndex(index))
          .then(() => db.summary.put({ id: 'current', ...next }))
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

    worker.onmessage = (event) => {
      const { type, payload } = event.data;

      switch (type) {
        case 'PROGRESS':
          setProgress(payload);
          break;

        case 'CHUNK':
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

        case 'COMPLETE': {
          const nextSummary = {
            ...(payload.summary || { total: payload.totalProcessed || 0 }),
            fileName: fileNameRef.current || null,
          };
          summaryRef.current = nextSummary;
          indexRef.current = payload.index || null;
          setSummary(nextSummary);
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
          setError(payload);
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

  const parseHistory = useCallback(async (file) => {
    if (!workerRef.current) return;

    fileNameRef.current = file?.name || '';
    summaryRef.current = null;
    setSummaryStored(false);
    setIsProcessing(true);
    setError(null);
    setSummary(null);
    setProgress({ stage: 'reading', message: 'Reading the file…', percent: 2 });

    await queue.settle();
    queue.reset();
    await clearStores();

    const arrayBuffer = await file.arrayBuffer();
    const uint8Array = new Uint8Array(arrayBuffer);
    const wasmUrl = `${window.location.origin}/sql-wasm.wasm`;

    workerRef.current.postMessage({
      type: 'PARSE_HISTORY',
      payload: { data: uint8Array, wasmUrl },
    });
  }, [queue]);

  const cancel = useCallback(() => {
    workerRef.current?.postMessage({ type: 'CANCEL' });
    setIsProcessing(false);
    setProgress(null);
  }, []);

  const reset = useCallback(() => {
    summaryRef.current = null;
    indexRef.current = null;
    queue.reset();
    setSummaryStored(false);
    setSave({ active: false, saved: 0, total: 0, error: null });
    setSummary(null);
    setProgress(null);
    setError(null);
    setIsProcessing(false);
  }, [queue]);

  const cancelSave = useCallback(async () => {
    summaryRef.current = null;
    queue.reset();
    await queue.settle();
    await clearStores();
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
