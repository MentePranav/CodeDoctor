import { NextResponse } from "next/server";
import { getAuthenticatedContext } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/auth/supabase-server";
import {
  SupabaseSubmissionRepository,
  SupabaseDiagnosisRepository,
} from "@/server/repositories/supabase";
import { CodeHealthService } from "@/server/services";
import { createCodeHealthProvider } from "@/lib/ai";
import { UnauthorizedError, sanitizeError } from "@/server/errors";
import { codeHealthRequestSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    // 1. Authenticate user from session cookies
    const authContext = await getAuthenticatedContext();
    if (!authContext || !authContext.userId) {
      throw new UnauthorizedError(
        "Authentication required. Please log in to request a Code Health Report."
      );
    }

    // 2. Parse request JSON payload
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "INVALID_JSON",
            message: "Invalid JSON payload in request body.",
          },
        },
        { status: 400 }
      );
    }

    // 3. Validate request schema
    const { submissionId } = codeHealthRequestSchema.parse(body);

    // 4. Instantiate server repositories, AI provider, and CodeHealthService
    const supabase = await createSupabaseServerClient();
    const submissionRepo = new SupabaseSubmissionRepository(supabase);
    const diagnosisRepo = new SupabaseDiagnosisRepository(supabase);
    const codeHealthProvider = createCodeHealthProvider();
    const codeHealthService = new CodeHealthService(
      submissionRepo,
      diagnosisRepo,
      codeHealthProvider
    );

    // 5. Run Code Health Report generation workflow
    const report = await codeHealthService.generateReport(
      authContext,
      submissionId
    );

    return NextResponse.json({
      success: true,
      data: report,
    });
  } catch (error) {
    const { statusCode, body } = sanitizeError(error);
    return NextResponse.json(body, { status: statusCode });
  }
}
