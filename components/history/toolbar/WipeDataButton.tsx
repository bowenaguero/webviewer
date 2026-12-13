'use client';

import { Button } from '@/components/ui/button';
import { CloseButton } from '@/components/ui/close-button';
import TrackProgress from '@/components/fileupload/TrackProgress';
import { cn } from '@/lib/utils';
import db from '@/lib/db';
import { clearAnnotations } from '@/lib/annotations-store';
import { requestSaveInvestigation } from './InvestigationDialogs';
import { Trash2 } from 'lucide-react';
import { closeDialog, closeOnBackdrop, useDialogMotion } from '@/lib/dialog-motion';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

function paintFrame() {
  return new Promise((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(resolve));
  });
}

export default function WipeDataButton({
  label = 'Start over',
  className = '',
  onWiped,
}: {
  label?: string;
  className?: string;
  onWiped: () => void;
}) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const clearingRef = useRef(false);
  const statusRef = useRef<HTMLDivElement>(null);
  const [clearing, setClearing] = useState(false);
  const [clearError, setClearError] = useState(false);
  useDialogMotion(dialogRef);

  const open = () => {
    setClearError(false);
    dialogRef.current?.showModal();
  };
  const close = () => closeDialog(dialogRef.current);

  useEffect(() => {
    if (clearing) statusRef.current?.focus();
  }, [clearing]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return undefined;
    const onCancel = (event: Event) => {
      if (!clearingRef.current) return;
      event.preventDefault();
      event.stopImmediatePropagation();
    };
    dialog.addEventListener('cancel', onCancel, true);
    return () => dialog.removeEventListener('cancel', onCancel, true);
  }, []);

  const confirmWipe = async () => {
    if (clearingRef.current) return;
    clearingRef.current = true;
    setClearing(true);
    try {
      await paintFrame();
      await Promise.all([db.history.clear(), db.summary.clear(), db.index.clear(), clearAnnotations()]);
    } catch (error) {
      console.error(error);
      clearingRef.current = false;
      setClearing(false);
      setClearError(true);
      return;
    }

    clearingRef.current = false;
    setClearing(false);
    close();
    onWiped?.();
    if (window.location.pathname !== '/') router.push('/');
  };

  return (
    <>
      <Button
        variant="ghost"
        data-wipe-trigger
        className={cn(
          'h-11 justify-start px-3 text-red-400 hover:bg-red-500/10 hover:text-red-300 md:h-9',
          className,
        )}
        onClick={open}
      >
        <Trash2 className="size-4" aria-hidden="true" />
        {label}
      </Button>
      <dialog
        ref={dialogRef}
        aria-labelledby="wipe-title"
        aria-describedby="wipe-description"
        onClick={(event) => !clearing && closeOnBackdrop(event)}
        className="relative m-auto w-[min(22rem,calc(100%-2rem))] rounded-lg border border-gray-700 bg-gray-900 p-5 text-left text-gray-200"
      >
        <CloseButton
          label="Close start over"
          onClick={close}
          disabled={clearing}
          className="absolute right-3 top-3"
        />
        <h2 id="wipe-title" className="pr-12 text-base font-medium text-balance">
          Start over?
        </h2>
        <p id="wipe-description" className="mt-2 text-sm text-gray-400">
          This removes the history, pins, tags and notes from this browser. Saved sessions stay.{' '}
          <button
            type="button"
            disabled={clearing}
            onClick={() => {
              close();
              requestSaveInvestigation();
            }}
            className="rounded-sm text-gray-200 underline underline-offset-2 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-gray-200"
          >
            Save this session first
          </button>
        </p>
        {clearing && (
          <div ref={statusRef} tabIndex={-1} className="mt-4 outline-none">
            <TrackProgress label="Clearing…" align="start" />
          </div>
        )}
        {clearError && !clearing && (
          <p className="mt-4 text-sm text-gray-300">
            Couldn’t clear the saved history. Try again.
          </p>
        )}
        <div className="mt-5 flex justify-end gap-2">
          <Button
            variant="outline"
            className="h-11 border-white/20 text-gray-100 md:h-9"
            onClick={close}
            disabled={clearing}
          >
            Cancel
          </Button>
          <Button
            variant="destructive"
            className="h-11 bg-red-600 text-white hover:bg-red-500 md:h-9"
            onClick={confirmWipe}
            disabled={clearing}
          >
            <Trash2 className="size-4" aria-hidden="true" />
            {clearing ? 'Clearing…' : 'Start over'}
          </Button>
        </div>
      </dialog>
    </>
  );
}
