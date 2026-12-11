'use client';

import { useState } from 'react';
import { Clock } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { AROUND_MINUTES, DEFAULT_AROUND_MINUTES } from '@/lib/constants/browser';
import { formatWindow } from '@/lib/timeline';
import Segmented from '../toolbar/Segmented';
import { useHistoryFilters } from '../context/HistoryContext';

function windowName(minutes) {
  return minutes >= 60 ? `±${minutes / 60} h` : `±${minutes} min`;
}

export default function AroundEvent({ item }) {
  const { showAround, restoreSearch, timeZone } = useHistoryFilters();
  const [minutes, setMinutes] = useState(DEFAULT_AROUND_MINUTES);
  const options = AROUND_MINUTES.map((size) => ({ id: size, label: windowName(size) }));

  const apply = () => {
    const previous = showAround(item.visitTime, minutes);
    const span = minutes * 60 * 1000;
    toast.success(`Showing ${windowName(minutes)} around this event`, {
      description: formatWindow(item.visitTime - span, item.visitTime + span, timeZone),
      action: { label: 'Undo', onClick: () => restoreSearch(previous) },
    });
  };

  return (
    <div className="grid grid-cols-1 gap-2 border-b border-white/5 py-3 sm:grid-cols-[7rem_1fr] sm:gap-3">
      <h3 className="text-xs font-normal text-gray-400">Around this event</h3>
      <div className="min-w-0">
        <p className="mb-2 text-sm text-gray-200">
          Clear your other filters and list every event close to this time.
        </p>
        <div className="mb-3 md:max-w-xs">
          <Segmented
            label="Time either side of this event"
            value={minutes}
            onChange={setMinutes}
            options={options}
            size="responsive"
          />
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={apply}
          className="h-11 border-white/20 bg-transparent px-3 text-gray-100 hover:bg-white/10 md:h-8"
        >
          <Clock className="size-4" aria-hidden="true" />
          {`Show everything within ${windowName(minutes)}`}
        </Button>
      </div>
    </div>
  );
}
