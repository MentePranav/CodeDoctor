import { describe, it, expect, vi, beforeEach } from "vitest";
import { POST as requestDiagnosis } from "@/app/api/diagnosis/route";
import { POST as requestHint } from "@/app/api/hints/route";
import { POST as revealSolution } from "@/app/api/hints/reveal-solution/route";
import { POST as requestCodeHealth } from "@/app/api/code-health/route";
import { POST as requestTeach } from "@/app/api/teach/route";
import * as sessionModule from "@/lib/auth/session";
import * as supabaseServerModule from "@/lib/auth/supabase-server";
import { createE2EMockStore, createMockSupabaseClient, type MockStore } from "./e2e-test-utils";

describe("E2E: Cross-User Security & Tenant Isolation Boundary", () => {
  const aliceId = "usr_alice_owner";
  const bobId = "usr_bob_attacker";
  const aliceSubId = "11111111-1111-4111-8111-111111111111";
  const aliceDiagId = "22222222-2222-4222-8222-222222222222";
  let store: MockStore;

  beforeEach(() => {
    vi.restoreAllMocks();
    store = createE2EMockStore();
    const mockSupabase = createMockSupabaseClient(store);
    vi.spyOn(supabaseServerModule, "createSupabaseServerClient").mockResolvedValue(mockSupabase);

    // Alice creates a private submission and diagnosis
    store.submissions.set(aliceSubId, {
      id: aliceSubId,
      user_id: aliceId,
      language: "c",
      source_code: `#include <stdio.h>\nint main() { return 0; }`,
      execution_status: "completed",
      created_at: new Date().toISOString(),
    });

    store.diagnoses.set(aliceDiagId, {
      id: aliceDiagId,
      submission_id: aliceSubId,
      user_id: aliceId,
      root_cause: "Memory leak",
      why_it_happens: "malloc without free",
      concept_involved: "Dynamic memory",
      category: "memory",
      created_at: new Date().toISOString(),
    });
  });

  it("DENIES Bob from diagnosing Alice's submission", async () => {
    vi.spyOn(sessionModule, "getAuthenticatedContext").mockResolvedValue({
      userId: bobId,
      email: "bob@example.com",
      role: "student",
      provider: "email",
    });

    const request = new Request("http://localhost:3000/api/diagnosis", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ submissionId: aliceSubId }),
    });

    const response = await requestDiagnosis(request);
    expect(response.status).toBe(404); // Not found or inaccessible
    const json = await response.json();
    expect(json.success).toBe(false);
  });

  it("DENIES Bob from requesting hints for Alice's submission and diagnosis", async () => {
    vi.spyOn(sessionModule, "getAuthenticatedContext").mockResolvedValue({
      userId: bobId,
      email: "bob@example.com",
      role: "student",
      provider: "email",
    });

    const request = new Request("http://localhost:3000/api/hints", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        diagnosisId: aliceDiagId,
        level: 1,
      }),
    });

    const response = await requestHint(request);
    expect(response.status).toBe(404);
    const json = await response.json();
    expect(json.success).toBe(false);
  });

  it("DENIES Bob from revealing solutions for Alice's hints", async () => {
    vi.spyOn(sessionModule, "getAuthenticatedContext").mockResolvedValue({
      userId: bobId,
      email: "bob@example.com",
      role: "student",
      provider: "email",
    });

    const request = new Request("http://localhost:3000/api/hints/reveal-solution", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        diagnosisId: aliceDiagId,
      }),
    });

    const response = await revealSolution(request);
    expect(response.status).toBe(404);
    const json = await response.json();
    expect(json.success).toBe(false);
  });

  it("DENIES Bob from running Code Health on Alice's submission", async () => {
    vi.spyOn(sessionModule, "getAuthenticatedContext").mockResolvedValue({
      userId: bobId,
      email: "bob@example.com",
      role: "student",
      provider: "email",
    });

    const request = new Request("http://localhost:3000/api/code-health", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ submissionId: aliceSubId }),
    });

    const response = await requestCodeHealth(request);
    expect(response.status).toBe(404);
    const json = await response.json();
    expect(json.success).toBe(false);
  });

  it("DENIES Bob from running Teach Me This on Alice's submission", async () => {
    vi.spyOn(sessionModule, "getAuthenticatedContext").mockResolvedValue({
      userId: bobId,
      email: "bob@example.com",
      role: "student",
      provider: "email",
    });

    const request = new Request("http://localhost:3000/api/teach", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        submissionId: aliceSubId,
        language: "c",
        selectedCode: "int main()",
        selectionStart: 0,
        selectionEnd: 10,
      }),
    });

    const response = await requestTeach(request);
    expect(response.status).toBe(404);
    const json = await response.json();
    expect(json.success).toBe(false);
  });
});
