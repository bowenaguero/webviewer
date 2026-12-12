'use client';

import { memo, useCallback } from 'react';
import { useHistoryData, useHistoryFilters } from '../context/HistoryContext';
import type { ControlSize } from './Segmented';
import { calendarDayKey, matchingPreset, presetRange } from '@/lib/time';

const PRESETS = [
  { id: '24h', label: '24h', title: 'Limit to the newest event and the day before it' },
  { id: '7d', label: '7d', title: 'Limit to the 7 days ending on the newest event' },
  { id: '30d', label: '30d', title: 'Limit to the 30 days ending on the newest event' },
  { id: 'all', label: 'All', title: 'Show every date in this file' },
];

const DateRangePicker = memo(function DateRangePicker({ size = 'touch' }: { size?: ControlSize }) {
  const { dateRange } = useHistoryData();
  const { startDate, endDate, setDateBounds } = useHistoryFilters();
  const fromKey = calendarDayKey(startDate) || '';
  const toKey = calendarDayKey(endDate) || '';
  const active = matchingPreset(fromKey || null, toKey || null, dateRange.maxDate);
  const height = size === 'touch' ? 'min-h-11' : 'h-8';

  const applyPreset = useCallback(
    (preset: string) => {
      const range = presetRange(preset, dateRange.maxDate);
      setDateBounds(range.from, range.to);
    },
    [dateRange.maxDate, setDateBounds],
  );

  const commit = useCallback(
    (from?: string | null, to?: string | null) => {
      if (!from && !to) {
        setDateBounds(null, null);
        return;
      }
      let nextFrom = (from || to) as string;
      let nextTo = (to || from) as string;
      if (nextFrom > nextTo) {
        [nextFrom, nextTo] = [nextTo, nextFrom];
      }
      setDateBounds(nextFrom, nextTo);
    },
    [setDateBounds],
  );

  return (
    <div className="flex flex-col gap-2">
      <div role="group" aria-label="Date presets" className="flex rounded-md border border-white/15 bg-[#1c1c22] p-1">
        {PRESETS.map((preset) => {
          const pressed = active === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              aria-pressed={pressed}
              title={preset.title}
              onClick={() => applyPreset(preset.id)}
              className={`flex-1 rounded-sm font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d4d4d8] ${height} ${
                pressed ? 'bg-[#3f3f4a] text-white' : 'text-[#d4d4d8] hover:text-white'
              }`}
            >
              {preset.label}
            </button>
          );
        })}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <label className="flex flex-col gap-1 text-xs font-medium text-[#d4d4d8]">
          From
          <input
            type="date"
            value={fromKey}
            onChange={(event) => commit(event.target.value, toKey)}
            className="min-h-11 rounded-md border border-white/20 bg-[#1c1c22] px-2 text-sm text-[#f4f4f5] [color-scheme:dark] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d4d4d8]"
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium text-[#d4d4d8]">
          To
          <input
            type="date"
            value={toKey}
            onChange={(event) => commit(fromKey, event.target.value)}
            className="min-h-11 rounded-md border border-white/20 bg-[#1c1c22] px-2 text-sm text-[#f4f4f5] [color-scheme:dark] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d4d4d8]"
          />
        </label>
      </div>
    </div>
  );
});

export default DateRangePicker;
