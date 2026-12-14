'use client';

import { memo } from 'react';
import { Check } from 'lucide-react';
import { SOURCE_KINDS, SOURCE_LABELS, type SourceKind, type SourceSummary, sourceDetail } from '@/lib/visit-source';
import { useHistoryFilters } from '../context/HistoryContext';

const HELP: Record<SourceKind, string> = {
  device: sourceDetail('This device'),
  synced: sourceDetail('Synced'),
  extension: sourceDetail('Extension'),
  imported: sourceDetail('Imported from another browser'),
};

// Only a file that holds a visit made somewhere else has anything to tell apart.
export function hasOtherSources(summary: SourceSummary | null): summary is SourceSummary {
  return Boolean(summary?.kinds.some(({ kind }) => kind !== 'device'));
}

const VisitSourceFilter = memo(function VisitSourceFilter({ summary }: { summary: SourceSummary }) {
  const { src, setSrc } = useHistoryFilters();

  const chosen = src.split(',').filter(Boolean) as SourceKind[];
  const toggle = (kind: SourceKind) =>
    setSrc(
      SOURCE_KINDS.filter((item) => (item === kind ? !chosen.includes(kind) : chosen.includes(item))).join(','),
    );

  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs text-[#a1a1aa]">
        Where each visit was made. A visit made on this device has no tag in the list.
      </p>
      <div className="flex flex-col gap-1.5" role="group" aria-label="Visit source">
        {summary.kinds.map(({ kind, count }) => {
          const pressed = chosen.includes(kind);
          return (
            <button
              key={kind}
              type="button"
              aria-pressed={pressed}
              onClick={() => toggle(kind)}
              title={HELP[kind]}
              className={`flex min-h-11 items-center rounded-sm border px-2 py-1.5 text-left md:min-h-8 ${
                pressed ? 'border-sky-300/50 bg-sky-300/10 text-sky-100' : 'border-white/20 text-[#d4d4d8]'
              }`}
            >
              <span className="flex w-full items-center justify-between gap-2 text-sm font-medium md:text-xs">
                <span className="flex items-center gap-1.5">
                  <Check className={`size-3.5 ${pressed ? '' : 'invisible'}`} aria-hidden="true" />
                  {SOURCE_LABELS[kind]}
                </span>
                <span className="tabular-nums text-[#a1a1aa]">{count.toLocaleString()}</span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
});

export default VisitSourceFilter;
