'use client';

import { X } from 'lucide-react';
import { clauseLabel, parseQuery, removeClause } from '@/lib/query';
import { useHistoryFilters, useHistoryPagination } from '../context/HistoryContext';

export default function FilterChips() {
  const { search, setSearch } = useHistoryFilters();
  const { setPage } = useHistoryPagination();
  const clauses = parseQuery(search).clauses;
  if (!clauses.length) return null;

  return (
    <div className="flex flex-wrap gap-2" aria-label="Active query filters">
      {clauses.map((clause, index) => (
        <button
          key={`${clause.field}-${clause.value}-${index}`}
          type="button"
          className="chip-in inline-flex h-8 max-w-full items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-2.5 text-xs text-gray-200 hover:border-white/25 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gray-400 max-md:h-11"
          onClick={() => {
            setSearch(removeClause(search, index));
            setPage(1);
          }}
          aria-label={`Remove ${clauseLabel(clause)}`}
        >
          <span>{clauseLabel(clause)}</span>
          <X className="size-3" aria-hidden="true" />
        </button>
      ))}
    </div>
  );
}
