'use client';

import { useState } from 'react';
import { Check, Copy, Eye } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { IconTooltip } from '@/components/ui/close-button';
import { formatTimestamp } from '@/lib/time';
import { useHistoryFilters } from '../context/HistoryContext';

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

function Field({ label, value, mono = false, onShow, showLabel, showText, copyLabel }) {
  if (!value) return null;
  return (
    <div className="grid grid-cols-1 gap-1 border-b border-white/5 py-2 sm:grid-cols-[7rem_1fr] sm:items-start sm:gap-3">
      <div className="text-xs text-gray-400">{label}</div>
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <span className={`min-w-0 break-all text-sm text-gray-100 ${mono ? 'font-mono' : ''}`}>{value}</span>
        {onShow && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-label={showLabel}
            onClick={onShow}
            className="h-11 border-white/20 bg-transparent px-3 text-gray-100 hover:bg-white/10 md:h-8"
          >
            <Eye className="size-4" aria-hidden="true" />
            {showText}
          </Button>
        )}
        <CopyControl value={value} label={label} copyLabel={copyLabel} />
      </div>
    </div>
  );
}

export default function RowDetail({ item }) {
  const { timeZone, showField } = useHistoryFilters();
  const first = item.domain_first_visit ? formatTimestamp(item.domain_first_visit, timeZone) : '';
  const last = item.domain_last_visit ? formatTimestamp(item.domain_last_visit, timeZone) : '';
  const host = item.domain && item.domain !== 'Unknown' ? item.domain : '';
  const apex = item.apexDomain && item.apexDomain !== item.domain && item.apexDomain !== 'Unknown' ? item.apexDomain : '';

  return (
    <div className="text-gray-100">
      <Field
        label="Host"
        value={host}
        mono
        showText="Filter to this host"
        showLabel={host ? `Filter to host ${host}` : undefined}
        copyLabel={host ? `Copy host ${host}` : undefined}
        onShow={host ? () => showField('host', host) : undefined}
      />
      <Field
        label="Apex"
        value={apex}
        mono
        showText="Filter to this apex"
        showLabel={apex ? `Filter to apex ${apex}` : undefined}
        copyLabel={apex ? `Copy apex ${apex}` : undefined}
        onShow={apex ? () => showField('apex', apex) : undefined}
      />
      <Field
        label="Referrer"
        value={item.referrer || ''}
        mono
        showText="Filter to this referrer"
        showLabel={item.referrer ? `Filter to referrer ${item.referrer}` : undefined}
        copyLabel={item.referrer ? `Copy referrer ${item.referrer}` : undefined}
        onShow={item.referrer ? () => showField('referrer', item.referrer) : undefined}
      />
      <Field label="First seen" value={first} mono copyLabel="Copy first seen time" />
      <Field label="Last seen" value={last} mono copyLabel="Copy last seen time" />
      <Field label="Path" value={item.filePath || ''} mono copyLabel="Copy file path" />
      <Field label="URL" value={item.url || ''} mono copyLabel="Copy URL" />
    </div>
  );
}

export function moveHistoryRow(current, direction) {
  const rows = [...document.querySelectorAll('[data-history-row]')];
  const index = rows.indexOf(current);
  const next = rows[index + direction];
  if (next instanceof HTMLElement) next.focus();
}
