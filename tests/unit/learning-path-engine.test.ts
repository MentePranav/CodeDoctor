import { describe, it, expect } from "vitest";
import {
  validatePrerequisiteGraph,
  evaluateTopicPriority,
  generatePersonalizedLearningPath,
} from "@/lib/learning/path-engine";
import type {
  StudentKnowledgeSummary,
  StudentTopicKnowledge,
  TopicConcept,
} from "@/types/learning";
import { AppError } from "@/server/errors";

function createMockTopicKnowledge(
  topicId: string,
  topicName: string,
  masteryScore: number,
  options: Partial<StudentTopicKnowledge> = {}
): StudentTopicKnowledge {
  return {
    topicId,
    topicName,
    description: `${topicName} description`,
    category: "fundamentals",
    masteryScore,
    masteryPercentage: Math.round(masteryScore * 100),
    confidence: options.confidence || (options.evidenceCount && options.evidenceCount >= 8 ? "high" : "moderate"),
    evidenceCount: options.evidenceCount ?? 5,
    independentSuccesses: options.independentSuccesses ?? 2,
    assistedSuccesses: options.assistedSuccesses ?? 2,
    solutionReveals: options.solutionReveals ?? 0,
    failures: options.failures ?? 1,
    recentTrend: options.recentTrend || "stable",
    prerequisites: options.prerequisites || [],
    isUnlocked: options.isUnlocked ?? true,
    lastAssessedAt: new Date(),
    explanation: {
      topicId,
      topicName,
      masteryScore,
      masteryPercentage: Math.round(masteryScore * 100),
      confidence: "moderate",
      recentTrend: "stable",
      evidenceCount: 5,
      positiveEvidenceSummary: { independentSuccesses: 2, assistedSuccesses: 2, solutionAssistedSuccesses: 0 },
      negativeEvidenceSummary: { failures: 1 },
      summary: "Sample explanation",
    },
  };
}

