import { describe, it, expect } from "vitest";
import { ProgressTrackingService } from "@/server/services/progress-tracking.service";
import type {
  IDiagnosisRepository,
  ILearningEventRepository,
  IMasteryRepository,
  ISubmissionRepository,
  ITopicRepository,
} from "@/server/repositories";
import type { TopicConcept, TopicMastery, LearningEvent } from "@/types/learning";
import type { Diagnosis } from "@/types/diagnosis";
import type { Submission } from "@/types/submission";
import type { AuthenticatedContext } from "@/types/auth";
import { UnauthorizedError } from "@/server/errors";

describe("Security: Progress & Learning Analytics Isolation", () => {
  const userAlice: AuthenticatedContext = {
    userId: "usr_alice_analytics",
    role: "student",
    provider: "google",
  };

  const userBob: AuthenticatedContext = {
    userId: "usr_bob_analytics",
    role: "student",
    provider: "google",
  };

  const mockTopics: TopicConcept[] = [
    {
      id: "variables",
      slug: "variables",
      name: "Variables",
      description: "Variables description",
      category: "fundamentals",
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
    async findAllByUser(userId: string): Promise<LearningEvent[]> {
      return this.events.filter((e) => e.userId === userId);
    }
  }

  class SecureDiagnosisRepo implements IDiagnosisRepository {
    public diagnoses: Diagnosis[] = [];

    async findById(id: string, userId: string): Promise<Diagnosis | null> {
      return this.diagnoses.find((d) => d.id === id && d.userId === userId) || null;
    }
    async findBySubmissionId(submissionId: string, userId: string): Promise<Diagnosis | null> {
      return this.diagnoses.find((d) => d.submissionId === submissionId && d.userId === userId) || null;
    }
    async findAllByUser(userId: string, limit = 100): Promise<Diagnosis[]> {
      return this.diagnoses.filter((d) => d.userId === userId).slice(0, limit);
    }
    async create(diagnosis: Omit<Diagnosis, "id" | "createdAt">): Promise<Diagnosis> {
      const created: Diagnosis = {
        ...diagnosis,
        id: `diag_${this.diagnoses.length + 1}`,
        createdAt: new Date(),
      };
      this.diagnoses.push(created);
      return created;
    }
    async createHints() {
      return [];
    }
    async findHintsByDiagnosisId() {
      return [];
    }
  }

  class SecureSubmissionRepo implements ISubmissionRepository {
    public submissions: Submission[] = [];

    async findById(id: string, userId: string): Promise<Submission | null> {
      return this.submissions.find((s) => s.id === id && s.userId === userId) || null;
    }
    async findByUserId(userId: string, limit = 20, offset = 0): Promise<Submission[]> {
      return this.submissions.filter((s) => s.userId === userId).slice(offset, offset + limit);
    }
    async create(submission: Omit<Submission, "id" | "createdAt">): Promise<Submission> {
      const created: Submission = {
        ...submission,
        id: `sub_${this.submissions.length + 1}`,
        createdAt: new Date(),
      };
      this.submissions.push(created);
      return created;
    }
    async updateExecutionResult(
      id: string,
      userId: string,
      result: {
        executionStatus: Submission["executionStatus"];
        stdout: string | null;
        stderr: string | null;
        exitCode: number | null;
        executionDurationMs: number | null;
        memoryUsageKb: number | null;
      }
    ): Promise<Submission> {
      const sub = this.submissions.find((s) => s.id === id && s.userId === userId);
      if (!sub) throw new Error("Not found");
      sub.executionStatus = result.executionStatus;
      return sub;
    }
  }

  it("strictly computes progress analytics for authenticated user without cross-tenant leakage", async () => {
    const topicRepo = new SecureTopicRepo();
    const masteryRepo = new SecureMasteryRepo();
    const eventRepo = new SecureLearningEventRepo();
    const diagRepo = new SecureDiagnosisRepo();
    const subRepo = new SecureSubmissionRepo();

    const service = new ProgressTrackingService(eventRepo, diagRepo, subRepo, masteryRepo, topicRepo);

    // Alice has 3 independent successes and 1 diagnosis
    await eventRepo.create({
      userId: userAlice.userId,
      topicId: "variables",
      eventType: "INDEPENDENT_SUCCESS",
    });
    await eventRepo.create({
      userId: userAlice.userId,
      topicId: "variables",
      eventType: "INDEPENDENT_SUCCESS",
    });
    await diagRepo.create({
      submissionId: "sub_alice_1",
      userId: userAlice.userId,
      bugCategory: "syntax_error",
      severity: "warning",
      rootCause: "Typo in variable name",
      underlyingConcept: "Variables",
      explanation: "Fix typo",
      confidence: 0.9,
    });

    // Bob has 0 events and 0 diagnoses
    const aliceAnalytics = await service.getProgressAnalytics(userAlice);
    const bobAnalytics = await service.getProgressAnalytics(userBob);

    // Alice's data
    expect(aliceAnalytics.userId).toBe(userAlice.userId);
    expect(aliceAnalytics.overview.solvedCount).toBe(2);
    expect(aliceAnalytics.misconceptions).toHaveLength(1);
    expect(aliceAnalytics.misconceptions[0].id).toBe("syntax_error");

    // Bob's data must be completely empty and insulated from Alice's history
    expect(bobAnalytics.userId).toBe(userBob.userId);
    expect(bobAnalytics.overview.totalAttempts).toBe(0);
    expect(bobAnalytics.overview.solvedCount).toBe(0);
    expect(bobAnalytics.misconceptions).toHaveLength(0);
    expect(bobAnalytics.recentActivity.recentEvents).toHaveLength(0);
  });

  it("rejects unauthenticated requests at service boundary", async () => {
    const topicRepo = new SecureTopicRepo();
    const masteryRepo = new SecureMasteryRepo();
    const eventRepo = new SecureLearningEventRepo();
    const diagRepo = new SecureDiagnosisRepo();
    const subRepo = new SecureSubmissionRepo();

    const service = new ProgressTrackingService(eventRepo, diagRepo, subRepo, masteryRepo, topicRepo);
    const unauth = {} as unknown as AuthenticatedContext;

    await expect(service.getProgressAnalytics(unauth)).rejects.toThrow(UnauthorizedError);
  });
});
