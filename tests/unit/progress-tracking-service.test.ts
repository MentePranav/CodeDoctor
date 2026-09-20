import { describe, it, expect, beforeEach } from "vitest";
import { ProgressTrackingService } from "@/server/services/progress-tracking.service";
import type {
  IDiagnosisRepository,
  ILearningEventRepository,
  IMasteryRepository,
  ISubmissionRepository,
  ITopicRepository,
} from "@/server/repositories";
import type { LearningEvent, TopicConcept, TopicMastery } from "@/types/learning";
import type { Diagnosis } from "@/types/diagnosis";
import type { Submission } from "@/types/submission";
import type { AuthenticatedContext } from "@/types/auth";
import { UnauthorizedError } from "@/server/errors";

class InMemoryTopicRepo implements ITopicRepository {
  public topics: TopicConcept[] = [
    {
      id: "variables",
      slug: "variables",
      name: "Variables",
      description: "Variable declarations and scopes",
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
  ];

  async findAll(): Promise<TopicConcept[]> {
    return this.topics;
  }
  async findById(id: string): Promise<TopicConcept | null> {
    return this.topics.find((t) => t.id === id) || null;
  }
  async findPrerequisites() {
    return [{ topicId: "conditions", prerequisiteId: "variables" }];
  }
}

class InMemoryMasteryRepo implements IMasteryRepository {
  public masteries: TopicMastery[] = [];

  async findByUserAndConcept(userId: string, conceptId: string): Promise<TopicMastery | null> {
    return this.masteries.find((m) => m.userId === userId && m.conceptId === conceptId) || null;
  }
  async findAllByUser(userId: string): Promise<TopicMastery[]> {
    return this.masteries.filter((m) => m.userId === userId);
  }
  async upsertMastery(mastery: TopicMastery): Promise<TopicMastery> {
    const idx = this.masteries.findIndex(
      (m) => m.userId === mastery.userId && m.conceptId === mastery.conceptId
    );
    if (idx >= 0) {
      this.masteries[idx] = mastery;
    } else {
      this.masteries.push(mastery);
    }
    return mastery;
  }
}

class InMemoryLearningEventRepo implements ILearningEventRepository {
  public events: LearningEvent[] = [];

  async create(event: Omit<LearningEvent, "id" | "createdAt">): Promise<LearningEvent> {
    const created: LearningEvent = {
      ...event,
      id: `ev_${Date.now()}_${Math.random()}`,
      createdAt: new Date(),
    };
    this.events.push(created);
    return created;
  }
  async findByUserAndTopic(userId: string, topicId: string): Promise<LearningEvent[]> {
    return this.events
      .filter((e) => e.userId === userId && e.topicId === topicId)
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  }
  async findRecentByUser(userId: string, limit = 50): Promise<LearningEvent[]> {
    return this.events
      .filter((e) => e.userId === userId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, limit);
  }
  async findAllByUser(userId: string): Promise<LearningEvent[]> {
    return this.events
      .filter((e) => e.userId === userId)
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  }
}

class InMemoryDiagnosisRepo implements IDiagnosisRepository {
  public diagnoses: Diagnosis[] = [];

  async findById(id: string, userId: string): Promise<Diagnosis | null> {
    return this.diagnoses.find((d) => d.id === id && d.userId === userId) || null;
  }
  async findBySubmissionId(submissionId: string, userId: string): Promise<Diagnosis | null> {
    return this.diagnoses.find((d) => d.submissionId === submissionId && d.userId === userId) || null;
  }
  async findAllByUser(userId: string, limit = 100): Promise<Diagnosis[]> {
    return this.diagnoses
      .filter((d) => d.userId === userId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, limit);
  }
  async create(diagnosis: Omit<Diagnosis, "id" | "createdAt">): Promise<Diagnosis> {
    const created: Diagnosis = {
      ...diagnosis,
      id: `diag_${Date.now()}`,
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

class InMemorySubmissionRepo implements ISubmissionRepository {
  public submissions: Submission[] = [];

  async findById(id: string, userId: string): Promise<Submission | null> {
    return this.submissions.find((s) => s.id === id && s.userId === userId) || null;
  }
  async findByUserId(userId: string, limit = 20, offset = 0): Promise<Submission[]> {
    return this.submissions
      .filter((s) => s.userId === userId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(offset, offset + limit);
  }
  async create(submission: Omit<Submission, "id" | "createdAt">): Promise<Submission> {
    const created: Submission = {
      ...submission,
      id: `sub_${Date.now()}`,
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

describe("ProgressTrackingService", () => {
  let topicRepo: InMemoryTopicRepo;
  let masteryRepo: InMemoryMasteryRepo;
  let learningEventRepo: InMemoryLearningEventRepo;
  let diagnosisRepo: InMemoryDiagnosisRepo;
  let submissionRepo: InMemorySubmissionRepo;
  let service: ProgressTrackingService;

  const validAuthContext: AuthenticatedContext = {
    userId: "user_student_123",
    role: "student",
    provider: "email",
  };

  beforeEach(() => {
    topicRepo = new InMemoryTopicRepo();
    masteryRepo = new InMemoryMasteryRepo();
    learningEventRepo = new InMemoryLearningEventRepo();
    diagnosisRepo = new InMemoryDiagnosisRepo();
    submissionRepo = new InMemorySubmissionRepo();

    service = new ProgressTrackingService(
      learningEventRepo,
      diagnosisRepo,
      submissionRepo,
      masteryRepo,
      topicRepo
    );
  });

  it("rejects unauthenticated requests", async () => {
    const unauth: AuthenticatedContext = {
      userId: "",
      role: "student",
      provider: "email",
    };

    await expect(service.getProgressAnalytics(unauth)).rejects.toThrow(UnauthorizedError);
  });

  it("calculates comprehensive analytics for authenticated student", async () => {
    // Populate some data
    await learningEventRepo.create({
      userId: "user_student_123",
      topicId: "variables",
      eventType: "INDEPENDENT_SUCCESS",
    });

    await diagnosisRepo.create({
      submissionId: "sub_1",
      userId: "user_student_123",
      bugCategory: "syntax_error",
      severity: "warning",
      rootCause: "Missing semicolon",
      underlyingConcept: "Variables",
      explanation: "Add a semicolon at the end of line 2",
      confidence: 0.99,
    });

    const result = await service.getProgressAnalytics(validAuthContext);

    expect(result.userId).toBe("user_student_123");
    expect(result.overview.solvedCount).toBe(1);
    expect(result.overview.independentSuccessRate).toBe(1.0);
    expect(result.misconceptions).toHaveLength(1);
    expect(result.misconceptions[0].id).toBe("syntax_error");
    expect(result.mastery.topics).toHaveLength(2);
  });
});
