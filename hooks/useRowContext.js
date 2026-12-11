import { useEffect, useState } from 'react';
import { buildDownloadOrigin, buildVisitPath } from '@/lib/chains';
import { findVisit, getAround, getVisit } from '@/lib/chain-queries';

function useAsync(key, load, keepPrevious = false) {
  const [settled, setSettled] = useState({ key: null, value: null });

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

export function useVisitPath(item) {
  return useAsync(item, () => buildVisitPath(item, getVisit));
}

export function useDownloadOrigin(item) {
  return useAsync(item, () => buildDownloadOrigin(item, { getVisit, findVisit }));
}

export function useAroundTime(time, minutes) {
  return useAsync(`${time}:${minutes}`, () => getAround(time, minutes), true);
}
