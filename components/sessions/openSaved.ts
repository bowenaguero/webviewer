import { getSavedBlob, type SavedSessionInfo } from '@/lib/saved-sessions';
import { requestOpenSessions } from '@/components/history/toolbar/InvestigationDialogs';
import { toast } from 'sonner';

async function sourcesOf(sessions: SavedSessionInfo[]) {
  const sources = [];
  for (const session of sessions) {
    const blob = await getSavedBlob(session.id);
    if (!blob) {
      toast.error('This session is no longer saved', { description: `${session.name}. The browser may have cleared it.` });
      return null;
    }
    sources.push({ blob, name: session.name, id: session.id });
  }
  return sources;
}

// Hands stored sessions to the same open flow a file uses, so the confirm step and the progress
// bar are shared. Several sessions open together, each as its own profile; `add` joins the history
// that is open now instead of replacing it.
export async function openSavedSessions(sessions: SavedSessionInfo[], add = false) {
  const sources = await sourcesOf(sessions);
  if (sources) requestOpenSessions(sources, add);
}

export const openSavedSession = (session: SavedSessionInfo) => openSavedSessions([session]);
