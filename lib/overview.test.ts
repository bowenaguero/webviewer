import { describe, expect, it } from 'vitest';
import { createIndexBuilder } from './history-index';
import { buildOverview, describeSpan, hourLabel, readHabits } from './overview';
import type { LooseRow } from './types';

const HOUR = 3600000;
const DAY = 24 * HOUR;
// 2026-01-12 is a Monday.
const START = Date.UTC(2026, 0, 12);

function visit(id: number, host: string, time: number, extra: LooseRow = {}): LooseRow {
  return {
    id,
    url: `https://${host}/page/${id}`,
    title: `Page ${id}`,
    domain: `www.${host}`,
    apexDomain: host,
    eventType: 'Visit',
    browser: 'Chrome',
    visitTime: time,
    apex_domain_unique_urls: 1,
    ...extra,
  } as LooseRow;
}

function build(rows: LooseRow[]) {
  const builder = createIndexBuilder({ now: START + 60 * DAY });
  rows.forEach((row) => builder.add(row, row.id as number));
  return buildOverview(builder.finish('stamp'));
}

describe('buildOverview', () => {
  const rows: LooseRow[] = [
    visit(1, 'example.com', START + 9 * HOUR),
    visit(2, 'example.com', START + 9 * HOUR + 600000),
    visit(3, 'example.com', START + DAY + 14 * HOUR),
    visit(4, 'news.test', START + DAY + 14 * HOUR),
    visit(5, 'once.test', START + 2 * DAY),
    { id: 6, url: 'chrome://settings', domain: 'settings', apexDomain: 'settings', eventType: 'Visit', browser: 'Chrome', visitTime: START },
    {
      id: 7,
      url: 'https://files.example.com/setup.exe',
      domain: 'files.example.com',
      eventType: 'Download',
      browser: 'Chrome',
      fileName: 'setup.exe',
      visitTime: START + 3 * DAY,
    },
    {
      id: 8,
      url: 'https://files.example.com/notes.pdf',
      domain: 'files.example.com',
      eventType: 'Download',
      browser: 'Chrome',
      fileName: 'notes.pdf',
      visitTime: START + 4 * DAY,
    },
    { id: 9, title: 'Tab Saver', eventEntity: 'abc', eventType: 'Extension', browser: 'Chrome', visitTime: START + 5 * DAY },
    {
      id: 10,
      url: 'https://www.google.com/search?q=Invoice+portal',
      domain: 'www.google.com',
      apexDomain: 'google.com',
      eventType: 'Search',
      browser: 'Chrome',
      visitTime: START + 6 * DAY,
    },
    {
      id: 11,
      url: 'https://www.google.com/search?q=invoice+portal',
      domain: 'www.google.com',
      apexDomain: 'google.com',
      eventType: 'Search',
      browser: 'Chrome',
      visitTime: START + 7 * DAY,
    },
  ];

  it('ranks sites by visits and leaves browser pages out', () => {
    const overview = build(rows);
    expect(overview.topSites.map((site) => [site.host, site.visits])).toEqual([
      ['example.com', 3],
      ['google.com', 2],
      // Equal counts put the more recent site first.
      ['once.test', 1],
      ['news.test', 1],
    ]);
    expect(overview.topSites[0]).toMatchObject({ pages: 1, last: START + DAY + 14 * HOUR });
    expect(overview.sites).toBe(4);
    expect(overview.onceSites).toBe(2);
    expect(overview.visits).toBe(8);
  });

  it('reports the span, the browser and the type counts', () => {
    const overview = build(rows);
    expect(overview.browser).toBe('Chrome');
    expect(overview.earliest).toBe(START);
    expect(overview.latest).toBe(START + 7 * DAY);
    expect(overview.total).toBe(rows.length);
    expect(overview.counts[0]).toEqual({ type: 'Visit', count: 6 });
  });

  it('lists the newest downloads first and marks files that can run', () => {
    const { downloads } = build(rows);
    expect(downloads.total).toBe(2);
    expect(downloads.runnable).toBe(1);
    expect(downloads.recent.map((item) => [item.name, item.runs, item.host])).toEqual([
      ['notes.pdf', false, 'files.example.com'],
      ['setup.exe', true, 'files.example.com'],
    ]);
    expect(downloads.kinds).toEqual([
      { label: 'Document', count: 1 },
      { label: 'Executable', count: 1 },
    ]);
  });

  it('lists extensions and distinct recent searches', () => {
    const overview = build(rows);
    expect(overview.extensions).toMatchObject({ total: 1, recent: [{ id: 9, name: 'Tab Saver' }] });
    expect(overview.searches.total).toBe(2);
    expect(overview.searches.distinct).toBe(1);
    expect(overview.searches.recent).toEqual([{ term: 'invoice portal', time: START + 7 * DAY }]);
  });

  it('ignores rows with no usable time in the span and the habits', () => {
    const overview = build([
      visit(1, 'example.com', 0),
      visit(2, 'example.com', START + 3 * HOUR),
      visit(3, 'example.com', START + 60 * DAY * 10),
    ]);
    expect(overview.earliest).toBe(START + 3 * HOUR);
    expect(overview.latest).toBe(START + 3 * HOUR);
    expect(overview.visits).toBe(3);
    expect(overview.hourly).toEqual([(START + 3 * HOUR) / HOUR, 1]);
  });

  it('handles a file with no rows', () => {
    const overview = build([]);
    expect(overview).toMatchObject({ total: 0, topSites: [], sites: 0, earliest: null });
    expect(readHabits(overview.hourly, 'utc').busiestHour).toBeNull();
  });
});

describe('readHabits', () => {
  const hourly = [
    (START + 9 * HOUR) / HOUR, 3,
    (START + 10 * HOUR) / HOUR, 1,
    (START + DAY + 9 * HOUR) / HOUR, 2,
    (START + 5 * DAY + 23 * HOUR) / HOUR, 1,
  ];

  it('finds the busiest hour, weekday and day', () => {
    const habits = readHabits(hourly, 'utc');
    expect(habits.busiestHour).toBe(9);
    expect(habits.hours[9]).toBe(5);
    expect(habits.busiestWeekday).toBe(1);
    expect(habits.days).toBe(3);
    expect(habits.busiestDay).toEqual({ key: '2026-01-12', count: 4 });
  });
});

describe('describeSpan', () => {
  it('speaks in days, weeks, months and years', () => {
    expect(describeSpan(START, START)).toBe('1 day');
    expect(describeSpan(START, START + 4 * DAY)).toBe('5 days');
    expect(describeSpan(START, START + 20 * DAY)).toBe('3 weeks');
    expect(describeSpan(START, START + 200 * DAY)).toBe('7 months');
    expect(describeSpan(START, START + 1500 * DAY)).toBe('4 years');
    expect(describeSpan(null, null)).toBe('');
  });

  it('labels hours', () => {
    expect([0, 9, 12, 15].map(hourLabel)).toEqual(['12 am', '9 am', '12 pm', '3 pm']);
  });
});
