'use client';

import { useMemo } from 'react';
import type { HistoryRow } from '@/lib/types';
import { useHistoryFilters } from '../context/HistoryContext';
import ColumnsDetail from './detail/ColumnsDetail';
import { buildDetail } from './detail/model';

export default function RowDetail({ item }: { item: HistoryRow }) {
  const { timeZone } = useHistoryFilters();
  const model = useMemo(() => buildDetail(item, timeZone), [item, timeZone]);
  return <ColumnsDetail item={item} model={model} />;
}

export function moveHistoryRow(current: Element | null, direction: number) {
  const rows = [...document.querySelectorAll('[data-history-row]')];
  const index = current ? rows.indexOf(current) : -1;
  const next = rows[index + direction];
  if (next instanceof HTMLElement) next.focus();
}
