import type { Submission } from "@/types/submission";

export interface ISubmissionRepository {
  /**
   * Finds submission strictly matching submissionId AND userId for multi-tenant isolation.
   */
  findById(id: string, userId: string): Promise<Submission | null>;

  /**
   * Retrieves submissions for an authenticated user with pagination.
   */
  findByUserId(userId: string, limit?: number, offset?: number): Promise<Submission[]>;

  /**
   * Persists a new submission record with strict ownership.
   */
  create(submission: Omit<Submission, "id" | "createdAt">): Promise<Submission>;

  /**
   * Updates execution results for a submission owned by userId.
   */
  updateExecutionResult(
    id: string,
    userId: string,
    result: {
      executionStatus: Submission["executionStatus"];
      stdout: string | null;
      stderr: string | null;
      exitCode: number | null;
      executionDurationMs: number | null;
      memoryUsageKb: number | null;
    }
  ): Promise<Submission>;
}
