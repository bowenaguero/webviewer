import { describe, it, expect } from 'vitest';
import { brandFromPath, describeProfile, detectProfiles, isCandidateName, isSkippedDir, type ProfileEntry } from './detect';
import { mergeProfileInfo } from './info';
import { profileLabel } from './label';

const entry = (path: string): ProfileEntry => ({ path, file: new File(['x'], path.split('/').pop()!) });
const entries = (...paths: string[]) => paths.map(entry);

describe('detectProfiles', () => {
  it('finds a Chromium profile and orders its files', () => {
    const [profile] = detectProfiles(
      entries('Default/Cookies', 'Default/Preferences', 'Default/Bookmarks', 'Default/History', 'Default/Login Data', 'Default/Web Data', 'Default/Secure Preferences'),
    );
    expect(profile.family).toBe('chromium');
    expect(profile.name).toBe('Default');
    expect(profile.sources.map((source) => source.kind)).toEqual(['history', 'bookmarks', 'logins', 'cookies', 'webdata', 'extensions', 'preferences']);
  });

  it('reads the Network folder for newer Chrome cookies', () => {
    const [profile] = detectProfiles(entries('Default/History', 'Default/Network/Cookies'));
    expect(profile.sources.find((source) => source.kind === 'cookies')?.name).toBe('Network/Cookies');
    expect(profile.path).toBe('Default');
  });

  it('splits a User Data folder into its profiles and shares Last Version', () => {
    const profiles = detectProfiles(
      entries('User Data/Last Version', 'User Data/Default/History', 'User Data/Default/Bookmarks', 'User Data/Profile 1/History'),
    );
    expect(profiles.map((profile) => profile.name)).toEqual(['Default', 'Profile 1']);
    for (const profile of profiles) expect(profile.sources.some((source) => source.name === 'Last Version')).toBe(true);
  });

  it('finds a Firefox profile', () => {
    const [profile] = detectProfiles(entries('abc.default-release/places.sqlite', 'abc.default-release/cookies.sqlite', 'abc.default-release/times.json', 'abc.default-release/extensions.json'));
    expect(profile.family).toBe('firefox');
    expect(describeProfile(profile)).toMatchObject({ family: 'Firefox', hasHistory: true, files: 3 });
  });

  it('treats loose files as one selection', () => {
    const profiles = detectProfiles(entries('History', 'Bookmarks'));
    expect(profiles).toHaveLength(1);
    expect(profileLabel(profiles[0])).toBe('Selected Chromium files');
  });

  it('ignores files it does not know and profiles with only info files', () => {
    expect(detectProfiles(entries('Default/Cache/data_0', 'notes.txt', 'abc/times.json'))).toEqual([]);
  });

  it('guesses the Chromium brand from the folder path', () => {
    expect(brandFromPath('Microsoft/Edge/User Data/Default')).toBe('Edge');
    expect(brandFromPath('BraveSoftware/Brave-Browser/User Data/Default')).toBe('Brave');
    expect(brandFromPath('Google/Chrome/User Data/Default')).toBe('Chrome');
    expect(brandFromPath('Default')).toBeUndefined();
    expect(detectProfiles(entries('Edge/User Data/Default/History'))[0].brand).toBe('Edge');
  });

  it('never opens cache or site-data folders', () => {
    for (const name of ['Cache', 'Code Cache', 'GPUCache', 'Service Worker', 'cache2', 'IndexedDB', 'Local Storage', 'Extensions']) {
      expect(isSkippedDir(name)).toBe(true);
    }
    expect(isSkippedDir('Network')).toBe(false);
    expect(isSkippedDir('Default')).toBe(false);
    expect(isCandidateName('data_0')).toBe(false);
    expect(isCandidateName('cookies')).toBe(true);
  });
});

describe('mergeProfileInfo', () => {
  it('keeps the first value and unions accounts', () => {
    const merged = mergeProfileInfo({ version: '1.0', accounts: ['a'] }, { version: '2.0', profileName: 'x', accounts: ['a', 'b'] });
    expect(merged).toEqual({ version: '1.0', profileName: 'x', accounts: ['a', 'b'] });
  });
});
