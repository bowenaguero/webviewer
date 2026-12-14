import { Info } from 'lucide-react';
import { THIS_DEVICE_NOTE, visitSourceTag } from '@/lib/artifacts';
import type { HistoryRow } from '@/lib/types';

// Says what a Synced, Extension or Imported tag means. It sits under any timestamp warning and
// is quieter than it: this is context, not a problem with the row.
export default function VisitSourceBanner({ item }: { item: HistoryRow }) {
  const tag = visitSourceTag(item);
  if (!tag) return null;
  return (
    <div
      role="note"
      className="mt-3 flex flex-col gap-1 rounded-sm border border-sky-300/25 bg-sky-300/[0.04] px-3 py-2 text-sm"
    >
      <span className="flex items-center gap-1.5 text-xs font-medium text-sky-200">
        <Info className="size-3.5 shrink-0" aria-hidden="true" />
        {tag.title}
      </span>
      <p className="text-sky-50/85">{tag.detail}</p>
      <p className="text-xs text-sky-100/70">{THIS_DEVICE_NOTE}</p>
    </div>
  );
}
