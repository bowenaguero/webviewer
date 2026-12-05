'use client';

import { memo } from 'react';
import {
  useHistoryData,
  useHistoryFilters,
  useHistoryPagination,
} from '../context/HistoryContext';
import PaginationMenu from '../table/PaginationMenu';
import DateRangePicker from './DateRangePicker';
import FilterBy from './FilterBy';
import ItemsPerPage from './ItemsPerPage';
import SearchBar from './SearchBar';
import SortBy from './SortBy';
import TimeZoneToggle from './TimeZoneToggle';
import WipeDataButton from './WipeDataButton';

const ToolBar = memo(function ToolBar() {
  const { totalCount } = useHistoryData();
  const { sortBy, setSortBy } = useHistoryFilters();
  const { page, setPage, itemsPerPage, setItemsPerPage } = useHistoryPagination();

  return (
    <div className="mt-5 flex flex-col gap-3">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between md:gap-5">
        <div className="order-1 w-full md:order-2 md:w-[30%] flex justify-center">
          <SearchBar />
        </div>

        <div className="order-2 flex items-center justify-between gap-3 md:order-3 md:w-[30%] md:justify-end md:gap-5">
          <div className="flex items-center gap-2 md:gap-5">
            <TimeZoneToggle />
            <DateRangePicker />
            <FilterBy />
          </div>
          <PaginationMenu
            page={page}
            setPage={setPage}
            itemsPerPage={itemsPerPage}
            count={totalCount}
            style="compact"
          />
        </div>

        <div className="order-3 flex items-center justify-between md:order-1 md:w-[30%] md:justify-start md:gap-3">
          <ItemsPerPage
            itemsPerPage={itemsPerPage}
            setItemsPerPage={setItemsPerPage}
          />
          <SortBy sortBy={sortBy} setSortBy={setSortBy} />
        </div>
      </div>

      <div className="flex items-center justify-between">
        <span className="text-xs text-gray-400 tabular-nums">
          {totalCount.toLocaleString()} {totalCount === 1 ? 'result' : 'results'}
        </span>
        <WipeDataButton />
      </div>
    </div>
  );
});

export default ToolBar;
