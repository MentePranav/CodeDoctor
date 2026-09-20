/**
 * CodeDoctor Progress Tracking & Learning Analytics Domain Model
 *
 * Exposes deterministic metrics on student problem-solving trajectories,
 * independence levels, historical concept mastery over time, and recurring misconceptions.
 *
 * CRITICAL RULE:
 * Zero LLM calculations. All analytics must be deterministically computed
 * from authoritative server-persisted events, submissions, and diagnoses.
 */

import type { EvidenceConfidence, RecentTrend } from "./learning";
import type { BugCategory } from "./diagnosis";

export interface ProgressOverview {
  /** Total count of legitimate server-recorded attempts/submissions */
  totalAttempts: number;
  /** Number of problems or attempts successfully solved */
  solvedCount: number;
  /** First-attempt success rate (0.0 to 1.0) or null if no attempted problems */
  firstAttemptSuccessRate: number | null;
  /** Average number of attempts required across solved problems */
  averageAttemptsToSolve: number | null;
  /** Average hints requested across attempted problems */
  averageHintsUsed: number | null;
  /** Rate at which solutions were explicitly revealed (0.0 to 1.0) */
  solutionRevealRate: number | null;
  /** Rate of independent successes without hints (0.0 to 1.0) */
  independentSuccessRate: number | null;
  /** Average time to solve in seconds across solved problems with valid timestamps */
  averageTimeToSolveSeconds: number | null;
}

export interface HistoricalMasteryPoint {
  /** Timestamp of the snapshot/event in ISO string format */
  timestamp: string;
  /** Average mastery score across all curriculum topics (0.0 to 1.0) */
  averageMastery: number;
  /** Average mastery percentage (0 to 100) */
  averageMasteryPercentage: number;
  /** Specific topic masteries mapped by topic ID (0.0 to 1.0) */
  topicMasteries: Record<string, number>;
  /** Optional summary note or event context */
  eventSummary?: string;
}

export interface TopicProgressItem {
  topicId: string;
  topicName: string;
  category: string;
  currentMastery: number; // 0.0 to 1.0
  masteryPercentage: number; // 0 to 100
  previousMastery?: number; // Starting or previous milestone mastery
  trend: RecentTrend;
  confidence: EvidenceConfidence;
  evidenceCount: number;
  independentSuccessCount: number;
  assistedSuccessCount: number;
  failureCount: number;
  solutionRevealCount: number;
  lastActivityAt: string | null;
}

export interface RecurringMisconception {
  /** Normalized identifier / category key */
  id: string;
  /** Human-readable display title */
  name: string;
  /** Classification category */
  category: BugCategory | string;
  /** Total occurrence count */
  count: number;
  /** ISO timestamp when this misconception was most recently detected */
  lastOccurredAt: string;
  /** Topic IDs where this misconception frequently arose */
  associatedTopics: string[];
  /** Short pedagogical description or guidance */
  exampleDescription?: string;
}

export interface TimeWindowStats {
  windowDays: number;
  attempts: number;
  solves: number;
  independentSolves: number;
  hintsUsed: number;
  solutionReveals: number;
  averageSolveDurationSeconds: number | null;
  masteryDeltaPercentage: number;
}

export interface RecentLearningActivityItem {
  id: string;
  topicId: string;
  topicName: string;
  eventType: string;
  createdAt: string;
  hintLevel?: number | null;
  isSuccess: boolean;
}

export interface RecentActivitySummary {
  sevenDays: TimeWindowStats;
  thirtyDays: TimeWindowStats;
  recentEvents: RecentLearningActivityItem[];
}

export interface StudentProgressAnalytics {
  userId: string;
  generatedAt: string;
  overview: ProgressOverview;
  mastery: {
    topics: TopicProgressItem[];
    historicalTrend: HistoricalMasteryPoint[];
  };
  misconceptions: RecurringMisconception[];
  recentActivity: RecentActivitySummary;
}
