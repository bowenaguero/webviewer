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
