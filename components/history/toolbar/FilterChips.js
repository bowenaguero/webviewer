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
          className="inline-flex h-8 items-center gap-1.5 rounded-sm border border-gray-800 px-2 text-xs text-gray-300 hover:border-gray-600 hover:text-gray-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-500"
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
