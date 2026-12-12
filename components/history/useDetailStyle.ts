'use client';

import { useSyncExternalStore } from 'react';
import { DEFAULT_DETAIL_STYLE, DETAIL_STYLE_EVENT, type DetailStyle, readDetailStyle, storeDetailStyle } from '@/lib/detail-style';

function subscribe(callback: () => void) {
  window.addEventListener(DETAIL_STYLE_EVENT, callback);
  return () => window.removeEventListener(DETAIL_STYLE_EVENT, callback);
}

export function useDetailStyle() {
  const style = useSyncExternalStore<DetailStyle>(subscribe, readDetailStyle, () => DEFAULT_DETAIL_STYLE);
  return { style, setStyle: storeDetailStyle };
}
