'use client';

import { type ReactNode, useState } from 'react';
import type { SendToLink } from '@/lib/send-to';
import { Check, ChevronRight, Copy } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { DETAIL_CHARS, TIP_CHARS, clip } from '@/lib/clip';
import { IconTooltip } from '@/components/ui/close-button';
import { urlRegions } from '@/lib/url-regions';
import HighlightedText from './HighlightedText';
import LookUp from './LookUp';

async function copyValue(value: string, label: string) {
  try {
    await navigator.clipboard.writeText(value);
    toast.success(`${clip(label, 60)} copied`);
  } catch {
    toast.error(`Could not copy ${clip(label, 60).toLowerCase()}`);
  }
}

const REVEAL_ON_HOVER =
  '[@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover/fact:opacity-100 focus-visible:opacity-100 data-[state=delayed-open]:opacity-100 data-[state=instant-open]:opacity-100';

function LongValue({ value, mono }: { value: string; mono: boolean }) {
  const [all, setAll] = useState(false);
  const long = value.length > DETAIL_CHARS;

  return (
    <>
      <span
        tabIndex={all ? 0 : undefined}
        className={`block break-all ${mono ? 'font-mono' : ''} ${
          all ? 'max-h-60 overflow-y-auto rounded-sm border border-white/10 bg-black/20 p-2 text-xs focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-hi' : ''
        }`}
      >
        {all || !long ? (
          mono ? <HighlightedText text={value} regions={urlRegions(value)} /> : value
        ) : (
          clip(value, DETAIL_CHARS)
        )}
      </span>
      {long && (
        <button
          type="button"
          onClick={() => setAll((open) => !open)}
          className="mt-1 block min-h-11 text-xs text-gray-300 underline underline-offset-2 hover:text-gray-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-hi md:min-h-0"
        >
          {all ? 'Show less' : `Show all ${value.length.toLocaleString()} characters`}
        </button>
      )}
    </>
  );
}

function CopyControl({ value, label, copyLabel }: { value: string; label: string; copyLabel?: string }) {
  const [copied, setCopied] = useState(false);
  const name = copied ? `Copied ${label.toLowerCase()}` : clip(copyLabel, TIP_CHARS) || undefined;
  const Icon = copied ? Check : Copy;

  return (
    <IconTooltip label={name}>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={name}
        title={name}
        className={`size-11 shrink-0 text-gray-300 md:size-8 ${REVEAL_ON_HOVER} ${copied ? '[@media(hover:hover)]:opacity-100' : ''}`}
        onClick={async () => {
          await copyValue(value, label);
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1500);
        }}
      >
        <Icon className="size-4" aria-hidden="true" />
      </Button>
    </IconTooltip>
  );
}

function shareLabel(count?: number) {
  if (typeof count !== 'number' || count < 1) return null;
  return `${count.toLocaleString()} in this file`;
}

export interface FactProps {
  label: string;
  value: string;
  count?: number;
  mono?: boolean;
  primary?: boolean;
  wide?: boolean;
  copyLabel?: string;
  copyable?: boolean;
  lookup?: SendToLink[];
  children?: ReactNode;
}

export function Fact({
  label,
  value,
  count,
  mono = false,
  primary = false,
  wide = false,
  copyLabel,
  copyable = true,
  lookup,
  children,
}: FactProps) {
  if (!value) return null;
  const shared = shareLabel(count);
  const size = primary ? 'text-[15px] leading-snug text-gray-50' : 'text-sm text-gray-100';

  return (
    <div className={`group/fact min-w-0 ${wide ? 'sm:col-span-2' : ''}`}>
      <dt className="text-xs font-medium text-gray-400">
        <span>{label}</span>
        {shared && <span className="ml-2 tabular-nums text-gray-500">{shared}</span>}
      </dt>
      <dd className="flex min-w-0 items-start gap-1">
        <div className={`min-w-0 flex-1 py-1 sm:flex-initial md:py-0.5 ${size}`}>
          {children ?? <LongValue value={value} mono={mono} />}
        </div>
        <div className="-my-1 flex shrink-0 items-center md:-my-0.5">
          {lookup && <LookUp links={lookup} value={value} />}
          {copyable && <CopyControl value={value} label={label} copyLabel={copyLabel} />}
        </div>
      </dd>
    </div>
  );
}

export function Facts({ children }: { children: ReactNode }) {
  return <dl className="grid grid-cols-1 gap-x-8 gap-y-2 sm:grid-cols-2 md:gap-y-3">{children}</dl>;
}

export function Chip({ children, tone = 'border-white/20 text-gray-100' }: { children: ReactNode; tone?: string }) {
  return <span className={`inline-flex items-center rounded-sm border px-1.5 py-0.5 text-xs ${tone}`}>{children}</span>;
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-4 border-t border-white/10 pt-3">
      <h3 className="mb-2 text-xs font-medium text-gray-300">{title}</h3>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

export function Disclosure({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="mt-4 border-t border-white/10">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="flex min-h-11 w-full items-center gap-1.5 text-left text-xs text-gray-300 hover:text-gray-50 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-hi md:min-h-9"
      >
        <ChevronRight className={`size-4 shrink-0 transition-transform ${open ? 'rotate-90' : ''}`} aria-hidden="true" />
        <span className="font-medium">{title}</span>
        {hint && <span className="min-w-0 truncate text-gray-500">{clip(hint, TIP_CHARS)}</span>}
      </button>
      {open && <div className="pb-1 pt-1">{children}</div>}
    </div>
  );
}
