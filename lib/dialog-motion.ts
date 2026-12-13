'use client';

import { animate } from 'motion';
import { type RefObject, useEffect } from 'react';

function reduced() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function clearMotion(dialog: HTMLDialogElement) {
  dialog.style.opacity = '';
  dialog.style.transform = '';
  dialog.dataset.closing = '';
}

export function closeDialog(dialog?: HTMLDialogElement | null) {
  if (!dialog?.open || dialog.dataset.closing === '1') return;
  if (reduced()) {
    dialog.close();
    return;
  }

  dialog.dataset.closing = '1';
  const controls = animate(
    dialog,
    { opacity: 0, y: 6, scale: 0.99 },
    { duration: 0.14, ease: [0.4, 0, 1, 1] },
  );
  const finish = () => {
    clearMotion(dialog);
    if (dialog.open) dialog.close();
  };
  controls.finished?.then(finish).catch(finish);
  window.setTimeout(finish, 180);
}

export function useDialogMotion(ref: RefObject<HTMLDialogElement | null>) {
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return undefined;

    const onToggle = (event: Event) => {
      if ((event as ToggleEvent).newState !== 'open' || reduced()) return;
      animate(
        dialog,
        { opacity: [0, 1], y: [8, 0], scale: [0.985, 1] },
        { type: 'spring', duration: 0.2, bounce: 0.18 },
      ).finished?.then(() => {
        if (dialog.dataset.closing !== '1') clearMotion(dialog);
      });
    };

    const onCancel = (event: Event) => {
      event.preventDefault();
      closeDialog(dialog);
    };

    dialog.addEventListener('toggle', onToggle);
    dialog.addEventListener('cancel', onCancel);
    return () => {
      dialog.removeEventListener('toggle', onToggle);
      dialog.removeEventListener('cancel', onCancel);
    };
  }, [ref]);
}

/** Closes a centered dialog when the press lands on the backdrop, outside the dialog's box. */
export function closeOnBackdrop(event: { clientX: number; clientY: number; currentTarget: HTMLDialogElement }) {
  const rect = event.currentTarget.getBoundingClientRect();
  const inside =
    event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom;
  if (!inside) closeDialog(event.currentTarget);
}
