'use client';

import { type ReactNode, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import type { HistoryRow } from '@/lib/types';
import { useIocMatch } from '@/hooks/useIocs';
import { RowNotes } from '../../notes';
import { Chip } from '../DetailParts';
import RowContext from '../RowContext';
import IocBanner from './IocBanner';
import { FactBody, FactTools, RowActions, factCount } from './parts';
import type { DetailFact, DetailModel } from './model';

type Get = (label: string) => string;

const mono = (value: string) => <span className="break-all font-mono text-[13px] text-gray-50">{value}</span>;

interface Sentence {
  uses: string[];
  text: (get: Get, item: HistoryRow) => ReactNode;
}

const SENTENCES: Record<string, Sentence> = {
  Visit: {
    uses: ['Arrived by', 'Referrer'],
    text: (get) => {
      const how = get('Arrived by');
      const from = get('Referrer');
      const real = from && from !== 'None recorded';
      return (
        <>
          {how ? `Arrived by ${how.toLowerCase()}` : 'No arrival method recorded'}
          {real ? <> from {mono(from)}.</> : ', and the browser recorded no referrer.'}
        </>
      );
    },
  },
  Download: {
    uses: ['Saved to', 'Referrer'],
    text: (get) => (
      <>
        Saved to {mono(get('Saved to') || 'an unknown folder')}.{' '}
        {get('Referrer') ? <>It came from {mono(get('Referrer'))}.</> : 'The browser recorded no referrer.'}
      </>
    ),
  },
  Cookie: {
    uses: ['Last used (UTC)', 'Expires (UTC)'],
    text: (get) => (
      <>
        Last used {mono(get('Last used (UTC)') || 'unknown')}
        {get('Expires (UTC)') ? <>, expires {mono(get('Expires (UTC)'))}.</> : '.'}
      </>
    ),
  },
  Login: {
    uses: ['Saved for', 'Times used', 'Last used (UTC)'],
    text: (get) => (
      <>
        {get('Saved for') ? <>Saved for {mono(get('Saved for'))}. </> : null}
        Used {get('Times used') || 'an unknown number of'} {get('Times used') === '1' ? 'time' : 'times'}
        {get('Last used (UTC)') ? <>, last on {mono(get('Last used (UTC)'))}.</> : '.'}
      </>
    ),
  },
  Extension: {
    uses: ['Version', 'Status', 'Installed from'],
    text: (get) => (
      <>
        Version {mono(get('Version') || 'unknown')}, {(get('Status') || 'status unknown').toLowerCase()}
        {get('Installed from') ? <>. Installed from {get('Installed from').toLowerCase()}.</> : '.'}
      </>
    ),
  },
  Form: {
    uses: ['Times used', 'First used (UTC)'],
    text: (get) => (
      <>
        Used {get('Times used') || 'an unknown number of'} times
        {get('First used (UTC)') ? <>, first on {mono(get('First used (UTC)'))}.</> : '.'}
      </>
    ),
  },
};

function Line({ fact }: { fact: DetailFact }) {
  const count = factCount(fact);
  return (
    <div className="group/fact min-w-0">
      <dt className="text-xs text-gray-400">
        {fact.label}
        {count && <span className="ml-2 tabular-nums text-gray-500">{count}</span>}
      </dt>
      <dd className="flex items-start gap-1">
        <div className="min-w-0 flex-1 py-1 text-sm md:py-0.5">
          <FactBody fact={fact} />
        </div>
        <div className="-my-1 flex shrink-0 items-center md:-my-0.5">
          <FactTools fact={fact} />
        </div>
      </dd>
    </div>
  );
}

export default function SummaryDetail({ item, model }: { item: HistoryRow; model: DetailModel }) {
  const iocHit = useIocMatch(item);
  const [more, setMore] = useState(false);
  const sentence = SENTENCES[item.eventType || ''];
  const get: Get = (label) => model.facts.find((fact) => fact.label === label)?.value ?? '';
  const used = new Set(sentence?.uses ?? []);
  const leftover = model.facts.filter((fact) => !used.has(fact.label));
  const main = leftover.filter((fact) => fact.tier === 'main' && !fact.node && !(fact.label === 'SameSite'));
  const rest = leftover.filter((fact) => fact.tier === 'more');
  const sameSite = model.facts.find((fact) => fact.label === 'SameSite');
  const fileType = model.facts.find((fact) => fact.node);

  return (
    <div className="text-gray-100">
      {sentence && <p className="text-[15px] leading-relaxed text-gray-100">{sentence.text(get, item)}</p>}
      {(model.flags.length > 0 || sameSite || fileType) && (
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {fileType?.node}
          {sameSite && <Chip tone="border-white/20 text-gray-100">{`SameSite ${sameSite.value}`}</Chip>}
          {model.flags.map(({ label, flag }) => (
            <Chip key={label} tone={flag ? 'border-white/25 text-gray-100' : 'border-white/10 text-gray-500'}>
              {flag ? label : `Not ${label}`}
            </Chip>
          ))}
        </div>
      )}
      <IocBanner hit={iocHit} />
      {main.length > 0 && (
        <dl className="mt-3 grid grid-cols-1 gap-x-8 gap-y-2 sm:grid-cols-2 md:gap-y-3">
          {main.map((fact) => (
            <div key={fact.label} className={fact.wide ? 'sm:col-span-2' : ''}>
              <Line fact={fact} />
            </div>
          ))}
        </dl>
      )}
      {rest.length > 0 && (
        <>
          <button
            type="button"
            aria-expanded={more}
            onClick={() => setMore((value) => !value)}
            className="mt-2 flex min-h-11 items-center gap-1.5 text-xs text-gray-300 hover:text-gray-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-200 md:min-h-8"
          >
            <ChevronRight className={`size-4 transition-transform ${more ? 'rotate-90' : ''}`} aria-hidden="true" />
            {more ? 'Fewer details' : `Also: ${rest.map((fact) => fact.label.toLowerCase()).join(', ')}`}
          </button>
          {more && (
            <dl className="grid grid-cols-1 gap-x-8 gap-y-2 sm:grid-cols-2 md:gap-y-3">
              {rest.map((fact) => (
                <div key={fact.label} className={fact.wide ? 'sm:col-span-2' : ''}>
                  <Line fact={fact} />
                </div>
              ))}
            </dl>
          )}
        </>
      )}
      <RowContext item={item} compact />
      <div className="mt-4 flex flex-col gap-3 border-t border-white/10 pt-3">
        <RowNotes item={item} bare />
        <RowActions item={item} model={model} />
      </div>
    </div>
  );
}
