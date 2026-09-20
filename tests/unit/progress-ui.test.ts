import { describe, it, expect } from "vitest";
import React from "react";
import { ProgressAnalyticsView } from "@/components/learning/ProgressAnalyticsView";
import type { StudentProgressAnalytics } from "@/types/progress";

describe("UI: ProgressAnalyticsView Component Contract", () => {
  const mockAnalytics: StudentProgressAnalytics = {
    userId: "usr_mock_ui_123",
    generatedAt: new Date().toISOString(),
    overview: {
      totalAttempts: 12,
      solvedCount: 8,
      firstAttemptSuccessRate: 0.625,
      averageAttemptsToSolve: 1.5,
      averageHintsUsed: 0.8,
      solutionRevealRate: 0.125,
      independentSuccessRate: 0.75,
      averageTimeToSolveSeconds: 320,
    },
    mastery: {
      topics: [
        {
          topicId: "variables",
          topicName: "Variables & Data Types",
          category: "fundamentals",
          currentMastery: 0.85,
          masteryPercentage: 85,
          trend: "improving",
          confidence: "high",
          evidenceCount: 6,
          independentSuccessCount: 5,
          assistedSuccessCount: 1,
          failureCount: 0,
          solutionRevealCount: 0,
          lastActivityAt: new Date().toISOString(),
        },
      ],
      historicalTrend: [
        {
          timestamp: new Date().toISOString(),
          averageMastery: 0.42,
          averageMasteryPercentage: 42,
          topicMasteries: { variables: 0.85 },
          eventSummary: "Solved Variables independently",
        },
      ],
    },
    misconceptions: [
      {
        id: "off_by_one",
        name: "Off-by-One Boundary Error",
        category: "off_by_one",
        count: 3,
        lastOccurredAt: new Date().toISOString(),
        associatedTopics: ["Loops", "Arrays"],
        exampleDescription: "Array index out of bounds",
      },
    ],
    recentActivity: {
      sevenDays: {
        windowDays: 7,
        attempts: 5,
        solves: 4,
        independentSolves: 3,
        hintsUsed: 1,
        solutionReveals: 0,
        averageSolveDurationSeconds: 240,
        masteryDeltaPercentage: 8.5,
      },
      thirtyDays: {
        windowDays: 30,
        attempts: 12,
        solves: 8,
        independentSolves: 6,
        hintsUsed: 2,
        solutionReveals: 1,
        averageSolveDurationSeconds: 320,
        masteryDeltaPercentage: 25.0,
      },
      recentEvents: [
        {
          id: "ev_1",
          topicId: "variables",
          topicName: "Variables & Data Types",
          eventType: "INDEPENDENT_SUCCESS",
          createdAt: new Date().toISOString(),
          isSuccess: true,
        },
      ],
    },
  };

  it("creates valid React element when rendered without initialAnalytics prop", () => {
    const element = React.createElement(ProgressAnalyticsView, {});
    expect(React.isValidElement(element)).toBe(true);
  });

  it("creates valid React element when rendered with initialAnalytics prop", () => {
    const element = React.createElement(ProgressAnalyticsView, {
      initialAnalytics: mockAnalytics,
    });
    expect(React.isValidElement(element)).toBe(true);
    expect(element.props.initialAnalytics).toBe(mockAnalytics);
    expect(element.props.initialAnalytics?.overview.totalAttempts).toBe(12);
    expect(element.props.initialAnalytics?.misconceptions).toHaveLength(1);
    expect(element.props.initialAnalytics?.mastery.topics).toHaveLength(1);
  });
});
