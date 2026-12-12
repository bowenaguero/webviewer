'use client';

import { useEffect, useState } from 'react';
import { CalendarRange } from 'lucide-react';
import { calendarDayKey } from '@/lib/time';
import { useHistoryFilters } from '../context/HistoryContext';

const PRESETS = [
  { id: '24h', label: '24h' },
  { id: '7d', label: '7d' },
  { id: '30d', label: '30d' },
  { id: 'all', label: 'All' },
];

function rangeLabel(span: string | null, startDate: Date | null, endDate: Date | null, timeWindow: unknown) {
  if (timeWindow) return 'Time range';
  if (span === '24h' || span === '7d' || span === '30d') return span;
  if (span === 'custom') {
    const from = calendarDayKey(startDate);
    const to = calendarDayKey(endDate);
    if (from && to) return from === to ? from : `${from} – ${to}`;
    return 'Custom';
  }
  return 'All';
}

export default function RangeMenu() {
  const [open, setOpen] = useState(false);
  const { span, setSpan, startDate, endDate, setDateBounds, timeWindow } = useHistoryFilters();
  const label = rangeLabel(span, startDate, endDate, timeWindow);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);
  const fromKey = calendarDayKey(startDate) || '';
  const toKey = calendarDayKey(endDate) || '';

  const choose = (id: string) => {
    setSpan(id);
    if (id !== 'custom') setOpen(false);
  };

  const commit = (from?: string | null, to?: string | null) => {
    if (!from && !to) {
      setDateBounds(null, null);
      return;
    }
    let nextFrom = (from || to) as string;
    let nextTo = (to || from) as string;
    if (nextFrom > nextTo) [nextFrom, nextTo] = [nextTo, nextFrom];
    setDateBounds(nextFrom, nextTo);
  };

  return (
    <div className="relative shrink-0">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={`Date range, ${label}`}
        title="Date range"
        onClick={() => setOpen((value) => !value)}
        className="inline-flex h-11 items-center gap-1.5 rounded-md border border-white/20 px-3 text-sm text-gray-100 hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-hi md:h-10"
      >
        <CalendarRange className="size-4" aria-hidden="true" />
        {label}
      </button>
      {open && (
        <div className="absolute right-0 z-40 mt-1 w-72 rounded-md border border-white/15 bg-overlay p-3 shadow-xl">
          <p className="text-xs leading-5 text-gray-400">
            24h, 7d, and 30d count back from the newest record in this file.
          </p>
          <div role="group" aria-label="Date presets" className="mt-2 flex rounded-md border border-white/15 bg-raised p-1">
            {PRESETS.map((preset) => {
              const pressed = (span || 'all') === preset.id || (!span && preset.id === 'all');
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={pressed}
                  onClick={() => choose(preset.id)}
                  className={`h-11 flex-1 rounded-sm text-sm font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-hi ${
                    pressed ? 'bg-pressed text-white' : 'text-gray-300 hover:text-white'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            aria-pressed={span === 'custom'}
            onClick={() => choose('custom')}
            className={`mt-2 h-11 w-full rounded-md text-sm font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-hi ${
              span === 'custom' ? 'bg-pressed text-white' : 'text-gray-300 hover:bg-white/10 hover:text-white'
            }`}
          >
            Custom
          </button>
          {span === 'custom' && (
            <div className="mt-2 grid grid-cols-2 gap-2">
              <label className="flex flex-col gap-1 text-xs font-medium text-gray-300">
                From
                <input
                  type="date"
                  value={fromKey}
                  onChange={(event) => commit(event.target.value, toKey)}
                  className="min-h-11 rounded-md border border-white/20 bg-raised px-2 text-sm text-gray-100 [color-scheme:dark] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-hi"
                />
              </label>
              <label className="flex flex-col gap-1 text-xs font-medium text-gray-300">
                To
                <input
                  type="date"
                  value={toKey}
                  onChange={(event) => commit(fromKey, event.target.value)}
                  className="min-h-11 rounded-md border border-white/20 bg-raised px-2 text-sm text-gray-100 [color-scheme:dark] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-hi"
                />
              </label>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
