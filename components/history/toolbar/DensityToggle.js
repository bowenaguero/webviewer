'use client';

import { useDensity } from '../useDensity';

export default function DensityToggle() {
  const { density, setDensity } = useDensity();

  return (
    <div className="inline-flex h-9 items-center rounded-sm border border-gray-800 p-0.5" role="group" aria-label="Row density">
      <DensityButton label="Compact" title="Use compact rows" pressed={density === 'compact'} onClick={() => setDensity('compact')} />
      <DensityButton
        label="Comfortable"
        title="Use comfortable rows"
        pressed={density === 'comfortable'}
        onClick={() => setDensity('comfortable')}
      />
    </div>
  );
}

function DensityButton({ label, title, pressed, onClick }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      title={title}
      onClick={onClick}
      className={`h-8 rounded-sm px-2 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-500 ${
        pressed ? 'bg-gray-800 text-gray-100' : 'text-gray-500 hover:text-gray-200'
      }`}
    >
      {label}
    </button>
  );
}
