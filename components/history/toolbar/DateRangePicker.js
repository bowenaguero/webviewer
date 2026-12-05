'use client';

import { memo, useCallback } from 'react';
import dynamic from 'next/dynamic';
import {
  useHistoryData,
  useHistoryFilters,
  useHistoryPagination,
} from '../context/HistoryContext';
import { Button } from '../../ui/button';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '../../ui/popover';
import { CalendarIcon, X } from 'lucide-react';
import { calendarDayKey } from '@/lib/time';

const Calendar = dynamic(
  () => import('../../ui/calendar').then((m) => m.Calendar),
  { ssr: false },
);

const DateRangePicker = memo(function DateRangePicker() {
  const { dateRange } = useHistoryData();
  const { startDate, setStartDate, endDate, setEndDate } = useHistoryFilters();
  const { setPage } = useHistoryPagination();
  const hasDateFilter = startDate && endDate;

  const handleSelect = useCallback(
    (range) => {
      setStartDate(range?.from || null);
      setEndDate(range?.to || null);
      setPage(1);
    },
    [setStartDate, setEndDate, setPage],
  );

  const handleClear = useCallback(
    (e) => {
      e.stopPropagation();
      setStartDate(null);
      setEndDate(null);
      setPage(1);
    },
    [setStartDate, setEndDate, setPage],
  );

  return (
    <Popover>
      <div className="flex items-center gap-1">
        <PopoverTrigger asChild>
          <Button
            variant="ghost"
            aria-label="Filter by date"
            className={`h-9 gap-2 px-2 ${
              hasDateFilter ? 'text-gray-200' : 'text-gray-500'
            } hover:bg-transparent hover:text-gray-200`}
          >
            <CalendarIcon className="size-4" />
            <span>Dates</span>
            {hasDateFilter && (
              <span className="tabular-nums">{`${calendarDayKey(startDate)} – ${calendarDayKey(endDate)}`}</span>
            )}
          </Button>
        </PopoverTrigger>
        {hasDateFilter && (
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={handleClear}
            className="text-gray-400 hover:text-gray-200"
            aria-label="Clear date range"
          >
            <X className="size-4" />
          </Button>
        )}
      </div>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          key={`${dateRange.minDate.getTime()}-${dateRange.maxDate.getTime()}`}
          mode="range"
          defaultMonth={dateRange.maxDate}
          startMonth={dateRange.minDate}
          endMonth={dateRange.maxDate}
          selected={{ from: startDate, to: endDate }}
          onSelect={handleSelect}
          numberOfMonths={1}
        />
      </PopoverContent>
    </Popover>
  );
});

export default DateRangePicker;
