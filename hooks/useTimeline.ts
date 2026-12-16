import { useEffect, useMemo, useState } from 'react';
import { criteriaFromLocation, queryHistory } from '@/lib/history-client';
import { type Timeline, emptyTimeline } from '@/lib/timeline';
import { useHistoryFilters } from '@/components/history/context/HistoryContext';
import { useIocs } from './useIocs';

export function useTimeline(enabled: boolean) {
  const filters = useHistoryFilters();
  const { version } = useIocs();
  const [settled, setSettled] = useState<{ key: string | null; timeline: Timeline }>({
    key: null,
    timeline: emptyTimeline(),
  });

  const key = useMemo(
    () => JSON.stringify([
      filters.search,
      filters.filteredEventTypes.value,
      filters.seen,
      filters.iocOnly ? version : null,
      filters.rangeFilters,
      filters.odd,
      filters.src,
      filters.prof,
      filters.span,
      filters.timeWindow,
      filters.startDate?.getTime(),
      filters.endDate?.getTime(),
      filters.timeZone,
    ]),
    [
      filters.search,
      filters.filteredEventTypes,
      filters.seen,
      filters.iocOnly,
      version,
      filters.rangeFilters,
      filters.odd,
      filters.src,
      filters.prof,
      filters.span,
      filters.timeWindow,
      filters.startDate,
      filters.endDate,
      filters.timeZone,
    ],
  );

  useEffect(() => {
    if (!enabled) return undefined;
    let cancelled = false;
    queryHistory<{ timeline: Timeline }>(criteriaFromLocation('timeline'))
      .then((result) => {
        if (!cancelled) setSettled({ key, timeline: result.timeline });
      })
      .catch(() => {
        if (!cancelled) setSettled({ key, timeline: emptyTimeline() });
      });
    return () => {
      cancelled = true;
    };
  }, [enabled, key]);

  return { timeline: settled.timeline, loading: enabled && settled.key !== key };
}
