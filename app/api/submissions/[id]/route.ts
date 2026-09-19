import { NextResponse } from "next/server";
import { getAuthenticatedContext } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/auth/supabase-server";
import { SupabaseSubmissionRepository } from "@/server/repositories/supabase";
import { SubmissionService } from "@/server/services";
import { AppError, NotFoundError } from "@/server/errors";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authContext = await getAuthenticatedContext();
    if (!authContext || !authContext.userId) {
      return NextResponse.json(
        {
          success: false,
          error: "Authentication required to view submission.",
          code: "UNAUTHORIZED",
        },
        { status: 401 }
      );
    }

    const { id } = await params;
    const supabase = await createSupabaseServerClient();
    const submissionRepo = new SupabaseSubmissionRepository(supabase);
    const submissionService = new SubmissionService(submissionRepo);

    const submission = await submissionService.getSubmission(authContext, id);

    return NextResponse.json({
      success: true,
      data: submission,
    });
  } catch (error) {
    if (error instanceof NotFoundError) {
      return NextResponse.json(
        {
          success: false,
          error: "Submission not found or access denied.",
          code: "NOT_FOUND",
        },
        { status: 404 }
      );
    }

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
        error: "Internal server error while retrieving submission.",
        code: "INTERNAL_ERROR",
      },
      { status: 500 }
    );
  }
}
