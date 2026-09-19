import type { AuthenticatedContext } from "@/types/auth";
import type {
  Hint,
  ProgressiveHintLevel,
  SolutionReveal,
  ProgressiveHintState,
} from "@/types/hint";
import type { IHintRepository } from "@/server/repositories/hint.repository";
import type { IDiagnosisRepository } from "@/server/repositories/diagnosis.repository";
import type { ISubmissionRepository } from "@/server/repositories/submission.repository";
import type { IHintProvider, HintInput, SolutionRevealInput } from "@/lib/ai/provider.interface";
import {
  aiHintResponseSchema,
  aiSolutionRevealResponseSchema,
  progressiveHintLevelSchema,
} from "@/lib/validation/hint.schema";
import { AuthorizationPolicy } from "@/server/policies";
import { AppError, NotFoundError } from "@/server/errors";

export class HintService {
  constructor(
    private readonly hintRepo: IHintRepository,
    private readonly diagnosisRepo: IDiagnosisRepository,
    private readonly submissionRepo: ISubmissionRepository,
    private readonly hintProvider: IHintProvider
  ) {}

  /**
   * Unlocks and returns a progressive hint (Levels 1 to 4) for a given diagnosis.
   *
   * Enforces:
   * 1. Session authentication
   * 2. Diagnosis and submission ownership
   * 3. Server-side sequence progression (no level skipping)
   * 4. Idempotency (re-requesting an already unlocked level returns cached hint without AI call)
   * 5. Strict runtime schema quarantine
   */
  async requestHint(
    authContext: AuthenticatedContext,
    diagnosisId: string,
    requestedLevel: ProgressiveHintLevel
  ): Promise<Hint> {
    AuthorizationPolicy.assertAuthenticated(authContext);

    // Validate level format
    progressiveHintLevelSchema.parse(requestedLevel);

    // 1. Fetch and assert diagnosis ownership
    const diagnosis = await this.diagnosisRepo.findById(diagnosisId, authContext.userId);
    if (!diagnosis) {
      throw new NotFoundError("Diagnosis not found or not accessible.");
    }
    AuthorizationPolicy.assertResourceOwnership(authContext, diagnosis.userId, "diagnosis");

    // 2. Fetch and assert submission ownership
    const submission = await this.submissionRepo.findById(
      diagnosis.submissionId,
      authContext.userId
    );
    if (!submission) {
      throw new NotFoundError("Associated submission not found.");
    }
    AuthorizationPolicy.assertResourceOwnership(authContext, submission.userId, "submission");

    // 3. Check existing unlocked hints
    const existingHints = await this.hintRepo.findByDiagnosisId(
      diagnosisId,
      authContext.userId
    );

    // Idempotency: If this hint level is already generated, return it immediately
    const existingLevelHint = existingHints.find((h) => h.hintLevel === requestedLevel);
    if (existingLevelHint) {
      return existingLevelHint;
    }

    // Progression Enforcement: Next hint level must equal currentMaxLevel + 1
    const progressiveHints = existingHints.filter(
      (h) => h.hintLevel >= 1 && h.hintLevel <= 4
    );
    const maxUnlockedLevel = progressiveHints.reduce(
      (max, h) => Math.max(max, h.hintLevel),
      0
    );

    if (requestedLevel !== maxUnlockedLevel + 1) {
      throw new AppError(
        `Cannot skip hint levels. Requested Level ${requestedLevel}, but current highest level is ${maxUnlockedLevel}. Hints must be unlocked sequentially.`,
        409,
        "HINT_SEQUENCE_VIOLATION"
      );
    }

    // 4. Construct sanitized AI prompt input
    const hintInput: HintInput = {
      language: submission.language,
      sourceCode: submission.sourceCode,
      diagnosis,
      requestedLevel,
      previousHints: progressiveHints,
    };

    // 5. Invoke Untrusted AI Provider & Quarantine Schema
    const rawHint = await this.hintProvider.generateHint(hintInput);
    const validated = aiHintResponseSchema.parse(rawHint);

    // 6. Persist Hint in Database
    const newHint = await this.hintRepo.create({
      diagnosisId,
      userId: authContext.userId,
      hintLevel: requestedLevel,
      hintText: validated.content,
      concept: validated.concept || diagnosis.underlyingConcept,
      isUnlocked: true,
    });

    return newHint;
  }

