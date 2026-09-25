import { describe, it, expect, beforeEach, afterEach } from "vitest";
import {
  isDemoMode,
  DEMO_USER_ID,
  DEMO_CODE_SAMPLES,
} from "@/config/demo";
import { DemoExecutionBackend } from "@/lib/execution/demo-backend";
import {
  demoStore,
  resetDemoStore,
  DemoSubmissionRepository,
  DemoDiagnosisRepository,
  DemoMasteryRepository,
} from "@/server/repositories/demo";

import { getSecurityCenterState } from "@/lib/security/status-registry";
import { getAuthenticatedContext } from "@/lib/auth/session";

describe("Phase 20A — Local Demo Mode", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
    process.env.CODEDOCTOR_DEMO_MODE = "true";
    (process.env as Record<string, string | undefined>).NODE_ENV = "development";
    resetDemoStore();
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  describe("Configuration & Production Safety", () => {
    it("enables demo mode when CODEDOCTOR_DEMO_MODE is true in development", () => {
      process.env.CODEDOCTOR_DEMO_MODE = "true";
      (process.env as Record<string, string | undefined>).NODE_ENV = "development";
      expect(isDemoMode()).toBe(true);
    });

    it("enables demo mode when NEXT_PUBLIC_CODEDOCTOR_DEMO_MODE is true in development", () => {
      delete process.env.CODEDOCTOR_DEMO_MODE;
      process.env.NEXT_PUBLIC_CODEDOCTOR_DEMO_MODE = "true";
      (process.env as Record<string, string | undefined>).NODE_ENV = "development";
      expect(isDemoMode()).toBe(true);
    });

    it("CRITICAL SAFETY: NEVER activates demo mode in production", () => {
      process.env.CODEDOCTOR_DEMO_MODE = "true";
      process.env.NEXT_PUBLIC_CODEDOCTOR_DEMO_MODE = "true";
      (process.env as Record<string, string | undefined>).NODE_ENV = "production";
      expect(isDemoMode()).toBe(false);
    });

    it("disables demo mode when environment variables are unset", () => {
      delete process.env.CODEDOCTOR_DEMO_MODE;
      delete process.env.NEXT_PUBLIC_CODEDOCTOR_DEMO_MODE;
      (process.env as Record<string, string | undefined>).NODE_ENV = "development";
      expect(isDemoMode()).toBe(false);
    });
  });


  describe("Deterministic Demo Execution (Simulated Results)", () => {
    const backend = new DemoExecutionBackend();

    it("Scenario F: returns simulated runtime crash for broken scanf missing '&'", async () => {
      const res = await backend.execute({
        language: "c",
        sourceCode: DEMO_CODE_SAMPLES.BROKEN_SCANF,
        stdin: "42",
      });

      expect(res.status).toBe("runtime_error");
      expect(res.exitCode).toBe(139);
      expect(res.stderr).toContain("Segmentation fault");
      expect(res.stderr).toContain("Simulated runtime crash");
      expect(res.stderr).toContain("Demo Mode");
    });

    it("Scenario A: returns simulated successful completion for fixed scanf", async () => {
      const res = await backend.execute({
        language: "c",
        sourceCode: DEMO_CODE_SAMPLES.FIXED_SCANF,
        stdin: "99",
      });

      expect(res.status).toBe("completed");
      expect(res.exitCode).toBe(0);
      expect(res.stdout).toContain("Received: 99");
    });

    it("Scenario B: returns simulated compiler error for syntax errors", async () => {
      const res = await backend.execute({
        language: "c",
        sourceCode: DEMO_CODE_SAMPLES.SYNTAX_ERROR,
      });

      expect(res.status).toBe("compile_error");
      expect(res.exitCode).toBe(1);
      expect(res.stderr).toContain("error: expected ';'");
      expect(res.stderr).toContain("Simulated compiler error");
    });

    it("Scenario D: returns simulated timeout for infinite loops", async () => {
      const res = await backend.execute({
        language: "c",
        sourceCode: DEMO_CODE_SAMPLES.INFINITE_LOOP,
      });

      expect(res.status).toBe("time_limit_exceeded");
      expect(res.exitCode).toBeNull();
      expect(res.stderr).toContain("Execution timed out");
      expect(res.stderr).toContain("Simulated execution timeout");
    });

    it("Scenario C: returns simulated runtime error for division by zero", async () => {
      const res = await backend.execute({
        language: "c",
        sourceCode: "int main() { int x = 10 / 0; return 0; }",
      });

      expect(res.status).toBe("runtime_error");
      expect(res.exitCode).toBe(136);
      expect(res.stderr).toContain("Floating point exception");
    });

    it("Default Fallback: returns safe simulated output without executing arbitrary code", async () => {
      const res = await backend.execute({
        language: "c",
        sourceCode: "int main() { // Some random custom C code\nreturn 0; }",
      });

      expect(res.status).toBe("completed");
      expect(res.stdout).toContain("[Demo Mode — Simulated Execution]");
      expect(res.stdout).toContain("Real Docker sandbox execution is not active");
    });

    it("fails closed with system_error if executed when demo mode is inactive", async () => {
      delete process.env.CODEDOCTOR_DEMO_MODE;
      delete process.env.NEXT_PUBLIC_CODEDOCTOR_DEMO_MODE;

      const res = await backend.execute({
        language: "c",
        sourceCode: DEMO_CODE_SAMPLES.BROKEN_SCANF,
      });

      expect(res.status).toBe("system_error");
      expect(res.stderr).toContain("Demo execution backend is disabled");
    });
  });

  describe("In-Memory Demo Repositories & Tenant Isolation", () => {
    it("persists and retrieves submissions with strict user isolation", async () => {
      const repo = new DemoSubmissionRepository();
      const submission = await repo.create({
        userId: DEMO_USER_ID,
        language: "c",
        sourceCode: DEMO_CODE_SAMPLES.BROKEN_SCANF,
        input: "",
        executionStatus: "pending",
        stdout: null,
        stderr: null,
        exitCode: null,
        executionDurationMs: null,
        memoryUsageKb: null,
      });

      expect(submission.id).toBeDefined();
      expect(submission.userId).toBe(DEMO_USER_ID);

      // Same user can retrieve
      const found = await repo.findById(submission.id, DEMO_USER_ID);
      expect(found).not.toBeNull();
      expect(found?.id).toBe(submission.id);

      // Different user CANNOT retrieve (Strict isolation)
      const otherUserFound = await repo.findById(submission.id, "different-user-id");
      expect(otherUserFound).toBeNull();
    });

    it("persists and retrieves diagnoses scoped to user", async () => {
      const subRepo = new DemoSubmissionRepository();
      const diagRepo = new DemoDiagnosisRepository();

      const sub = await subRepo.create({
        userId: DEMO_USER_ID,
        language: "c",
        sourceCode: DEMO_CODE_SAMPLES.BROKEN_SCANF,
        input: "",
        executionStatus: "runtime_error",
        stdout: null,
        stderr: "Segmentation fault",
        exitCode: 139,
        executionDurationMs: 40,
        memoryUsageKb: 1024,
      });

      const diag = await diagRepo.create({
        submissionId: sub.id,
        userId: DEMO_USER_ID,
        bugCategory: "misunderstood_api",
        severity: "critical",
        rootCause: "scanf expects address",
        underlyingConcept: "pointers-and-addresses",
        explanation: "Pass &number to scanf.",
        confidence: 0.95,
      });

      expect(diag.id).toBeDefined();
      const found = await diagRepo.findById(diag.id, DEMO_USER_ID);
      expect(found).not.toBeNull();

      // Cross user isolation
      const crossFound = await diagRepo.findById(diag.id, "intruder-id");
      expect(crossFound).toBeNull();
    });

    it("seeds initial demo mastery scores correctly", async () => {
      const masteryRepo = new DemoMasteryRepository();
      const allMastery = await masteryRepo.findAllByUser(DEMO_USER_ID);

      expect(allMastery.length).toBe(8);
      const varMastery = allMastery.find((m) => m.conceptId === "variables");
      expect(varMastery?.masteryScore).toBe(0.91);

      const ptrMastery = allMastery.find((m) => m.conceptId === "pointers");
      expect(ptrMastery?.masteryScore).toBe(0.43);
    });

    it("resets demo store cleanly to initial state without data leakage", async () => {
      const subRepo = new DemoSubmissionRepository();
      await subRepo.create({
        userId: DEMO_USER_ID,
        language: "c",
        sourceCode: "int main() { return 0; }",
        input: "",
        executionStatus: "completed",
        stdout: "ok",
        stderr: null,
        exitCode: 0,
        executionDurationMs: 10,
        memoryUsageKb: 512,
      });

      expect(demoStore.submissions.size).toBe(1);

      // Perform reset
      resetDemoStore();

      expect(demoStore.submissions.size).toBe(0);
      expect(demoStore.diagnoses.size).toBe(0);
      expect(demoStore.hints.size).toBe(0);
      expect(demoStore.learningEvents.length).toBe(0);
      expect(demoStore.mastery.size).toBe(8); // Seeded mastery restored
    });
  });

  describe("Session & Demo User Fallback", () => {
    it("returns DEMO_STUDENT_CONTEXT in demo mode when unauthenticated", async () => {
      const context = await getAuthenticatedContext();
      expect(context).not.toBeNull();
      expect(context?.userId).toBe(DEMO_USER_ID);
      expect(context?.displayName).toBe("Demo Student");
      expect(context?.provider).toBe("demo");
    });

    it("does NOT return DEMO_STUDENT_CONTEXT in production", async () => {
      (process.env as Record<string, string | undefined>).NODE_ENV = "production";
      const context = await getAuthenticatedContext();
      expect(context).toBeNull();
    });

  });

  describe("Security Center Transparency & Honesty", () => {
    it("reports honest verification levels in demo mode without fake upgrades", () => {
      const state = getSecurityCenterState();

      // Docker must remain BLOCKED
      const dockerControl = state.controls.find((c) => c.id === "sec-exec-live-container-verification");
      expect(dockerControl?.status).toBe("BLOCKED");
      expect(dockerControl?.verificationLevel).toBe("BLOCKED");

      // Remote Supabase must remain NOT_VERIFIED
      const rlsControl = state.controls.find((c) => c.id === "sec-data-remote-rls-live");
      expect(rlsControl?.status).toBe("NOT_VERIFIED");
      expect(rlsControl?.verificationLevel).toBe("NOT_VERIFIED");

      // Environment reports isDemoMode
      expect(state.environment.isDemoMode).toBe(true);
      expect(state.environment.isDockerAvailable).toBe(false);
    });
  });
});
