import type { ILearningEventRepository } from "../learning-event.repository";
import type { LearningEvent } from "@/types/learning";
import { demoStore } from "./demo-store";
import crypto from "crypto";

export class DemoLearningEventRepository implements ILearningEventRepository {
  async create(event: Omit<LearningEvent, "id" | "createdAt">): Promise<LearningEvent> {
    const newEvent: LearningEvent = {
      ...event,
      id: crypto.randomUUID(),
      createdAt: new Date(),
    };
    demoStore.learningEvents.push(newEvent);
    return { ...newEvent };
  }

  async findByUserAndTopic(userId: string, topicId: string): Promise<LearningEvent[]> {
    return demoStore.learningEvents
      .filter((e) => e.userId === userId && e.topicId === topicId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .map((e) => ({ ...e }));
  }

  async findRecentByUser(userId: string, limit = 20): Promise<LearningEvent[]> {
    return demoStore.learningEvents
      .filter((e) => e.userId === userId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, limit)
      .map((e) => ({ ...e }));
  }

  async findAllByUser(userId: string): Promise<LearningEvent[]> {
    return demoStore.learningEvents
      .filter((e) => e.userId === userId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .map((e) => ({ ...e }));
  }
}
