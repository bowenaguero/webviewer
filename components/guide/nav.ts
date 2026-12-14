import {
  Bookmark,
  Clock,
  Download,
  FilePlus2,
  FolderSearch,
  Keyboard,
  type LucideIcon,
  Rocket,
  Search,
  Save,
  ShieldAlert,
  StickyNote,
  TableProperties,
  Telescope,
  ClockAlert,
} from 'lucide-react';

export interface GuideSection {
  id: string;
  label: string;
  icon: LucideIcon;
}

export interface GuideGroup {
  title: string;
  sections: GuideSection[];
}

// One list drives the side menu, the phone strip, and the order of the page.
export const GUIDE_GROUPS: GuideGroup[] = [
  {
    title: 'Start here',
    sections: [{ id: 'quick-start', label: 'Quick start', icon: Rocket }],
  },
  {
    title: 'Get your data in',
    sections: [
      { id: 'find-file', label: 'Find your history file', icon: FolderSearch },
      { id: 'profile', label: 'Open a whole profile', icon: Bookmark },
      { id: 'add-files', label: 'Add more files', icon: FilePlus2 },
    ],
  },
  {
    title: 'Explore',
    sections: [
      { id: 'rows', label: 'Read a row', icon: TableProperties },
      { id: 'search', label: 'Search and filters', icon: Search },
      { id: 'timeline', label: 'Activity over time', icon: Clock },
    ],
  },
  {
    title: 'Investigate',
    sections: [
      { id: 'time-warnings', label: 'Timestamp warnings', icon: ClockAlert },
      { id: 'iocs', label: 'Match IOCs', icon: ShieldAlert },
      { id: 'lookup', label: 'Look something up', icon: Telescope },
      { id: 'notes', label: 'Pins, tags and notes', icon: StickyNote },
    ],
  },
  {
    title: 'Keep and share',
    sections: [
      { id: 'sessions', label: 'Save your work', icon: Save },
      { id: 'export', label: 'Export', icon: Download },
      { id: 'shortcuts', label: 'Keyboard shortcuts', icon: Keyboard },
    ],
  },
];

export const GUIDE_SECTIONS = GUIDE_GROUPS.flatMap((group) => group.sections);
