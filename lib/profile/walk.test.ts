import { describe, it, expect } from 'vitest';
import { zipSync } from 'fflate';
import { detectProfiles } from './detect';
import { entriesFromFileList, entriesFromFiles, filesFromDrop, pathOf, withPath } from './walk';
import { entriesFromZip, isZipHeader } from './zip';

interface FakeEntry {
  isFile: boolean;
  isDirectory: boolean;
  name: string;
  file?: (ok: (file: File) => void) => void;
  createReader?: () => { readEntries: (ok: (entries: FakeEntry[]) => void) => void };
}

const file = (name: string): FakeEntry => ({ isFile: true, isDirectory: false, name, file: (ok) => ok(new File(['x'], name)) });
const folder = (name: string, children: FakeEntry[], visited?: string[]): FakeEntry => ({
  isFile: false,
  isDirectory: true,
  name,
  createReader: () => {
    let done = false;
    visited?.push(name);
    return {
      readEntries: (ok) => {
        const batch = done ? [] : children;
        done = true;
        ok(batch);
      },
    };
  },
});

const transfer = (entries: FakeEntry[]) =>
  ({
    items: entries.map((entry) => ({ kind: 'file', webkitGetAsEntry: () => entry })),
    files: [],
  }) as unknown as DataTransfer;

describe('filesFromDrop', () => {
  it('reads a dropped profile folder and never opens a cache folder', async () => {
    const visited: string[] = [];
    const dropped = await filesFromDrop(
      transfer([
        folder('User Data', [
          folder('Default', [file('History'), file('Bookmarks'), file('data_0'), folder('Cache', [file('f_1')], visited), folder('Network', [file('Cookies')], visited)], visited),
        ], visited),
      ]),
    );
    expect(dropped.folder).toBe(true);
    expect(visited).not.toContain('Cache');
    const profiles = detectProfiles(dropped.files.map((f) => ({ path: pathOf(f), file: f })));
    expect(profiles).toHaveLength(1);
    expect(profiles[0].sources.map((source) => source.name)).toEqual(['History', 'Bookmarks', 'Network/Cookies']);
  });

  it('passes plain files through without marking them as a folder', async () => {
    const plain = new File(['x'], 'History');
    const dropped = await filesFromDrop({ items: [{ kind: 'file', webkitGetAsEntry: () => file('History') }], files: [plain] } as unknown as DataTransfer);
    expect(dropped).toEqual({ files: [plain], folder: false });
  });

  it('reports a folder with nothing recognised as an empty folder drop', async () => {
    const dropped = await filesFromDrop(transfer([folder('Documents', [file('notes.txt')])]));
    expect(dropped).toEqual({ files: [], folder: true });
  });
});

describe('folder input lists', () => {
  it('keeps only artifact files from a webkitdirectory list', () => {
    const list = ['Default/History', 'Default/Cache/data_0', 'Default/Bookmarks'].map((path) => {
      const item = new File(['x'], path.split('/').pop()!);
      Object.defineProperty(item, 'webkitRelativePath', { value: path });
      return item;
    });
    expect(entriesFromFileList(list).map((entry) => entry.path)).toEqual(['Default/History', 'Default/Bookmarks']);
  });

  it('keeps loose files with known names and files that carry a folder path', () => {
    const loose = new File(['x'], 'History');
    const renamed = new File(['x'], 'chrome-history.db');
    const nested = withPath(new File(['x'], 'notes.txt'), 'Docs/notes.txt');
    expect(entriesFromFiles([loose, renamed, nested]).map((entry) => entry.path)).toEqual(['History', 'Docs/notes.txt']);
  });
});

describe('zip', () => {
  it('extracts only artifact files and skips caches and macOS metadata', async () => {
    const archive = zipSync({
      'Default/History': new Uint8Array([1]),
      'Default/Bookmarks': new Uint8Array([2]),
      'Default/Cache/Cache_Data/f_000001': new Uint8Array([3]),
      'Default/Service Worker/CacheStorage/Cookies': new Uint8Array([4]),
      '__MACOSX/Default/._History': new Uint8Array([5]),
    });
    expect(isZipHeader(archive)).toBe(true);
    const entries = await entriesFromZip(new File([archive as BlobPart], 'profile.zip'));
    expect(entries.map((entry) => entry.path).sort()).toEqual(['Default/Bookmarks', 'Default/History']);
    expect(await entries[0].file.arrayBuffer()).toBeInstanceOf(ArrayBuffer);
  });

  it('does not take a saved session for a zip', () => {
    expect(isZipHeader(new Uint8Array([0x1f, 0x8b, 8, 0]))).toBe(false);
  });
});
