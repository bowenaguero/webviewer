import { useEffect, useState } from 'react';

import type { HistoryRow } from '@/lib/types';
import { buildDownloadOrigin, buildVisitPath } from '@/lib/chains';
import { findVisit, getAround, getVisit } from '@/lib/chain-queries';

function useAsync<T>(key: unknown, load: () => Promise<T>, keepPrevious = false) {
  const [settled, setSettled] = useState<{ key: unknown; value: T | null }>({ key: null, value: null });

  useEffect(() => {
    let cancelled = false;
    load()
      .then((value) => !cancelled && setSettled({ key, value }))
      .catch(() => !cancelled && setSettled({ key, value: null }));
    return () => {
      cancelled = true;
    };
    // load closes over the same inputs that make up key
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  if (settled.key === key) return { loading: false, value: settled.value };
  return { loading: true, value: keepPrevious ? settled.value : null };
}

export function useVisitPath(item: HistoryRow) {
  return useAsync(item, () => buildVisitPath(item, (visitId) => getVisit(visitId, item.profile ?? 0)));
}

export function useDownloadOrigin(item: HistoryRow) {
  return useAsync(item, () => {
    const profile = item.profile ?? 0;
    return buildDownloadOrigin(item, {
      getVisit: (visitId) => getVisit(visitId, profile),
      findVisit: (url, before) => findVisit(url, before, profile),
    });
  });
}

export function useAroundTime(time: number, minutes: number) {
  return useAsync(`${time}:${minutes}`, () => getAround(time, minutes), true);
}
