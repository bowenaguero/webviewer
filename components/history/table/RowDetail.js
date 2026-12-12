'use client';

import { useMemo, useState } from 'react';
import { Check, Copy, ExternalLink } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { IconTooltip } from '@/components/ui/close-button';
import { formatTimestamp } from '@/lib/time';
import { sendToLinks } from '@/lib/send-to';
import { artifactFields, isArtifact } from '@/lib/artifacts';
import { useIocMatch } from '@/hooks/useIocs';
import { useHistoryFilters } from '../context/HistoryContext';
import { IOC_KIND_LABELS } from '../ioc';
import AroundEvent from './AroundEvent';
import RowContext from './RowContext';

async function copyValue(value, label) {
  try {
    await navigator.clipboard.writeText(value);
    toast.success(`${label} copied`);
  } catch {
    toast.error(`Could not copy ${label.toLowerCase()}`);
  }
}

function CopyControl({ value, label, copyLabel }) {
  const [copied, setCopied] = useState(false);
  const name = copied ? `Copied ${label.toLowerCase()}` : copyLabel;
  const Icon = copied ? Check : Copy;

  return (
    <IconTooltip label={name}>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={name}
        title={name}
        className="size-11 shrink-0 text-gray-100 md:size-8"
        onClick={async () => {
          await copyValue(value, label);
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1500);
        }}
      >
        <Icon className="size-4" aria-hidden="true" />
      </Button>
    </IconTooltip>
  );
}

function shareLabel(count) {
  if (typeof count !== 'number' || count < 1) return null;
  return `${count.toLocaleString()} in this file`;
}

function Field({ label, value, count, mono = false, copyLabel, copyable = true }) {
  if (!value) return null;
  const shared = shareLabel(count);
  return (
    <div className="grid grid-cols-1 gap-1 border-b border-white/5 py-2 sm:grid-cols-[7rem_1fr] sm:items-start sm:gap-3">
      <div className="text-xs text-gray-400">{label}</div>
      <div className="flex min-w-0 items-center gap-2">
        <p className="min-w-0 flex-1 text-sm text-gray-100 md:flex-initial">
          <span className={`break-all ${mono ? 'font-mono' : ''}`}>{value}</span>
          {shared && (
            <span className="ml-2 whitespace-nowrap text-xs tabular-nums text-gray-400">{shared}</span>
          )}
        </p>
        {copyable && <CopyControl value={value} label={label} copyLabel={copyLabel} />}
      </div>
    </div>
  );
}

export default function RowDetail({ item }) {
  const { timeZone } = useHistoryFilters();
  const iocHit = useIocMatch(item);
  const first = item.domain_first_visit ? formatTimestamp(item.domain_first_visit, timeZone) : '';
  const last = item.domain_last_visit ? formatTimestamp(item.domain_last_visit, timeZone) : '';
  const host = item.domain && item.domain !== 'Unknown' ? item.domain : '';
  const links = useMemo(() => sendToLinks(item), [item]);
  const artifact = isArtifact(item);
  const fields = useMemo(() => artifactFields(item), [item]);
  const apex = item.apexDomain && item.apexDomain !== item.domain && item.apexDomain !== 'Unknown' ? item.apexDomain : '';

  return (
    <div className="text-gray-100">
      <Field
        label="IOC match"
        value={iocHit ? `${IOC_KIND_LABELS[iocHit.kind]}: ${iocHit.value}` : ''}
        mono
        copyable={false}
      />
      {artifact && (
        <Field label={item.eventEntityType} value={item.eventEntity || ''} mono copyLabel={`Copy ${item.eventEntityType?.toLowerCase()}`} />
      )}
      {fields.map((field) => (
        <Field key={field.label} label={field.label} value={field.value} mono={field.mono} copyable={false} />
      ))}
      <Field
        label="Host"
        value={host}
        count={item.domain_count}
        mono
        copyLabel={host ? `Copy host ${host}` : undefined}
      />
      <Field
        label="Apex"
        value={apex}
        count={item.apex_domain_count}
        mono
        copyLabel={apex ? `Copy apex ${apex}` : undefined}
      />
      <Field
        label="Referrer"
        value={item.referrer || ''}
        count={item.referrer_count}
        mono
        copyLabel={item.referrer ? `Copy referrer ${item.referrer}` : undefined}
      />
      <Field label="File hash" value={item.fileHash || ''} mono copyLabel="Copy file hash" />
      <Field label="Arrived by" value={item.transition || ''} copyable={false} />
      <Field label="Path" value={item.filePath || ''} mono copyLabel="Copy file path" />
      <Field label="URL" value={item.url || ''} count={item.url_count} mono copyLabel="Copy URL" />
      <RowContext item={item} />
      <AroundEvent item={item} />
      <Field label="First seen" value={first} mono copyLabel="Copy first seen time" />
      <Field label="Last seen" value={last} mono copyLabel="Copy last seen time" />
      <div className="flex flex-wrap gap-2 pt-3">
        {links.map(({ key, label, href }) => (
          <Button
            key={key}
            asChild
            variant="outline"
            className="h-11 border-white/20 bg-transparent px-3 text-gray-100 hover:bg-white/10 md:h-8"
          >
            <a href={href} target="_blank" rel="noreferrer">
              <ExternalLink className="size-4" aria-hidden="true" />
              {`Open in ${label}`}
            </a>
          </Button>
        ))}
      </div>
    </div>
  );
}

export function moveHistoryRow(current, direction) {
  const rows = [...document.querySelectorAll('[data-history-row]')];
  const index = rows.indexOf(current);
  const next = rows[index + direction];
  if (next instanceof HTMLElement) next.focus();
}
