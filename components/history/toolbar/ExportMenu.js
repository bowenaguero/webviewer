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
import { criteriaFromLocation, queryHistory } from '@/lib/history-client';

const ExportMenu = memo(function ExportMenu() {
  const { totalCount } = useHistoryData();
  const { timeZone } = useHistoryFilters();

  const exportAs = useCallback(
    async (kind) => {
      const { rows } = await queryHistory(criteriaFromLocation('all'));
      const stamp = new Date().toISOString().slice(0, 10);
      if (kind === 'csv') {
        downloadTextFile(`history-${stamp}.csv`, historyToCsv(rows, timeZone), 'text/csv');
        return;
      }
      downloadTextFile(
        `history-${stamp}.json`,
        historyToJson(rows, timeZone),
        'application/json',
      );
    },
    [timeZone],
  );

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          className="h-9 px-2 text-gray-300 hover:bg-transparent hover:text-gray-100"
        >
          {`Export ${totalCount.toLocaleString()} ${totalCount === 1 ? 'result' : 'results'}`}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={() => exportAs('csv')}>Download CSV</DropdownMenuItem>
        <DropdownMenuItem onClick={() => exportAs('json')}>Download JSON</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
});

export default ExportMenu;
