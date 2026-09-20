import type { SupabaseClient } from "@supabase/supabase-js";
import type { IDiagnosisRepository } from "@/server/repositories/diagnosis.repository";
import type {
  Diagnosis,
  BugCategory,
  DiagnosisSeverity,
  CodeHealthReport,
  MisconceptionDetails,
  DiagnosisEvidence,
} from "@/types/diagnosis";
import type { Hint } from "@/types/hint";
import { AppError } from "@/server/errors";
import {
  DatabaseHintRow,
  mapHintRowToDomain,
} from "./supabase-hint.repository";

export interface DatabaseDiagnosisPayload {
  healthReport?: CodeHealthReport;
  misconception?: MisconceptionDetails;
  evidence?: DiagnosisEvidence[];
}

export interface DatabaseDiagnosisRow {
  id: string;
  submission_id: string;
  user_id: string;
  bug_category: BugCategory;
  severity: DiagnosisSeverity;
  root_cause: string;
  concept: string;
  explanation: string;
  confidence: number;
  health_report: DatabaseDiagnosisPayload | CodeHealthReport | null;
  created_at: string;
}

export function mapDiagnosisRowToDomain(row: DatabaseDiagnosisRow): Diagnosis {
  const payload = row.health_report as DatabaseDiagnosisPayload | null;

  // Extract healthReport, misconception, and evidence cleanly
  let healthReport: CodeHealthReport | undefined;
  let misconception: MisconceptionDetails | undefined;
  let evidence: DiagnosisEvidence[] | undefined;

  if (payload) {
    if ("readabilityScore" in payload) {
      healthReport = payload as unknown as CodeHealthReport;
    } else {
      healthReport = payload.healthReport;
      misconception = payload.misconception;
      evidence = payload.evidence;
    }
  }

  return {
    id: row.id,
    submissionId: row.submission_id,
    userId: row.user_id,
    bugCategory: row.bug_category,
    severity: row.severity,
    rootCause: row.root_cause,
    underlyingConcept: row.concept,
    explanation: row.explanation,
    confidence: row.confidence,
    misconception,
    evidence,
    healthReport,
    createdAt: new Date(row.created_at),
  };
}

export class SupabaseDiagnosisRepository implements IDiagnosisRepository {
  constructor(private readonly supabase: SupabaseClient) {}

  async findById(id: string, userId: string): Promise<Diagnosis | null> {
    const { data, error } = await this.supabase
      .from("diagnoses")
      .select("*")
      .eq("id", id)
      .eq("user_id", userId)
      .maybeSingle();

    if (error) {
      throw new AppError(`Failed to fetch diagnosis: ${error.message}`, 500, "DATABASE_ERROR");
    }

    return data ? mapDiagnosisRowToDomain(data as DatabaseDiagnosisRow) : null;
  }

  async findBySubmissionId(submissionId: string, userId: string): Promise<Diagnosis | null> {
    const { data, error } = await this.supabase
      .from("diagnoses")
      .select("*")
      .eq("submission_id", submissionId)
      .eq("user_id", userId)
      .maybeSingle();

    if (error) {
      throw new AppError(`Failed to fetch diagnosis: ${error.message}`, 500, "DATABASE_ERROR");
    }

    return data ? mapDiagnosisRowToDomain(data as DatabaseDiagnosisRow) : null;
  }

  async findAllByUser(userId: string, limit = 100): Promise<Diagnosis[]> {
    const { data, error } = await this.supabase
      .from("diagnoses")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(limit);

    if (error) {
      throw new AppError(`Failed to fetch diagnoses: ${error.message}`, 500, "DATABASE_ERROR");
    }

    return (data || []).map((row) => mapDiagnosisRowToDomain(row as DatabaseDiagnosisRow));
  }

  async create(diagnosis: Omit<Diagnosis, "id" | "createdAt">): Promise<Diagnosis> {
    // Encapsulate structured diagnosis extensions in JSONB column
    const healthPayload: DatabaseDiagnosisPayload = {
      healthReport: diagnosis.healthReport,
      misconception: diagnosis.misconception,
      evidence: diagnosis.evidence,
    };

    const { data, error } = await this.supabase
      .from("diagnoses")
      .insert({
        submission_id: diagnosis.submissionId,
        user_id: diagnosis.userId,
        bug_category: diagnosis.bugCategory,
        severity: diagnosis.severity,
        root_cause: diagnosis.rootCause,
        concept: diagnosis.underlyingConcept,
        explanation: diagnosis.explanation,
        confidence: diagnosis.confidence,
        health_report: healthPayload,
      })
      .select("*")
      .single();

    if (error || !data) {
      throw new AppError(
        `Failed to persist diagnosis: ${error?.message || "Unknown error"}`,
        500,
        "DATABASE_ERROR"
      );
    }

    return mapDiagnosisRowToDomain(data as DatabaseDiagnosisRow);
  }

  async createHints(hints: Array<Omit<Hint, "id" | "createdAt">>): Promise<Hint[]> {
    if (hints.length === 0) return [];

    const rowsToInsert = hints.map((h) => ({
      diagnosis_id: h.diagnosisId,
      user_id: h.userId,
      hint_level: h.hintLevel,
      hint_text: h.hintText,
      is_unlocked: h.isUnlocked ?? false,
    }));

    const { data, error } = await this.supabase.from("hints").insert(rowsToInsert).select("*");

    if (error || !data) {
      throw new AppError(
        `Failed to persist hints: ${error?.message || "Unknown error"}`,
        500,
        "DATABASE_ERROR"
      );
    }

    return data.map((row) => mapHintRowToDomain(row as DatabaseHintRow));
  }

  async findHintsByDiagnosisId(diagnosisId: string, userId: string): Promise<Hint[]> {
    const { data, error } = await this.supabase
      .from("hints")
      .select("*")
      .eq("diagnosis_id", diagnosisId)
      .eq("user_id", userId)
      .order("hint_level", { ascending: true });

    if (error) {
      throw new AppError(`Failed to fetch hints: ${error.message}`, 500, "DATABASE_ERROR");
    }

    return (data || []).map((row) => mapHintRowToDomain(row as DatabaseHintRow));
  }
}
