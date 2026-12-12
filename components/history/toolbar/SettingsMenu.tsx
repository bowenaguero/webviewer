'use client';

import { useEffect, useState } from 'react';
import { Settings } from 'lucide-react';
import { useHistoryFilters } from '../context/HistoryContext';
import DensityToggle from './DensityToggle';
import DetailStyleToggle from './DetailStyleToggle';
import SortBy from './SortBy';
import TimeZoneToggle from './TimeZoneToggle';

const sectionClass = 'flex flex-col gap-2';
const labelClass = 'text-sm font-medium text-[#f4f4f5]';

export default function SettingsMenu() {
  const [open, setOpen] = useState(false);
  const { sortBy, setSortBy } = useHistoryFilters();

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <div className="relative shrink-0">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label="View settings"
        title="View settings"
        onClick={() => setOpen((value) => !value)}
        className="inline-flex size-11 items-center justify-center rounded-md border border-white/20 text-[#f4f4f5] hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d4d4d8] md:size-10"
      >
        <Settings className="size-4" aria-hidden="true" />
      </button>
      {open && (
        <div className="absolute right-0 z-40 mt-1 w-72 rounded-md border border-white/15 bg-[#16161a] p-3 shadow-xl">
          <div className="flex flex-col gap-4">
            <section className={sectionClass}>
              <h3 className={labelClass}>Time zone</h3>
              <TimeZoneToggle size="touch" />
            </section>
            <section className={sectionClass}>
              <h3 className={labelClass}>Rows</h3>
              <DensityToggle size="touch" />
            </section>
            <section className={sectionClass}>
              <h3 className={labelClass}>Expanded row design</h3>
              <DetailStyleToggle size="touch" />
            </section>
            <section className={`${sectionClass} md:hidden`}>
              <h3 className={labelClass}>Sort</h3>
              <SortBy sortBy={sortBy} setSortBy={setSortBy} size="touch" />
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
