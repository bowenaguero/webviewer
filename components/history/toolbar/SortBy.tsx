'use client';

import { memo } from 'react';
import Segmented from './Segmented';
import type { ControlSize } from './Segmented';

const OPTIONS: { id: 'desc' | 'asc'; label: string }[] = [
  { id: 'desc', label: 'Newest' },
  { id: 'asc', label: 'Oldest' },
];

const SortBy = memo(function SortBy({
  sortBy,
  setSortBy,
  size = 'compact',
}: {
  sortBy: 'asc' | 'desc';
  setSortBy: (value: 'asc' | 'desc') => void;
  size?: ControlSize;
}) {
  return (
    <Segmented
      label="Sort"
      size={size}
      value={sortBy}
      onChange={setSortBy}
      options={OPTIONS}
    />
  );
});

export default SortBy;
