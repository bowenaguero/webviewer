import { describe, expect, it } from 'vitest';
import {
  type Annotation,
  addTag,
  annotationKey,
  applyPatch,
  findingsMarkdown,
  isEmptyAnnotation,
  markKeys,
  parseAnnotationKey,
  parseMark,
  tagCounts,
} from './annotations';
import { createIndexBuilder } from './history-index';
import { markedPositions, matchPositions, matchedMarkKeys } from './history-index-query';

const row = { eventType: 'Visit', visitTime: 1700000000123, url: 'https://a.test/x|y', title: 'A', domain: 'a.test' };

function make(patch: Partial<Annotation> & { key?: string }, source = row): Annotation {
  return applyPatch(undefined, source, { pinned: false, ...patch }, 1);
}

describe('annotation keys', () => {
  it('round-trips a key even when the url holds the separator', () => {
    const parsed = parseAnnotationKey(annotationKey(row));
    expect(parsed).toEqual({ type: 'Visit', time: row.visitTime, identity: row.url });
  });

  it('falls back to the entity then the file name', () => {
    expect(annotationKey({ eventType: 'Cookie', visitTime: 5, eventEntity: 'sid' })).toBe('Cookie|5|sid');
    expect(annotationKey({ eventType: 'Download', visitTime: 5, fileName: 'a.zip' })).toBe('Download|5|a.zip');
  });

  it('rejects malformed keys', () => {
    expect(parseAnnotationKey('nope')).toBeNull();
    expect(parseAnnotationKey('Visit|abc|x')).toBeNull();
  });
});

describe('annotation edits', () => {
  it('normalizes and dedupes tags', () => {
    expect(addTag(['suspect'], '  Suspect ')).toEqual(['suspect']);
    expect(addTag(['suspect'], 'Follow,  Up')).toEqual(['suspect', 'follow up']);
    expect(addTag([], '  ')).toEqual([]);
  });

  it('keeps the first snapshot and treats a blank annotation as empty', () => {
    const first = applyPatch(undefined, row, { pinned: true }, 1);
    const next = applyPatch(first, { ...row, title: 'changed' }, { pinned: false }, 2);
    expect(next.snapshot.title).toBe('A');
    expect(isEmptyAnnotation(next)).toBe(true);
    expect(isEmptyAnnotation({ ...next, note: ' x ' })).toBe(false);
  });

  it('parses the filter value', () => {
    expect(parseMark('pinned')).toBe('pinned');
    expect(parseMark('tag: Suspect ')).toBe('tag:suspect');
    expect(parseMark('tag:')).toBe('');
    expect(parseMark('other')).toBe('');
  });

  it('picks keys by filter and counts tags', () => {
    const a = make({ pinned: true, tags: ['suspect'] });
    const b = make({ tags: ['suspect', 'pivot'] }, { ...row, visitTime: 2 });
    const c = make({ note: 'only a note' }, { ...row, visitTime: 3 });
    expect(markKeys([a, b, c], 'pinned')).toEqual([a.key]);
    expect(markKeys([a, b, c], 'tag:pivot')).toEqual([b.key]);
    expect(markKeys([a, b, c], 'any')).toHaveLength(3);
    expect(tagCounts([a, b, c])).toEqual([
      { tag: 'suspect', count: 2 },
      { tag: 'pivot', count: 1 },
    ]);
  });
});

describe('findings report', () => {
  it('groups by tag in time order with notes quoted', () => {
    const a = make({ pinned: true, tags: ['suspect'], note: 'dropper\nsecond line' });
    const b = make({ pinned: true }, { ...row, visitTime: 1600000000000, url: 'https://b.test/' });
    const text = findingsMarkdown([a, b], 'utc', new Date('2026-01-01T00:00:00Z'));
    expect(text).toContain('# Findings');
    expect(text).toContain('Generated 2026-01-01T00:00:00.000Z · 2 items · times in UTC');
    expect(text).toContain('## suspect (1)');
    expect(text).toContain('## pinned (1)');
    expect(text).toContain('  > dropper\n  > second line');
    expect(text.endsWith('\n')).toBe(true);
  });
});

describe('marked rows in the index', () => {
  const rows = [
    { id: 1, eventType: 'Visit', visitTime: 100, url: 'https://a.test/', domain: 'a.test' },
    { id: 2, eventType: 'Visit', visitTime: 100, url: 'https://b.test/', domain: 'b.test' },
    { id: 3, eventType: 'Download', visitTime: 100, url: 'https://a.test/', domain: 'a.test' },
    { id: 4, eventType: 'Visit', visitTime: 200, url: 'https://a.test/', domain: 'a.test' },
  ];
  const builder = createIndexBuilder();
  for (const item of rows) builder.add(item as never, item.id);
  const index = builder.finish('t');

  it('finds only the event with the same type, time and target', () => {
    const marked = markedPositions(index, [annotationKey(rows[1]), annotationKey(rows[3])]);
    const ids = [...marked].map((position) => index.columns.ids[position]).sort();
    expect(ids).toEqual([2, 4]);
  });

  it('reports which saved keys exist in this file', () => {
    const gone = annotationKey({ ...rows[0], url: 'https://gone.test/' });
    expect(matchedMarkKeys(index, [annotationKey(rows[0]), gone])).toEqual([annotationKey(rows[0])]);
  });

  it('limits the page to marked rows, and to none when nothing is marked', () => {
    const some = matchPositions(index, { marks: [annotationKey(rows[0])] }, null);
    expect(some).toHaveLength(1);
    expect(matchPositions(index, { marks: [] }, null)).toHaveLength(0);
    expect(matchPositions(index, { marks: null }, null)).toHaveLength(4);
  });
});

describe('Search type and older notes', () => {
  it('finds notes saved under the type a search had before', async () => {
    const { annotationKeys, keyTypeMatches } = await import('./annotations');
    const row = { eventType: 'Search', visitTime: 5, url: 'https://www.google.com/search?q=a' };
    expect(annotationKeys(row).map((key) => key.split('|')[0])).toEqual(['Search', 'Visit', 'Keyword']);
    expect(keyTypeMatches('Search', 'Visit')).toBe(true);
    expect(keyTypeMatches('Visit', 'Search')).toBe(false);
  });
});
