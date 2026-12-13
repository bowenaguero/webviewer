'use client';

import { useEffect } from 'react';
import { useHistoryData, useHistoryFilters, useHistoryPagination } from './context/HistoryContext';

export default function ViewerShortcuts() {
  const { totalCount } = useHistoryData();
  const { clearFilters, setSearch } = useHistoryFilters();
  const { page, setPage, itemsPerPage } = useHistoryPagination();

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target;
      const typing =
        target instanceof HTMLElement &&
        Boolean(target.closest('input, textarea, select, [contenteditable="true"]'));

      if (event.key === '/' && !typing) {
        event.preventDefault();
        document.getElementById('history-search')?.focus();
        return;
      }

      if (event.key === 'Escape') {
        if (document.querySelector('dialog[open], [role="menu"]')) return;
        if (target instanceof HTMLElement && target.id === 'history-search') {
          setSearch('');
          target.blur();
          return;
        }
        if (!typing) clearFilters();
        return;
      }

      if (typing) return;
      const totalPages = Math.max(1, Math.ceil(totalCount / itemsPerPage));
      if (event.key === ']' && page < totalPages) {
        event.preventDefault();
        setPage(page + 1);
      }
      if (event.key === '[' && page > 1) {
        event.preventDefault();
        setPage(page - 1);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [clearFilters, itemsPerPage, page, setPage, setSearch, totalCount]);

  return null;
}
