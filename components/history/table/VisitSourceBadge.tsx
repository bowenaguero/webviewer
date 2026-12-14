import type { HistoryRow } from '@/lib/types';
import { visitSourceTag } from '@/lib/artifacts';

// Only visits that did not happen on this device get a tag.
export default function VisitSourceBadge({ item }: { item: HistoryRow }) {
  const tag = visitSourceTag(item);
  if (!tag) return null;
  return (
    <span
      title={tag.title}
      className="inline-flex shrink-0 items-center rounded-sm border border-sky-300/40 bg-sky-300/10 px-1.5 py-0.5 text-xs font-medium text-sky-100"
    >
      {tag.label}
      <span className="sr-only">. {tag.title}</span>
    </span>
  );
}
