/**
 * Deterministic Personalized Learning Path Engine
 *
 * Evaluates student knowledge states against curriculum prerequisite graphs (DAGs),
 * identifying weak concepts, prerequisite blockers, and high-priority next targets.
 *
 * CRITICAL RULE:
 * Pure deterministic mathematical & graph-based logic. Zero LLM hallucinations or arbitrary scores.
 */

import { LEARNING_PATH_CONFIG, MASTERY_CONFIG } from "@/config/constants";
import { AppError } from "@/server/errors";
import type {
  LearningPathItem,
  LearningPathItemStatus,
  PersonalizedLearningPath,
  StudentKnowledgeSummary,
  StudentTopicKnowledge,
  TopicConcept,
} from "@/types/learning";

/**
 * Validates that the topic graph forms a valid Directed Acyclic Graph (DAG)
 * with no self-loops, missing topics, or circular dependencies.
 */
export function validatePrerequisiteGraph(topics: TopicConcept[]): void {
  const topicIds = new Set(topics.map((t) => t.id));

  // 1. Check for unknown or self-referencing prerequisites
  for (const topic of topics) {
    for (const prereqId of topic.prerequisites) {
      if (!topicIds.has(prereqId)) {
        throw new AppError(
          `Prerequisite topic '${prereqId}' referenced by '${topic.id}' does not exist.`,
          500,
          "INVALID_PREREQUISITE_GRAPH"
        );
      }
      if (prereqId === topic.id) {
        throw new AppError(
          `Topic '${topic.id}' cannot have itself as a prerequisite.`,
          500,
          "INVALID_PREREQUISITE_GRAPH"
        );
      }
    }
  }

  // 2. Cycle detection using Kahn's algorithm (topological sort)
  const inDegree = new Map<string, number>();
  const adjacency = new Map<string, string[]>();

  for (const topic of topics) {
    inDegree.set(topic.id, topic.prerequisites.length);
    for (const prereqId of topic.prerequisites) {
      const dependents = adjacency.get(prereqId) || [];
      dependents.push(topic.id);
      adjacency.set(prereqId, dependents);
    }
  }

  const queue: string[] = [];
  inDegree.forEach((degree, id) => {
    if (degree === 0) queue.push(id);
  });

  let visitedCount = 0;
  while (queue.length > 0) {
    const current = queue.shift()!;
    visitedCount++;

    const dependents = adjacency.get(current) || [];
    for (const depId of dependents) {
      const currentDeg = inDegree.get(depId)! - 1;
      inDegree.set(depId, currentDeg);
      if (currentDeg === 0) {
        queue.push(depId);
      }
    }
  }

  if (visitedCount !== topics.length) {
    throw new AppError(
      "Circular dependency detected in topic prerequisite graph.",
      500,
      "CYCLIC_PREREQUISITE_GRAPH"
    );
  }
}

/**
 * Builds a map of topicId -> downstream dependent topic names that require it as a prerequisite.
 */
export function buildDownstreamDependencyMap(
  topics: TopicConcept[]
): Map<string, string[]> {
  const map = new Map<string, string[]>();
  for (const topic of topics) {
    for (const prereqId of topic.prerequisites) {
      const list = map.get(prereqId) || [];
      list.push(topic.name);
      map.set(prereqId, list);
    }
  }
  return map;
}

/**
 * Deterministically scores and explains a candidate topic's learning priority.
 */
