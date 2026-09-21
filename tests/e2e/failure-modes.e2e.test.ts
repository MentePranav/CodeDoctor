import { describe, it, expect, vi, beforeEach } from "vitest";
import { POST as requestDiagnosis } from "@/app/api/diagnosis/route";
import { POST as requestHint } from "@/app/api/hints/route";
import { POST as runExecution } from "@/app/api/execution/run/route";
import * as sessionModule from "@/lib/auth/session";
import * as supabaseServerModule from "@/lib/auth/supabase-server";
import { sanitizeError, AppError } from "@/server/errors";
import { createE2EMockStore, createMockSupabaseClient } from "./e2e-test-utils";

describe("E2E: Failure Modes, Graceful Degradation, & Error Sanitization", () => {
  const userId = "usr_student_resilience";

  beforeEach(() => {
    vi.restoreAllMocks();

    vi.spyOn(sessionModule, "getAuthenticatedContext").mockResolvedValue({
      userId,
      email: "resilience@example.com",
      role: "student",
      provider: "email",
    });
  });

  describe("1. Malformed Payload Rejection", () => {
    it("rejects non-UUID/invalid submissionId with 400 Bad Request", async () => {
      const request = new Request("http://localhost:3000/api/diagnosis", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ submissionId: "" }),
      });

      const response = await requestDiagnosis(request);
      expect(response.status).toBe(400);
      const json = await response.json();
      expect(json.success).toBe(false);
      expect(json.error.code).toBe("VALIDATION_ERROR");
    });

    it("rejects missing level on hints request with 400 Bad Request", async () => {
      const request = new Request("http://localhost:3000/api/hints", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          diagnosisId: "11111111-1111-4111-8111-111111111111",
          // missing level
        }),
      });

      const response = await requestHint(request);
      expect(response.status).toBe(400);
      const json = await response.json();
      expect(json.success).toBe(false);
      expect(json.error.code).toBe("VALIDATION_ERROR");
    });
  });

  describe("2. Database Failure Resilience & Error Sanitization", () => {
    it("sanitizes database error messages and masks raw connection credentials in production mode", () => {
      const dbError = new Error("Connection to postgresql://postgres:SuperSecretPassword123@db.supabase.co:5432 failed");
      const sanitized = sanitizeError(dbError, "req_test_123", true);

      expect(sanitized.statusCode).toBe(500);
      expect(sanitized.body.success).toBe(false);
      expect(sanitized.body.error.message).not.toContain("SuperSecretPassword123");
      expect(sanitized.body.error.message).toBe("An unexpected internal server error occurred");
    });

    it("preserves safe AppError details while setting correct HTTP status codes", () => {
      const appErr = new AppError("Requested concept prerequisite is unmet", 400, "PREREQUISITE_NOT_MET");
      const sanitized = sanitizeError(appErr);

      expect(sanitized.statusCode).toBe(400);
      expect(sanitized.body.error.code).toBe("PREREQUISITE_NOT_MET");
      expect(sanitized.body.error.message).toBe("Requested concept prerequisite is unmet");
    });
  });

  describe("3. Execution Fail-Closed Isolation", () => {
    it("handles execution requests safely when Docker daemon is offline", async () => {
      const store = createE2EMockStore();
      const mockSupabase = createMockSupabaseClient(store);
      vi.spyOn(supabaseServerModule, "createSupabaseServerClient").mockResolvedValue(mockSupabase);

      const request = new Request("http://localhost:3000/api/execution/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          language: "c",
          sourceCode: `#include <stdio.h>\nint main(void) { return 0; }`,
        }),
      });

      const response = await runExecution(request);
      expect(response.status).toBe(200);
      const json = await response.json();
      expect(json.success).toBe(true);
      expect(json.data.status).toBe("system_error");
      expect(json.data.stderr).toContain("Code execution is currently unavailable");
    });
  });
});
