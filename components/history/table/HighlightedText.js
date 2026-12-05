'use client';

import { useMemo } from 'react';
import { highlightParts } from '@/lib/search';

export default function HighlightedText({ text, query, regex = false, className }) {
  const source = text == null || text === '' ? '' : String(text);
  const parts = useMemo(
    () => (query ? highlightParts(source, query, { regex }) : null),
    [source, query, regex],
  );

  if (!parts) {
    return <span className={className}>{source}</span>;
  }

  return (
    <span className={className}>
      {parts.map((part, index) =>
        part.match ? (
          <mark
            key={`${index}-${part.text}`}
            className="rounded-sm bg-amber-400/25 px-0.5 text-inherit"
          >
            {part.text}
          </mark>
        ) : (
          <span key={`${index}-${part.text}`}>{part.text}</span>
        ),
      )}
    </span>
  );
}
