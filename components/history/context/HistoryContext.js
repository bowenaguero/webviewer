'use client';

import {
  createContext,
  useContext,
  useMemo,
  useDeferredValue,
  useTransition,
  useCallback,
  useSyncExternalStore,
} from 'react';
import { combinedFilter } from '@/lib/filters';
import { useStatsBounds } from '@/hooks';
import {
  boundsForZoneRange,
  calendarDayKey,
  dateFromDayKey,
  readStoredTimeZone,
  storeTimeZone,
} from '@/lib/time';
import { parseViewState, serializeViewState } from '@/lib/view-state';
import { appendClause } from '@/lib/query';

const HistoryDataContext = createContext(null);
const HistoryFiltersContext = createContext(null);
const HistoryPaginationContext = createContext(null);

const LOCATION_EVENT = 'webviewer:location';
const TIME_ZONE_EVENT = 'webviewer:time-zone';

function subscribeLocation(callback) {
  window.addEventListener('popstate', callback);
  window.addEventListener(LOCATION_EVENT, callback);
  return () => {
    window.removeEventListener('popstate', callback);
    window.removeEventListener(LOCATION_EVENT, callback);
  };
}

function subscribeTimeZone(callback) {
  window.addEventListener(TIME_ZONE_EVENT, callback);
  return () => window.removeEventListener(TIME_ZONE_EVENT, callback);
}

function writeView(patch) {
  const current = parseViewState(new URLSearchParams(window.location.search));
  const next = { ...current, ...patch };
  const query = serializeViewState(next).toString();
  const nextSearch = query ? `?${query}` : '';
  if (nextSearch === window.location.search) return;
  const path = `${window.location.pathname}${nextSearch}${window.location.hash}`;
  window.history.replaceState(null, '', path);
  window.dispatchEvent(new Event(LOCATION_EVENT));
}

