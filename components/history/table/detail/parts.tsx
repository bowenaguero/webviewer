'use client';

import { useHistoryFilters } from '../../context/HistoryContext';
import { Chip, CopyControl, LongValue, shareLabel } from '../DetailParts';
import LookUp from '../LookUp';
import { COPY_TYPES } from '../config';
import type { DetailFact, DetailModel } from './model';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { AROUND_MINUTES } from '@/lib/constants/browser';
import { formatWindow } from '@/lib/timeline';
import type { HistoryRow } from '@/lib/types';
import {
  ChevronDown,
  Clock,
  Copy,
  ExternalLink,
  Radar,
  Zap,
} from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

export function FactBody({ fact }: { fact: DetailFact }) {
  if (fact.node) return <>{fact.node}</>;
  if (fact.chips) {
    return (
      <span className="flex flex-wrap gap-1.5">
        {fact.chips.map((chip) => (
          <Chip key={chip} tone="border-white/15 text-gray-200">
            <span className={fact.mono ? 'break-all font-mono' : ''}>
              {chip}
            </span>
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
      {fact.copyLabel && (
        <CopyControl
          value={fact.value}
          label={fact.label}
          copyLabel={fact.copyLabel}
        />
      )}
    </>
  );
}

export function factCount(fact: DetailFact) {
  return shareLabel(fact.count);
}

const COPY_ORDER = ['url', 'domain', 'path', 'event'] as const;
const COPY_LABELS = { url: 'Copy URL', domain: 'Copy host', path: 'Copy file path', event: 'Copy event JSON' } as const;
const ITEM = 'min-h-11 md:min-h-9';

function windowName(minutes: number) {
  return minutes >= 60 ? `±${minutes / 60} h` : `±${minutes} min`;
}

function copyEntries(item: HistoryRow, host: string) {
  return COPY_ORDER.filter((key) => {
    if (key === 'url') return Boolean(item.url);
    if (key === 'domain') return Boolean(host);
    if (key === 'path') return Boolean(item.filePath);
    return true;
  });
}

// One menu holds everything you can do with the row. Values it acts on (URL, host)
// are not repeated in the panel, so the menu names them.
export function RowActions({
  item,
  model,
  className = '',
}: {
  item: HistoryRow;
  model: DetailModel;
  className?: string;
}) {
  const { host, lookups } = model;
  const { showAround, restoreSearch, timeZone } = useHistoryFilters();
  const [container, setContainer] = useState<HTMLElement | null>(null);
  const hostLinks = lookups.host || [];
  const urlLinks = lookups.url || [];
  const copies = copyEntries(item, host);

  const copy = async (key: (typeof COPY_ORDER)[number]) => {
    const config = COPY_TYPES[key];
    try {
      await navigator.clipboard.writeText(config.getValue(item));
      toast.success(
        `${config.label[0].toUpperCase()}${config.label.slice(1)} copied`,
      );
    } catch {
      toast.error(`Could not copy ${config.label}`);
    }
  };

  const around = (minutes: number) => {
    const previous = showAround(item.visitTime, minutes);
    const span = minutes * 60 * 1000;
    toast.success(`Showing ${windowName(minutes)} around this event`, {
      description: formatWindow(
        item.visitTime - span,
        item.visitTime + span,
        timeZone,
      ),
      action: { label: 'Undo', onClick: () => restoreSearch(previous) },
    });
  };

  return (
    <span
      ref={(node) => setContainer(node?.closest('dialog') ?? null)}
      className={`block ${className}`}
    >
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="outline"
            className="h-11 w-full justify-center border-white/20 bg-transparent px-3 text-gray-100 hover:bg-white/10 md:h-8 md:w-auto"
          >
            <Zap className="size-4" aria-hidden="true" />
            Actions
            <ChevronDown className="size-4 text-gray-400" aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="start"
          className="w-64 max-w-[calc(100vw-2rem)]"
          container={container}
        >
          {hostLinks.length > 0 && (
            <DropdownMenuSub>
              <DropdownMenuSubTrigger className={ITEM}>
                <Radar className="size-4" aria-hidden="true" />
                {`Look up ${host}`}
              </DropdownMenuSubTrigger>
              <DropdownMenuSubContent className="w-64 max-w-[calc(100vw-2rem)]">
                {hostLinks.map(({ key, label, hint, href }) => (
                  <DropdownMenuItem key={key} asChild className={ITEM}>
                    <a
                      href={href}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center justify-between gap-3"
                    >
                      <span className="flex flex-col">
                        <span className="text-sm text-gray-50">{label}</span>
                        <span className="text-xs text-gray-400">{hint}</span>
                      </span>
                      <ExternalLink
                        className="size-3.5 shrink-0 text-gray-400"
                        aria-hidden="true"
                      />
                    </a>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuSubContent>
            </DropdownMenuSub>
          )}
          {urlLinks.map(({ key, label, href }) => (
            <DropdownMenuItem key={key} asChild className={ITEM}>
              <a href={href} target="_blank" rel="noreferrer">
                <ExternalLink className="size-4" aria-hidden="true" />
                {`Open URL in ${label}`}
              </a>
            </DropdownMenuItem>
          ))}
          {(hostLinks.length > 0 || urlLinks.length > 0) && (
            <DropdownMenuSeparator />
          )}
          {copies.map((key) => (
            <DropdownMenuItem
              key={key}
              className={ITEM}
              onSelect={() => copy(key)}
            >
              <Copy className="size-4" aria-hidden="true" />
              {COPY_LABELS[key]}
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          <DropdownMenuSub>
            <DropdownMenuSubTrigger className={ITEM}>
              <Clock className="size-4" aria-hidden="true" />
              Events around this time
            </DropdownMenuSubTrigger>
            <DropdownMenuSubContent className="w-48">
              {AROUND_MINUTES.map((minutes) => (
                <DropdownMenuItem
                  key={minutes}
                  className={ITEM}
                  onSelect={() => around(minutes)}
                >
                  {windowName(minutes)}
                </DropdownMenuItem>
              ))}
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        </DropdownMenuContent>
      </DropdownMenu>
    </span>
  );
}
