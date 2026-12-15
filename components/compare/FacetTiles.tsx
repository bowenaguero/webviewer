'use client';

import type { Comparison, FacetName } from '@/lib/session-compare';
import { cn } from '@/lib/utils';
import { count } from './format';
import { FACETS } from './FacetPanel';

export default function FacetTiles({
  comparison,
  active,
  onPick,
}: {
  comparison: Comparison;
  active: FacetName;
  onPick: (name: FacetName) => void;
}) {
  return (
    <div role="group" aria-label="What to compare" className="grid grid-cols-6 gap-2 md:grid-cols-5">
      {FACETS.map((facet, index) => {
        const data = comparison.facets[facet.name];
        const total = data.shared.length + data.onlyA.length + data.onlyB.length;
        return (
          <button
            key={facet.name}
            type="button"
            aria-pressed={active === facet.name}
            aria-controls="compare-panel"
            onClick={() => onPick(facet.name)}
            className={cn(
              'min-h-[4.5rem] rounded-lg border px-3 py-2 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-gray-200',
              index < 3 ? 'col-span-2' : 'col-span-3',
              'md:col-span-1',
              active === facet.name
                ? 'border-emerald-300/50 bg-emerald-300/10'
                : 'border-white/10 bg-[#121214] hover:bg-white/[0.06]',
            )}
          >
            <span className="block text-xs text-gray-400">{facet.label}</span>
            <span className="mt-0.5 block text-xl font-semibold tabular-nums text-emerald-200">
              {count(data.shared.length)}
            </span>
            <span className="block truncate text-xs text-gray-500">of {count(total)} total</span>
          </button>
        );
      })}
    </div>
  );
}
