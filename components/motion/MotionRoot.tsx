'use client';

import type { ReactNode } from 'react';
import { LazyMotion, MotionConfig, type Transition, domAnimation } from 'motion/react';

const transition: Transition = { type: 'spring', duration: 0.2, bounce: 0.18 };

export default function MotionRoot({ children }: { children: ReactNode }) {
  return (
    <LazyMotion features={domAnimation} strict>
      <MotionConfig reducedMotion="user" transition={transition}>
        {children}
      </MotionConfig>
    </LazyMotion>
  );
}
