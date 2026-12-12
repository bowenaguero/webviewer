'use client';

import { useState } from 'react';
import { ChevronDown, Clock } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { AROUND_MINUTES } from '@/lib/constants/browser';
import { formatWindow } from '@/lib/timeline';
import type { HistoryRow } from '@/lib/types';
import { useHistoryFilters } from '../context/HistoryContext';

function windowName(minutes: number) {
  return minutes >= 60 ? `±${minutes / 60} h` : `±${minutes} min`;
}

export default function AroundEvent({ item, stretch = false }: { item: HistoryRow; stretch?: boolean }) {
  const { showAround, restoreSearch, timeZone } = useHistoryFilters();
  const [container, setContainer] = useState<HTMLDialogElement | null>(null);

  const apply = (minutes: number) => {
    const previous = showAround(item.visitTime, minutes);
    const span = minutes * 60 * 1000;
    toast.success(`Showing ${windowName(minutes)} around this event`, {
      description: formatWindow(item.visitTime - span, item.visitTime + span, timeZone),
      action: { label: 'Undo', onClick: () => restoreSearch(previous) },
    });
  };

  return (
    <span ref={(node) => setContainer(node?.closest('dialog') ?? null)} className={`block w-full ${stretch ? '' : 'sm:w-auto'}`}>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="outline"
            className={`h-11 w-full border-white/20 bg-transparent px-3 text-gray-100 hover:bg-white/10 md:h-8 ${stretch ? '' : 'sm:w-auto'}`}
          >
            <Clock className="size-4" aria-hidden="true" />
            Around this time
            <ChevronDown className="size-4 text-gray-400" aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-64 max-w-[calc(100vw-2rem)]" container={container}>
          <DropdownMenuLabel className="text-xs font-normal text-gray-300">
            Clear other filters and list every event within
          </DropdownMenuLabel>
          {AROUND_MINUTES.map((minutes) => (
            <DropdownMenuItem key={minutes} className="min-h-11 md:min-h-9" onSelect={() => apply(minutes)}>
              {windowName(minutes)}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </span>
  );
}
