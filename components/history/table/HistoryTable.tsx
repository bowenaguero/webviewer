'use client';

import { useState } from 'react';
import { m } from '@/components/motion/m';
import { Button } from '../../ui/button';
import { ArrowDown, ArrowUp, FunnelX, Upload } from 'lucide-react';
import {
  HistoryProvider,
  useHistoryData,
  useHistoryFilters,
  useHistoryPagination,
} from '../context/HistoryContext';
import ToolBar from '../toolbar/ToolBar';
import Link from 'next/link';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../ui/table';
import { COL_WIDTHS } from './config';
import HistoryCard from './HistoryCard';
import HistoryRow from './HistoryRow';
import PaginationMenu from './PaginationMenu';
import ViewerShortcuts from '../ViewerShortcuts';
import CommandPalette from '../CommandPalette';

// Hoisted static component - avoids recreation on parent re-renders
function ClearFiltersButton({ onClick }: { onClick: () => void }) {
  return (
    <Button
      type="button"
      variant="outline"
      onClick={onClick}
      className="mt-4 h-11 border-white/20 bg-transparent text-gray-100 hover:bg-white/10"
    >
      <FunnelX className="size-4" aria-hidden="true" />
      Clear filters
    </Button>
  );
}

function SkeletonRows() {
  return (
    <>
      {Array.from({ length: 8 }, (_, index) => (
        <div
          key={index}
          className="h-8 animate-pulse rounded-sm bg-white/[0.04] motion-reduce:animate-none"
        />
      ))}
    </>
  );
}

export default function HistoryTable() {
  return (
    <HistoryProvider>
      <HistoryGate />
    </HistoryProvider>
  );
}

function HistoryGate() {
  const { ready, dbTotal } = useHistoryData();
  if (!ready) {
    return (
      <div className="mx-auto flex w-full flex-col gap-2 px-3 pt-8 md:w-[90%] md:px-0" role="status">
        <div className="h-10 animate-pulse rounded-sm bg-white/[0.05] motion-reduce:animate-none" />
        <SkeletonRows />
        <span className="sr-only">Loading history</span>
      </div>
    );
  }
  if (dbTotal === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-[calc(100vh-120px)] gap-4 px-6 text-center">
        <h1 className="text-xl font-medium text-gray-50">No history loaded</h1>
        <p className="max-w-md text-sm text-gray-400">
          Upload a browser history file on the home page. Parsing stays in this
          browser.
        </p>
        <Button asChild className="h-11">
          <Link href="/">
            <Upload className="size-4" aria-hidden="true" />
            Upload a file
          </Link>
        </Button>
      </div>
    );
  }
  return <HistoryTableContent />;
}

function EmptyMessage({ iocOnly }: { iocOnly: boolean }) {
  return (
    <>
      <p className="text-sm text-gray-200">{iocOnly ? 'Nothing here matches your IOC list' : 'No rows match'}</p>
      <p className="mt-1 text-sm text-gray-400">
        {iocOnly
          ? 'Clear the filters, or turn off Show matching rows only, to see the full history.'
          : 'Clear the query or filters to see the full history.'}
      </p>
    </>
  );
}

function HistoryTableContent() {
  const { currentItems, totalCount, searching, queryMs, searchReady } = useHistoryData();
  const { clearFilters, sortBy, setSortBy, iocOnly } = useHistoryFilters();
  const { page, setPage, itemsPerPage } = useHistoryPagination();
  const [focused, setFocused] = useState({ page, index: 0 });
  const tabbableIndex = focused.page === page ? focused.index : 0;
  const rowFocus = (index: number) => ({
    tabbable: index === tabbableIndex,
    onRowFocus: () => setFocused({ page, index }),
  });

  return (
    <>
      <h1 className="sr-only">Browser history</h1>
      <ViewerShortcuts />
      <CommandPalette />
      <div
        className="mx-auto w-full px-3 md:w-[90%] md:px-0"
        data-query-ms={queryMs ?? ''}
        data-search-ready={searchReady ? '1' : '0'}
      >
        <ToolBar />
      </div>

      {/* Desktop: Table view (md and up) */}
      <m.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        className="mx-auto mt-4 hidden w-full px-3 md:block md:w-[90%] md:px-0"
      >
      <div className="overflow-hidden rounded-md border border-white/8 bg-gray-950">
        <Table containerClassName="overflow-visible" role="treegrid" aria-label="Browser history">
          <TableHeader className="sticky top-0 z-20 bg-gray-950">
            <TableRow className="border-white/8 hover:bg-transparent">
              <TableHead
                aria-sort={sortBy === 'asc' ? 'ascending' : 'descending'}
                className={`${COL_WIDTHS.time} px-3 text-xs font-medium text-gray-400`}
              >
                <button
                  type="button"
                  onClick={() => setSortBy(sortBy === 'asc' ? 'desc' : 'asc')}
                  className="-my-1.5 inline-flex min-h-6 items-center gap-1 rounded-sm py-1.5 text-gray-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d4d4d8]"
                >
                  Time
                  {sortBy === 'asc' ? (
                    <ArrowUp className="size-3.5" aria-hidden="true" />
                  ) : (
                    <ArrowDown className="size-3.5" aria-hidden="true" />
                  )}
                  <span className="sr-only">{sortBy === 'asc' ? 'oldest first' : 'newest first'}</span>
                </button>
              </TableHead>
              <TableHead className={`${COL_WIDTHS.type} px-2 text-xs font-medium text-gray-400`}>
                Type
              </TableHead>
              <TableHead className={`${COL_WIDTHS.url} px-3 text-xs font-medium text-gray-400`}>
                URL
              </TableHead>
              <TableHead className={`${COL_WIDTHS.title} px-3 text-xs font-medium text-gray-400`}>
                Title
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {searching && currentItems.length === 0 ? (
              <TableRow>
                <TableCell colSpan={4} className="space-y-2 py-3">
                  <SkeletonRows />
                </TableCell>
              </TableRow>
            ) : totalCount === 0 ? null : (
              currentItems.map((item, index) => (
                <HistoryRow
                  key={`${item.url}-${item.visitTime}-${index}`}
                  item={item}
                  {...rowFocus(index)}
                />
              ))
            )}
          </TableBody>
        </Table>
        {totalCount === 0 && !searching && (
          <div className="px-4 py-10 text-center">
            <EmptyMessage iocOnly={iocOnly} />
            <ClearFiltersButton onClick={clearFilters} />
          </div>
        )}
      </div>
      </m.div>

      <m.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        className="mx-auto mt-3 w-full space-y-2 px-3 md:hidden"
      >
        {searching && currentItems.length === 0 ? (
          <div role="status">
            <SkeletonRows />
            <span className="sr-only">Searching</span>
          </div>
        ) : totalCount === 0 ? (
          <div className="rounded-lg border border-white/8 px-4 py-8 text-center">
            <EmptyMessage iocOnly={iocOnly} />
            <ClearFiltersButton onClick={clearFilters} />
          </div>
        ) : (
          currentItems.map((item, index) => (
            <HistoryCard
              key={`card-${item.url}-${item.visitTime}-${index}`}
              item={item}
              {...rowFocus(index)}
            />
          ))
        )}
      </m.div>

      <div className="mx-auto mb-4 mt-4 flex w-full justify-center px-3 md:w-[90%] md:px-0">
        <PaginationMenu
          page={page}
          setPage={setPage}
          itemsPerPage={itemsPerPage}
          count={totalCount}
        />
      </div>
    </>
  );
}
