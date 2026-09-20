/**
 * Deterministic Progress Tracking & Learning Analytics Engine
 *
 * Implements pure deterministic aggregations for student problem-solving trajectory,
 * independence metrics, historical mastery timelines, recurring misconceptions,
 * and time-window analytics.
 *
 * CRITICAL RULES:
 * 1. Zero LLM calculations. All metrics are mathematical aggregations over verified events.
 * 2. Mastery calculations strictly reuse Phase 9 calculateTopicMasteryFromEvents.
 * 3. Division by zero, negative durations, and missing timestamps are handled safely.
 */

import { calculateTopicMasteryFromEvents } from "./model";
import type {
  EvidenceConfidence,
  LearningEvent,
  RecentTrend,
  TopicConcept,
  TopicMastery,
} from "@/types/learning";
import type { Diagnosis, BugCategory } from "@/types/diagnosis";
import type { Submission } from "@/types/submission";
import type {
  HistoricalMasteryPoint,
  ProgressOverview,
  RecentLearningActivityItem,
  RecurringMisconception,
  StudentProgressAnalytics,
  TimeWindowStats,
  TopicProgressItem,
} from "@/types/progress";

export interface ProgressCalculationInput {
  userId: string;
  allTopics: TopicConcept[];
  userMasteries: TopicMastery[];
  learningEvents: LearningEvent[];
  submissions: Submission[];
  diagnoses: Diagnosis[];
}

interface ProblemCluster {
  problemKey: string;
  topicId: string;
  events: LearningEvent[];
  submissions: Submission[];
  firstAttemptAt: Date;
  solvedAt: Date | null;
  isSolved: boolean;
  isFirstAttemptSuccess: boolean;
  isIndependentSuccess: boolean;
  hasSolutionReveal: boolean;
  hintsUsedCount: number;
  attemptCount: number;
}

const BUG_CATEGORY_TITLES: Record<string, string> = {
  syntax_error: "Syntax & Parsing Error",
  type_error: "Type Mismatch & Incompatibility",
  off_by_one: "Off-by-One Boundary Error",
  infinite_loop: "Infinite Loop / Termination Flaw",
  null_or_undefined_dereference: "Null / Undefined Pointer Dereference",
  logic_flaw: "Control Flow & Boolean Logic Flaw",
  concurrency_issue: "Concurrency & Race Condition",
  memory_leak: "Memory Leak & Resource Retention",
  boundary_condition_failure: "Edge Case & Boundary Failure",
  algorithmic_inefficiency: "Algorithmic Complexity Inefficiency",
  unhandled_exception: "Unhandled Runtime Exception",
  misunderstood_api: "API Misuse / Incorrect Method Semantics",
};

const BUG_CATEGORY_DESCRIPTIONS: Record<string, string> = {
  syntax_error: "Issues with grammar, unclosed brackets, or invalid language tokens.",
  type_error: "Passing or assigning values with incompatible data types.",
  off_by_one: "Loop boundaries or array indices exceeding or stopping short of valid range.",
  infinite_loop: "Loop condition never evaluates to false due to missing state update.",
  null_or_undefined_dereference: "Attempting to access fields or methods on uninitialized or null references.",
  logic_flaw: "Incorrect boolean operations, inverted conditionals, or flawed branch order.",
  concurrency_issue: "Unsynchronized shared memory mutations or deadlock hazards.",
  memory_leak: "Allocated memory that is never freed or retained past lifetime.",
  boundary_condition_failure: "Failure to handle empty inputs, single-element collections, or max integer bounds.",
  algorithmic_inefficiency: "Using nested scans or inefficient data structures causing high latency.",
  unhandled_exception: "Runtime failures without appropriate error boundaries or checks.",
  misunderstood_api: "Calling standard library functions with invalid arguments or incorrect assumptions.",
};

/**
 * Clusters events and submissions into discrete problem attempts.
 */
