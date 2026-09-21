import { describe, it, expect, vi, beforeEach } from "vitest";
import { POST as runExecution } from "@/app/api/execution/run/route";
import * as sessionModule from "@/lib/auth/session";
import * as supabaseServerModule from "@/lib/auth/supabase-server";
import { PlaceholderExecutionBackend } from "@/lib/execution/sandbox";
import { UnavailableSandboxBackend } from "@/lib/execution/docker-sandbox";
import { createE2EMockStore, createMockSupabaseClient } from "./e2e-test-utils";

describe("E2E: Normal Compiler Mode (CodeDoctor OFF) & Execution Boundary", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe("1. Deterministic C Code Submission Flow", () => {
    it("processes execution request with safe fail-closed backend when sandbox is offline", async () => {
      vi.spyOn(sessionModule, "getAuthenticatedContext").mockResolvedValue({
        userId: "usr_student_1",
        email: "student@example.com",
        role: "student",
        provider: "email",
      });

      const store = createE2EMockStore();
      const mockSupabase = createMockSupabaseClient(store);
      vi.spyOn(supabaseServerModule, "createSupabaseServerClient").mockResolvedValue(mockSupabase);

      const validCProgram = `#include <stdio.h>

int main(void) {
    int n = 5;
    printf("Result: %d\\n", n * 2);
    return 0;
}`;

      const request = new Request("http://localhost:3000/api/execution/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          language: "c",
          sourceCode: validCProgram,
          stdin: "",
        }),
      });

      const response = await runExecution(request);
      const json = await response.json();

      expect(response.status).toBe(200);
      expect(json.success).toBe(true);
      expect(json.data.language).toBe("c");
      expect(json.data.status).toBe("system_error");
      expect(json.data.stderr).toContain("Code execution is currently unavailable");
    });

    it("verifies UnavailableSandboxBackend fails closed safely", async () => {
      const backend = new UnavailableSandboxBackend("Docker daemon offline in Windows dev environment");
      const result = await backend.execute({
        language: "c",
        sourceCode: "int main() { return 0; }",
      });

      expect(result.status).toBe("system_error");
      expect(result.stdout).toBe("");
      expect(result.exitCode).toBeNull();
      expect(result.stderr).toContain("Code execution is currently unavailable");
    });

    it("verifies PlaceholderExecutionBackend does NOT execute host processes or binaries", async () => {
      const backend = new PlaceholderExecutionBackend();
      const result = await backend.execute({
        language: "c",
        sourceCode: "int main() { return 0; }",
      });

      expect(result.status).toBe("system_error");
      expect(result.stdout).toBe("");
      expect(result.exitCode).toBe(1);
      expect(result.stderr).toContain("Code execution backend is not configured");
    });
  });

  describe("2. Input Constraint Validation", () => {
    it("rejects unsupported programming languages with 400 Bad Request", async () => {
      vi.spyOn(sessionModule, "getAuthenticatedContext").mockResolvedValue({
        userId: "usr_student_1",
        email: "student@example.com",
        role: "student",
        provider: "email",
      });

      const store = createE2EMockStore();
      const mockSupabase = createMockSupabaseClient(store);
      vi.spyOn(supabaseServerModule, "createSupabaseServerClient").mockResolvedValue(mockSupabase);

      const request = new Request("http://localhost:3000/api/execution/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          language: "python", // Unsupported in Phase 14/15
          sourceCode: "print('Hello')",
        }),
      });

      const response = await runExecution(request);
      expect(response.status).toBe(400);
      const json = await response.json();
      expect(json.success).toBe(false);
      expect(["UNSUPPORTED_LANGUAGE", "VALIDATION_ERROR"]).toContain(json.error.code);
    });

    it("rejects oversized source code (>64 KB) with 400 Bad Request", async () => {
      vi.spyOn(sessionModule, "getAuthenticatedContext").mockResolvedValue({
        userId: "usr_student_1",
        email: "student@example.com",
        role: "student",
        provider: "email",
      });

      const store = createE2EMockStore();
      const mockSupabase = createMockSupabaseClient(store);
      vi.spyOn(supabaseServerModule, "createSupabaseServerClient").mockResolvedValue(mockSupabase);

      const hugeCode = "int x = 0;\n".repeat(7000); // > 64 KB

      const request = new Request("http://localhost:3000/api/execution/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          language: "c",
          sourceCode: hugeCode,
        }),
      });

      const response = await runExecution(request);
      expect(response.status).toBe(400);
      const json = await response.json();
      expect(json.success).toBe(false);
      expect(json.error.code).toBe("VALIDATION_ERROR");
    });
  });
});

