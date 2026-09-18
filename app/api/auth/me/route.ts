import { NextResponse } from "next/server";
import { getAuthenticatedContext } from "@/lib/auth/session";
import { sanitizeError } from "@/server/errors";
import { UnauthorizedError } from "@/server/errors";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const context = await getAuthenticatedContext();

    if (!context) {
      throw new UnauthorizedError("Authentication required to access user profile");
    }

    // Return sanitized authenticated user payload (zero tokens/secrets exposed)
    return NextResponse.json(
      {
        authenticated: true,
        user: {
          id: context.userId,
          email: context.email,
          role: context.role,
          provider: context.provider,
          displayName: context.displayName ?? null,
        },
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate",
        },
      }
    );
  } catch (error) {
    const { statusCode, body } = sanitizeError(error);
    return NextResponse.json(body, { status: statusCode });
  }
}
