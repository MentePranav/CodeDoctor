import { createSubmissionSchema, type CreateSubmissionInput } from "@/lib/validation";
import { AuthorizationPolicy } from "@/server/policies";
import type { ISubmissionRepository } from "@/server/repositories";
import type { AuthenticatedContext } from "@/types/auth";
import type { Submission } from "@/types/submission";
import { NotFoundError } from "@/server/errors";

export class SubmissionService {
  constructor(private readonly submissionRepo: ISubmissionRepository) {}

  /**
   * Creates a new code submission strictly bound to the authenticated user.
   */
  async createSubmission(
    authContext: AuthenticatedContext,
    rawInput: CreateSubmissionInput
  ): Promise<Submission> {
    // 1. Assert user session is valid
    AuthorizationPolicy.assertAuthenticated(authContext);

    // 2. Validate input schema at runtime
    const validated = createSubmissionSchema.parse(rawInput);

    // 3. Bind authenticated user identity (ignoring any spoofed userId in payload)
    const boundData = AuthorizationPolicy.enforceCreationOwner(authContext, validated);

    // 4. Persist to repository
    return this.submissionRepo.create({
      userId: boundData.userId,
      language: boundData.language,
      sourceCode: boundData.sourceCode,
      input: boundData.input || "",
      executionStatus: "pending",
      stdout: null,
      stderr: null,
      exitCode: null,
      executionDurationMs: null,
      memoryUsageKb: null,
    });
  }

  /**
   * Retrieves a single submission with strict owner isolation.
   */
  async getSubmission(authContext: AuthenticatedContext, submissionId: string): Promise<Submission> {
    AuthorizationPolicy.assertAuthenticated(authContext);

    const submission = await this.submissionRepo.findById(submissionId, authContext.userId);

    if (!submission) {
      throw new NotFoundError("Submission not found");
    }

    // Double-check ownership assertion
    AuthorizationPolicy.assertResourceOwnership(
      authContext,
      submission.userId,
      "submission"
    );

    return submission;
  }

  /**
   * Lists all submissions for the authenticated user.
   */
  async listUserSubmissions(
    authContext: AuthenticatedContext,
    limit = 20,
    offset = 0
  ): Promise<Submission[]> {
    AuthorizationPolicy.assertAuthenticated(authContext);
    return this.submissionRepo.findByUserId(authContext.userId, limit, offset);
  }
}
