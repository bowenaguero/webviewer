import { findAnnotation, loadStoredAnnotations } from './annotations-store';
import { buildDownloadOrigin, buildVisitPath } from './chains';
import { findVisit, getVisit } from './chain-queries';
import {
  downloadBlob,
  downloadTextFile,
  historyToCsv,
  historyToJson,
  historyToRecords,
  type ExportLookup,
} from './export';
import { recordsToSqlite } from './export-sqlite';
import { recordsToXlsx } from './export-xlsx';
import { criteriaFromLocation, queryHistory } from './history-client';
import { isVisitLike, type HistoryRow, type TimeZoneMode } from './types';

export type ExportKind = 'csv' | 'json' | 'xlsx' | 'sqlite';

const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

// How each visit was reached, as page URLs from the first page to the row itself.
// Parents inside the export are found in memory; the rest come from the stored history.
async function resolveChains(rows: HistoryRow[]) {
  const key = (profile: number, visitId: number) => `${profile}:${visitId}`;
  const loaded = new Map<string, HistoryRow>();
  for (const row of rows) {
    if (row.visitId != null && isVisitLike(row.eventType)) loaded.set(key(row.profile ?? 0, row.visitId), row);
  }
  const fetched = new Map<string, HistoryRow | null>();
  const lookupFor = (profile: number) => async (visitId: number) => {
    const at = key(profile, visitId);
    const known = loaded.get(at);
    if (known) return known;
    if (!fetched.has(at)) fetched.set(at, (await getVisit(visitId, profile)) ?? null);
    return fetched.get(at);
  };

  const urls = (path: HistoryRow[]) => path.map((step) => step.url || step.title || '').filter(Boolean);
  const chains = new Map<HistoryRow, string[]>();
  for (const row of rows) {
    if (isVisitLike(row.eventType) && row.fromVisit) {
      chains.set(row, urls(await buildVisitPath(row, lookupFor(row.profile ?? 0))));
    } else if (row.eventType === 'Download') {
      const { path } = await buildDownloadOrigin(row, {
        getVisit: lookupFor(row.profile ?? 0),
        findVisit: (url, before) => findVisit(url, before, row.profile ?? 0),
      });
      if (path.length) chains.set(row, [...urls(path), row.url || row.fileName || ''].filter(Boolean));
    }
  }
  return chains;
}

export async function buildExportLookup(rows: HistoryRow[]): Promise<ExportLookup> {
  await loadStoredAnnotations();
  const chains = await resolveChains(rows);
  return (row) => ({ annotation: findAnnotation(row), chain: chains.get(row) });
}

export async function exportHistory(kind: ExportKind, zone: TimeZoneMode) {
  const { rows } = await queryHistory<{ rows: HistoryRow[] }>(criteriaFromLocation('all'));
  const lookup = await buildExportLookup(rows);
  const stamp = new Date().toISOString().slice(0, 10);
  const name = `history-${stamp}`;

  if (kind === 'csv') return downloadTextFile(`${name}.csv`, historyToCsv(rows, zone, lookup), 'text/csv');
  if (kind === 'json') return downloadTextFile(`${name}.json`, historyToJson(rows, zone, lookup), 'application/json');

  const records = historyToRecords(rows, zone, lookup);
  if (kind === 'xlsx') {
    return downloadBlob(`${name}.xlsx`, new Blob([recordsToXlsx(records) as BlobPart], { type: XLSX_TYPE }));
  }
  const bytes = await recordsToSqlite(records, rows);
  downloadBlob(`${name}.sqlite`, new Blob([bytes as BlobPart], { type: 'application/vnd.sqlite3' }));
}
