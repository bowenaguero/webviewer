// The three groups keep one color everywhere: A blue, B amber, shared green.
export const SIDE = {
  a: {
    letter: 'A',
    chip: 'bg-sky-300/15 text-sky-200',
    border: 'border-sky-300/25',
    bar: 'bg-sky-300/70',
    text: 'text-sky-200',
  },
  b: {
    letter: 'B',
    chip: 'bg-amber-300/15 text-amber-200',
    border: 'border-amber-300/25',
    bar: 'bg-amber-300/70',
    text: 'text-amber-200',
  },
  shared: {
    letter: '',
    chip: 'bg-emerald-300/15 text-emerald-200',
    border: 'border-emerald-300/25',
    bar: 'bg-emerald-300/80',
    text: 'text-emerald-200',
  },
} as const;
