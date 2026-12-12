'use client';

import { useMemo } from 'react';
import { queryNeedles } from '@/lib/query';
import { highlightParts } from '@/lib/search';
import type { TextRegion } from '@/lib/url-regions';

function highlightMany(text: string, needles: string[], regex: boolean) {
  let parts = [{ text, match: false }];
  for (const needle of needles) {
    parts = parts.flatMap((part) =>
      part.match ? [part] : highlightParts(part.text, needle, { regex }),
    );
  }
  return parts.filter((part) => part.text);
}

type Piece = { text: string; match: boolean; className?: string };

function applyRegions(parts: { text: string; match: boolean }[], regions: TextRegion[]): Piece[] {
  const pieces: Piece[] = [];
  let offset = 0;
  for (const part of parts) {
    const end = offset + part.text.length;
    if (part.match) {
      pieces.push(part);
    } else {
      let cursor = offset;
      for (const region of regions) {
        const from = Math.max(cursor, region.start);
        const to = Math.min(end, region.end);
        if (from >= to) continue;
        pieces.push({ text: part.text.slice(from - offset, to - offset), match: false, className: region.className });
        cursor = to;
      }
      if (cursor < end) pieces.push({ text: part.text.slice(cursor - offset), match: false });
    }
    offset = end;
  }
  return pieces;
}

export default function HighlightedText({
  text,
  query,
  regex = true,
  regions,
  className,
  title,
}: {
  text?: string | null;
  query?: string;
  regex?: boolean;
  regions?: TextRegion[] | null;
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
        {regions
          ? applyRegions([{ text: source, match: false }], regions).map((piece, index) => (
              <span key={index} className={piece.className}>
                {piece.text}
              </span>
            ))
          : source}
      </span>
    );
  }
  const pieces: Piece[] = regions ? applyRegions(parts, regions) : parts;

  return (
    <span className={className} title={title}>
      {pieces.map((part, index) =>
        part.match ? (
          <mark
            key={`${index}-${part.text}`}
            className="ledger-mark"
          >
            {part.text}
          </mark>
        ) : (
          <span key={`${index}-${part.text}`} className={part.className}>
            {part.text}
          </span>
        ),
      )}
    </span>
  );
}
