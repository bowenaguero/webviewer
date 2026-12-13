'use client';

import { useEffect, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { useHistoryPagination } from '../context/HistoryContext';
import { menuTriggerClass } from './FilterBy';

const OPTIONS = [15, 25, 50, 100];

export default function ItemsPerPage() {
  const { itemsPerPage, setItemsPerPage } = useHistoryPagination();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <div className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={`${itemsPerPage} per page`}
        onClick={() => setOpen((value) => !value)}
        className={menuTriggerClass}
      >
        {itemsPerPage}
        <span className="max-[359px]:hidden"> per page</span>
        <ChevronDown
          className={`size-3.5 motion-safe:transition-transform motion-safe:duration-150 ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>
      {open && (
        <div
          role="menu"
          aria-label="Rows per page"
          className="absolute left-0 top-full z-40 mt-1 w-36 rounded-md border border-white/15 bg-[#16161a] p-1 shadow-xl"
        >
          {OPTIONS.map((size) => (
            <button
              key={size}
              type="button"
              role="menuitem"
              aria-current={size === itemsPerPage ? 'true' : undefined}
              onClick={() => {
                setItemsPerPage(size);
                setOpen(false);
              }}
              className={`flex h-11 w-full items-center rounded-sm px-3 text-left text-sm md:h-9 ${
                size === itemsPerPage
                  ? 'bg-[#3f3f4a] text-white'
                  : 'text-[#d4d4d8] hover:bg-white/10'
              }`}
            >
              {size}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
