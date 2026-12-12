import { getSavedBlob, type SavedSessionInfo } from '@/lib/saved-sessions';
import { requestOpenInvestigation } from '@/components/history/toolbar/InvestigationDialogs';
import { toast } from 'sonner';

// Hands a stored session to the same open flow a file uses, so the confirm step
// and the progress bar are shared.
export async function openSavedSession(session: SavedSessionInfo) {
  const blob = await getSavedBlob(session.id);
  if (!blob) {
    toast.error('This session is no longer saved', { description: 'The browser may have cleared it.' });
    return;
  }
  requestOpenInvestigation(blob);
}
