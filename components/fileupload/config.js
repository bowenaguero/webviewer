import { FolderSearch, Upload, Search } from 'lucide-react';
import { HELP_BROWSER_LIST } from '@/lib/constants/index';

// Steps displayed in the Help dropdown
export const HELP_STEPS = [
  { icon: FolderSearch, label: 'Find', desc: 'Browser history file' },
  { icon: Upload, label: 'Upload', desc: 'Drop it here' },
  { icon: Search, label: 'Explore', desc: 'Search, filter, analyze' },
];

// Supported browsers displayed in the Help dropdown (re-export from constants)
export const SUPPORTED_BROWSERS = HELP_BROWSER_LIST;

// Which file to copy, shown in Help rather than on the dropzone.
export const HELP_FILES = [
  {
    browsers: 'Chrome, Edge, Brave, Opera, Vivaldi',
    file: 'History',
  },
  { browsers: 'Firefox', file: 'places.sqlite' },
  { browsers: 'Safari', file: 'History.db' },
];

export const HELP_CLOSED =
  'Copy the file while the browser is closed, or it may be locked or incomplete.';

export const HELP_OS = ['Windows', 'macOS', 'Linux'];

export const HELP_LOCATIONS = [
  {
    name: 'Chrome',
    paths: {
      Windows: '%LOCALAPPDATA%\\Google\\Chrome\\User Data\\Default\\History',
      macOS: '~/Library/Application Support/Google/Chrome/Default/History',
      Linux: '~/.config/google-chrome/Default/History',
    },
  },
  {
    name: 'Edge',
    paths: {
      Windows: '%LOCALAPPDATA%\\Microsoft\\Edge\\User Data\\Default\\History',
      macOS: '~/Library/Application Support/Microsoft/Edge/Default/History',
      Linux: '~/.config/microsoft-edge/Default/History',
    },
  },
  {
    name: 'Firefox',
    paths: {
      Windows: '%APPDATA%\\Mozilla\\Firefox\\Profiles\\<profile>\\places.sqlite',
      macOS: '~/Library/Application Support/Firefox/Profiles/<profile>/places.sqlite',
      Linux: '~/.mozilla/firefox/<profile>/places.sqlite',
    },
  },
  {
    name: 'Safari',
    paths: { macOS: '~/Library/Safari/History.db' },
  },
  {
    name: 'Brave',
    paths: {
      Windows: '%LOCALAPPDATA%\\BraveSoftware\\Brave-Browser\\User Data\\Default\\History',
      macOS: '~/Library/Application Support/BraveSoftware/Brave-Browser/Default/History',
      Linux: '~/.config/BraveSoftware/Brave-Browser/Default/History',
    },
  },
  {
    name: 'Opera',
    paths: {
      Windows: '%APPDATA%\\Opera Software\\Opera Stable\\History',
      macOS: '~/Library/Application Support/com.operasoftware.Opera/History',
      Linux: '~/.config/opera/History',
    },
  },
  {
    name: 'Vivaldi',
    paths: {
      Windows: '%LOCALAPPDATA%\\Vivaldi\\User Data\\Default\\History',
      macOS: '~/Library/Application Support/Vivaldi/Default/History',
      Linux: '~/.config/vivaldi/Default/History',
    },
  },
];
