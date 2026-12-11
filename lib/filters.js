import { itemMatchesQuery } from './query';

// Optimized filter using Set for O(1) lookups
export const filterByEventTypes = (items, filteredEventTypes) => {
  if (filteredEventTypes.value.length === 0) return items;
  const typeSet = new Set(filteredEventTypes.value);
  return items.filter((item) => typeSet.has(item.eventType));
};

export const filterBySearch = (items, search, options = {}) => {
  if (!search) return items;
  return items.filter((item) => itemMatchesQuery(item, search, options));
};

export const sortByDate = (items, sortBy) => {
  const sorted = [...items];
  const multiplier = sortBy === 'desc' ? -1 : 1;
  return sorted.sort((a, b) => multiplier * (a.visitTime - b.visitTime));
};

/**
 * Calendar pickers hand back midnight on each selected day. Expand that
 * range so the end day includes every visit through 23:59:59.999.
 * Returns the original values when either side is missing.
 */
export const boundsForCalendarRange = (startDate, endDate) => {
  if (!startDate || !endDate) {
    return { start: startDate ?? null, end: endDate ?? null };
  }

  const start = new Date(startDate);
  start.setHours(0, 0, 0, 0);
  const end = new Date(endDate);
  end.setHours(23, 59, 59, 999);
  return { start, end };
};

export const filterByDate = (items, startDate, endDate) => {
  if (!startDate || !endDate) return items;
  return items.filter(
    (item) => item.visitTime >= startDate && item.visitTime <= endDate,
  );
};

export const filterByRanges = (items, rangeFilters) => {
  const activeFilters = Object.entries(rangeFilters).filter(
    ([, range]) => range.min !== null || range.max !== null,
  );
  if (activeFilters.length === 0) return items;

  return items.filter((item) => {
    for (const [field, range] of activeFilters) {
      const value = item[field];
      if (range.min !== null && value < range.min) return false;
      if (range.max !== null && value > range.max) return false;
    }
    return true;
  });
};

// Combined filter - single iteration over items for better performance
export const combinedFilter = (items, options) => {
  const { eventTypes, search, startDate, endDate, rangeFilters, once = false, seen = null } = options;
  const seenLimit = seen != null ? seen : once ? 1 : null;

  // Pre-compute filter conditions
  const hasEventTypeFilter = eventTypes.value.length > 0;
  const typeSet = hasEventTypeFilter ? new Set(eventTypes.value) : null;

  const hasSearch = Boolean(search);

  const hasDateFilter = startDate && endDate;

  const activeRangeFilters = Object.entries(rangeFilters).filter(
    ([, range]) => range.min !== null || range.max !== null,
  );
  const hasRangeFilters = activeRangeFilters.length > 0;

  // Early return if no filters active
  if (!hasEventTypeFilter && !hasSearch && !hasDateFilter && !hasRangeFilters && seenLimit == null) {
    return items;
  }

  // Single-pass filter
  return items.filter((item) => {
    // Event type filter
    if (hasEventTypeFilter && !typeSet.has(item.eventType)) {
      return false;
    }

    // Search filter
    if (hasSearch && !itemMatchesQuery(item, search)) {
      return false;
    }

    if (seenLimit != null && (item.domain_count || 0) > seenLimit) {
      return false;
    }

    // Date filter
    if (hasDateFilter) {
      if (item.visitTime < startDate || item.visitTime > endDate) {
        return false;
      }
    }

    // Range filters
    if (hasRangeFilters) {
      for (const [field, range] of activeRangeFilters) {
        const value = item[field];
        if (range.min !== null && value < range.min) return false;
        if (range.max !== null && value > range.max) return false;
      }
    }

    return true;
  });
};
