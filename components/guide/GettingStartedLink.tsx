'use client';

import { CircleQuestionMark } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

export const GUIDE_PATH = '/getting-started';

// Pressing ? opens the guide from any page that has a link to it.
function useQuestionMarkShortcut() {
  const router = useRouter();
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const question =
        event.key === '?' || (event.key === '/' && event.shiftKey);
      if (!question || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target;
      const typing =
        target instanceof HTMLElement &&
        Boolean(
          target.closest('input, textarea, select, [contenteditable="true"]'),
        );
      if (typing || document.querySelector('dialog[open]')) return;
      event.preventDefault();
      router.push(GUIDE_PATH);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [router]);
}

export default function GettingStartedLink({
  appearance = 'button',
}: {
  appearance?: 'button' | 'soft';
}) {
  useQuestionMarkShortcut();
  const soft = appearance === 'soft';
  return (
    <Link
      href={GUIDE_PATH}
      aria-keyshortcuts="?"
      className={
        soft
          ? 'group inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-gray-100 hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-gray-300 focus-visible:outline-none motion-safe:transition-colors motion-safe:active:scale-[0.98]'
          : 'inline-flex h-11 items-center gap-2 rounded-md px-3 text-sm font-medium text-gray-200 hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-gray-300 focus-visible:outline-none md:h-9'
      }
    >
      <CircleQuestionMark
        className={
          soft
            ? 'size-4 motion-safe:transition-transform motion-safe:duration-200 motion-safe:group-hover:-translate-y-0.5'
            : 'size-4'
        }
        aria-hidden="true"
      />
      Getting started
    </Link>
  );
}