export function clusterProblems(
  events: LearningEvent[],
  submissions: Submission[]
): ProblemCluster[] {
  const clusterMap = new Map<string, ProblemCluster>();

  // Helper to get or create cluster
  const getOrCreate = (key: string, topicId: string, timestamp: Date): ProblemCluster => {
    let cluster = clusterMap.get(key);
    if (!cluster) {
      cluster = {
        problemKey: key,
        topicId,
        events: [],
        submissions: [],
        firstAttemptAt: timestamp,
        solvedAt: null,
        isSolved: false,
        isFirstAttemptSuccess: false,
        isIndependentSuccess: false,
        hasSolutionReveal: false,
        hintsUsedCount: 0,
        attemptCount: 0,
      };
      clusterMap.set(key, cluster);
    }
    return cluster;
  };

  // Group submissions
  for (const sub of submissions) {
    const key = sub.id; // submission ID as problem context if standalone
    const cluster = getOrCreate(key, "general", new Date(sub.createdAt));
    cluster.submissions.push(sub);
    cluster.attemptCount++;
    if (new Date(sub.createdAt) < cluster.firstAttemptAt) {
      cluster.firstAttemptAt = new Date(sub.createdAt);
    }
    if (sub.executionStatus === "completed" && sub.exitCode === 0) {
      cluster.isSolved = true;
      cluster.solvedAt = new Date(sub.createdAt);
    }
  }

  // Group learning events
  for (const event of events) {
    // Problem key is metadata.problemId > submissionId > event.id > topicId
    const metadataProblemId = typeof event.metadata?.problemId === "string" ? event.metadata.problemId : null;
    const key = metadataProblemId || event.submissionId || event.id || event.topicId;
    const eventTime = new Date(event.createdAt);
    const cluster = getOrCreate(key, event.topicId, eventTime);
    cluster.events.push(event);

    if (eventTime < cluster.firstAttemptAt) {
      cluster.firstAttemptAt = eventTime;
    }

    if (event.eventType === "ATTEMPT") {
      cluster.attemptCount++;
    } else if (event.eventType === "INDEPENDENT_SUCCESS") {
      cluster.isSolved = true;
      cluster.isIndependentSuccess = true;
      if (!cluster.solvedAt || eventTime < cluster.solvedAt) {
        cluster.solvedAt = eventTime;
      }
    } else if (event.eventType === "ASSISTED_SUCCESS") {
      cluster.isSolved = true;
      if (!cluster.solvedAt || eventTime < cluster.solvedAt) {
        cluster.solvedAt = eventTime;
      }
    } else if (event.eventType === "SOLUTION_REVEALED_SUCCESS") {
      cluster.isSolved = true;
      cluster.hasSolutionReveal = true;
      if (!cluster.solvedAt || eventTime < cluster.solvedAt) {
        cluster.solvedAt = eventTime;
      }
    } else if (event.eventType === "HINT_REQUEST") {
      cluster.hintsUsedCount++;
    } else if (event.eventType === "SOLUTION_REVEAL") {
      cluster.hasSolutionReveal = true;
    }
  }

  // Evaluate first attempt success and ensure attempt count >= 1 if events exist
  for (const cluster of clusterMap.values()) {
    // Sort events chronologically
    cluster.events.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

    if (cluster.attemptCount === 0) {
      cluster.attemptCount = Math.max(1, cluster.events.length, cluster.submissions.length);
    }

    if (cluster.events.length > 0) {
      const firstEvent = cluster.events[0];
      if (firstEvent.eventType === "INDEPENDENT_SUCCESS") {
        cluster.isFirstAttemptSuccess = true;
      }
    } else if (cluster.submissions.length > 0) {
      const firstSub = cluster.submissions.sort(
        (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      )[0];
      if (firstSub.executionStatus === "completed" && firstSub.exitCode === 0) {
        cluster.isFirstAttemptSuccess = true;
      }
    }
  }

  return Array.from(clusterMap.values());
}

/**
 * Calculates high-level deterministic overview metrics.
 */
export function calculateProgressOverview(
  events: LearningEvent[],
  submissions: Submission[]
): ProgressOverview {
  const clusters = clusterProblems(events, submissions);

  // Total raw attempts count
  const attemptEventsCount = events.filter(
    (e) =>
      e.eventType === "ATTEMPT" ||
      e.eventType === "INDEPENDENT_SUCCESS" ||
      e.eventType === "ASSISTED_SUCCESS" ||
      e.eventType === "FAILURE" ||
      e.eventType === "SOLUTION_REVEALED_SUCCESS"
  ).length;
  const totalAttempts = Math.max(submissions.length, attemptEventsCount, clusters.reduce((sum, c) => sum + c.attemptCount, 0));

  const totalProblems = clusters.length;
  const solvedProblems = clusters.filter((c) => c.isSolved);
  const solvedCount = solvedProblems.length;

  if (totalProblems === 0) {
    return {
      totalAttempts: 0,
      solvedCount: 0,
      firstAttemptSuccessRate: null,
      averageAttemptsToSolve: null,
      averageHintsUsed: null,
      solutionRevealRate: null,
      independentSuccessRate: null,
      averageTimeToSolveSeconds: null,
    };
  }

  // First attempt success rate
  const firstAttemptSolves = clusters.filter((c) => c.isFirstAttemptSuccess).length;
  const firstAttemptSuccessRate =
    totalProblems > 0 ? Math.round((firstAttemptSolves / totalProblems) * 1000) / 1000 : null;

  // Average attempts to solve (solved problems only)
  const totalAttemptsOnSolved = solvedProblems.reduce((sum, c) => sum + Math.max(1, c.attemptCount), 0);
  const averageAttemptsToSolve =
    solvedCount > 0 ? Math.round((totalAttemptsOnSolved / solvedCount) * 10) / 10 : null;

  // Average hints used
  const totalHints = clusters.reduce((sum, c) => sum + c.hintsUsedCount, 0);
  const averageHintsUsed =
    totalProblems > 0 ? Math.round((totalHints / totalProblems) * 10) / 10 : null;

  // Solution reveal rate
  const solutionRevealedProblems = clusters.filter((c) => c.hasSolutionReveal).length;
  const solutionRevealRate =
    totalProblems > 0 ? Math.round((solutionRevealedProblems / totalProblems) * 1000) / 1000 : null;

  // Independent success rate (independent solves / total solved)
  const independentSolves = clusters.filter((c) => c.isIndependentSuccess).length;
  const independentSuccessRate =
    solvedCount > 0 ? Math.round((independentSolves / solvedCount) * 1000) / 1000 : null;

  // Average time to solve
  const validDurations: number[] = [];
  for (const sp of solvedProblems) {
    if (sp.solvedAt && sp.firstAttemptAt) {
      const durationSec = (sp.solvedAt.getTime() - sp.firstAttemptAt.getTime()) / 1000;
      // Filter out negative durations or abandoned sessions > 24 hours
      if (durationSec >= 0 && durationSec <= 86400) {
        validDurations.push(durationSec);
      }
    }
  }

  const averageTimeToSolveSeconds =
    validDurations.length > 0
      ? Math.round(validDurations.reduce((a, b) => a + b, 0) / validDurations.length)
      : null;

  return {
    totalAttempts,
    solvedCount,
    firstAttemptSuccessRate,
    averageAttemptsToSolve,
    averageHintsUsed,
    solutionRevealRate,
    independentSuccessRate,
    averageTimeToSolveSeconds,
  };
}

/**
 * Reconstructs deterministic historical mastery progression from immutable events.
 */
export function reconstructHistoricalMastery(
  allTopics: TopicConcept[],
  events: LearningEvent[]
): HistoricalMasteryPoint[] {
  if (events.length === 0 || allTopics.length === 0) {
    return [];
  }

  // Sort events chronologically ascending
  const sortedEvents = [...events].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  );

  const points: HistoricalMasteryPoint[] = [];
  const eventsByTopic = new Map<string, LearningEvent[]>();

  for (const topic of allTopics) {
    eventsByTopic.set(topic.id, []);
  }

  // Step through each event to build a milestone trajectory point
  for (let i = 0; i < sortedEvents.length; i++) {
    const ev = sortedEvents[i];
    const topicEvents = eventsByTopic.get(ev.topicId) || [];
    topicEvents.push(ev);
    eventsByTopic.set(ev.topicId, topicEvents);

    // Compute mastery for all topics at this point in time
    const topicMasteries: Record<string, number> = {};
    let totalScore = 0;

    for (const topic of allTopics) {
      const tEvents = eventsByTopic.get(topic.id) || [];
      const mastery = calculateTopicMasteryFromEvents(topic.id, topic.name, tEvents);
      topicMasteries[topic.id] = mastery.masteryScore;
      totalScore += mastery.masteryScore;
    }

    const averageMastery = Math.round((totalScore / allTopics.length) * 1000) / 1000;
    const averageMasteryPercentage = Math.round(averageMastery * 100);

    const topicName = allTopics.find((t) => t.id === ev.topicId)?.name || ev.topicId;
    let eventSummary = `${ev.eventType.replace(/_/g, " ")} on ${topicName}`;
    if (ev.eventType === "INDEPENDENT_SUCCESS") {
      eventSummary = `Solved ${topicName} independently`;
    } else if (ev.eventType === "ASSISTED_SUCCESS") {
      eventSummary = `Solved ${topicName} with hints`;
    } else if (ev.eventType === "SOLUTION_REVEALED_SUCCESS") {
      eventSummary = `Solved ${topicName} (solution revealed)`;
    } else if (ev.eventType === "FAILURE") {
      eventSummary = `Attempted ${topicName}`;
    }

    points.push({
      timestamp: new Date(ev.createdAt).toISOString(),
      averageMastery,
      averageMasteryPercentage,
      topicMasteries,
      eventSummary,
    });
  }

  // If there are more than 50 points, sample evenly to maintain compact payloads
  if (points.length > 50) {
    const sampled: HistoricalMasteryPoint[] = [];
    const step = (points.length - 1) / 49;
    for (let j = 0; j < 49; j++) {
      sampled.push(points[Math.round(j * step)]);
    }
    sampled.push(points[points.length - 1]); // Always include the latest
    return sampled;
  }

  return points;
}

