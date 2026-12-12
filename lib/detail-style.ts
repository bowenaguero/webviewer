export type DetailStyle = 'classic' | 'ledger' | 'columns' | 'summary';

export const DETAIL_STYLES: { id: DetailStyle; label: string; title: string }[] = [
  { id: 'classic', label: 'Classic', title: 'The current expanded row' },
  { id: 'ledger', label: 'Ledger', title: 'One fact per line, actions on top' },
  { id: 'columns', label: 'Columns', title: 'Facts on the left, your notes and actions on the right' },
  { id: 'summary', label: 'Summary', title: 'A plain sentence first, then chips and details' },
];

export const DETAIL_STYLE_KEY = 'webviewer.detail';
export const DETAIL_STYLE_EVENT = 'webviewer:detail';
export const DEFAULT_DETAIL_STYLE: DetailStyle = 'ledger';

export function isDetailStyle(value: unknown): value is DetailStyle {
  return DETAIL_STYLES.some((style) => style.id === value);
}

export function readDetailStyle(): DetailStyle {
  if (typeof window === 'undefined') return DEFAULT_DETAIL_STYLE;
  try {
    const stored = window.localStorage.getItem(DETAIL_STYLE_KEY);
    return isDetailStyle(stored) ? stored : DEFAULT_DETAIL_STYLE;
  } catch {
    return DEFAULT_DETAIL_STYLE;
  }
}

export function storeDetailStyle(style: DetailStyle) {
  try {
    window.localStorage.setItem(DETAIL_STYLE_KEY, style);
  } catch {
    // Private browsing can block storage.
  }
  window.dispatchEvent(new Event(DETAIL_STYLE_EVENT));
}
