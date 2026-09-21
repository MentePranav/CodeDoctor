import { describe, it, expect, vi, beforeEach } from "vitest";
import { POST as requestCodeHealth } from "@/app/api/code-health/route";
import { POST as requestTeach } from "@/app/api/teach/route";
import * as sessionModule from "@/lib/auth/session";
import * as supabaseServerModule from "@/lib/auth/supabase-server";
import { createE2EMockStore, createMockSupabaseClient, type MockStore } from "./e2e-test-utils";

describe("E2E: Code Health Report & Teach Me This Feature Workflows", () => {
  const userId = "usr_student_health_teach";
  let store: MockStore;

  beforeEach(() => {
    vi.restoreAllMocks();
    store = createE2EMockStore();
    const mockSupabase = createMockSupabaseClient(store);
    vi.spyOn(supabaseServerModule, "createSupabaseServerClient").mockResolvedValue(mockSupabase);

    vi.spyOn(sessionModule, "getAuthenticatedContext").mockResolvedValue({
      userId,
      email: "student@example.com",
      role: "student",
      provider: "email",
    });
  });

  describe("1. Code Health 5-Dimensional Evaluation", () => {
    it("generates a structured 5-dimensional health report for a valid C submission", async () => {
      const submissionId = "22222222-2222-4222-8222-222222222222";
      store.submissions.set(submissionId, {
        id: submissionId,
        user_id: userId,
        language: "c",
        source_code: `#include <stdio.h>\nint main(void) { printf("Clean Code\\n"); return 0; }`,
        execution_status: "completed",
        stdout: "Clean Code\n",
        created_at: new Date().toISOString(),
      });

      const request = new Request("http://localhost:3000/api/code-health", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ submissionId }),
      });

      const response = await requestCodeHealth(request);
      expect(response.status).toBe(200);
      const json = await response.json();

      expect(json.success).toBe(true);
      expect(json.data.overallStatus).toBeDefined();
      expect(json.data.dimensions).toHaveLength(5);

      const dims = json.data.dimensions.map((d: { dimension: string }) => d.dimension);
      expect(dims).toContain("syntax");
      expect(dims).toContain("logic");
      expect(dims).toContain("memory");
      expect(dims).toContain("readability");
      expect(dims).toContain("efficiency");

      // Verify categorical statuses (no arbitrary black-box scores)
      const validStatuses = ["HEALTHY", "WARNING", "ERROR", "UNKNOWN"];
      for (const d of json.data.dimensions) {
        expect(validStatuses).toContain(d.status);
      }
    });
  });

  describe("2. Teach Me This Code Snippet Explainer", () => {
    it("generates structured breakdown for selected snippet within allowed boundary", async () => {
      const submissionId = "33333333-3333-4333-8333-333333333333";
      const sourceCode = `#include <stdio.h>\n\nint main(void) {\n    int *ptr = NULL;\n    return 0;\n}`;
      store.submissions.set(submissionId, {
        id: submissionId,
        user_id: userId,
        language: "c",
        source_code: sourceCode,
        execution_status: "completed",
        created_at: new Date().toISOString(),
      });

      const request = new Request("http://localhost:3000/api/teach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          submissionId,
          language: "c",
          selectedCode: "int *ptr = NULL;",
          selectionStart: 38,
          selectionEnd: 54,
        }),
      });

      const response = await requestTeach(request);
      expect(response.status).toBe(200);
      const json = await response.json();

      expect(json.success).toBe(true);
      expect(json.data.explanation).toBeDefined();
      expect(json.data.keyPoints).toBeInstanceOf(Array);
    });

    it("rejects oversized snippet selection (>2,000 chars) with 400 Bad Request", async () => {
      const submissionId = "44444444-4444-4444-8444-444444444444";
      const hugeSnippet = "x".repeat(2001); // > 2,000 chars limit

      const request = new Request("http://localhost:3000/api/teach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          submissionId,
          language: "c",
          selectedCode: hugeSnippet,
          selectionStart: 0,
          selectionEnd: 2001,
        }),
      });

      const response = await requestTeach(request);
      expect(response.status).toBe(400);
      const json = await response.json();
      expect(json.success).toBe(false);
      expect(json.error.code).toBe("VALIDATION_ERROR");
    });
  });
});
