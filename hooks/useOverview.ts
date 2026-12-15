import { useEffect, useState } from 'react';
import { queryHistory } from '@/lib/history-client';
import { useHistoryData } from '@/components/history/context/HistoryContext';
import type { Overview } from '@/lib/overview';

// The overview of the whole file. It ignores the active filters and waits until `enabled`,
// so a file nobody asks about costs nothing.
export function useOverview(enabled: boolean) {
  const { stamp, dbTotal, ready } = useHistoryData();
  const [found, setFound] = useState<{ key: string; overview: Overview } | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const key = `${stamp}|${dbTotal}`;

  useEffect(() => {
    if (!enabled || !ready || !dbTotal) return undefined;
    let cancelled = false;
    queryHistory<{ overview: Overview }>({ mode: 'overview' })
      .then((result) => {
        if (!cancelled) setFound({ key, overview: result.overview });
      })
      .catch(() => {
        if (!cancelled) setFailed(key);
      });
    return () => {
      cancelled = true;
    };
  }, [enabled, ready, dbTotal, key]);

  return {
    overview: found && found.key === key ? found.overview : null,
    failed: failed === key,
  };
}
