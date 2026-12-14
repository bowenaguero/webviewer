import { memo } from 'react';
import { EVENT_TYPE_COLORS, ICON_SIZES } from '@/lib/constants/index';
import {
  FaEye,
  FaDownload,
  FaICursor,
  FaBookmark,
  FaSearch,
  FaKey,
  FaCookieBite,
  FaWpforms,
  FaPuzzlePiece,
  FaSlidersH,
} from 'react-icons/fa';
import Image from 'next/image';
import type { IconType } from 'react-icons';
import type { EventType } from '@/lib/types';

const EVENT_TYPE_ICONS: Record<string, IconType> = {
  Visit: FaEye,
  Download: FaDownload,
  Autofill: FaICursor,
  Bookmark: FaBookmark,
  Keyword: FaSearch,
  Search: FaSearch,
  Login: FaKey,
  Cookie: FaCookieBite,
  Form: FaWpforms,
  Extension: FaPuzzlePiece,
  Setting: FaSlidersH,
};

const BROWSER_LOGOS: Record<string, { src: string; alt: string }> = {
  chrome: { src: '/images/chrome-logo.svg', alt: 'Chrome' },
  firefox: { src: '/images/firefox-logo.svg', alt: 'Firefox' },
};

const EventIcon = memo(function EventIcon({ eventType, size = 'md' }: { eventType: string; size?: string }) {
  const sizeInPx = ICON_SIZES[size] || ICON_SIZES.default;
  const numericSize = parseInt(sizeInPx, 10);

  const browserLogo = BROWSER_LOGOS[eventType];
  if (browserLogo) {
    return (
      <Image
        src={browserLogo.src}
        alt={browserLogo.alt}
        width={numericSize}
        height={numericSize}
      />
    );
  }

  const IconComponent = EVENT_TYPE_ICONS[eventType];
  if (!IconComponent) {
    return null;
  }

  return (
    <IconComponent
      style={{
        width: sizeInPx,
        height: sizeInPx,
        color: EVENT_TYPE_COLORS[eventType as EventType],
      }}
    />
  );
});

export default EventIcon;
