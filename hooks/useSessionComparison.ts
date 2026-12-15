'use client';

import { useEffect, useMemo, useState } from 'react';
import { type Comparison, type SessionProfile, compareProfiles } from '@/lib/session-compare';
import { loadSessionProfile } from '@/lib/session-compare-io';

interface Load {
  profile?: SessionProfile;
  rows: number;
  total: number;
  error?: string;
}

// Profiles stay for the visit, keyed by session and save time, so swapping sides
// or picking a different partner does not read a session twice.
const loaded = new Map<string, SessionProfile>();

function useProfile(id: string | null, savedAt: number | undefined): Load {
  const key = id && savedAt ? `${id}:${savedAt}` : null;
  const [state, setState] = useState<{ key: string | null; load: Load }>({ key: null, load: { rows: 0, total: 0 } });

  useEffect(() => {
    if (!key || !id || loaded.has(key)) return;
    const abort = new AbortController();
    loadSessionProfile(
      id,
      (rows, total) => setState({ key, load: { rows, total } }),
      abort.signal,
    )
      .then((profile) => {
        loaded.set(key, profile);
        setState({ key, load: { profile, rows: profile.rows, total: profile.rows } });
      })
      .catch((error) => {
        if (abort.signal.aborted) return;
        setState({
          key,
          load: { rows: 0, total: 0, error: error instanceof Error ? error.message : 'This session could not be read.' },
        });
      });
    return () => abort.abort();
  }, [id, key]);

  if (!key) return { rows: 0, total: 0 };
  const cached = loaded.get(key);
  if (cached) return { profile: cached, rows: cached.rows, total: cached.rows };
  return state.key === key ? state.load : { rows: 0, total: 0 };
}

export function useSessionComparison(
  a: { id: string | null; savedAt?: number },
  b: { id: string | null; savedAt?: number },
) {
  const left = useProfile(a.id, a.savedAt);
  const right = useProfile(b.id, b.savedAt);
  const comparison = useMemo<Comparison | null>(
    () => (left.profile && right.profile ? compareProfiles(left.profile, right.profile) : null),
    [left.profile, right.profile],
  );
  return { left, right, comparison };
}
