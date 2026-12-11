import { describe, it, expect } from 'vitest';
import { fileKind } from './file-types';

describe('fileKind', () => {
  it('names the kind and marks types that run code', () => {
    expect(fileKind('exe')).toEqual({ label: 'Executable', runs: true });
    expect(fileKind('PS1')).toEqual({ label: 'Script', runs: true });
    expect(fileKind('zip')).toEqual({ label: 'Archive', runs: false });
    expect(fileKind('pdf')).toEqual({ label: 'Document', runs: false });
  });

  it('labels unknown extensions and returns null when there is none', () => {
    expect(fileKind('xyz')).toEqual({ label: 'Other', runs: false });
    expect(fileKind('')).toBeNull();
    expect(fileKind(undefined)).toBeNull();
  });
});
