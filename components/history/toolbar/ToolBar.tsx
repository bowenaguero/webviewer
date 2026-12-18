'use client';

import { useHistoryData, useHistoryFilters } from '../context/HistoryContext';
import { IocMenu, openIocSheet } from '../ioc';
import Timeline from '../timeline/Timeline';
import { TimeWarningsButton } from '../timechecks';
import FilterBy from './FilterBy';
import FilterChips from './FilterChips';
import ProfileStrip from './ProfileStrip';
import InvestigationDialogs from './InvestigationDialogs';
import ItemsPerPage from './ItemsPerPage';
import RangeMenu from './RangeMenu';
import SearchBar from './SearchBar';
import SettingsMenu from './SettingsMenu';
import WipeDataButton from './WipeDataButton';
import CountUp from '@/components/motion/CountUp';
import { SessionsMenu } from '@/components/sessions';
import { OverviewButton } from '../overview';
import { useAnnotations } from '@/hooks/useAnnotations';
import { useDismiss } from '@/hooks/useDismiss';
import { useIocMatchCount } from '@/hooks/useIocs';
import { downloadFindings } from '@/lib/annotations-store';
import { type ExportKind, exportHistory } from '@/lib/export-history';
import { toast } from 'sonner';
import {
  ChevronDown,
  Crosshair,
  Database,
  Download,
  FileBraces,
  FileSpreadsheet,
  FileText,
  MoreHorizontal,
  NotebookText,
} from 'lucide-react';
import { memo, useCallback, useState } from 'react';

const ToolBar = memo(function ToolBar() {
  const { totalCount, searching, queryMs } = useHistoryData();
  const timing = searching
    ? 'Searching'
    : queryMs != null
      ? `${queryMs.toLocaleString()} ms`
      : '';

  return (
    <div className="mt-3 flex flex-col gap-2 md:mt-6 md:gap-3">
      <div className="sticky top-0 z-30 -mx-3 flex flex-col gap-2 bg-gray-900 px-3 py-2 md:static md:mx-0 md:bg-transparent md:p-0">
        <div className="flex flex-wrap items-center gap-2">
          <div className="min-w-40 flex-1">
            <SearchBar />
          </div>
          <RangeMenu />
          <SettingsMenu />
        </div>
        <div
          data-results-row
          className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1"
        >
          <div className="flex min-w-0 flex-wrap items-center gap-x-1 gap-y-1">
            <p
              role="status"
              className="whitespace-nowrap text-base font-medium tabular-nums text-gray-50"
            >
              <CountUp value={totalCount} />{' '}
              {totalCount === 1 ? 'result' : 'results'}
            </p>
            {timing && (
              <span
                className="hidden font-mono text-[11px] tabular-nums text-gray-400 sm:inline"
                title="Time to paint this page"
              >
                <span aria-hidden="true">· </span>
                {timing}
              </span>
            )}
            <ItemsPerPage />
          </div>
          <div className="flex shrink-0 items-center gap-1 max-sm:w-full max-sm:flex-wrap max-sm:justify-between">
            <TimeWarningsButton variant="toolbar" />
            <OverviewButton />
            <IocMenu />
            <SessionsMenu />
            <FilterBy variant="mobile" />
            <FilterBy />
            <MoreMenu />
          </div>
        </div>
      </div>
      <TimeWarningsButton variant="mobile" />
      <ProfileStrip />
      <FilterChips />
      <InvestigationDialogs />
      <Timeline />
      <FilterBy variant="sheet" />
    </div>
  );
});

