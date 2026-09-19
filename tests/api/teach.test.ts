import { describe, it, expect, vi, beforeEach } from "vitest";
import { POST } from "@/app/api/teach/route";
import * as sessionModule from "@/lib/auth/session";
import * as supabaseServerModule from "@/lib/auth/supabase-server";
import type { SupabaseClient } from "@supabase/supabase-js";

describe("API: POST /api/teach", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("returns 401 UNAUTHORIZED when session is missing or unauthenticated", async () => {
    vi.spyOn(sessionModule, "getAuthenticatedContext").mockResolvedValue(null);

    const request = new Request("http://localhost:3000/api/teach", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        submissionId: "a0000000-0000-0000-0000-000000000001",
        language: "c",
        selectedCode: "&number",
        selectionStart: 10,
        selectionEnd: 17,
      }),
    });

    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(401);
    expect(json.success).toBe(false);
    expect(json.error.code).toBe("UNAUTHORIZED");
  });

  it("returns 400 VALIDATION_ERROR when submissionId is not a valid UUID", async () => {
    vi.spyOn(sessionModule, "getAuthenticatedContext").mockResolvedValue({
      userId: "usr_mock_123",
      email: "student@codedoctor.test",
      role: "student",
      provider: "email",
    });

    const request = new Request("http://localhost:3000/api/teach", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        submissionId: "invalid-uuid",
        language: "c",
        selectedCode: "&number",
        selectionStart: 10,
        selectionEnd: 17,
      }),
    });

    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(400);
    expect(json.success).toBe(false);
    expect(json.error.code).toBe("VALIDATION_ERROR");
  });

  it("returns 400 VALIDATION_ERROR when selectedCode exceeds 2,000 characters", async () => {
    vi.spyOn(sessionModule, "getAuthenticatedContext").mockResolvedValue({
      userId: "usr_mock_123",
      email: "student@codedoctor.test",
      role: "student",
      provider: "email",
    });

    const oversized = "x".repeat(2001);

    const request = new Request("http://localhost:3000/api/teach", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        submissionId: "a0000000-0000-0000-0000-000000000001",
        language: "c",
        selectedCode: oversized,
        selectionStart: 0,
        selectionEnd: 2001,
      }),
    });

    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(400);
    expect(json.success).toBe(false);
    expect(json.error.code).toBe("VALIDATION_ERROR");
  });

  it("returns 400 INVALID_JSON when request payload is malformed", async () => {
    vi.spyOn(sessionModule, "getAuthenticatedContext").mockResolvedValue({
      userId: "usr_mock_123",
      email: "student@codedoctor.test",
      role: "student",
      provider: "email",
    });

    const request = new Request("http://localhost:3000/api/teach", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "invalid json string",
    });

    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(400);
    expect(json.success).toBe(false);
    expect(json.error.code).toBe("INVALID_JSON");
  });

  it("returns 404 NOT_FOUND when submission is not found or owned by another tenant", async () => {
    vi.spyOn(sessionModule, "getAuthenticatedContext").mockResolvedValue({
      userId: "usr_mock_123",
      email: "student@codedoctor.test",
      role: "student",
      provider: "email",
    });

    const mockSupabase = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({
                data: null, // Submission not found for this user
                error: null,
              }),
            }),
          }),
        }),
      }),
    } as unknown as SupabaseClient;

    vi.spyOn(
      supabaseServerModule,
      "createSupabaseServerClient"
    ).mockResolvedValue(mockSupabase);

    const request = new Request("http://localhost:3000/api/teach", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        submissionId: "a0000000-0000-0000-0000-000000000001",
        language: "c",
        selectedCode: "&number",
        selectionStart: 10,
        selectionEnd: 17,
      }),
    });

    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(404);
    expect(json.success).toBe(false);
    expect(json.error.code).toBe("NOT_FOUND");
  });

  it("returns 200 OK with structured TeachOutput on valid owned submission", async () => {
    const validUserId = "usr_mock_123";
    vi.spyOn(sessionModule, "getAuthenticatedContext").mockResolvedValue({
      userId: validUserId,
      email: "student@codedoctor.test",
      role: "student",
      provider: "email",
    });

    const mockSubmissionRow = {
      id: "a0000000-0000-0000-0000-000000000001",
      user_id: validUserId,
      language: "c",
      source_code: 'int main() { int number = 10; int *p = &number; }',
      input: "",
      execution_status: "completed",
      stdout: "",
      stderr: null,
      exit_code: 0,
      execution_duration_ms: 10,
      memory_usage_kb: 256,
      created_at: new Date().toISOString(),
    };

    const mockSupabase = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({
                data: mockSubmissionRow,
                error: null,
              }),
            }),
          }),
        }),
      }),
    } as unknown as SupabaseClient;

    vi.spyOn(
      supabaseServerModule,
      "createSupabaseServerClient"
    ).mockResolvedValue(mockSupabase);

    const request = new Request("http://localhost:3000/api/teach", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        submissionId: "a0000000-0000-0000-0000-000000000001",
        language: "c",
        selectedCode: "&number",
        selectionStart: 38,
        selectionEnd: 45,
        surroundingCode: mockSubmissionRow.source_code,
      }),
    });

    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(json.success).toBe(true);
    expect(json.data.selectedCode).toBe("&number");
    expect(json.data.explanation).toBeDefined();
    expect(json.data.keyPoints).toBeDefined();
    expect(json.data.detailLevel).toBe("concise");
  });
});
