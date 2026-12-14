import type { Annotation } from './annotations';
import { formatTimestamp } from './time';
import { timeFlagLabels } from './time-sanity';
import type { HistoryRow, TimeZoneMode } from './types';

export interface ExportExtras {
  // Notes made on the row, if any.
  annotation?: Pick<Annotation, 'pinned' | 'tags' | 'note'>;
  // Page URLs the visit came through, oldest first, ending at this row.
  chain?: string[];
}

export interface ExportRecord {
  time: string;
  type: string;
  url: string;
  title: string;
  host: string;
  apex: string;
  referrer: string;
  fileName: string;
  filePath: string;
  browser: string;
  flags: string[];
  pinned: boolean;
  tags: string[];
  note: string;
  chain: string[];
}

export type ExportLookup = (row: HistoryRow) => ExportExtras;

// Flat column order shared by CSV, XLSX and SQLite. JSON keeps lists as arrays.
export const EXPORT_COLUMNS = [
  'time', 'type', 'url', 'title', 'host', 'apex', 'referrer', 'fileName', 'filePath', 'browser',
  'flags', 'pinned', 'tags', 'note', 'chain',
] as const satisfies readonly (keyof ExportRecord)[];

export const LIST_SEPARATOR = '; ';
export const CHAIN_SEPARATOR = ' > ';

const FORMULA_PREFIX = /^[=+\-@\t\r]/;

function csvCell(value: unknown) {
  const raw = String(value ?? '');
  const text = FORMULA_PREFIX.test(raw) ? `'${raw}` : raw;
  if (/[",\r\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

export function flattenRecord(record: ExportRecord): Record<(typeof EXPORT_COLUMNS)[number], string> {
  return {
    ...record,
    flags: record.flags.join(LIST_SEPARATOR),
    pinned: record.pinned ? 'yes' : '',
    tags: record.tags.join(LIST_SEPARATOR),
    chain: record.chain.join(CHAIN_SEPARATOR),
  };
}

export function historyToRecords(
  rows: HistoryRow[],
  zone: TimeZoneMode = 'utc',
  lookup: ExportLookup = () => ({}),
): ExportRecord[] {
  return rows.map((row) => {
    const { annotation, chain } = lookup(row);
    return {
      time: formatTimestamp(row.visitTime, zone),
      type: row.eventType || '',
      url: row.url || '',
      title: row.title || row.fileName || '',
      host: row.domain || '',
      apex: row.apexDomain || '',
      referrer: row.referrer || '',
      fileName: row.fileName || '',
      filePath: row.filePath || '',
      browser: row.browser || '',
      flags: row.timeFlags ? timeFlagLabels(row.timeFlags) : [],
      pinned: Boolean(annotation?.pinned),
      tags: annotation?.tags ?? [],
      note: annotation?.note ?? '',
      chain: chain ?? [],
    };
  });
}

export function historyToCsv(rows: HistoryRow[], zone: TimeZoneMode = 'utc', lookup?: ExportLookup) {
  const lines: string[] = [EXPORT_COLUMNS.join(',')];
  for (const record of historyToRecords(rows, zone, lookup)) {
    const flat = flattenRecord(record);
    lines.push(EXPORT_COLUMNS.map((name) => csvCell(flat[name])).join(','));
  }
  return `${lines.join('\n')}\n`;
}

export function historyToJson(rows: HistoryRow[], zone: TimeZoneMode = 'utc', lookup?: ExportLookup) {
  return JSON.stringify(historyToRecords(rows, zone, lookup), null, 2);
}

export function downloadTextFile(filename: string, contents: string, type: string) {
  downloadBlob(filename, new Blob([contents], { type }));
}

export function downloadBlob(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
