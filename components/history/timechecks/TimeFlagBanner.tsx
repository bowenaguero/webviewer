import { ClockAlert } from 'lucide-react';
import { TIME_FLAG_INFO, timeFlagKinds } from '@/lib/time-sanity';

export default function TimeFlagBanner({ flags }: { flags: number | undefined }) {
  if (!flags) return null;
  return (
    <div className="mt-3 flex flex-col gap-1.5 rounded-sm border border-orange-300/40 bg-orange-300/[0.06] px-3 py-2 text-sm text-orange-50">
      <span className="flex items-center gap-1.5 text-xs font-medium text-orange-200">
        <ClockAlert className="size-3.5" aria-hidden="true" />
        This time may be wrong
      </span>
      <ul className="flex flex-col gap-1">
        {timeFlagKinds(flags).map((kind) => (
          <li key={kind}>
            <span className="font-medium">{TIME_FLAG_INFO[kind].label}.</span>{' '}
            <span className="text-orange-100/80">{TIME_FLAG_INFO[kind].detail}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
