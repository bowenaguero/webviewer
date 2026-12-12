import { describe, expect, it, vi } from 'vitest';
import { type SaveSnapshot, createWriteQueue } from './save-queue';

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

describe('createWriteQueue', () => {
  it('stays active while a write is in flight and counts finished chunks', async () => {
    const gate = deferred();
    const queue = createWriteQueue(() => gate.promise);
    const seen: SaveSnapshot[] = [];
    queue.subscribe((snap) => seen.push({ ...snap }));

    const done = queue.enqueue([{ id: 1 }, { id: 2 }], 4);
    expect(queue.snapshot()).toEqual({ active: true, saved: 0, total: 4, error: null });

    gate.resolve();
    await done;
    expect(queue.snapshot()).toEqual({ active: false, saved: 2, total: 4, error: null });
    expect(seen.some((snap) => snap.active && snap.saved === 0)).toBe(true);
    expect(seen.at(-1)).toEqual({ active: false, saved: 2, total: 4, error: null });
  });

  it('ignores a write that finishes after reset', async () => {
    const gate = deferred();
    const queue = createWriteQueue(() => gate.promise);
    const done = queue.enqueue([{ id: 1 }], 1);
    queue.reset();
    gate.resolve();
    await done;
    await queue.settle();
    expect(queue.snapshot()).toEqual({ active: false, saved: 0, total: 0, error: null });
  });

  it('keeps a failed chunk out of the saved count', async () => {
    const queue = createWriteQueue(async () => {
      throw new Error('QuotaExceededError');
    });
    await queue.enqueue([{ id: 1 }, { id: 2 }], 2);
    expect(queue.snapshot()).toEqual({
      active: false,
      saved: 0,
      total: 2,
      error: 'save-failed',
    });
  });

  it('stops writing once a chunk has failed', async () => {
    const write = vi.fn().mockRejectedValueOnce(new Error('QuotaExceededError'));
    const queue = createWriteQueue(write);
    queue.enqueue([{ id: 1 }], 3);
    await queue.enqueue([{ id: 2 }], 3);
    await queue.enqueue([{ id: 3 }], 3);
    expect(write).toHaveBeenCalledTimes(1);
    expect(queue.snapshot()).toEqual({ active: false, saved: 0, total: 3, error: 'save-failed' });
  });
});
