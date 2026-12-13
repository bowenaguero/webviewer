import type { Density } from './types';

// Storage key keeps the old prefix so existing preferences survive the rename.
export const DENSITY_STORAGE_KEY = 'webviewer.density';
export const DENSITY_EVENT = 'backtrack:density';

export function readDensity(): Density {
  if (typeof window === 'undefined') return 'compact';
  try {
    return window.localStorage.getItem(DENSITY_STORAGE_KEY) === 'comfortable'
      ? 'comfortable'
      : 'compact';
  } catch {
    return 'compact';
  }
}

export function storeDensity(density: Density) {
  const next = density === 'comfortable' ? 'comfortable' : 'compact';
  try {
    window.localStorage.setItem(DENSITY_STORAGE_KEY, next);
  } catch {
    // Private browsing can block storage.
  }
  window.dispatchEvent(new Event(DENSITY_EVENT));
}
