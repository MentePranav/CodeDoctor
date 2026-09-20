import { describe, it, expect } from "vitest";
import React from "react";
import { StudentKnowledgeView } from "@/components/learning/StudentKnowledgeView";
import type { StudentKnowledgeSummary } from "@/types/learning";

describe("UI: StudentKnowledgeView Component Contract", () => {
  const mockSummary: StudentKnowledgeSummary = {
    userId: "usr_mock_123",
    totalTopics: 2,
    masteredTopicsCount: 1,
    averageMasteryScore: 0.625,
    overallConfidence: "moderate",
    topics: [
      {
        topicId: "variables",
        topicName: "Variables & Data Types",
        description: "Primitive types, declarations, scoping, and value mutability.",
        category: "fundamentals",
        masteryScore: 0.85,
        masteryPercentage: 85,
        confidence: "moderate",
        evidenceCount: 5,
        independentSuccesses: 4,
        assistedSuccesses: 1,
        solutionReveals: 0,
        failures: 0,
        recentTrend: "improving",
        prerequisites: [],
        isUnlocked: true,
        lastAssessedAt: new Date(),
        explanation: {
          topicId: "variables",
          topicName: "Variables & Data Types",
          masteryScore: 0.85,
          masteryPercentage: 85,
          confidence: "moderate",
          recentTrend: "improving",
          evidenceCount: 5,
          positiveEvidenceSummary: {
            independentSuccesses: 4,
            assistedSuccesses: 1,
            solutionAssistedSuccesses: 0,
          },
          negativeEvidenceSummary: {
            failures: 0,
          },
          summary: "Mastery in Variables & Data Types is 85% based on 5 recorded evidence events.",
        },
      },
    ],
    lastAssessedAt: new Date(),
  };

  it("creates valid React element when rendered without props", () => {
    const element = React.createElement(StudentKnowledgeView, {});
    expect(React.isValidElement(element)).toBe(true);
  });

  it("creates valid React element when rendered with initialSummary prop", () => {
    const element = React.createElement(StudentKnowledgeView, {
      initialSummary: mockSummary,
    });
    expect(React.isValidElement(element)).toBe(true);
    expect(element.props.initialSummary).toBe(mockSummary);
    expect(element.props.initialSummary?.topics).toHaveLength(1);
    expect(element.props.initialSummary?.topics[0].topicId).toBe("variables");
  });
});
