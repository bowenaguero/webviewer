import db from './db';
import { indexFromRecords, indexRecords, withoutProfile } from './history-index';
import { summarizeIndex } from './history-index-query';
import { liveProfiles } from './profiles';

const DELETE_CHUNK = 5000;

export async function renameProfile(code: number, name: string) {
  const summary = await db.summary.get('current');
  const trimmed = name.trim().slice(0, 80);
  if (!summary?.profiles?.[code] || !trimmed) return;
  const profiles = summary.profiles.map((profile, at) => (at === code ? { ...profile, name: trimmed } : profile));
  await db.summary.put({ ...summary, profiles });
}

// Drops one profile's rows. The others keep their codes, so rows already shown stay correct.
export async function removeProfile(code: number) {
  const summary = await db.summary.get('current');
  if (!summary?.profiles || liveProfiles(summary.profiles).length < 2 || !summary.profiles[code]) return;
  const index = indexFromRecords(await db.index.toArray());
  if (!index) return;
  const stamp = `remove-${Date.now()}`;
  const { index: next, dropped } = withoutProfile(index, code, stamp);
  await db.transaction('rw', db.index, async () => {
    await db.index.clear();
    await db.index.bulkPut(indexRecords(next));
  });
  for (let start = 0; start < dropped.length; start += DELETE_CHUNK) {
    await db.history.bulkDelete(dropped.slice(start, start + DELETE_CHUNK));
  }
  const profiles = summary.profiles.map((profile, at) =>
    at === code ? { ...profile, removed: true, total: 0 } : profile,
  );
  await db.summary.put({ ...summary, ...summarizeIndex(next), stamp, profiles });
}
