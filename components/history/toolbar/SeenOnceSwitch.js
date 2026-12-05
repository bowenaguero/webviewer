'use client';

import { memo } from 'react';
import { useHistoryFilters } from '../context/HistoryContext';

const SeenOnceSwitch = memo(function SeenOnceSwitch() {
  const { once, setOnce } = useHistoryFilters();

  return (
    <button
      type="button"
      role="switch"
      aria-checked={once}
      title={once ? 'Showing only hosts seen once' : 'Only show hosts that appear once'}
      onClick={() => setOnce(!once)}
      className="flex min-h-11 w-full items-center justify-between gap-3 rounded-md border border-white/15 bg-[#1c1c22] px-3 text-left text-sm font-medium text-[#f4f4f5] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d4d4d8]"
    >
      <span>Seen once</span>
      <span
        className={`relative h-6 w-11 shrink-0 rounded-full ${once ? 'bg-[#d4d4d8]' : 'bg-[#3f3f4a]'}`}
        aria-hidden="true"
      >
        <span
          className={`absolute top-0.5 size-5 rounded-full ${once ? 'left-5 bg-[#16161a]' : 'left-0.5 bg-[#d4d4d8]'}`}
        />
      </span>
    </button>
  );
});

export default SeenOnceSwitch;
