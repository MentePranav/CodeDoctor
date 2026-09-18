import type { TopicMastery } from "@/types/learning";

export interface IMasteryRepository {
  findByUserAndConcept(userId: string, conceptId: string): Promise<TopicMastery | null>;
  findAllByUser(userId: string): Promise<TopicMastery[]>;
  upsertMastery(mastery: TopicMastery): Promise<TopicMastery>;
}
