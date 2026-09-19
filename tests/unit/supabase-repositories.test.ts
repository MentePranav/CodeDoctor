import { describe, it, expect, vi } from "vitest";
import {
  SupabaseSubmissionRepository,
  mapSubmissionRowToDomain,
} from "@/server/repositories/supabase/supabase-submission.repository";
import {
  SupabaseDiagnosisRepository,
  mapDiagnosisRowToDomain,
} from "@/server/repositories/supabase/supabase-diagnosis.repository";
import {
  SupabaseMasteryRepository,
  mapMasteryRowToDomain,
} from "@/server/repositories/supabase/supabase-mastery.repository";
import type { SupabaseClient } from "@supabase/supabase-js";

describe("Supabase Repositories Unit Tests", () => {
  describe("SupabaseSubmissionRepository", () => {
    it("maps raw database submission row to domain model correctly", () => {
      const dbRow = {
        id: "sub_uuid_100",
        user_id: "usr_uuid_100",
        language: "python" as const,
        source_code: "print('test')",
        input: "in",
        execution_status: "completed" as const,
        stdout: "test\n",
        stderr: null,
        exit_code: 0,
        execution_duration_ms: 120,
        memory_used_bytes: 1048576, // 1024 KB
        created_at: "2026-09-20T00:00:00.000Z",
      };

      const domain = mapSubmissionRowToDomain(dbRow);

      expect(domain.id).toBe("sub_uuid_100");
      expect(domain.userId).toBe("usr_uuid_100");
      expect(domain.language).toBe("python");
      expect(domain.sourceCode).toBe("print('test')");
      expect(domain.memoryUsageKb).toBe(1024);
      expect(domain.createdAt).toEqual(new Date("2026-09-20T00:00:00.000Z"));
    });

    it("enforces user_id filter when fetching submission by ID", async () => {
      const mockSelect = vi.fn().mockReturnThis();
      const mockEqId = vi.fn().mockReturnThis();
      const mockEqUserId = vi.fn().mockReturnValue({
        maybeSingle: vi.fn().mockResolvedValue({
          data: {
            id: "sub_1",
            user_id: "usr_alpha",
            language: "python",
            source_code: "x = 1",
            input: "",
            execution_status: "completed",
            stdout: null,
            stderr: null,
            exit_code: 0,
            execution_duration_ms: 10,
            memory_used_bytes: 512,
            created_at: "2026-09-20T00:00:00.000Z",
          },
          error: null,
        }),
      });

      const mockSupabase = {
        from: vi.fn().mockReturnValue({
          select: mockSelect,
        }),
      } as unknown as SupabaseClient;

      mockSelect.mockReturnValue({
        eq: mockEqId,
      });
      mockEqId.mockReturnValue({
        eq: mockEqUserId,
      });

      const repo = new SupabaseSubmissionRepository(mockSupabase);
      const result = await repo.findById("sub_1", "usr_alpha");

      expect(result).not.toBeNull();
      expect(mockEqId).toHaveBeenCalledWith("id", "sub_1");
      expect(mockEqUserId).toHaveBeenCalledWith("user_id", "usr_alpha");
    });
  });

  describe("SupabaseDiagnosisRepository", () => {
    it("maps raw database diagnosis row to domain model correctly", () => {
      const dbRow = {
        id: "diag_1",
        submission_id: "sub_1",
        user_id: "usr_1",
        bug_category: "off_by_one" as const,
        severity: "warning" as const,
        root_cause: "Array index out of bounds",
        concept: "array-bounds",
        explanation: "Check your loop bounds condition.",
        confidence: 0.95,
        health_report: null,
        created_at: "2026-09-20T00:00:00.000Z",
      };

      const domain = mapDiagnosisRowToDomain(dbRow);
      expect(domain.id).toBe("diag_1");
      expect(domain.submissionId).toBe("sub_1");
      expect(domain.underlyingConcept).toBe("array-bounds");
      expect(domain.confidence).toBe(0.95);
    });

    it("enforces user_id filter when querying diagnosis by submissionId", async () => {
      const mockSelect = vi.fn().mockReturnThis();
      const mockEqSubmission = vi.fn().mockReturnThis();
      const mockEqUserId = vi.fn().mockReturnValue({
        maybeSingle: vi.fn().mockResolvedValue({
          data: {
            id: "diag_1",
            submission_id: "sub_1",
            user_id: "usr_1",
            bug_category: "syntax_error",
            severity: "critical",
            root_cause: "Missing semicolon",
            concept: "syntax",
            explanation: "Add semicolon",
            confidence: 0.99,
            health_report: null,
            created_at: "2026-09-20T00:00:00.000Z",
          },
          error: null,
        }),
      });

      const mockSupabase = {
        from: vi.fn().mockReturnValue({
          select: mockSelect,
        }),
      } as unknown as SupabaseClient;

      mockSelect.mockReturnValue({
        eq: mockEqSubmission,
      });
      mockEqSubmission.mockReturnValue({
        eq: mockEqUserId,
      });

      const repo = new SupabaseDiagnosisRepository(mockSupabase);
      const result = await repo.findBySubmissionId("sub_1", "usr_1");

      expect(result).not.toBeNull();
      expect(mockEqSubmission).toHaveBeenCalledWith("submission_id", "sub_1");
      expect(mockEqUserId).toHaveBeenCalledWith("user_id", "usr_1");
    });
  });

  describe("SupabaseMasteryRepository", () => {
    it("maps raw database topic mastery row to domain model correctly", () => {
      const dbRow = {
        user_id: "usr_1",
        topic_id: "loops",
        mastery_score: 0.85,
        evidence_count: 5,
        independent_success_count: 4,
        assisted_success_count: 1,
        last_assessed_at: "2026-09-20T00:00:00.000Z",
        created_at: "2026-09-20T00:00:00.000Z",
        updated_at: "2026-09-20T00:00:00.000Z",
      };

      const domain = mapMasteryRowToDomain(dbRow);
      expect(domain.userId).toBe("usr_1");
      expect(domain.conceptId).toBe("loops");
      expect(domain.masteryScore).toBe(0.85);
      expect(domain.independentSuccessCount).toBe(4);
    });

    it("enforces user_id and topic_id filter when querying mastery", async () => {
      const mockSelect = vi.fn().mockReturnThis();
      const mockEqUserId = vi.fn().mockReturnThis();
      const mockEqTopicId = vi.fn().mockReturnValue({
        maybeSingle: vi.fn().mockResolvedValue({
          data: {
            user_id: "usr_1",
            topic_id: "loops",
            mastery_score: 0.9,
            evidence_count: 6,
            independent_success_count: 5,
            assisted_success_count: 1,
            last_assessed_at: "2026-09-20T00:00:00.000Z",
            created_at: "2026-09-20T00:00:00.000Z",
            updated_at: "2026-09-20T00:00:00.000Z",
          },
          error: null,
        }),
      });

      const mockSupabase = {
        from: vi.fn().mockReturnValue({
          select: mockSelect,
        }),
      } as unknown as SupabaseClient;

      mockSelect.mockReturnValue({
        eq: mockEqUserId,
      });
      mockEqUserId.mockReturnValue({
        eq: mockEqTopicId,
      });

      const repo = new SupabaseMasteryRepository(mockSupabase);
      const result = await repo.findByUserAndConcept("usr_1", "loops");

      expect(result).not.toBeNull();
      expect(mockEqUserId).toHaveBeenCalledWith("user_id", "usr_1");
      expect(mockEqTopicId).toHaveBeenCalledWith("topic_id", "loops");
    });
  });
});
