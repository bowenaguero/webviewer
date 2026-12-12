'use client';

import { type ReactNode, useMemo } from 'react';
import { formatTimestamp } from '@/lib/time';
import { lookupsByGroup, sendToLinks } from '@/lib/send-to';
import { artifactFields, isArtifact } from '@/lib/artifacts';
import { useIocMatch } from '@/hooks/useIocs';
import { useHistoryFilters } from '../context/HistoryContext';
import IocBanner from './detail/IocBanner';
import ColumnsDetail from './detail/ColumnsDetail';
import LedgerDetail from './detail/LedgerDetail';
import SummaryDetail from './detail/SummaryDetail';
import { buildDetail } from './detail/model';
import { useDetailStyle } from '../useDetailStyle';
import AroundEvent from './AroundEvent';
import { Chip, Disclosure, Fact, type FactProps, Facts } from './DetailParts';
import type { ArtifactDetail } from '@/lib/artifacts';
import type { SendToLink } from '@/lib/send-to';
import type { HistoryRow } from '@/lib/types';

type Lookups = Record<string, SendToLink[]>;
import FileKind from './FileKind';
import RowContext from './RowContext';
import { RowNotes } from '../notes';

function primaryFact(item: HistoryRow, lookups: Lookups): FactProps {
  if (isArtifact(item)) {
    const type = item.eventEntityType || 'Value';
    return { label: type, value: item.eventEntity || '', copyLabel: `Copy ${type.toLowerCase()}` };
  }
  if (item.eventType === 'Download' && item.fileName) {
    return { label: 'File', value: item.fileName, copyLabel: 'Copy file name' };
  }
  return { label: 'URL', value: item.url || '', count: item.url_count, copyLabel: 'Copy URL', lookup: lookups.url };
}

function detailFacts(item: HistoryRow, lookups: Lookups, host: string): FactProps[] {
  const download = item.eventType === 'Download';
  const viaFile = download && item.fileName;
  const facts: (FactProps & { node?: ReactNode })[] = [
    { label: 'Host', value: host, count: item.domain_count, copyLabel: host ? `Copy host ${host}` : undefined, lookup: lookups.host },
    { label: 'Arrived by', value: item.transition || '', mono: false, copyable: false },
    { label: 'File type', value: download ? item.ext || '' : '', copyable: false, node: <FileKind ext={item.ext} /> },
    { label: 'URL', value: viaFile ? item.url || '' : '', count: item.url_count, wide: true, copyLabel: 'Copy URL', lookup: lookups.url },
    { label: 'Referrer', value: item.referrer || '', count: item.referrer_count, wide: true, copyLabel: item.referrer ? `Copy referrer ${item.referrer}` : undefined },
    { label: 'File hash', value: item.fileHash || '', wide: true, copyLabel: 'Copy file hash', lookup: lookups.file },
    { label: 'Saved to', value: item.filePath || '', wide: true, copyLabel: 'Copy file path' },
  ];
  return facts.map(({ node, ...fact }) => ({ mono: true, children: node, ...fact }));
}

function moreFacts(item: HistoryRow, apex: string, first: string, last: string): FactProps[] {
  return [
    { label: 'Apex domain', value: apex, count: item.apex_domain_count, copyLabel: apex ? `Copy apex ${apex}` : undefined },
    { label: 'Host first seen', value: first, copyLabel: 'Copy first seen time' },
    { label: 'Host last seen', value: last, copyLabel: 'Copy last seen time' },
  ].map((fact) => ({ mono: true, ...fact }));
}

function FlagChips({ fields }: { fields: ArtifactDetail[] }) {
  if (!fields.length) return null;
  return (
    <div className="flex flex-wrap gap-1.5 sm:col-span-2">
      {fields.map(({ label, flag }) => (
        <Chip key={label} tone={flag ? 'border-white/25 text-gray-100' : 'border-white/10 text-gray-500'}>
          {flag ? label : `Not ${label}`}
        </Chip>
      ))}
    </div>
  );
}

function ClassicDetail({ item }: { item: HistoryRow }) {
  const { timeZone } = useHistoryFilters();
  const iocHit = useIocMatch(item);
  const lookups = useMemo(() => lookupsByGroup(sendToLinks(item)), [item]);
  const artifact = isArtifact(item);
  const fields = useMemo(() => artifactFields(item), [item]);
  const host = item.domain && item.domain !== 'Unknown' ? item.domain : '';
  const apex = item.apexDomain && item.apexDomain !== item.domain && item.apexDomain !== 'Unknown' ? item.apexDomain : '';
  const first = item.domain_first_visit ? formatTimestamp(item.domain_first_visit, timeZone) : '';
  const last = item.domain_last_visit ? formatTimestamp(item.domain_last_visit, timeZone) : '';

  const primary = primaryFact(item, lookups);
  const flags = fields.filter((field) => 'flag' in field);
  const shownFields = fields.filter((field) => !field.secondary && !('flag' in field));
  const secondaryFields = fields.filter((field) => field.secondary);
  const more: FactProps[] = [
    ...secondaryFields.map((field) => ({ ...field, wide: field.value.length > 40 })),
    ...moreFacts(item, apex, first, last),
  ].filter((fact) => fact.value);

  return (
    <div className="text-gray-100">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
        <dl className="min-w-0 flex-1">
          <Fact primary mono {...primary} />
        </dl>
        <AroundEvent item={item} />
      </div>
      <IocBanner hit={iocHit} />
      <div className="mt-3">
        <Facts>
          {shownFields.map((field) => (
            <Fact key={field.label} {...field} copyable={false} wide={field.value.length > 40} />
          ))}
          {artifact && item.url && item.url !== item.eventEntity && (
            <Fact label="URL" value={item.url} mono wide copyLabel="Copy URL" lookup={lookups.url} count={item.url_count} />
          )}
          {detailFacts(item, lookups, host).map((fact) => (
            <Fact key={fact.label} {...fact} />
          ))}
          <FlagChips fields={flags} />
        </Facts>
      </div>
      <RowNotes item={item} />
      <RowContext item={item} />
      {more.length > 0 && (
        <Disclosure title="More details" hint={more.map((fact) => fact.label).join(', ')}>
          <Facts>
            {more.map((fact) => (
              <Fact key={fact.label} {...fact} copyable={Boolean(fact.copyLabel)} />
            ))}
          </Facts>
        </Disclosure>
      )}
    </div>
  );
}

export default function RowDetail({ item }: { item: HistoryRow }) {
  const { style } = useDetailStyle();
  const { timeZone } = useHistoryFilters();
  const model = useMemo(() => buildDetail(item, timeZone), [item, timeZone]);

  if (style === 'ledger') return <LedgerDetail item={item} model={model} />;
  if (style === 'columns') return <ColumnsDetail item={item} model={model} />;
  if (style === 'summary') return <SummaryDetail item={item} model={model} />;
  return <ClassicDetail item={item} />;
}

export function moveHistoryRow(current: Element | null, direction: number) {
  const rows = [...document.querySelectorAll('[data-history-row]')];
  const index = current ? rows.indexOf(current) : -1;
  const next = rows[index + direction];
  if (next instanceof HTMLElement) next.focus();
}
