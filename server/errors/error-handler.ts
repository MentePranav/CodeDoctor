import { ZodError } from "zod";
import { AppError } from "./app-error";
import type { SanitizedErrorResponse } from "@/types/security";

/**
 * Generates a unique request trace identifier.
 */
export function generateRequestId(): string {
  return `req_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
}

/**
 * Sanitizes any caught error into a safe client response.
 * CRITICAL SECURITY INVARIANT: Never expose stack traces, database queries,
 * file paths, or secret credentials in client error responses.
 */
export function sanitizeError(
  error: unknown,
  requestId = generateRequestId(),
  isProduction = process.env.NODE_ENV === "production"
): { statusCode: number; body: SanitizedErrorResponse } {
  // Handle Zod validation errors
  if (error instanceof ZodError) {
    const formattedIssues = error.issues.map((issue) => ({
      field: issue.path.join("."),
      message: issue.message,
    }));

    return {
      statusCode: 400,
      body: {
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "Request payload validation failed",
          requestId,
          details: formattedIssues,
        },
      },
    };
  }

  // Handle known operational AppErrors
  if (error instanceof AppError) {
    return {
      statusCode: error.statusCode,
      body: {
        success: false,
        error: {
          code: error.code,
          message: error.message,
          requestId,
          details: error.details,
        },
      },
    };
  }

  // Handle unexpected internal errors (sanitize completely)
  const genericMessage = isProduction
    ? "An unexpected internal server error occurred"
    : error instanceof Error
      ? error.message
      : "Unknown error";

  return {
    statusCode: 500,
    body: {
      success: false,
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: genericMessage,
        requestId,
      },
    },
  };
}
