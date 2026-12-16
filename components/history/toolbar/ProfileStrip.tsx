'use client';

import { memo, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { useDismiss } from '@/hooks/useDismiss';
import { useSavedSessions } from '@/hooks/useSavedSessions';
import { useSessionsInView } from '@/hooks/useSessionSelection';
import { MAX_PROFILES, liveProfiles, parseProfileParam, profileColor } from '@/lib/profiles';
import { removeProfile } from '@/lib/profile-store';
import SessionList from '@/components/sessions/SessionList';
import { openSavedSessions } from '@/components/sessions/openSaved';
import { useHistoryData, useHistoryFilters } from '../context/HistoryContext';

function AddProfile() {
  const sessions = useSavedSessions();
  const inView = useSessionsInView();
  const [open, setOpen] = useState(false);
  const root = useDismiss(open, () => setOpen(false));
  const available = (sessions ?? []).filter((session) => session.rows > 0 && !inView.has(session.id));
  return (
    <div ref={root} className="relative">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="inline-flex h-9 items-center gap-1.5 rounded-full border border-dashed border-white/25 px-3 text-sm text-gray-300 hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gray-200"
      >
        <Plus className="size-3.5" aria-hidden="true" />
        Add profile
      </button>
      {open && (
        <div className="absolute left-0 top-full z-40 mt-1 w-[min(22rem,calc(100vw-2rem))] rounded-md border border-white/15 bg-[#16161a] p-1 shadow-xl">
          {available.length ? (
            <SessionList
              label="Sessions to add"
              sessions={available}
              onOpen={(session) => {
                setOpen(false);
                void openSavedSessions([session], true);
              }}
            />
          ) : (
            <p className="px-3 py-3 text-sm text-gray-400">
              No other saved session. Open a file on the start page and save it, then add it here.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

// Every profile in view as a chip: its color, name and row count. A chip shows only that profile
// (press more to show several, none pressed shows all). × drops one from the view.
const ProfileStrip = memo(function ProfileStrip() {
  const { profiles } = useHistoryData();
  const { prof, setProf } = useHistoryFilters();
  const live = liveProfiles(profiles);
  if (live.length < 2) return null;
  const chosen = prof.split(',').filter(Boolean).map(Number);
  const toggle = (code: number) =>
    setProf(
      parseProfileParam(
        Array.from({ length: MAX_PROFILES }, (_, at) => at)
          .filter((at) => (at === code ? !chosen.includes(code) : chosen.includes(at)))
          .join(','),
      ),
    );
  const drop = async (code: number) => {
    await removeProfile(code);
    window.location.reload();
  };

  return (
    <div role="group" aria-label="Profiles" className="flex flex-wrap items-center gap-2">
      {live.map((profile) => {
        const pressed = chosen.includes(profile.code);
        const dim = chosen.length > 0 && !pressed;
        return (
          <span
            key={profile.code}
            className={`inline-flex h-9 items-center rounded-full border text-sm ${
              pressed ? 'border-sky-300/50 bg-sky-300/10 text-sky-100' : 'border-white/20 text-gray-100'
            } ${dim ? 'opacity-60' : ''}`}
          >
            <button
              type="button"
              aria-pressed={pressed}
              onClick={() => toggle(profile.code)}
              className="inline-flex h-full min-w-0 max-w-56 items-center gap-2 rounded-l-full pl-3 pr-1.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gray-200"
            >
              <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: profileColor(profile.code) }} />
              <span className="truncate" translate="no">{profile.name}</span>
              <span className="tabular-nums text-xs text-gray-400">{profile.total.toLocaleString()}</span>
            </button>
            <button
              type="button"
              aria-label={`Remove ${profile.name} from the view`}
              title="Remove from the view"
              onClick={() => void drop(profile.code)}
              className="inline-flex h-full w-8 items-center justify-center rounded-r-full text-gray-400 hover:text-gray-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gray-200"
            >
              <X className="size-3.5" aria-hidden="true" />
            </button>
          </span>
        );
      })}
      {live.length < MAX_PROFILES && <AddProfile />}
    </div>
  );
});

export default ProfileStrip;
