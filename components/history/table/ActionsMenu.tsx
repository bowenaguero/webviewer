'use client';

import { memo, useCallback, useMemo } from 'react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '../../ui/dropdown-menu';
import { Button } from '../../ui/button';
import { IconTooltip } from '@/components/ui/close-button';
import { COPY_TYPES } from './config';
import { sendToLinks } from '@/lib/send-to';
import { Copy, EllipsisVertical, ExternalLink, Eye } from 'lucide-react';
import type { HistoryRow } from '@/lib/types';
import { toast } from 'sonner';
import { capitalizeFirstLetter } from '@/lib';
import { useHistoryFilters } from '../context/HistoryContext';

const ActionsMenu = memo(function ActionsMenu({ event }: { event: HistoryRow }) {
  const { showField } = useHistoryFilters();
  const handleCopy = useCallback(
    (type: string) => {
      const config = COPY_TYPES[type];
      if (!config) return;

      navigator.clipboard.writeText(config.getValue(event));
      toast.success('Copied to clipboard', {
        description: config.description,
      });
    },
    [event],
  );

  const links = useMemo(() => sendToLinks(event), [event]);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <IconTooltip label="More actions for this row">
          <Button
            variant="ghost"
            size="icon"
            className="size-11 text-gray-200 hover:bg-white/10 md:size-8"
            aria-label="More actions for this row"
            title="More actions for this row"
          >
            <EllipsisVertical className="size-4" aria-hidden="true" />
          </Button>
        </IconTooltip>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        {event.domain && (
          <DropdownMenuItem onClick={() => showField('host', event.domain as string)}>
            <Eye className="size-4" aria-hidden="true" />
            Filter to this host
          </DropdownMenuItem>
        )}
        {event.apexDomain && event.apexDomain !== event.domain && (
          <DropdownMenuItem onClick={() => showField('apex', event.apexDomain as string)}>
            <Eye className="size-4" aria-hidden="true" />
            Filter to this apex
          </DropdownMenuItem>
        )}
        {event.referrer && (
          <DropdownMenuItem onClick={() => showField('referrer', event.referrer as string)}>
            <Eye className="size-4" aria-hidden="true" />
            Filter to this referrer
          </DropdownMenuItem>
        )}
        <DropdownMenuSub>
          <DropdownMenuSubTrigger>
            <Copy className="size-4" aria-hidden="true" />
            Copy a field
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent>
            {Object.entries(COPY_TYPES)
              .filter(([, config]) => config.getValue(event))
              .map(([type, config]) => (
                <DropdownMenuItem key={type} onClick={() => handleCopy(type)}>
                  <Copy className="size-4" aria-hidden="true" />
                  {`Copy ${config.label || capitalizeFirstLetter(type)}`}
                </DropdownMenuItem>
              ))}
          </DropdownMenuSubContent>
        </DropdownMenuSub>
        {links.length > 0 && (
          <DropdownMenuSub>
            <DropdownMenuSubTrigger>
              <ExternalLink className="size-4" aria-hidden="true" />
              Open in another tool
            </DropdownMenuSubTrigger>
            <DropdownMenuSubContent>
              {links.map(({ key, label, href }) => (
                <DropdownMenuItem key={key} onClick={() => window.open(href, '_blank', 'noopener,noreferrer')}>
                  <ExternalLink className="size-4" aria-hidden="true" />
                  {`Open in ${label}`}
                </DropdownMenuItem>
              ))}
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
});

export default ActionsMenu;
