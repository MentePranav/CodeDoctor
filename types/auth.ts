/**
 * CodeDoctor Authentication & User Domain Models
 *
 * NOTE: CodeDoctor delegates credential management to Supabase / Auth providers.
 * Passwords are NEVER stored, processed, or represented within application domain models.
 */

export type AuthProvider = "google" | "email" | "phone" | "anonymous" | "demo";


export type UserRole = "student" | "educator" | "admin";

export interface User {
  /** Unique primary identifier (UUID v4) */
  id: string;
  /** Primary contact email (if authenticated via email/Google) */
  email: string | null;
  /** Primary contact phone (if authenticated via phone OTP) */
  phone: string | null;
  /** Primary identity provider */
  authProvider: AuthProvider;
  /** Role in the platform */
  role: UserRole;
  /** Display name chosen or provided by auth provider */
  displayName: string | null;
  /** Timestamp when user profile was initialized */
  createdAt: Date;
  /** Timestamp when user profile was last updated */
  updatedAt: Date;
}

export interface AuthSession {
  /** Authenticated user identity */
  user: User;
  /** JWT access token expiration timestamp */
  expiresAt: Date;
  /** Session creation timestamp */
  issuedAt: Date;
}

export interface AuthenticatedContext {
  /** Verified user identifier extracted from validated server-side session */
  userId: string;
  /** Primary contact email (if authenticated via email/Google) */
  email?: string | null;
  /** Verified user role */
  role: UserRole;
  /** Auth provider used */
  provider: AuthProvider;
  /** Display name if available from session */
  displayName?: string | null;
}
