'use client';

import { toast } from 'sonner';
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

function Field({ label, value, mono = false, onShow, showLabel, copyLabel }) {
  if (!value) return null;
  return (
    <div className="grid grid-cols-1 gap-1 border-b border-white/5 py-2 sm:grid-cols-[7rem_1fr] sm:items-start sm:gap-3">
      <div className="text-xs text-gray-400">{label}</div>
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <span className={`min-w-0 break-all text-sm text-gray-100 ${mono ? 'font-mono' : ''}`}>{value}</span>
        {onShow && (
          <button
            type="button"
            className="h-8 rounded-sm border border-white/10 px-2 text-xs text-gray-200 hover:border-white/25 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gray-400"
            aria-label={showLabel}
            onClick={onShow}
          >
            Show
          </button>
        )}
        <button
          type="button"
          className="h-8 rounded-sm px-2 text-xs text-gray-500 hover:text-gray-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gray-400"
          aria-label={copyLabel}
          onClick={() => copyValue(value, label)}
        >
          Copy
        </button>
      </div>
    </div>
  );
}

export default function RowDetail({ item }) {
  const { timeZone, showField } = useHistoryFilters();
  const first = item.domain_first_visit ? formatTimestamp(item.domain_first_visit, timeZone) : '';
  const last = item.domain_last_visit ? formatTimestamp(item.domain_last_visit, timeZone) : '';

  return (
    <div className="text-gray-100">
      <Field
        label="Host"
        value={item.domain && item.domain !== 'Unknown' ? item.domain : ''}
        mono
        showLabel={item.domain ? `Show host ${item.domain}` : undefined}
        copyLabel={item.domain ? `Copy host ${item.domain}` : undefined}
        onShow={item.domain && item.domain !== 'Unknown' ? () => showField('host', item.domain) : undefined}
      />
      <Field
        label="Apex"
        value={item.apexDomain && item.apexDomain !== item.domain && item.apexDomain !== 'Unknown' ? item.apexDomain : ''}
        mono
        showLabel={item.apexDomain ? `Show apex ${item.apexDomain}` : undefined}
        copyLabel={item.apexDomain ? `Copy apex ${item.apexDomain}` : undefined}
        onShow={
          item.apexDomain && item.apexDomain !== item.domain
            ? () => showField('apex', item.apexDomain)
            : undefined
        }
      />
      <Field
        label="Referrer"
        value={item.referrer || ''}
        mono
        showLabel={item.referrer ? `Show referrer ${item.referrer}` : undefined}
        copyLabel={item.referrer ? `Copy referrer ${item.referrer}` : undefined}
        onShow={item.referrer ? () => showField('referrer', item.referrer) : undefined}
      />
      <Field label="First seen" value={first} mono copyLabel="Copy first seen" />
      <Field label="Last seen" value={last} mono copyLabel="Copy last seen" />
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
