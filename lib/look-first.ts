import { extensionRisk, RISK_LABEL } from './extension-risk';
import { fileKind } from './file-types';
import type { HistoryIndex, IndexEntry } from './history-index';
import type { QueryField } from './query';
import { TIME_FLAG_INFO, type TimeFlagKind, type TimeFlagSummary } from './time-sanity';
import type { HistoryRow } from './types';

// "Look at first": the few things in a file an analyst would want to open before anything else.
// Each finding says how serious it is, what it found, and how to show the rows behind it. All of
// it is read from the column index and the few Extension rows, in the browser, so nothing is stored.

export type Severity = 'high' | 'review';

// How to show the rows behind a finding. Plain data, so it can cross from the worker to the page.
export interface Jump {
  type?: string;
  clause?: { field: QueryField; value: string };
  odd?: string;
  ioc?: boolean;
  src?: string;
}

export interface Finding {
  key: string;
  severity: Severity;
  group: 'ioc' | 'extension' | 'download' | 'time' | 'source';
  // "2 extensions can read every site you visit"; the count is shown beside it, not inside.
  label: string;
  count: number;
  detail?: string;
  jump: Jump;
}

export const MAX_ITEMS_PER_GROUP = 4;
const MAX_EXTENSION_ROWS = 2000;

const IPV4 = /^\d{1,3}(\.\d{1,3}){3}$/;

export function isIpHost(host?: string) {
  const value = String(host || '').replace(/^\[|\]$/g, '');
  return IPV4.test(value) || (value.includes(':') && /^[0-9a-f:]+$/i.test(value));
}

