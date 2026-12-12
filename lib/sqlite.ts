const SQLITE_MAGIC = 'SQLite format 3';

export function isSqliteHeader(bytes: ArrayBuffer | Uint8Array) {
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const header = new TextDecoder().decode(view.slice(0, SQLITE_MAGIC.length));
  return header === SQLITE_MAGIC;
}

export function isJsonHeader(bytes: ArrayBuffer | Uint8Array) {
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const text = new TextDecoder().decode(view.slice(0, 16)).replace(/^\uFEFF/, '').trimStart();
  return text.startsWith('{') || text.startsWith('[');
}
