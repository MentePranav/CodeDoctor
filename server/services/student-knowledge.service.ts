import { AuthorizationPolicy } from "@/server/policies";
import type {
  IMasteryRepository,
  ILearningEventRepository,
  ITopicRepository,
  IHintRepository,
  ISubmissionRepository,
} from "@/server/repositories";
import type { AuthenticatedContext } from "@/types/auth";
import type {
  EvidenceConfidence,
  PrerequisiteStatus,
  RecordLearningEventInput,
  StudentKnowledgeSummary,
  StudentTopicKnowledge,
  TopicMastery,
} from "@/types/learning";
import { NotFoundError } from "@/server/errors";
import { calculateTopicMasteryFromEvents } from "@/lib/learning/model";
import { MASTERY_CONFIG } from "@/config/constants";

export class StudentKnowledgeService {
  constructor(
    private readonly masteryRepo: IMasteryRepository,
    private readonly learningEventRepo: ILearningEventRepository,
    private readonly topicRepo: ITopicRepository,
    private readonly hintRepo?: IHintRepository,
    private readonly submissionRepo?: ISubmissionRepository
  ) {}

  /**
   * Records a validated learning event on behalf of the authenticated user
   * and deterministically recalculates the topic's mastery score and knowledge state.
   */
  async recordLearningEvent(
    authContext: AuthenticatedContext,
    input: RecordLearningEventInput
  ): Promise<TopicMastery> {
    AuthorizationPolicy.assertAuthenticated(authContext);

    // 1. Verify topic existence
    const topic = await this.topicRepo.findById(input.topicId);
    if (!topic) {
      throw new NotFoundError(`Topic '${input.topicId}' not found.`);
    }

    // 2. Server-side validation of submission and diagnosis ownership if provided
    let derivedEventType = input.eventType;
    let derivedHintLevel = input.hintLevel;

    if (input.submissionId && this.submissionRepo) {
      const submission = await this.submissionRepo.findById(
        input.submissionId,
        authContext.userId
      );
      if (!submission) {
        throw new NotFoundError("Associated submission not found or not accessible.");
      }
      AuthorizationPolicy.assertResourceOwnership(
        authContext,
        submission.userId,
        "submission"
      );
    }

    if (input.diagnosisId && this.hintRepo) {
      const hints = await this.hintRepo.findByDiagnosisId(
        input.diagnosisId,
        authContext.userId
      );

      // Check for solution reveal (hint_level = 5)
      const hasSolution = hints.some((h) => h.hintLevel === 5);
      const progressiveHints = hints.filter((h) => h.hintLevel >= 1 && h.hintLevel <= 4);

      if (hasSolution && derivedEventType !== "FAILURE") {
        derivedEventType = "SOLUTION_REVEALED_SUCCESS";
        derivedHintLevel = 5;
      } else if (progressiveHints.length > 0 && derivedEventType !== "FAILURE") {
        derivedEventType = "ASSISTED_SUCCESS";
        derivedHintLevel = Math.max(...progressiveHints.map((h) => h.hintLevel));
      }
    }

    // 3. Persist learning event strictly bound to authContext.userId
    await this.learningEventRepo.create({
      userId: authContext.userId,
      topicId: input.topicId,
      submissionId: input.submissionId || null,
      diagnosisId: input.diagnosisId || null,
      eventType: derivedEventType,
      hintLevel: derivedHintLevel || null,
      metadata: input.metadata || null,
    });

    // 4. Fetch all historical learning events for this topic to recalculate mastery
    const events = await this.learningEventRepo.findByUserAndTopic(
      authContext.userId,
      input.topicId
    );

    // 5. Deterministic mastery calculation
    const calculated = calculateTopicMasteryFromEvents(topic.id, topic.name, events);

    // 6. Persist updated topic mastery state
    const masteryRecord: TopicMastery = {
      userId: authContext.userId,
      conceptId: topic.id,
      masteryScore: calculated.masteryScore,
      evidenceCount: calculated.evidenceCount,
      independentSuccessCount: calculated.independentSuccessCount,
      assistedSuccessCount: calculated.assistedSuccessCount,
      failureCount: calculated.failureCount,
      solutionRevealCount: calculated.solutionRevealCount,
      confidenceLevel: calculated.confidence,
      recentTrend: calculated.recentTrend,
      lastAssessedAt: new Date(),
    };

    return this.masteryRepo.upsertMastery(masteryRecord);
  }

