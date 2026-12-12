'use client';

import { Input } from '../../ui/input';
import { Button } from '../../ui/button';
import { IconTooltip } from '@/components/ui/close-button';
import { SEARCH_DEBOUNCE_MS } from '@/lib/constants/index';
import { type ChangeEvent, type KeyboardEvent, useCallback, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import { SEARCH_MAX_CHARS } from '@/lib/clip';
import { mergeQuery, parseQuery, removeClause } from '@/lib/query';
import { useHistoryFilters, useHistoryPagination } from '../context/HistoryContext';

export default function SearchBar() {
  const { search, setSearch } = useHistoryFilters();
  const { setPage } = useHistoryPagination();
  const freeText = parseQuery(search).text;
  const [inputValue, setInputValue] = useState(freeText);
  const [trackedSearch, setTrackedSearch] = useState(freeText);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  if (freeText !== trackedSearch) {
    setTrackedSearch(freeText);
    setInputValue(freeText);
  }

  const handleChange = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => {
      const value = event.target.value;
      setInputValue(value);

      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }

      timeoutRef.current = setTimeout(() => {
        const next = mergeQuery(search, value);
        const text = parseQuery(next).text;
        setTrackedSearch(text);
        setInputValue(text);
        setSearch(next);
        setPage(1);
      }, SEARCH_DEBOUNCE_MS);
    },
    [search, setSearch, setPage],
  );

  const handleClear = useCallback(() => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }
    setInputValue('');
    setSearch('');
    setPage(1);
  }, [setSearch, setPage]);

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLInputElement>) => {
      if (event.key !== 'Backspace' || inputValue) return;
      const parsed = parseQuery(search);
      if (!parsed.clauses.length) return;
      event.preventDefault();
      setSearch(removeClause(search, parsed.clauses.length - 1));
      setPage(1);
    },
    [inputValue, search, setPage, setSearch],
  );

  return (
    <div className="flex w-full items-center gap-2">
      <div className="relative flex-1">
        <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-gray-400" aria-hidden="true" />
        <Input
          value={inputValue}
          id="history-search"
          placeholder="Search, or host:example.com"
          aria-label="Search history"
          maxLength={SEARCH_MAX_CHARS}
          title="Type host:example.com and it becomes a chip. Backspace in an empty box removes the last chip."
          onKeyDown={handleKeyDown}
          className={`h-11 rounded-md border border-white/10 bg-white/[0.03] pl-9 text-sm text-gray-100 placeholder:text-gray-400 hover:border-white/20 focus-visible:border-gray-400 md:h-10 ${inputValue ? 'pr-9' : 'pr-3'}`}
          onChange={handleChange}
        />
        {inputValue && (
          <IconTooltip label="Clear search">
            <Button
              variant="ghost"
              size="icon"
              className="absolute right-1 top-1/2 size-9 -translate-y-1/2 text-gray-200 hover:bg-white/10"
              onClick={handleClear}
              aria-label="Clear search"
              title="Clear search"
            >
              <X className="size-4" aria-hidden="true" />
            </Button>
          </IconTooltip>
        )}
      </div>
    </div>
  );
}