describe("Personalized Learning Path Engine", () => {
  const sampleTopicConcepts: TopicConcept[] = [
    {
      id: "variables",
      slug: "variables",
      name: "Variables",
      description: "Variables description",
      category: "fundamentals",
      prerequisites: [],
    },
    {
      id: "conditions",
      slug: "conditions",
      name: "Conditions",
      description: "Conditions description",
      category: "fundamentals",
      prerequisites: ["variables"],
    },
    {
      id: "pointers",
      slug: "pointers",
      name: "Pointers",
      description: "Pointers description",
      category: "systems",
      prerequisites: ["variables"],
    },
    {
      id: "memory",
      slug: "memory",
      name: "Memory Management",
      description: "Memory description",
      category: "systems",
      prerequisites: ["pointers"],
    },
  ];

  describe("Graph Cycle & Integrity Validation", () => {
    it("passes validation on valid DAG", () => {
      expect(() => validatePrerequisiteGraph(sampleTopicConcepts)).not.toThrow();
    });

    it("throws AppError when circular prerequisite dependency is detected", () => {
      const cyclicTopics: TopicConcept[] = [
        { id: "a", slug: "a", name: "A", description: "", category: "", prerequisites: ["b"] },
        { id: "b", slug: "b", name: "B", description: "", category: "", prerequisites: ["c"] },
        { id: "c", slug: "c", name: "C", description: "", category: "", prerequisites: ["a"] },
      ];

      expect(() => validatePrerequisiteGraph(cyclicTopics)).toThrow(AppError);
    });

    it("throws AppError on self-referencing prerequisite", () => {
      const selfRefTopics: TopicConcept[] = [
        { id: "a", slug: "a", name: "A", description: "", category: "", prerequisites: ["a"] },
      ];

      expect(() => validatePrerequisiteGraph(selfRefTopics)).toThrow(AppError);
    });

    it("throws AppError when referencing non-existent prerequisite topic", () => {
      const missingPrereqTopics: TopicConcept[] = [
        { id: "a", slug: "a", name: "A", description: "", category: "", prerequisites: ["non_existent"] },
      ];

      expect(() => validatePrerequisiteGraph(missingPrereqTopics)).toThrow(AppError);
    });
  });

  describe("Prerequisite-Aware Recommendation Logic", () => {
    it("recommends foundational prerequisite before advanced downstream topic", () => {
      // Pointers is weak (35%), Memory Management is also weak (10%) but blocked by Pointers
      const studentKnowledge: StudentKnowledgeSummary = {
        userId: "usr_student",
        totalTopics: 4,
        masteredTopicsCount: 1,
        averageMasteryScore: 0.35,
        overallConfidence: "moderate",
        topics: [
          createMockTopicKnowledge("variables", "Variables", 0.9, {
            isUnlocked: true,
          }),
          createMockTopicKnowledge("pointers", "Pointers", 0.35, {
            prerequisites: [{ prerequisiteId: "variables", prerequisiteName: "Variables", isSatisfied: true, masteryScore: 0.9 }],
            isUnlocked: true,
            recentTrend: "declining",
          }),
          createMockTopicKnowledge("memory", "Memory Management", 0.1, {
            prerequisites: [{ prerequisiteId: "pointers", prerequisiteName: "Pointers", isSatisfied: false, masteryScore: 0.35 }],
            isUnlocked: false,
          }),
        ],
        lastAssessedAt: new Date(),
      };

      const path = generatePersonalizedLearningPath(studentKnowledge, sampleTopicConcepts);

      // Pointers should be in recommendedTopics
      expect(path.recommendedTopics.some((t) => t.topicId === "pointers")).toBe(true);
      // Memory should be in blockedTopics, NOT in recommendedTopics
      expect(path.blockedTopics.some((t) => t.topicId === "memory")).toBe(true);
      expect(path.recommendedTopics.some((t) => t.topicId === "memory")).toBe(false);

      const memoryBlocked = path.blockedTopics.find((t) => t.topicId === "memory");
      expect(memoryBlocked?.blockedBy).toContain("Pointers");
    });

    it("unlocks downstream topic once prerequisite reaches mastery threshold (>= 65%)", () => {
      const studentKnowledge: StudentKnowledgeSummary = {
        userId: "usr_student",
        totalTopics: 4,
        masteredTopicsCount: 2,
        averageMasteryScore: 0.65,
        overallConfidence: "high",
        topics: [
          createMockTopicKnowledge("variables", "Variables", 0.9, { isUnlocked: true }),
          createMockTopicKnowledge("pointers", "Pointers", 0.8, {
            prerequisites: [{ prerequisiteId: "variables", prerequisiteName: "Variables", isSatisfied: true, masteryScore: 0.9 }],
            isUnlocked: true,
          }),
          createMockTopicKnowledge("memory", "Memory Management", 0.25, {
            prerequisites: [{ prerequisiteId: "pointers", prerequisiteName: "Pointers", isSatisfied: true, masteryScore: 0.8 }],
            isUnlocked: true,
            evidenceCount: 2,
          }),
        ],
        lastAssessedAt: new Date(),
      };

      const path = generatePersonalizedLearningPath(studentKnowledge, sampleTopicConcepts);

      // Memory is now unlocked and eligible for recommendation
      expect(path.recommendedTopics.some((t) => t.topicId === "memory")).toBe(true);
      expect(path.blockedTopics.some((t) => t.topicId === "memory")).toBe(false);
    });

    it("excludes fully mastered topics from top next recommendations", () => {
      const studentKnowledge: StudentKnowledgeSummary = {
        userId: "usr_student",
        totalTopics: 2,
        masteredTopicsCount: 1,
        averageMasteryScore: 0.6,
        overallConfidence: "moderate",
        topics: [
          createMockTopicKnowledge("variables", "Variables", 0.95, { confidence: "high" }),
          createMockTopicKnowledge("conditions", "Conditions", 0.4, {
            prerequisites: [{ prerequisiteId: "variables", prerequisiteName: "Variables", isSatisfied: true, masteryScore: 0.95 }],
          }),
        ],
        lastAssessedAt: new Date(),
      };

      const path = generatePersonalizedLearningPath(studentKnowledge, sampleTopicConcepts);

      expect(path.masteredTopics.some((t) => t.topicId === "variables")).toBe(true);
      expect(path.recommendedTopics.some((t) => t.topicId === "variables")).toBe(false);
      expect(path.recommendedTopics[0].topicId).toBe("conditions");
    });
  });

  describe("Multi-Signal Priority & Trend Weighting", () => {
    it("assigns higher priority to declining topic over stable topic with identical mastery", () => {
      const downstreamMap = new Map<string, string[]>();
      const allKnowledgeMap = new Map<string, StudentTopicKnowledge>();

      const decliningTopic = createMockTopicKnowledge("topic_a", "Topic A", 0.4, {
        recentTrend: "declining",
      });
      const stableTopic = createMockTopicKnowledge("topic_b", "Topic B", 0.4, {
        recentTrend: "stable",
      });

      const resA = evaluateTopicPriority(decliningTopic, allKnowledgeMap, downstreamMap);
      const resB = evaluateTopicPriority(stableTopic, allKnowledgeMap, downstreamMap);

      expect(resA.priority).toBeGreaterThan(resB.priority);
      expect(resA.reasons.some((r) => r.includes("declining"))).toBe(true);
    });

    it("treats low evidence with caution and includes appropriate reason wording", () => {
      const downstreamMap = new Map<string, string[]>();
      const allKnowledgeMap = new Map<string, StudentTopicKnowledge>();

      const lowEvidenceTopic = createMockTopicKnowledge("topic_c", "Topic C", 0.2, {
        confidence: "low",
        evidenceCount: 1,
      });

      const res = evaluateTopicPriority(lowEvidenceTopic, allKnowledgeMap, downstreamMap);
      expect(res.reasons.some((r) => r.includes("Limited initial evidence"))).toBe(true);
    });
  });

  describe("Determinism and Stable Tie-Breaking", () => {
    it("produces identical output for identical inputs across multiple runs", () => {
      const studentKnowledge: StudentKnowledgeSummary = {
        userId: "usr_student",
        totalTopics: 3,
        masteredTopicsCount: 1,
        averageMasteryScore: 0.5,
        overallConfidence: "moderate",
        topics: [
          createMockTopicKnowledge("variables", "Variables", 0.85),
          createMockTopicKnowledge("conditions", "Conditions", 0.45),
          createMockTopicKnowledge("pointers", "Pointers", 0.45),
        ],
        lastAssessedAt: new Date(),
      };

      const run1 = generatePersonalizedLearningPath(studentKnowledge, sampleTopicConcepts);
      const run2 = generatePersonalizedLearningPath(studentKnowledge, sampleTopicConcepts);

      expect(run1.recommendedTopics.map((t) => t.topicId)).toEqual(
        run2.recommendedTopics.map((t) => t.topicId)
      );
    });
  });
});
