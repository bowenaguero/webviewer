'use client';

import { useLiveQuery } from 'dexie-react-hooks';
import { m } from '@/components/motion/m';
import WipeDataButton from '@/components/history/toolbar/WipeDataButton';
import BrowserMark from '@/components/fileupload/BrowserMark';
import TrackProgress from '@/components/fileupload/TrackProgress';
import HelpMenu from '@/components/fileupload/HelpMenu';
import { Button } from '@/components/ui/button';
import useHasStoredHistory from '@/hooks/useHasStoredHistory';
import { useHistoryWorker } from '@/hooks/useHistoryWorker';
import db from '@/lib/db';
import { isJsonHeader, isSqliteHeader } from '@/lib/sqlite';
import { getUploadStatus } from '@/lib/upload-status';
import { cn } from '@/lib/utils';
import {
  formatFileSize,
  formatVisitRange,
  guessBrowserLabel,
  stageLabel,
  typeNoun,
} from '@/lib/upload-summary';
import { useDropzone } from 'react-dropzone';
import { ArrowRight, FilePlus2, FileWarning, FlaskConical, FolderOpen, Upload } from 'lucide-react';
import Link from 'next/link';
import { memo, useCallback, useEffect, useRef, useState } from 'react';

function stagePercent(progress) {
  const floors = {
    reading: 8,
    init: 18,
    counting: 28,
    collecting: 40,
    stats: 62,
    streaming: 70,
    processing: 70,
    complete: 100,
  };
  return Math.max(progress?.percent || 0, floors[progress?.stage] || 0);
}

