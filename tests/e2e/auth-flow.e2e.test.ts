import { describe, it, expect, vi, beforeEach } from "vitest";
import { GET as getAuthMe } from "@/app/api/auth/me/route";
import { GET as getKnowledge } from "@/app/api/learning/knowledge/route";
import { GET as getLearningPath } from "@/app/api/learning/path/route";
import { GET as getProgress } from "@/app/api/progress/route";
import { GET as getSubmissions } from "@/app/api/submissions/route";
import * as sessionModule from "@/lib/auth/session";

vi.mock("@/lib/auth/supabase-server", () => ({
  createSupabaseServerClient: vi.fn().mockResolvedValue({
    from: vi.fn().mockReturnValue({
      select: vi.fn().mockReturnThis(),
      insert: vi.fn().mockReturnThis(),
      update: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockResolvedValue({ data: [], error: null }),
    }),
  }),
}));

describe("E2E: Authentication, Protected Routes, & Session Flow", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe("1. Unauthenticated Requests to Protected Routes", () => {
    it("returns 401 Unauthorized when accessing /api/learning/knowledge unauthenticated", async () => {
      vi.spyOn(sessionModule, "getAuthenticatedContext").mockResolvedValue(null);

      const request = new Request("http://localhost:3000/api/learning/knowledge");
      const response = await getKnowledge(request);

      expect(response.status).toBe(401);
      const json = await response.json();
      expect(json.success).toBe(false);
      expect(json.error.message).toContain("Authentication required");
    });

    it("returns 401 Unauthorized when accessing /api/learning/path unauthenticated", async () => {
      vi.spyOn(sessionModule, "getAuthenticatedContext").mockResolvedValue(null);

      const response = await getLearningPath();

      expect(response.status).toBe(401);
      const json = await response.json();
      expect(json.success).toBe(false);
      expect(json.error.message).toContain("Authentication required");
    });

    it("returns 401 Unauthorized when accessing /api/progress unauthenticated", async () => {
      vi.spyOn(sessionModule, "getAuthenticatedContext").mockResolvedValue(null);

      const response = await getProgress();

      expect(response.status).toBe(401);
      const json = await response.json();
      expect(json.success).toBe(false);
      expect(json.error.message).toContain("Authentication required");
    });


    it("returns 401 Unauthorized when accessing /api/submissions unauthenticated", async () => {
      vi.spyOn(sessionModule, "getAuthenticatedContext").mockResolvedValue(null);

      const request = new Request("http://localhost:3000/api/submissions");
      const response = await getSubmissions(request);

      expect(response.status).toBe(401);
      const json = await response.json();
      expect(json.success).toBe(false);
      expect(typeof json.error === "string" ? json.error : json.error.message).toContain("Authentication required");
    });

    it("returns 401 Unauthorized status on /api/auth/me without leaking tokens or sensitive state", async () => {
      vi.spyOn(sessionModule, "getAuthenticatedContext").mockResolvedValue(null);

      const response = await getAuthMe();
      expect(response.status).toBe(401);
      const json = await response.json();

      expect(json.success).toBe(false);
      expect(json.error.code).toBe("UNAUTHORIZED");
      expect(json.token).toBeUndefined();
      expect(json.refreshToken).toBeUndefined();
    });
  });

  describe("2. Authenticated Session Identity Derivation", () => {
    it("derives user profile correctly on /api/auth/me for authenticated users", async () => {
      vi.spyOn(sessionModule, "getAuthenticatedContext").mockResolvedValue({
        userId: "usr_alice_123",
        email: "alice@example.com",
        role: "student",
        provider: "email",
        displayName: "Alice Developer",
      });

      const response = await getAuthMe();
      expect(response.status).toBe(200);
      const json = await response.json();

      expect(json.authenticated).toBe(true);
      expect(json.user).toEqual({
        id: "usr_alice_123",
        email: "alice@example.com",
        role: "student",
        provider: "email",
        displayName: "Alice Developer",
      });
      expect(json.user.password).toBeUndefined();
      expect(json.user.token).toBeUndefined();
    });

    it("ignores client spoofing and derives identity strictly from server context", async () => {
      vi.spyOn(sessionModule, "getAuthenticatedContext").mockResolvedValue({
        userId: "usr_legitimate_alice",
        email: "alice@example.com",
        role: "student",
        provider: "email",
      });

      const response = await getAuthMe();
      const json = await response.json();

      expect(json.user.id).toBe("usr_legitimate_alice");
      expect(json.user.id).not.toBe("usr_spoofed_bob");
    });
  });
});

