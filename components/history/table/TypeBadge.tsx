import EventIcon from '../../event/EventIcon';
import { capitalizeFirstLetter } from '@/lib/helpers';

const TONES: Record<string, string> = {
  Visit: 'bg-sky-400/10 border-sky-400/35 text-sky-100',
  Download: 'bg-teal-400/10 border-teal-400/35 text-teal-100',
  Keyword: 'bg-violet-400/10 border-violet-400/35 text-violet-100',
  Bookmark: 'bg-amber-300/10 border-amber-300/40 text-amber-100',
  Autofill: 'bg-rose-300/10 border-rose-300/40 text-rose-100',
  Login: 'bg-orange-300/10 border-orange-300/40 text-orange-100',
  Cookie: 'bg-lime-300/10 border-lime-300/40 text-lime-100',
  Form: 'bg-indigo-300/10 border-indigo-300/40 text-indigo-100',
  Extension: 'bg-green-300/10 border-green-300/40 text-green-100',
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
