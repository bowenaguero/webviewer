import type { ReactNode } from 'react';
import { artifactFields, isArtifact, rowTarget } from '@/lib/artifacts';
import { formatTimestamp } from '@/lib/time';
import { hostOf, lookupsByGroup, sendToLinks } from '@/lib/send-to';
import type { ArtifactDetail } from '@/lib/artifacts';
import type { SendToLink } from '@/lib/send-to';
import type { HistoryRow, TimeZoneMode } from '@/lib/types';
import FileKind from '../FileKind';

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
  return field.label === 'Permissions' || field.label === 'Site access' ? field.value.split(', ') : undefined;
}

// Everything the row already shows (time, type, URL or entity, title or file name)
// is left out. What is left is what only the expanded row can say.
export function buildDetail(item: HistoryRow, timeZone: TimeZoneMode): DetailModel {
  const lookups = lookupsByGroup(sendToLinks(item));
  const host = hostOf(item);
  const target = rowTarget(item);
  const url = item.url || '';
  const artifact = isArtifact(item);
  const download = item.eventType === 'Download';
  const facts: DetailFact[] = [];

  const flags = artifactFields(item).filter((field) => 'flag' in field);
  const fields = artifactFields(item).filter((field) => !('flag' in field));

  if (!artifact) {
    if (item.transition && !download) facts.push({ label: 'Arrived by', value: item.transition, tier: 'main' });
    if (download && item.filePath) {
      facts.push({ label: 'Saved to', value: item.filePath, mono: true, wide: true, copyLabel: 'Copy file path', tier: 'main' });
    }
    if (download && item.ext) {
      facts.push({ label: 'File type', value: item.ext, node: <FileKind ext={item.ext} />, tier: 'main' });
    }
    if (item.referrer) {
      facts.push({
        label: 'Referrer',
        value: item.referrer,
        count: item.referrer_count,
        mono: true,
        wide: true,
        copyLabel: 'Copy referrer',
        tier: 'main',
      });
    } else if (!download) {
      facts.push({ label: 'Referrer', value: 'None recorded', tier: 'main' });
    }
    if (download && item.fileHash) {
      facts.push({ label: 'File hash', value: item.fileHash, mono: true, wide: true, copyLabel: 'Copy file hash', lookup: lookups.file, tier: 'main' });
    }
  }

  for (const field of fields) {
    if (field.label === 'Saved for' && sameOrigin(field.value, url)) continue;
    if (field.label === 'Form posts to' && sameOrigin(field.value, url)) continue;
    facts.push({
      label: field.label,
      value: field.value,
      mono: field.mono,
      chips: chipsFor(field),
      wide: field.value.length > 40 || Boolean(chipsFor(field)),
      copyLabel: field.mono ? `Copy ${field.label.toLowerCase()}` : undefined,
      tier: field.secondary && field.label !== 'Permissions' && field.label !== 'Site access' ? 'more' : 'main',
    });
  }

  if (artifact && url && url !== target) {
    facts.push({ label: 'URL', value: url, mono: true, wide: true, count: item.url_count, tier: 'more', copyLabel: 'Copy URL' });
  }

  const first = item.domain_first_visit ? formatTimestamp(item.domain_first_visit, timeZone) : '';
  const last = item.domain_last_visit ? formatTimestamp(item.domain_last_visit, timeZone) : '';
  if (first || last) {
    facts.push({
      label: 'Host seen',
      value: first === last ? first : `${first}  to  ${last}`,
      count: item.domain_count,
      mono: true,
      tier: 'more',
    });
  }
  const apex = item.apexDomain && item.apexDomain !== item.domain && item.apexDomain !== 'Unknown' ? item.apexDomain : '';
  if (apex) facts.push({ label: 'Apex domain', value: apex, mono: true, tier: 'more', copyLabel: 'Copy apex domain' });

  return { facts, flags, lookups, host, kind: item.eventType || '' };
}
