'use client';

import { useLiveQuery } from 'dexie-react-hooks';
import db from '@/lib/db';

export default function useHasStoredHistory() {
  // A full count() waits behind every write transaction and gets slower as
  // the table grows. One key is enough to know the table is not empty.
  const keys = useLiveQuery(() => db.history.limit(1).primaryKeys());
  return {
    hasData: Array.isArray(keys) && keys.length > 0,
    isLoading: keys === undefined,
  };
}
