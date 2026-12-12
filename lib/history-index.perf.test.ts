import { beforeAll, describe, expect, it } from 'vitest';
import { type HistoryIndex, createIndexBuilder } from './history-index';
import { entryFlags, matchPositions, pagePositions } from './history-index-query';
import type { Criteria } from './history-query';
import { buildIndexTimeline } from './timeline';

const ROWS = 1000000;
const YEARS = 4;
const DAY = 86400000;
const START = Date.UTC(2022, 0, 1);
const LATEST = START + YEARS * 365 * DAY;

function timed<T>(run: () => T) {
  const started = performance.now();
  const result = run();
  return { result, ms: performance.now() - started };
}

describe(`${ROWS.toLocaleString()} rows over ${YEARS} years`, () => {
  let index: HistoryIndex;

  beforeAll(() => {
    const builder = createIndexBuilder();
    for (let i = 0; i < ROWS; i += 1) {
      const page = (i * 2654435761) % 250000;
      const host = `host${page % 5000}.example.com`;
      builder.add(
        {
          url: `https://${host}/page/${page}`,
          title: `Page ${page} invoice`,
          domain: host,
          apexDomain: 'example.com',
          eventType: i % 400 === 0 ? 'Download' : 'Visit',
          browser: 'Chrome',
          visitTime: START + (i / ROWS) * YEARS * 365 * DAY,
          url_count: (page % 20) + 1,
          domain_count: (page % 50) + 1,
        },
        i + 1,
      );
    }
    index = builder.finish('perf');
  }, 60000);

  it('keeps one entry per distinct page, not per visit', () => {
    expect(index.entries.length).toBeLessThanOrEqual(250000);
  });

  it.each([
    ['unfiltered page', {}],
    ['regex search', { q: 'invoice' }],
    ['host clause', { q: 'host:host42.example.com' }],
    ['type filter', { types: ['Download'] }],
    ['seen once', { seen: 1 }],
    ['last 30 days', { start: LATEST - 30 * DAY, end: LATEST }],
  ])('answers %s well inside an interactive budget', (_, criteria) => {
    const { ms, result } = timed(() => {
      const active: Criteria = { sort: 'desc', page: 1, per: 15, ...criteria };
      const positions = matchPositions(index, active, entryFlags(index, active));
      return { total: positions.length, page: pagePositions(positions, active) };
    });
    expect(result.page.length).toBeLessThanOrEqual(15);
    expect(ms).toBeLessThan(1500);
  });

  it('builds the timeline from the same scan', () => {
    const { ms, result } = timed(() => buildIndexTimeline(index, { q: 'invoice' }, { earliest: START, latest: LATEST }));
    expect(result.total).toBe(ROWS);
    expect(result.counts.length).toBeGreaterThan(10);
    expect(ms).toBeLessThan(1500);
  });
});
