import { AuthorizationPolicy } from "@/server/policies";
import type { ITopicRepository } from "@/server/repositories";
import type { StudentKnowledgeService } from "@/server/services/student-knowledge.service";
import type { AuthenticatedContext } from "@/types/auth";
import type { PersonalizedLearningPath } from "@/types/learning";
import { generatePersonalizedLearningPath } from "@/lib/learning/path-engine";

export class LearningPathService {
  constructor(
    private readonly knowledgeService: StudentKnowledgeService,
    private readonly topicRepo: ITopicRepository
  ) {}

  /**
   * Generates a deterministic, prerequisite-aware personalized learning path
   * based on the authenticated student's current knowledge model.
   */
  async getPersonalizedPath(
    authContext: AuthenticatedContext
  ): Promise<PersonalizedLearningPath> {
    // 1. Assert user session authentication
    AuthorizationPolicy.assertAuthenticated(authContext);

    // 2. Fetch authenticated student knowledge summary and topic catalog
    const [knowledgeSummary, allTopics] = await Promise.all([
      this.knowledgeService.getStudentKnowledge(authContext),
      this.topicRepo.findAll(),
    ]);

    // 3. Deterministically compute personalized learning path
    return generatePersonalizedLearningPath(knowledgeSummary, allTopics);
  }
}
