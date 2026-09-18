import { describe, it, expect } from "vitest";
import {
  AppError,
  ValidationError,
  UnauthorizedError,
  ForbiddenError,
  NotFoundError,
  sanitizeError,
} from "@/server/errors";
import { z } from "zod";

describe("Error Handling & Sanitization Layer", () => {
  it("instantiates custom operational error classes with expected HTTP status codes", () => {
    const baseAppError = new AppError("Base operational error", 500, "CUSTOM_ERR");
    expect(baseAppError.statusCode).toBe(500);
    expect(new ValidationError("bad input").statusCode).toBe(400);
    expect(new UnauthorizedError().statusCode).toBe(401);
    expect(new ForbiddenError().statusCode).toBe(403);
    expect(new NotFoundError().statusCode).toBe(404);
  });

  it("sanitizes AppError into structured JSON response with requestId", () => {
    const error = new NotFoundError("Submission not found");
    const { statusCode, body } = sanitizeError(error, "req_test_123");

    expect(statusCode).toBe(404);
    expect(body).toEqual({
      success: false,
      error: {
        code: "NOT_FOUND",
        message: "Submission not found",
        requestId: "req_test_123",
        details: undefined,
      },
    });
  });

  it("sanitizes ZodError into structured validation details", () => {
    const schema = z.object({ email: z.string().email() });
    const parseResult = schema.safeParse({ email: "invalid-email" });

    if (!parseResult.success) {
      const { statusCode, body } = sanitizeError(parseResult.error, "req_test_456");
      expect(statusCode).toBe(400);
      expect(body.error.code).toBe("VALIDATION_ERROR");
      expect(Array.isArray(body.error.details)).toBe(true);
    }
  });

  it("sanitizes unexpected internal runtime errors in production without leaking internals", () => {
    const internalSecretError = new Error("Database password auth failed for postgres://secret:pass@host:5432");
    const { statusCode, body } = sanitizeError(internalSecretError, "req_prod_789", true);

    expect(statusCode).toBe(500);
    expect(body.error.code).toBe("INTERNAL_SERVER_ERROR");
    // In production, internal sensitive details must not leak
    expect(body.error.message).toBe("An unexpected internal server error occurred");
    expect(body.error.message).not.toContain("password");
    expect(body.error.message).not.toContain("postgres://");
  });
});
