'use client';

import { useRef } from 'react';
import { Button } from '@/components/ui/button';
import { CloseButton, IconTooltip } from '@/components/ui/close-button';
import { CircleQuestionMark } from 'lucide-react';
import { BROWSER_DATA } from '@/lib/constants/index';
import { HELP_FILE_NOTE, HELP_FILES, HELP_LABELING, UPLOAD_WARNINGS } from './config';

const PATH_BROWSERS = ['chrome', 'edge', 'firefox', 'safari'];

export default function HelpMenu({ prominent = false }) {
  const dialogRef = useRef(null);

  const open = () => dialogRef.current?.show();
  const close = () => dialogRef.current?.close();

  return (
    <>
      <IconTooltip label="Open help">
        <Button
          variant={prominent ? 'outline' : 'ghost'}
          aria-label="Help"
          aria-haspopup="dialog"
          onClick={open}
          className={
            prominent
              ? 'h-11 border-white/30 bg-transparent px-4 text-gray-50 hover:bg-white/10'
              : 'h-11 px-3 text-gray-200 hover:bg-white/10 hover:text-white md:h-9'
          }
        >
          <CircleQuestionMark className="size-4" aria-hidden="true" />
          Help
        </Button>
      </IconTooltip>
      <dialog
        ref={dialogRef}
        aria-labelledby="help-title"
        className="sheet-in fixed inset-y-0 right-0 left-auto z-50 m-0 hidden h-dvh max-h-dvh w-[min(22rem,100vw)] overflow-y-auto overscroll-contain border-l border-white/10 bg-gray-950 p-0 text-left text-gray-200 shadow-2xl open:block max-md:inset-x-0 max-md:top-auto max-md:bottom-0 max-md:h-auto max-md:max-h-[85dvh] max-md:w-full max-md:rounded-t-2xl max-md:border-l-0 max-md:border-t"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-gray-800 bg-gray-950 px-4 py-3">
          <h2 id="help-title" className="text-sm font-medium text-gray-100">
            Help
          </h2>
          <CloseButton label="Close help" onClick={close} />
        </div>

        <div className="px-4 py-4">
          <p className="text-sm leading-6 text-gray-200">
            Parsed in this browser. The file is not uploaded.
          </p>
        </div>

        <section className="border-t border-gray-800 px-4 py-4">
          <h3 className="text-sm font-medium text-gray-100">Files</h3>
          <ul className="mt-3 space-y-2">
            {HELP_FILES.map((item) => (
              <li key={item.file} className="flex items-baseline justify-between gap-3">
                <span className="min-w-0 text-sm text-gray-300">{item.browsers}</span>
                <span className="shrink-0 font-mono text-sm text-gray-100" translate="no">
                  {item.file}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm leading-6 text-gray-300">{HELP_FILE_NOTE}</p>
          <p className="mt-2 text-sm leading-6 text-gray-300">{HELP_LABELING}</p>

          <div className="mt-4 space-y-4">
            {PATH_BROWSERS.map((id) => {
              const browser = BROWSER_DATA[id];
              const name = browser.name === 'Chromium' ? 'Chrome' : browser.name;
              return (
                <div key={id}>
                  <h4 className="text-sm font-medium text-gray-100">{name}</h4>
                  <ul className="mt-1 space-y-1">
                    {browser.paths.map((location) => (
                      <li key={location} className="min-w-0">
                        <span
                          className="block overflow-x-auto font-mono text-sm leading-6 whitespace-nowrap text-gray-100 select-all"
                          translate="no"
                        >
                          {location}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>

          <div className="mt-4 space-y-2">
            {UPLOAD_WARNINGS.map((warning) => (
              <p key={warning} className="text-sm leading-6 text-gray-300">
                {warning}
              </p>
            ))}
          </div>
        </section>

        <section className="border-t border-gray-800 px-4 py-4">
          <h3 className="text-sm font-medium text-gray-100">Search</h3>
          <p className="mt-2 max-w-[36ch] text-sm leading-6 text-gray-200">
            Type to match the text. Turn Regex on for patterns.
          </p>
          <ul className="mt-3 space-y-1 font-mono text-sm leading-6 text-gray-100">
            <li translate="no">host:example.com</li>
            <li translate="no">ext:zip</li>
            <li translate="no">-type:Visit</li>
          </ul>
          <p className="mt-3 max-w-[36ch] text-sm leading-6 text-gray-200">
            host: and apex: match the start of the name. Quote a phrase to keep the words
            together. A minus excludes a field.
          </p>
          <p className="mt-3 max-w-[36ch] text-sm leading-6 text-gray-100" translate="no">
            host:example.com ext:zip -type:Visit
          </p>
          <p className="mt-3 max-w-[36ch] text-sm leading-6 text-gray-200">
            / focuses search. Ctrl&nbsp;K or Cmd&nbsp;K opens commands. ] and [ turn the page.
            Enter opens a row. Escape clears filters.
          </p>
        </section>
      </dialog>
    </>
  );
}
