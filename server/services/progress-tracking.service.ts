import { AuthorizationPolicy } from "@/server/policies";
import type {
  IDiagnosisRepository,
  ILearningEventRepository,
  IMasteryRepository,
  ISubmissionRepository,
  ITopicRepository,
} from "@/server/repositories";
import type { AuthenticatedContext } from "@/types/auth";
import type { StudentProgressAnalytics } from "@/types/progress";
import { generateStudentProgressAnalytics } from "@/lib/learning/progress-engine";

export class ProgressTrackingService {
  constructor(
    private readonly learningEventRepo: ILearningEventRepository,
    private readonly diagnosisRepo: IDiagnosisRepository,
    private readonly submissionRepo: ISubmissionRepository,
    private readonly masteryRepo: IMasteryRepository,
    private readonly topicRepo: ITopicRepository
  ) {}

  /**
   * Computes comprehensive, deterministic progress and learning analytics for the authenticated user.
   * Derives user identity strictly from the verified session context.
   */
  async getProgressAnalytics(
    authContext: AuthenticatedContext
  ): Promise<StudentProgressAnalytics> {
    AuthorizationPolicy.assertAuthenticated(authContext);

    // Concurrently fetch all necessary data scoped strictly to authContext.userId
    const [allTopics, userMasteries, learningEvents, submissions, diagnoses] =
      await Promise.all([
        this.topicRepo.findAll(),
        this.masteryRepo.findAllByUser(authContext.userId),
        this.learningEventRepo.findAllByUser
          ? this.learningEventRepo.findAllByUser(authContext.userId)
          : this.learningEventRepo.findRecentByUser(authContext.userId, 1000),
        this.submissionRepo.findByUserId(authContext.userId, 1000, 0),
        this.diagnosisRepo.findAllByUser
          ? this.diagnosisRepo.findAllByUser(authContext.userId, 1000)
          : Promise.resolve([]),
      ]);

    // Execute pure deterministic analytics engine
    return generateStudentProgressAnalytics({
      userId: authContext.userId,
      allTopics,
      userMasteries,
      learningEvents,
      submissions,
      diagnoses,
    });
  }
}
