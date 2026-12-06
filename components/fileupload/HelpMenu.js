'use client';

import { useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { CloseButton, IconTooltip } from '@/components/ui/close-button';
import { AlertTriangle, CircleQuestionMark } from 'lucide-react';
import { BROWSER_DATA } from '@/lib/constants/index';
import {
  HELP_FILE_NOTE,
  HELP_FILES,
  HELP_LABELING,
  HELP_STEPS,
  UPLOAD_WARNINGS,
} from './config';

export default function HelpMenu() {
  const dialogRef = useRef(null);

  const open = () => dialogRef.current?.show();
  const close = () => dialogRef.current?.close();

  useEffect(() => {
    const onOpen = (event) => {
      const dialog = dialogRef.current;
      dialog?.show();
      if (event.detail?.section !== 'help-paths') return;
      requestAnimationFrame(() => {
        dialog?.querySelector('#help-paths')?.scrollIntoView({ block: 'start' });
      });
    };
    window.addEventListener('viewer:open-help', onOpen);
    return () => window.removeEventListener('viewer:open-help', onOpen);
  }, []);

  return (
    <>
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
      <dialog
        ref={dialogRef}
        aria-labelledby="help-title"
        className="sheet-in fixed inset-y-0 right-0 left-auto z-50 m-0 hidden h-dvh max-h-dvh w-[min(22rem,100vw)] overflow-y-auto overscroll-contain border-l border-white/10 bg-gray-950 p-0 text-gray-200 shadow-2xl open:block max-md:inset-x-0 max-md:top-auto max-md:bottom-0 max-md:h-auto max-md:max-h-[85dvh] max-md:w-full max-md:rounded-t-2xl max-md:border-l-0 max-md:border-t"
      >
        <div className="sticky top-0 flex items-center justify-between border-b border-gray-800 bg-gray-950 px-4 py-3">
          <h2 id="help-title" className="text-sm font-medium text-gray-100">
            Help
          </h2>
          <CloseButton label="Close help" onClick={close} />
        </div>

        <div className="px-4 py-3">
          <p className="text-sm text-gray-400">
            Parsed in this browser. The file is not uploaded.
          </p>
        </div>
        <div className="border-t border-gray-800 px-4 py-3">
          <p className="mb-3 text-sm font-medium text-gray-300">Files</p>
          <div className="space-y-2">
            {HELP_FILES.map((item) => (
              <div key={item.file} className="flex items-baseline justify-between gap-3">
                <span className="min-w-0 text-xs text-gray-400">{item.browsers}</span>
                <span className="shrink-0 whitespace-nowrap text-xs text-gray-200" translate="no">
                  {item.file}
                </span>
              </div>
            ))}
          </div>
          <p className="mt-3 text-xs text-gray-500">{HELP_FILE_NOTE}</p>
          <p className="mt-2 text-xs text-gray-500">{HELP_LABELING}</p>
          <div id="help-paths" className="mt-4 scroll-mt-14 space-y-3">
            {Object.values(BROWSER_DATA)
              .filter((browser) => browser.paths?.length)
              .map((browser) => (
                <div key={browser.id}>
                  <p className="text-xs font-medium text-gray-200">
                    {browser.name === 'Chromium' ? 'Chrome' : browser.name}
                    <span className="ml-2 font-mono font-normal text-gray-400" translate="no">
                      {browser.file}
                    </span>
                  </p>
                  <ul className="mt-1 space-y-1">
                    {browser.paths.map((location) => (
                      <li key={location} className="font-mono text-xs leading-5 break-all text-gray-400" translate="no">
                        {location}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
          </div>
        </div>
        <div className="space-y-2 border-t border-gray-800 px-4 py-3">
          {UPLOAD_WARNINGS.map((warning) => (
            <div key={warning} className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-500" aria-hidden="true" />
              <span className="text-xs text-gray-400">{warning}</span>
            </div>
          ))}
        </div>
        <div className="border-t border-gray-800 px-4 py-3">
          <p className="mb-3 text-sm font-medium text-gray-300">Steps</p>
          <div className="space-y-3">
            {HELP_STEPS.map((step) => (
              <div key={step.label} className="flex items-start gap-3">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gray-800">
                  <step.icon className="size-3.5 text-gray-400" aria-hidden="true" />
                </div>
                <div className="min-w-0 pt-0.5">
                  <span className="text-sm font-medium text-gray-200">{step.label}</span>
                  <span className="ml-1.5 text-sm text-gray-500">{step.desc}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="space-y-2 border-t border-gray-800 px-4 py-3">
          <p className="text-sm font-medium text-gray-300">Search</p>
          <p className="text-xs leading-5 text-gray-400">
            Search is literal until Regex is on. Type a field, such as
            host:example.com, and it leaves the box as a chip. The fields are
            host, apex, url, title, type, ext, and referrer. host: and apex:
            match the start of the name. Quote a phrase, and
            put a minus before a field to exclude it. host:example.com ext:zip
            -type:Visit. Backspace in an empty box removes the last chip.
          </p>
          <p className="text-xs leading-5 text-gray-500">
            Press / to focus search, Ctrl&nbsp;K or Cmd&nbsp;K for commands, ] and [ for the next and previous page,
            Enter to open a row, and Escape to clear filters. Arrow keys move
            between rows.
          </p>
        </div>
      </dialog>
    </>
  );
}
