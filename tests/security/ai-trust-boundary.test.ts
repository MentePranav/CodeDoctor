import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

describe("Security: AI Trust Boundary & Host Safety Invariants (Phase 5)", () => {
  const aiFilesToScan = [
    path.resolve(process.cwd(), "lib/ai/prompts.ts"),
    path.resolve(process.cwd(), "lib/ai/mock-provider.ts"),
    path.resolve(process.cwd(), "lib/ai/gemini-provider.ts"),
    path.resolve(process.cwd(), "lib/ai/provider.interface.ts"),
    path.resolve(process.cwd(), "server/services/doctor.service.ts"),
    path.resolve(process.cwd(), "app/api/diagnosis/route.ts"),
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

  it("prohibits all unsafe code execution primitives across AI diagnostic layer", () => {
    for (const filePath of aiFilesToScan) {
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
          `Forbidden execution pattern '${pattern}' detected in executable code of ${path.basename(filePath)}`
        ).toBeNull();
      }
    }
  });

  it("prohibits AI from overriding or establishing userId", () => {
    const serviceContent = fs.readFileSync(
      path.resolve(process.cwd(), "server/services/doctor.service.ts"),
      "utf-8"
    );

    // Verify DoctorService derives userId exclusively from authContext.userId
    expect(serviceContent).toContain("userId: authContext.userId");
    expect(serviceContent).toContain("AuthorizationPolicy.assertAuthenticated");
    expect(serviceContent).toContain("AuthorizationPolicy.assertResourceOwnership");
  });
});
