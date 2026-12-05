'use client';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import db from '@/lib/db';
import { useRouter } from 'next/navigation';
import { useRef } from 'react';

export default function WipeDataButton({
  label = 'Wipe data',
  className = '',
  onWiped,
}) {
  const router = useRouter();
  const dialogRef = useRef(null);

  const open = () => dialogRef.current?.showModal();
  const close = () => dialogRef.current?.close();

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
          'h-8 px-2 text-xs text-gray-500 hover:bg-transparent hover:text-gray-300',
          className,
        )}
        onClick={open}
      >
        {label}
      </Button>
      <dialog
        ref={dialogRef}
        aria-labelledby="wipe-title"
        aria-describedby="wipe-description"
        className="m-auto w-[min(22rem,calc(100%-2rem))] rounded-lg border border-gray-700 bg-gray-900 p-5 text-left text-gray-200"
      >
        <h2 id="wipe-title" className="text-base font-medium text-balance">
          Wipe saved history?
        </h2>
        <p id="wipe-description" className="mt-2 text-sm text-gray-400">
          This removes the parsed copy stored in this browser. The original file
          is left where it is.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" className="text-gray-300" onClick={close}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={confirmWipe}>
            Wipe history
          </Button>
        </div>
      </dialog>
    </>
  );
}
