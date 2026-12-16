'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { FolderOpen, Save } from 'lucide-react';
import { toast } from 'sonner';
import TrackProgress from '@/components/fileupload/TrackProgress';
import { Button } from '@/components/ui/button';
import { CloseButton } from '@/components/ui/close-button';
import { closeDialog, closeOnBackdrop, useDialogMotion } from '@/lib/dialog-motion';
import { compressionSupported } from '@/lib/session-file';
import {
  type SessionPeek,
  describeOpened,
  fileKind,
  openLightInvestigation,
  peekSession,
  restoreSessions,
  type SessionSource,
  saveToBrowser,
  saveToFile,
} from '@/lib/investigation-io';
import {
  type StorageRoom,
  defaultSessionName,
  estimateSessionBytes,
  hasRoomFor,
  keepSessionsSafe,
  storageRoom,
} from '@/lib/saved-sessions';
import { formatFileSize } from '@/lib/upload-summary';
import { useAnnotations } from '@/hooks/useAnnotations';
import { useIocs } from '@/hooks/useIocs';
import { useLiveQuery } from 'dexie-react-hooks';
import db from '@/lib/db';

export const SAVE_EVENT = 'backtrack:save-investigation';
export const OPEN_EVENT = 'backtrack:open-investigation';

interface OpenJob {
  sources: SessionSource[];
  // Join the history that is open instead of replacing it.
  add: boolean;
}

let pendingJob: OpenJob | null = null;

export function requestSaveInvestigation() {
  window.dispatchEvent(new Event(SAVE_EVENT));
}

export function requestOpenInvestigation(file: Blob, name = '', id?: string) {
  return requestOpenSessions([{ blob: file, name, id }]);
}

// Several saved sessions as one history (each its own profile), or added to the one open now.
export function requestOpenSessions(sources: SessionSource[], add = false) {
  pendingJob = { sources, add };
  window.dispatchEvent(new Event(OPEN_EVENT));
}

const dialogClass =
  'relative m-auto w-[min(24rem,calc(100%-2rem))] rounded-lg border border-gray-700 bg-gray-900 p-5 text-left text-gray-200';

function plural(count: number, one: string, many: string) {
  return `${count.toLocaleString()} ${count === 1 ? one : many}`;
}

