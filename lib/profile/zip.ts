import { unzip } from 'fflate';
import { isCandidateName, isSkippedDir, type ProfileEntry } from './detect';

export function isZipHeader(bytes: Uint8Array) {
  return bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && (bytes[2] === 3 || bytes[2] === 5) && (bytes[3] === 4 || bytes[3] === 6);
}

const wanted = (name: string) => {
  const parts = name.split('/').filter(Boolean);
  const file = parts.pop();
  return Boolean(file) && isCandidateName(file!) && !parts.some(isSkippedDir) && !name.startsWith('__MACOSX/');
};

// Pulls only the artifact files out of a zip. Everything else stays compressed
// and is never expanded, so a zipped profile with a large cache stays cheap.
export async function entriesFromZip(zip: File): Promise<ProfileEntry[]> {
  const bytes = new Uint8Array(await zip.arrayBuffer());
  const files = await new Promise<Record<string, Uint8Array>>((resolve, reject) => {
    unzip(bytes, { filter: (info) => wanted(info.name) }, (error, result) => (error ? reject(error) : resolve(result)));
  });
  return Object.entries(files).map(([path, data]) => {
    const name = path.split('/').pop()!;
    return { path, file: new File([data as BlobPart], name) };
  });
}
