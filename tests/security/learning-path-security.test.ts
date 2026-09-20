import { describe, it, expect } from "vitest";
import { LearningPathService } from "@/server/services/learning-path.service";
import { StudentKnowledgeService } from "@/server/services/student-knowledge.service";
import type {
  ITopicRepository,
  IMasteryRepository,
  ILearningEventRepository,
} from "@/server/repositories";
import type { TopicConcept, TopicMastery, LearningEvent } from "@/types/learning";
import type { AuthenticatedContext } from "@/types/auth";
import { UnauthorizedError } from "@/server/errors";

describe("Security: Personalized Learning Path Isolation", () => {
  const userAlice: AuthenticatedContext = {
    userId: "usr_alice_sec",
    role: "student",
    provider: "google",
  };

  const userBob: AuthenticatedContext = {
    userId: "usr_bob_sec",
    role: "student",
    provider: "google",
  };

  const mockTopics: TopicConcept[] = [
    {
      id: "pointers",
      slug: "pointers",
      name: "Pointers",
      description: "Pointers description",
      category: "systems",
      prerequisites: [],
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

  class SecureTopicRepo implements ITopicRepository {
    async findAll(): Promise<TopicConcept[]> {
      return mockTopics;
    }
    async findById(id: string): Promise<TopicConcept | null> {
      return mockTopics.find((t) => t.id === id) || null;
    }
    async findPrerequisites() {
      return [{ topicId: "memory", prerequisiteId: "pointers" }];
    }
  }

  class SecureMasteryRepo implements IMasteryRepository {
    private store = new Map<string, TopicMastery>();

    async findByUserAndConcept(userId: string, conceptId: string): Promise<TopicMastery | null> {
      return this.store.get(`${userId}:${conceptId}`) || null;
    }
    async findAllByUser(userId: string): Promise<TopicMastery[]> {
      return Array.from(this.store.values()).filter((m) => m.userId === userId);
    }
    async upsertMastery(mastery: TopicMastery): Promise<TopicMastery> {
      this.store.set(`${mastery.userId}:${mastery.conceptId}`, mastery);
      return mastery;
    }
  }

  class SecureLearningEventRepo implements ILearningEventRepository {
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

  it("strictly generates learning paths based only on authenticated user session", async () => {
    const topicRepo = new SecureTopicRepo();
    const masteryRepo = new SecureMasteryRepo();
    const eventRepo = new SecureLearningEventRepo();
    const knowledgeService = new StudentKnowledgeService(masteryRepo, eventRepo, topicRepo);
    const pathService = new LearningPathService(knowledgeService, topicRepo);

    // Alice masters Pointers
    await knowledgeService.recordLearningEvent(userAlice, {
      topicId: "pointers",
      eventType: "INDEPENDENT_SUCCESS",
    });
    await knowledgeService.recordLearningEvent(userAlice, {
      topicId: "pointers",
      eventType: "INDEPENDENT_SUCCESS",
    });
    await knowledgeService.recordLearningEvent(userAlice, {
      topicId: "pointers",
      eventType: "INDEPENDENT_SUCCESS",
    });

    // Request path for Alice
    const alicePath = await pathService.getPersonalizedPath(userAlice);
    expect(alicePath.userId).toBe(userAlice.userId);
    expect(alicePath.masteredTopics.some((t) => t.topicId === "pointers")).toBe(true);

    // Request path for Bob (who has done nothing)
    const bobPath = await pathService.getPersonalizedPath(userBob);
    expect(bobPath.userId).toBe(userBob.userId);
    expect(bobPath.masteredTopics).toHaveLength(0);
    expect(bobPath.recommendedTopics[0].topicId).toBe("pointers");
    expect(bobPath.blockedTopics[0].topicId).toBe("memory");
  });

  it("rejects unauthenticated requests at service boundary", async () => {
    const topicRepo = new SecureTopicRepo();
    const masteryRepo = new SecureMasteryRepo();
    const eventRepo = new SecureLearningEventRepo();
    const knowledgeService = new StudentKnowledgeService(masteryRepo, eventRepo, topicRepo);
    const pathService = new LearningPathService(knowledgeService, topicRepo);

    const emptyAuth = {} as unknown as AuthenticatedContext;
    await expect(pathService.getPersonalizedPath(emptyAuth)).rejects.toThrow(UnauthorizedError);
  });
});
