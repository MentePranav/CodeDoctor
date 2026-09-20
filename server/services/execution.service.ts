import { createSubmissionSchema, type CreateSubmissionInput } from "@/lib/validation";
import { AuthorizationPolicy } from "@/server/policies";
import type { ISubmissionRepository } from "@/server/repositories";
import type { AuthenticatedContext } from "@/types/auth";
import type { ExecutionStatus, SupportedLanguage } from "@/types/submission";
import { AppError } from "@/server/errors";
import {
  type IExecutionBackend,
  getExecutionBackend,
} from "@/lib/execution/sandbox";
import { globalConcurrencyGuard } from "@/lib/execution/concurrency-guard";
import { isLanguageSupported } from "@/config/languages";
import { EXECUTION_CONSTRAINTS } from "@/config/constants";

export interface ExecutionResultDTO {
  submissionId: string;
  userId: string;
  language: SupportedLanguage;
  status: ExecutionStatus;
  stdout: string;
  stderr: string;
  exitCode: number | null;
  executionDurationMs: number | null;
  memoryUsageKb: number | null;
  createdAt: Date;
}

export class ExecutionService {
  constructor(
    private readonly submissionRepo: ISubmissionRepository,
    private readonly executionBackend: IExecutionBackend = getExecutionBackend()
  ) {}

  /**
   * Orchestrates the complete validated execution and submission persistence lifecycle.
   */
  async runCode(
    authContext: AuthenticatedContext,
    rawInput: CreateSubmissionInput
  ): Promise<ExecutionResultDTO> {
    // 1. Assert user session is valid
    AuthorizationPolicy.assertAuthenticated(authContext);

    // 2. Validate input schema at runtime
    const validated = createSubmissionSchema.parse(rawInput);

    // 3. Verify language is actively supported
    if (!isLanguageSupported(validated.language)) {
      throw new AppError(
        `Language '${validated.language}' is not currently supported for execution. Supported languages: C.`,
        400,
        "UNSUPPORTED_LANGUAGE"
      );
    }

    // 4. Bind authenticated user identity (server-derived, ignoring any client spoofing)
    const boundData = AuthorizationPolicy.enforceCreationOwner(authContext, validated);

    // 5. Acquire concurrency slot for user
    const releaseSlot = globalConcurrencyGuard.acquire(authContext.userId);

    try {
      // 6. Persist initial submission with pending status
      const submission = await this.submissionRepo.create({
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

      // 7. Execute via execution boundary backend
      const execResult = await this.executionBackend.execute({
        language: boundData.language,
        sourceCode: boundData.sourceCode,
        stdin: boundData.input,
        timeoutMs: EXECUTION_CONSTRAINTS.DEFAULT_TIMEOUT_MS,
      });

      // 8. Enforce response output size limits
      const maxLen = EXECUTION_CONSTRAINTS.MAX_OUTPUT_LENGTH;
      const stdout =
        execResult.stdout.length > maxLen
          ? execResult.stdout.slice(0, maxLen) + "\n...[stdout truncated]"
          : execResult.stdout;
      const stderr =
        execResult.stderr.length > maxLen
          ? execResult.stderr.slice(0, maxLen) + "\n...[stderr truncated]"
          : execResult.stderr;

      // 9. Persist execution results to repository
      const updated = await this.submissionRepo.updateExecutionResult(
        submission.id,
        authContext.userId,
        {
          executionStatus: execResult.status,
          stdout: stdout || null,
          stderr: stderr || null,
          exitCode: execResult.exitCode,
          executionDurationMs: execResult.durationMs,
          memoryUsageKb: execResult.memoryKb,
        }
      );

      return {
        submissionId: updated.id,
        userId: updated.userId,
        language: updated.language,
        status: updated.executionStatus,
        stdout: updated.stdout || "",
        stderr: updated.stderr || "",
        exitCode: updated.exitCode,
        executionDurationMs: updated.executionDurationMs,
        memoryUsageKb: updated.memoryUsageKb,
        createdAt: updated.createdAt,
      };
    } finally {
      releaseSlot();
    }
  }
}
