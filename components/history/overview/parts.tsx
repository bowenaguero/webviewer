import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

export const focusRing =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d4d4d8]';

export function Card({
  title,
  icon: Icon,
  aside,
  children,
  className = '',
}: {
  title: string;
  icon: LucideIcon;
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section aria-label={title} className={`flex min-w-0 flex-col gap-3 rounded-lg border border-white/12 bg-[#1c1c22] p-4 ${className}`}>
      <header className="flex items-center justify-between gap-3">
        <h3 className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-[#a1a1aa]">
          <Icon className="size-3.5" aria-hidden="true" />
          {title}
        </h3>
        {aside}
      </header>
      {children}
    </section>
  );
}

export function Stat({ value, label }: { value: ReactNode; label: string }) {
  return (
    <div className="flex min-w-0 items-baseline gap-2 rounded-lg border border-white/12 bg-[#1c1c22] px-3 py-2 md:flex-col md:gap-0.5 md:py-2.5">
      <dt className="order-2 text-xs text-[#a1a1aa]">{label}</dt>
      <dd className="order-1 truncate text-lg font-semibold tabular-nums leading-6 text-[#f4f4f5] md:text-2xl md:leading-8">{value}</dd>
    </div>
  );
}

// One line of a list that is also a shortcut: the whole row is the button.
export function RowButton({
  onClick,
  title,
  children,
}: {
  onClick: () => void;
  title?: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      className={`-mx-2 flex min-h-11 w-[calc(100%+1rem)] items-center gap-3 rounded-md px-2 py-1.5 text-left hover:bg-white/[0.06] md:min-h-10 ${focusRing}`}
    >
      {children}
    </button>
  );
}

export function LinkButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex min-h-11 items-center gap-1 self-start rounded-md px-0 text-xs font-medium text-[#d4d4d8] underline decoration-white/25 underline-offset-4 hover:text-white hover:decoration-white/60 md:min-h-8 ${focusRing}`}
    >
      {children}
    </button>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="text-sm text-[#a1a1aa]">{children}</p>;
}
