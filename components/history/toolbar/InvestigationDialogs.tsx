'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { FolderOpen, Save } from 'lucide-react';
import { toast } from 'sonner';
import TrackProgress from '@/components/fileupload/TrackProgress';
import { Button } from '@/components/ui/button';
import { CloseButton } from '@/components/ui/close-button';
import { closeDialog, useDialogMotion } from '@/lib/dialog-motion';
import { ESTIMATED_BYTES_PER_ROW, compressionSupported } from '@/lib/session-file';
import {
  type SessionPeek,
  describeOpened,
  fileKind,
  openLightInvestigation,
  peekSession,
  restoreSession,
  saveInvestigation,
} from '@/lib/investigation-io';
import { formatFileSize } from '@/lib/upload-summary';
import { useAnnotations } from '@/hooks/useAnnotations';
import { useIocs } from '@/hooks/useIocs';
import { useLiveQuery } from 'dexie-react-hooks';
import db from '@/lib/db';

export const SAVE_EVENT = 'webviewer:save-investigation';
export const OPEN_EVENT = 'webviewer:open-investigation';

let pendingFile: File | null = null;

export function requestSaveInvestigation() {
  window.dispatchEvent(new Event(SAVE_EVENT));
}

export function requestOpenInvestigation(file: File) {
  pendingFile = file;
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
  const dbTotal = useLiveQuery(async () => (await db.summary.get('current'))?.total ?? 0) ?? 0;
  const canCompress = compressionSupported();
  const [withHistory, setWithHistory] = useState(true);
  const [saved, setSaved] = useState(0);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  useDialogMotion(ref);

  useEffect(() => {
    const open = () => {
      setFailed(false);
      ref.current?.showModal();
    };
    window.addEventListener(SAVE_EVENT, open);
    return () => window.removeEventListener(SAVE_EVENT, open);
  }, []);

  const include = withHistory && canCompress && dbTotal > 0;
  const close = () => closeDialog(ref.current);

  const save = async () => {
    setSaving(true);
    setFailed(false);
    setSaved(0);
    abort.current = new AbortController();
    try {
      const result = await saveInvestigation({
        includeHistory: include,
        onProgress: (rows) => setSaved(rows),
        signal: abort.current.signal,
      });
      close();
      toast.success('Investigation saved', {
        description: `${result.fileName} · ${formatFileSize(result.bytes)}${result.rows ? ` · ${plural(result.rows, 'event', 'events')} included` : ''}`,
      });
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

  return (
    <dialog
      ref={ref}
      aria-labelledby="save-title"
      className={dialogClass}
      onCancel={(event) => saving && event.preventDefault()}
    >
      <CloseButton label="Close save investigation" onClick={() => { abort.current?.abort(); close(); }} className="absolute right-3 top-3" />
      <h2 id="save-title" className="pr-12 text-base font-medium text-balance">
        Save investigation
      </h2>
      <p className="mt-2 text-sm text-gray-400">A file you can open later, here or on another computer.</p>
      <ul className="mt-3 space-y-1 text-sm text-gray-200">
        {contents.map((line) => (
          <li key={line} className="flex gap-2">
            <span aria-hidden="true" className="text-gray-500">·</span>
            {line}
          </li>
        ))}
      </ul>
      {dbTotal > 0 && canCompress && (
        <label className="mt-4 flex min-h-11 items-start gap-3 rounded-md border border-white/15 bg-[#1c1c22] p-3 text-sm">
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
              {plural(dbTotal, 'event', 'events')}, about {formatFileSize(dbTotal * ESTIMATED_BYTES_PER_ROW)} compressed.
              Without it you need the original file to see your notes in context.
            </span>
          </span>
        </label>
      )}
      {saving && include && (
        <div className="mt-4">
          <TrackProgress label="Compressing the history…" saved={saved} total={dbTotal} align="start" />
        </div>
      )}
      {failed && <p className="mt-4 text-sm text-gray-300">Couldn’t save the file. Try again.</p>}
      <div className="mt-5 flex justify-end gap-2">
        <Button
          variant="outline"
          className="h-11 border-white/20 text-gray-100 md:h-9"
          onClick={() => { abort.current?.abort(); close(); }}
        >
          Cancel
        </Button>
        <Button className="h-11 md:h-9" onClick={save} disabled={saving}>
          <Save className="size-4" aria-hidden="true" />
          {saving ? 'Saving…' : 'Save'}
        </Button>
      </div>
    </dialog>
  );
}

function OpenDialog() {
  const ref = useRef<HTMLDialogElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [peek, setPeek] = useState<SessionPeek | null>(null);
  const [rows, setRows] = useState({ done: 0, total: 0 });
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');
  useDialogMotion(ref);

  const finish = useCallback(
    (result: Awaited<ReturnType<typeof openLightInvestigation>>) => {
      if (!result.ok) {
        if (ref.current?.open) setError(result.error);
        else toast.error('Could not open the investigation', { description: result.error });
        return false;
      }
      toast.success('Investigation opened', { description: describeOpened(result) });
      if (result.restored) {
        // The stored history changed under the page, so load it fresh.
        window.history.replaceState(null, '', `${window.location.pathname}${result.view ? `?${result.view}` : ''}`);
        window.location.reload();
      } else if (result.view) {
        window.history.replaceState(null, '', `${window.location.pathname}?${result.view}${window.location.hash}`);
        window.dispatchEvent(new Event('webviewer:location'));
      }
      return true;
    },
    [],
  );

  useEffect(() => {
    const onOpen = async () => {
      const next = pendingFile;
      pendingFile = null;
      if (!next) return;
      setError('');
      setPeek(null);
      try {
        if ((await fileKind(next)) === 'light') {
          finish(await openLightInvestigation(next));
          return;
        }
        setPeek(await peekSession(next));
        setFile(next);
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

  const replace = async () => {
    if (!file) return;
    setWorking(true);
    setError('');
    const result = await restoreSession(file, (done, total) => setRows({ done, total }));
    setWorking(false);
    if (finish(result)) close();
  };

  return (
    <dialog
      ref={ref}
      aria-labelledby="open-title"
      className={dialogClass}
      onCancel={(event) => working && event.preventDefault()}
    >
      <CloseButton label="Close open investigation" onClick={close} disabled={working} className="absolute right-3 top-3" />
      <h2 id="open-title" className="pr-12 text-base font-medium text-balance">
        Open this investigation?
      </h2>
      {peek && (
        <p className="mt-2 text-sm text-gray-400">
          This file holds {plural(peek.rows, 'event', 'events')} and {plural(peek.notes, 'note', 'notes')}.
          Opening it replaces the history loaded now.
        </p>
      )}
      {working && (
        <div className="mt-4">
          <TrackProgress label="Restoring the saved history…" saved={rows.done} total={rows.total} align="start" />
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
