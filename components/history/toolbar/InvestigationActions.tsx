'use client';

import { useRef, useState } from 'react';
import { ChevronDown, FileText, FolderOpen, Save } from 'lucide-react';
import { requestOpenInvestigation, requestSaveInvestigation } from './InvestigationDialogs';

const rowClass =
  'flex h-11 w-full items-center gap-2 rounded-sm px-3 text-left text-sm text-gray-100 hover:bg-white/10';

export default function InvestigationActions({ onDone }: { onDone: () => void }) {
  const [expanded, setExpanded] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  return (
    <>
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls="investigation-actions"
        onClick={() => setExpanded((value) => !value)}
        className={rowClass}
      >
        <FileText className="size-4" aria-hidden="true" />
        <span className="flex-1">Session file</span>
        <ChevronDown className={`size-4 transition-transform ${expanded ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>
      <div id="investigation-actions" role="group" aria-label="Session file" className={expanded ? 'pl-4' : 'hidden'}>
        <button
          type="button"
          className={rowClass}
          onClick={() => {
            onDone();
            requestSaveInvestigation();
          }}
        >
          <Save className="size-4" aria-hidden="true" />
          Save session
        </button>
        <button type="button" className={rowClass} onClick={() => input.current?.click()}>
          <FolderOpen className="size-4" aria-hidden="true" />
          Open a session file
        </button>
      </div>
      <input
        ref={input}
        type="file"
        accept=".wvi,.json,application/json,application/gzip"
        aria-label="Open investigation file"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          onDone();
          if (file) requestOpenInvestigation(file);
        }}
      />
    </>
  );
}
