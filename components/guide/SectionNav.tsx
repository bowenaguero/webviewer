'use client';

import { GUIDE_GROUPS, GUIDE_SECTIONS } from './nav';
import { useEffect, useRef, useState } from 'react';

// The last section whose top has passed the reading line counts as the one being read.
const READING_LINE = 140;

function useActiveSection() {
  const [active, setActive] = useState(GUIDE_SECTIONS[0].id);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const nearBottom =
        window.innerHeight + window.scrollY >=
        document.documentElement.scrollHeight - 4;
      let current = GUIDE_SECTIONS[0].id;
      for (const section of GUIDE_SECTIONS) {
        const element = document.getElementById(section.id);
        if (element && element.getBoundingClientRect().top <= READING_LINE)
          current = section.id;
      }
      if (nearBottom) current = GUIDE_SECTIONS[GUIDE_SECTIONS.length - 1].id;
      setActive(current);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  return active;
}

export default function SectionNav() {
  const active = useActiveSection();
  const strip = useRef<HTMLDivElement>(null);

  // Keep the current pill in view on a phone.
  useEffect(() => {
    const pill = strip.current?.querySelector<HTMLElement>(
      '[aria-current="true"]',
    );
    const box = strip.current;
    if (!pill || !box) return;
    const target = pill.offsetLeft - (box.clientWidth - pill.offsetWidth) / 2;
    box.scrollTo({ left: target, behavior: 'smooth' });
  }, [active]);

  return (
    <>
      <nav
        aria-label="On this page"
        className="sticky top-0 z-20 -mx-4 border-y border-white/10 bg-gray-900/90 backdrop-blur md:hidden"
      >
        <div
          ref={strip}
          className="flex gap-2 overflow-x-auto px-4 py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {GUIDE_SECTIONS.map((section) => {
            const current = section.id === active;
            return (
              <a
                key={section.id}
                href={`#${section.id}`}
                aria-current={current ? 'true' : undefined}
                className={`inline-flex min-h-11 shrink-0 items-center rounded-full border px-4 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-300 ${
                  current
                    ? 'border-gray-200 bg-gray-100 text-gray-950'
                    : 'border-white/15 text-gray-200 hover:bg-white/10'
                }`}
              >
                {section.label}
              </a>
            );
          })}
        </div>
      </nav>

      <nav
        aria-label="On this page"
        className="hidden md:sticky md:top-8 md:col-start-1 md:row-span-2 md:row-start-1 md:block md:max-h-[calc(100dvh-4rem)] md:self-start md:overflow-y-auto md:pb-4"
      >
        <ul className="space-y-6">
          {GUIDE_GROUPS.map((group) => (
            <li key={group.title}>
              <p className="px-3 text-xs font-medium uppercase tracking-wider text-gray-400">
                {group.title}
              </p>
              <ul className="mt-1.5">
                {group.sections.map((section) => {
                  const current = section.id === active;
                  return (
                    <li key={section.id}>
                      <a
                        href={`#${section.id}`}
                        aria-current={current ? 'true' : undefined}
                        className={`flex items-center gap-2.5 rounded-md border-l-2 px-3 py-1.5 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-300 ${
                          current
                            ? 'border-gray-100 bg-white/[0.06] font-medium text-gray-50'
                            : 'border-transparent text-gray-300 hover:bg-white/[0.04] hover:text-gray-50'
                        }`}
                      >
                        {section.label}
                      </a>
                    </li>
                  );
                })}
              </ul>
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}
