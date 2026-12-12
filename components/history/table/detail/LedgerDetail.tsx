'use client';

import { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import type { HistoryRow } from '@/lib/types';
import { useIocMatch } from '@/hooks/useIocs';
import { RowNotes } from '../../notes';
import RowContext from '../RowContext';
import IocBanner from './IocBanner';
import { FactBody, FactTools, RowActions, factCount } from './parts';
import type { DetailFact, DetailModel } from './model';

function LedgerRow({ fact }: { fact: DetailFact }) {
  const count = factCount(fact);
  return (
    <div className="group/fact grid gap-x-4 border-b border-white/[0.07] py-1.5 last:border-b-0 sm:grid-cols-[8.5rem_minmax(0,1fr)]">
      <dt className="pt-1.5 text-xs text-gray-400">{fact.label}</dt>
      <dd className="flex min-w-0 items-start gap-1">
        <div className="min-w-0 flex-1 py-1 text-sm text-gray-100">
          <FactBody fact={fact} />
          {count && <span className="mt-0.5 block text-xs tabular-nums text-gray-500">{count}</span>}
        </div>
        <div className="-my-1 flex shrink-0 items-center">
          <FactTools fact={fact} />
        </div>
      </dd>
    </div>
  );
}

function FlagLine({ model }: { model: DetailModel }) {
  if (!model.flags.length) return null;
  return (
    <div className="group/fact grid gap-x-4 border-b border-white/[0.07] py-2 sm:grid-cols-[8.5rem_minmax(0,1fr)]">
      <dt className="text-xs text-gray-400">Flags</dt>
      <dd className="flex flex-wrap gap-x-3 gap-y-1 text-sm">
        {model.flags.map(({ label, flag }) => (
          <span key={label} className={flag ? 'text-gray-100' : 'text-gray-500 line-through decoration-gray-600'}>
            {label}
          </span>
        ))}
      </dd>
    </div>
  );
}

export default function LedgerDetail({ item, model }: { item: HistoryRow; model: DetailModel }) {
  const iocHit = useIocMatch(item);
  const [more, setMore] = useState(false);
  const main = model.facts.filter((fact) => fact.tier === 'main');
  const rest = model.facts.filter((fact) => fact.tier === 'more');

  return (
    <div className="text-gray-100">
      <RowActions item={item} model={model} />
      <IocBanner hit={iocHit} />
      <dl className="mt-2">
        {main.map((fact) => (
          <LedgerRow key={fact.label} fact={fact} />
        ))}
        <FlagLine model={model} />
        {more && rest.map((fact) => <LedgerRow key={fact.label} fact={fact} />)}
      </dl>
      {rest.length > 0 && (
        <button
          type="button"
          aria-expanded={more}
          onClick={() => setMore((value) => !value)}
          className="flex min-h-11 items-center gap-1.5 text-xs text-gray-300 hover:text-gray-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-200 md:min-h-8"
        >
          <ChevronRight className={`size-4 transition-transform ${more ? 'rotate-90' : ''}`} aria-hidden="true" />
          {more ? 'Fewer details' : `${rest.length} more: ${rest.map((fact) => fact.label.toLowerCase()).join(', ')}`}
        </button>
      )}
      <div className="mt-2 border-t border-white/10 pt-3">
        <RowNotes item={item} bare />
      </div>
      <RowContext item={item} compact />
    </div>
  );
}
