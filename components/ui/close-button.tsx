'use client';

import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { X } from 'lucide-react';
import type { ComponentProps, MouseEventHandler, ReactElement, ReactNode } from 'react';

export function IconTooltip({
  label,
  side = 'bottom',
  children,
}: {
  label: ReactNode;
  side?: ComponentProps<typeof TooltipContent>['side'];
  children: ReactElement;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side={side}>{label}</TooltipContent>
    </Tooltip>
  );
}

export function CloseButton({
  label = 'Close',
  onClick,
  className,
  disabled = false,
}: {
  label?: string;
  onClick?: MouseEventHandler<HTMLButtonElement>;
  className?: string;
  disabled?: boolean;
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className={cn('size-11 shrink-0 text-gray-100 hover:bg-white/10 md:size-9', className)}
    >
      <X className="size-4" aria-hidden="true" />
    </Button>
  );
}
