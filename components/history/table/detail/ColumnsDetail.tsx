'use client';

import type { HistoryRow } from '@/lib/types';
import { useIocMatch } from '@/hooks/useIocs';
import { RowNotes } from '../../notes';
import { Chip, Disclosure } from '../DetailParts';
import RowContext from '../RowContext';
import IocBanner from './IocBanner';
import { FactBody, FactTools, RowActions, factCount } from './parts';
import type { DetailFact } from './model';
import type { DetailModel } from './model';

function Stat({ fact, lead }: { fact: DetailFact; lead: boolean }) {
  const count = factCount(fact);
  return (
    <div className={`group/fact min-w-0 ${fact.wide ? 'sm:col-span-2' : ''}`}>
      <dt className="text-xs text-gray-400">
        {fact.label}
        {count && <span className="ml-2 tabular-nums text-gray-500">{count}</span>}
      </dt>
      <dd className="flex min-w-0 items-start gap-1">
        <div className={`min-w-0 flex-1 py-1 md:py-0.5 ${lead ? 'text-[15px] leading-snug text-gray-50' : 'text-sm text-gray-100'}`}>
          <FactBody fact={fact} />
        </div>
        <div className="-my-1 flex shrink-0 items-center md:-my-0.5">
          <FactTools fact={fact} />
        </div>
      </dd>
    </div>
  );
}

function Rail({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h3 className="mb-2 text-xs font-medium text-gray-300">{title}</h3>
      {children}
    </section>
  );
}

export default function ColumnsDetail({ item, model }: { item: HistoryRow; model: DetailModel }) {
  const iocHit = useIocMatch(item);
  const main = model.facts.filter((fact) => fact.tier === 'main');
  const rest = model.facts.filter((fact) => fact.tier === 'more');

  return (
    <div className="grid gap-x-0 gap-y-4 text-gray-100 md:grid-cols-[minmax(0,1fr)_17rem]">
      <div className="min-w-0 md:col-start-1 md:pr-6">
        <IocBanner hit={iocHit} />
        <dl className="grid grid-cols-1 gap-x-8 gap-y-2 sm:grid-cols-2 md:gap-y-3">
          {main.map((fact, index) => (
            <Stat key={fact.label} fact={fact} lead={index === 0} />
          ))}
        </dl>
        {model.flags.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {model.flags.map(({ label, flag }) => (
              <Chip key={label} tone={flag ? 'border-white/25 text-gray-100' : 'border-white/10 text-gray-500'}>
                {flag ? label : `Not ${label}`}
              </Chip>
            ))}
          </div>
        )}
        {rest.length > 0 && (
          <Disclosure title="More" hint={rest.map((fact) => fact.label.toLowerCase()).join(', ')}>
            <dl className="grid grid-cols-1 gap-x-8 gap-y-2 sm:grid-cols-2 md:gap-y-3">
              {rest.map((fact) => (
                <Stat key={fact.label} fact={fact} lead={false} />
              ))}
            </dl>
          </Disclosure>
        )}
      </div>
      <aside className="flex flex-col gap-5 md:col-start-2 md:row-span-2 md:row-start-1 md:border-l md:border-white/10 md:pl-5">
        <Rail title="Your notes">
          <RowNotes item={item} bare alwaysNote />
        </Rail>
        <Rail title="Actions">
          <RowActions item={item} model={model} stacked />
        </Rail>
      </aside>
      <div className="min-w-0 md:col-start-1 md:pr-6">
        <RowContext item={item} compact />
      </div>
    </div>
  );
}
