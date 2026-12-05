'use client';

import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  const [mobile, setMobile] = useState(false);
  const dialogRef = useRef(null);

  useEffect(() => {
    const query = window.matchMedia('(max-width: 767px)');
    const apply = () => setMobile(query.matches);
    apply();
    query.addEventListener('change', apply);
    return () => query.removeEventListener('change', apply);
  }, []);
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
    <>
      <div className="flex items-center gap-1">
        <Button
          variant="ghost"
          aria-expanded={open}
          aria-controls="history-filters"
          onClick={() => {
            if (mobile) {
              if (dialogRef.current?.open) dialogRef.current.close();
              else dialogRef.current?.show();
              return;
            }
            setOpen((value) => !value);
          }}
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
      {open && !mobile && (
        <div
          id="history-filters"
          className="order-last basis-full rounded-md border border-white/10 bg-gray-950 p-3 md:w-72"
        >
          <FilterFields
            eventTypes={eventTypes}
            selectedTypes={selectedTypes}
            onToggle={handleToggle}
            once={once}
            setOnce={setOnce}
          />
        </div>
      )}
      <dialog
        ref={dialogRef}
        aria-label="Filters"
        className="fixed inset-x-0 bottom-0 top-auto z-50 m-0 hidden h-auto max-h-[85dvh] w-full overflow-y-auto rounded-t-2xl border border-white/10 bg-gray-950 p-4 text-gray-100 open:block"
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-white/15" aria-hidden="true" />
        <div className="mb-2 flex items-center justify-between">
          <p className="text-sm text-gray-200">Filters</p>
          <button type="button" className="h-11 px-2 text-sm text-gray-400" onClick={() => dialogRef.current?.close()}>
            Close
          </button>
        </div>
        <FilterFields
          eventTypes={eventTypes}
          selectedTypes={selectedTypes}
          onToggle={handleToggle}
          once={once}
          setOnce={setOnce}
        />
      </dialog>
    </>
  );
});

function FilterFields({ eventTypes, selectedTypes, onToggle, once, setOnce }) {
  return (
    <>
      <EventTypeFilter
        eventTypes={eventTypes}
        selectedTypes={selectedTypes}
        onToggle={onToggle}
      />
      <label className="mt-3 flex h-11 cursor-pointer items-center gap-2 border-t border-white/8 px-2 pt-3">
        <input
          type="checkbox"
          className="size-4 accent-gray-200"
          checked={once}
          onChange={(event) => setOnce(event.target.checked)}
        />
        <span className="text-sm text-gray-200">Seen once</span>
      </label>
    </>
  );
}

export default FilterBy;
