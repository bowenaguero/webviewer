'use client';

import { useState } from 'react';
import { copyValue } from '../DetailParts';

const FOLD_AT = 120;

// The row's full address as subtext. Clicking copies it. A long one folds to two
// lines, with a toggle that opens the whole thing in a short scrolling box.
export default function UrlLine({
  value,
  className = '',
}: {
  value: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const long = value.length > FOLD_AT;

  return (
    <div className={`min-w-0 ${className}`}>
      <button
        type="button"
        title="Click to copy URL"
        aria-label={`Copy URL ${value.length > 80 ? `${value.slice(0, 80)}…` : value}`}
        onClick={() => copyValue(value, 'URL')}
        className={`block w-full break-all rounded-sm text-left font-mono text-xs leading-relaxed text-gray-400 hover:text-gray-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gray-200 ${
          open ? 'max-h-32 overflow-y-auto' : ''
        }`}
      >
        <span className={long && !open ? 'line-clamp-2' : ''}>{value}</span>
      </button>
      {long && (
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((state) => !state)}
          className="mt-0.5 flex min-h-8 items-center text-xs text-gray-400 underline underline-offset-2 hover:text-gray-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gray-200 md:min-h-0"
        >
          {open ? 'Show less' : `Show all ${value.length.toLocaleString()} characters`}
        </button>
      )}
    </div>
  );
}
