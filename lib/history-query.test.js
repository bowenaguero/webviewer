import { describe, expect, it } from 'vitest';
import { canUseTimeIndex, fieldIndexPlan, orderRows, pageOf, rowMatches } from './history-query';

const row = {
  url: 'https://host42.example.com/p/42',
  title: 'Page 42',
  eventType: 'Visit',
  domain: 'host42.example.com',
  apexDomain: 'example.com',
  visitTime: 100,
  domain_count: 1,
};

describe('history query planning', () => {
  it('uses the time index only when the view is a plain page', () => {
    expect(canUseTimeIndex({ sort: 'desc', page: 1, per: 15 })).toBe(true);
    expect(canUseTimeIndex({ q: 'phish', sort: 'desc' })).toBe(false);
    expect(canUseTimeIndex({ sort: 'rare' })).toBe(false);
    expect(canUseTimeIndex({ once: true, sort: 'desc' })).toBe(false);
    expect(canUseTimeIndex({ mode: 'all', sort: 'desc' })).toBe(false);
  });

  it('plans an index for a single host, apex, or extension clause', () => {
    expect(fieldIndexPlan({ q: 'host:host42.example.com', sort: 'desc' })).toEqual({
      index: 'domainLower',
      value: 'host42.example.com',
    });
    expect(fieldIndexPlan({ q: 'ext:zip', sort: 'desc' })).toEqual({ index: 'ext', value: 'zip' });
    expect(fieldIndexPlan({ q: 'phishing host:example.com' })).toBeNull();
    expect(fieldIndexPlan({ q: 'host:example.com', sort: 'rare' })).toBeNull();
  });

  it('matches a field query and pages after a rare-host sort', () => {
    const other = {
      ...row,
      url: 'https://often.example.com',
      domain: 'often.example.com',
      domain_count: 40,
      visitTime: 50,
    };
    expect(rowMatches(row, { q: 'host:host42.example.com', types: [] })).toBe(true);
    expect(rowMatches(other, { q: 'host:host42.example.com', types: [] })).toBe(false);
    const ordered = orderRows([other, row], 'rare');
    expect(ordered[0].domain_count).toBe(1);
    expect(pageOf(ordered, { page: 1, per: 1 })).toEqual([ordered[0]]);
  });
});
