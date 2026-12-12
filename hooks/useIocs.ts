'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { queryHistory } from '@/lib/history-client';
import type { LooseRow } from '@/lib/types';
import { getIocState, loadStoredIocs, subscribeIocs } from '@/lib/ioc/store';

const SERVER_STATE = getIocState();

export function useIocs() {
  return useSyncExternalStore(subscribeIocs, getIocState, () => SERVER_STATE);
}

export function useLoadIocs() {
  useEffect(() => {
    loadStoredIocs();
  }, []);
}

export function useIocMatch(item: LooseRow) {
  const { matcher } = useIocs();
  return matcher ? matcher.match(item) : null;
}

export function useIocMatchCount() {
  const { version } = useIocs();
  const [result, setResult] = useState<{ version: number; count: number | null }>({ version: 0, count: null });

  useEffect(() => {
    if (!version) return undefined;
    let cancelled = false;
    queryHistory<{ count: number }>({ mode: 'count', ioc: { version } })
      .then(({ count }) => {
        if (!cancelled) setResult({ version, count });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [version]);

  return version && result.version === version ? result.count : null;
}
