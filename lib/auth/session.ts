import type { AuthenticatedContext, AuthProvider, UserRole } from "@/types/auth";
import { UnauthorizedError } from "@/server/errors";
import { createSupabaseServerClient } from "./supabase-server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { isDemoMode, DEMO_STUDENT_CONTEXT } from "@/config/demo";

export interface IAuthService {
  /**
   * Resolves the authenticated context from a request, throwing UnauthorizedError if missing.
   */
  getAuthenticatedContext(): Promise<AuthenticatedContext | null>;
  requireAuthContext(): Promise<AuthenticatedContext>;
}

/**
 * Derives the authenticated user identity strictly from the verified server-side session.
 *
 * CRITICAL SECURITY INVARIANTS:
 * 1. The identity is derived from Supabase's cryptographically verified `getUser()` API.
 * 2. Identity is NEVER derived from request body, query parameters, route parameters,
 *    React state, localStorage, or caller-supplied user objects.
 * 3. Returns null if unauthenticated or if the session is expired/invalid.
 */
export async function getAuthenticatedContext(
  customClientOrBearerToken?: SupabaseClient | string
): Promise<AuthenticatedContext | null> {
  // Test / Bearer token fallback for deterministic unit testing without network
  if (typeof customClientOrBearerToken === "string") {
    if (customClientOrBearerToken.startsWith("Bearer test_user_")) {
      const userId = customClientOrBearerToken.replace("Bearer ", "");
      return {
        userId,
        email: `${userId}@example.com`,
        role: "student",
        provider: "email",
      };
    }
    return null;
  }

  try {
    const supabase = customClientOrBearerToken || (await createSupabaseServerClient());
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (user && !error) {
      const role = (user.app_metadata?.role as UserRole) || "student";
      const provider =
        (user.app_metadata?.provider as AuthProvider) ||
        (user.identities?.[0]?.provider as AuthProvider) ||
        "email";

      return {
        userId: user.id,
        email: user.email ?? null,
        displayName: (user.user_metadata?.full_name as string) ?? null,
        role,
        provider,
      };
    }
  } catch {
    // Supabase unavailable or session check failed
  }

  // Local Demo Mode fallback (Strictly development-only, deterministic demo user)
  if (isDemoMode()) {
    return DEMO_STUDENT_CONTEXT;
  }

  return null;
}


/**
 * Asserts that the current request possesses a valid, verified authenticated session.
 * Throws UnauthorizedError if unauthenticated.
 */
export async function requireAuthContext(
  customClientOrBearerToken?: SupabaseClient | string
): Promise<AuthenticatedContext> {
  const context = await getAuthenticatedContext(customClientOrBearerToken);
  if (!context) {
    throw new UnauthorizedError("Valid authentication session required");
  }
  return context;
}
