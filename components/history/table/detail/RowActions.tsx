'use client';

import { useHistoryFilters } from '../../context/HistoryContext';
import { useNarrow } from '../../useNarrow';
import { COPY_TYPES } from '../config';
import type { DetailModel } from './model';
import { useDrawer } from './useDrawer';
import { Button } from '@/components/ui/button';
import { CloseButton } from '@/components/ui/close-button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { AROUND_MINUTES } from '@/lib/constants/browser';
import { formatWindow } from '@/lib/timeline';
import type { HistoryRow } from '@/lib/types';
import {
  ChevronDown,
  Clock,
  Copy,
  ExternalLink,
  Radar,
  Zap,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { toast } from 'sonner';

const COPY_ORDER = ['url', 'domain', 'path', 'event'] as const;
type CopyKey = (typeof COPY_ORDER)[number];

const COPY_LABELS: Record<CopyKey, string> = {
  url: 'Copy URL',
  domain: 'Copy host',
  path: 'Copy file path',
  event: 'Copy event JSON',
};

const ITEM = 'min-h-11 md:min-h-9';
const TRIGGER =
  'h-11 w-full justify-center border-white/20 bg-transparent px-3 text-gray-100 hover:bg-white/10 md:h-8 md:w-auto md:border-transparent! md:bg-transparent! md:shadow-none';

function windowName(minutes: number) {
  return minutes >= 60 ? `±${minutes / 60} h` : `±${minutes} min`;
}

// What each copy action puts on the clipboard, shortened for a hint.
function tail(text: string, max: number) {
  return text.length > max ? `…${text.slice(-(max - 1))}` : text;
}

function copyHint(key: CopyKey, item: HistoryRow, host: string) {
  if (key === 'url')
    return tail((item.url || '').replace(/^[a-z]+:\/\/[^/]*/i, '') || '/', 26);
  if (key === 'domain') return host;
  if (key === 'path') return tail(item.filePath || '', 26);
  return '';
}

function useRowActions(item: HistoryRow, model: DetailModel) {
  const { showAround, restoreSearch, timeZone } = useHistoryFilters();
  const { host } = model;
  const copies = COPY_ORDER.filter((key) => {
    if (key === 'url') return Boolean(item.url);
    if (key === 'domain') return Boolean(host);
    if (key === 'path') return Boolean(item.filePath);
    return true;
  }).map((key) => ({
    key,
    label: COPY_LABELS[key],
    hint: copyHint(key, item, host),
  }));

  const copy = async (key: CopyKey) => {
    const config = COPY_TYPES[key];
    try {
      await navigator.clipboard.writeText(config.getValue(item));
      toast.success(
        `${config.label[0].toUpperCase()}${config.label.slice(1)} copied`,
      );
    } catch {
      toast.error(`Could not copy ${config.label}`);
    }
  };

  const around = (minutes: number) => {
    const previous = showAround(item.visitTime, minutes);
    const span = minutes * 60 * 1000;
    toast.success(`Showing ${windowName(minutes)} around this event`, {
      description: formatWindow(
        item.visitTime - span,
        item.visitTime + span,
        timeZone,
      ),
      action: { label: 'Undo', onClick: () => restoreSearch(previous) },
    });
  };

  return {
    hostLinks: model.lookups.host || [],
    urlLinks: model.lookups.url || [],
    copies,
    copy,
    around,
  };
}

function Hint({ children }: { children: string }) {
  if (!children) return null;
  return (
    <span className="ml-auto min-w-0 max-w-[12rem] truncate pl-3 font-mono text-xs text-gray-500">
      {children}
    </span>
  );
}

function TriggerLabel() {
  return (
    <>
      <Zap className="size-4" aria-hidden="true" />
      Actions
      <ChevronDown className="size-4 text-gray-400" aria-hidden="true" />
    </>
  );
}

function ActionsMenu({
  item,
  model,
}: {
  item: HistoryRow;
  model: DetailModel;
}) {
  const { hostLinks, urlLinks, copies, copy, around } = useRowActions(
    item,
    model,
  );
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="outline" className={TRIGGER}>
          <TriggerLabel />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80">
        {hostLinks.length > 0 && (
          <DropdownMenuSub>
            <DropdownMenuSubTrigger className={ITEM}>
              <Radar className="size-4" aria-hidden="true" />
              {`Look up ${model.host}`}
            </DropdownMenuSubTrigger>
            <DropdownMenuSubContent className="w-64">
              {hostLinks.map(({ key, label, hint, href }) => (
                <DropdownMenuItem key={key} asChild className={ITEM}>
                  <a
                    href={href}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-between gap-3"
                  >
                    <span className="flex flex-col">
                      <span className="text-sm text-gray-50">{label}</span>
                      <span className="text-xs text-gray-400">{hint}</span>
                    </span>
                    <ExternalLink
                      className="size-3.5 shrink-0 text-gray-400"
                      aria-hidden="true"
                    />
                  </a>
                </DropdownMenuItem>
              ))}
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        )}
        {urlLinks.map(({ key, label, href }) => (
          <DropdownMenuItem key={key} asChild className={ITEM}>
            <a href={href} target="_blank" rel="noreferrer">
              <ExternalLink className="size-4" aria-hidden="true" />
              {`Open URL in ${label}`}
            </a>
          </DropdownMenuItem>
        ))}
        {(hostLinks.length > 0 || urlLinks.length > 0) && (
          <DropdownMenuSeparator />
        )}
        {copies.map(({ key, label, hint }) => (
          <DropdownMenuItem
            key={key}
            className={ITEM}
            onSelect={() => copy(key)}
          >
            <Copy className="size-4" aria-hidden="true" />
            <span className="shrink-0">{label}</span>
            <Hint>{hint}</Hint>
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuSub>
          <DropdownMenuSubTrigger className={ITEM}>
            <Clock className="size-4" aria-hidden="true" />
            Events around this time
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent className="w-44">
            {AROUND_MINUTES.map((minutes) => (
              <DropdownMenuItem
                key={minutes}
                className={ITEM}
                onSelect={() => around(minutes)}
              >
                {windowName(minutes)}
              </DropdownMenuItem>
            ))}
          </DropdownMenuSubContent>
        </DropdownMenuSub>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function SheetGroup({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="mt-5 first:mt-0">
      <h3 className="mb-1.5 text-xs font-medium text-gray-400">{title}</h3>
      <div className="flex flex-col divide-y divide-white/[0.07] overflow-hidden rounded-md border border-white/10">
        {children}
      </div>
    </section>
  );
}

const ROW =
  'flex min-h-12 w-full items-center gap-3 px-3 py-2 text-left text-sm text-gray-50 active:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-gray-200';

// On a phone the actions are a bottom sheet with every choice in view, not a
// menu with submenus that run off the screen.
function ActionsSheet({
  item,
  model,
}: {
  item: HistoryRow;
  model: DetailModel;
}) {
  const { open, close, props } = useDrawer();
  const { hostLinks, urlLinks, copies, copy, around } = useRowActions(
    item,
    model,
  );

  return (
    <>
      <Button
        type="button"
        variant="outline"
        aria-haspopup="dialog"
        className={TRIGGER}
        onClick={() => open()}
      >
        <TriggerLabel />
      </Button>
      <dialog aria-label="Actions" className="notes-drawer" {...props}>
        <div
          className="mx-auto mb-3 h-1 w-10 rounded-full bg-[#8a8a96] md:hidden"
          aria-hidden="true"
        />
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-base font-medium text-gray-50">Actions</h2>
          <CloseButton label="Close actions" onClick={close} />
        </div>
        {(hostLinks.length > 0 || urlLinks.length > 0) && (
          <SheetGroup title={model.host ? `Look up ${model.host}` : 'Look up'}>
            {hostLinks.map(({ key, label, hint, href }) => (
              <a
                key={key}
                href={href}
                target="_blank"
                rel="noreferrer"
                className={ROW}
                onClick={close}
              >
                <span className="flex min-w-0 flex-1 flex-col">
                  <span>{label}</span>
                  <span className="text-xs text-gray-400">{hint}</span>
                </span>
                <ExternalLink
                  className="size-4 shrink-0 text-gray-400"
                  aria-hidden="true"
                />
              </a>
            ))}
            {urlLinks.map(({ key, label, href }) => (
              <a
                key={key}
                href={href}
                target="_blank"
                rel="noreferrer"
                className={ROW}
                onClick={close}
              >
                <span className="flex min-w-0 flex-1 flex-col">
                  <span>{`Open URL in ${label}`}</span>
                  <span className="text-xs text-gray-400">
                    Opens the page in a disposable browser
                  </span>
                </span>
                <ExternalLink
                  className="size-4 shrink-0 text-gray-400"
                  aria-hidden="true"
                />
              </a>
            ))}
          </SheetGroup>
        )}
        <SheetGroup title="Copy">
          {copies.map(({ key, label, hint }) => (
            <button
              key={key}
              type="button"
              className={ROW}
              onClick={() => {
                copy(key);
                close();
              }}
            >
              <Copy
                className="size-4 shrink-0 text-gray-400"
                aria-hidden="true"
              />
              <span className="shrink-0">{label}</span>
              <span className="min-w-0 flex-1 truncate text-right font-mono text-xs text-gray-500">
                {hint}
              </span>
            </button>
          ))}
        </SheetGroup>
        <SheetGroup title="Show events around this time">
          <div className="flex divide-x divide-white/[0.07]">
            {AROUND_MINUTES.map((minutes) => (
              <button
                key={minutes}
                type="button"
                className={`${ROW} justify-center px-1`}
                onClick={() => {
                  around(minutes);
                  close();
                }}
              >
                {windowName(minutes)}
              </button>
            ))}
          </div>
        </SheetGroup>
      </dialog>
    </>
  );
}

export function RowActions({
  item,
  model,
  className = '',
}: {
  item: HistoryRow;
  model: DetailModel;
  className?: string;
}) {
  const narrow = useNarrow();
  return (
    <span className={`block ${className}`}>
      {narrow ? (
        <ActionsSheet item={item} model={model} />
      ) : (
        <ActionsMenu item={item} model={model} />
      )}
    </span>
  );
}