/**
 * Aggregates stored diagnoses into ranked recurring misconceptions.
 */
export function aggregateRecurringMisconceptions(
  diagnoses: Diagnosis[],
  _allTopics: TopicConcept[]
): RecurringMisconception[] {
  if (diagnoses.length === 0) {
    return [];
  }

  const categoryMap = new Map<
    string,
    {
      category: BugCategory | string;
      count: number;
      lastOccurredAt: Date;
      associatedTopics: Set<string>;
      exampleExplanation?: string;
    }
  >();

  for (const diag of diagnoses) {
    const key = diag.bugCategory || "syntax_error";
    const existing = categoryMap.get(key);
    const diagDate = new Date(diag.createdAt);

    if (!existing) {
      const associated = new Set<string>();
      if (diag.underlyingConcept) associated.add(diag.underlyingConcept);
      categoryMap.set(key, {
        category: diag.bugCategory,
        count: 1,
        lastOccurredAt: diagDate,
        associatedTopics: associated,
        exampleExplanation: diag.explanation,
      });
    } else {
      existing.count++;
      if (diagDate > existing.lastOccurredAt) {
        existing.lastOccurredAt = diagDate;
        existing.exampleExplanation = diag.explanation;
      }
      if (diag.underlyingConcept) {
        existing.associatedTopics.add(diag.underlyingConcept);
      }
    }
  }

  const results: RecurringMisconception[] = [];

  for (const [key, data] of categoryMap.entries()) {
    const displayName = BUG_CATEGORY_TITLES[key] || key.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase());
    const exampleDescription = BUG_CATEGORY_DESCRIPTIONS[key] || data.exampleExplanation;

    results.push({
      id: key,
      name: displayName,
      category: data.category,
      count: data.count,
      lastOccurredAt: data.lastOccurredAt.toISOString(),
      associatedTopics: Array.from(data.associatedTopics),
      exampleDescription,
    });
  }

  // Sort deterministically by count DESC, then name ASC
  return results.sort((a, b) => {
    if (b.count !== a.count) return b.count - a.count;
    return a.name.localeCompare(b.name);
  });
}

