'use client';

import { LazyMotion, MotionConfig, domAnimation } from 'motion/react';

const transition = { type: 'spring', duration: 0.2, bounce: 0.18 };

export default function MotionRoot({ children }) {
  return (
    <LazyMotion features={domAnimation} strict>
      <MotionConfig reducedMotion="user" transition={transition}>
        {children}
      </MotionConfig>
    </LazyMotion>
  );
}
