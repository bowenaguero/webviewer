import type { SaveSnapshot } from './save-queue';

export type UploadStatus = 'parsing' | 'save-failed' | 'saving' | 'idle' | 'unfinished' | 'saved';

interface UploadState {
  parsing: boolean;
  showingFile: boolean;
  summary: unknown;
  summaryStored: boolean;
  save: SaveSnapshot;
  hasData: boolean;
  isLoading: boolean;
  savedSummary: unknown;
}

export function getUploadStatus({
  parsing,
  showingFile,
  summary,
  summaryStored,
  save,
  hasData,
  isLoading,
  savedSummary,
}: UploadState): { status: UploadStatus; locked: boolean } {
  const awaitingSummary = Boolean(summary) && !summaryStored && save.saved > 0;
  const locked = parsing || save.active || Boolean(save.error) || awaitingSummary;

  if (parsing) return { status: 'parsing', locked };
  if (save.error) return { status: 'save-failed', locked };
  if (showingFile && (save.active || awaitingSummary)) return { status: 'saving', locked };
  if (save.active) return { status: 'idle', locked };

  const unfinished = !isLoading && savedSummary === null && hasData && !summary;
  if (unfinished) return { status: 'unfinished', locked };

  const stored = summary ? summaryStored : Boolean(savedSummary) && hasData;
  return { status: stored ? 'saved' : 'idle', locked };
}
