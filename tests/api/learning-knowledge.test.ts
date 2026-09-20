import { describe, it, expect, vi, beforeEach } from "vitest";
import { GET } from "@/app/api/learning/knowledge/route";
import * as sessionModule from "@/lib/auth/session";
import * as supabaseServerModule from "@/lib/auth/supabase-server";
import type { SupabaseClient } from "@supabase/supabase-js";

describe("API: GET /api/learning/knowledge", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("returns 401 UNAUTHORIZED when session is unauthenticated", async () => {
    vi.spyOn(sessionModule, "getAuthenticatedContext").mockResolvedValue(null);

    const request = new Request("http://localhost:3000/api/learning/knowledge");
    const response = await GET(request);
    const json = await response.json();

    expect(response.status).toBe(401);
    expect(json.success).toBe(false);
    expect(json.error.code).toBe("UNAUTHORIZED");
  });

  it("returns 200 OK with full student knowledge summary when authenticated", async () => {
    const validUserId = "usr_student_123";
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
      {
        id: "conditions",
        slug: "conditions",
        name: "Conditions",
        description: "Conditions description",
        category: "fundamentals",
        created_at: new Date().toISOString(),
      },
    ];

    const mockPrereqs = [
      {
        topic_id: "conditions",
        prerequisite_id: "variables",
      },
    ];

    const mockMasteries = [
      {
        user_id: validUserId,
        topic_id: "variables",
        mastery_score: 0.85,
        evidence_count: 5,
        independent_success_count: 4,
        assisted_success_count: 1,
        failure_count: 0,
        solution_reveal_count: 0,
        confidence_level: "moderate",
        recent_trend: "improving",
        last_assessed_at: new Date().toISOString(),
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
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
            select: vi.fn().mockResolvedValue({ data: mockPrereqs, error: null }),
          };
        }
        if (table === "topic_mastery") {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                order: vi.fn().mockResolvedValue({ data: mockMasteries, error: null }),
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

    const request = new Request("http://localhost:3000/api/learning/knowledge");
    const response = await GET(request);
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(json.success).toBe(true);
    expect(json.data.totalTopics).toBe(2);
    expect(json.data.topics).toHaveLength(2);
    expect(json.data.topics[0].topicId).toBe("variables");
    expect(json.data.topics[0].masteryPercentage).toBe(85);
  });

  it("returns 200 OK with single topic breakdown when topicId is queried", async () => {
    const validUserId = "usr_student_123";
    vi.spyOn(sessionModule, "getAuthenticatedContext").mockResolvedValue({
      userId: validUserId,
      email: "student@codedoctor.test",
      role: "student",
      provider: "email",
    });

    const mockTopic = {
      id: "variables",
      slug: "variables",
      name: "Variables",
      description: "Variables description",
      category: "fundamentals",
      created_at: new Date().toISOString(),
    };

    const mockSupabase = {
      from: vi.fn().mockImplementation((table: string) => {
        if (table === "topics") {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                maybeSingle: vi.fn().mockResolvedValue({ data: mockTopic, error: null }),
              }),
              order: vi.fn().mockResolvedValue({ data: [mockTopic], error: null }),
            }),
          };
        }
        if (table === "topic_prerequisites") {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockResolvedValue({ data: [], error: null }),
            }),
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
                eq: vi.fn().mockReturnValue({
                  order: vi.fn().mockResolvedValue({ data: [], error: null }),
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

    const request = new Request("http://localhost:3000/api/learning/knowledge?topicId=variables");
    const response = await GET(request);
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(json.success).toBe(true);
    expect(json.data.topicId).toBe("variables");
    expect(json.data.topicName).toBe("Variables");
    expect(json.data.masteryScore).toBe(0.0);
  });
});
