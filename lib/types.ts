export type EventType =
  | 'Visit'
  | 'Download'
  | 'Autofill'
  | 'Bookmark'
  | 'Keyword'
  | 'Search'
  | 'Login'
  | 'Cookie'
  | 'Form'
  | 'Extension'
  | 'Setting';

export type BrowserKind = 'chrome' | 'firefox' | 'safari' | 'edge' | 'opera' | 'brave' | 'vivaldi';

export type TimeZoneMode = 'utc' | 'local';

export type Density = 'compact' | 'comfortable';

export interface HistoryRow {
  id?: number;
  visitId?: number;
  visitTime: number;
  eventType: EventType;
  eventEntity?: string;
  eventEntityType?: string;
  browser?: string;
  url?: string;
  title?: string;
  domain?: string;
  apexDomain?: string;
  referrer?: string;
  fromVisit?: number;
  // How visitTime was stored in the file: 1 Chrome, 2 Firefox, 3 Safari, 4 other.
  timeFormat?: number;
  // Set on a page of results when a timestamp check flagged the row. See time-sanity.
  timeFlags?: number;
  // Which profile the row came from (a code into the summary profiles). Stored on rows of every profile after the first, and set on every row of a page of results.
  profile?: number;
  transition?: string;
  fileName?: string;
  filePath?: string;
  fileHash?: string;
  ext?: string;
  additionalFields?: Record<string, unknown>;
  url_count?: number;
  domain_count?: number;
  domain_first_visit?: number | null;
  domain_last_visit?: number | null;
  domain_unique_urls?: number;
  apex_domain_count?: number;
  apex_domain_unique_urls?: number;
  apex_domain_unique_subdomains?: number;
  referrer_count?: number;
}

export type LooseRow = Omit<Partial<HistoryRow>, 'eventType'> & { eventType?: string };

// Searches are visits to a results page, so they share a visit's path and details.
export const isVisitLike = (type?: string) => type === 'Visit' || type === 'Search';
