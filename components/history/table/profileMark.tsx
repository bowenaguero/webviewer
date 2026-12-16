'use client';

import type { HistoryRow } from '@/lib/types';
import { liveProfiles, profileColor } from '@/lib/profiles';
import { useHistoryData } from '../context/HistoryContext';

// The profile a row came from, or null while fewer than two profiles are open, so a single file
// looks the same as before.
export function useRowProfile(item: HistoryRow) {
  const { profiles } = useHistoryData();
  if (liveProfiles(profiles).length < 2 || item.profile == null) return null;
  const profile = profiles[item.profile];
  return profile ? { name: profile.name, color: profileColor(item.profile) } : null;
}

// A thin bar down the left edge of a row. It sits beside any other left-edge mark (IOC match).
export function leftEdge(profileColorValue: string | null, iocHit: boolean) {
  const shadows: string[] = [];
  if (profileColorValue) shadows.push(`inset 3px 0 0 ${profileColorValue}`);
  if (iocHit) shadows.push(`inset ${profileColorValue ? 6 : 3}px 0 0 #e879f9`);
  return shadows.length ? { boxShadow: shadows.join(', ') } : undefined;
}

// Full name, shown when the row is expanded.
export function ProfileLine({ item }: { item: HistoryRow }) {
  const profile = useRowProfile(item);
  if (!profile) return null;
  return (
    <p className="flex items-center gap-2 text-xs text-gray-300">
      <span aria-hidden="true" className="h-3.5 w-[3px] shrink-0 rounded-full" style={{ backgroundColor: profile.color }} />
      <span className="text-gray-400">Profile</span>
      <span className="min-w-0 truncate text-gray-100" translate="no">{profile.name}</span>
    </p>
  );
}
