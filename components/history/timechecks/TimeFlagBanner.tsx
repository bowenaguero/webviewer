import { ClockAlert } from 'lucide-react';
import { TIME_FLAG_INFO, timeFlagKinds } from '@/lib/time-sanity';
import NoteBanner from '../NoteBanner';

export default function TimeFlagBanner({ flags }: { flags: number | undefined }) {
  if (!flags) return null;
  const kinds = timeFlagKinds(flags);
  const first = TIME_FLAG_INFO[kinds[0]].label;
  const headline = kinds.length > 1 ? `${first} and ${kinds.length - 1} more` : first;
  return (
    <NoteBanner
      tone="warning"
      icon={<ClockAlert className="size-3.5 shrink-0" aria-hidden="true" />}
      title="Timestamp warning"
      headline={headline}
    >
      <ul className="flex flex-col gap-1">
        {kinds.map((kind) => (
          <li key={kind}>
            <span className="font-medium">{TIME_FLAG_INFO[kind].label}.</span>{' '}
            <span className="text-orange-100/80">{TIME_FLAG_INFO[kind].detail}</span>
          </li>
        ))}
      </ul>
    </NoteBanner>
  );
}
