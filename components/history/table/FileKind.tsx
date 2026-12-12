import { GeistMono } from 'geist/font/mono';
import { fileKind } from '@/lib/file-types';
import { Chip } from './DetailParts';

export default function FileKind({ ext }: { ext?: string | null }) {
  const kind = fileKind(ext);
  if (!kind) return null;
  const tone = kind.runs ? 'border-amber-300/50 text-amber-100' : undefined;

  return (
    <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
      <Chip tone={tone}>
        {kind.label}
        <span className={`ml-1.5 text-gray-400 ${GeistMono.className}`}>.{ext}</span>
      </Chip>
      {kind.runs && <span className="text-xs text-gray-400">Can run code when opened</span>}
    </span>
  );
}
