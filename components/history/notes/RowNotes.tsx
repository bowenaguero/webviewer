'use client';

import { type FormEvent, useEffect, useId, useRef, useState } from 'react';
import { Pin, PinOff, Plus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { SUGGESTED_TAGS, MAX_NOTE_CHARS, MAX_TAG_CHARS, addTag } from '@/lib/annotations';
import { annotateRow } from '@/lib/annotations-store';
import { useAnnotation } from '@/hooks/useAnnotations';
import type { HistoryRow } from '@/lib/types';

const NOTE_SAVE_MS = 500;

const chipButton =
  'inline-flex min-h-11 items-center gap-1 rounded-sm border px-2 text-xs focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-200 md:min-h-7';

export default function RowNotes({ item }: { item: HistoryRow }) {
  const annotation = useAnnotation(item);
  const [draft, setDraft] = useState<string | null>(null);
  const [tagText, setTagText] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pending = useRef<string | null>(null);
  const itemRef = useRef(item);
  const noteId = useId();
  const tagId = useId();
  const pinned = annotation?.pinned ?? false;
  const tags = annotation?.tags ?? [];
  const note = draft ?? annotation?.note ?? '';

  useEffect(() => {
    itemRef.current = item;
  }, [item]);

  const flush = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    if (pending.current == null) return;
    const text = pending.current;
    pending.current = null;
    annotateRow(itemRef.current, { note: text });
    setDraft(null);
  };

  // A note typed just before the row closes is still saved.
  useEffect(() => flush, []);

  const onNote = (value: string) => {
    setDraft(value);
    pending.current = value;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(flush, NOTE_SAVE_MS);
  };

  const submitTag = (event: FormEvent) => {
    event.preventDefault();
    const next = addTag(tags, tagText);
    setTagText('');
    if (next !== tags) annotateRow(item, { tags: next });
  };

  const suggestions = SUGGESTED_TAGS.filter((tag) => !tags.includes(tag));

  return (
    <section aria-label="Notes" className="mt-4 border-t border-white/10 pt-3">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="mr-1 text-xs font-medium text-gray-300">Notes</h3>
        <Button
          type="button"
          variant="ghost"
          aria-pressed={pinned}
          onClick={() => annotateRow(item, { pinned: !pinned })}
          className={`h-11 border px-2 text-xs md:h-7 ${
            pinned ? 'border-amber-300/50 bg-amber-300/10 text-amber-100' : 'border-white/20 text-gray-200 hover:bg-white/10'
          }`}
        >
          {pinned ? <PinOff className="size-3.5" aria-hidden="true" /> : <Pin className="size-3.5" aria-hidden="true" />}
          {pinned ? 'Unpin' : 'Pin'}
        </Button>
        {tags.map((tag) => (
          <button
            key={tag}
            type="button"
            aria-label={`Remove tag ${tag}`}
            title={`Remove tag ${tag}`}
            onClick={() => annotateRow(item, { tags: tags.filter((value) => value !== tag) })}
            className={`${chipButton} border-amber-300/40 bg-amber-300/10 text-amber-100`}
          >
            {tag}
            <X className="size-3" aria-hidden="true" />
          </button>
        ))}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <form onSubmit={submitTag} className="flex items-center gap-1">
          <label htmlFor={tagId} className="sr-only">
            Add a tag
          </label>
          <input
            id={tagId}
            value={tagText}
            maxLength={MAX_TAG_CHARS}
            onChange={(event) => setTagText(event.target.value)}
            placeholder="Add a tag"
            className="h-11 w-32 rounded-sm border border-white/20 bg-transparent px-2 text-xs text-gray-100 placeholder:text-gray-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gray-200 md:h-7"
          />
          <Button type="submit" variant="ghost" aria-label="Add tag" title="Add tag" className="size-11 text-gray-200 hover:bg-white/10 md:size-7">
            <Plus className="size-3.5" aria-hidden="true" />
          </Button>
        </form>
        {suggestions.map((tag) => (
          <button
            key={tag}
            type="button"
            onClick={() => annotateRow(item, { tags: addTag(tags, tag) })}
            className={`${chipButton} border-white/15 text-gray-400 hover:text-gray-100`}
          >
            + {tag}
          </button>
        ))}
      </div>
      <label htmlFor={noteId} className="sr-only">
        Note
      </label>
      <textarea
        id={noteId}
        value={note}
        maxLength={MAX_NOTE_CHARS}
        rows={2}
        onChange={(event) => onNote(event.target.value)}
        onBlur={flush}
        placeholder="Add a note"
        className="mt-2 block w-full resize-y rounded-sm border border-white/20 bg-transparent p-2 text-sm text-gray-100 placeholder:text-gray-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-gray-200"
      />
    </section>
  );
}
