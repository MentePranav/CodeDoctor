import { RateLimitError } from "@/server/errors";

export interface RateLimiterOptions {
  windowMs: number;
  maxRequests: number;
}

/**
 * In-memory token-bucket / sliding window rate limiter stub for development & testing.
 * In production, this can be backed by Redis / Upstash / Supabase Edge.
 */
export class InMemoryRateLimiter {
  private requests: Map<string, number[]> = new Map();

  constructor(private readonly options: RateLimiterOptions = { windowMs: 60000, maxRequests: 60 }) {}

  check(identifier: string): void {
    const now = Date.now();
    const timestamps = this.requests.get(identifier) || [];

    // Filter out timestamps older than windowMs
    const validTimestamps = timestamps.filter((t) => now - t < this.options.windowMs);

    if (validTimestamps.length >= this.options.maxRequests) {
      throw new RateLimitError(
        `Rate limit exceeded: maximum ${this.options.maxRequests} requests per ${this.options.windowMs / 1000}s`
      );
    }

    validTimestamps.push(now);
    this.requests.set(identifier, validTimestamps);
  }

  reset(): void {
    this.requests.clear();
  }
}
