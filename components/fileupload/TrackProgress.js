'use client';

import { useId } from 'react';

// Same track as the upload bar. A known fraction fills from the left. Until
// the first chunk commits, or when the work is one indivisible step, the bar
// sweeps across the track. Reduced motion keeps a pulse instead of the sweep.
export default function TrackProgress({
  label,
  detail,
  saved = 0,
  total = 0,
  align = 'center',
}) {
  const labelId = useId();
  const measured = total > 0 && saved > 0;
  const ratio = measured ? saved / total : 0;
  const percent = measured ? Math.min(100, Math.max(ratio * 100, 0.5)) : 0;
  const valueText = measured ? detail || `${saved.toLocaleString()} of ${total.toLocaleString()}` : undefined;

  return (
    <div className={align === 'start' ? 'w-full text-left' : 'mx-auto w-full max-w-sm text-center'}>
      <p id={labelId} className="text-sm text-gray-200" aria-live="polite">
        {label}
      </p>
      <div
        role="progressbar"
        aria-labelledby={labelId}
        aria-valuemin={measured ? 0 : undefined}
        aria-valuemax={measured ? total : undefined}
        aria-valuenow={measured ? saved : undefined}
        aria-valuetext={valueText}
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
      {measured && detail && (
        <p className="mt-2 font-mono text-xs tabular-nums text-gray-400">{detail}</p>
      )}
    </div>
  );
}
