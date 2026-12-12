'use client';

import { animate } from 'motion';
import { useEffect, useRef, useState } from 'react';

export default function CountUp({ value }: { value: number }) {
  const [shown, setShown] = useState(value);
  const played = useRef(false);

  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (played.current || reduce || !value) {
      setShown(value);
      if (value) played.current = true;
      return undefined;
    }

    played.current = true;
    const controls = animate(0, value, {
      duration: 0.22,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (latest) => setShown(Math.round(latest)),
    });
    return () => controls.stop();
  }, [value]);

  return shown.toLocaleString();
}
