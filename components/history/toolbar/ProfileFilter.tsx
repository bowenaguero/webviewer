'use client';

import { memo } from 'react';
import { Check } from 'lucide-react';
import { MAX_PROFILES, liveProfiles, parseProfileParam, profileColor } from '@/lib/profiles';
import { useHistoryData, useHistoryFilters } from '../context/HistoryContext';

// Which profiles to show. Nothing pressed shows all of them.
const ProfileFilter = memo(function ProfileFilter() {
  const { profiles } = useHistoryData();
  const { prof, setProf } = useHistoryFilters();
  const chosen = prof.split(',').filter(Boolean).map(Number);
  const toggle = (code: number) =>
    setProf(
      parseProfileParam(
        Array.from({ length: MAX_PROFILES }, (_, at) => at)
          .filter((at) => (at === code ? !chosen.includes(code) : chosen.includes(at)))
          .join(','),
      ),
    );

  return (
    <div className="flex flex-col gap-1.5" role="group" aria-label="Profiles">
      {liveProfiles(profiles).map(({ code, ...profile }) => {
        const pressed = chosen.includes(code);
        return (
          <button
            key={code}
            type="button"
            aria-pressed={pressed}
            onClick={() => toggle(code)}
            className={`flex min-h-11 items-center rounded-sm border px-2 py-1.5 text-left md:min-h-8 ${
              pressed ? 'border-sky-300/50 bg-sky-300/10 text-sky-100' : 'border-white/20 text-[#d4d4d8]'
            }`}
          >
            <span className="flex w-full items-center justify-between gap-2 text-sm font-medium md:text-xs">
              <span className="flex min-w-0 items-center gap-1.5">
                <Check className={`size-3.5 shrink-0 ${pressed ? '' : 'invisible'}`} aria-hidden="true" />
                <span aria-hidden="true" className="size-2 shrink-0 rounded-full" style={{ backgroundColor: profileColor(code) }} />
                <span className="truncate" translate="no">{profile.name}</span>
              </span>
              <span className="tabular-nums text-[#a1a1aa]">{profile.total.toLocaleString()}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
});

export default ProfileFilter;
