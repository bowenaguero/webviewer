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
import { X } from 'lucide-react';

const FilterBy = memo(function FilterBy() {
  const { eventTypes } = useHistoryData();
  const {
    filteredEventTypes,
    setFilteredEventTypes,
    setRangeFilters,
    once,
    setOnce,
  } = useHistoryFilters();
  const { setPage } = useHistoryPagination();
  const [open, setOpen] = useState(false);
  const selectedTypes = useMemo(
    () => filteredEventTypes.value || [],
    [filteredEventTypes],
  );
  const activeCount = selectedTypes.length + (once ? 1 : 0);

  const handleToggle = useCallback(
    (eventType) => {
      const newValue = selectedTypes.includes(eventType)
        ? selectedTypes.filter((type) => type !== eventType)
        : [...selectedTypes, eventType];
      setFilteredEventTypes({ value: newValue });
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

  return (
    <div className="flex flex-col gap-2">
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
          className="w-64 rounded-md border border-gray-800 bg-gray-950 p-3"
        >
          <EventTypeFilter
            eventTypes={eventTypes}
            selectedTypes={selectedTypes}
            onToggle={handleToggle}
          />
          <label className="mt-3 flex cursor-pointer items-center gap-2 border-t border-gray-800 px-2 pt-3">
            <input
              type="checkbox"
              className="size-4 accent-gray-200"
              checked={once}
              onChange={(event) => setOnce(event.target.checked)}
            />
            <span className="text-sm text-gray-200">Seen once</span>
          </label>
        </div>
      )}
    </div>
  );
});

export default FilterBy;
