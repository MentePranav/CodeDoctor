import { NextResponse } from "next/server";
import { getAuthenticatedContext } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/auth/supabase-server";
import { SupabaseSubmissionRepository } from "@/server/repositories/supabase";
import { SubmissionService } from "@/server/services";
import { AppError } from "@/server/errors";

export async function GET(request: Request) {
  try {
    const authContext = await getAuthenticatedContext();
    if (!authContext || !authContext.userId) {
      return NextResponse.json(
        {
          success: false,
          error: "Authentication required to view submission history.",
          code: "UNAUTHORIZED",
        },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const limit = Math.min(Number(searchParams.get("limit")) || 20, 100);
    const offset = Math.max(Number(searchParams.get("offset")) || 0, 0);

    const supabase = await createSupabaseServerClient();
    const submissionRepo = new SupabaseSubmissionRepository(supabase);
    const submissionService = new SubmissionService(submissionRepo);

    const submissions = await submissionService.listUserSubmissions(authContext, limit, offset);

    return NextResponse.json({
      success: true,
      data: submissions,
    });
  } catch (error) {
    if (error instanceof AppError) {
      return NextResponse.json(
        {
          success: false,
          error: error.message,
          code: error.code,
        },
        { status: error.statusCode }
      );
    }

    return NextResponse.json(
      {
        success: false,
        error: "Internal server error while fetching submissions.",
        code: "INTERNAL_ERROR",
      },
      { status: 500 }
    );
  }
}
