'use client';

import { useMemo } from 'react';
import { DEFAULT_STATS_BOUNDS, type RangeFilters } from '@/config/filters';
import { STAT_FIELDS } from '@/lib/history-index';
import type { HistoryRow } from '@/lib/types';

/**
 * Calculate min/max bounds for all stats fields in history data
 * Used by range slider filters in the toolbar
 */
export function useStatsBounds(history: HistoryRow[]): RangeFilters {
  return useMemo(() => {
    if (history.length === 0) {
      return DEFAULT_STATS_BOUNDS;
    }

    const fields = STAT_FIELDS;

    const bounds = {} as Record<(typeof fields)[number], { min: number; max: number }>;
    for (const field of fields) {
      bounds[field] = { min: Infinity, max: 0 };
    }

    // Single pass through history to calculate all bounds
    for (const item of history) {
      for (const field of fields) {
        const value = item[field] as number;
        if (value < bounds[field].min) bounds[field].min = value;
        if (value > bounds[field].max) bounds[field].max = value;
      }
    }

    return bounds;
  }, [history]);
}
