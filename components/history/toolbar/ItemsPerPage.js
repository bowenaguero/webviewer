'use client';

import { memo } from 'react';
import Segmented from './Segmented';

const OPTIONS = [15, 25, 50, 100].map((size) => ({
  id: String(size),
  label: String(size),
  name: `Show ${size} rows per page`,
  title: `Show ${size} rows per page`,
}));

const ItemsPerPage = memo(function ItemsPerPage({ itemsPerPage, setItemsPerPage, size = 'compact' }) {
  return (
    <Segmented
      label="Page size"
      size={size}
      value={String(itemsPerPage)}
      onChange={(next) => setItemsPerPage(Number(next))}
      options={OPTIONS}
    />
  );
});

export default ItemsPerPage;
