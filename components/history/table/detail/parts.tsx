'use client';

import { Chip, CopyControl, LongValue, shareLabel } from '../DetailParts';
import LookUp from '../LookUp';
import type { DetailFact } from './model';

export function FactBody({ fact }: { fact: DetailFact }) {
  if (fact.node) return <>{fact.node}</>;
  if (fact.chips) {
    return (
      <span className="flex flex-wrap gap-1.5">
        {fact.chips.map((chip) => (
          <Chip key={chip} tone="border-white/15 text-gray-200">
            <span className={fact.mono ? 'break-all font-mono' : ''}>
              {chip}
            </span>
          </Chip>
        ))}
      </span>
    );
  }
  return <LongValue value={fact.value} mono={Boolean(fact.mono)} />;
}

export function FactTools({ fact }: { fact: DetailFact }) {
  return (
    <>
      {fact.lookup && <LookUp links={fact.lookup} value={fact.value} />}
      {fact.copyLabel && (
        <CopyControl
          value={fact.value}
          label={fact.label}
          copyLabel={fact.copyLabel}
        />
      )}
    </>
  );
}

export function factCount(fact: DetailFact) {
  return shareLabel(fact.count);
}
