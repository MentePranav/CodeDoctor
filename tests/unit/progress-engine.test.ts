import { describe, it, expect } from "vitest";
import {
  calculateProgressOverview,
  reconstructHistoricalMastery,
  aggregateRecurringMisconceptions,
  calculateTimeWindowStats,
  generateStudentProgressAnalytics,
} from "@/lib/learning/progress-engine";
import type { LearningEvent, TopicConcept, TopicMastery } from "@/types/learning";
import type { Diagnosis } from "@/types/diagnosis";

const mockTopics: TopicConcept[] = [
  {
    id: "variables",
    slug: "variables",
    name: "Variables",
    description: "Variables and types",
    category: "fundamentals",
    prerequisites: [],
  },
  {
    id: "conditions",
    slug: "conditions",
    name: "Conditions",
    description: "If-else statements",
    category: "fundamentals",
    prerequisites: ["variables"],
  },
  {
    id: "loops",
    slug: "loops",
    name: "Loops",
    description: "Iterative loops",
    category: "fundamentals",
    prerequisites: ["conditions"],
  },
];

describe("Deterministic Progress Engine", () => {
  describe("calculateProgressOverview", () => {
    it("handles empty events and submissions safely with nulls/zeros", () => {
      const overview = calculateProgressOverview([], []);

      expect(overview.totalAttempts).toBe(0);
      expect(overview.solvedCount).toBe(0);
      expect(overview.firstAttemptSuccessRate).toBeNull();
      expect(overview.averageAttemptsToSolve).toBeNull();
      expect(overview.averageHintsUsed).toBeNull();
      expect(overview.solutionRevealRate).toBeNull();
      expect(overview.independentSuccessRate).toBeNull();
      expect(overview.averageTimeToSolveSeconds).toBeNull();
    });

    it("calculates independent solve on first attempt", () => {
      const now = new Date();
      const events: LearningEvent[] = [
        {
          id: "ev1",
          userId: "user1",
          topicId: "variables",
          eventType: "INDEPENDENT_SUCCESS",
          createdAt: now,
          metadata: { problemId: "prob1" },
        },
      ];

      const overview = calculateProgressOverview(events, []);

      expect(overview.totalAttempts).toBe(1);
      expect(overview.solvedCount).toBe(1);
      expect(overview.firstAttemptSuccessRate).toBe(1.0);
      expect(overview.independentSuccessRate).toBe(1.0);
      expect(overview.averageAttemptsToSolve).toBe(1.0);
      expect(overview.averageHintsUsed).toBe(0.0);
      expect(overview.solutionRevealRate).toBe(0.0);
    });

    it("calculates assisted solve with multiple attempts and hints", () => {
      const t1 = new Date("2026-09-20T00:00:00Z");
      const t2 = new Date("2026-09-20T00:05:00Z");
      const t3 = new Date("2026-09-20T00:10:00Z");

      const events: LearningEvent[] = [
        {
          id: "ev1",
          userId: "user1",
          topicId: "loops",
          eventType: "FAILURE",
          createdAt: t1,
          metadata: { problemId: "prob_loops" },
        },
        {
          id: "ev2",
          userId: "user1",
          topicId: "loops",
          eventType: "HINT_REQUEST",
          hintLevel: 1,
          createdAt: t2,
          metadata: { problemId: "prob_loops" },
        },
        {
          id: "ev3",
          userId: "user1",
          topicId: "loops",
          eventType: "ASSISTED_SUCCESS",
          hintLevel: 1,
          createdAt: t3,
          metadata: { problemId: "prob_loops" },
        },
      ];

      const overview = calculateProgressOverview(events, []);

      expect(overview.solvedCount).toBe(1);
      expect(overview.firstAttemptSuccessRate).toBe(0.0);
      expect(overview.independentSuccessRate).toBe(0.0);
      expect(overview.averageHintsUsed).toBe(1.0);
      expect(overview.averageTimeToSolveSeconds).toBe(600); // 10 minutes = 600s
    });

    it("handles solution reveals properly", () => {
      const t1 = new Date("2026-09-20T00:00:00Z");
      const t2 = new Date("2026-09-20T00:02:00Z");

      const events: LearningEvent[] = [
        {
          id: "ev1",
          userId: "user1",
          topicId: "conditions",
          eventType: "SOLUTION_REVEAL",
          createdAt: t1,
          metadata: { problemId: "prob_cond" },
        },
        {
          id: "ev2",
          userId: "user1",
          topicId: "conditions",
          eventType: "SOLUTION_REVEALED_SUCCESS",
          hintLevel: 5,
          createdAt: t2,
          metadata: { problemId: "prob_cond" },
        },
      ];

      const overview = calculateProgressOverview(events, []);

      expect(overview.solvedCount).toBe(1);
      expect(overview.solutionRevealRate).toBe(1.0);
      expect(overview.independentSuccessRate).toBe(0.0);
    });

    it("safely excludes negative durations or abandoned sessions > 24 hours", () => {
      const tStart = new Date("2026-09-10T00:00:00Z");
      const tEnd = new Date("2026-09-15T00:00:00Z"); // 5 days later (abandoned)

      const events: LearningEvent[] = [
        {
          id: "ev1",
          userId: "user1",
          topicId: "variables",
          eventType: "FAILURE",
          createdAt: tStart,
          metadata: { problemId: "prob_abandoned" },
        },
        {
          id: "ev2",
          userId: "user1",
          topicId: "variables",
          eventType: "INDEPENDENT_SUCCESS",
          createdAt: tEnd,
          metadata: { problemId: "prob_abandoned" },
        },
      ];

      const overview = calculateProgressOverview(events, []);
      expect(overview.averageTimeToSolveSeconds).toBeNull(); // filtered out due to > 86400s
    });
  });

  describe("reconstructHistoricalMastery", () => {
    it("returns empty array when events or topics are empty", () => {
      expect(reconstructHistoricalMastery([], [])).toEqual([]);
      expect(reconstructHistoricalMastery(mockTopics, [])).toEqual([]);
    });

    it("reconstructs mastery progression chronologically", () => {
      const t1 = new Date("2026-09-20T01:00:00Z");
      const t2 = new Date("2026-09-20T02:00:00Z");

      const events: LearningEvent[] = [
        {
          id: "ev1",
          userId: "user1",
          topicId: "variables",
          eventType: "INDEPENDENT_SUCCESS",
          createdAt: t1,
        },
        {
          id: "ev2",
          userId: "user1",
          topicId: "conditions",
          eventType: "INDEPENDENT_SUCCESS",
          createdAt: t2,
        },
      ];

      const timeline = reconstructHistoricalMastery(mockTopics, events);

      expect(timeline).toHaveLength(2);
      expect(timeline[0].topicMasteries["variables"]).toBeGreaterThan(0);
      expect(timeline[0].topicMasteries["conditions"]).toBe(0);
      expect(timeline[1].topicMasteries["conditions"]).toBeGreaterThan(0);
      expect(timeline[1].averageMastery).toBeGreaterThan(timeline[0].averageMastery);
    });
  });

  describe("aggregateRecurringMisconceptions", () => {
    it("returns empty array for empty diagnoses", () => {
      expect(aggregateRecurringMisconceptions([], mockTopics)).toEqual([]);
    });

    it("aggregates and ranks bug categories by occurrence count descending", () => {
      const diagnoses: Diagnosis[] = [
        {
          id: "d1",
          submissionId: "s1",
          userId: "user1",
          bugCategory: "off_by_one",
          severity: "warning",
          rootCause: "Array index out of bounds",
          underlyingConcept: "Loops & Iteration",
          explanation: "Loop ran 1 past the end",
          confidence: 0.95,
          createdAt: new Date("2026-09-20T01:00:00Z"),
        },
        {
          id: "d2",
          submissionId: "s2",
          userId: "user1",
          bugCategory: "off_by_one",
          severity: "critical",
          rootCause: "Fencepost error",
          underlyingConcept: "Arrays",
          explanation: "Accessed index length",
          confidence: 0.9,
          createdAt: new Date("2026-09-20T02:00:00Z"),
        },
        {
          id: "d3",
          submissionId: "s3",
          userId: "user1",
          bugCategory: "null_or_undefined_dereference",
          severity: "critical",
          rootCause: "Null check missing",
          underlyingConcept: "Pointers",
          explanation: "Dereferenced null pointer",
          confidence: 0.88,
          createdAt: new Date("2026-09-20T03:00:00Z"),
        },
      ];

      const results = aggregateRecurringMisconceptions(diagnoses, mockTopics);

      expect(results).toHaveLength(2);
      expect(results[0].id).toBe("off_by_one");
      expect(results[0].count).toBe(2);
      expect(results[0].associatedTopics).toContain("Loops & Iteration");
      expect(results[0].associatedTopics).toContain("Arrays");

      expect(results[1].id).toBe("null_or_undefined_dereference");
      expect(results[1].count).toBe(1);
    });
  });

  describe("calculateTimeWindowStats", () => {
    it("aggregates 7-day and 30-day stats", () => {
      const now = new Date();
      const events: LearningEvent[] = [
        {
          id: "ev1",
          userId: "user1",
          topicId: "variables",
          eventType: "INDEPENDENT_SUCCESS",
          createdAt: now,
        },
      ];

      const stats = calculateTimeWindowStats(events, [], mockTopics, 7);

      expect(stats.windowDays).toBe(7);
      expect(stats.attempts).toBe(1);
      expect(stats.solves).toBe(1);
      expect(stats.independentSolves).toBe(1);
    });
  });

  describe("generateStudentProgressAnalytics", () => {
    it("assembles complete analytics response object", () => {
      const userMasteries: TopicMastery[] = [
        {
          userId: "user1",
          conceptId: "variables",
          masteryScore: 0.8,
          evidenceCount: 4,
          independentSuccessCount: 3,
          assistedSuccessCount: 1,
          failureCount: 0,
          solutionRevealCount: 0,
          confidenceLevel: "moderate",
          recentTrend: "improving",
          lastAssessedAt: new Date(),
        },
      ];

      const result = generateStudentProgressAnalytics({
        userId: "user1",
        allTopics: mockTopics,
        userMasteries,
        learningEvents: [],
        submissions: [],
        diagnoses: [],
      });

      expect(result.userId).toBe("user1");
      expect(result.overview.totalAttempts).toBe(0);
      expect(result.mastery.topics).toHaveLength(3);
      expect(result.recentActivity.sevenDays.windowDays).toBe(7);
      expect(result.recentActivity.thirtyDays.windowDays).toBe(30);
    });
  });
});
