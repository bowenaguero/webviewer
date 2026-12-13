// Facts about a browser profile that rows alone do not carry. Collected from
// Preferences, Last Version, compatibility.ini and times.json while a profile loads.

export interface ProfileInfo {
  version?: string;
  profileName?: string;
  accounts?: string[];
  searchEngine?: string;
  downloadDir?: string;
  created?: number;
  lastCleared?: number;
  /** Folder the profile was read from, as the user picked it. */
  folder?: string;
}

const SCALAR_KEYS = ['version', 'profileName', 'searchEngine', 'downloadDir', 'created', 'lastCleared', 'folder'] as const;

export function isEmptyInfo(info?: ProfileInfo | null) {
  return !info || Object.values(info).every((value) => value == null || (Array.isArray(value) && value.length === 0));
}

// The first source to state a fact wins, so a Preferences file is not overridden by a stale one.
export function mergeProfileInfo(base?: ProfileInfo | null, next?: ProfileInfo | null): ProfileInfo {
  const merged: ProfileInfo = { ...(base || {}) };
  for (const key of SCALAR_KEYS) {
    const value = next?.[key];
    if (merged[key] == null && value != null) (merged as Record<string, unknown>)[key] = value;
  }
  const accounts = [...new Set([...(base?.accounts ?? []), ...(next?.accounts ?? [])])];
  if (accounts.length) merged.accounts = accounts;
  return merged;
}
