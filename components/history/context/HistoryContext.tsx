'use client';

import {
  type ReactNode,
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
import { type QueryField, appendClause } from '@/lib/query';
import { pivotBounds } from '@/lib/chains';
import { zoneDayKey } from '@/lib/timeline';
import { useIocs, useLoadIocs } from '@/hooks/useIocs';
import { useAnnotations, useLoadAnnotations } from '@/hooks/useAnnotations';
import { parseMark } from '@/lib/annotations';
import { parseTimeFlagParam } from '@/lib/time-sanity';
import { parseSourceParam } from '@/lib/visit-source';
import { type ProfileMeta, parseProfileParam } from '@/lib/profiles';
import type { RangeFilters } from '@/config/filters';
import type { HistoryRow, TimeZoneMode } from '@/lib/types';
import type { TimelineWindow } from '@/lib/timeline';
import type { StoredSummary } from '@/lib/upload-summary';
import type { ViewState } from '@/lib/view-state';

interface PageResult {
  rows?: HistoryRow[];
  total?: number;
  dbTotal?: number;
  summary?: StoredSummary;
}

interface HistoryData {
  currentItems: HistoryRow[];
  totalCount: number;
  dbTotal: number;
  stamp: string;
  profiles: ProfileMeta[];
  eventTypes: string[];
  dateRange: { minDate: Date; maxDate: Date };
  ready: boolean;
  searching: boolean;
  queryMs: number | null;
  searchReady: boolean;
}

interface HistoryFilters {
  sortBy: ViewState['sort'];
  setSortBy: (value: ViewState['sort'] | ((current: ViewState['sort']) => ViewState['sort'])) => void;
  startDate: Date | null;
  setStartDate: (value: Date | null) => void;
  endDate: Date | null;
  setEndDate: (value: Date | null) => void;
  setDateBounds: (from?: string | null, to?: string | null) => void;
  timeWindow: TimelineWindow | null;
  setTimeWindow: (start: number, end: number) => void;
  showAround: (time: number, minutes: number) => string;
  restoreSearch: (search: string) => void;
  span: string | null;
  setSpan: (span?: string | null) => void;
  seen: number | null;
  setSeen: (value?: number | boolean | null) => void;
  iocOnly: boolean;
  setIocOnly: (value: boolean) => void;
  mark: string;
  setMark: (value: string) => void;
  odd: string;
  setOdd: (value: string) => void;
  src: string;
  setSrc: (value: string) => void;
  prof: string;
  setProf: (value: string) => void;
  resetListing: () => void;
  filteredEventTypes: { value: string[] };
  setFilteredEventTypes: (value?: { value: string[] }) => void;
  rangeFilters: RangeFilters;
  setRangeFilters: (value: RangeFilters | ((current: RangeFilters) => RangeFilters)) => void;
  search: string;
  setSearch: (value: string) => void;
  once: boolean;
  setOnce: (value: boolean) => void;
  showField: (field: QueryField, value: string) => void;
  clearFilters: () => void;
  timeZone: TimeZoneMode;
  setTimeZone: (value: TimeZoneMode) => void;
}

interface HistoryPagination {
  page: number;
  setPage: (value: number) => void;
  itemsPerPage: number;
  setItemsPerPage: (value: number) => void;
}

const HistoryDataContext = createContext<HistoryData | null>(null);
const HistoryFiltersContext = createContext<HistoryFilters | null>(null);
const HistoryPaginationContext = createContext<HistoryPagination | null>(null);

const NO_PROFILES: ProfileMeta[] = [];
const LOCATION_EVENT = 'backtrack:location';
const TIME_ZONE_EVENT = 'backtrack:time-zone';

function subscribeLocation(callback: () => void) {
  window.addEventListener('popstate', callback);
  window.addEventListener(LOCATION_EVENT, callback);
  return () => {
    window.removeEventListener('popstate', callback);
    window.removeEventListener(LOCATION_EVENT, callback);
  };
}

function subscribeTimeZone(callback: () => void) {
  window.addEventListener(TIME_ZONE_EVENT, callback);
  return () => window.removeEventListener(TIME_ZONE_EVENT, callback);
}

function writeView(patch: Partial<ViewState> & { once?: boolean }) {
  const current = parseViewState(new URLSearchParams(window.location.search));
  const next = { ...current, ...patch };
  const query = serializeViewState(next).toString();
  const nextSearch = query ? `?${query}` : '';
  if (nextSearch === window.location.search) return;
  const path = `${window.location.pathname}${nextSearch}${window.location.hash}`;
  window.history.replaceState(null, '', path);
  window.dispatchEvent(new Event(LOCATION_EVENT));
}

export function HistoryProvider({ children }: { children: ReactNode }) {
  const locationSearch = useSyncExternalStore(
    subscribeLocation,
    () => window.location.search,
    () => '',
  );
  const timeZone = useSyncExternalStore<TimeZoneMode>(subscribeTimeZone, readStoredTimeZone, () => 'utc');
  const { version: storedIocVersion } = useIocs();
  useLoadIocs();
  const { version: storedAnnotationVersion } = useAnnotations();
  useLoadAnnotations();
  const view = useMemo(
    () => parseViewState(new URLSearchParams(locationSearch)),
    [locationSearch],
  );
  const [, startTransition] = useTransition();
  const [currentItems, setCurrentItems] = useState<HistoryRow[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [dbTotal, setDbTotal] = useState(0);
  const [summary, setSummary] = useState<StoredSummary | null>(null);
  const [queryMs, setQueryMs] = useState<number | null>(null);
  const [searchReady, setSearchReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [searching, setSearching] = useState(true);
  const iocVersion = view.ioc ? storedIocVersion : 0;
  const markVersion = view.mark ? storedAnnotationVersion : 0;
  const queryKey = `${locationSearch}|${timeZone}`;
  const [seenQueryKey, setSeenQueryKey] = useState(queryKey);
  if (queryKey !== seenQueryKey) {
    setSeenQueryKey(queryKey);
    setSearching(true);
  }

  useEffect(() => {
    let cancelled = false;
    const started = performance.now();
    queryHistory<PageResult>(criteriaFromLocation('page'))
      .then((result) => {
        if (cancelled) return;
        const lastPage = Math.max(1, Math.ceil((result.total || 0) / view.per));
        if (view.page > lastPage) {
          writeView({ page: lastPage });
          return;
        }
        setCurrentItems(result.rows || []);
        setTotalCount(result.total || 0);
        setDbTotal(result.dbTotal || 0);
        if (result.summary) setSummary(result.summary);
        else if ((result.dbTotal || 0) > 0) {
          queryHistory<{ summary?: StoredSummary }>({ mode: 'summary' }).then((next) => {
            if (!cancelled && next?.summary) setSummary(next.summary);
          });
        }
        setQueryMs(Math.round(performance.now() - started));
        setLoading(false);
        setSearching(false);
        queryHistory({ mode: 'warm' })
          .then(() => setSearchReady(true))
          .catch((error: { cancelled?: boolean }) => {
            if (!error?.cancelled) setSearchReady(false);
          });
      })
      .catch((error: { cancelled?: boolean }) => {
        if (cancelled || error?.cancelled) return;
        setLoading(false);
        setSearching(false);
      });
    return () => {
      cancelled = true;
    };
  }, [locationSearch, timeZone, iocVersion, markVersion, view.page, view.per]);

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

  const setSearch = useCallback((value: string) => {
    startTransition(() => writeView({ q: value }));
  }, []);
  const setPage = useCallback((value: number) => writeView({ page: value }), []);
  const setItemsPerPage = useCallback((value: number) => writeView({ per: value, page: 1 }), []);
  const setSortBy = useCallback((value: HistoryFilters['sortBy'] | ((current: HistoryFilters['sortBy']) => HistoryFilters['sortBy'])) => {
    const current = parseViewState(new URLSearchParams(window.location.search));
    const sort = typeof value === 'function' ? value(current.sort) : value;
    writeView({ sort, page: 1 });
  }, []);
  const setStartDate = useCallback((value: Date | null) => writeView({ from: calendarDayKey(value), win: null, page: 1 }), []);
  const setEndDate = useCallback((value: Date | null) => writeView({ to: calendarDayKey(value), win: null, page: 1 }), []);
  const setDateBounds = useCallback(
    (from?: string | null, to?: string | null) => writeView({
      from: from || null,
      to: to || null,
      span: from || to ? 'custom' : null,
      win: null,
      page: 1,
    }),
    [],
  );
  const timeWindowPatch = useCallback(
    (start: number, end: number) => ({
      win: { start, end },
      from: zoneDayKey(start, timeZone),
      to: zoneDayKey(end, timeZone),
      span: 'custom',
      page: 1,
    }) as Partial<ViewState>,
    [timeZone],
  );
  const setTimeWindow = useCallback(
    (start: number, end: number) => writeView(timeWindowPatch(start, end)),
    [timeWindowPatch],
  );
  const showAround = useCallback(
    (time: number, minutes: number) => {
      const previous = window.location.search;
      const { start, end } = pivotBounds(time, minutes);
      const empty = parseViewState(new URLSearchParams());
      writeView({
        ...timeWindowPatch(start, end),
        q: '',
        types: [],
        seen: null,
        ioc: false,
        mark: '',
        odd: '',
        src: '',
        prof: '',
        ranges: empty.ranges,
      });
      return previous;
    },
    [timeWindowPatch],
  );
  const restoreSearch = useCallback((search: string) => {
    window.history.replaceState(null, '', `${window.location.pathname}${search}${window.location.hash}`);
    window.dispatchEvent(new Event(LOCATION_EVENT));
  }, []);
  const setSpan = useCallback((span?: string | null) => {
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
  const setSeen = useCallback((value?: number | boolean | null) => {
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
      mark: '',
      odd: '',
      src: '',
      prof: '',
      once: false,
      sort: 'desc',
      per: 15,
      page: 1,
    }),
    [],
  );
  const setFilteredEventTypes = useCallback(
    (value?: { value: string[] }) => writeView({ types: value?.value || [], page: 1 }),
    [],
  );
  const setRangeFilters = useCallback((value: RangeFilters | ((current: RangeFilters) => RangeFilters)) => {
    const current = parseViewState(new URLSearchParams(window.location.search));
    const ranges = typeof value === 'function' ? value(current.ranges) : value;
    writeView({ ranges, page: 1 });
  }, []);
  const setIocOnly = useCallback((value: boolean) => writeView({ ioc: Boolean(value), page: 1 }), []);
  const setMark = useCallback((value: string) => writeView({ mark: parseMark(value), page: 1 }), []);
  const setOdd = useCallback((value: string) => writeView({ odd: parseTimeFlagParam(value), page: 1 }), []);
  const setSrc = useCallback((value: string) => writeView({ src: parseSourceParam(value), page: 1 }), []);
  const setProf = useCallback((value: string) => writeView({ prof: parseProfileParam(value), page: 1 }), []);
  const setOnce = useCallback((value: boolean) => writeView({ seen: value ? 1 : null, page: 1 }), []);
  const showField = useCallback((field: QueryField, value: string) => {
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
      mark: '',
      odd: '',
      src: '',
      prof: '',
      ranges: empty.ranges,
      sort: 'desc',
      per: 15,
      page: 1,
    });
  }, []);
  const setTimeZone = useCallback((value: TimeZoneMode) => {
    storeTimeZone(value);
    window.dispatchEvent(new Event(TIME_ZONE_EVENT));
  }, []);

  const dataValue = useMemo(
    () => ({
      currentItems,
      totalCount,
      dbTotal,
      stamp: summary?.stamp || '',
      profiles: summary?.profiles ?? NO_PROFILES,
      eventTypes,
      dateRange,
      ready: !loading,
      searching,
      queryMs,
      searchReady,
    }),
    [currentItems, totalCount, dbTotal, summary, eventTypes, dateRange, loading, searching, queryMs, searchReady],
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
      mark: view.mark,
      setMark,
      odd: view.odd,
      setOdd,
      src: view.src,
      setSrc,
      prof: view.prof,
      setProf,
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
      view.mark,
      setMark,
      view.odd,
      setOdd,
      view.src,
      setSrc,
      view.prof,
      setProf,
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
