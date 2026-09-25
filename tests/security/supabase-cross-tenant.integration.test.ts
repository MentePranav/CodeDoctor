import { describe, it, expect, beforeAll, afterAll } from "vitest";
import {
  isRealSupabaseConfigured,
  createAuthenticatedTestClient,
  deleteTestUser,
} from "../integration/test-supabase-env";
import type { SupabaseClient } from "@supabase/supabase-js";

const isConfigured = isRealSupabaseConfigured();

describe.skipIf(!isConfigured)(
  "Real Supabase Cross-Tenant & Ownership Integrity Integration Tests",
  () => {
    let clientA: SupabaseClient;
    let userIdA: string;
    let clientB: SupabaseClient;
    let userIdB: string;

    let submissionAId: string;
    let diagnosisAId: string;

    const emailA = `cross_tenant_a_${Date.now()}@codedoctor.test`;
    const emailB = `cross_tenant_b_${Date.now()}@codedoctor.test`;

    beforeAll(async () => {
      // 1. Create real Supabase Auth users
      const resA = await createAuthenticatedTestClient(emailA);
      clientA = resA.client;
      userIdA = resA.userId;

      const resB = await createAuthenticatedTestClient(emailB);
      clientB = resB.client;
      userIdB = resB.userId;

      // 2. User A creates Submission A
      const { data: subA, error: errSubA } = await clientA
        .from("submissions")
        .insert({
          user_id: userIdA,
          language: "cpp",
          source_code: 'int main() { return 0; }',
          input: "",
          execution_status: "completed",
          stdout: "OK\n",
          stderr: null,
          exit_code: 0,
          execution_duration_ms: 15,
          memory_used_bytes: 512,
        })
        .select("id")
        .single();

      if (errSubA || !subA) {
        throw new Error(`Failed to seed Submission A: ${errSubA?.message}`);
      }
      submissionAId = subA.id;

      // 3. User A creates Diagnosis A
      const { data: diagA, error: errDiagA } = await clientA
        .from("diagnoses")
        .insert({
          submission_id: submissionAId,
          user_id: userIdA,
          bug_category: "syntax_error",
          severity: "critical",
          root_cause: "Syntax check",
          concept: "syntax",
          explanation: "Explanation",
          confidence: 0.99,
        })
        .select("id")
        .single();

      if (errDiagA || !diagA) {
        throw new Error(`Failed to seed Diagnosis A: ${errDiagA?.message}`);
      }
      diagnosisAId = diagA.id;
    });

    afterAll(async () => {
      if (userIdA) await deleteTestUser(userIdA);
      if (userIdB) await deleteTestUser(userIdB);
    });

    // -------------------------------------------------------------
    // 1. Cross-Owner Diagnosis Attack
    // -------------------------------------------------------------
    it("CROSS-OWNER ATTACK: User B cannot attach a diagnosis to User A's submission", async () => {
      // User B attempts to create diagnosis with (submission_id = submissionAId, user_id = userIdB)
      const { data, error } = await clientB.from("diagnoses").insert({
        submission_id: submissionAId,
        user_id: userIdB,
        bug_category: "logic_error",
        severity: "warning",
        root_cause: "Malicious diagnosis",
        concept: "security",
        explanation: "Attempting to hijack submission A",
        confidence: 0.99,
      }).select();

      // PostgreSQL must reject via composite FK (fk_diagnoses_submission_same_owner)
      expect(data).toBeNull();
      expect(error).not.toBeNull();
      expect(error?.message).toMatch(/foreign key|violates|policy/i);
    });

    // -------------------------------------------------------------
    // 2. Cross-Owner Hint Attack
    // -------------------------------------------------------------
    it("CROSS-OWNER ATTACK: User B cannot attach a hint to User A's diagnosis", async () => {
      // User B attempts to create hint with (diagnosis_id = diagnosisAId, user_id = userIdB)
      const { data, error } = await clientB.from("hints").insert({
        diagnosis_id: diagnosisAId,
        user_id: userIdB,
        hint_level: 1,
        hint_text: "Malicious hint injected into User A diagnosis",
      }).select();

      // PostgreSQL must reject via composite FK (fk_hints_diagnosis_same_owner)
      expect(data).toBeNull();
      expect(error).not.toBeNull();
      expect(error?.message).toMatch(/foreign key|violates|policy/i);
    });

    // -------------------------------------------------------------
    // 3. Forged user_id Identity Spoofing Attack
    // -------------------------------------------------------------
    it("IDENTITY SPOOFING: User A cannot insert records claiming user_id = USER_B", async () => {
      // Authenticated as User A, attempt to insert a submission with user_id = userIdB
      const { data, error } = await clientA.from("submissions").insert({
        user_id: userIdB, // FORGERY ATTEMPT
        language: "python",
        source_code: 'print("FORGED BY A")',
        input: "",
        execution_status: "completed",
        stdout: "FORGED\n",
        stderr: null,
        exit_code: 0,
        execution_duration_ms: 10,
        memory_used_bytes: 100,
      }).select();

      // PostgreSQL RLS WITH CHECK (auth.uid() = user_id) must reject the operation
      expect(data).toBeNull();
      expect(error).not.toBeNull();
      expect(error?.message).toMatch(/row-level security|violates/i);
    });

    // -------------------------------------------------------------
    // 4. Query Parameter / Explicit Filter Spoofing
    // -------------------------------------------------------------
    it("QUERY PARAMETER SPOOFING: User A querying with ?user_id=USER_B receives zero rows", async () => {
      const { data, error } = await clientA
        .from("submissions")
        .select("*")
        .eq("user_id", userIdB);

      expect(error).toBeNull();
      expect(data).toEqual([]);
    });

    // -------------------------------------------------------------
    // 5. Direct Database RLS Session Proof
    // -------------------------------------------------------------
    it("DIRECT RLS PROOF: Authenticated session strictly evaluates auth.uid()", async () => {
      const { data: userASubs } = await clientA.from("submissions").select("id, user_id");
      expect(userASubs).toBeDefined();

      // Every returned row must strictly belong to User A
      for (const row of userASubs || []) {
        expect(row.user_id).toBe(userIdA);
        expect(row.user_id).not.toBe(userIdB);
      }
    });
  }
);
