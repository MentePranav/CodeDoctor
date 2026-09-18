/**
 * CodeDoctor Security & Isolation Types
 */

export interface SecurityPrincipal {
  userId: string;
  role: "student" | "educator" | "admin";
  isAuthenticated: boolean;
  ipAddress?: string;
  userAgent?: string;
}

export interface SecurityPolicyRule {
  resource: "submission" | "diagnosis" | "hint" | "mastery" | "profile";
  action: "create" | "read" | "update" | "delete";
  ownerId: string;
  requestedBy: SecurityPrincipal;
}

export interface AuditLogEntry {
  id: string;
  timestamp: Date;
  userId: string | null;
  action: string;
  resourceType: string;
  resourceId: string | null;
  ipAddress: string | null;
  status: "granted" | "denied" | "error";
  details?: Record<string, unknown>;
}

export interface SanitizedErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    requestId: string;
    details?: unknown;
  };
}
