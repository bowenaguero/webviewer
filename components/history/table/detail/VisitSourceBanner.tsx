import { Info } from 'lucide-react';
import { THIS_DEVICE_NOTE, visitSourceTag } from '@/lib/artifacts';
import type { HistoryRow } from '@/lib/types';
import NoteBanner from '../../NoteBanner';

// Says what a Synced, Extension or Imported tag means. It sits under any timestamp warning and
// is quieter than it: this is context, not a problem with the row.
export default function VisitSourceBanner({ item }: { item: HistoryRow }) {
  const tag = visitSourceTag(item);
  if (!tag) return null;
  return (
    <NoteBanner
      role="note"
      tone="info"
      icon={<Info className="size-3.5 shrink-0" aria-hidden="true" />}
      title={tag.title}
    >
      <p className="text-sky-50/85">{tag.detail}</p>
      <p className="text-xs text-sky-100/70">{THIS_DEVICE_NOTE}</p>
    </NoteBanner>
  );
}
