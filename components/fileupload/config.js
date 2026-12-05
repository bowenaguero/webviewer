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

export const HELP_FILE_NOTE = 'An extensionless History file is fine.';

export const HELP_LABELING =
  'Edge, Brave, Opera, and Vivaldi are labeled from internal pages such as edge://. Without those, the file is labeled Chromium.';

// Warning messages displayed in the Help dropdown
export const UPLOAD_WARNINGS = [
  'Close the browser first, and copy any .wal file beside it.',
  '500k rows per event type.',
];
