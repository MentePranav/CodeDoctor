import type { IMasteryRepository } from "../mastery.repository";
import type { TopicMastery } from "@/types/learning";
import { demoStore } from "./demo-store";

export class DemoMasteryRepository implements IMasteryRepository {
  async findByUserAndConcept(userId: string, conceptId: string): Promise<TopicMastery | null> {
    const key = `${userId}:${conceptId}`;
    const mastery = demoStore.mastery.get(key);
    if (!mastery) return null;
    return { ...mastery };
  }

  async findAllByUser(userId: string): Promise<TopicMastery[]> {
    return Array.from(demoStore.mastery.values())
      .filter((m) => m.userId === userId)
      .map((m) => ({ ...m }));
  }

  async upsertMastery(mastery: TopicMastery): Promise<TopicMastery> {
    const key = `${mastery.userId}:${mastery.conceptId}`;
    const record: TopicMastery = {
      ...mastery,
      lastAssessedAt: new Date(),
    };
    demoStore.mastery.set(key, record);
    return { ...record };
  }
}
