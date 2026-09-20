/**
 * CodeDoctor Student Knowledge & Mastery Domain Model
 *
 * Tracks individual concept mastery based on deterministic learning evidence,
 * independent vs assisted successes, solution reveals, failures, and prerequisite DAGs.
 */

export type EvidenceConfidence = "low" | "moderate" | "high";

export type RecentTrend = "improving" | "stable" | "declining" | "insufficient_data";

export type LearningEventType =
  | "ATTEMPT"
  | "INDEPENDENT_SUCCESS"
  | "ASSISTED_SUCCESS"
  | "SOLUTION_REVEALED_SUCCESS"
  | "FAILURE"
  | "HINT_REQUEST"
  | "SOLUTION_REVEAL";

export interface TopicConcept {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: string;
  prerequisites: string[]; // Topic/concept IDs
  difficultyLevel?: "beginner" | "intermediate" | "advanced";
  createdAt?: Date;
}

export interface TopicPrerequisite {
  topicId: string;
  prerequisiteId: string;
}

export interface LearningEvent {
  id: string;
  userId: string;
  topicId: string;
  submissionId?: string | null;
  diagnosisId?: string | null;
  eventType: LearningEventType;
  hintLevel?: number | null; // 1-4 for hints, 5 for solution
  metadata?: Record<string, unknown> | null;
  createdAt: Date;
}

export interface TopicMastery {
  /** User identifier owning this mastery record */
  userId: string;
  /** Linked concept or topic identifier */
  conceptId: string;
  /** Mastery score normalized between 0.0 (novice) and 1.0 (mastery) */
  masteryScore: number;
  /** Total number of observed attempts/diagnoses for this concept */
  evidenceCount: number;
  /** Successful fixes completed independently without hints */
  independentSuccessCount: number;
  /** Successful fixes completed after unlocking hints */
  assistedSuccessCount: number;
  /** Number of failed attempts */
  failureCount?: number;
  /** Number of times the student revealed the complete solution */
  solutionRevealCount?: number;
  /** Evidence confidence level */
  confidenceLevel?: EvidenceConfidence;
  /** Recent trend in performance */
  recentTrend?: RecentTrend;
  /** Timestamp when the student's mastery was last recalculated */
  lastAssessedAt: Date;
}

export interface MasteryExplanation {
  topicId: string;
  topicName: string;
  masteryScore: number;
  masteryPercentage: number;
  confidence: EvidenceConfidence;
  recentTrend: RecentTrend;
  evidenceCount: number;
  positiveEvidenceSummary: {
    independentSuccesses: number;
    assistedSuccesses: number;
    solutionAssistedSuccesses: number;
  };
  negativeEvidenceSummary: {
    failures: number;
  };
  summary: string;
}

export interface PrerequisiteStatus {
  prerequisiteId: string;
  prerequisiteName: string;
  isSatisfied: boolean;
  masteryScore: number;
}

export interface StudentTopicKnowledge {
  topicId: string;
  topicName: string;
  description: string;
  category: string;
  masteryScore: number;
  masteryPercentage: number;
  confidence: EvidenceConfidence;
  evidenceCount: number;
  independentSuccesses: number;
  assistedSuccesses: number;
  solutionReveals: number;
  failures: number;
  recentTrend: RecentTrend;
  prerequisites: PrerequisiteStatus[];
  isUnlocked: boolean;
  lastAssessedAt: Date | null;
  explanation: MasteryExplanation;
}

export interface StudentKnowledgeSummary {
  userId: string;
  totalTopics: number;
  masteredTopicsCount: number;
  averageMasteryScore: number;
  overallConfidence: EvidenceConfidence;
  topics: StudentTopicKnowledge[];
  lastAssessedAt: Date | null;
}

export interface RecordLearningEventInput {
  topicId: string;
  eventType: LearningEventType;
  submissionId?: string;
  diagnosisId?: string;
  hintLevel?: number;
  metadata?: Record<string, unknown>;
}

export type LearningPathItemStatus =
  | "recommended"
  | "in_progress"
  | "blocked"
  | "mastered";

export interface LearningPathItem {
  topicId: string;
  topicName: string;
  category: string;
  priority: number; // Normalized priority score (0.0 to 1.0)
  reasons: string[];
  masteryScore: number;
  masteryPercentage: number;
  confidence: EvidenceConfidence;
  recentTrend: RecentTrend;
  prerequisites: PrerequisiteStatus[];
  blockedBy: string[]; // Names/IDs of unsatisfied prerequisite topics
  status: LearningPathItemStatus;
}

export interface PersonalizedLearningPath {
  userId: string;
  generatedAt: Date;
  recommendedTopics: LearningPathItem[];
  blockedTopics: LearningPathItem[];
  masteredTopics: LearningPathItem[];
  summary: string;
}
