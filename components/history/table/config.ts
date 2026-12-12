import type { HistoryRow } from '@/lib/types';

// Time and type keep a fixed width so a full timestamp never runs under the
// type badge. Title keeps a share and URL takes whatever is left.
export const COL_WIDTHS = {
  time: 'w-[190px]',
  type: 'w-[112px]',
  url: '',
  title: 'w-[28%]',
};

interface CopyType {
  label: string;
  getValue: (event: HistoryRow) => string;
  description: string;
}

// Copy action configurations for ActionsMenu
export const COPY_TYPES: Record<string, CopyType> = {
  event: {
    label: 'event JSON',
    getValue: (event: HistoryRow) => JSON.stringify(event),
    description: 'Event copied to clipboard',
  },
  url: {
    label: 'URL',
    getValue: (event: HistoryRow) => event.url ?? '',
    description: 'URL copied to clipboard',
  },
  domain: {
    label: 'host',
    getValue: (event: HistoryRow) => event.domain ?? '',
    description: 'Domain copied to clipboard',
  },
  path: {
    label: 'File path',
    getValue: (event: HistoryRow) => event.filePath || '',
    description: 'File path copied to clipboard',
  },
};

export { SEND_TO_PROVIDERS } from '@/lib/send-to';

// Pagination settings
export const PAGINATION = {
  defaultItemsPerPage: 15,
  itemsPerPageOptions: [15, 25, 50, 100],
  maxVisiblePages: 5,
};
