import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";
import { codeHealthReportSchema } from "@/lib/validation";

describe("Security: Code Health Security & Evidence Synthesis (Phase 7)", () => {
  const healthFilesToScan = [
    path.resolve(process.cwd(), "lib/ai/mock-health-provider.ts"),
    path.resolve(process.cwd(), "lib/ai/gemini-health-provider.ts"),
    path.resolve(process.cwd(), "server/services/code-health.service.ts"),
    path.resolve(process.cwd(), "app/api/code-health/route.ts"),
    path.resolve(process.cwd(), "lib/validation/health.schema.ts"),
    path.resolve(process.cwd(), "components/doctor/CodeHealthCard.tsx"),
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

  it("prohibits all unsafe code execution primitives across Code Health layer", () => {
    for (const filePath of healthFilesToScan) {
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

  it("prohibits AI from overriding or establishing userId in CodeHealthService", () => {
    const serviceContent = fs.readFileSync(
      path.resolve(process.cwd(), "server/services/code-health.service.ts"),
      "utf-8"
    );

    // Verify CodeHealthService derives identity strictly from authContext.userId
    expect(serviceContent).toContain("AuthorizationPolicy.assertAuthenticated");
    expect(serviceContent).toContain("AuthorizationPolicy.assertResourceOwnership");
    expect(serviceContent).not.toContain("userId: aiResponse");
  });

  it("enforces prompt-injection boundary delimiters in prompts", () => {
    const promptContent = fs.readFileSync(
      path.resolve(process.cwd(), "lib/ai/prompts.ts"),
      "utf-8"
    );

    expect(promptContent).toContain("--- BEGIN UNTRUSTED STUDENT SOURCE CODE ---");
    expect(promptContent).toContain("--- END UNTRUSTED STUDENT SOURCE CODE ---");
    expect(promptContent).toContain("CODEDOCTOR_HEALTH_SYSTEM_INSTRUCTION");
  });

  it("prohibits ungrounded / arbitrary numeric scores in code health report schema", () => {
    const schemaShape = codeHealthReportSchema.shape;
    const schemaKeys = Object.keys(schemaShape);

    expect(schemaKeys).not.toContain("score");
    expect(schemaKeys).not.toContain("numericalScore");
    expect(schemaKeys).not.toContain("percentage");
    expect(schemaKeys).not.toContain("grade");
    expect(schemaKeys).not.toContain("points");
  });
});
