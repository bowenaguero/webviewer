// Consolidated browser data - single source of truth
// Used by the upload help menu.

import type { IconType } from 'react-icons';
import { FaChrome, FaFirefox, FaEdge, FaSafari, FaOpera } from 'react-icons/fa';

export interface BrowserInfo {
  id: string;
  name: string;
  icon: IconType;
  file: string;
  supported: boolean;
  paths: string[];
}

// Core browser definitions
export const BROWSER_DATA: Record<string, BrowserInfo> = {
  chrome: {
    id: 'chrome',
    name: 'Chromium',
    icon: FaChrome,
    file: 'History',
    supported: true,
    paths: [
      'Windows: AppData/Local/Google/Chrome/User Data/Default/History',
      'macOS: Library/Application Support/Google/Chrome/Default/History',
    ],
  },
  firefox: {
    id: 'firefox',
    name: 'Firefox',
    icon: FaFirefox,
    file: 'places.sqlite',
    supported: true,
    paths: [
      'Windows: AppData/Roaming/Mozilla/Firefox/Profiles/<your_profile>/places.sqlite',
      'macOS: Library/Application Support/Mozilla/Firefox/Profiles/Default/places.sqlite',
    ],
  },
  edge: {
    id: 'edge',
    name: 'Edge',
    icon: FaEdge,
    file: 'History',
    supported: true,
    paths: [
      'Windows: AppData/Local/Microsoft/Edge/User Data/Default/History',
      'macOS: Library/Application Support/Microsoft/Edge/Default/History',
    ],
  },
  safari: {
    id: 'safari',
    name: 'Safari',
    icon: FaSafari,
    file: 'History.db',
    supported: true,
    paths: ['macOS: ~/Library/Safari/History.db'],
  },
  opera: {
    id: 'opera',
    name: 'Opera',
    icon: FaOpera,
    file: 'History',
    supported: false,
    paths: [
      'Windows: AppData/Local/Opera Software/Opera Stable/History',
      'macOS: Library/Application Support/Opera Software/Opera Stable/History',
    ],
  },
  brave: {
    id: 'brave',
    name: 'Brave',
    icon: FaChrome, // Brave uses Chromium icons
    file: 'History',
    supported: false,
    paths: [
      'Windows: AppData/Local/BraveSoftware/Brave-Browser/User Data/Default/History',
      'macOS: Library/Application Support/BraveSoftware/Brave-Browser/Default/History',
    ],
  },
};

// Derived lists for different components
const SUPPORTED_BROWSERS = Object.values(BROWSER_DATA).filter((b) => b.supported);

export const HELP_BROWSER_LIST = SUPPORTED_BROWSERS.map((b) => ({
  icon: b.icon,
  name: b.name === 'Chromium' ? 'Chrome' : b.name, // Display as Chrome in help
  file: b.file,
}));
