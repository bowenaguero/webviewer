import { readFile } from 'fs/promises';
import path from 'path';

// Every file served here is synthetic and lives in samples/. Names map to paths so
// nothing outside the list can be read.
const ALLOWED: Record<string, string> = {
  'chrome-history.db': 'chrome-history.db',
  'edge-history.db': 'edge-history.db',
  'firefox-places.sqlite': 'firefox-places.sqlite',
  'safari-history.db': 'safari-history.db',
  'profile-bookmarks': 'artifacts/chrome-bookmarks.json',
  'profile-preferences': 'artifacts/chrome-preferences.json',
  'profile-secure-preferences': 'artifacts/chrome-secure-preferences.json',
  'profile-login-data': 'artifacts/chrome-login-data',
  'profile-web-data': 'artifacts/chrome-web-data',
  'profile-cookies': 'artifacts/chrome-cookies',
};

export async function GET(_request: Request, context: { params: Promise<{ file: string }> }) {
  const { file } = await context.params;
  const relative = Object.hasOwn(ALLOWED, file) ? ALLOWED[file] : null;
  if (!relative) {
    return new Response('Not found', { status: 404 });
  }

  const bytes = await readFile(path.join(process.cwd(), 'samples', relative));
  return new Response(bytes, {
    headers: {
      'Content-Type': relative.endsWith('.json') ? 'application/json' : 'application/vnd.sqlite3',
      'Content-Disposition': `attachment; filename="${file}"`,
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
