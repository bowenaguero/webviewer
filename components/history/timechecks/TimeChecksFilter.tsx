'use client';

import { memo } from 'react';
import { Check } from 'lucide-react';
import { useTimeChecks } from '@/hooks/useTimeChecks';
import { TIME_FLAG_INFO, type TimeFlagKind } from '@/lib/time-sanity';
import { useHistoryFilters } from '../context/HistoryContext';

const TimeChecksFilter = memo(function TimeChecksFilter() {
  const summary = useTimeChecks();
  const { odd, setOdd } = useHistoryFilters();

  if (!summary) return <p className="text-sm text-[#a1a1aa]">Checking timestamps…</p>;
  if (!summary.kinds.length) {
    return <p className="text-sm text-[#a1a1aa]">Every timestamp passed the checks.</p>;
  }

  const present = summary.kinds.map(({ kind }) => kind);
  const chosen = odd === 'any' ? present : (odd.split(',').filter(Boolean) as TimeFlagKind[]);
  const toggle = (kind: TimeFlagKind) =>
    setOdd(chosen.includes(kind) ? chosen.filter((item) => item !== kind).join(',') : [...chosen, kind].join(','));

  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs text-[#a1a1aa]">
        {summary.flagged.toLocaleString()} {summary.flagged === 1 ? 'row has' : 'rows have'} a timestamp worth a second look.
      </p>
      <div className="flex flex-col gap-1.5" role="group" aria-label="Timestamp warnings">
        {summary.kinds.map(({ kind, count }) => {
          const pressed = chosen.includes(kind);
          return (
            <button
              key={kind}
              type="button"
              aria-pressed={pressed}
              onClick={() => toggle(kind)}
              title={TIME_FLAG_INFO[kind].detail}
              className={`flex min-h-11 items-center rounded-sm border px-2 py-1.5 text-left md:min-h-8 ${
                pressed ? 'border-orange-300/50 bg-orange-300/10 text-orange-100' : 'border-white/20 text-[#d4d4d8]'
              }`}
            >
              <span className="flex w-full items-center justify-between gap-2 text-sm font-medium md:text-xs">
                <span className="flex items-center gap-1.5">
                  <Check className={`size-3.5 ${pressed ? '' : 'invisible'}`} aria-hidden="true" />
                  {TIME_FLAG_INFO[kind].label}
                </span>
                <span className="tabular-nums text-[#a1a1aa]">{count.toLocaleString()}</span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
});

export default TimeChecksFilter;
