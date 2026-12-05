'use client';

import { Input } from '../../ui/input';
import { Button } from '../../ui/button';
import { SEARCH_DEBOUNCE_MS } from '@/lib/constants/index';
import { useCallback, useRef, useState } from 'react';
import { FaSearch } from 'react-icons/fa';
import { X } from 'lucide-react';
import { mergeQuery, parseQuery, removeClause } from '@/lib/query';
import { useHistoryFilters, useHistoryPagination } from '../context/HistoryContext';

export default function SearchBar() {
  const { search, setSearch, regex, setRegex } = useHistoryFilters();
  const { setPage } = useHistoryPagination();
  const freeText = parseQuery(search).text;
  const [inputValue, setInputValue] = useState(freeText);
  const [trackedSearch, setTrackedSearch] = useState(freeText);
  const timeoutRef = useRef(null);

  if (freeText !== trackedSearch) {
    setTrackedSearch(freeText);
    setInputValue(freeText);
  }

  const handleChange = useCallback(
    (event) => {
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
    (event) => {
      if (event.key !== 'Backspace' || inputValue) return;
      const parsed = parseQuery(search);
      if (!parsed.clauses.length) return;
      event.preventDefault();
      setSearch(removeClause(search, parsed.clauses.length - 1));
      setPage(1);
    },
    [inputValue, search, setPage, setSearch],
  );

  const handleRegex = useCallback(() => {
    setRegex(!regex);
    setPage(1);
  }, [regex, setRegex, setPage]);

  return (
    <div className="flex w-full items-center gap-2">
      <div className="relative flex-1">
        <FaSearch className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-gray-500" />
        <Input
          value={inputValue}
          id="history-search"
          placeholder="Search, or host:example.com"
          aria-label="Search history"
          title="Type host:example.com and it becomes a chip. Backspace in an empty box removes the last chip."
          onKeyDown={handleKeyDown}
          className="h-11 rounded-md border border-white/10 bg-white/[0.03] pl-9 pr-9 text-sm text-gray-100 placeholder:text-gray-500 hover:border-white/20 focus-visible:border-gray-400 md:h-10"
          onChange={handleChange}
        />
        {inputValue && (
          <Button
            variant="ghost"
            size="icon-sm"
            className="absolute right-1 top-1/2 -translate-y-1/2 hover:bg-transparent hover:opacity-50"
            onClick={handleClear}
            aria-label="Clear search"
          >
            <X className="size-4" />
          </Button>
        )}
      </div>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        aria-pressed={regex}
        aria-label={regex ? 'Regex search on' : 'Regex search off'}
        onClick={handleRegex}
        className={`h-11 shrink-0 px-2 text-xs md:h-10 ${
          regex ? 'text-gray-100' : 'text-gray-500'
        } hover:bg-transparent hover:text-gray-200`}
      >
        Regex
      </Button>
    </div>
  );
}
