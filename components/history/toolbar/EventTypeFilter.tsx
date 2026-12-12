'use client';

import { memo } from 'react';
import EventIcon from '../../event/EventIcon';
import { capitalizeFirstLetter } from '@/lib/helpers';
import type { ControlSize } from './Segmented';

const EventTypeFilter = memo(function EventTypeFilter({
  eventTypes,
  selectedTypes,
  onToggle,
  size = 'touch',
}: {
  eventTypes: string[];
  selectedTypes: string[];
  onToggle: (type: string) => void;
  size?: ControlSize;
}) {
  const height = size === 'touch' ? 'min-h-11' : 'h-8';

  return (
    <div role="group" aria-label="Event type" className="flex flex-wrap gap-2">
      {eventTypes.map((type) => {
        const selected = selectedTypes.includes(type);
        return (
          <button
            key={type}
            type="button"
            aria-pressed={selected}
            onClick={() => onToggle(type)}
            className={`inline-flex items-center gap-2 rounded-full border px-3 text-sm font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d4d4d8] ${height} ${
              selected
                ? 'border-[#d4d4d8] bg-[#3f3f4a] text-white'
                : 'border-white/20 bg-[#1c1c22] text-[#e4e4e7] hover:border-white/40'
            }`}
          >
            <EventIcon eventType={type} size="sm" />
            {capitalizeFirstLetter(type)}
          </button>
        );
      })}
    </div>
  );
});

export default EventTypeFilter;
