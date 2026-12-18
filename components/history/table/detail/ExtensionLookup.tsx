'use client';

import { useState } from 'react';
import { ExternalLink, Globe, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { type ExtensionInfo, isExtensionId } from '@/lib/extension-lookup';
import { resolveExtension } from '@/lib/extension-lookup-client';
import type { HistoryRow } from '@/lib/types';

type State =
  | { phase: 'idle' }
  | { phase: 'loading' }
  | { phase: 'done'; info: ExtensionInfo }
  | { phase: 'error'; message: string };

// Backtrack works offline, so the name lookup is a click, not a default. The only thing it
// sends is the extension ID.
export default function ExtensionLookup({ item }: { item: HistoryRow }) {
  const id = String(item.eventEntity || '').toLowerCase();
  const [state, setState] = useState<State>({ phase: 'idle' });
  if (item.eventType !== 'Extension' || !isExtensionId(id)) return null;

  const run = () => {
    setState({ phase: 'loading' });
    resolveExtension(id).then(
      (info) => setState({ phase: 'done', info }),
      (error: Error) => setState({ phase: 'error', message: error.message }),
    );
  };

  return (
    <div className="mt-3 rounded-sm border border-white/10 p-3 text-sm text-gray-100">
      {state.phase === 'done' ? (
        state.info.found ? (
          <p className="flex flex-wrap items-center gap-x-2">
            <span className="text-gray-400">Store name</span>
            <span className="text-gray-50">{state.info.name}</span>
            <a
              href={state.info.url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-sky-200 hover:text-sky-50"
            >
              {state.info.store} store <ExternalLink className="size-3.5" aria-hidden="true" />
            </a>
          </p>
        ) : (
          <p className="text-gray-300">
            Not listed in the Chrome Web Store or Edge Add-ons. It may have been removed, or it is a developer or
            private extension.
          </p>
        )
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" variant="ghost" size="sm" onClick={run} disabled={state.phase === 'loading'} className="min-h-11 md:min-h-8">
            {state.phase === 'loading' ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <Globe className="size-4" aria-hidden="true" />
            )}
            Look up store name
          </Button>
          <p className="text-xs text-gray-400">
            Sends only this extension ID to Backtrack, which asks the Chrome and Edge stores. Answers are kept in
            this browser.
          </p>
          {state.phase === 'error' && (
            <p role="alert" className="w-full text-xs text-orange-200">
              {state.message}. Try again later.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
