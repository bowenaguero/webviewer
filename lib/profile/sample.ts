import { type DetectedProfile, type ProfileEntry, detectProfiles } from './detect';

// A synthetic Chrome profile built from the files in samples/. The folder path
// names Chrome so the profile is labelled as Chrome.
const FOLDER = 'Google/Chrome/User Data/Default';
const FILES: [string, string][] = [
  ['History', 'chrome-history.db'],
  ['Bookmarks', 'profile-bookmarks'],
  ['Login Data', 'profile-login-data'],
  ['Network/Cookies', 'profile-cookies'],
  ['Web Data', 'profile-web-data'],
  ['Secure Preferences', 'profile-secure-preferences'],
  ['Preferences', 'profile-preferences'],
];

export async function loadSampleProfile(): Promise<DetectedProfile> {
  const entries: ProfileEntry[] = await Promise.all(
    FILES.map(async ([name, sample]) => {
      const response = await fetch(`/samples/${sample}`);
      if (!response.ok) throw new Error('Sample unavailable');
      const file = new File([await response.blob()], name.split('/').pop()!);
      return { path: `${FOLDER}/${name}`, file };
    }),
  );
  const [profile] = detectProfiles(entries);
  if (!profile) throw new Error('Sample unavailable');
  return profile;
}
