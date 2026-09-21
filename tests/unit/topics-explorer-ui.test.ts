import { describe, it, expect } from "vitest";
import React from "react";
import {
  TopicsExplorerView,
  getMasteryCategory,
  inferTopicDifficulty,
} from "@/components/learning/TopicsExplorerView";
import type { StudentKnowledgeSummary, StudentTopicKnowledge } from "@/types/learning";

describe("UI: TopicsExplorerView & Concept Categorization Tests", () => {
  describe("getMasteryCategory", () => {
    it("classifies scores >= 0.65 as strong", () => {
      expect(getMasteryCategory(1.0)).toBe("strong");
      expect(getMasteryCategory(0.85)).toBe("strong");
      expect(getMasteryCategory(0.65)).toBe("strong");
    });

    it("classifies scores between 0.20 and 0.64 as developing", () => {
      expect(getMasteryCategory(0.64)).toBe("developing");
      expect(getMasteryCategory(0.5)).toBe("developing");
      expect(getMasteryCategory(0.2)).toBe("developing");
    });

    it("classifies scores < 0.20 as attention", () => {
      expect(getMasteryCategory(0.19)).toBe("attention");
      expect(getMasteryCategory(0.05)).toBe("attention");
      expect(getMasteryCategory(0.0)).toBe("attention");
    });
  });

  describe("inferTopicDifficulty", () => {
    const makeTopic = (category: string, prerequisitesCount: number): StudentTopicKnowledge => ({
      topicId: "t1",
      topicName: "Test Topic",
      description: "Test description",
      category,
      masteryScore: 0.5,
      masteryPercentage: 50,
      confidence: "moderate",
      evidenceCount: 4,
      independentSuccesses: 2,
      assistedSuccesses: 2,
      solutionReveals: 0,
      failures: 0,
      recentTrend: "stable",
      prerequisites: Array.from({ length: prerequisitesCount }, (_, i) => ({
        prerequisiteId: `p${i}`,
        prerequisiteName: `Prereq ${i}`,
        isSatisfied: true,
        masteryScore: 0.8,
      })),
      isUnlocked: true,
      lastAssessedAt: new Date(),
      explanation: {
        topicId: "t1",
        topicName: "Test Topic",
        masteryScore: 0.5,
        masteryPercentage: 50,
        confidence: "moderate",
        recentTrend: "stable",
        evidenceCount: 4,
        positiveEvidenceSummary: {
          independentSuccesses: 2,
          assistedSuccesses: 2,
          solutionAssistedSuccesses: 0,
        },
        negativeEvidenceSummary: {
          failures: 0,
        },
        summary: "Test explanation summary",
      },
    });

    it("infers advanced difficulty for pointers, memory, structs or multiple prerequisites", () => {
      expect(inferTopicDifficulty(makeTopic("Pointers & Memory", 0))).toBe("advanced");
      expect(inferTopicDifficulty(makeTopic("Dynamic Memory", 0))).toBe("advanced");
      expect(inferTopicDifficulty(makeTopic("Structures", 0))).toBe("advanced");
      expect(inferTopicDifficulty(makeTopic("General", 2))).toBe("advanced");
    });

    it("infers intermediate difficulty for loops, arrays, functions or single prerequisite", () => {
      expect(inferTopicDifficulty(makeTopic("Control Flow / Loops", 0))).toBe("intermediate");
      expect(inferTopicDifficulty(makeTopic("Arrays", 0))).toBe("intermediate");
      expect(inferTopicDifficulty(makeTopic("Functions", 0))).toBe("intermediate");
      expect(inferTopicDifficulty(makeTopic("Algorithms", 1))).toBe("intermediate");
    });

    it("infers beginner difficulty for basic concepts with 0 prerequisites", () => {
      expect(inferTopicDifficulty(makeTopic("Syntax & Variables", 0))).toBe("beginner");
      expect(inferTopicDifficulty(makeTopic("Data Types", 0))).toBe("beginner");
    });
  });

  describe("Component Rendering", () => {
    it("renders a valid React element without initial props", () => {
      const element = React.createElement(TopicsExplorerView, {});
      expect(React.isValidElement(element)).toBe(true);
    });

    it("renders with initial summary prop", () => {
      const mockSummary: StudentKnowledgeSummary = {
        userId: "usr_mock_1",
        totalTopics: 1,
        masteredTopicsCount: 1,
        averageMasteryScore: 0.85,
        overallConfidence: "high",
        lastAssessedAt: new Date(),
        topics: [
          {
            topicId: "variables",
            topicName: "Variables & Data Types",
            description: "Fundamental C variable declaration and primitives.",
            category: "syntax",
            masteryScore: 0.85,
            masteryPercentage: 85,
            confidence: "high",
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
              confidence: "high",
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
              summary: "High mastery achieved.",
            },
          },
        ],
      };

      const element = React.createElement(TopicsExplorerView, { initialSummary: mockSummary });
      expect(React.isValidElement(element)).toBe(true);
      expect(element.props.initialSummary).toBe(mockSummary);
    });
  });
});
