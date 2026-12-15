'use client';

import { Command } from 'cmdk';
import type { LucideIcon } from 'lucide-react';
import { type ReactNode, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { GUIDE_PATH } from '@/components/guide';
import { type ExportKind, exportHistory } from '@/lib/export-history';
import { useHistoryFilters, useHistoryPagination } from './context/HistoryContext';
import { openIocSheet } from './ioc';
import { openOverview } from './overview';
import { useDensity } from './useDensity';
import { CloseButton } from '@/components/ui/close-button';
import {
  ArrowDownWideNarrow,
  ArrowUpWideNarrow,
  CircleQuestionMark,
  Crosshair,
  Eraser,
  LayoutDashboard,
  Eye,
  Database,
  FileBraces,
  FileSpreadsheet,
  FileText,
  GitCompare,
  Rows3,
  Search,
  Trash2,
} from 'lucide-react';

export default function CommandPalette() {
  const [open, setOpen] = useState(false);
  const { clearFilters, setSortBy, setSeen, seen, timeZone, showField } = useHistoryFilters();
  const { page, setPage } = useHistoryPagination();
  const { density, setDensity } = useDensity();
  const router = useRouter();

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setOpen((value) => !value);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const run = (action: () => unknown) => {
    action();
    setOpen(false);
  };

  const exportAs = (kind: ExportKind) => {
    run(() => exportHistory(kind, timeZone).catch(() => toast.error('Export failed')));
  };

  return (
    <Command.Dialog
      open={open}
      onOpenChange={setOpen}
      label="Commands"
      overlayClassName="fixed inset-0 z-50 bg-black/60"
      contentClassName="fixed left-1/2 top-[12vh] z-50 w-[min(32rem,calc(100%-1.5rem))] -translate-x-1/2 overflow-hidden rounded-lg border border-white/10 bg-gray-950 text-gray-100 shadow-2xl"
    >
      <div className="flex items-center border-b border-white/10">
        <Command.Input
          placeholder="Type a command"
          className="h-12 w-full bg-transparent px-3 text-sm outline-none placeholder:text-gray-400"
        />
        <CloseButton label="Close commands" onClick={() => setOpen(false)} className="mr-1" />
      </div>
      <Command.List className="max-h-80 overflow-y-auto p-2">
        <Command.Empty className="px-2 py-3 text-sm text-gray-400">No commands</Command.Empty>
        <Command.Group heading="Query" className="px-2 py-1 text-[11px] text-gray-400">
          <PaletteItem icon={Search} onSelect={() => run(() => document.getElementById('history-search')?.focus())}>
            Focus the search box
          </PaletteItem>
          <PaletteItem icon={Eraser} onSelect={() => run(clearFilters)}>
            Clear filters and search
          </PaletteItem>
          <PaletteItem
            icon={Trash2}
            destructive
            onSelect={() => run(() => document.querySelector<HTMLElement>('[data-wipe-trigger]')?.click())}
          >
            Start over
          </PaletteItem>
          <PaletteItem icon={LayoutDashboard} onSelect={() => run(() => openOverview())}>
            Open the overview
          </PaletteItem>
          <PaletteItem icon={Crosshair} onSelect={() => run(() => openIocSheet())}>
            Open the IOC list
          </PaletteItem>
          <PaletteItem icon={Search} onSelect={() => run(() => showField('search', '*'))}>
            Show only searches
          </PaletteItem>
          <PaletteItem icon={Eye} onSelect={() => run(() => setSeen(seen == null ? 1 : null))}>
            {seen == null ? 'Only hosts seen 1 time or fewer' : 'Show every host'}
          </PaletteItem>
        </Command.Group>
        <Command.Group heading="View" className="px-2 py-1 text-[11px] text-gray-400">
          <PaletteItem icon={ArrowDownWideNarrow} onSelect={() => run(() => setSortBy('desc'))}>
            Sort newest first
          </PaletteItem>
          <PaletteItem icon={ArrowUpWideNarrow} onSelect={() => run(() => setSortBy('asc'))}>
            Sort oldest first
          </PaletteItem>
          <PaletteItem icon={Rows3} onSelect={() => run(() => setDensity(density === 'compact' ? 'comfortable' : 'compact'))}>
            {density === 'compact' ? 'Use comfortable rows' : 'Use compact rows'}
          </PaletteItem>
          <PaletteItem onSelect={() => run(() => setPage(Math.max(1, page - 1)))}>Previous page</PaletteItem>
          <PaletteItem onSelect={() => run(() => setPage(page + 1))}>Next page</PaletteItem>
        </Command.Group>
        <Command.Group heading="Share" className="px-2 py-1 text-[11px] text-gray-400">
          <PaletteItem icon={FileText} onSelect={() => exportAs('csv')}>Download results as CSV</PaletteItem>
          <PaletteItem icon={FileBraces} onSelect={() => exportAs('json')}>Download results as JSON</PaletteItem>
          <PaletteItem icon={FileSpreadsheet} onSelect={() => exportAs('xlsx')}>Download results as XLSX</PaletteItem>
          <PaletteItem icon={Database} onSelect={() => exportAs('sqlite')}>Download results as SQLite</PaletteItem>
          <PaletteItem icon={GitCompare} onSelect={() => run(() => router.push('/compare'))}>
            Compare saved sessions
          </PaletteItem>
          <PaletteItem
            icon={CircleQuestionMark}
            onSelect={() =>
              run(() => router.push(GUIDE_PATH))
            }
          >
            Open getting started
          </PaletteItem>
        </Command.Group>
      </Command.List>
    </Command.Dialog>
  );
}

function PaletteItem({
  children,
  onSelect,
  icon: Icon,
  destructive = false,
}: {
  children: ReactNode;
  onSelect: () => void;
  icon?: LucideIcon;
  destructive?: boolean;
}) {
  return (
    <Command.Item
      onSelect={onSelect}
      className={`flex cursor-pointer items-center gap-2 rounded-sm px-2 py-2 text-sm aria-selected:bg-white/10 ${
        destructive ? 'text-red-300' : 'text-gray-100'
      }`}
    >
      {Icon ? <Icon className="size-4 shrink-0" aria-hidden="true" /> : null}
      {children}
    </Command.Item>
  );
}
