'use client';

import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { Eye, LayoutDashboard } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CloseButton } from '@/components/ui/close-button';
import { useOverview } from '@/hooks';
import { closeDialog, useDialogMotion } from '@/lib/dialog-motion';
import { useHistoryData, useHistoryFilters } from '../context/HistoryContext';
import { menuTriggerClass } from '../toolbar/FilterBy';
import OverviewSheet, { overviewSubtitle } from './OverviewSheet';

export const OVERVIEW_SHEET_ID = 'overview-sheet';

const SEEN_KEY = 'backtrack.overview.seen';
const AUTO_KEY = 'backtrack.overview.auto';

export function openOverview() {
  (document.getElementById(OVERVIEW_SHEET_ID) as HTMLDialogElement | null)?.showModal();
}

function readFlag(key: string) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeFlag(key: string, value: string | null) {
  try {
    if (value == null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // Storage can be blocked. The overview then opens on each new file, which is harmless.
  }
}

// A file gets its overview the first time it is opened. A person who does not want that turns it
// off in the sheet, and it stays on the button and the `o` key.
function useOpenOnNewFile(open: () => void) {
  const { stamp, dbTotal, ready } = useHistoryData();
  useEffect(() => {
    if (!ready || !dbTotal || !stamp) return;
    if (readFlag(AUTO_KEY) === 'off' || readFlag(SEEN_KEY) === stamp) return;
    writeFlag(SEEN_KEY, stamp);
    // A link that already filters the table is a deliberate view, not a first look.
    if (window.location.search) return;
    open();
  }, [ready, dbTotal, stamp, open]);
}

const OverviewButton = memo(function OverviewButton({ variant = 'toolbar' }: { variant?: 'toolbar' | 'menu' }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [opened, setOpened] = useState(false);
  const [auto, setAuto] = useState(() => readFlag(AUTO_KEY) !== 'off');
  const { totalCount } = useHistoryData();
  const { timeZone } = useHistoryFilters();
  const { overview, failed } = useOverview(opened);
  useDialogMotion(dialogRef);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return undefined;
    const sync = () => setOpened(dialog.open || opened);
    dialog.addEventListener('toggle', sync);
    return () => dialog.removeEventListener('toggle', sync);
  }, [opened]);

  const open = useCallback(() => {
    setOpened(true);
    dialogRef.current?.showModal();
  }, []);
  useOpenOnNewFile(open);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'o' || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target;
      if (target instanceof HTMLElement && target.closest('input, textarea, select, [contenteditable="true"]')) return;
      if (document.querySelector('dialog[open]')) return;
      event.preventDefault();
      open();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const toggleAuto = () => {
    writeFlag(AUTO_KEY, auto ? 'off' : null);
    setAuto(!auto);
  };

  const autoSwitch = (visibility: string) => (
    <button
      type="button"
      role="switch"
      aria-checked={auto}
      onClick={toggleAuto}
      className={`${visibility} min-h-11 items-center gap-2.5 rounded-md text-left text-xs text-[#a1a1aa] hover:text-[#f4f4f5] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d4d4d8] md:min-h-9`}
    >
      <span
        className={`relative h-5 w-9 shrink-0 rounded-full ${auto ? 'bg-[#d4d4d8]' : 'bg-[#3f3f4a]'}`}
        aria-hidden="true"
      >
        <span
          className={`absolute top-0.5 size-4 rounded-full ${auto ? 'left-[1.1rem] bg-[#16161a]' : 'left-0.5 bg-[#d4d4d8]'}`}
        />
      </span>
      Open when a new file loads
    </button>
  );

  const subtitle = overviewSubtitle(overview, timeZone);

  return (
    <>
      {variant === 'toolbar' ? (
        <button
          type="button"
          id="overview-trigger"
          aria-haspopup="dialog"
          aria-keyshortcuts="o"
          title="A summary of this file: top sites, when it happened, downloads, extensions (o)"
          onClick={open}
          className={menuTriggerClass}
        >
          <LayoutDashboard className="size-4" aria-hidden="true" />
          <span className="max-sm:sr-only">Overview</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={open}
          className="flex h-11 w-full items-center gap-2 rounded-sm px-3 text-left text-sm text-gray-100 hover:bg-white/10"
        >
          <LayoutDashboard className="size-4" aria-hidden="true" />
          Overview
        </button>
      )}
      <dialog
        id={OVERVIEW_SHEET_ID}
        ref={dialogRef}
        aria-labelledby="overview-title"
        className="bottom-sheet filter-sheet overview-sheet"
        onClick={(event) => {
          if (event.target === event.currentTarget) closeDialog(event.currentTarget);
        }}
      >
        <div className="sheet-header">
          <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[#8a8a96] md:hidden" aria-hidden="true" />
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 id="overview-title" className="text-base font-medium text-[#f4f4f5]">Overview</h2>
              <p className="mt-0.5 min-h-4 truncate text-xs text-[#a1a1aa]">{subtitle}</p>
            </div>
            <CloseButton label="Close overview" onClick={() => closeDialog(dialogRef.current)} />
          </div>
        </div>
        <div className="sheet-body">
          {opened && <OverviewSheet overview={overview} failed={failed} onShow={() => closeDialog(dialogRef.current)} />}
          <div className="mt-2 flex md:hidden">{autoSwitch('flex')}</div>
        </div>
        <div className="sheet-footer flex flex-col md:flex-row md:items-center md:justify-between">
          {autoSwitch("hidden md:flex")}
          <Button
            type="button"
            variant="outline"
            className="h-11 w-full border-white/20 bg-transparent text-[#f4f4f5] hover:bg-white/10 md:w-auto"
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

export default OverviewButton;
