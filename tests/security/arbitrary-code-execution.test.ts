import { describe, it, expect } from "vitest";
import fs from "fs";
import path from "path";

/**
 * Security Invariant Test:
 * Verifies that the Next.js server and execution layer contain ZERO occurrences of
 * unsafe local process execution or arbitrary code evaluation mechanisms in executable code.
 */
describe("Security: Arbitrary Code Execution Prohibition (Phase 4)", () => {
  const executionFilesToScan = [
    path.resolve(process.cwd(), "lib/execution/sandbox.ts"),
    path.resolve(process.cwd(), "server/services/execution.service.ts"),
    path.resolve(process.cwd(), "app/api/execution/run/route.ts"),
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

  it("prohibits all unsafe execution primitives across execution boundary files", () => {
    for (const filePath of executionFilesToScan) {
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

  it("prohibits client-supplied userId from being trusted in execution payload", () => {
    const serviceContent = fs.readFileSync(
      path.resolve(process.cwd(), "server/services/execution.service.ts"),
      "utf-8"
    );

    // Assert that enforceCreationOwner is invoked to bind authContext.userId
    expect(serviceContent).toContain("AuthorizationPolicy.enforceCreationOwner");
    expect(serviceContent).toContain("AuthorizationPolicy.assertAuthenticated");
  });
});
