import { describe, it, expect, beforeAll, afterAll } from "vitest";
import {
  isRealSupabaseConfigured,
  createAuthenticatedTestClient,
  createTestAnonymousClient,
  deleteTestUser,
} from "./test-supabase-env";
import type { SupabaseClient } from "@supabase/supabase-js";

const isConfigured = isRealSupabaseConfigured();

describe.skipIf(!isConfigured)(
  "Real Supabase / PostgreSQL Row-Level Security (RLS) Integration Tests",
  () => {
    let clientA: SupabaseClient;
    let userIdA: string;
    let clientB: SupabaseClient;
    let userIdB: string;

    let submissionAId: string;
    let submissionBId: string;
    let diagnosisAId: string;
    let diagnosisBId: string;
    let hintAId: string;
    let hintBId: string;

    const emailA = `test_user_a_${Date.now()}@codedoctor.test`;
    const emailB = `test_user_b_${Date.now()}@codedoctor.test`;

    beforeAll(async () => {
      // 1. Create real Supabase Auth users
      const resA = await createAuthenticatedTestClient(emailA);
      clientA = resA.client;
      userIdA = resA.userId;

      const resB = await createAuthenticatedTestClient(emailB);
      clientB = resB.client;
      userIdB = resB.userId;

      // 2. User A seeds Submission A
      const { data: subA, error: errSubA } = await clientA
        .from("submissions")
        .insert({
          user_id: userIdA,
          language: "python",
          source_code: 'print("USER_A_CODE")',
          input: "",
          execution_status: "completed",
          stdout: "USER_A_CODE\n",
          stderr: null,
          exit_code: 0,
          execution_duration_ms: 50,
          memory_used_bytes: 1024,
        })
        .select("id")
        .single();

      if (errSubA || !subA) {
        throw new Error(`Failed to seed Submission A: ${errSubA?.message}`);
      }
      submissionAId = subA.id;

      // 3. User B seeds Submission B
      const { data: subB, error: errSubB } = await clientB
        .from("submissions")
        .insert({
          user_id: userIdB,
          language: "python",
          source_code: 'print("USER_B_CODE")',
          input: "",
          execution_status: "completed",
          stdout: "USER_B_CODE\n",
          stderr: null,
          exit_code: 0,
          execution_duration_ms: 60,
          memory_used_bytes: 2048,
        })
        .select("id")
        .single();

      if (errSubB || !subB) {
        throw new Error(`Failed to seed Submission B: ${errSubB?.message}`);
      }
      submissionBId = subB.id;

      // 4. User A seeds Diagnosis A
      const { data: diagA, error: errDiagA } = await clientA
        .from("diagnoses")
        .insert({
          submission_id: submissionAId,
          user_id: userIdA,
          bug_category: "syntax_error",
          severity: "critical",
          rootCause: "Syntax error in A",
          concept: "syntax",
          explanation: "Explanation A",
          confidence: 0.95,
        })
        .select("id")
        .single();

      if (errDiagA || !diagA) {
        throw new Error(`Failed to seed Diagnosis A: ${errDiagA?.message}`);
      }
      diagnosisAId = diagA.id;

      // 5. User B seeds Diagnosis B
      const { data: diagB, error: errDiagB } = await clientB
        .from("diagnoses")
        .insert({
          submission_id: submissionBId,
          user_id: userIdB,
          bug_category: "runtime_error",
          severity: "critical",
          rootCause: "Runtime error in B",
          concept: "runtime",
          explanation: "Explanation B",
          confidence: 0.9,
        })
        .select("id")
        .single();

      if (errDiagB || !diagB) {
        throw new Error(`Failed to seed Diagnosis B: ${errDiagB?.message}`);
      }
      diagnosisBId = diagB.id;

      // 6. User A seeds Hint A
      const { data: hA, error: errHA } = await clientA
        .from("hints")
        .insert({
          diagnosis_id: diagnosisAId,
          user_id: userIdA,
          hint_level: 1,
          content: "Hint 1 for A",
        })
        .select("id")
        .single();

      if (errHA || !hA) {
        throw new Error(`Failed to seed Hint A: ${errHA?.message}`);
      }
      hintAId = hA.id;

      // 7. User B seeds Hint B
      const { data: hB, error: errHB } = await clientB
        .from("hints")
        .insert({
          diagnosis_id: diagnosisBId,
          user_id: userIdB,
          hint_level: 1,
          content: "Hint 1 for B",
        })
        .select("id")
        .single();

      if (errHB || !hB) {
        throw new Error(`Failed to seed Hint B: ${errHB?.message}`);
      }
      hintBId = hB.id;

      // 8. User A seeds Topic Mastery A
      await clientA.from("topic_mastery").upsert({
        user_id: userIdA,
        topic_id: "loops",
        mastery_score: 0.8,
        evidence_count: 3,
        independent_success_count: 2,
        assisted_success_count: 1,
        last_assessed_at: new Date().toISOString(),
      });

      // 9. User B seeds Topic Mastery B
      await clientB.from("topic_mastery").upsert({
        user_id: userIdB,
        topic_id: "loops",
        mastery_score: 0.4,
        evidence_count: 1,
        independent_success_count: 0,
        assisted_success_count: 1,
        last_assessed_at: new Date().toISOString(),
      });
    });

    afterAll(async () => {
      if (userIdA) await deleteTestUser(userIdA);
      if (userIdB) await deleteTestUser(userIdB);
    });

    // -------------------------------------------------------------
    // 1. Profile RLS Tests
    // -------------------------------------------------------------
    describe("Profile RLS Isolation", () => {
      it("User A CAN read Profile A", async () => {
        const { data, error } = await clientA
          .from("profiles")
          .select("*")
          .eq("id", userIdA)
          .maybeSingle();

        expect(error).toBeNull();
        expect(data).not.toBeNull();
        expect(data?.id).toBe(userIdA);
      });

      it("User A CANNOT read Profile B (PostgreSQL RLS returns null/empty)", async () => {
        const { data, error } = await clientA
          .from("profiles")
          .select("*")
          .eq("id", userIdB)
          .maybeSingle();

        expect(error).toBeNull();
        expect(data).toBeNull();
      });

      it("User A CAN update Profile A display_name", async () => {
        const { data, error } = await clientA
          .from("profiles")
          .update({ display_name: "Alice Updated" })
          .eq("id", userIdA)
          .select()
          .single();

        expect(error).toBeNull();
        expect(data?.display_name).toBe("Alice Updated");
      });

      it("User A CANNOT update Profile B (PostgreSQL RLS denies / 0 rows affected)", async () => {
        const { data, error } = await clientA
          .from("profiles")
          .update({ display_name: "HACKED_BY_A" })
          .eq("id", userIdB)
          .select();

        expect(data).toEqual([]);
        if (error) {
          expect(error.message).toBeDefined();
        }

        // Verify Profile B remained unchanged using User B's client
        const { data: profB } = await clientB
          .from("profiles")
          .select("display_name")
          .eq("id", userIdB)
          .single();

        expect(profB?.display_name).not.toBe("HACKED_BY_A");
      });
    });

    // -------------------------------------------------------------
    // 2. Submission RLS Tests
    // -------------------------------------------------------------
    describe("Submission RLS Isolation", () => {
      it("User A CAN read Submission A", async () => {
        const { data, error } = await clientA
          .from("submissions")
          .select("*")
          .eq("id", submissionAId)
          .single();

        expect(error).toBeNull();
        expect(data?.id).toBe(submissionAId);
        expect(data?.user_id).toBe(userIdA);
        expect(data?.source_code).toBe('print("USER_A_CODE")');
      });

      it("User A CANNOT read Submission B (PostgreSQL RLS returns empty)", async () => {
        const { data, error } = await clientA
          .from("submissions")
          .select("*")
          .eq("id", submissionBId)
          .maybeSingle();

        expect(error).toBeNull();
        expect(data).toBeNull();
      });

      it("User A CAN update Submission A", async () => {
        const { data, error } = await clientA
          .from("submissions")
          .update({ stdout: "USER_A_MODIFIED\n" })
          .eq("id", submissionAId)
          .select()
          .single();

        expect(error).toBeNull();
        expect(data?.stdout).toBe("USER_A_MODIFIED\n");
      });

      it("User A CANNOT update Submission B (PostgreSQL RLS denies / 0 rows affected)", async () => {
        const { data } = await clientA
          .from("submissions")
          .update({ stdout: "MALICIOUS_OVERWRITE" })
          .eq("id", submissionBId)
          .select();

        expect(data).toEqual([]);

        // Verify Submission B is unchanged via User B
        const { data: subB } = await clientB
          .from("submissions")
          .select("stdout")
          .eq("id", submissionBId)
          .single();

        expect(subB?.stdout).toBe("USER_B_CODE\n");
      });

      it("User A CANNOT delete Submission B (PostgreSQL RLS denies / 0 rows affected)", async () => {
        const { data } = await clientA
          .from("submissions")
          .delete()
          .eq("id", submissionBId)
          .select();

        expect(data).toEqual([]);

        // Verify Submission B still exists
        const { data: subB } = await clientB
          .from("submissions")
          .select("id")
          .eq("id", submissionBId)
          .single();

        expect(subB?.id).toBe(submissionBId);
      });
    });

    // -------------------------------------------------------------
    // 3. Diagnosis & Hint RLS Tests
    // -------------------------------------------------------------
    describe("Diagnosis & Hint RLS Isolation", () => {
      it("User A CAN read Diagnosis A and Hint A", async () => {
        const { data: diag } = await clientA
          .from("diagnoses")
          .select("*")
          .eq("id", diagnosisAId)
          .single();
        expect(diag?.id).toBe(diagnosisAId);

        const { data: hint } = await clientA
          .from("hints")
          .select("*")
          .eq("id", hintAId)
          .single();
        expect(hint?.id).toBe(hintAId);
      });

      it("User A CANNOT read Diagnosis B or Hint B (PostgreSQL RLS returns empty)", async () => {
        const { data: diag } = await clientA
          .from("diagnoses")
          .select("*")
          .eq("id", diagnosisBId)
          .maybeSingle();
        expect(diag).toBeNull();

        const { data: hint } = await clientA
          .from("hints")
          .select("*")
          .eq("id", hintBId)
          .maybeSingle();
        expect(hint).toBeNull();
      });
    });

    // -------------------------------------------------------------
    // 4. Topic Mastery RLS Tests
    // -------------------------------------------------------------
    describe("Topic Mastery RLS Isolation", () => {
      it("User A CAN read Mastery A", async () => {
        const { data } = await clientA
          .from("topic_mastery")
          .select("*")
          .eq("user_id", userIdA)
          .eq("topic_id", "loops")
          .single();

        expect(data?.user_id).toBe(userIdA);
        expect(data?.mastery_score).toBe(0.8);
      });

      it("User A CANNOT read Mastery B", async () => {
        const { data } = await clientA
          .from("topic_mastery")
          .select("*")
          .eq("user_id", userIdB)
          .eq("topic_id", "loops")
          .maybeSingle();

        expect(data).toBeNull();
      });

      it("User A CANNOT update Mastery B", async () => {
        const { data } = await clientA
          .from("topic_mastery")
          .update({ mastery_score: 0.0 })
          .eq("user_id", userIdB)
          .eq("topic_id", "loops")
          .select();

        expect(data).toEqual([]);

        // Verify Mastery B remains unchanged
        const { data: masteryB } = await clientB
          .from("topic_mastery")
          .select("mastery_score")
          .eq("user_id", userIdB)
          .eq("topic_id", "loops")
          .single();

        expect(masteryB?.mastery_score).toBe(0.4);
      });
    });

    // -------------------------------------------------------------
    // 5. Anonymous Access Boundaries
    // -------------------------------------------------------------
    describe("Anonymous Access Boundaries", () => {
      it("Unauthenticated client is DENIED access to all user-owned tables", async () => {
        const anonClient = createTestAnonymousClient();

        const [profRes, subRes, diagRes, hintRes, masteryRes] = await Promise.all([
          anonClient.from("profiles").select("*"),
          anonClient.from("submissions").select("*"),
          anonClient.from("diagnoses").select("*"),
          anonClient.from("hints").select("*"),
          anonClient.from("topic_mastery").select("*"),
        ]);

        expect(profRes.data).toEqual([]);
        expect(subRes.data).toEqual([]);
        expect(diagRes.data).toEqual([]);
        expect(hintRes.data).toEqual([]);
        expect(masteryRes.data).toEqual([]);
      });
    });
  }
);
