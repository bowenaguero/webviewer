import { useEffect, useState } from 'react';
import { queryHistory } from '@/lib/history-client';
import { useHistoryData } from '@/components/history/context/HistoryContext';
import type { SourceSummary } from '@/lib/visit-source';

// How many visits of each source the whole file holds. It ignores the active filters.
export function useVisitSources() {
  const { stamp, dbTotal, ready } = useHistoryData();
  const [found, setFound] = useState<{ key: string; summary: SourceSummary } | null>(null);
  const key = `${stamp}|${dbTotal}`;

  useEffect(() => {
    if (!ready || !dbTotal) return undefined;
    let cancelled = false;
    queryHistory<{ sources: SourceSummary }>({ mode: 'sources' })
      .then((result) => {
        if (!cancelled) setFound({ key, summary: result.sources });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [ready, dbTotal, key]);

  return found && found.key === key ? found.summary : null;
}
