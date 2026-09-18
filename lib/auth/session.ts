import type { AuthenticatedContext, AuthSession } from "@/types/auth";
import { UnauthorizedError } from "@/server/errors";

export interface IAuthService {
  /**
   * Validates session token from request cookies/headers and returns the verified context.
   */
  verifySession(token: string): Promise<AuthSession | null>;

  /**
   * Resolves the authenticated context from a request, throwing UnauthorizedError if missing.
   */
  getAuthenticatedContext(token?: string): Promise<AuthenticatedContext>;
}

/**
 * Placeholder server-side session resolver for Phase 1.
 * In Phase 2, this will verify Supabase JWTs or session cookies.
 */
export async function getSessionContext(
  bearerTokenOrCookie?: string
): Promise<AuthenticatedContext | null> {
  if (!bearerTokenOrCookie) {
    return null;
  }

  // Demonstration stub for Phase 1 testing
  if (bearerTokenOrCookie.startsWith("Bearer test_user_")) {
    const userId = bearerTokenOrCookie.replace("Bearer ", "");
    return {
      userId,
      role: "student",
      provider: "email",
    };
  }

  return null;
}

export async function requireAuthContext(
  bearerTokenOrCookie?: string
): Promise<AuthenticatedContext> {
  const context = await getSessionContext(bearerTokenOrCookie);
  if (!context) {
    throw new UnauthorizedError("Valid authentication token or session cookie required");
  }
  return context;
}