function MoreMenu() {
  const [open, setOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const { totalCount } = useHistoryData();
  const { timeZone } = useHistoryFilters();
  const iocMatches = useIocMatchCount();
  const { items: notes } = useAnnotations();
  const countLabel = `Export ${totalCount.toLocaleString()} ${totalCount === 1 ? 'result' : 'results'}`;

  const root = useDismiss(open, () => setOpen(false));

  const exportAs = useCallback(
    async (kind: ExportKind) => {
      setOpen(false);
      try {
        await exportHistory(kind, timeZone);
      } catch {
        toast.error('Export failed');
      }
    },
    [timeZone],
  );

  return (
    <div ref={root} className="relative max-sm:ml-auto">
      <button
        type="button"
        aria-label="More actions"
        aria-expanded={open}
        onClick={() => {
          setExportOpen(false);
          setOpen((value) => !value);
        }}
        className="inline-flex size-11 items-center justify-center rounded-md text-[#d4d4d8] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d4d4d8] md:size-9"
      >
        <MoreHorizontal className="size-4" aria-hidden="true" />
      </button>
      <div
        className={
          open
            ? 'absolute right-0 z-40 mt-1 w-72 rounded-md border border-white/15 bg-[#16161a] p-1 shadow-xl'
            : 'hidden'
        }
      >
        <button
          type="button"
          aria-expanded={exportOpen}
          aria-controls="export-formats"
          onClick={() => setExportOpen((value) => !value)}
          className="flex h-11 w-full items-center gap-2 rounded-sm px-3 text-left text-sm text-gray-100 hover:bg-white/10"
        >
          <Download className="size-4" aria-hidden="true" />
          <span className="flex-1">{countLabel}</span>
          <ChevronDown
            className={`size-4 transition-transform ${exportOpen ? 'rotate-180' : ''}`}
            aria-hidden="true"
          />
        </button>
        <div
          id="export-formats"
          role="group"
          aria-label="Export format"
          className={exportOpen ? 'pl-4' : 'hidden'}
        >
          <button
            type="button"
            onClick={() => exportAs('csv')}
            className="flex h-11 w-full items-center gap-2 rounded-sm px-3 text-left text-sm text-gray-100 hover:bg-white/10"
          >
            <FileText className="size-4" aria-hidden="true" />
            CSV
          </button>
          <button
            type="button"
            onClick={() => exportAs('json')}
            className="flex h-11 w-full items-center gap-2 rounded-sm px-3 text-left text-sm text-gray-100 hover:bg-white/10"
          >
            <FileBraces className="size-4" aria-hidden="true" />
            JSON
          </button>
          <button
            type="button"
            onClick={() => exportAs('xlsx')}
            className="flex h-11 w-full items-center gap-2 rounded-sm px-3 text-left text-sm text-gray-100 hover:bg-white/10"
          >
            <FileSpreadsheet className="size-4" aria-hidden="true" />
            XLSX
          </button>
          <button
            type="button"
            onClick={() => exportAs('sqlite')}
            className="flex h-11 w-full items-center gap-2 rounded-sm px-3 text-left text-sm text-gray-100 hover:bg-white/10"
          >
            <Database className="size-4" aria-hidden="true" />
            SQLite
          </button>
          <button
            type="button"
            disabled={!notes.length}
            onClick={() => {
              downloadFindings(timeZone);
              setOpen(false);
            }}
            className="flex h-11 w-full items-center gap-2 rounded-sm px-3 text-left text-sm text-gray-100 hover:bg-white/10 disabled:text-gray-500 disabled:hover:bg-transparent"
          >
            <NotebookText className="size-4" aria-hidden="true" />
            {`Findings report (${notes.length})`}
          </button>
        </div>
        <button
          type="button"
          onClick={() => {
            setOpen(false);
            openIocSheet();
          }}
          className="flex h-11 w-full items-center gap-2 rounded-sm px-3 text-left text-sm text-gray-100 hover:bg-white/10 md:hidden"
        >
          <Crosshair className="size-4" aria-hidden="true" />
          {iocMatches != null
            ? `Match IOCs (${iocMatches.toLocaleString()})`
            : 'Match IOCs'}
        </button>
        <WipeDataButton className="w-full" onWiped={() => setOpen(false)} />
      </div>
    </div>
  );
}

export default ToolBar;
