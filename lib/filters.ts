import type { RangeFilters } from '../config/filters';
import { itemMatchesQuery } from './query';
import type { HistoryRow, LooseRow } from './types';

interface EventTypeFilter {
  value: string[];
}

export interface FilterOptions {
  eventTypes: EventTypeFilter;
  search?: string;
  startDate?: number | Date | null;
  endDate?: number | Date | null;
  rangeFilters: Partial<RangeFilters>;
  once?: boolean;
  seen?: number | null;
}

type DateLike = Date | number | string;

const activeRanges = (rangeFilters: Partial<RangeFilters>) =>
  Object.entries(rangeFilters).filter(
    (entry): entry is [string, NonNullable<RangeFilters[keyof RangeFilters]>] =>
      Boolean(entry[1]) && (entry[1]!.min !== null || entry[1]!.max !== null),
  );

type Row = LooseRow;

const fieldValue = (item: Row, field: string) => (item as unknown as Record<string, number>)[field];

// Optimized filter using Set for O(1) lookups
export const filterByEventTypes = <T extends Row>(items: T[], filteredEventTypes: EventTypeFilter) => {
  if (filteredEventTypes.value.length === 0) return items;
  const typeSet = new Set(filteredEventTypes.value);
  return items.filter((item) => typeSet.has(item.eventType as string));
};

export const filterBySearch = <T extends Row>(items: T[], search?: string | null) => {
  if (!search) return items;
  return items.filter((item) => itemMatchesQuery(item as Partial<HistoryRow>, search));
};

export const sortByDate = <T extends Row>(items: T[], sortBy: string) => {
  const sorted = [...items];
  const multiplier = sortBy === 'desc' ? -1 : 1;
  return sorted.sort((a, b) => multiplier * (a.visitTime! - b.visitTime!));
};

/**
 * Calendar pickers hand back midnight on each selected day. Expand that
 * range so the end day includes every visit through 23:59:59.999.
 * Returns the original values when either side is missing.
 */
export function boundsForCalendarRange(startDate: DateLike, endDate: DateLike): { start: Date; end: Date };
export function boundsForCalendarRange(
  startDate?: DateLike | null,
  endDate?: DateLike | null,
): { start: DateLike | null; end: DateLike | null };
export function boundsForCalendarRange(startDate?: DateLike | null, endDate?: DateLike | null) {
  if (!startDate || !endDate) {
    return { start: startDate ?? null, end: endDate ?? null };
  }

  const start = new Date(startDate);
  start.setHours(0, 0, 0, 0);
  const end = new Date(endDate);
  end.setHours(23, 59, 59, 999);
  return { start, end };
}

export const filterByDate = <T extends Row>(items: T[], startDate?: number | Date | null, endDate?: number | Date | null) => {
  if (!startDate || !endDate) return items;
  const from = Number(startDate);
  const to = Number(endDate);
  return items.filter((item) => item.visitTime! >= from && item.visitTime! <= to);
};

export const filterByRanges = <T extends Row>(items: T[], rangeFilters: Partial<RangeFilters>) => {
  const activeFilters = activeRanges(rangeFilters);
  if (activeFilters.length === 0) return items;

  return items.filter((item) => {
    for (const [field, range] of activeFilters) {
      const value = fieldValue(item, field);
      if (range.min !== null && value < range.min) return false;
      if (range.max !== null && value > range.max) return false;
    }
    return true;
  });
};

// Combined filter - single iteration over items for better performance
export const combinedFilter = <T extends Row>(items: T[], options: FilterOptions) => {
  const { eventTypes, search, startDate, endDate, rangeFilters, once = false, seen = null } = options;
  const seenLimit = seen != null ? seen : once ? 1 : null;

  // Pre-compute filter conditions
  const hasEventTypeFilter = eventTypes.value.length > 0;
  const typeSet = hasEventTypeFilter ? new Set(eventTypes.value) : null;

  const hasSearch = Boolean(search);

  const hasDateFilter = startDate && endDate;
  const from = Number(startDate);
  const to = Number(endDate);

  const activeRangeFilters = activeRanges(rangeFilters);
  const hasRangeFilters = activeRangeFilters.length > 0;

  // Early return if no filters active
  if (!hasEventTypeFilter && !hasSearch && !hasDateFilter && !hasRangeFilters && seenLimit == null) {
    return items;
  }

  // Single-pass filter
  return items.filter((item) => {
    // Event type filter
    if (hasEventTypeFilter && !typeSet!.has(item.eventType as string)) {
      return false;
    }

    // Search filter
    if (hasSearch && !itemMatchesQuery(item as Partial<HistoryRow>, search as string)) {
      return false;
    }

    if (seenLimit != null && (item.domain_count || 0) > seenLimit) {
      return false;
    }

    // Date filter
    if (hasDateFilter) {
      if (item.visitTime! < from || item.visitTime! > to) {
        return false;
      }
    }

    // Range filters
    if (hasRangeFilters) {
      for (const [field, range] of activeRangeFilters) {
        const value = fieldValue(item, field);
        if (range.min !== null && value < range.min) return false;
        if (range.max !== null && value > range.max) return false;
      }
    }

    return true;
  });
};
