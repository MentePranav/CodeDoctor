import { describe, it, expect, vi, beforeEach } from "vitest";
import { GET } from "@/app/api/progress/route";
import * as sessionModule from "@/lib/auth/session";
import * as supabaseServerModule from "@/lib/auth/supabase-server";
import type { SupabaseClient } from "@supabase/supabase-js";

describe("API: GET /api/progress", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("returns 401 UNAUTHORIZED when session is unauthenticated", async () => {
    vi.spyOn(sessionModule, "getAuthenticatedContext").mockResolvedValue(null);

    const response = await GET();
    const json = await response.json();

    expect(response.status).toBe(401);
    expect(json.success).toBe(false);
    expect(json.error.code).toBe("UNAUTHORIZED");
  });

  it("returns 200 OK with StudentProgressAnalytics when authenticated", async () => {
    const validUserId = "usr_student_progress_123";
    vi.spyOn(sessionModule, "getAuthenticatedContext").mockResolvedValue({
      userId: validUserId,
      email: "student@codedoctor.test",
      role: "student",
      provider: "email",
    });

    const mockTopics = [
      {
        id: "variables",
        slug: "variables",
        name: "Variables",
        description: "Variables description",
        category: "fundamentals",
        created_at: new Date().toISOString(),
      },
    ];

    const mockSupabase = {
      from: vi.fn().mockImplementation((table: string) => {
        if (table === "topics") {
          return {
            select: vi.fn().mockReturnValue({
              order: vi.fn().mockResolvedValue({ data: mockTopics, error: null }),
            }),
          };
        }
        if (table === "topic_prerequisites") {
          return {
            select: vi.fn().mockResolvedValue({ data: [], error: null }),
          };
        }
        if (table === "topic_mastery") {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                order: vi.fn().mockResolvedValue({ data: [], error: null }),
              }),
            }),
          };
        }
        if (table === "learning_events") {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                order: vi.fn().mockResolvedValue({ data: [], error: null }),
              }),
            }),
          };
        }
        if (table === "submissions") {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                order: vi.fn().mockReturnValue({
                  range: vi.fn().mockResolvedValue({ data: [], error: null }),
                }),
              }),
            }),
          };
        }
        if (table === "diagnoses") {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                order: vi.fn().mockReturnValue({
                  limit: vi.fn().mockResolvedValue({ data: [], error: null }),
                }),
              }),
            }),
          };
        }
        return {
          select: vi.fn().mockResolvedValue({ data: [], error: null }),
        };
      }),
    } as unknown as SupabaseClient;

    vi.spyOn(supabaseServerModule, "createSupabaseServerClient").mockResolvedValue(mockSupabase);

    const response = await GET();
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(json.success).toBe(true);
    expect(json.data.userId).toBe(validUserId);
    expect(json.data.overview).toBeDefined();
    expect(json.data.mastery).toBeDefined();
    expect(json.data.misconceptions).toBeDefined();
    expect(json.data.recentActivity).toBeDefined();
  });
});
