'use client';

import { useSyncExternalStore } from 'react';
import type { Density } from '@/lib/types';
import { DENSITY_EVENT, readDensity, storeDensity } from '@/lib/density';

function subscribe(callback: () => void) {
  window.addEventListener(DENSITY_EVENT, callback);
  return () => window.removeEventListener(DENSITY_EVENT, callback);
}

export function useDensity() {
  const density = useSyncExternalStore<Density>(subscribe, readDensity, () => 'compact');
  return { density, setDensity: storeDensity };
}
