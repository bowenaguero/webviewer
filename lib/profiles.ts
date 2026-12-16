// Several browser profiles can be open at once (one incident, many people or machines). The index
// keeps the profile of each row as one byte, so a filter scans a column instead of reading rows.
// Code 0 is the first profile loaded, and the only one in a file opened on its own.

import type { ProfileInfo } from './profile/info';

export const MAX_PROFILES = 16;

// Distinct on a dark background and apart from the event-type and visit-source colors.
export const PROFILE_COLORS = [
  '#38bdf8',
  '#f59e0b',
  '#a78bfa',
  '#34d399',
  '#fb7185',
  '#facc15',
  '#2dd4bf',
  '#f472b6',
] as const;

export interface ProfileMeta {
  name: string;
  browser?: string | null;
  fileName?: string | null;
  total: number;
  // A removed profile keeps its code, so the codes stored on rows stay valid.
  removed?: boolean;
}

export const liveProfiles = (profiles: readonly ProfileMeta[] = []) =>
  profiles.flatMap((profile, code) => (profile.removed ? [] : [{ ...profile, code }]));

export const profileColor = (code: number) => PROFILE_COLORS[code % PROFILE_COLORS.length];

export function profileName({
  info,
  browser,
  fileName,
  taken = [],
}: {
  info?: ProfileInfo | null;
  browser?: string | null;
  fileName?: string | null;
  taken?: readonly string[];
}) {
  const account = info?.accounts?.[0];
  const where = info?.profileName || info?.folder?.split(/[/\\]/).filter(Boolean).pop() || fileName || '';
  const base = [browser, account || where].filter(Boolean).join(' · ') || `Profile ${taken.length + 1}`;
  let name = base;
  for (let n = 2; taken.includes(name); n += 1) name = `${base} (${n})`;
  return name;
}

export function parseProfileParam(raw?: string | null) {
  const codes = (raw || '')
    .split(',')
    .filter((part) => part.trim() !== '')
    .map((part) => Number(part))
    .filter((code, at, all) => Number.isInteger(code) && code >= 0 && code < MAX_PROFILES && all.indexOf(code) === at);
  return codes.sort((a, b) => a - b).join(',');
}

export function profileMask(raw: string) {
  let mask = 0;
  for (const code of raw.split(',')) if (code !== '') mask |= 1 << Number(code);
  return mask;
}

export function countProfiles(column: Uint8Array, length: number) {
  const counts = new Array<number>(length).fill(0);
  for (let i = 0; i < column.length; i += 1) if (column[i] < length) counts[column[i]] += 1;
  return counts;
}

export function withCounts(profiles: ProfileMeta[], column: Uint8Array): ProfileMeta[] {
  const counts = countProfiles(column, profiles.length);
  return profiles.map((profile, at) => ({ ...profile, total: counts[at] }));
}
