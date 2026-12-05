'use client';

import { memo } from 'react';
import { useHistoryFilters } from '../context/HistoryContext';

const TimeZoneToggle = memo(function TimeZoneToggle() {
  const { timeZone, setTimeZone } = useHistoryFilters();

  return (
    <div
      className="inline-flex h-9 items-center rounded-sm border border-gray-800 p-0.5"
      role="group"
      aria-label="Time zone"
    >
      <ZoneButton
        label="UTC"
        pressed={timeZone === 'utc'}
        onClick={() => setTimeZone('utc')}
      />
      <ZoneButton
        label="Local"
        pressed={timeZone === 'local'}
        onClick={() => setTimeZone('local')}
      />
    </div>
  );
});

function ZoneButton({ label, pressed, onClick }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={`h-8 rounded-sm px-2.5 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-500 ${
        pressed ? 'bg-gray-800 text-gray-100' : 'text-gray-500 hover:text-gray-200'
      }`}
    >
      {label}
    </button>
  );
}

export default TimeZoneToggle;
