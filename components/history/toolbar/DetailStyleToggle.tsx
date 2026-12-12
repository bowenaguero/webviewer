'use client';

import { DETAIL_STYLES, type DetailStyle } from '@/lib/detail-style';
import { useDetailStyle } from '../useDetailStyle';
import Segmented, { type ControlSize } from './Segmented';

export default function DetailStyleToggle({ size = 'touch' }: { size?: ControlSize }) {
  const { style, setStyle } = useDetailStyle();

  return (
    <Segmented<DetailStyle>
      label="Expanded row design"
      size={size}
      value={style}
      onChange={setStyle}
      options={DETAIL_STYLES.map(({ id, label, title }) => ({ id, label, title }))}
    />
  );
}
