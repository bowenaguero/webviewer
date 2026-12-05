'use client';

import { memo, useCallback, useMemo, useState } from 'react';
import {
  useHistoryData,
  useHistoryFilters,
  useHistoryPagination,
} from '../context/HistoryContext';
import { Button } from '../../ui/button';
import { DEFAULT_RANGE_FILTERS } from '@/config/filters';
import EventTypeFilter from './EventTypeFilter';
import DateRangePicker from './DateRangePicker';
import ItemsPerPage from './ItemsPerPage';
import SortBy from './SortBy';
import TimeZoneToggle from './TimeZoneToggle';
import WipeDataButton from './WipeDataButton';
import { X } from 'lucide-react';

const SHEET_ID = 'mobile-filters';

const FilterBy = memo(function FilterBy({ variant = 'desktop' }) {
  const { eventTypes } = useHistoryData();
  const {
    filteredEventTypes,
    setFilteredEventTypes,
    setRangeFilters,
    once,
    setOnce,
    sortBy,
    setSortBy,
  } = useHistoryFilters();
  const { setPage, itemsPerPage, setItemsPerPage } = useHistoryPagination();
  const [open, setOpen] = useState(false);
  const selectedTypes = useMemo(
    () => filteredEventTypes.value || [],
    [filteredEventTypes],
  );
  const activeCount = selectedTypes.length + (once ? 1 : 0);

  const handleToggle = useCallback(
    (eventType) => {
      const next = selectedTypes.includes(eventType)
        ? selectedTypes.filter((type) => type !== eventType)
        : [...selectedTypes, eventType];
      setFilteredEventTypes({ value: next });
      setPage(1);
    },
    [selectedTypes, setFilteredEventTypes, setPage],
  );

  const handleClear = useCallback(
    (event) => {
      event.stopPropagation();
      setFilteredEventTypes({ value: [] });
      setRangeFilters(DEFAULT_RANGE_FILTERS);
      setOnce(false);
      setPage(1);
    },
    [setFilteredEventTypes, setRangeFilters, setOnce, setPage],
  );

  const fields = (
    <FilterFields
      eventTypes={eventTypes}
      selectedTypes={selectedTypes}
      onToggle={handleToggle}
      once={once}
      setOnce={setOnce}
    />
  );

  if (variant === 'mobile') {
    return (
      <Button
        variant="ghost"
        className="h-11 px-3 md:hidden"
        onClick={() => {
          const dialog = document.getElementById(SHEET_ID);
          if (!dialog || !(dialog instanceof HTMLDialogElement)) return;
          if (dialog.open) dialog.close();
          else dialog.showModal();
        }}
      >
        Filters
        {activeCount > 0 && <span className="ml-1 tabular-nums">{activeCount}</span>}
      </Button>
    );
  }

  if (variant === 'sheet') {
    return (
      <dialog
        id={SHEET_ID}
        aria-label="Filters"
        className="bottom-sheet"
        onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[#8a8a96]" aria-hidden="true" />
        <div className="mb-3 flex items-center justify-between">
          <p className="text-sm font-medium text-gray-100">Filters</p>
          <button
            type="button"
            className="h-11 px-2 text-sm text-gray-300"
            onClick={() => document.getElementById(SHEET_ID)?.close()}
          >
            Close
          </button>
        </div>
        <div className="mb-4 flex flex-col items-start gap-3">
          <TimeZoneToggle />
          <DateRangePicker />
          <SortBy sortBy={sortBy} setSortBy={setSortBy} />
          <ItemsPerPage itemsPerPage={itemsPerPage} setItemsPerPage={setItemsPerPage} />
        </div>
        {fields}
        <div className="mt-6 border-t border-white/10 pt-3">
          <WipeDataButton />
        </div>
      </dialog>
    );
  }

  return (
    <>
      <div className="flex items-center gap-1">
        <Button
          variant="ghost"
          aria-expanded={open}
          aria-controls="history-filters"
          onClick={() => setOpen((value) => !value)}
          className={`h-9 gap-2 px-2 ${
            activeCount ? 'text-gray-200' : 'text-gray-500'
          } hover:bg-transparent hover:text-gray-200`}
        >
          Filter
          {activeCount > 0 && <span className="tabular-nums">{activeCount}</span>}
        </Button>
        {activeCount > 0 && (
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={handleClear}
            className="text-gray-500 hover:bg-transparent hover:text-gray-200"
            aria-label="Clear filters"
          >
            <X className="size-4" />
          </Button>
        )}
      </div>
      {open && (
        <div
          id="history-filters"
          className="order-last basis-full rounded-md border border-white/10 bg-[#141418] p-3 md:w-72"
        >
          {fields}
        </div>
      )}
    </>
  );
});

function FilterFields({ eventTypes, selectedTypes, onToggle, once, setOnce }) {
  return (
    <>
      <EventTypeFilter eventTypes={eventTypes} selectedTypes={selectedTypes} onToggle={onToggle} />
      <label className="mt-3 flex h-11 cursor-pointer items-center gap-2 border-t border-white/10 px-2 pt-3">
        <input
          type="checkbox"
          className="size-4 accent-gray-200"
          checked={once}
          onChange={(event) => setOnce(event.target.checked)}
        />
        <span className="text-sm text-gray-100">Seen once</span>
      </label>
    </>
  );
}

export default FilterBy;
