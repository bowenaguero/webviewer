'use client';

import { type ReactNode, useId, useState } from 'react';
import { ChevronRight } from 'lucide-react';

const TONES = {
  warning: {
    box: 'border-orange-300/40 bg-orange-300/[0.06] text-orange-50',
    head: 'text-orange-200 hover:text-orange-50',
    hint: 'text-orange-100/80',
  },
  info: {
    box: 'border-sky-300/25 bg-sky-300/[0.04] text-sky-50',
    head: 'text-sky-200 hover:text-sky-50',
    hint: 'text-sky-100/75',
  },
} as const;

interface NoteBannerProps {
  tone: keyof typeof TONES;
  icon: ReactNode;
  // The line that stays visible when the note is closed.
  title: string;
  headline?: string;
  role?: 'note';
  children: ReactNode;
}

// A note on the expanded row. Closed it is one line, so a row with several notes stays short;
// open it shows the explanation.
export default function NoteBanner({ tone, icon, title, headline, role, children }: NoteBannerProps) {
  const [open, setOpen] = useState(false);
  const bodyId = useId();
  const style = TONES[tone];

  return (
    <div role={role} className={`mt-3 rounded-sm border text-sm ${style.box}`}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={bodyId}
        onClick={() => setOpen((value) => !value)}
        className={`flex min-h-11 w-full items-center gap-1.5 px-3 py-1.5 text-left text-xs md:min-h-8 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gray-200 ${style.head}`}
      >
        {icon}
        <span className="min-w-0 flex-1 truncate">
          <span className="font-medium">{title}</span>
          {headline && !open && <span className={`ml-1.5 ${style.hint}`}>{headline}</span>}
        </span>
        <ChevronRight
          className={`size-4 shrink-0 transition-transform ${open ? 'rotate-90' : ''}`}
          aria-hidden="true"
        />
      </button>
      <div id={bodyId} hidden={!open} className="flex flex-col gap-1.5 px-3 pb-2">
        {children}
      </div>
    </div>
  );
}
