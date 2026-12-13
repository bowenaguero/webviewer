'use client';

import { useAnnotation } from '@/hooks/useAnnotations';
import {
  SUGGESTED_TAGS,
  MAX_NOTE_CHARS,
  MAX_TAG_CHARS,
  addTag,
} from '@/lib/annotations';
import { annotateRow } from '@/lib/annotations-store';
import type { HistoryRow } from '@/lib/types';
import { Pin, Plus, StickyNote, X } from 'lucide-react';
import { type FormEvent, useEffect, useId, useRef, useState } from 'react';

const NOTE_SAVE_MS = 500;

const focusRing =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-200';
const control = `inline-flex min-h-11 items-center gap-1.5 rounded-sm border px-2.5 text-xs md:min-h-8 ${focusRing}`;
const quiet = `${control} border-white/15 text-gray-300 hover:border-white/30 hover:text-gray-50`;
const on = `${control} border-amber-300/50 bg-amber-300/10 text-amber-100`;

// bare drops the heading and the divider so the controls can sit inside another
// layout. alwaysNote keeps the note box open instead of behind a Note button.
export default function RowNotes({
  item,
  bare = false,
  alwaysNote = false,
  roomy = false,
}: {
  item: HistoryRow;
  bare?: boolean;
  alwaysNote?: boolean;
  roomy?: boolean;
}) {
  const annotation = useAnnotation(item);
  const [draft, setDraft] = useState<string | null>(null);
  const [tagging, setTagging] = useState(false);
  const [noting, setNoting] = useState(false);
  const [focused, setFocused] = useState(false);
  const [tagText, setTagText] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pending = useRef<string | null>(null);
  const itemRef = useRef(item);
  const noteId = useId();
  const tagId = useId();
  const pinned = annotation?.pinned ?? false;
  const tags = annotation?.tags ?? [];
  const note = draft ?? annotation?.note ?? '';
  const showTags = roomy || tagging;
  const showNote = alwaysNote || noting || note !== '';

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
    <section
      aria-label="Notes"
      className={
        roomy
          ? 'flex min-h-0 flex-1 flex-col'
          : bare
            ? ''
            : 'mt-4 border-t border-white/10 pt-3'
      }
    >
      <div className="flex flex-wrap items-center gap-2">
        {!bare && (
          <h3 className="mr-1 text-xs font-medium text-gray-300">Notes</h3>
        )}
        <button
          type="button"
          aria-pressed={pinned}
          onClick={() => annotateRow(item, { pinned: !pinned })}
          className={pinned ? on : quiet}
        >
          <Pin className="size-3.5" aria-hidden="true" />
          {pinned ? 'Pinned' : 'Pin'}
        </button>
        {tags.map((tag) => (
          <button
            key={tag}
            type="button"
            aria-label={`Remove tag ${tag}`}
            title={`Remove tag ${tag}`}
            onClick={() =>
              annotateRow(item, { tags: tags.filter((value) => value !== tag) })
            }
            className={on}
          >
            {tag}
            <X className="size-3" aria-hidden="true" />
          </button>
        ))}
        {!showTags && (
          <button
            type="button"
            onClick={() => setTagging(true)}
            className={quiet}
          >
            <Plus className="size-3.5" aria-hidden="true" />
            Tag
          </button>
        )}
        {!showNote && (
          <button
            type="button"
            onClick={() => setNoting(true)}
            className={quiet}
          >
            <StickyNote className="size-3.5" aria-hidden="true" />
            Note
          </button>
        )}
      </div>
      {showTags && (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <form onSubmit={submitTag}>
            <label htmlFor={tagId} className="sr-only">
              Add a tag
            </label>
            <input
              id={tagId}
              autoFocus={!roomy}
              value={tagText}
              maxLength={MAX_TAG_CHARS}
              onChange={(event) => setTagText(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Escape') {
                  event.stopPropagation();
                  setTagging(false);
                  setTagText('');
                }
              }}
              placeholder="Type a tag, then Enter"
              className={`h-11 w-44 rounded-sm border border-white/20 bg-transparent px-2 text-xs text-gray-100 placeholder:text-gray-500 md:h-8 ${focusRing}`}
            />
          </form>
          {suggestions.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => annotateRow(item, { tags: addTag(tags, tag) })}
              className={quiet}
            >
              {tag}
            </button>
          ))}
          {!roomy && (
            <button
              type="button"
              onClick={() => {
                setTagging(false);
                setTagText('');
              }}
              className={`${quiet} border-transparent`}
            >
              Done
            </button>
          )}
        </div>
      )}
      {showNote && (
        <>
          <label htmlFor={noteId} className="sr-only">
            Note
          </label>
          <textarea
            id={noteId}
            autoFocus={noting && !alwaysNote && note === ''}
            value={note}
            maxLength={MAX_NOTE_CHARS}
            rows={roomy ? 8 : alwaysNote && !focused && note === '' ? 1 : 3}
            onFocus={() => setFocused(true)}
            onChange={(event) => onNote(event.target.value)}
            onBlur={() => {
              setFocused(false);
              flush();
              if (!note.trim()) setNoting(false);
            }}
            placeholder="Write a note"
            className={`${alwaysNote && !roomy && !focused && note === '' ? 'resize-none' : 'resize-y'} mt-2 block w-full ${roomy ? 'min-h-40 max-h-[26rem] flex-1' : ''} rounded-sm border border-white/20 bg-transparent p-2 text-sm text-gray-100 placeholder:text-gray-500 ${focusRing}`}
          />
        </>
      )}
    </section>
  );
}
