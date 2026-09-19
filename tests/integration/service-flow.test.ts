import { describe, it, expect } from "vitest";
import { DoctorService } from "@/server/services/doctor.service";
import type { IDiagnosticianProvider, DiagnosticianInput } from "@/lib/ai";
import { LearningService } from "@/server/services/learning.service";
import type {
  IDiagnosisRepository,
  ISubmissionRepository,
  IMasteryRepository,
} from "@/server/repositories";
import type { AuthenticatedContext } from "@/types/auth";
import type { Submission } from "@/types/submission";
import type { Diagnosis } from "@/types/diagnosis";
import type { Hint } from "@/types/hint";
import type { TopicMastery } from "@/types/learning";
import type { AIDiagnosisResponse } from "@/lib/validation";

class MockSubmissionRepo implements ISubmissionRepository {
  public data = new Map<string, Submission>();
  async findById(id: string, userId: string): Promise<Submission | null> {
    const s = this.data.get(id);
    return s && s.userId === userId ? s : null;
  }
  async findByUserId(userId: string): Promise<Submission[]> {
    const sArray: Submission[] = [];
    this.data.forEach((s) => {
      if (s.userId === userId) sArray.push(s);
    });
    return sArray;
  }
  async create(sub: Omit<Submission, "id" | "createdAt">): Promise<Submission> {
    const s: Submission = { ...sub, id: "sub_1", createdAt: new Date() };
    this.data.set(s.id, s);
    return s;
  }
  async updateExecutionResult(): Promise<Submission> {
    throw new Error("Not implemented");
  }
}

class MockDiagnosisRepo implements IDiagnosisRepository {
  public diagnoses = new Map<string, Diagnosis>();
  public hints = new Map<string, Hint[]>();

  async findById(id: string, userId: string): Promise<Diagnosis | null> {
    const d = this.diagnoses.get(id);
    return d && d.userId === userId ? d : null;
  }
  async findBySubmissionId(submissionId: string, userId: string): Promise<Diagnosis | null> {
    for (const d of this.diagnoses.values()) {
      if (d.submissionId === submissionId && d.userId === userId) {
        return d;
      }
    }
    return null;
  }
  async create(diagnosis: Omit<Diagnosis, "id" | "createdAt">): Promise<Diagnosis> {
    const d: Diagnosis = { ...diagnosis, id: "diag_1", createdAt: new Date() };
    this.diagnoses.set(d.id, d);
    return d;
  }
  async createHints(newHints: Array<Omit<Hint, "id" | "createdAt">>): Promise<Hint[]> {
    const created: Hint[] = newHints.map((h, i) => ({
      ...h,
      id: `hint_${i}`,
      createdAt: new Date(),
    }));
    return created;
  }
  async findHintsByDiagnosisId(diagnosisId: string, userId: string): Promise<Hint[]> {
    return this.hints.get(diagnosisId)?.filter((h) => h.userId === userId) || [];
  }
}

class MockMasteryRepo implements IMasteryRepository {
  public masteries = new Map<string, TopicMastery>();
  async findByUserAndConcept(userId: string, conceptId: string): Promise<TopicMastery | null> {
    return this.masteries.get(`${userId}:${conceptId}`) || null;
  }
  async findAllByUser(userId: string): Promise<TopicMastery[]> {
    return Array.from(this.masteries.values()).filter((m) => m.userId === userId);
  }
  async upsertMastery(mastery: TopicMastery): Promise<TopicMastery> {
    this.masteries.set(`${mastery.userId}:${mastery.conceptId}`, mastery);
    return mastery;
  }
}

class MockAIEngine implements IDiagnosticianProvider {
  async diagnose(_input: DiagnosticianInput): Promise<AIDiagnosisResponse> {
    return {
      bugCategory: "syntax_error",
      severity: "critical",
      rootCause: "Missing colon after if statement",
      underlyingConcept: "python-syntax",
      explanation: "In Python, control flow statements such as `if` require a trailing colon.",
      confidence: 0.99,
      misconception: {
        detected: true,
        concept: "python-syntax-colon",
        confidence: 0.95,
        explanation: "Student forgot Python requires colons for blocks",
      },
      evidence: [
        {
          type: "compiler_error",
          message: "SyntaxError: expected ':'",
          location: { line: 1 },
        },
      ],
    };
  }
}

describe("Domain Service Integration Flow", () => {
  const authContext: AuthenticatedContext = {
    userId: "student_sarah_101",
    role: "student",
    provider: "google",
  };

  it("orchestrates diagnosis generation with schema validation and repository binding", async () => {
    const subRepo = new MockSubmissionRepo();
    const diagRepo = new MockDiagnosisRepo();
    const aiEngine = new MockAIEngine();

    // 1. Seed a submission
    const submission = await subRepo.create({
      userId: authContext.userId,
      language: "python",
      sourceCode: "if x == 1\n  print(x)",
      input: "",
      executionStatus: "compile_error",
      stdout: null,
      stderr: "SyntaxError: expected ':'",
      exitCode: 1,
      executionDurationMs: 15,
      memoryUsageKb: 512,
    });

    const doctorService = new DoctorService(diagRepo, subRepo, aiEngine);

    // 2. Request diagnosis
    const diagnosis = await doctorService.getDiagnosisForSubmission(authContext, submission.id);

    expect(diagnosis.id).toBe("diag_1");
    expect(diagnosis.userId).toBe(authContext.userId);
    expect(diagnosis.bugCategory).toBe("syntax_error");
    expect(diagnosis.underlyingConcept).toBe("python-syntax");
  });

  it("updates and tracks student mastery across learning attempts", async () => {
    const masteryRepo = new MockMasteryRepo();
    const learningService = new LearningService(masteryRepo);

    // Record an initial assisted attempt
    const record1 = await learningService.recordConceptAttempt(
      authContext,
      "python-syntax",
      false
    );
    expect(record1.evidenceCount).toBe(1);
    expect(record1.assistedSuccessCount).toBe(1);
    expect(record1.independentSuccessCount).toBe(0);

    // Record a subsequent independent success
    const record2 = await learningService.recordConceptAttempt(
      authContext,
      "python-syntax",
      true
    );
    expect(record2.evidenceCount).toBe(2);
    expect(record2.independentSuccessCount).toBe(1);
    expect(record2.masteryScore).toBeGreaterThan(record1.masteryScore);
  });
});
