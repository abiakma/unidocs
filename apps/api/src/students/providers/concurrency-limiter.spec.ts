import { describe, expect, it } from "vitest";
import { ConcurrencyLimiter, LimiterQueueFullError } from "./concurrency-limiter.js";

function deferred(): { promise: Promise<void>; resolve: () => void } {
  let resolve!: () => void;
  const promise = new Promise<void>((done) => (resolve = done));
  return { promise, resolve };
}

describe("ConcurrencyLimiter", () => {
  it("never runs more than the limit at once", async () => {
    const limiter = new ConcurrencyLimiter(2);
    let running = 0;
    let peak = 0;

    await Promise.all(
      Array.from({ length: 10 }, () =>
        limiter.run(async () => {
          running++;
          peak = Math.max(peak, running);
          await new Promise((resolve) => setTimeout(resolve, 5));
          running--;
        }),
      ),
    );
    expect(peak).toBe(2);
  });

  it("releases the slot when a task fails", async () => {
    const limiter = new ConcurrencyLimiter(1);
    await expect(limiter.run(async () => Promise.reject(new Error("boom")))).rejects.toThrow("boom");
    await expect(limiter.run(async () => "ok")).resolves.toBe("ok");
  });

  it("fails fast when the queue is full", async () => {
    const limiter = new ConcurrencyLimiter(1, 1);
    const gate = deferred();
    const first = limiter.run(() => gate.promise);
    const queued = limiter.run(async () => "queued");
    await expect(limiter.run(async () => "overflow")).rejects.toBeInstanceOf(LimiterQueueFullError);
    gate.resolve();
    await first;
    await expect(queued).resolves.toBe("queued");
  });
});