/**
 * Computes time-window statistics (e.g. 7 days or 30 days).
 */
export function calculateTimeWindowStats(
  events: LearningEvent[],
  submissions: Submission[],
  allTopics: TopicConcept[],
  days: number
): TimeWindowStats {
  const now = Date.now();
  const cutoff = new Date(now - days * 24 * 60 * 60 * 1000);

  const windowEvents = events.filter((e) => new Date(e.createdAt) >= cutoff);
  const windowSubmissions = submissions.filter((s) => new Date(s.createdAt) >= cutoff);
  const beforeEvents = events.filter((e) => new Date(e.createdAt) < cutoff);

  const clusters = clusterProblems(windowEvents, windowSubmissions);

  const attempts = Math.max(
    windowSubmissions.length,
    windowEvents.filter((e) => e.eventType === "ATTEMPT" || e.eventType === "INDEPENDENT_SUCCESS" || e.eventType === "ASSISTED_SUCCESS" || e.eventType === "FAILURE").length,
    clusters.reduce((sum, c) => sum + c.attemptCount, 0)
  );

  const solvedClusters = clusters.filter((c) => c.isSolved);
  const solves = solvedClusters.length;
  const independentSolves = clusters.filter((c) => c.isIndependentSuccess).length;
  const hintsUsed = clusters.reduce((sum, c) => sum + c.hintsUsedCount, 0);
  const solutionReveals = clusters.filter((c) => c.hasSolutionReveal).length;

  const validDurations: number[] = [];
  for (const sc of solvedClusters) {
    if (sc.solvedAt && sc.firstAttemptAt) {
      const dur = (sc.solvedAt.getTime() - sc.firstAttemptAt.getTime()) / 1000;
      if (dur >= 0 && dur <= 86400) validDurations.push(dur);
    }
  }

  const averageSolveDurationSeconds =
    validDurations.length > 0
      ? Math.round(validDurations.reduce((a, b) => a + b, 0) / validDurations.length)
      : null;

  // Calculate mastery delta over the window
  let beforeTotal = 0;
  let currentTotal = 0;

  for (const topic of allTopics) {
    const topicBefore = beforeEvents.filter((e) => e.topicId === topic.id);
    const topicAll = events.filter((e) => e.topicId === topic.id);

    const mBefore = calculateTopicMasteryFromEvents(topic.id, topic.name, topicBefore).masteryScore;
    const mCurrent = calculateTopicMasteryFromEvents(topic.id, topic.name, topicAll).masteryScore;

    beforeTotal += mBefore;
    currentTotal += mCurrent;
  }

  const avgBefore = allTopics.length > 0 ? (beforeTotal / allTopics.length) * 100 : 0;
  const avgCurrent = allTopics.length > 0 ? (currentTotal / allTopics.length) * 100 : 0;
  const masteryDeltaPercentage = Math.round((avgCurrent - avgBefore) * 10) / 10;

  return {
    windowDays: days,
    attempts,
    solves,
    independentSolves,
    hintsUsed,
    solutionReveals,
    averageSolveDurationSeconds,
    masteryDeltaPercentage,
  };
}

