import { describe, expect, it } from 'vitest';
import { START_OVER_QUIPS, pickQuip } from './start-over-quips';

describe('pickQuip', () => {
  it('never returns the previous quip', () => {
    START_OVER_QUIPS.forEach((previous) => {
      for (let i = 0; i < START_OVER_QUIPS.length; i += 1) {
        const random = () => i / START_OVER_QUIPS.length;
        expect(pickQuip(previous, random)).not.toBe(previous);
      }
    });
  });

  it('can return any quip when there is no previous one', () => {
    const picked = new Set(
      START_OVER_QUIPS.map((_, i) => pickQuip(undefined, () => i / START_OVER_QUIPS.length)),
    );
    expect(picked.size).toBe(START_OVER_QUIPS.length);
  });
});
