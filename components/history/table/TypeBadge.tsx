import EventIcon from '../../event/EventIcon';
import { capitalizeFirstLetter } from '@/lib/helpers';

const TONES: Record<string, string> = {
  Visit: 'border-sky-400/35 text-sky-100',
  Download: 'border-teal-400/35 text-teal-100',
  Keyword: 'border-violet-400/35 text-violet-100',
  Search: 'border-violet-400/35 text-violet-100',
  Bookmark: 'border-amber-300/40 text-amber-100',
  Autofill: 'border-rose-300/40 text-rose-100',
  Login: 'border-orange-300/40 text-orange-100',
  Cookie: 'border-lime-300/40 text-lime-100',
  Form: 'border-indigo-300/40 text-indigo-100',
  Extension: 'border-green-300/40 text-green-100',
  Setting: 'border-fuchsia-300/40 text-fuchsia-100',
};

export default function TypeBadge({ eventType }: { eventType?: string }) {
  const tone = TONES[eventType ?? ''] || 'border-gray-600 text-gray-200';
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-sm border px-1.5 py-0.5 text-xs ${tone}`}>
      <EventIcon eventType={eventType ?? ''} size="sm" />
      <span>{capitalizeFirstLetter(eventType || 'Event')}</span>
    </span>
  );
}
