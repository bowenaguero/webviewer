'use client';

import { type ReactNode, useId } from 'react';

// Same track as the upload bar. A known fraction fills from the left. Until
// the first chunk commits, or when the work is one indivisible step, the bar
// sweeps across the track. Reduced motion keeps a pulse instead of the sweep.
interface TrackProgressProps {
  label: string;
  saved?: number;
  total?: number;
  align?: 'center' | 'start';
  children?: ReactNode;
}

export default function TrackProgress({
  label,
  saved = 0,
  total = 0,
  align = 'center',
  children,
}: TrackProgressProps) {
  const labelId = useId();
  const measured = total > 0 && saved > 0;
  const percent = measured ? Math.min(100, Math.max((saved / total) * 100, 0.5)) : 0;
  const detail = measured ? `${saved.toLocaleString()} of ${total.toLocaleString()}` : '';

  return (
    <div className={align === 'start' ? 'w-full text-left' : 'w-full max-w-sm text-center'}>
      <p id={labelId} className="text-sm text-gray-200" aria-live="polite">
        {label}
      </p>
      <div
        role="progressbar"
        aria-labelledby={labelId}
        aria-valuemin={measured ? 0 : undefined}
        aria-valuemax={measured ? total : undefined}
        aria-valuenow={measured ? saved : undefined}
        aria-valuetext={detail || undefined}
        className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-gray-700"
      >
        {measured ? (
          <div
            className="h-full w-full origin-left bg-gray-200 motion-safe:transition-transform motion-safe:duration-300"
            style={{ transform: `scaleX(${percent / 100})` }}
          />
        ) : (
          <div className="save-indeterminate h-full bg-gray-200" />
        )}
      </div>
      {(detail || children) && (
        <div className="mt-2 flex min-h-7 items-center justify-between gap-3">
          <p className="font-mono text-xs tabular-nums text-gray-400">{detail}</p>
          {children}
        </div>
      )}
    </div>
  );
}
