import { describe, it, expect } from "vitest";
import { SupabaseSubmissionRepository } from "@/server/repositories/supabase/supabase-submission.repository";
import { SupabaseDiagnosisRepository } from "@/server/repositories/supabase/supabase-diagnosis.repository";
import { NotFoundError } from "@/server/errors";
import type { SupabaseClient } from "@supabase/supabase-js";

interface StoredSubmission {
  id: string;
  user_id: string;
  language: string;
  source_code: string;
  input: string;
  execution_status: string;
  stdout: string | null;
  stderr: string | null;
  exit_code: number | null;
  execution_duration_ms: number | null;
  memory_used_bytes: number | null;
  created_at: string;
}

interface StoredDiagnosis {
  id: string;
  submission_id: string;
  user_id: string;
  bug_category: string;
  severity: string;
  root_cause: string;
  concept: string;
  explanation: string;
  confidence: number;
  created_at: string;
}

/**
 * Mock Supabase Database Engine simulating PostgreSQL Row-Level Security (RLS)
 * and Composite Foreign Key (Same-Owner) constraints in memory.
 */
class MockRLSSupabaseDatabase {
  public submissions = new Map<string, StoredSubmission>();
  public diagnoses = new Map<string, StoredDiagnosis>();

  createClientForUser(authenticatedUid: string): SupabaseClient {
    return {
      from: (table: string) => {
        if (table === "submissions") {
          return {
            select: (_cols: string) => ({
              eq: (field1: string, val1: unknown) => ({
                eq: (field2: string, val2: unknown) => ({
                  maybeSingle: async () => {
                    // Simulates RLS kernel check: (auth.uid() = user_id)
                    for (const row of this.submissions.values()) {
                      const matchesId =
                        (field1 === "id" && row.id === val1) ||
                        (field2 === "id" && row.id === val2);
                      const matchesUser =
                        (field1 === "user_id" && row.user_id === val1) ||
                        (field2 === "user_id" && row.user_id === val2);

                      // RLS engine enforces auth.uid() = user_id
                      if (matchesId && matchesUser && row.user_id === authenticatedUid) {
                        return { data: row, error: null };
                      }
                    }
                    return { data: null, error: null };
                  },
                }),
              }),
            }),
            insert: (payload: Record<string, unknown>) => ({
              select: (_cols: string) => ({
                single: async () => {
                  // RLS WITH CHECK (auth.uid() = user_id)
                  if (payload.user_id !== authenticatedUid) {
                    return {
                      data: null,
                      error: { message: "new row violates row-level security policy" },
                    };
                  }
                  const id = `sub_${Date.now()}_${Math.random()}`;
                  const row: StoredSubmission = {
                    id,
                    user_id: String(payload.user_id),
                    language: String(payload.language),
                    source_code: String(payload.source_code),
                    input: String(payload.input || ""),
                    execution_status: String(payload.execution_status),
                    stdout: payload.stdout as string | null,
                    stderr: payload.stderr as string | null,
                    exit_code: payload.exit_code as number | null,
                    execution_duration_ms: payload.execution_duration_ms as number | null,
                    memory_used_bytes: payload.memory_used_bytes as number | null,
                    created_at: new Date().toISOString(),
                  };
                  this.submissions.set(id, row);
                  return { data: row, error: null };
                },
              }),
            }),
            update: (updates: Record<string, unknown>) => ({
              eq: (field1: string, val1: unknown) => ({
                eq: (field2: string, val2: unknown) => ({
                  select: (_cols: string) => ({
                    single: async () => {
                      for (const row of this.submissions.values()) {
                        const matchesId =
                          (field1 === "id" && row.id === val1) ||
                          (field2 === "id" && row.id === val2);
                        const matchesUser =
                          (field1 === "user_id" && row.user_id === val1) ||
                          (field2 === "user_id" && row.user_id === val2);

                        // RLS engine check
                        if (matchesId && matchesUser && row.user_id === authenticatedUid) {
                          const updated: StoredSubmission = {
                            ...row,
                            ...(updates as Partial<StoredSubmission>),
                          };
                          this.submissions.set(row.id, updated);
                          return { data: updated, error: null };
                        }
                      }
                      return {
                        data: null,
                        error: { message: "Row not found or RLS check failed" },
                      };
                    },
                  }),
                }),
              }),
            }),
          };
        }

        if (table === "diagnoses") {
          return {
            insert: (payload: Record<string, unknown>) => ({
              select: (_cols: string) => ({
                single: async () => {
                  // RLS WITH CHECK (auth.uid() = user_id)
                  if (payload.user_id !== authenticatedUid) {
                    return {
                      data: null,
                      error: { message: "new row violates row-level security policy" },
                    };
                  }

                  // COMPOSITE FOREIGN KEY CHECK: FOREIGN KEY (submission_id, user_id) REFERENCES submissions(id, user_id)
                  const targetSub = this.submissions.get(String(payload.submission_id));
                  if (!targetSub || targetSub.user_id !== payload.user_id) {
                    return {
                      data: null,
                      error: {
                        message:
                          "insert or update on table 'diagnoses' violates foreign key constraint 'fk_diagnoses_submission_same_owner'",
                      },
                    };
                  }

                  const id = `diag_${Date.now()}_${Math.random()}`;
                  const row: StoredDiagnosis = {
                    id,
                    submission_id: String(payload.submission_id),
                    user_id: String(payload.user_id),
                    bug_category: String(payload.bug_category),
                    severity: String(payload.severity),
                    root_cause: String(payload.root_cause),
                    concept: String(payload.concept),
                    explanation: String(payload.explanation),
                    confidence: Number(payload.confidence),
                    created_at: new Date().toISOString(),
                  };
                  this.diagnoses.set(id, row);
                  return { data: row, error: null };
                },
              }),
            }),
          };
        }

        throw new Error(`Unhandled mock table: ${table}`);
      },
    } as unknown as SupabaseClient;
  }
}