export function evaluateTopicPriority(
  topicKnowledge: StudentTopicKnowledge,
  allKnowledgeMap: Map<string, StudentTopicKnowledge>,
  downstreamMap: Map<string, string[]>
): { priority: number; status: LearningPathItemStatus; reasons: string[]; blockedBy: string[] } {
  const isMastered =
    topicKnowledge.masteryScore >= MASTERY_CONFIG.MASTERY_THRESHOLD &&
    topicKnowledge.confidence !== "low";

  // 1. Mastered Topic Handling
  if (isMastered) {
    return {
      priority: 0.0,
      status: "mastered",
      reasons: [
        `Mastery benchmark reached (${topicKnowledge.masteryPercentage}%). Concept is firmly established.`,
      ],
      blockedBy: [],
    };
  }

  // 2. Evaluate Prerequisite Blockers
  const unsatisfiedPrereqs = topicKnowledge.prerequisites.filter((p) => !p.isSatisfied);
  if (unsatisfiedPrereqs.length > 0) {
    const blockedNames = unsatisfiedPrereqs.map((p) => p.prerequisiteName);
    return {
      priority: 0.05,
      status: "blocked",
      reasons: [
        `Blocked until prerequisite${
          unsatisfiedPrereqs.length === 1 ? "" : "s"
        } (${blockedNames.join(", ")}) reach ${Math.round(
          MASTERY_CONFIG.MASTERY_THRESHOLD * 100
        )}% mastery.`,
      ],
      blockedBy: blockedNames,
    };
  }

  // 3. Eligible Topic: Multi-Signal Priority Scoring
  const weights = LEARNING_PATH_CONFIG.WEIGHTS;
  const reasons: string[] = [];

  // Signal A: Weakness (distance below benchmark 0.65)
  const masteryGap = Math.max(0, MASTERY_CONFIG.MASTERY_THRESHOLD - topicKnowledge.masteryScore);
  const normalizedGap = masteryGap / MASTERY_CONFIG.MASTERY_THRESHOLD;
  const weaknessScore = normalizedGap * weights.WEAKNESS;

  if (topicKnowledge.evidenceCount > 0) {
    reasons.push(
      `Current mastery is ${topicKnowledge.masteryPercentage}% (target: ${Math.round(
        MASTERY_CONFIG.MASTERY_THRESHOLD * 100
      )}%).`
    );
  } else {
    reasons.push("Foundational concept ready for introductory practice.");
  }

  // Signal B: Prerequisite Readiness
  let readinessScore = weights.PREREQUISITE_READINESS;
  if (topicKnowledge.prerequisites.length > 0) {
    reasons.push(
      `All prerequisites (${topicKnowledge.prerequisites
        .map((p) => p.prerequisiteName)
        .join(", ")}) are satisfied.`
    );
  }

  // Signal C: Downstream Dependency Importance
  const downstreamNames = downstreamMap.get(topicKnowledge.topicId) || [];
  if (downstreamNames.length > 0) {
    readinessScore += 0.1;
    reasons.push(
      `Key foundation for downstream topic${
        downstreamNames.length === 1 ? "" : "s"
      }: ${downstreamNames.join(", ")}.`
    );
  }

  // Signal D: Recent Trend Urgency
  let trendScore = 0;
  if (topicKnowledge.recentTrend === "declining") {
    trendScore = weights.TREND_DECLINING;
    reasons.push("Recent performance is declining; targeted review is recommended.");
  } else if (topicKnowledge.recentTrend === "improving") {
    trendScore = weights.TREND_IMPROVING;
    reasons.push("Positive learning momentum in progress.");
  }

  // Signal E: Evidence Confidence & Struggle Confirmation
  let confidenceScore = 0;
  if (topicKnowledge.confidence !== "low") {
    confidenceScore = weights.CONFIRMED_STRUGGLE;
    reasons.push(
      `${topicKnowledge.evidenceCount} recorded evidence events confirm focused practice is needed.`
    );
  } else if (topicKnowledge.evidenceCount > 0) {
    reasons.push("Limited initial evidence; additional practice will solidify estimation.");
  }

  // Signal F: Continuation Affinity
  let continuationScore = 0;
  if (topicKnowledge.evidenceCount > 0 && topicKnowledge.masteryScore < MASTERY_CONFIG.MASTERY_THRESHOLD) {
    continuationScore = weights.CONTINUATION;
  }

  const rawPriority =
    weaknessScore + readinessScore + trendScore + confidenceScore + continuationScore;
  const priority = Math.min(1.0, Math.max(0.1, Math.round(rawPriority * 1000) / 1000));

  const status: LearningPathItemStatus =
    topicKnowledge.evidenceCount > 0 ? "in_progress" : "recommended";

  return {
    priority,
    status,
    reasons,
    blockedBy: [],
  };
}

/**
 * Generates the full Personalized Learning Path from a verified student knowledge summary.
 */
export function generatePersonalizedLearningPath(
  summary: StudentKnowledgeSummary,
  allTopicConcepts: TopicConcept[]
): PersonalizedLearningPath {
  // 1. Verify DAG integrity
  validatePrerequisiteGraph(allTopicConcepts);

  // 2. Build downstream dependency map
  const downstreamMap = buildDownstreamDependencyMap(allTopicConcepts);

  // 3. Build knowledge lookup map
  const knowledgeMap = new Map<string, StudentTopicKnowledge>();
  for (const topic of summary.topics) {
    knowledgeMap.set(topic.topicId, topic);
  }

  const allItems: LearningPathItem[] = summary.topics.map((t) => {
    const evalResult = evaluateTopicPriority(t, knowledgeMap, downstreamMap);

    return {
      topicId: t.topicId,
      topicName: t.topicName,
      category: t.category,
      priority: evalResult.priority,
      reasons: evalResult.reasons,
      masteryScore: t.masteryScore,
      masteryPercentage: t.masteryPercentage,
      confidence: t.confidence,
      recentTrend: t.recentTrend,
      prerequisites: t.prerequisites,
      blockedBy: evalResult.blockedBy,
      status: evalResult.status,
    };
  });

  // 4. Filter and Sort Categories Deterministically
  const recommendedItems = allItems
    .filter((item) => item.status === "recommended" || item.status === "in_progress")
    .sort((a, b) => {
      // Deterministic Sort Hierarchy:
      // 1. Priority DESC
      if (b.priority !== a.priority) return b.priority - a.priority;
      // 2. Evidence Count (Mastery Score Gap) DESC
      const bKnowledge = knowledgeMap.get(b.topicId)?.evidenceCount || 0;
      const aKnowledge = knowledgeMap.get(a.topicId)?.evidenceCount || 0;
      if (bKnowledge !== aKnowledge) return bKnowledge - aKnowledge;
      // 3. Topic ID ASC (Stable Lexicographical Tie-Breaker)
      return a.topicId.localeCompare(b.topicId);
    })
    .slice(0, LEARNING_PATH_CONFIG.MAX_RECOMMENDED_TOPICS);

  const blockedItems = allItems
    .filter((item) => item.status === "blocked")
    .sort((a, b) => a.topicId.localeCompare(b.topicId));

  const masteredItems = allItems
    .filter((item) => item.status === "mastered")
    .sort((a, b) => b.masteryScore - a.masteryScore);

  // 5. Generate Overview Summary
  let summaryText = `Personalized learning path active with ${recommendedItems.length} recommended focus area${
    recommendedItems.length === 1 ? "" : "s"
  }.`;

  if (recommendedItems.length > 0) {
    const topTopic = recommendedItems[0];
    summaryText += ` Top recommendation: ${topTopic.topicName} (${topTopic.masteryPercentage}% mastery).`;
  }
  if (blockedItems.length > 0) {
    summaryText += ` ${blockedItems.length} downstream topic${
      blockedItems.length === 1 ? " is" : "s are"
    } waiting on foundational prerequisites.`;
  }

  return {
    userId: summary.userId,
    generatedAt: new Date(),
    recommendedTopics: recommendedItems,
    blockedTopics: blockedItems,
    masteredTopics: masteredItems,
    summary: summaryText,
  };
}
