import { describe, expect, it } from 'vitest';
import {
  compactCount,
  defaultSessionName,
  hasRoomFor,
  savedWhen,
  sessionFileSlug,
} from './saved-sessions';

describe('saved sessions helpers', () => {
  it('names a session after its file and the day', () => {
    const name = defaultSessionName('History', new Date(2026, 11, 9));
    expect(name.startsWith('History · ')).toBe(true);
    expect(defaultSessionName(null, new Date()).startsWith('Investigation · ')).toBe(true);
  });

  it('makes a safe file slug', () => {
    expect(sessionFileSlug('Case #12: Evil.example!')).toBe('case-12-evil-example');
    expect(sessionFileSlug('???')).toBe('investigation');
  });

  it('describes when a session was saved', () => {
    const now = new Date(2026, 11, 12, 15, 0);
    expect(savedWhen(new Date(2026, 11, 12, 9, 5).getTime(), now)).toMatch(/^Today /);
    expect(savedWhen(new Date(2026, 11, 11, 23, 0).getTime(), now)).toMatch(/^Yesterday /);
    expect(savedWhen(new Date(2026, 10, 2).getTime(), now)).not.toMatch(/Today|Yesterday/);
  });

  it('checks for room with headroom, and trusts an unknown quota', () => {
    const mb = 1024 * 1024;
    expect(hasRoomFor({ known: false, free: 0, quota: 0 }, 10 * mb)).toBe(true);
    expect(hasRoomFor({ known: true, free: 100 * mb, quota: 500 * mb }, 40 * mb)).toBe(true);
    expect(hasRoomFor({ known: true, free: 100 * mb, quota: 500 * mb }, 60 * mb)).toBe(false);
  });

  it('shortens big counts', () => {
    expect(compactCount(506229)).toMatch(/506/);
  });
});
