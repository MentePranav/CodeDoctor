/**
 * CodeDoctor Student Knowledge & Mastery Domain Model
 *
 * Tracks individual concept mastery based on independent vs assisted successes.
 */

export interface TopicConcept {
  id: string;
  topicSlug: string;
  name: string;
  description: string;
  prerequisites: string[]; // Concept IDs
  difficultyLevel: "beginner" | "intermediate" | "advanced";
}

export interface TopicMastery {
  /** User identifier owning this mastery record */
  userId: string;
  /** Linked concept or topic identifier */
  conceptId: string;
  /** Mastery score normalized between 0.0 (novice) and 1.0 (expert) */
  masteryScore: number;
  /** Total number of observed attempts/diagnoses for this concept */
  evidenceCount: number;
  /** Successful fixes completed independently without hints */
  independentSuccessCount: number;
  /** Successful fixes completed after unlocking hints */
  assistedSuccessCount: number;
  /** Timestamp when the student's mastery was last recalculated */
  lastAssessedAt: Date;
}

export interface LearningPathNode {
  conceptId: string;
  conceptName: string;
  status: "locked" | "available" | "in_progress" | "mastered";
  currentScore: number;
  suggestedExercises: string[];
}
