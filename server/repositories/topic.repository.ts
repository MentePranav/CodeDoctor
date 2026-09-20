import type { TopicConcept, TopicPrerequisite } from "@/types/learning";

export interface ITopicRepository {
  findAll(): Promise<TopicConcept[]>;
  findById(id: string): Promise<TopicConcept | null>;
  findPrerequisites(): Promise<TopicPrerequisite[]>;
}
