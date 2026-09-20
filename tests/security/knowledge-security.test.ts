import { describe, it, expect } from "vitest";
import { StudentKnowledgeService } from "@/server/services/student-knowledge.service";
import type {
  ITopicRepository,
  IMasteryRepository,
  ILearningEventRepository,
  ISubmissionRepository,
  IHintRepository,
} from "@/server/repositories";
import type { TopicConcept, TopicMastery, LearningEvent } from "@/types/learning";
import type { Submission } from "@/types/submission";
import type { Hint } from "@/types/hint";
import type { AuthenticatedContext } from "@/types/auth";
import { NotFoundError, UnauthorizedError } from "@/server/errors";

describe("Security: Student Knowledge & Mastery Isolation", () => {
  const userA: AuthenticatedContext = {
    userId: "usr_alice_111",
    role: "student",
    provider: "google",
  };

  const userB: AuthenticatedContext = {
    userId: "usr_bob_222",
    role: "student",
    provider: "google",
  };

  const mockTopics: TopicConcept[] = [
    {
      id: "pointers",
      slug: "pointers",
      name: "Pointers",
      description: "Pointers and memory addresses",
      category: "systems",
      prerequisites: [],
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
      return [];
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

  class SecureSubmissionRepo implements ISubmissionRepository {
    public submissions: Submission[] = [];
    async findById(id: string, userId: string): Promise<Submission | null> {
      // Must enforce matching userId
      return this.submissions.find((s) => s.id === id && s.userId === userId) || null;
    }
    async findByUserId(userId: string): Promise<Submission[]> {
      return this.submissions.filter((s) => s.userId === userId);
    }
    async create(sub: Omit<Submission, "id" | "createdAt">): Promise<Submission> {
      const s: Submission = { ...sub, id: "sub_1", createdAt: new Date() };
      this.submissions.push(s);
      return s;
    }
    async updateExecutionResult(): Promise<Submission> {
      throw new Error("Not implemented");
    }
  }

  class SecureHintRepo implements IHintRepository {
    public hints: Hint[] = [];
    async findByDiagnosisId(diagnosisId: string, userId: string): Promise<Hint[]> {
      return this.hints.filter((h) => h.diagnosisId === diagnosisId && h.userId === userId);
    }
    async findByDiagnosisAndLevel(diagnosisId: string, level: number, userId: string): Promise<Hint | null> {
      return (
        this.hints.find(
          (h) => h.diagnosisId === diagnosisId && h.hintLevel === level && h.userId === userId
        ) || null
      );
    }
    async create(hint: Omit<Hint, "id" | "createdAt">): Promise<Hint> {
      const h: Hint = { ...hint, id: "h_1", createdAt: new Date() };
      this.hints.push(h);
      return h;
    }
  }

  it("strictly isolates knowledge models between User A and User B", async () => {
    const topicRepo = new SecureTopicRepo();
    const masteryRepo = new SecureMasteryRepo();
    const eventRepo = new SecureLearningEventRepo();
    const service = new StudentKnowledgeService(masteryRepo, eventRepo, topicRepo);

    // User A records 3 independent successes
    await service.recordLearningEvent(userA, {
      topicId: "pointers",
      eventType: "INDEPENDENT_SUCCESS",
    });
    await service.recordLearningEvent(userA, {
      topicId: "pointers",
      eventType: "INDEPENDENT_SUCCESS",
    });
    await service.recordLearningEvent(userA, {
      topicId: "pointers",
      eventType: "INDEPENDENT_SUCCESS",
    });

    // User A's summary reflects high mastery
    const userAKnowledge = await service.getStudentKnowledge(userA);
    const userAPointers = userAKnowledge.topics.find((t) => t.topicId === "pointers");
    expect(userAPointers?.masteryScore).toBeGreaterThan(0.65);
    expect(userAPointers?.evidenceCount).toBe(3);

    // User B's summary remains completely isolated (0% mastery, 0 events)
    const userBKnowledge = await service.getStudentKnowledge(userB);
    const userBPointers = userBKnowledge.topics.find((t) => t.topicId === "pointers");
    expect(userBPointers?.masteryScore).toBe(0.0);
    expect(userBPointers?.evidenceCount).toBe(0);
  });

  it("prevents User A from linking an event to User B's submission", async () => {
    const topicRepo = new SecureTopicRepo();
    const masteryRepo = new SecureMasteryRepo();
    const eventRepo = new SecureLearningEventRepo();
    const submissionRepo = new SecureSubmissionRepo();
    const hintRepo = new SecureHintRepo();

    // Seed User B's submission
    submissionRepo.submissions.push({
      id: "sub_bob_999",
      userId: userB.userId,
      language: "c",
      sourceCode: "int main() {}",
      input: "",
      executionStatus: "completed",
      stdout: "",
      stderr: null,
      exitCode: 0,
      executionDurationMs: 10,
      memoryUsageKb: 128,
      createdAt: new Date(),
    });

    const service = new StudentKnowledgeService(
      masteryRepo,
      eventRepo,
      topicRepo,
      hintRepo,
      submissionRepo
    );

    // User A attempts to claim mastery using User B's submission ID
    await expect(
      service.recordLearningEvent(userA, {
        topicId: "pointers",
        eventType: "INDEPENDENT_SUCCESS",
        submissionId: "sub_bob_999",
      })
    ).rejects.toThrow(NotFoundError);
  });

  it("rejects unauthenticated access at the service boundary", async () => {
    const topicRepo = new SecureTopicRepo();
    const masteryRepo = new SecureMasteryRepo();
    const eventRepo = new SecureLearningEventRepo();
    const service = new StudentKnowledgeService(masteryRepo, eventRepo, topicRepo);

    const emptyAuth = {} as unknown as AuthenticatedContext;
    await expect(service.getStudentKnowledge(emptyAuth)).rejects.toThrow(UnauthorizedError);
  });
});
