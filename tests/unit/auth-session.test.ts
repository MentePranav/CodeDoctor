import { describe, it, expect } from "vitest";
import { getAuthenticatedContext, requireAuthContext } from "@/lib/auth/session";
import { UnauthorizedError } from "@/server/errors";
import type { SupabaseClient } from "@supabase/supabase-js";

describe("Server-Side Authenticated Identity (getAuthenticatedContext)", () => {
  it("derives authenticated identity correctly from a verified Supabase session", async () => {
    // Mock Supabase client with valid authenticated user
    const mockSupabase = {
      auth: {
        getUser: async () => ({
          data: {
            user: {
              id: "usr_supabase_123",
              email: "student@university.edu",
              user_metadata: { full_name: "Sarah Student" },
              app_metadata: { role: "student", provider: "google" },
            },
          },
          error: null,
        }),
      },
    } as unknown as SupabaseClient;

    const context = await getAuthenticatedContext(mockSupabase);

    expect(context).not.toBeNull();
    expect(context?.userId).toBe("usr_supabase_123");
    expect(context?.email).toBe("student@university.edu");
    expect(context?.role).toBe("student");
    expect(context?.provider).toBe("google");
    expect(context?.displayName).toBe("Sarah Student");
  });

  it("returns null when no authenticated session exists", async () => {
    const mockSupabase = {
      auth: {
        getUser: async () => ({
          data: { user: null },
          error: { message: "No session found", status: 400 },
        }),
      },
    } as unknown as SupabaseClient;

    const context = await getAuthenticatedContext(mockSupabase);
    expect(context).toBeNull();
  });

  it("throws UnauthorizedError when requireAuthContext is called on an unauthenticated session", async () => {
    const mockSupabase = {
      auth: {
        getUser: async () => ({
          data: { user: null },
          error: { message: "Invalid JWT token", status: 401 },
        }),
      },
    } as unknown as SupabaseClient;

    await expect(requireAuthContext(mockSupabase)).rejects.toThrow(UnauthorizedError);
  });

  it("resolves test token deterministically in test environment", async () => {
    const context = await getAuthenticatedContext("Bearer test_user_alpha");

    expect(context).not.toBeNull();
    expect(context?.userId).toBe("test_user_alpha");
    expect(context?.email).toBe("test_user_alpha@example.com");
  });
});
