import { formatVisitRange } from '@/lib/upload-summary';
import type { StoredSummary } from '@/lib/upload-summary';

function day(value?: number) {
  return value ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(value)) : null;
}

export function profileFacts(summary: StoredSummary) {
  const profile = summary.profile;
  if (!profile) return [];
  const extensions = summary.eventTypes?.find(({ type }) => type === 'Extension')?.count ?? 0;
  const facts: { label: string; value: string }[] = [];
  const browser = [summary.browser, profile.version].filter(Boolean).join(' ');
  if (browser) facts.push({ label: 'Browser', value: browser });
  if (profile.profileName) facts.push({ label: 'Profile', value: profile.profileName });
  if (profile.accounts?.length) facts.push({ label: 'Signed in', value: profile.accounts.join(', ') });
  const range = formatVisitRange(summary.earliest, summary.latest);
  if (range) facts.push({ label: 'Activity', value: range });
  if (profile.created) facts.push({ label: 'Created', value: day(profile.created)! });
  if (extensions) facts.push({ label: 'Extensions', value: String(extensions) });
  if (profile.searchEngine) facts.push({ label: 'Search engine', value: profile.searchEngine });
  if (profile.lastCleared) facts.push({ label: 'History last cleared', value: day(profile.lastCleared)! });
  return facts;
}

// Short profile card for the start page and viewer: what the profile is and when it was used.
export default function ProfileSummary({ summary }: { summary: StoredSummary }) {
  const facts = profileFacts(summary);
  if (facts.length < 2) return null;
  return (
    <dl
      aria-label="Profile"
      className="mt-4 grid w-full max-w-sm grid-cols-[auto_1fr] gap-x-4 gap-y-1 rounded-md border border-white/10 bg-white/[0.02] px-3 py-2 text-left text-xs"
    >
      {facts.map(({ label, value }) => (
        <div key={label} className="contents">
          <dt className="text-gray-400">{label}</dt>
          <dd className="min-w-0 break-words text-gray-100" translate="no">
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