function useDisplayedPercent(target, active) {
  const shownRef = useRef(0);
  const [shown, setShown] = useState(0);
  const reduce =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  useEffect(() => {
    if (!active) {
      shownRef.current = 0;
      return undefined;
    }

    if (reduce) {
      shownRef.current = target;
      const frame = requestAnimationFrame(() => setShown(target));
      return () => cancelAnimationFrame(frame);
    }

    let frame;
    const tick = () => {
      const goal = Math.max(target, shownRef.current);
      const delta = goal - shownRef.current;
      const next = Math.abs(delta) < 0.4 ? goal : shownRef.current + delta * 0.18;
      shownRef.current = next;
      setShown(next);
      if (next !== goal) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, active, reduce]);

  if (!active) return 0;
  return reduce ? target : shown;
}

const FileUpload = memo(function FileUpload() {
  const {
    parseHistory,
    progress,
    error,
    summary,
    isProcessing,
    reset,
    save,
    summaryStored,
    cancelSave,
  } = useHistoryWorker();
  const { hasData, isLoading } = useHasStoredHistory();
  const savedSummary = useLiveQuery(async () => {
    const row = await db.summary.get('current');
    return row ?? null;
  });
  const viewRef = useRef(null);
  const addInputRef = useRef(null);
  const addingRef = useRef(false);
  const [fileMeta, setFileMeta] = useState(null);
  const [localError, setLocalError] = useState(null);
  const [notice, setNotice] = useState('');
  const [noticeFading, setNoticeFading] = useState(false);

  const parsing = isProcessing;
  const succeeded = !parsing && !error && !localError && summary?.total > 0;
  const empty = !parsing && !error && !localError && summary?.total === 0;
  const failed = !parsing && (localError || error);
  const shownPercent = useDisplayedPercent(stagePercent(progress), parsing);

  useEffect(() => {
    if (!notice) return undefined;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const hold = window.setTimeout(() => {
      if (reduce) {
        setNotice('');
        setNoticeFading(false);
        return;
      }
      setNoticeFading(true);
    }, 2500);
    return () => window.clearTimeout(hold);
  }, [notice]);

  useEffect(() => {
    if (!noticeFading) return undefined;
    const hide = window.setTimeout(() => {
      setNotice('');
      setNoticeFading(false);
    }, 800);
    return () => window.clearTimeout(hide);
  }, [noticeFading]);

  const readFile = useCallback(
    async (file, options) => {
      setNotice('');
      setLocalError(null);
      addingRef.current = Boolean(options?.append);
      setFileMeta({
        name: file.name,
        size: file.size,
        browser: guessBrowserLabel(file.name),
      });

      const header = new Uint8Array(await file.slice(0, 16).arrayBuffer());
      if (!isSqliteHeader(header) && !isJsonHeader(header)) {
        setLocalError({
          title: 'This file is not a SQLite database',
          detail: 'Choose a History, places.sqlite, or History.db file.',
        });
        return;
      }
      await parseHistory(file, options);
    },
    [parseHistory],
  );

  const onDrop = useCallback(
    async (acceptedFiles) => {
      if (acceptedFiles.length === 0) {
        setNotice('');
        setLocalError({
          title: 'No file selected',
          detail: 'Choose a History, places.sqlite, or History.db file.',
        });
        return;
      }
      await readFile(acceptedFiles[0]);
    },
    [readFile],
  );

  const onAddFile = async (event) => {
    const [file] = event.target.files;
    event.target.value = '';
    if (file) await readFile(file, { append: true });
  };

  const displaySummary = summary?.total > 0
    ? summary
    : savedSummary?.total > 0
      ? savedSummary
      : null;
  const showingFile = !parsing && Boolean(displaySummary);
  const { status, locked } = getUploadStatus({
    parsing,
    showingFile,
    summary,
    summaryStored,
    save,
    hasData,
    isLoading,
    savedSummary,
  });
  const { getRootProps, getInputProps, isDragActive, open } = useDropzone({
    onDrop,
    multiple: false,
    disabled: locked,
    noClick: false,
  });

  const chooseAnother = () => {
    setLocalError(null);
    if (addingRef.current) addInputRef.current?.click();
    else open();
  };

  const loadSample = async () => {
    setNotice('');
    setLocalError(null);
    try {
      const response = await fetch('/samples/chrome-history.db');
      if (!response.ok) throw new Error('Sample unavailable');
      const blob = await response.blob();
      const file = new File([blob], 'chrome-history.db', {
        type: 'application/vnd.sqlite3',
      });
      await onDrop([file]);
    } catch {
      setLocalError({
        title: 'The sample could not be loaded',
        detail: 'Choose a history file instead.',
      });
    }
  };

  const handleWiped = () => {
    reset();
    setFileMeta(null);
    setLocalError(null);
    setNoticeFading(false);
    setNotice('Started over.');
  };

  const handleCancelSave = async () => {
    await cancelSave();
    handleWiped();
    setNotice('Save cancelled.');
  };

  const browserLabel = showingFile
    ? displaySummary.browser || fileMeta?.browser || 'Browser history'
    : fileMeta?.browser;

  const saving = status === 'saving';
  const showSaved = status === 'saved';
  const hideIntro = status !== 'idle' || showingFile || hasData;

  useEffect(() => {
    if (!showSaved || !succeeded) return;
    if (window.matchMedia('(pointer: fine)').matches) {
      viewRef.current?.focus();
    }
  }, [showSaved, succeeded]);
  const dropzoneHeight = showingFile
    ? 'min-h-[220px] px-5 py-8'
    : 'h-[200px] sm:h-[250px] md:h-[300px]';

  return (
    <div className="flex w-full max-w-[300px] flex-col items-center gap-4 sm:max-w-[400px] md:max-w-[720px]">
      <m.div
        {...getRootProps({ 'aria-label': 'Upload browser history file' })}
        data-drag-active={isDragActive ? 'true' : 'false'}
        animate={{ scale: isDragActive ? 1.015 : 1, y: isDragActive ? -2 : 0 }}
        transition={{ type: 'spring', duration: 0.2, bounce: 0.16 }}
        className={cn(
          'flex w-full items-center justify-center rounded-lg border-2 border-dashed transition-colors duration-200 focus-within:border-gray-300 aria-disabled:cursor-default aria-disabled:hover:border-dashed aria-disabled:hover:bg-transparent md:w-[500px]',
          locked ? 'cursor-default' : 'cursor-pointer',
          dropzoneHeight,
          showingFile ? 'border-white/15' : 'border-gray-500',
          (failed || empty) && 'border-red-400/70',
          !locked && showingFile && 'hover:border-white/30',
          !locked && !showingFile && 'hover:border-blue-500 hover:bg-gray-900',
          isDragActive &&
            'border-white bg-white/[0.04] shadow-[0_0_0_1px_rgba(255,255,255,0.35),0_10px_28px_rgba(0,0,0,0.35)]',
        )}
        aria-disabled={locked || undefined}
      >
        <input {...getInputProps({ 'aria-label': 'Upload browser history file' })} />
        <m.div
          key={parsing ? 'parsing' : showingFile ? 'ready' : 'idle'}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          className="flex w-full flex-col items-center gap-2 px-4 text-center"
        >
          {showingFile && displaySummary ? (
            <FileSummary
              fileMeta={fileMeta}
              summary={displaySummary}
              browserLabel={browserLabel}
              canReplace={!locked}
            />
          ) : parsing ? (
            <div className="w-full max-w-sm">
              <p className="truncate text-sm text-gray-200" translate="no">{fileMeta?.name}</p>
              <div
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(shownPercent)}
                aria-valuetext={stageLabel(progress?.stage)}
                className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-gray-700"
              >
                <div
                  className="h-full w-full origin-left bg-gray-200 motion-safe:transition-transform motion-safe:duration-300"
                  style={{ transform: `scaleX(${Math.max(shownPercent, 2) / 100})` }}
                />
              </div>
              <p className="mt-2 text-sm text-gray-400">{stageLabel(progress?.stage)}</p>
            </div>
          ) : failed || empty ? (
            <>
              <FileWarning className="size-10 text-red-300" aria-hidden="true" />
              <p className="text-sm text-gray-300">Drop another file to try again</p>
            </>
          ) : (
            <>
              <Upload className="size-10 text-gray-300" aria-hidden="true" />
              <p className="text-sm text-gray-400">
                {isDragActive ? 'Release to read this file' : 'Drop a browser history file'}
              </p>
            </>
          )}
        </m.div>
      </m.div>

      <div
        className={cn(
          'flex w-full flex-wrap items-start justify-center gap-x-1 gap-y-2 text-sm md:flex-nowrap',
          (saving || showSaved) && 'min-h-[4.75rem]',
        )}
      >
        {!hideIntro && (
          <div className="flex flex-wrap items-center justify-center gap-x-1 gap-y-2 md:flex-nowrap">
            <HelpMenu appearance="soft" />
            <button
              type="button"
              onClick={loadSample}
              className="group inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm text-gray-400 hover:bg-white/[0.06] hover:text-gray-200 focus-visible:ring-2 focus-visible:ring-gray-300 focus-visible:outline-none motion-safe:transition-colors motion-safe:active:scale-[0.98]"
            >
              <FlaskConical className="size-4 motion-safe:transition-transform motion-safe:duration-200 motion-safe:group-hover:-translate-y-0.5 motion-safe:group-focus-visible:-translate-y-0.5" aria-hidden="true" />
              Load a sample
            </button>
          </div>
        )}
        {saving && (
          <TrackProgress label="Saving history…" saved={save.saved} total={save.total}>
            <button
              type="button"
              onClick={handleCancelSave}
              className="inline-flex h-7 items-center rounded px-2 text-xs text-gray-300 hover:bg-white/[0.06] hover:text-gray-100 focus-visible:ring-2 focus-visible:ring-gray-300 focus-visible:outline-none"
            >
              Cancel
            </button>
          </TrackProgress>
        )}
        {showSaved && (
          <div className="flex w-full flex-col items-center gap-1">
          <div className="flex flex-wrap items-center justify-center gap-2">
            {succeeded ? (
              <Button asChild className="h-11">
                <Link ref={viewRef} href="/viewer">
                  <ArrowRight className="size-4" aria-hidden="true" />
                  View history
                </Link>
              </Button>
            ) : (
              <Button variant="secondary" asChild className="h-11">
                <Link href="/viewer">
                  <ArrowRight className="size-4" aria-hidden="true" />
                  View saved history
                </Link>
              </Button>
            )}
            <WipeDataButton
              onWiped={handleWiped}
              className="h-11 md:h-11"
            />
          </div>
          <button
            type="button"
            onClick={() => addInputRef.current?.click()}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm text-gray-400 hover:bg-white/[0.06] hover:text-gray-200 focus-visible:ring-2 focus-visible:ring-gray-300 focus-visible:outline-none motion-safe:transition-colors"
          >
            <FilePlus2 className="size-4" aria-hidden="true" />
            Add another file
          </button>
          </div>
        )}
        {showSaved && (
          <input
            ref={addInputRef}
            type="file"
            hidden
            aria-label="Add another browser file"
            onChange={onAddFile}
          />
        )}
      </div>

      {(status === 'save-failed' || status === 'unfinished') && !parsing && (
        <div className="flex w-full flex-col items-center gap-3">
          <p className="max-w-sm text-center text-sm text-gray-300">
            {status === 'save-failed'
              ? 'This history didn’t finish saving. Start over and try the file again.'
              : 'Saving didn’t finish. Start over and try the file again.'}
          </p>
          <WipeDataButton onWiped={handleWiped} className="h-11 md:h-11" />
        </div>
      )}

      <div aria-live="polite" className="min-h-6 text-center">
        {notice && (
          <p
            className={`text-sm text-gray-400 motion-safe:transition-opacity motion-safe:duration-700 ${noticeFading ? 'motion-safe:opacity-0' : ''}`}
          >
            {notice}
          </p>
        )}

        {fileMeta && (empty || failed) && (
          <p className="truncate text-sm text-gray-200" title={fileMeta.name}>
            <span translate="no">{fileMeta.name}</span>
            <span className="text-gray-500">
              {' '}
              {formatFileSize(fileMeta.size)}
              {browserLabel ? `, ${browserLabel}` : ''}
            </span>
          </p>
        )}

        {empty && (
          <div className="mt-2 space-y-3">
            <p className="text-sm text-gray-300">This file has no history rows.</p>
            <Button variant="secondary" onClick={chooseAnother} className="h-11">
              <FolderOpen className="size-4" aria-hidden="true" />
              Choose another file
            </Button>
          </div>
        )}

        {failed && (
          <div className="mt-2 space-y-3">
            <p className="text-sm text-gray-200">
              {localError?.title || 'This file could not be read'}
            </p>
            <p className="text-sm text-gray-300">
              {localError?.detail ||
                error?.message ||
                'Choose a History, places.sqlite, or History.db file.'}
            </p>
            <Button variant="secondary" onClick={chooseAnother} className="h-11">
              <FolderOpen className="size-4" aria-hidden="true" />
              Choose another file
            </Button>
          </div>
        )}
      </div>

    </div>
  );
});

