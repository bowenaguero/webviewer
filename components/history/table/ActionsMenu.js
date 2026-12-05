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
import { COPY_TYPES, SEND_TO_PROVIDERS } from './config';
import { FaEllipsisV, FaCopy, FaExternalLinkAlt } from 'react-icons/fa';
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
        <Button
          variant="ghost"
          size="icon-sm"
          className="text-gray-400"
          aria-label="Row actions"
        >
          <FaEllipsisV className="size-3" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        {event.domain && (
          <DropdownMenuItem onClick={() => showField('host', event.domain)}>
            Show this host
          </DropdownMenuItem>
        )}
        {event.apexDomain && event.apexDomain !== event.domain && (
          <DropdownMenuItem onClick={() => showField('apex', event.apexDomain)}>
            Show this apex
          </DropdownMenuItem>
        )}
        {event.referrer && (
          <DropdownMenuItem onClick={() => showField('referrer', event.referrer)}>
            Show this referrer
          </DropdownMenuItem>
        )}
        <DropdownMenuSub>
          <DropdownMenuSubTrigger>Copy</DropdownMenuSubTrigger>
          <DropdownMenuSubContent>
            {Object.entries(COPY_TYPES)
              .filter(([, config]) => config.getValue(event))
              .map(([type, config]) => (
                <DropdownMenuItem key={type} onClick={() => handleCopy(type)}>
                  <FaCopy className="size-3" />
                  {config.label || capitalizeFirstLetter(type)}
                </DropdownMenuItem>
              ))}
          </DropdownMenuSubContent>
        </DropdownMenuSub>
        <DropdownMenuSub>
          <DropdownMenuSubTrigger>Send to</DropdownMenuSubTrigger>
          <DropdownMenuSubContent>
            {Object.entries(SEND_TO_PROVIDERS).map(([key, config]) => (
              <DropdownMenuItem key={key} onClick={() => handleSendTo(key)}>
                <FaExternalLinkAlt className="size-3" />
                {config.label}
              </DropdownMenuItem>
            ))}
          </DropdownMenuSubContent>
        </DropdownMenuSub>
      </DropdownMenuContent>
    </DropdownMenu>
  );
});

export default ActionsMenu;
