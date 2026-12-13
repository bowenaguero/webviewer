'use client';

import { memo } from 'react';
import { ClockAlert } from 'lucide-react';
import { useTimeChecks } from '@/hooks/useTimeChecks';
import { useHistoryFilters } from '../context/HistoryContext';
import { menuTriggerClass } from '../toolbar/FilterBy';

// Shown only when a check found something, so a clean file gets no extra control.
const TimeWarningsButton = memo(function TimeWarningsButton({ variant }: { variant: 'toolbar' | 'mobile' }) {
  const summary = useTimeChecks();
  const { odd, setOdd } = useHistoryFilters();
  if (!summary?.flagged) return null;
  const count = summary.flagged.toLocaleString();
  const pressed = Boolean(odd);
  return (
    <button
      type="button"
      aria-pressed={pressed}
      title={pressed ? 'Show every row again' : 'Show only rows with a timestamp worth a second look'}
      onClick={() => setOdd(pressed ? '' : 'any')}
      className={`${menuTriggerClass} ${variant === 'toolbar' ? 'max-md:hidden' : 'self-start md:hidden'} ${pressed ? 'bg-orange-300/10 text-orange-100' : 'text-orange-200'}`}
    >
      <ClockAlert className="size-4" aria-hidden="true" />
      Timestamp warnings
      <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-orange-300/20 px-1.5 text-xs tabular-nums text-orange-50">
        {count}
      </span>
    </button>
  );
});

export default TimeWarningsButton;
