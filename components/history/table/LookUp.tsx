'use client';

import { Button } from '@/components/ui/button';
import { IconTooltip } from '@/components/ui/close-button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { TIP_CHARS, clip } from '@/lib/clip';
import type { SendToLink } from '@/lib/send-to';
import { ExternalLink, Radar } from 'lucide-react';
import { useState } from 'react';

const BUTTON_CLASS = 'size-11 shrink-0 text-gray-100 md:size-8';

export default function LookUp({
  links,
  value,
}: {
  links?: SendToLink[];
  value: string;
}) {
  const [container, setContainer] = useState<HTMLElement | null>(null);
  if (!links?.length) return null;

  if (links.length === 1) {
    const [{ label, href }] = links;
    return (
      <IconTooltip label={`Open in ${label}`}>
        <Button asChild variant="ghost" size="icon" className={BUTTON_CLASS}>
          <a
            href={href}
            target="_blank"
            rel="noreferrer"
            aria-label={`Open in ${label}`}
          >
            <ExternalLink className="size-4" aria-hidden="true" />
          </a>
        </Button>
      </IconTooltip>
    );
  }

  return (
    <span ref={(node) => setContainer(node?.closest('dialog') ?? null)}>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className={BUTTON_CLASS}
            aria-label={`Look up ${clip(value, TIP_CHARS)}`}
          >
            <Radar className="size-4" aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          className="w-72 max-w-[calc(100vw-2rem)]"
          container={container}
        >
          <DropdownMenuLabel className="truncate font-mono text-xs font-normal text-gray-300">
            {clip(value, TIP_CHARS)}
          </DropdownMenuLabel>
          {links.map(({ key, label, hint, href }) => (
            <DropdownMenuItem key={key} asChild className="min-h-11 md:min-h-9">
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
        </DropdownMenuContent>
      </DropdownMenu>
    </span>
  );
}
