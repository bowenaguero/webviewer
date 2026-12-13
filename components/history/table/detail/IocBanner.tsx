import { IOC_KIND_LABELS } from '../../ioc';
import { DETAIL_CHARS, clip } from '@/lib/clip';
import type { IocKind } from '@/lib/ioc/classify';

export default function IocBanner({
  hit,
}: {
  hit: { kind: IocKind; value: string } | null | undefined;
}) {
  if (!hit) return null;
  return (
    <p className="mt-3 flex flex-wrap items-baseline gap-x-2 rounded-sm border border-fuchsia-300/40 bg-fuchsia-300/[0.06] px-3 py-2 text-sm text-fuchsia-50">
      <span className="text-xs font-medium text-fuchsia-200">IOC match</span>
      <span className="break-all font-mono">{`${IOC_KIND_LABELS[hit.kind]}: ${clip(hit.value, DETAIL_CHARS)}`}</span>
    </p>
  );
}
