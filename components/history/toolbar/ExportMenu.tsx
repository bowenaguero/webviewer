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
import { type ExportKind, exportHistory } from '@/lib/export-history';
import { toast } from 'sonner';
import { downloadFindings } from '@/lib/annotations-store';
import { useAnnotations } from '@/hooks/useAnnotations';
import { Database, Download, FileBraces, FileSpreadsheet, FileText, NotebookText } from 'lucide-react';

const ExportMenu = memo(function ExportMenu() {
  const { totalCount } = useHistoryData();
  const { timeZone } = useHistoryFilters();
  const { items } = useAnnotations();

  const exportAs = useCallback(
    async (kind: ExportKind) => {
      try {
        await exportHistory(kind, timeZone);
      } catch {
        toast.error('Export failed');
      }
    },
    [timeZone],
  );

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          className="h-11 border-white/20 bg-transparent px-3 text-gray-100 hover:bg-white/10 md:h-9"
        >
          <Download className="size-4" aria-hidden="true" />
          {`Export ${totalCount.toLocaleString()} ${totalCount === 1 ? 'result' : 'results'}`}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={() => exportAs('csv')}>
          <FileText className="size-4" aria-hidden="true" />
          Download CSV
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => exportAs('json')}>
          <FileBraces className="size-4" aria-hidden="true" />
          Download JSON
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => exportAs('xlsx')}>
          <FileSpreadsheet className="size-4" aria-hidden="true" />
          Download XLSX
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => exportAs('sqlite')}>
          <Database className="size-4" aria-hidden="true" />
          Download SQLite
        </DropdownMenuItem>
        <DropdownMenuItem disabled={!items.length} onClick={() => downloadFindings(timeZone)}>
          <NotebookText className="size-4" aria-hidden="true" />
          {`Findings report (${items.length})`}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
});

export default ExportMenu;
