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

  return (
    <div className="mt-4 flex flex-col gap-3 md:mt-6">
      <div className="sticky top-0 z-30 -mx-3 bg-gray-900/95 px-3 py-2 backdrop-blur-md md:static md:mx-0 md:bg-transparent md:p-0 md:backdrop-blur-none">
        <SearchBar />
      </div>
      <FilterChips />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div role="status" className="min-w-0">
          <p className="text-base font-medium tabular-nums text-gray-50">
            {totalCount.toLocaleString()} {totalCount === 1 ? 'result' : 'results'}
          </p>
          <p className="font-mono text-xs tabular-nums text-gray-500" aria-live="polite">
            {searching ? 'Searching' : queryMs != null ? `${queryMs.toLocaleString()} ms` : 'Ready'}
          </p>
        </div>
        <div className="flex items-center gap-1">
          <ExportMenu />
          <WipeDataButton />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-1 gap-y-2 border-t border-white/8 pt-2">
        <TimeZoneToggle />
        <DateRangePicker />
        <FilterBy />
        <span className="mx-1 hidden h-4 w-px bg-white/10 sm:block" aria-hidden="true" />
        <SortBy sortBy={sortBy} setSortBy={setSortBy} />
        <ItemsPerPage itemsPerPage={itemsPerPage} setItemsPerPage={setItemsPerPage} />
        <DensityToggle />
      </div>
    </div>
  );
});

export default ToolBar;
