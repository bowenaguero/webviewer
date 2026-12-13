import { formatTimestamp } from './time';
import type { HistoryRow, TimeZoneMode } from './types';

const COLUMNS: [string, (row: HistoryRow, zone: TimeZoneMode) => string][] = [
  ['time', (row, zone) => formatTimestamp(row.visitTime, zone)],
  ['type', (row) => row.eventType || ''],
  ['url', (row) => row.url || ''],
  ['title', (row) => row.title || row.fileName || ''],
  ['host', (row) => row.domain || ''],
  ['apex', (row) => row.apexDomain || ''],
  ['referrer', (row) => row.referrer || ''],
  ['fileName', (row) => row.fileName || ''],
  ['filePath', (row) => row.filePath || ''],
  ['browser', (row) => row.browser || ''],
];

const FORMULA_PREFIX = /^[=+\-@\t\r]/;

function csvCell(value: unknown) {
  const raw = String(value ?? '');
  const text = FORMULA_PREFIX.test(raw) ? `'${raw}` : raw;
  if (/[",\r\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

export function historyToRecords(rows: HistoryRow[], zone: TimeZoneMode = 'utc') {
  return rows.map((row) => Object.fromEntries(COLUMNS.map(([name, get]) => [name, get(row, zone)])));
}

export function historyToCsv(rows: HistoryRow[], zone: TimeZoneMode = 'utc') {
  const lines = [COLUMNS.map(([name]) => name).join(',')];
  for (const record of historyToRecords(rows, zone)) {
    lines.push(COLUMNS.map(([name]) => csvCell(record[name])).join(','));
  }
  return `${lines.join('\n')}\n`;
}

export function historyToJson(rows: HistoryRow[], zone: TimeZoneMode = 'utc') {
  return JSON.stringify(historyToRecords(rows, zone), null, 2);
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
