'use client';

import {
  HELP_ADD_FILES,
  HELP_ADD_PRIVACY,
  HELP_ADD_WHERE,
  HELP_CLOSED,
  HELP_FILES,
  HELP_INTRO,
  HELP_LOCATIONS,
  HELP_LOOKUP,
  HELP_LOOKUP_PRIVACY,
  HELP_OS,
  HELP_PRIVACY,
  HELP_PROFILE_FILES,
  HELP_PROFILE_INTRO,
  HELP_PROFILE_SKIPPED,
  HELP_PROFILE_STEPS,
  HELP_STEPS,
} from './config';
import Segmented from '@/components/history/toolbar/Segmented';
import { Button } from '@/components/ui/button';
import { CloseButton } from '@/components/ui/close-button';
import { closeDialog, useDialogMotion } from '@/lib/dialog-motion';
import { IOC_GUIDE } from '@/lib/ioc';
import { detectOs } from '@/lib/platform';
import { SEARCH_TAGS } from '@/lib/query';
import {
  Check,
  CircleQuestionMark,
  Copy,
  Lock,
  TriangleAlert,
} from 'lucide-react';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { toast } from 'sonner';

const SECTION_HEADING = 'text-lg font-semibold tracking-tight text-gray-50';

const noSubscription = () => () => {};
const detectedOs = () => detectOs(navigator.userAgent) ?? 'Windows';
const defaultOs = () => 'Windows';

function useInitialOs() {
  return useSyncExternalStore(noSubscription, detectedOs, defaultOs);
}

function slashPieces(path: string) {
  const pieces: string[] = [];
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

function PathText({ path }: { path: string }) {
  const pieces = slashPieces(path);
  return (
    <span
      className="mt-0.5 block min-w-0 font-mono text-sm leading-7 text-gray-100"
      translate="no"
    >
      {pieces.map((piece, index) => (
        <span key={`${piece}-${index}`}>
          {piece}
          {index < pieces.length - 1 ? <wbr /> : null}
        </span>
      ))}
    </span>
  );
}

function CopyPathButton({ path, name }: { path: string; name: string }) {
  const [copied, setCopied] = useState(false);
  const label = copied ? `Copied ${name} path` : `Copy ${name} path`;
  const Icon = copied ? Check : Copy;

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label={label}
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
  );
}

