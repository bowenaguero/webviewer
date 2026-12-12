'use client';

import { useDensity } from '../useDensity';
import Segmented, { type ControlSize } from './Segmented';

export default function DensityToggle({ size = 'touch' }: { size?: ControlSize }) {
  const { density, setDensity } = useDensity();

  return (
    <Segmented
      label="Row density"
      size={size}
      value={density}
      onChange={setDensity}
      options={[
        { id: 'compact', label: 'Compact', title: 'Use compact rows' },
        { id: 'comfortable', label: 'Comfortable', title: 'Use comfortable rows' },
      ]}
    />
  );
}
