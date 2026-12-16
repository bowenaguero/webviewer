import BrowserMark from '@/components/fileupload/BrowserMark';
import ProfileList from '@/components/fileupload/ProfileList';
import ProfileSummary, { profileFacts } from '@/components/fileupload/ProfileSummary';
import { cn } from '@/lib/utils';
import {
  fileKindLabel,
  formatVisitRange,
  summaryFiles,
  typeNoun,
} from '@/lib/upload-summary';
import type { StoredSummary, UploadedFile } from '@/lib/upload-summary';
import { ChevronRight, FileText } from 'lucide-react';

function FileName({ name }: { name: string }) {
  const dot = name.lastIndexOf('.');
  const split = dot > 0 && name.length - dot <= 8 ? dot : name.length;
  return (
    <p
      className="flex font-mono text-[13px] text-gray-100"
      title={name}
      translate="no"
    >
      <span className="truncate">{name.slice(0, split)}</span>
      <span className="shrink-0">{name.slice(split)}</span>
    </p>
  );
}

function FileRow({ file }: { file: UploadedFile }) {
  const label = fileKindLabel(file);
  return (
    <li className="flex items-center gap-3 px-3 py-1.5">
      <FileText className="size-4 shrink-0 text-gray-400" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <FileName name={file.name} />
        {(file.note || label) && (
          <p className={cn('truncate text-xs', file.note ? 'text-amber-200' : 'text-gray-400')}>{file.note || label}</p>
        )}
      </div>
      {file.total != null && file.kind !== 'Profile info' && (
        <p className="shrink-0 text-xs tabular-nums text-gray-300">
          {file.total.toLocaleString()} {file.total === 1 ? 'row' : 'rows'}
        </p>
      )}
    </li>
  );
}

interface FileSummaryProps {
  summary: StoredSummary;
  browserLabel?: string | null;
  canReplace?: boolean;
}

export default function FileSummary({ summary, browserLabel, canReplace = true }: FileSummaryProps) {
  const range = formatVisitRange(summary.earliest, summary.latest);
  const types = summary.eventTypes || [];
  const files = summaryFiles(summary).filter((file) => file.kind !== 'Profile info');
  const collapsible = files.length > 3;

  return (
    <div className="flex w-full flex-col items-center">
      <BrowserMark name={summary.browser || browserLabel} />
      <p className="mt-1 text-4xl font-semibold sm:text-5xl tabular-nums tracking-tight text-gray-50">
        {(summary.total ?? 0).toLocaleString()}
      </p>
      <p className="text-sm text-gray-300">records</p>
      {range && profileFacts(summary).length < 2 && <p className="mt-1 font-mono text-xs text-gray-400">{range}</p>}

      <ProfileSummary summary={summary} />
      <ProfileList summary={summary} editable={canReplace} />

      {files.length > 0 && (
        <details open={!collapsible || undefined} className="group mt-4 w-full max-w-sm">
          <summary
            className={cn(
              'flex min-h-9 cursor-pointer list-none items-center justify-center gap-1 rounded text-xs text-gray-400 hover:text-gray-100 focus-visible:ring-2 focus-visible:ring-gray-300 focus-visible:outline-none [&::-webkit-details-marker]:hidden',
              !collapsible && 'hidden',
            )}
          >
            <ChevronRight className="size-3.5 transition-transform group-open:rotate-90" aria-hidden="true" />
            {files.length} files read
          </summary>
          <ul
            aria-label="Files"
            className="mt-1 w-full divide-y divide-white/10 rounded-md border border-white/10 bg-white/[0.02] text-left"
          >
            {files.map((file) => (
              <FileRow key={file.name} file={file} />
            ))}
          </ul>
        </details>
      )}

      {types.length > 0 && (
        <ul aria-label="Record types" className="mt-3 flex flex-wrap justify-center gap-1">
          {types.map(({ type, count }) => (
            <li
              key={type}
              className="rounded-full bg-white/[0.06] px-2.5 py-0.5 text-xs text-gray-300"
            >
              <span className="font-medium tabular-nums text-gray-50">
                {count.toLocaleString()}
              </span>{' '}
              {typeNoun(type, count)}
            </li>
          ))}
        </ul>
      )}

      <p
        className={cn(
          'mt-3 text-xs text-gray-500 [@media(pointer:coarse)]:hidden',
          !canReplace && 'invisible',
        )}
      >
        Drop a file or folder here to replace everything
      </p>
    </div>
  );
}
