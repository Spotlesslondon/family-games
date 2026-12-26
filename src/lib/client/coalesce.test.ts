import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { coalesced } from "./coalesce";

describe("coalesced re-read", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("runs once for a burst of notices", async () => {
    const fn = vi.fn(async () => {});
    const go = coalesced(fn, 120);
    for (let i = 0; i < 9; i++) go();
    await vi.advanceTimersByTimeAsync(130);
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it("runs exactly once more when notices land during a re-read", async () => {
    let finish: () => void = () => {};
    const fn = vi.fn(() => new Promise<void>((r) => (finish = r)));
    const go = coalesced(fn, 120);
    go();
    await vi.advanceTimersByTimeAsync(130);
    expect(fn).toHaveBeenCalledTimes(1);
    go();
    go();
    go();
    finish();
    await vi.advanceTimersByTimeAsync(130);
    expect(fn).toHaveBeenCalledTimes(2);
    finish();
    await vi.advanceTimersByTimeAsync(500);
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it("separate bursts each get their own re-read, and cancel stops it", async () => {
    const fn = vi.fn(async () => {});
    const go = coalesced(fn, 120);
    go();
    await vi.advanceTimersByTimeAsync(130);
    go();
    await vi.advanceTimersByTimeAsync(130);
    expect(fn).toHaveBeenCalledTimes(2);
    go();
    go.cancel();
    await vi.advanceTimersByTimeAsync(500);
    expect(fn).toHaveBeenCalledTimes(2);
  });
});
