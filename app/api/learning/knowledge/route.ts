import { NextResponse } from "next/server";
import { getAuthenticatedContext } from "@/lib/auth/session";
import { getRepositories } from "@/server/repositories";
import { StudentKnowledgeService } from "@/server/services";
import { UnauthorizedError, sanitizeError } from "@/server/errors";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    // 1. Authenticate user from session
    const authContext = await getAuthenticatedContext();
    if (!authContext || !authContext.userId) {
      throw new UnauthorizedError(
        "Authentication required. Please log in to view student knowledge model."
      );
    }

    // 2. Parse query parameters
    const url = new URL(request.url);
    const topicId = url.searchParams.get("topicId");

    // 3. Instantiate repositories and service
    const { masteryRepo, learningEventRepo, topicRepo } = await getRepositories();

    const knowledgeService = new StudentKnowledgeService(
      masteryRepo,
      learningEventRepo,
      topicRepo
    );


    // 4. Return single topic breakdown or full student knowledge model
    if (topicId) {
      const topicKnowledge = await knowledgeService.getTopicKnowledge(authContext, topicId);
      return NextResponse.json({
        success: true,
        data: topicKnowledge,
      });
    }

    const summary = await knowledgeService.getStudentKnowledge(authContext);
    return NextResponse.json({
      success: true,
      data: summary,
    });
  } catch (error) {
    const { statusCode, body } = sanitizeError(error);
    return NextResponse.json(body, { status: statusCode });
  }
}
