'use client';

import { memo, useState } from 'react';
import { IconTooltip } from '@/components/ui/close-button';
import { MoreHorizontal } from 'lucide-react';
import { useHistoryData, useHistoryFilters, useHistoryPagination } from '../context/HistoryContext';
import DensityToggle from './DensityToggle';
import ExportMenu from './ExportMenu';
import FilterBy from './FilterBy';
import FilterChips from './FilterChips';
import ItemsPerPage from './ItemsPerPage';
import SearchBar from './SearchBar';
import SortBy from './SortBy';
import TimeZoneToggle from './TimeZoneToggle';
import WipeDataButton from './WipeDataButton';

const ToolBar = memo(function ToolBar() {
  const { totalCount, searching, queryMs } = useHistoryData();
  const { sortBy, setSortBy } = useHistoryFilters();
  const { itemsPerPage, setItemsPerPage } = useHistoryPagination();
  const timing = searching ? 'Searching' : queryMs != null ? `${queryMs.toLocaleString()} ms` : '';

  return (
    <div className="mt-3 flex flex-col gap-2 md:mt-6 md:gap-3">
      <div className="sticky top-0 z-30 -mx-3 flex flex-col gap-2 bg-gray-900 px-3 py-2 md:static md:mx-0 md:bg-transparent md:p-0">
        <SearchBar />
        <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
          <p role="status" className="flex min-w-0 items-baseline gap-2">
            <span className="text-base font-medium tabular-nums text-gray-50">
              {totalCount.toLocaleString()} {totalCount === 1 ? 'result' : 'results'}
            </span>
            {timing && (
              <span className="hidden font-mono text-[11px] tabular-nums text-gray-600 md:inline" title="Time to paint this page">
                {timing}
              </span>
            )}
          </p>
          <div className="flex items-center gap-1">
            <FilterBy variant="mobile" />
            <ExportMenu />
            <MobileMore />
            <span className="hidden md:inline-flex">
              <WipeDataButton />
            </span>
          </div>
        </div>
      </div>
      <FilterChips />
      <FilterBy variant="sheet" />
      <div className="hidden flex-wrap items-center gap-2 border-t border-white/8 pt-2 md:flex">
        <div className="w-36">
          <TimeZoneToggle />
        </div>
        <FilterBy />
        <div className="w-56">
          <SortBy sortBy={sortBy} setSortBy={setSortBy} />
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-gray-300">Per page</span>
          <div className="w-44">
            <ItemsPerPage itemsPerPage={itemsPerPage} setItemsPerPage={setItemsPerPage} />
          </div>
        </div>
        <DensityToggle />
      </div>
    </div>
  );
});

function MobileMore() {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative md:hidden">
      <IconTooltip label="More actions">
        <button
          type="button"
          aria-label="More actions"
          title="More actions"
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
          className="inline-flex size-11 items-center justify-center rounded-md text-[#d4d4d8] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d4d4d8]"
        >
          <MoreHorizontal className="size-4" aria-hidden="true" />
        </button>
      </IconTooltip>
      {open && (
        <div className="absolute right-0 z-40 mt-1 w-44 rounded-md border border-white/15 bg-[#16161a] p-1 shadow-xl">
          <WipeDataButton
            className="h-11 w-full justify-start px-3 text-sm text-[#f4f4f5] hover:text-white"
            onWiped={() => setOpen(false)}
          />
        </div>
      )}
    </div>
  );
}

export default ToolBar;
