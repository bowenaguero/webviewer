import { describe, expect, it } from 'vitest';
import { createField, linksOf, nodeCountFor, stepField } from './network-field';

describe('nodeCountFor', () => {
  it('scales with area and caps on large screens', () => {
    expect(nodeCountFor(390, 800)).toBeLessThan(nodeCountFor(1000, 800));
    expect(nodeCountFor(3840, 2160)).toBe(70);
  });

  it('is zero for an empty box', () => {
    expect(nodeCountFor(0, 0)).toBe(0);
  });
});

describe('createField', () => {
  it('places every node inside the box', () => {
    const nodes = createField(400, 300, 40);
    expect(nodes).toHaveLength(40);
    for (const node of nodes) {
      expect(node.x).toBeGreaterThanOrEqual(0);
      expect(node.x).toBeLessThanOrEqual(400);
      expect(node.y).toBeGreaterThanOrEqual(0);
      expect(node.y).toBeLessThanOrEqual(300);
    }
  });
});

describe('stepField', () => {
  it('moves nodes by velocity and wraps past the edge', () => {
    const nodes = [
      { x: 10, y: 10, vx: 10, vy: 0 },
      { x: 399, y: 10, vx: 100, vy: 0 },
    ];
    stepField(nodes, 400, 300, 1);
    expect(nodes[0].x).toBe(20);
    expect(nodes[1].x).toBe(-20);
  });
});

describe('linksOf', () => {
  it('links only nearby nodes and weakens with distance', () => {
    const nodes = [
      { x: 0, y: 0 },
      { x: 30, y: 0 },
      { x: 120, y: 0 },
      { x: 900, y: 900 },
    ];
    const links = linksOf(nodes, 150);
    expect(links).toHaveLength(3);
    const near = links.find((l) => l.b === nodes[1] && l.a === nodes[0]);
    const far = links.find((l) => l.b === nodes[2] && l.a === nodes[0]);
    expect(near.strength).toBeGreaterThan(far.strength);
  });
});
