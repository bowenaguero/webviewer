'use client';

import type { IconType } from 'react-icons';
import {
  FaChrome,
  FaEdge,
  FaFirefox,
  FaGlobe,
  FaOpera,
  FaSafari,
} from 'react-icons/fa';
import { SiBrave, SiVivaldi } from 'react-icons/si';

const ICONS: Record<string, IconType> = {
  chrome: FaChrome,
  edge: FaEdge,
  firefox: FaFirefox,
  safari: FaSafari,
  opera: FaOpera,
  brave: SiBrave,
  vivaldi: SiVivaldi,
};

export default function BrowserMark({ name }: { name?: string | null }) {
  const key = String(name || '').toLowerCase();
  const Icon = ICONS[key] || FaGlobe;
  const label = name || 'Unknown browser';

  return (
    <span
      className="inline-flex size-16 items-center justify-center text-gray-100"
      role="img"
      aria-label={label}
    >
      <Icon className="size-12" aria-hidden="true" />
    </span>
  );
}
