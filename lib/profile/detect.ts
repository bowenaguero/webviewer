// Finds browser profiles in a pile of files. Only a short list of known artifact
// files is ever picked: caches, extensions' code, and everything else is ignored.

export type Family = 'chromium' | 'firefox' | 'safari';

export type SourceKind =
  | 'history'
  | 'bookmarks'
  | 'logins'
  | 'cookies'
  | 'webdata'
  | 'extensions'
  | 'preferences'
  | 'info';

export interface ProfileEntry {
  /** Path from the folder the user chose, folder name first, "/" separated. */
  path: string;
  file: File;
}

export interface ProfileSource {
  kind: SourceKind;
  /** Where the file sits inside its profile, e.g. "Network/Cookies". */
  name: string;
  /** Label shown in the file list. */
  label: string;
  file: File;
}

export interface DetectedProfile {
  id: string;
  family: Family;
  /** Folder name of the profile, such as "Default". */
  name: string;
  /** Path to the profile inside what was chosen. */
  path: string;
  /** Chromium brand guessed from the folder path, used only when the files do not say. */
  brand?: string;
  sources: ProfileSource[];
}

interface Rule {
  family: Family;
  kind: SourceKind;
  label: string;
  /** Lowercase path below the profile folder. */
  rel: string;
}

const RULES: Rule[] = [
  { family: 'chromium', kind: 'history', label: 'History', rel: 'history' },
  { family: 'chromium', kind: 'bookmarks', label: 'Bookmarks', rel: 'bookmarks' },
  { family: 'chromium', kind: 'logins', label: 'Saved logins', rel: 'login data' },
  { family: 'chromium', kind: 'cookies', label: 'Cookies', rel: 'network/cookies' },
  { family: 'chromium', kind: 'cookies', label: 'Cookies', rel: 'cookies' },
  { family: 'chromium', kind: 'webdata', label: 'Form history', rel: 'web data' },
  { family: 'chromium', kind: 'extensions', label: 'Extensions', rel: 'secure preferences' },
  { family: 'chromium', kind: 'preferences', label: 'Preferences', rel: 'preferences' },
  { family: 'firefox', kind: 'history', label: 'History', rel: 'places.sqlite' },
  { family: 'firefox', kind: 'cookies', label: 'Cookies', rel: 'cookies.sqlite' },
  { family: 'firefox', kind: 'webdata', label: 'Form history', rel: 'formhistory.sqlite' },
  { family: 'firefox', kind: 'extensions', label: 'Extensions', rel: 'extensions.json' },
  { family: 'firefox', kind: 'info', label: 'Profile info', rel: 'times.json' },
  { family: 'firefox', kind: 'info', label: 'Profile info', rel: 'compatibility.ini' },
  { family: 'safari', kind: 'history', label: 'History', rel: 'history.db' },
];

const FILE_NAMES = new Set(RULES.map((rule) => rule.rel.split('/').pop()!).concat('last version'));

// Folders full of cache or site data. They are never opened.
const SKIPPED_DIRS = new Set(
  [
    'cache', 'code cache', 'gpucache', 'dawncache', 'grshadercache', 'shadercache', 'component_crx_cache',
    'service worker', 'cache2', 'startupcache', 'media cache', 'application cache', 'jumplisticons',
    'indexeddb', 'local storage', 'session storage', 'file system', 'blob_storage', 'storage',
    'extensions', 'extension state', 'node_modules', 'crashpad', 'safe browsing', 'optimizationhints',
    'webrtc logs', 'databases', 'sessions', 'sync data', 'thumbnails', 'datareporting', 'minidumps',
  ],
);

export const MAX_DEPTH = 6;
export const MAX_VISITED = 40000;

export function isSkippedDir(name: string) {
  return SKIPPED_DIRS.has(name.toLowerCase());
}

export function isCandidateName(name: string) {
  return FILE_NAMES.has(name.toLowerCase());
}

const segmentsOf = (path: string) => path.replace(/\\/g, '/').split('/').filter(Boolean);

function match(segments: string[]) {
  const name = segments[segments.length - 1]?.toLowerCase();
  if (!name) return null;
  if (name === 'last version') return { kind: 'info' as SourceKind, label: 'Profile info', root: segments.slice(0, -1), family: 'chromium' as Family, rel: segments[segments.length - 1], parentInfo: true };
  const nested = segments.length > 1 && segments[segments.length - 2].toLowerCase() === 'network' && name === 'cookies';
  const rel = nested ? 'network/cookies' : name;
  const rule = RULES.find((candidate) => candidate.rel === rel);
  if (!rule) return null;
  const root = segments.slice(0, nested ? -2 : -1);
  return { ...rule, root, rel: nested ? 'Network/Cookies' : segments[segments.length - 1], parentInfo: false };
}

const ORDER: SourceKind[] = ['history', 'bookmarks', 'logins', 'cookies', 'webdata', 'extensions', 'preferences', 'info'];

export function brandFromPath(path: string): string | undefined {
  const text = path.toLowerCase();
  if (/brave/.test(text)) return 'Brave';
  if (/microsoft[ /_-]*edge|msedge|\bedge\b/.test(text)) return 'Edge';
  if (/opera/.test(text)) return 'Opera';
  if (/vivaldi/.test(text)) return 'Vivaldi';
  if (/google[ /_-]*chrome|\bchrome\b/.test(text)) return 'Chrome';
  return undefined;
}

export function detectProfiles(entries: ProfileEntry[]): DetectedProfile[] {
  const groups = new Map<string, DetectedProfile>();
  const versions: { root: string[]; file: File }[] = [];

  for (const entry of entries) {
    const segments = segmentsOf(entry.path);
    const found = match(segments);
    if (!found) continue;
    if (found.parentInfo) {
      versions.push({ root: found.root, file: entry.file });
      continue;
    }
    const key = `${found.family}:${found.root.join('/')}`;
    let profile = groups.get(key);
    if (!profile) {
      const path = found.root.join('/');
      profile = {
        id: key,
        family: found.family,
        name: found.root[found.root.length - 1] || 'Selected files',
        path,
        brand: found.family === 'chromium' ? brandFromPath(path) : undefined,
        sources: [],
      };
      groups.set(key, profile);
    }
    if (profile.sources.some((source) => source.name === found.rel)) continue;
    profile.sources.push({ kind: found.kind, name: found.rel, label: found.label, file: entry.file });
  }

  const profiles = [...groups.values()].filter((profile) => profile.sources.some((source) => source.kind !== 'info'));

  // "Last Version" sits beside the profile folders, so it belongs to every profile under it.
  for (const { root, file } of versions) {
    for (const profile of profiles) {
      const parent = segmentsOf(profile.path).slice(0, -1).join('/');
      if (profile.family === 'chromium' && parent === root.join('/')) {
        profile.sources.push({ kind: 'info', name: 'Last Version', label: 'Profile info', file });
      }
    }
  }

  for (const profile of profiles) {
    profile.sources.sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind));
  }
  return profiles.sort((a, b) => b.sources.length - a.sources.length || a.path.localeCompare(b.path));
}

export function describeProfile(profile: DetectedProfile) {
  const family = profile.family === 'firefox' ? 'Firefox' : profile.family === 'safari' ? 'Safari' : profile.brand || 'Chromium';
  const hasHistory = profile.sources.some((source) => source.kind === 'history');
  return { family, hasHistory, files: profile.sources.filter((source) => source.kind !== 'info').length };
}
