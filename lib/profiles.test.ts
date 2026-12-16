import { describe, expect, it } from 'vitest';
import {
  assignProfile,
  createIndexBuilder,
  indexFromRecords,
  indexRecords,
  mergeIndexes,
  withoutProfile,
} from './history-index';
import { entryFlags, matchPositions } from './history-index-query';
import { liveProfiles, parseProfileParam, profileMask, profileName, withCounts } from './profiles';
import { parseViewState, serializeViewState } from './view-state';
import type { LooseRow } from './types';

function build(rows: LooseRow[], firstId: number, profile?: number) {
  const builder = createIndexBuilder();
  rows.forEach((row, at) => builder.add(row, firstId + at));
  const index = builder.finish('s');
  return profile == null ? index : assignProfile(index, profile);
}

const rowsA: LooseRow[] = [
  { visitTime: 1000, eventType: 'Visit', url: 'https://a.test/1', browser: 'Chrome' },
  { visitTime: 3000, eventType: 'Visit', url: 'https://a.test/2', browser: 'Chrome' },
];
const rowsB: LooseRow[] = [
  { visitTime: 2000, eventType: 'Visit', url: 'https://b.test/1', browser: 'Firefox' },
  { visitTime: 4000, eventType: 'Download', url: 'https://b.test/f.zip', browser: 'Firefox' },
];

describe('profile param', () => {
  it('keeps valid, unique, sorted codes', () => {
    expect(parseProfileParam('2, 0,2,x,99,-1')).toBe('0,2');
    expect(parseProfileParam('')).toBe('');
    expect(profileMask('0,2')).toBe(0b101);
  });

  it('round-trips through the view state', () => {
    const state = parseViewState(new URLSearchParams('prof=1,0'));
    expect(state.prof).toBe('0,1');
    expect(serializeViewState(state).get('prof')).toBe('0,1');
    expect(serializeViewState(parseViewState(new URLSearchParams())).has('prof')).toBe(false);
  });
});

describe('profile names', () => {
  it('uses the account, then the folder, and keeps names apart', () => {
    expect(profileName({ info: { accounts: ['maria@corp.test'] }, browser: 'Chrome' })).toBe('Chrome · maria@corp.test');
    expect(profileName({ info: { profileName: 'Profile 1' }, browser: 'Edge' })).toBe('Edge · Profile 1');
    expect(profileName({ browser: 'Chrome', fileName: 'History', taken: ['Chrome · History'] })).toBe('Chrome · History (2)');
    expect(profileName({ taken: ['a'] })).toBe('Profile 2');
  });

  it('skips removed profiles', () => {
    const list = liveProfiles([
      { name: 'a', total: 1, removed: true },
      { name: 'b', total: 2 },
    ]);
    expect(list).toEqual([{ name: 'b', total: 2, code: 1 }]);
  });
});

describe('profiles in the index', () => {
  const base = build(rowsA, 1);
  const extra = build(rowsB, 3, 1);
  const merged = mergeIndexes(base, extra, 'm');

  it('merges on one timeline and keeps each row\'s profile', () => {
    expect([...merged.columns.visitTime]).toEqual([1000, 2000, 3000, 4000]);
    expect([...merged.columns.profile]).toEqual([0, 1, 0, 1]);
    expect([...merged.columns.ids]).toEqual([1, 3, 2, 4]);
  });

  it('filters by profile', () => {
    const only = (prof: string) => [...matchPositions(merged, { prof }, entryFlags(merged, {}))].map((at) => merged.columns.ids[at]);
    expect(only('1')).toEqual([3, 4]);
    expect(only('0')).toEqual([1, 2]);
    expect(only('0,1')).toHaveLength(4);
    expect(matchPositions(merged, {}, null)).toHaveLength(4);
  });

  it('counts rows per profile', () => {
    const counted = withCounts([{ name: 'a', total: 0 }, { name: 'b', total: 0 }], merged.columns.profile);
    expect(counted.map((profile) => profile.total)).toEqual([2, 2]);
  });

  it('survives storage, and an index stored before profiles reads as one profile', () => {
    const records = indexRecords(merged);
    expect([...indexFromRecords(records)!.columns.profile]).toEqual([0, 1, 0, 1]);
    const legacy = records.filter((record) => record.id !== 'col:profile');
    expect([...indexFromRecords(legacy)!.columns.profile]).toEqual([0, 0, 0, 0]);
  });

  it('drops one profile and returns the ids to delete, leaving other codes alone', () => {
    const third = mergeIndexes(merged, build([{ visitTime: 5000, eventType: 'Visit', url: 'https://c.test/' }], 5, 2), 't');
    const { index, dropped } = withoutProfile(third, 1, 'r');
    expect(dropped.sort()).toEqual([3, 4]);
    expect([...index.columns.profile]).toEqual([0, 0, 2]);
    expect(index.meta.count).toBe(3);
    expect(index.meta.stamp).toBe('r');
  });
});
