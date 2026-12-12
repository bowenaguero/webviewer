export type EventType =
  | 'Visit'
  | 'Download'
  | 'Autofill'
  | 'Bookmark'
  | 'Keyword'
  | 'Login'
  | 'Cookie'
  | 'Form'
  | 'Extension';

export type BrowserKind = 'chrome' | 'firefox' | 'safari' | 'edge' | 'opera' | 'brave' | 'vivaldi';

export type TimeZoneMode = 'utc' | 'local';

export type Density = 'compact' | 'comfortable';

export interface HistoryRow {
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
  transition?: string;
  fileName?: string;
  filePath?: string;
  fileHash?: string;
  ext?: string;
  additionalFields?: Record<string, unknown>;
}
