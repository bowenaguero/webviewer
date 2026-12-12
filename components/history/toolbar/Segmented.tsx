'use client';

import type { ReactNode } from 'react';

const SIZES = {
  compact: 'h-8 px-2 text-xs',
  touch: 'min-h-11 px-2 text-sm',
  responsive: 'min-h-11 px-2 text-sm md:min-h-8 md:text-xs',
};

export type ControlSize = keyof typeof SIZES;

interface SegmentedOption<T extends string | number> {
  id: T;
  label?: ReactNode;
  name?: string;
  title?: string;
  icon?: ReactNode;
}

interface SegmentedProps<T extends string | number> {
  label: string;
  value: T;
  onChange: (value: T) => void;
  options: SegmentedOption<T>[];
  size?: ControlSize;
}

export default function Segmented<T extends string | number>({
  label,
  value,
  onChange,
  options,
  size = 'compact',
}: SegmentedProps<T>) {
  return (
    <div
      role="group"
      aria-label={label}
      className="flex w-full rounded-md border border-white/15 bg-[#1c1c22] p-1"
    >
      {options.map((option) => {
        const pressed = value === option.id;
        return (
          <button
            key={option.id}
            type="button"
            aria-pressed={pressed}
            aria-label={option.name || undefined}
            title={option.title}
            onClick={() => onChange(option.id)}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-sm font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d4d4d8] ${SIZES[size]} ${
              pressed ? 'bg-[#3f3f4a] text-white' : 'text-[#d4d4d8] hover:text-white'
            }`}
          >
            {option.icon}
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
