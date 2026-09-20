/**
 * Deterministic Student Knowledge & Mastery Engine
 *
 * Implements bounded, explainable, evidence-weighted mastery calculation
 * based on verified learning events, hint usage tiers, recency decay,
 * and Laplace prior smoothing.
 *
 * CRITICAL RULE:
 * The AI never sets student mastery directly. Mastery is strictly computed
 * from deterministic server-verified evidence.
 */

import { MASTERY_CONFIG } from "@/config/constants";
import type {
  EvidenceConfidence,
  LearningEvent,
  MasteryExplanation,
  RecentTrend,
  TopicConcept,
  TopicMastery,
} from "@/types/learning";

export interface MasteryCalculationResult {
  masteryScore: number;
  evidenceCount: number;
  independentSuccessCount: number;
  assistedSuccessCount: number;
  failureCount: number;
  solutionRevealCount: number;
  confidence: EvidenceConfidence;
  recentTrend: RecentTrend;
  explanation: MasteryExplanation;
}

/**
 * Returns the deterministic base evidence weight for a learning event.
 */
export function getEventEvidenceWeight(event: LearningEvent): number {
  switch (event.eventType) {
    case "INDEPENDENT_SUCCESS":
      return MASTERY_CONFIG.WEIGHTS.INDEPENDENT_SUCCESS; // +1.0

    case "ASSISTED_SUCCESS": {
      const level = event.hintLevel;
      if (level === 1) return MASTERY_CONFIG.WEIGHTS.HINT_1_SUCCESS; // +0.70
      if (level === 2) return MASTERY_CONFIG.WEIGHTS.HINT_2_SUCCESS; // +0.50
      if (level === 3) return MASTERY_CONFIG.WEIGHTS.HINT_3_SUCCESS; // +0.35
      if (level === 4) return MASTERY_CONFIG.WEIGHTS.HINT_4_SUCCESS; // +0.20
      return MASTERY_CONFIG.WEIGHTS.HINT_2_SUCCESS; // +0.50 default assisted
    }

    case "SOLUTION_REVEALED_SUCCESS":
      return MASTERY_CONFIG.WEIGHTS.SOLUTION_REVEAL_SUCCESS; // +0.05

    case "FAILURE":
      return -MASTERY_CONFIG.WEIGHTS.FAILURE; // -0.35

    case "HINT_REQUEST":
    case "SOLUTION_REVEAL":
    case "ATTEMPT":
    default:
      return 0; // Neutral structural events
  }
}

/**
 * Computes evidence confidence based on the volume and sufficiency of evidence events.
 */
export function calculateConfidence(evidenceCount: number): EvidenceConfidence {
  if (evidenceCount <= MASTERY_CONFIG.CONFIDENCE_THRESHOLDS.LOW_MAX) {
    return "low";
  }
  if (evidenceCount <= MASTERY_CONFIG.CONFIDENCE_THRESHOLDS.MODERATE_MAX) {
    return "moderate";
  }
  return "high";
}

/**
 * Calculates recent performance trajectory (improving, stable, declining)
 * by comparing recent evidence with historical evidence.
 */
export function calculateRecentTrend(events: LearningEvent[]): RecentTrend {
  // Filter for scored performance events only
  const scoredEvents = events.filter((e) => getEventEvidenceWeight(e) !== 0);

  if (scoredEvents.length < 3) {
    return "insufficient_data";
  }

  const midpoint = Math.floor(scoredEvents.length / 2);
  const olderHalf = scoredEvents.slice(0, midpoint);
  const newerHalf = scoredEvents.slice(midpoint);

  const olderAvg =
    olderHalf.reduce((sum, e) => sum + getEventEvidenceWeight(e), 0) / olderHalf.length;
  const newerAvg =
    newerHalf.reduce((sum, e) => sum + getEventEvidenceWeight(e), 0) / newerHalf.length;

  const diff = newerAvg - olderAvg;

  if (diff > 0.15) {
    return "improving";
  }
  if (diff < -0.15) {
    return "declining";
  }
  return "stable";
}

