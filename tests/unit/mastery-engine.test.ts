import { describe, it, expect } from "vitest";
import {
  calculateTopicMasteryFromEvents,
  calculateConfidence,
  calculateRecentTrend,
  getEventEvidenceWeight,
} from "@/lib/learning/model";
import type { LearningEvent } from "@/types/learning";

function createMockEvent(
  eventType: LearningEvent["eventType"],
  hintLevel?: number,
  offsetMs = 0
): LearningEvent {
  return {
    id: `ev_${Math.random()}`,
    userId: "user_test",
    topicId: "pointers",
    eventType,
    hintLevel,
    createdAt: new Date(Date.now() - 100000 + offsetMs),
  };
}

describe("Deterministic Mastery Calculation Engine", () => {
  it("returns 0.0 mastery and low confidence when no evidence exists", () => {
    const result = calculateTopicMasteryFromEvents("pointers", "Pointers", []);
    expect(result.masteryScore).toBe(0.0);
    expect(result.evidenceCount).toBe(0);
    expect(result.confidence).toBe("low");
    expect(result.recentTrend).toBe("insufficient_data");
    expect(result.explanation.summary).toContain("No learning evidence recorded yet");
  });

  it("increases mastery substantially with an independent success", () => {
    const events = [createMockEvent("INDEPENDENT_SUCCESS")];
    const result = calculateTopicMasteryFromEvents("pointers", "Pointers", events);

    expect(result.masteryScore).toBeGreaterThan(0.4);
    expect(result.evidenceCount).toBe(1);
    expect(result.independentSuccessCount).toBe(1);
    expect(result.confidence).toBe("low"); // 1 event is low confidence
  });

  it("produces higher mastery for repeated independent successes", () => {
    const oneSuccess = [createMockEvent("INDEPENDENT_SUCCESS")];
    const threeSuccesses = [
      createMockEvent("INDEPENDENT_SUCCESS", undefined, 1000),
      createMockEvent("INDEPENDENT_SUCCESS", undefined, 2000),
      createMockEvent("INDEPENDENT_SUCCESS", undefined, 3000),
    ];

    const res1 = calculateTopicMasteryFromEvents("pointers", "Pointers", oneSuccess);
    const res3 = calculateTopicMasteryFromEvents("pointers", "Pointers", threeSuccesses);

    expect(res3.masteryScore).toBeGreaterThan(res1.masteryScore);
    expect(res3.confidence).toBe("moderate"); // 3 events is moderate
  });

  it("strictly ranks evidence: Independent > Hint 1 > Hint 2 > Hint 3 > Hint 4 > Solution Reveal", () => {
    const weightIndep = getEventEvidenceWeight(createMockEvent("INDEPENDENT_SUCCESS"));
    const weightH1 = getEventEvidenceWeight(createMockEvent("ASSISTED_SUCCESS", 1));
    const weightH2 = getEventEvidenceWeight(createMockEvent("ASSISTED_SUCCESS", 2));
    const weightH3 = getEventEvidenceWeight(createMockEvent("ASSISTED_SUCCESS", 3));
    const weightH4 = getEventEvidenceWeight(createMockEvent("ASSISTED_SUCCESS", 4));
    const weightSolution = getEventEvidenceWeight(createMockEvent("SOLUTION_REVEALED_SUCCESS"));

    expect(weightIndep).toBeGreaterThan(weightH1);
    expect(weightH1).toBeGreaterThan(weightH2);
    expect(weightH2).toBeGreaterThan(weightH3);
    expect(weightH3).toBeGreaterThan(weightH4);
    expect(weightH4).toBeGreaterThan(weightSolution);
    expect(weightSolution).toBeGreaterThan(0);
  });

  it("does not catastrophically collapse established mastery after a single failure", () => {
    const establishedEvents = [
      createMockEvent("INDEPENDENT_SUCCESS", undefined, 1000),
      createMockEvent("INDEPENDENT_SUCCESS", undefined, 2000),
      createMockEvent("INDEPENDENT_SUCCESS", undefined, 3000),
      createMockEvent("INDEPENDENT_SUCCESS", undefined, 4000),
    ];

    const withOneFailure = [
      ...establishedEvents,
      createMockEvent("FAILURE", undefined, 5000),
    ];

    const before = calculateTopicMasteryFromEvents("pointers", "Pointers", establishedEvents);
    const after = calculateTopicMasteryFromEvents("pointers", "Pointers", withOneFailure);

    expect(before.masteryScore).toBeGreaterThan(0.65);
    expect(after.masteryScore).toBeLessThan(before.masteryScore);
    // Crucial check: mastery should gently adjust downward, not drop near 0
    expect(after.masteryScore).toBeGreaterThan(0.5);
  });

  it("allows a student with early struggles to recover mastery with subsequent independent successes", () => {
    const earlyStruggles = [
      createMockEvent("FAILURE", undefined, 1000),
      createMockEvent("ASSISTED_SUCCESS", 4, 2000),
      createMockEvent("FAILURE", undefined, 3000),
    ];

    const laterSuccesses = [
      ...earlyStruggles,
      createMockEvent("INDEPENDENT_SUCCESS", undefined, 4000),
      createMockEvent("INDEPENDENT_SUCCESS", undefined, 5000),
      createMockEvent("INDEPENDENT_SUCCESS", undefined, 6000),
      createMockEvent("INDEPENDENT_SUCCESS", undefined, 7000),
    ];

    const initial = calculateTopicMasteryFromEvents("pointers", "Pointers", earlyStruggles);
    const recovered = calculateTopicMasteryFromEvents("pointers", "Pointers", laterSuccesses);

    expect(recovered.masteryScore).toBeGreaterThan(initial.masteryScore);
    expect(recovered.recentTrend).toBe("improving");
  });

  it("distinguishes mastery score from evidence confidence", () => {
    // Student A: 1 perfect independent success -> high score, but low confidence
    const studentAEvents = [createMockEvent("INDEPENDENT_SUCCESS")];
    const studentA = calculateTopicMasteryFromEvents("pointers", "Pointers", studentAEvents);

    // Student B: 10 attempts (8 independent successes, 2 failures) -> high confidence
    const studentBEvents = [
      createMockEvent("INDEPENDENT_SUCCESS", undefined, 1000),
      createMockEvent("INDEPENDENT_SUCCESS", undefined, 2000),
      createMockEvent("FAILURE", undefined, 3000),
      createMockEvent("INDEPENDENT_SUCCESS", undefined, 4000),
      createMockEvent("INDEPENDENT_SUCCESS", undefined, 5000),
      createMockEvent("INDEPENDENT_SUCCESS", undefined, 6000),
      createMockEvent("INDEPENDENT_SUCCESS", undefined, 7000),
      createMockEvent("FAILURE", undefined, 8000),
      createMockEvent("INDEPENDENT_SUCCESS", undefined, 9000),
      createMockEvent("INDEPENDENT_SUCCESS", undefined, 10000),
    ];
    const studentB = calculateTopicMasteryFromEvents("pointers", "Pointers", studentBEvents);

    expect(studentA.confidence).toBe("low");
    expect(studentB.confidence).toBe("high");
  });

  it("calculates confidence and recent trend directly", () => {
    expect(calculateConfidence(0)).toBe("low");
    expect(calculateConfidence(2)).toBe("low");
    expect(calculateConfidence(3)).toBe("moderate");
    expect(calculateConfidence(7)).toBe("moderate");
    expect(calculateConfidence(8)).toBe("high");

    expect(calculateRecentTrend([])).toBe("insufficient_data");

    const improvingEvents = [
      createMockEvent("FAILURE", undefined, 1000),
      createMockEvent("FAILURE", undefined, 2000),
      createMockEvent("INDEPENDENT_SUCCESS", undefined, 3000),
      createMockEvent("INDEPENDENT_SUCCESS", undefined, 4000),
    ];
    expect(calculateRecentTrend(improvingEvents)).toBe("improving");

    const decliningEvents = [
      createMockEvent("INDEPENDENT_SUCCESS", undefined, 1000),
      createMockEvent("INDEPENDENT_SUCCESS", undefined, 2000),
      createMockEvent("FAILURE", undefined, 3000),
      createMockEvent("FAILURE", undefined, 4000),
    ];
    expect(calculateRecentTrend(decliningEvents)).toBe("declining");
  });
});
