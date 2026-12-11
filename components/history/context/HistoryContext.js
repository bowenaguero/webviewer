'use client';

import {
  createContext,
  useContext,
  useMemo,
  useTransition,
  useCallback,
  useEffect,
  useState,
  useSyncExternalStore,
} from 'react';
import { criteriaFromLocation, queryHistory } from '@/lib/history-client';
import {
  calendarDayKey,
  dateFromDayKey,
  readStoredTimeZone,
  storeTimeZone,
} from '@/lib/time';
import { parseViewState, serializeViewState } from '@/lib/view-state';
import { appendClause } from '@/lib/query';
import { pivotBounds } from '@/lib/chains';
import { zoneDayKey } from '@/lib/timeline';
import { useIocs, useLoadIocs } from '@/hooks/useIocs';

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

export function HistoryProvider({ children }) {
  const locationSearch = useSyncExternalStore(
    subscribeLocation,
    () => window.location.search,
    () => '',
  );
  const timeZone = useSyncExternalStore(subscribeTimeZone, readStoredTimeZone, () => 'utc');
  const { version: storedIocVersion } = useIocs();
  useLoadIocs();
  const view = useMemo(
    () => parseViewState(new URLSearchParams(locationSearch)),
    [locationSearch],
  );
  const [, startTransition] = useTransition();
  const [currentItems, setCurrentItems] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [dbTotal, setDbTotal] = useState(0);
  const [summary, setSummary] = useState(null);
  const [queryMs, setQueryMs] = useState(null);
  const [searchReady, setSearchReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [searching, setSearching] = useState(true);
  const iocVersion = view.ioc ? storedIocVersion : 0;
  const queryKey = `${locationSearch}|${timeZone}`;
  const [seenQueryKey, setSeenQueryKey] = useState(queryKey);
  if (queryKey !== seenQueryKey) {
    setSeenQueryKey(queryKey);
    setSearching(true);
  }

  useEffect(() => {
    let cancelled = false;
    const started = performance.now();
    queryHistory(criteriaFromLocation('page'))
      .then((result) => {
        if (cancelled) return;
        setCurrentItems(result.rows || []);
        setTotalCount(result.total || 0);
        setDbTotal(result.dbTotal || 0);
        if (result.summary) setSummary(result.summary);
        else if ((result.dbTotal || 0) > 0) {
          queryHistory({ mode: 'summary' }).then((next) => {
            if (!cancelled && next?.summary) setSummary(next.summary);
          });
        }
        setQueryMs(Math.round(performance.now() - started));
        setLoading(false);
        setSearching(false);
        queryHistory({ mode: 'warm' })
          .then(() => setSearchReady(true))
          .catch((error) => {
            if (!error?.cancelled) setSearchReady(false);
          });
      })
      .catch((error) => {
        if (cancelled || error?.cancelled) return;
        setLoading(false);
        setSearching(false);
      });
    return () => {
      cancelled = true;
    };
  }, [locationSearch, timeZone, iocVersion]);

  const dateRange = useMemo(() => {
    if (summary?.earliest == null || summary?.latest == null) {
      return { minDate: new Date(), maxDate: new Date() };
    }
    return { minDate: new Date(summary.earliest), maxDate: new Date(summary.latest) };
  }, [summary]);

  const eventTypes = useMemo(
    () => (summary?.eventTypes || []).map((entry) => entry.type),
    [summary],
  );
  const startDate = useMemo(() => dateFromDayKey(view.from), [view.from]);
  const endDate = useMemo(() => dateFromDayKey(view.to), [view.to]);
  const filteredEventTypes = useMemo(() => ({ value: view.types }), [view.types]);

  const setSearch = useCallback((value) => {
    startTransition(() => writeView({ q: value }));
  }, []);
  const setPage = useCallback((value) => writeView({ page: value }), []);
  const setItemsPerPage = useCallback((value) => writeView({ per: value, page: 1 }), []);
  const setSortBy = useCallback((value) => {
    const current = parseViewState(new URLSearchParams(window.location.search));
    const sort = typeof value === 'function' ? value(current.sort) : value;
    writeView({ sort, page: 1 });
  }, []);
  const setStartDate = useCallback((value) => writeView({ from: calendarDayKey(value), win: null, page: 1 }), []);
  const setEndDate = useCallback((value) => writeView({ to: calendarDayKey(value), win: null, page: 1 }), []);
  const setDateBounds = useCallback(
    (from, to) => writeView({
      from: from || null,
      to: to || null,
      span: from || to ? 'custom' : null,
      win: null,
      page: 1,
    }),
    [],
  );
  const timeWindowPatch = useCallback(
    (start, end) => ({
      win: { start, end },
      from: zoneDayKey(start, timeZone),
      to: zoneDayKey(end, timeZone),
      span: 'custom',
      page: 1,
    }),
    [timeZone],
  );
  const setTimeWindow = useCallback(
    (start, end) => writeView(timeWindowPatch(start, end)),
    [timeWindowPatch],
  );
  const showAround = useCallback(
    (time, minutes) => {
      const previous = window.location.search;
      const { start, end } = pivotBounds(time, minutes);
      const empty = parseViewState(new URLSearchParams());
      writeView({
        ...timeWindowPatch(start, end),
        q: '',
        types: [],
        seen: null,
        ioc: false,
        ranges: empty.ranges,
      });
      return previous;
    },
    [timeWindowPatch],
  );
  const restoreSearch = useCallback((search) => {
    window.history.replaceState(null, '', `${window.location.pathname}${search}${window.location.hash}`);
    window.dispatchEvent(new Event(LOCATION_EVENT));
  }, []);
  const setSpan = useCallback((span) => {
    if (!span || span === 'all') {
      writeView({ span: null, from: null, to: null, win: null, page: 1 });
      return;
    }
    if (span === 'custom') {
      writeView({ span: 'custom', win: null, page: 1 });
      return;
    }
    writeView({ span, from: null, to: null, win: null, page: 1 });
  }, []);
  const setSeen = useCallback((value) => {
    if (value == null || value === false) {
      writeView({ seen: null, page: 1 });
      return;
    }
    const next = Math.max(1, Math.floor(Number(value)) || 1);
    writeView({ seen: next, page: 1 });
  }, []);
  const resetListing = useCallback(
    () => writeView({
      types: [],
      from: null,
      to: null,
      span: null,
      win: null,
      seen: null,
      ioc: false,
      once: false,
      sort: 'desc',
      per: 15,
      page: 1,
    }),
    [],
  );
  const setFilteredEventTypes = useCallback(
    (value) => writeView({ types: value?.value || [], page: 1 }),
    [],
  );
  const setRangeFilters = useCallback((value) => {
    const current = parseViewState(new URLSearchParams(window.location.search));
    const ranges = typeof value === 'function' ? value(current.ranges) : value;
    writeView({ ranges, page: 1 });
  }, []);
  const setIocOnly = useCallback((value) => writeView({ ioc: Boolean(value), page: 1 }), []);
  const setOnce = useCallback((value) => writeView({ seen: value ? 1 : null, page: 1 }), []);
  const showField = useCallback((field, value) => {
    const current = parseViewState(new URLSearchParams(window.location.search));
    writeView({ q: appendClause(current.q, field, value), page: 1 });
  }, []);
  const clearFilters = useCallback(() => {
    const empty = parseViewState(new URLSearchParams());
    writeView({
      q: '',
      types: [],
      from: null,
      to: null,
      span: null,
      win: null,
      seen: null,
      ioc: false,
      ranges: empty.ranges,
      sort: 'desc',
      per: 15,
      page: 1,
    });
  }, []);
  const setTimeZone = useCallback((value) => {
    storeTimeZone(value);
    window.dispatchEvent(new Event(TIME_ZONE_EVENT));
  }, []);

  const dataValue = useMemo(
    () => ({
      currentItems,
      totalCount,
      dbTotal,
      eventTypes,
      dateRange,
      ready: !loading,
      searching,
      queryMs,
      searchReady,
    }),
    [currentItems, totalCount, dbTotal, eventTypes, dateRange, loading, searching, queryMs, searchReady],
  );

  const filtersValue = useMemo(
    () => ({
      sortBy: view.sort,
      setSortBy,
      startDate,
      setStartDate,
      endDate,
      setEndDate,
      setDateBounds,
      timeWindow: view.win,
      setTimeWindow,
      showAround,
      restoreSearch,
      span: view.span,
      setSpan,
      seen: view.seen,
      setSeen,
      iocOnly: view.ioc,
      setIocOnly,
      resetListing,
      filteredEventTypes,
      setFilteredEventTypes,
      rangeFilters: view.ranges,
      setRangeFilters,
      search: view.q,
      setSearch,
      once: view.seen != null,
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
      setDateBounds,
      view.win,
      setTimeWindow,
      showAround,
      restoreSearch,
      view.span,
      setSpan,
      view.seen,
      setSeen,
      view.ioc,
      setIocOnly,
      resetListing,
      filteredEventTypes,
      setFilteredEventTypes,
      view.ranges,
      setRangeFilters,
      view.q,
      setSearch,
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
