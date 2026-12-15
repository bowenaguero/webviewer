'use client';

import { Check, Copy, Download, Search } from 'lucide-react';
import { useDeferredValue, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { downloadBlob } from '@/lib/export';
import { type Entry, type Facet, type FacetName, type Side, facetCsv, matches } from '@/lib/session-compare';
import { cn } from '@/lib/utils';
import { count, seenRange } from './format';
import { SIDE } from './sides';

const PAGE = 50;

export const FACETS: { name: FacetName; label: string; one: string; many: string }[] = [
  { name: 'sites', label: 'Sites', one: 'site', many: 'sites' },
  { name: 'pages', label: 'Pages', one: 'page', many: 'pages' },
  { name: 'downloads', label: 'Downloads', one: 'download', many: 'downloads' },
  { name: 'extensions', label: 'Extensions', one: 'extension', many: 'extensions' },
  { name: 'searches', label: 'Searches', one: 'search', many: 'searches' },
];

const SIDES: { side: Side; label: string; dot: string }[] = [
  { side: 'shared', label: 'In both', dot: SIDE.shared.bar },
  { side: 'onlyA', label: 'Only in A', dot: SIDE.a.bar },
  { side: 'onlyB', label: 'Only in B', dot: SIDE.b.bar },
];

const NOTE: Record<FacetName, string> = {
  sites: 'Sites are compared by their main domain, so mail.example.com and www.example.com count as example.com.',
  pages: 'Pages are compared without their query or anchor, so tracking parameters do not split one page in two.',
  downloads: 'Downloads match on the file hash when the browser saved one, and on the file name otherwise.',
  extensions: 'Extensions match on their ID.',
  searches: 'Search words are compared without case.',
};

function Seen({ side, seen, day }: { side: 'a' | 'b'; seen: NonNullable<Entry['a']>; day: (time: number) => string }) {
  const range = seenRange(seen, day);
  return (
    <span className="flex min-w-0 items-baseline gap-1.5">
      <span className={cn('w-3 shrink-0 text-[11px] font-semibold', SIDE[side].text)} aria-hidden="true">
        {SIDE[side].letter}
      </span>
      <span className="sr-only">Session {SIDE[side].letter}: </span>
      <span className="tabular-nums text-gray-200">{count(seen.count)}</span>
      {range && <span className="truncate text-gray-500">{range}</span>}
    </span>
  );
}

function Row({ entry, day, mono }: { entry: Entry; day: (time: number) => string; mono: boolean }) {
  return (
    <li className="px-3 py-2">
      <p className={cn('truncate text-sm text-gray-100', mono && 'font-mono text-[13px]')} title={entry.label}>
        {entry.label}
      </p>
      {entry.detail && (
        <p className="truncate text-xs text-gray-400" title={entry.detail}>
          {entry.detail}
        </p>
      )}
      <div className="mt-0.5 flex flex-col gap-x-6 gap-y-0.5 text-xs sm:flex-row">
        {entry.a && <Seen side="a" seen={entry.a} day={day} />}
        {entry.b && <Seen side="b" seen={entry.b} day={day} />}
      </div>
    </li>
  );
}

export default function FacetPanel({
  facetName,
  facet,
  day,
  capped,
}: {
  facetName: FacetName;
  facet: Facet;
  day: (time: number) => string;
  capped: boolean;
}) {
  const info = FACETS.find((item) => item.name === facetName) ?? FACETS[0];
  const [side, setSide] = useState<Side>('shared');
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(PAGE);
  const [copied, setCopied] = useState(false);
  const needle = useDeferredValue(query.trim().toLowerCase());

  const entries = facet[side];
  const found = useMemo(() => entries.filter((entry) => matches(entry, needle)), [entries, needle]);
  const shown = found.slice(0, limit);
  const sideLabel = SIDES.find((item) => item.side === side)?.label ?? '';

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(found.map((entry) => entry.label).join('\n'));
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
      toast.success(`Copied ${count(found.length)} ${found.length === 1 ? info.one : info.many}`);
    } catch {
      toast.error('Could not copy to the clipboard');
    }
  };

  const save = () => {
    const slug = `${info.name}-${side === 'shared' ? 'shared' : side === 'onlyA' ? 'only-a' : 'only-b'}`;
    downloadBlob(`compare-${slug}.csv`, new Blob([facetCsv(found)], { type: 'text/csv' }));
  };

  const choose = (next: Side) => {
    setSide(next);
    setLimit(PAGE);
  };

  return (
    <section id="compare-panel" aria-label={`${info.label} compared`} className="rounded-lg border border-white/10 bg-[#121214]">
      <div className="flex flex-col gap-3 border-b border-white/10 p-3">
        <div role="group" aria-label="Show" className="grid grid-cols-3 gap-1 rounded-md bg-black/30 p-1">
          {SIDES.map((item) => (
            <button
              key={item.side}
              type="button"
              aria-pressed={side === item.side}
              onClick={() => choose(item.side)}
              className={cn(
                'flex min-h-11 flex-col items-center justify-center gap-0.5 rounded px-1 text-xs text-gray-300 hover:bg-white/5 sm:min-h-9 sm:flex-row sm:gap-1.5 sm:text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-gray-200',
                side === item.side && 'bg-white/10 text-gray-50',
              )}
            >
              <span className="flex items-center gap-1.5">
                <span aria-hidden="true" className={cn('size-2 rounded-full', item.dot)} />
                {item.label}
              </span>
              <span className="tabular-nums text-gray-400">{count(facet[item.side].length)}</span>
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-gray-500" aria-hidden="true" />
            <input
              aria-label={`Search ${info.many}`}
              placeholder={`Search ${info.many}`}
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setLimit(PAGE);
              }}
              className="h-11 w-full rounded-md border border-white/15 bg-[#1c1c22] pl-9 pr-3 text-sm text-gray-100 placeholder:text-gray-500 md:h-9 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gray-200"
            />
          </div>
          <Button
            type="button"
            variant="ghost"
            onClick={copy}
            disabled={!found.length}
            aria-label={`Copy ${found.length} ${found.length === 1 ? info.one : info.many}`}
            className="size-11 border border-white/15 text-gray-200 hover:bg-white/10 md:size-9"
          >
            {copied ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={save}
            disabled={!found.length}
            aria-label="Download as CSV"
            className="size-11 border border-white/15 text-gray-200 hover:bg-white/10 md:size-9"
          >
            <Download className="size-4" aria-hidden="true" />
          </Button>
        </div>
      </div>

      {found.length ? (
        <>
          <ul aria-label={`${sideLabel} ${info.many}`} className="divide-y divide-white/10">
            {shown.map((entry) => (
              <Row key={entry.key} entry={entry} day={day} mono={facetName === 'sites' || facetName === 'pages'} />
            ))}
          </ul>
          <div className="flex items-center justify-between gap-2 border-t border-white/10 p-3 text-xs text-gray-400">
            <span role="status">
              Showing {count(shown.length)} of {count(found.length)}
            </span>
            {shown.length < found.length && (
              <Button
                type="button"
                variant="ghost"
                onClick={() => setLimit((value) => value + PAGE * 4)}
                className="h-11 border border-white/15 text-gray-100 hover:bg-white/10 md:h-9"
              >
                Show {count(Math.min(PAGE * 4, found.length - shown.length))} more
              </Button>
            )}
          </div>
        </>
      ) : (
        <p role="status" className="px-3 py-8 text-center text-sm text-gray-400">
          {needle
            ? `No ${info.many} match “${query.trim()}”.`
            : side === 'shared'
              ? `No ${info.many} in common.`
              : `Nothing here. Every ${info.one} in ${side === 'onlyA' ? 'A' : 'B'} is also in ${side === 'onlyA' ? 'B' : 'A'}.`}
        </p>
      )}
      <p className="border-t border-white/10 px-3 py-2 text-xs text-gray-500">
        {NOTE[facetName]}
        {facetName === 'pages' && capped && ' Very large histories are cut off at 400,000 distinct pages.'}
      </p>
    </section>
  );
}