/**
 * Maps topic mastery list into TopicProgressItem entries.
 */
export function buildTopicProgressItems(
  allTopics: TopicConcept[],
  userMasteries: TopicMastery[],
  events: LearningEvent[]
): TopicProgressItem[] {
  const masteryMap = new Map<string, TopicMastery>();
  for (const m of userMasteries) {
    masteryMap.set(m.conceptId, m);
  }

  const eventsByTopic = new Map<string, LearningEvent[]>();
  for (const ev of events) {
    const list = eventsByTopic.get(ev.topicId) || [];
    list.push(ev);
    eventsByTopic.set(ev.topicId, list);
  }

  return allTopics.map((topic) => {
    const m = masteryMap.get(topic.id);
    const tEvents = eventsByTopic.get(topic.id) || [];
    const calculated = calculateTopicMasteryFromEvents(topic.id, topic.name, tEvents);

    const currentMastery = m?.masteryScore ?? calculated.masteryScore;
    const masteryPercentage = Math.round(currentMastery * 100);
    const confidence: EvidenceConfidence = m?.confidenceLevel ?? calculated.confidence;
    const trend: RecentTrend = m?.recentTrend ?? calculated.recentTrend;

    let lastActivityAt: string | null = null;
    if (tEvents.length > 0) {
      const sorted = [...tEvents].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
      lastActivityAt = new Date(sorted[0].createdAt).toISOString();
    } else if (m?.lastAssessedAt) {
      lastActivityAt = new Date(m.lastAssessedAt).toISOString();
    }

    return {
      topicId: topic.id,
      topicName: topic.name,
      category: topic.category,
      currentMastery,
      masteryPercentage,
      trend,
      confidence,
      evidenceCount: m?.evidenceCount ?? calculated.evidenceCount,
      independentSuccessCount: m?.independentSuccessCount ?? calculated.independentSuccessCount,
      assistedSuccessCount: m?.assistedSuccessCount ?? calculated.assistedSuccessCount,
      failureCount: m?.failureCount ?? calculated.failureCount,
      solutionRevealCount: m?.solutionRevealCount ?? calculated.solutionRevealCount,
      lastActivityAt,
    };
  });
}

