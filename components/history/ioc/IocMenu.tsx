'use client';

import { type ChangeEvent, memo, useMemo, useRef, useState } from 'react';
import { ChevronDown, Crosshair, Eye, FileUp, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CloseButton } from '@/components/ui/close-button';
import { closeDialog, useDialogMotion } from '@/lib/dialog-motion';
import { IOC_GUIDE, iocCounts, parseIocs } from '@/lib/ioc';
import { type IocState, clearIocs, saveIocs } from '@/lib/ioc/store';
import { useIocMatchCount, useIocs } from '@/hooks/useIocs';
import { useHistoryData, useHistoryFilters } from '../context/HistoryContext';
import { menuTriggerClass } from '../toolbar/FilterBy';

export const IOC_SHEET_ID = 'ioc-sheet';

export function openIocSheet() {
  const sheet = document.getElementById(IOC_SHEET_ID) as HTMLDialogElement | null;
  sheet?.showModal();
  // Skip touch devices so the keyboard doesn't cover the sheet
  if (window.matchMedia('(pointer: fine)').matches) sheet?.querySelector<HTMLElement>('[data-initial-focus]')?.focus();
}

const COUNT_LABELS: [keyof IocState['counts'], string, string][] = [
  ['domains', 'domain', 'domains'],
  ['ips', 'IP', 'IPs'],
  ['urls', 'URL', 'URLs'],
  ['hashes', 'hash', 'hashes'],
];

export function describeCounts(counts: IocState['counts']) {
  return COUNT_LABELS
    .filter(([key]) => counts[key] > 0)
    .map(([key, one, many]) => `${counts[key].toLocaleString()} ${counts[key] === 1 ? one : many}`)
    .join(', ');
}

const inputClass =
  'w-full rounded-md border border-white/20 bg-raised px-3 py-2 font-mono text-xs text-gray-100 placeholder:text-gray-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-hi';

function matchSentence(count: number | null) {
  if (count == null) return 'Checking your history…';
  if (count === 0) return 'No rows in this history match.';
  return `${count.toLocaleString()} ${count === 1 ? 'row matches' : 'rows match'} in this history.`;
}

function LoadedList({
  state,
  matches,
  iocOnly,
  setIocOnly,
  onClear,
}: {
  state: IocState;
  matches: number | null;
  iocOnly: boolean;
  setIocOnly: (value: boolean) => void;
  onClear: () => void;
}) {
  return (
    <section className="flex flex-col gap-3 rounded-md border border-white/15 bg-raised p-3" aria-label="Loaded list">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p role="status" className="text-sm font-medium text-gray-100">
            {state.total.toLocaleString()} {state.total === 1 ? 'indicator' : 'indicators'} loaded
          </p>
          <p className="mt-0.5 text-xs text-gray-300">{describeCounts(state.counts)}</p>
          <p className="mt-1 text-xs text-gray-100">{matchSentence(matches)}</p>
          <p className="mt-0.5 text-xs text-gray-400">Matches are marked IOC in the results.</p>
          {state.name && <p className="mt-0.5 truncate text-xs text-gray-400">{state.name}</p>}
        </div>
        <Button
          type="button"
          variant="ghost"
          onClick={onClear}
          className="h-11 shrink-0 px-2 text-gray-100 hover:bg-white/10 md:h-9"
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
        className="flex min-h-11 w-full items-center justify-between gap-3 rounded-md border border-white/15 bg-overlay px-3 text-left text-sm font-medium text-gray-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-hi"
      >
        <span>Show matching rows only</span>
        <span
          className={`relative h-6 w-11 shrink-0 rounded-full ${iocOnly ? 'bg-brand' : 'bg-pressed'}`}
          aria-hidden="true"
        >
          <span
            className={`absolute top-0.5 size-5 rounded-full ${iocOnly ? 'left-5 bg-white' : 'left-0.5 bg-gray-300'}`}
          />
        </span>
      </button>
    </section>
  );
}

