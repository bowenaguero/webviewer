import SectionNav from './SectionNav';
import Sections from './Sections';
import { GUIDE_SECTIONS } from './nav';
import { Section } from './parts';
import { Check, ClipboardCopy, FileSearch, Lock, Upload } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';

const STEPS = [
  {
    icon: FileSearch,
    label: 'Find',
    desc: 'your browser’s history file.',
    href: '#find-file',
  },
  {
    icon: ClipboardCopy,
    label: 'Copy',
    desc: 'it somewhere easy, like your Desktop.',
    href: '#find-file',
  },
  {
    icon: Upload,
    label: 'Drop',
    desc: 'it on the start page, then search and filter.',
    href: '/',
  },
];

function OpenButton({ children }: { children: ReactNode }) {
  return (
    <Link
      href="/"
      className="inline-flex h-11 items-center gap-2 rounded-md bg-gray-100 px-5 text-sm font-medium text-gray-950 hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-300 focus-visible:ring-offset-2 focus-visible:ring-offset-gray-900"
    >
      <Check className="size-4" aria-hidden="true" />
      {children}
    </Link>
  );
}

export default function GettingStartedPage() {
  return (
    <main
      data-guide
      className="mx-auto w-full max-w-6xl flex-1 px-4 pb-24 md:px-8"
    >
      <div className="md:grid md:grid-cols-[14rem_minmax(0,1fr)] md:gap-x-12">
        <header className="pt-4 pb-6 md:col-start-2 md:row-start-1 md:pt-8 md:pb-8">
          <h1 className="text-balance text-4xl font-semibold tracking-tight text-gray-50 md:text-5xl">
            Getting started
          </h1>
          <p className="mt-4 max-w-2xl text-lg leading-8 text-gray-200">
            Backtrack opens a browser history file and lists the pages you
            visited, files you downloaded, and searches you made. This page
            covers the parts that are not obvious.
          </p>
          <p className="mt-4 inline-flex items-center gap-2 rounded-full border border-emerald-300/25 bg-emerald-300/[0.05] px-3 py-1.5 text-sm text-gray-100">
            <Lock className="size-4 text-emerald-300" aria-hidden="true" />
            Everything stays in this browser. The file is not uploaded.
          </p>
        </header>
        <SectionNav />
        <div className="min-w-0 md:col-start-2 md:row-start-2">
          <Section
            id="quick-start"
            icon={GUIDE_SECTIONS[0].icon}
            title="Quick start"
            lede="Three steps from a browser to a timeline."
          >
            <ol className="grid gap-3 md:grid-cols-3">
              {STEPS.map((step, index) => (
                <li key={step.label}>
                  <a
                    href={step.href}
                    className="flex h-full gap-4 rounded-xl border border-white/10 bg-white/[0.03] p-4 hover:border-white/25 hover:bg-white/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-300 md:flex-col"
                  >
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-gray-100 text-gray-950">
                      <step.icon className="size-5" aria-hidden="true" />
                    </span>
                    <span className="text-base leading-7 text-gray-200">
                      <span className="block text-xs font-medium uppercase tracking-wider text-gray-400">
                        Step {index + 1}
                      </span>
                      <span className="font-semibold text-gray-50">
                        {step.label}
                      </span>{' '}
                      {step.desc}
                    </span>
                  </a>
                </li>
              ))}
            </ol>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
              <OpenButton>I have my file, open Backtrack</OpenButton>
              <p className="text-sm text-gray-300">
                No file handy? Choose Load a sample on the start page.
              </p>
            </div>
          </Section>
          <Sections />
          <footer className="border-t border-white/10 pt-10">
            <p className="text-xl font-semibold text-gray-50">
              Ready when you are.
            </p>
            <p className="mt-1 text-base text-gray-300">
              Your file stays on this device.
            </p>
            <div className="mt-4">
              <OpenButton>Open Backtrack</OpenButton>
            </div>
          </footer>
        </div>
      </div>
    </main>
  );
}
