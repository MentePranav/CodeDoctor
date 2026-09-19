import type { SupabaseClient } from "@supabase/supabase-js";
import type { ISubmissionRepository } from "@/server/repositories/submission.repository";
import type { Submission } from "@/types/submission";
import { AppError, NotFoundError } from "@/server/errors";

export interface DatabaseSubmissionRow {
  id: string;
  user_id: string;
  language: Submission["language"];
  source_code: string;
  input: string;
  execution_status: Submission["executionStatus"];
  stdout: string | null;
  stderr: string | null;
  exit_code: number | null;
  execution_duration_ms: number | null;
  memory_used_bytes: number | null;
  created_at: string;
}

export function mapSubmissionRowToDomain(row: DatabaseSubmissionRow): Submission {
  return {
    id: row.id,
    userId: row.user_id,
    language: row.language,
    sourceCode: row.source_code,
    input: row.input || "",
    executionStatus: row.execution_status,
    stdout: row.stdout,
    stderr: row.stderr,
    exitCode: row.exit_code,
    executionDurationMs: row.execution_duration_ms,
    memoryUsageKb: row.memory_used_bytes ? Math.round(row.memory_used_bytes / 1024) : null,
    createdAt: new Date(row.created_at),
  };
}

export class SupabaseSubmissionRepository implements ISubmissionRepository {
  constructor(private readonly supabase: SupabaseClient) {}

  async findById(id: string, userId: string): Promise<Submission | null> {
    const { data, error } = await this.supabase
      .from("submissions")
      .select("*")
      .eq("id", id)
      .eq("user_id", userId)
      .maybeSingle();

    if (error) {
      throw new AppError(`Failed to fetch submission: ${error.message}`, 500, "DATABASE_ERROR");
    }

    return data ? mapSubmissionRowToDomain(data as DatabaseSubmissionRow) : null;
  }

  async findByUserId(userId: string, limit = 20, offset = 0): Promise<Submission[]> {
    const { data, error } = await this.supabase
      .from("submissions")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) {
      throw new AppError(`Failed to list submissions: ${error.message}`, 500, "DATABASE_ERROR");
    }

    return (data || []).map((row) => mapSubmissionRowToDomain(row as DatabaseSubmissionRow));
  }

  async create(submission: Omit<Submission, "id" | "createdAt">): Promise<Submission> {
    const { data, error } = await this.supabase
      .from("submissions")
      .insert({
        user_id: submission.userId,
        language: submission.language,
        source_code: submission.sourceCode,
        input: submission.input || "",
        execution_status: submission.executionStatus,
        stdout: submission.stdout,
        stderr: submission.stderr,
        exit_code: submission.exitCode,
        execution_duration_ms: submission.executionDurationMs,
        memory_used_bytes: submission.memoryUsageKb ? submission.memoryUsageKb * 1024 : null,
      })
      .select("*")
      .single();

    if (error || !data) {
      throw new AppError(
        `Failed to persist submission: ${error?.message || "Unknown error"}`,
        500,
        "DATABASE_ERROR"
      );
    }

    return mapSubmissionRowToDomain(data as DatabaseSubmissionRow);
  }

  async updateExecutionResult(
    id: string,
    userId: string,
    result: {
      executionStatus: Submission["executionStatus"];
      stdout: string | null;
      stderr: string | null;
      exitCode: number | null;
      executionDurationMs: number | null;
      memoryUsageKb: number | null;
    }
  ): Promise<Submission> {
    const { data, error } = await this.supabase
      .from("submissions")
      .update({
        execution_status: result.executionStatus,
        stdout: result.stdout,
        stderr: result.stderr,
        exit_code: result.exitCode,
        execution_duration_ms: result.executionDurationMs,
        memory_used_bytes: result.memoryUsageKb ? result.memoryUsageKb * 1024 : null,
      })
      .eq("id", id)
      .eq("user_id", userId)
      .select("*")
      .single();

    if (error || !data) {
      throw new NotFoundError("Submission not found or update denied");
    }

    return mapSubmissionRowToDomain(data as DatabaseSubmissionRow);
  }
}
