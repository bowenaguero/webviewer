import { ClockAlert } from 'lucide-react';
import { timeFlagLabels } from '@/lib/time-sanity';

export default function TimeFlagBadge({ flags }: { flags: number | undefined }) {
  if (!flags) return null;
  const label = `Time may be wrong: ${timeFlagLabels(flags).join(', ')}`;
  return (
    <span
      title={label}
      className="inline-flex shrink-0 items-center rounded-sm border border-orange-300/40 bg-orange-300/10 px-1.5 py-0.5 text-xs font-medium text-orange-100"
    >
      <ClockAlert className="size-3" aria-hidden="true" />
      <span className="sr-only">{label}</span>
    </span>
  );
}
