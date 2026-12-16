'use client';

import type { HistoryRow } from '@/lib/types';
import { liveProfiles, profileColor } from '@/lib/profiles';
import { useHistoryData } from '../context/HistoryContext';

// Shown only while two or more profiles are open, so a single file looks the same as before.
export default function ProfileTag({ item }: { item: HistoryRow }) {
  const { profiles } = useHistoryData();
  if (liveProfiles(profiles).length < 2 || item.profile == null) return null;
  const profile = profiles[item.profile];
  if (!profile) return null;
  const color = profileColor(item.profile);
  return (
    <span
      title={`Profile: ${profile.name}`}
      className="inline-flex max-w-32 shrink-0 items-center gap-1.5 rounded-sm border border-white/20 px-1.5 py-0.5 text-xs font-medium text-gray-100"
    >
      <span aria-hidden="true" className="size-2 shrink-0 rounded-full" style={{ backgroundColor: color }} />
      <span className="truncate" translate="no">{profile.name}</span>
      <span className="sr-only">. Profile</span>
    </span>
  );
}
