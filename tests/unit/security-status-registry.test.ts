import { describe, it, expect } from "vitest";
import {
  getRegisteredSecurityControls,
  getEnvironmentLimitations,
  getSecurityCenterState,
} from "@/lib/security/status-registry";

describe("Security Status Registry", () => {
  it("returns registered security controls covering all mandatory categories", () => {
    const controls = getRegisteredSecurityControls();
    expect(controls.length).toBeGreaterThan(10);

    const categories = new Set(controls.map((c) => c.category));
    expect(categories.has("account_security")).toBe(true);
    expect(categories.has("data_isolation")).toBe(true);
    expect(categories.has("execution_sandbox")).toBe(true);
    expect(categories.has("api_security")).toBe(true);
    expect(categories.has("ai_boundary")).toBe(true);
    expect(categories.has("infrastructure")).toBe(true);
  });

  it("never claims 100% security or unhackable in descriptions or notes", () => {
    const controls = getRegisteredSecurityControls();
    for (const control of controls) {
      const fullText = `${control.name} ${control.description} ${control.notes || ""}`.toLowerCase();
      expect(fullText).not.toContain("100% secure");
      expect(fullText).not.toContain("completely secure");
      expect(fullText).not.toContain("unhackable");
      expect(fullText).not.toContain("immune to attacks");
      expect(fullText).not.toContain("guaranteed secure");
    }
  });

  it("truthfully marks live Docker execution as BLOCKED and fail-closed", () => {
    const controls = getRegisteredSecurityControls();
    const dockerControl = controls.find((c) => c.id === "sec-exec-live-container-verification");

    expect(dockerControl).toBeDefined();
    expect(dockerControl?.status).toBe("BLOCKED");
    expect(dockerControl?.verificationLevel).toBe("BLOCKED");
    expect(dockerControl?.notes).toContain("Windows");
  });

  it("truthfully marks remote Supabase RLS verification as NOT_VERIFIED", () => {
    const controls = getRegisteredSecurityControls();
    const rlsControl = controls.find((c) => c.id === "sec-data-remote-rls-live");

    expect(rlsControl).toBeDefined();
    expect(rlsControl?.status).toBe("NOT_VERIFIED");
    expect(rlsControl?.verificationLevel).toBe("NOT_VERIFIED");
  });

  it("returns environment limitations with explicit mitigations", () => {
    const limitations = getEnvironmentLimitations();
    expect(limitations.length).toBeGreaterThanOrEqual(2);

    const dockerLim = limitations.find((l) => l.id === "lim-docker-unavailable");
    expect(dockerLim).toBeDefined();
    expect(dockerLim?.status).toBe("BLOCKED");
    expect(dockerLim?.mitigation).toContain("Fail-closed");

    const supabaseLim = limitations.find((l) => l.id === "lim-remote-supabase-unconfigured");
    expect(supabaseLim).toBeDefined();
    expect(supabaseLim?.status).toBe("NOT_CONFIGURED");
  });

  it("generates an accurate SecurityCenterState with matching summary counts", () => {
    const state = getSecurityCenterState();
    expect(state.controls.length).toBe(state.summary.total);

    const computedTotal =
      state.summary.pass +
      state.summary.configured +
      state.summary.blocked +
      state.summary.notVerified +
      state.summary.warning;

    expect(computedTotal).toBe(state.summary.total);
    expect(state.environment).toBeDefined();
    expect(typeof state.generatedAt).toBe("string");
  });
});
