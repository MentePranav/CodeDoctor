import { NextResponse } from "next/server";
import { getAuthenticatedContext } from "@/lib/auth/session";
import { createSupabaseServerClient } from "@/lib/auth/supabase-server";
import { SupabaseSubmissionRepository } from "@/server/repositories/supabase";
import { ExecutionService } from "@/server/services";
import { UnauthorizedError, sanitizeError } from "@/server/errors";
import { createSubmissionSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    // 1. Authenticate user from verified session cookies
    const authContext = await getAuthenticatedContext();
    if (!authContext || !authContext.userId) {
      throw new UnauthorizedError("Authentication required. Please log in to run code.");
    }

    // 2. Parse request payload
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

    // 3. Pre-validate input schema before initializing repository
    const validatedInput = createSubmissionSchema.parse(body);

    // 4. Instantiate server repository and execution service
    const supabase = await createSupabaseServerClient();
    const submissionRepo = new SupabaseSubmissionRepository(supabase);
    const executionService = new ExecutionService(submissionRepo);

    // 5. Run execution pipeline
    const result = await executionService.runCode(authContext, validatedInput);

    return NextResponse.json({
      success: true,
      data: result,
    });
  } catch (error) {
    const { statusCode, body } = sanitizeError(error);
    return NextResponse.json(body, { status: statusCode });
  }
}
