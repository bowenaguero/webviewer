import { MAX_CHAIN_DEPTH } from './constants/browser';
import type { HistoryRow } from './types';

type GetVisit = (visitId: number) => Promise<HistoryRow | undefined | null>;

interface Lookups {
  getVisit: GetVisit;
  findVisit: (url: string, before: number) => Promise<HistoryRow | null | undefined>;
}

const MS_PER_MINUTE = 60 * 1000;

export async function buildVisitPath(visit: HistoryRow, getVisit: GetVisit): Promise<HistoryRow[]> {
  const path = [visit];
  const seen = new Set([visit.visitId]);
  let current = visit;

  while (current.fromVisit && path.length < MAX_CHAIN_DEPTH) {
    if (seen.has(current.fromVisit)) break;
    seen.add(current.fromVisit);
    const parent = await getVisit(current.fromVisit);
    if (!parent) break;
    path.unshift(parent);
    current = parent;
  }

  return path;
}

async function originVisit(download: HistoryRow, { getVisit, findVisit }: Lookups) {
  if (download.fromVisit) {
    const linked = await getVisit(download.fromVisit);
    if (linked) return linked;
  }
  const urls = [download.referrer, download.additionalFields?.tabReferrerUrl as string | undefined].filter(
    (url): url is string => Boolean(url),
  );
  for (const url of urls) {
    const found = await findVisit(url, download.visitTime);
    if (found) return found;
  }
  return null;
}

export async function buildDownloadOrigin(download: HistoryRow, lookups: Lookups) {
  const origin = await originVisit(download, lookups);
  const path = origin ? await buildVisitPath(origin, lookups.getVisit) : [];
  return { path, referrer: download.referrer || '' };
}

export function pivotBounds(time: number, minutes: number) {
  const span = minutes * MS_PER_MINUTE;
  return { start: time - span, end: time + span };
}
