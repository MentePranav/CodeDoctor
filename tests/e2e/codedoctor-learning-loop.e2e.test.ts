import { describe, it, expect, vi, beforeEach } from "vitest";
import { POST as requestDiagnosis } from "@/app/api/diagnosis/route";
import { POST as requestHint } from "@/app/api/hints/route";
import { POST as revealSolution } from "@/app/api/hints/reveal-solution/route";
import * as sessionModule from "@/lib/auth/session";
import * as supabaseServerModule from "@/lib/auth/supabase-server";
import {
  calculateTopicMasteryFromEvents,
} from "@/lib/learning/model";
import {
  generatePersonalizedLearningPath,
} from "@/lib/learning/path-engine";
import type {
  LearningEvent,
  LearningPathItem,
  StudentKnowledgeSummary,
  TopicConcept,
} from "@/types/learning";
import { createE2EMockStore, createMockSupabaseClient, type MockStore } from "./e2e-test-utils";

describe("E2E: Socratic CodeDoctor Learning Loop", () => {
  const userId = "usr_student_e2e_1";
  let store: MockStore;

  beforeEach(() => {
    vi.restoreAllMocks();
    store = createE2EMockStore();
    const mockSupabase = createMockSupabaseClient(store);
    vi.spyOn(supabaseServerModule, "createSupabaseServerClient").mockResolvedValue(mockSupabase);

    vi.spyOn(sessionModule, "getAuthenticatedContext").mockResolvedValue({
      userId,
      email: "student@example.com",
      role: "student",
      provider: "email",
    });
  });

  it("completes full Socratic loop: Diagnosis -> Progressive Hints (1-4) -> Solution Reveal -> Mastery Calculation", async () => {
    // 1. Setup mock submission
    const submissionId = "11111111-1111-4111-8111-111111111111";
    store.submissions.set(submissionId, {
      id: submissionId,
      user_id: userId,
      language: "c",
      source_code: `#include <stdio.h>\nint main(void) { int num; scanf("%d", num); return 0; }`,
      execution_status: "runtime_error",
      stderr: "Segmentation fault (core dumped)",
      created_at: new Date().toISOString(),
    });

    // 2. Request Diagnosis
    const diagReq = new Request("http://localhost:3000/api/diagnosis", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ submissionId }),
    });

    const diagRes = await requestDiagnosis(diagReq);
    expect(diagRes.status).toBe(200);
    const diagJson = await diagRes.json();

    expect(diagJson.success).toBe(true);
    expect(diagJson.data.rootCause).toBeDefined();
    expect(diagJson.data.explanation).toBeDefined();
    expect(diagJson.data.underlyingConcept).toBeDefined();
    expect(diagJson.data.bugCategory).toBeDefined();

    const diagnosisId = diagJson.data.id;

    // 3. Request Progressive Hint Tier 1
    const hint1Req = new Request("http://localhost:3000/api/hints", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        diagnosisId,
        level: 1,
      }),
    });

    const hint1Res = await requestHint(hint1Req);
    expect(hint1Res.status).toBe(200);
    const hint1Json = await hint1Res.json();

    expect(hint1Json.success).toBe(true);
    expect(hint1Json.data.hint.hintLevel).toBe(1);
    expect(hint1Json.data.hint.hintText).toBeDefined();

    // 4. Sequential Level Guard: Requesting Level 3 without Level 2 is rejected
    const hint3SkipReq = new Request("http://localhost:3000/api/hints", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        diagnosisId,
        level: 3, // Skipped Level 2
      }),
    });

    const hint3SkipRes = await requestHint(hint3SkipReq);
    expect(hint3SkipRes.status).toBe(409);
    const hint3SkipJson = await hint3SkipRes.json();
    expect(hint3SkipJson.success).toBe(false);
    expect(hint3SkipJson.error.message).toContain("must be unlocked sequentially");

    // 5. Unlock Level 2
    const hint2Req = new Request("http://localhost:3000/api/hints", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        diagnosisId,
        level: 2,
      }),
    });

    const hint2Res = await requestHint(hint2Req);
    expect(hint2Res.status).toBe(200);
    const hint2Json = await hint2Res.json();
    expect(hint2Json.data.hint.hintLevel).toBe(2);

    // 6. Explicit Solution Reveal
    const revealReq = new Request("http://localhost:3000/api/hints/reveal-solution", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        diagnosisId,
      }),
    });

    const revealRes = await revealSolution(revealReq);
    expect(revealRes.status).toBe(200);
    const revealJson = await revealRes.json();
    expect(revealJson.success).toBe(true);
    expect(revealJson.data.solution.solutionCode).toBeDefined();
    expect(revealJson.data.solution.explanation).toBeDefined();

    // 7. Verify Mastery Math Engine
    const events: LearningEvent[] = [
      {
        id: "evt_1",
        userId,
        topicId: "pointers",
        eventType: "INDEPENDENT_SUCCESS",
        createdAt: new Date(),
      },
      {
        id: "evt_2",
        userId,
        topicId: "pointers",
        eventType: "ASSISTED_SUCCESS",
        hintLevel: 1,
        createdAt: new Date(),
      },
    ];

    const masteryResult = calculateTopicMasteryFromEvents("pointers", "Pointers & Memory", events);
    expect(masteryResult.masteryScore).toBeGreaterThan(0.5);
    expect(masteryResult.evidenceCount).toBe(2);
    expect(masteryResult.independentSuccessCount).toBe(1);
    expect(masteryResult.assistedSuccessCount).toBe(1);

    // 8. Verify Personalized Learning Path Evaluation
    const topics: TopicConcept[] = [
      {
        id: "basics",
        slug: "basics",
        name: "C Basics",
        description: "Variables and types",
        category: "syntax",
        prerequisites: [],
      },
      {
        id: "pointers",
        slug: "pointers",
        name: "Pointers & Memory",
        description: "Memory addresses and pointer arithmetic",
        category: "systems",
        prerequisites: ["basics"],
      },
      {
        id: "dynamic_memory",
        slug: "dynamic_memory",
        name: "Dynamic Memory",
        description: "malloc and free",
        category: "systems",
        prerequisites: ["pointers"],
      },
    ];

    const studentSummary: StudentKnowledgeSummary = {
      userId,
      totalTopics: 3,
      masteredTopicsCount: 1,
      averageMasteryScore: 0.42,
      overallConfidence: "moderate",
      lastAssessedAt: new Date(),
      topics: [
        {
          topicId: "basics",
          topicName: "C Basics",
          description: "Variables and types",
          category: "syntax",
          masteryScore: 0.85,
          masteryPercentage: 85,
          confidence: "high" as const,
          evidenceCount: 5,
          independentSuccesses: 5,
          assistedSuccesses: 0,
          solutionReveals: 0,
          failures: 0,
          recentTrend: "improving" as const,
          prerequisites: [],
          isUnlocked: true,
          lastAssessedAt: new Date(),
          explanation: {
            topicId: "basics",
            topicName: "C Basics",
            masteryScore: 0.85,
            masteryPercentage: 85,
            confidence: "high" as const,
            recentTrend: "improving" as const,
            evidenceCount: 5,
            positiveEvidenceSummary: { independentSuccesses: 5, assistedSuccesses: 0, solutionAssistedSuccesses: 0 },
            negativeEvidenceSummary: { failures: 0 },
            summary: "Mastered",
          },
        },
        {
          topicId: "pointers",
          topicName: "Pointers & Memory",
          description: "Memory addresses",
          category: "systems",
          masteryScore: 0.4,
          masteryPercentage: 40,
          confidence: "moderate" as const,
          evidenceCount: 3,
          independentSuccesses: 1,
          assistedSuccesses: 2,
          solutionReveals: 0,
          failures: 0,
          recentTrend: "stable" as const,
          prerequisites: [{ prerequisiteId: "basics", prerequisiteName: "C Basics", isSatisfied: true, masteryScore: 0.85 }],
          isUnlocked: true,
          lastAssessedAt: new Date(),
          explanation: {
            topicId: "pointers",
            topicName: "Pointers & Memory",
            masteryScore: 0.4,
            masteryPercentage: 40,
            confidence: "moderate" as const,
            recentTrend: "stable" as const,
            evidenceCount: 3,
            positiveEvidenceSummary: { independentSuccesses: 1, assistedSuccesses: 2, solutionAssistedSuccesses: 0 },
            negativeEvidenceSummary: { failures: 0 },
            summary: "Developing",
          },
        },
        {
          topicId: "dynamic_memory",
          topicName: "Dynamic Memory",
          description: "malloc",
          category: "systems",
          masteryScore: 0.0,
          masteryPercentage: 0,
          confidence: "low" as const,
          evidenceCount: 0,
          independentSuccesses: 0,
          assistedSuccesses: 0,
          solutionReveals: 0,
          failures: 0,
          recentTrend: "insufficient_data" as const,
          prerequisites: [{ prerequisiteId: "pointers", prerequisiteName: "Pointers & Memory", isSatisfied: false, masteryScore: 0.4 }],
          isUnlocked: false,
          lastAssessedAt: null,
          explanation: {
            topicId: "dynamic_memory",
            topicName: "Dynamic Memory",
            masteryScore: 0.0,
            masteryPercentage: 0,
            confidence: "low" as const,
            recentTrend: "insufficient_data" as const,
            evidenceCount: 0,
            positiveEvidenceSummary: { independentSuccesses: 0, assistedSuccesses: 0, solutionAssistedSuccesses: 0 },
            negativeEvidenceSummary: { failures: 0 },
            summary: "Unattempted",
          },
        },
      ],
    };

    const learningPath = generatePersonalizedLearningPath(studentSummary, topics);

    expect(learningPath.recommendedTopics.length).toBeGreaterThan(0);
    expect(learningPath.recommendedTopics[0].topicId).toBe("pointers"); // Highest priority in-progress
    expect(learningPath.blockedTopics.some((b: LearningPathItem) => b.topicId === "dynamic_memory")).toBe(true); // Blocked by pointers
  });
});

