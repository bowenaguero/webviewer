'use client';

import { useMemo } from 'react';
import { queryNeedles } from '@/lib/query';
import { highlightParts } from '@/lib/search';

function highlightMany(text: string, needles: string[], regex: boolean) {
  let parts = [{ text, match: false }];
  for (const needle of needles) {
    parts = parts.flatMap((part) =>
      part.match ? [part] : highlightParts(part.text, needle, { regex }),
    );
  }
  return parts.filter((part) => part.text);
}

export default function HighlightedText({
  text,
  query,
  regex = true,
  className,
  title,
}: {
  text?: string | null;
  query?: string;
  regex?: boolean;
  className?: string;
  title?: string;
}) {
  const source = text == null || text === '' ? '' : String(text);
  const parts = useMemo(() => {
    const needles = query ? queryNeedles(query) : [];
    return needles.length ? highlightMany(source, needles, regex) : null;
  }, [source, query, regex]);

  if (!parts) {
    return (
      <span className={className} title={title}>
        {source}
      </span>
    );
  }

  return (
    <span className={className} title={title}>
      {parts.map((part, index) =>
        part.match ? (
          <mark
            key={`${index}-${part.text}`}
            className="ledger-mark"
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
