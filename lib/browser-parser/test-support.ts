import Database from 'better-sqlite3';

import type { SqlDatabase, SqlExecResult, SqlStatement, SqlValue } from './types';

export function prepareFromExec(exec: SqlDatabase['exec']) {
  return (query: string): SqlStatement => {
    const result = exec(query)[0];
    const values = result?.values || [];
    let position = -1;
    return {
      getColumnNames: () => result?.columns || [],
      step: () => {
        position += 1;
        return position < values.length;
      },
      get: () => values[position],
      free() {},
    };
  };
}

export function sqlJsFromFile(filePath: string): SqlDatabase & { close(): void } {
  const db = new Database(filePath, { readonly: true, fileMustExist: true });
  const exec = (sql: string): SqlExecResult[] => {
    const rows = db.prepare(sql).all() as Record<string, unknown>[];
    if (!rows.length) return [];
    const columns = Object.keys(rows[0]);
    return [
      {
        columns,
        values: rows.map((row) =>
          columns.map((column) => {
            const value = row[column];
            return (typeof value === 'bigint' ? Number(value) : value) as SqlValue;
          }),
        ),
      },
    ];
  };
  return {
    exec,
    prepare: prepareFromExec(exec),
    close() {
      db.close();
    },
  };
}
