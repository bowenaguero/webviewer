'use client';

import { memo } from 'react';
import { useHistoryFilters } from '../context/HistoryContext';
import Segmented from './Segmented';
import type { ControlSize } from './Segmented';

const TimeZoneToggle = memo(function TimeZoneToggle({ size = 'compact' }: { size?: ControlSize }) {
  const { timeZone, setTimeZone } = useHistoryFilters();

  return (
    <Segmented
      label="Time zone"
      size={size}
      value={timeZone}
      onChange={setTimeZone}
      options={[
        { id: 'utc', label: 'UTC', title: 'Show times in UTC' },
        { id: 'local', label: 'Local', title: 'Show times in your local time zone' },
      ]}
    />
  );
});

export default TimeZoneToggle;