  /**
   * Retrieves the full Student Knowledge Model for the authenticated user across all topics.
   */
  async getStudentKnowledge(
    authContext: AuthenticatedContext
  ): Promise<StudentKnowledgeSummary> {
    AuthorizationPolicy.assertAuthenticated(authContext);

    const [allTopics, userMasteries] = await Promise.all([
      this.topicRepo.findAll(),
      this.masteryRepo.findAllByUser(authContext.userId),
    ]);

    const masteryMap = new Map<string, TopicMastery>();
    for (const m of userMasteries) {
      masteryMap.set(m.conceptId, m);
    }

    // Map each topic knowledge record with prerequisite statuses
    const topicKnowledgeList: StudentTopicKnowledge[] = allTopics.map((topic) => {
      const mastery = masteryMap.get(topic.id);
      const masteryScore = mastery?.masteryScore ?? 0.0;
      const masteryPercentage = Math.round(masteryScore * 100);
      const confidence: EvidenceConfidence = mastery?.confidenceLevel ?? "low";
      const evidenceCount = mastery?.evidenceCount ?? 0;
      const independentSuccesses = mastery?.independentSuccessCount ?? 0;
      const assistedSuccesses = mastery?.assistedSuccessCount ?? 0;
      const solutionReveals = mastery?.solutionRevealCount ?? 0;
      const failures = mastery?.failureCount ?? 0;
      const recentTrend = mastery?.recentTrend ?? "insufficient_data";

      // Evaluate prerequisite statuses
      const prerequisites: PrerequisiteStatus[] = topic.prerequisites.map((prereqId) => {
        const prereqTopic = allTopics.find((t) => t.id === prereqId);
        const prereqMastery = masteryMap.get(prereqId);
        const prereqScore = prereqMastery?.masteryScore ?? 0.0;
        const isSatisfied = prereqScore >= MASTERY_CONFIG.MASTERY_THRESHOLD;

        return {
          prerequisiteId: prereqId,
          prerequisiteName: prereqTopic?.name || prereqId,
          isSatisfied,
          masteryScore: prereqScore,
        };
      });

      const isUnlocked = prerequisites.every((p) => p.isSatisfied);

      // Construct explainability summary
      const explanation = calculateTopicMasteryFromEvents(
        topic.id,
        topic.name,
        // Synthetic minimal event array if detailed events are not loaded in batch
        []
      ).explanation;

      // Fill in actual stats
      explanation.masteryScore = masteryScore;
      explanation.masteryPercentage = masteryPercentage;
      explanation.confidence = confidence;
      explanation.recentTrend = recentTrend;
      explanation.evidenceCount = evidenceCount;
      explanation.positiveEvidenceSummary = {
        independentSuccesses,
        assistedSuccesses,
        solutionAssistedSuccesses: solutionReveals,
      };
      explanation.negativeEvidenceSummary = {
        failures,
      };

      if (evidenceCount > 0) {
        explanation.summary = `Mastery in ${topic.name} is ${masteryPercentage}% based on ${evidenceCount} recorded evidence events.`;
      }

      return {
        topicId: topic.id,
        topicName: topic.name,
        description: topic.description,
        category: topic.category,
        masteryScore,
        masteryPercentage,
        confidence,
        evidenceCount,
        independentSuccesses,
        assistedSuccesses,
        solutionReveals,
        failures,
        recentTrend,
        prerequisites,
        isUnlocked,
        lastAssessedAt: mastery?.lastAssessedAt || null,
        explanation,
      };
    });

    const masteredCount = topicKnowledgeList.filter(
      (t) => t.masteryScore >= MASTERY_CONFIG.MASTERY_THRESHOLD && t.confidence !== "low"
    ).length;

    const totalScore = topicKnowledgeList.reduce((sum, t) => sum + t.masteryScore, 0);
    const avgScore =
      topicKnowledgeList.length > 0
        ? Math.round((totalScore / topicKnowledgeList.length) * 1000) / 1000
        : 0.0;

    const totalEvidence = topicKnowledgeList.reduce((sum, t) => sum + t.evidenceCount, 0);
    const overallConfidence: EvidenceConfidence =
      totalEvidence >= 20 ? "high" : totalEvidence >= 6 ? "moderate" : "low";

    const lastAssessedAt = userMasteries.reduce<Date | null>((latest, m) => {
      if (!latest || m.lastAssessedAt > latest) return m.lastAssessedAt;
      return latest;
    }, null);

    return {
      userId: authContext.userId,
      totalTopics: allTopics.length,
      masteredTopicsCount: masteredCount,
      averageMasteryScore: avgScore,
      overallConfidence,
      topics: topicKnowledgeList,
      lastAssessedAt,
    };
  }

