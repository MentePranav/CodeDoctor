import type { LearningEvent } from "@/types/learning";

export interface ILearningEventRepository {
  create(event: Omit<LearningEvent, "id" | "createdAt">): Promise<LearningEvent>;
  findByUserAndTopic(userId: string, topicId: string): Promise<LearningEvent[]>;
  findRecentByUser(userId: string, limit?: number): Promise<LearningEvent[]>;
  findAllByUser?(userId: string): Promise<LearningEvent[]>;
}
