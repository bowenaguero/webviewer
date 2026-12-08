'use client';

import { Button } from '@/components/ui/button';
import { CloseButton } from '@/components/ui/close-button';
import { cn } from '@/lib/utils';
import db from '@/lib/db';
import { Trash2 } from 'lucide-react';
import { closeDialog, useDialogMotion } from '@/lib/dialog-motion';
import { useRouter } from 'next/navigation';
import { useRef } from 'react';

export default function WipeDataButton({
  label = 'Wipe saved history',
  className = '',
  onWiped,
}) {
  const router = useRouter();
  const dialogRef = useRef(null);
  useDialogMotion(dialogRef);

  const open = () => dialogRef.current?.showModal();
  const close = () => closeDialog(dialogRef.current);

  const confirmWipe = async () => {
    await db.history.clear();
    await db.summary.clear();
    close();
    onWiped?.();
    if (window.location.pathname !== '/') {
      router.push('/');
    }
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
        className="relative m-auto w-[min(22rem,calc(100%-2rem))] rounded-lg border border-gray-700 bg-gray-900 p-5 text-left text-gray-200"
      >
        <CloseButton
          label="Close wipe confirmation"
          onClick={close}
          className="absolute right-3 top-3"
        />
        <h2 id="wipe-title" className="pr-12 text-base font-medium text-balance">
          Wipe saved history?
        </h2>
        <p id="wipe-description" className="mt-2 text-sm text-gray-400">
          This removes the parsed copy stored in this browser. The original file
          is left where it is.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="outline" className="h-11 border-white/20 text-gray-100 md:h-9" onClick={close}>
            Cancel
          </Button>
          <Button variant="destructive" className="h-11 bg-red-600 text-white hover:bg-red-500 md:h-9" onClick={confirmWipe}>
            <Trash2 className="size-4" aria-hidden="true" />
            Wipe saved history
          </Button>
        </div>
      </dialog>
    </>
  );
}
