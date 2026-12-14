import { HELP_BROWSER_LIST } from '@/lib/constants/index';

export const HELP_INTRO =
  'Backtrack opens a browser history file and lists the pages you visited, files you downloaded, and searches you made.';

export const HELP_PRIVACY = 'Everything stays in this browser. The file is not uploaded.';

export const HELP_STEPS = [
  { label: 'Find', desc: 'your browser’s history file (below).' },
  { label: 'Copy', desc: 'it to somewhere easy, like your Desktop.' },
  { label: 'Drop', desc: 'it on the home page, then search and filter.' },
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

export const HELP_PROFILE_INTRO =
  'Instead of picking files one by one, give Backtrack the whole profile folder. It finds the history, downloads, bookmarks, cookies, form history, saved logins, extensions and preferences inside and puts them on one timeline.';

export const HELP_PROFILE_STEPS = [
  { label: 'Close', desc: 'the browser, then copy the profile folder (Default, Profile 1, or the Firefox profile) to your Desktop.' },
  { label: 'Choose', desc: 'Choose folder on the home page, or drop the folder or a zip of it.' },
];

export const HELP_PROFILE_SKIPPED =
  'Only the files listed below are read. Caches, site data, and extension code are skipped. Passwords and cookie values are never read.';

export const HELP_PROFILE_FILES = [
  'History, Bookmarks, Preferences, Secure Preferences, Login Data, Web Data, Network/Cookies (Chrome, Edge, Brave, Opera, Vivaldi)',
  'places.sqlite, cookies.sqlite, formhistory.sqlite, extensions.json (Firefox)',
];

export const HELP_ADD_PRIVACY =
  'Passwords and cookie values are never read. Backtrack shows the site, the name, and the dates.';

export const HELP_ADD_FILES = [
  { what: 'Saved logins', browsers: 'Chrome, Edge', file: 'Login Data' },
  { what: 'Cookies', browsers: 'Chrome, Edge', file: 'Cookies' },
  { what: 'Cookies', browsers: 'Firefox', file: 'cookies.sqlite' },
  { what: 'Form history', browsers: 'Chrome, Edge', file: 'Web Data' },
  { what: 'Form history', browsers: 'Firefox', file: 'formhistory.sqlite' },
  { what: 'Extensions', browsers: 'Chrome, Edge', file: 'Secure Preferences' },
  { what: 'Bookmarks', browsers: 'Chrome, Edge', file: 'Bookmarks' },
  { what: 'Site permissions, profile facts', browsers: 'Chrome, Edge', file: 'Preferences' },
  { what: 'Extensions', browsers: 'Firefox', file: 'extensions.json' },
];

export const HELP_ADD_WHERE =
  'They sit in the same profile folder as your history file. Newer Chrome keeps Cookies in a Network folder inside it.';

export const HELP_LOOKUP =
  'Open a row and use the radar button next to its Host to look the site up in VirusTotal, URLScan, urlquery, Hybrid Analysis, or Shodan (AbuseIPDB too for IP addresses). The URL has a link to open it in Browserling, and a download\'s file hash has one for Hybrid Analysis.';

export const HELP_LOOKUP_PRIVACY = 'Nothing is sent until you click. Each choice opens that service in a new tab.';

export const HELP_CLOSED =
  'Close your browser before copying the file. If it is open, the copy can be locked or incomplete.';

export const HELP_OS = ['Windows', 'macOS', 'Linux'];

export const HELP_LOCATIONS: { name: string; paths: Record<string, string> }[] = [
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
