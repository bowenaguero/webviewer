'use client';

import { memo } from 'react';
import { useHistoryData, useHistoryFilters, useHistoryPagination } from '../context/HistoryContext';
import DateRangePicker from './DateRangePicker';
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
        <div className="flex items-center justify-between gap-2">
          <p role="status" className="flex min-w-0 items-baseline gap-2">
            <span className="text-base font-medium tabular-nums text-gray-50">
              {totalCount.toLocaleString()} {totalCount === 1 ? 'result' : 'results'}
            </span>
            {timing && (
              <span className="font-mono text-[11px] tabular-nums text-gray-600" title="Time to paint this page">
                {timing}
              </span>
            )}
          </p>
          <div className="flex items-center gap-1">
            <FilterBy variant="mobile" />
            <ExportMenu />
            <span className="hidden md:inline-flex">
              <WipeDataButton />
            </span>
          </div>
        </div>
      </div>
      <FilterChips />
      <FilterBy variant="sheet" />
      <div className="hidden flex-wrap items-center gap-x-1 gap-y-2 border-t border-white/8 pt-2 md:flex">
        <TimeZoneToggle />
        <DateRangePicker />
        <FilterBy />
        <span className="mx-1 h-4 w-px bg-white/10" aria-hidden="true" />
        <SortBy sortBy={sortBy} setSortBy={setSortBy} />
        <ItemsPerPage itemsPerPage={itemsPerPage} setItemsPerPage={setItemsPerPage} />
        <DensityToggle />
      </div>
    </div>
  );
});

export default ToolBar;
