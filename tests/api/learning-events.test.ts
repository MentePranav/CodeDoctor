import { describe, it, expect, vi, beforeEach } from "vitest";
import { POST } from "@/app/api/learning/events/route";
import * as sessionModule from "@/lib/auth/session";
import * as supabaseServerModule from "@/lib/auth/supabase-server";
import type { SupabaseClient } from "@supabase/supabase-js";

describe("API: POST /api/learning/events", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("returns 401 UNAUTHORIZED when session is missing", async () => {
    vi.spyOn(sessionModule, "getAuthenticatedContext").mockResolvedValue(null);

    const request = new Request("http://localhost:3000/api/learning/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        topicId: "variables",
        eventType: "INDEPENDENT_SUCCESS",
      }),
    });

    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(401);
    expect(json.success).toBe(false);
    expect(json.error.code).toBe("UNAUTHORIZED");
  });

  it("returns 400 CLIENT_CONTROLLED_MASTERY_FORBIDDEN when client attempts to inject arbitrary mastery score", async () => {
    vi.spyOn(sessionModule, "getAuthenticatedContext").mockResolvedValue({
      userId: "usr_student_123",
      email: "student@codedoctor.test",
      role: "student",
      provider: "email",
    });

    const request = new Request("http://localhost:3000/api/learning/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        topicId: "variables",
        eventType: "INDEPENDENT_SUCCESS",
        mastery: 0.99, // FORBIDDEN!
      }),
    });

    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(400);
    expect(json.success).toBe(false);
    expect(json.error.code).toBe("CLIENT_CONTROLLED_MASTERY_FORBIDDEN");
  });

  it("returns 400 CLIENT_CONTROLLED_MASTERY_FORBIDDEN when client supplies independentSuccess flag", async () => {
    vi.spyOn(sessionModule, "getAuthenticatedContext").mockResolvedValue({
      userId: "usr_student_123",
      email: "student@codedoctor.test",
      role: "student",
      provider: "email",
    });

    const request = new Request("http://localhost:3000/api/learning/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        topicId: "variables",
        eventType: "INDEPENDENT_SUCCESS",
        independentSuccess: true, // FORBIDDEN!
      }),
    });

    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(400);
    expect(json.success).toBe(false);
    expect(json.error.code).toBe("CLIENT_CONTROLLED_MASTERY_FORBIDDEN");
  });

  it("returns 400 VALIDATION_ERROR when eventType is invalid", async () => {
    vi.spyOn(sessionModule, "getAuthenticatedContext").mockResolvedValue({
      userId: "usr_student_123",
      email: "student@codedoctor.test",
      role: "student",
      provider: "email",
    });

    const request = new Request("http://localhost:3000/api/learning/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        topicId: "variables",
        eventType: "INVALID_EVENT_TYPE",
      }),
    });

    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(400);
    expect(json.success).toBe(false);
    expect(json.error.code).toBe("VALIDATION_ERROR");
  });

  it("returns 200 OK and persists event when payload is valid", async () => {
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

    const mockCreatedEvent = {
      id: "ev_101",
      user_id: validUserId,
      topic_id: "variables",
      submission_id: null,
      diagnosis_id: null,
      event_type: "INDEPENDENT_SUCCESS",
      hint_level: null,
      metadata: null,
      created_at: new Date().toISOString(),
    };

    const mockMasteryRow = {
      user_id: validUserId,
      topic_id: "variables",
      mastery_score: 0.5,
      evidence_count: 1,
      independent_success_count: 1,
      assisted_success_count: 0,
      failure_count: 0,
      solution_reveal_count: 0,
      confidence_level: "low",
      recent_trend: "insufficient_data",
      last_assessed_at: new Date().toISOString(),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    const mockSupabase = {
      from: vi.fn().mockImplementation((table: string) => {
        if (table === "topics") {
          return {
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                maybeSingle: vi.fn().mockResolvedValue({ data: mockTopic, error: null }),
              }),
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
        if (table === "learning_events") {
          return {
            insert: vi.fn().mockReturnValue({
              select: vi.fn().mockReturnValue({
                single: vi.fn().mockResolvedValue({ data: mockCreatedEvent, error: null }),
              }),
            }),
            select: vi.fn().mockReturnValue({
              eq: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  order: vi.fn().mockResolvedValue({ data: [mockCreatedEvent], error: null }),
                }),
              }),
            }),
          };
        }
        if (table === "topic_mastery") {
          return {
            upsert: vi.fn().mockReturnValue({
              select: vi.fn().mockReturnValue({
                single: vi.fn().mockResolvedValue({ data: mockMasteryRow, error: null }),
              }),
            }),
          };
        }
        return {};
      }),
    } as unknown as SupabaseClient;

    vi.spyOn(supabaseServerModule, "createSupabaseServerClient").mockResolvedValue(mockSupabase);

    const request = new Request("http://localhost:3000/api/learning/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        topicId: "variables",
        eventType: "INDEPENDENT_SUCCESS",
      }),
    });

    const response = await POST(request);
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(json.success).toBe(true);
    expect(json.data.conceptId).toBe("variables");
  });
});
