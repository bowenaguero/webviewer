'use client';

import { ParticlesProvider, default as Particles } from '@tsparticles/react';
import { loadSlim } from '@tsparticles/slim';
import { useTheme } from 'next-themes';
import { type ComponentProps, useEffect, useMemo, useState } from 'react';

const COLORS = {
  dark: { base: '#7d8ba2', hot: '#8eaeff' },
  light: { base: '#3f3f46', hot: '#059669' },
};

const HOT_EVERY = 8;

type ParticleOptions = NonNullable<ComponentProps<typeof Particles>['options']>;

function useReducedMotion() {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReduced(query.matches);
    sync();
    query.addEventListener('change', sync);
    return () => query.removeEventListener('change', sync);
  }, []);

  return reduced;
}

function buildOptions({ base, hot }: { base: string; hot: string }, reduced: boolean): ParticleOptions {
  return {
    fpsLimit: 60,
    detectRetina: true,
    pauseOnBlur: true,
    pauseOnOutsideViewport: true,
    fullScreen: { enable: false },
    background: { color: 'transparent' },
    particles: {
      number: { value: 50, density: { enable: true, width: 800, height: 800 }, limit: { mode: 'delete', value: 70 } },
      paint: [
        ...Array.from({ length: HOT_EVERY - 1 }, () => ({
          fill: { enable: true, color: { value: base }, opacity: 0.6 },
        })),
        { fill: { enable: true, color: { value: hot }, opacity: 0.85 } },
      ],
      size: { value: { min: 1, max: 2.2 } },
      links: { enable: true, distance: 150, color: base, opacity: 0.28, width: 1 },
      move: {
        enable: !reduced,
        speed: 0.5,
        direction: 'none' as const,
        random: true,
        outModes: { default: 'out' },
      },
    },
    interactivity: {
      detectsOn: 'window',
      events: { onHover: { enable: !reduced, mode: 'grab' } },
      modes: { grab: { distance: 200, links: { opacity: 0.7, color: hot } } },
    },
  };
}

export default function NetworkBackground() {
  const { resolvedTheme } = useTheme();
  const reduced = useReducedMotion();
  const options = useMemo(
    () => buildOptions(COLORS[resolvedTheme === 'light' ? 'light' : 'dark'], reduced),
    [resolvedTheme, reduced],
  );

  return (
    <ParticlesProvider init={loadSlim}>
      <Particles
        id="network-background"
        options={options}
        aria-hidden="true"
        className="network-mask pointer-events-none absolute inset-0 [&_canvas]:size-full"
      />
    </ParticlesProvider>
  );
}
