import Database from 'better-sqlite3';

export function prepareFromExec(exec) {
  return (query) => {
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

export function sqlJsFromFile(filePath) {
  const db = new Database(filePath, { readonly: true, fileMustExist: true });
  const exec = (sql) => {
    const rows = db.prepare(sql).all();
    if (!rows.length) return [];
    const columns = Object.keys(rows[0]);
    return [
      {
        columns,
        values: rows.map((row) =>
          columns.map((column) => {
            const value = row[column];
            return typeof value === 'bigint' ? Number(value) : value;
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
