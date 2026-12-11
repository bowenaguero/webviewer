import { MAX_CHAIN_DEPTH } from './constants/browser';

const MS_PER_MINUTE = 60 * 1000;

export async function buildVisitPath(visit, getVisit) {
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

async function originVisit(download, { getVisit, findVisit }) {
  if (download.fromVisit) {
    const linked = await getVisit(download.fromVisit);
    if (linked) return linked;
  }
  const urls = [download.referrer, download.additionalFields?.tabReferrerUrl].filter(Boolean);
  for (const url of urls) {
    const found = await findVisit(url, download.visitTime);
    if (found) return found;
  }
  return null;
}

export async function buildDownloadOrigin(download, lookups) {
  const origin = await originVisit(download, lookups);
  const path = origin ? await buildVisitPath(origin, lookups.getVisit) : [];
  return { path, referrer: download.referrer || '' };
}

export function pivotBounds(time, minutes) {
  const span = minutes * MS_PER_MINUTE;
  return { start: time - span, end: time + span };
}
