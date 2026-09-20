import type { SupabaseClient } from "@supabase/supabase-js";
import type { ILearningEventRepository } from "@/server/repositories/learning-event.repository";
import type { LearningEvent, LearningEventType } from "@/types/learning";
import { AppError } from "@/server/errors";

export interface DatabaseLearningEventRow {
  id: string;
  user_id: string;
  topic_id: string;
  submission_id: string | null;
  diagnosis_id: string | null;
  event_type: string;
  hint_level: number | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
}

export function mapLearningEventRowToDomain(row: DatabaseLearningEventRow): LearningEvent {
  return {
    id: row.id,
    userId: row.user_id,
    topicId: row.topic_id,
    submissionId: row.submission_id,
    diagnosisId: row.diagnosis_id,
    eventType: row.event_type as LearningEventType,
    hintLevel: row.hint_level,
    metadata: row.metadata,
    createdAt: new Date(row.created_at),
  };
}

export class SupabaseLearningEventRepository implements ILearningEventRepository {
  constructor(private readonly supabase: SupabaseClient) {}

  async create(event: Omit<LearningEvent, "id" | "createdAt">): Promise<LearningEvent> {
    const { data, error } = await this.supabase
      .from("learning_events")
      .insert({
        user_id: event.userId,
        topic_id: event.topicId,
        submission_id: event.submissionId || null,
        diagnosis_id: event.diagnosisId || null,
        event_type: event.eventType,
        hint_level: event.hintLevel || null,
        metadata: event.metadata || null,
      })
      .select("*")
      .single();

    if (error || !data) {
      throw new AppError(
        `Failed to persist learning event: ${error?.message || "Unknown error"}`,
        500,
        "DATABASE_ERROR"
      );
    }

    return mapLearningEventRowToDomain(data as DatabaseLearningEventRow);
  }

  async findByUserAndTopic(userId: string, topicId: string): Promise<LearningEvent[]> {
    const { data, error } = await this.supabase
      .from("learning_events")
      .select("*")
      .eq("user_id", userId)
      .eq("topic_id", topicId)
      .order("created_at", { ascending: true });

    if (error) {
      throw new AppError(
        `Failed to fetch learning events: ${error.message}`,
        500,
        "DATABASE_ERROR"
      );
    }

    return (data || []).map((row) => mapLearningEventRowToDomain(row as DatabaseLearningEventRow));
  }

  async findRecentByUser(userId: string, limit = 50): Promise<LearningEvent[]> {
    const { data, error } = await this.supabase
      .from("learning_events")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(limit);

    if (error) {
      throw new AppError(
        `Failed to fetch recent learning events: ${error.message}`,
        500,
        "DATABASE_ERROR"
      );
    }

    return (data || []).map((row) => mapLearningEventRowToDomain(row as DatabaseLearningEventRow));
  }

  async findAllByUser(userId: string): Promise<LearningEvent[]> {
    const { data, error } = await this.supabase
      .from("learning_events")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: true });

    if (error) {
      throw new AppError(
        `Failed to fetch all learning events: ${error.message}`,
        500,
        "DATABASE_ERROR"
      );
    }

    return (data || []).map((row) => mapLearningEventRowToDomain(row as DatabaseLearningEventRow));
  }
}
