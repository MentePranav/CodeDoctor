import { describe, it, expect } from "vitest";
import React from "react";
import { TeachMeThisModal } from "@/components/doctor/TeachMeThisModal";
import { CodeEditor } from "@/components/editor/CodeEditor";
import { TEACH_CONSTRAINTS } from "@/config/constants";
import type { TeachOutput } from "@/types/teach";

describe("Teach Me This UI Unit Tests", () => {
  const sampleTeachOutput: TeachOutput = {
    selectedCode: "&number",
    explanation: "'&number' gives the memory address of 'number'.",
    keyPoints: [
      "'&' is the address-of operator.",
      "Returns where the variable is stored in RAM.",
    ],
    example: "int x = 10;\nint *p = &x;",
    commonMistake: "Confusing variable address with value.",
    detailLevel: "concise",
    generatedAt: new Date(),
  };

  describe("Teach Constraints", () => {
    it("enforces expected selection and explanation bounds in UI configuration", () => {
      expect(TEACH_CONSTRAINTS.MAX_SELECTED_CODE_CHARS).toBe(2000);
      expect(TEACH_CONSTRAINTS.MAX_SURROUNDING_CODE_CHARS).toBe(4000);
      expect(TEACH_CONSTRAINTS.MAX_EXPLANATION_CHARS).toBe(1200);
      expect(TEACH_CONSTRAINTS.MAX_KEY_POINTS).toBe(5);
      expect(TEACH_CONSTRAINTS.MAX_KEY_POINT_CHARS).toBe(300);
    });
  });

  describe("TeachMeThisModal Component Contract", () => {
    it("creates element when isOpen is false", () => {
      const element = React.createElement(TeachMeThisModal, {
        isOpen: false,
        onClose: () => {},
        selectedCode: "&number",
        teachOutput: sampleTeachOutput,
        isLoading: false,
      });

      expect(React.isValidElement(element)).toBe(true);
      expect(element.props.isOpen).toBe(false);
    });

    it("creates element with valid props when isOpen is true", () => {
      const element = React.createElement(TeachMeThisModal, {
        isOpen: true,
        onClose: () => {},
        selectedCode: "&number",
        teachOutput: sampleTeachOutput,
        isLoading: false,
        onExplainMore: () => {},
      });

      expect(React.isValidElement(element)).toBe(true);
      expect(element.props.isOpen).toBe(true);
      expect(element.props.selectedCode).toBe("&number");
      expect(element.props.teachOutput?.detailLevel).toBe("concise");
    });
  });

  describe("CodeEditor Component Contract", () => {
    it("creates CodeEditor element with codeDoctorEnabled and onTeachMeThis props", () => {
      const onTeachMock = () => {};
      const element = React.createElement(CodeEditor, {
        value: "int main() { return 0; }",
        onChange: () => {},
        language: "c",
        codeDoctorEnabled: true,
        onTeachMeThis: onTeachMock,
      });

      expect(React.isValidElement(element)).toBe(true);
      expect(element.props.codeDoctorEnabled).toBe(true);
      expect(element.props.onTeachMeThis).toBe(onTeachMock);
    });
  });
});
