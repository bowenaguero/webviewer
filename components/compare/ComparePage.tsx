'use client';

import { ArrowLeft, Archive, GitCompare } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { useSavedSessions } from '@/hooks/useSavedSessions';
import { useSessionComparison } from '@/hooks/useSessionComparison';
import type { FacetName } from '@/lib/session-compare';
import { readStoredTimeZone } from '@/lib/time';
import FacetPanel from './FacetPanel';
import FacetTiles from './FacetTiles';
import SessionPicker from './SessionPicker';
import Summary from './Summary';
import { count, dayFormatter } from './format';

function Reading({ label, rows, total }: { label: string; rows: number; total: number }) {
  const percent = total ? Math.min(100, Math.round((rows / total) * 100)) : 0;
  return (
    <div>
      <div className="flex justify-between text-xs text-gray-300">
        <span>Reading {label}</span>
        <span className="tabular-nums text-gray-400">
          {count(rows)} of {count(total)} events
        </span>
      </div>
      <div
        role="progressbar"
        aria-label={`Reading ${label}`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-gray-700"
      >
        <div className="h-full bg-gray-300 transition-[width] motion-reduce:transition-none" style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}

function Empty({ saved }: { saved: number }) {
  return (
    <div className="rounded-lg border border-dashed border-white/15 p-8 text-center">
      <GitCompare className="mx-auto size-6 text-gray-500" aria-hidden="true" />
      <p className="mt-3 text-gray-200">{saved ? 'You need one more saved session' : 'You need two saved sessions'}</p>
      <p className="mx-auto mt-1 max-w-sm text-sm text-gray-400">
        Open a history, then use Sessions → Save this session. A session saved with its history can be compared.
      </p>
      <Button asChild variant="outline" className="mt-4 h-11 border-white/20 bg-transparent text-gray-100">
        <Link href="/sessions">
          <Archive className="size-4" aria-hidden="true" />
          Saved sessions
        </Link>
      </Button>
    </div>
  );
}

export default function ComparePage() {
  const sessions = useSavedSessions();
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const [facet, setFacet] = useState<FacetName>('sites');
  const [zone] = useState(readStoredTimeZone);
  const day = useMemo(() => dayFormatter(zone), [zone]);

  const usable = useMemo(() => (sessions ?? []).filter((session) => session.rows > 0), [sessions]);
  const exists = (id: string | null) => (id && usable.some((session) => session.id === id) ? id : null);
  // With nothing chosen, the two newest go side by side: older as A, newer as B.
  const a = exists(params.get('a')) ?? (params.get('a') ? null : (usable[1]?.id ?? null));
  const b = exists(params.get('b')) ?? (params.get('b') ? null : (usable[0]?.id ?? null));
  const sameAsOther = a && a === b;

  const go = (next: { a: string | null; b: string | null }) => {
    const query = new URLSearchParams();
    if (next.a) query.set('a', next.a);
    if (next.b) query.set('b', next.b);
    router.replace(`${pathname}?${query}`, { scroll: false });
  };

  const infoA = usable.find((session) => session.id === a);
  const infoB = usable.find((session) => session.id === b);
  const { left, right, comparison } = useSessionComparison(
    { id: sameAsOther ? null : a, savedAt: infoA?.savedAt },
    { id: sameAsOther ? null : b, savedAt: infoB?.savedAt },
  );
  const failure = left.error ?? right.error;
  const reading = !comparison && !failure && a && b && !sameAsOther;

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-4 px-4 pb-12">
      <div>
        <Link href="/sessions" className="inline-flex min-h-11 items-center gap-1.5 text-sm text-gray-300 hover:text-gray-50">
          <ArrowLeft className="size-4" aria-hidden="true" />
          Saved sessions
        </Link>
        <h1 className="text-2xl font-semibold text-gray-50">Compare sessions</h1>
        <p className="mt-1 text-sm text-gray-400">
          See what two saved histories have in common. Read in this browser only. Nothing is uploaded.
        </p>
      </div>

      {sessions === undefined ? (
        <p className="text-sm text-gray-400">Loading…</p>
      ) : usable.length < 2 ? (
        <Empty saved={usable.length} />
      ) : (
        <>
          <SessionPicker
            sessions={sessions}
            a={a}
            b={b}
            onChange={(side, id) => go({ a: side === 'a' ? id : a, b: side === 'b' ? id : b })}
            onSwap={() => go({ a: b, b: a })}
          />
          {sameAsOther && <p role="status" className="text-sm text-gray-400">Pick two different sessions.</p>}
          {!a || !b ? (
            <p role="status" className="rounded-lg border border-dashed border-white/15 p-6 text-center text-sm text-gray-400">
              Pick a session for {!a ? 'A' : 'B'} to start.
            </p>
          ) : null}
          {failure && (
            <p role="alert" className="rounded-lg border border-red-300/30 bg-red-300/10 p-3 text-sm text-red-100">
              {failure}
            </p>
          )}
          {reading && (
            <div role="status" className="space-y-3 rounded-lg border border-white/10 bg-[#121214] p-4">
              <Reading label={infoA?.name ?? 'A'} rows={left.rows} total={left.total || infoA?.rows || 0} />
              <Reading label={infoB?.name ?? 'B'} rows={right.rows} total={right.total || infoB?.rows || 0} />
            </div>
          )}
          {comparison && left.profile && right.profile && !sameAsOther && (
            <>
              <Summary comparison={comparison} a={left.profile} b={right.profile} day={day} />
              <FacetTiles comparison={comparison} active={facet} onPick={setFacet} />
              <FacetPanel
                key={facet}
                facetName={facet}
                facet={comparison.facets[facet]}
                day={day}
                capped={comparison.pagesCapped}
              />
            </>
          )}
        </>
      )}
    </main>
  );
}