function SaveDialog() {
  const ref = useRef<HTMLDialogElement>(null);
  const abort = useRef<AbortController | null>(null);
  const { items } = useAnnotations();
  const { total: indicators } = useIocs();
  const summary = useLiveQuery(async () => (await db.summary.get('current')) ?? null);
  const dbTotal = summary?.total ?? 0;
  const canCompress = compressionSupported();
  const [name, setName] = useState('');
  const [withHistory, setWithHistory] = useState(true);
  const [room, setRoom] = useState<StorageRoom | null>(null);
  const [saved, setSaved] = useState(0);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  useDialogMotion(ref);

  useEffect(() => {
    const open = async () => {
      setFailed(false);
      setName(defaultSessionName((await db.summary.get('current'))?.fileName));
      setRoom(await storageRoom());
      ref.current?.showModal();
    };
    window.addEventListener(SAVE_EVENT, open);
    return () => window.removeEventListener(SAVE_EVENT, open);
  }, []);

  const include = withHistory && canCompress && dbTotal > 0;
  const estimate = include ? estimateSessionBytes(dbTotal) : 0;
  const roomOk = !room || hasRoomFor(room, estimate);
  const close = () => closeDialog(ref.current);

  const run = async (target: 'browser' | 'file') => {
    setSaving(true);
    setFailed(false);
    setSaved(0);
    abort.current = new AbortController();
    const options = { includeHistory: include, onProgress: (rows: number) => setSaved(rows), signal: abort.current.signal };
    try {
      if (target === 'browser') {
        const result = await saveToBrowser(name, options);
        const safe = await keepSessionsSafe();
        close();
        toast.success('Session saved', {
          description: `${result.saved.name} · ${formatFileSize(result.blob.size)}${safe ? '' : '. Your browser may clear it if it runs low on space.'}`,
        });
      } else {
        const result = await saveToFile(options);
        close();
        toast.success('File downloaded', { description: `${result.downloadName} · ${formatFileSize(result.blob.size)}` });
      }
    } catch (error) {
      if ((error as Error)?.name !== 'AbortError') {
        console.error(error);
        setFailed(true);
      }
    } finally {
      setSaving(false);
      abort.current = null;
    }
  };

  const contents = [
    ...(items.length ? [plural(items.length, 'note', 'notes')] : []),
    ...(indicators ? [plural(indicators, 'indicator', 'indicators')] : []),
    'Your current search and filters',
  ];
  const cancel = () => {
    abort.current?.abort();
    close();
  };

  return (
    <dialog
      ref={ref}
      aria-labelledby="save-title"
      className={dialogClass}
      onCancel={(event) => saving && event.preventDefault()}
      onClick={(event) => !saving && closeOnBackdrop(event)}
    >
      <CloseButton label="Close save session" onClick={cancel} className="absolute right-3 top-3" />
      <h2 id="save-title" className="pr-12 text-base font-medium text-balance">
        Save session
      </h2>
      <label htmlFor="save-name" className="mt-3 block text-sm text-gray-300">
        Name
      </label>
      <input
        id="save-name"
        value={name}
        maxLength={80}
        disabled={saving}
        onChange={(event) => setName(event.target.value)}
        className="mt-1 h-11 w-full rounded-md border border-white/20 bg-transparent px-3 text-sm text-gray-100 md:h-9 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gray-200"
      />
      <p className="mt-3 text-sm text-gray-400">Saved in this browser: {contents.join(', ').toLowerCase()}.</p>
      {dbTotal > 0 && canCompress && (
        <label className="mt-3 flex min-h-11 items-start gap-3 rounded-md border border-white/15 bg-[#1c1c22] p-3 text-sm">
          <input
            type="checkbox"
            checked={withHistory}
            disabled={saving}
            onChange={(event) => setWithHistory(event.target.checked)}
            className="mt-0.5 size-4 accent-gray-200"
          />
          <span>
            <span className="block font-medium text-gray-100">Include the history</span>
            <span className="block text-gray-400">
              {plural(dbTotal, 'event', 'events')}, about {formatFileSize(estimateSessionBytes(dbTotal))} compressed.
            </span>
          </span>
        </label>
      )}
      {!roomOk && room && (
        <p role="alert" className="mt-3 text-sm text-amber-200">
          This browser has about {formatFileSize(room.free)} free, not enough for this session. Turn off the history, or download a file instead.
        </p>
      )}
      {saving && include && (
        <div className="mt-4">
          <TrackProgress label="Compressing the history…" saved={saved} total={dbTotal} align="start" />
        </div>
      )}
      {failed && <p className="mt-4 text-sm text-gray-300">Couldn’t save. Try again.</p>}
      <div className="mt-5 flex items-center justify-between gap-2">
        <button
          type="button"
          disabled={saving}
          onClick={() => run('file')}
          className="min-h-11 rounded-sm px-1 text-xs text-gray-400 underline underline-offset-2 hover:text-gray-200 disabled:opacity-50 md:min-h-0"
        >
          Download a file instead
        </button>
        <div className="flex gap-2">
          <Button variant="outline" className="h-11 border-white/20 text-gray-100 md:h-9" onClick={cancel}>
            Cancel
          </Button>
          <Button className="h-11 md:h-9" onClick={() => run('browser')} disabled={saving || !roomOk}>
            <Save className="size-4" aria-hidden="true" />
            {saving ? 'Saving…' : 'Save'}
          </Button>
        </div>
      </div>
    </dialog>
  );
}

