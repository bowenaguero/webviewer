'use client';

import {
  type MouseEvent,
  type SyntheticEvent,
  useCallback,
  useRef,
} from 'react';

// Shared behaviour of the two panels in the expanded row. A native dialog gives the
// focus trap and the backdrop. This adds an exit animation, closes on a backdrop
// click or Escape, and keeps the dialog's events from reaching the row sheet that
// contains it on a phone (a bubbled close once emptied that sheet).
export function useDrawer() {
  const ref = useRef<HTMLDialogElement>(null);

  const close = useCallback(() => {
    const dialog = ref.current;
    if (!dialog?.open || dialog.dataset.closing === '1') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      dialog.close();
      return;
    }
    dialog.dataset.closing = '1';
    window.setTimeout(() => {
      delete dialog.dataset.closing;
      if (dialog.open) dialog.close();
    }, 160);
  }, []);

  const open = useCallback((focusSelector?: string) => {
    const dialog = ref.current;
    if (!dialog || dialog.open) return;
    dialog.showModal();
    // Focus a text field only where there is a hardware keyboard to use it.
    if (focusSelector && window.matchMedia('(min-width: 768px)').matches) {
      (dialog.querySelector(focusSelector) as HTMLElement | null)?.focus();
    }
  }, []);

  const props = {
    ref,
    onCancel: (event: SyntheticEvent) => {
      event.preventDefault();
      close();
    },
    onClose: (event: SyntheticEvent) => event.stopPropagation(),
    onKeyDown: (event: SyntheticEvent) => event.stopPropagation(),
    onClick: (event: MouseEvent) => {
      event.stopPropagation();
      if (event.target === ref.current) close();
    },
  };

  return { open, close, props };
}
