/**
 * Concurrency Guard & Rate Protection
 *
 * Implements an in-memory asynchronous semaphore to bound simultaneous
 * container executions globally and per authenticated user, preventing host DoS.
 */

import { SANDBOX_CONFIG } from "@/config/sandbox";
import { AppError } from "@/server/errors";

export class ConcurrencyGuard {
  private activeGlobal = 0;
  private activeByUser = new Map<string, number>();

  /**
   * Attempts to acquire an execution slot for the specified user.
   * Throws AppError("EXECUTION_BUSY") if capacity is exhausted.
   */
  acquire(userId: string): () => void {
    if (this.activeGlobal >= SANDBOX_CONFIG.MAX_GLOBAL_CONCURRENT_EXECUTIONS) {
      throw new AppError(
        "Execution system is currently busy. Please try again in a few moments.",
        429,
        "EXECUTION_BUSY"
      );
    }

    const userActive = this.activeByUser.get(userId) || 0;
    if (userActive >= SANDBOX_CONFIG.MAX_USER_CONCURRENT_EXECUTIONS) {
      throw new AppError(
        "You have reached the maximum number of concurrent executions. Please wait for previous runs to complete.",
        429,
        "USER_CONCURRENCY_LIMIT"
      );
    }

    // Increment active counters
    this.activeGlobal++;
    this.activeByUser.set(userId, userActive + 1);

    let released = false;

    // Return release function
    return () => {
      if (released) return;
      released = true;

      this.activeGlobal = Math.max(0, this.activeGlobal - 1);
      const current = this.activeByUser.get(userId) || 1;
      if (current <= 1) {
        this.activeByUser.delete(userId);
      } else {
        this.activeByUser.set(userId, current - 1);
      }
    };
  }

  getActiveGlobal(): number {
    return this.activeGlobal;
  }

  getActiveForUser(userId: string): number {
    return this.activeByUser.get(userId) || 0;
  }

  reset(): void {
    this.activeGlobal = 0;
    this.activeByUser.clear();
  }
}

export const globalConcurrencyGuard = new ConcurrencyGuard();
