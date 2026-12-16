'use client';

import {
  useHistoryData,
  useHistoryFilters,
  useHistoryPagination,
} from '../context/HistoryContext';
import { useIocs } from '@/hooks/useIocs';
import { markLabel } from '@/lib/annotations';
import { CELL_CHARS, clip } from '@/lib/clip';
import { clauseLabel, parseQuery, removeClause } from '@/lib/query';
import { formatWindow } from '@/lib/timeline';
import { TIME_FLAG_INFO, type TimeFlagKind } from '@/lib/time-sanity';
import { SOURCE_LABELS, type SourceKind } from '@/lib/visit-source';
import { useAutoAnimate } from '@formkit/auto-animate/react';
import { X } from 'lucide-react';

const chipClass =
  'inline-flex h-8 min-w-0 max-w-full items-center gap-1.5 rounded-full border border-[#6a6a76] bg-[#2c2c34] px-2.5 text-xs font-medium text-[#f4f4f5] hover:border-[#9a9aa6] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d4d4d8] max-md:h-11';

function Chip({ label, onRemove }: { label: string; onRemove: () => void }) {
  const shown = clip(label, CELL_CHARS);
  const name = `Remove ${shown}`;
  return (
    <button
      type="button"
      className={chipClass}
      onClick={onRemove}
      aria-label={name}
    >
      <span className="min-w-0 truncate">{shown}</span>
      <X className="size-3.5 shrink-0 text-[#e4e4e7]" aria-hidden="true" />
    </button>
  );
}

export default function FilterChips() {
  const {
    search,
    setSearch,
    iocOnly,
    setIocOnly,
    mark,
    setMark,
    odd,
    setOdd,
    src,
    setSrc,
    prof,
    setProf,
    timeWindow,
    setDateBounds,
    timeZone,
  } = useHistoryFilters();
  const { setPage } = useHistoryPagination();
  const { profiles } = useHistoryData();
  const { total: iocTotal } = useIocs();
  const [parent] = useAutoAnimate({ duration: 180, easing: 'ease-out' });
  const clauses = parseQuery(search).clauses;
  const showIoc = iocOnly && iocTotal > 0;
  if (!clauses.length && !showIoc && !timeWindow && !mark && (!odd || odd === 'any') && !src && !prof) return null;

  return (
    <div
      ref={parent}
      className="flex flex-wrap gap-2"
      aria-label="Active query filters"
    >
      {timeWindow && (
        <Chip
          label={`Time ${formatWindow(timeWindow.start, timeWindow.end, timeZone)}`}
          onRemove={() => setDateBounds(null, null)}
        />
      )}
      {showIoc && (
        <Chip label="IOC matches only" onRemove={() => setIocOnly(false)} />
      )}
      {mark && <Chip label={markLabel(mark)} onRemove={() => setMark('')} />}
      {/* The Timestamp warnings button already shows the all-kinds filter. */}
      {odd && odd !== 'any' && (
        <Chip
          label={odd.split(',').map((kind) => TIME_FLAG_INFO[kind as TimeFlagKind].label).join(', ')}
          onRemove={() => setOdd('')}
        />
      )}
      {src && (
        <Chip
          label={`Visit source: ${src.split(',').map((kind) => SOURCE_LABELS[kind as SourceKind]).join(', ')}`}
          onRemove={() => setSrc('')}
        />
      )}
      {prof && (
        <Chip
          label={`Profile: ${prof.split(',').map((code) => profiles[Number(code)]?.name ?? code).join(', ')}`}
          onRemove={() => setProf('')}
        />
      )}
      {clauses.map((clause, index) => (
        <Chip
          key={`${clause.field}-${clause.value}-${index}`}
          label={clauseLabel(clause)}
          onRemove={() => {
            setSearch(removeClause(search, index));
            setPage(1);
          }}
        />
      ))}
    </div>
  );
}
