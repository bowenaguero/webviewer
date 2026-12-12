'use client';

import { LINK_DISTANCE, createField, linksOf, nodeCountFor, stepField } from '@/lib/network-field';
import { useEffect, useRef } from 'react';

const PALETTES = {
  dark: { base: '161 161 170', hot: '52 211 153', linkAlpha: 0.3, nodeAlpha: 0.65 },
  light: { base: '63 63 70', hot: '5 150 105', linkAlpha: 0.26, nodeAlpha: 0.6 },
};
const MAX_FRAME_SECONDS = 0.05;
const POINTER_RADIUS = 200;

function paletteFor(root) {
  return root.classList.contains('light') || !root.classList.contains('dark')
    ? PALETTES.light
    : PALETTES.dark;
}

export default function NetworkBackground() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const root = document.documentElement;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const finePointer = window.matchMedia('(pointer: fine)');

    let width = 0;
    let height = 0;
    let nodes = [];
    let palette = paletteFor(root);
    let frame = 0;
    let last = 0;
    const pointer = { x: 0, y: 0, active: false };

    const stroke = (rgb, alpha) => `rgb(${rgb} / ${alpha})`;

    const draw = () => {
      ctx.clearRect(0, 0, width, height);
      ctx.lineWidth = 1;

      for (const { a, b, strength } of linksOf(nodes)) {
        const hot = a.hot && b.hot;
        ctx.strokeStyle = stroke(hot ? palette.hot : palette.base, strength * palette.linkAlpha * (hot ? 1.8 : 1));
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }

      if (pointer.active) {
        for (const node of nodes) {
          const distance = Math.hypot(node.x - pointer.x, node.y - pointer.y);
          if (distance >= POINTER_RADIUS) continue;
          ctx.strokeStyle = stroke(palette.hot, (1 - distance / POINTER_RADIUS) * 0.75);
          ctx.beginPath();
          ctx.moveTo(pointer.x, pointer.y);
          ctx.lineTo(node.x, node.y);
          ctx.stroke();
        }
      }

      for (const node of nodes) {
        ctx.fillStyle = stroke(node.hot ? palette.hot : palette.base, node.hot ? 0.85 : palette.nodeAlpha);
        ctx.beginPath();
        ctx.arc(node.x, node.y, node.hot ? node.r + 0.6 : node.r, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const tick = (now) => {
      const dt = Math.min((now - last) / 1000, MAX_FRAME_SECONDS);
      last = now;
      stepField(nodes, width, height, dt);
      draw();
      frame = requestAnimationFrame(tick);
    };

    const stop = () => {
      cancelAnimationFrame(frame);
      frame = 0;
    };

    const start = () => {
      stop();
      if (motion.matches) {
        draw();
        return;
      }
      if (document.hidden) return;
      last = performance.now();
      frame = requestAnimationFrame(tick);
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      nodes = createField(width, height, nodeCountFor(width, height));
      start();
    };

    const onPointerMove = (event) => {
      if (!finePointer.matches) return;
      const rect = canvas.getBoundingClientRect();
      pointer.x = event.clientX - rect.left;
      pointer.y = event.clientY - rect.top;
      pointer.active = true;
      if (motion.matches) draw();
    };

    const onPointerLeave = () => {
      pointer.active = false;
      if (motion.matches) draw();
    };

    const onTheme = () => {
      palette = paletteFor(root);
      if (!frame) draw();
    };

    const observer = new ResizeObserver(resize);
    const themeObserver = new MutationObserver(onTheme);
    observer.observe(canvas);
    themeObserver.observe(root, { attributes: true, attributeFilter: ['class'] });
    motion.addEventListener('change', start);
    document.addEventListener('visibilitychange', start);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', onPointerLeave);

    return () => {
      stop();
      observer.disconnect();
      themeObserver.disconnect();
      motion.removeEventListener('change', start);
      document.removeEventListener('visibilitychange', start);
      window.removeEventListener('pointermove', onPointerMove);
      document.documentElement.removeEventListener('pointerleave', onPointerLeave);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-testid="network-background"
      className="network-mask pointer-events-none absolute inset-0 size-full"
    />
  );
}
