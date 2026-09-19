import type { SupabaseClient } from "@supabase/supabase-js";
import type { IHintRepository } from "@/server/repositories/hint.repository";
import type { Hint, HintLevel } from "@/types/hint";
import { AppError } from "@/server/errors";

export interface DatabaseHintRow {
  id: string;
  diagnosis_id: string;
  user_id: string;
  hint_level: HintLevel;
  hint_text: string;
  is_unlocked: boolean;
  created_at: string;
}

export function mapHintRowToDomain(row: DatabaseHintRow): Hint {
  return {
    id: row.id,
    diagnosisId: row.diagnosis_id,
    userId: row.user_id,
    hintLevel: row.hint_level,
    hintText: row.hint_text,
    isUnlocked: row.is_unlocked,
    createdAt: new Date(row.created_at),
  };
}

export class SupabaseHintRepository implements IHintRepository {
  constructor(private readonly supabase: SupabaseClient) {}

  async findByDiagnosisId(diagnosisId: string, userId: string): Promise<Hint[]> {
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

  async findByDiagnosisAndLevel(
    diagnosisId: string,
    level: number,
    userId: string
  ): Promise<Hint | null> {
    const { data, error } = await this.supabase
      .from("hints")
      .select("*")
      .eq("diagnosis_id", diagnosisId)
      .eq("hint_level", level)
      .eq("user_id", userId)
      .maybeSingle();

    if (error) {
      throw new AppError(`Failed to fetch hint by level: ${error.message}`, 500, "DATABASE_ERROR");
    }

    return data ? mapHintRowToDomain(data as DatabaseHintRow) : null;
  }

  async create(hint: Omit<Hint, "id" | "createdAt">): Promise<Hint> {
    const { data, error } = await this.supabase
      .from("hints")
      .insert({
        diagnosis_id: hint.diagnosisId,
        user_id: hint.userId,
        hint_level: hint.hintLevel,
        hint_text: hint.hintText,
        is_unlocked: hint.isUnlocked ?? true,
      })
      .select("*")
      .single();

    if (error || !data) {
      throw new AppError(
        `Failed to persist hint: ${error?.message || "Unknown error"}`,
        500,
        "DATABASE_ERROR"
      );
    }

    return mapHintRowToDomain(data as DatabaseHintRow);
  }
}
