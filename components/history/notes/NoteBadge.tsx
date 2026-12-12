import { Pin, StickyNote } from 'lucide-react';
import type { Annotation } from '@/lib/annotations';

export default function NoteBadge({ annotation }: { annotation: Annotation | undefined }) {
  if (!annotation) return null;
  const Icon = annotation.pinned ? Pin : StickyNote;
  const parts = [annotation.pinned ? 'Pinned' : '', ...annotation.tags.map((tag) => `#${tag}`), annotation.note.trim() ? 'Has a note' : ''];
  const label = parts.filter(Boolean).join(' · ');
  return (
    <span
      title={label}
      className="inline-flex shrink-0 items-center gap-1 rounded-sm border border-amber-300/40 bg-amber-300/10 px-1.5 py-0.5 text-xs font-medium text-amber-100"
    >
      <Icon className="size-3" aria-hidden="true" />
      <span className="sr-only">{label}</span>
      {annotation.tags[0] && (
        <span aria-hidden="true" className="max-w-24 truncate">
          {annotation.tags[0]}
          {annotation.tags.length > 1 ? ` +${annotation.tags.length - 1}` : ''}
        </span>
      )}
    </span>
  );
}
