'use client';

import { Command } from 'cmdk';
import { useEffect, useState } from 'react';
import { criteriaFromLocation, queryHistory } from '@/lib/history-client';
import { downloadTextFile, historyToCsv, historyToJson } from '@/lib/export';
import { useHistoryFilters, useHistoryPagination } from './context/HistoryContext';
import { useDensity } from './useDensity';

export default function CommandPalette() {
  const [open, setOpen] = useState(false);
  const { clearFilters, setSortBy, setOnce, once, timeZone } = useHistoryFilters();
  const { page, setPage } = useHistoryPagination();
  const { density, setDensity } = useDensity();

  useEffect(() => {
    const onKeyDown = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setOpen((value) => !value);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const run = (action) => {
    action();
    setOpen(false);
  };

  const exportAs = (kind) => {
    run(async () => {
      const { rows } = await queryHistory(criteriaFromLocation('all'));
      const stamp = new Date().toISOString().slice(0, 10);
      if (kind === 'csv') {
        downloadTextFile(`history-${stamp}.csv`, historyToCsv(rows, timeZone), 'text/csv');
        return;
      }
      downloadTextFile(`history-${stamp}.json`, historyToJson(rows, timeZone), 'application/json');
    });
  };

  return (
    <Command.Dialog
      open={open}
      onOpenChange={setOpen}
      label="Commands"
      overlayClassName="fixed inset-0 z-50 bg-black/60"
      contentClassName="fixed left-1/2 top-[12vh] z-50 w-[min(32rem,calc(100%-1.5rem))] -translate-x-1/2 overflow-hidden rounded-lg border border-white/10 bg-gray-950 text-gray-100 shadow-2xl"
    >
      <Command.Input
        placeholder="Type a command"
        className="h-12 w-full border-b border-white/10 bg-transparent px-3 text-sm outline-none placeholder:text-gray-500"
      />
      <Command.List className="max-h-80 overflow-y-auto p-2">
        <Command.Empty className="px-2 py-3 text-sm text-gray-500">No commands</Command.Empty>
        <Command.Group heading="Query" className="px-2 py-1 text-[11px] text-gray-500">
          <PaletteItem onSelect={() => run(() => document.getElementById('history-search')?.focus())}>
            Focus search
          </PaletteItem>
          <PaletteItem onSelect={() => run(clearFilters)}>Clear filters</PaletteItem>
          <PaletteItem
            onSelect={() => run(() => document.querySelector('[data-wipe-trigger]')?.click())}
          >
            Wipe saved history
          </PaletteItem>
          <PaletteItem onSelect={() => run(() => setOnce(!once))}>
            {once ? 'Show every host' : 'Only hosts seen once'}
          </PaletteItem>
        </Command.Group>
        <Command.Group heading="View" className="px-2 py-1 text-[11px] text-gray-500">
          <PaletteItem onSelect={() => run(() => setSortBy('desc'))}>Newest first</PaletteItem>
          <PaletteItem onSelect={() => run(() => setSortBy('asc'))}>Oldest first</PaletteItem>
          <PaletteItem onSelect={() => run(() => setSortBy('rare'))}>Rare hosts</PaletteItem>
          <PaletteItem onSelect={() => run(() => setDensity(density === 'compact' ? 'comfortable' : 'compact'))}>
            {density === 'compact' ? 'Comfortable rows' : 'Compact rows'}
          </PaletteItem>
          <PaletteItem onSelect={() => run(() => setPage(Math.max(1, page - 1)))}>Previous page</PaletteItem>
          <PaletteItem onSelect={() => run(() => setPage(page + 1))}>Next page</PaletteItem>
        </Command.Group>
        <Command.Group heading="Share" className="px-2 py-1 text-[11px] text-gray-500">
          <PaletteItem onSelect={() => exportAs('csv')}>Export CSV</PaletteItem>
          <PaletteItem onSelect={() => exportAs('json')}>Export JSON</PaletteItem>
          <PaletteItem
            onSelect={() =>
              run(() => document.querySelector('header button[aria-label="Help"], [aria-label="Help"]')?.click())
            }
          >
            Open help
          </PaletteItem>
        </Command.Group>
      </Command.List>
    </Command.Dialog>
  );
}

function PaletteItem({ children, onSelect }) {
  return (
    <Command.Item
      onSelect={onSelect}
      className="cursor-pointer rounded-sm px-2 py-2 text-sm text-gray-100 aria-selected:bg-white/10"
    >
      {children}
    </Command.Item>
  );
}