// "invoice.pdf.exe": a file that runs but is named to look like a document, picture or archive.
const LOOKS_SAFE = new Set(['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'txt', 'rtf', 'jpg', 'jpeg', 'png', 'gif', 'zip', 'mp3', 'mp4']);

export function disguisedName(name: string) {
  const parts = name.split(/[/\\]/).pop()?.toLowerCase().split('.') || [];
  if (parts.length < 3) return false;
  const last = parts[parts.length - 1];
  const before = parts[parts.length - 2];
  return Boolean(fileKind(last)?.runs) && LOOKS_SAFE.has(before);
}

function downloadName(entry: IndexEntry) {
  return entry.fileName || entry.title || entry.filePath || entry.url || 'Download';
}

function extensionOf(entry: IndexEntry) {
  const name = entry.fileName || entry.filePath || '';
  const dot = name.lastIndexOf('.');
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : '';
}

const downloadJump = (name: string): Jump => ({ type: 'Download', clause: { field: 'title', value: name } });

function names(list: string[]) {
  const shown = list.slice(0, 3).join(', ');
  return list.length > 3 ? `${shown} and ${list.length - 3} more` : shown;
}

// Walks the Download rows once. Newest first, so the names shown are the latest.
export function downloadFindings(index: HistoryIndex): Finding[] {
  const code = index.meta.types.indexOf('Download');
  if (code < 0) return [];
  const { type, entry } = index.columns;
  const disguised: string[] = [];
  const fromIp: string[] = [];
  const insecure: string[] = [];
  let runnable = 0;
  const seen = new Set<string>();
  for (let i = type.length - 1; i >= 0; i -= 1) {
    if (type[i] !== code) continue;
    const item = index.entries[entry[i]];
    const runs = Boolean(fileKind(extensionOf(item))?.runs);
    if (runs) runnable += 1;
    const name = downloadName(item);
    if (seen.has(`${entry[i]}`)) continue;
    seen.add(`${entry[i]}`);
    if (disguisedName(name)) disguised.push(name);
    if (runs && isIpHost(item.domain)) fromIp.push(name);
    if (runs && /^http:\/\//i.test(item.url || '')) insecure.push(name);
  }
  const out: Finding[] = [];
  if (disguised.length) {
    out.push({
      key: 'download-disguised',
      severity: 'high',
      group: 'download',
      label: disguised.length === 1 ? 'download is a program named like a document' : 'downloads are programs named like documents',
      count: disguised.length,
      detail: names(disguised),
      jump: disguised.length === 1 ? downloadJump(disguised[0]) : { type: 'Download' },
    });
  }
  if (fromIp.length) {
    out.push({
      key: 'download-ip',
      severity: 'high',
      group: 'download',
      label: fromIp.length === 1 ? 'program was downloaded from a bare IP address' : 'programs were downloaded from bare IP addresses',
      count: fromIp.length,
      detail: names(fromIp),
      jump: fromIp.length === 1 ? downloadJump(fromIp[0]) : { type: 'Download' },
    });
  }
  if (insecure.length) {
    out.push({
      key: 'download-http',
      severity: 'review',
      group: 'download',
      label: insecure.length === 1 ? 'program was downloaded over plain HTTP' : 'programs were downloaded over plain HTTP',
      count: insecure.length,
      detail: names(insecure),
      jump: insecure.length === 1 ? downloadJump(insecure[0]) : { type: 'Download' },
    });
  }
  if (runnable) {
    out.push({
      key: 'download-runs',
      severity: 'review',
      group: 'download',
      label: runnable === 1 ? 'download can run code' : 'downloads can run code',
      count: runnable,
      jump: { type: 'Download' },
    });
  }
  return out;
}

// Positions of Extension rows' ids, so the worker can read just those rows.
export function extensionIds(index: HistoryIndex): number[] {
  const code = index.meta.types.indexOf('Extension');
  if (code < 0) return [];
  const ids: number[] = [];
  const { type, ids: rowIds } = index.columns;
  for (let i = 0; i < type.length && ids.length < MAX_EXTENSION_ROWS; i += 1) {
    if (type[i] === code) ids.push(rowIds[i]);
  }
  return ids;
}

export function extensionFindings(rows: (Partial<HistoryRow> | undefined)[]): Finding[] {
  const risky = rows.flatMap((row) => {
    const risk = extensionRisk(row);
    const name = row?.title || row?.eventEntity;
    return risk && name ? [{ name, risk }] : [];
  });
  risky.sort((a, b) => Number(b.risk.level === 'high') - Number(a.risk.level === 'high') || a.name.localeCompare(b.name));
  const out: Finding[] = risky.slice(0, MAX_ITEMS_PER_GROUP).map(({ name, risk }) => {
    const top = risk.reasons.find((reason) => reason.level === risk.level) || risk.reasons[0];
    return {
      key: `extension-${name}`,
      severity: risk.level === 'high' ? 'high' : 'review',
      group: 'extension',
      label: `${name}: ${RISK_LABEL[risk.level].toLowerCase()} extension`,
      count: 1,
      detail: top.text + (risk.reasons.length > 1 ? ` (+${risk.reasons.length - 1} more)` : ''),
      jump: { type: 'Extension', clause: { field: 'title', value: name } },
    };
  });
  if (risky.length > out.length) {
    out.push({
      key: 'extension-more',
      severity: 'review',
      group: 'extension',
      label: 'extensions have risky permissions',
      count: risky.length,
      jump: { type: 'Extension' },
    });
  }
  return out;
}

// Tampering is what a changed time looks like: a format that differs from its neighbours, or a
// site time after the visit. The other warnings are as often a wrong clock as a changed record.
const TAMPER_KINDS: TimeFlagKind[] = ['format', 'server'];

export function timeFindings(summary: TimeFlagSummary | null): Finding[] {
  if (!summary?.flagged) return [];
  return summary.kinds.map(({ kind, count }) => ({
    key: `time-${kind}`,
    severity: TAMPER_KINDS.includes(kind) ? 'high' : 'review',
    group: 'time' as const,
    label: count === 1 ? `row: ${TIME_FLAG_INFO[kind].label.toLowerCase()}` : `rows: ${TIME_FLAG_INFO[kind].label.toLowerCase()}`,
    count,
    detail: TIME_FLAG_INFO[kind].detail,
    jump: { odd: kind },
  }));
}

const GROUP_ORDER: Finding['group'][] = ['ioc', 'extension', 'download', 'time', 'source'];

// High before review; inside a level, indicators first, then extensions, downloads, times.
export function rankFindings(findings: Finding[]) {
  return [...findings].sort(
    (a, b) =>
      Number(b.severity === 'high') - Number(a.severity === 'high') ||
      GROUP_ORDER.indexOf(a.group) - GROUP_ORDER.indexOf(b.group),
  );
}
