'use client';

import { useEffect, useRef, useState } from 'react';
import { closeDialog, useDialogMotion } from '@/lib/dialog-motion';
import { Button } from '@/components/ui/button';
import { CloseButton, IconTooltip } from '@/components/ui/close-button';
import { Check, CircleQuestionMark, Copy } from 'lucide-react';
import { toast } from 'sonner';
import { HELP_CLOSED, HELP_FILES } from './config';

const LOCATIONS = [
  {
    name: 'Chrome',
    paths: [
      {
        os: 'Windows',
        path: '%LOCALAPPDATA%\\Google\\Chrome\\User Data\\Default\\History',
      },
      {
        os: 'macOS',
        path: '~/Library/Application Support/Google/Chrome/Default/History',
      },
    ],
  },
  {
    name: 'Edge',
    paths: [
      {
        os: 'Windows',
        path: '%LOCALAPPDATA%\\Microsoft\\Edge\\User Data\\Default\\History',
      },
      {
        os: 'macOS',
        path: '~/Library/Application Support/Microsoft/Edge/Default/History',
      },
    ],
  },
  {
    name: 'Firefox',
    paths: [
      {
        os: 'Windows',
        path: '%APPDATA%\\Mozilla\\Firefox\\Profiles\\<profile>\\places.sqlite',
      },
      {
        os: 'macOS',
        path: '~/Library/Application Support/Firefox/Profiles/<profile>/places.sqlite',
      },
    ],
  },
  {
    name: 'Safari',
    paths: [{ os: 'macOS', path: '~/Library/Safari/History.db' }],
  },
];

const SEARCH_EXAMPLES = [
  { query: 'host:example.com', means: 'Visits to that site.' },
  { query: 'ext:zip', means: 'Zip downloads.' },
  { query: 'host:example.com ext:zip', means: 'Both at once.' },
];

function slashPieces(path) {
  const pieces = [];
  let current = '';
  for (const char of path) {
    current += char;
    if (char === '/' || char === '\\') {
      pieces.push(current);
      current = '';
    }
  }
  if (current) pieces.push(current);
  return pieces;
}

function PathText({ path }) {
  const pieces = slashPieces(path);
  return (
    <span className="mt-0.5 block min-w-0 font-mono text-sm leading-7 text-gray-100" translate="no">
      {pieces.map((piece, index) => (
        <span key={`${piece}-${index}`}>
          {piece}
          {index < pieces.length - 1 ? <wbr /> : null}
        </span>
      ))}
    </span>
  );
}

function CopyPathButton({ path, name }) {
  const [copied, setCopied] = useState(false);
  const label = copied ? `Copied ${name} path` : `Copy ${name} path`;
  const Icon = copied ? Check : Copy;

  return (
    <IconTooltip label={label}>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={label}
        title={label}
        className="size-11 shrink-0 text-gray-100 hover:bg-white/10 md:size-9"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(path);
            toast.success('Path copied');
            setCopied(true);
            window.setTimeout(() => setCopied(false), 1500);
          } catch {
            toast.error('Could not copy the path');
          }
        }}
      >
        <Icon className="size-4" aria-hidden="true" />
      </Button>
    </IconTooltip>
  );
}

