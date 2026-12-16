import { pivotBounds } from './chains';
import db from './db';
import { type HistoryRow, isVisitLike } from './types';

// Visit ids are only unique inside one profile. Rows of the first profile carry no profile code.
const inProfile = (row: HistoryRow, profile: number) => (row.profile ?? 0) === profile;

export function getVisit(visitId: number, profile = 0) {
  return db.history
    .where('visitId')
    .equals(visitId)
    .filter((row) => inProfile(row, profile))
    .first();
}

export async function findVisit(url: string, before: number, profile = 0): Promise<HistoryRow | null> {
  const matches = await db.history
    .where('url')
    .equals(url)
    .filter((row) => isVisitLike(row.eventType) && row.visitTime <= before && inProfile(row, profile))
    .toArray();
  return matches.reduce<HistoryRow | null>((best, row) => (!best || row.visitTime > best.visitTime ? row : best), null);
}

export function getAround(time: number, minutes: number) {
  const { start, end } = pivotBounds(time, minutes);
  return db.history
    .where('visitTime')
    .between(start, end, true, true)
    .filter((row) => isVisitLike(row.eventType) || row.eventType === 'Download')
    .sortBy('visitTime');
}
