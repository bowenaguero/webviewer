'use client';

import { memo, useCallback } from 'react';
import { Button } from '../../ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '../../ui/dropdown-menu';
import { useHistoryData, useHistoryFilters } from '../context/HistoryContext';
import { downloadTextFile, historyToCsv, historyToJson } from '@/lib/export';

const ExportMenu = memo(function ExportMenu() {
  const { processedHistory } = useHistoryData();
  const { timeZone } = useHistoryFilters();

  const exportAs = useCallback(
    (kind) => {
      const stamp = new Date().toISOString().slice(0, 10);
      if (kind === 'csv') {
        downloadTextFile(
          `history-${stamp}.csv`,
          historyToCsv(processedHistory, timeZone),
          'text/csv',
        );
        return;
      }
      downloadTextFile(
        `history-${stamp}.json`,
        historyToJson(processedHistory, timeZone),
        'application/json',
      );
    },
    [processedHistory, timeZone],
  );

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          className="h-9 px-2 text-gray-500 hover:bg-transparent hover:text-gray-200"
        >
          Export
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={() => exportAs('csv')}>CSV</DropdownMenuItem>
        <DropdownMenuItem onClick={() => exportAs('json')}>JSON</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
});

export default ExportMenu;
