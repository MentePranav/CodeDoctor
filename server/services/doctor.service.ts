import { aiDiagnosisResponseSchema, type AIDiagnosisResponseInput } from "@/lib/validation";
import { AuthorizationPolicy } from "@/server/policies";
import type { IDiagnosisRepository, ISubmissionRepository } from "@/server/repositories";
import type { AuthenticatedContext } from "@/types/auth";
import type { Diagnosis } from "@/types/diagnosis";
import { NotFoundError } from "@/server/errors";

export interface IAIDiagnosticEngine {
  analyze(
    code: string,
    language: string,
    stderr: string | null,
    stdout: string | null
  ): Promise<AIDiagnosisResponseInput>;
}

export class DoctorService {
  constructor(
    private readonly diagnosisRepo: IDiagnosisRepository,
    private readonly submissionRepo: ISubmissionRepository,
    private readonly aiEngine?: IAIDiagnosticEngine
  ) {}

  /**
   * Generates or retrieves a CodeDoctor diagnosis for a user submission.
   */
  async getDiagnosisForSubmission(
    authContext: AuthenticatedContext,
    submissionId: string
  ): Promise<Diagnosis> {
    AuthorizationPolicy.assertAuthenticated(authContext);

    // Verify submission exists and is owned by the user
    const submission = await this.submissionRepo.findById(submissionId, authContext.userId);
    if (!submission) {
      throw new NotFoundError("Submission not found or access denied");
    }

    AuthorizationPolicy.assertResourceOwnership(authContext, submission.userId, "submission");

    // Check if diagnosis already exists
    const existing = await this.diagnosisRepo.findBySubmissionId(submissionId, authContext.userId);
    if (existing) {
      return existing;
    }

    if (!this.aiEngine) {
      throw new Error("AI diagnostic engine is not configured in this phase");
    }

    // Call AI service boundary (untrusted)
    const rawAnalysis = await this.aiEngine.analyze(
      submission.sourceCode,
      submission.language,
      submission.stderr,
      submission.stdout
    );

    // Validate raw AI output against Zod schema before persisting
    const validatedAnalysis = aiDiagnosisResponseSchema.parse(rawAnalysis);

    return this.diagnosisRepo.create({
      submissionId,
      userId: authContext.userId,
      bugCategory: validatedAnalysis.bugCategory,
      severity: validatedAnalysis.severity,
      rootCause: validatedAnalysis.rootCause,
      underlyingConcept: validatedAnalysis.underlyingConcept,
      explanation: validatedAnalysis.explanation,
      confidence: validatedAnalysis.confidence,
      healthReport: validatedAnalysis.healthReport,
    });
  }
}
