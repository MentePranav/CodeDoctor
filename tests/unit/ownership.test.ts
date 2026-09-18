import { describe, it, expect } from "vitest";
import { AuthorizationPolicy } from "@/server/policies";
import { ForbiddenError, UnauthorizedError } from "@/server/errors";
import type { AuthenticatedContext } from "@/types/auth";
import type { Submission } from "@/types/submission";

describe("Domain Ownership Invariants", () => {
  const aliceContext: AuthenticatedContext = {
    userId: "user_alice_123",
    role: "student",
    provider: "google",
  };

  const bobContext: AuthenticatedContext = {
    userId: "user_bob_456",
    role: "student",
    provider: "email",
  };

  const adminContext: AuthenticatedContext = {
    userId: "user_admin_999",
    role: "admin",
    provider: "google",
  };

  const aliceSubmission: Submission = {
    id: "sub_1",
    userId: "user_alice_123",
    language: "python",
    sourceCode: "print('hello')",
    input: "",
    executionStatus: "completed",
    stdout: "hello\n",
    stderr: null,
    exitCode: 0,
    executionDurationMs: 42,
    memoryUsageKb: 1024,
    createdAt: new Date(),
  };

  it("permits owner to access their own resource", () => {
    expect(() => {
      AuthorizationPolicy.assertResourceOwnership(aliceContext, aliceSubmission.userId, "submission");
    }).not.toThrow();
  });

  it("denies access when a different user attempts to access another user's resource", () => {
    expect(() => {
      AuthorizationPolicy.assertResourceOwnership(bobContext, aliceSubmission.userId, "submission");
    }).toThrow(ForbiddenError);
  });

  it("permits admin role to access user resources for support/moderation", () => {
    expect(() => {
      AuthorizationPolicy.assertResourceOwnership(adminContext, aliceSubmission.userId, "submission");
    }).not.toThrow();
  });

  it("throws UnauthorizedError when session context is missing", () => {
    expect(() => {
      AuthorizationPolicy.assertAuthenticated(null);
    }).toThrow(UnauthorizedError);
  });
});
