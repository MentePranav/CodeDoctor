import { NextResponse } from "next/server";
import { getAuthenticatedContext } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/auth/supabase-server";
import {
  SupabaseMasteryRepository,
  SupabaseLearningEventRepository,
  SupabaseTopicRepository,
} from "@/server/repositories/supabase";
import { StudentKnowledgeService, LearningPathService } from "@/server/services";
import { UnauthorizedError, sanitizeError } from "@/server/errors";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    // 1. Authenticate user from session cookies
    const authContext = await getAuthenticatedContext();
    if (!authContext || !authContext.userId) {
      throw new UnauthorizedError(
        "Authentication required. Please log in to view your personalized learning path."
      );
    }

    // 2. Instantiate server repositories and services
    const supabase = await createSupabaseServerClient();
    const masteryRepo = new SupabaseMasteryRepository(supabase);
    const learningEventRepo = new SupabaseLearningEventRepository(supabase);
    const topicRepo = new SupabaseTopicRepository(supabase);

    const knowledgeService = new StudentKnowledgeService(
      masteryRepo,
      learningEventRepo,
      topicRepo
    );

    const pathService = new LearningPathService(knowledgeService, topicRepo);

    // 3. Compute personalized learning path strictly for authenticated user
    const learningPath = await pathService.getPersonalizedPath(authContext);

    return NextResponse.json({
      success: true,
      data: learningPath,
    });
  } catch (error) {
    const { statusCode, body } = sanitizeError(error);
    return NextResponse.json(body, { status: statusCode });
  }
}
