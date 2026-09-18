/**
 * Knowledge & Mastery Model Interface
 *
 * Provides contracts for student learning trajectory tracking.
 */

import type { TopicConcept, TopicMastery } from "@/types/learning";

export interface IKnowledgeModelEngine {
  calculateUpdatedMastery(
    currentMastery: TopicMastery | null,
    isIndependentSuccess: boolean,
    hintsUsedCount: number
  ): number;

  recommendNextConcepts(
    userMasteries: TopicMastery[],
    allConcepts: TopicConcept[]
  ): TopicConcept[];
}
