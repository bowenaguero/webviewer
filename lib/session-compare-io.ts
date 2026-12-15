import { type SessionProfile, buildProfile } from './session-compare';
import { decodeSession } from './session-file';
import { getSavedBlob } from './saved-sessions';

export class SessionUnavailable extends Error {}

// Reads one saved session once, row batch by row batch, into a small profile.
export async function loadSessionProfile(
  id: string,
  onProgress?: (rows: number, total: number) => void,
  signal?: AbortSignal,
): Promise<SessionProfile> {
  const blob = await getSavedBlob(id);
  if (!blob) throw new SessionUnavailable('This session is no longer saved.');
  const { header, rows } = await decodeSession(blob.stream());
  if (!header.rows) throw new SessionUnavailable('This session was saved without its history.');
  return buildProfile(rows, (done) => onProgress?.(done, header.rows), signal);
}
