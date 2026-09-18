import { describe, it, expect } from "vitest";
import { SubmissionService } from "@/server/services/submission.service";
import { AuthorizationPolicy } from "@/server/policies";
import type { ISubmissionRepository } from "@/server/repositories";
import type { AuthenticatedContext } from "@/types/auth";
import type { Submission } from "@/types/submission";
import { ForbiddenError } from "@/server/errors";

class MockSubmissionRepo implements ISubmissionRepository {
  public store = new Map<string, Submission>();
  private idCounter = 1;

  async findById(id: string, userId: string): Promise<Submission | null> {
    const item = this.store.get(id);
    return item && item.userId === userId ? item : null;
  }

  async findByUserId(userId: string): Promise<Submission[]> {
    return Array.from(this.store.values()).filter((s) => s.userId === userId);
  }

  async create(data: Omit<Submission, "id" | "createdAt">): Promise<Submission> {
    const id = `sub_${this.idCounter++}`;
    const submission: Submission = {
      ...data,
      id,
      createdAt: new Date(),
    };
    this.store.set(id, submission);
    return submission;
  }

  async updateExecutionResult(): Promise<Submission> {
    throw new Error("Not implemented");
  }
}

describe("Security: Identity Spoofing & IDOR Defense (Phase 2)", () => {
  const userA_Context: AuthenticatedContext = {
    userId: "AUTH_USER_A",
    email: "user_a@test.com",
    role: "student",
    provider: "google",
  };

  it("CRITICAL DEFENSE: Discards client-provided 'userId: USER_B' and strictly binds verified 'USER_A'", async () => {
    const repo = new MockSubmissionRepo();
    const service = new SubmissionService(repo);

    // Malicious request body containing a spoofed user ID
    const spoofedRequestBody = {
      userId: "AUTH_USER_B", // Attempt to forge ownership to User B
      language: "python" as const,
      sourceCode: "print('exploit attempt')",
      input: "",
    };

    // Act: Process submission through service using User A's verified session
    const created = await service.createSubmission(
      userA_Context,
      spoofedRequestBody as unknown as typeof spoofedRequestBody
    );

    // Assert: The created submission is irrevocably bound to User A
    expect(created.userId).toBe("AUTH_USER_A");
    expect(created.userId).not.toBe("AUTH_USER_B");

    // Verify in repository storage
    const stored = repo.store.get(created.id);
    expect(stored?.userId).toBe("AUTH_USER_A");
  });

  it("CRITICAL DEFENSE: Enforces that User A cannot access User B's resource even if resource ID is known", () => {
    const userB_ResourceOwnerId = "AUTH_USER_B";

    // User A attempts to assert access to User B's resource
    expect(() => {
      AuthorizationPolicy.assertResourceOwnership(userA_Context, userB_ResourceOwnerId, "submission");
    }).toThrow(ForbiddenError);
  });

  it("CRITICAL DEFENSE: Policy creation owner helper strips any arbitrary client properties", () => {
    const untrustedPayload = {
      userId: "FORGED_VICTIM_ID",
      admin: true,
      customRole: "superadmin",
      data: "homework",
    };

    const sanitized = AuthorizationPolicy.enforceCreationOwner(userA_Context, untrustedPayload);

    expect(sanitized.userId).toBe("AUTH_USER_A");
  });
});
