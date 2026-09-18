/**
 * CodeDoctor Submission Domain Model
 *
 * CRITICAL INVARIANT:
 * Every submission MUST belong to exactly one authenticated user (userId).
 */

export type SupportedLanguage =
  | "python"
  | "javascript"
  | "typescript"
  | "java"
  | "cpp"
  | "c"
  | "rust"
  | "go";

export type ExecutionStatus =
  | "pending"
  | "queued"
  | "running"
  | "completed"
  | "compile_error"
  | "runtime_error"
  | "time_limit_exceeded"
  | "memory_limit_exceeded"
  | "system_error";

export interface Submission {
  /** Unique primary identifier for this code run/submission */
  id: string;
  /**
   * Verified user owner.
   * A submission MUST belong to exactly one authenticated user.
   */
  userId: string;
  /** Programming language of the source code */
  language: SupportedLanguage;
  /** Raw student source code */
  sourceCode: string;
  /** Standard input (stdin) provided by the student */
  input: string;
  /** High-level execution status */
  executionStatus: ExecutionStatus;
  /** Captured standard output */
  stdout: string | null;
  /** Captured standard error or compiler diagnostics */
  stderr: string | null;
  /** Process exit code (0 for clean execution) */
  exitCode: number | null;
  /** Wall-clock execution time in milliseconds */
  executionDurationMs: number | null;
  /** Peak memory usage placeholder in kilobytes */
  memoryUsageKb: number | null;
  /** Timestamp when submission was created */
  createdAt: Date;
}

export interface CreateSubmissionDTO {
  language: SupportedLanguage;
  sourceCode: string;
  input?: string;
}
