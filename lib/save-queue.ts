// Serial IndexedDB writes. The parser can finish before these commits, so the
// queue is what the page watches instead of a table count that would wait
// behind the write transactions.
export interface SaveSnapshot {
  active: boolean;
  saved: number;
  total: number;
  error: string | null;
}

type Listener = (snapshot: SaveSnapshot) => void;

export function createWriteQueue<T = unknown>(write: (items: T[]) => Promise<unknown>) {
  let chain = Promise.resolve();
  let generation = 0;
  let pending = 0;
  let saved = 0;
  let total = 0;
  let error: string | null = null;
  const listeners = new Set<Listener>();

  const snapshot = (): SaveSnapshot => ({ active: pending > 0, saved, total, error });

  const emit = () => {
    const next = snapshot();
    listeners.forEach((listener) => listener(next));
  };

  return {
    snapshot,
    subscribe(listener: Listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    reset() {
      generation += 1;
      pending = 0;
      saved = 0;
      total = 0;
      error = null;
      emit();
    },
    enqueue(items: T[] | undefined, totalRows?: number) {
      const gen = generation;
      const count = items?.length || 0;
      pending += 1;
      if (totalRows) total = totalRows;
      emit();
      const run = chain.then(async () => {
        if (gen !== generation) return;
        if (error) {
          pending -= 1;
          emit();
          return;
        }
        let wrote = false;
        try {
          await write(items ?? []);
          wrote = true;
        } catch (writeError) {
          const duplicate = String((writeError as Error)?.message || writeError).includes('Key already exists');
          if (duplicate) {
            wrote = true;
          } else {
            console.error(writeError);
            error = 'save-failed';
          }
        }
        if (gen !== generation) return;
        if (wrote) saved += count;
        pending -= 1;
        emit();
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
      chain = run.catch(() => {});
      return run;
    },
    settle() {
      return chain;
    },
  };
}
