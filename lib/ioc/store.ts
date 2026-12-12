import db from '../db';
import { createMatcher } from './match';
import { type IocSet, emptyIocs, iocCounts, iocTotal } from './parse';

const RECORD_ID = 'current';
const listeners = new Set<() => void>();

export interface IocRecord {
  id: string;
  version: number;
  name: string;
  iocs: IocSet;
}

export interface IocState {
  ready: boolean;
  version: number;
  name: string;
  iocs: IocSet;
  counts: ReturnType<typeof iocCounts>;
  total: number;
  matcher: ReturnType<typeof createMatcher> | null;
}

const EMPTY: IocState = Object.freeze({
  ready: false,
  version: 0,
  name: '',
  iocs: emptyIocs(),
  counts: iocCounts(emptyIocs()),
  total: 0,
  matcher: null,
});

let state: IocState = EMPTY;

function stateFrom(record?: IocRecord | null): IocState {
  if (!record) return { ...EMPTY, ready: true };
  return {
    ready: true,
    version: record.version,
    name: record.name || '',
    iocs: record.iocs,
    counts: iocCounts(record.iocs),
    total: iocTotal(record.iocs),
    matcher: createMatcher(record.iocs),
  };
}

function publish(next: IocState) {
  state = next;
  listeners.forEach((listener) => listener());
}

export function getIocState() {
  return state;
}

export function subscribeIocs(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

let loading: Promise<void> | null = null;

export function loadStoredIocs() {
  if (state.ready) return Promise.resolve();
  if (!loading) {
    loading = db.iocs
      .get(RECORD_ID)
      .then((record) => publish(stateFrom(record)))
      .catch(() => publish({ ...EMPTY, ready: true }));
  }
  return loading;
}

export async function saveIocs({ name, iocs }: { name: string; iocs: IocSet }) {
  const record: IocRecord = { id: RECORD_ID, version: Date.now(), name, iocs };
  await db.iocs.put(record);
  publish(stateFrom(record));
}

export async function clearIocs() {
  await db.iocs.delete(RECORD_ID);
  publish({ ...EMPTY, ready: true });
}
