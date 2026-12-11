'use client';

import { memo, useMemo, useRef, useState } from 'react';
import { Crosshair, FileUp, Eye, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CloseButton } from '@/components/ui/close-button';
import { closeDialog, useDialogMotion } from '@/lib/dialog-motion';
import { iocCounts, parseIocs } from '@/lib/ioc';
import { clearIocs, saveIocs } from '@/lib/ioc/store';
import { useIocs } from '@/hooks/useIocs';
import { useHistoryData, useHistoryFilters } from '../context/HistoryContext';
import { menuTriggerClass } from '../toolbar/FilterBy';

export const IOC_SHEET_ID = 'ioc-sheet';

export function openIocSheet() {
  document.getElementById(IOC_SHEET_ID)?.showModal();
}

const COUNT_LABELS = [
  ['domains', 'domain', 'domains'],
  ['ips', 'IP', 'IPs'],
  ['urls', 'URL', 'URLs'],
  ['hashes', 'hash', 'hashes'],
];

export function describeCounts(counts) {
  return COUNT_LABELS
    .filter(([key]) => counts[key] > 0)
    .map(([key, one, many]) => `${counts[key].toLocaleString()} ${counts[key] === 1 ? one : many}`)
    .join(', ');
}

const inputClass =
  'w-full rounded-md border border-white/20 bg-[#1c1c22] px-3 py-2 font-mono text-xs text-[#f4f4f5] placeholder:text-[#8a8a96] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d4d4d8]';

function LoadedList({ state, iocOnly, setIocOnly, onClear }) {
  return (
    <section className="flex flex-col gap-3 rounded-md border border-white/15 bg-[#1c1c22] p-3" aria-label="Loaded list">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p role="status" className="text-sm font-medium text-[#f4f4f5]">
            {state.total.toLocaleString()} {state.total === 1 ? 'indicator' : 'indicators'} loaded
          </p>
          <p className="mt-0.5 text-xs text-[#d4d4d8]">{describeCounts(state.counts)}</p>
          {state.name && <p className="mt-0.5 truncate text-xs text-[#a1a1aa]">{state.name}</p>}
        </div>
        <Button
          type="button"
          variant="ghost"
          onClick={onClear}
          className="h-11 shrink-0 px-2 text-[#f4f4f5] hover:bg-white/10 md:h-9"
        >
          <Trash2 className="size-4" aria-hidden="true" />
          Clear list
        </Button>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={iocOnly}
        onClick={() => setIocOnly(!iocOnly)}
        className="flex min-h-11 w-full items-center justify-between gap-3 rounded-md border border-white/15 bg-[#16161a] px-3 text-left text-sm font-medium text-[#f4f4f5] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d4d4d8]"
      >
        <span>Show matching rows only</span>
        <span
          className={`relative h-6 w-11 shrink-0 rounded-full ${iocOnly ? 'bg-[#d4d4d8]' : 'bg-[#3f3f4a]'}`}
          aria-hidden="true"
        >
          <span
            className={`absolute top-0.5 size-5 rounded-full ${iocOnly ? 'left-5 bg-[#16161a]' : 'left-0.5 bg-[#d4d4d8]'}`}
          />
        </span>
      </button>
    </section>
  );
}

