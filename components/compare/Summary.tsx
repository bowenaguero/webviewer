'use client';

import type { Comparison, SessionProfile } from '@/lib/session-compare';
import { verdictFor } from '@/lib/session-compare';
import { cn } from '@/lib/utils';
import { count, duration, percent } from './format';
import { SIDE } from './sides';

const VERDICT = {
  none: 'Nothing in common',
  little: 'Little in common',
  some: 'Some overlap',
  high: 'Mostly the same sites',
} as const;

function SplitBar({ onlyA, shared, onlyB }: { onlyA: number; shared: number; onlyB: number }) {
  const total = onlyA + shared + onlyB;
  const parts = [
    { key: 'a', value: onlyA, className: SIDE.a.bar },
    { key: 'shared', value: shared, className: SIDE.shared.bar },
    { key: 'b', value: onlyB, className: SIDE.b.bar },
  ];
  return (
    <div
      role="img"
      aria-label={`${count(onlyA)} sites only in A, ${count(shared)} in both, ${count(onlyB)} only in B`}
      className="flex h-3 w-full gap-0.5 overflow-hidden rounded-full bg-white/5"
    >
      {total > 0 &&
        parts
          .filter((part) => part.value > 0)
          .map((part) => (
            <div
              key={part.key}
              className={cn('h-full first:rounded-l-full last:rounded-r-full', part.className)}
              // A small group still gets a visible sliver.
              style={{ flexGrow: part.value, flexBasis: 0, minWidth: '0.375rem' }}
            />
          ))}
    </div>
  );
}

function Legend({ onlyA, shared, onlyB }: { onlyA: number; shared: number; onlyB: number }) {
  const items = [
    { label: 'Only in A', value: onlyA, look: SIDE.a },
    { label: 'In both', value: shared, look: SIDE.shared },
    { label: 'Only in B', value: onlyB, look: SIDE.b },
  ];
  return (
    <dl className="grid grid-cols-3 gap-2 text-center sm:text-left">
      {items.map((item) => (
        <div key={item.label} className="min-w-0">
          <dt className="flex items-center justify-center gap-1.5 text-xs text-gray-400 sm:justify-start">
            <span aria-hidden="true" className={cn('size-2 rounded-full', item.look.bar)} />
            {item.label}
          </dt>
          <dd className={cn('text-xl font-semibold tabular-nums', item.look.text)}>{count(item.value)}</dd>
        </div>
      ))}
    </dl>
  );
}

function TimeLanes({
  a,
  b,
  comparison,
  day,
}: {
  a: SessionProfile;
  b: SessionProfile;
  comparison: Comparison;
  day: (time: number) => string;
}) {
  if (!a.first || !b.first) return <p className="text-sm text-gray-400">One of these histories has no usable dates.</p>;
  const start = Math.min(a.first, b.first);
  const end = Math.max(a.last, b.last);
  const length = Math.max(end - start, 1);
  const place = (from: number, to: number) => ({
    left: `${((from - start) / length) * 100}%`,
    width: `max(${((to - from) / length) * 100}%, 0.375rem)`,
  });
  const { time } = comparison;
  const sentence =
    time.kind === 'overlap'
      ? time.span < 3_600_000
        ? 'These two cover the same period.'
        : `The two histories overlap for ${duration(time.span)}.`
      : `${duration(time.span)} separate the two histories.`;
  return (
    <div>
      <p className="text-sm text-gray-200">{sentence}</p>
      <div className="mt-3 space-y-2" role="img" aria-label={`Session A ran ${day(a.first)} to ${day(a.last)}. Session B ran ${day(b.first)} to ${day(b.last)}.`}>
        {(
          [
            ['a', a],
            ['b', b],
          ] as const
        ).map(([side, profile]) => (
          <div key={side} className="flex items-center gap-2">
            <span className={cn('w-4 shrink-0 text-xs font-semibold', SIDE[side].text)}>{SIDE[side].letter}</span>
            <div className="relative h-2 flex-1 rounded-full bg-white/5">
              <div className={cn('absolute inset-y-0 rounded-full', SIDE[side].bar)} style={place(profile.first, profile.last)} />
            </div>
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex justify-between pl-6 text-xs text-gray-400">
        <span>{day(start)}</span>
        <span>{day(end)}</span>
      </div>
    </div>
  );
}

export default function Summary({
  comparison,
  a,
  b,
  day,
}: {
  comparison: Comparison;
  a: SessionProfile;
  b: SessionProfile;
  day: (time: number) => string;
}) {
  const sites = comparison.facets.sites;
  const verdict = verdictFor(comparison.likeness, sites.shared.length);
  const total = sites.shared.length + sites.onlyA.length + sites.onlyB.length;
  return (
    <section aria-labelledby="compare-verdict" className="rounded-lg border border-white/10 bg-[#121214] p-4 md:p-5">
      <div className="grid gap-5 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] md:gap-8">
        <div className="min-w-0">
          <p className="text-xs font-medium text-gray-400">Sites visited</p>
          <h2 id="compare-verdict" className="mt-0.5 text-2xl font-semibold text-gray-50">
            {VERDICT[verdict]}
          </h2>
          <p className="mt-1 text-sm text-gray-300">
            {total
              ? `${count(sites.shared.length)} of ${count(total)} sites appear in both. ${percent(comparison.aInB)} of A’s sites show up in B, and ${percent(comparison.bInA)} of B’s show up in A.`
              : 'Neither history has any web visits to compare.'}
          </p>
          <div className="mt-4 space-y-3">
            <SplitBar onlyA={sites.onlyA.length} shared={sites.shared.length} onlyB={sites.onlyB.length} />
            <Legend onlyA={sites.onlyA.length} shared={sites.shared.length} onlyB={sites.onlyB.length} />
          </div>
        </div>
        <div className="min-w-0 border-t border-white/10 pt-4 md:border-l md:border-t-0 md:pl-8 md:pt-0">
          <p className="mb-1 text-xs font-medium text-gray-400">When</p>
          <TimeLanes a={a} b={b} comparison={comparison} day={day} />
        </div>
      </div>
    </section>
  );
}
