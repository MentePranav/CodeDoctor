import { describe, it, expect, beforeEach } from "vitest";
import { ConcurrencyGuard } from "@/lib/execution/concurrency-guard";
import { SANDBOX_CONFIG } from "@/config/sandbox";
import { AppError } from "@/server/errors";

describe("ConcurrencyGuard", () => {
  let guard: ConcurrencyGuard;

  beforeEach(() => {
    guard = new ConcurrencyGuard();
  });

  it("allows executions within concurrency limits", () => {
    const release1 = guard.acquire("user_1");
    const release2 = guard.acquire("user_2");

    expect(guard.getActiveGlobal()).toBe(2);
    expect(guard.getActiveForUser("user_1")).toBe(1);
    expect(guard.getActiveForUser("user_2")).toBe(1);

    release1();
    expect(guard.getActiveGlobal()).toBe(1);
    expect(guard.getActiveForUser("user_1")).toBe(0);

    release2();
    expect(guard.getActiveGlobal()).toBe(0);
  });

  it("enforces per-user concurrency limit", () => {
    const release1 = guard.acquire("user_1");
    const release2 = guard.acquire("user_1");

    expect(guard.getActiveForUser("user_1")).toBe(2);

    // Third concurrent execution for user_1 should throw
    expect(() => guard.acquire("user_1")).toThrow(AppError);
    expect(() => guard.acquire("user_1")).toThrowError(/concurrent/i);

    release1();
    // Now should be able to acquire again
    const release3 = guard.acquire("user_1");
    expect(guard.getActiveForUser("user_1")).toBe(2);

    release2();
    release3();
    expect(guard.getActiveForUser("user_1")).toBe(0);
  });

  it("enforces global concurrency limit", () => {
    const maxGlobal = SANDBOX_CONFIG.MAX_GLOBAL_CONCURRENT_EXECUTIONS;
    const releases: Array<() => void> = [];

    for (let i = 0; i < maxGlobal; i++) {
      releases.push(guard.acquire(`user_${i}`));
    }

    expect(guard.getActiveGlobal()).toBe(maxGlobal);

    // Next acquire should throw EXECUTION_BUSY
    expect(() => guard.acquire("user_overflow")).toThrow(AppError);

    // Release one slot
    releases[0]();
    expect(guard.getActiveGlobal()).toBe(maxGlobal - 1);

    // Now another user can acquire
    const extraRelease = guard.acquire("user_overflow");
    expect(guard.getActiveGlobal()).toBe(maxGlobal);

    extraRelease();
    for (let i = 1; i < maxGlobal; i++) {
      releases[i]();
    }
    expect(guard.getActiveGlobal()).toBe(0);
  });
});
