import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

describe("Security: Teach Me This Host Safety & Prompt Quarantining (Phase 8)", () => {
  const teachFilesToScan = [
    path.resolve(process.cwd(), "lib/ai/mock-teach-provider.ts"),
    path.resolve(process.cwd(), "lib/ai/gemini-teach-provider.ts"),
    path.resolve(process.cwd(), "server/services/teach.service.ts"),
    path.resolve(process.cwd(), "app/api/teach/route.ts"),
    path.resolve(process.cwd(), "lib/validation/teach.schema.ts"),
    path.resolve(process.cwd(), "components/doctor/TeachMeThisModal.tsx"),
  ];

  const forbiddenExecutablePatterns = [
    /\beval\s*\(/,
    /\bnew\s+Function\s*\(/,
    /\brequire\s*\(\s*['"]child_process['"]\s*\)/,
    /\bimport\s+.*\bfrom\s+['"]child_process['"]/,
    /\bfrom\s+['"]node:child_process['"]/,
    /\bexec\s*\(/,
    /\bexecSync\s*\(/,
    /\bspawn\s*\(/,
    /\bspawnSync\s*\(/,
    /\bfork\s*\(/,
    /\bpowershell\.exe\b/i,
    /\bcmd\.exe\b/i,
    /\bbash\s+-c\b/i,
  ];

  it("prohibits all unsafe code execution primitives across Teach Me This layer", () => {
    for (const filePath of teachFilesToScan) {
      expect(fs.existsSync(filePath), `File exists: ${filePath}`).toBe(true);

      const fileContent = fs.readFileSync(filePath, "utf-8");

      // Strip comments to inspect executable statements only
      const codeOnly = fileContent
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/\/\/.*/g, "");

      for (const pattern of forbiddenExecutablePatterns) {
        const match = codeOnly.match(pattern);
        expect(
          match,
          `Forbidden execution pattern '${pattern}' detected in ${path.basename(
            filePath
          )}`
        ).toBeNull();
      }
    }
  });

  it("prohibits AI from overriding or establishing userId in TeachService", () => {
    const serviceContent = fs.readFileSync(
      path.resolve(process.cwd(), "server/services/teach.service.ts"),
      "utf-8"
    );

    // Verify TeachService derives identity strictly from authContext.userId
    expect(serviceContent).toContain("AuthorizationPolicy.assertAuthenticated");
    expect(serviceContent).toContain("AuthorizationPolicy.assertResourceOwnership");
    expect(serviceContent).not.toContain("userId: aiResponse");
  });

  it("enforces prompt-injection boundary delimiters in prompts.ts for Teach feature", () => {
    const promptContent = fs.readFileSync(
      path.resolve(process.cwd(), "lib/ai/prompts.ts"),
      "utf-8"
    );

    expect(promptContent).toContain("--- BEGIN UNTRUSTED SELECTED CODE ---");
    expect(promptContent).toContain("--- END UNTRUSTED SELECTED CODE ---");
    expect(promptContent).toContain("--- BEGIN UNTRUSTED SURROUNDING CODE ---");
    expect(promptContent).toContain("--- END UNTRUSTED SURROUNDING CODE ---");
    expect(promptContent).toContain("CODEDOCTOR_TEACH_SYSTEM_INSTRUCTION");
  });

  it("ensures telemetry abstraction does not log raw student source code", () => {
    const serviceContent = fs.readFileSync(
      path.resolve(process.cwd(), "server/services/teach.service.ts"),
      "utf-8"
    );

    expect(serviceContent).toContain("selectedCodeLength: request.selectedCode.length");
    expect(serviceContent).not.toContain("rawSourceCode:");
  });
});