/**
 * Core deterministic mastery calculation algorithm.
 */
export function calculateTopicMasteryFromEvents(
  topicId: string,
  topicName: string,
  events: LearningEvent[]
): MasteryCalculationResult {
  // Sort events chronologically (oldest to newest)
  const sortedEvents = [...events].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  );

  let independentCount = 0;
  let assistedCount = 0;
  let solutionRevealCount = 0;
  let failureCount = 0;

  // Filter scored events
  const scoredEvents: { event: LearningEvent; weight: number }[] = [];
  for (const event of sortedEvents) {
    const weight = getEventEvidenceWeight(event);
    if (event.eventType === "INDEPENDENT_SUCCESS") independentCount++;
    else if (event.eventType === "ASSISTED_SUCCESS") assistedCount++;
    else if (event.eventType === "SOLUTION_REVEALED_SUCCESS" || event.eventType === "SOLUTION_REVEAL")
      solutionRevealCount++;
    else if (event.eventType === "FAILURE") failureCount++;

    if (weight !== 0) {
      scoredEvents.push({ event, weight });
    }
  }

  const evidenceCount = scoredEvents.length;

  if (evidenceCount === 0) {
    const emptyExplanation: MasteryExplanation = {
      topicId,
      topicName,
      masteryScore: 0.0,
      masteryPercentage: 0,
      confidence: "low",
      recentTrend: "insufficient_data",
      evidenceCount: 0,
      positiveEvidenceSummary: {
        independentSuccesses: 0,
        assistedSuccesses: 0,
        solutionAssistedSuccesses: 0,
      },
      negativeEvidenceSummary: {
        failures: 0,
      },
      summary: `No learning evidence recorded yet for ${topicName}. Complete challenges to build mastery.`,
    };

    return {
      masteryScore: 0.0,
      evidenceCount: 0,
      independentSuccessCount: 0,
      assistedSuccessCount: 0,
      failureCount: 0,
      solutionRevealCount: 0,
      confidence: "low",
      recentTrend: "insufficient_data",
      explanation: emptyExplanation,
    };
  }

  // Calculate recency-weighted positive and negative evidence
  let positiveEvidence = 0;
  let negativeEvidence = 0;
  const n = scoredEvents.length;
  const minDecay = MASTERY_CONFIG.RECENCY_DECAY_MIN; // 0.5

  for (let i = 0; i < n; i++) {
    const { weight } = scoredEvents[i];
    // Linear recency factor: from minDecay (oldest) to 1.0 (newest)
    const recencyMultiplier = n > 1 ? minDecay + (1 - minDecay) * (i / (n - 1)) : 1.0;

    if (weight > 0) {
      positiveEvidence += weight * recencyMultiplier;
    } else if (weight < 0) {
      negativeEvidence += Math.abs(weight) * recencyMultiplier;
    }
  }

  // Laplace-smoothed normalized mastery calculation
  const baseline = MASTERY_CONFIG.BASELINE_EVIDENCE; // 1.0
  const rawScore = positiveEvidence / (positiveEvidence + negativeEvidence + baseline);

  // Strictly bound between 0.0 and 1.0, rounded to 3 decimal places
  const masteryScore = Math.min(1.0, Math.max(0.0, Math.round(rawScore * 1000) / 1000));
  const masteryPercentage = Math.round(masteryScore * 100);

  const confidence = calculateConfidence(evidenceCount);
  const recentTrend = calculateRecentTrend(sortedEvents);

  // Generate explainability narrative
  const summaryParts: string[] = [];
  summaryParts.push(
    `Mastery in ${topicName} is estimated at ${masteryPercentage}% based on ${evidenceCount} evidence event${
      evidenceCount === 1 ? "" : "s"
    }.`
  );

  if (independentCount > 0) {
    summaryParts.push(
      `${independentCount} independent solve${
        independentCount === 1 ? "" : "s"
      } provide strong positive evidence.`
    );
  }
  if (assistedCount > 0) {
    summaryParts.push(
      `${assistedCount} assisted solve${
        assistedCount === 1 ? "" : "s"
      } demonstrate active concept application.`
    );
  }
  if (failureCount > 0) {
    summaryParts.push(
      `${failureCount} failed attempt${
        failureCount === 1 ? "" : "s"
      } highlight areas for targeted practice.`
    );
  }
  if (recentTrend === "improving") {
    summaryParts.push("Recent performance trajectory shows steady improvement.");
  } else if (recentTrend === "declining") {
    summaryParts.push("Recent attempts show increased difficulty; reviewing fundamentals is suggested.");
  }

  const explanation: MasteryExplanation = {
    topicId,
    topicName,
    masteryScore,
    masteryPercentage,
    confidence,
    recentTrend,
    evidenceCount,
    positiveEvidenceSummary: {
      independentSuccesses: independentCount,
      assistedSuccesses: assistedCount,
      solutionAssistedSuccesses: solutionRevealCount,
    },
    negativeEvidenceSummary: {
      failures: failureCount,
    },
    summary: summaryParts.join(" "),
  };

  return {
    masteryScore,
    evidenceCount,
    independentSuccessCount: independentCount,
    assistedSuccessCount: assistedCount,
    failureCount,
    solutionRevealCount,
    confidence,
    recentTrend,
    explanation,
  };
}

