import { ForbiddenError, UnauthorizedError } from "@/server/errors";
import type { AuthenticatedContext, UserRole } from "@/types/auth";

/**
 * Authorization & User Isolation Policy Engine
 *
 * Enforces strict multi-tenant boundary:
 * A user may ONLY access or mutate resources where resource.userId === authenticatedContext.userId.
 *
 * CRITICAL SECURITY INVARIANT:
 * 1. The client request MUST NEVER dictate identity via body or query parameters.
 * 2. Identity is strictly derived from the verified server-side session context.
 * 3. Any discrepancy between the target resource's owner and the authenticated context yields ForbiddenError.
 */
export class AuthorizationPolicy {
  /**
   * Asserts that an authenticated session context exists.
   */
  static assertAuthenticated(
    context: AuthenticatedContext | null | undefined
  ): asserts context is AuthenticatedContext {
    if (!context || !context.userId) {
      throw new UnauthorizedError("Authentication session is required");
    }
  }

  /**
   * Asserts that the authenticated user owns the target resource or is an admin.
   */
  static assertResourceOwnership(
    context: AuthenticatedContext,
    resourceOwnerId: string,
    resourceType = "resource"
  ): void {
    this.assertAuthenticated(context);

    if (context.role === "admin") {
      return; // Administrative override capability
    }

    if (context.userId !== resourceOwnerId) {
      // Invariant violated: User A attempting to access User B's resource
      throw new ForbiddenError(
        `Access denied: You do not have permission to access or modify this ${resourceType}`
      );
    }
  }

  /**
   * Enforces that any entity creation strictly binds the authenticated user ID as owner,
   * completely ignoring or discarding any client-submitted 'userId' in the payload.
   */
  static enforceCreationOwner<T extends Record<string, unknown>>(
    context: AuthenticatedContext,
    dto: T
  ): T & { userId: string } {
    this.assertAuthenticated(context);

    // Explicitly discard any client-provided 'userId' to prevent spoofing/IDOR
    const { userId: _discardedClientUserId, ...safeData } = dto as T & { userId?: unknown };

    return {
      ...safeData,
      userId: context.userId,
    } as T & { userId: string };
  }

  /**
   * Asserts that the user possesses a required role.
   */
  static assertRole(context: AuthenticatedContext, allowedRoles: UserRole[]): void {
    this.assertAuthenticated(context);
    if (!allowedRoles.includes(context.role)) {
      throw new ForbiddenError("Access denied: insufficient role privileges");
    }
  }
}
