'use client';

import { Chip, Disclosure } from '../DetailParts';
import RowContext, { RowNearby } from '../RowContext';
import IocBanner from './IocBanner';
import { ProfileLine } from '../profileMark';
import { TimeFlagBanner } from '../../timechecks';
import UrlLine from './UrlLine';
import VisitSourceBanner from './VisitSourceBanner';
import ExtensionRiskBanner from './ExtensionRiskBanner';
import NotesDrawer from './NotesDrawer';
import { RowActions } from './RowActions';
import type { DetailFact } from './model';
import type { DetailModel } from './model';
import { FactBody, FactTools, factCount } from './parts';
import { rowTitle } from '@/lib/artifacts';
import { useIocMatch } from '@/hooks/useIocs';
import { type HistoryRow, isVisitLike } from '@/lib/types';

function Stat({ fact, lead }: { fact: DetailFact; lead: boolean }) {
  const count = factCount(fact);
  return (
    <div className={`group/fact min-w-0 ${fact.wide ? 'wide' : ''}`}>
      <dt className="text-xs text-gray-400">
        {fact.label}
        {count && (
          <span className="ml-2 tabular-nums text-gray-500">{count}</span>
        )}
      </dt>
      <dd className="flex min-w-0 items-start gap-1">
        <div
          className={`min-w-0 flex-1 py-1 md:py-0.5 ${lead ? 'text-[15px] leading-snug text-gray-50' : 'text-sm text-gray-100'}`}
        >
          <FactBody fact={fact} />
        </div>
        <div className="-my-1 flex shrink-0 items-center md:-my-0.5">
          <FactTools fact={fact} />
        </div>
      </dd>
    </div>
  );
}

export default function ColumnsDetail({
  item,
  model,
}: {
  item: HistoryRow;
  model: DetailModel;
}) {
  const iocHit = useIocMatch(item);
  const main = model.facts.filter((fact) => fact.tier === 'main');
  const rest = model.facts.filter((fact) => fact.tier === 'more');
  const hasFacts = main.length > 0 || model.flags.length > 0;
  const title = rowTitle(item);
  const pathFirst = isVisitLike(item.eventType) || item.eventType === 'Download';

  return (
    <div className="flex flex-col text-gray-100">
      <div className="empty:hidden [&>*]:mb-3 [&>*]:mt-0">
        <ProfileLine item={item} />
        <IocBanner hit={iocHit} />
        <TimeFlagBanner flags={item.timeFlags} />
        <ExtensionRiskBanner item={item} />
        <VisitSourceBanner item={item} />
      </div>
      <div className="mb-5 flex flex-col gap-3 md:flex-row md:items-start md:justify-between md:gap-4">
        <div className="hidden min-w-0 flex-1 md:block">
          <p className="truncate text-[15px] leading-snug text-gray-50" title={title}>
            {title}
          </p>
          {model.url && <UrlLine value={model.url.value} className="mt-1" />}
        </div>
        <div className="flex gap-2">
          <RowActions item={item} model={model} className="flex-1 md:flex-none" />
          <NotesDrawer item={item} className="flex-1 md:flex-none" />
        </div>
      </div>
      <div className="min-w-0">
        {pathFirst && (
          <div className={hasFacts ? 'mb-5 border-b border-white/10 pb-4' : ''}>
            <RowContext item={item} />
          </div>
        )}
        {hasFacts && (
          <dl className="grid grid-cols-1 gap-x-8 gap-y-3 sm:grid-cols-[repeat(auto-fit,minmax(12rem,1fr))] [&>.wide]:col-span-full">
            {main.map((fact, index) => (
              <Stat
                key={fact.label}
                fact={fact}
                lead={index === 0 && Boolean(fact.wide)}
              />
            ))}
          </dl>
        )}
        {model.flags.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {model.flags.map(({ label, flag }) => (
              <Chip
                key={label}
                tone={
                  flag
                    ? 'border-white/25 text-gray-100'
                    : 'border-white/10 text-gray-500'
                }
              >
                {flag ? label : `Not ${label}`}
              </Chip>
            ))}
          </div>
        )}
        <RowNearby item={item} />
        {rest.length > 0 && (
          <Disclosure
            title="More"
            hint={rest.map((fact) => fact.label.toLowerCase()).join(', ')}
          >
            <dl className="grid grid-cols-1 gap-x-8 gap-y-3 sm:grid-cols-[repeat(auto-fit,minmax(12rem,1fr))] [&>.wide]:col-span-full">
              {rest.map((fact) => (
                <Stat key={fact.label} fact={fact} lead={false} />
              ))}
            </dl>
          </Disclosure>
        )}
      </div>
    </div>
  );
}
