import { describe, expect, it } from 'vitest';
import { createIndexBuilder, indexFromRecords, indexRecords } from './history-index';
import { entryFlags, matchPositions } from './history-index-query';
import {
  parseSourceParam,
  sourceCode,
  sourceDetail,
  sourceKindOf,
  sourceMask,
  summarizeSources,
} from './visit-source';

describe('visit source kinds', () => {
  it('reads the names the parser writes', () => {
    expect(sourceKindOf('This device')).toBe('device');
    expect(sourceKindOf('Synced')).toBe('synced');
    expect(sourceKindOf('Extension')).toBe('extension');
    expect(sourceKindOf('Imported from Safari')).toBe('imported');
    expect(sourceKindOf('Unknown')).toBeNull();
    expect(sourceKindOf(undefined)).toBeNull();
  });

  it('gives a row with no source the code 0, and each kind its own code', () => {
    expect(sourceCode(undefined)).toBe(0);
    expect(sourceCode('Unknown')).toBe(0);
    const codes = ['This device', 'Synced', 'Extension', 'Imported from Edge'].map(sourceCode);
    expect(new Set(codes).size).toBe(4);
    expect(codes).not.toContain(0);
  });

  it('keeps known ids in order and drops the rest', () => {
    expect(parseSourceParam('imported,bogus,synced')).toBe('synced,imported');
    expect(parseSourceParam(null)).toBe('');
    expect(sourceMask(['bogus'])).toBe(0);
  });

  it('explains each kind', () => {
    expect(sourceDetail('This device')).toContain('no tag');
    expect(sourceDetail('Imported from another browser')).toContain('another browser');
  });
});

describe('visit source column', () => {
  const sources = ['This device', 'Synced', 'Synced', 'Extension', 'Imported from Firefox', undefined];
  const build = () => {
    const builder = createIndexBuilder({ now: 1e12 });
    sources.forEach((visitSource, i) =>
      builder.add(
        {
          eventType: i === 5 ? 'Download' : 'Visit',
          browser: 'Chromium',
          visitTime: (sources.length - i) * 1000,
          url: `https://example.com/${i}`,
          additionalFields: visitSource ? { visitSource } : {},
        },
        i + 1,
      ),
    );
    return builder.finish('s');
  };
  const run = (index: ReturnType<typeof build>, src?: string) =>
    matchPositions(index, { src }, entryFlags(index, {})).length;

  it('narrows a query to the chosen sources', () => {
    const index = build();
    expect(run(index)).toBe(6);
    expect(run(index, 'synced')).toBe(2);
    expect(run(index, 'device')).toBe(1);
    expect(run(index, 'extension,imported')).toBe(2);
    expect(run(index, 'synced,device,extension,imported')).toBe(5);
  });

  it('counts each source across the file and survives saving and loading', () => {
    const index = build();
    expect(summarizeSources(index.columns.source).kinds).toEqual([
      { kind: 'device', count: 1 },
      { kind: 'synced', count: 2 },
      { kind: 'extension', count: 1 },
      { kind: 'imported', count: 1 },
    ]);
    const loaded = indexFromRecords(indexRecords(index));
    expect(loaded && run(loaded, 'synced')).toBe(2);
  });
});
