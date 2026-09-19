import { describe, it, expect, vi, beforeEach } from "vitest";
import { POST } from "@/app/api/hints/reveal-solution/route";
import * as sessionModule from "@/lib/auth/session";
import * as supabaseServerModule from "@/lib/auth/supabase-server";
import type { SupabaseClient } from "@supabase/supabase-js";

describe("API: POST /api/hints/reveal-solution", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("returns 401 UNAUTHORIZED when session is missing", async () => {
    vi.spyOn(sessionModule, "getAuthenticatedContext").mockResolvedValue(null);

    const request = new Request("http://localhost:3000/api/hints/reveal-solution", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        diagnosisId: "c0000000-0000-0000-0000-000000000001",
      }),
    });

    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(401);
    expect(json.success).toBe(false);
    expect(json.error.code).toBe("UNAUTHORIZED");
  });

  it("returns 400 VALIDATION_ERROR when diagnosisId is not a valid UUID", async () => {
    vi.spyOn(sessionModule, "getAuthenticatedContext").mockResolvedValue({
      userId: "usr_mock_123",
      email: "student@codedoctor.test",
      role: "student",
      provider: "email",
    });

    const request = new Request("http://localhost:3000/api/hints/reveal-solution", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        diagnosisId: "bad-uuid",
      }),
    });

    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(400);
    expect(json.success).toBe(false);
    expect(json.error.code).toBe("VALIDATION_ERROR");
  });

  it("returns 404 NOT_FOUND when diagnosis is not found", async () => {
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
                data: null,
                error: null,
              }),
            }),
          }),
        }),
      }),
    } as unknown as SupabaseClient;

    vi.spyOn(supabaseServerModule, "createSupabaseServerClient").mockResolvedValue(mockSupabase);

    const request = new Request("http://localhost:3000/api/hints/reveal-solution", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        diagnosisId: "c0000000-0000-0000-0000-000000000001",
      }),
    });

    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(404);
    expect(json.success).toBe(false);
    expect(json.error.code).toBe("NOT_FOUND");
  });
});
