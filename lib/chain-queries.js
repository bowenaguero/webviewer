import db from './db';
import { pivotBounds } from './chains';

export function getVisit(visitId) {
  return db.history.where('visitId').equals(visitId).first();
}

export async function findVisit(url, before) {
  const matches = await db.history
    .where('url')
    .equals(url)
    .filter((row) => row.eventType === 'Visit' && row.visitTime <= before)
    .toArray();
  return matches.reduce((best, row) => (!best || row.visitTime > best.visitTime ? row : best), null);
}

export function getAround(time, minutes) {
  const { start, end } = pivotBounds(time, minutes);
  return db.history
    .where('visitTime')
    .between(start, end, true, true)
    .filter((row) => row.eventType === 'Visit' || row.eventType === 'Download')
    .sortBy('visitTime');
}
