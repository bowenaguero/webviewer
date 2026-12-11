import { GeistMono } from 'geist/font/mono';
import { formatTimestamp } from '@/lib/time';

function Step({ row, timeZone, last }) {
  return (
    <li className="relative flex gap-3 pb-3 last:pb-0">
      <span
        aria-hidden="true"
        className={`mt-1.5 size-2 shrink-0 rounded-full ${last ? 'bg-teal-300' : 'bg-gray-500'}`}
      />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          {row.transition && (
            <span className="rounded-sm border border-white/20 px-1.5 py-0.5 text-xs text-gray-100">
              {row.transition}
            </span>
          )}
          <span className={`text-xs tabular-nums text-gray-400 ${GeistMono.className}`}>
            {formatTimestamp(row.visitTime, timeZone)}
          </span>
        </div>
        <p className={`mt-1 break-all text-sm text-gray-100 ${GeistMono.className}`}>{row.url}</p>
        {row.title && row.title !== row.url && (
          <p className="mt-0.5 truncate text-xs text-gray-400">{row.title}</p>
        )}
      </div>
    </li>
  );
}

export default function PathSteps({ rows, timeZone, label }) {
  return (
    <ol aria-label={label} className="space-y-0 border-l border-white/10 pl-3">
      {rows.map((row, index) => (
        <Step
          key={`${row.visitId ?? row.id ?? index}`}
          row={row}
          timeZone={timeZone}
          last={index === rows.length - 1}
        />
      ))}
    </ol>
  );
}
