'use client';

import { useAutoAnimate } from '@formkit/auto-animate/react';
import { IconTooltip } from '@/components/ui/close-button';
import { X } from 'lucide-react';
import { clauseLabel, parseQuery, removeClause } from '@/lib/query';
import { useHistoryFilters, useHistoryPagination } from '../context/HistoryContext';

export default function FilterChips() {
  const { search, setSearch } = useHistoryFilters();
  const { setPage } = useHistoryPagination();
  const [parent] = useAutoAnimate({ duration: 180, easing: 'ease-out' });
  const clauses = parseQuery(search).clauses;
  if (!clauses.length) return null;

  return (
    <div ref={parent} className="flex flex-wrap gap-2" aria-label="Active query filters">
      {clauses.map((clause, index) => (
        <IconTooltip key={`${clause.field}-${clause.value}-${index}`} label={`Remove ${clauseLabel(clause)}`}>
          <button
            type="button"
            className="inline-flex h-8 max-w-full items-center gap-1.5 rounded-full border border-[#6a6a76] bg-[#2c2c34] px-2.5 text-xs font-medium text-[#f4f4f5] hover:border-[#9a9aa6] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d4d4d8] max-md:h-11"
            onClick={() => {
              setSearch(removeClause(search, index));
              setPage(1);
            }}
            aria-label={`Remove ${clauseLabel(clause)}`}
            title={`Remove ${clauseLabel(clause)}`}
          >
            <span>{clauseLabel(clause)}</span>
            <X className="size-3.5 text-[#e4e4e7]" aria-hidden="true" />
          </button>
        </IconTooltip>
      ))}
    </div>
  );
}
