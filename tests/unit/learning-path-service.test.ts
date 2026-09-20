import { describe, it, expect, beforeEach } from "vitest";
import { LearningPathService } from "@/server/services/learning-path.service";
import { StudentKnowledgeService } from "@/server/services/student-knowledge.service";
import type {
  ITopicRepository,
  IMasteryRepository,
  ILearningEventRepository,
} from "@/server/repositories";
import type {
  TopicConcept,
  TopicMastery,
  LearningEvent,
} from "@/types/learning";
import type { AuthenticatedContext } from "@/types/auth";

class MockTopicRepo implements ITopicRepository {
  public topics: TopicConcept[] = [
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
  ];

  async findAll(): Promise<TopicConcept[]> {
    return this.topics;
  }
  async findById(id: string): Promise<TopicConcept | null> {
    return this.topics.find((t) => t.id === id) || null;
  }
  async findPrerequisites() {
    return [
      { topicId: "conditions", prerequisiteId: "variables" },
      { topicId: "pointers", prerequisiteId: "variables" },
    ];
  }
}

class MockMasteryRepo implements IMasteryRepository {
  public data = new Map<string, TopicMastery>();

  async findByUserAndConcept(userId: string, conceptId: string): Promise<TopicMastery | null> {
    return this.data.get(`${userId}:${conceptId}`) || null;
  }
  async findAllByUser(userId: string): Promise<TopicMastery[]> {
    return Array.from(this.data.values()).filter((m) => m.userId === userId);
  }
  async upsertMastery(mastery: TopicMastery): Promise<TopicMastery> {
    this.data.set(`${mastery.userId}:${mastery.conceptId}`, mastery);
    return mastery;
  }
}

class MockLearningEventRepo implements ILearningEventRepository {
  public events: LearningEvent[] = [];

  async create(event: Omit<LearningEvent, "id" | "createdAt">): Promise<LearningEvent> {
    const created: LearningEvent = {
      ...event,
      id: `ev_${this.events.length + 1}`,
      createdAt: new Date(),
    };
    this.events.push(created);
    return created;
  }
  async findByUserAndTopic(userId: string, topicId: string): Promise<LearningEvent[]> {
    return this.events.filter((e) => e.userId === userId && e.topicId === topicId);
  }
  async findRecentByUser(userId: string, limit = 50): Promise<LearningEvent[]> {
    return this.events.filter((e) => e.userId === userId).slice(0, limit);
  }
}

describe("LearningPathService", () => {
  let topicRepo: MockTopicRepo;
  let masteryRepo: MockMasteryRepo;
  let eventRepo: MockLearningEventRepo;
  let knowledgeService: StudentKnowledgeService;
  let pathService: LearningPathService;

  const studentAlice: AuthenticatedContext = {
    userId: "usr_alice",
    role: "student",
    provider: "google",
  };

  const studentBob: AuthenticatedContext = {
    userId: "usr_bob",
    role: "student",
    provider: "google",
  };

  beforeEach(() => {
    topicRepo = new MockTopicRepo();
    masteryRepo = new MockMasteryRepo();
    eventRepo = new MockLearningEventRepo();
    knowledgeService = new StudentKnowledgeService(masteryRepo, eventRepo, topicRepo);
    pathService = new LearningPathService(knowledgeService, topicRepo);
  });

  it("throws when authContext is unauthenticated", async () => {
    // @ts-expect-error testing unauthenticated call
    await expect(pathService.getPersonalizedPath(null)).rejects.toThrow();
  });

  it("generates distinct personalized paths for students with different learning profiles", async () => {
    // Alice has mastered variables, struggling with pointers
    await knowledgeService.recordLearningEvent(studentAlice, {
      topicId: "variables",
      eventType: "INDEPENDENT_SUCCESS",
    });
    await knowledgeService.recordLearningEvent(studentAlice, {
      topicId: "variables",
      eventType: "INDEPENDENT_SUCCESS",
    });
    await knowledgeService.recordLearningEvent(studentAlice, {
      topicId: "variables",
      eventType: "INDEPENDENT_SUCCESS",
    });
    await knowledgeService.recordLearningEvent(studentAlice, {
      topicId: "pointers",
      eventType: "FAILURE",
    });

    // Bob has zero history with variables (fresh beginner)
    const [alicePath, bobPath] = await Promise.all([
      pathService.getPersonalizedPath(studentAlice),
      pathService.getPersonalizedPath(studentBob),
    ]);

    expect(alicePath.userId).toBe(studentAlice.userId);
    expect(bobPath.userId).toBe(studentBob.userId);

    // Alice is recommended Pointers / Conditions (since Variables is mastered)
    expect(alicePath.masteredTopics.some((t) => t.topicId === "variables")).toBe(true);
    expect(alicePath.recommendedTopics.some((t) => t.topicId === "pointers")).toBe(true);

    // Bob is recommended Variables first (foundational step)
    expect(bobPath.recommendedTopics[0].topicId).toBe("variables");
    expect(bobPath.blockedTopics.some((t) => t.topicId === "conditions")).toBe(true);
  });
});
