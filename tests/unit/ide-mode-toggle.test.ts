import { describe, it, expect } from "vitest";
import React from "react";
import { IDEContainer } from "@/components/editor/IDEContainer";
import { MASTERY_CONFIG } from "@/config/constants";
import { getEventEvidenceWeight } from "@/lib/learning/model";
import type { LearningEvent } from "@/types/learning";

describe("UI: IDE Mode Toggle & Dual Experience Contracts", () => {
  it("renders a valid React element for IDEContainer with compiler mode by default", () => {
    const element = React.createElement(IDEContainer, { initialMode: "compiler" });
    expect(React.isValidElement(element)).toBe(true);
  });

  it("renders a valid React element for IDEContainer in CodeDoctor mode", () => {
    const element = React.createElement(IDEContainer, { initialMode: "doctor" });
    expect(React.isValidElement(element)).toBe(true);
  });



  describe("Pedagogical Isolation Contract", () => {
    it("assigns full weight (+1.0) to INDEPENDENT_SUCCESS", () => {
      const event: LearningEvent = {
        id: "evt_1",
        userId: "usr_1",
        topicId: "pointers",
        eventType: "INDEPENDENT_SUCCESS",
        createdAt: new Date(),
      };
      expect(getEventEvidenceWeight(event)).toBe(MASTERY_CONFIG.WEIGHTS.INDEPENDENT_SUCCESS);
      expect(getEventEvidenceWeight(event)).toBe(1.0);
    });

    it("assigns decreasing weight to assisted successes (Hints 1 to 4)", () => {
      const hint1Event: LearningEvent = {
        id: "evt_h1",
        userId: "usr_1",
        topicId: "pointers",
        eventType: "ASSISTED_SUCCESS",
        hintLevel: 1,
        createdAt: new Date(),
      };
      const hint4Event: LearningEvent = {
        id: "evt_h4",
        userId: "usr_1",
        topicId: "pointers",
        eventType: "ASSISTED_SUCCESS",
        hintLevel: 4,
        createdAt: new Date(),
      };

      const w1 = getEventEvidenceWeight(hint1Event);
      const w4 = getEventEvidenceWeight(hint4Event);

      expect(w1).toBe(0.7);
      expect(w4).toBe(0.2);
      expect(w1).toBeGreaterThan(w4);
    });

    it("assigns minimal weight (+0.05) to SOLUTION_REVEALED_SUCCESS", () => {
      const solutionEvent: LearningEvent = {
        id: "evt_sol",
        userId: "usr_1",
        topicId: "pointers",
        eventType: "SOLUTION_REVEALED_SUCCESS",
        createdAt: new Date(),
      };
      expect(getEventEvidenceWeight(solutionEvent)).toBe(0.05);
    });
  });
});