function FileSummary({ fileMeta, summary, browserLabel, canReplace = true }) {
  const name = summary.browser || browserLabel;
  const range = formatVisitRange(summary.earliest, summary.latest);
  const types = summary.eventTypes || [];
  return (
    <div className="flex w-full flex-col items-center">
      <BrowserMark name={name} />
      <p className="mt-1 text-5xl font-semibold tabular-nums tracking-tight text-gray-50">
        {summary.total.toLocaleString()}
      </p>
      <p className="text-sm text-gray-300">records</p>
      {(summary.fileName || fileMeta?.name) && (
        <p
          className="mt-3 max-w-full truncate font-mono text-sm text-gray-100"
          title={summary.fileName || fileMeta?.name}
          translate="no"
        >
          {summary.fileName || fileMeta?.name}
        </p>
      )}
      {range && <p className="mt-1 font-mono text-xs text-gray-300">{range}</p>}
      {types.length > 0 && (
        <ul className="mt-3 flex flex-wrap items-baseline justify-center gap-x-4 gap-y-1">
          {types.map(({ type, count }) => (
            <li key={type} className="text-sm text-gray-200">
              <span className="font-medium tabular-nums text-gray-50">
                {count.toLocaleString()}
              </span>{' '}
              {typeNoun(type, count)}
            </li>
          ))}
        </ul>
      )}
      <p className={cn('mt-3 text-sm text-gray-400', !canReplace && 'invisible')}>
        Drop another file to replace this one
      </p>
    </div>
  );
}

export default FileUpload;
