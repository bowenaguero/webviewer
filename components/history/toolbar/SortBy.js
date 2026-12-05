'use client';

import { memo } from 'react';
import Segmented from './Segmented';

const OPTIONS = [
  { id: 'desc', label: 'Newest', title: 'Newest first' },
  { id: 'asc', label: 'Oldest', title: 'Oldest first' },
  { id: 'rare', label: 'Rare', title: 'Rare hosts first' },
];

const SortBy = memo(function SortBy({ sortBy, setSortBy, size = 'compact' }) {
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
