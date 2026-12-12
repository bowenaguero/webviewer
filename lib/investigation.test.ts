import { describe, expect, it } from 'vitest';
import { type Annotation, applyPatch } from './annotations';
import { buildInvestigation, mergeAnnotations, parseInvestigation } from './investigation';

const row = { eventType: 'Visit', visitTime: 1700000000000, url: 'https://a.test/', title: 'A', domain: 'a.test' };
const note = (patch: Parameters<typeof applyPatch>[2], at: number, source = row): Annotation =>
  applyPatch(undefined, source, patch, at);

const iocs = { domains: ['evil.test'], ips: [], urls: [], hashes: [] };

describe('saved investigation', () => {
  it('round-trips notes, indicators and filters, and drops the page', () => {
    const saved = buildInvestigation({
      annotations: [note({ pinned: true, tags: ['suspect'], note: 'x' }, 5)],
      iocs: { name: 'feed.txt', iocs },
      view: '?q=host%3Aa.test&ioc=1&page=4&sort=asc',
      summary: { fileName: 'History', browser: 'Chrome', total: 10, earliest: 1, latest: 2 },
      now: new Date('2026-01-01T00:00:00Z'),
    });
    const parsed = parseInvestigation(JSON.stringify(saved));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.investigation.view).toBe('q=host%3Aa.test&ioc=1&sort=asc');
    expect(parsed.investigation.source.fileName).toBe('History');
    expect(parsed.investigation.iocs?.iocs.domains).toEqual(['evil.test']);
    expect(parsed.investigation.annotations[0]).toMatchObject({ pinned: true, tags: ['suspect'], note: 'x' });
  });

  it('rejects other files and newer versions with a plain reason', () => {
    expect(parseInvestigation('nope')).toEqual({ ok: false, error: 'This file is not valid JSON.' });
    expect(parseInvestigation('{"format":"other"}')).toMatchObject({ ok: false, error: 'This is not a saved investigation.' });
    expect(parseInvestigation('{"format":"webviewer-investigation","version":99}')).toMatchObject({
      ok: false,
      error: expect.stringContaining('newer version'),
    });
  });

  it('skips malformed or empty notes and normalizes tags', () => {
    const good = note({ tags: ['x'] }, 1);
    const text = JSON.stringify({
      format: 'webviewer-investigation',
      version: 1,
      annotations: [
        { ...good, tags: ['  Suspect ', 'suspect', 7] },
        { key: '', snapshot: good.snapshot },
        { ...good, key: 'k2', pinned: false, tags: [], note: '  ' },
        { ...good, key: 'k3', snapshot: { visitTime: 'soon' } },
        'junk',
      ],
    });
    const parsed = parseInvestigation(text);
    expect(parsed.ok && parsed.investigation.annotations.map((item) => item.tags)).toEqual([['suspect']]);
  });

  it('ignores indicator lists with nothing in them', () => {
    const parsed = parseInvestigation(
      JSON.stringify({ format: 'webviewer-investigation', version: 1, iocs: { name: 'x', iocs: { domains: [] } } }),
    );
    expect(parsed.ok && parsed.investigation.iocs).toBeNull();
  });
});

describe('merging notes', () => {
  it('keeps both sides and lets the newer edit win', () => {
    const mine = note({ pinned: true, tags: ['pivot'], note: 'old' }, 1);
    const theirs = note({ tags: ['suspect'], note: 'new' }, 9);
    const other = note({ pinned: true }, 3, { ...row, visitTime: 5 });
    const merged = mergeAnnotations([mine], [theirs, other]);
    expect(merged).toHaveLength(2);
    expect(merged.find((item) => item.key === mine.key)).toMatchObject({
      pinned: true,
      note: 'new',
      tags: ['suspect', 'pivot'],
    });
  });

  it('keeps a note when the newer side left it blank', () => {
    const mine = note({ note: 'keep me' }, 1);
    const theirs = note({ pinned: true }, 9);
    expect(mergeAnnotations([mine], [theirs])[0]).toMatchObject({ pinned: true, note: 'keep me' });
  });
});
