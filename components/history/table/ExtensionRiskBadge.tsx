import { extensionRisk, RISK_LABEL } from '@/lib/extension-risk';
import type { HistoryRow } from '@/lib/types';

const STYLE = {
  high: 'border-red-300/45 bg-red-300/10 text-red-100',
  medium: 'border-orange-300/40 bg-orange-300/10 text-orange-100',
} as const;

// Extensions with sensitive permissions or wide site access get a tag in the list.
export default function ExtensionRiskBadge({ item }: { item: HistoryRow }) {
  const risk = extensionRisk(item);
  if (!risk) return null;
  const title = `${RISK_LABEL[risk.level]}: ${risk.reasons.length} permission flag${risk.reasons.length === 1 ? '' : 's'}`;
  return (
    <span
      title={title}
      className={`inline-flex shrink-0 items-center rounded-sm border px-1.5 py-0.5 text-xs font-medium ${STYLE[risk.level]}`}
    >
      {RISK_LABEL[risk.level]}
      <span className="sr-only">. {title}</span>
    </span>
  );
}
