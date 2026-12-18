import { describe, expect, it } from 'vitest';
import { parseViewState, serializeViewState } from './view-state';

describe('view state', () => {
  it('round-trips search, sort, page, types, dates, and the host limit', () => {
    const state = {
      q: 'invoice',
      sort: 'asc',
      seen: 2,
      ioc: true,
      mark: 'tag:suspect',
      odd: 'future,early',
      src: 'synced,imported',
      prof: '0,2',
      page: 3,
      per: 50,
      types: ['Download', 'Visit'],
      from: '2026-01-01',
      to: '2026-01-20',
      span: 'custom',
      win: null,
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

  it('round-trips a time window and ignores a malformed one', () => {
    const params = new URLSearchParams('win=1768921200000-1768928400000');
    const state = parseViewState(params);
    expect(state.win).toEqual({ start: 1768921200000, end: 1768928400000 });
    expect(serializeViewState(state).get('win')).toBe('1768921200000-1768928400000');
    expect(parseViewState(new URLSearchParams('win=nope')).win).toBeNull();
    expect(serializeViewState({ ...state, win: null }).has('win')).toBe(false);
  });

  it('omits default values', () => {
    const params = serializeViewState({
      q: '',
      sort: 'desc',
      seen: null,
      ioc: false,
      page: 1,
      per: 15,
      types: [],
      from: null,
      to: null,
      span: null,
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

  it('treats dates without a span as a custom range', () => {
    expect(parseViewState(new URLSearchParams('from=2026-01-10&to=2026-01-12'))).toMatchObject({ span: 'custom' });
    expect(parseViewState(new URLSearchParams('from=2026-01-10&span=7d'))).toMatchObject({ span: '7d' });
    expect(parseViewState(new URLSearchParams(''))).toMatchObject({ span: null });
  });

  it('ignores dates that are not real days and puts a reversed range in order', () => {
    expect(parseViewState(new URLSearchParams('from=garbage'))).toMatchObject({ from: null, to: null, span: null });
    expect(parseViewState(new URLSearchParams('from=2026-02-31&to=2026-01-12'))).toMatchObject({ from: null, to: '2026-01-12' });
    expect(parseViewState(new URLSearchParams('from=2026-01-15&to=2026-01-10'))).toMatchObject({
      from: '2026-01-10',
      to: '2026-01-15',
    });
  });
});
