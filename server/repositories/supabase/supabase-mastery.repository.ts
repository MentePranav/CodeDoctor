import type { SupabaseClient } from "@supabase/supabase-js";
import type { IMasteryRepository } from "@/server/repositories/mastery.repository";
import type { EvidenceConfidence, RecentTrend, TopicMastery } from "@/types/learning";
import { AppError } from "@/server/errors";

export interface DatabaseTopicMasteryRow {
  user_id: string;
  topic_id: string;
  mastery_score: number;
  evidence_count: number;
  independent_success_count: number;
  assisted_success_count: number;
  failure_count?: number;
  solution_reveal_count?: number;
  confidence_level?: string;
  recent_trend?: string;
  last_assessed_at: string;
  created_at: string;
  updated_at: string;
}

export function mapMasteryRowToDomain(row: DatabaseTopicMasteryRow): TopicMastery {
  return {
    userId: row.user_id,
    conceptId: row.topic_id,
    masteryScore: row.mastery_score,
    evidenceCount: row.evidence_count,
    independentSuccessCount: row.independent_success_count,
    assistedSuccessCount: row.assisted_success_count,
    failureCount: row.failure_count ?? 0,
    solutionRevealCount: row.solution_reveal_count ?? 0,
    confidenceLevel: (row.confidence_level as EvidenceConfidence) || "low",
    recentTrend: (row.recent_trend as RecentTrend) || "insufficient_data",
    lastAssessedAt: new Date(row.last_assessed_at),
  };
}

export class SupabaseMasteryRepository implements IMasteryRepository {
  constructor(private readonly supabase: SupabaseClient) {}

  async findByUserAndConcept(userId: string, conceptId: string): Promise<TopicMastery | null> {
    const { data, error } = await this.supabase
      .from("topic_mastery")
      .select("*")
      .eq("user_id", userId)
      .eq("topic_id", conceptId)
      .maybeSingle();

    if (error) {
      throw new AppError(`Failed to fetch topic mastery: ${error.message}`, 500, "DATABASE_ERROR");
    }

    return data ? mapMasteryRowToDomain(data as DatabaseTopicMasteryRow) : null;
  }

  async findAllByUser(userId: string): Promise<TopicMastery[]> {
    const { data, error } = await this.supabase
      .from("topic_mastery")
      .select("*")
      .eq("user_id", userId)
      .order("last_assessed_at", { ascending: false });

    if (error) {
      throw new AppError(`Failed to list topic masteries: ${error.message}`, 500, "DATABASE_ERROR");
    }

    return (data || []).map((row) => mapMasteryRowToDomain(row as DatabaseTopicMasteryRow));
  }

  async upsertMastery(mastery: TopicMastery): Promise<TopicMastery> {
    const { data, error } = await this.supabase
      .from("topic_mastery")
      .upsert(
        {
          user_id: mastery.userId,
          topic_id: mastery.conceptId,
          mastery_score: mastery.masteryScore,
          evidence_count: mastery.evidenceCount,
          independent_success_count: mastery.independentSuccessCount,
          assisted_success_count: mastery.assistedSuccessCount,
          failure_count: mastery.failureCount ?? 0,
          solution_reveal_count: mastery.solutionRevealCount ?? 0,
          confidence_level: mastery.confidenceLevel ?? "low",
          recent_trend: mastery.recentTrend ?? "insufficient_data",
          last_assessed_at: mastery.lastAssessedAt.toISOString(),
        },
        { onConflict: "user_id,topic_id" }
      )
      .select("*")
      .single();

    if (error || !data) {
      throw new AppError(
        `Failed to upsert topic mastery: ${error?.message || "Unknown error"}`,
        500,
        "DATABASE_ERROR"
      );
    }

    return mapMasteryRowToDomain(data as DatabaseTopicMasteryRow);
  }
}
