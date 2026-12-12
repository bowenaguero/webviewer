import type { HistoryRow } from '@/lib/types';
import type { TimeZoneMode } from '@/lib/types';
import { GeistMono } from 'geist/font/mono';
import { CELL_CHARS, clip } from '@/lib/clip';
import { formatGap, formatTimestamp } from '@/lib/time';

function Step({
  row,
  previous,
  timeZone,
  currentLabel,
}: {
  row: HistoryRow;
  previous?: HistoryRow;
  timeZone: TimeZoneMode;
  currentLabel?: string;
}) {
  const gap = previous ? formatGap(row.visitTime - previous.visitTime) : null;
  const current = currentLabel !== undefined;

  return (
    <li aria-current={current ? 'step' : undefined} className="relative flex gap-3 pb-3 last:pb-0">
      <span
        aria-hidden="true"
        className={`mt-1.5 size-2 shrink-0 rounded-full ${current ? 'bg-gray-50' : 'bg-gray-500'}`}
      />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          {row.transition && (
            <span className="rounded-sm border border-white/20 px-1.5 py-0.5 text-xs text-gray-100">
              {row.transition}
            </span>
          )}
          {!(current && currentLabel) && (
            <span className={`text-xs tabular-nums text-gray-400 ${GeistMono.className}`}>
              {formatTimestamp(row.visitTime, timeZone)}
            </span>
          )}
          {gap && <span className="text-xs tabular-nums text-gray-400">{gap}</span>}
          {current && <span className="text-xs font-medium text-gray-50">{currentLabel}</span>}
        </div>
        {!(current && currentLabel) && (
          <p className={`mt-1 break-all text-sm text-gray-100 ${GeistMono.className}`}>
            {clip(row.fileName || row.url, CELL_CHARS)}
          </p>
        )}
        {!(current && currentLabel) && row.title && row.title !== row.url && row.title !== row.fileName && (
          <p className="mt-0.5 truncate text-xs text-gray-400">{clip(row.title, CELL_CHARS)}</p>
        )}
      </div>
    </li>
  );
}

export default function PathSteps({
  rows,
  timeZone,
  label,
  currentLabel,
}: {
  rows: HistoryRow[];
  timeZone: TimeZoneMode;
  label: string;
  currentLabel?: string;
}) {
  return (
    <ol role="list" aria-label={label} className="border-l border-white/10 pl-3">
      {rows.map((row, index) => (
        <Step
          key={row.id ?? row.visitId ?? index}
          row={row}
          previous={rows[index - 1]}
          timeZone={timeZone}
          currentLabel={index === rows.length - 1 ? currentLabel : undefined}
        />
      ))}
    </ol>
  );
}
