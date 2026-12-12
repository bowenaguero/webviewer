'use client';

import { Fragment, useState } from 'react';
import { ChevronDown, ExternalLink, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { groupedLookups } from '@/lib/send-to';

export default function LookUpMenu({ links }) {
  const [container, setContainer] = useState(null);
  const groups = groupedLookups(links);
  if (groups.length === 0) return null;

  return (
    <div className="pt-3" ref={(node) => setContainer(node?.closest('dialog') ?? null)}>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="outline"
            className="h-11 w-full justify-between border-white/20 bg-transparent px-3 text-gray-100 hover:bg-white/10 sm:w-auto md:h-8"
          >
            <span className="flex items-center gap-2">
              <Search className="size-4" aria-hidden="true" />
              Look up
            </span>
            <ChevronDown className="size-4" aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-56" container={container}>
          {groups.map(({ group, label, links: groupLinks }, index) => (
            <Fragment key={group}>
              {index > 0 && <DropdownMenuSeparator />}
              <DropdownMenuLabel className="text-xs font-normal text-gray-400">{label}</DropdownMenuLabel>
              {groupLinks.map(({ key, label: name, href }) => (
                <DropdownMenuItem key={key} asChild className="min-h-11 md:min-h-8">
                  <a href={href} target="_blank" rel="noreferrer">
                    <ExternalLink className="size-4" aria-hidden="true" />
                    {name}
                  </a>
                </DropdownMenuItem>
              ))}
            </Fragment>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