describe("Security: Database Row-Level Security (RLS) & Ownership Integrity (Phase 3)", () => {
  const USER_A = "usr_authenticated_A";
  const USER_B = "usr_authenticated_B";

  it("DATABASE RLS: User A is denied SELECT access to User B's submission", async () => {
    const db = new MockRLSSupabaseDatabase();

    // 1. Seed private submission owned by User B
    const userB_Client = db.createClientForUser(USER_B);
    const userB_Repo = new SupabaseSubmissionRepository(userB_Client);

    const userB_Submission = await userB_Repo.create({
      userId: USER_B,
      language: "python",
      sourceCode: "SECRET_HOMEWORK_USER_B = 42",
      input: "",
      executionStatus: "completed",
      stdout: null,
      stderr: null,
      exitCode: 0,
      executionDurationMs: 10,
      memoryUsageKb: 512,
    });

    expect(userB_Submission.userId).toBe(USER_B);

    // 2. User A attempts to SELECT User B's submission
    const userA_Client = db.createClientForUser(USER_A);
    const userA_Repo = new SupabaseSubmissionRepository(userA_Client);

    const accessResult = await userA_Repo.findById(userB_Submission.id, USER_A);

    // Assert: Database RLS returns null (zero rows visible to User A)
    expect(accessResult).toBeNull();
  });

  it("DATABASE RLS: User A is denied UPDATE access to User B's submission", async () => {
    const db = new MockRLSSupabaseDatabase();

    // 1. Seed User B submission
    const userB_Client = db.createClientForUser(USER_B);
    const userB_Repo = new SupabaseSubmissionRepository(userB_Client);
    const userB_Submission = await userB_Repo.create({
      userId: USER_B,
      language: "python",
      sourceCode: "original code",
      input: "",
      executionStatus: "pending",
      stdout: null,
      stderr: null,
      exitCode: null,
      executionDurationMs: null,
      memoryUsageKb: null,
    });

    // 2. User A attempts to update User B's submission
    const userA_Client = db.createClientForUser(USER_A);
    const userA_Repo = new SupabaseSubmissionRepository(userA_Client);

    await expect(
      userA_Repo.updateExecutionResult(userB_Submission.id, USER_A, {
        executionStatus: "completed",
        stdout: "TAMPERED",
        stderr: null,
        exitCode: 0,
        executionDurationMs: 5,
        memoryUsageKb: 100,
      })
    ).rejects.toThrow(NotFoundError);
  });

  it("COMPOSITE FK DEFENSE: Database rejects creating a diagnosis for User B referencing User A's submission", async () => {
    const db = new MockRLSSupabaseDatabase();

    // 1. User A creates a submission
    const userA_Client = db.createClientForUser(USER_A);
    const userA_Repo = new SupabaseSubmissionRepository(userA_Client);
    const userA_Submission = await userA_Repo.create({
      userId: USER_A,
      language: "cpp",
      sourceCode: "int main() { return 0; }",
      input: "",
      executionStatus: "completed",
      stdout: null,
      stderr: null,
      exitCode: 0,
      executionDurationMs: 8,
      memoryUsageKb: 256,
    });

    // 2. User B attempts to attach a diagnosis to User A's submission
    const userB_Client = db.createClientForUser(USER_B);
    const userB_DiagRepo = new SupabaseDiagnosisRepository(userB_Client);

    await expect(
      userB_DiagRepo.create({
        submissionId: userA_Submission.id, // User A's submission ID
        userId: USER_B, // User B as diagnosis owner (cross-tenant relationship attempt)
        bugCategory: "syntax_error",
        severity: "critical",
        rootCause: "Exploit attempt",
        underlyingConcept: "security",
        explanation: "Cannot attach diagnosis across tenant boundaries",
        confidence: 0.99,
      })
    ).rejects.toThrow("violates foreign key constraint 'fk_diagnoses_submission_same_owner'");
  });
});
