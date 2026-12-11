'use client';

import db from '@/lib/db';
import { useCallback, useEffect, useRef, useState } from 'react';

export function useHistoryWorker() {
  const workerRef = useRef(null);
  const fileNameRef = useRef('');
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState(null);
  const [summary, setSummary] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);

  useEffect(() => {
    workerRef.current = new Worker('/historyParser.worker.js');

    workerRef.current.onmessage = async (event) => {
      const { type, payload } = event.data;

      switch (type) {
        case 'PROGRESS':
          setProgress(payload);
          break;

        case 'CHUNK':
          try {
            await db.history.bulkAdd(payload.items);
          } catch (e) {
            if (!e.message?.includes('Key already exists')) {
              console.error('IndexedDB write error:', e);
            }
          }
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
          await db.summary.put({ id: 'current', ...nextSummary });
          setSummary(nextSummary);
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

    workerRef.current.onerror = (error) => {
      console.error('Worker error:', error);
      setError({ message: error.message || 'Worker error occurred' });
      setIsProcessing(false);
    };

    return () => {
      workerRef.current?.terminate();
    };
  }, []);

  const parseHistory = useCallback(async (file) => {
    if (!workerRef.current) return;

    fileNameRef.current = file?.name || '';
    setIsProcessing(true);
    setError(null);
    setSummary(null);
    setProgress({ stage: 'reading', message: 'Reading the file…', percent: 2 });

    await db.history.clear();
    await db.summary.clear();

    const arrayBuffer = await file.arrayBuffer();
    const uint8Array = new Uint8Array(arrayBuffer);
    const wasmUrl = `${window.location.origin}/sql-wasm.wasm`;

    workerRef.current.postMessage({
      type: 'PARSE_HISTORY',
      payload: { data: uint8Array, wasmUrl },
    });
  }, []);

  const cancel = useCallback(() => {
    workerRef.current?.postMessage({ type: 'CANCEL' });
    setIsProcessing(false);
    setProgress(null);
  }, []);

  const reset = useCallback(() => {
    setSummary(null);
    setProgress(null);
    setError(null);
    setIsProcessing(false);
  }, []);

  return {
    parseHistory,
    cancel,
    reset,
    progress,
    error,
    summary,
    isProcessing,
  };
}