export default function HelpMenu({
  appearance = 'button',
}: {
  appearance?: 'button' | 'soft';
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const initialOs = useInitialOs();
  const [chosenOs, setChosenOs] = useState<string | null>(null);
  const os = chosenOs ?? initialOs;
  const browsers = HELP_LOCATIONS.filter((browser) => browser.paths[os]);

  const open = () => {
    const dialog = dialogRef.current;
    if (!dialog || dialog.open) return;
    dialog.showModal();
  };
  const close = () => closeDialog(dialogRef.current);
  useDialogMotion(dialogRef);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const question =
        event.key === '?' || (event.key === '/' && event.shiftKey);
      if (!question || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target;
      const typing =
        target instanceof HTMLElement &&
        Boolean(
          target.closest('input, textarea, select, [contenteditable="true"]'),
        );
      if (typing || dialogRef.current?.open) return;
      event.preventDefault();
      dialogRef.current?.showModal();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  let trigger;
  if (appearance === 'soft') {
    trigger = (
      <button
        type="button"
        aria-label="Getting started"
        aria-keyshortcuts="?"
        aria-haspopup="dialog"
        onClick={open}
        className="group inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-gray-100 hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-gray-300 focus-visible:outline-none motion-safe:transition-colors motion-safe:active:scale-[0.98]"
      >
        <CircleQuestionMark
          className="size-4 motion-safe:transition-transform motion-safe:duration-200 motion-safe:group-hover:-translate-y-0.5 motion-safe:group-focus-visible:-translate-y-0.5"
          aria-hidden="true"
        />
        Getting started
      </button>
    );
  } else {
    trigger = (
      <Button
        variant="ghost"
        aria-label="Getting started"
        aria-haspopup="dialog"
        onClick={open}
        className="h-11 px-3 text-gray-200 hover:bg-white/10 hover:text-white md:h-9"
      >
        <CircleQuestionMark className="size-4" aria-hidden="true" />
        Getting started
      </Button>
    );
  }

  return (
    <>
      {trigger}
      <dialog
        ref={dialogRef}
        aria-labelledby="help-title"
        onClick={(event) => {
          if (event.target === dialogRef.current) close();
        }}
        className="fixed inset-y-0 right-0 left-auto z-50 m-0 hidden h-dvh max-h-dvh w-[min(32rem,100vw)] overflow-y-auto overscroll-contain border-l border-white/10 bg-gray-950 p-0 text-left text-gray-200 shadow-2xl open:block max-md:inset-x-0 max-md:top-auto max-md:bottom-0 max-md:h-auto max-md:max-h-[85dvh] max-w-none max-md:w-full max-md:rounded-t-2xl max-md:border-l-0 max-md:border-t"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-gray-800 bg-gray-950 px-5 py-3">
          <h2 id="help-title" className="text-xl font-semibold text-gray-50">
            Getting started
          </h2>
          <CloseButton label="Close getting started" onClick={close} />
        </div>

        <section className="px-5 py-6">
          <h3 className={SECTION_HEADING}>What this tool is</h3>
          <p className="mt-3 text-base leading-7 text-gray-100">{HELP_INTRO}</p>
          <p className="mt-2 flex items-start gap-2 text-base leading-7 text-gray-100">
            <Lock
              className="mt-1.5 size-4 shrink-0 text-gray-300"
              aria-hidden="true"
            />
            <span>{HELP_PRIVACY}</span>
          </p>
          <ol className="mt-5 space-y-3">
            {HELP_STEPS.map((step, index) => (
              <li key={step.label} className="flex items-start gap-3">
                <span
                  className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full border border-gray-600 text-sm font-medium text-gray-100"
                  aria-hidden="true"
                >
                  {index + 1}
                </span>
                <p className="text-base leading-7 text-gray-100">
                  <span className="font-semibold text-gray-50">
                    {step.label}
                  </span>{' '}
                  {step.desc}
                </p>
              </li>
            ))}
          </ol>
        </section>

        <section className="border-t border-white/10 px-5 py-6">
          <h3 className={SECTION_HEADING}>Find your history file</h3>
          <p className="mt-3 text-base leading-7 text-gray-100">
            Each browser keeps its history in one file. The name depends on the
            browser.
          </p>
          <ul className="mt-4 space-y-2">
            {HELP_FILES.map((item) => (
              <li
                key={item.file}
                className="flex items-baseline justify-between gap-4"
              >
                <span className="min-w-0 text-base leading-7 text-gray-200">
                  {item.browsers}
                </span>
                <span
                  className="shrink-0 font-mono text-sm text-gray-50"
                  translate="no"
                >
                  {item.file}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-5 flex items-start gap-2 rounded-lg border border-amber-400/40 bg-amber-400/10 px-3 py-2.5 text-base leading-7 text-gray-50">
            <TriangleAlert
              className="mt-1.5 size-4 shrink-0 text-amber-300"
              aria-hidden="true"
            />
            <span>{HELP_CLOSED}</span>
          </p>
          <h4 className="mt-6 text-base font-semibold text-gray-50">
            Where it is on your system
          </h4>
          <div className="mt-3">
            <Segmented<string>
              label="Operating system"
              size="touch"
              value={os}
              onChange={setChosenOs}
              options={HELP_OS.map((name) => ({ id: name, label: name }))}
            />
          </div>
          <ul className="mt-4 space-y-5">
            {browsers.map((browser) => (
              <li key={browser.name}>
                <h5 className="text-base font-semibold text-gray-50">
                  {browser.name}
                </h5>
                <div className="mt-1 flex items-start gap-2">
                  <p className="min-w-0 flex-1 pt-1.5">
                    <PathText path={browser.paths[os]} />
                  </p>
                  <CopyPathButton
                    path={browser.paths[os]}
                    name={`${browser.name} ${os}`}
                  />
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-5 text-sm leading-6 text-gray-300">
            <span className="font-mono" translate="no">
              &lt;profile&gt;
            </span>{' '}
            is a folder with a random name, such as{' '}
            <span className="font-mono" translate="no">
              x1y2z3.default-release
            </span>
            .{os !== 'macOS' && ' Safari keeps its history on macOS only.'}
          </p>
        </section>

        <section className="border-t border-white/10 px-5 py-6">
          <h3 className={SECTION_HEADING}>Open a whole profile</h3>
          <p className="mt-3 text-base leading-7 text-gray-100">{HELP_PROFILE_INTRO}</p>
          <ol className="mt-3 space-y-2">
            {HELP_PROFILE_STEPS.map((step) => (
              <li key={step.label} className="text-base leading-7 text-gray-100">
                <span className="font-semibold text-gray-50">{step.label}</span> {step.desc}
              </li>
            ))}
          </ol>
          <p className="mt-2 flex items-start gap-2 text-base leading-7 text-gray-100">
            <Lock className="mt-1.5 size-4 shrink-0 text-gray-300" aria-hidden="true" />
            <span>{HELP_PROFILE_SKIPPED}</span>
          </p>
          <ul className="mt-3 space-y-1 text-sm leading-6 text-gray-300">
            {HELP_PROFILE_FILES.map((line) => (
              <li key={line} translate="no">
                {line}
              </li>
            ))}
          </ul>
        </section>

        <section className="border-t border-white/10 px-5 py-6">
          <h3 className={SECTION_HEADING}>Add more browser files</h3>
          <p className="mt-3 text-base leading-7 text-gray-100">
            History is the start. Once it loads, choose{' '}
            <span className="font-semibold text-gray-50">Add another file</span>{' '}
            to put saved logins, cookies, form history, or installed extensions
            on the same timeline.
          </p>
          <p className="mt-2 flex items-start gap-2 text-base leading-7 text-gray-100">
            <Lock
              className="mt-1.5 size-4 shrink-0 text-gray-300"
              aria-hidden="true"
            />
            <span>{HELP_ADD_PRIVACY}</span>
          </p>
          <ul className="mt-4">
            {HELP_ADD_FILES.map((item) => (
              <li
                key={item.file}
                className="flex items-baseline justify-between gap-4 border-b border-white/10 py-3 last:border-b-0"
              >
                <span className="min-w-0 text-base leading-7 text-gray-200">
                  {item.what}
                  <span className="block text-sm leading-6 text-gray-300">
                    {item.browsers}
                  </span>
                </span>
                <span
                  className="shrink-0 font-mono text-sm text-gray-50"
                  translate="no"
                >
                  {item.file}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm leading-6 text-gray-300">
            {HELP_ADD_WHERE}
          </p>
        </section>

        <section className="border-t border-white/10 px-5 py-6">
          <h3 className={SECTION_HEADING}>How to search</h3>
          <p className="mt-3 text-base leading-7 text-gray-100">
            Type words to match titles and addresses. Add a filter to narrow the
            results, and combine as many as you like:
          </p>
          <p className="mt-2 font-mono text-base text-gray-50" translate="no">
            host:example.com ext:zip
          </p>
          <p className="mt-3 text-base leading-7 text-gray-100">
            Start a filter with{' '}
            <span className="font-mono" translate="no">
              -
            </span>{' '}
            to leave matches out, as in{' '}
            <span className="font-mono" translate="no">
              -type:Visit
            </span>
            . Regular expressions work too. An invalid pattern is searched as
            plain text.
          </p>
          <h4 className="mt-6 text-base font-semibold text-gray-50">Filters</h4>
          <ul className="mt-2">
            {SEARCH_TAGS.map((item) => (
              <li
                key={item.tag}
                className="border-b border-white/10 py-3 last:border-b-0"
              >
                <p className="font-mono text-base text-gray-50" translate="no">
                  {item.example}
                </p>
                <p className="mt-0.5 text-base leading-7 text-gray-200">
                  {item.description}
                </p>
              </li>
            ))}
          </ul>
        </section>

        <section className="border-t border-white/10 px-5 py-6">
          <h3 className={SECTION_HEADING}>Match against a threat list</h3>
          <p className="mt-3 text-base leading-7 text-gray-100">
            Got indicators of compromise (IOCs) from an incident report or
            threat feed? Choose{' '}
            <span className="font-semibold text-gray-50">Match IOCs</span> above
            the results and paste them in. Backtrack marks every visit and
            download that matches, so you can see what touched a known-bad site,
            address, or file.
          </p>
          <p className="mt-2 text-base leading-7 text-gray-100">
            Turn on{' '}
            <span className="font-semibold text-gray-50">
              Show matching rows only
            </span>{' '}
            to hide everything else. On a phone, Match IOCs is under More
            actions.
          </p>
          <h4 className="mt-6 text-base font-semibold text-gray-50">
            What it matches
          </h4>
          <ul className="mt-2">
            {IOC_GUIDE.map((item) => (
              <li
                key={item.example}
                className="border-b border-white/10 py-3 last:border-b-0"
              >
                <p
                  className="break-all font-mono text-base text-gray-50"
                  translate="no"
                >
                  {item.example}
                </p>
                <p className="mt-0.5 text-base leading-7 text-gray-200">
                  {item.description}
                </p>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-base leading-7 text-gray-100">
            Plain text, CSV, and simple STIX 2 files work, and defanged forms
            such as{' '}
            <span className="font-mono" translate="no">
              hxxp
            </span>{' '}
            and{' '}
            <span className="font-mono" translate="no">
              [.]
            </span>{' '}
            are fine. Your list stays in this browser.
          </p>
        </section>
        <section className="border-t border-white/10 px-5 py-6">
          <h3 className={SECTION_HEADING}>See when things happened</h3>
          <p className="mt-3 text-base leading-7 text-gray-100">
            The chart above the results,{' '}
            <span className="font-semibold text-gray-50">
              Activity over time
            </span>
            , counts events in each slice of time. Tall bars are busy periods
            and flat stretches are quiet ones. It follows your search and
            filters, so you can chart just the downloads or just one site.
          </p>
          <p className="mt-2 text-base leading-7 text-gray-100">
            Drag across the chart to show only that time. Keyboard users can
            focus the chart, hold Shift with the arrow keys to select, and press
            Enter. Remove the time chip above the chart to go back.
          </p>
          <h4 className="mt-6 text-base font-semibold text-gray-50">
            Everything around one event
          </h4>
          <p className="mt-2 text-base leading-7 text-gray-100">
            Open any row and choose{' '}
            <span className="font-semibold text-gray-50">
              Show everything within
            </span>{' '}
            to list every event a few minutes either side of it. This clears
            your other filters so nothing is hidden. Choose Undo to get them
            back.
          </p>
        </section>
        <section className="border-t border-white/10 px-5 py-6">
          <h3 className={SECTION_HEADING}>Look something up elsewhere</h3>
          <p className="mt-3 text-base leading-7 text-gray-100">
            {HELP_LOOKUP}
          </p>
          <p className="mt-2 flex items-start gap-2 text-base leading-7 text-gray-100">
            <Lock
              className="mt-1.5 size-4 shrink-0 text-gray-300"
              aria-hidden="true"
            />
            <span>{HELP_LOOKUP_PRIVACY}</span>
          </p>
        </section>
      </dialog>
    </>
  );
}
