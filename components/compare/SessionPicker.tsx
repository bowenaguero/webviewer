'use client';

import { ArrowLeftRight } from 'lucide-react';
import type { SavedSessionInfo } from '@/lib/saved-sessions';
import { compactCount, savedWhen } from '@/lib/saved-sessions';
import { cn } from '@/lib/utils';
import { SIDE } from './sides';

function Choice({
  side,
  sessions,
  value,
  other,
  onChange,
}: {
  side: 'a' | 'b';
  sessions: SavedSessionInfo[];
  value: string | null;
  other: string | null;
  onChange: (id: string) => void;
}) {
  const look = SIDE[side];
  const chosen = sessions.find((session) => session.id === value);
  const id = `compare-${side}`;
  return (
    <div className={cn('min-w-0 rounded-lg border bg-[#121214] px-3 py-2.5 md:p-3', look.border)}>
      <div className="flex items-center gap-2 md:block">
      <label htmlFor={id} className="flex shrink-0 items-center gap-2 text-xs font-medium text-gray-300">
        <span aria-hidden="true" className={cn('grid size-6 place-items-center rounded text-[11px] font-semibold md:size-5', look.chip)}>
          {look.letter}
        </span>
        <span className="max-md:sr-only">Session {look.letter}</span>
      </label>
      <select
        id={id}
        value={value ?? ''}
        onChange={(event) => onChange(event.target.value)}
        className="h-11 min-w-0 flex-1 rounded-md md:mt-2 md:w-full border border-white/15 bg-[#1c1c22] px-2 text-sm text-gray-100 md:h-9 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gray-200"
      >
        {!value && (
          <option value="" disabled>
            Choose a session
          </option>
        )}
        {sessions.map((session) => (
          <option key={session.id} value={session.id} disabled={session.id === other || !session.rows}>
            {session.name}
            {!session.rows ? ' (notes only)' : ''}
          </option>
        ))}
      </select>
      </div>
      <p className="mt-2 truncate text-xs text-gray-400">
        {chosen
          ? `${compactCount(chosen.rows)} events · saved ${savedWhen(chosen.savedAt)}`
          : 'Pick one of your saved sessions'}
      </p>
    </div>
  );
}

export default function SessionPicker({
  sessions,
  a,
  b,
  onChange,
  onSwap,
}: {
  sessions: SavedSessionInfo[];
  a: string | null;
  b: string | null;
  onChange: (side: 'a' | 'b', id: string) => void;
  onSwap: () => void;
}) {
  return (
    <div className="flex flex-col items-stretch gap-0 md:gap-2 md:flex-row md:items-center">
      <div className="min-w-0 flex-1">
        <Choice side="a" sessions={sessions} value={a} other={b} onChange={(id) => onChange('a', id)} />
      </div>
      <button
        type="button"
        onClick={onSwap}
        aria-label="Swap sessions A and B"
        className="relative z-10 mx-auto -my-2 inline-flex size-11 shrink-0 bg-gray-900 md:my-0 items-center justify-center rounded-full border border-white/15 text-gray-300 hover:bg-white/10 hover:text-gray-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gray-200 md:size-9"
      >
        <ArrowLeftRight className="size-4 rotate-90 md:rotate-0" aria-hidden="true" />
      </button>
      <div className="min-w-0 flex-1">
        <Choice side="b" sessions={sessions} value={b} other={a} onChange={(id) => onChange('b', id)} />
      </div>
    </div>
  );
}
