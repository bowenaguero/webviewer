'use client';

import BrowserMark from '@/components/fileupload/BrowserMark';
import { type DetectedProfile, describeProfile, profileSummaryLine } from '@/lib/profile';

interface ProfileChooserProps {
  profiles: DetectedProfile[];
  onChoose: (profile: DetectedProfile) => void;
  onChooseAll: () => void;
  onCancel: () => void;
}

// Shown when a folder holds more than one profile (Default, Profile 1, ...).
// Opening one never merges it with another. "Open all" loads them side by side, each kept as its own profile.
export default function ProfileChooser({ profiles, onChoose, onChooseAll, onCancel }: ProfileChooserProps) {
  return (
    <section aria-labelledby="profile-chooser-title" className="w-full max-w-sm rounded-lg border border-white/15 bg-white/[0.03] p-3">
      <h2 id="profile-chooser-title" className="px-1 text-sm font-medium text-gray-100">
        {profiles.length} profiles found
      </h2>
      <p className="px-1 text-xs text-gray-400">Pick one to open, or open them all side by side.</p>
      <ul className="mt-2 space-y-1">
        {profiles.map((profile) => {
          const { family } = describeProfile(profile);
          return (
            <li key={profile.id}>
              <button
                type="button"
                onClick={() => onChoose(profile)}
                className="flex min-h-11 w-full items-center gap-3 rounded-md px-2 text-left hover:bg-white/[0.06] focus-visible:ring-2 focus-visible:ring-gray-300 focus-visible:outline-none"
              >
                <span className="shrink-0 scale-50 -mx-4 -my-4 text-gray-300">
                  <BrowserMark name={family} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-mono text-[13px] text-gray-100" translate="no">
                    {profile.name}
                  </span>
                  <span className="block truncate text-xs text-gray-400">
                    {family}, {profileSummaryLine(profile)}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <button
        type="button"
        onClick={onChooseAll}
        className="mt-1 inline-flex min-h-11 w-full items-center rounded-md px-2 text-left text-sm text-gray-100 hover:bg-white/[0.06] focus-visible:ring-2 focus-visible:ring-gray-300 focus-visible:outline-none"
      >
        Open all {profiles.length} together
        <span className="ml-2 text-xs text-gray-400">Each row is tagged with its profile</span>
      </button>
      <button
        type="button"
        onClick={onCancel}
        className="mt-1 inline-flex h-9 items-center rounded px-2 text-xs text-gray-400 hover:text-gray-100 focus-visible:ring-2 focus-visible:ring-gray-300 focus-visible:outline-none"
      >
        Cancel
      </button>
    </section>
  );
}
