'use client';

import { useRef } from 'react';
import { FolderOpen, Save } from 'lucide-react';
import { toast } from 'sonner';
import { describeOpened, openInvestigation, saveInvestigation } from '@/lib/investigation-io';
import { useHistoryFilters } from '../context/HistoryContext';

const itemClass =
  'flex h-11 w-full items-center gap-2 rounded-sm px-3 text-left text-sm text-gray-100 hover:bg-white/10';

export async function saveAndAnnounce() {
  try {
    const { notes, iocs } = await saveInvestigation();
    const parts = [`${notes} ${notes === 1 ? 'note' : 'notes'}`, `${iocs} ${iocs === 1 ? 'indicator' : 'indicators'}`];
    toast.success('Investigation saved', { description: `${parts.join(', ')} and your current filters.` });
  } catch (error) {
    console.error(error);
    toast.error('Could not save the investigation');
  }
}

export default function InvestigationActions({ onDone }: { onDone: () => void }) {
  const { restoreSearch } = useHistoryFilters();
  const input = useRef<HTMLInputElement>(null);

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const result = await openInvestigation(file);
      if (!result.ok) {
        toast.error('Could not open the investigation', { description: result.error });
        return;
      }
      if (result.view) restoreSearch(`?${result.view}`);
      toast.success('Investigation opened', { description: describeOpened(result) });
    } catch (error) {
      console.error(error);
      toast.error('Could not open the investigation');
    }
  };

  return (
    <>
      <button
        type="button"
        className={itemClass}
        onClick={() => {
          onDone();
          saveAndAnnounce();
        }}
      >
        <Save className="size-4" aria-hidden="true" />
        Save investigation
      </button>
      <button type="button" className={itemClass} onClick={() => input.current?.click()}>
        <FolderOpen className="size-4" aria-hidden="true" />
        Open investigation
      </button>
      <input
        ref={input}
        type="file"
        accept=".json,application/json"
        aria-label="Open investigation file"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          onDone();
          onFile(file);
        }}
      />
    </>
  );
}
