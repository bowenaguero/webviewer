import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import path from 'path';
import { readJsonSource, readTextInfo, hasJsonRows } from './json-sources';
import { bookmarkRows, isBookmarksJson } from './bookmarks';
import { isPreferencesJson, preferencesRows } from './preferences';
import { isExtensionJson } from './extensions';

const dir = path.resolve(process.cwd(), 'samples/artifacts');
const json = (name: string) => JSON.parse(readFileSync(path.join(dir, name), 'utf8'));
const day = (ms: number) => new Date(ms).toISOString().slice(0, 10);

describe('Chromium Bookmarks', () => {
  const data = json('chrome-bookmarks.json');
  const rows = bookmarkRows(data, { browser: 'Chrome' });

  it('is recognised by its roots and not mistaken for other JSON', () => {
    expect(isBookmarksJson(data)).toBe(true);
    expect(isExtensionJson(data)).toBe(false);
    expect(isPreferencesJson(data)).toBe(false);
  });

  it('reads every saved page and skips folders', () => {
    expect(rows).toHaveLength(4);
    expect(rows.every((row) => row.eventType === 'Bookmark')).toBe(true);
    expect(rows.every((row) => row.browser === 'Chrome')).toBe(true);
  });

  it('dates a bookmark when it was added and keeps its folder', () => {
    const owasp = rows.find((row) => row.title === 'OWASP Cheat Sheet Series')!;
    expect(day(owasp.visitTime)).toBe('2026-01-08');
    expect(owasp.additionalFields.folder).toBe('Bookmarks bar / Security reading');
    expect(owasp.domain).toBe('github.com');
    expect(owasp.additionalFields.lastUsed).toMatch(/^2026-01-\d\d \d\d:\d\d:\d\d$/);
  });

  it('puts the other-bookmarks root under its own folder name', () => {
    const portal = rows.find((row) => row.url === 'https://example.com/invoice-portal')!;
    expect(portal.additionalFields.folder).toBe('Other bookmarks');
    expect(portal.additionalFields.lastUsed).toBeUndefined();
  });

  it('does not invent a date for a bookmark with none', () => {
    const [row] = bookmarkRows({ roots: { bookmark_bar: { children: [{ type: 'url', name: 'x', url: 'https://x.test/', date_added: '0' }] } } });
    expect(row.visitTime).toBe(0);
  });
});

describe('Chromium Preferences', () => {
  const data = json('chrome-preferences.json');
  const { rows, info } = readJsonSource(data, { browser: 'Chrome' });

  it('is recognised and read as settings, not extensions', () => {
    expect(isPreferencesJson(data)).toBe(true);
    expect(isExtensionJson(data)).toBe(false);
    expect(hasJsonRows(data)).toBe(true);
    expect(rows.every((row) => row.eventType === 'Setting')).toBe(true);
  });

  it('turns site permissions into dated rows', () => {
    const notifications = rows.find((row) => row.url === 'https://example.com/')!;
    expect(notifications.title).toBe('Notifications: Allowed');
    expect(day(notifications.visitTime)).toBe('2026-01-10');
    const blocked = rows.find((row) => row.domain === 'news.ycombinator.com')!;
    expect(blocked.title).toBe('Notifications: Blocked');
    expect(blocked.additionalFields?.state).toBe('Blocked');
  });

  it('keeps a wildcard site as text instead of a URL', () => {
    const popups = rows.find((row) => row.title === 'Pop-ups: Allowed')!;
    expect(popups.url).toBeUndefined();
    expect(popups.eventEntity).toBe('*.example.com');
  });

  it('records when browsing data was cleared', () => {
    const cleared = rows.find((row) => row.title === 'Browsing data cleared')!;
    expect(day(cleared.visitTime)).toBe('2026-01-14');
  });

  it('collects the profile facts', () => {
    expect(info).toMatchObject({
      version: '131.0.6778.86',
      profileName: 'Analyst workstation',
      searchEngine: 'Example Search',
      downloadDir: 'C:\\Users\\analyst\\Downloads',
    });
    expect(day(info.lastCleared!)).toBe('2026-01-14');
  });

  it('skips a permission without a date or a decision', () => {
    const only = preferencesRows({
      profile: { content_settings: { exceptions: { notifications: { 'https://a.test:443,*': { setting: 1 }, 'https://b.test:443,*': { last_modified: '13300000000000000' } } } } },
    });
    expect(only).toHaveLength(0);
  });
});

describe('profile text files', () => {
  it('reads the Chromium version from Last Version', () => {
    expect(readTextInfo('Last Version', '131.0.6778.86\n')).toEqual({ version: '131.0.6778.86' });
    expect(readTextInfo('Last Version', 'not a version')).toEqual({});
  });

  it('reads the Firefox version from compatibility.ini and the creation date from times.json', () => {
    expect(readTextInfo('compatibility.ini', '[Compatibility]\nLastVersion=121.0_20231211/20231211\n')).toEqual({ version: '121.0' });
    const { rows, info } = readJsonSource({ created: 1700000000000, firstUse: 1700000100000 });
    expect(rows).toHaveLength(0);
    expect(info.created).toBe(1700000000000);
  });
});
