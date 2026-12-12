import { describe, it, expect } from 'vitest';
import type { HistoryRow } from '../../lib/types';
import { attachStats, buildStats } from './stats';

describe('buildStats', () => {
  it('counts repeat URLs and domains', () => {
    const rows = [
      { url: 'https://example.com/page1', domain: 'example.com', apexDomain: 'example.com', referrer: 'https://news.example', visitTime: 1 },
      { url: 'https://example.com/page1', domain: 'example.com', apexDomain: 'example.com', referrer: 'https://news.example', visitTime: 2 },
      { url: 'https://example.com/page2', domain: 'example.com', apexDomain: 'example.com', visitTime: 3 },
      { url: 'https://other.com/page', domain: 'other.com', apexDomain: 'other.com', referrer: 'https://news.example', visitTime: 4 },
    ].map((row) => ({ ...row }) as HistoryRow);

    const stats = buildStats(rows);
    rows.forEach((row) =>
      attachStats(row, stats.urlStats, stats.domainStats, stats.apexDomainStats, stats.referrerStats),
    );

    expect(rows[0].url_count).toBe(2);
    expect(rows[1].url_count).toBe(2);
    expect(rows[2].url_count).toBe(1);
    expect(rows[0].domain_count).toBe(3);
    expect(rows[3].domain_count).toBe(1);
    expect(rows[0].domain_unique_urls).toBe(2);
    expect(rows[0].referrer_count).toBe(3);
    expect(rows[2].referrer_count).toBe(0);
  });
});

describe('rows without a URL', () => {
  it('stay out of the URL and host counts', () => {
    const rows = [
      { url: 'https://example.com/a', domain: 'example.com', apexDomain: 'example.com', visitTime: 1 },
      { eventType: 'Form', visitTime: 2 },
      { eventType: 'Extension', visitTime: 3 },
    ] as HistoryRow[];
    const stats = buildStats(rows);
    rows.forEach((row) =>
      attachStats(row, stats.urlStats, stats.domainStats, stats.apexDomainStats, stats.referrerStats),
    );
    expect(rows[0].domain_count).toBe(1);
    expect(rows[1]).toMatchObject({ url_count: 0, domain_count: 0, apex_domain_count: 0 });
    expect(stats.urlStats.size).toBe(1);
  });
});
