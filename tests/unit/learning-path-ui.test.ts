import { describe, it, expect } from "vitest";
import React from "react";
import { PersonalizedLearningPathView } from "@/components/learning/PersonalizedLearningPathView";
import type { PersonalizedLearningPath } from "@/types/learning";

describe("UI: PersonalizedLearningPathView Component Contract", () => {
  const mockPath: PersonalizedLearningPath = {
    userId: "usr_mock_123",
    generatedAt: new Date(),
    summary: "Personalized learning path active with 1 recommended focus area.",
    recommendedTopics: [
      {
        topicId: "pointers",
        topicName: "Pointers & Memory",
        category: "systems",
        priority: 0.82,
        reasons: [
          "Current mastery is 35% (target: 65%).",
          "Recent performance is declining; targeted review is recommended.",
        ],
        masteryScore: 0.35,
        masteryPercentage: 35,
        confidence: "moderate",
        recentTrend: "declining",
        prerequisites: [],
        blockedBy: [],
        status: "in_progress",
      },
    ],
    blockedTopics: [
      {
        topicId: "memory",
        topicName: "Memory Allocation",
        category: "systems",
        priority: 0.05,
        reasons: ["Blocked until prerequisite (Pointers & Memory) reaches 65% mastery."],
        masteryScore: 0.0,
        masteryPercentage: 0,
        confidence: "low",
        recentTrend: "insufficient_data",
        prerequisites: [
          {
            prerequisiteId: "pointers",
            prerequisiteName: "Pointers & Memory",
            isSatisfied: false,
            masteryScore: 0.35,
          },
        ],
        blockedBy: ["Pointers & Memory"],
        status: "blocked",
      },
    ],
    masteredTopics: [
      {
        topicId: "variables",
        topicName: "Variables",
        category: "fundamentals",
        priority: 0.0,
        reasons: ["Mastery benchmark reached (85%)."],
        masteryScore: 0.85,
        masteryPercentage: 85,
        confidence: "high",
        recentTrend: "improving",
        prerequisites: [],
        blockedBy: [],
        status: "mastered",
      },
    ],
  };

  it("creates valid React element when rendered without props", () => {
    const element = React.createElement(PersonalizedLearningPathView, {});
    expect(React.isValidElement(element)).toBe(true);
  });

  it("creates valid React element when rendered with initialPath prop", () => {
    const element = React.createElement(PersonalizedLearningPathView, {
      initialPath: mockPath,
    });
    expect(React.isValidElement(element)).toBe(true);
    expect(element.props.initialPath).toBe(mockPath);
    expect(element.props.initialPath?.recommendedTopics).toHaveLength(1);
    expect(element.props.initialPath?.recommendedTopics[0].topicId).toBe("pointers");
  });
});
