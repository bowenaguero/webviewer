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
  const { totalCount } = useHistoryData();
  const { sortBy, setSortBy } = useHistoryFilters();
  const { itemsPerPage, setItemsPerPage } = useHistoryPagination();

  return (
    <div className="mt-5 flex flex-col gap-3">
      <SearchBar />
      <FilterChips />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex flex-wrap items-center gap-1">
          <TimeZoneToggle />
          <DateRangePicker />
          <FilterBy />
          <SortBy sortBy={sortBy} setSortBy={setSortBy} />
          <ItemsPerPage itemsPerPage={itemsPerPage} setItemsPerPage={setItemsPerPage} />
          <DensityToggle />
        </div>
        <div className="flex items-center gap-1 sm:pt-0">
          <span className="mr-2 text-xs text-gray-500 tabular-nums">
            {totalCount.toLocaleString()} {totalCount === 1 ? 'result' : 'results'}
          </span>
          <ExportMenu />
          <WipeDataButton />
        </div>
      </div>
    </div>
  );
});

export default ToolBar;
