export function getUploadStatus({
  parsing,
  showingFile,
  summary,
  summaryStored,
  save,
  hasData,
  isLoading,
  savedSummary,
}) {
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
