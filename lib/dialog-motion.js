'use client';

import { animate } from 'motion';
import { useEffect } from 'react';

function reduced() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function clearMotion(dialog) {
  dialog.style.opacity = '';
  dialog.style.transform = '';
  dialog.dataset.closing = '';
}

export function closeDialog(dialog) {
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

export function useDialogMotion(ref) {
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return undefined;

    const onToggle = (event) => {
      if (event.newState !== 'open' || reduced()) return;
      animate(
        dialog,
        { opacity: [0, 1], y: [8, 0], scale: [0.985, 1] },
        { type: 'spring', duration: 0.2, bounce: 0.18 },
      ).finished?.then(() => {
        if (dialog.dataset.closing !== '1') clearMotion(dialog);
      });
    };

    const onCancel = (event) => {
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