  /**
   * Explicitly reveals the complete solution for a given diagnosis.
   * Solution reveal is an explicit user-driven action and is NEVER automatically triggered.
   */
  async revealSolution(
    authContext: AuthenticatedContext,
    diagnosisId: string
  ): Promise<SolutionReveal> {
    AuthorizationPolicy.assertAuthenticated(authContext);

    // 1. Fetch and assert diagnosis ownership
    const diagnosis = await this.diagnosisRepo.findById(diagnosisId, authContext.userId);
    if (!diagnosis) {
      throw new NotFoundError("Diagnosis not found or not accessible.");
    }
    AuthorizationPolicy.assertResourceOwnership(authContext, diagnosis.userId, "diagnosis");

    // 2. Fetch and assert submission ownership
    const submission = await this.submissionRepo.findById(
      diagnosis.submissionId,
      authContext.userId
    );
    if (!submission) {
      throw new NotFoundError("Associated submission not found.");
    }
    AuthorizationPolicy.assertResourceOwnership(authContext, submission.userId, "submission");

    // 3. Check if solution is already revealed (stored at level 5)
    const existingSolutionRow = await this.hintRepo.findByDiagnosisAndLevel(
      diagnosisId,
      5,
      authContext.userId
    );

    if (existingSolutionRow) {
      try {
        const parsed = JSON.parse(existingSolutionRow.hintText);
        return {
          id: existingSolutionRow.id,
          diagnosisId,
          userId: authContext.userId,
          solutionCode: parsed.solutionCode || existingSolutionRow.hintText,
          explanation: parsed.explanation || "Revealed solution.",
          concept: parsed.concept || diagnosis.underlyingConcept,
          createdAt: existingSolutionRow.createdAt,
        };
      } catch {
        return {
          id: existingSolutionRow.id,
          diagnosisId,
          userId: authContext.userId,
          solutionCode: existingSolutionRow.hintText,
          explanation: "Revealed solution.",
          concept: diagnosis.underlyingConcept,
          createdAt: existingSolutionRow.createdAt,
        };
      }
    }

    // 4. Generate solution from AI provider
    const existingHints = await this.hintRepo.findByDiagnosisId(
      diagnosisId,
      authContext.userId
    );
    const progressiveHints = existingHints.filter(
      (h) => h.hintLevel >= 1 && h.hintLevel <= 4
    );

    const solutionInput: SolutionRevealInput = {
      language: submission.language,
      sourceCode: submission.sourceCode,
      diagnosis,
      previousHints: progressiveHints,
    };

    const rawSolution = await this.hintProvider.generateSolution(solutionInput);
    const validated = aiSolutionRevealResponseSchema.parse(rawSolution);

    // 5. Persist Solution as hint_level 5 in database
    const payload = JSON.stringify({
      solutionCode: validated.solutionCode,
      explanation: validated.explanation,
      concept: validated.concept || diagnosis.underlyingConcept,
    });

    const savedRow = await this.hintRepo.create({
      diagnosisId,
      userId: authContext.userId,
      hintLevel: 5,
      hintText: payload,
      concept: validated.concept || diagnosis.underlyingConcept,
      isUnlocked: true,
    });

    return {
      id: savedRow.id,
      diagnosisId,
      userId: authContext.userId,
      solutionCode: validated.solutionCode,
      explanation: validated.explanation,
      concept: validated.concept || diagnosis.underlyingConcept,
      createdAt: savedRow.createdAt,
    };
  }

  /**
   * Retrieves the full progressive hint and solution state for a diagnosis.
   */
  async getHintState(
    authContext: AuthenticatedContext,
    diagnosisId: string
  ): Promise<ProgressiveHintState> {
    AuthorizationPolicy.assertAuthenticated(authContext);

    const diagnosis = await this.diagnosisRepo.findById(diagnosisId, authContext.userId);
    if (!diagnosis) {
      throw new NotFoundError("Diagnosis not found or not accessible.");
    }
    AuthorizationPolicy.assertResourceOwnership(authContext, diagnosis.userId, "diagnosis");

    const allHints = await this.hintRepo.findByDiagnosisId(diagnosisId, authContext.userId);

    const progressiveHints = allHints.filter((h) => h.hintLevel >= 1 && h.hintLevel <= 4);
    const solutionRow = allHints.find((h) => h.hintLevel === 5);

    let solution: SolutionReveal | null = null;
    if (solutionRow) {
      try {
        const parsed = JSON.parse(solutionRow.hintText);
        solution = {
          id: solutionRow.id,
          diagnosisId,
          userId: authContext.userId,
          solutionCode: parsed.solutionCode || solutionRow.hintText,
          explanation: parsed.explanation || "Revealed solution.",
          concept: parsed.concept || diagnosis.underlyingConcept,
          createdAt: solutionRow.createdAt,
        };
      } catch {
        solution = {
          id: solutionRow.id,
          diagnosisId,
          userId: authContext.userId,
          solutionCode: solutionRow.hintText,
          explanation: "Revealed solution.",
          concept: diagnosis.underlyingConcept,
          createdAt: solutionRow.createdAt,
        };
      }
    }

    const unlockedLevels = progressiveHints.map(
      (h) => h.hintLevel as ProgressiveHintLevel
    );
    const currentMaxLevel = unlockedLevels.reduce((max, lvl) => Math.max(max, lvl), 0);

    return {
      diagnosisId,
      unlockedLevels,
      currentMaxLevel,
      hints: progressiveHints,
      solutionRevealed: Boolean(solutionRow),
      solution,
    };
  }
}