function Draft({ state }: { state: IocState }) {
  const [text, setText] = useState('');
  const [file, setFile] = useState<{ name: string; parsed: ReturnType<typeof parseIocs> } | null>(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const parsed = useMemo(() => file?.parsed ?? parseIocs(text), [file, text]);
  const hasList = state.total > 0;

  const readFile = async (event: ChangeEvent<HTMLInputElement>) => {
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
    <section className="flex flex-col gap-2" aria-label={hasList ? 'Replace list' : 'Add a list'}>
      <label htmlFor="ioc-paste" className="text-sm font-medium text-gray-100">
        {hasList ? 'Replace your list' : 'Paste your list'}
      </label>
      <textarea
        id="ioc-paste"
        data-initial-focus={hasList ? undefined : ''}
        rows={5}
        spellCheck={false}
        autoCapitalize="off"
        autoComplete="off"
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          setFile(null);
        }}
        placeholder={'One per line, or a CSV.\nevil.example\n203.0.113.9\nhxxps://bad[.]example/payload.exe'}
        className={inputClass}
      />
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="outline"
          onClick={() => fileRef.current?.click()}
          className="h-11 border-white/20 bg-transparent px-3 text-gray-100 hover:bg-white/10 md:h-9"
        >
          <FileUp className="size-4" aria-hidden="true" />
          Open a file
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
        <p className="min-w-0 flex-1 text-xs text-gray-400" role="status">
          {file ? `${file.name}: ` : ''}
          {parsed.total > 0
            ? `Found ${describeCounts(iocCounts(parsed.iocs))}${parsed.skipped ? `. Skipped ${parsed.skipped.toLocaleString()} that did not look like an indicator` : ''}.`
            : text || file
              ? 'No indicators found. Check that each one is on its own line.'
              : 'Text, CSV, or STIX 2 JSON.'}
        </p>
      </div>
      {error && <p className="text-sm text-gray-100">{error}</p>}
      <Button
        type="button"
        onClick={save}
        disabled={parsed.total === 0 || saving}
        className="h-11 bg-brand text-brand-ink hover:bg-brand-hover disabled:bg-pressed disabled:text-gray-400"
      >
        <Crosshair className="size-4" aria-hidden="true" />
        {hasList ? 'Replace list and match' : 'Match this history'}
      </Button>
    </section>
  );
}

function Intro() {
  return (
    <section className="flex flex-col gap-3" aria-label="What this does">
      <p className="text-sm leading-6 text-gray-200">
        Paste a list of known-bad domains, IPs, URLs, or file hashes from an incident report or threat feed. Viewer
        marks every visit and download that matches. Your list stays in this browser.
      </p>
      <details className="group rounded-md border border-white/15 bg-raised">
        <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 px-3 text-sm font-medium text-gray-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-hi">
          What can I paste?
          <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden="true" />
        </summary>
        <dl className="flex flex-col gap-2 px-3 pb-3">
          {IOC_GUIDE.map((item) => (
            <div key={item.example} className="flex flex-col gap-0.5">
              <dt className="break-all font-mono text-xs text-gray-100">{item.example}</dt>
              <dd className="text-xs leading-5 text-gray-400">{item.description}</dd>
            </div>
          ))}
          <p className="text-xs leading-5 text-gray-400">Defanged forms such as hxxp and [.] work.</p>
        </dl>
      </details>
    </section>
  );
}

const IocMenu = memo(function IocMenu() {
  const dialogRef = useRef(null);
  const state = useIocs();
  const matches = useIocMatchCount();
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
        title="Check this history against a list of known-bad domains, IPs, URLs, and file hashes"
        onClick={openIocSheet}
        className={`${menuTriggerClass} max-md:hidden`}
      >
        <Crosshair className="size-4 text-ioc" aria-hidden="true" />
        Match IOCs
        {active && matches != null && (
          <span
            title={matchSentence(matches)}
            className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-pressed px-1.5 text-xs tabular-nums text-white"
          >
            {matches.toLocaleString()}
            <span className="sr-only">{matches === 1 ? ' match' : ' matches'}</span>
          </span>
        )}
      </button>
      <dialog
        id={IOC_SHEET_ID}
        ref={dialogRef}
        aria-labelledby="ioc-title"
        className="bottom-sheet filter-sheet ioc-sheet"
        onClick={(event) => {
          if (event.target === event.currentTarget) closeDialog(event.currentTarget);
        }}
      >
        <div className="sheet-header">
          <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-gray-500 md:hidden" aria-hidden="true" />
          <div className="flex items-center justify-between gap-3">
            <h2 id="ioc-title" className="text-base font-medium text-gray-100">Match against IOCs</h2>
            <CloseButton label="Close IOC matching" onClick={() => closeDialog(dialogRef.current)} />
          </div>
        </div>
        <div className="sheet-body flex flex-col gap-4">
          {active ? (
            <LoadedList state={state} matches={matches} iocOnly={iocOnly} setIocOnly={setIocOnly} onClear={clear} />
          ) : (
            <Intro />
          )}
          <Draft state={state} />
        </div>
        <div className="sheet-footer">
          <Button
            type="button"
            variant="outline"
            className="h-11 w-full border-white/20 bg-transparent text-gray-100 hover:bg-white/10"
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
