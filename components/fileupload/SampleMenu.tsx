'use client';

import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { ChevronDown, FlaskConical } from 'lucide-react';

export interface SampleChoice {
  label: string;
  detail: string;
  /** Loads the whole sample profile instead of one file. */
  profile?: boolean;
  file: string;
}

const PROFILE: SampleChoice = {
  label: 'Chrome profile',
  detail: 'History, bookmarks, logins, cookies, extensions and more',
  profile: true,
  file: '',
};

const HISTORIES: SampleChoice[] = [
  { label: 'Chrome history', detail: 'One History file', file: 'chrome-history.db' },
  { label: 'Edge history', detail: 'One History file', file: 'edge-history.db' },
  { label: 'Firefox history', detail: 'places.sqlite', file: 'firefox-places.sqlite' },
  { label: 'Safari history', detail: 'History.db', file: 'safari-history.db' },
];

export default function SampleMenu({ onChoose }: { onChoose: (sample: SampleChoice) => void }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          className="group min-h-11 gap-1.5 rounded-full px-3 text-sm font-normal text-gray-400 hover:bg-white/[0.06] hover:text-gray-200 data-[state=open]:bg-white/[0.06] data-[state=open]:text-gray-200"
        >
          <FlaskConical className="size-4" aria-hidden="true" />
          Load a sample
          <ChevronDown className="size-3.5 transition-transform group-data-[state=open]:rotate-180" aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent side="bottom" align="center" collisionPadding={12} className="w-[min(18rem,calc(100vw-1.5rem))] border-white/15 bg-[#1c1c22] text-gray-100">
        <DropdownMenuLabel className="text-xs font-normal text-gray-400">Whole profile</DropdownMenuLabel>
        <SampleItem sample={PROFILE} onChoose={onChoose} />
        <DropdownMenuSeparator className="bg-white/10" />
        <DropdownMenuLabel className="text-xs font-normal text-gray-400">History only</DropdownMenuLabel>
        {HISTORIES.map((sample) => (
          <SampleItem key={sample.file} sample={sample} onChoose={onChoose} />
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function SampleItem({ sample, onChoose }: { sample: SampleChoice; onChoose: (sample: SampleChoice) => void }) {
  return (
    <DropdownMenuItem className="min-h-11 flex-col items-start gap-0 focus:bg-white/10 focus:text-gray-50" onSelect={() => onChoose(sample)}>
      <span className="text-sm">{sample.label}</span>
      <span className="text-xs text-gray-400">{sample.detail}</span>
    </DropdownMenuItem>
  );
}