/**
 * Main orchestrator assembling the comprehensive StudentProgressAnalytics response.
 */
export function generateStudentProgressAnalytics(
  input: ProgressCalculationInput
): StudentProgressAnalytics {
  const overview = calculateProgressOverview(input.learningEvents, input.submissions);
  const historicalTrend = reconstructHistoricalMastery(input.allTopics, input.learningEvents);
  const topicProgress = buildTopicProgressItems(input.allTopics, input.userMasteries, input.learningEvents);
  const misconceptions = aggregateRecurringMisconceptions(input.diagnoses, input.allTopics);

  const sevenDays = calculateTimeWindowStats(input.learningEvents, input.submissions, input.allTopics, 7);
  const thirtyDays = calculateTimeWindowStats(input.learningEvents, input.submissions, input.allTopics, 30);

  // Recent 15 learning events
  const sortedRecent = [...input.learningEvents]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 15);

  const recentEvents: RecentLearningActivityItem[] = sortedRecent.map((e) => {
    const topic = input.allTopics.find((t) => t.id === e.topicId);
    const isSuccess =
      e.eventType === "INDEPENDENT_SUCCESS" ||
      e.eventType === "ASSISTED_SUCCESS" ||
      e.eventType === "SOLUTION_REVEALED_SUCCESS";

    return {
      id: e.id,
      topicId: e.topicId,
      topicName: topic?.name || e.topicId,
      eventType: e.eventType,
      createdAt: new Date(e.createdAt).toISOString(),
      hintLevel: e.hintLevel,
      isSuccess,
    };
  });

  return {
    userId: input.userId,
    generatedAt: new Date().toISOString(),
    overview,
    mastery: {
      topics: topicProgress,
      historicalTrend,
    },
    misconceptions,
    recentActivity: {
      sevenDays,
      thirtyDays,
      recentEvents,
    },
  };
}
