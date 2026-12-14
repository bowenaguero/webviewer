import type { EventType } from '../types';

// UI-related constants

// Debounce delay for search input (milliseconds)
export const SEARCH_DEBOUNCE_MS = 150;

// Milliseconds in a day
export const MS_PER_DAY = 86400000;

// Event type colors for icons
export const EVENT_TYPE_COLORS: Record<EventType, string> = {
  Visit: '#7dd3fc',
  Download: '#5eead4',
  Autofill: '#fda4af',
  Bookmark: '#fcd34d',
  Keyword: '#c4b5fd',
  Search: '#c4b5fd',
  Login: '#fdba74',
  Cookie: '#bef264',
  Form: '#a5b4fc',
  Extension: '#86efac',
  Setting: '#f0abfc',
};

// Icon size mappings
export const ICON_SIZES: Record<string, string> = {
  sm: '14px',
  md: '18px',
  lg: '26px',
  xl: '32px',
  default: '16px',
};
