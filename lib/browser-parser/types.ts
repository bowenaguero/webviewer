export type SqlValue = string | number | Uint8Array | null;

export interface SqlStatement {
  getColumnNames(): string[];
  step(): boolean;
  get(): SqlValue[];
  free(): void;
}

export interface SqlExecResult {
  columns: string[];
  values: SqlValue[][];
}

export interface ExecSource {
  exec(sql: string): Pick<SqlExecResult, 'values'>[];
}

export interface SqlDatabase {
  exec(sql: string): SqlExecResult[];
  prepare(sql: string): SqlStatement;
}

export interface ParseOptions {
  browser?: string;
}
