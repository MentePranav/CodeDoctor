import { describe, it, expect, vi, beforeEach } from "vitest";
import { GET } from "@/app/api/auth/me/route";
import * as sessionModule from "@/lib/auth/session";

describe("Protected API Verification: /api/auth/me", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("returns 200 with sanitized user identity when session is authenticated", async () => {
    vi.spyOn(sessionModule, "getAuthenticatedContext").mockResolvedValue({
      userId: "usr_verified_999",
      email: "student@codedoctor.io",
      role: "student",
      provider: "google",
      displayName: "Verified Student",
    });

    const response = await GET();
    expect(response.status).toBe(200);

    const body = await response.json();
    expect(body.authenticated).toBe(true);
    expect(body.user).toEqual({
      id: "usr_verified_999",
      email: "student@codedoctor.io",
      role: "student",
      provider: "google",
      displayName: "Verified Student",
    });

    // Verify Token Secrecy: No sensitive Supabase internals are present
    const serialized = JSON.stringify(body);
    expect(serialized).not.toContain("access_token");
    expect(serialized).not.toContain("refresh_token");
    expect(serialized).not.toContain("SUPABASE_SERVICE_ROLE_KEY");
    expect(serialized).not.toContain("password");
  });

  it("returns 401 Unauthorized when session is unauthenticated", async () => {
    vi.spyOn(sessionModule, "getAuthenticatedContext").mockResolvedValue(null);

    const response = await GET();
    expect(response.status).toBe(401);

    const body = await response.json();
    expect(body.success).toBe(false);
    expect(body.error.code).toBe("UNAUTHORIZED");
    expect(body.error.message).toContain("Authentication required");
    expect(body.error.requestId).toBeDefined();
  });
});