function Draft({ state }) {
  const [text, setText] = useState('');
  const [file, setFile] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const fileRef = useRef(null);
  const parsed = useMemo(() => file?.parsed ?? parseIocs(text), [file, text]);
  const hasList = state.total > 0;

  const readFile = async (event) => {
    const picked = event.target.files?.[0];
    event.target.value = '';
    if (!picked) return;
    setError('');
    try {
      setFile({ name: picked.name, parsed: parseIocs(await picked.text()) });
      setText('');
    } catch {
      setError('Could not read that file.');
    }
  };

  const save = async () => {
    setSaving(true);
    setError('');
    try {
      await saveIocs({ name: file?.name || '', iocs: parsed.iocs });
      setText('');
      setFile(null);
    } catch {
      setError('Could not save the list in this browser.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="flex flex-col gap-2" aria-label={hasList ? 'Replace list' : 'Load a list'}>
      <label htmlFor="ioc-paste" className="text-sm font-medium text-[#f4f4f5]">
        {hasList ? 'Replace the list' : 'Paste indicators'}
      </label>
      <textarea
        id="ioc-paste"
        rows={6}
        spellCheck={false}
        autoCapitalize="off"
        autoComplete="off"
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          setFile(null);
        }}
        placeholder={'evil.example\n203.0.113.9\nhxxps://bad[.]example/payload.exe\n9f86d081884c7d659a2feaa0c55ad015…'}
        className={inputClass}
      />
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="outline"
          onClick={() => fileRef.current?.click()}
          className="h-11 border-white/20 bg-transparent px-3 text-[#f4f4f5] hover:bg-white/10 md:h-9"
        >
          <FileUp className="size-4" aria-hidden="true" />
          Load a file
        </Button>
        <input
          ref={fileRef}
          type="file"
          accept=".txt,.csv,.tsv,.json,.stix,.ioc,text/*,application/json"
          className="sr-only"
          tabIndex={-1}
          aria-label="IOC file"
          onChange={readFile}
        />
        <p className="min-w-0 flex-1 text-xs text-[#a1a1aa]" role="status">
          {file ? `${file.name}: ` : ''}
          {parsed.total > 0
            ? `${describeCounts(iocCounts(parsed.iocs))}${parsed.skipped ? `. ${parsed.skipped.toLocaleString()} skipped.` : ''}`
            : text || file
              ? 'No indicators found.'
              : ''}
        </p>
      </div>
      {error && <p className="text-sm text-[#f4f4f5]">{error}</p>}
      <Button
        type="button"
        onClick={save}
        disabled={parsed.total === 0 || saving}
        className="h-11 bg-[#f4f4f5] text-[#16161a] hover:bg-white disabled:bg-[#3f3f4a] disabled:text-[#a1a1aa]"
      >
        <Crosshair className="size-4" aria-hidden="true" />
        {hasList ? 'Replace list' : 'Load list'}
      </Button>
      <p className="text-xs leading-5 text-[#a1a1aa]">
        Domains, IPs, URLs, and MD5, SHA-1, or SHA-256 hashes, as plain text, CSV, or simple STIX 2 JSON. Defanged
        forms such as hxxp and [.] work. A domain also matches its subdomains. Hashes match Chrome and Edge downloads.
        The list stays in this browser.
      </p>
    </section>
  );
}

const IocMenu = memo(function IocMenu() {
  const dialogRef = useRef(null);
  const state = useIocs();
  const { totalCount } = useHistoryData();
  const { iocOnly, setIocOnly } = useHistoryFilters();
  useDialogMotion(dialogRef);

  const clear = async () => {
    setIocOnly(false);
    await clearIocs();
  };

  const active = state.total > 0;

  return (
    <>
      <button
        type="button"
        id="ioc-trigger"
        aria-haspopup="dialog"
        onClick={openIocSheet}
        className={`${menuTriggerClass} max-md:hidden`}
      >
        <Crosshair className="size-4" aria-hidden="true" />
        IOCs
        {active && (
          <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#3f3f4a] px-1.5 text-xs tabular-nums text-white">
            {state.total.toLocaleString()}
          </span>
        )}
      </button>
      <dialog
        id={IOC_SHEET_ID}
        ref={dialogRef}
        aria-label="IOC list"
        className="bottom-sheet filter-sheet ioc-sheet"
        onClick={(event) => {
          if (event.target === event.currentTarget) closeDialog(event.currentTarget);
        }}
      >
        <div className="sheet-header">
          <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[#8a8a96] md:hidden" aria-hidden="true" />
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-medium text-[#f4f4f5]">IOC list</h2>
            <CloseButton label="Close IOC list" onClick={() => closeDialog(dialogRef.current)} />
          </div>
        </div>
        <div className="sheet-body flex flex-col gap-4">
          {active && (
            <LoadedList state={state} iocOnly={iocOnly} setIocOnly={setIocOnly} onClear={clear} />
          )}
          <Draft state={state} />
        </div>
        <div className="sheet-footer">
          <Button
            type="button"
            variant="outline"
            className="h-11 w-full border-white/20 bg-transparent text-[#f4f4f5] hover:bg-white/10"
            onClick={() => closeDialog(dialogRef.current)}
          >
            <Eye className="size-4" aria-hidden="true" />
            {`Show ${totalCount.toLocaleString()} ${totalCount === 1 ? 'result' : 'results'}`}
          </Button>
        </div>
      </dialog>
    </>
  );
});

export default IocMenu;
