'use client';

import { memo, useMemo } from 'react';
import { tagCounts } from '@/lib/annotations';
import { useAnnotations } from '@/hooks/useAnnotations';
import { useHistoryFilters } from '../context/HistoryContext';
import Segmented, { type ControlSize } from './Segmented';

const NotesFilter = memo(function NotesFilter({ size }: { size: ControlSize }) {
  const { items } = useAnnotations();
  const { mark, setMark } = useHistoryFilters();
  const tags = useMemo(() => tagCounts(items), [items]);
  const shown = mark.startsWith('tag:') ? 'tag' : mark || 'all';

  if (!items.length && !mark) {
    return <p className="text-sm text-[#a1a1aa]">Pin, tag or add notes to rows to filter by them here.</p>;
  }

  return (
    <div className="flex flex-col gap-2">
      <Segmented
        label="Notes"
        size={size}
        value={shown}
        onChange={(value) => setMark(value === 'all' ? '' : value === 'tag' ? `tag:${tags[0]?.tag ?? ''}` : value)}
        options={[
          { id: 'all', label: 'All' },
          { id: 'pinned', label: 'Pinned' },
          { id: 'any', label: 'Annotated' },
          ...(tags.length ? [{ id: 'tag', label: 'Tag' }] : []),
        ]}
      />
      {shown === 'tag' && (
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Tags">
          {tags.map(({ tag, count }) => (
            <button
              key={tag}
              type="button"
              aria-pressed={mark === `tag:${tag}`}
              onClick={() => setMark(`tag:${tag}`)}
              className={`inline-flex min-h-11 items-center gap-1 rounded-sm border px-2 text-xs md:min-h-7 ${
                mark === `tag:${tag}` ? 'border-amber-300/50 bg-amber-300/10 text-amber-100' : 'border-white/20 text-[#d4d4d8]'
              }`}
            >
              {tag}
              <span className="tabular-nums text-[#a1a1aa]">{count}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
});

export default NotesFilter;
