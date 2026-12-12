'use client';

import { useState } from 'react';
import type { SendToLink } from '@/lib/send-to';
import { TIP_CHARS, clip } from '@/lib/clip';
import { ExternalLink, Radar } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { IconTooltip } from '@/components/ui/close-button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

const BUTTON_CLASS = 'size-11 shrink-0 text-gray-100 md:size-8';

const LABELED_CLASS =
  'h-11 w-full justify-center border-white/20 bg-transparent px-3 text-gray-100 hover:bg-white/10 md:h-8';

// With `name`, the control is a labelled button for an action bar ("Look up host").
// Without it, it is the small icon that sits beside a value.
export default function LookUp({ links, value, name }: { links?: SendToLink[]; value: string; name?: string }) {
  const [container, setContainer] = useState<HTMLElement | null>(null);
  if (!links?.length) return null;

  if (links.length === 1) {
    const [{ label, href }] = links;
    if (name) {
      return (
        <Button asChild variant="outline" className={LABELED_CLASS}>
          <a href={href} target="_blank" rel="noreferrer">
            <ExternalLink className="size-4" aria-hidden="true" />
            {`Open in ${label}`}
          </a>
        </Button>
      );
    }
    return (
      <IconTooltip label={`Open in ${label}`}>
        <Button asChild variant="ghost" size="icon" className={BUTTON_CLASS}>
          <a href={href} target="_blank" rel="noreferrer" aria-label={`Open in ${label}`}>
            <ExternalLink className="size-4" aria-hidden="true" />
          </a>
        </Button>
      </IconTooltip>
    );
  }

  return (
    <span ref={(node) => setContainer(node?.closest('dialog') ?? null)}>
      <DropdownMenu>
        {name ? (
          <DropdownMenuTrigger asChild>
            <Button variant="outline" className={LABELED_CLASS} aria-label={`Look up ${name} ${clip(value, TIP_CHARS)}`}>
              <Radar className="size-4" aria-hidden="true" />
              {`Look up ${name}`}
            </Button>
          </DropdownMenuTrigger>
        ) : (
          <IconTooltip label="Look up">
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className={BUTTON_CLASS} aria-label={`Look up ${clip(value, TIP_CHARS)}`}>
                <Radar className="size-4" aria-hidden="true" />
              </Button>
            </DropdownMenuTrigger>
          </IconTooltip>
        )}
        <DropdownMenuContent align="end" className="w-72 max-w-[calc(100vw-2rem)]" container={container}>
          <DropdownMenuLabel className="truncate font-mono text-xs font-normal text-gray-300">{clip(value, TIP_CHARS)}</DropdownMenuLabel>
          {links.map(({ key, label, hint, href }) => (
            <DropdownMenuItem key={key} asChild className="min-h-11 md:min-h-9">
              <a href={href} target="_blank" rel="noreferrer" className="flex items-center justify-between gap-3">
                <span className="flex flex-col">
                  <span className="text-sm text-gray-50">{label}</span>
                  <span className="text-xs text-gray-400">{hint}</span>
                </span>
                <ExternalLink className="size-3.5 shrink-0 text-gray-400" aria-hidden="true" />
              </a>
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </span>
  );
}
