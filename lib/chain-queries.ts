import { pivotBounds } from './chains';
import db from './db';
import type { HistoryRow } from './types';

export function getVisit(visitId: number) {
  return db.history.where('visitId').equals(visitId).first();
}

export async function findVisit(url: string, before: number): Promise<HistoryRow | null> {
  const matches = await db.history
    .where('url')
    .equals(url)
    .filter((row) => row.eventType === 'Visit' && row.visitTime <= before)
    .toArray();
  return matches.reduce<HistoryRow | null>((best, row) => (!best || row.visitTime > best.visitTime ? row : best), null);
}

export function getAround(time: number, minutes: number) {
  const { start, end } = pivotBounds(time, minutes);
  return db.history
    .where('visitTime')
    .between(start, end, true, true)
    .filter((row) => row.eventType === 'Visit' || row.eventType === 'Download')
    .sortBy('visitTime');
}
