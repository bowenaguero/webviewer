'use client';

import { closeDialog, useDialogMotion } from '@/lib/dialog-motion';
import { memo, useCallback, useMemo, useRef, useState } from 'react';
import {
  useHistoryData,
  useHistoryFilters,
  useHistoryPagination,
} from '../context/HistoryContext';
import { Button } from '../../ui/button';
import { CloseButton } from '@/components/ui/close-button';
import { Eye, RotateCcw, SlidersHorizontal } from 'lucide-react';
import { calendarDayKey } from '@/lib/time';
import DateRangePicker from './DateRangePicker';
import EventTypeFilter from './EventTypeFilter';
import ItemsPerPage from './ItemsPerPage';
import SeenOnceSwitch from './SeenOnceSwitch';
import SortBy from './SortBy';
import TimeZoneToggle from './TimeZoneToggle';

const SHEET_ID = 'mobile-filters';

function Section({ title, hint, children }) {
  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-sm font-medium text-[#f4f4f5]">{title}</h3>
        {hint && <p className="text-xs text-[#c4c4cc]">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

function useActiveFilterCount() {
  const { filteredEventTypes, once, startDate, endDate } = useHistoryFilters();
  const selectedTypes = filteredEventTypes.value || [];
  return selectedTypes.length + (once ? 1 : 0) + (startDate && endDate ? 1 : 0);
}

const FilterBy = memo(function FilterBy({ variant = 'desktop' }) {
  const { eventTypes, totalCount } = useHistoryData();
  const {
    filteredEventTypes,
    setFilteredEventTypes,
    sortBy,
    setSortBy,
    startDate,
    endDate,
    resetListing,
  } = useHistoryFilters();
  const { setPage, itemsPerPage, setItemsPerPage } = useHistoryPagination();
  const [open, setOpen] = useState(false);
  const dialogRef = useRef(null);
  useDialogMotion(dialogRef);
  const selectedTypes = useMemo(
    () => filteredEventTypes.value || [],
    [filteredEventTypes],
  );
  const activeCount = useActiveFilterCount();
  const narrowed = activeCount > 0 || sortBy !== 'desc' || itemsPerPage !== 15;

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

  if (variant === 'mobile') {
    return (
      <Button
        variant="outline"
        className="h-11 border-white/20 bg-transparent px-3 text-[#f4f4f5] hover:bg-white/10 md:hidden"
        onClick={() => {
          const dialog = document.getElementById(SHEET_ID);
          if (!dialog || !(dialog instanceof HTMLDialogElement)) return;
          if (dialog.open) closeDialog(dialog);
          else dialog.showModal();
        }}
      >
        <SlidersHorizontal className="size-4" aria-hidden="true" />
        Filters
        {activeCount > 0 && (
          <span className="ml-1.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#3f3f4a] px-1.5 text-xs tabular-nums text-white">
            {activeCount}
          </span>
        )}
      </Button>
    );
  }

  if (variant === 'sheet') {
    return (
      <dialog
        id={SHEET_ID}
        ref={dialogRef}
        aria-label="Filters"
        className="bottom-sheet filter-sheet"
        onClick={(event) => {
          if (event.target === event.currentTarget) closeDialog(event.currentTarget);
        }}
      >
        <div className="sheet-header">
          <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[#8a8a96]" aria-hidden="true" />
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <h2 className="text-base font-medium text-[#f4f4f5]">Filters</h2>
              {activeCount > 0 && (
                <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-[#3f3f4a] px-2 text-xs font-medium tabular-nums text-white">
                  {activeCount}
                </span>
              )}
            </div>
            <div className="flex items-center">
              <Button
                type="button"
                variant="ghost"
                onClick={resetListing}
                disabled={!narrowed}
                title="Clear dates, event types, seen once, sort, and page size"
                className="h-11 px-2 text-[#f4f4f5] hover:bg-white/10 disabled:text-[#8a8a96]"
              >
                <RotateCcw className="size-4" aria-hidden="true" />
                Reset filters
              </Button>
              <CloseButton
                label="Close filters"
                onClick={() => closeDialog(document.getElementById(SHEET_ID))}
              />
            </div>
          </div>
        </div>
        <div className="sheet-body">
          <FilterSections
            eventTypes={eventTypes}
            selectedTypes={selectedTypes}
            onToggle={handleToggle}
            sortBy={sortBy}
            setSortBy={setSortBy}
            itemsPerPage={itemsPerPage}
            setItemsPerPage={setItemsPerPage}
            size="touch"
            dateHint={startDate && endDate ? `${calendarDayKey(startDate)} – ${calendarDayKey(endDate)}` : 'Ends on the newest event'}
          />
        </div>
        <div className="sheet-footer">
          <Button
            type="button"
            className="h-11 w-full bg-[#f4f4f5] text-[#16161a] hover:bg-white"
            onClick={() => closeDialog(document.getElementById(SHEET_ID))}
          >
            <Eye className="size-4" aria-hidden="true" />
            {`Show ${totalCount.toLocaleString()} ${totalCount === 1 ? 'result' : 'results'}`}
          </Button>
        </div>
      </dialog>
    );
  }

  return (
    <>
      <Button
        variant="outline"
        aria-expanded={open}
        aria-controls="history-filters"
        onClick={() => setOpen((value) => !value)}
        className="h-9 gap-2 border-white/20 bg-transparent px-3 text-gray-100 hover:bg-white/10"
      >
        <SlidersHorizontal className="size-4" aria-hidden="true" />
        Filters
        {activeCount > 0 && (
          <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#3f3f4a] px-1.5 text-xs tabular-nums text-white">
            {activeCount}
          </span>
        )}
      </Button>
      {open && (
        <div
          id="history-filters"
          className="relative order-last basis-full rounded-lg border border-white/15 bg-[#141418] p-4"
        >
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-medium text-gray-100">Filters</h2>
            <CloseButton label="Close filters" onClick={() => setOpen(false)} />
          </div>
          <div className="grid gap-5 lg:grid-cols-2">
            <Section
              title="Date range"
              hint={startDate && endDate ? `${calendarDayKey(startDate)} – ${calendarDayKey(endDate)}` : 'Ends on the newest event'}
            >
              <DateRangePicker size="compact" />
            </Section>
            <div className="flex flex-col gap-5">
              <Section title="Event type">
                <EventTypeFilter
                  eventTypes={eventTypes}
                  selectedTypes={selectedTypes}
                  onToggle={handleToggle}
                  size="compact"
                />
              </Section>
              <Section title="Seen once" hint="Hosts that appear a single time">
                <SeenOnceSwitch />
              </Section>
            </div>
          </div>
        </div>
      )}
    </>
  );
});

function FilterSections({
  eventTypes,
  selectedTypes,
  onToggle,
  sortBy,
  setSortBy,
  itemsPerPage,
  setItemsPerPage,
  size,
  dateHint,
}) {
  return (
    <div className="flex flex-col gap-3.5">
      <Section title="Time zone">
        <TimeZoneToggle size={size} />
      </Section>
      <Section title="Date range" hint={dateHint}>
        <DateRangePicker size={size} />
      </Section>
      <Section title="Event type">
        <EventTypeFilter
          eventTypes={eventTypes}
          selectedTypes={selectedTypes}
          onToggle={onToggle}
          size={size}
        />
      </Section>
      <Section title="Sort">
        <SortBy sortBy={sortBy} setSortBy={setSortBy} size={size} />
      </Section>
      <Section title="Page size">
        <ItemsPerPage itemsPerPage={itemsPerPage} setItemsPerPage={setItemsPerPage} size={size} />
      </Section>
      <Section title="Seen once" hint="Hosts that appear a single time">
        <SeenOnceSwitch />
      </Section>
    </div>
  );
}

export default FilterBy;
