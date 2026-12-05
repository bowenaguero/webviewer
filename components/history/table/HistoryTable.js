'use client';

import { Button } from '../../ui/button';
import {
  HistoryProvider,
  useHistoryData,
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
import { Loader2 } from 'lucide-react';

// Hoisted static component - avoids recreation on parent re-renders
const SearchingRow = (
  <TableRow>
    <TableCell colSpan={5} className="py-8 bg-gray-900">
      <div className="flex justify-center items-center">
        <Loader2 className="size-6 animate-spin text-gray-500 motion-reduce:animate-none" />
      </div>
    </TableCell>
  </TableRow>
);

const MobileSearchingSpinner = (
  <div className="flex justify-center py-8">
    <Loader2 className="size-6 animate-spin text-gray-500 motion-reduce:animate-none" />
  </div>
);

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
      <div className="flex items-center justify-center h-[calc(100vh-120px)]" role="status">
        <Loader2 className="size-12 animate-spin text-gray-500 motion-reduce:animate-none" />
        <span className="sr-only">Loading history</span>
      </div>
    );
  }
  if (dbTotal === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-[calc(100vh-120px)] gap-4 px-6 text-center">
        <h1 className="text-xl font-medium">No history loaded</h1>
        <p className="max-w-md text-sm text-gray-400">
          Upload a browser history file on the home page. Parsing stays in this
          browser.
        </p>
        <Button asChild>
          <Link href="/">Upload a file</Link>
        </Button>
      </div>
    );
  }
  return <HistoryTableContent />;
}

function HistoryTableContent() {
  const { currentItems, totalCount, searching, queryMs, searchReady } = useHistoryData();
  const { page, setPage, itemsPerPage } = useHistoryPagination();

  return (
    <>
      <ViewerShortcuts />
      <div
        className="mx-auto w-full px-3 md:w-[90%] md:px-0"
        data-query-ms={queryMs ?? ''}
        data-search-ready={searchReady ? '1' : '0'}
      >
        <ToolBar />
      </div>

      {/* Desktop: Table view (md and up) */}
      <div className="mx-auto hidden w-full px-3 md:block md:w-[90%] md:px-0">
      <div className="bg-gray-950 border border-gray-800 rounded-md overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="bg-transparent border-gray-800 hover:bg-transparent">
              <TableHead className={COL_WIDTHS.actions} />
              <TableHead
                className={`${COL_WIDTHS.time} text-gray-500 text-sm px-3`}
              >
                Time
              </TableHead>
              <TableHead
                className={`${COL_WIDTHS.type} text-gray-500 text-sm px-2`}
              >
                Type
              </TableHead>
              <TableHead
                className={`${COL_WIDTHS.url} text-gray-500 text-sm px-3`}
              >
                URL
              </TableHead>
              <TableHead
                className={`${COL_WIDTHS.title} text-gray-500 text-sm px-3`}
              >
                Title
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {searching && currentItems.length === 0
              ? SearchingRow
              : currentItems.map((item, index) => (
                  <HistoryRow
                    key={`${item.url}-${item.visitTime}-${index}`}
                    item={item}
                  />
                ))}
          </TableBody>
        </Table>
      </div>
      </div>

      <div className="mx-auto w-full space-y-3 px-3 md:hidden">
        {searching && currentItems.length === 0
          ? MobileSearchingSpinner
          : currentItems.map((item, index) => (
              <HistoryCard
                key={`card-${item.url}-${item.visitTime}-${index}`}
                item={item}
              />
            ))}
      </div>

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
