import { describe, it, expect } from "vitest";
import { validateEnv } from "@/config/env";

describe("Configuration & Environment Validation", () => {
  it("validates valid default environment variables", () => {
    const mockEnv = {
      NODE_ENV: "development",
      APP_URL: "http://localhost:3000",
      NEXT_PUBLIC_APP_NAME: "CodeDoctor",
    };

    const parsed = validateEnv(mockEnv);
    expect(parsed.NODE_ENV).toBe("development");
    expect(parsed.APP_URL).toBe("http://localhost:3000");
    expect(parsed.RATE_LIMIT_MAX_REQUESTS_PER_MINUTE).toBe(60);
  });

  it("rejects invalid APP_URL format", () => {
    const invalidEnv = {
      APP_URL: "not-a-valid-url",
    };

    expect(() => validateEnv(invalidEnv)).toThrow("Environment validation failed");
  });

  it("parses valid custom rate limit values", () => {
    const customEnv = {
      RATE_LIMIT_MAX_REQUESTS_PER_MINUTE: "120",
    };

    const parsed = validateEnv(customEnv);
    expect(parsed.RATE_LIMIT_MAX_REQUESTS_PER_MINUTE).toBe(120);
  });
});
