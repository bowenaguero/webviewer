import { Crosshair } from 'lucide-react';
import { TIP_CHARS, clip } from '@/lib/clip';
import type { IocKind } from '@/lib/ioc/classify';

export const IOC_KIND_LABELS: Record<IocKind, string> = {
  domain: 'Domain',
  ip: 'IP address',
  url: 'URL',
  hash: 'File hash',
};

export default function IocBadge({
  hit,
  className = '',
}: {
  hit: { kind: IocKind; value: string } | null | undefined;
  className?: string;
}) {
  if (!hit) return null;
  return (
    <span
      title={`IOC match: ${IOC_KIND_LABELS[hit.kind]} ${clip(hit.value, TIP_CHARS)}`}
      className={`inline-flex shrink-0 items-center gap-1 rounded-sm border border-fuchsia-300/45 bg-fuchsia-400/10 px-1.5 py-0.5 text-xs font-medium text-fuchsia-100 ${className}`}
    >
      <Crosshair className="size-3" aria-hidden="true" />
      IOC
    </span>
  );
}
