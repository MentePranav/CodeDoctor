import type { SupabaseClient } from "@supabase/supabase-js";
import type { ITopicRepository } from "@/server/repositories/topic.repository";
import type { TopicConcept, TopicPrerequisite } from "@/types/learning";
import { AppError } from "@/server/errors";

export interface DatabaseTopicRow {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: string;
  created_at: string;
}

export interface DatabaseTopicPrerequisiteRow {
  topic_id: string;
  prerequisite_id: string;
}

export class SupabaseTopicRepository implements ITopicRepository {
  constructor(private readonly supabase: SupabaseClient) {}

  async findAll(): Promise<TopicConcept[]> {
    const [topicsRes, prereqsRes] = await Promise.all([
      this.supabase.from("topics").select("*").order("id", { ascending: true }),
      this.supabase.from("topic_prerequisites").select("*"),
    ]);

    if (topicsRes.error) {
      throw new AppError(`Failed to fetch topics: ${topicsRes.error.message}`, 500, "DATABASE_ERROR");
    }

    const prereqMap = new Map<string, string[]>();
    if (!prereqsRes.error && prereqsRes.data) {
      for (const row of prereqsRes.data as DatabaseTopicPrerequisiteRow[]) {
        const list = prereqMap.get(row.topic_id) || [];
        list.push(row.prerequisite_id);
        prereqMap.set(row.topic_id, list);
      }
    }

    return (topicsRes.data || []).map((row: DatabaseTopicRow) => ({
      id: row.id,
      slug: row.slug,
      name: row.name,
      description: row.description,
      category: row.category,
      prerequisites: prereqMap.get(row.id) || [],
      createdAt: new Date(row.created_at),
    }));
  }

  async findById(id: string): Promise<TopicConcept | null> {
    const [topicRes, prereqsRes] = await Promise.all([
      this.supabase.from("topics").select("*").eq("id", id).maybeSingle(),
      this.supabase.from("topic_prerequisites").select("*").eq("topic_id", id),
    ]);

    if (topicRes.error) {
      throw new AppError(`Failed to fetch topic: ${topicRes.error.message}`, 500, "DATABASE_ERROR");
    }

    if (!topicRes.data) return null;

    const row = topicRes.data as DatabaseTopicRow;
    const prereqs = (prereqsRes.data || []).map(
      (p: DatabaseTopicPrerequisiteRow) => p.prerequisite_id
    );

    return {
      id: row.id,
      slug: row.slug,
      name: row.name,
      description: row.description,
      category: row.category,
      prerequisites: prereqs,
      createdAt: new Date(row.created_at),
    };
  }

  async findPrerequisites(): Promise<TopicPrerequisite[]> {
    const { data, error } = await this.supabase.from("topic_prerequisites").select("*");
    if (error) {
      throw new AppError(
        `Failed to fetch topic prerequisites: ${error.message}`,
        500,
        "DATABASE_ERROR"
      );
    }

    return (data || []).map((row: DatabaseTopicPrerequisiteRow) => ({
      topicId: row.topic_id,
      prerequisiteId: row.prerequisite_id,
    }));
  }
}