function OpenDialog() {
  const ref = useRef<HTMLDialogElement>(null);
  const [job, setJob] = useState<OpenJob | null>(null);
  const [peek, setPeek] = useState<SessionPeek | null>(null);
  const [rows, setRows] = useState({ done: 0, total: 0 });
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');
  const autoOpen = useRef<OpenJob | null>(null);
  useDialogMotion(ref);

  const finish = useCallback(
    (result: Awaited<ReturnType<typeof openLightInvestigation>>) => {
      if (!result.ok) {
        if (ref.current?.open) setError(result.error);
        else toast.error('Could not open the investigation', { description: result.error });
        return false;
      }
      toast.success('Session opened', { description: describeOpened(result) });
      if (result.restored) {
        // The stored history changed under the page, so load it fresh.
        window.history.replaceState(null, '', `/viewer${result.view ? `?${result.view}` : ''}`);
        window.location.reload();
      } else if (result.view) {
        window.history.replaceState(null, '', `${window.location.pathname}?${result.view}${window.location.hash}`);
        window.dispatchEvent(new Event('backtrack:location'));
      }
      return true;
    },
    [],
  );

  useEffect(() => {
    const onOpen = async () => {
      const next = pendingJob;
      pendingJob = null;
      if (!next) return;
      setError('');
      setPeek(null);
      try {
        const [only] = next.sources;
        if (next.sources.length === 1 && !next.add && (await fileKind(only.blob)) === 'light') {
          finish(await openLightInvestigation(only.blob));
          return;
        }
        const found = { rows: 0, notes: 0, fileName: null as string | null };
        for (const source of next.sources) {
          const one = await peekSession(source.blob);
          found.rows += one.rows;
          found.notes += one.notes;
        }
        const loaded = (await db.summary.get('current'))?.total ?? 0;
        // Adding keeps what is open, and an empty page or an empty session has nothing to ask about.
        if (next.add || !loaded || !found.rows) autoOpen.current = next;
        setPeek(found);
        setJob(next);
        ref.current?.showModal();
      } catch (caught) {
        console.error(caught);
        toast.error('Could not open the investigation', { description: 'This file could not be read.' });
      }
    };
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_EVENT, onOpen);
  }, [finish]);

  const close = () => closeDialog(ref.current);

  const replace = useCallback(async () => {
    if (!job) return;
    setWorking(true);
    setError('');
    const result = await restoreSessions(job.sources, {
      add: job.add,
      onProgress: (done, total) => setRows({ done, total }),
    });
    setWorking(false);
    if (finish(result)) closeDialog(ref.current);
  }, [job, finish]);

  useEffect(() => {
    if (job && autoOpen.current === job) {
      autoOpen.current = null;
      replace();
    }
  }, [job, replace]);

  const confirmNeeded = !working;
  return (
    <dialog
      ref={ref}
      aria-labelledby="open-title"
      className={dialogClass}
      onCancel={(event) => working && event.preventDefault()}
      onClick={(event) => !working && closeOnBackdrop(event)}
    >
      <CloseButton label="Close open session" onClick={close} disabled={working} className="absolute right-3 top-3" />
      <h2 id="open-title" className="pr-12 text-base font-medium text-balance">
        {working && !confirmNeeded ? 'Opening the session' : job && job.sources.length > 1 ? 'Open these sessions together?' : 'Open this session?'}
      </h2>
      {peek && confirmNeeded && (
        <p className="mt-2 text-sm text-gray-400">
          {job && job.sources.length > 1 ? 'These sessions hold' : 'This session holds'} {plural(peek.rows, 'event', 'events')} and {plural(peek.notes, 'note', 'notes')}.
          Opening {job && job.sources.length > 1 ? 'them' : 'it'} replaces the history loaded now.
        </p>
      )}
      {working && (
        <div className="mt-4">
          <TrackProgress label="Restoring the history…" saved={rows.done} total={rows.total} align="start" />
        </div>
      )}
      {error && <p className="mt-4 text-sm text-gray-300">{error}</p>}
      <div className="mt-5 flex justify-end gap-2">
        <Button variant="outline" className="h-11 border-white/20 text-gray-100 md:h-9" onClick={close} disabled={working}>
          Cancel
        </Button>
        <Button className="h-11 md:h-9" onClick={replace} disabled={working}>
          <FolderOpen className="size-4" aria-hidden="true" />
          {working ? 'Opening…' : 'Replace and open'}
        </Button>
      </div>
    </dialog>
  );
}

export default function InvestigationDialogs() {
  return (
    <>
      <SaveDialog />
      <OpenDialog />
    </>
  );
}