  /**
   * Retrieves full topic knowledge breakdown for a specific topic with complete event audit trail.
   */
  async getTopicKnowledge(
    authContext: AuthenticatedContext,
    topicId: string
  ): Promise<StudentTopicKnowledge> {
    AuthorizationPolicy.assertAuthenticated(authContext);

    const [topic, allTopics, userMasteries, events] = await Promise.all([
      this.topicRepo.findById(topicId),
      this.topicRepo.findAll(),
      this.masteryRepo.findAllByUser(authContext.userId),
      this.learningEventRepo.findByUserAndTopic(authContext.userId, topicId),
    ]);

    if (!topic) {
      throw new NotFoundError(`Topic '${topicId}' not found.`);
    }

    const masteryMap = new Map<string, TopicMastery>();
    for (const m of userMasteries) {
      masteryMap.set(m.conceptId, m);
    }

    const calculated = calculateTopicMasteryFromEvents(topic.id, topic.name, events);

    const prerequisites: PrerequisiteStatus[] = topic.prerequisites.map((prereqId) => {
      const prereqTopic = allTopics.find((t) => t.id === prereqId);
      const prereqMastery = masteryMap.get(prereqId);
      const prereqScore = prereqMastery?.masteryScore ?? 0.0;
      const isSatisfied = prereqScore >= MASTERY_CONFIG.MASTERY_THRESHOLD;

      return {
        prerequisiteId: prereqId,
        prerequisiteName: prereqTopic?.name || prereqId,
        isSatisfied,
        masteryScore: prereqScore,
      };
    });

    const isUnlocked = prerequisites.every((p) => p.isSatisfied);
    const masteryRow = masteryMap.get(topicId);

    return {
      topicId: topic.id,
      topicName: topic.name,
      description: topic.description,
      category: topic.category,
      masteryScore: calculated.masteryScore,
      masteryPercentage: Math.round(calculated.masteryScore * 100),
      confidence: calculated.confidence,
      evidenceCount: calculated.evidenceCount,
      independentSuccesses: calculated.independentSuccessCount,
      assistedSuccesses: calculated.assistedSuccessCount,
      solutionReveals: calculated.solutionRevealCount,
      failures: calculated.failureCount,
      recentTrend: calculated.recentTrend,
      prerequisites,
      isUnlocked,
      lastAssessedAt: masteryRow?.lastAssessedAt || (events.length > 0 ? new Date() : null),
      explanation: calculated.explanation,
    };
  }
}
