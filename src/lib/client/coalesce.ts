// One database change often arrives as a burst of change notices (the room row,
// each seat, each private row). Re-reading the room once per notice made every
// phone re-read it about 8 times per tap (measured on test, 26 Dec). This runs
// the re-read once per burst: the first notice starts a short wait, the rest
// join it, and a notice that lands while a re-read is running triggers exactly
// one more afterwards, so nothing is missed.

export interface Coalesced {
  (): void;
  cancel(): void;
}

export function coalesced(fn: () => Promise<unknown> | unknown, waitMs = 120): Coalesced {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let running = false;
  let again = false;
  let cancelled = false;

  const run = async () => {
    timer = null;
    if (cancelled) return;
    if (running) {
      again = true;
      return;
    }
    running = true;
    try {
      await fn();
    } catch {
      // A failed re-read is retried by the next notice or the next reconnect.
    } finally {
      running = false;
      if (again && !cancelled) {
        again = false;
        trigger();
      }
    }
  };

  const trigger = (() => {
    if (cancelled) return;
    if (running) {
      again = true;
      return;
    }
    if (timer) return;
    timer = setTimeout(run, waitMs);
  }) as Coalesced;

  trigger.cancel = () => {
    cancelled = true;
    if (timer) clearTimeout(timer);
    timer = null;
  };
  return trigger;
}
