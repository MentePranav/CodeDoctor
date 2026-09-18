import { describe, it, expect } from "vitest";
import { SubmissionService } from "@/server/services/submission.service";
import { AuthorizationPolicy } from "@/server/policies";
import type { ISubmissionRepository } from "@/server/repositories";
import type { AuthenticatedContext } from "@/types/auth";
import type { Submission } from "@/types/submission";
import { NotFoundError } from "@/server/errors";

// In-memory mock repository implementing ISubmissionRepository for security behavioral testing
class InMemorySubmissionRepository implements ISubmissionRepository {
  public submissions: Map<string, Submission> = new Map();
  private idCounter = 1;

  async findById(id: string, userId: string): Promise<Submission | null> {
    const sub = this.submissions.get(id);
    if (!sub || sub.userId !== userId) {
      return null;
    }
    return sub;
  }

  async findByUserId(userId: string): Promise<Submission[]> {
    return Array.from(this.submissions.values()).filter((s) => s.userId === userId);
  }

  async create(data: Omit<Submission, "id" | "createdAt">): Promise<Submission> {
    const id = `sub_${this.idCounter++}`;
    const submission: Submission = {
      ...data,
      id,
      createdAt: new Date(),
    };
    this.submissions.set(id, submission);
    return submission;
  }

  async updateExecutionResult(
    id: string,
    userId: string,
    result: Partial<Submission>
  ): Promise<Submission> {
    const existing = await this.findById(id, userId);
    if (!existing) {
      throw new NotFoundError("Submission not found");
    }
    const updated = { ...existing, ...result };
    this.submissions.set(id, updated as Submission);
    return updated as Submission;
  }
}

describe("Security & Multi-Tenant Data Isolation Test", () => {
  const attackerAuthContext: AuthenticatedContext = {
    userId: "attacker_session_id",
    role: "student",
    provider: "email",
  };

  const victimAuthContext: AuthenticatedContext = {
    userId: "victim_user_123",
    role: "student",
    provider: "google",
  };

  it("DEFENSE: discards client-provided spoofed userId during submission creation", async () => {
    const repo = new InMemorySubmissionRepository();
    const service = new SubmissionService(repo);

    // Attacker attempts to spoof victim's userId in the request payload
    const maliciousPayload = {
      userId: "victim_user_123", // Malicious spoof attempt
      language: "python" as const,
      sourceCode: "print('exploit attempt')",
      input: "",
    };

    // Act
    const createdSubmission = await service.createSubmission(
      attackerAuthContext,
      maliciousPayload as unknown as typeof maliciousPayload
    );

    // Assert: The created submission must be bound to attacker's authenticated ID, NOT the victim's
    expect(createdSubmission.userId).toBe("attacker_session_id");
    expect(createdSubmission.userId).not.toBe("victim_user_123");

    // Verify in repository storage
    const savedInDb = repo.submissions.get(createdSubmission.id);
    expect(savedInDb?.userId).toBe("attacker_session_id");
  });

  it("DEFENSE: prevents attacker from reading victim's private submission (IDOR)", async () => {
    const repo = new InMemorySubmissionRepository();
    const service = new SubmissionService(repo);

    // Setup: Victim creates a private submission
    const victimSubmission = await service.createSubmission(victimAuthContext, {
      language: "typescript",
      sourceCode: "const secret = 'private homework';",
    });

    // Act & Assert: Attacker attempts to fetch victim's submission by ID
    await expect(
      service.getSubmission(attackerAuthContext, victimSubmission.id)
    ).rejects.toThrow(NotFoundError);
  });

  it("DEFENSE: AuthorizationPolicy.enforceCreationOwner strips any userId property", () => {
    const spoofedInput = {
      userId: "target_victim_999",
      language: "python",
      sourceCode: "x = 1",
    };

    const bound = AuthorizationPolicy.enforceCreationOwner(attackerAuthContext, spoofedInput);

    expect(bound.userId).toBe("attacker_session_id");
  });
});
