import { aiDiagnosisResponseSchema } from "@/lib/validation";
import { AuthorizationPolicy } from "@/server/policies";
import type { IDiagnosisRepository, ISubmissionRepository } from "@/server/repositories";
import type { AuthenticatedContext } from "@/types/auth";
import type { Diagnosis } from "@/types/diagnosis";
import { NotFoundError } from "@/server/errors";
import {
  type IDiagnosticianProvider,
  type DiagnosticianInput,
  createDiagnosticianProvider,
} from "@/lib/ai";

export class DoctorService {
  constructor(
    private readonly diagnosisRepo: IDiagnosisRepository,
    private readonly submissionRepo: ISubmissionRepository,
    private readonly aiProvider: IDiagnosticianProvider = createDiagnosticianProvider()
  ) {}

  /**
   * Generates or retrieves a CodeDoctor pedagogical diagnosis for a user submission.
   *
   * SECURITY INVARIANTS:
   * 1. The user must be authenticated.
   * 2. The submission MUST belong to the authenticated user (verified via repository & policy).
   * 3. The AI output is treated as UNTRUSTED and validated against Zod schema before storage.
   */
  async getDiagnosisForSubmission(
    authContext: AuthenticatedContext,
    submissionId: string
  ): Promise<Diagnosis> {
    // 1. Assert user session is valid
    AuthorizationPolicy.assertAuthenticated(authContext);

    // 2. Retrieve submission strictly scoped to authenticated user ID
    const submission = await this.submissionRepo.findById(submissionId, authContext.userId);
    if (!submission) {
      throw new NotFoundError("Submission not found or access denied");
    }

    // 3. Re-verify resource ownership invariant
    AuthorizationPolicy.assertResourceOwnership(authContext, submission.userId, "submission");

    // 4. Return cached diagnosis if one was already generated
    const existing = await this.diagnosisRepo.findBySubmissionId(submissionId, authContext.userId);
    if (existing) {
      return existing;
    }

    // 5. Build sanitized AI input (zero tokens, passwords, or credentials)
    const aiInput: DiagnosticianInput = {
      language: submission.language,
      sourceCode: submission.sourceCode,
      stdin: submission.input,
      executionStatus: submission.executionStatus,
      stdout: submission.stdout,
      stderr: submission.stderr,
      exitCode: submission.exitCode,
      executionDurationMs: submission.executionDurationMs,
    };

    // 6. Call untrusted AI boundary
    const rawAnalysis = await this.aiProvider.diagnose(aiInput);

    // 7. Strictly validate raw AI response with runtime schema
    const validatedAnalysis = aiDiagnosisResponseSchema.parse(rawAnalysis);

    // 8. Persist validated diagnosis to repository (bound to authContext.userId)
    return this.diagnosisRepo.create({
      submissionId: submission.id,
      userId: authContext.userId,
      bugCategory: validatedAnalysis.bugCategory,
      severity: validatedAnalysis.severity,
      rootCause: validatedAnalysis.rootCause,
      underlyingConcept: validatedAnalysis.underlyingConcept,
      explanation: validatedAnalysis.explanation,
      confidence: validatedAnalysis.confidence,
      misconception: validatedAnalysis.misconception,
      evidence: validatedAnalysis.evidence,
      healthReport: validatedAnalysis.healthReport,
    });
  }
}
