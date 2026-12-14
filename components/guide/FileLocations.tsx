'use client';

import { HELP_LOCATIONS, HELP_OS } from '@/components/fileupload/config';
import Segmented from '@/components/history/toolbar/Segmented';
import { Button } from '@/components/ui/button';
import { detectOs } from '@/lib/platform';
import { Check, Copy } from 'lucide-react';
import { useState, useSyncExternalStore } from 'react';
import { toast } from 'sonner';

const noSubscription = () => () => {};
const detectedOs = () => detectOs(navigator.userAgent) ?? 'Windows';
const defaultOs = () => 'Windows';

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

function CopyPathButton({ path, name }: { path: string; name: string }) {
  const [copied, setCopied] = useState(false);
  const Icon = copied ? Check : Copy;
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label={copied ? `Copied ${name} path` : `Copy ${name} path`}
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

export default function FileLocations() {
  const initialOs = useSyncExternalStore(noSubscription, detectedOs, defaultOs);
  const [chosenOs, setChosenOs] = useState<string | null>(null);
  const os = chosenOs ?? initialOs;
  const browsers = HELP_LOCATIONS.filter((browser) => browser.paths[os]);

  return (
    <div className="space-y-4">
      <div className="max-w-md">
        <Segmented<string>
          label="Operating system"
          size="touch"
          value={os}
          onChange={setChosenOs}
          options={HELP_OS.map((name) => ({ id: name, label: name }))}
        />
      </div>
      <ul className="divide-y divide-white/10 rounded-lg border border-white/10 bg-white/[0.02]">
        {browsers.map((browser) => (
          <li
            key={browser.name}
            className="flex items-start gap-2 py-3 pl-4 pr-2"
          >
            <div className="min-w-0 flex-1">
              <h3 className="text-base font-semibold text-gray-50">
                {browser.name}
              </h3>
              <p
                className="mt-0.5 break-words font-mono text-sm leading-7 text-gray-100"
                translate="no"
              >
                {slashPieces(browser.paths[os]).map((piece, index, all) => (
                  <span key={`${piece}-${index}`}>
                    {piece}
                    {index < all.length - 1 ? <wbr /> : null}
                  </span>
                ))}
              </p>
            </div>
            <CopyPathButton
              path={browser.paths[os]}
              name={`${browser.name} ${os}`}
            />
          </li>
        ))}
      </ul>
      <p className="max-w-prose text-sm leading-6 text-gray-300">
        <span className="font-mono" translate="no">
          &lt;profile&gt;
        </span>{' '}
        is a folder with a random name, such as{' '}
        <span className="font-mono" translate="no">
          x1y2z3.default-release
        </span>
        .{os !== 'macOS' && ' Safari keeps its history on macOS only.'}
      </p>
    </div>
  );
}
