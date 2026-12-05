import { describe, expect, it } from 'vitest';
import { parseViewState, serializeViewState } from './view-state';

describe('view state', () => {
  it('round-trips search, regex, sort, page, types, and dates', () => {
    const state = {
      q: 'invoice',
      regex: true,
      sort: 'asc',
      once: false,
      page: 3,
      per: 50,
      types: ['Download', 'Visit'],
      from: '2026-01-01',
      to: '2026-01-20',
      ranges: {
        url_count: { min: null, max: null },
        domain_count: { min: 2, max: null },
        domain_unique_urls: { min: null, max: null },
        apex_domain_count: { min: null, max: null },
        apex_domain_unique_urls: { min: null, max: null },
        apex_domain_unique_subdomains: { min: null, max: null },
      },
    };
    const params = serializeViewState(state);
    expect(parseViewState(params)).toEqual(state);
  });

  it('omits default values', () => {
    const params = serializeViewState({
      q: '',
      regex: false,
      sort: 'desc',
      once: false,
      page: 1,
      per: 15,
      types: [],
      from: null,
      to: null,
      ranges: {
        url_count: { min: null, max: null },
        domain_count: { min: null, max: null },
        domain_unique_urls: { min: null, max: null },
        apex_domain_count: { min: null, max: null },
        apex_domain_unique_urls: { min: null, max: null },
        apex_domain_unique_subdomains: { min: null, max: null },
      },
    });
    expect(params.toString()).toBe('');
  });
});
