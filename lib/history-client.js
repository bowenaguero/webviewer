import { boundsForZoneRange, dateFromDayKey, readStoredTimeZone } from './time';
import { getIocState } from './ioc/store';
import { parseViewState } from './view-state';

let worker = null;
let nextId = 0;
const pending = new Map();

function getWorker() {
  if (worker) return worker;
  worker = new Worker('/historyQuery.worker.js');
  worker.onmessage = (event) => {
    const { id, result, error, cancelled } = event.data || {};
    const waiter = pending.get(id);
    if (!waiter) return;
    pending.delete(id);
    if (cancelled) {
      const reason = new Error('cancelled');
      reason.cancelled = true;
      waiter.reject(reason);
    } else if (error) waiter.reject(new Error(error));
    else waiter.resolve(result);
  };
  return worker;
}

export function criteriaFromLocation(mode = 'page') {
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
    ranges: view.ranges,
    span: view.span,
    start,
    end,
  };
}

export function queryHistory(criteria) {
  const id = ++nextId;
  const cancellable = !['all', 'summary', 'count', 'timeline'].includes(criteria?.mode);
  if (cancellable) {
    for (const [oldId, waiter] of pending) {
      if (!waiter.cancellable) continue;
      pending.delete(oldId);
      const reason = new Error('cancelled');
      reason.cancelled = true;
      waiter.reject(reason);
    }
  }
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject, cancellable });
    getWorker().postMessage({ id, criteria });
  });
}
