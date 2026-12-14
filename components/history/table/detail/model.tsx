import FileKind from '../FileKind';
import VisitCounts from '../VisitCounts';
import { artifactFields, isArtifact, visitFields } from '@/lib/artifacts';
import type { ArtifactDetail } from '@/lib/artifacts';
import { queryParams, searchDetails, searchTermOf } from '@/lib/search-terms';
import { hostOf, lookupsByGroup, sendToLinks } from '@/lib/send-to';
import type { SendToLink } from '@/lib/send-to';
import { formatTimestamp } from '@/lib/time';
import type { HistoryRow, TimeZoneMode } from '@/lib/types';
import type { ReactNode } from 'react';

export type Lookups = Record<string, SendToLink[]>;

export interface DetailFact {
  label: string;
  value: string;
  mono?: boolean;
  count?: number;
  copyLabel?: string;
  chips?: string[];
  node?: ReactNode;
  lookup?: SendToLink[];
  wide?: boolean;
  // main facts always show. more facts sit behind a disclosure.
  tier: 'main' | 'more';
}

export interface DetailModel {
  // The full address the row was recorded for, with its lookups.
  url: DetailFact | null;
  facts: DetailFact[];
  flags: ArtifactDetail[];
  lookups: Lookups;
  host: string;
  kind: string;
}

function sameOrigin(saved: string, url: string) {
  const origin = saved.replace(/\/$/, '');
  return Boolean(origin) && url.startsWith(origin);
}

function chipsFor(field: ArtifactDetail) {
  return field.label === 'Permissions' || field.label === 'Site access'
    ? field.value.split(', ')
    : undefined;
}

// Everything the row already shows (time, type, URL or entity, title or file name)
// is left out. What is left is what only the expanded row can say.
export function buildDetail(
  item: HistoryRow,
  timeZone: TimeZoneMode,
): DetailModel {
  const lookups = lookupsByGroup(sendToLinks(item));
  const host = hostOf(item);
  const url = item.url || '';
  const artifact = isArtifact(item);
  const download = item.eventType === 'Download';
  const facts: DetailFact[] = [];

  const flags = artifactFields(item).filter((field) => 'flag' in field);
  const fields = artifactFields(item).filter((field) => !('flag' in field));

  if (!artifact) {
    if (download && item.filePath) {
      facts.push({
        label: 'Saved to',
        value: item.filePath,
        mono: true,
        wide: true,
        copyLabel: 'Copy file path',
        tier: 'main',
      });
    }
    if (download && item.ext) {
      facts.push({
        label: 'File type',
        value: item.ext,
        node: <FileKind ext={item.ext} />,
        tier: 'main',
      });
    }
    if (download && item.fileHash) {
      facts.push({
        label: 'File hash',
        value: item.fileHash,
        mono: true,
        wide: true,
        copyLabel: 'Copy file hash',
        lookup: lookups.file,
        tier: 'main',
      });
    }
  }

  for (const field of fields) {
    if (field.label === 'Saved for' && sameOrigin(field.value, url)) continue;
    if (field.label === 'Form posts to' && sameOrigin(field.value, url))
      continue;
    facts.push({
      label: field.label,
      value: field.value,
      mono: field.mono,
      chips: chipsFor(field),
      wide: field.value.length > 40 || Boolean(chipsFor(field)),
      copyLabel: field.mono ? `Copy ${field.label.toLowerCase()}` : undefined,
      tier:
        field.secondary &&
        field.label !== 'Permissions' &&
        field.label !== 'Site access'
          ? 'more'
          : 'main',
    });
  }

  if (!artifact && !download)
    for (const { visits, typed, ...field } of visitFields(item))
      facts.push({
        ...field,
        node: visits ? <VisitCounts visits={visits} typed={typed ?? 0} /> : undefined,
      });

  const searched = searchTermOf(item);
  if (searched)
    facts.unshift({
      label: 'Searched for',
      value: searched,
      wide: searched.length > 40,
      copyLabel: 'Copy search terms',
      tier: 'main',
    });

  if (searched)
    for (const detail of searchDetails(url))
      facts.push({ ...detail, wide: detail.value.length > 40, tier: 'main' });

  const params = queryParams(url);
  if (params.length)
    facts.push({
      label: 'Query string',
      value: params.map(([name, value]) => `${name}=${value}`).join(' | '),
      mono: true,
      wide: true,
      copyLabel: 'Copy query string',
      tier: 'more',
    });

  const first = item.domain_first_visit
    ? formatTimestamp(item.domain_first_visit, timeZone)
    : '';
  const last = item.domain_last_visit
    ? formatTimestamp(item.domain_last_visit, timeZone)
    : '';
  if (first || last) {
    facts.push({
      label: 'Host seen',
      value: first === last ? first : `${first}  to  ${last}`,
      count: item.domain_count,
      mono: true,
      tier: 'more',
    });
  }
  const apex =
    item.apexDomain &&
    item.apexDomain !== item.domain &&
    item.apexDomain !== 'Unknown'
      ? item.apexDomain
      : '';
  if (apex)
    facts.push({
      label: 'Apex domain',
      value: apex,
      mono: true,
      tier: 'more',
      copyLabel: 'Copy apex domain',
    });

  const urlFact: DetailFact | null = url
    ? {
        label: 'URL',
        value: url,
        mono: true,
        wide: true,
        tier: 'main',
      }
    : null;

  return { url: urlFact, facts, flags, lookups, host, kind: item.eventType || '' };
}
