import type { Criteria } from './history-query';
import { boundsForZoneRange, dateFromDayKey, readStoredTimeZone } from './time';
import { getAnnotationState } from './annotations-store';
import { markKeys } from './annotations';
import { getIocState } from './ioc/store';
import { parseViewState } from './view-state';

interface QueryResponse {
  id: number;
  result?: unknown;
  error?: string;
  cancelled?: boolean;
}

interface Waiter {
  resolve: (result: unknown) => void;
  reject: (reason: Error) => void;
  cancellable: boolean;
}

class QueryCancelled extends Error {
  cancelled = true;

  constructor() {
    super('cancelled');
  }
}

let worker: Worker | null = null;
let nextId = 0;
const pending = new Map<number, Waiter>();

function getWorker() {
  if (worker) return worker;
  worker = new Worker('/historyQuery.worker.js');
  worker.onmessage = (event) => {
    const { id, result, error, cancelled } = (event.data || {}) as QueryResponse;
    const waiter = pending.get(id);
    if (!waiter) return;
    pending.delete(id);
    if (cancelled) {
      waiter.reject(new QueryCancelled());
    } else if (error) waiter.reject(new Error(error));
    else waiter.resolve(result);
  };
  return worker;
}

export function criteriaFromLocation(mode = 'page'): Criteria {
  const view = parseViewState(new URLSearchParams(window.location.search));
  const timeZone = readStoredTimeZone();
  const { start, end } = view.win
    ? view.win
    : boundsForZoneRange(dateFromDayKey(view.from), dateFromDayKey(view.to), timeZone);
  const { version } = getIocState();
  return {
    mode,
    q: view.q,
    sort: view.sort,
    page: view.page,
    per: view.per,
    types: view.types,
    seen: view.seen,
    ioc: view.ioc && version ? { version } : null,
    odd: view.odd || null,
    src: view.src || null,
    prof: view.prof || null,
    marks: view.mark ? markKeys(getAnnotationState().items, view.mark) : null,
    ranges: view.ranges,
    span: view.span,
    start,
    end,
  };
}

export function queryHistory<T = unknown>(criteria: Criteria): Promise<T> {
  const id = ++nextId;
  const cancellable = !['all', 'summary', 'count', 'timeline', 'marks', 'timechecks', 'sources', 'overview'].includes(criteria?.mode as string);
  if (cancellable) {
    for (const [oldId, waiter] of pending) {
      if (!waiter.cancellable) continue;
      pending.delete(oldId);
      waiter.reject(new QueryCancelled());
    }
  }
  return new Promise<T>((resolve, reject) => {
    pending.set(id, { resolve: resolve as Waiter['resolve'], reject, cancellable });
    getWorker().postMessage({ id, criteria });
  });
}
