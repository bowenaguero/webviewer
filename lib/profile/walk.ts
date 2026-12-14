// Reads a chosen folder without opening anything outside the artifact list.
// Four ways in: a directory handle (File System Access API), a dropped folder,
// a <input webkitdirectory> file list, and a zip of a profile folder.

import { isCandidateName, isSkippedDir, MAX_DEPTH, MAX_VISITED, type ProfileEntry } from './detect';

type PathedFile = File & { path?: string };

interface DirectoryHandle {
  name: string;
  values(): AsyncIterable<FileHandle | DirectoryHandle>;
}
interface FileHandle {
  kind: 'file';
  name: string;
  getFile(): Promise<File>;
}
type Handle = FileHandle | (DirectoryHandle & { kind: 'directory' });

export function pathOf(file: File) {
  const { path } = file as PathedFile;
  return path || file.webkitRelativePath || file.name;
}

export function withPath(file: File, path: string): File {
  Object.defineProperty(file, 'path', { value: path, configurable: true });
  return file;
}

export function canPickDirectory() {
  return typeof window !== 'undefined' && typeof (window as { showDirectoryPicker?: unknown }).showDirectoryPicker === 'function';
}

export function isPickAborted(error: unknown) {
  return error instanceof DOMException && error.name === 'AbortError';
}

export async function pickDirectory(): Promise<ProfileEntry[]> {
  const picker = (window as unknown as { showDirectoryPicker(options?: object): Promise<DirectoryHandle> }).showDirectoryPicker;
  const root = await picker.call(window, { id: 'backtrack-profile', mode: 'read' });
  const entries: ProfileEntry[] = [];
  const budget = { left: MAX_VISITED };
  await walkHandle(root as DirectoryHandle & { kind: 'directory' }, root.name, 0, entries, budget);
  return entries;
}

// Firefox and Safari have no directory picker. A webkitdirectory input lists every
// file below the folder; the caller filters them straight away.
export function pickWithInput(): Promise<File[]> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.webkitdirectory = true;
    input.onchange = () => resolve(Array.from(input.files ?? []));
    input.oncancel = () => resolve([]);
    input.click();
  });
}

async function walkHandle(
  dir: DirectoryHandle,
  path: string,
  depth: number,
  out: ProfileEntry[],
  budget: { left: number },
) {
  for await (const child of dir.values() as AsyncIterable<Handle>) {
    if (budget.left-- <= 0) return;
    if (child.kind === 'file') {
      if (isCandidateName(child.name)) out.push({ path: `${path}/${child.name}`, file: await child.getFile() });
    } else if (depth < MAX_DEPTH && !isSkippedDir(child.name)) {
      await walkHandle(child, `${path}/${child.name}`, depth + 1, out, budget);
    }
  }
}

interface FsEntry {
  isFile: boolean;
  isDirectory: boolean;
  name: string;
  file?(ok: (file: File) => void, fail: (error: unknown) => void): void;
  createReader?(): { readEntries(ok: (entries: FsEntry[]) => void, fail: (error: unknown) => void): void };
}

const readAll = (entry: FsEntry) =>
  new Promise<FsEntry[]>((resolve, reject) => {
    const reader = entry.createReader!();
    const all: FsEntry[] = [];
    const next = () =>
      reader.readEntries((batch) => {
        if (!batch.length) resolve(all);
        else {
          all.push(...batch);
          next();
        }
      }, reject);
    next();
  });

const fileOf = (entry: FsEntry) => new Promise<File>((resolve, reject) => entry.file!(resolve, reject));

async function walkEntry(entry: FsEntry, path: string, depth: number, out: File[], budget: { left: number }) {
  if (budget.left-- <= 0) return;
  if (entry.isFile) {
    if (isCandidateName(entry.name)) out.push(withPath(await fileOf(entry), path));
    return;
  }
  if (depth > MAX_DEPTH || (depth > 0 && isSkippedDir(entry.name))) return;
  for (const child of await readAll(entry)) await walkEntry(child, `${path}/${child.name}`, depth + 1, out, budget);
}

export interface Dropped {
  files: File[];
  /** True when a folder was dropped, even if nothing in it was recognised. */
  folder: boolean;
}

// Called for the drop event only. Entries must be taken before the first await.
export async function filesFromDrop(transfer: DataTransfer): Promise<Dropped> {
  const items = Array.from(transfer.items || []);
  const entries = items.map((item) => (item.kind === 'file' ? ((item as unknown as { webkitGetAsEntry?(): FsEntry | null }).webkitGetAsEntry?.() ?? null) : null));
  const plain = Array.from(transfer.files || []);
  if (!entries.some((entry) => entry?.isDirectory)) return { files: plain, folder: false };

  const files: File[] = [];
  const budget = { left: MAX_VISITED };
  for (const entry of entries) {
    if (!entry) continue;
    if (entry.isDirectory) await walkEntry(entry, entry.name, 0, files, budget);
    else files.push(await fileOf(entry));
  }
  return { files, folder: true };
}

// A webkitdirectory input lists every file below the folder, so filter at once.
export function entriesFromFileList(list: FileList | File[]): ProfileEntry[] {
  return Array.from(list)
    .filter((file) => isCandidateName(file.name))
    .map((file) => ({ path: pathOf(file), file }));
}

export function entriesFromFiles(files: File[]): ProfileEntry[] {
  return files.filter((file) => isCandidateName(file.name) || pathOf(file).includes('/')).map((file) => ({ path: pathOf(file), file }));
}
