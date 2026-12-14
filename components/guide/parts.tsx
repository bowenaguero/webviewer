import type { LucideIcon } from 'lucide-react';
import { Lock, TriangleAlert, Info } from 'lucide-react';
import type { ReactNode } from 'react';

export function Section({
  id,
  icon: Icon,
  title,
  lede,
  children,
}: {
  id: string;
  icon: LucideIcon;
  title: string;
  lede?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className="scroll-mt-24 border-t border-white/10 py-10 first:border-t-0 first:pt-2 md:scroll-mt-8"
    >
      <div className="flex items-center gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/[0.04] text-gray-200">
          <Icon className="size-[18px]" aria-hidden="true" />
        </span>
        <h2
          id={`${id}-title`}
          className="text-balance text-2xl font-semibold tracking-tight text-gray-50"
        >
          {title}
        </h2>
      </div>
      {lede ? (
        <p className="mt-4 max-w-prose text-base leading-7 text-gray-200">
          {lede}
        </p>
      ) : null}
      <div className="mt-5 space-y-5">{children}</div>
    </section>
  );
}

export function Sub({ children }: { children: ReactNode }) {
  return (
    <h3 className="pt-2 text-base font-semibold text-gray-50">{children}</h3>
  );
}

export function P({ children }: { children: ReactNode }) {
  return (
    <p className="max-w-prose text-base leading-7 text-gray-200">{children}</p>
  );
}

export function B({ children }: { children: ReactNode }) {
  return <strong className="font-semibold text-gray-50">{children}</strong>;
}

export function Code({ children }: { children: ReactNode }) {
  return (
    <code
      translate="no"
      className="rounded bg-white/[0.07] px-1.5 py-0.5 font-mono text-[0.9em] text-gray-50"
    >
      {children}
    </code>
  );
}

export function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="inline-flex min-w-7 items-center justify-center rounded-md border border-white/20 border-b-2 bg-white/[0.05] px-1.5 py-0.5 font-mono text-xs text-gray-50">
      {children}
    </kbd>
  );
}

const TONES = {
  privacy: {
    box: 'border-emerald-300/25 bg-emerald-300/[0.05]',
    icon: 'text-emerald-300',
    Icon: Lock,
  },
  warning: {
    box: 'border-amber-400/40 bg-amber-400/10',
    icon: 'text-amber-300',
    Icon: TriangleAlert,
  },
  note: {
    box: 'border-sky-300/25 bg-sky-300/[0.05]',
    icon: 'text-sky-300',
    Icon: Info,
  },
} as const;

export function Callout({
  tone,
  children,
}: {
  tone: keyof typeof TONES;
  children: ReactNode;
}) {
  const { box, icon, Icon } = TONES[tone];
  return (
    <p
      className={`flex max-w-prose items-start gap-3 rounded-lg border px-4 py-3 text-base leading-7 text-gray-100 ${box}`}
    >
      <Icon className={`mt-1.5 size-4 shrink-0 ${icon}`} aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
}

// A two-part list: a name or example on the left, what it means on the right. On a phone the
// two stack so long paths and hashes never squeeze the explanation.
export function Rows({ children }: { children: ReactNode }) {
  return (
    <dl className="divide-y divide-white/10 rounded-lg border border-white/10 bg-white/[0.02]">
      {children}
    </dl>
  );
}

export function Row({
  term,
  children,
  mono = false,
}: {
  term: ReactNode;
  children: ReactNode;
  mono?: boolean;
}) {
  return (
    <div className="grid gap-1 px-4 py-3 sm:grid-cols-[minmax(0,13rem)_1fr] sm:gap-6">
      <dt
        className={`min-w-0 break-words text-base text-gray-50 ${mono ? 'font-mono text-sm leading-7' : 'font-medium'}`}
        translate={mono ? 'no' : undefined}
      >
        {term}
      </dt>
      <dd className="min-w-0 text-base leading-7 text-gray-200">{children}</dd>
    </div>
  );
}

export function Steps({
  items,
}: {
  items: { label: string; desc: ReactNode }[];
}) {
  return (
    <ol className="space-y-3">
      {items.map((step, index) => (
        <li key={step.label} className="flex items-start gap-3">
          <span
            className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full border border-gray-500 text-sm font-medium text-gray-100"
            aria-hidden="true"
          >
            {index + 1}
          </span>
          <p className="min-w-0 text-base leading-7 text-gray-200">
            <B>{step.label}</B> {step.desc}
          </p>
        </li>
      ))}
    </ol>
  );
}
