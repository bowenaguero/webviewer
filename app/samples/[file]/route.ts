import { readFile } from 'fs/promises';
import path from 'path';

const ALLOWED = new Set([
  'chrome-history.db',
  'edge-history.db',
  'firefox-places.sqlite',
  'safari-history.db',
]);

export async function GET(_request: Request, context: { params: Promise<{ file: string }> }) {
  const { file } = await context.params;
  if (!ALLOWED.has(file)) {
    return new Response('Not found', { status: 404 });
  }

  const bytes = await readFile(path.join(process.cwd(), 'samples', file));
  return new Response(bytes, {
    headers: {
      'Content-Type': 'application/vnd.sqlite3',
      'Content-Disposition': `attachment; filename="${file}"`,
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
