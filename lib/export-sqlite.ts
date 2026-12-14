import { EXPORT_COLUMNS, flattenRecord, type ExportRecord } from './export';
import type { HistoryRow } from './types';

interface Statement {
  run(values: unknown[]): void;
  free(): void;
}

interface SqlDatabase {
  run(sql: string): void;
  prepare(sql: string): Statement;
  export(): Uint8Array;
  close(): void;
}

interface SqlJs {
  Database: new () => SqlDatabase;
}

type InitSqlJs = (options: { locateFile: () => string }) => Promise<SqlJs>;

let loading: Promise<SqlJs> | null = null;

// sql.js ships as a plain script in /public, the same copy the import worker loads.
function loadSqlJs(): Promise<SqlJs> {
  loading ??= new Promise<SqlJs>((resolve, reject) => {
    const init = () => (window as unknown as { initSqlJs?: InitSqlJs }).initSqlJs;
    const start = () => {
      const initSqlJs = init();
      if (!initSqlJs) return reject(new Error('sql.js did not load'));
      initSqlJs({ locateFile: () => `${window.location.origin}/sql-wasm.wasm` }).then(resolve, reject);
    };
    if (init()) return start();
    const script = document.createElement('script');
    script.src = '/sql-wasm.js';
    script.onload = start;
    script.onerror = () => reject(new Error('Could not load sql.js'));
    document.head.appendChild(script);
  }).catch((error) => {
    loading = null;
    throw error;
  });
  return loading;
}

const SCHEMA = `CREATE TABLE history (
  id INTEGER PRIMARY KEY,
  time TEXT NOT NULL,
  time_ms REAL,
  type TEXT,
  url TEXT,
  title TEXT,
  host TEXT,
  apex TEXT,
  referrer TEXT,
  fileName TEXT,
  filePath TEXT,
  browser TEXT,
  visit_id INTEGER,
  from_visit INTEGER,
  flags TEXT,
  pinned INTEGER NOT NULL DEFAULT 0,
  tags TEXT,
  note TEXT,
  chain TEXT
);
CREATE INDEX history_time ON history(time_ms);
CREATE INDEX history_url ON history(url);
CREATE INDEX history_host ON history(host);`;

// One row per event, with the same fields as the CSV plus the raw time and visit ids.
// Lists are joined with "; " (chain with " > ") so they stay searchable with LIKE.
export async function recordsToSqlite(records: ExportRecord[], rows: HistoryRow[]): Promise<Uint8Array> {
  const SQL = await loadSqlJs();
  const db = new SQL.Database();
  try {
    db.run(SCHEMA);
    db.run('BEGIN');
    const columns = ['time_ms', 'visit_id', 'from_visit', ...EXPORT_COLUMNS];
    const insert = db.prepare(
      `INSERT INTO history (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`,
    );
    try {
      records.forEach((record, i) => {
        const row = rows[i];
        const flat = flattenRecord(record);
        insert.run([
          row.visitTime ?? null,
          row.visitId ?? null,
          row.fromVisit ?? null,
          ...EXPORT_COLUMNS.map((name) => (name === 'pinned' ? Number(record.pinned) : flat[name])),
        ]);
      });
    } finally {
      insert.free();
    }
    db.run('COMMIT');
    return db.export();
  } finally {
    db.close();
  }
}
