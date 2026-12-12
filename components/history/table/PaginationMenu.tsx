'use client';

import { type ComponentProps, type MouseEvent, memo, useCallback, useMemo } from 'react';
import { Button } from '../../ui/button';
import { PAGINATION } from './config';
import { IconTooltip } from '@/components/ui/close-button';
import {
  ChevronFirst,
  ChevronLast,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';

const PaginationMenu = memo(function PaginationMenu({
  page,
  setPage,
  itemsPerPage,
  count,
  style,
}: {
  page: number;
  setPage: (value: number) => void;
  itemsPerPage: number;
  count: number;
  style?: 'compact';
}) {
  const totalPages = Math.ceil(count / itemsPerPage);
  const canGoPrev = page > 1;
  const canGoNext = page < totalPages;

  const handleFirst = useCallback(() => setPage(1), [setPage]);
  const handlePrev = useCallback(() => {
    if (page > 1) setPage(page - 1);
  }, [page, setPage]);
  const handleNext = useCallback(() => {
    if (page < totalPages) setPage(page + 1);
  }, [page, totalPages, setPage]);
  const handleLast = useCallback(() => setPage(totalPages), [setPage, totalPages]);
  const handlePageClick = useCallback(
    (e: MouseEvent<HTMLButtonElement>) => {
      const pageNum = Number(e.currentTarget.dataset.page);
      setPage(pageNum);
    },
    [setPage],
  );

  // Memoize page numbers calculation
  const pageNumbers = useMemo(() => {
    const pages: number[] = [];
    const maxVisible = PAGINATION.maxVisiblePages;

    let start = Math.max(1, page - Math.floor(maxVisible / 2));
    const end = Math.min(totalPages, start + maxVisible - 1);

    if (end - start + 1 < maxVisible) {
      start = Math.max(1, end - maxVisible + 1);
    }

    for (let i = start; i <= end; i++) {
      pages.push(i);
    }

    return pages;
  }, [page, totalPages]);

  if (totalPages <= 1) return null;

  return (
    <div className="flex items-center gap-1">
      <PageButton label="First page" onClick={handleFirst} disabled={!canGoPrev}>
        <ChevronFirst className="size-4" aria-hidden="true" />
      </PageButton>
      <PageButton label="Previous page" onClick={handlePrev} disabled={!canGoPrev}>
        <ChevronLeft className="size-4" aria-hidden="true" />
      </PageButton>

      {style !== 'compact' && (
        <>
          <span className="px-3 text-sm tabular-nums text-gray-200 md:hidden" aria-live="polite">
            Page {page} of {totalPages.toLocaleString()}
          </span>
          {pageNumbers.map((pageNum) => (
            <Button
              key={pageNum}
              variant={pageNum === page ? 'secondary' : 'ghost'}
              size="sm"
              data-page={pageNum}
              onClick={handlePageClick}
              className={`hidden md:inline-flex ${
                pageNum === page
                  ? 'bg-gray-700 text-white'
                  : 'text-gray-400 hover:bg-gray-800'
              }`}
              aria-label={`Page ${pageNum}`}
              aria-current={pageNum === page ? 'page' : undefined}
            >
              {pageNum}
            </Button>
          ))}
        </>
      )}

      {style === 'compact' && (
        <span className="text-gray-400 text-sm px-2">{page}</span>
      )}

      <PageButton label="Next page" onClick={handleNext} disabled={!canGoNext}>
        <ChevronRight className="size-4" aria-hidden="true" />
      </PageButton>
      <PageButton label="Last page" onClick={handleLast} disabled={!canGoNext}>
        <ChevronLast className="size-4" aria-hidden="true" />
      </PageButton>
    </div>
  );
});

function PageButton({ label, children, ...props }: ComponentProps<typeof Button> & { label: string }) {
  return (
    <IconTooltip label={label}>
      <Button
        variant="ghost"
        size="icon"
        aria-label={label}
        title={label}
        className="size-11 text-gray-200 hover:bg-white/10 md:size-8"
        {...props}
      >
        {children}
      </Button>
    </IconTooltip>
  );
}

export default PaginationMenu;
