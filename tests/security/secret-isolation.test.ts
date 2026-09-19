import { describe, it, expect, vi, beforeEach } from "vitest";
import { POST } from "@/app/api/execution/run/route";
import * as sessionModule from "@/lib/auth/session";
import fs from "fs";
import path from "path";

describe("Security: Secret Isolation & Credential Leakage Prevention (Phase 4)", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("never leaks database connection strings or service role keys in execution error responses", async () => {
    vi.spyOn(sessionModule, "getAuthenticatedContext").mockResolvedValue({
      userId: "usr_attacker",
      email: "attacker@codedoctor.test",
      role: "student",
      provider: "email",
    });

    const request = new Request("http://localhost:3000/api/execution/run", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        language: "rust", // Will trigger unsupported language error
        sourceCode: "fn main() {}",
      }),
    });

    const response = await POST(request);
    const bodyText = await response.text();

    const sensitiveTerms = [
      "SERVICE_ROLE",
      "SUPABASE_SERVICE_ROLE_KEY",
      "postgres://",
      "postgresql://",
      "AI_API_KEY",
      "EXECUTION_RUNNER_AUTH_TOKEN",
      "secret",
      "password",
    ];

    for (const term of sensitiveTerms) {
      expect(
        bodyText.includes(term),
        `Response body should never contain sensitive token: ${term}`
      ).toBe(false);
    }
  });

  it("verifies .gitignore strictly protects environment secret files", () => {
    const gitignore = path.resolve(process.cwd(), ".gitignore");
    const content = fs.readFileSync(gitignore, "utf-8");

    expect(content).toContain(".env");
    expect(content).toContain(".env*.local");
  });
});
