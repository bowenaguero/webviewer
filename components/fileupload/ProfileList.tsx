'use client';

import { type ChangeEvent, useState } from 'react';
import { X } from 'lucide-react';
import { liveProfiles, profileColor } from '@/lib/profiles';
import { removeProfile, renameProfile } from '@/lib/profile-store';
import type { StoredSummary } from '@/lib/upload-summary';

function ProfileName({ code, name, editable }: { code: number; name: string; editable: boolean }) {
  const [draft, setDraft] = useState<string | null>(null);
  if (!editable) {
    return <span className="min-w-0 flex-1 truncate text-left font-mono text-[13px] text-gray-100" translate="no">{name}</span>;
  }
  const save = () => {
    if (draft != null && draft.trim() && draft.trim() !== name) void renameProfile(code, draft);
    setDraft(null);
  };
  return (
    <input
      value={draft ?? name}
      aria-label={`Name of profile ${name}`}
      maxLength={80}
      translate="no"
      onChange={(event: ChangeEvent<HTMLInputElement>) => setDraft(event.target.value)}
      onBlur={save}
      onKeyDown={(event) => {
        if (event.key === 'Enter') event.currentTarget.blur();
        if (event.key === 'Escape') {
          setDraft(null);
          event.currentTarget.blur();
        }
      }}
      className="min-w-0 flex-1 truncate rounded bg-transparent px-1 py-1 font-mono text-[13px] text-gray-100 hover:bg-white/[0.06] focus:bg-white/[0.06] focus-visible:ring-2 focus-visible:ring-gray-300 focus-visible:outline-none"
    />
  );
}

// The profiles open together: a name to edit, how many rows each holds, and a way to drop one.
export default function ProfileList({ summary, editable }: { summary: StoredSummary; editable: boolean }) {
  const profiles = liveProfiles(summary.profiles);
  if (profiles.length < 2) return null;
  return (
    <ul
      aria-label="Profiles"
      className="mt-4 w-full max-w-sm divide-y divide-white/10 rounded-md border border-white/10 bg-white/[0.02] text-left"
    >
      {profiles.map((profile) => (
        <li key={profile.code} className="flex items-center gap-2 px-3 py-1">
          <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: profileColor(profile.code) }} />
          <ProfileName code={profile.code} name={profile.name} editable={editable} />
          <span className="shrink-0 text-xs tabular-nums text-gray-300">{profile.total.toLocaleString()} rows</span>
          {editable && (
            <button
              type="button"
              onClick={() => void removeProfile(profile.code)}
              aria-label={`Remove profile ${profile.name}`}
              title="Remove this profile"
              className="inline-flex size-9 shrink-0 items-center justify-center rounded text-gray-400 hover:bg-white/[0.06] hover:text-gray-100 focus-visible:ring-2 focus-visible:ring-gray-300 focus-visible:outline-none"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}
