export class LimiterQueueFullError extends Error {}

/**
 * Caps how many requests run at the same time, so a burst of users cannot flood
 * an upstream system. Extra calls wait in a bounded queue; beyond it they fail fast.
 */
export class ConcurrencyLimiter {
  private active = 0;
  private readonly waiting: Array<() => void> = [];

  constructor(
    private readonly maxConcurrent: number,
    private readonly maxQueued = 100,
  ) {}

  async run<T>(task: () => Promise<T>): Promise<T> {
    if (this.active < this.maxConcurrent) {
      this.active++;
    } else {
      if (this.waiting.length >= this.maxQueued) throw new LimiterQueueFullError("Too many queued requests");
      // The slot is handed over directly by the finishing task, so `active` stays the same.
      await new Promise<void>((resolve) => this.waiting.push(resolve));
    }

    try {
      return await task();
    } finally {
      const next = this.waiting.shift();
      if (next) next();
      else this.active--;
    }
  }
}