export default function HelpMenu({ appearance = 'button' }) {
  const dialogRef = useRef(null);

  const open = () => dialogRef.current?.show();
  const close = () => closeDialog(dialogRef.current);
  useDialogMotion(dialogRef);

  useEffect(() => {
    const onKeyDown = (event) => {
      const question = event.key === '?' || (event.key === '/' && event.shiftKey);
      if (!question || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target;
      const typing =
        target instanceof HTMLElement &&
        Boolean(target.closest('input, textarea, select, [contenteditable="true"]'));
      if (typing || dialogRef.current?.open) return;
      event.preventDefault();
      dialogRef.current?.show();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  let trigger;
  if (appearance === 'soft') {
    trigger = (
      <button
        type="button"
        aria-label="Help"
        aria-keyshortcuts="?"
        aria-haspopup="dialog"
        onClick={open}
        className="group inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-gray-100 hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-gray-300 focus-visible:outline-none motion-safe:transition-colors motion-safe:active:scale-[0.98]"
      >
        <CircleQuestionMark
          className="size-4 motion-safe:transition-transform motion-safe:duration-200 motion-safe:group-hover:-translate-y-0.5 motion-safe:group-focus-visible:-translate-y-0.5"
          aria-hidden="true"
        />
        Help
        <kbd
          aria-hidden="true"
          className="kbd-hint rounded bg-white/10 px-1 font-mono text-[10px] leading-4 text-gray-300"
        >
          ?
        </kbd>
      </button>
    );
  } else {
    trigger = (
      <IconTooltip label="Open help">
        <Button
          variant="ghost"
          aria-label="Help"
          aria-haspopup="dialog"
          onClick={open}
          className="h-11 px-3 text-gray-200 hover:bg-white/10 hover:text-white md:h-9"
        >
          <CircleQuestionMark className="size-4" aria-hidden="true" />
          Help
        </Button>
      </IconTooltip>
    );
  }

  return (
    <>
      {trigger}
      <dialog
        ref={dialogRef}
        aria-labelledby="help-title"
        className="fixed inset-y-0 right-0 left-auto z-50 m-0 hidden h-dvh max-h-dvh w-[min(32rem,100vw)] overflow-y-auto overscroll-contain border-l border-white/10 bg-gray-950 p-0 text-left text-gray-200 shadow-2xl open:block max-md:inset-x-0 max-md:top-auto max-md:bottom-0 max-md:h-auto max-md:max-h-[85dvh] max-md:w-full max-md:rounded-t-2xl max-md:border-l-0 max-md:border-t"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-gray-800 bg-gray-950 px-5 py-3">
          <h2 id="help-title" className="text-base font-medium text-gray-50">
            Help
          </h2>
          <CloseButton label="Close help" onClick={close} />
        </div>

        <div className="px-5 py-4">
          <p className="text-sm leading-7 text-gray-100">
            Parsed in this browser. The file is not uploaded.
          </p>
        </div>

        <section className="border-t border-gray-800 px-5 py-4">
          <h3 className="text-sm font-medium text-gray-50">Files</h3>
          <ul className="mt-3 space-y-2">
            {HELP_FILES.map((item) => (
              <li key={item.file} className="flex items-baseline justify-between gap-4">
                <span className="min-w-0 text-sm leading-7 text-gray-200">{item.browsers}</span>
                <span className="shrink-0 font-mono text-sm text-gray-50" translate="no">
                  {item.file}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm leading-7 text-gray-200">{HELP_CLOSED}</p>
        </section>

        <section className="border-t border-gray-800 px-5 py-4">
          <h3 className="text-sm font-medium text-gray-50">Search</h3>
          <p className="mt-2 text-sm leading-7 text-gray-100">
            Type words to search. Add a field to narrow the results.
          </p>
          <ul className="mt-3 space-y-3">
            {SEARCH_EXAMPLES.map((example) => (
              <li key={example.query}>
                <p className="font-mono text-sm leading-7 text-gray-50" translate="no">
                  {example.query}
                </p>
                <p className="text-sm leading-7 text-gray-200">{example.means}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="border-t border-gray-800 px-5 py-4">
          <h3 className="text-sm font-medium text-gray-50">Where to find the file</h3>
          <div className="mt-3 space-y-4">
            {LOCATIONS.map((browser) => (
              <div key={browser.name}>
                <h4 className="text-sm font-medium text-gray-100">{browser.name}</h4>
                <ul className="mt-1 space-y-1">
                  {browser.paths.map((location) => (
                    <li key={location.path} className="flex items-start gap-2">
                      <p className="min-w-0 flex-1 pt-1.5">
                        <span className="text-sm leading-7 text-gray-400">{location.os}</span>
                        <PathText path={location.path} />
                      </p>
                      <CopyPathButton path={location.path} name={`${browser.name} ${location.os}`} />
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      </dialog>
    </>
  );
}
