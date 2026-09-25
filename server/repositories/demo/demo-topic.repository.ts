import type { ITopicRepository } from "../topic.repository";
import type { TopicConcept, TopicPrerequisite } from "@/types/learning";
import { demoStore } from "./demo-store";

export class DemoTopicRepository implements ITopicRepository {
  async findAll(): Promise<TopicConcept[]> {
    return [...demoStore.topics];
  }

  async findById(id: string): Promise<TopicConcept | null> {
    const topic = demoStore.topics.find((t) => t.id === id);
    return topic ? { ...topic } : null;
  }

  async findPrerequisites(): Promise<TopicPrerequisite[]> {
    return [...demoStore.prerequisites];
  }
}
