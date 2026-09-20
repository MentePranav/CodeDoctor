import { describe, it, expect, beforeEach } from "vitest";
import { StudentKnowledgeService } from "@/server/services/student-knowledge.service";
import type {
  ITopicRepository,
  IMasteryRepository,
  ILearningEventRepository,
  IHintRepository,
  ISubmissionRepository,
} from "@/server/repositories";
import type {
  TopicConcept,
  TopicPrerequisite,
  TopicMastery,
  LearningEvent,
} from "@/types/learning";
import type { AuthenticatedContext } from "@/types/auth";
import type { Hint } from "@/types/hint";
import type { Submission } from "@/types/submission";
import { NotFoundError } from "@/server/errors";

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
    {
      id: "loops",
      slug: "loops",
      name: "Loops",
      description: "For and while loops",
      category: "fundamentals",
      prerequisites: ["conditions"],
    },
  ];

  async findAll(): Promise<TopicConcept[]> {
    return this.topics;
  }
  async findById(id: string): Promise<TopicConcept | null> {
    return this.topics.find((t) => t.id === id) || null;
  }
  async findPrerequisites(): Promise<TopicPrerequisite[]> {
    return [
      { topicId: "conditions", prerequisiteId: "variables" },
      { topicId: "loops", prerequisiteId: "conditions" },
    ];
  }
}

class InMemoryMasteryRepo implements IMasteryRepository {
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

class InMemoryLearningEventRepo implements ILearningEventRepository {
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

class InMemoryHintRepo implements IHintRepository {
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
    const newHint: Hint = {
      ...hint,
      id: `h_${this.hints.length + 1}`,
      createdAt: new Date(),
    };
    this.hints.push(newHint);
    return newHint;
  }
}

class InMemorySubmissionRepo implements ISubmissionRepository {
  public submissions: Submission[] = [];
  async findById(id: string, userId: string): Promise<Submission | null> {
    return this.submissions.find((s) => s.id === id && s.userId === userId) || null;
  }
  async findByUserId(userId: string): Promise<Submission[]> {
    return this.submissions.filter((s) => s.userId === userId);
  }
  async create(submission: Omit<Submission, "id" | "createdAt">): Promise<Submission> {
    const s: Submission = {
      ...submission,
      id: `sub_${this.submissions.length + 1}`,
      createdAt: new Date(),
    };
    this.submissions.push(s);
    return s;
  }
  async updateExecutionResult(): Promise<Submission> {
    throw new Error("Not implemented");
  }
}

describe("StudentKnowledgeService", () => {
  let topicRepo: InMemoryTopicRepo;
  let masteryRepo: InMemoryMasteryRepo;
  let eventRepo: InMemoryLearningEventRepo;
  let hintRepo: InMemoryHintRepo;
  let submissionRepo: InMemorySubmissionRepo;
  let service: StudentKnowledgeService;

  const authContext: AuthenticatedContext = {
    userId: "student_sarah",
    role: "student",
    provider: "google",
  };

  beforeEach(() => {
    topicRepo = new InMemoryTopicRepo();
    masteryRepo = new InMemoryMasteryRepo();
    eventRepo = new InMemoryLearningEventRepo();
    hintRepo = new InMemoryHintRepo();
    submissionRepo = new InMemorySubmissionRepo();

    service = new StudentKnowledgeService(
      masteryRepo,
      eventRepo,
      topicRepo,
      hintRepo,
      submissionRepo
    );
  });

  it("throws UnauthorizedError when authContext is invalid", async () => {
    // @ts-expect-error testing invalid auth
    await expect(service.getStudentKnowledge(null)).rejects.toThrow();
  });

  it("throws NotFoundError when recording event for unknown topic", async () => {
    await expect(
      service.recordLearningEvent(authContext, {
        topicId: "quantum-computing",
        eventType: "INDEPENDENT_SUCCESS",
      })
    ).rejects.toThrow(NotFoundError);
  });

  it("records independent success and deterministically updates topic mastery", async () => {
    const result = await service.recordLearningEvent(authContext, {
      topicId: "variables",
      eventType: "INDEPENDENT_SUCCESS",
    });

    expect(result.conceptId).toBe("variables");
    expect(result.independentSuccessCount).toBe(1);
    expect(result.evidenceCount).toBe(1);
    expect(result.masteryScore).toBeGreaterThan(0.4);

    const storedMastery = await masteryRepo.findByUserAndConcept(authContext.userId, "variables");
    expect(storedMastery?.masteryScore).toBe(result.masteryScore);
  });

  it("automatically derives assisted success when diagnosis hints are present", async () => {
    const diagnosisId = "diag_123";
    hintRepo.hints.push({
      id: "h1",
      diagnosisId,
      userId: authContext.userId,
      hintLevel: 2,
      hintText: "Remember variable scope rule",
      createdAt: new Date(),
    });

    const result = await service.recordLearningEvent(authContext, {
      topicId: "variables",
      eventType: "INDEPENDENT_SUCCESS", // Client claims independent success
      diagnosisId, // But diagnosis reveals hints were unlocked!
    });

    // Server corrects to assisted success
    expect(result.assistedSuccessCount).toBe(1);
    expect(result.independentSuccessCount).toBe(0);
  });

  it("evaluates prerequisite satisfaction and locked/unlocked state in student knowledge summary", async () => {
    // 1. Initial state: variables has 0% mastery, so conditions is locked
    const summary1 = await service.getStudentKnowledge(authContext);
    const conditionsTopic1 = summary1.topics.find((t) => t.topicId === "conditions");
    expect(conditionsTopic1?.isUnlocked).toBe(false);
    expect(conditionsTopic1?.prerequisites[0].isSatisfied).toBe(false);

    // 2. Student achieves high mastery in variables (3 independent successes)
    await service.recordLearningEvent(authContext, {
      topicId: "variables",
      eventType: "INDEPENDENT_SUCCESS",
    });
    await service.recordLearningEvent(authContext, {
      topicId: "variables",
      eventType: "INDEPENDENT_SUCCESS",
    });
    await service.recordLearningEvent(authContext, {
      topicId: "variables",
      eventType: "INDEPENDENT_SUCCESS",
    });

    // 3. Re-check summary: conditions should now be unlocked!
    const summary2 = await service.getStudentKnowledge(authContext);
    const conditionsTopic2 = summary2.topics.find((t) => t.topicId === "conditions");
    expect(conditionsTopic2?.prerequisites[0].isSatisfied).toBe(true);
    expect(conditionsTopic2?.isUnlocked).toBe(true);
  });

  it("retrieves full single topic knowledge breakdown with explainable summary", async () => {
    await service.recordLearningEvent(authContext, {
      topicId: "variables",
      eventType: "INDEPENDENT_SUCCESS",
    });

    const topicKnowledge = await service.getTopicKnowledge(authContext, "variables");
    expect(topicKnowledge.topicId).toBe("variables");
    expect(topicKnowledge.topicName).toBe("Variables");
    expect(topicKnowledge.evidenceCount).toBe(1);
    expect(topicKnowledge.explanation.summary).toContain("Variables is estimated at");
  });
});
