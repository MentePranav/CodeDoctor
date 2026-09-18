import { AuthorizationPolicy } from "@/server/policies";
import type { IMasteryRepository } from "@/server/repositories";
import type { AuthenticatedContext } from "@/types/auth";
import type { TopicMastery } from "@/types/learning";

export class LearningService {
  constructor(private readonly masteryRepo: IMasteryRepository) {}

  /**
   * Retrieves mastery scores for all concepts for an authenticated student.
   */
  async getStudentMastery(authContext: AuthenticatedContext): Promise<TopicMastery[]> {
    AuthorizationPolicy.assertAuthenticated(authContext);
    return this.masteryRepo.findAllByUser(authContext.userId);
  }

  /**
   * Conceptually updates student mastery based on problem resolution.
   * NOTE: In Phase 1, the actual adaptive mastery algorithm is represented as an architectural interface.
   */
  async recordConceptAttempt(
    authContext: AuthenticatedContext,
    conceptId: string,
    isIndependentSuccess: boolean
  ): Promise<TopicMastery> {
    AuthorizationPolicy.assertAuthenticated(authContext);

    const existing = await this.masteryRepo.findByUserAndConcept(authContext.userId, conceptId);

    const evidenceCount = (existing?.evidenceCount || 0) + 1;
    const independentSuccessCount =
      (existing?.independentSuccessCount || 0) + (isIndependentSuccess ? 1 : 0);
    const assistedSuccessCount =
      (existing?.assistedSuccessCount || 0) + (!isIndependentSuccess ? 1 : 0);

    // Initial placeholder heuristic for mastery score
    const masteryScore = Math.min(
      1.0,
      (independentSuccessCount * 1.0 + assistedSuccessCount * 0.4) / Math.max(1, evidenceCount)
    );

    const updatedRecord: TopicMastery = {
      userId: authContext.userId,
      conceptId,
      masteryScore,
      evidenceCount,
      independentSuccessCount,
      assistedSuccessCount,
      lastAssessedAt: new Date(),
    };

    return this.masteryRepo.upsertMastery(updatedRecord);
  }
}
