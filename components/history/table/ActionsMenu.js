'use client';

import { memo, useCallback } from 'react';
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
import { COPY_TYPES, SEND_TO_PROVIDERS } from './config';
import { Copy, EllipsisVertical, ExternalLink, Eye } from 'lucide-react';
import { toast } from 'sonner';
import { capitalizeFirstLetter } from '@/lib';
import { useHistoryFilters } from '../context/HistoryContext';

const ActionsMenu = memo(function ActionsMenu({ event }) {
  const { showField } = useHistoryFilters();
  const handleCopy = useCallback(
    (type) => {
      const config = COPY_TYPES[type];
      if (!config) return;

      navigator.clipboard.writeText(config.getValue(event));
      toast.success('Copied to clipboard', {
        description: config.description,
      });
    },
    [event],
  );

  const handleSendTo = useCallback(
    (provider) => {
      const config = SEND_TO_PROVIDERS[provider];
      if (!config) return;

      const urlParam = provider === 'browserling' ? event.url : event.domain;
      window.open(config.getUrl(urlParam), '_blank');
    },
    [event.url, event.domain],
  );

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
          <DropdownMenuItem onClick={() => showField('host', event.domain)}>
            <Eye className="size-4" aria-hidden="true" />
            Filter to this host
          </DropdownMenuItem>
        )}
        {event.apexDomain && event.apexDomain !== event.domain && (
          <DropdownMenuItem onClick={() => showField('apex', event.apexDomain)}>
            <Eye className="size-4" aria-hidden="true" />
            Filter to this apex
          </DropdownMenuItem>
        )}
        {event.referrer && (
          <DropdownMenuItem onClick={() => showField('referrer', event.referrer)}>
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
        <DropdownMenuSub>
          <DropdownMenuSubTrigger>
            <ExternalLink className="size-4" aria-hidden="true" />
            Open in another tool
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent>
            {Object.entries(SEND_TO_PROVIDERS).map(([key, config]) => (
              <DropdownMenuItem key={key} onClick={() => handleSendTo(key)}>
                <ExternalLink className="size-4" aria-hidden="true" />
                {`Open in ${config.label}`}
              </DropdownMenuItem>
            ))}
          </DropdownMenuSubContent>
        </DropdownMenuSub>
      </DropdownMenuContent>
    </DropdownMenu>
  );
});

export default ActionsMenu;
