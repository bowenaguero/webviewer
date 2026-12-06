'use client';

import WipeDataButton from '@/components/history/toolbar/WipeDataButton';
import { Button } from '@/components/ui/button';
import useHasStoredHistory from '@/hooks/useHasStoredHistory';
import { useHistoryWorker } from '@/hooks/useHistoryWorker';
import db from '@/lib/db';
import { useLiveQuery } from 'dexie-react-hooks';
import { isSqliteHeader } from '@/lib/sqlite';
import {
  formatFileSize,
  formatTypeCounts,
  formatVisitRange,
  guessBrowserLabel,
  stageLabel,
} from '@/lib/upload-summary';
import { useDropzone } from 'react-dropzone';
import { AlertTriangle, ArrowRight, FlaskConical, FolderOpen, FolderSearch, Upload } from 'lucide-react';
import Link from 'next/link';
import { memo, useCallback, useEffect, useRef, useState } from 'react';

const FILE_MAP = [
  { browsers: 'Chrome, Edge, Brave, Opera', file: 'History' },
  { browsers: 'Firefox', file: 'places.sqlite' },
  { browsers: 'Safari', file: 'History.db' },
];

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

const FileUpload = memo(function FileUpload() {
  const { parseHistory, progress, error, summary, isProcessing, reset } =
    useHistoryWorker();
  const { hasData } = useHasStoredHistory();
  const stored = useLiveQuery(() => db.summary.get('current'), []);
  const viewRef = useRef(null);
  const [fileMeta, setFileMeta] = useState(null);
  const [localError, setLocalError] = useState(null);
  const [notice, setNotice] = useState('');

  const parsing = isProcessing;
  const succeeded = !parsing && !error && !localError && summary?.total > 0;
  const empty = !parsing && !error && !localError && summary?.total === 0;
  const failed = !parsing && (localError || error);
  const acceptingFile = !parsing && !succeeded && !failed && !empty;
  const showSaved = !succeeded && !parsing && !failed && hasData;
  const percent = stagePercent(progress);

  useEffect(() => {
    if (!succeeded) return;
    if (window.matchMedia('(pointer: fine)').matches) {
      viewRef.current?.focus();
    }
  }, [succeeded]);

  const onDrop = useCallback(
    async (acceptedFiles) => {
      setNotice('');
      setLocalError(null);

      if (acceptedFiles.length === 0) {
        setLocalError({
          title: 'No file selected',
          detail: 'Choose a History, places.sqlite, or History.db file.',
        });
        return;
      }

      const file = acceptedFiles[0];
      const header = new Uint8Array(await file.slice(0, 15).arrayBuffer());
      if (!isSqliteHeader(header)) {
        setFileMeta({
          name: file.name,
          size: file.size,
          browser: guessBrowserLabel(file.name),
        });
        setLocalError({
          title: 'This file is not a SQLite database',
          detail: 'Choose a History, places.sqlite, or History.db file.',
        });
        return;
      }

      setFileMeta({
        name: file.name,
        size: file.size,
        browser: guessBrowserLabel(file.name),
      });
      await parseHistory(file);
    },
    [parseHistory],
  );

  const { getRootProps, getInputProps, isDragActive, open } = useDropzone({
    onDrop,
    multiple: false,
    disabled: parsing,
    noClick: !acceptingFile,
    noKeyboard: !acceptingFile,
  });

  const chooseAnother = () => {
    open();
  };

  const openPaths = () => {
    window.dispatchEvent(new CustomEvent('viewer:open-help', { detail: { section: 'help-paths' } }));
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
    setNotice('Saved history wiped.');
  };

  const browserLabel = succeeded
    ? summary.browser || fileMeta?.browser || 'Browser history'
    : fileMeta?.browser;

  const zoneClass = [
    'flex w-full touch-manipulation flex-col items-center justify-center rounded-lg border-2 px-6 py-10 text-center select-none',
    showSaved ? 'min-h-48' : 'min-h-64 md:min-h-72',
    'motion-safe:transition-[color,background-color,border-color,box-shadow] motion-safe:duration-150',
    'focus-within:border-white focus-within:ring-2 focus-within:ring-white/40',
    isDragActive
      ? 'cursor-pointer border-solid border-white bg-zinc-600'
      : acceptingFile
        ? 'cursor-pointer border-dashed border-white/40 bg-white/[0.02] hover:border-white hover:bg-white/[0.05] active:bg-white/[0.08]'
        : 'border-dashed border-white/50 bg-white/[0.03]',
  ].join(' ');

  const savedRange = formatVisitRange(stored?.earliest, stored?.latest);

  return (
    <div className="flex w-full flex-col items-stretch gap-5">
      {showSaved && (
        <div className="rounded-lg border border-white/15 bg-white/[0.03] px-4 py-4">
          <p className="text-base text-gray-100">
            {stored?.total ? (
              <>
                {stored.browser || 'Browser'} history
                <span className="px-2 text-gray-500" aria-hidden="true">
                  ·
                </span>
                <span className="tabular-nums">{stored.total.toLocaleString()} rows</span>
              </>
            ) : (
              'Saved history'
            )}
          </p>
          {savedRange && (
            <p className="mt-1 font-mono text-xs text-gray-400">{savedRange}</p>
          )}
          <Button asChild className="mt-3 h-11">
            <Link href="/viewer">
              <ArrowRight className="size-4" aria-hidden="true" />
              View saved history
            </Link>
          </Button>
        </div>
      )}

      <div
        {...getRootProps({
          'aria-label': isDragActive ? 'Release to read this file' : 'Upload browser history file',
          role: acceptingFile ? 'button' : 'group',
        })}
        className={zoneClass}
        aria-disabled={parsing || undefined}
        data-drag-active={isDragActive ? 'true' : 'false'}
      >
        <input
          {...getInputProps({
            'aria-label': 'Upload browser history file',
            name: 'history',
            autoComplete: 'off',
            'aria-hidden': true,
          })}
        />
        {parsing ? (
          <div className="w-full max-w-sm">
            <FileLine name={fileMeta?.name} detail={[formatFileSize(fileMeta?.size), browserLabel].filter(Boolean).join(', ')} />
            <div
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(percent)}
              aria-valuetext={stageLabel(progress?.stage)}
              className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-white/10"
            >
              <div
                className="h-full w-full origin-left bg-gray-100 motion-safe:transition-transform motion-safe:duration-300"
                style={{ transform: `scaleX(${Math.max(percent, 2) / 100})` }}
              />
            </div>
            <p className="mt-2 text-sm text-gray-300" aria-live="polite">
              {stageLabel(progress?.stage)}
            </p>
          </div>
        ) : failed ? (
          <div className="flex w-full max-w-sm flex-col items-center gap-3" role="alert">
            <AlertTriangle className="size-5 text-amber-400" aria-hidden="true" />
            <p className="text-sm font-medium text-gray-100">
              {localError?.title || 'This file could not be read'}
            </p>
            <p className="text-sm text-gray-300">
              {localError?.detail ||
                error?.message ||
                'Choose a History, places.sqlite, or History.db file.'}
            </p>
            <Button
              variant="secondary"
              onClick={(event) => {
                event.stopPropagation();
                chooseAnother();
              }}
              className="h-11"
            >
              <FolderOpen className="size-4" aria-hidden="true" />
              Choose another file
            </Button>
          </div>
        ) : succeeded ? (
          <div className="flex w-full max-w-sm flex-col items-center gap-3">
            <FileLine name={fileMeta?.name} detail={[formatFileSize(fileMeta?.size), browserLabel].filter(Boolean).join(', ')} />
            <p className="text-sm tabular-nums text-gray-200">{formatTypeCounts(summary.eventTypes)}</p>
            {formatVisitRange(summary.earliest, summary.latest) && (
              <p className="font-mono text-xs tabular-nums text-gray-400">
                {formatVisitRange(summary.earliest, summary.latest)}
              </p>
            )}
            <Button asChild className="h-11">
              <Link ref={viewRef} href="/viewer">
                <ArrowRight className="size-4" aria-hidden="true" />
                View history
              </Link>
            </Button>
          </div>
        ) : empty ? (
          <div className="flex w-full max-w-sm flex-col items-center gap-3" role="status">
            <p className="text-sm font-medium text-gray-100">This file has no history rows.</p>
            <Button
              variant="secondary"
              onClick={(event) => {
                event.stopPropagation();
                chooseAnother();
              }}
              className="h-11"
            >
              <FolderOpen className="size-4" aria-hidden="true" />
              Choose another file
            </Button>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3">
            <Upload
              className={`size-10 text-gray-100 ${isDragActive ? 'drop-lift text-white' : ''}`}
              aria-hidden="true"
            />
            <p className="text-xl font-medium text-gray-50">
              {isDragActive ? 'Release to read this file' : 'Drop a browser history file'}
            </p>
            {isDragActive ? (
              <p className="text-sm text-gray-200">The file stays in this browser</p>
            ) : (
              <p className="text-sm text-gray-400">or choose a file</p>
            )}
          </div>
        )}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
        <ul className="flex min-w-0 flex-col gap-1.5 text-sm text-gray-300 sm:flex-row sm:flex-wrap sm:items-baseline sm:gap-x-0 sm:gap-y-1">
          {FILE_MAP.map((item, index) => (
            <li key={item.file} className="flex items-baseline gap-2">
              {index > 0 && (
                <span className="hidden px-3 text-gray-600 sm:inline" aria-hidden="true">
                  ·
                </span>
              )}
              <span>{item.browsers}</span>
              <span className="font-mono text-gray-100" translate="no">
                {item.file}
              </span>
            </li>
          ))}
        </ul>
        <Button
          type="button"
          variant="ghost"
          onClick={openPaths}
          className="h-11 w-fit px-2 text-gray-200 hover:bg-white/10 hover:text-white"
        >
          <FolderSearch className="size-4" aria-hidden="true" />
          Where do I find it?
        </Button>
      </div>

      {notice && (
        <p className="text-sm text-gray-300" role="status">
          {notice}
        </p>
      )}

      <Button
        type="button"
        variant="outline"
        onClick={loadSample}
        disabled={parsing}
        className="h-11 w-fit border-white/20 bg-transparent text-gray-100 hover:bg-white/10"
      >
        <FlaskConical className="size-4" aria-hidden="true" />
        Load a sample file
      </Button>

      {hasData && !parsing && (
        <div className="border-t border-white/10 pt-4">
          <WipeDataButton label="Wipe saved history" onWiped={handleWiped} />
        </div>
      )}
    </div>
  );
});

function FileLine({ name, detail }) {
  if (!name) return null;
  return (
    <p className="w-full min-w-0 truncate text-sm text-gray-100" title={name}>
      <span translate="no">{name}</span>
      {detail ? <span className="text-gray-400"> {detail}</span> : null}
    </p>
  );
}

export default FileUpload;
