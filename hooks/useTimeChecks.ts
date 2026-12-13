import { useEffect, useState } from 'react';
import { queryHistory } from '@/lib/history-client';
import { useHistoryData } from '@/components/history/context/HistoryContext';
import type { TimeFlagSummary } from '@/lib/time-sanity';

// What the timestamp checks found in the whole file. It ignores the active filters.
export function useTimeChecks() {
  const { stamp, dbTotal, ready } = useHistoryData();
  const [found, setFound] = useState<{ key: string; summary: TimeFlagSummary } | null>(null);
  const key = `${stamp}|${dbTotal}`;

  useEffect(() => {
    if (!ready || !dbTotal) return undefined;
    let cancelled = false;
    queryHistory<{ timeChecks: TimeFlagSummary }>({ mode: 'timechecks' })
      .then((result) => {
        if (!cancelled) setFound({ key, summary: result.timeChecks });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [ready, dbTotal, key]);

  return found && found.key === key ? found.summary : null;
}
