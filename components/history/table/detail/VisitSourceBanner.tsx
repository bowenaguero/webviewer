import { Info } from 'lucide-react';
import { THIS_DEVICE_NOTE, visitSourceTag } from '@/lib/artifacts';
import type { HistoryRow } from '@/lib/types';

// Says what a Synced, Extension or Imported tag means, the way a timestamp warning explains itself.
export default function VisitSourceBanner({ item }: { item: HistoryRow }) {
  const tag = visitSourceTag(item);
  if (!tag) return null;
  return (
    <div className="mt-3 flex flex-col gap-1.5 rounded-sm border border-sky-300/40 bg-sky-300/[0.06] px-3 py-2 text-sm text-sky-50">
      <span className="flex items-center gap-1.5 text-xs font-medium text-sky-200">
        <Info className="size-3.5" aria-hidden="true" />
        Visit source
      </span>
      <p>
        <span className="font-medium">{tag.label}.</span> <span className="text-sky-100/80">{tag.detail}</span>
      </p>
      <p className="text-xs text-sky-100/60">{THIS_DEVICE_NOTE}</p>
    </div>
  );
}
