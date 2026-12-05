'use client';

import { memo } from 'react';
import { Button } from '../../ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '../../ui/dropdown-menu';
import { FaChevronDown } from 'react-icons/fa';

const SORTS = [
  { id: 'desc', label: 'Newest first' },
  { id: 'asc', label: 'Oldest first' },
  { id: 'rare', label: 'Rare hosts' },
];

const SortBy = memo(function SortBy({ sortBy, setSortBy }) {
  const current = SORTS.find((sort) => sort.id === sortBy) || SORTS[0];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          className="h-9 px-2 text-gray-500 hover:bg-transparent hover:text-gray-200"
          aria-label={`Sort, ${current.label}`}
        >
          {current.label}
          <FaChevronDown className="ml-1 size-3" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        {SORTS.map((sort) => (
          <DropdownMenuItem key={sort.id} onClick={() => setSortBy(sort.id)}>
            {sort.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
});

export default SortBy;
