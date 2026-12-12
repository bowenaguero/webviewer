// Worker-specific statistics calculation functions

import type { HistoryRow } from '../../lib/types';

interface RangeStats {
  count: number;
  first_visit: number;
  last_visit: number;
}

interface DomainStats extends RangeStats {
  unique_urls: Set<string>;
}

interface ApexStats extends DomainStats {
  unique_subdomains: Set<string>;
}

export interface Stats {
  urlStats: Map<string, RangeStats>;
  domainStats: Map<string | undefined, DomainStats>;
  apexDomainStats: Map<string | undefined, ApexStats>;
  referrerStats: Map<string, number>;
}

export const createStats = (): Stats => ({
  urlStats: new Map(),
  domainStats: new Map(),
  apexDomainStats: new Map(),
  referrerStats: new Map(),
});

export const addRowStats = (
  { urlStats, domainStats, apexDomainStats, referrerStats }: Stats,
  row: Partial<HistoryRow>,
) => {
  const { url, domain, apexDomain, referrer } = row;
  const visitTime = row.visitTime as number;
  if (!url) return;

  if (!urlStats.has(url)) {
    urlStats.set(url, { count: 0, first_visit: Infinity, last_visit: 0 });
  }
  const uStats = urlStats.get(url)!;
  uStats.count++;
  if (visitTime < uStats.first_visit) uStats.first_visit = visitTime;
  if (visitTime > uStats.last_visit) uStats.last_visit = visitTime;

  if (!domainStats.has(domain)) {
    domainStats.set(domain, {
      count: 0,
      first_visit: Infinity,
      last_visit: 0,
      unique_urls: new Set(),
    });
  }
  const dStats = domainStats.get(domain)!;
  dStats.count++;
  dStats.unique_urls.add(url);
  if (visitTime < dStats.first_visit) dStats.first_visit = visitTime;
  if (visitTime > dStats.last_visit) dStats.last_visit = visitTime;

  if (!apexDomainStats.has(apexDomain)) {
    apexDomainStats.set(apexDomain, {
      count: 0,
      first_visit: Infinity,
      last_visit: 0,
      unique_urls: new Set(),
      unique_subdomains: new Set(),
    });
  }
  const aStats = apexDomainStats.get(apexDomain)!;
  aStats.count++;
  aStats.unique_urls.add(url);
  aStats.unique_subdomains.add(domain as string);
  if (visitTime < aStats.first_visit) aStats.first_visit = visitTime;
  if (visitTime > aStats.last_visit) aStats.last_visit = visitTime;

  if (referrer) referrerStats.set(referrer, (referrerStats.get(referrer) || 0) + 1);
};

export const buildStats = (allRows: Partial<HistoryRow>[]) => {
  const stats = createStats();
  for (const row of allRows) addRowStats(stats, row);
  return stats;
};

export const attachStats = (
  row: HistoryRow,
  urlStats: Stats['urlStats'],
  domainStats: Stats['domainStats'],
  apexDomainStats: Stats['apexDomainStats'],
  referrerStats?: Stats['referrerStats'],
) => {
  const uStats = urlStats.get(row.url as string);
  const dStats = domainStats.get(row.domain);
  const aStats = apexDomainStats.get(row.apexDomain);

  row.url_count = uStats?.count || 0;
  row.domain_count = dStats?.count || 0;
  row.domain_first_visit = dStats?.first_visit || null;
  row.domain_last_visit = dStats?.last_visit || null;
  row.domain_unique_urls = dStats?.unique_urls?.size || 0;
  row.apex_domain_count = aStats?.count || 0;
  row.apex_domain_unique_urls = aStats?.unique_urls?.size || 0;
  row.apex_domain_unique_subdomains = aStats?.unique_subdomains?.size || 0;
  row.referrer_count = row.referrer ? referrerStats?.get(row.referrer) || 0 : 0;

  return row;
};
