'use client';

import { formatTimestamp } from '@/lib/time';
import { useHistoryFilters } from '../context/HistoryContext';

export default function RowDetail({ item }) {
  const { timeZone, showField } = useHistoryFilters();
  const first = item.domain_first_visit ? formatTimestamp(item.domain_first_visit, timeZone) : '';
  const last = item.domain_last_visit ? formatTimestamp(item.domain_last_visit, timeZone) : '';

  return (
    <div className="flex flex-col gap-2 text-xs text-gray-400">
      <div className="flex flex-wrap gap-2">
        {item.domain && item.domain !== 'Unknown' && (
          <button
            type="button"
            className="rounded-sm border border-gray-800 px-2 py-1 text-gray-200 hover:border-gray-600"
            aria-label={`Show host ${item.domain}`}
            onClick={() => showField('host', item.domain)}
          >
            {item.domain}
          </button>
        )}
        {item.apexDomain && item.apexDomain !== item.domain && item.apexDomain !== 'Unknown' && (
          <button
            type="button"
            className="rounded-sm border border-gray-800 px-2 py-1 text-gray-200 hover:border-gray-600"
            aria-label={`Show apex ${item.apexDomain}`}
            onClick={() => showField('apex', item.apexDomain)}
          >
            {item.apexDomain}
          </button>
        )}
        {item.referrer && (
          <button
            type="button"
            className="max-w-full truncate rounded-sm border border-gray-800 px-2 py-1 text-left text-gray-300 hover:border-gray-600"
            aria-label={`Show referrer ${item.referrer}`}
            onClick={() => showField('referrer', item.referrer)}
          >
            Referrer {item.referrer}
          </button>
        )}
      </div>
      {(first || last) && (
        <p className="tabular-nums text-gray-500">
          {first ? `First ${first}` : ''}
          {first && last ? ' ' : ''}
          {last ? `Last ${last}` : ''}
        </p>
      )}
      {item.filePath && <p className="break-all text-gray-500">{item.filePath}</p>}
    </div>
  );
}

export function moveHistoryRow(current, direction) {
  const rows = [...document.querySelectorAll('[data-history-row]')];
  const index = rows.indexOf(current);
  const next = rows[index + direction];
  if (next instanceof HTMLElement) next.focus();
}
