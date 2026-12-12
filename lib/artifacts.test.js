import { describe, it, expect } from 'vitest';
import { artifactFields, isArtifact, rowTarget, rowTitle } from './artifacts';

describe('artifactFields', () => {
  it('labels cookie flags and skips empty values', () => {
    const fields = artifactFields({
      eventType: 'Cookie',
      additionalFields: { secure: 1, httpOnly: 0, persistent: 1, sameSite: 'Lax', expires: null, lastAccessed: '2026-01-10 05:00:00' },
    });
    expect(fields.map((field) => [field.label, field.value])).toEqual([
      ['Last used (UTC)', '2026-01-10 05:00:00'],
      ['SameSite', 'Lax'],
      ['Persistent', 'Yes'],
      ['Secure', 'Yes'],
      ['HttpOnly', 'No'],
    ]);
  });

  it('joins extension permissions and shows never-save only when set', () => {
    const extension = artifactFields({ eventType: 'Extension', additionalFields: { permissions: ['tabs', 'storage'], hosts: [] } });
    expect(extension).toEqual([{ label: 'Permissions', value: 'tabs, storage', mono: false, secondary: true }]);
    expect(artifactFields({ eventType: 'Login', additionalFields: { neverSave: 0 } })).toEqual([]);
    expect(artifactFields({ eventType: 'Login', additionalFields: { neverSave: 1 } })).toEqual([
      { label: 'Never save', value: 'Yes', mono: false, flag: true },
    ]);
  });

  it('returns nothing for history rows', () => {
    expect(artifactFields({ eventType: 'Visit', additionalFields: {} })).toEqual([]);
    expect(isArtifact({ eventType: 'Visit' })).toBe(false);
    expect(isArtifact({ eventType: 'Cookie' })).toBe(true);
  });
});

describe('row labels', () => {
  it('falls back to the entity when there is no URL', () => {
    expect(rowTarget({ url: 'https://a.test/', eventEntity: 'x' })).toBe('https://a.test/');
    expect(rowTarget({ eventEntity: 'INV-1' })).toBe('INV-1');
  });

  it('names a never-save login', () => {
    expect(rowTitle({ eventType: 'Login', additionalFields: { neverSave: 1 } })).toBe('Never save for this site');
    expect(rowTitle({ title: 'Hello' })).toBe('Hello');
    expect(rowTitle({})).toBe('Untitled');
  });
});
