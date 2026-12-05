import { formatTimestamp } from './time';

const COLUMNS = [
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

function csvCell(value) {
  const text = String(value ?? '');
  if (/[",\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

export function historyToRecords(rows, zone = 'utc') {
  return rows.map((row) => Object.fromEntries(COLUMNS.map(([name, get]) => [name, get(row, zone)])));
}

export function historyToCsv(rows, zone = 'utc') {
  const lines = [COLUMNS.map(([name]) => name).join(',')];
  for (const record of historyToRecords(rows, zone)) {
    lines.push(COLUMNS.map(([name]) => csvCell(record[name])).join(','));
  }
  return `${lines.join('\n')}\n`;
}

export function historyToJson(rows, zone = 'utc') {
  return JSON.stringify(historyToRecords(rows, zone), null, 2);
}

export function downloadTextFile(filename, contents, type) {
  const blob = new Blob([contents], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
