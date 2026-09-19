import type { AuthenticatedContext } from "@/types/auth";
import type {
  TeachRequestDTO,
  TeachOutput,
  TeachEvent,
} from "@/types/teach";
import type { ISubmissionRepository } from "@/server/repositories/submission.repository";
import type { IDiagnosisRepository } from "@/server/repositories/diagnosis.repository";
import type { ITeachProvider, TeachInput } from "@/lib/ai/provider.interface";
import { createTeachProvider } from "@/lib/ai";
import { AuthorizationPolicy } from "@/server/policies";
import { NotFoundError, ValidationError } from "@/server/errors";
import { TEACH_CONSTRAINTS } from "@/config/constants";

export class TeachService {
  private readonly telemetryEvents: TeachEvent[] = [];

  constructor(
    private readonly submissionRepo: ISubmissionRepository,
    private readonly diagnosisRepo: IDiagnosisRepository,
    private readonly teachProvider: ITeachProvider = createTeachProvider()
  ) {}

  /**
   * Generates a pedagogical explanation for a user-selected code fragment.
   *
   * SECURITY & PRIVACY INVARIANTS:
   * 1. The user must be authenticated.
   * 2. The submission MUST belong to the authenticated user (verified via repository & policy).
   * 3. Selected code size is strictly bounded (max 2,000 characters).
   * 4. AI output is treated as UNTRUSTED and validated against Zod schema.
   * 5. Raw student code is NOT logged in telemetry or application stdout.
   */
  async explainCode(
    authContext: AuthenticatedContext,
    request: TeachRequestDTO
  ): Promise<TeachOutput> {
    // 1. Assert user session is valid
    AuthorizationPolicy.assertAuthenticated(authContext);

    // 2. Validate selection size limits
    if (!request.selectedCode || request.selectedCode.trim().length === 0) {
      throw new ValidationError("Selected code cannot be empty.");
    }

    if (request.selectedCode.length > TEACH_CONSTRAINTS.MAX_SELECTED_CODE_CHARS) {
      throw new ValidationError(
        `Selected code exceeds maximum limit of ${TEACH_CONSTRAINTS.MAX_SELECTED_CODE_CHARS} characters. Please select a smaller section.`
      );
    }

    if (
      request.surroundingCode &&
      request.surroundingCode.length > TEACH_CONSTRAINTS.MAX_SURROUNDING_CODE_CHARS
    ) {
      throw new ValidationError(
        `Surrounding code context exceeds maximum limit of ${TEACH_CONSTRAINTS.MAX_SURROUNDING_CODE_CHARS} characters.`
      );
    }

    // 3. Fetch submission strictly scoped to authenticated user ID
    const submission = await this.submissionRepo.findById(
      request.submissionId,
      authContext.userId
    );
    if (!submission) {
      throw new NotFoundError("Submission not found or access denied");
    }

    // 4. Assert resource ownership invariant
    AuthorizationPolicy.assertResourceOwnership(
      authContext,
      submission.userId,
      "submission"
    );

    // 5. Fetch linked diagnosis for contextual enrichment (if available)
    const diagnosis = await this.diagnosisRepo.findBySubmissionId(
      request.submissionId,
      authContext.userId
    );

    // 6. Build sanitized AI input
    const detailLevel = request.detailLevel || "concise";
    const teachInput: TeachInput = {
      language: request.language,
      selectedCode: request.selectedCode,
      surroundingCode: request.surroundingCode,
      detailLevel,
      diagnosis,
    };

    // 7. Invoke untrusted AI provider boundary
    const aiResponse = await this.teachProvider.explain(teachInput);

    // 8. Record safe pedagogical telemetry event (without logging raw source code)
    this.recordTelemetry({
      userId: authContext.userId,
      submissionId: submission.id,
      language: request.language,
      selectedCodeLength: request.selectedCode.length,
      detailLevel,
      createdAt: new Date(),
    });

    // 9. Return structured DTO
    return {
      selectedCode: request.selectedCode,
      explanation: aiResponse.explanation,
      keyPoints: aiResponse.keyPoints,
      example: aiResponse.example,
      commonMistake: aiResponse.commonMistake,
      detailLevel,
      generatedAt: new Date(),
    };
  }

  /**
   * Records privacy-preserving telemetry metadata for future Student Knowledge Model analysis.
   */
  private recordTelemetry(event: TeachEvent): void {
    this.telemetryEvents.push(event);
  }

  /**
   * Helper to retrieve recent telemetry events (for testing).
   */
  getTelemetryEvents(): TeachEvent[] {
    return [...this.telemetryEvents];
  }
}
