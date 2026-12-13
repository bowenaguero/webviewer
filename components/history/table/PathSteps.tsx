import { CELL_CHARS, clip } from '@/lib/clip';
import { formatGap, formatTimestamp } from '@/lib/time';
import type { HistoryRow } from '@/lib/types';
import type { TimeZoneMode } from '@/lib/types';
import { GeistMono } from 'geist/font/mono';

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

  const here = current && Boolean(currentLabel);

  return (
    <li
      aria-current={current ? 'step' : undefined}
      className="group/step relative pb-5 pl-7 last:pb-0"
    >
      <span
        aria-hidden="true"
        className="absolute bottom-0 left-[5px] top-3 w-px bg-white/15 group-last/step:hidden"
      />
      <span
        aria-hidden="true"
        className={`absolute left-0 top-1.5 size-[11px] rounded-full border-2 ${
          here ? 'border-gray-50 bg-gray-50' : 'border-gray-500 bg-[#141418]'
        }`}
      />
      <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
        {row.transition && (
          <span className="rounded-sm border border-white/20 px-1.5 py-0.5 text-xs text-gray-100">
            {row.transition}
          </span>
        )}
        {gap && (
          <span className="text-xs tabular-nums text-gray-400">{gap}</span>
        )}
        <span
          className={`text-xs tabular-nums ${here ? 'text-gray-300' : 'text-gray-500'} ${GeistMono.className}`}
        >
          {formatTimestamp(row.visitTime, timeZone)}
        </span>
        {here && (
          <span className="rounded-sm bg-gray-50 px-1.5 py-0.5 text-xs font-medium text-gray-950">
            {currentLabel}
          </span>
        )}
      </div>
      <p
        className={`mt-1.5 break-all text-[15px] leading-snug text-gray-50 ${GeistMono.className}`}
      >
        {clip(row.fileName || row.url, CELL_CHARS)}
      </p>
      {row.title && row.title !== row.url && row.title !== row.fileName && (
        <p className="mt-0.5 truncate text-sm text-gray-400">
          {clip(row.title, CELL_CHARS)}
        </p>
      )}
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
    <ol role="list" aria-label={label} className="pl-0.5">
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