/**
 * Architectural knowledge model interface
 */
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

export class DeterministicKnowledgeEngine implements IKnowledgeModelEngine {
  calculateUpdatedMastery(
    currentMastery: TopicMastery | null,
    isIndependentSuccess: boolean,
    hintsUsedCount: number
  ): number {
    const existingEvents: LearningEvent[] = [];
    const userId = currentMastery?.userId || "user_placeholder";
    const topicId = currentMastery?.conceptId || "topic_placeholder";

    // Reconstruct prior counts if legacy record provided
    if (currentMastery) {
      for (let i = 0; i < currentMastery.independentSuccessCount; i++) {
        existingEvents.push({
          id: `legacy_indep_${i}`,
          userId,
          topicId,
          eventType: "INDEPENDENT_SUCCESS",
          createdAt: new Date(Date.now() - 1000000 + i * 1000),
        });
      }
      for (let i = 0; i < currentMastery.assistedSuccessCount; i++) {
        existingEvents.push({
          id: `legacy_asst_${i}`,
          userId,
          topicId,
          eventType: "ASSISTED_SUCCESS",
          hintLevel: 2,
          createdAt: new Date(Date.now() - 500000 + i * 1000),
        });
      }
    }

    // Add new event
    const newEventType = isIndependentSuccess
      ? "INDEPENDENT_SUCCESS"
      : hintsUsedCount >= 5
      ? "SOLUTION_REVEALED_SUCCESS"
      : "ASSISTED_SUCCESS";

    existingEvents.push({
      id: "new_event",
      userId,
      topicId,
      eventType: newEventType,
      hintLevel: isIndependentSuccess ? undefined : Math.min(4, Math.max(1, hintsUsedCount)),
      createdAt: new Date(),
    });

    const result = calculateTopicMasteryFromEvents(topicId, topicId, existingEvents);
    return result.masteryScore;
  }

  recommendNextConcepts(
    userMasteries: TopicMastery[],
    allConcepts: TopicConcept[]
  ): TopicConcept[] {
    const masteredIds = new Set(
      userMasteries
        .filter((m) => m.masteryScore >= MASTERY_CONFIG.MASTERY_THRESHOLD)
        .map((m) => m.conceptId)
    );

    return allConcepts.filter((c) => {
      // If already mastered, don't recommend as next
      if (masteredIds.has(c.id)) return false;
      // If all prerequisites are mastered, it's available!
      return c.prerequisites.every((prereqId) => masteredIds.has(prereqId));
    });
  }
}