export function HistoryProvider({ children, history }) {
  const locationSearch = useSyncExternalStore(
    subscribeLocation,
    () => window.location.search,
    () => '',
  );
  const timeZone = useSyncExternalStore(subscribeTimeZone, readStoredTimeZone, () => 'utc');
  const view = useMemo(
    () => parseViewState(new URLSearchParams(locationSearch)),
    [locationSearch],
  );
  const [isPending, startTransition] = useTransition();
  const deferredSearch = useDeferredValue(view.q);

  const sortedHistory = useMemo(() => {
    const sorted = [...history];
    sorted.sort((a, b) => b.visitTime - a.visitTime);
    return sorted;
  }, [history]);

  const dateRange = useMemo(() => {
    if (history.length === 0) {
      return { minDate: new Date(), maxDate: new Date() };
    }
    let min = Infinity;
    let max = -Infinity;
    for (const item of history) {
      if (item.visitTime < min) min = item.visitTime;
      if (item.visitTime > max) max = item.visitTime;
    }
    return { minDate: new Date(min), maxDate: new Date(max) };
  }, [history]);

  const eventTypes = useMemo(() => {
    const types = new Set();
    for (const item of history) types.add(item.eventType);
    return [...types];
  }, [history]);

  const statsBounds = useStatsBounds(history);
  const startDate = useMemo(() => dateFromDayKey(view.from), [view.from]);
  const endDate = useMemo(() => dateFromDayKey(view.to), [view.to]);
  const filteredEventTypes = useMemo(() => ({ value: view.types }), [view.types]);

  const processedHistory = useMemo(() => {
    const source =
      view.sort === 'rare'
        ? [...history].sort(
            (a, b) =>
              (a.domain_count || 0) - (b.domain_count || 0) || b.visitTime - a.visitTime,
          )
        : view.sort === 'asc'
          ? [...sortedHistory].reverse()
          : sortedHistory;
    const { start, end } = boundsForZoneRange(startDate, endDate, timeZone);
    return combinedFilter(source, {
      eventTypes: filteredEventTypes,
      search: deferredSearch,
      regex: view.regex,
      startDate: start,
      endDate: end,
      rangeFilters: view.ranges,
      once: view.once,
    });
  }, [
    history,
    sortedHistory,
    view.sort,
    filteredEventTypes,
    deferredSearch,
    view.regex,
    startDate,
    endDate,
    timeZone,
    view.ranges,
    view.once,
  ]);

  const totalCount = processedHistory.length;
  const startIndex = (view.page - 1) * view.per;
  const currentItems = processedHistory.slice(startIndex, startIndex + view.per);

  const setSearch = useCallback((value) => {
    startTransition(() => writeView({ q: value }));
  }, []);
  const setRegex = useCallback((value) => writeView({ regex: Boolean(value) }), []);
  const setPage = useCallback((value) => writeView({ page: value }), []);
  const setItemsPerPage = useCallback((value) => writeView({ per: value, page: 1 }), []);
  const setSortBy = useCallback((value) => {
    const current = parseViewState(new URLSearchParams(window.location.search));
    const sort = typeof value === 'function' ? value(current.sort) : value;
    writeView({ sort, page: 1 });
  }, []);
  const setStartDate = useCallback((value) => writeView({ from: calendarDayKey(value), page: 1 }), []);
  const setEndDate = useCallback((value) => writeView({ to: calendarDayKey(value), page: 1 }), []);
  const setFilteredEventTypes = useCallback(
    (value) => writeView({ types: value?.value || [], page: 1 }),
    [],
  );
  const setRangeFilters = useCallback((value) => {
    const current = parseViewState(new URLSearchParams(window.location.search));
    const ranges = typeof value === 'function' ? value(current.ranges) : value;
    writeView({ ranges, page: 1 });
  }, []);
  const setOnce = useCallback((value) => writeView({ once: Boolean(value), page: 1 }), []);
  const showField = useCallback((field, value) => {
    const current = parseViewState(new URLSearchParams(window.location.search));
    writeView({ q: appendClause(current.q, field, value), page: 1 });
  }, []);
  const clearFilters = useCallback(() => {
    const empty = parseViewState(new URLSearchParams());
    writeView({
      q: '',
      regex: false,
      types: [],
      from: null,
      to: null,
      ranges: empty.ranges,
      once: false,
      page: 1,
    });
  }, []);
  const setTimeZone = useCallback((value) => {
    storeTimeZone(value);
    window.dispatchEvent(new Event(TIME_ZONE_EVENT));
  }, []);

  const dataValue = useMemo(
    () => ({
      history,
      processedHistory,
      currentItems,
      totalCount,
      eventTypes,
      dateRange,
      statsBounds,
      ready: true,
      searching: isPending || deferredSearch !== view.q,
    }),
    [
      history,
      processedHistory,
      currentItems,
      totalCount,
      eventTypes,
      dateRange,
      statsBounds,
      isPending,
      deferredSearch,
      view.q,
    ],
  );

  const filtersValue = useMemo(
    () => ({
      sortBy: view.sort,
      setSortBy,
      startDate,
      setStartDate,
      endDate,
      setEndDate,
      filteredEventTypes,
      setFilteredEventTypes,
      rangeFilters: view.ranges,
      setRangeFilters,
      search: view.q,
      setSearch,
      regex: view.regex,
      setRegex,
      once: view.once,
      setOnce,
      showField,
      clearFilters,
      timeZone,
      setTimeZone,
    }),
    [
      view.sort,
      setSortBy,
      startDate,
      setStartDate,
      endDate,
      setEndDate,
      filteredEventTypes,
      setFilteredEventTypes,
      view.ranges,
      setRangeFilters,
      view.q,
      setSearch,
      view.regex,
      setRegex,
      view.once,
      setOnce,
      showField,
      clearFilters,
      timeZone,
      setTimeZone,
    ],
  );

  const paginationValue = useMemo(
    () => ({
      page: view.page,
      setPage,
      itemsPerPage: view.per,
      setItemsPerPage,
    }),
    [view.page, setPage, view.per, setItemsPerPage],
  );

  return (
    <HistoryDataContext.Provider value={dataValue}>
      <HistoryFiltersContext.Provider value={filtersValue}>
        <HistoryPaginationContext.Provider value={paginationValue}>
          {children}
        </HistoryPaginationContext.Provider>
      </HistoryFiltersContext.Provider>
    </HistoryDataContext.Provider>
  );
}

export function useHistoryData() {
  const context = useContext(HistoryDataContext);
  if (!context) {
    throw new Error('useHistoryData must be used within a HistoryProvider');
  }
  return context;
}

export function useHistoryFilters() {
  const context = useContext(HistoryFiltersContext);
  if (!context) {
    throw new Error('useHistoryFilters must be used within a HistoryProvider');
  }
  return context;
}

export function useHistoryPagination() {
  const context = useContext(HistoryPaginationContext);
  if (!context) {
    throw new Error('useHistoryPagination must be used within a HistoryProvider');
  }
  return context;
}
