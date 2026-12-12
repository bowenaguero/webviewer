'use client';

import { useState } from 'react';
import { ChevronDown, Copy } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import type { HistoryRow } from '@/lib/types';
import AroundEvent from '../AroundEvent';
import { Chip, CopyControl, LongValue, shareLabel } from '../DetailParts';
import LookUp from '../LookUp';
import { COPY_TYPES } from '../config';
import type { DetailFact, DetailModel } from './model';

export function FactBody({ fact }: { fact: DetailFact }) {
  if (fact.node) return <>{fact.node}</>;
  if (fact.chips) {
    return (
      <span className="flex flex-wrap gap-1.5">
        {fact.chips.map((chip) => (
          <Chip key={chip} tone="border-white/15 text-gray-200">
            <span className={fact.mono ? 'break-all font-mono' : ''}>{chip}</span>
          </Chip>
        ))}
      </span>
    );
  }
  return <LongValue value={fact.value} mono={Boolean(fact.mono)} />;
}

export function FactTools({ fact }: { fact: DetailFact }) {
  return (
    <>
      {fact.lookup && <LookUp links={fact.lookup} value={fact.value} />}
      {fact.copyLabel && <CopyControl value={fact.value} label={fact.label} copyLabel={fact.copyLabel} />}
    </>
  );
}

export function factCount(fact: DetailFact) {
  return shareLabel(fact.count);
}

const COPY_ORDER = ['url', 'domain', 'path', 'event'] as const;

function CopyMenu({ item, host }: { item: HistoryRow; host: string }) {
  const [container, setContainer] = useState<HTMLElement | null>(null);
  const entries = COPY_ORDER.filter((key) => {
    if (key === 'url') return Boolean(item.url);
    if (key === 'domain') return Boolean(host);
    if (key === 'path') return Boolean(item.filePath);
    return true;
  });

  return (
    <span ref={(node) => setContainer(node?.closest('dialog') ?? null)} className="block">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="outline"
            className="h-11 w-full justify-center border-white/20 bg-transparent px-3 text-gray-100 hover:bg-white/10 md:h-8"
          >
            <Copy className="size-4" aria-hidden="true" />
            Copy
            <ChevronDown className="size-4 text-gray-400" aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-48 max-w-[calc(100vw-2rem)]" container={container}>
          {entries.map((key) => (
            <DropdownMenuItem
              key={key}
              className="min-h-11 md:min-h-9"
              onSelect={async () => {
                const config = COPY_TYPES[key];
                try {
                  await navigator.clipboard.writeText(config.getValue(item));
                  toast.success(`${config.label[0].toUpperCase()}${config.label.slice(1)} copied`);
                } catch {
                  toast.error(`Could not copy ${config.label}`);
                }
              }}
            >
              {`Copy ${COPY_TYPES[key].label}`}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </span>
  );
}

// The values on these buttons are in the row, so the buttons name what they act on
// and the menus show the value inside.
export function RowActions({
  item,
  model,
  stacked = false,
  className = '',
}: {
  item: HistoryRow;
  model: DetailModel;
  stacked?: boolean;
  className?: string;
}) {
  const { host, lookups } = model;
  const layout = stacked
    ? 'grid grid-cols-2 gap-1 md:flex md:flex-col [&_a]:justify-start [&_a]:border-transparent! [&_a]:bg-transparent! [&_button]:justify-start [&_button]:border-transparent! [&_button]:bg-transparent! [&_a:hover]:bg-white/10! [&_button:hover]:bg-white/10!'
    : 'grid grid-cols-2 gap-2 sm:flex sm:flex-wrap [&>*:last-child:nth-child(odd)]:col-span-2 sm:[&>*:last-child:nth-child(odd)]:col-span-1 sm:[&>*]:w-auto sm:[&_button]:w-auto sm:[&_a]:w-auto';

  return (
    <div className={`${layout} ${className}`}>
      {host && lookups.host?.length > 0 && <LookUp links={lookups.host} value={host} name="host" />}
      {item.url && lookups.url?.length > 0 && <LookUp links={lookups.url} value={item.url} name="URL" />}
      <CopyMenu item={item} host={host} />
      <AroundEvent item={item} stretch={stacked} />
    </div>
  );
}
