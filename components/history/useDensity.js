'use client';

import { useSyncExternalStore } from 'react';
import { DENSITY_EVENT, readDensity, storeDensity } from '@/lib/density';

function subscribe(callback) {
  window.addEventListener(DENSITY_EVENT, callback);
  return () => window.removeEventListener(DENSITY_EVENT, callback);
}

export function useDensity() {
  const density = useSyncExternalStore(subscribe, readDensity, () => 'compact');
  return { density, setDensity: storeDensity };
}
