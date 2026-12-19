import { ShieldAlert } from 'lucide-react';
import { extensionRisk, RISK_LABEL } from '@/lib/extension-risk';
import type { HistoryRow } from '@/lib/types';
import NoteBanner from '../../NoteBanner';

// Says why an extension was flagged. A flag is a reason to look, not proof of harm.
export default function ExtensionRiskBanner({ item }: { item: HistoryRow }) {
  const risk = extensionRisk(item);
  if (!risk) return null;
  return (
    <NoteBanner
      role="note"
      tone="warning"
      icon={<ShieldAlert className="size-3.5 shrink-0" aria-hidden="true" />}
      title={`${RISK_LABEL[risk.level]}: sensitive permissions`}
    >
      <ul className="list-disc pl-4 text-orange-50/90">
        {risk.reasons.map((reason) => (
          <li key={reason.text}>{reason.text}</li>
        ))}
      </ul>
      <p className="text-xs text-orange-100/70">
        Many legitimate extensions ask for these. Check the name, the install source and when it was added.
      </p>
    </NoteBanner>
  );
}
