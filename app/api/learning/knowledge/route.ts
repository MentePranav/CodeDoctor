import { NextResponse } from "next/server";
import { getAuthenticatedContext } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/auth/supabase-server";
import {
  SupabaseMasteryRepository,
  SupabaseLearningEventRepository,
  SupabaseTopicRepository,
} from "@/server/repositories/supabase";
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

    // 3. Instantiate Supabase repositories and service
    const supabase = await createSupabaseServerClient();
    const masteryRepo = new SupabaseMasteryRepository(supabase);
    const learningEventRepo = new SupabaseLearningEventRepository(supabase);
    const topicRepo = new SupabaseTopicRepository(supabase);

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
