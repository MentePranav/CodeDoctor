import { describe, it, expect } from "vitest";
import {
  isLanguageSupported,
  getLanguageDefinition,
  getSupportedLanguages,
  getAllLanguages,
} from "@/config/languages";
import { EXECUTION_CONSTRAINTS } from "@/config/constants";
import type { SupportedLanguage } from "@/types/submission";

describe("Editor UI & Language Catalog Unit Tests", () => {
  describe("Language Catalog", () => {
    it("configures C as the primary supported language in Phase 4", () => {
      expect(isLanguageSupported("c")).toBe(true);

      const cDef = getLanguageDefinition("c");
      expect(cDef.displayName).toContain("C");
      expect(cDef.isSupported).toBe(true);
      expect(cDef.status).toBe("supported");
      expect(cDef.defaultTemplate).toContain("#include <stdio.h>");
    });

    it("marks planned languages as isSupported: false", () => {
      const plannedLanguages: SupportedLanguage[] = [
        "cpp",
        "python",
        "java",
        "javascript",
        "typescript",
        "rust",
        "go",
      ];

      for (const lang of plannedLanguages) {
        expect(isLanguageSupported(lang), `Language '${lang}' should be planned`).toBe(false);
        const def = getLanguageDefinition(lang);
        expect(def.status).toBe("planned");
      }
    });

    it("returns list of supported languages containing only active languages", () => {
      const supported = getSupportedLanguages();
      expect(supported.map((l) => l.id)).toEqual(["c"]);
    });

    it("returns all registered languages", () => {
      const all = getAllLanguages();
      expect(all.length).toBe(8);
    });
  });

  describe("Execution Constraints", () => {
    it("enforces reasonable source code and stdin size limits", () => {
      expect(EXECUTION_CONSTRAINTS.MAX_SOURCE_CODE_BYTES).toBe(64 * 1024);
      expect(EXECUTION_CONSTRAINTS.MAX_STDIN_BYTES).toBe(32 * 1024);
      expect(EXECUTION_CONSTRAINTS.MAX_OUTPUT_LENGTH).toBe(10000);
      expect(EXECUTION_CONSTRAINTS.DEFAULT_TIMEOUT_MS).toBe(5000);
    });
  });
});
