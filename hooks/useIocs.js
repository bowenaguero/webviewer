'use client';

import { useEffect, useSyncExternalStore } from 'react';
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

export function useIocMatch(item) {
  const { matcher } = useIocs();
  return matcher ? matcher.match(item) : null;
}
